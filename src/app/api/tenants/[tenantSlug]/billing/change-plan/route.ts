import Stripe from "stripe";
import { NextRequest, NextResponse } from "next/server";
import { PlanCode, SubscriptionStatus } from "@prisma/client";
import { AuthError, requireTenantAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getDowngradeResourceImpact } from "@/lib/billing/entitlements";
import {
  ensureStripePriceIdForPlan,
  extractSubscriptionPeriodEnd,
  extractSubscriptionScheduleId,
  getStripeClient,
  isSimulatedSubscriptionId,
  isStripeConfigured,
  releaseStripeSubscriptionSchedule,
  retrieveStripeSubscription,
  scheduleStripeSubscriptionDowngrade,
  updateStripeSubscriptionPlan,
} from "@/lib/billing/stripe";
import { resolveTenantOwnerEmail } from "@/lib/billing/sync";
import { sendTransactionalEmail } from "@/lib/notifications";

function extractLatestInvoiceDetails(sub: Stripe.Subscription): {
  amountPaidCents: number | null;
  hostedInvoiceUrl: string | null;
  invoicePdf: string | null;
  currency: string | null;
} {
  const inv = sub.latest_invoice;
  if (!inv || typeof inv === "string") {
    return {
      amountPaidCents: null,
      hostedInvoiceUrl: null,
      invoicePdf: null,
      currency: null,
    };
  }
  return {
    amountPaidCents: typeof inv.amount_paid === "number" ? inv.amount_paid : null,
    hostedInvoiceUrl: inv.hosted_invoice_url || null,
    invoicePdf: inv.invoice_pdf || null,
    currency: inv.currency ? inv.currency.toUpperCase() : null,
  };
}

function isStripePaymentError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const stripeErr = err as { type?: string; code?: string; statusCode?: number };
  return (
    stripeErr.type === "StripeCardError" ||
    stripeErr.code === "card_declined" ||
    stripeErr.code === "invoice_payment_intent_requires_action" ||
    stripeErr.statusCode === 402
  );
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { tenant } = await requireTenantAccess(tenantSlug, ["OWNER", "ADMIN"]);
    const body = await request.json().catch(() => ({}));
    const stripeConfigured = isStripeConfigured();

    // Cancel a scheduled downgrade
    if (body.action === "cancel_scheduled") {
      if (!tenant.pendingPlanId && !tenant.stripeScheduleId) {
        return NextResponse.json({
          ok: true,
          message: "No hay ningún cambio de plan programado.",
        });
      }

      if (
        stripeConfigured &&
        tenant.stripeScheduleId &&
        !tenant.stripeScheduleId.startsWith("sim_sched_")
      ) {
        await releaseStripeSubscriptionSchedule(tenant.stripeScheduleId);
      }

      await prisma.tenant.update({
        where: { id: tenant.id },
        data: {
          pendingPlanId: null,
          pendingPlanEffectiveAt: null,
          stripeScheduleId: null,
        },
      });

      await prisma.billingEvent.create({
        data: {
          tenantId: tenant.id,
          provider: stripeConfigured ? "STRIPE" : "SIMULATOR",
          eventType: "PLAN_DOWNGRADE_CANCELLED",
          externalId: tenant.stripeScheduleId || tenant.stripeSubscriptionId,
          planCode: tenant.plan.code,
          amountCents: 0,
          currency: tenant.plan.currency,
          status: "PROCESSED",
        },
      });

      return NextResponse.json({
        ok: true,
        mode: "SCHEDULE_CANCELLED",
        message: `Cambio programado cancelado. Seguirás con tu plan ${tenant.plan.name}.`,
      });
    }

    const targetCode = String(body.planCode || "").toUpperCase() as PlanCode;
    if (!Object.values(PlanCode).includes(targetCode)) {
      return NextResponse.json({ error: "Plan inválido" }, { status: 400 });
    }

    const targetPlan = await prisma.plan.findUnique({ where: { code: targetCode } });
    if (!targetPlan) {
      return NextResponse.json({ error: "Plan no encontrado" }, { status: 404 });
    }

    if (tenant.subscriptionStatus === SubscriptionStatus.PAST_DUE) {
      return NextResponse.json(
        {
          error:
            "Tienes un pago vencido. Actualiza tu método de pago en el portal de Stripe antes de cambiar de plan.",
          requiresPaymentAction: true,
        },
        { status: 400 }
      );
    }

    // Selecting current plan while a downgrade is scheduled -> cancel the scheduled downgrade
    if (targetPlan.id === tenant.planId && tenant.pendingPlanId) {
      if (
        stripeConfigured &&
        tenant.stripeScheduleId &&
        !tenant.stripeScheduleId.startsWith("sim_sched_")
      ) {
        await releaseStripeSubscriptionSchedule(tenant.stripeScheduleId);
      }

      await prisma.tenant.update({
        where: { id: tenant.id },
        data: {
          pendingPlanId: null,
          pendingPlanEffectiveAt: null,
          stripeScheduleId: null,
        },
      });

      await prisma.billingEvent.create({
        data: {
          tenantId: tenant.id,
          provider: stripeConfigured ? "STRIPE" : "SIMULATOR",
          eventType: "PLAN_DOWNGRADE_CANCELLED",
          externalId: tenant.stripeScheduleId || tenant.stripeSubscriptionId,
          planCode: tenant.plan.code,
          amountCents: 0,
          currency: tenant.plan.currency,
          status: "PROCESSED",
        },
      });

      return NextResponse.json({
        ok: true,
        mode: "SCHEDULE_CANCELLED",
        message: `Cambio programado cancelado. Mantienes tu plan ${tenant.plan.name}.`,
      });
    }

    if (
      targetPlan.id === tenant.planId &&
      tenant.subscriptionStatus === SubscriptionStatus.ACTIVE &&
      !tenant.cancelAtPeriodEnd
    ) {
      return NextResponse.json({ error: "Ya cuentas con este plan activo." }, { status: 400 });
    }

    const hasRealStripeSubscription =
      stripeConfigured &&
      Boolean(tenant.stripeSubscriptionId) &&
      !isSimulatedSubscriptionId(tenant.stripeSubscriptionId) &&
      (tenant.subscriptionStatus === SubscriptionStatus.ACTIVE ||
        tenant.subscriptionStatus === SubscriptionStatus.TRIALING);
    const hasSimulatorSubscription =
      !stripeConfigured &&
      (tenant.subscriptionStatus === SubscriptionStatus.ACTIVE ||
        (tenant.subscriptionStatus === SubscriptionStatus.TRIALING &&
          Boolean(tenant.stripeSubscriptionId)));

    if (!hasRealStripeSubscription && !hasSimulatorSubscription) {
      return NextResponse.json(
        {
          error:
            "No tienes una suscripción activa para modificar. Usa el checkout para suscribirte primero.",
        },
        { status: 400 }
      );
    }

    if (targetPlan.id === tenant.planId && tenant.cancelAtPeriodEnd) {
      if (hasRealStripeSubscription && tenant.stripeSubscriptionId) {
        await getStripeClient().subscriptions.update(tenant.stripeSubscriptionId, {
          cancel_at_period_end: false,
        });
      }

      await prisma.tenant.update({
        where: { id: tenant.id },
        data: {
          cancelAtPeriodEnd: false,
        },
      });

      await prisma.billingEvent.create({
        data: {
          tenantId: tenant.id,
          provider: stripeConfigured ? "STRIPE" : "SIMULATOR",
          eventType: "SUBSCRIPTION_REACTIVATED",
          externalId: tenant.stripeSubscriptionId,
          planCode: targetPlan.code,
          amountCents: 0,
          currency: targetPlan.currency,
          status: stripeConfigured ? "PROCESSED" : "SIMULATED",
        },
      });

      return NextResponse.json({
        ok: true,
        mode: "REACTIVATED",
        planCode: targetPlan.code,
        message: `Renovación automática reactivada para tu plan ${targetPlan.name}.`,
      });
    }

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(
      /\/+$/,
      ""
    );

    // 1. Confirmed TRIALING subscription -> switch plan immediately with no proration; charge still starts at trial end
    if (tenant.subscriptionStatus === SubscriptionStatus.TRIALING) {
      const impact = await getDowngradeResourceImpact(tenant.id, tenant.plan, targetPlan);
      if (impact.blockedByChannels) {
        return NextResponse.json(
          { error: impact.blockReason, code: "CHANNELS_EXCEED_LIMIT" },
          { status: 409 }
        );
      }

      if (hasRealStripeSubscription && tenant.stripeSubscriptionId) {
        const sub = await retrieveStripeSubscription(tenant.stripeSubscriptionId);
        const existingScheduleId = extractSubscriptionScheduleId(sub) || tenant.stripeScheduleId;
        if (existingScheduleId && !existingScheduleId.startsWith("sim_sched_")) {
          await releaseStripeSubscriptionSchedule(existingScheduleId);
        }

        const firstItem = sub.items?.data?.[0];
        if (!firstItem?.id) {
          throw new Error("No se encontró el item de la suscripción en Stripe.");
        }
        const targetPriceId = await ensureStripePriceIdForPlan(targetPlan);
        await updateStripeSubscriptionPlan({
          subscriptionId: sub.id,
          subscriptionItemId: firstItem.id,
          targetPriceId,
          prorationBehavior: "none",
          cancelAtPeriodEnd: false,
          metadata: {
            tenantId: tenant.id,
            tenantSlug: tenant.slug,
            planCode: targetPlan.code,
          },
        });
      }

      await prisma.tenant.update({
        where: { id: tenant.id },
        data: {
          planId: targetPlan.id,
          cancelAtPeriodEnd: false,
          pendingPlanId: null,
          pendingPlanEffectiveAt: null,
          stripeScheduleId: null,
        },
      });

      await prisma.billingEvent.create({
        data: {
          tenantId: tenant.id,
          provider: stripeConfigured ? "STRIPE" : "SIMULATOR",
          eventType: "PLAN_CHANGED_IN_TRIAL",
          externalId: tenant.stripeSubscriptionId,
          planCode: targetPlan.code,
          amountCents: 0,
          currency: targetPlan.currency,
          status: "PROCESSED",
          metadataJson: {
            fromPlanCode: tenant.plan.code,
            toPlanCode: targetPlan.code,
          },
        },
      });

      return NextResponse.json({
        ok: true,
        mode: "TRIAL_SWITCH",
        planCode: targetPlan.code,
        message: `Tu plan de prueba cambió a ${targetPlan.name}. Tu primer cobro seguirá realizándose al terminar la prueba gratis.`,
      });
    }

    // 2. ACTIVE UPGRADE -> immediate prorated update on existing subscription
    if (targetPlan.priceMonthlyCents > tenant.plan.priceMonthlyCents) {
      let amountPaidCents = 0;
      let invoiceDetails = {
        amountPaidCents: null as number | null,
        hostedInvoiceUrl: null as string | null,
        invoicePdf: null as string | null,
        currency: targetPlan.currency as string | null,
      };
      let nextPeriodEnd = tenant.currentPeriodEnd;

      if (hasRealStripeSubscription && tenant.stripeSubscriptionId) {
        const sub = await retrieveStripeSubscription(tenant.stripeSubscriptionId);
        const existingScheduleId = extractSubscriptionScheduleId(sub) || tenant.stripeScheduleId;
        if (existingScheduleId && !existingScheduleId.startsWith("sim_sched_")) {
          await releaseStripeSubscriptionSchedule(existingScheduleId);
        }

        const firstItem = sub.items?.data?.[0];
        if (!firstItem?.id) {
          throw new Error("No se encontró el item de la suscripción en Stripe.");
        }
        const targetPriceId = await ensureStripePriceIdForPlan(targetPlan);

        const nowUnix = Math.floor(Date.now() / 1000);
        const subPeriodEndUnix = extractSubscriptionPeriodEnd(sub)
          ? Math.floor(extractSubscriptionPeriodEnd(sub)!.getTime() / 1000)
          : null;
        const rawProrationDate =
          typeof body.prorationDate === "number" && Number.isInteger(body.prorationDate)
            ? body.prorationDate
            : null;
        const validProrationDate =
          rawProrationDate &&
          rawProrationDate >= nowUnix - 600 &&
          rawProrationDate <= nowUnix + 60 &&
          (!subPeriodEndUnix || rawProrationDate < subPeriodEndUnix)
            ? rawProrationDate
            : undefined;

        let updatedSub: Stripe.Subscription;
        try {
          updatedSub = await updateStripeSubscriptionPlan({
            subscriptionId: sub.id,
            subscriptionItemId: firstItem.id,
            targetPriceId,
            prorationBehavior: "always_invoice",
            paymentBehavior: "error_if_incomplete",
            prorationDate: validProrationDate,
            cancelAtPeriodEnd: false,
            metadata: {
              tenantId: tenant.id,
              tenantSlug: tenant.slug,
              planCode: targetPlan.code,
            },
          });
        } catch (err) {
          if (isStripePaymentError(err)) {
            return NextResponse.json(
              {
                error:
                  "No pudimos cobrar el prorrateo a tu tarjeta actual. Actualiza tu método de pago en el portal de Stripe e intenta de nuevo.",
                requiresPaymentAction: true,
              },
              { status: 402 }
            );
          }
          throw err;
        }

        nextPeriodEnd = extractSubscriptionPeriodEnd(updatedSub) || tenant.currentPeriodEnd;
        invoiceDetails = extractLatestInvoiceDetails(updatedSub);
        amountPaidCents = invoiceDetails.amountPaidCents ?? 0;
      }

      await prisma.tenant.update({
        where: { id: tenant.id },
        data: {
          planId: targetPlan.id,
          subscriptionStatus: SubscriptionStatus.ACTIVE,
          cancelAtPeriodEnd: false,
          currentPeriodEnd: nextPeriodEnd,
          pendingPlanId: null,
          pendingPlanEffectiveAt: null,
          stripeScheduleId: null,
          trialEndsAt: null,
        },
      });

      await prisma.billingEvent.create({
        data: {
          tenantId: tenant.id,
          provider: stripeConfigured ? "STRIPE" : "SIMULATOR",
          eventType: "PLAN_UPGRADED",
          externalId: tenant.stripeSubscriptionId,
          planCode: targetPlan.code,
          amountCents: amountPaidCents,
          currency: invoiceDetails.currency || targetPlan.currency,
          status: stripeConfigured ? "PROCESSED" : "SIMULATED",
          metadataJson: {
            fromPlanCode: tenant.plan.code,
            toPlanCode: targetPlan.code,
            hostedInvoiceUrl: invoiceDetails.hostedInvoiceUrl,
            invoicePdf: invoiceDetails.invoicePdf,
          },
        },
      });

      const notifyEmail = await resolveTenantOwnerEmail({
        tenantId: tenant.id,
        candidateEmails: [tenant.billingEmail, tenant.email],
      });
      if (notifyEmail) {
        try {
          await sendTransactionalEmail(
            notifyEmail,
            `Tu plan en Atendik mejoró a ${targetPlan.name} — ${tenant.name}`,
            `Hola,\n\nConfirmamos la mejora de "${tenant.name}" al plan ${targetPlan.name} ($${(
              targetPlan.priceMonthlyCents / 100
            ).toLocaleString("es-MX")} ${targetPlan.currency}/mes). Tus nuevos límites ya están activos.\n\nAdministra tu facturación aquí: ${appUrl}/dashboard/${tenant.slug}/billing`
          );
        } catch {
          // Non-fatal
        }
      }

      return NextResponse.json({
        ok: true,
        mode: "UPGRADE",
        planCode: targetPlan.code,
        message: `¡Listo! Mejoraste al plan ${targetPlan.name}. Tus nuevos límites ya están activos.`,
      });
    }

    // 3. ACTIVE DOWNGRADE -> enforce Option A channel check, then schedule for end of current billing period
    const impact = await getDowngradeResourceImpact(tenant.id, tenant.plan, targetPlan);
    if (impact.blockedByChannels) {
      return NextResponse.json(
        { error: impact.blockReason, code: "CHANNELS_EXCEED_LIMIT" },
        { status: 409 }
      );
    }

    let effectiveAt =
      tenant.currentPeriodEnd || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    let scheduleId = `sim_sched_${Date.now()}`;

    if (hasRealStripeSubscription && tenant.stripeSubscriptionId) {
      let sub = await retrieveStripeSubscription(tenant.stripeSubscriptionId);
      if (sub.cancel_at_period_end) {
        sub = await getStripeClient().subscriptions.update(sub.id, {
          cancel_at_period_end: false,
        });
      }
      const targetPriceId = await ensureStripePriceIdForPlan(targetPlan);
      const scheduled = await scheduleStripeSubscriptionDowngrade({
        subscription: sub,
        targetPriceId,
        metadata: {
          tenantId: tenant.id,
          tenantSlug: tenant.slug,
          planCode: targetPlan.code,
        },
      });
      effectiveAt = scheduled.effectiveAt;
      scheduleId = scheduled.schedule.id;
    }

    await prisma.tenant.update({
      where: { id: tenant.id },
      data: {
        pendingPlanId: targetPlan.id,
        pendingPlanEffectiveAt: effectiveAt,
        stripeScheduleId: scheduleId,
        cancelAtPeriodEnd: false,
      },
    });

    await prisma.billingEvent.create({
      data: {
        tenantId: tenant.id,
        provider: stripeConfigured ? "STRIPE" : "SIMULATOR",
        eventType: "PLAN_DOWNGRADE_SCHEDULED",
        externalId: scheduleId,
        planCode: targetPlan.code,
        amountCents: 0,
        currency: targetPlan.currency,
        status: stripeConfigured ? "PROCESSED" : "SIMULATED",
        metadataJson: {
          fromPlanCode: tenant.plan.code,
          toPlanCode: targetPlan.code,
          effectiveAt: effectiveAt.toISOString(),
          scheduleId,
        },
      },
    });

    const notifyEmail = await resolveTenantOwnerEmail({
      tenantId: tenant.id,
      candidateEmails: [tenant.billingEmail, tenant.email],
    });
    if (notifyEmail) {
      try {
        const dateLabel = effectiveAt.toLocaleDateString("es-MX", { dateStyle: "long" });
        await sendTransactionalEmail(
          notifyEmail,
          `Cambio de plan programado en Atendik — ${tenant.name}`,
          `Hola,\n\nProgramamos el cambio de "${tenant.name}" al plan ${targetPlan.name} para el ${dateLabel}.\n\nHasta esa fecha seguirás disfrutando de tu plan ${tenant.plan.name} sin cargos adicionales hoy. Puedes cancelar este cambio en cualquier momento desde: ${appUrl}/dashboard/${tenant.slug}/billing`
        );
      } catch {
        // Non-fatal
      }
    }

    return NextResponse.json({
      ok: true,
      mode: "DOWNGRADE_SCHEDULED",
      pendingPlanCode: targetPlan.code,
      effectiveAt: effectiveAt.toISOString(),
      message: `Cambio programado a ${targetPlan.name} para el ${effectiveAt.toLocaleDateString(
        "es-MX",
        { dateStyle: "medium" }
      )}. Seguirás en ${tenant.plan.name} hasta esa fecha.`,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error cambiando de plan" },
      { status: 500 }
    );
  }
}
