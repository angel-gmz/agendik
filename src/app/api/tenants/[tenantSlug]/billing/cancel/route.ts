import { NextRequest, NextResponse } from "next/server";
import { SubscriptionStatus } from "@prisma/client";
import { AuthError, requireTenantAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  cancelStripeSubscription,
  extractSubscriptionPeriodEnd,
  isSimulatedSubscriptionId,
  isStripeConfigured,
  releaseStripeSubscriptionSchedule,
} from "@/lib/billing/stripe";
import { resolveTenantOwnerEmail } from "@/lib/billing/sync";
import { sendTransactionalEmail } from "@/lib/notifications";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { tenant } = await requireTenantAccess(tenantSlug, ["OWNER", "ADMIN"]);
    const body = await request.json().catch(() => ({}));
    const immediate = Boolean(body?.immediate);

    const isRealStripeSubscription =
      Boolean(tenant.stripeSubscriptionId) &&
      !isSimulatedSubscriptionId(tenant.stripeSubscriptionId) &&
      isStripeConfigured();

    if (
      isRealStripeSubscription &&
      tenant.stripeScheduleId &&
      !tenant.stripeScheduleId.startsWith("sim_sched_")
    ) {
      await releaseStripeSubscriptionSchedule(tenant.stripeScheduleId);
    }

    if (isRealStripeSubscription && tenant.stripeSubscriptionId) {
      const updatedSub = await cancelStripeSubscription(tenant.stripeSubscriptionId, {
        immediate,
      });

      if (!immediate) {
        const periodEnd = extractSubscriptionPeriodEnd(updatedSub) || tenant.currentPeriodEnd;
        const nextStatus =
          tenant.subscriptionStatus === SubscriptionStatus.TRIALING
            ? SubscriptionStatus.TRIALING
            : SubscriptionStatus.ACTIVE;

        await prisma.tenant.update({
          where: { id: tenant.id },
          data: {
            subscriptionStatus: nextStatus,
            cancelAtPeriodEnd: true,
            currentPeriodEnd: periodEnd,
            pendingPlanId: null,
            pendingPlanEffectiveAt: null,
            stripeScheduleId: null,
          },
        });

        await prisma.billingEvent.create({
          data: {
            tenantId: tenant.id,
            provider: "STRIPE",
            eventType: "SUBSCRIPTION_CANCEL_SCHEDULED",
            externalId: tenant.stripeSubscriptionId,
            planCode: tenant.plan.code,
            amountCents: 0,
            currency: tenant.plan.currency,
            status: "PROCESSED",
            metadataJson: {
              periodEnd: periodEnd?.toISOString() || null,
            },
          },
        });

        const notifyEmail = await resolveTenantOwnerEmail({
          tenantId: tenant.id,
          candidateEmails: [tenant.billingEmail, tenant.email],
        });
        if (notifyEmail) {
          try {
            const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(
              /\/+$/,
              ""
            );
            const dateLabel = periodEnd
              ? periodEnd.toLocaleDateString("es-MX", { dateStyle: "long" })
              : "el final del periodo actual";
            await sendTransactionalEmail(
              notifyEmail,
              `Cancelación programada en Atendik — ${tenant.name}`,
              `Hola,\n\nConfirmamos la cancelación de la renovación automática de "${tenant.name}". Tu plan ${tenant.plan.name} seguirá activo hasta ${dateLabel}.\n\nSi deseas reactivarla antes de esa fecha, puedes hacerlo desde tu panel: ${appUrl}/dashboard/${tenant.slug}/billing`
            );
          } catch {
            // Non-fatal
          }
        }

        return NextResponse.json({
          ok: true,
          cancelAtPeriodEnd: true,
          currentPeriodEnd: periodEnd,
          message: periodEnd
            ? `Renovación cancelada. Tu acceso seguirá activo hasta el ${periodEnd.toLocaleDateString(
                "es-MX",
                { dateStyle: "medium" }
              )}.`
            : "Renovación cancelada al final del periodo actual.",
        });
      }
    }

    const previousSubId = tenant.stripeSubscriptionId || tenant.mpPreapprovalId;

    await prisma.tenant.update({
      where: { id: tenant.id },
      data: {
        stripeSubscriptionId: null,
        mpPreapprovalId: null,
        cancelAtPeriodEnd: false,
        pendingPlanId: null,
        pendingPlanEffectiveAt: null,
        stripeScheduleId: null,
        subscriptionStatus: SubscriptionStatus.CANCELED,
        currentPeriodEnd: null,
        trialEndsAt: null,
      },
    });

    await prisma.billingEvent.create({
      data: {
        tenantId: tenant.id,
        provider: isStripeConfigured() ? "STRIPE" : "SIMULATOR",
        eventType: "SUBSCRIPTION_CANCELLED",
        externalId: previousSubId,
        planCode: tenant.plan.code,
        amountCents: 0,
        currency: tenant.plan.currency,
        status: "PROCESSED",
      },
    });

    const notifyEmail = await resolveTenantOwnerEmail({
      tenantId: tenant.id,
      candidateEmails: [tenant.billingEmail, tenant.mpPayerEmail, tenant.email],
    });
    if (notifyEmail) {
      try {
        const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(
          /\/+$/,
          ""
        );
        await sendTransactionalEmail(
          notifyEmail,
          `Suscripción cancelada en Atendik — ${tenant.name}`,
          `Hola,\n\nConfirmamos que tu suscripción de "${tenant.name}" fue cancelada. Puedes reactivar un plan cuando quieras en: ${appUrl}/dashboard/${tenant.slug}/billing`
        );
      } catch {
        // Non-fatal
      }
    }

    return NextResponse.json({
      ok: true,
      cancelAtPeriodEnd: false,
      message: "Suscripción cancelada. Puedes reactivar cualquier plan cuando quieras.",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error cancelando suscripción" },
      { status: 500 }
    );
  }
}
