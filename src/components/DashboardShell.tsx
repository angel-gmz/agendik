"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BookOpen,
  Bot,
  Calendar,
  ChevronDown,
  CreditCard,
  ExternalLink,
  HelpCircle,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  Share2,
  ShieldAlert,
  Sparkles,
  UserCog,
  Users,
  X,
} from "lucide-react";
import DashboardSupportWidget from "./DashboardSupportWidget";
import { AtendikMark } from "./AtendikLogo";
import { CalloutBanner, btnPrimary, btnSecondary, inputClass, labelClass } from "./ui/brevo";

function toWorkspaceSlug(val: string) {
  return val
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 35);
}

interface TenantSummary {
  id: string;
  name: string;
  slug: string;
  planCode: string;
}

function getInitials(name?: string | null, email?: string) {
  const source = (name || "").trim();
  if (source) {
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
  }
  const cleanEmail = (email || "AT").split("@")[0];
  return cleanEmail.slice(0, 2).toUpperCase();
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
  const [subSidebarOpen, setSubSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [createWsOpen, setCreateWsOpen] = useState(false);
  const [newWsName, setNewWsName] = useState("");
  const [newWsSlug, setNewWsSlug] = useState("");
  const [newWsError, setNewWsError] = useState("");
  const [creatingWs, setCreatingWs] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  const base = `/dashboard/${currentTenant.slug}`;
  const showSupportWidget = Boolean(
    supportTenantSlug && supportTenantSlug !== currentTenant.slug
  );
  const isInboxRoute = pathname.startsWith(`${base}/inbox`);
  const initials = getInitials(userName, userEmail);

  const navGroups = [
    {
      title: "Operación",
      items: [
        { href: base, label: "Resumen", shortLabel: "Resumen", icon: Home, exact: true },
        { href: `${base}/inbox`, label: "Inbox", shortLabel: "Inbox", icon: MessageSquare },
        {
          href: `${base}/appointments`,
          label: "Citas y horarios",
          shortLabel: "Citas",
          icon: Calendar,
        },
        { href: `${base}/contacts`, label: "Contactos", shortLabel: "Contactos", icon: Users },
      ],
    },
    {
      title: "Asistente IA",
      items: [
        {
          href: `${base}/knowledge`,
          label: "Base de conocimiento",
          shortLabel: "Conocimiento",
          icon: BookOpen,
        },
        { href: `${base}/agent`, label: "Agente y negocio", shortLabel: "Agente IA", icon: Bot },
      ],
    },
    {
      title: "Configuración",
      items: [
        {
          href: `${base}/channels`,
          label: "Canales y alertas",
          shortLabel: "Canales",
          icon: Share2,
        },
        { href: `${base}/team`, label: "Equipo y roles", shortLabel: "Equipo", icon: UserCog },
        {
          href: `${base}/billing`,
          label: "Plan y facturación",
          shortLabel: "Plan y uso",
          icon: CreditCard,
        },
      ],
    },
  ];

  const railQuickItems = [
    { href: base, label: "Resumen", icon: Home, exact: true },
    { href: `${base}/inbox`, label: "Inbox", icon: MessageSquare },
    { href: `${base}/appointments`, label: "Citas y horarios", icon: Calendar },
    { href: `${base}/contacts`, label: "Contactos", icon: Users },
    { href: `${base}/knowledge`, label: "Base de conocimiento", icon: BookOpen },
    { href: `${base}/agent`, label: "Agente y negocio", icon: Bot },
    { href: `${base}/channels`, label: "Canales y alertas", icon: Share2 },
  ];

  const isConfigActive =
    pathname.startsWith(`${base}/channels`) ||
    pathname.startsWith(`${base}/team`) ||
    pathname.startsWith(`${base}/billing`);

  useEffect(() => {
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    function handleOutside(e: MouseEvent) {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setAccountMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [accountMenuOpen]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  async function handleCreateWorkspace(e: React.FormEvent) {
    e.preventDefault();
    setNewWsError("");
    setCreatingWs(true);
    try {
      const res = await fetch("/api/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newWsName.trim(),
          slug: newWsSlug.trim() || toWorkspaceSlug(newWsName),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNewWsError(data.error || "No se pudo crear el consultorio.");
        return;
      }
      setCreateWsOpen(false);
      setNewWsName("");
      setNewWsSlug("");
      router.push(`/dashboard/${data.tenant.slug}`);
      router.refresh();
    } finally {
      setCreatingWs(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-app-bg text-app-ink">
      {/* Leftmost Icon Rail (Brevo style, warm-mint tint) */}
      <aside className="hidden w-[58px] shrink-0 flex-col items-center border-r border-app-railBorder bg-app-rail py-3.5 lg:flex">
        <Link
          href={base}
          title={currentTenant.name}
          aria-label={`Ir al inicio de ${currentTenant.name}`}
          className="mb-5 flex h-9 w-9 items-center justify-center rounded-full transition-transform duration-150 hover:scale-[1.03]"
        >
          <AtendikMark variant="warm-green" shape="circle" className="h-8 w-8" />
        </Link>

        <nav aria-label="Accesos rápidos" className="flex flex-1 flex-col items-center gap-1.5">
          {railQuickItems.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                aria-label={item.label}
                className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors duration-150 ${
                  active
                    ? "bg-brand-100 text-brand-700"
                    : "text-app-secondary hover:bg-brand-100/60 hover:text-app-ink"
                }`}
              >
                <item.icon strokeWidth={1.7} className="h-[19px] w-[19px]" />
              </Link>
            );
          })}
        </nav>

        <div className="mt-3 flex w-full flex-col items-center gap-2 border-t border-app-railBorder pt-3">
          <Link
            href={`${base}/channels`}
            title="Configuración y canales"
            aria-label="Configuración y canales"
            className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors duration-150 ${
              isConfigActive
                ? "bg-brand-100 text-brand-700"
                : "text-app-secondary hover:bg-brand-100/60 hover:text-app-ink"
            }`}
          >
            <Settings strokeWidth={1.7} className="h-[19px] w-[19px]" />
          </Link>

          <div ref={accountMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setAccountMenuOpen((v) => !v)}
              title={userName || userEmail}
              aria-label="Menú de cuenta"
              aria-expanded={accountMenuOpen}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-app-ink text-[12px] font-semibold tracking-wide text-white transition-colors duration-150 hover:bg-app-inkHover"
            >
              {initials}
            </button>

            {accountMenuOpen && (
              <div className="absolute bottom-0 left-12 z-50 w-72 rounded-2xl border border-app-border bg-white p-3 shadow-[0_12px_36px_rgba(27,27,27,0.12)]">
                <div className="border-b border-app-divider px-2 pb-3">
                  <div className="truncate text-[14px] font-semibold text-app-ink">
                    {userName || "Mi cuenta"}
                  </div>
                  <div className="truncate text-[12px] text-app-muted">{userEmail}</div>
                  <div className="mt-1.5 inline-flex rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-medium text-brand-700">
                    Plan {currentTenant.planCode}
                  </div>
                </div>

                {userTenants.length > 1 && (
                  <div className="border-b border-app-divider px-2 py-3">
                    <label
                      htmlFor="rail-workspace-select"
                      className="mb-1.5 block text-[12px] font-medium text-app-muted"
                    >
                      Cambiar consultorio
                    </label>
                    <select
                      id="rail-workspace-select"
                      value={currentTenant.slug}
                      onChange={(e) => {
                        setAccountMenuOpen(false);
                        router.push(`/dashboard/${e.target.value}`);
                      }}
                      className="h-9 w-full rounded-lg border border-app-input bg-white px-2.5 text-[13px] font-medium text-app-ink focus:border-brand-600 focus:outline-none"
                    >
                      {userTenants.map((t) => (
                        <option key={t.id} value={t.slug}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="mt-2 space-y-1">
                  {isSuperAdmin && (
                    <Link
                      href="/superadmin"
                      className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium text-amber-900 transition-colors hover:bg-amber-50"
                    >
                      <ShieldAlert strokeWidth={1.6} className="h-4 w-4 text-amber-700" />
                      <span>Panel SuperAdmin</span>
                    </Link>
                  )}
                  <Link
                    href={`${base}/billing`}
                    className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] text-app-ink transition-colors hover:bg-app-raised"
                  >
                    <CreditCard strokeWidth={1.6} className="h-4 w-4 text-app-secondary" />
                    <span>Plan y facturación</span>
                  </Link>
                  <Link
                    href={`/chat/${currentTenant.slug}`}
                    target="_blank"
                    className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] text-app-ink transition-colors hover:bg-app-raised"
                  >
                    <ExternalLink strokeWidth={1.6} className="h-4 w-4 text-app-secondary" />
                    <span>Abrir chat público</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      setNewWsError("");
                      setCreateWsOpen(true);
                    }}
                    className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium text-brand-700 transition-colors hover:bg-brand-50"
                  >
                    <Plus strokeWidth={1.7} className="h-4 w-4" />
                    <span>Nuevo consultorio</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium text-red-700 transition-colors hover:bg-red-50"
                  >
                    <LogOut strokeWidth={1.6} className="h-4 w-4" />
                    <span>Cerrar sesión</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Secondary Contextual Sidebar (Brevo clean white panel) */}
      {subSidebarOpen && (
        <aside className="hidden w-[236px] shrink-0 flex-col rounded-tr-2xl border-r border-app-border bg-white lg:flex">
          <div className="px-5 pb-3 pt-5">
            {userTenants.length > 1 ? (
              <div className="relative">
                <select
                  aria-label="Consultorio activo"
                  value={currentTenant.slug}
                  onChange={(e) => router.push(`/dashboard/${e.target.value}`)}
                  className="w-full appearance-none rounded-lg py-1 pr-6 text-[16px] font-semibold tracking-[-0.01em] text-app-ink transition-colors hover:text-brand-700 focus:outline-none"
                >
                  {userTenants.map((t) => (
                    <option key={t.id} value={t.slug}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  strokeWidth={1.75}
                  className="pointer-events-none absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2 text-app-muted"
                />
              </div>
            ) : (
              <div className="truncate text-[16px] font-semibold tracking-[-0.01em] text-app-ink">
                {currentTenant.name}
              </div>
            )}
          </div>

          <nav aria-label="Navegación principal" className="flex-1 overflow-y-auto px-3 pb-6 pt-1">
            {navGroups.map((group, idx) => (
              <div key={group.title} className={idx > 0 ? "mt-6" : ""}>
                <div className="mb-1.5 px-3 text-[12px] font-normal text-app-muted">
                  {group.title}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const active = item.exact
                      ? pathname === item.href
                      : pathname.startsWith(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`flex h-9 items-center rounded-lg px-3 text-[14px] transition-colors duration-150 ${
                          active
                            ? "bg-brand-50 font-medium text-brand-700"
                            : "font-normal text-app-ink/90 hover:bg-app-raised hover:text-app-ink"
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </aside>
      )}

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/25 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-app-divider px-4 py-3.5">
              <Link href={base} className="flex items-center gap-2.5">
                <AtendikMark variant="warm-green" shape="circle" className="h-7 w-7" />
                <span className="truncate text-[15px] font-semibold text-app-ink">
                  {currentTenant.name}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Cerrar menú"
                className="flex h-9 w-9 items-center justify-center rounded-full text-app-secondary hover:bg-app-raised"
              >
                <X strokeWidth={1.75} className="h-5 w-5" />
              </button>
            </div>

            {userTenants.length > 1 && (
              <div className="border-b border-app-divider px-4 py-3">
                <label
                  htmlFor="mobile-workspace-select"
                  className="mb-1 block text-[12px] text-app-muted"
                >
                  Consultorio activo
                </label>
                <select
                  id="mobile-workspace-select"
                  value={currentTenant.slug}
                  onChange={(e) => router.push(`/dashboard/${e.target.value}`)}
                  className="h-9 w-full rounded-lg border border-app-input bg-white px-2.5 text-[13px] font-medium text-app-ink"
                >
                  {userTenants.map((t) => (
                    <option key={t.id} value={t.slug}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <nav className="flex-1 overflow-y-auto px-3 py-4">
              {navGroups.map((group, idx) => (
                <div key={group.title} className={idx > 0 ? "mt-5" : ""}>
                  <div className="mb-1.5 px-3 text-[12px] text-app-muted">{group.title}</div>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const active = item.exact
                        ? pathname === item.href
                        : pathname.startsWith(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={`flex h-10 items-center gap-2.5 rounded-lg px-3 text-[14px] ${
                            active
                              ? "bg-brand-50 font-medium text-brand-700"
                              : "text-app-ink hover:bg-app-raised"
                          }`}
                        >
                          <item.icon
                            strokeWidth={1.6}
                            className={`h-4 w-4 ${active ? "text-brand-700" : "text-app-muted"}`}
                          />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>

            <div className="space-y-1.5 border-t border-app-divider p-3">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setNewWsError("");
                  setCreateWsOpen(true);
                }}
                className="flex h-9 w-full items-center gap-2 rounded-lg px-3 text-[13px] font-medium text-brand-700 hover:bg-brand-50"
              >
                <Plus strokeWidth={1.7} className="h-4 w-4" />
                <span>Nuevo consultorio</span>
              </button>
              {isSuperAdmin && (
                <Link
                  href="/superadmin"
                  className="flex h-9 items-center gap-2 rounded-lg px-3 text-[13px] font-medium text-amber-900 hover:bg-amber-50"
                >
                  <ShieldAlert strokeWidth={1.6} className="h-4 w-4 text-amber-700" />
                  <span>Panel SuperAdmin</span>
                </Link>
              )}
              <div className="flex items-center justify-between gap-2 px-3 py-1.5">
                <span className="truncate text-[12px] text-app-muted">{userEmail}</span>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Cerrar sesión"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-red-700 hover:bg-red-50"
                >
                  <LogOut strokeWidth={1.6} className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col bg-white">
        {/* Top Utility Bar (Brevo minimal style) */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 bg-white px-4 lg:px-10">
          <div className="flex items-center gap-2">
            {/* Mobile menu trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir navegación"
              className="flex h-9 w-9 items-center justify-center rounded-full text-app-ink hover:bg-app-raised lg:hidden"
            >
              <Menu strokeWidth={1.75} className="h-5 w-5" />
            </button>
            <Link href={base} className="flex items-center gap-2 lg:hidden">
              <AtendikMark variant="warm-green" shape="circle" className="h-6 w-6" />
              <span className="max-w-[140px] truncate text-[14px] font-semibold text-app-ink">
                {currentTenant.name}
              </span>
            </Link>

            {/* Desktop sub-sidebar toggle */}
            <button
              type="button"
              onClick={() => setSubSidebarOpen((v) => !v)}
              title={subSidebarOpen ? "Ocultar menú lateral" : "Mostrar menú lateral"}
              aria-label={subSidebarOpen ? "Ocultar menú lateral" : "Mostrar menú lateral"}
              className="hidden h-8 w-8 items-center justify-center rounded-full text-app-muted transition-colors hover:bg-app-raised hover:text-app-ink lg:inline-flex"
            >
              {subSidebarOpen ? (
                <PanelLeftClose strokeWidth={1.6} className="h-4 w-4" />
              ) : (
                <PanelLeftOpen strokeWidth={1.6} className="h-4 w-4" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {isSuperAdmin && (
              <Link
                href="/superadmin"
                className="hidden h-9 items-center gap-1.5 rounded-full bg-amber-50 px-3 text-[13px] font-medium text-amber-900 transition-colors hover:bg-amber-100 sm:inline-flex"
              >
                <ShieldAlert strokeWidth={1.6} className="h-3.5 w-3.5 text-amber-700" />
                <span>SuperAdmin</span>
              </Link>
            )}

            <Link
              href={`/chat/${currentTenant.slug}`}
              target="_blank"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-50 px-3.5 text-[13px] font-medium text-brand-700 transition-colors hover:bg-brand-100"
            >
              <Sparkles strokeWidth={1.7} className="h-3.5 w-3.5 text-brand-600" />
              <span>Probar chat IA</span>
            </Link>

            <Link
              href={`${base}/billing`}
              className="hidden h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-app-ink transition-colors hover:bg-app-raised sm:inline-flex"
            >
              <Activity strokeWidth={1.7} className="h-4 w-4 text-app-secondary" />
              <span>Uso y plan</span>
            </Link>

            {showSupportWidget && (
              <button
                type="button"
                onClick={() => setSupportOpen(true)}
                title="Ayuda y soporte"
                aria-label="Ayuda y soporte"
                className="flex h-9 w-9 items-center justify-center rounded-full text-app-secondary transition-colors hover:bg-app-raised hover:text-app-ink"
              >
                <HelpCircle strokeWidth={1.7} className="h-[18px] w-[18px]" />
              </button>
            )}
          </div>
        </header>

        <main
          className={`mx-auto w-full flex-1 px-4 pt-3 sm:px-6 lg:px-10 lg:pt-5 ${
            isInboxRoute ? "max-w-[1440px] pb-6" : "max-w-[1280px] pb-12"
          }`}
        >
          {children}
        </main>
      </div>

      {createWsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleCreateWorkspace}
            className="w-full max-w-md space-y-4 rounded-2xl border border-app-border bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-app-divider pb-3">
              <h2 className="text-[17px] font-semibold text-app-ink">Nuevo consultorio</h2>
              <button
                type="button"
                onClick={() => setCreateWsOpen(false)}
                aria-label="Cerrar"
                className="flex h-8 w-8 items-center justify-center rounded-full text-app-muted hover:bg-app-raised hover:text-app-ink"
              >
                <X strokeWidth={1.75} className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className={labelClass}>Nombre del consultorio o negocio</label>
              <input
                type="text"
                required
                minLength={2}
                value={newWsName}
                onChange={(e) => {
                  setNewWsName(e.target.value);
                  setNewWsSlug(toWorkspaceSlug(e.target.value));
                }}
                placeholder="Ej. Sucursal Polanco"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Subdominio</label>
              <input
                type="text"
                required
                minLength={2}
                value={newWsSlug}
                onChange={(e) => setNewWsSlug(toWorkspaceSlug(e.target.value))}
                placeholder="sucursal-polanco"
                className={`${inputClass} font-mono text-[13px]`}
              />
            </div>
            {newWsError && <CalloutBanner tone="danger">{newWsError}</CalloutBanner>}
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCreateWsOpen(false)}
                className={btnSecondary}
              >
                Cancelar
              </button>
              <button type="submit" disabled={creatingWs} className={btnPrimary}>
                {creatingWs ? "Creando..." : "Crear consultorio"}
              </button>
            </div>
          </form>
        </div>
      )}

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
