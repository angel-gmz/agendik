import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireTenantAccess } from "@/lib/auth";
import {
  createStripePortalSession,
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

    if (!isStripeConfigured()) {
      return NextResponse.json(
        { error: "Stripe no está configurado en este entorno." },
        { status: 400 }
      );
    }

    const origin = resolveAppOrigin(request);
    const customerId = await ensureStripeCustomer({
      tenantId: tenant.id,
      tenantSlug: tenant.slug,
      tenantName: tenant.name,
      existingCustomerId: tenant.stripeCustomerId,
      email: tenant.billingEmail || tenant.email || session.email,
    });

    const portalSession = await createStripePortalSession({
      customerId,
      returnUrl: `${origin}/dashboard/${tenant.slug}/billing`,
    });

    return NextResponse.json({
      ok: true,
      url: portalSession.url,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error abriendo portal de facturación" },
      { status: 500 }
    );
  }
}
