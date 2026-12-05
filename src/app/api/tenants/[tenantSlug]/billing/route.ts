import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireTenantAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTenantUsageSummary } from "@/lib/usage";
import {
  getSubscriptionAccessStatus,
  getTenantResourceCounts,
} from "@/lib/billing/entitlements";
import { isStripeConfigured } from "@/lib/billing/stripe";
import {
  reconcileTenantPendingCheckouts,
  type ReconcileCheckoutsResult,
} from "@/lib/billing/sync";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const accessResult = await requireTenantAccess(tenantSlug);
    let tenant = accessResult.tenant;

    let syncResult: ReconcileCheckoutsResult = {
      synced: false,
      activatedPlanCode: null,
      activatedPlanName: null,
      pendingCheckout: null,
    };

    try {
      syncResult = await reconcileTenantPendingCheckouts(tenant.id);
      if (syncResult.synced) {
        const refreshed = await prisma.tenant.findUnique({
          where: { id: tenant.id },
          include: { plan: true, agentConfig: true },
        });
        if (refreshed) {
          tenant = refreshed;
        }
      }
    } catch (err) {
      console.warn(
        `[billing] reconcileTenantPendingCheckouts failed for tenant=${tenant.slug}: ${
          err instanceof Error ? err.message : String(err)
        }`
      );
    }

    const [usage, resources, plans, events] = await Promise.all([
      getTenantUsageSummary(tenant.id),
      getTenantResourceCounts(tenant.id),
      prisma.plan.findMany({ orderBy: { priceMonthlyCents: "asc" } }),
      prisma.billingEvent.findMany({
        where: { tenantId: tenant.id },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
    ]);

    const access = getSubscriptionAccessStatus(tenant);

    return NextResponse.json({
      stripeConfigured: isStripeConfigured(),
      pendingCheckout: syncResult.pendingCheckout,
      justActivatedPlan:
        syncResult.synced && syncResult.activatedPlanCode && syncResult.activatedPlanName
          ? { code: syncResult.activatedPlanCode, name: syncResult.activatedPlanName }
          : null,
      subscription: {
        status: tenant.subscriptionStatus,
        stripeCustomerId: tenant.stripeCustomerId,
        stripeSubscriptionId: tenant.stripeSubscriptionId,
        billingEmail: tenant.billingEmail || tenant.mpPayerEmail || tenant.email,
        cancelAtPeriodEnd: tenant.cancelAtPeriodEnd,
        currentPeriodEnd: tenant.currentPeriodEnd,
        trialEndsAt: tenant.trialEndsAt,
        ...access,
      },
      currentPlan: tenant.plan,
      usage: {
        month: usage.month,
        messagesCount: usage.messagesCount,
        totalTokens: usage.totalTokens,
        appointmentsCreated: usage.appointmentsCreated,
        activeChannels: resources.activeChannels,
        knowledgeDocs: resources.knowledgeDocs,
        teamMembers: resources.teamMembers,
      },
      plans,
      events,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Error cargando facturación" }, { status: 500 });
  }
}
