"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ShieldAlert,
  Building2,
  DollarSign,
  Cpu,
  MessageSquare,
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
      <span className="inline-flex rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-semibold text-red-700">
        Suspendido
      </span>
    );
  }
  if (t.access?.isTrialing && !t.access.isTrialExpired) {
    return (
      <span className="inline-flex rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
        Prueba ({t.access.trialDaysRemaining ?? 0}d)
      </span>
    );
  }
  if (t.access?.isTrialExpired) {
    return (
      <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
        Prueba vencida
      </span>
    );
  }
  if (t.subscriptionStatus === "ACTIVE") {
    return (
      <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
        Activa
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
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
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <ShieldAlert className="h-10 w-10 text-red-500" />
        <h1 className="mt-3 text-xl font-bold text-slate-900">Acceso restringido</h1>
        <p className="mt-1 text-sm text-slate-600">{error || "Solo usuarios SuperAdmin."}</p>
        <Link
          href="/login"
          className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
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
    <div className="min-h-screen bg-slate-50 p-6 lg:p-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-amber-600">
              <ShieldAlert className="h-5 w-5" />
              <span className="text-xs font-bold uppercase tracking-wider">Atendik · SuperAdmin</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              Control Global de Clientes ({data.month})
            </h1>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Volver al inicio
          </Link>
        </div>

        {msg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            {msg}
          </div>
        )}

        {/* Global KPIs */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Clínicas / Clientes</span>
              <Building2 className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="mt-2 text-3xl font-bold text-slate-900">
              {data.metrics.activeTenants} / {data.metrics.totalTenants}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {data.metrics.paidTenants} pagando · {data.metrics.trialingTenants} en prueba
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>MRR Estimado</span>
              <DollarSign className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-3xl font-bold text-slate-900">
              ${(data.metrics.mrrCents / 100).toLocaleString("es-MX")} MXN
            </div>
            <div className="mt-1 text-xs text-slate-500">Suscripciones activas</div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Mensajes del mes</span>
              <MessageSquare className="h-4 w-4 text-sky-600" />
            </div>
            <div className="mt-2 text-3xl font-bold text-slate-900">
              {data.metrics.totalMessagesMonth.toLocaleString()}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {data.metrics.totalTokensMonth.toLocaleString()} tokens
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Costo LLM estimado</span>
              <Cpu className="h-4 w-4 text-violet-600" />
            </div>
            <div className="mt-2 text-3xl font-bold text-slate-900">
              ${data.metrics.estimatedLlmCostUsd.toFixed(4)} USD
            </div>
            <div className="mt-1 text-xs text-slate-500">Consumo global {data.month}</div>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por clínica, slug o correo..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {filterButtons.map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setFilter(btn.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  filter === btn.id
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tenants table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Cliente / Dueño</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Suscripción</th>
                <th className="px-4 py-3">Uso ({data.month})</th>
                <th className="px-4 py-3">Costo IA</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTenants.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-400">
                    No se encontraron clientes con ese filtro.
                  </td>
                </tr>
              ) : (
                filteredTenants.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{t.name}</div>
                      <div className="font-mono text-xs text-slate-500">
                        {t.slug}
                        {t.customDomain ? ` · ${t.customDomain}` : ""}
                      </div>
                      {t.email && <div className="text-[11px] text-slate-500">{t.email}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={t.planCode}
                        onChange={(e) => updateTenant(t.id, { planCode: e.target.value })}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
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
                        <div className="mt-1 text-[11px] text-slate-500">
                          Vence:{" "}
                          {new Date(t.trialEndsAt).toLocaleDateString("es-MX", {
                            dateStyle: "short",
                          })}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>
                        {t.monthUsage.messagesCount.toLocaleString()} msgs · {t.counts.appointments}{" "}
                        citas
                      </div>
                      <div className="text-slate-400">
                        {t.monthUsage.totalTokens.toLocaleString()} tok · {t.counts.conversations}{" "}
                        chats
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      ${t.monthUsage.estimatedCostUsd.toFixed(4)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateTenant(t.id, { extendTrialDays: 14 })}
                          title="Agregar 14 días de prueba gratis"
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <Clock className="h-3 w-3" /> +14d
                        </button>
                        <button
                          type="button"
                          onClick={() => updateTenant(t.id, { isActive: !t.isActive })}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                            t.isActive
                              ? "border border-red-200 text-red-600 hover:bg-red-50"
                              : "bg-emerald-600 text-white hover:bg-emerald-700"
                          }`}
                        >
                          {t.isActive ? "Suspender" : "Reactivar"}
                        </button>
                        <Link
                          href={`/dashboard/${t.slug}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Panel <ExternalLink className="h-3 w-3" />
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
