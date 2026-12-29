"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CreditCard,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import {
  CalloutBanner,
  KeyValueList,
  PageHeader,
  StatusBadge,
  TableShell,
  UnderlineTabs,
  btnDangerGhost,
  btnPrimary,
  btnSecondary,
} from "@/components/ui/brevo";
import {
  formatBillingEventType,
  formatBillingProvider,
  formatBillingStatus,
  formatPlanName,
  getBillingStatusTone,
} from "@/lib/billing/labels";

interface PlanItem {
  id: string;
  code: "FREE" | "PRO" | "ENTERPRISE";
  name: string;
  description: string | null;
  priceMonthlyCents: number;
  currency: string;
  monthlyMessageLimit: number;
  monthlyTokenLimit: number;
  maxChannels: number;
  maxKnowledgeDocs: number;
  maxTeamMembers: number;
  allowByok: boolean;
  allowGoogleCalendar: boolean;
}

interface BillingEventItem {
  id: string;
  provider: string;
  eventType: string;
  planCode: string | null;
  amountCents: number;
  currency: string;
  status: string;
  metadataJson?: {
    hostedInvoiceUrl?: string | null;
    invoicePdf?: string | null;
  } | null;
  createdAt: string;
}

interface PendingCheckoutInfo {
  planCode: "FREE" | "PRO" | "ENTERPRISE";
  planName: string;
  checkoutSessionId: string;
  checkoutUrl: string | null;
  createdAt: string;
}

interface BillingData {
  stripeConfigured: boolean;
  pendingCheckout: PendingCheckoutInfo | null;
  justActivatedPlan: {
    code: "FREE" | "PRO" | "ENTERPRISE";
    name: string;
  } | null;
  subscription: {
    status: string;
    hasStripeSubscription: boolean;
    stripeCustomerId: string | null;
    stripeSubscriptionId: string | null;
    billingEmail: string | null;
    cancelAtPeriodEnd: boolean;
    currentPeriodEnd: string | null;
    trialEndsAt: string | null;
    pendingPlan: {
      id: string;
      code: "FREE" | "PRO" | "ENTERPRISE";
      name: string;
      priceMonthlyCents: number;
      currency: string;
    } | null;
    pendingPlanEffectiveAt: string | null;
    stripeScheduleId: string | null;
    isTrialing: boolean;
    isTrialExpired: boolean;
    trialDaysRemaining: number | null;
    hasActiveAccess: boolean;
  };
  currentPlan: PlanItem;
  usage: {
    month: string;
    messagesCount: number;
    totalTokens: number;
    appointmentsCreated: number;
    activeChannels: number;
    knowledgeDocs: number;
    teamMembers: number;
  };
  plans: PlanItem[];
  events: BillingEventItem[];
}

function formatPrice(cents: number, currency = "MXN") {
  if (cents === 0) return "Gratis";
  return `$${(cents / 100).toLocaleString("es-MX")} ${currency}/mes`;
}

function formatMoney(cents: number, currency = "MXN") {
  const abs = Math.abs(cents) / 100;
  const formatted = abs.toLocaleString("es-MX", {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${cents < 0 ? "-" : ""}$${formatted} ${currency}`;
}

interface PlanPreviewSummary {
  id: string;
  code: "FREE" | "PRO" | "ENTERPRISE";
  name: string;
  priceMonthlyCents: number;
  currency: string;
  maxChannels: number;
  maxKnowledgeDocs: number;
  maxTeamMembers: number;
  monthlyMessageLimit: number;
  monthlyTokenLimit: number;
  allowByok: boolean;
}

interface DowngradeImpactInfo {
  activeChannels: number;
  maxChannels: number;
  excessChannels: number;
  knowledgeDocs: number;
  maxKnowledgeDocs: number;
  excessKnowledgeDocs: number;
  teamMembers: number;
  maxTeamMembers: number;
  excessTeamMembers: number;
  monthlyMessagesUsed: number;
  targetMessageLimit: number;
  exceedsMonthlyMessages: boolean;
  monthlyTokensUsed: number;
  targetTokenLimit: number;
  exceedsMonthlyTokens: boolean;
  losesByok: boolean;
  losesCustomDomain: boolean;
  blockedByChannels: boolean;
  blockReason: string | null;
}

interface ChangePlanPreviewResponse {
  action:
    | "UPGRADE"
    | "DOWNGRADE"
    | "TRIAL_SWITCH"
    | "CHECKOUT"
    | "REACTIVATE"
    | "PAST_DUE_BLOCKED";
  currentPlan: PlanPreviewSummary;
  targetPlan: PlanPreviewSummary;
  prorationDate?: number;
  creditCents?: number;
  chargeCents?: number;
  taxCents?: number;
  immediateDueCents?: number;
  recurringAmountCents?: number;
  nextRenewalAt?: string | null;
  effectiveAt?: string | null;
  trialEndAt?: string | null;
  trialTooShortForDeferral?: boolean;
  currency?: string;
  isEstimate?: boolean;
  clearsPendingDowngrade?: boolean;
  impact?: DowngradeImpactInfo;
  error?: string;
}

function getStatusBadge(sub: BillingData["subscription"]): {
  label: string;
  tone: "active" | "neutral" | "warning" | "danger";
} {
  if (sub.isTrialing && !sub.isTrialExpired) {
    return {
      label: `Prueba (${sub.trialDaysRemaining ?? 14}d restantes)`,
      tone: "active",
    };
  }
  if (sub.isTrialExpired) {
    return { label: "Prueba finalizada", tone: "danger" };
  }
  if (sub.status === "ACTIVE" && sub.cancelAtPeriodEnd) {
    return { label: "Cancelación programada", tone: "warning" };
  }
  if (sub.status === "ACTIVE") {
    return { label: "Activa", tone: "active" };
  }
  if (sub.status === "CANCELED") {
    return { label: "Cancelada", tone: "neutral" };
  }
  if (sub.status === "PAUSED") {
    return { label: "Pausada", tone: "warning" };
  }
  if (sub.status === "PAST_DUE") {
    return { label: "Pago vencido", tone: "danger" };
  }
  if (sub.status === "TRIALING") {
    return { label: "En prueba", tone: "active" };
  }
  return { label: formatBillingStatus(sub.status), tone: "warning" };
}

export default function BillingPage() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const stripeStatus = searchParams.get("stripe_status");
  const stripeSessionId = searchParams.get("session_id");
  const stripeReturnedSuccess = stripeStatus === "success";
  const stripeReturnedCanceled = stripeStatus === "canceled";
  const tabParam = searchParams.get("tab");
  const resolvedTab: "overview" | "history" = tabParam === "history" ? "history" : "overview";

  const [activeTab, setActiveTab] = useState<"overview" | "history">(resolvedTab);

  useEffect(() => {
    setActiveTab(resolvedTab);
  }, [resolvedTab]);

  function handleTabChange(nextTab: "overview" | "history") {
    setActiveTab(nextTab);
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", nextTab);
    router.replace(`/dashboard/${tenantSlug}/billing?${params.toString()}`, { scroll: false });
  }

  const [data, setData] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [billingEmail, setBillingEmail] = useState("");
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [cancelingSchedule, setCancelingSchedule] = useState(false);
  const [previewModal, setPreviewModal] = useState<ChangePlanPreviewResponse | null>(null);
  const [confirmingPlanChange, setConfirmingPlanChange] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalRequiresPortal, setModalRequiresPortal] = useState(false);
  const [activeCheckout, setActiveCheckout] = useState<PendingCheckoutInfo | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [stripeReturnResolved, setStripeReturnResolved] = useState(false);
  const dismissedCheckoutIdRef = useRef<string | null>(null);
  const activeCheckoutSessionIdRef = useRef<string | null>(null);
  activeCheckoutSessionIdRef.current = activeCheckout?.checkoutSessionId ?? null;

  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(
    stripeReturnedSuccess
      ? {
          type: "ok",
          text: "Regresaste de Stripe. Confirmando el estado de tu suscripción...",
        }
      : stripeReturnedCanceled
      ? {
          type: "error",
          text: "El proceso de pago en Stripe fue cancelado. No se realizó ningún cargo.",
        }
      : null
  );

  const clearStripeQueryParams = useCallback(() => {
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("stripe_status");
    nextParams.delete("session_id");
    nextParams.delete("plan");
    const qs = nextParams.toString();
    router.replace(
      qs ? `/dashboard/${tenantSlug}/billing?${qs}` : `/dashboard/${tenantSlug}/billing`,
      { scroll: false }
    );
  }, [router, searchParams, tenantSlug]);

  useEffect(() => {
    if (stripeReturnedCanceled) {
      clearStripeQueryParams();
    }
  }, [stripeReturnedCanceled, clearStripeQueryParams]);

  const loadBilling = useCallback(async () => {
    const res = await fetch(`/api/tenants/${tenantSlug}/billing`);
    if (res.ok) {
      const json: BillingData = await res.json();
      setData(json);
      if (json.subscription.billingEmail) {
        setBillingEmail((prev) => prev || json.subscription.billingEmail || "");
      }
      if (json.justActivatedPlan) {
        setActiveCheckout(null);
        setStripeReturnResolved(true);
        setFeedback({
          type: "ok",
          text: `¡Pago confirmado! Tu plan ${json.justActivatedPlan.name} ya está activo.`,
        });
      } else if (
        json.pendingCheckout &&
        dismissedCheckoutIdRef.current !== json.pendingCheckout.checkoutSessionId
      ) {
        setActiveCheckout(json.pendingCheckout);
      } else if (!json.pendingCheckout) {
        setActiveCheckout(null);
      }
    }
    setLoading(false);
  }, [tenantSlug]);

  useEffect(() => {
    loadBilling();
  }, [loadBilling]);

  const checkPendingSync = useCallback(
    async (manual = false, explicitSessionId?: string | null) => {
      if (manual) {
        setSyncing(true);
      }
      try {
        const res = await fetch(`/api/tenants/${tenantSlug}/billing/sync`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId:
              explicitSessionId ||
              stripeSessionId ||
              activeCheckoutSessionIdRef.current ||
              undefined,
          }),
        });
        if (!res.ok) {
          if (manual) {
            const errJson = await res.json().catch(() => ({}));
            setFeedback({
              type: "error",
              text: errJson.error || "No se pudo verificar el estado en Stripe.",
            });
          }
          return false;
        }
        const json = await res.json();
        if (json.synced) {
          setActiveCheckout(null);
          setStripeReturnResolved(true);
          await loadBilling();
          if (stripeReturnedSuccess) {
            clearStripeQueryParams();
          }
          setFeedback({
            type: "ok",
            text: `¡Pago confirmado! Tu plan ${json.activatedPlanName || ""} ya está activo.`,
          });
          return true;
        }
        if (!json.pendingCheckout && activeCheckoutSessionIdRef.current) {
          setActiveCheckout(null);
          await loadBilling();
        }
        if (manual) {
          setFeedback({
            type: "ok",
            text: "Stripe aún no reporta el pago como completado. Si acabas de pagar, espera unos segundos y vuelve a intentar.",
          });
        }
        return false;
      } catch {
        if (manual) {
          setFeedback({
            type: "error",
            text: "Error de red verificando tu suscripción con Stripe.",
          });
        }
        return false;
      } finally {
        if (manual) {
          setSyncing(false);
        }
      }
    },
    [tenantSlug, loadBilling, stripeReturnedSuccess, stripeSessionId, clearStripeQueryParams]
  );

  useEffect(() => {
    const shouldPoll = Boolean(activeCheckout) || (stripeReturnedSuccess && !stripeReturnResolved);
    if (!shouldPoll) return;

    let cancelled = false;
    let inFlight = false;
    const startedAt = Date.now();
    const maxDurationMs = 15 * 60 * 1000;

    const runSync = async () => {
      if (cancelled || inFlight) return;
      if (Date.now() - startedAt > maxDurationMs) {
        clearInterval(intervalId);
        return;
      }
      inFlight = true;
      try {
        const synced = await checkPendingSync(false, stripeSessionId);
        if (synced) {
          clearInterval(intervalId);
        }
      } finally {
        inFlight = false;
      }
    };

    const intervalId = setInterval(runSync, 4000);
    if (stripeReturnedSuccess && !stripeReturnResolved) {
      void runSync();
    }

    const onFocus = () => {
      runSync();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        runSync();
      }
    };

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [activeCheckout, stripeReturnedSuccess, stripeReturnResolved, stripeSessionId, checkPendingSync]);

  async function handleSelectPlan(planCode: string) {
    setBusyPlan(planCode);
    setFeedback(null);
    setModalError(null);
    setModalRequiresPortal(false);
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/billing/change-plan/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planCode }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: json.error || "No se pudo evaluar el cambio de plan." });
        return;
      }

      setPreviewModal(json as ChangePlanPreviewResponse);
    } catch {
      setFeedback({ type: "error", text: "Error de red preparando el cambio de plan." });
    } finally {
      setBusyPlan(null);
    }
  }

  async function handleConfirmPlanChange() {
    if (!previewModal) return;
    setConfirmingPlanChange(true);
    setModalError(null);
    setModalRequiresPortal(false);
    setFeedback(null);

    try {
      if (previewModal.action === "CHECKOUT") {
        const res = await fetch(`/api/tenants/${tenantSlug}/billing/checkout`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            planCode: previewModal.targetPlan.code,
            billingEmail: billingEmail.trim() || undefined,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          setModalError(json.error || "No se pudo iniciar el checkout.");
          return;
        }
        if (json.mode === "STRIPE" && json.checkoutUrl) {
          dismissedCheckoutIdRef.current = null;
          window.location.href = json.checkoutUrl;
          return;
        }
        setPreviewModal(null);
        setFeedback({ type: "ok", text: json.message || "Plan actualizado correctamente." });
        await loadBilling();
        return;
      }

      const res = await fetch(`/api/tenants/${tenantSlug}/billing/change-plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planCode: previewModal.targetPlan.code,
          prorationDate: previewModal.prorationDate,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setModalError(json.error || "No se pudo completar el cambio de plan.");
        if (json.requiresPaymentAction) {
          setModalRequiresPortal(true);
        }
        return;
      }

      setPreviewModal(null);
      setFeedback({ type: "ok", text: json.message || "Cambio de plan aplicado." });
      await loadBilling();
    } catch {
      setModalError("Error de red procesando el cambio de plan.");
    } finally {
      setConfirmingPlanChange(false);
    }
  }

  async function handleCancelScheduledDowngrade() {
    setCancelingSchedule(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/billing/change-plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel_scheduled" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: json.error || "No se pudo cancelar el cambio programado.",
        });
        return;
      }
      setFeedback({ type: "ok", text: json.message || "Cambio programado cancelado." });
      await loadBilling();
    } catch {
      setFeedback({ type: "error", text: "Error de red cancelando el cambio programado." });
    } finally {
      setCancelingSchedule(false);
    }
  }

  async function handleOpenPortal() {
    setOpeningPortal(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/billing/portal`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok || !json.url) {
        setFeedback({
          type: "error",
          text: json.error || "No se pudo abrir el portal de pagos de Stripe.",
        });
        return;
      }
      window.location.href = json.url;
    } catch {
      setFeedback({
        type: "error",
        text: "Error de red abriendo el portal de pagos.",
      });
    } finally {
      setOpeningPortal(false);
    }
  }

  async function handleCancelSubscription() {
    if (
      !confirm(
        "¿Seguro que deseas cancelar la renovación automática de tu suscripción? Conservarás el acceso hasta el final del periodo pagado."
      )
    ) {
      return;
    }
    setCanceling(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/billing/cancel`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: json.error || "Error al cancelar." });
      } else {
        setFeedback({ type: "ok", text: json.message || "Suscripción cancelada." });
        await loadBilling();
      }
    } finally {
      setCanceling(false);
    }
  }

  if (loading || !data) {
    return (
      <div className="flex h-64 items-center justify-center text-app-muted">
        <Loader2 strokeWidth={1.6} className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  const appUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const statusBadge = getStatusBadge(data.subscription);
  const plansByCode = Object.fromEntries(
    data.plans.map((p) => [p.code.toUpperCase(), p.name])
  );

  const meters = [
    {
      label: "Mensajes este mes",
      used: data.usage.messagesCount,
      limit: data.currentPlan.monthlyMessageLimit,
      accent: true,
    },
    {
      label: "Tokens IA consumidos",
      used: data.usage.totalTokens,
      limit: data.currentPlan.monthlyTokenLimit,
      accent: false,
    },
    {
      label: "Documentos de conocimiento",
      used: data.usage.knowledgeDocs,
      limit: data.currentPlan.maxKnowledgeDocs,
      accent: false,
    },
    {
      label: "Canales activos",
      used: data.usage.activeChannels,
      limit: data.currentPlan.maxChannels,
      accent: false,
    },
  ];

  const headerByTab = {
    overview: {
      title: "Plan y consumo",
      subtitle: "Administra tu prueba o suscripción con Stripe y revisa tus cuotas mensuales",
    },
    history: {
      title: "Historial de pagos",
      subtitle: "Consulta eventos de facturación y movimientos de tu suscripción",
    },
  } as const;
  const currentHeader = headerByTab[activeTab];

  return (
    <div className="space-y-6">
      <PageHeader
        title={currentHeader.title}
        subtitle={currentHeader.subtitle}
        action={
          <StatusBadge tone="neutral">
            <ShieldCheck strokeWidth={1.75} className="h-3.5 w-3.5 text-brand-600" />
            <span>Pagos seguros con Stripe</span>
          </StatusBadge>
        }
      />

      <UnderlineTabs
        tabs={[
          { id: "overview", label: "Plan y consumo" },
          { id: "history", label: "Historial de pagos", count: data.events.length },
        ]}
        activeTab={activeTab}
        onChange={handleTabChange}
        className="lg:hidden"
      />

      {/* Trial / Expiration / Pending Downgrade Banners */}
      {data.subscription.isTrialing &&
        !data.subscription.isTrialExpired &&
        !data.subscription.hasStripeSubscription && (
          <CalloutBanner
            tone="info"
            title={
              <>
                Prueba gratis activa: te quedan{" "}
                <span className="tabular-nums">
                  {data.subscription.trialDaysRemaining ?? 14}
                </span>{" "}
                días con acceso completo
              </>
            }
          >
            {data.subscription.trialEndsAt && (
              <>
                Finaliza el{" "}
                <span className="font-medium text-app-ink">
                  {new Date(data.subscription.trialEndsAt).toLocaleDateString("es-MX", {
                    dateStyle: "medium",
                  })}
                </span>
                .{" "}
              </>
            )}
            Si eliges un plan ahora, no se te cobrará hoy: el primer cargo iniciará al terminar tu
            prueba gratis (si faltan al menos 48 horas).
          </CalloutBanner>
        )}

      {data.subscription.isTrialing &&
        !data.subscription.isTrialExpired &&
        data.subscription.hasStripeSubscription && (
          <CalloutBanner
            tone="success"
            title={`Plan ${data.currentPlan.name} confirmado en periodo de prueba`}
          >
            Sigues en prueba gratis sin costo. Tu primer cobro automático se realizará{" "}
            {data.subscription.trialEndsAt
              ? `el ${new Date(data.subscription.trialEndsAt).toLocaleDateString("es-MX", {
                  dateStyle: "long",
                })}`
              : "al finalizar el periodo de prueba"}
            . Puedes cambiar de plan sin cargos antes de esa fecha.
          </CalloutBanner>
        )}

      {!data.subscription.hasActiveAccess && (
        <CalloutBanner
          tone="danger"
          title={
            data.subscription.isTrialExpired
              ? "Tu prueba gratis de 14 días ha finalizado"
              : "Tu suscripción no está activa"
          }
        >
          Selecciona un plan para reactivar tu recepcionista con IA y seguir agendando citas en
          Google Calendar.
        </CalloutBanner>
      )}

      {data.subscription.pendingPlan && (
        <CalloutBanner
          tone="warning"
          title={`Cambio programado a ${data.subscription.pendingPlan.name}`}
          action={
            <button
              type="button"
              onClick={handleCancelScheduledDowngrade}
              disabled={cancelingSchedule}
              className={btnSecondary}
            >
              {cancelingSchedule ? "Cancelando..." : "Cancelar cambio programado"}
            </button>
          }
        >
          Seguirás usando <span className="font-medium text-app-ink">{data.currentPlan.name}</span>{" "}
          hasta el{" "}
          <span className="font-medium text-app-ink">
            {data.subscription.pendingPlanEffectiveAt
              ? new Date(data.subscription.pendingPlanEffectiveAt).toLocaleDateString("es-MX", {
                  dateStyle: "long",
                })
              : "fin del periodo actual"}
          </span>
          . En esa fecha cambiará a{" "}
          {formatPrice(
            data.subscription.pendingPlan.priceMonthlyCents,
            data.subscription.pendingPlan.currency
          )}
          .
        </CalloutBanner>
      )}

      {data.subscription.status === "ACTIVE" && data.subscription.cancelAtPeriodEnd && (
        <CalloutBanner tone="warning" title="Renovación automática cancelada">
          Tu plan {data.currentPlan.name} seguirá activo
          {data.subscription.currentPeriodEnd
            ? ` hasta el ${new Date(data.subscription.currentPeriodEnd).toLocaleDateString(
                "es-MX",
                { dateStyle: "long" }
              )}`
            : " hasta el fin del periodo actual"}
          . Puedes reactivar la renovación o cambiar tu tarjeta desde el portal de pagos.
        </CalloutBanner>
      )}

      {!data.stripeConfigured && (
        <CalloutBanner tone="warning" title="Modo simulador de Stripe activo">
          No se detectó <code className="font-mono">STRIPE_SECRET_KEY</code> en{" "}
          <code className="font-mono">.env</code>. Los cambios de plan se aplican en local para
          pruebas. Para cobrar en producción, configura{" "}
          <code className="font-mono">STRIPE_SECRET_KEY</code>,{" "}
          <code className="font-mono">STRIPE_WEBHOOK_SECRET</code> y apunta el webhook a{" "}
          <code className="font-mono font-medium">{appUrl}/api/webhooks/stripe</code>.
        </CalloutBanner>
      )}

      {activeCheckout && (
        <CalloutBanner
          tone="info"
          title={`Esperando confirmación de pago para ${activeCheckout.planName}`}
        >
          <p>
            Si completaste el checkout en Stripe o en otra pestaña, verificamos automáticamente cada
            pocos segundos para activar tu plan.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => checkPendingSync(true)}
              disabled={syncing}
              className={btnPrimary}
            >
              {syncing ? (
                <Loader2 strokeWidth={1.75} className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw strokeWidth={1.75} className="h-4 w-4" />
              )}
              <span>{syncing ? "Verificando" : "Verificar pago ahora"}</span>
            </button>
            {activeCheckout.checkoutUrl && (
              <a
                href={activeCheckout.checkoutUrl}
                className={btnSecondary}
              >
                <span>Continuar pago en Stripe</span>
                <ExternalLink strokeWidth={1.75} className="h-3.5 w-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                dismissedCheckoutIdRef.current = activeCheckout.checkoutSessionId;
                setActiveCheckout(null);
              }}
              className="inline-flex h-9 items-center justify-center rounded-full px-3 text-[13px] font-medium text-app-secondary transition-colors hover:bg-white/70 hover:text-app-ink"
            >
              Ocultar
            </button>
          </div>
        </CalloutBanner>
      )}

      {feedback && (
        <CalloutBanner tone={feedback.type === "ok" ? "success" : "danger"}>
          {feedback.text}
        </CalloutBanner>
      )}

      {activeTab === "overview" && (
        <div className="space-y-8 pt-2">
          {/* Open Brevo-style Summary + Usage */}
          <div className="space-y-6 border-b border-app-divider pb-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-[16px] font-semibold text-app-ink">Tu plan actual</h2>
                  <StatusBadge tone={statusBadge.tone}>{statusBadge.label}</StatusBadge>
                </div>
                <KeyValueList
                  items={[
                    { label: "Plan", value: data.currentPlan.name },
                    {
                      label: "Precio",
                      value: (
                        <span className="tabular-nums">
                          {formatPrice(data.currentPlan.priceMonthlyCents, data.currentPlan.currency)}
                        </span>
                      ),
                    },
                    ...(data.subscription.currentPeriodEnd
                      ? [
                          {
                            label: data.subscription.cancelAtPeriodEnd
                              ? "Acceso activo hasta"
                              : "Próxima renovación",
                            value: new Date(data.subscription.currentPeriodEnd).toLocaleDateString(
                              "es-MX",
                              { dateStyle: "medium" }
                            ),
                          },
                        ]
                      : []),
                  ]}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {data.stripeConfigured && data.subscription.stripeCustomerId && (
                  <button
                    type="button"
                    onClick={handleOpenPortal}
                    disabled={openingPortal}
                    className={btnSecondary}
                  >
                    {openingPortal ? (
                      <Loader2 strokeWidth={1.6} className="h-4 w-4 animate-spin" />
                    ) : (
                      <CreditCard strokeWidth={1.6} className="h-4 w-4" />
                    )}
                    <span>Administrar pagos y facturas</span>
                  </button>
                )}

                {(data.subscription.status === "ACTIVE" ||
                  (data.subscription.status === "TRIALING" &&
                    data.subscription.hasStripeSubscription)) &&
                  !data.subscription.cancelAtPeriodEnd && (
                    <button
                      type="button"
                      onClick={handleCancelSubscription}
                      disabled={canceling}
                      className={btnDangerGhost}
                    >
                      <XCircle strokeWidth={1.6} className="h-4 w-4" />
                      <span>{canceling ? "Cancelando" : "Cancelar suscripción"}</span>
                    </button>
                  )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 pt-2 sm:grid-cols-2 lg:grid-cols-4">
              {meters.map((m) => {
                const pct = Math.min(100, Math.round((m.used / Math.max(1, m.limit)) * 100));
                return (
                  <div key={m.label}>
                    <div className="mb-2 flex justify-between text-[13px] text-app-secondary">
                      <span>{m.label}</span>
                      <span className="font-medium tabular-nums text-app-ink">
                        {m.used.toLocaleString("es-MX")}/{m.limit.toLocaleString("es-MX")}
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-app-raised">
                      <div
                        className={`h-full rounded-full ${
                          pct >= 90 ? "bg-red-600" : m.accent ? "bg-brand-600" : "bg-app-ink"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Plans Catalog */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {data.plans.map((plan) => {
              const hasLiveSubscription =
                data.subscription.status === "ACTIVE" ||
                (data.subscription.status === "TRIALING" &&
                  data.subscription.hasStripeSubscription);
              const isCurrentActive =
                plan.code === data.currentPlan.code &&
                hasLiveSubscription &&
                !data.subscription.cancelAtPeriodEnd;
              const isPendingTarget = data.subscription.pendingPlan?.code === plan.code;
              const hasPendingDowngrade = Boolean(data.subscription.pendingPlan);
              const isUpgrade = plan.priceMonthlyCents > data.currentPlan.priceMonthlyCents;
              const isPro = plan.code === "PRO";
              const buttonDisabled =
                busyPlan !== null ||
                isPendingTarget ||
                (isCurrentActive && !hasPendingDowngrade);

              return (
                <div
                  key={plan.id}
                  className={`flex flex-col rounded-2xl border p-6 ${
                    isPro
                      ? "border-brand-600 bg-brand-50/30"
                      : "border-app-border bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[17px] font-semibold text-app-ink">{plan.name}</h3>
                    {isPendingTarget ? (
                      <StatusBadge tone="warning">Programado</StatusBadge>
                    ) : (
                      isPro && <StatusBadge tone="active">Más elegido</StatusBadge>
                    )}
                  </div>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-app-secondary">
                    {plan.description}
                  </p>
                  <div className="mt-5 text-[26px] font-semibold tracking-[-0.02em] tabular-nums text-app-ink">
                    {formatPrice(plan.priceMonthlyCents, plan.currency)}
                  </div>

                  <ul className="mt-6 flex-1 space-y-3 text-[13px] text-app-ink">
                    <li className="flex items-center gap-2.5">
                      <Check strokeWidth={1.75} className="h-4 w-4 shrink-0 text-brand-600" />
                      <span>
                        Hasta {plan.monthlyMessageLimit.toLocaleString("es-MX")} mensajes/mes
                      </span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check strokeWidth={1.75} className="h-4 w-4 shrink-0 text-brand-600" />
                      <span>Hasta {plan.maxChannels} canales activos</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check strokeWidth={1.75} className="h-4 w-4 shrink-0 text-brand-600" />
                      <span>Hasta {plan.maxKnowledgeDocs} documentos y FAQs</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check strokeWidth={1.75} className="h-4 w-4 shrink-0 text-brand-600" />
                      <span>Hasta {plan.maxTeamMembers} personas en tu equipo</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check strokeWidth={1.75} className="h-4 w-4 shrink-0 text-brand-600" />
                      <span>Sincronización con Google Calendar</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check
                        strokeWidth={1.75}
                        className={`h-4 w-4 shrink-0 ${
                          plan.allowByok ? "text-brand-600" : "text-neutral-300"
                        }`}
                      />
                      <span className={plan.allowByok ? "" : "text-app-muted line-through"}>
                        Tu propia API Key (OpenAI o Gemini)
                      </span>
                    </li>
                  </ul>

                  <button
                    type="button"
                    disabled={buttonDisabled}
                    onClick={() =>
                      isCurrentActive && hasPendingDowngrade
                        ? handleCancelScheduledDowngrade()
                        : handleSelectPlan(plan.code)
                    }
                    className={`mt-7 w-full ${
                      isCurrentActive && !hasPendingDowngrade
                        ? btnSecondary
                        : isPro
                        ? btnPrimary
                        : btnSecondary
                    }`}
                  >
                    {busyPlan === plan.code || (isCurrentActive && cancelingSchedule) ? (
                      <>
                        <Loader2 strokeWidth={1.75} className="h-4 w-4 animate-spin" />
                        <span>Procesando</span>
                      </>
                    ) : isCurrentActive && hasPendingDowngrade ? (
                      "Mantener este plan"
                    ) : isCurrentActive ? (
                      "Plan activo"
                    ) : isPendingTarget ? (
                      "Cambio programado"
                    ) : plan.code === data.currentPlan.code &&
                      hasLiveSubscription &&
                      data.subscription.cancelAtPeriodEnd ? (
                      "Reactivar renovación"
                    ) : hasLiveSubscription ? (
                      <>
                        <span>
                          {isUpgrade ? `Mejorar a ${plan.name}` : `Cambiar a ${plan.name}`}
                        </span>
                        <ArrowRight strokeWidth={1.75} className="h-3.5 w-3.5" />
                      </>
                    ) : data.stripeConfigured ? (
                      <>
                        <span>Elegir {plan.name}</span>
                        <ExternalLink strokeWidth={1.75} className="h-3.5 w-3.5" />
                      </>
                    ) : (
                      `Activar ${plan.name} (Simulador)`
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === "history" && (
        <div className="pt-2">
          <TableShell>
            <table className="stack-table w-full text-left text-[14px]">
              <thead className="border-b border-app-divider bg-white text-[13px] font-semibold text-app-secondary">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Evento</th>
                  <th className="px-5 py-3.5 font-semibold">Plan y proveedor</th>
                  <th className="px-5 py-3.5 text-right font-semibold">Monto</th>
                  <th className="px-5 py-3.5 font-semibold">Estado</th>
                  <th className="px-5 py-3.5 font-semibold">Factura</th>
                  <th className="px-5 py-3.5 text-right font-semibold">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-app-divider">
                {data.events.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-[14px] text-app-muted">
                      No hay movimientos de facturación registrados
                    </td>
                  </tr>
                ) : (
                  data.events.map((ev) => {
                    const hostedInvoiceUrl = ev.metadataJson?.hostedInvoiceUrl || null;
                    const invoicePdf = ev.metadataJson?.invoicePdf || null;
                    return (
                      <tr key={ev.id} className="hover:bg-app-raised/50">
                        <td className="px-5 py-4 font-medium text-app-ink">
                          {formatBillingEventType(ev.eventType)}
                        </td>
                        <td data-label="Plan y proveedor" className="px-5 py-4 text-[13px] text-app-secondary">
                          <div className="flex items-center gap-2">
                            {ev.planCode && (
                              <StatusBadge tone="neutral">
                                {formatPlanName(ev.planCode, plansByCode)}
                              </StatusBadge>
                            )}
                            <span>{formatBillingProvider(ev.provider)}</span>
                          </div>
                        </td>
                        <td data-label="Monto" className="px-5 py-4 text-right font-medium tabular-nums text-app-ink">
                          {ev.amountCents > 0
                            ? `$${(ev.amountCents / 100).toLocaleString("es-MX")} ${ev.currency}`
                            : "$0"}
                        </td>
                        <td data-label="Estado" className="px-5 py-4">
                          <StatusBadge tone={getBillingStatusTone(ev.status)}>
                            {formatBillingStatus(ev.status, ev.eventType)}
                          </StatusBadge>
                        </td>
                        <td data-label="Factura" className="px-5 py-4 text-[13px]">
                          {hostedInvoiceUrl || invoicePdf ? (
                            <div className="flex items-center gap-3">
                              {hostedInvoiceUrl && (
                                <a
                                  href={hostedInvoiceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"
                                >
                                  <span>Ver recibo</span>
                                  <ExternalLink strokeWidth={1.75} className="h-3 w-3" />
                                </a>
                              )}
                              {invoicePdf && (
                                <a
                                  href={invoicePdf}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-app-secondary hover:text-app-ink hover:underline"
                                >
                                  <span>PDF</span>
                                  <ExternalLink strokeWidth={1.75} className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          ) : (
                            <span className="text-app-muted">—</span>
                          )}
                        </td>
                        <td data-label="Fecha" className="px-5 py-4 text-right tabular-nums text-app-muted">
                          {new Date(ev.createdAt).toLocaleDateString("es-MX")}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </TableShell>
        </div>
      )}
      {previewModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="plan-change-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-lg rounded-2xl border border-app-border bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="plan-change-modal-title"
                  className="text-[18px] font-semibold text-app-ink"
                >
                  {previewModal.action === "PAST_DUE_BLOCKED"
                    ? "Pago vencido pendiente"
                    : previewModal.action === "REACTIVATE"
                    ? `Reactivar ${previewModal.targetPlan.name}`
                    : previewModal.action === "UPGRADE"
                    ? `Mejorar a ${previewModal.targetPlan.name}`
                    : previewModal.action === "DOWNGRADE"
                    ? `Programar cambio a ${previewModal.targetPlan.name}`
                    : previewModal.action === "TRIAL_SWITCH"
                    ? `Cambiar a ${previewModal.targetPlan.name} en prueba`
                    : `Suscribirte a ${previewModal.targetPlan.name}`}
                </h2>
                <p className="mt-1 text-[13px] text-app-secondary">
                  {previewModal.currentPlan.name} → {previewModal.targetPlan.name}
                </p>
              </div>
              <button
                type="button"
                aria-label="Cerrar modal"
                disabled={confirmingPlanChange}
                onClick={() => setPreviewModal(null)}
                className="rounded-lg p-1.5 text-app-muted transition-colors hover:bg-app-raised hover:text-app-ink"
              >
                <X strokeWidth={1.75} className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {previewModal.action === "PAST_DUE_BLOCKED" && (
                <CalloutBanner tone="danger" title="Actualiza tu método de pago">
                  {previewModal.error}
                </CalloutBanner>
              )}

              {previewModal.action === "REACTIVATE" && (
                <div className="space-y-2 rounded-xl border border-app-border bg-app-raised/40 p-4 text-[13px]">
                  <div className="flex justify-between text-[15px] font-semibold text-app-ink">
                    <span>Cobro hoy</span>
                    <span className="tabular-nums">$0</span>
                  </div>
                  <p className="text-app-secondary">
                    Se reactivará la renovación automática de tu plan{" "}
                    <span className="font-medium text-app-ink">
                      {previewModal.targetPlan.name}
                    </span>{" "}
                    (
                    {formatPrice(
                      previewModal.targetPlan.priceMonthlyCents,
                      previewModal.targetPlan.currency
                    )}
                    )
                    {previewModal.nextRenewalAt
                      ? ` a partir del ${new Date(previewModal.nextRenewalAt).toLocaleDateString(
                          "es-MX",
                          { dateStyle: "long" }
                        )}`
                      : ""}
                    .
                  </p>
                </div>
              )}

              {previewModal.action === "UPGRADE" && (
                <div className="space-y-3 rounded-xl border border-app-border bg-app-raised/40 p-4 text-[13px]">
                  <div className="flex justify-between text-app-secondary">
                    <span>Crédito por días no usados ({previewModal.currentPlan.name})</span>
                    <span className="font-medium tabular-nums text-emerald-700">
                      {formatMoney(previewModal.creditCents ?? 0, previewModal.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-app-secondary">
                    <span>Cargo proporcional ({previewModal.targetPlan.name})</span>
                    <span className="font-medium tabular-nums text-app-ink">
                      {formatMoney(previewModal.chargeCents ?? 0, previewModal.currency)}
                    </span>
                  </div>
                  {(previewModal.taxCents ?? 0) > 0 && (
                    <div className="flex justify-between text-app-secondary">
                      <span>Impuestos</span>
                      <span className="font-medium tabular-nums text-app-ink">
                        {formatMoney(previewModal.taxCents ?? 0, previewModal.currency)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-app-divider pt-3 text-[15px] font-semibold text-app-ink">
                    <span>
                      {previewModal.isEstimate ? "Total estimado a cobrar hoy" : "Total a cobrar hoy"}
                    </span>
                    <span className="tabular-nums">
                      {formatMoney(previewModal.immediateDueCents ?? 0, previewModal.currency)}
                    </span>
                  </div>
                  <p className="text-[12px] text-app-muted">
                    Tu próxima renovación será por{" "}
                    {formatPrice(
                      previewModal.targetPlan.priceMonthlyCents,
                      previewModal.targetPlan.currency
                    )}
                    {previewModal.nextRenewalAt
                      ? ` el ${new Date(previewModal.nextRenewalAt).toLocaleDateString("es-MX", {
                          dateStyle: "medium",
                        })}`
                      : ""}
                    . Tus nuevos límites se activan al instante.
                  </p>
                  {previewModal.clearsPendingDowngrade && (
                    <p className="text-[12px] font-medium text-amber-800">
                      Esto también cancelará el cambio de plan que tenías programado.
                    </p>
                  )}
                </div>
              )}

              {previewModal.action === "DOWNGRADE" && (
                <div className="space-y-3 rounded-xl border border-app-border bg-app-raised/40 p-4 text-[13px]">
                  <div className="flex justify-between text-[15px] font-semibold text-app-ink">
                    <span>Cobro hoy</span>
                    <span className="tabular-nums">
                      {formatMoney(0, previewModal.currency || previewModal.targetPlan.currency)}
                    </span>
                  </div>
                  <p className="text-app-secondary">
                    Tu cambio entrará en vigor al finalizar tu periodo actual (
                    <span className="font-medium text-app-ink">
                      {previewModal.effectiveAt
                        ? new Date(previewModal.effectiveAt).toLocaleDateString("es-MX", {
                            dateStyle: "long",
                          })
                        : "fin del ciclo"}
                    </span>
                    ). Hasta esa fecha seguirás usando{" "}
                    <span className="font-medium text-app-ink">
                      {previewModal.currentPlan.name}
                    </span>
                    .
                  </p>
                </div>
              )}

              {previewModal.action === "TRIAL_SWITCH" && (
                <div className="space-y-2 rounded-xl border border-app-border bg-app-raised/40 p-4 text-[13px]">
                  <div className="flex justify-between text-[15px] font-semibold text-app-ink">
                    <span>Cobro hoy</span>
                    <span className="tabular-nums">$0</span>
                  </div>
                  <p className="text-app-secondary">
                    El cambio de funciones aplica de inmediato. Tu primer cobro por{" "}
                    <span className="font-medium text-app-ink">
                      {formatPrice(
                        previewModal.targetPlan.priceMonthlyCents,
                        previewModal.targetPlan.currency
                      )}
                    </span>{" "}
                    seguirá realizándose{" "}
                    {previewModal.effectiveAt
                      ? `el ${new Date(previewModal.effectiveAt).toLocaleDateString("es-MX", {
                          dateStyle: "long",
                        })}`
                      : "al finalizar tu periodo de prueba"}
                    .
                  </p>
                </div>
              )}

              {previewModal.action === "CHECKOUT" && (
                <div className="space-y-2 rounded-xl border border-app-border bg-app-raised/40 p-4 text-[13px]">
                  <div className="flex justify-between text-[15px] font-semibold text-app-ink">
                    <span>Cobro hoy</span>
                    <span className="tabular-nums">
                      {formatMoney(
                        previewModal.immediateDueCents ?? 0,
                        previewModal.targetPlan.currency
                      )}
                    </span>
                  </div>
                  {previewModal.trialEndAt ? (
                    <p className="text-app-secondary">
                      Conservas tus días restantes de prueba gratis. Tu primer cobro por{" "}
                      <span className="font-medium text-app-ink">
                        {formatPrice(
                          previewModal.targetPlan.priceMonthlyCents,
                          previewModal.targetPlan.currency
                        )}
                      </span>{" "}
                      se hará el{" "}
                      <span className="font-medium text-app-ink">
                        {new Date(previewModal.trialEndAt).toLocaleDateString("es-MX", {
                          dateStyle: "long",
                        })}
                      </span>
                      .
                    </p>
                  ) : (
                    <p className="text-app-secondary">
                      {previewModal.trialTooShortForDeferral
                        ? "Tu prueba termina en menos de 48 horas, por lo que Stripe iniciará el ciclo de facturación hoy."
                        : `Se iniciará tu suscripción mensual por ${formatPrice(
                            previewModal.targetPlan.priceMonthlyCents,
                            previewModal.targetPlan.currency
                          )}.`}
                    </p>
                  )}
                </div>
              )}

              {previewModal.impact?.blockedByChannels && (
                <CalloutBanner
                  tone="danger"
                  title="Desactiva canales antes de bajar de plan"
                >
                  <p>{previewModal.impact.blockReason}</p>
                  <Link
                    href={`/dashboard/${tenantSlug}/channels?tab=meta`}
                    className="mt-2 inline-flex items-center gap-1 font-medium text-red-900 underline underline-offset-2"
                  >
                    <span>Ir a Canales para desactivar</span>
                    <ArrowRight strokeWidth={1.75} className="h-3.5 w-3.5" />
                  </Link>
                </CalloutBanner>
              )}

              {previewModal.impact &&
                !previewModal.impact.blockedByChannels &&
                (previewModal.impact.excessKnowledgeDocs > 0 ||
                  previewModal.impact.excessTeamMembers > 0 ||
                  previewModal.impact.exceedsMonthlyMessages ||
                  previewModal.impact.exceedsMonthlyTokens ||
                  previewModal.impact.losesByok ||
                  previewModal.impact.losesCustomDomain) && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-[13px] text-amber-950">
                    <div className="flex items-center gap-2 font-semibold">
                      <AlertTriangle strokeWidth={1.75} className="h-4 w-4 text-amber-700" />
                      <span>Impacto en tus recursos al aplicar el plan</span>
                    </div>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-[12px] text-amber-900">
                      {previewModal.impact.excessKnowledgeDocs > 0 && (
                        <li>
                          Documentos: tienes {previewModal.impact.knowledgeDocs} (límite:{" "}
                          {previewModal.impact.maxKnowledgeDocs}). Se conservarán, pero no podrás
                          subir nuevos hasta liberar espacio.
                        </li>
                      )}
                      {previewModal.impact.excessTeamMembers > 0 && (
                        <li>
                          Equipo: tienes {previewModal.impact.teamMembers} miembros (límite:{" "}
                          {previewModal.impact.maxTeamMembers}). Todos conservan acceso, pero no
                          podrás invitar nuevos.
                        </li>
                      )}
                      {previewModal.impact.exceedsMonthlyMessages && (
                        <li>
                          Mensajes: llevas {previewModal.impact.monthlyMessagesUsed.toLocaleString("es-MX")}{" "}
                          este mes (límite destino:{" "}
                          {previewModal.impact.targetMessageLimit.toLocaleString("es-MX")}).
                        </li>
                      )}
                      {previewModal.impact.exceedsMonthlyTokens && (
                        <li>
                          Tokens: llevas {previewModal.impact.monthlyTokensUsed.toLocaleString("es-MX")}{" "}
                          este mes (límite destino:{" "}
                          {previewModal.impact.targetTokenLimit.toLocaleString("es-MX")}).
                        </li>
                      )}
                      {previewModal.impact.losesByok && (
                        <li>
                          API Key propia (BYOK): el agente volverá al motor administrado por Atendik
                          (tu clave seguirá guardada por si vuelves a Pro).
                        </li>
                      )}
                      {previewModal.impact.losesCustomDomain && (
                        <li>
                          Dominio personalizado: dejará de resolver mientras no estés en Red y
                          Agencias.
                        </li>
                      )}
                    </ul>
                  </div>
                )}

              {modalError && (
                <CalloutBanner tone="danger">
                  <p>{modalError}</p>
                  {modalRequiresPortal && (
                    <button
                      type="button"
                      onClick={handleOpenPortal}
                      disabled={openingPortal}
                      className={`${btnSecondary} mt-2.5`}
                    >
                      Abrir portal de pagos de Stripe
                    </button>
                  )}
                </CalloutBanner>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={confirmingPlanChange}
                onClick={() => setPreviewModal(null)}
                className={btnSecondary}
              >
                Cerrar
              </button>

              {previewModal.action === "PAST_DUE_BLOCKED" ? (
                <button
                  type="button"
                  onClick={handleOpenPortal}
                  disabled={openingPortal}
                  className={btnPrimary}
                >
                  {openingPortal ? (
                    <Loader2 strokeWidth={1.75} className="h-4 w-4 animate-spin" />
                  ) : (
                    <CreditCard strokeWidth={1.75} className="h-4 w-4" />
                  )}
                  <span>Ir al portal de Stripe</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={
                    confirmingPlanChange || Boolean(previewModal.impact?.blockedByChannels)
                  }
                  onClick={handleConfirmPlanChange}
                  className={btnPrimary}
                >
                  {confirmingPlanChange ? (
                    <>
                      <Loader2 strokeWidth={1.75} className="h-4 w-4 animate-spin" />
                      <span>Procesando</span>
                    </>
                  ) : previewModal.action === "REACTIVATE" ? (
                    "Reactivar renovación"
                  ) : previewModal.action === "UPGRADE" ? (
                    "Confirmar y mejorar plan"
                  ) : previewModal.action === "DOWNGRADE" ? (
                    "Programar cambio"
                  ) : previewModal.action === "TRIAL_SWITCH" ? (
                    "Confirmar cambio en prueba"
                  ) : data.stripeConfigured ? (
                    "Continuar a Stripe"
                  ) : (
                    "Confirmar (Simulador)"
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
