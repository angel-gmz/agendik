import Stripe from "stripe";
import { NextRequest, NextResponse } from "next/server";
import { PlanCode, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  constructStripeWebhookEvent,
  extractInvoiceSubscriptionId,
  extractSubscriptionPeriodEnd,
  extractSubscriptionScheduleId,
  extractSubscriptionTrialEnd,
  isStripeConfigured,
  mapStripeStatusToSubscriptionStatus,
  retrieveStripeSubscription,
} from "@/lib/billing/stripe";
import {
  applyStripeSubscriptionToTenant,
  resolvePlanForStripeSubscription,
  resolveTenantOwnerEmail,
  syncStripeScheduleToTenant,
} from "@/lib/billing/sync";
import { sendTransactionalEmail } from "@/lib/notifications";

async function findTenantForStripeIds(params: {
  tenantId?: string | null;
  subscriptionId?: string | null;
  customerId?: string | null;
}) {
  if (params.tenantId) {
    const byId = await prisma.tenant.findUnique({
      where: { id: params.tenantId },
      include: { plan: true },
    });
    if (byId) return byId;
  }

  if (params.subscriptionId) {
    const bySub = await prisma.tenant.findFirst({
      where: { stripeSubscriptionId: params.subscriptionId },
      include: { plan: true },
    });
    if (bySub) return bySub;
  }

  if (params.customerId) {
    const byCustomer = await prisma.tenant.findFirst({
      where: { stripeCustomerId: params.customerId },
      include: { plan: true },
    });
    if (byCustomer) return byCustomer;
  }

  return null;
}

export async function POST(request: NextRequest) {
  if (!isStripeConfigured()) {
    return NextResponse.json({ received: true, simulated: true });
  }

  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature");

  let event: Stripe.Event;
  try {
    event = constructStripeWebhookEvent(rawBody, signature);
  } catch (err) {
    console.warn(
      `[stripe-webhook] 401 signature verification failed: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
    return NextResponse.json({ error: "Firma de webhook inválida" }, { status: 401 });
  }

  try {
    console.info(`[stripe-webhook] incoming type=${event.type} id=${event.id}`);

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.mode !== "subscription" || !session.subscription) {
          break;
        }

        const subscriptionId =
          typeof session.subscription === "string"
            ? session.subscription
            : session.subscription.id;
        const customerId =
          typeof session.customer === "string"
            ? session.customer
            : session.customer?.id || null;

        const subscription = await retrieveStripeSubscription(subscriptionId);
        const tenant = await findTenantForStripeIds({
          tenantId: session.metadata?.tenantId || session.client_reference_id,
          subscriptionId: subscription.id,
          customerId,
        });

        if (!tenant) {
          console.warn(
            `[stripe-webhook] checkout.session.completed tenant not found session=${session.id}`
          );
          break;
        }

        let targetPlan = await resolvePlanForStripeSubscription(subscription);
        if (!targetPlan && session.metadata?.planCode) {
          const code = session.metadata.planCode.toUpperCase() as PlanCode;
          if (Object.values(PlanCode).includes(code)) {
            targetPlan = await prisma.plan.findUnique({ where: { code } });
          }
        }
        targetPlan = targetPlan || tenant.plan;

        await applyStripeSubscriptionToTenant({
          subscription,
          tenant,
          targetPlan,
          source: "WEBHOOK",
          eventType: "STRIPE_CHECKOUT_COMPLETED",
          externalEventId: session.id,
          checkoutSessionId: session.id,
          customerEmail: session.customer_details?.email || session.customer_email || null,
          previousSubscriptionIdHint: session.metadata?.previousSubscriptionId || null,
        });
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId =
          typeof subscription.customer === "string"
            ? subscription.customer
            : subscription.customer?.id || null;

        const tenant = await findTenantForStripeIds({
          tenantId: subscription.metadata?.tenantId,
          subscriptionId: subscription.id,
          customerId,
        });

        if (!tenant) {
          console.warn(
            `[stripe-webhook] ${event.type} tenant not found sub=${subscription.id}`
          );
          break;
        }

        const targetPlan =
          (await resolvePlanForStripeSubscription(subscription, tenant.planId)) || tenant.plan;

        await applyStripeSubscriptionToTenant({
          subscription,
          tenant,
          targetPlan,
          source: "WEBHOOK",
          externalEventId: event.id,
          previousSubscriptionIdHint: subscription.metadata?.previousSubscriptionId || null,
        });
        break;
      }

      case "subscription_schedule.updated":
      case "subscription_schedule.released":
      case "subscription_schedule.completed":
      case "subscription_schedule.canceled": {
        const schedule = event.data.object as Stripe.SubscriptionSchedule;
        await syncStripeScheduleToTenant(schedule);
        break;
      }

      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        const subscriptionId = extractInvoiceSubscriptionId(invoice);
        const customerId =
          typeof invoice.customer === "string"
            ? invoice.customer
            : invoice.customer?.id || null;

        if (!subscriptionId && !customerId) break;

        const tenant = await findTenantForStripeIds({ subscriptionId, customerId });
        if (!tenant) break;

        let targetPlan = tenant.plan;
        if (subscriptionId && (!tenant.stripeSubscriptionId || tenant.stripeSubscriptionId === subscriptionId)) {
          try {
            const sub = await retrieveStripeSubscription(subscriptionId);
            const resolved = await resolvePlanForStripeSubscription(sub, tenant.planId);
            if (resolved) targetPlan = resolved;
            const periodEnd = extractSubscriptionPeriodEnd(sub);
            const mappedStatus = mapStripeStatusToSubscriptionStatus(sub.status);
            const trialEndFromSub = extractSubscriptionTrialEnd(sub);
            const scheduleId = extractSubscriptionScheduleId(sub);
            const shouldClearPending =
              !scheduleId ||
              (tenant.pendingPlanId && tenant.pendingPlanId === targetPlan.id);

            await prisma.tenant.update({
              where: { id: tenant.id },
              data: {
                planId: targetPlan.id,
                stripeSubscriptionId: sub.id,
                stripeCustomerId: customerId || tenant.stripeCustomerId,
                subscriptionStatus: mappedStatus,
                cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
                ...(periodEnd ? { currentPeriodEnd: periodEnd } : {}),
                ...(shouldClearPending
                  ? {
                      pendingPlanId: null,
                      pendingPlanEffectiveAt: null,
                      stripeScheduleId: null,
                    }
                  : {}),
                ...(mappedStatus === SubscriptionStatus.TRIALING
                  ? { trialEndsAt: trialEndFromSub ?? tenant.trialEndsAt ?? null }
                  : { trialEndsAt: null }),
              },
            });
          } catch {
            // Non-fatal if subscription lookup fails
          }
        }

        const existingInvoiceEvent = await prisma.billingEvent.findFirst({
          where: {
            tenantId: tenant.id,
            provider: "STRIPE",
            eventType: "STRIPE_INVOICE_PAID",
            externalId: invoice.id,
          },
        });

        if (!existingInvoiceEvent) {
          await prisma.billingEvent.create({
            data: {
              tenantId: tenant.id,
              provider: "STRIPE",
              eventType: "STRIPE_INVOICE_PAID",
              externalId: invoice.id,
              planCode: targetPlan.code,
              amountCents: invoice.amount_paid ?? 0,
              currency: (invoice.currency || targetPlan.currency).toUpperCase(),
              status: "PROCESSED",
              metadataJson: {
                subscriptionId,
                hostedInvoiceUrl: invoice.hosted_invoice_url || null,
                invoicePdf: invoice.invoice_pdf || null,
                billingReason: invoice.billing_reason || null,
              },
            },
          });
        }
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const subscriptionId = extractInvoiceSubscriptionId(invoice);
        const customerId =
          typeof invoice.customer === "string"
            ? invoice.customer
            : invoice.customer?.id || null;

        if (!subscriptionId && !customerId) break;

        const tenant = await findTenantForStripeIds({ subscriptionId, customerId });
        if (!tenant) break;

        if (!subscriptionId || tenant.stripeSubscriptionId === subscriptionId) {
          await prisma.tenant.update({
            where: { id: tenant.id },
            data: {
              subscriptionStatus: SubscriptionStatus.PAST_DUE,
            },
          });
        }

        const existingFailedEvent = await prisma.billingEvent.findFirst({
          where: {
            tenantId: tenant.id,
            provider: "STRIPE",
            eventType: "STRIPE_INVOICE_PAYMENT_FAILED",
            externalId: invoice.id,
          },
        });

        if (!existingFailedEvent) {
          await prisma.billingEvent.create({
            data: {
              tenantId: tenant.id,
              provider: "STRIPE",
              eventType: "STRIPE_INVOICE_PAYMENT_FAILED",
              externalId: invoice.id,
              planCode: tenant.plan.code,
              amountCents: invoice.amount_due ?? 0,
              currency: (invoice.currency || tenant.plan.currency).toUpperCase(),
              status: "FAILED",
              metadataJson: {
                subscriptionId,
                hostedInvoiceUrl: invoice.hosted_invoice_url || null,
                attemptCount: invoice.attempt_count ?? null,
              },
            },
          });

          const notifyEmail = await resolveTenantOwnerEmail({
            tenantId: tenant.id,
            candidateEmails: [invoice.customer_email, tenant.billingEmail, tenant.email],
          });
          if (notifyEmail) {
            try {
              const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(
                /\/+$/,
                ""
              );
              await sendTransactionalEmail(
                notifyEmail,
                `No pudimos procesar tu pago en Atendik — ${tenant.name}`,
                `Hola,\n\nTu último cobro de suscripción para "${tenant.name}" no pudo procesarse.\n\nActualiza tu método de pago desde tu panel para evitar interrupciones: ${appUrl}/dashboard/${tenant.slug}/billing`
              );
            } catch {
              // Non-fatal
            }
          }
        }
        break;
      }

      default:
        break;
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[stripe-webhook] error processing webhook:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error procesando webhook de Stripe" },
      { status: 500 }
    );
  }
}
