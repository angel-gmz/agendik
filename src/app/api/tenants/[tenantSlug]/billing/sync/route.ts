import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireTenantAccess } from "@/lib/auth";
import { reconcileTenantPendingCheckouts } from "@/lib/billing/sync";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { tenant } = await requireTenantAccess(tenantSlug, ["OWNER", "ADMIN"]);
    const body = await request.json().catch(() => ({}));
    const checkoutPlanId =
      typeof body?.preapprovalPlanId === "string" && body.preapprovalPlanId.trim()
        ? body.preapprovalPlanId.trim()
        : null;

    const result = await reconcileTenantPendingCheckouts(tenant.id, {
      checkAlreadyProcessed: true,
      checkoutPlanId,
    });

    return NextResponse.json({
      ok: true,
      synced: result.synced,
      activatedPlanCode: result.activatedPlanCode,
      activatedPlanName: result.activatedPlanName,
      pendingCheckout: result.pendingCheckout,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error sincronizando suscripción" },
      { status: 500 }
    );
  }
}
