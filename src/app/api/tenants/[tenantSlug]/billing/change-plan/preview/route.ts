import { NextRequest, NextResponse } from "next/server";
import { PlanCode, SubscriptionStatus } from "@prisma/client";
import { AuthError, requireTenantAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getDowngradeResourceImpact } from "@/lib/billing/entitlements";
import {
  ensureStripeCustomer,
  ensureStripePriceIdForPlan,
  extractSubscriptionPeriodEnd,
  extractSubscriptionPeriodStart,
  extractSubscriptionScheduleId,
  isSimulatedSubscriptionId,
  isStripeConfigured,
  previewStripeSubscriptionUpgrade,
  resolveCheckoutTrialEndUnix,
  retrieveStripeSubscription,
} from "@/lib/billing/stripe";

function serializePlan(plan: {
  id: string;
  code: PlanCode;
  name: string;
  priceMonthlyCents: number;
  currency: string;
  maxChannels: number;
  maxKnowledgeDocs: number;
  maxTeamMembers: number;
  monthlyMessageLimit: number;
  monthlyTokenLimit: number;
  allowByok: boolean;
}) {
  return {
    id: plan.id,
    code: plan.code,
    name: plan.name,
    priceMonthlyCents: plan.priceMonthlyCents,
    currency: plan.currency,
    maxChannels: plan.maxChannels,
    maxKnowledgeDocs: plan.maxKnowledgeDocs,
    maxTeamMembers: plan.maxTeamMembers,
    monthlyMessageLimit: plan.monthlyMessageLimit,
    monthlyTokenLimit: plan.monthlyTokenLimit,
    allowByok: plan.allowByok,
  };
}

function computeEstimatedProration(params: {
  currentPriceCents: number;
  targetPriceCents: number;
  periodStart: Date | null;
  periodEnd: Date | null;
}) {
  const nowMs = Date.now();
  const periodEndMs = params.periodEnd?.getTime() ?? nowMs + 30 * 24 * 60 * 60 * 1000;
  const periodStartMs =
    params.periodStart?.getTime() ?? periodEndMs - 30 * 24 * 60 * 60 * 1000;
  const totalMs = Math.max(1, periodEndMs - periodStartMs);
  const remainingMs = Math.max(0, Math.min(totalMs, periodEndMs - nowMs));
  const ratio = remainingMs / totalMs;

  const creditCents = -Math.round(params.currentPriceCents * ratio);
  const chargeCents = Math.round(params.targetPriceCents * ratio);
  const immediateDueCents = Math.max(0, creditCents + chargeCents);

  return { creditCents, chargeCents, taxCents: 0, immediateDueCents };
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { session, tenant } = await requireTenantAccess(tenantSlug, ["OWNER", "ADMIN"]);
    const body = await request.json().catch(() => ({}));
    const targetCode = String(body.planCode || "").toUpperCase() as PlanCode;

    if (!Object.values(PlanCode).includes(targetCode)) {
      return NextResponse.json({ error: "Plan inválido" }, { status: 400 });
    }

    const targetPlan = await prisma.plan.findUnique({ where: { code: targetCode } });
    if (!targetPlan) {
      return NextResponse.json({ error: "Plan no encontrado" }, { status: 404 });
    }

    if (tenant.subscriptionStatus === SubscriptionStatus.PAST_DUE) {
      return NextResponse.json({
        action: "PAST_DUE_BLOCKED",
        currentPlan: serializePlan(tenant.plan),
        targetPlan: serializePlan(targetPlan),
        error:
          "Tienes un pago vencido. Actualiza tu método de pago en el portal de Stripe antes de cambiar de plan.",
      });
    }

    const impact = await getDowngradeResourceImpact(tenant.id, tenant.plan, targetPlan);
    const stripeConfigured = isStripeConfigured();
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
    const hasLiveSubscription = hasRealStripeSubscription || hasSimulatorSubscription;

    // No live subscription yet (local trial, canceled, or paused) -> Checkout flow
    if (!hasLiveSubscription) {
      const trialEndUnix = resolveCheckoutTrialEndUnix(tenant);
      const trialTooShortForDeferral = Boolean(
        tenant.subscriptionStatus === SubscriptionStatus.TRIALING &&
          tenant.trialEndsAt &&
          tenant.trialEndsAt.getTime() > Date.now() &&
          !trialEndUnix
      );

      return NextResponse.json({
        action: "CHECKOUT",
        currentPlan: serializePlan(tenant.plan),
        targetPlan: serializePlan(targetPlan),
        immediateDueCents: trialEndUnix ? 0 : targetPlan.priceMonthlyCents,
        recurringAmountCents: targetPlan.priceMonthlyCents,
        currency: targetPlan.currency,
        trialEndAt: trialEndUnix ? new Date(trialEndUnix * 1000).toISOString() : null,
        trialTooShortForDeferral,
        impact,
      });
    }

    const isSamePlan = targetPlan.id === tenant.planId;
    if (isSamePlan && !tenant.cancelAtPeriodEnd && !tenant.pendingPlanId) {
      return NextResponse.json({ error: "Ya cuentas con este plan activo." }, { status: 400 });
    }

    if (isSamePlan && tenant.cancelAtPeriodEnd) {
      return NextResponse.json({
        action: "REACTIVATE",
        currentPlan: serializePlan(tenant.plan),
        targetPlan: serializePlan(targetPlan),
        immediateDueCents: 0,
        recurringAmountCents: targetPlan.priceMonthlyCents,
        currency: targetPlan.currency,
        nextRenewalAt: (tenant.currentPeriodEnd || tenant.trialEndsAt)?.toISOString() || null,
      });
    }

    // Confirmed Stripe / Simulator trial switch -> immediate switch, billing still starts at trial end
    if (tenant.subscriptionStatus === SubscriptionStatus.TRIALING) {
      return NextResponse.json({
        action: "TRIAL_SWITCH",
        currentPlan: serializePlan(tenant.plan),
        targetPlan: serializePlan(targetPlan),
        immediateDueCents: 0,
        recurringAmountCents: targetPlan.priceMonthlyCents,
        currency: targetPlan.currency,
        effectiveAt:
          tenant.trialEndsAt?.toISOString() ||
          tenant.currentPeriodEnd?.toISOString() ||
          null,
        impact,
      });
    }

    // Active subscription: Upgrade vs Downgrade
    if (targetPlan.priceMonthlyCents > tenant.plan.priceMonthlyCents) {
      const prorationDate = Math.floor(Date.now() / 1000);
      let creditCents = 0;
      let chargeCents = 0;
      let taxCents = 0;
      let immediateDueCents = 0;
      let currency = targetPlan.currency;
      let nextRenewalAt = tenant.currentPeriodEnd?.toISOString() || null;
      let isEstimate = false;

      if (hasRealStripeSubscription && tenant.stripeSubscriptionId) {
        const sub = await retrieveStripeSubscription(tenant.stripeSubscriptionId);
        const periodEnd = extractSubscriptionPeriodEnd(sub) || tenant.currentPeriodEnd;
        const periodStart = extractSubscriptionPeriodStart(sub);
        nextRenewalAt = periodEnd?.toISOString() || null;

        const scheduleId = extractSubscriptionScheduleId(sub);
        const firstItem = sub.items?.data?.[0];

        if (!scheduleId && firstItem?.id) {
          try {
            const customerId = await ensureStripeCustomer({
              tenantId: tenant.id,
              tenantSlug: tenant.slug,
              tenantName: tenant.name,
              existingCustomerId:
                typeof sub.customer === "string"
                  ? sub.customer
                  : sub.customer?.id || tenant.stripeCustomerId,
              email: tenant.billingEmail || tenant.email || session.email,
            });
            const targetPriceId = await ensureStripePriceIdForPlan(targetPlan);
            const preview = await previewStripeSubscriptionUpgrade({
              customerId,
              subscriptionId: sub.id,
              subscriptionItemId: firstItem.id,
              targetPriceId,
              prorationDate,
            });
            creditCents = preview.creditCents;
            chargeCents = preview.chargeCents;
            taxCents = preview.taxCents;
            immediateDueCents = preview.immediateDueCents;
            currency = preview.currency;
          } catch {
            const est = computeEstimatedProration({
              currentPriceCents: tenant.plan.priceMonthlyCents,
              targetPriceCents: targetPlan.priceMonthlyCents,
              periodStart,
              periodEnd,
            });
            creditCents = est.creditCents;
            chargeCents = est.chargeCents;
            taxCents = est.taxCents;
            immediateDueCents = est.immediateDueCents;
            isEstimate = true;
          }
        } else {
          const est = computeEstimatedProration({
            currentPriceCents: tenant.plan.priceMonthlyCents,
            targetPriceCents: targetPlan.priceMonthlyCents,
            periodStart,
            periodEnd,
          });
          creditCents = est.creditCents;
          chargeCents = est.chargeCents;
          taxCents = est.taxCents;
          immediateDueCents = est.immediateDueCents;
          isEstimate = true;
        }
      } else {
        const est = computeEstimatedProration({
          currentPriceCents: tenant.plan.priceMonthlyCents,
          targetPriceCents: targetPlan.priceMonthlyCents,
          periodStart: null,
          periodEnd: tenant.currentPeriodEnd,
        });
        creditCents = est.creditCents;
        chargeCents = est.chargeCents;
        taxCents = est.taxCents;
        immediateDueCents = est.immediateDueCents;
        isEstimate = true;
      }

      return NextResponse.json({
        action: "UPGRADE",
        currentPlan: serializePlan(tenant.plan),
        targetPlan: serializePlan(targetPlan),
        prorationDate,
        creditCents,
        chargeCents,
        taxCents,
        immediateDueCents,
        recurringAmountCents: targetPlan.priceMonthlyCents,
        nextRenewalAt,
        currency,
        isEstimate,
        clearsPendingDowngrade: Boolean(tenant.pendingPlanId),
        impact,
      });
    }

    // Downgrade (scheduled for end of current billing cycle)
    return NextResponse.json({
      action: "DOWNGRADE",
      currentPlan: serializePlan(tenant.plan),
      targetPlan: serializePlan(targetPlan),
      immediateDueCents: 0,
      recurringAmountCents: targetPlan.priceMonthlyCents,
      effectiveAt: tenant.currentPeriodEnd?.toISOString() || null,
      currency: targetPlan.currency,
      impact,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error previsualizando cambio de plan" },
      { status: 500 }
    );
  }
}
