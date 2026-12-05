export const PLAN_CODE_LABELS: Record<string, string> = {
  FREE: "Consultorio",
  PRO: "Clínica Pro",
  ENTERPRISE: "Red y Agencias",
};

export function formatPlanName(
  planCode?: string | null,
  plansByCode?: Record<string, string>
): string {
  const clean = String(planCode || "").trim();
  if (!clean) return "—";
  const upper = clean.toUpperCase();
  return plansByCode?.[upper] || PLAN_CODE_LABELS[upper] || clean;
}

export const BILLING_EVENT_LABELS: Record<string, string> = {
  SUBSCRIPTION_CHECKOUT_CREATED: "Inicio de pago de suscripción",
  SUBSCRIPTION_AUTHORIZED: "Suscripción activada",
  SUBSCRIPTION_CANCEL_SCHEDULED: "Cancelación programada",
  SUBSCRIPTION_CANCELLED: "Suscripción cancelada",
  SUBSCRIPTION_REACTIVATED: "Renovación reactivada",
  PLAN_UPDATED_DIRECT: "Cambio de plan aplicado",
  PLAN_UPGRADED: "Plan mejorado (prorrateado)",
  PLAN_DOWNGRADE_SCHEDULED: "Cambio de plan programado",
  PLAN_DOWNGRADE_CANCELLED: "Cambio programado cancelado",
  PLAN_CHANGED_IN_TRIAL: "Plan cambiado en periodo de prueba",
  STRIPE_CHECKOUT_COMPLETED: "Checkout completado en Stripe",
  STRIPE_SUBSCRIPTION_ACTIVE: "Suscripción activa",
  STRIPE_SUBSCRIPTION_TRIALING: "Suscripción en prueba",
  STRIPE_SUBSCRIPTION_UPDATED: "Suscripción actualizada",
  STRIPE_SUBSCRIPTION_PAST_DUE: "Pago vencido",
  STRIPE_SUBSCRIPTION_PAUSED: "Suscripción pausada",
  STRIPE_SUBSCRIPTION_CANCELED: "Suscripción cancelada",
  STRIPE_INVOICE_PAID: "Pago recurrente procesado",
  STRIPE_INVOICE_PAYMENT_FAILED: "Cobro recurrente fallido",
  MP_AUTHORIZED: "Suscripción autorizada",
  MP_ACTIVE: "Suscripción activa",
  MP_PENDING: "Suscripción pendiente de pago",
  MP_PAUSED: "Suscripción pausada",
  MP_CANCELLED: "Suscripción cancelada",
  MP_CANCELED: "Suscripción cancelada",
  MP_EXPIRED: "Suscripción vencida",
  MP_REJECTED: "Suscripción rechazada",
  MP_PAYMENT_PROCESSED: "Pago recurrente procesado",
  MP_PAYMENT_APPROVED: "Pago recurrente aprobado",
  MP_PAYMENT_AUTHORIZED: "Pago recurrente autorizado",
  MP_PAYMENT_PENDING: "Pago recurrente pendiente",
  MP_PAYMENT_IN_PROCESS: "Pago recurrente en proceso",
  MP_PAYMENT_REJECTED: "Pago recurrente rechazado",
  MP_PAYMENT_CANCELLED: "Pago recurrente cancelado",
  MP_PAYMENT_CANCELED: "Pago recurrente cancelado",
  MP_PAYMENT_REFUNDED: "Pago reembolsado",
  MP_PAYMENT_RECYCLING: "Reintento de cobro",
  MP_PAYMENT_WAITING_FOR_GATEWAY: "Pago en espera de confirmación",
};

export function formatBillingEventType(eventType: string): string {
  const upper = String(eventType || "").trim().toUpperCase();
  if (BILLING_EVENT_LABELS[upper]) {
    return BILLING_EVENT_LABELS[upper];
  }
  if (upper.startsWith("STRIPE_INVOICE_")) {
    return "Movimiento de factura";
  }
  if (upper.startsWith("STRIPE_")) {
    return "Actualización de suscripción";
  }
  if (upper.startsWith("MP_PAYMENT_")) {
    return "Movimiento de pago";
  }
  if (upper.startsWith("MP_")) {
    return "Actualización de suscripción";
  }
  return eventType || "Movimiento de facturación";
}

const NON_PAYMENT_PROCESSED_EVENTS = new Set([
  "MP_CANCELLED",
  "MP_CANCELED",
  "SUBSCRIPTION_CANCEL_SCHEDULED",
  "SUBSCRIPTION_CANCELLED",
  "SUBSCRIPTION_REACTIVATED",
  "STRIPE_SUBSCRIPTION_CANCELED",
  "STRIPE_SUBSCRIPTION_UPDATED",
  "PLAN_UPDATED_DIRECT",
  "PLAN_DOWNGRADE_SCHEDULED",
  "PLAN_DOWNGRADE_CANCELLED",
  "PLAN_CHANGED_IN_TRIAL",
]);

export function formatBillingStatus(status: string, eventType?: string): string {
  const upperStatus = String(status || "").trim().toUpperCase();
  const upperEvent = String(eventType || "").trim().toUpperCase();

  if (upperStatus === "PROCESSED") {
    return NON_PAYMENT_PROCESSED_EVENTS.has(upperEvent) ? "Procesado" : "Pago procesado";
  }

  switch (upperStatus) {
    case "AUTHORIZED":
      return "Autorizado";
    case "ACTIVE":
      return "Activo";
    case "APPROVED":
      return "Aprobado";
    case "PENDING":
      return "Pendiente";
    case "SIMULATED":
      return "Simulado";
    case "IGNORED":
      return "Omitido";
    case "CANCELLED":
    case "CANCELED":
      return "Cancelado";
    case "FAILED":
      return "Fallido";
    case "REJECTED":
      return "Rechazado";
    case "PAUSED":
      return "Pausado";
    case "REFUNDED":
      return "Reembolsado";
    case "SUPERSEDED":
      return "Reemplazado";
    case "EXPIRED":
      return "Vencido";
    case "IN_PROCESS":
      return "En proceso";
    case "PAST_DUE":
      return "Pago vencido";
    case "TRIALING":
      return "En prueba";
    case "RECYCLING":
      return "En reintento";
    case "WAITING_FOR_GATEWAY":
      return "En espera";
    default:
      return status;
  }
}

export function getBillingStatusTone(
  status: string
): "active" | "warning" | "danger" | "neutral" {
  switch (String(status || "").trim().toUpperCase()) {
    case "PROCESSED":
    case "AUTHORIZED":
    case "ACTIVE":
    case "APPROVED":
      return "active";
    case "PENDING":
    case "IN_PROCESS":
    case "RECYCLING":
    case "WAITING_FOR_GATEWAY":
      return "warning";
    case "FAILED":
    case "REJECTED":
    case "CANCELLED":
    case "CANCELED":
    case "EXPIRED":
    case "PAST_DUE":
      return "danger";
    case "SUPERSEDED":
    case "IGNORED":
    case "SIMULATED":
    default:
      return "neutral";
  }
}

export function formatBillingProvider(provider?: string | null): string {
  const upper = String(provider || "").trim().toUpperCase();
  if (upper === "STRIPE") return "Stripe";
  if (upper === "MERCADOPAGO") return "Mercado Pago";
  if (upper === "SIMULATOR") return "Simulador";
  return provider || "—";
}
