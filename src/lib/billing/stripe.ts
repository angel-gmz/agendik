import Stripe from "stripe";
import { PlanCode, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

let stripeSingleton: Stripe | null = null;

export const MIN_STRIPE_TRIAL_END_BUFFER_MS = (48 * 60 + 5) * 60 * 1000;

export function isSimulatedSubscriptionId(id?: string | null): boolean {
  if (!id) return false;
  return id.startsWith("stripe_sim_") || id.startsWith("mp_sim_");
}

export function resolveCheckoutTrialEndUnix(tenant: {
  subscriptionStatus: SubscriptionStatus;
  trialEndsAt: Date | null;
}): number | null {
  if (tenant.subscriptionStatus !== SubscriptionStatus.TRIALING || !tenant.trialEndsAt) {
    return null;
  }
  const remainingMs = tenant.trialEndsAt.getTime() - Date.now();
  if (remainingMs < MIN_STRIPE_TRIAL_END_BUFFER_MS) {
    return null;
  }
  return Math.floor(tenant.trialEndsAt.getTime() / 1000);
}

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

export async function ensureStripePriceIdForPlan(plan: {
  id: string;
  code: PlanCode;
  name: string;
  description?: string | null;
  priceMonthlyCents: number;
  currency: string;
  stripeProductId?: string | null;
  stripePriceId?: string | null;
}): Promise<string> {
  const existingPriceId = getStripePriceIdForPlan(plan);
  if (existingPriceId) {
    return existingPriceId;
  }

  const stripe = getStripeClient();
  const currency = getStripeCurrency(plan.currency);
  const activeProducts = await stripe.products.list({ active: true, limit: 100 });

  let product: Stripe.Product | null = null;
  if (plan.stripeProductId) {
    product = activeProducts.data.find((p) => p.id === plan.stripeProductId) || null;
  }
  if (!product) {
    product =
      activeProducts.data.find((p) => p.metadata?.planCode === plan.code) || null;
  }
  if (!product) {
    product = await stripe.products.create({
      name: `Atendik — Plan ${plan.name}`,
      description: plan.description || undefined,
      tax_code: "txcd_10000000",
      metadata: {
        planCode: plan.code,
        app: "atendik",
      },
    });
  }

  const activePrices = await stripe.prices.list({
    product: product.id,
    active: true,
    limit: 100,
  });

  let price =
    activePrices.data.find(
      (pr) =>
        pr.unit_amount === plan.priceMonthlyCents &&
        pr.currency === currency &&
        pr.recurring?.interval === "month"
    ) || null;

  if (!price) {
    const lookupKey = `atendik_${plan.code.toLowerCase()}_monthly_${currency}`;
    price = await stripe.prices.create({
      product: product.id,
      currency,
      unit_amount: plan.priceMonthlyCents,
      recurring: { interval: "month" },
      lookup_key: lookupKey,
      transfer_lookup_key: true,
      metadata: { planCode: plan.code },
    });
  }

  if (product.default_price !== price.id) {
    await stripe.products.update(product.id, { default_price: price.id });
  }

  await prisma.plan.update({
    where: { id: plan.id },
    data: {
      stripeProductId: product.id,
      stripePriceId: price.id,
    },
  });

  return price.id;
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

export function extractSubscriptionPeriodStart(sub: Stripe.Subscription): Date | null {
  const itemPeriodStart = sub.items?.data?.[0]?.current_period_start;
  const legacyPeriodStart = (sub as unknown as { current_period_start?: number | null })
    .current_period_start;
  const unixSeconds =
    typeof itemPeriodStart === "number"
      ? itemPeriodStart
      : typeof legacyPeriodStart === "number"
      ? legacyPeriodStart
      : null;

  return unixSeconds && unixSeconds > 0 ? new Date(unixSeconds * 1000) : null;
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

export function extractSubscriptionTrialEnd(sub: Stripe.Subscription): Date | null {
  return sub.trial_end && sub.trial_end > 0 ? new Date(sub.trial_end * 1000) : null;
}

export function extractSubscriptionScheduleId(sub: Stripe.Subscription): string | null {
  if (typeof sub.schedule === "string" && sub.schedule) {
    return sub.schedule;
  }
  if (sub.schedule && typeof sub.schedule === "object" && "id" in sub.schedule && sub.schedule.id) {
    return sub.schedule.id;
  }
  return null;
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
  trialEndUnix?: number | null;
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
      ...(params.trialEndUnix ? { trial_end: params.trialEndUnix } : {}),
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

export async function previewStripeSubscriptionUpgrade(params: {
  customerId: string;
  subscriptionId: string;
  subscriptionItemId: string;
  targetPriceId: string;
  prorationDate: number;
}): Promise<{
  prorationDate: number;
  creditCents: number;
  chargeCents: number;
  taxCents: number;
  immediateDueCents: number;
  currency: string;
}> {
  const stripe = getStripeClient();
  const preview = await stripe.invoices.createPreview({
    customer: params.customerId,
    subscription: params.subscriptionId,
    subscription_details: {
      items: [{ id: params.subscriptionItemId, price: params.targetPriceId }],
      proration_date: params.prorationDate,
      proration_behavior: "always_invoice",
      cancel_at_period_end: false,
    },
  });

  const prorationLines = preview.lines.data.filter((line) =>
    Boolean(line.parent?.subscription_item_details?.proration)
  );

  let creditCents = 0;
  let chargeCents = 0;
  let taxCents = 0;

  for (const line of prorationLines) {
    if (line.amount < 0) {
      creditCents += line.amount;
    } else if (line.amount > 0) {
      chargeCents += line.amount;
    }
    if (Array.isArray(line.taxes)) {
      for (const t of line.taxes) {
        taxCents += t.amount;
      }
    }
  }

  return {
    prorationDate: params.prorationDate,
    creditCents,
    chargeCents,
    taxCents,
    immediateDueCents: Math.max(0, creditCents + chargeCents + taxCents),
    currency: (preview.currency || "mxn").toUpperCase(),
  };
}

export async function updateStripeSubscriptionPlan(params: {
  subscriptionId: string;
  subscriptionItemId: string;
  targetPriceId: string;
  prorationBehavior: "always_invoice" | "create_prorations" | "none";
  paymentBehavior?:
    | "error_if_incomplete"
    | "pending_if_incomplete"
    | "default_incomplete"
    | "allow_incomplete";
  prorationDate?: number;
  cancelAtPeriodEnd?: boolean;
  metadata?: Record<string, string>;
}): Promise<Stripe.Subscription> {
  const stripe = getStripeClient();
  return stripe.subscriptions.update(params.subscriptionId, {
    items: [{ id: params.subscriptionItemId, price: params.targetPriceId }],
    proration_behavior: params.prorationBehavior,
    ...(params.paymentBehavior ? { payment_behavior: params.paymentBehavior } : {}),
    ...(params.prorationDate ? { proration_date: params.prorationDate } : {}),
    ...(params.cancelAtPeriodEnd !== undefined
      ? { cancel_at_period_end: params.cancelAtPeriodEnd }
      : {}),
    ...(params.metadata ? { metadata: params.metadata } : {}),
    expand: ["latest_invoice"],
  });
}

export async function scheduleStripeSubscriptionDowngrade(params: {
  subscription: Stripe.Subscription;
  targetPriceId: string;
  metadata: Record<string, string>;
}): Promise<{ schedule: Stripe.SubscriptionSchedule; effectiveAt: Date }> {
  const stripe = getStripeClient();
  const existingScheduleId = extractSubscriptionScheduleId(params.subscription);

  const schedule = existingScheduleId
    ? await stripe.subscriptionSchedules.retrieve(existingScheduleId)
    : await stripe.subscriptionSchedules.create({
        from_subscription: params.subscription.id,
      });

  const currentItem = params.subscription.items?.data?.[0];
  if (!currentItem?.price?.id) {
    throw new Error("No se encontró el precio actual de la suscripción en Stripe.");
  }

  const currentPriceId = currentItem.price.id;
  const currentQty = currentItem.quantity ?? 1;
  const currentPhaseStart =
    schedule.phases?.[0]?.start_date ??
    Math.floor((extractSubscriptionPeriodStart(params.subscription)?.getTime() ?? Date.now()) / 1000);
  const currentPhaseEnd =
    schedule.phases?.[0]?.end_date ??
    Math.floor(
      (extractSubscriptionPeriodEnd(params.subscription)?.getTime() ??
        Date.now() + 30 * 24 * 60 * 60 * 1000) / 1000
    );

  const updatedSchedule = await stripe.subscriptionSchedules.update(schedule.id, {
    end_behavior: "release",
    proration_behavior: "none",
    phases: [
      {
        start_date: currentPhaseStart,
        end_date: currentPhaseEnd,
        items: [{ price: currentPriceId, quantity: currentQty }],
        proration_behavior: "none",
      },
      {
        start_date: currentPhaseEnd,
        duration: { interval: "month", interval_count: 1 },
        items: [{ price: params.targetPriceId, quantity: 1 }],
        proration_behavior: "none",
        metadata: params.metadata,
      },
    ],
  });

  return {
    schedule: updatedSchedule,
    effectiveAt: new Date(currentPhaseEnd * 1000),
  };
}

export async function releaseStripeSubscriptionSchedule(scheduleId: string): Promise<void> {
  const stripe = getStripeClient();
  try {
    await stripe.subscriptionSchedules.release(scheduleId);
  } catch (err) {
    const stripeErr = err as { code?: string; statusCode?: number; message?: string };
    const msg = (stripeErr.message || "").toLowerCase();
    if (
      stripeErr.code === "resource_missing" ||
      stripeErr.statusCode === 404 ||
      msg.includes("released") ||
      msg.includes("completed") ||
      msg.includes("canceled")
    ) {
      return;
    }
    throw err;
  }
}

export async function retrieveStripeSubscriptionSchedule(
  scheduleId: string
): Promise<Stripe.SubscriptionSchedule> {
  const stripe = getStripeClient();
  return stripe.subscriptionSchedules.retrieve(scheduleId);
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
