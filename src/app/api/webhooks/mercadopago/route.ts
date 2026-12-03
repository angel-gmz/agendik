import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getMpAuthorizedPayment,
  getMpSubscription,
  isMercadoPagoConfigured,
  parseExternalReference,
  verifyMpWebhookSignature,
} from "@/lib/billing/mercadopago";
import { applyMpPreapprovalToTenant } from "@/lib/billing/sync";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const url = request.nextUrl;

    const topic = String(
      body.type || body.topic || url.searchParams.get("type") || url.searchParams.get("topic") || ""
    );
    const queryDataId = url.searchParams.get("data.id");
    const bodyDataId = body?.data?.id != null ? String(body.data.id) : null;
    const dataId = String(bodyDataId || queryDataId || url.searchParams.get("id") || "");

    console.info(`[mp-webhook] incoming topic=${topic} dataId=${dataId}`);

    const sig = verifyMpWebhookSignature({
      xSignature: request.headers.get("x-signature"),
      xRequestId: request.headers.get("x-request-id"),
      queryDataId,
      bodyDataId,
    });

    if (!sig.valid) {
      console.warn(
        `[mp-webhook] 401 invalid signature reason=${sig.reason} topic=${topic} queryDataId=${
          queryDataId || ""
        } bodyDataId=${bodyDataId || ""} hasHeader=${Boolean(
          request.headers.get("x-signature")
        )} hasRequestId=${Boolean(request.headers.get("x-request-id"))}`
      );
      return NextResponse.json({ error: "Firma de webhook inválida" }, { status: 401 });
    }

    if (!dataId) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    if (
      topic.includes("preapproval") ||
      topic === "subscription_preapproval" ||
      topic === "subscription_authorized_payment"
    ) {
      if (!isMercadoPagoConfigured()) {
        return NextResponse.json({ ok: true, simulated: true });
      }

      let preapprovalId = dataId;
      let authorizedPaymentStatus: string | null = null;

      if (topic === "subscription_authorized_payment") {
        const authorizedPayment = await getMpAuthorizedPayment(dataId);
        authorizedPaymentStatus = authorizedPayment.status || null;
        if (!authorizedPayment.preapproval_id) {
          return NextResponse.json({
            ok: true,
            ignored: "authorized_payment sin preapproval_id",
          });
        }
        preapprovalId = authorizedPayment.preapproval_id;
      }

      const preapproval = await getMpSubscription(preapprovalId);
      let tenant = null;
      let targetPlan = null;
      let previousPreapprovalIdHint: string | null = null;

      const parsedRef = parseExternalReference(preapproval.external_reference);
      if (parsedRef) {
        [tenant, targetPlan] = await Promise.all([
          prisma.tenant.findUnique({ where: { id: parsedRef.tenantId } }),
          prisma.plan.findUnique({ where: { code: parsedRef.planCode } }),
        ]);
      }

      // Fallback for preapproval_plan checkouts (no external_reference on preapproval)
      if ((!tenant || !targetPlan) && preapproval.preapproval_plan_id) {
        const checkoutEvent = await prisma.billingEvent.findFirst({
          where: { externalId: preapproval.preapproval_plan_id },
          orderBy: { createdAt: "desc" },
        });
        if (checkoutEvent) {
          const meta = checkoutEvent.metadataJson as {
            previousPreapprovalId?: string | null;
          } | null;
          previousPreapprovalIdHint = meta?.previousPreapprovalId ?? null;
          tenant = await prisma.tenant.findUnique({ where: { id: checkoutEvent.tenantId } });
          if (checkoutEvent.planCode) {
            targetPlan = await prisma.plan.findUnique({ where: { code: checkoutEvent.planCode } });
          }
        }
        if (!tenant) {
          const byPlanId = await prisma.tenant.findFirst({
            where: { mpPreapprovalId: preapproval.preapproval_plan_id },
            include: { plan: true },
          });
          if (byPlanId) {
            tenant = byPlanId;
            targetPlan = targetPlan || byPlanId.plan;
          }
        }
      }

      // Fallback by existing subscription preapproval.id (e.g. renewal or cancellation)
      if (!tenant) {
        const bySubId = await prisma.tenant.findFirst({
          where: { mpPreapprovalId: preapproval.id },
          include: { plan: true },
        });
        if (bySubId) {
          tenant = bySubId;
          targetPlan = targetPlan || bySubId.plan;
        }
      }

      if (!tenant || !targetPlan) {
        console.warn(
          `[mp-webhook] ignored: tenant/plan not found preapprovalId=${preapproval.id} planId=${
            preapproval.preapproval_plan_id || ""
          } extRef=${preapproval.external_reference || ""}`
        );
        return NextResponse.json({ ok: true, ignored: "tenant o plan no encontrado" });
      }

      await applyMpPreapprovalToTenant({
        preapproval,
        tenant,
        targetPlan,
        source: "WEBHOOK",
        topic,
        externalEventId: dataId,
        authorizedPaymentStatus,
        previousPreapprovalIdHint,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[mp-webhook] error processing webhook:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error procesando webhook Mercado Pago" },
      { status: 500 }
    );
  }
}
