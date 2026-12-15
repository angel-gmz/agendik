"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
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
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import DashboardSupportWidget from "./DashboardSupportWidget";
import { AtendikMark } from "./AtendikLogo";
import { ThemeToggle } from "./ThemeToggle";
import { CalloutBanner, btnPrimary, btnSecondary, inputClass, labelClass } from "./ui/brevo";
import { formatPlanName } from "@/lib/billing/labels";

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
  planName?: string;
}

type DomainKey = "home" | "conversations" | "agenda" | "contacts" | "assistant" | "settings";

interface ContextLinkItem {
  href: string;
  label: string;
  matchPath: string;
  matchParamKey?: "tab" | "channel";
  matchParamValue?: string;
  isDefaultWhenMissing?: boolean;
}

interface ContextSection {
  title: string;
  groups: Array<{
    title: string;
    items: ContextLinkItem[];
  }>;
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
  const searchParams = useSearchParams();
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
  const [sessionRevoked, setSessionRevoked] = useState(false);
  const [presenceStatus, setPresenceStatus] = useState<"ONLINE" | "AWAY" | "OFFLINE">("ONLINE");
  const presenceRef = useRef<"ONLINE" | "AWAY" | "OFFLINE">("ONLINE");
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  presenceRef.current = presenceStatus;

  async function handlePresenceChange(nextStatus: "ONLINE" | "AWAY" | "OFFLINE") {
    setPresenceStatus(nextStatus);
    presenceRef.current = nextStatus;
    try {
      await fetch(`/api/tenants/${currentTenant.slug}/presence`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
    } catch {
      // Ignore transient presence errors
    }
  }

  useEffect(() => {
    const slug = currentTenant.slug;
    if (!slug) return;

    fetch(`/api/tenants/${slug}/presence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "ONLINE" }),
    }).catch(() => {});

    const sendHeartbeat = () => {
      if (presenceRef.current !== "ONLINE") return;
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      fetch(`/api/tenants/${slug}/presence`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ touchOnly: true }),
      }).catch(() => {});
    };

    const timer = setInterval(sendHeartbeat, 25_000);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        sendHeartbeat();
      }
    };
    const handleUnload = () => {
      if (typeof navigator !== "undefined" && navigator.sendBeacon) {
        navigator.sendBeacon(
          `/api/tenants/${slug}/presence`,
          JSON.stringify({ status: "OFFLINE" })
        );
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handleUnload);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handleUnload);
    };
  }, [currentTenant.slug]);

  const base = `/dashboard/${currentTenant.slug}`;
  const showSupportWidget = Boolean(
    supportTenantSlug && supportTenantSlug !== currentTenant.slug
  );
  const isInboxRoute = pathname.startsWith(`${base}/inbox`);
  const isOnboardingRoute = pathname.startsWith(`${base}/onboarding`);
  const initials = getInitials(userName, userEmail);

  const currentTabParam = searchParams.get("tab");
  const currentChannelParam = searchParams.get("channel");

  // Determine active top-level domain from current route + query
  let activeDomain: DomainKey = "home";
  if (pathname.startsWith(`${base}/inbox`)) {
    activeDomain = "conversations";
  } else if (pathname.startsWith(`${base}/appointments`)) {
    activeDomain = "agenda";
  } else if (pathname.startsWith(`${base}/contacts`)) {
    activeDomain = "contacts";
  } else if (
    pathname.startsWith(`${base}/knowledge`) ||
    (pathname.startsWith(`${base}/agent`) && currentTabParam !== "business")
  ) {
    activeDomain = "assistant";
  } else if (
    pathname.startsWith(`${base}/channels`) ||
    pathname.startsWith(`${base}/team`) ||
    pathname.startsWith(`${base}/billing`) ||
    (pathname.startsWith(`${base}/agent`) && currentTabParam === "business")
  ) {
    activeDomain = "settings";
  }

  // Left icon rail: 5 primary domains at top + Settings & Avatar pinned at bottom
  const railPrimaryItems: Array<{
    domain: DomainKey;
    href: string;
    label: string;
    icon: typeof Home;
  }> = [
    { domain: "home", href: base, label: "Inicio", icon: Home },
    { domain: "conversations", href: `${base}/inbox`, label: "Conversaciones", icon: MessageSquare },
    {
      domain: "agenda",
      href: `${base}/appointments?tab=appointments`,
      label: "Agenda",
      icon: Calendar,
    },
    { domain: "contacts", href: `${base}/contacts`, label: "Contactos", icon: Users },
    {
      domain: "assistant",
      href: `${base}/agent?tab=behavior`,
      label: "Asistente IA",
      icon: Bot,
    },
  ];

  // Contextual secondary sidebar sections by domain (hidden on home & contacts)
  const contextualByDomain: Partial<Record<DomainKey, ContextSection>> = {
    conversations: {
      title: "Conversaciones",
      groups: [
        {
          title: "Canales",
          items: [
            {
              href: `${base}/inbox`,
              label: "Todos los canales",
              matchPath: `${base}/inbox`,
              matchParamKey: "channel",
              matchParamValue: "",
              isDefaultWhenMissing: true,
            },
            {
              href: `${base}/inbox?channel=WHATSAPP`,
              label: "WhatsApp",
              matchPath: `${base}/inbox`,
              matchParamKey: "channel",
              matchParamValue: "WHATSAPP",
            },
            {
              href: `${base}/inbox?channel=INSTAGRAM`,
              label: "Instagram",
              matchPath: `${base}/inbox`,
              matchParamKey: "channel",
              matchParamValue: "INSTAGRAM",
            },
            {
              href: `${base}/inbox?channel=MESSENGER`,
              label: "Messenger",
              matchPath: `${base}/inbox`,
              matchParamKey: "channel",
              matchParamValue: "MESSENGER",
            },
            {
              href: `${base}/inbox?channel=WEB`,
              label: "Widget Web",
              matchPath: `${base}/inbox`,
              matchParamKey: "channel",
              matchParamValue: "WEB",
            },
          ],
        },
      ],
    },
    agenda: {
      title: "Agenda",
      groups: [
        {
          title: "Citas y disponibilidad",
          items: [
            {
              href: `${base}/appointments?tab=appointments`,
              label: "Citas",
              matchPath: `${base}/appointments`,
              matchParamKey: "tab",
              matchParamValue: "appointments",
              isDefaultWhenMissing: true,
            },
            {
              href: `${base}/appointments?tab=services`,
              label: "Servicios",
              matchPath: `${base}/appointments`,
              matchParamKey: "tab",
              matchParamValue: "services",
            },
            {
              href: `${base}/appointments?tab=availability`,
              label: "Horarios y bloqueos",
              matchPath: `${base}/appointments`,
              matchParamKey: "tab",
              matchParamValue: "availability",
            },
          ],
        },
      ],
    },
    assistant: {
      title: "Asistente IA",
      groups: [
        {
          title: "Comportamiento",
          items: [
            {
              href: `${base}/agent?tab=behavior`,
              label: "Personalidad IA",
              matchPath: `${base}/agent`,
              matchParamKey: "tab",
              matchParamValue: "behavior",
              isDefaultWhenMissing: true,
            },
            {
              href: `${base}/agent?tab=model`,
              label: "Motor IA y API Key",
              matchPath: `${base}/agent`,
              matchParamKey: "tab",
              matchParamValue: "model",
            },
          ],
        },
        {
          title: "Base de conocimiento",
          items: [
            {
              href: `${base}/knowledge?tab=faqs`,
              label: "Preguntas frecuentes",
              matchPath: `${base}/knowledge`,
              matchParamKey: "tab",
              matchParamValue: "faqs",
              isDefaultWhenMissing: true,
            },
            {
              href: `${base}/knowledge?tab=documents`,
              label: "Documentos RAG",
              matchPath: `${base}/knowledge`,
              matchParamKey: "tab",
              matchParamValue: "documents",
            },
          ],
        },
      ],
    },
    settings: {
      title: "Configuración",
      groups: [
        {
          title: "Consultorio",
          items: [
            {
              href: `${base}/agent?tab=business`,
              label: "Datos del consultorio",
              matchPath: `${base}/agent`,
              matchParamKey: "tab",
              matchParamValue: "business",
            },
            {
              href: `${base}/team`,
              label: "Equipo y roles",
              matchPath: `${base}/team`,
            },
          ],
        },
        {
          title: "Canales e integraciones",
          items: [
            {
              href: `${base}/channels?tab=widget`,
              label: "Widget Web y dominio",
              matchPath: `${base}/channels`,
              matchParamKey: "tab",
              matchParamValue: "widget",
              isDefaultWhenMissing: true,
            },
            {
              href: `${base}/channels?tab=meta`,
              label: "WhatsApp y Meta",
              matchPath: `${base}/channels`,
              matchParamKey: "tab",
              matchParamValue: "meta",
            },
            {
              href: `${base}/channels?tab=calendar`,
              label: "Google Calendar",
              matchPath: `${base}/channels`,
              matchParamKey: "tab",
              matchParamValue: "calendar",
            },
            {
              href: `${base}/channels?tab=notifications`,
              label: "Alertas y logs",
              matchPath: `${base}/channels`,
              matchParamKey: "tab",
              matchParamValue: "notifications",
            },
          ],
        },
        {
          title: "Suscripción",
          items: [
            {
              href: `${base}/billing?tab=overview`,
              label: "Plan y consumo",
              matchPath: `${base}/billing`,
              matchParamKey: "tab",
              matchParamValue: "overview",
              isDefaultWhenMissing: true,
            },
            {
              href: `${base}/billing?tab=history`,
              label: "Historial de pagos",
              matchPath: `${base}/billing`,
              matchParamKey: "tab",
              matchParamValue: "history",
            },
          ],
        },
      ],
    },
  };

  const activeContext = contextualByDomain[activeDomain] ?? null;

  function isContextItemActive(item: ContextLinkItem): boolean {
    if (pathname !== item.matchPath) return false;
    if (!item.matchParamKey) return true;
    const rawVal =
      item.matchParamKey === "tab" ? currentTabParam : currentChannelParam;
    if (!rawVal) {
      return Boolean(item.isDefaultWhenMissing);
    }
    return rawVal === item.matchParamValue;
  }

  useEffect(() => {
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
  }, [pathname, currentTabParam, currentChannelParam]);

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

  useEffect(() => {
    let active = true;
    async function verifySession() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (active && res.status === 401) {
          setSessionRevoked(true);
          window.location.replace("/login");
        }
      } catch {
        // Ignore transient network errors
      }
    }
    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        verifySession();
      }
    }
    function handlePopState() {
      verifySession();
    }
    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("popstate", handlePopState);
    return () => {
      active = false;
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  async function handleLogout() {
    setAccountMenuOpen(false);
    setMobileMenuOpen(false);
    setSessionRevoked(true);
    try {
      await fetch("/api/auth/logout", { method: "POST", cache: "no-store" });
    } finally {
      window.location.href = "/login";
    }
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

  const mobileNavGroups = [
    {
      title: "Principal",
      items: [
        { href: base, label: "Inicio", icon: Home, active: activeDomain === "home" },
        {
          href: `${base}/inbox`,
          label: "Conversaciones",
          icon: MessageSquare,
          active: activeDomain === "conversations",
        },
        {
          href: `${base}/appointments?tab=appointments`,
          label: "Agenda",
          icon: Calendar,
          active: activeDomain === "agenda",
        },
        {
          href: `${base}/contacts`,
          label: "Contactos",
          icon: Users,
          active: activeDomain === "contacts",
        },
        {
          href: `${base}/agent?tab=behavior`,
          label: "Asistente IA",
          icon: Bot,
          active: activeDomain === "assistant",
        },
      ],
    },
    ...(activeContext
      ? activeContext.groups.map((g) => ({
          title: `${activeContext.title} · ${g.title}`,
          items: g.items.map((it) => ({
            href: it.href,
            label: it.label,
            icon: Settings,
            active: isContextItemActive(it),
          })),
        }))
      : []),
    ...(activeDomain !== "settings"
      ? [
          {
            title: "Configuración",
            items: [
              {
                href: `${base}/channels?tab=widget`,
                label: "Canales y alertas",
                icon: Settings,
                active: false,
              },
              {
                href: `${base}/team`,
                label: "Equipo y roles",
                icon: Users,
                active: false,
              },
              {
                href: `${base}/billing?tab=overview`,
                label: "Plan y facturación",
                icon: CreditCard,
                active: false,
              },
            ],
          },
        ]
      : []),
  ];

  if (sessionRevoked) {
    return <div className="min-h-screen bg-white" />;
  }

  if (isOnboardingRoute) {
    return (
      <div className="min-h-screen bg-[#f5faf7] text-app-ink">
        <header className="sticky top-0 z-20 border-b border-app-divider bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <AtendikMark variant="warm-green" shape="circle" className="h-7 w-7 shrink-0" />
              <span className="truncate text-[14px] font-semibold text-app-ink">
                {currentTenant.name}
              </span>
              <span className="hidden rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-medium text-brand-700 sm:inline-flex">
                Guía de configuración
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <ThemeToggle variant="pill" />
              <Link
                href={base}
                className="shrink-0 text-[13px] font-medium text-app-secondary transition-colors hover:text-app-ink"
              >
                Salir al panel
              </Link>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">{children}</main>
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

  return (
    <div className="flex min-h-screen overflow-x-clip bg-app-bg text-app-ink">
      {/* Leftmost Icon Rail — sticky full-viewport height so Settings & Avatar are ALWAYS visible */}
      <aside className="sticky top-0 z-30 hidden h-screen w-[58px] shrink-0 flex-col items-center overflow-visible border-r border-app-railBorder bg-app-rail py-3.5 lg:flex">
        <Link
          href={base}
          title={currentTenant.name}
          aria-label={`Ir al inicio de ${currentTenant.name}`}
          className="mb-5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform duration-150 hover:scale-[1.03]"
        >
          <AtendikMark variant="warm-green" shape="circle" className="h-8 w-8" />
        </Link>

        <nav
          aria-label="Secciones principales"
          className="flex flex-1 flex-col items-center gap-1.5 overflow-y-auto py-0.5"
        >
          {railPrimaryItems.map((item) => {
            const active = activeDomain === item.domain;
            return (
              <Link
                key={item.domain}
                href={item.href}
                title={item.label}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-150 ${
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

        {/* Bottom pinned Settings + Account Avatar — always visible */}
        <div className="mt-auto flex w-full shrink-0 flex-col items-center gap-2 border-t border-app-railBorder pt-3">
          <Link
            href={`${base}/channels?tab=widget`}
            title="Configuración"
            aria-label="Configuración"
            aria-current={activeDomain === "settings" ? "page" : undefined}
            className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors duration-150 ${
              activeDomain === "settings"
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
              title={`${userName || userEmail} (${
                presenceStatus === "ONLINE"
                  ? "Disponible"
                  : presenceStatus === "AWAY"
                  ? "Ausente"
                  : "Desconectado"
              })`}
              aria-label="Menú de cuenta"
              aria-expanded={accountMenuOpen}
              className="relative flex h-9 w-9 items-center justify-center rounded-full bg-app-ink text-[12px] font-semibold tracking-wide text-white transition-colors duration-150 hover:bg-app-inkHover dark:text-[#0e1211]"
            >
              {initials}
              <span
                className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-app-rail ${
                  presenceStatus === "ONLINE"
                    ? "bg-emerald-500"
                    : presenceStatus === "AWAY"
                    ? "bg-amber-500"
                    : "bg-slate-400"
                }`}
              />
            </button>

            {accountMenuOpen && (
              <div className="absolute bottom-0 left-12 z-50 w-72 rounded-2xl border border-app-border bg-white p-3 shadow-[0_12px_36px_rgba(27,27,27,0.12)]">
                <div className="border-b border-app-divider px-2 pb-3">
                  <div className="truncate text-[14px] font-semibold text-app-ink">
                    {userName || "Mi cuenta"}
                  </div>
                  <div className="truncate text-[12px] text-app-muted">{userEmail}</div>
                  <div className="mt-1.5 inline-flex rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-medium text-brand-700">
                    Plan {currentTenant.planName || formatPlanName(currentTenant.planCode)}
                  </div>
                </div>

                <div className="border-b border-app-divider px-2 py-2.5">
                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-app-muted">
                    Estado en atención
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { key: "ONLINE", label: "Disponible", dot: "bg-emerald-500" },
                        { key: "AWAY", label: "Ausente", dot: "bg-amber-500" },
                        { key: "OFFLINE", label: "Offline", dot: "bg-slate-400" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => handlePresenceChange(opt.key)}
                        className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors ${
                          presenceStatus === opt.key
                            ? "bg-brand-50 text-brand-800 ring-1 ring-brand-600/40"
                            : "text-app-secondary hover:bg-app-raised"
                        }`}
                      >
                        <span className={`h-2 w-2 rounded-full ${opt.dot}`} />
                        <span>{opt.label}</span>
                      </button>
                    ))}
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
                    href={`${base}/billing?tab=overview`}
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

      {/* Secondary Contextual Sidebar — changes dynamically by active rail icon */}
      {activeContext && subSidebarOpen && (
        <aside className="sticky top-0 hidden h-screen w-[236px] shrink-0 flex-col rounded-tr-2xl border-r border-app-border bg-white lg:flex">
          <div className="px-5 pb-3 pt-5">
            <div className="truncate text-[16px] font-semibold tracking-[-0.01em] text-app-ink">
              {activeContext.title}
            </div>
          </div>

          <nav
            aria-label={`Opciones de ${activeContext.title}`}
            className="flex-1 overflow-y-auto px-3 pb-6 pt-1"
          >
            {activeContext.groups.map((group, idx) => (
              <div key={group.title} className={idx > 0 ? "mt-6" : ""}>
                <div className="mb-1.5 px-3 text-[12px] font-normal text-app-muted">
                  {group.title}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const active = isContextItemActive(item);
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
              {mobileNavGroups.map((group, idx) => (
                <div key={group.title} className={idx > 0 ? "mt-5" : ""}>
                  <div className="mb-1.5 px-3 text-[12px] text-app-muted">{group.title}</div>
                  <div className="space-y-0.5">
                    {group.items.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`flex h-10 items-center gap-2.5 rounded-lg px-3 text-[14px] ${
                          item.active
                            ? "bg-brand-50 font-medium text-brand-700"
                            : "text-app-ink hover:bg-app-raised"
                        }`}
                      >
                        <item.icon
                          strokeWidth={1.6}
                          className={`h-4 w-4 ${item.active ? "text-brand-700" : "text-app-muted"}`}
                        />
                        <span>{item.label}</span>
                      </Link>
                    ))}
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
      <div className="flex min-w-0 flex-1 flex-col bg-app-bg">
        {/* Top Utility Bar (Brevo minimal style) */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 bg-app-bg px-4 lg:px-10">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* Mobile menu trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir navegación"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-app-ink hover:bg-app-raised lg:hidden"
            >
              <Menu strokeWidth={1.75} className="h-5 w-5" />
            </button>
            <Link href={base} className="flex min-w-0 items-center gap-2 lg:hidden">
              <AtendikMark variant="warm-green" shape="circle" className="h-6 w-6 shrink-0" />
              <span className="max-w-[140px] truncate text-[14px] font-semibold text-app-ink">
                {currentTenant.name}
              </span>
            </Link>

            {/* Desktop contextual sidebar toggle (only when current domain has sub-nav) */}
            {activeContext && (
              <button
                type="button"
                onClick={() => setSubSidebarOpen((v) => !v)}
                title={subSidebarOpen ? "Ocultar submenú" : "Mostrar submenú"}
                aria-label={subSidebarOpen ? "Ocultar submenú" : "Mostrar submenú"}
                className="hidden h-8 w-8 items-center justify-center rounded-full text-app-muted transition-colors hover:bg-app-raised hover:text-app-ink lg:inline-flex"
              >
                {subSidebarOpen ? (
                  <PanelLeftClose strokeWidth={1.6} className="h-4 w-4" />
                ) : (
                  <PanelLeftOpen strokeWidth={1.6} className="h-4 w-4" />
                )}
              </button>
            )}

            {/* Desktop active consultorio indicator / quick switcher */}
            <div className="hidden items-center lg:flex">
              {userTenants.length > 1 ? (
                <div className="relative">
                  <select
                    aria-label="Consultorio activo"
                    value={currentTenant.slug}
                    onChange={(e) => router.push(`/dashboard/${e.target.value}`)}
                    className="h-8 appearance-none rounded-full bg-app-raised/70 pl-3.5 pr-8 text-[13px] font-medium text-app-ink transition-colors hover:bg-app-raised focus:outline-none"
                  >
                    {userTenants.map((t) => (
                      <option key={t.id} value={t.slug}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    strokeWidth={1.75}
                    className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-app-muted"
                  />
                </div>
              ) : (
                <span className="text-[13px] font-medium text-app-secondary">
                  {currentTenant.name}
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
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
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-50 px-2.5 text-[13px] font-medium text-brand-700 transition-colors hover:bg-brand-100 sm:px-3.5"
            >
              <Sparkles strokeWidth={1.7} className="h-3.5 w-3.5 text-brand-600" />
              <span className="hidden sm:inline">Probar chat IA</span>
              <span className="sm:hidden">Probar</span>
            </Link>

            <Link
              href={`${base}/billing?tab=overview`}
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

            <ThemeToggle variant="pill" />
          </div>
        </header>

        <main
          className={`mx-auto w-full flex-1 ${
            isInboxRoute
              ? "max-w-[1440px] px-0 pb-0 pt-0 lg:px-10 lg:pb-6 lg:pt-5"
              : "max-w-[1280px] px-4 pb-12 pt-3 sm:px-6 lg:px-10 lg:pt-5"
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
