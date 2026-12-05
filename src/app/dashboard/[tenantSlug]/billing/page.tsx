"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  CreditCard,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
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
    stripeCustomerId: string | null;
    stripeSubscriptionId: string | null;
    billingEmail: string | null;
    cancelAtPeriodEnd: boolean;
    currentPeriodEnd: string | null;
    trialEndsAt: string | null;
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
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/billing/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planCode, billingEmail: billingEmail.trim() || undefined }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: json.error || "No se pudo cambiar el plan." });
        return;
      }

      if (json.mode === "STRIPE" && json.checkoutUrl) {
        dismissedCheckoutIdRef.current = null;
        window.location.href = json.checkoutUrl;
        return;
      }

      setFeedback({ type: "ok", text: json.message || "Plan actualizado correctamente." });
      await loadBilling();
    } catch {
      setFeedback({ type: "error", text: "Error de red procesando el cambio de plan." });
    } finally {
      setBusyPlan(null);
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Plan y facturación"
        subtitle="Administra tu prueba o suscripción con Stripe y revisa tus cuotas mensuales"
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
      />

      {/* Trial / Expiration Banner */}
      {data.subscription.isTrialing && !data.subscription.isTrialExpired && (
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
          Elige un plan antes de esa fecha para mantener activo a tu recepcionista.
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

                {data.subscription.status === "ACTIVE" && !data.subscription.cancelAtPeriodEnd && (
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

            <div className="grid gap-6 pt-2 sm:grid-cols-2 lg:grid-cols-4">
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
          <div className="grid gap-6 lg:grid-cols-3">
            {data.plans.map((plan) => {
              const isCurrentActive =
                plan.code === data.currentPlan.code &&
                data.subscription.status === "ACTIVE" &&
                !data.subscription.cancelAtPeriodEnd;
              const isPro = plan.code === "PRO";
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
                    {isPro && <StatusBadge tone="active">Más elegido</StatusBadge>}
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
                    disabled={isCurrentActive || busyPlan !== null}
                    onClick={() => handleSelectPlan(plan.code)}
                    className={`mt-7 w-full ${
                      isCurrentActive
                        ? btnSecondary
                        : isPro
                        ? btnPrimary
                        : btnSecondary
                    }`}
                  >
                    {busyPlan === plan.code ? (
                      <>
                        <Loader2 strokeWidth={1.75} className="h-4 w-4 animate-spin" />
                        <span>Procesando</span>
                      </>
                    ) : isCurrentActive ? (
                      "Plan activo"
                    ) : data.stripeConfigured ? (
                      <>
                        <span>
                          {data.subscription.status === "ACTIVE"
                            ? `Cambiar a ${plan.name}`
                            : "Suscribirme con Stripe"}
                        </span>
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
            <table className="w-full text-left text-[14px]">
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
                        <td className="px-5 py-4 text-[13px] text-app-secondary">
                          <div className="flex items-center gap-2">
                            {ev.planCode && (
                              <StatusBadge tone="neutral">
                                {formatPlanName(ev.planCode, plansByCode)}
                              </StatusBadge>
                            )}
                            <span>{formatBillingProvider(ev.provider)}</span>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-right font-medium tabular-nums text-app-ink">
                          {ev.amountCents > 0
                            ? `$${(ev.amountCents / 100).toLocaleString("es-MX")} ${ev.currency}`
                            : "$0"}
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge tone={getBillingStatusTone(ev.status)}>
                            {formatBillingStatus(ev.status, ev.eventType)}
                          </StatusBadge>
                        </td>
                        <td className="px-5 py-4 text-[13px]">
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
                        <td className="px-5 py-4 text-right tabular-nums text-app-muted">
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
    </div>
  );
}
