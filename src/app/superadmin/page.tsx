"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ShieldAlert,
  Loader2,
  ExternalLink,
  ArrowLeft,
  Search,
  Clock,
} from "lucide-react";

interface SuperAdminTenant {
  id: string;
  name: string;
  slug: string;
  customDomain: string | null;
  email: string | null;
  isActive: boolean;
  subscriptionStatus: string;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  access: {
    isTrialing: boolean;
    isTrialExpired: boolean;
    trialDaysRemaining: number | null;
    hasActiveAccess: boolean;
  };
  planCode: string;
  planName: string;
  priceMonthlyCents: number;
  counts: {
    memberships: number;
    conversations: number;
    appointments: number;
  };
  monthUsage: {
    messagesCount: number;
    totalTokens: number;
    estimatedCostUsd: number;
  };
}

interface SuperAdminData {
  month: string;
  metrics: {
    totalTenants: number;
    activeTenants: number;
    paidTenants: number;
    trialingTenants: number;
    mrrCents: number;
    totalMessagesMonth: number;
    totalTokensMonth: number;
    estimatedLlmCostUsd: number;
    planDistribution: Record<string, number>;
  };
  plans: Array<{ code: string; name: string; priceMonthlyCents: number }>;
  tenants: SuperAdminTenant[];
}

type FilterStatus = "ALL" | "TRIALING" | "ACTIVE" | "EXPIRED" | "SUSPENDED";

function renderSubscriptionBadge(t: SuperAdminTenant) {
  if (!t.isActive) {
    return (
      <span className="inline-flex rounded-md border border-red-200 bg-red-50 px-2 py-0.5 font-mono text-[11px] text-red-700">
        Suspendido
      </span>
    );
  }
  if (t.access?.isTrialing && !t.access.isTrialExpired) {
    return (
      <span className="inline-flex rounded-md border border-brand-200 bg-brand-50 px-2 py-0.5 font-mono text-[11px] text-brand-800">
        Prueba ({t.access.trialDaysRemaining ?? 0}d)
      </span>
    );
  }
  if (t.access?.isTrialExpired) {
    return (
      <span className="inline-flex rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-[11px] text-amber-800">
        Prueba vencida
      </span>
    );
  }
  if (t.subscriptionStatus === "ACTIVE") {
    return (
      <span className="inline-flex rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] text-emerald-800">
        Activa
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-md border border-app-border bg-app-raised px-2 py-0.5 font-mono text-[11px] text-app-secondary">
      {t.subscriptionStatus === "CANCELED" ? "Cancelada" : t.subscriptionStatus}
    </span>
  );
}

export default function SuperAdminPage() {
  const [data, setData] = useState<SuperAdminData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterStatus>("ALL");

  const loadData = useCallback(async () => {
    const res = await fetch("/api/superadmin/tenants");
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Acceso denegado.");
    } else {
      setData(json);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function updateTenant(
    tenantId: string,
    patch: { isActive?: boolean; planCode?: string; extendTrialDays?: number }
  ) {
    setMsg("");
    const res = await fetch("/api/superadmin/tenants", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenantId, ...patch }),
    });
    if (res.ok) {
      setMsg(
        patch.extendTrialDays
          ? `Se agregaron +${patch.extendTrialDays} días de prueba gratis.`
          : "Workspace actualizado correctamente."
      );
      loadData();
    }
  }

  const filteredTenants = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.tenants.filter((t) => {
      if (q) {
        const hay = `${t.name} ${t.slug} ${t.email || ""} ${t.customDomain || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filter === "TRIALING") return t.isActive && t.access?.isTrialing && !t.access.isTrialExpired;
      if (filter === "ACTIVE") return t.isActive && t.subscriptionStatus === "ACTIVE";
      if (filter === "EXPIRED") return t.isActive && !t.access?.hasActiveAccess;
      if (filter === "SUSPENDED") return !t.isActive;
      return true;
    });
  }, [data, query, filter]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-app-bg text-app-muted">
        <Loader2 strokeWidth={1.5} className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-app-bg p-6 text-center">
        <ShieldAlert strokeWidth={1.5} className="h-8 w-8 text-red-600" />
        <h1 className="mt-3 text-xl font-medium text-app-ink">Acceso restringido</h1>
        <p className="mt-1 text-sm text-app-secondary">{error || "Solo usuarios SuperAdmin."}</p>
        <Link
          href="/login"
          className="mt-4 inline-flex h-9 items-center rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700"
        >
          Ir a iniciar sesión
        </Link>
      </div>
    );
  }

  const filterButtons: Array<{ id: FilterStatus; label: string }> = [
    { id: "ALL", label: `Todos (${data.tenants.length})` },
    { id: "TRIALING", label: `En prueba (${data.metrics.trialingTenants})` },
    { id: "ACTIVE", label: `Pagando (${data.metrics.paidTenants})` },
    { id: "EXPIRED", label: "Vencidos / Cancelados" },
    { id: "SUSPENDED", label: "Suspendidos" },
  ];

  return (
    <div className="min-h-screen bg-app-bg p-6 text-app-ink lg:p-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-app-muted">
              <ShieldAlert strokeWidth={1.5} className="h-4 w-4 text-amber-600" />
              <span>Atendik · SuperAdmin</span>
            </div>
            <h1 className="mt-1 text-2xl font-medium tracking-[-0.015em] text-app-ink">
              Control global de clientes{" "}
              <span className="font-mono text-base text-app-muted">({data.month})</span>
            </h1>
          </div>
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-app-border bg-app-card px-3.5 text-xs font-medium text-app-secondary transition-colors duration-150 ease-unslop hover:bg-app-raised hover:text-app-ink"
          >
            <ArrowLeft strokeWidth={1.5} className="h-4 w-4" />
            <span>Volver al inicio</span>
          </Link>
        </div>

        {msg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {msg}
          </div>
        )}

        {/* Global KPIs — pure numbers, tabular figures */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-app-border bg-app-card p-5">
            <div className="text-xs text-app-muted">Clínicas y clientes</div>
            <div className="mt-3 font-mono text-3xl font-medium leading-none tabular-nums text-app-ink">
              {data.metrics.activeTenants} / {data.metrics.totalTenants}
            </div>
            <div className="mt-2 text-xs text-app-secondary">
              {data.metrics.paidTenants} pagando · {data.metrics.trialingTenants} en prueba
            </div>
          </div>

          <div className="rounded-xl border border-app-border bg-app-card p-5">
            <div className="text-xs text-app-muted">MRR estimado</div>
            <div className="mt-3 font-mono text-3xl font-medium leading-none tabular-nums text-brand-700">
              ${(data.metrics.mrrCents / 100).toLocaleString("es-MX")}
            </div>
            <div className="mt-2 font-mono text-xs text-app-secondary">MXN · Suscripciones activas</div>
          </div>

          <div className="rounded-xl border border-app-border bg-app-card p-5">
            <div className="text-xs text-app-muted">Mensajes del mes</div>
            <div className="mt-3 font-mono text-3xl font-medium leading-none tabular-nums text-app-ink">
              {data.metrics.totalMessagesMonth.toLocaleString("es-MX")}
            </div>
            <div className="mt-2 font-mono text-xs text-app-secondary">
              {data.metrics.totalTokensMonth.toLocaleString("es-MX")} tokens
            </div>
          </div>

          <div className="rounded-xl border border-app-border bg-app-card p-5">
            <div className="text-xs text-app-muted">Costo LLM estimado</div>
            <div className="mt-3 font-mono text-3xl font-medium leading-none tabular-nums text-app-ink">
              ${data.metrics.estimatedLlmCostUsd.toFixed(4)}
            </div>
            <div className="mt-2 font-mono text-xs text-app-secondary">
              USD · Global {data.month}
            </div>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <Search
              strokeWidth={1.5}
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-app-muted"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar"
              className="h-9 w-full rounded-lg border border-app-border bg-app-card pl-9 pr-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {filterButtons.map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setFilter(btn.id)}
                className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors duration-150 ease-unslop ${
                  filter === btn.id
                    ? "bg-brand-600 text-white"
                    : "border border-app-border bg-app-card text-app-secondary hover:bg-app-raised hover:text-app-ink"
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tenants table */}
        <div className="overflow-x-auto rounded-xl border border-app-border bg-app-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-app-border bg-app-bg text-xs text-app-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Cliente</th>
                <th className="px-4 py-3 font-medium">Plan</th>
                <th className="px-4 py-3 font-medium">Suscripción</th>
                <th className="px-4 py-3 font-medium">Uso ({data.month})</th>
                <th className="px-4 py-3 text-right font-medium">Costo IA</th>
                <th className="px-4 py-3 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-app-border">
              {filteredTenants.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-xs text-app-muted">
                    No se encontraron clientes con ese filtro
                  </td>
                </tr>
              ) : (
                filteredTenants.map((t) => (
                  <tr
                    key={t.id}
                    className="transition-colors duration-150 ease-unslop hover:bg-app-bg"
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium text-app-ink">{t.name}</div>
                      <div className="font-mono text-xs text-app-muted">
                        {t.slug}
                        {t.customDomain ? ` · ${t.customDomain}` : ""}
                      </div>
                      {t.email && <div className="text-xs text-app-muted">{t.email}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={t.planCode}
                        onChange={(e) => updateTenant(t.id, { planCode: e.target.value })}
                        className="h-8 rounded-lg border border-app-border bg-white px-2.5 text-xs font-medium text-app-ink focus:border-brand-600 focus:outline-none"
                      >
                        {data.plans.map((p) => (
                          <option key={p.code} value={p.code}>
                            {p.name} (${(p.priceMonthlyCents / 100).toLocaleString("es-MX")})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      {renderSubscriptionBadge(t)}
                      {t.trialEndsAt && t.subscriptionStatus === "TRIALING" && (
                        <div className="mt-1 font-mono text-[11px] text-app-muted">
                          Vence:{" "}
                          {new Date(t.trialEndsAt).toLocaleDateString("es-MX", {
                            dateStyle: "short",
                          })}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-app-secondary">
                      <div>
                        {t.monthUsage.messagesCount.toLocaleString("es-MX")} msgs ·{" "}
                        {t.counts.appointments} citas
                      </div>
                      <div className="text-app-muted">
                        {t.monthUsage.totalTokens.toLocaleString("es-MX")} tok ·{" "}
                        {t.counts.conversations} chats
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-app-ink">
                      ${t.monthUsage.estimatedCostUsd.toFixed(4)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateTenant(t.id, { extendTrialDays: 14 })}
                          title="Agregar 14 días de prueba gratis"
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-brand-200 bg-brand-50 px-2 font-mono text-[11px] font-medium text-brand-800 transition-colors duration-150 ease-unslop hover:bg-brand-100"
                        >
                          <Clock strokeWidth={1.5} className="h-3 w-3" />
                          <span>+14d</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => updateTenant(t.id, { isActive: !t.isActive })}
                          className={`h-7 rounded-md px-2 text-xs font-medium transition-colors duration-150 ease-unslop ${
                            t.isActive
                              ? "border border-red-200 text-red-700 hover:bg-red-50"
                              : "bg-emerald-600 text-white hover:bg-emerald-700"
                          }`}
                        >
                          {t.isActive ? "Suspender" : "Reactivar"}
                        </button>
                        <Link
                          href={`/dashboard/${t.slug}`}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-app-border bg-app-card px-2 text-xs font-medium text-app-secondary transition-colors duration-150 ease-unslop hover:bg-app-raised hover:text-app-ink"
                        >
                          <span>Panel</span>
                          <ExternalLink strokeWidth={1.5} className="h-3 w-3" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
