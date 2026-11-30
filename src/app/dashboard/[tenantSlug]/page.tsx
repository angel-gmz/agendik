"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  Loader2,
  ArrowRight,
  CheckCircle2,
  Circle,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

interface OverviewData {
  tenant: {
    name: string;
    slug: string;
    timezone: string;
    plan: {
      name: string;
      code: string;
      monthlyMessageLimit: number;
      monthlyTokenLimit: number;
    };
  };
  kpis: {
    totalConversations: number;
    handoffConversations: number;
    resolvedConversations: number;
    upcomingAppointments: number;
    totalContacts: number;
    aiResolutionRate: number;
  };
  usage: {
    month: string;
    messagesCount: number;
    totalTokens: number;
    appointmentsCreated: number;
  };
  subscription?: {
    status: string;
    trialEndsAt: string | null;
    isTrialing: boolean;
    isTrialExpired: boolean;
    trialDaysRemaining: number | null;
    hasActiveAccess: boolean;
  };
  onboarding?: {
    hasProfile: boolean;
    hasKnowledge: boolean;
    hasService: boolean;
    hasTestedChat: boolean;
  };
  recentNeedsAttention: Array<{
    id: string;
    channel: string;
    handoffReason: string | null;
    lastMessageAt: string;
    contact: { name: string | null; email: string | null };
    messages: Array<{ content: string }>;
  }>;
  recentAppointments: Array<{
    id: string;
    startsAt: string;
    status: string;
    contact: { name: string | null; email: string | null };
    service: { name: string; durationMinutes: number };
  }>;
}

export default function DashboardOverviewPage() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(true);

  useEffect(() => {
    fetch(`/api/tenants/${tenantSlug}/overview`)
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [tenantSlug]);

  if (loading || !data) {
    return (
      <div className="flex h-64 items-center justify-center text-app-muted">
        <Loader2 strokeWidth={1.5} className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  const msgPct = Math.min(
    100,
    Math.round((data.usage.messagesCount / data.tenant.plan.monthlyMessageLimit) * 100)
  );
  const tokPct = Math.min(
    100,
    Math.round((data.usage.totalTokens / data.tenant.plan.monthlyTokenLimit) * 100)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.015em] text-app-ink">
            {data.tenant.name}
          </h1>
          <p className="mt-1 text-xs text-app-muted">
            <span className="font-mono text-app-secondary">
              {data.tenant.slug}.{process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000"}
            </span>{" "}
            · {data.tenant.timezone}
          </p>
        </div>
        <Link
          href={`/dashboard/${tenantSlug}/inbox`}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white transition-colors duration-150 ease-unslop hover:bg-brand-700"
        >
          <span>Ir al inbox</span>
          <ArrowRight strokeWidth={1.5} className="h-4 w-4" />
        </Link>
      </div>

      {/* Trial / Subscription Banner */}
      {data.subscription?.isTrialing && !data.subscription.isTrialExpired && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-brand-200 bg-brand-50 px-5 py-3.5 text-sm text-brand-900">
          <div>
            <span className="font-medium">
              Prueba gratis activa: te quedan{" "}
              <span className="font-mono tabular-nums">
                {data.subscription.trialDaysRemaining ?? 14}
              </span>{" "}
              días con acceso completo.
            </span>{" "}
            <span className="text-brand-800">
              Elige un plan antes de que termine para mantener tu recepción en línea.
            </span>
          </div>
          <Link
            href={`/dashboard/${tenantSlug}/billing`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-600 px-3 text-xs font-medium text-white transition-colors duration-150 ease-unslop hover:bg-brand-700"
          >
            <span>Elegir plan</span>
            <ArrowRight strokeWidth={1.5} className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {data.subscription && !data.subscription.hasActiveAccess && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm text-red-900">
          <div>
            <span className="font-medium">
              {data.subscription.isTrialExpired
                ? "Tu prueba gratis de 14 días ha finalizado."
                : "Tu suscripción no está activa."}
            </span>{" "}
            Activa un plan para seguir atendiendo pacientes las 24 horas.
          </div>
          <Link
            href={`/dashboard/${tenantSlug}/billing`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-medium text-white transition-colors duration-150 ease-unslop hover:bg-red-700"
          >
            <span>Reactivar plan</span>
            <ArrowRight strokeWidth={1.5} className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Onboarding Checklist */}
      {data.onboarding &&
        (() => {
          const steps = [
            {
              done: data.onboarding.hasProfile,
              label: "Completa el perfil del negocio y color de marca",
              href: `/dashboard/${tenantSlug}/agent`,
            },
            {
              done: data.onboarding.hasKnowledge,
              label: "Agrega al menos 1 FAQ o documento en Base de conocimiento",
              href: `/dashboard/${tenantSlug}/knowledge`,
            },
            {
              done: data.onboarding.hasService,
              label: "Configura tus servicios y horarios de agenda",
              href: `/dashboard/${tenantSlug}/appointments`,
            },
            {
              done: data.onboarding.hasTestedChat,
              label: "Prueba tu agente en el chat público",
              href: `/chat/${tenantSlug}`,
            },
          ];
          const doneCount = steps.filter((s) => s.done).length;
          if (doneCount === steps.length) return null;
          return (
            <div className="rounded-xl border border-app-border bg-app-card p-5">
              <button
                type="button"
                onClick={() => setShowOnboarding((v) => !v)}
                className="flex w-full items-center justify-between text-left"
              >
                <div>
                  <h2 className="text-sm font-medium text-app-ink">
                    Primeros pasos{" "}
                    <span className="font-mono text-xs text-app-muted">
                      ({doneCount}/{steps.length})
                    </span>
                  </h2>
                  <p className="mt-0.5 text-xs text-app-muted">
                    Deja listo tu recepcionista virtual en unos minutos
                  </p>
                </div>
                {showOnboarding ? (
                  <ChevronUp strokeWidth={1.5} className="h-4 w-4 text-app-muted" />
                ) : (
                  <ChevronDown strokeWidth={1.5} className="h-4 w-4 text-app-muted" />
                )}
              </button>
              {showOnboarding && (
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {steps.map((s) => (
                    <Link
                      key={s.label}
                      href={s.href}
                      className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs transition-colors duration-150 ease-unslop ${
                        s.done
                          ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                          : "border-app-border bg-app-bg text-app-ink hover:border-neutral-300 hover:bg-app-raised"
                      }`}
                    >
                      {s.done ? (
                        <CheckCircle2
                          strokeWidth={1.5}
                          className="h-4 w-4 shrink-0 text-emerald-600"
                        />
                      ) : (
                        <Circle strokeWidth={1.5} className="h-4 w-4 shrink-0 text-app-muted" />
                      )}
                      <span>{s.label}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

      {/* KPI Grid — pure numbers, tabular figures, no decorative icon boxes */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Conversaciones totales",
            value: data.kpis.totalConversations.toLocaleString("es-MX"),
            sub: `${data.kpis.handoffConversations.toLocaleString("es-MX")} con asesor humano`,
            accent: false,
          },
          {
            label: "Resolución autónoma IA",
            value: `${data.kpis.aiResolutionRate}%`,
            sub: "Sin intervención humana",
            accent: true,
          },
          {
            label: "Citas próximas",
            value: data.kpis.upcomingAppointments.toLocaleString("es-MX"),
            sub: `${data.usage.appointmentsCreated.toLocaleString("es-MX")} creadas este mes`,
            accent: false,
          },
          {
            label: "Contactos",
            value: data.kpis.totalContacts.toLocaleString("es-MX"),
            sub: "Capturados en todos los canales",
            accent: false,
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-app-border bg-app-card p-5"
          >
            <div className="text-xs font-normal text-app-muted">{card.label}</div>
            <div
              className={`mt-3 font-mono text-3xl font-medium leading-none tabular-nums ${
                card.accent ? "text-brand-700" : "text-app-ink"
              }`}
            >
              {card.value}
            </div>
            <div className="mt-2 text-xs text-app-secondary">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Plan Usage Meter */}
      <div className="rounded-xl border border-app-border bg-app-card p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-medium text-app-ink">
              Consumo del plan {data.tenant.plan.name}
            </h2>
            <p className="mt-0.5 font-mono text-xs text-app-muted">{data.usage.month}</p>
          </div>
          <span className="rounded-md border border-app-border bg-app-raised px-2.5 py-1 font-mono text-xs text-app-secondary">
            {data.tenant.plan.code}
          </span>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <div className="mb-2 flex justify-between text-xs text-app-secondary">
              <span>Mensajes procesados</span>
              <span className="font-mono tabular-nums text-app-ink">
                {data.usage.messagesCount.toLocaleString("es-MX")} /{" "}
                {data.tenant.plan.monthlyMessageLimit.toLocaleString("es-MX")} ({msgPct}%)
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-app-raised">
              <div
                className="h-full rounded-full bg-brand-600 transition-[width] duration-300 ease-unslop"
                style={{ width: `${msgPct}%` }}
              />
            </div>
          </div>
          <div>
            <div className="mb-2 flex justify-between text-xs text-app-secondary">
              <span>Tokens IA consumidos</span>
              <span className="font-mono tabular-nums text-app-ink">
                {data.usage.totalTokens.toLocaleString("es-MX")} /{" "}
                {data.tenant.plan.monthlyTokenLimit.toLocaleString("es-MX")} ({tokPct}%)
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-app-raised">
              <div
                className="h-full rounded-full bg-neutral-700 transition-[width] duration-300 ease-unslop"
                style={{ width: `${tokPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom 2 columns: asymmetric 7/5 rhythm */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-app-border bg-app-card p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-medium text-app-ink">
              <AlertTriangle strokeWidth={1.5} className="h-4 w-4 text-amber-600" />
              <span>Requieren atención humana</span>
            </h2>
            <Link
              href={`/dashboard/${tenantSlug}/inbox`}
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
            >
              <span>Ver inbox</span>
              <ArrowRight strokeWidth={1.5} className="h-3.5 w-3.5" />
            </Link>
          </div>
          {data.recentNeedsAttention.length === 0 ? (
            <p className="text-sm text-app-muted">
              Todo tranquilo. La IA está atendiendo las conversaciones activas.
            </p>
          ) : (
            <div className="divide-y divide-app-border">
              {data.recentNeedsAttention.map((c) => (
                <Link
                  key={c.id}
                  href={`/dashboard/${tenantSlug}/inbox?id=${c.id}`}
                  className="block py-3 transition-colors duration-150 ease-unslop first:pt-0 last:pb-0 hover:bg-app-bg"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-app-ink">
                      {c.contact.name || "Visitante"}
                    </span>
                    <span className="rounded-md bg-amber-50 px-2 py-0.5 font-mono text-[11px] text-amber-800">
                      {c.channel}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-app-secondary">
                    {c.handoffReason || c.messages[0]?.content}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-app-border bg-app-card p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-medium text-app-ink">Próximas citas</h2>
            <Link
              href={`/dashboard/${tenantSlug}/appointments`}
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
            >
              <span>Ver agenda</span>
              <ArrowRight strokeWidth={1.5} className="h-3.5 w-3.5" />
            </Link>
          </div>
          {data.recentAppointments.length === 0 ? (
            <p className="text-sm text-app-muted">No hay citas próximas programadas.</p>
          ) : (
            <div className="divide-y divide-app-border">
              {data.recentAppointments.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-app-ink">
                      {a.service.name}
                    </div>
                    <div className="mt-0.5 text-xs text-app-muted">
                      {a.contact.name || "Cliente"} ·{" "}
                      <span className="font-mono tabular-nums">
                        {new Date(a.startsAt).toLocaleString("es-MX", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-[11px] text-emerald-800">
                    {a.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
