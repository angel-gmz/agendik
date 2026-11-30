"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  MessageSquare,
  Calendar,
  BookOpen,
  Bot,
  Share2,
  Users,
  UserCog,
  ShieldAlert,
  CreditCard,
  ExternalLink,
  LogOut,
  LifeBuoy,
} from "lucide-react";
import DashboardSupportWidget from "./DashboardSupportWidget";
import { AtendikLogo } from "./AtendikLogo";

interface TenantSummary {
  id: string;
  name: string;
  slug: string;
  planCode: string;
}

export default function DashboardShell({
  currentTenant,
  userTenants,
  userName,
  userEmail,
  isSuperAdmin = false,
  supportTenantSlug = null,
  children,
}: {
  currentTenant: TenantSummary;
  userTenants: TenantSummary[];
  userName?: string | null;
  userEmail: string;
  isSuperAdmin?: boolean;
  supportTenantSlug?: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [supportOpen, setSupportOpen] = useState(false);
  const base = `/dashboard/${currentTenant.slug}`;
  const showSupportWidget = Boolean(
    supportTenantSlug && supportTenantSlug !== currentTenant.slug
  );

  const primaryNav = [
    { href: base, label: "Resumen", icon: LayoutDashboard, exact: true },
    { href: `${base}/inbox`, label: "Inbox", icon: MessageSquare },
    { href: `${base}/appointments`, label: "Citas y horarios", icon: Calendar },
    { href: `${base}/contacts`, label: "Contactos", icon: Users },
  ];

  const configNav = [
    { href: `${base}/knowledge`, label: "Base de conocimiento", icon: BookOpen },
    { href: `${base}/agent`, label: "Agente y negocio", icon: Bot },
    { href: `${base}/channels`, label: "Canales y alertas", icon: Share2 },
    { href: `${base}/team`, label: "Equipo y roles", icon: UserCog },
    { href: `${base}/billing`, label: "Plan y facturación", icon: CreditCard },
  ];

  const allNav = [...primaryNav, ...configNav];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <div className="flex min-h-screen bg-app-bg text-app-ink">
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-app-border bg-app-card lg:flex">
        <div className="flex h-16 items-center border-b border-app-border px-4">
          <Link href={base} className="min-w-0">
            <AtendikLogo subtitle={`Plan ${currentTenant.planCode}`} />
          </Link>
        </div>

        {/* Workspace Switcher */}
        <div className="border-b border-app-border px-4 py-3">
          <label
            htmlFor="workspace-select"
            className="mb-1.5 block text-xs font-normal text-app-muted"
          >
            Consultorio activo
          </label>
          <select
            id="workspace-select"
            value={currentTenant.slug}
            onChange={(e) => router.push(`/dashboard/${e.target.value}`)}
            className="h-9 w-full rounded-lg border border-app-border bg-app-raised px-3 text-sm font-medium text-app-ink transition-colors duration-150 ease-unslop hover:border-neutral-300 focus:border-brand-600 focus:bg-app-card focus:outline-none"
          >
            {userTenants.map((t) => (
              <option key={t.id} value={t.slug}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <div className="mb-2 px-2 text-xs font-normal text-app-muted">Operación</div>
          <div className="space-y-1">
            {primaryNav.map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors duration-150 ease-unslop ${
                    active
                      ? "bg-app-raised font-medium text-app-ink"
                      : "font-normal text-app-secondary hover:bg-app-raised/60 hover:text-app-ink"
                  }`}
                >
                  <item.icon
                    strokeWidth={1.5}
                    className={`h-4 w-4 shrink-0 ${active ? "text-brand-600" : "text-app-muted"}`}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>

          <div className="mb-2 mt-6 px-2 text-xs font-normal text-app-muted">Configuración</div>
          <div className="space-y-1">
            {configNav.map((item) => {
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors duration-150 ease-unslop ${
                    active
                      ? "bg-app-raised font-medium text-app-ink"
                      : "font-normal text-app-secondary hover:bg-app-raised/60 hover:text-app-ink"
                  }`}
                >
                  <item.icon
                    strokeWidth={1.5}
                    className={`h-4 w-4 shrink-0 ${active ? "text-brand-600" : "text-app-muted"}`}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Bottom links */}
        <div className="space-y-2 border-t border-app-border p-3">
          {isSuperAdmin && (
            <Link
              href="/superadmin"
              className="flex h-9 w-full items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 text-xs font-medium text-amber-900 transition-colors duration-150 ease-unslop hover:bg-amber-100"
            >
              <ShieldAlert strokeWidth={1.5} className="h-4 w-4 shrink-0 text-amber-700" />
              <span>Panel SuperAdmin</span>
            </Link>
          )}
          {showSupportWidget && (
            <button
              type="button"
              onClick={() => setSupportOpen(true)}
              className="flex h-9 w-full items-center gap-2.5 rounded-lg border border-app-border bg-app-card px-3 text-xs font-medium text-app-secondary transition-colors duration-150 ease-unslop hover:bg-app-raised hover:text-app-ink"
            >
              <LifeBuoy strokeWidth={1.5} className="h-4 w-4 shrink-0 text-app-muted" />
              <span>Ayuda y soporte</span>
            </button>
          )}
          <Link
            href={`/chat/${currentTenant.slug}`}
            target="_blank"
            className="flex h-9 w-full items-center gap-2.5 rounded-lg border border-app-border bg-app-raised px-3 text-xs font-medium text-app-ink transition-colors duration-150 ease-unslop hover:border-neutral-300 hover:bg-neutral-200/60"
          >
            <ExternalLink strokeWidth={1.5} className="h-4 w-4 shrink-0 text-brand-600" />
            <span>Abrir chat público</span>
          </Link>
          <div className="flex items-center justify-between gap-2 px-1 pt-1">
            <span className="truncate text-xs text-app-muted">{userEmail}</span>
            <button
              type="button"
              onClick={handleLogout}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-app-muted transition-colors duration-150 ease-unslop hover:bg-app-raised hover:text-app-ink"
            >
              <LogOut strokeWidth={1.5} className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top nav */}
        <header className="flex h-14 items-center justify-between gap-4 border-b border-app-border bg-app-card px-4 lg:hidden">
          <span className="truncate text-sm font-medium text-app-ink">{currentTenant.name}</span>
          <div className="flex items-center gap-1 overflow-x-auto">
            {allNav.map((item) => {
              const active =
                "exact" in item && item.exact
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs transition-colors duration-150 ease-unslop ${
                    active
                      ? "bg-app-raised font-medium text-app-ink"
                      : "text-app-secondary hover:bg-app-raised"
                  }`}
                >
                  {item.label.split(" ")[0]}
                </Link>
              );
            })}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-6 lg:p-8">{children}</main>
      </div>

      {showSupportWidget && supportTenantSlug && (
        <DashboardSupportWidget
          supportTenantSlug={supportTenantSlug}
          currentTenant={currentTenant}
          userName={userName}
          userEmail={userEmail}
          isOpen={supportOpen}
          onOpen={() => setSupportOpen(true)}
          onClose={() => setSupportOpen(false)}
        />
      )}
    </div>
  );
}
