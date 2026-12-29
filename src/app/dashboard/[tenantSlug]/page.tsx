"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Loader2,
} from "lucide-react";
import {
  CalloutBanner,
  PageHeader,
  StatusBadge,
  btnPrimary,
} from "@/components/ui/brevo";
import {
  formatAppointmentStatus,
  getAppointmentStatusTone,
} from "@/lib/appointment-status";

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
    completed?: boolean;
    hasProfile: boolean;
    hasSchedule?: boolean;
    hasKnowledge: boolean;
    hasService: boolean;
    hasTestedChat: boolean;
    hasGoogleCalendar?: boolean;
    hasWhatsApp?: boolean;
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
    contactName?: string | null;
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
        <Loader2 strokeWidth={1.6} className="h-5 w-5 animate-spin" />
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
    <div className="space-y-8">
      <PageHeader
        title={data.tenant.name}
        subtitle={
          <>
            <span>
              {data.tenant.slug}.{process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000"}
            </span>{" "}
            · <span>{data.tenant.timezone}</span>
          </>
        }
        action={
          <Link href={`/dashboard/${tenantSlug}/inbox`} className={btnPrimary}>
            <span>Ir al inbox</span>
            <ArrowRight strokeWidth={1.75} className="h-4 w-4" />
          </Link>
        }
      />

      {/* Trial / Subscription Banner */}
      {data.subscription?.isTrialing && !data.subscription.isTrialExpired && (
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
          action={
            <Link
              href={`/dashboard/${tenantSlug}/billing`}
              className="text-[14px] font-medium text-brand-700 underline underline-offset-4 hover:text-brand-800"
            >
              Elegir plan
            </Link>
          }
        >
          Elige un plan antes de que termine tu prueba para mantener tu recepción en línea sin
          interrupciones.
        </CalloutBanner>
      )}

      {data.subscription && !data.subscription.hasActiveAccess && (
        <CalloutBanner
          tone="danger"
          title={
            data.subscription.isTrialExpired
              ? "Tu prueba gratis de 14 días ha finalizado"
              : "Tu suscripción no está activa"
          }
          action={
            <Link href={`/dashboard/${tenantSlug}/billing`} className={btnPrimary}>
              <span>Reactivar plan</span>
              <ArrowRight strokeWidth={1.75} className="h-4 w-4" />
            </Link>
          }
        >
          Activa un plan para seguir atendiendo pacientes y agendando citas las 24 horas.
        </CalloutBanner>
      )}

      {/* Onboarding Checklist */}
      {data.onboarding &&
        (() => {
          const steps = [
            {
              done: data.onboarding.hasProfile,
              label: "Personaliza tu negocio y asistente",
              href: `/dashboard/${tenantSlug}/agent`,
            },
            {
              done: Boolean(data.onboarding.hasSchedule),
              label: "Confirma tus servicios y horarios de agenda",
              href: `/dashboard/${tenantSlug}/appointments`,
            },
            {
              done: data.onboarding.hasTestedChat,
              label: "Prueba tu agente en el chat público",
              href: `/chat/${tenantSlug}`,
            },
            {
              done: Boolean(data.onboarding.hasGoogleCalendar),
              label: "Conecta Google Calendar (opcional)",
              href: `/dashboard/${tenantSlug}/channels?tab=calendar`,
            },
            {
              done: Boolean(data.onboarding.hasWhatsApp),
              label: "Conecta WhatsApp Business",
              href: `/dashboard/${tenantSlug}/channels?tab=meta`,
            },
          ];
          const doneCount = steps.filter((s) => s.done).length;
          if (doneCount === steps.length) return null;
          return (
            <section className="rounded-2xl border border-app-border bg-white p-6">
              <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => setShowOnboarding((v) => !v)}
                  className="flex w-full items-center justify-between gap-3 text-left sm:w-auto sm:flex-1"
                >
                  <div>
                    <h2 className="text-[16px] font-semibold text-app-ink">
                      Primeros pasos{" "}
                      <span className="ml-1.5 text-[13px] font-normal tabular-nums text-app-muted">
                        ({doneCount}/{steps.length})
                      </span>
                    </h2>
                    <p className="mt-1 text-[13px] text-app-secondary">
                      Deja listo tu recepcionista virtual en unos minutos
                    </p>
                  </div>
                  {showOnboarding ? (
                    <ChevronUp strokeWidth={1.75} className="h-5 w-5 shrink-0 sm:h-4 sm:w-4 text-app-muted" />
                  ) : (
                    <ChevronDown strokeWidth={1.75} className="h-5 w-5 shrink-0 sm:h-4 sm:w-4 text-app-muted" />
                  )}
                </button>
                <Link
                  href={`/dashboard/${tenantSlug}/onboarding`}
                  className="shrink-0 rounded-full bg-brand-50 px-3.5 py-2 text-[13px] sm:py-1.5 sm:text-[12px] font-medium text-brand-700 transition-colors hover:bg-brand-100"
                >
                  Abrir guía paso a paso
                </Link>
              </div>
              {showOnboarding && (
                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {steps.map((s) => (
                    <Link
                      key={s.label}
                      href={s.href}
                      className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-[13px] transition-colors duration-150 ${
                        s.done
                          ? "border-brand-200 bg-brand-50 font-medium text-brand-800"
                          : "border-app-border bg-white text-app-ink hover:bg-app-raised"
                      }`}
                    >
                      {s.done ? (
                        <CheckCircle2
                          strokeWidth={1.75}
                          className="h-4 w-4 shrink-0 text-brand-600"
                        />
                      ) : (
                        <Circle strokeWidth={1.6} className="h-4 w-4 shrink-0 text-app-muted" />
                      )}
                      <span>{s.label}</span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          );
        })()}

      {/* KPI Grid */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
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
            className="rounded-2xl border border-app-border bg-white p-4 sm:p-6"
          >
            <div className="min-h-[36px] text-[13px] font-medium leading-snug text-app-secondary sm:min-h-0">{card.label}</div>
            <div
              className={`mt-2 text-[26px] sm:mt-3 sm:text-[30px] font-semibold leading-none tracking-[-0.02em] tabular-nums ${
                card.accent ? "text-brand-700" : "text-app-ink"
              }`}
            >
              {card.value}
            </div>
            <div className="mt-2 text-[12px] leading-snug text-app-muted sm:mt-2.5 sm:text-[13px]">{card.sub}</div>
          </div>
        ))}
      </section>

      {/* Plan Usage Meter — open on white canvas */}
      <section className="border-b border-app-divider pb-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold text-app-ink">
              Consumo del plan {data.tenant.plan.name}
            </h2>
            <p className="mt-0.5 text-[13px] text-app-muted">Periodo {data.usage.month}</p>
          </div>
          <StatusBadge tone="active">{data.tenant.plan.code}</StatusBadge>
        </div>
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <div>
            <div className="mb-2 flex flex-wrap justify-between gap-x-3 text-[13px] text-app-secondary">
              <span>Mensajes procesados</span>
              <span className="font-medium tabular-nums text-app-ink">
                {data.usage.messagesCount.toLocaleString("es-MX")} /{" "}
                {data.tenant.plan.monthlyMessageLimit.toLocaleString("es-MX")} ({msgPct}%)
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-app-raised">
              <div
                className="h-full rounded-full bg-brand-600 transition-[width] duration-300 ease-unslop"
                style={{ width: `${msgPct}%` }}
              />
            </div>
          </div>
          <div>
            <div className="mb-2 flex flex-wrap justify-between gap-x-3 text-[13px] text-app-secondary">
              <span>Tokens IA consumidos</span>
              <span className="font-medium tabular-nums text-app-ink">
                {data.usage.totalTokens.toLocaleString("es-MX")} /{" "}
                {data.tenant.plan.monthlyTokenLimit.toLocaleString("es-MX")} ({tokPct}%)
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-app-raised">
              <div
                className="h-full rounded-full bg-app-ink transition-[width] duration-300 ease-unslop"
                style={{ width: `${tokPct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Bottom 2 columns */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-app-border bg-white p-6 lg:col-span-7">
          <div className="mb-5 flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold text-app-ink">
              Requieren atención humana
            </h2>
            <Link
              href={`/dashboard/${tenantSlug}/inbox`}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap py-1 text-[13px] font-medium text-brand-700 hover:underline"
            >
              <span>Ver inbox</span>
              <ArrowRight strokeWidth={1.75} className="h-3.5 w-3.5" />
            </Link>
          </div>
          {data.recentNeedsAttention.length === 0 ? (
            <p className="py-4 text-[14px] text-app-muted">
              Todo tranquilo. La IA está atendiendo las conversaciones activas.
            </p>
          ) : (
            <div className="divide-y divide-app-divider">
              {data.recentNeedsAttention.map((c) => (
                <Link
                  key={c.id}
                  href={`/dashboard/${tenantSlug}/inbox?id=${c.id}`}
                  className="-mx-2 block rounded-xl px-2 py-3.5 transition-colors duration-150 first:pt-2 last:pb-2 hover:bg-app-raised/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-[14px] font-medium text-app-ink">
                      {c.contact.name || "Visitante"}
                    </span>
                    <StatusBadge tone="warning" className="shrink-0">{c.channel}</StatusBadge>
                  </div>
                  <p className="mt-1 truncate text-[13px] text-app-secondary">
                    {c.handoffReason || c.messages[0]?.content}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-app-border bg-white p-6 lg:col-span-5">
          <div className="mb-5 flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold text-app-ink">Próximas citas</h2>
            <Link
              href={`/dashboard/${tenantSlug}/appointments`}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap py-1 text-[13px] font-medium text-brand-700 hover:underline"
            >
              <span>Ver agenda</span>
              <ArrowRight strokeWidth={1.75} className="h-3.5 w-3.5" />
            </Link>
          </div>
          {data.recentAppointments.length === 0 ? (
            <p className="py-4 text-[14px] text-app-muted">No hay citas próximas programadas.</p>
          ) : (
            <div className="divide-y divide-app-divider">
              {data.recentAppointments.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-medium text-app-ink">
                      {a.service.name}
                    </div>
                    <div className="mt-0.5 text-[13px] text-app-muted">
                      {a.contactName || a.contact.name || "Cliente"} ·{" "}
                      <span className="tabular-nums">
                        {new Date(a.startsAt).toLocaleString("es-MX", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>
                    </div>
                  </div>
                  <StatusBadge tone={getAppointmentStatusTone(a.status)} className="shrink-0">
                    {formatAppointmentStatus(a.status)}
                  </StatusBadge>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
