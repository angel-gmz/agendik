import { PlanCode, SubscriptionStatus, TenantRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendTransactionalEmail } from "@/lib/notifications";
import {
  cancelMpSubscription,
  isMercadoPagoConfigured,
  mapMpStatusToSubscriptionStatus,
  MpPreapprovalResponse,
  searchMpSubscriptionsByPlan,
} from "@/lib/billing/mercadopago";

export interface PendingCheckoutInfo {
  planCode: PlanCode;
  planName: string;
  preapprovalPlanId: string;
  checkoutUrl: string | null;
  createdAt: string;
}

export interface ReconcileCheckoutsResult {
  synced: boolean;
  activatedPlanCode: PlanCode | null;
  activatedPlanName: string | null;
  pendingCheckout: PendingCheckoutInfo | null;
}

export async function applyMpPreapprovalToTenant(params: {
  preapproval: MpPreapprovalResponse;
  tenant: {
    id: string;
    slug: string;
    name: string;
    email: string | null;
    planId: string;
    mpPreapprovalId: string | null;
    mpPayerEmail: string | null;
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
  topic?: string;
  externalEventId?: string;
  authorizedPaymentStatus?: string | null;
  previousPreapprovalIdHint?: string | null;
}): Promise<
  | { updated: false; ignored: "stale_subscription" }
  | { updated: true; mappedStatus: SubscriptionStatus; planCode: PlanCode; planName: string }
> {
  const { preapproval, tenant, targetPlan } = params;
  const mappedStatus = mapMpStatusToSubscriptionStatus(preapproval.status);
  const eventType =
    params.topic === "subscription_authorized_payment"
      ? `MP_PAYMENT_${(params.authorizedPaymentStatus || preapproval.status).toUpperCase()}`
      : `MP_${preapproval.status.toUpperCase()}`;
  const eventExternalId = params.externalEventId || preapproval.id;

  const isStaleSubscription =
    tenant.subscriptionStatus === SubscriptionStatus.ACTIVE &&
    Boolean(tenant.mpPreapprovalId) &&
    tenant.mpPreapprovalId !== preapproval.id &&
    tenant.mpPreapprovalId !== preapproval.preapproval_plan_id &&
    mappedStatus !== SubscriptionStatus.ACTIVE;

  if (isStaleSubscription) {
    const existingStaleEvent = await prisma.billingEvent.findFirst({
      where: {
        tenantId: tenant.id,
        eventType,
        externalId: eventExternalId,
      },
    });
    if (!existingStaleEvent) {
      await prisma.billingEvent.create({
        data: {
          tenantId: tenant.id,
          provider: "MERCADOPAGO",
          eventType,
          externalId: eventExternalId,
          planCode: targetPlan.code,
          amountCents: Math.round((preapproval.auto_recurring?.transaction_amount ?? 0) * 100),
          currency: preapproval.auto_recurring?.currency_id || targetPlan.currency,
          status: "IGNORED",
          metadataJson: {
            source: params.source,
            topic: params.topic || null,
            preapprovalId: preapproval.id,
            rawStatus: preapproval.status,
            authorizedPaymentStatus: params.authorizedPaymentStatus || null,
            ignoredReason: "stale_subscription",
          },
        },
      });
    }
    console.info(
      `[mp-sync] ignored stale subscription=${preapproval.id} status=${preapproval.status} currentActive=${tenant.mpPreapprovalId}`
    );
    return { updated: false, ignored: "stale_subscription" };
  }

  // Collect any previous active Mercado Pago subscription IDs to cancel after upgrade
  const isNewlyActivatedSubscription =
    mappedStatus === SubscriptionStatus.ACTIVE &&
    (tenant.mpPreapprovalId !== preapproval.id ||
      tenant.planId !== targetPlan.id ||
      tenant.subscriptionStatus !== SubscriptionStatus.ACTIVE);

  const isNewlyCanceledSubscription =
    mappedStatus === SubscriptionStatus.CANCELED &&
    tenant.subscriptionStatus !== SubscriptionStatus.CANCELED;

  const oldIds = new Set<string>();
  const addOldIdCandidate = (candidate?: string | null) => {
    if (!candidate) return;
    if (candidate.startsWith("mp_sim_")) return;
    if (candidate === preapproval.id) return;
    if (preapproval.preapproval_plan_id && candidate === preapproval.preapproval_plan_id) return;
    oldIds.add(candidate);
  };

  if (isNewlyActivatedSubscription) {
    addOldIdCandidate(params.previousPreapprovalIdHint);
    addOldIdCandidate(tenant.mpPreapprovalId);

    if (
      oldIds.size === 0 ||
      (preapproval.preapproval_plan_id &&
        tenant.mpPreapprovalId === preapproval.preapproval_plan_id)
    ) {
      const priorEvents = await prisma.billingEvent.findMany({
        where: {
          tenantId: tenant.id,
          status: "PROCESSED",
          eventType: { in: ["MP_AUTHORIZED", "MP_CANCELLED", "SUBSCRIPTION_CANCELLED"] },
        },
        orderBy: { createdAt: "desc" },
        take: 20,
      });

      const alreadyCancelledIds = new Set<string>();
      for (const ev of priorEvents) {
        if (ev.eventType === "MP_CANCELLED" || ev.eventType === "SUBSCRIPTION_CANCELLED") {
          if (ev.externalId) alreadyCancelledIds.add(ev.externalId);
          const meta = ev.metadataJson as { preapprovalId?: string | null } | null;
          if (meta?.preapprovalId) alreadyCancelledIds.add(meta.preapprovalId);
        }
      }

      for (const ev of priorEvents) {
        if (ev.eventType !== "MP_AUTHORIZED") continue;
        const meta = ev.metadataJson as { preapprovalId?: string | null } | null;
        const candidateId = meta?.preapprovalId;
        if (!candidateId || alreadyCancelledIds.has(candidateId)) continue;
        addOldIdCandidate(candidateId);
        if (oldIds.size > 0) break;
      }
    }
  }

  const nextPeriodEnd = preapproval.next_payment_date
    ? new Date(preapproval.next_payment_date)
    : mappedStatus === SubscriptionStatus.ACTIVE
    ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    : null;

  const shouldUpdateTenant =
    mappedStatus === SubscriptionStatus.ACTIVE ||
    tenant.mpPreapprovalId === preapproval.id ||
    tenant.subscriptionStatus !== SubscriptionStatus.ACTIVE;

  if (shouldUpdateTenant) {
    await prisma.tenant.update({
      where: { id: tenant.id },
      data: {
        planId: targetPlan.id,
        mpPreapprovalId: preapproval.id,
        mpPayerEmail: preapproval.payer_email || tenant.mpPayerEmail,
        subscriptionStatus: mappedStatus,
        currentPeriodEnd: nextPeriodEnd,
        ...(mappedStatus === SubscriptionStatus.ACTIVE ? { trialEndsAt: null } : {}),
      },
    });
  }

  if (mappedStatus === SubscriptionStatus.ACTIVE) {
    if (preapproval.preapproval_plan_id) {
      await prisma.billingEvent.updateMany({
        where: {
          tenantId: tenant.id,
          eventType: "SUBSCRIPTION_CHECKOUT_CREATED",
          externalId: preapproval.preapproval_plan_id,
          status: "PENDING",
        },
        data: { status: "PROCESSED" },
      });
    }
    await prisma.billingEvent.updateMany({
      where: {
        tenantId: tenant.id,
        eventType: "SUBSCRIPTION_CHECKOUT_CREATED",
        status: "PENDING",
      },
      data: { status: "SUPERSEDED" },
    });
  }

  const existingEvent = await prisma.billingEvent.findFirst({
    where: {
      tenantId: tenant.id,
      eventType,
      externalId: eventExternalId,
    },
  });

  if (!existingEvent) {
    let activationEmailAlreadySent = false;
    if (isNewlyActivatedSubscription) {
      const recentMpEvents = await prisma.billingEvent.findMany({
        where: {
          tenantId: tenant.id,
          status: "PROCESSED",
          eventType: { startsWith: "MP_" },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      });
      for (const ev of recentMpEvents) {
        const meta = ev.metadataJson as {
          preapprovalId?: string | null;
          activationEmailSent?: boolean;
        } | null;
        if (meta?.preapprovalId === preapproval.id && meta?.activationEmailSent === true) {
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
        provider: "MERCADOPAGO",
        eventType,
        externalId: eventExternalId,
        planCode: targetPlan.code,
        amountCents: Math.round((preapproval.auto_recurring?.transaction_amount ?? 0) * 100),
        currency: preapproval.auto_recurring?.currency_id || targetPlan.currency,
        status: "PROCESSED",
        metadataJson: {
          source: params.source,
          topic: params.topic || null,
          preapprovalId: preapproval.id,
          preapprovalPlanId: preapproval.preapproval_plan_id || null,
          rawStatus: preapproval.status,
          authorizedPaymentStatus: params.authorizedPaymentStatus || null,
          activationEmailSent: willSendActivationEmail,
        },
      },
    });

    // Notify tenant owner by email on subscription activation or cancellation (non-blocking)
    if (willSendActivationEmail || willSendCancellationEmail) {
      let notifyEmail = preapproval.payer_email || tenant.mpPayerEmail || tenant.email || "";
      if (!notifyEmail || notifyEmail.endsWith(".local")) {
        const owner = await prisma.tenantMembership.findFirst({
          where: { tenantId: tenant.id, role: TenantRole.OWNER },
          include: { user: { select: { email: true } } },
        });
        if (owner?.user?.email) {
          notifyEmail = owner.user.email;
        }
      }
      if (notifyEmail) {
        try {
          const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(
            /\/+$/,
            ""
          );
          if (willSendActivationEmail) {
            await sendTransactionalEmail(
              notifyEmail,
              `Tu plan ${targetPlan.name} en Atendik ya está activo`,
              `Hola,\n\nConfirmamos la activación de tu plan ${targetPlan.name} ($${(
                targetPlan.priceMonthlyCents / 100
              ).toLocaleString("es-MX")} ${targetPlan.currency}/mes) para "${tenant.name}".\n\nPuedes administrar tu facturación aquí: ${appUrl}/dashboard/${tenant.slug}/billing`
            );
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
        await cancelMpSubscription(oldId);
        console.info(`[mp-sync] cancelled previous subscription=${oldId} for tenant=${tenant.slug}`);
      } catch (err) {
        console.warn(
          `[mp-sync] could not cancel previous id=${oldId} for tenant=${tenant.slug}: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
      }
    }
  }

  console.info(
    `[mp-sync] applied source=${params.source} tenant=${tenant.slug} plan=${targetPlan.code} mpStatus=${preapproval.status} mapped=${mappedStatus}`
  );

  return {
    updated: true,
    mappedStatus,
    planCode: targetPlan.code,
    planName: targetPlan.name,
  };
}

export async function reconcileTenantPendingCheckouts(
  tenantId: string,
  options?: {
    checkAlreadyProcessed?: boolean;
    checkoutPlanId?: string | null;
  }
): Promise<ReconcileCheckoutsResult> {
  if (!isMercadoPagoConfigured()) {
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

  if (options?.checkAlreadyProcessed && options.checkoutPlanId) {
    const processedCheckout = await prisma.billingEvent.findFirst({
      where: {
        tenantId,
        eventType: "SUBSCRIPTION_CHECKOUT_CREATED",
        externalId: options.checkoutPlanId,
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

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const pendingEvents = await prisma.billingEvent.findMany({
    where: {
      tenantId,
      eventType: "SUBSCRIPTION_CHECKOUT_CREATED",
      status: "PENDING",
      createdAt: { gte: sevenDaysAgo },
    },
    orderBy: { createdAt: "desc" },
    take: 5,
  });

  if (pendingEvents.length === 0) {
    if (
      options?.checkAlreadyProcessed &&
      !options.checkoutPlanId &&
      tenant.subscriptionStatus === SubscriptionStatus.ACTIVE
    ) {
      const recentProcessed = await prisma.billingEvent.findFirst({
        where: {
          tenantId,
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
    if (!ev.externalId || !ev.planCode) continue;

    let results: MpPreapprovalResponse[] = [];
    try {
      results = await searchMpSubscriptionsByPlan(ev.externalId);
    } catch (err) {
      console.warn(
        `[mp-sync] searchMpSubscriptionsByPlan failed planId=${ev.externalId}: ${
          err instanceof Error ? err.message : String(err)
        }`
      );
      continue;
    }

    const authorizedList = results
      .filter((r) => r.status?.toLowerCase() === "authorized")
      .sort((a, b) => {
        const tA = a.date_created ? Date.parse(a.date_created) : 0;
        const tB = b.date_created ? Date.parse(b.date_created) : 0;
        return tB - tA;
      });

    const match = authorizedList[0];
    if (!match) continue;

    const targetPlan = await prisma.plan.findUnique({ where: { code: ev.planCode } });
    if (!targetPlan) continue;

    const meta = ev.metadataJson as { previousPreapprovalId?: string | null } | null;
    await applyMpPreapprovalToTenant({
      preapproval: match,
      tenant,
      targetPlan,
      source: "SYNC",
      externalEventId: match.id,
      previousPreapprovalIdHint: meta?.previousPreapprovalId ?? null,
    });

    return {
      synced: true,
      activatedPlanCode: targetPlan.code,
      activatedPlanName: targetPlan.name,
      pendingCheckout: null,
    };
  }

  const latest = pendingEvents[0];
  const thirtyMinutesAgo = Date.now() - 30 * 60 * 1000;
  if (
    latest &&
    latest.externalId &&
    latest.planCode &&
    latest.createdAt.getTime() >= thirtyMinutesAgo
  ) {
    const plan = await prisma.plan.findUnique({ where: { code: latest.planCode } });
    const meta = latest.metadataJson as { initPoint?: string | null } | null;
    if (plan) {
      return {
        synced: false,
        activatedPlanCode: null,
        activatedPlanName: null,
        pendingCheckout: {
          planCode: plan.code,
          planName: plan.name,
          preapprovalPlanId: latest.externalId,
          checkoutUrl: meta?.initPoint ?? null,
          createdAt: latest.createdAt.toISOString(),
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
