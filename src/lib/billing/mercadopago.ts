import crypto from "crypto";
import { PlanCode, SubscriptionStatus } from "@prisma/client";

const MP_API_BASE = "https://api.mercadopago.com";

export function isMercadoPagoConfigured(): boolean {
  return Boolean(process.env.MP_ACCESS_TOKEN?.trim());
}

export function getMercadoPagoCurrency(): string {
  return (process.env.MP_CURRENCY || "MXN").toUpperCase();
}

export interface MpPreapprovalResponse {
  id: string;
  preapproval_plan_id?: string;
  init_point?: string;
  sandbox_init_point?: string;
  status: string; // pending | authorized | paused | cancelled
  reason?: string;
  external_reference?: string;
  payer_email?: string;
  next_payment_date?: string;
  date_created?: string;
  last_modified?: string;
  auto_recurring?: {
    frequency: number;
    frequency_type: string;
    transaction_amount: number;
    currency_id: string;
  };
}

export interface MpPreapprovalPlanResponse {
  id: string;
  init_point: string;
  status: string;
  reason?: string;
}

export function mapMpStatusToSubscriptionStatus(mpStatus: string): SubscriptionStatus {
  switch (mpStatus?.toLowerCase()) {
    case "authorized":
      return SubscriptionStatus.ACTIVE;
    case "pending":
      return SubscriptionStatus.TRIALING;
    case "paused":
      return SubscriptionStatus.PAUSED;
    case "cancelled":
    case "canceled":
      return SubscriptionStatus.CANCELED;
    default:
      return SubscriptionStatus.PAST_DUE;
  }
}

/**
 * Creates a Mercado Pago subscription plan (POST /preapproval_plan) so customers
 * can pay directly on Mercado Pago's hosted checkout without providing payer_email upfront.
 */
export async function createMpSubscriptionPlan(params: {
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  planCode: PlanCode;
  planName: string;
  amountCents: number;
  currency?: string;
  backUrl: string;
}): Promise<MpPreapprovalPlanResponse> {
  const token = process.env.MP_ACCESS_TOKEN?.trim();
  if (!token) {
    throw new Error("MP_ACCESS_TOKEN no está configurado");
  }

  const currencyId = (params.currency || getMercadoPagoCurrency()).toUpperCase();
  const transactionAmount = Number((params.amountCents / 100).toFixed(2));

  const payload = {
    reason: `Atendik — Plan ${params.planName} (${params.tenantName})`,
    auto_recurring: {
      frequency: 1,
      frequency_type: "months",
      transaction_amount: transactionAmount,
      currency_id: currencyId,
    },
    back_url: params.backUrl,
  };

  const res = await fetch(`${MP_API_BASE}/preapproval_plan`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    const detail = data?.message || data?.cause?.[0]?.description || `HTTP ${res.status}`;
    throw new Error(`Error creando plan de suscripción en Mercado Pago: ${detail}`);
  }

  return data as MpPreapprovalPlanResponse;
}

export async function createMpSubscription(params: {
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  planCode: PlanCode;
  planName: string;
  amountCents: number;
  currency?: string;
  payerEmail: string;
  backUrl: string;
}): Promise<MpPreapprovalResponse> {
  const token = process.env.MP_ACCESS_TOKEN?.trim();
  if (!token) {
    throw new Error("MP_ACCESS_TOKEN no está configurado");
  }

  const currencyId = (params.currency || getMercadoPagoCurrency()).toUpperCase();
  const transactionAmount = Number((params.amountCents / 100).toFixed(2));

  const payload = {
    reason: `Atendik — Plan ${params.planName} (${params.tenantName})`,
    external_reference: `${params.tenantId}:${params.planCode}`,
    payer_email: params.payerEmail,
    auto_recurring: {
      frequency: 1,
      frequency_type: "months",
      transaction_amount: transactionAmount,
      currency_id: currencyId,
    },
    back_url: params.backUrl,
    status: "pending",
  };

  const res = await fetch(`${MP_API_BASE}/preapproval`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    const detail = data?.message || data?.cause?.[0]?.description || `HTTP ${res.status}`;
    throw new Error(`Error creando suscripción en Mercado Pago: ${detail}`);
  }

  return data as MpPreapprovalResponse;
}

export async function getMpSubscription(preapprovalId: string): Promise<MpPreapprovalResponse> {
  const token = process.env.MP_ACCESS_TOKEN?.trim();
  if (!token) {
    throw new Error("MP_ACCESS_TOKEN no está configurado");
  }

  const res = await fetch(`${MP_API_BASE}/preapproval/${encodeURIComponent(preapprovalId)}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.message || `Error consultando preapproval ${preapprovalId}`);
  }

  return data as MpPreapprovalResponse;
}

export async function searchMpSubscriptionsByPlan(
  preapprovalPlanId: string
): Promise<MpPreapprovalResponse[]> {
  const token = process.env.MP_ACCESS_TOKEN?.trim();
  if (!token) {
    throw new Error("MP_ACCESS_TOKEN no está configurado");
  }

  const url = `${MP_API_BASE}/preapproval/search?preapproval_plan_id=${encodeURIComponent(
    preapprovalPlanId
  )}`;
  const res = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(8000),
  });

  const data = await res.json();
  if (!res.ok) {
    const detail = data?.message || data?.cause?.[0]?.description || `HTTP ${res.status}`;
    throw new Error(`Error buscando suscripciones de plan ${preapprovalPlanId}: ${detail}`);
  }

  return Array.isArray(data?.results) ? (data.results as MpPreapprovalResponse[]) : [];
}

export interface MpAuthorizedPaymentResponse {
  id: string;
  preapproval_id?: string;
  status: string;
  transaction_amount?: number;
  currency_id?: string;
  external_reference?: string;
}

export async function getMpAuthorizedPayment(
  authorizedPaymentId: string
): Promise<MpAuthorizedPaymentResponse> {
  const token = process.env.MP_ACCESS_TOKEN?.trim();
  if (!token) {
    throw new Error("MP_ACCESS_TOKEN no está configurado");
  }

  const res = await fetch(
    `${MP_API_BASE}/authorized_payments/${encodeURIComponent(authorizedPaymentId)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );

  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      data?.message || `Error consultando authorized_payment ${authorizedPaymentId}`
    );
  }

  return data as MpAuthorizedPaymentResponse;
}

export async function cancelMpSubscription(preapprovalId: string): Promise<MpPreapprovalResponse> {
  const token = process.env.MP_ACCESS_TOKEN?.trim();
  if (!token) {
    throw new Error("MP_ACCESS_TOKEN no está configurado");
  }

  const res = await fetch(`${MP_API_BASE}/preapproval/${encodeURIComponent(preapprovalId)}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ status: "cancelled" }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.message || `Error cancelando suscripción ${preapprovalId}`);
  }

  return data as MpPreapprovalResponse;
}

export type MpWebhookSignatureFailureReason =
  | "missing_secret"
  | "missing_x_signature"
  | "invalid_x_signature_format"
  | "hash_mismatch";

/**
 * Verifies Mercado Pago webhook signature (x-signature header: "ts=...,v1=...").
 * Follows Mercado Pago's manifest specification by omitting absent components
 * and testing query data.id first, then body data.id as fallback.
 */
export function verifyMpWebhookSignature(params: {
  xSignature: string | null;
  xRequestId: string | null;
  queryDataId: string | null;
  bodyDataId?: string | null;
  dataId?: string | null;
}): { valid: boolean; reason?: MpWebhookSignatureFailureReason } {
  const secret = process.env.MP_WEBHOOK_SECRET?.trim();
  if (!secret) {
    if (process.env.NODE_ENV === "production" && isMercadoPagoConfigured()) {
      return { valid: false, reason: "missing_secret" };
    }
    return { valid: true };
  }
  if (!params.xSignature) {
    return { valid: false, reason: "missing_x_signature" };
  }

  const parts: Record<string, string> = {};
  for (const rawEntry of params.xSignature.split(",")) {
    const entry = rawEntry.trim();
    const eqIndex = entry.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = entry.slice(0, eqIndex).trim();
    const val = entry.slice(eqIndex + 1).trim();
    if (key) {
      parts[key] = val;
    }
  }

  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) {
    return { valid: false, reason: "invalid_x_signature_format" };
  }

  const buildManifest = (idVal?: string | null) => {
    const segs: string[] = [];
    if (idVal) segs.push(`id:${idVal.toLowerCase()};`);
    if (params.xRequestId) segs.push(`request-id:${params.xRequestId};`);
    segs.push(`ts:${ts};`);
    return segs.join("");
  };

  const candidates = Array.from(
    new Set([
      buildManifest(params.queryDataId),
      buildManifest(params.bodyDataId ?? params.dataId),
      buildManifest(null),
    ])
  );

  const expectedBuf = Buffer.from(v1, "utf8");

  for (const manifest of candidates) {
    const computed = crypto.createHmac("sha256", secret).update(manifest).digest("hex");
    const computedBuf = Buffer.from(computed, "utf8");
    if (computedBuf.length !== expectedBuf.length) {
      continue;
    }
    try {
      if (crypto.timingSafeEqual(computedBuf, expectedBuf)) {
        return { valid: true };
      }
    } catch {
      // Ignore comparison errors and try next candidate
    }
  }

  return { valid: false, reason: "hash_mismatch" };
}

export function parseExternalReference(ref?: string | null): {
  tenantId: string;
  planCode: PlanCode;
} | null {
  if (!ref || !ref.includes(":")) return null;
  const [tenantId, rawCode] = ref.split(":");
  if (!tenantId || !Object.values(PlanCode).includes(rawCode as PlanCode)) {
    return null;
  }
  return { tenantId, planCode: rawCode as PlanCode };
}
