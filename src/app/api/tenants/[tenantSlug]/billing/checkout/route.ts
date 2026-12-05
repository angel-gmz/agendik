import { NextRequest, NextResponse } from "next/server";
import { PlanCode, SubscriptionStatus } from "@prisma/client";
import { AuthError, requireTenantAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  cancelStripeSubscription,
  createStripeCheckoutSession,
  ensureStripeCustomer,
  isStripeConfigured,
} from "@/lib/billing/stripe";

function resolveAppOrigin(request: NextRequest): string {
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const rawOrigin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    `${forwardedProto || request.nextUrl.protocol.replace(":", "")}://${
      forwardedHost || request.nextUrl.host
    }`;
  return rawOrigin.replace(/\/+$/, "");
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { session, tenant } = await requireTenantAccess(tenantSlug, ["OWNER", "ADMIN"]);
    const body = await request.json();
    const targetCode = String(body.planCode || "").toUpperCase() as PlanCode;
    const billingEmail = String(
      body.billingEmail || body.payerEmail || tenant.billingEmail || tenant.email || session.email || ""
    ).trim();

    if (!Object.values(PlanCode).includes(targetCode)) {
      return NextResponse.json({ error: "Plan inválido" }, { status: 400 });
    }

    const targetPlan = await prisma.plan.findUnique({ where: { code: targetCode } });
    if (!targetPlan) {
      return NextResponse.json({ error: "Plan no encontrado" }, { status: 404 });
    }

    if (
      tenant.plan.code === targetPlan.code &&
      tenant.subscriptionStatus === SubscriptionStatus.ACTIVE &&
      !tenant.cancelAtPeriodEnd
    ) {
      return NextResponse.json({ error: "Ya cuentas con este plan activo." }, { status: 400 });
    }

    // Free plan (only if priceMonthlyCents === 0)
    if (targetPlan.priceMonthlyCents === 0) {
      if (
        tenant.stripeSubscriptionId &&
        !tenant.stripeSubscriptionId.startsWith("stripe_sim_") &&
        !tenant.stripeSubscriptionId.startsWith("mp_sim_") &&
        isStripeConfigured()
      ) {
        try {
          await cancelStripeSubscription(tenant.stripeSubscriptionId, { immediate: true });
        } catch {
          // Proceed even if already cancelled on Stripe
        }
      }

      await prisma.tenant.update({
        where: { id: tenant.id },
        data: {
          planId: targetPlan.id,
          stripeSubscriptionId: null,
          cancelAtPeriodEnd: false,
          subscriptionStatus: SubscriptionStatus.ACTIVE,
          currentPeriodEnd: null,
          trialEndsAt: null,
        },
      });

      await prisma.billingEvent.create({
        data: {
          tenantId: tenant.id,
          provider: isStripeConfigured() ? "STRIPE" : "SIMULATOR",
          eventType: "PLAN_UPDATED_DIRECT",
          planCode: targetPlan.code,
          amountCents: 0,
          currency: targetPlan.currency,
          status: "PROCESSED",
        },
      });

      return NextResponse.json({
        ok: true,
        mode: "DIRECT",
        planCode: targetPlan.code,
        message: `Tu workspace cambió al plan ${targetPlan.name}.`,
      });
    }

    // Paid plan: Live Stripe Checkout or Local Simulator
    if (isStripeConfigured()) {
      const origin = resolveAppOrigin(request);
      const customerId = await ensureStripeCustomer({
        tenantId: tenant.id,
        tenantSlug: tenant.slug,
        tenantName: tenant.name,
        existingCustomerId: tenant.stripeCustomerId,
        email: billingEmail,
      });

      const checkoutSession = await createStripeCheckoutSession({
        tenantId: tenant.id,
        tenantSlug: tenant.slug,
        tenantName: tenant.name,
        customerId,
        planCode: targetPlan.code,
        planName: targetPlan.name,
        planDescription: targetPlan.description,
        amountCents: targetPlan.priceMonthlyCents,
        currency: targetPlan.currency,
        stripePriceId: targetPlan.stripePriceId,
        origin,
        previousSubscriptionId: tenant.stripeSubscriptionId || null,
      });

      await prisma.billingEvent.create({
        data: {
          tenantId: tenant.id,
          provider: "STRIPE",
          eventType: "SUBSCRIPTION_CHECKOUT_CREATED",
          externalId: checkoutSession.id,
          planCode: targetPlan.code,
          amountCents: targetPlan.priceMonthlyCents,
          currency: targetPlan.currency,
          status: "PENDING",
          metadataJson: {
            checkoutUrl: checkoutSession.url || null,
            checkoutSessionId: checkoutSession.id,
            previousSubscriptionId: tenant.stripeSubscriptionId || null,
          },
        },
      });

      return NextResponse.json({
        ok: true,
        mode: "STRIPE",
        checkoutSessionId: checkoutSession.id,
        planCode: targetPlan.code,
        planName: targetPlan.name,
        checkoutUrl: checkoutSession.url,
      });
    }

    // Local Simulator Mode (no STRIPE_SECRET_KEY configured)
    const nextMonth = new Date();
    nextMonth.setDate(nextMonth.getDate() + 30);
    const simId = `stripe_sim_${Date.now()}`;

    await prisma.tenant.update({
      where: { id: tenant.id },
      data: {
        planId: targetPlan.id,
        billingEmail: billingEmail || tenant.billingEmail || tenant.email,
        stripeSubscriptionId: simId,
        cancelAtPeriodEnd: false,
        subscriptionStatus: SubscriptionStatus.ACTIVE,
        currentPeriodEnd: nextMonth,
        trialEndsAt: null,
      },
    });

    await prisma.billingEvent.create({
      data: {
        tenantId: tenant.id,
        provider: "SIMULATOR",
        eventType: "SUBSCRIPTION_AUTHORIZED",
        externalId: simId,
        planCode: targetPlan.code,
        amountCents: targetPlan.priceMonthlyCents,
        currency: targetPlan.currency,
        status: "SIMULATED",
        metadataJson: { note: "Upgrade simulado sin STRIPE_SECRET_KEY" },
      },
    });

    return NextResponse.json({
      ok: true,
      mode: "SIMULATOR",
      planCode: targetPlan.code,
      message: `Plan actualizado a ${targetPlan.name} (modo simulador Stripe).`,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error procesando suscripción" },
      { status: 500 }
    );
  }
}
