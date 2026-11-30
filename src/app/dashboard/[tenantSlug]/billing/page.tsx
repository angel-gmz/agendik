"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import {
  CreditCard,
  Check,
  Loader2,
  AlertTriangle,
  ExternalLink,
  ShieldCheck,
  Receipt,
  XCircle,
  Clock,
} from "lucide-react";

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
  createdAt: string;
}

interface BillingData {
  mpConfigured: boolean;
  subscription: {
    status: string;
    mpPreapprovalId: string | null;
    mpPayerEmail: string | null;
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

function getStatusBadge(sub: BillingData["subscription"]) {
  if (sub.isTrialing && !sub.isTrialExpired) {
    return {
      label: `Prueba (${sub.trialDaysRemaining ?? 14}d restantes)`,
      className: "bg-brand-50 text-brand-800 border border-brand-200",
    };
  }
  if (sub.isTrialExpired) {
    return {
      label: "Prueba finalizada",
      className: "bg-red-50 text-red-700 border border-red-200",
    };
  }
  if (sub.status === "ACTIVE") {
    return {
      label: "Activa",
      className: "bg-emerald-50 text-emerald-800 border border-emerald-200",
    };
  }
  if (sub.status === "CANCELED") {
    return {
      label: "Cancelada",
      className: "bg-app-raised text-app-secondary border border-app-border",
    };
  }
  return {
    label: sub.status,
    className: "bg-amber-50 text-amber-800 border border-amber-200",
  };
}

export default function BillingPage() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const searchParams = useSearchParams();
  const mpReturned = searchParams.get("mp_status") === "returned";

  const [data, setData] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [payerEmail, setPayerEmail] = useState("");
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [canceling, setCanceling] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(
    mpReturned
      ? {
          type: "ok",
          text: "Regresaste de Mercado Pago. Tu suscripción se activará automáticamente en cuanto recibamos la confirmación del webhook.",
        }
      : null
  );

  const loadBilling = useCallback(async () => {
    const res = await fetch(`/api/tenants/${tenantSlug}/billing`);
    if (res.ok) {
      const json: BillingData = await res.json();
      setData(json);
      if (json.subscription.mpPayerEmail && !payerEmail) {
        setPayerEmail(json.subscription.mpPayerEmail);
      }
    }
    setLoading(false);
  }, [tenantSlug, payerEmail]);

  useEffect(() => {
    loadBilling();
  }, [loadBilling]);

  async function handleSelectPlan(planCode: string) {
    setBusyPlan(planCode);
    setFeedback(null);
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/billing/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planCode, payerEmail: payerEmail.trim() || undefined }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: json.error || "No se pudo cambiar el plan." });
        return;
      }

      if (json.mode === "MERCADOPAGO" && json.checkoutUrl) {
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

  async function handleCancelSubscription() {
    if (
      !confirm(
        "¿Seguro que deseas cancelar tu suscripción? Podrás reactivar cualquier plan cuando quieras."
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
        <Loader2 strokeWidth={1.5} className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  const appUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const statusBadge = getStatusBadge(data.subscription);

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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.015em] text-app-ink">
            Plan y facturación
          </h1>
          <p className="mt-1 text-sm text-app-secondary">
            Administra tu prueba o suscripción con Mercado Pago y revisa tus cuotas mensuales
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-app-border bg-app-card px-3 py-1.5 text-xs text-app-secondary">
          <ShieldCheck strokeWidth={1.5} className="h-4 w-4 text-brand-600" />
          <span>Pagos en MXN con Mercado Pago</span>
        </span>
      </div>

      {/* Trial / Expiration Banner */}
      {data.subscription.isTrialing && !data.subscription.isTrialExpired && (
        <div className="flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3.5 text-xs leading-relaxed text-brand-900">
          <Clock strokeWidth={1.5} className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
          <div>
            <span className="font-medium">
              Prueba gratis activa: te quedan{" "}
              <span className="font-mono tabular-nums">
                {data.subscription.trialDaysRemaining ?? 14}
              </span>{" "}
              días con acceso completo.
            </span>{" "}
            {data.subscription.trialEndsAt && (
              <>
                Finaliza el{" "}
                <span className="font-mono font-medium">
                  {new Date(data.subscription.trialEndsAt).toLocaleDateString("es-MX", {
                    dateStyle: "medium",
                  })}
                </span>
                .{" "}
              </>
            )}
            Elige un plan antes de esa fecha para mantener activo a tu recepcionista.
          </div>
        </div>
      )}

      {!data.subscription.hasActiveAccess && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-xs leading-relaxed text-red-900">
          <AlertTriangle strokeWidth={1.5} className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <div>
            <span className="font-medium">
              {data.subscription.isTrialExpired
                ? "Tu prueba gratis de 14 días ha finalizado."
                : "Tu suscripción no está activa."}
            </span>{" "}
            Selecciona un plan para reactivar tu recepcionista con IA y seguir agendando citas en
            Google Calendar.
          </div>
        </div>
      )}

      {!data.mpConfigured && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
          <AlertTriangle strokeWidth={1.5} className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <span className="font-medium">Modo simulador de Mercado Pago activo:</span> No se
            detectó <code className="font-mono">MP_ACCESS_TOKEN</code> en{" "}
            <code className="font-mono">.env</code>. Los cambios de plan se aplican en local para
            pruebas. Para cobrar en producción, configura{" "}
            <code className="font-mono">MP_ACCESS_TOKEN</code> y apunta el webhook a{" "}
            <code className="font-mono font-medium">{appUrl}/api/webhooks/mercadopago</code>.
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Current Subscription Summary & Usage */}
      <div className="rounded-xl border border-app-border bg-app-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-app-border pb-4">
          <div className="flex items-center gap-3">
            <CreditCard strokeWidth={1.5} className="h-5 w-5 text-app-muted" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-medium text-app-ink">{data.currentPlan.name}</h2>
                <span
                  className={`rounded-md px-2 py-0.5 font-mono text-[11px] ${statusBadge.className}`}
                >
                  {statusBadge.label}
                </span>
              </div>
              <p className="mt-0.5 font-mono text-xs tabular-nums text-app-muted">
                {formatPrice(data.currentPlan.priceMonthlyCents, data.currentPlan.currency)}
                {data.subscription.currentPeriodEnd && (
                  <>
                    {" "}
                    · Próxima renovación:{" "}
                    {new Date(data.subscription.currentPeriodEnd).toLocaleDateString("es-MX", {
                      dateStyle: "medium",
                    })}
                  </>
                )}
              </p>
            </div>
          </div>

          {data.subscription.status === "ACTIVE" && (
            <button
              type="button"
              onClick={handleCancelSubscription}
              disabled={canceling}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-medium text-red-700 transition-colors duration-150 ease-unslop hover:bg-red-100 disabled:opacity-50"
            >
              <XCircle strokeWidth={1.5} className="h-3.5 w-3.5" />
              <span>{canceling ? "Cancelando" : "Cancelar suscripción"}</span>
            </button>
          )}
        </div>

        {/* Usage meters */}
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {meters.map((m) => {
            const pct = Math.min(100, Math.round((m.used / Math.max(1, m.limit)) * 100));
            return (
              <div key={m.label}>
                <div className="mb-1.5 flex justify-between text-xs text-app-secondary">
                  <span>{m.label}</span>
                  <span className="font-mono tabular-nums text-app-ink">
                    {m.used.toLocaleString("es-MX")}/{m.limit.toLocaleString("es-MX")}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-app-raised">
                  <div
                    className={`h-full rounded-full ${
                      pct >= 90 ? "bg-red-600" : m.accent ? "bg-brand-600" : "bg-neutral-700"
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
      <div className="grid gap-5 lg:grid-cols-3">
        {data.plans.map((plan) => {
          const isCurrentActive =
            plan.code === data.currentPlan.code && data.subscription.status === "ACTIVE";
          const isPro = plan.code === "PRO";
          return (
            <div
              key={plan.id}
              className={`flex flex-col rounded-xl border p-6 ${
                isPro ? "border-brand-600 bg-app-card" : "border-app-border bg-app-card"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-medium text-app-ink">{plan.name}</h3>
                {isPro && (
                  <span className="rounded-md bg-brand-600 px-2 py-0.5 text-[11px] font-medium text-white">
                    Más elegido
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-app-secondary">{plan.description}</p>
              <div className="mt-4 font-mono text-2xl font-medium tabular-nums text-app-ink">
                {formatPrice(plan.priceMonthlyCents, plan.currency)}
              </div>

              <ul className="mt-5 flex-1 space-y-2.5 text-xs text-app-ink">
                <li className="flex items-center gap-2">
                  <Check strokeWidth={1.5} className="h-4 w-4 shrink-0 text-brand-600" />
                  <span>Hasta {plan.monthlyMessageLimit.toLocaleString("es-MX")} mensajes/mes</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check strokeWidth={1.5} className="h-4 w-4 shrink-0 text-brand-600" />
                  <span>Hasta {plan.maxChannels} canales activos</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check strokeWidth={1.5} className="h-4 w-4 shrink-0 text-brand-600" />
                  <span>Hasta {plan.maxKnowledgeDocs} documentos y FAQs</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check strokeWidth={1.5} className="h-4 w-4 shrink-0 text-brand-600" />
                  <span>Hasta {plan.maxTeamMembers} personas en tu equipo</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check strokeWidth={1.5} className="h-4 w-4 shrink-0 text-brand-600" />
                  <span>Sincronización con Google Calendar</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check
                    strokeWidth={1.5}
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
                className={`mt-6 inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg px-4 text-xs font-medium transition-colors duration-150 ease-unslop ${
                  isCurrentActive
                    ? "cursor-default border border-app-border bg-app-raised text-app-muted"
                    : isPro
                    ? "bg-brand-600 text-white hover:bg-brand-700"
                    : "border border-app-border bg-app-bg text-app-ink hover:bg-app-raised"
                } disabled:opacity-60`}
              >
                {busyPlan === plan.code ? (
                  <>
                    <Loader2 strokeWidth={1.5} className="h-4 w-4 animate-spin" />
                    <span>Procesando</span>
                  </>
                ) : isCurrentActive ? (
                  "Plan activo"
                ) : data.mpConfigured ? (
                  <>
                    <span>Suscribirme con Mercado Pago</span>
                    <ExternalLink strokeWidth={1.5} className="h-3.5 w-3.5" />
                  </>
                ) : (
                  `Activar ${plan.name} (Simulador)`
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Billing History */}
      <div className="rounded-xl border border-app-border bg-app-card p-6">
        <h2 className="mb-4 flex items-center gap-2 text-base font-medium text-app-ink">
          <Receipt strokeWidth={1.5} className="h-4 w-4 text-app-muted" />
          <span>Historial de facturación</span>
        </h2>
        {data.events.length === 0 ? (
          <p className="text-xs text-app-muted">No hay movimientos de facturación registrados</p>
        ) : (
          <div className="divide-y divide-app-border">
            {data.events.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs first:pt-0 last:pb-0"
              >
                <div className="flex items-center gap-2">
                  <span className="font-medium text-app-ink">{ev.eventType}</span>
                  {ev.planCode && (
                    <span className="rounded-md bg-app-raised px-2 py-0.5 font-mono text-[11px] text-app-secondary">
                      {ev.planCode}
                    </span>
                  )}
                  <span className="font-mono text-app-muted">{ev.provider}</span>
                </div>
                <div className="flex items-center gap-3 font-mono tabular-nums">
                  <span className="font-medium text-app-ink">
                    {ev.amountCents > 0
                      ? `$${(ev.amountCents / 100).toLocaleString("es-MX")} ${ev.currency}`
                      : "$0"}
                  </span>
                  <span className="rounded-md border border-app-border bg-app-bg px-2 py-0.5 text-[11px] text-app-secondary">
                    {ev.status}
                  </span>
                  <span className="text-app-muted">
                    {new Date(ev.createdAt).toLocaleDateString("es-MX")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
