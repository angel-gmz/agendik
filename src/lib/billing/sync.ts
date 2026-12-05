import Stripe from "stripe";
import { Plan, PlanCode, SubscriptionStatus, TenantRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendTransactionalEmail } from "@/lib/notifications";
import {
  cancelStripeSubscription,
  extractSubscriptionAmountAndCurrency,
  extractSubscriptionPeriodEnd,
  extractSubscriptionScheduleId,
  extractSubscriptionTrialEnd,
  isSimulatedSubscriptionId,
  isStripeConfigured,
  mapStripeStatusToSubscriptionStatus,
  retrieveStripeCheckoutSession,
  retrieveStripeSubscription,
} from "@/lib/billing/stripe";

export interface PendingCheckoutInfo {
  planCode: PlanCode;
  planName: string;
  checkoutSessionId: string;
  checkoutUrl: string | null;
  createdAt: string;
}

export interface ReconcileCheckoutsResult {
  synced: boolean;
  activatedPlanCode: PlanCode | null;
  activatedPlanName: string | null;
  pendingCheckout: PendingCheckoutInfo | null;
}

function parsePlanCode(value?: string | null): PlanCode | null {
  const upper = String(value || "").trim().toUpperCase();
  if (Object.values(PlanCode).includes(upper as PlanCode)) {
    return upper as PlanCode;
  }
  return null;
}

export async function resolvePlanByStripePriceId(priceId: string): Promise<Plan | null> {
  const cleanPriceId = priceId.trim();
  if (!cleanPriceId) return null;

  const byPriceId = await prisma.plan.findFirst({
    where: { stripePriceId: cleanPriceId },
  });
  if (byPriceId) return byPriceId;

  for (const code of Object.values(PlanCode)) {
    if (process.env[`STRIPE_PRICE_${code}`]?.trim() === cleanPriceId) {
      const byEnvCode = await prisma.plan.findUnique({ where: { code } });
      if (byEnvCode) return byEnvCode;
    }
  }

  return null;
}

export async function resolvePlanForStripeSubscription(
  sub: Stripe.Subscription,
  fallbackPlanId?: string | null
): Promise<Plan | null> {
  // 1. Always trust the actual Stripe Price ID on the subscription first
  // (e.g. when a customer changes plan in the Stripe Billing Portal, metadata is not updated).
  const firstPrice = sub.items?.data?.[0]?.price;
  const priceId = firstPrice?.id;
  if (priceId) {
    const byPrice = await resolvePlanByStripePriceId(priceId);
    if (byPrice) return byPrice;
  }

  // 2. Product metadata fallback
  if (
    firstPrice?.product &&
    typeof firstPrice.product === "object" &&
    "metadata" in firstPrice.product &&
    firstPrice.product.metadata
  ) {
    const prodPlanCode = parsePlanCode(firstPrice.product.metadata.planCode);
    if (prodPlanCode) {
      const byProdCode = await prisma.plan.findUnique({ where: { code: prodPlanCode } });
      if (byProdCode) return byProdCode;
    }
  }

  // 3. Subscription metadata fallback (used for dynamic price_data checkouts)
  const metaPlanCode = parsePlanCode(sub.metadata?.planCode);
  if (metaPlanCode) {
    const byCode = await prisma.plan.findUnique({ where: { code: metaPlanCode } });
    if (byCode) return byCode;
  }

  if (fallbackPlanId) {
    return prisma.plan.findUnique({ where: { id: fallbackPlanId } });
  }

  return null;
}

export async function resolveTenantOwnerEmail(params: {
  tenantId: string;
  candidateEmails?: Array<string | null | undefined>;
}): Promise<string | null> {
  for (const email of params.candidateEmails || []) {
    const clean = email?.trim();
    if (clean && !clean.endsWith(".local")) {
      return clean;
    }
  }

  const owner = await prisma.tenantMembership.findFirst({
    where: { tenantId: params.tenantId, role: TenantRole.OWNER },
    include: { user: { select: { email: true } } },
  });
  if (owner?.user?.email && !owner.user.email.endsWith(".local")) {
    return owner.user.email;
  }

  for (const email of params.candidateEmails || []) {
    const clean = email?.trim();
    if (clean) return clean;
  }

  return owner?.user?.email || null;
}

export async function applyStripeSubscriptionToTenant(params: {
  subscription: Stripe.Subscription;
  tenant: {
    id: string;
    slug: string;
    name: string;
    email: string | null;
    planId: string;
    pendingPlanId?: string | null;
    trialEndsAt?: Date | null;
    stripeCustomerId: string | null;
    stripeSubscriptionId: string | null;
    billingEmail: string | null;
    subscriptionStatus: SubscriptionStatus;
  };
  targetPlan: {
    id: string;
    code: PlanCode;
    name: string;
    priceMonthlyCents: number;
    currency: string;
  };
  source: "WEBHOOK" | "SYNC";
  eventType?: string;
  externalEventId?: string;
  checkoutSessionId?: string | null;
  customerEmail?: string | null;
  previousSubscriptionIdHint?: string | null;
}): Promise<
  | { updated: false; ignored: "stale_subscription" }
  | { updated: true; mappedStatus: SubscriptionStatus; planCode: PlanCode; planName: string }
> {
  const { subscription, tenant, targetPlan } = params;
  const mappedStatus = mapStripeStatusToSubscriptionStatus(subscription.status);
  const { amountCents, currency } = extractSubscriptionAmountAndCurrency(subscription);
  const resolvedAmountCents = amountCents > 0 ? amountCents : targetPlan.priceMonthlyCents;
  const resolvedCurrency = currency || targetPlan.currency;
  const eventType =
    params.eventType || `STRIPE_SUBSCRIPTION_${mappedStatus.toUpperCase()}`;
  const eventExternalId = params.externalEventId || subscription.id;

  const isLiveStatus =
    mappedStatus === SubscriptionStatus.ACTIVE ||
    mappedStatus === SubscriptionStatus.TRIALING;

  const tenantHasLiveSub =
    Boolean(tenant.stripeSubscriptionId) &&
    (tenant.subscriptionStatus === SubscriptionStatus.ACTIVE ||
      tenant.subscriptionStatus === SubscriptionStatus.TRIALING);

  const isStaleSubscription =
    tenantHasLiveSub &&
    tenant.stripeSubscriptionId !== subscription.id &&
    !isLiveStatus;

  if (isStaleSubscription) {
    const existingStaleEvent = await prisma.billingEvent.findFirst({
      where: {
        tenantId: tenant.id,
        provider: "STRIPE",
        eventType,
        externalId: eventExternalId,
      },
    });
    if (!existingStaleEvent) {
      await prisma.billingEvent.create({
        data: {
          tenantId: tenant.id,
          provider: "STRIPE",
          eventType,
          externalId: eventExternalId,
          planCode: targetPlan.code,
          amountCents: resolvedAmountCents,
          currency: resolvedCurrency,
          status: "IGNORED",
          metadataJson: {
            source: params.source,
            subscriptionId: subscription.id,
            checkoutSessionId: params.checkoutSessionId || null,
            rawStatus: subscription.status,
            ignoredReason: "stale_subscription",
          },
        },
      });
    }
    console.info(
      `[stripe-sync] ignored stale subscription=${subscription.id} status=${subscription.status} currentActive=${tenant.stripeSubscriptionId}`
    );
    return { updated: false, ignored: "stale_subscription" };
  }

  const isNewlyActivatedSubscription =
    isLiveStatus &&
    (tenant.stripeSubscriptionId !== subscription.id ||
      tenant.planId !== targetPlan.id ||
      tenant.subscriptionStatus !== mappedStatus);

  const isNewlyCanceledSubscription =
    mappedStatus === SubscriptionStatus.CANCELED &&
    tenant.subscriptionStatus !== SubscriptionStatus.CANCELED;

  const oldIds = new Set<string>();
  const addOldIdCandidate = (candidate?: string | null) => {
    if (!candidate) return;
    if (isSimulatedSubscriptionId(candidate)) return;
    if (candidate === subscription.id) return;
    oldIds.add(candidate);
  };

  if (isNewlyActivatedSubscription) {
    addOldIdCandidate(params.previousSubscriptionIdHint);
    addOldIdCandidate(subscription.metadata?.previousSubscriptionId);
    addOldIdCandidate(tenant.stripeSubscriptionId);
  }

  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer?.id || tenant.stripeCustomerId;

  const trialEndFromSub = extractSubscriptionTrialEnd(subscription);
  const scheduleId = extractSubscriptionScheduleId(subscription);

  const periodEnd =
    extractSubscriptionPeriodEnd(subscription) ||
    (mappedStatus === SubscriptionStatus.TRIALING && trialEndFromSub
      ? trialEndFromSub
      : mappedStatus === SubscriptionStatus.ACTIVE
      ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      : null);

  const shouldUpdateTenant =
    isLiveStatus ||
    tenant.stripeSubscriptionId === subscription.id ||
    (tenant.subscriptionStatus !== SubscriptionStatus.ACTIVE &&
      tenant.subscriptionStatus !== SubscriptionStatus.TRIALING);

  const cancelAtPeriodEnd = Boolean(
    subscription.cancel_at_period_end && mappedStatus !== SubscriptionStatus.CANCELED
  );

  const shouldClearPending =
    !scheduleId ||
    mappedStatus === SubscriptionStatus.CANCELED ||
    Boolean(tenant.pendingPlanId && tenant.pendingPlanId === targetPlan.id);

  const trialEndsAtUpdate =
    mappedStatus === SubscriptionStatus.TRIALING
      ? { trialEndsAt: trialEndFromSub ?? tenant.trialEndsAt ?? null }
      : mappedStatus === SubscriptionStatus.ACTIVE ||
        mappedStatus === SubscriptionStatus.CANCELED
      ? { trialEndsAt: null }
      : {};

  if (shouldUpdateTenant) {
    await prisma.tenant.update({
      where: { id: tenant.id },
      data: {
        planId: targetPlan.id,
        stripeCustomerId: customerId || tenant.stripeCustomerId,
        stripeSubscriptionId:
          mappedStatus === SubscriptionStatus.CANCELED ? null : subscription.id,
        billingEmail: params.customerEmail?.trim() || tenant.billingEmail,
        subscriptionStatus: mappedStatus,
        currentPeriodEnd:
          mappedStatus === SubscriptionStatus.CANCELED ? null : periodEnd,
        cancelAtPeriodEnd,
        ...(shouldClearPending
          ? {
              pendingPlanId: null,
              pendingPlanEffectiveAt: null,
              stripeScheduleId: null,
            }
          : { stripeScheduleId: scheduleId }),
        ...trialEndsAtUpdate,
      },
    });
  }

  if (isLiveStatus) {
    if (params.checkoutSessionId) {
      await prisma.billingEvent.updateMany({
        where: {
          tenantId: tenant.id,
          provider: "STRIPE",
          eventType: "SUBSCRIPTION_CHECKOUT_CREATED",
          externalId: params.checkoutSessionId,
          status: "PENDING",
        },
        data: { status: "PROCESSED" },
      });
    }
    await prisma.billingEvent.updateMany({
      where: {
        tenantId: tenant.id,
        provider: "STRIPE",
        eventType: "SUBSCRIPTION_CHECKOUT_CREATED",
        status: "PENDING",
      },
      data: { status: "SUPERSEDED" },
    });
  }

  const existingEvent = await prisma.billingEvent.findFirst({
    where: {
      tenantId: tenant.id,
      provider: "STRIPE",
      eventType,
      externalId: eventExternalId,
    },
  });

  if (!existingEvent) {
    let activationEmailAlreadySent = false;
    if (isNewlyActivatedSubscription) {
      const recentStripeEvents = await prisma.billingEvent.findMany({
        where: {
          tenantId: tenant.id,
          provider: "STRIPE",
          status: "PROCESSED",
          eventType: { startsWith: "STRIPE_" },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      });
      for (const ev of recentStripeEvents) {
        const meta = ev.metadataJson as {
          subscriptionId?: string | null;
          activationEmailSent?: boolean;
        } | null;
        if (meta?.subscriptionId === subscription.id && meta?.activationEmailSent === true) {
          activationEmailAlreadySent = true;
          break;
        }
      }
    }

    const willSendActivationEmail = isNewlyActivatedSubscription && !activationEmailAlreadySent;
    const willSendCancellationEmail = isNewlyCanceledSubscription;

    await prisma.billingEvent.create({
      data: {
        tenantId: tenant.id,
        provider: "STRIPE",
        eventType,
        externalId: eventExternalId,
        planCode: targetPlan.code,
        amountCents: resolvedAmountCents,
        currency: resolvedCurrency,
        status: "PROCESSED",
        metadataJson: {
          source: params.source,
          subscriptionId: subscription.id,
          checkoutSessionId: params.checkoutSessionId || null,
          rawStatus: subscription.status,
          cancelAtPeriodEnd,
          activationEmailSent: willSendActivationEmail,
        },
      },
    });

    if (willSendActivationEmail || willSendCancellationEmail) {
      const notifyEmail = await resolveTenantOwnerEmail({
        tenantId: tenant.id,
        candidateEmails: [params.customerEmail, tenant.billingEmail, tenant.email],
      });
      if (notifyEmail) {
        try {
          const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(
            /\/+$/,
            ""
          );
          if (willSendActivationEmail) {
            if (mappedStatus === SubscriptionStatus.TRIALING && trialEndFromSub) {
              const firstChargeDate = trialEndFromSub.toLocaleDateString("es-MX", {
                dateStyle: "long",
              });
              await sendTransactionalEmail(
                notifyEmail,
                `Plan ${targetPlan.name} confirmado en prueba gratis — Atendik`,
                `Hola,\n\nConfirmamos tu suscripción al plan ${targetPlan.name} ($${(
                  targetPlan.priceMonthlyCents / 100
                ).toLocaleString("es-MX")} ${targetPlan.currency}/mes) para "${tenant.name}".\n\nSigues en periodo de prueba sin costo y tu primer cobro se realizará el ${firstChargeDate}.\n\nAdministra tu suscripción aquí: ${appUrl}/dashboard/${tenant.slug}/billing`
              );
            } else {
              await sendTransactionalEmail(
                notifyEmail,
                `Tu plan ${targetPlan.name} en Atendik ya está activo`,
                `Hola,\n\nConfirmamos la activación de tu plan ${targetPlan.name} ($${(
                  targetPlan.priceMonthlyCents / 100
                ).toLocaleString("es-MX")} ${targetPlan.currency}/mes) para "${tenant.name}".\n\nPuedes administrar tu facturación y métodos de pago aquí: ${appUrl}/dashboard/${tenant.slug}/billing`
              );
            }
          } else if (willSendCancellationEmail) {
            await sendTransactionalEmail(
              notifyEmail,
              `Tu suscripción en Atendik fue cancelada — ${tenant.name}`,
              `Hola,\n\nConfirmamos la cancelación de la suscripción de "${tenant.name}" en Atendik. Puedes reactivar cualquier plan cuando quieras desde tu panel: ${appUrl}/dashboard/${tenant.slug}/billing`
            );
          }
        } catch {
          // Non-fatal if email delivery fails
        }
      }
    }
  }

  if (isNewlyActivatedSubscription && oldIds.size > 0) {
    for (const oldId of oldIds) {
      try {
        await cancelStripeSubscription(oldId, { immediate: true });
        console.info(
          `[stripe-sync] cancelled previous subscription=${oldId} for tenant=${tenant.slug}`
        );
      } catch (err) {
        console.warn(
          `[stripe-sync] could not cancel previous id=${oldId} for tenant=${tenant.slug}: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
      }
    }
  }

  console.info(
    `[stripe-sync] applied source=${params.source} tenant=${tenant.slug} plan=${targetPlan.code} stripeStatus=${subscription.status} mapped=${mappedStatus}`
  );

  return {
    updated: true,
    mappedStatus,
    planCode: targetPlan.code,
    planName: targetPlan.name,
  };
}

async function syncCheckoutSessionForTenant(params: {
  session: Stripe.Checkout.Session;
  tenant: {
    id: string;
    slug: string;
    name: string;
    email: string | null;
    planId: string;
    pendingPlanId?: string | null;
    trialEndsAt?: Date | null;
    stripeCustomerId: string | null;
    stripeSubscriptionId: string | null;
    billingEmail: string | null;
    subscriptionStatus: SubscriptionStatus;
  };
  fallbackPlanCode?: PlanCode | null;
  previousSubscriptionIdHint?: string | null;
}): Promise<{ synced: boolean; planCode: PlanCode | null; planName: string | null }> {
  const { session, tenant } = params;
  if (session.metadata?.tenantId && session.metadata.tenantId !== tenant.id) {
    return { synced: false, planCode: null, planName: null };
  }
  if (session.status !== "complete" || !session.subscription) {
    return { synced: false, planCode: null, planName: null };
  }

  const subscription =
    typeof session.subscription === "string"
      ? await retrieveStripeSubscription(session.subscription)
      : session.subscription;

  const targetPlan =
    (await resolvePlanForStripeSubscription(subscription)) ||
    (parsePlanCode(session.metadata?.planCode)
      ? await prisma.plan.findUnique({
          where: { code: parsePlanCode(session.metadata?.planCode)! },
        })
      : null) ||
    (params.fallbackPlanCode
      ? await prisma.plan.findUnique({ where: { code: params.fallbackPlanCode } })
      : null);

  if (!targetPlan) {
    return { synced: false, planCode: null, planName: null };
  }

  const customerEmail =
    session.customer_details?.email || session.customer_email || tenant.billingEmail || null;

  await applyStripeSubscriptionToTenant({
    subscription,
    tenant,
    targetPlan,
    source: "SYNC",
    eventType: "STRIPE_CHECKOUT_COMPLETED",
    externalEventId: session.id,
    checkoutSessionId: session.id,
    customerEmail,
    previousSubscriptionIdHint:
      params.previousSubscriptionIdHint || session.metadata?.previousSubscriptionId || null,
  });

  return {
    synced: true,
    planCode: targetPlan.code,
    planName: targetPlan.name,
  };
}

export async function reconcileTenantPendingCheckouts(
  tenantId: string,
  options?: {
    checkAlreadyProcessed?: boolean;
    sessionId?: string | null;
  }
): Promise<ReconcileCheckoutsResult> {
  if (!isStripeConfigured()) {
    return {
      synced: false,
      activatedPlanCode: null,
      activatedPlanName: null,
      pendingCheckout: null,
    };
  }

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    include: { plan: true },
  });
  if (!tenant) {
    return {
      synced: false,
      activatedPlanCode: null,
      activatedPlanName: null,
      pendingCheckout: null,
    };
  }

  if (options?.sessionId) {
    if (options.checkAlreadyProcessed) {
      const processedCheckout = await prisma.billingEvent.findFirst({
        where: {
          tenantId,
          provider: "STRIPE",
          eventType: "SUBSCRIPTION_CHECKOUT_CREATED",
          externalId: options.sessionId,
          status: "PROCESSED",
        },
        orderBy: { createdAt: "desc" },
      });
      if (processedCheckout) {
        const targetPlan = processedCheckout.planCode
          ? await prisma.plan.findUnique({ where: { code: processedCheckout.planCode } })
          : null;
        const resolvedPlan = targetPlan || tenant.plan;
        return {
          synced: true,
          activatedPlanCode: resolvedPlan.code,
          activatedPlanName: resolvedPlan.name,
          pendingCheckout: null,
        };
      }
    }

    try {
      const session = await retrieveStripeCheckoutSession(options.sessionId);
      const syncResult = await syncCheckoutSessionForTenant({ session, tenant });
      if (syncResult.synced) {
        return {
          synced: true,
          activatedPlanCode: syncResult.planCode,
          activatedPlanName: syncResult.planName,
          pendingCheckout: null,
        };
      }
    } catch (err) {
      console.warn(
        `[stripe-sync] retrieveStripeCheckoutSession failed sessionId=${options.sessionId}: ${
          err instanceof Error ? err.message : String(err)
        }`
      );
    }
  }

  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const pendingEvents = await prisma.billingEvent.findMany({
    where: {
      tenantId,
      provider: "STRIPE",
      eventType: "SUBSCRIPTION_CHECKOUT_CREATED",
      status: "PENDING",
      createdAt: { gte: oneDayAgo },
    },
    orderBy: { createdAt: "desc" },
    take: 5,
  });

  if (pendingEvents.length === 0) {
    if (
      options?.checkAlreadyProcessed &&
      !options.sessionId &&
      (tenant.subscriptionStatus === SubscriptionStatus.ACTIVE ||
        (tenant.subscriptionStatus === SubscriptionStatus.TRIALING &&
          Boolean(tenant.stripeSubscriptionId)))
    ) {
      const recentProcessed = await prisma.billingEvent.findFirst({
        where: {
          tenantId,
          provider: "STRIPE",
          eventType: "SUBSCRIPTION_CHECKOUT_CREATED",
          status: "PROCESSED",
          createdAt: { gte: new Date(Date.now() - 30 * 60 * 1000) },
        },
        orderBy: { createdAt: "desc" },
      });
      if (recentProcessed) {
        return {
          synced: true,
          activatedPlanCode: tenant.plan.code,
          activatedPlanName: tenant.plan.name,
          pendingCheckout: null,
        };
      }
    }

    return {
      synced: false,
      activatedPlanCode: null,
      activatedPlanName: null,
      pendingCheckout: null,
    };
  }

  for (const ev of pendingEvents) {
    if (!ev.externalId) continue;

    try {
      const session = await retrieveStripeCheckoutSession(ev.externalId);
      if (session.status === "complete" && session.subscription) {
        const meta = ev.metadataJson as { previousSubscriptionId?: string | null } | null;
        const syncResult = await syncCheckoutSessionForTenant({
          session,
          tenant,
          fallbackPlanCode: ev.planCode,
          previousSubscriptionIdHint: meta?.previousSubscriptionId || null,
        });
        if (syncResult.synced) {
          return {
            synced: true,
            activatedPlanCode: syncResult.planCode,
            activatedPlanName: syncResult.planName,
            pendingCheckout: null,
          };
        }
      } else if (session.status === "expired") {
        await prisma.billingEvent.update({
          where: { id: ev.id },
          data: { status: "EXPIRED" },
        });
      }
    } catch (err) {
      console.warn(
        `[stripe-sync] retrieve session failed id=${ev.externalId}: ${
          err instanceof Error ? err.message : String(err)
        }`
      );
    }
  }

  const latestOpen = await prisma.billingEvent.findFirst({
    where: {
      tenantId,
      provider: "STRIPE",
      eventType: "SUBSCRIPTION_CHECKOUT_CREATED",
      status: "PENDING",
      createdAt: { gte: new Date(Date.now() - 30 * 60 * 1000) },
    },
    orderBy: { createdAt: "desc" },
  });

  if (latestOpen && latestOpen.externalId && latestOpen.planCode) {
    const plan = await prisma.plan.findUnique({ where: { code: latestOpen.planCode } });
    const meta = latestOpen.metadataJson as { checkoutUrl?: string | null } | null;
    if (plan) {
      return {
        synced: false,
        activatedPlanCode: null,
        activatedPlanName: null,
        pendingCheckout: {
          planCode: plan.code,
          planName: plan.name,
          checkoutSessionId: latestOpen.externalId,
          checkoutUrl: meta?.checkoutUrl ?? null,
          createdAt: latestOpen.createdAt.toISOString(),
        },
      };
    }
  }

  return {
    synced: false,
    activatedPlanCode: null,
    activatedPlanName: null,
    pendingCheckout: null,
  };
}

export async function syncStripeScheduleToTenant(
  schedule: Stripe.SubscriptionSchedule
): Promise<void> {
  const subscriptionId =
    typeof schedule.subscription === "string"
      ? schedule.subscription
      : schedule.subscription?.id || null;
  const customerId =
    typeof schedule.customer === "string"
      ? schedule.customer
      : schedule.customer?.id || null;

  const tenant =
    (await prisma.tenant.findFirst({ where: { stripeScheduleId: schedule.id } })) ||
    (subscriptionId
      ? await prisma.tenant.findFirst({ where: { stripeSubscriptionId: subscriptionId } })
      : null) ||
    (customerId
      ? await prisma.tenant.findFirst({ where: { stripeCustomerId: customerId } })
      : null);

  if (!tenant) {
    return;
  }

  if (
    schedule.status === "released" ||
    schedule.status === "completed" ||
    schedule.status === "canceled"
  ) {
    await prisma.tenant.update({
      where: { id: tenant.id },
      data: {
        pendingPlanId: null,
        pendingPlanEffectiveAt: null,
        stripeScheduleId: null,
      },
    });
    return;
  }

  if (schedule.status === "active") {
    const nowUnix = Math.floor(Date.now() / 1000);
    const nextPhase = schedule.phases?.find((phase) => phase.start_date > nowUnix) || null;
    if (!nextPhase) {
      await prisma.tenant.update({
        where: { id: tenant.id },
        data: {
          pendingPlanId: null,
          pendingPlanEffectiveAt: null,
          stripeScheduleId: schedule.id,
        },
      });
      return;
    }

    const rawPrice = nextPhase.items?.[0]?.price;
    const priceId = typeof rawPrice === "string" ? rawPrice : rawPrice?.id || "";
    let pendingPlan = priceId ? await resolvePlanByStripePriceId(priceId) : null;
    if (!pendingPlan && nextPhase.metadata?.planCode) {
      const code = parsePlanCode(nextPhase.metadata.planCode);
      if (code) {
        pendingPlan = await prisma.plan.findUnique({ where: { code } });
      }
    }

    await prisma.tenant.update({
      where: { id: tenant.id },
      data: {
        pendingPlanId: pendingPlan?.id ?? null,
        pendingPlanEffectiveAt: new Date(nextPhase.start_date * 1000),
        stripeScheduleId: schedule.id,
      },
    });
  }
}
