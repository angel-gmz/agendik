"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Clock, ExternalLink, Loader2, ShieldAlert } from "lucide-react";
import { AtendikMark } from "@/components/AtendikLogo";
import {
  CalloutBanner,
  PageHeader,
  SearchPillInput,
  StatusBadge,
  TablePagination,
  TableShell,
  UnderlineTabs,
  btnPrimary,
  btnSecondary,
  btnSoft,
} from "@/components/ui/brevo";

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
    return <StatusBadge tone="danger">Suspendido</StatusBadge>;
  }
  if (t.access?.isTrialing && !t.access.isTrialExpired) {
    return (
      <StatusBadge tone="active">
        Prueba ({t.access.trialDaysRemaining ?? 0}d)
      </StatusBadge>
    );
  }
  if (t.access?.isTrialExpired) {
    return <StatusBadge tone="warning">Prueba vencida</StatusBadge>;
  }
  if (t.subscriptionStatus === "ACTIVE") {
    return <StatusBadge tone="active">Activa</StatusBadge>;
  }
  return (
    <StatusBadge tone="neutral">
      {t.subscriptionStatus === "CANCELED" ? "Cancelada" : t.subscriptionStatus}
    </StatusBadge>
  );
}

export default function SuperAdminPage() {
  const [data, setData] = useState<SuperAdminData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterStatus>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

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
      <div className="flex min-h-screen items-center justify-center bg-white text-app-muted">
        <Loader2 strokeWidth={1.6} className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-white p-6 text-center">
        <ShieldAlert strokeWidth={1.6} className="h-9 w-9 text-red-600" />
        <h1 className="mt-4 text-[22px] font-semibold text-app-ink">Acceso restringido</h1>
        <p className="mt-1.5 text-[14px] text-app-secondary">
          {error || "Solo usuarios SuperAdmin."}
        </p>
        <Link href="/login" className={`${btnPrimary} mt-6`}>
          Ir a iniciar sesión
        </Link>
      </div>
    );
  }

  const filterTabs: Array<{ id: FilterStatus; label: string; count?: number }> = [
    { id: "ALL", label: "Todos", count: data.tenants.length },
    { id: "TRIALING", label: "En prueba", count: data.metrics.trialingTenants },
    { id: "ACTIVE", label: "Pagando", count: data.metrics.paidTenants },
    { id: "EXPIRED", label: "Vencidos / Cancelados" },
    { id: "SUSPENDED", label: "Suspendidos" },
  ];

  const totalPages = Math.max(1, Math.ceil(filteredTenants.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedTenants = filteredTenants.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="min-h-screen bg-white text-app-ink">
      {/* Minimal Top Bar */}
      <header className="border-b border-app-divider bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <AtendikMark variant="warm-green" shape="circle" className="h-7 w-7" />
            <span className="text-[14px] font-semibold text-app-ink">Atendik SuperAdmin</span>
          </div>
          <Link href="/" className={btnSecondary}>
            <ArrowLeft strokeWidth={1.75} className="h-4 w-4" />
            <span>Volver al inicio</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-7 px-6 py-8 lg:py-10">
        <PageHeader
          title="Control global de clientes"
          subtitle={`Métricas y administración de consultorios activos · Periodo ${data.month}`}
        />

        {msg && <CalloutBanner tone="success">{msg}</CalloutBanner>}

        {/* Global KPIs */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-app-border bg-white p-4 sm:p-6">
            <div className="text-[13px] font-medium text-app-secondary">Clínicas y clientes</div>
            <div className="mt-3 text-[24px] sm:text-[30px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-app-ink">
              {data.metrics.activeTenants} / {data.metrics.totalTenants}
            </div>
            <div className="mt-2.5 text-[13px] text-app-muted">
              {data.metrics.paidTenants} pagando · {data.metrics.trialingTenants} en prueba
            </div>
          </div>

          <div className="rounded-2xl border border-app-border bg-white p-4 sm:p-6">
            <div className="text-[13px] font-medium text-app-secondary">MRR estimado</div>
            <div className="mt-3 text-[24px] sm:text-[30px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-brand-700">
              ${(data.metrics.mrrCents / 100).toLocaleString("es-MX")}
            </div>
            <div className="mt-2.5 text-[13px] text-app-muted">MXN · Suscripciones activas</div>
          </div>

          <div className="rounded-2xl border border-app-border bg-white p-4 sm:p-6">
            <div className="text-[13px] font-medium text-app-secondary">Mensajes del mes</div>
            <div className="mt-3 text-[24px] sm:text-[30px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-app-ink">
              {data.metrics.totalMessagesMonth.toLocaleString("es-MX")}
            </div>
            <div className="mt-2.5 text-[13px] tabular-nums text-app-muted">
              {data.metrics.totalTokensMonth.toLocaleString("es-MX")} tokens
            </div>
          </div>

          <div className="rounded-2xl border border-app-border bg-white p-4 sm:p-6">
            <div className="text-[13px] font-medium text-app-secondary">Costo LLM estimado</div>
            <div className="mt-3 text-[24px] sm:text-[30px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-app-ink">
              ${data.metrics.estimatedLlmCostUsd.toFixed(4)}
            </div>
            <div className="mt-2.5 text-[13px] text-app-muted">USD · Global {data.month}</div>
          </div>
        </div>

        <UnderlineTabs
          tabs={filterTabs}
          activeTab={filter}
          onChange={(id) => {
            setFilter(id);
            setPage(1);
          }}
        />

        <div>
          <SearchPillInput
            value={query}
            onChange={(val) => {
              setQuery(val);
              setPage(1);
            }}
            placeholder="Busca clientes por nombre, slug, correo o dominio"
            className="w-full max-w-sm"
          />
        </div>

        <TableShell
          footer={
            <TablePagination
              totalItems={filteredTenants.length}
              page={safePage}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
            />
          }
        >
          <table className="stack-table w-full text-left text-[14px]">
            <thead className="border-b border-app-divider bg-white text-[13px] font-semibold text-app-secondary">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Cliente</th>
                <th className="px-5 py-3.5 font-semibold">Plan</th>
                <th className="px-5 py-3.5 font-semibold">Suscripción</th>
                <th className="px-5 py-3.5 font-semibold">Uso ({data.month})</th>
                <th className="px-5 py-3.5 text-right font-semibold">Costo IA</th>
                <th className="px-5 py-3.5 text-right font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-app-divider">
              {paginatedTenants.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-[14px] text-app-muted">
                    No se encontraron clientes con ese filtro
                  </td>
                </tr>
              ) : (
                paginatedTenants.map((t) => (
                  <tr key={t.id} className="transition-colors hover:bg-app-raised/50">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-app-ink">{t.name}</div>
                      <div className="mt-0.5 font-mono text-[12px] text-app-muted">
                        {t.slug}
                        {t.customDomain ? ` · ${t.customDomain}` : ""}
                      </div>
                      {t.email && <div className="text-[12px] text-app-muted">{t.email}</div>}
                    </td>
                    <td data-label="Plan" className="px-5 py-4">
                      <select
                        value={t.planCode}
                        onChange={(e) => updateTenant(t.id, { planCode: e.target.value })}
                        className="h-9 rounded-lg border border-app-input bg-white px-2.5 text-[13px] font-medium text-app-ink focus:border-brand-600 focus:outline-none"
                      >
                        {data.plans.map((p) => (
                          <option key={p.code} value={p.code}>
                            {p.name} (${(p.priceMonthlyCents / 100).toLocaleString("es-MX")})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td data-label="Suscripción" className="px-5 py-4">
                      {renderSubscriptionBadge(t)}
                      {t.trialEndsAt && t.subscriptionStatus === "TRIALING" && (
                        <div className="mt-1 text-[12px] tabular-nums text-app-muted">
                          Vence:{" "}
                          {new Date(t.trialEndsAt).toLocaleDateString("es-MX", {
                            dateStyle: "short",
                          })}
                        </div>
                      )}
                    </td>
                    <td data-label="Uso del mes" className="px-5 py-4 text-[13px] tabular-nums text-app-secondary">
                      <div>
                        {t.monthUsage.messagesCount.toLocaleString("es-MX")} msgs ·{" "}
                        {t.counts.appointments} citas
                      </div>
                      <div className="mt-0.5 text-app-muted">
                        {t.monthUsage.totalTokens.toLocaleString("es-MX")} tok ·{" "}
                        {t.counts.conversations} chats
                      </div>
                    </td>
                    <td data-label="Costo IA" className="px-5 py-4 text-right font-medium tabular-nums text-app-ink">
                      ${t.monthUsage.estimatedCostUsd.toFixed(4)}
                    </td>
                    <td data-label="Acciones" className="px-5 py-4 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateTenant(t.id, { extendTrialDays: 14 })}
                          title="Agregar 14 días de prueba gratis"
                          className={`${btnSoft} !h-8 !px-3 !text-[12px]`}
                        >
                          <Clock strokeWidth={1.75} className="h-3.5 w-3.5" />
                          <span>+14d</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => updateTenant(t.id, { isActive: !t.isActive })}
                          className={`inline-flex h-8 items-center rounded-full px-3 text-[12px] font-medium transition-colors ${
                            t.isActive
                              ? "text-red-700 hover:bg-red-50"
                              : "bg-brand-600 text-white hover:bg-brand-700"
                          }`}
                        >
                          {t.isActive ? "Suspender" : "Reactivar"}
                        </button>
                        <Link
                          href={`/dashboard/${t.slug}`}
                          className="inline-flex h-8 items-center gap-1 rounded-full border border-app-input bg-white px-3 text-[12px] font-medium text-app-ink transition-colors hover:bg-app-raised"
                        >
                          <span>Panel</span>
                          <ExternalLink strokeWidth={1.75} className="h-3 w-3" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </TableShell>
      </main>
    </div>
  );
}
