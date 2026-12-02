"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  ExternalLink,
  Loader2,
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
  if (sub.status === "ACTIVE") {
    return { label: "Activa", tone: "active" };
  }
  if (sub.status === "CANCELED") {
    return { label: "Cancelada", tone: "neutral" };
  }
  return { label: sub.status, tone: "warning" };
}

export default function BillingPage() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const mpReturned = searchParams.get("mp_status") === "returned";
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
        <Loader2 strokeWidth={1.6} className="h-5 w-5 animate-spin" />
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
      <PageHeader
        title="Plan y facturación"
        subtitle="Administra tu prueba o suscripción con Mercado Pago y revisa tus cuotas mensuales"
        action={
          <StatusBadge tone="neutral">
            <ShieldCheck strokeWidth={1.75} className="h-3.5 w-3.5 text-brand-600" />
            <span>Pagos en MXN con Mercado Pago</span>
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

      {!data.mpConfigured && (
        <CalloutBanner tone="warning" title="Modo simulador de Mercado Pago activo">
          No se detectó <code className="font-mono">MP_ACCESS_TOKEN</code> en{" "}
          <code className="font-mono">.env</code>. Los cambios de plan se aplican en local para
          pruebas. Para cobrar en producción, configura{" "}
          <code className="font-mono">MP_ACCESS_TOKEN</code> y apunta el webhook a{" "}
          <code className="font-mono font-medium">{appUrl}/api/webhooks/mercadopago</code>.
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
                            label: "Próxima renovación",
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

              {data.subscription.status === "ACTIVE" && (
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
                plan.code === data.currentPlan.code && data.subscription.status === "ACTIVE";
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
                    ) : data.mpConfigured ? (
                      <>
                        <span>Suscribirme con Mercado Pago</span>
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
                  <th className="px-5 py-3.5 text-right font-semibold">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-app-divider">
                {data.events.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center text-[14px] text-app-muted">
                      No hay movimientos de facturación registrados
                    </td>
                  </tr>
                ) : (
                  data.events.map((ev) => (
                    <tr key={ev.id} className="hover:bg-app-raised/50">
                      <td className="px-5 py-4 font-medium text-app-ink">{ev.eventType}</td>
                      <td className="px-5 py-4 text-[13px] text-app-secondary">
                        <div className="flex items-center gap-2">
                          {ev.planCode && <StatusBadge tone="neutral">{ev.planCode}</StatusBadge>}
                          <span>{ev.provider}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-right font-medium tabular-nums text-app-ink">
                        {ev.amountCents > 0
                          ? `$${(ev.amountCents / 100).toLocaleString("es-MX")} ${ev.currency}`
                          : "$0"}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge
                          tone={ev.status === "AUTHORIZED" || ev.status === "ACTIVE" ? "active" : "neutral"}
                        >
                          {ev.status}
                        </StatusBadge>
                      </td>
                      <td className="px-5 py-4 text-right tabular-nums text-app-muted">
                        {new Date(ev.createdAt).toLocaleDateString("es-MX")}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </TableShell>
        </div>
      )}
    </div>
  );
}
