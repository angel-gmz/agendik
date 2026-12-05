import Stripe from "stripe";
import { PlanCode, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

let stripeSingleton: Stripe | null = null;

export function isStripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}

export function isStripeAutomaticTaxEnabled(): boolean {
  return process.env.STRIPE_AUTOMATIC_TAX?.trim().toLowerCase() === "true";
}

export function getStripeClient(): Stripe {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY no está configurado");
  }
  if (!stripeSingleton) {
    stripeSingleton = new Stripe(secretKey);
  }
  return stripeSingleton;
}

export function getStripeCurrency(overrideCurrency?: string | null): string {
  return (overrideCurrency || process.env.STRIPE_CURRENCY || "MXN").trim().toLowerCase();
}

export function getStripePriceIdForPlan(plan: {
  code: PlanCode;
  stripePriceId?: string | null;
}): string | null {
  const dbPrice = plan.stripePriceId?.trim();
  if (dbPrice && dbPrice.startsWith("price_")) {
    return dbPrice;
  }

  const envPrice = process.env[`STRIPE_PRICE_${plan.code}`]?.trim();
  if (envPrice && envPrice.startsWith("price_")) {
    return envPrice;
  }

  return null;
}

export function mapStripeStatusToSubscriptionStatus(
  status: Stripe.Subscription.Status | string | null | undefined
): SubscriptionStatus {
  switch (String(status || "").toLowerCase()) {
    case "active":
      return SubscriptionStatus.ACTIVE;
    case "trialing":
      return SubscriptionStatus.TRIALING;
    case "past_due":
    case "unpaid":
    case "incomplete":
      return SubscriptionStatus.PAST_DUE;
    case "paused":
      return SubscriptionStatus.PAUSED;
    case "canceled":
    case "incomplete_expired":
      return SubscriptionStatus.CANCELED;
    default:
      return SubscriptionStatus.PAST_DUE;
  }
}

export function extractSubscriptionPeriodEnd(sub: Stripe.Subscription): Date | null {
  const itemPeriodEnd = sub.items?.data?.[0]?.current_period_end;
  const legacyPeriodEnd = (sub as unknown as { current_period_end?: number | null })
    .current_period_end;
  const unixSeconds =
    typeof itemPeriodEnd === "number"
      ? itemPeriodEnd
      : typeof legacyPeriodEnd === "number"
      ? legacyPeriodEnd
      : null;

  return unixSeconds && unixSeconds > 0 ? new Date(unixSeconds * 1000) : null;
}

export function extractSubscriptionAmountAndCurrency(sub: Stripe.Subscription): {
  amountCents: number;
  currency: string;
} {
  const firstItem = sub.items?.data?.[0];
  const unitAmount = firstItem?.price?.unit_amount;
  const rawCurrency = firstItem?.price?.currency || sub.currency || "mxn";

  return {
    amountCents: typeof unitAmount === "number" ? unitAmount : 0,
    currency: rawCurrency.toUpperCase(),
  };
}

export function extractInvoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const parentSub = invoice.parent?.subscription_details?.subscription;
  if (typeof parentSub === "string" && parentSub) {
    return parentSub;
  }
  if (parentSub && typeof parentSub === "object" && "id" in parentSub && parentSub.id) {
    return parentSub.id;
  }

  const legacySub = (
    invoice as unknown as { subscription?: string | { id?: string } | null }
  ).subscription;
  if (typeof legacySub === "string" && legacySub) {
    return legacySub;
  }
  if (legacySub && typeof legacySub === "object" && typeof legacySub.id === "string") {
    return legacySub.id;
  }

  return null;
}

export async function ensureStripeCustomer(params: {
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  existingCustomerId?: string | null;
  email?: string | null;
}): Promise<string> {
  const stripe = getStripeClient();

  if (params.existingCustomerId) {
    try {
      const existing = await stripe.customers.retrieve(params.existingCustomerId);
      if (!existing.deleted) {
        return existing.id;
      }
    } catch (err) {
      const stripeErr = err as { code?: string; statusCode?: number };
      if (stripeErr.code !== "resource_missing" && stripeErr.statusCode !== 404) {
        throw err;
      }
    }
  }

  const cleanEmail = params.email?.trim() || undefined;
  const customer = await stripe.customers.create({
    email: cleanEmail,
    name: params.tenantName,
    metadata: {
      tenantId: params.tenantId,
      tenantSlug: params.tenantSlug,
    },
  });

  await prisma.tenant.update({
    where: { id: params.tenantId },
    data: {
      stripeCustomerId: customer.id,
      ...(cleanEmail ? { billingEmail: cleanEmail } : {}),
    },
  });

  return customer.id;
}

export async function createStripeCheckoutSession(params: {
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  customerId: string;
  planCode: PlanCode;
  planName: string;
  planDescription?: string | null;
  amountCents: number;
  currency?: string | null;
  stripePriceId?: string | null;
  origin: string;
  previousSubscriptionId?: string | null;
}): Promise<Stripe.Checkout.Session> {
  const stripe = getStripeClient();
  const cleanOrigin = params.origin.replace(/\/+$/, "");
  const resolvedPriceId = getStripePriceIdForPlan({
    code: params.planCode,
    stripePriceId: params.stripePriceId,
  });

  const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = resolvedPriceId
    ? { price: resolvedPriceId, quantity: 1 }
    : {
        price_data: {
          currency: getStripeCurrency(params.currency),
          unit_amount: params.amountCents,
          recurring: { interval: "month" },
          product_data: {
            name: `Atendik — Plan ${params.planName}`,
            description: params.planDescription || undefined,
            metadata: {
              planCode: params.planCode,
            },
          },
        },
        quantity: 1,
      };

  const sharedMetadata: Record<string, string> = {
    tenantId: params.tenantId,
    tenantSlug: params.tenantSlug,
    planCode: params.planCode,
    previousSubscriptionId: params.previousSubscriptionId || "",
  };

  const automaticTaxEnabled = isStripeAutomaticTaxEnabled();

  return stripe.checkout.sessions.create({
    mode: "subscription",
    customer: params.customerId,
    client_reference_id: params.tenantId,
    locale: "es-419",
    allow_promotion_codes: true,
    billing_address_collection: automaticTaxEnabled ? "required" : "auto",
    ...(automaticTaxEnabled ? { automatic_tax: { enabled: true } } : {}),
    tax_id_collection: { enabled: true },
    customer_update: {
      address: "auto",
      name: "auto",
    },
    line_items: [lineItem],
    metadata: sharedMetadata,
    subscription_data: {
      metadata: sharedMetadata,
    },
    success_url: `${cleanOrigin}/dashboard/${params.tenantSlug}/billing?stripe_status=success&session_id={CHECKOUT_SESSION_ID}&plan=${params.planCode}`,
    cancel_url: `${cleanOrigin}/dashboard/${params.tenantSlug}/billing?stripe_status=canceled`,
  });
}

export async function createStripePortalSession(params: {
  customerId: string;
  returnUrl: string;
}): Promise<Stripe.BillingPortal.Session> {
  const stripe = getStripeClient();
  return stripe.billingPortal.sessions.create({
    customer: params.customerId,
    return_url: params.returnUrl,
  });
}

export async function retrieveStripeCheckoutSession(
  sessionId: string
): Promise<Stripe.Checkout.Session> {
  const stripe = getStripeClient();
  return stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["subscription"],
  });
}

export async function retrieveStripeSubscription(
  subscriptionId: string
): Promise<Stripe.Subscription> {
  const stripe = getStripeClient();
  return stripe.subscriptions.retrieve(subscriptionId);
}

export async function cancelStripeSubscription(
  subscriptionId: string,
  options?: { immediate?: boolean }
): Promise<Stripe.Subscription> {
  const stripe = getStripeClient();
  if (options?.immediate) {
    return stripe.subscriptions.cancel(subscriptionId);
  }
  return stripe.subscriptions.update(subscriptionId, {
    cancel_at_period_end: true,
  });
}

export function constructStripeWebhookEvent(
  rawBody: string,
  signature: string | null
): Stripe.Event {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret) {
    throw new Error("STRIPE_WEBHOOK_SECRET no está configurado");
  }
  if (!signature) {
    throw new Error("Falta el encabezado stripe-signature");
  }
  const stripe = getStripeClient();
  return stripe.webhooks.constructEvent(rawBody, signature, secret);
}
