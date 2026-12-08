"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Globe,
  Loader2,
  MessageCircle,
  Send,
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
  btnSoft,
  inputClass,
  labelClass,
  textareaClass,
} from "@/components/ui/brevo";
import {
  formatNotificationChannel,
  formatNotificationStatus,
  formatNotificationType,
  getNotificationStatusTone,
} from "@/lib/notification-labels";

declare global {
  interface Window {
    FB?: {
      init: (params: {
        appId: string;
        autoLogAppEvents?: boolean;
        xfbml?: boolean;
        version: string;
      }) => void;
      login: (
        callback: (response: { authResponse?: { code?: string } }) => void,
        options: Record<string, unknown>
      ) => void;
    };
    fbAsyncInit?: () => void;
  }
}

interface ChannelRow {
  id: string;
  type: "WEB" | "WHATSAPP" | "INSTAGRAM" | "MESSENGER";
  name: string;
  isActive: boolean;
  phoneNumberId: string;
  pageId: string;
  webhookVerifyToken: string;
  hasAccessToken: boolean;
  accessTokenMasked: string;
  widgetConfigJson?: {
    buttonLabel?: string;
    showServices?: boolean;
    quickPrompts?: string[];
    allowedOrigins?: string[];
  } | null;
}

interface NotifRule {
  notifyOnBooking: boolean;
  notifyOnCancellation: boolean;
  notifyOnHandoff: boolean;
  sendAppointmentReminders: boolean;
  reminderHoursBefore: number;
  emailRecipients: string;
  whatsappRecipients: string;
}

interface NotifLog {
  id: string;
  type: string;
  channel: string;
  recipient: string;
  subject: string | null;
  status: string;
  createdAt: string;
}

export default function ChannelsPage() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const googleStatus = searchParams.get("google");
  const resolvedTab: "widget" | "meta" | "calendar" | "notifications" =
    tabParam === "meta" || tabParam === "calendar" || tabParam === "notifications"
      ? tabParam
      : "widget";
  const [activeTab, setActiveTab] = useState<"widget" | "meta" | "calendar" | "notifications">(
    resolvedTab
  );

  useEffect(() => {
    setActiveTab(resolvedTab);
  }, [resolvedTab]);

  useEffect(() => {
    if (!googleStatus) return;
    if (googleStatus === "connected") {
      setMsg(
        "Google Calendar conectado correctamente. Ya estamos sincronizando disponibilidad y citas."
      );
      setErrMsg("");
    } else if (googleStatus === "denied") {
      setErrMsg("Conexión con Google Calendar cancelada.");
      setMsg("");
    } else if (googleStatus === "error") {
      setErrMsg("No se pudo completar la conexión con Google Calendar. Intenta de nuevo.");
      setMsg("");
    }
    router.replace(`/dashboard/${tenantSlug}/channels?tab=calendar`, { scroll: false });
  }, [googleStatus, router, tenantSlug]);

  function handleTabChange(nextTab: "widget" | "meta" | "calendar" | "notifications") {
    setActiveTab(nextTab);
    router.replace(`/dashboard/${tenantSlug}/channels?tab=${nextTab}`, { scroll: false });
  }
  const [channels, setChannels] = useState<ChannelRow[]>([]);
  const [primaryColor, setPrimaryColor] = useState("#1d734c");
  const [planCode, setPlanCode] = useState("FREE");
  const [customDomain, setCustomDomain] = useState("");
  const [googleCal, setGoogleCal] = useState<{ connected: boolean; googleEmail?: string }>({
    connected: false,
  });
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [metaEmbedded, setMetaEmbedded] = useState<{
    configured: boolean;
    appId: string;
    configId: string;
  }>({ configured: false, appId: "", configId: "" });
  const [connectingWa, setConnectingWa] = useState(false);
  const embeddedSessionRef = useRef<{ wabaId?: string; phoneNumberId?: string }>({});
  const fbInitializedRef = useRef(false);
  const [notifRule, setNotifRule] = useState<NotifRule>({
    notifyOnBooking: true,
    notifyOnCancellation: true,
    notifyOnHandoff: true,
    sendAppointmentReminders: true,
    reminderHoursBefore: 24,
    emailRecipients: "",
    whatsappRecipients: "",
  });
  const [notifLogs, setNotifLogs] = useState<NotifLog[]>([]);
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");
  const [loading, setLoading] = useState(true);

  // Widget configurator state
  const [buttonLabel, setButtonLabel] = useState("¿Dudas o citas?");
  const [showServices, setShowServices] = useState(true);
  const [quickPromptsText, setQuickPromptsText] = useState(
    "¿Qué horarios tienen?\nQuiero agendar una cita\n¿Qué servicios ofrecen?\nHablar con un humano"
  );
  const [allowedOriginsText, setAllowedOriginsText] = useState("");

  // Simulator state
  const [simChannel, setSimChannel] = useState<"WHATSAPP" | "INSTAGRAM" | "MESSENGER">("WHATSAPP");
  const [simName, setSimName] = useState("Carlos Demo");
  const [simText, setSimText] = useState("Hola, ¿qué horarios tienen para una cita?");
  const [simReply, setSimReply] = useState("");

  const appUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const embedSnippet = `<script src="${appUrl}/widget.js" data-tenant="${tenantSlug}" data-color="${primaryColor}" data-label="${buttonLabel.replace(/"/g, "")}" async></script>`;
  const webhookUrl = `${appUrl}/api/webhooks/meta/${tenantSlug}`;

  const loadData = useCallback(async () => {
    const res = await fetch(`/api/tenants/${tenantSlug}/channels`);
    if (res.ok) {
      const data = await res.json();
      setChannels(data.channels || []);
      if (data.tenantPrimaryColor) setPrimaryColor(data.tenantPrimaryColor);
      if (data.planCode) setPlanCode(data.planCode);
      setCustomDomain(data.tenantCustomDomain || "");
      setGoogleCal(data.googleCalendar || { connected: false });
      setGoogleConfigured(Boolean(data.googleOAuthConfigured));
      if (data.metaEmbeddedSignup) {
        setMetaEmbedded(data.metaEmbeddedSignup);
      }
      if (data.notificationRule) setNotifRule(data.notificationRule);
      setNotifLogs(data.notificationLogs || []);

      const webCh = (data.channels || []).find((c: ChannelRow) => c.type === "WEB");
      if (webCh?.widgetConfigJson) {
        if (webCh.widgetConfigJson.buttonLabel) setButtonLabel(webCh.widgetConfigJson.buttonLabel);
        if (webCh.widgetConfigJson.showServices !== undefined) {
          setShowServices(Boolean(webCh.widgetConfigJson.showServices));
        }
        if (
          Array.isArray(webCh.widgetConfigJson.quickPrompts) &&
          webCh.widgetConfigJson.quickPrompts.length > 0
        ) {
          setQuickPromptsText(webCh.widgetConfigJson.quickPrompts.join("\n"));
        }
        if (Array.isArray(webCh.widgetConfigJson.allowedOrigins)) {
          setAllowedOriginsText(webCh.widgetConfigJson.allowedOrigins.join("\n"));
        }
      }
    }
    setLoading(false);
  }, [tenantSlug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    function handleMetaMessage(event: MessageEvent) {
      if (!event.origin.endsWith("facebook.com")) return;
      try {
        const parsed =
          typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (parsed?.type === "WA_EMBEDDED_SIGNUP" && parsed?.event === "FINISH") {
          embeddedSessionRef.current = {
            wabaId: parsed?.data?.waba_id ? String(parsed.data.waba_id) : undefined,
            phoneNumberId: parsed?.data?.phone_number_id
              ? String(parsed.data.phone_number_id)
              : undefined,
          };
        }
      } catch {
        // Ignore non-JSON messages
      }
    }
    window.addEventListener("message", handleMetaMessage);
    return () => window.removeEventListener("message", handleMetaMessage);
  }, []);

  function ensureFacebookSdk(appId: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (window.FB) {
        if (!fbInitializedRef.current) {
          window.FB.init({ appId, autoLogAppEvents: true, xfbml: false, version: "v21.0" });
          fbInitializedRef.current = true;
        }
        resolve();
        return;
      }

      window.fbAsyncInit = () => {
        if (window.FB) {
          window.FB.init({ appId, autoLogAppEvents: true, xfbml: false, version: "v21.0" });
          fbInitializedRef.current = true;
          resolve();
        } else {
          reject(new Error("No se pudo inicializar el SDK de Meta."));
        }
      };

      const existing = document.getElementById("facebook-jssdk");
      if (!existing) {
        const script = document.createElement("script");
        script.id = "facebook-jssdk";
        script.src = "https://connect.facebook.net/es_LA/sdk.js";
        script.async = true;
        script.defer = true;
        script.onerror = () => reject(new Error("No se pudo cargar el SDK de Meta."));
        document.body.appendChild(script);
      }
    });
  }

  async function launchWhatsAppEmbeddedSignup() {
    if (!metaEmbedded.configured) return;
    setMsg("");
    setErrMsg("");
    setConnectingWa(true);
    embeddedSessionRef.current = {};

    try {
      await ensureFacebookSdk(metaEmbedded.appId);
      if (!window.FB) {
        throw new Error("SDK de Meta no disponible.");
      }

      window.FB.login(
        (response) => {
          const code = response?.authResponse?.code;
          if (!code) {
            setConnectingWa(false);
            setErrMsg("Conexión cancelada o no autorizada en Meta.");
            return;
          }

          fetch("/api/integrations/meta/embedded-signup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              tenantSlug,
              code,
              wabaId: embeddedSessionRef.current.wabaId,
              phoneNumberId: embeddedSessionRef.current.phoneNumberId,
            }),
          })
            .then(async (res) => {
              const json = await res.json().catch(() => ({}));
              if (!res.ok) {
                setErrMsg(json.error || "No se pudo completar la conexión de WhatsApp.");
              } else {
                setMsg(json.message || "WhatsApp Business conectado y activo.");
                await loadData();
              }
            })
            .catch(() => {
              setErrMsg("Error de red al guardar la conexión de WhatsApp.");
            })
            .finally(() => {
              setConnectingWa(false);
            });
        },
        {
          config_id: metaEmbedded.configId,
          response_type: "code",
          override_default_response_type: true,
          extras: {
            setup: {},
            featureType: "",
            sessionInfoVersion: "3",
          },
        }
      );
    } catch (err) {
      setConnectingWa(false);
      setErrMsg(err instanceof Error ? err.message : "Error abriendo el popup de Meta.");
    }
  }

  async function saveWidgetConfig(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErrMsg("");
    const res = await fetch(`/api/tenants/${tenantSlug}/channels`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "widget_config",
        buttonLabel,
        showServices,
        quickPrompts: quickPromptsText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        allowedOrigins: allowedOriginsText
          .split(/[\n,]/)
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    });
    if (res.ok) {
      setMsg("Configuración del Widget Web guardada.");
      loadData();
    } else {
      const data = await res.json().catch(() => ({}));
      setErrMsg(data.error || "No se pudo guardar el widget.");
    }
  }

  async function saveCustomDomain(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErrMsg("");
    const res = await fetch(`/api/tenants/${tenantSlug}/channels`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "custom_domain", customDomain }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setMsg("Dominio personalizado actualizado.");
      loadData();
    } else {
      setErrMsg(data.error || "Error guardando dominio personalizado.");
    }
  }

  async function clearCustomDomain() {
    setMsg("");
    setErrMsg("");
    const res = await fetch(`/api/tenants/${tenantSlug}/channels`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "custom_domain", customDomain: "" }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setCustomDomain("");
      setMsg("Dominio personalizado eliminado.");
      loadData();
    } else {
      setErrMsg(data.error || "Error eliminando dominio personalizado.");
    }
  }

  async function saveChannel(ch: ChannelRow, newToken?: string) {
    setMsg("");
    setErrMsg("");
    const res = await fetch(`/api/tenants/${tenantSlug}/channels`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "channel",
        type: ch.type,
        name: ch.name,
        isActive: ch.isActive,
        phoneNumberId: ch.phoneNumberId,
        pageId: ch.pageId,
        webhookVerifyToken: ch.webhookVerifyToken,
        accessToken: newToken,
      }),
    });
    if (res.ok) {
      setMsg(`Canal ${ch.type} actualizado.`);
      loadData();
    } else {
      const data = await res.json().catch(() => ({}));
      setErrMsg(data.error || "Error actualizando canal.");
    }
  }

  async function saveNotifications(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErrMsg("");
    await fetch(`/api/tenants/${tenantSlug}/channels`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "notifications", ...notifRule }),
    });
    setMsg("Reglas de notificación guardadas.");
    loadData();
  }

  async function runSimulator(e: React.FormEvent) {
    e.preventDefault();
    setSimReply("Procesando...");
    const res = await fetch(`/api/tenants/${tenantSlug}/channels`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        channel: simChannel,
        senderName: simName,
        text: simText,
      }),
    });
    const data = await res.json();
    setSimReply(data.result?.replyText || "Mensaje guardado en el Inbox.");
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-app-muted">
        <Loader2 strokeWidth={1.6} className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  const waChannel = channels.find((c) => c.type === "WHATSAPP");
  const isWaConnected = Boolean(
    waChannel?.isActive && waChannel?.phoneNumberId && waChannel?.hasAccessToken
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Canales y alertas"
        subtitle="Configura tu widget web, conecta Meta (WhatsApp, Instagram y Messenger), sincroniza Google Calendar y define alertas"
      />

      <UnderlineTabs
        tabs={[
          { id: "widget", label: "Widget Web y dominio" },
          { id: "meta", label: "WhatsApp y Meta" },
          { id: "calendar", label: "Google Calendar" },
          { id: "notifications", label: "Alertas y logs", count: notifLogs.length },
        ]}
        activeTab={activeTab}
        onChange={handleTabChange}
      />

      {msg && <CalloutBanner tone="success">{msg}</CalloutBanner>}
      {errMsg && <CalloutBanner tone="danger">{errMsg}</CalloutBanner>}

      {/* Tab 1: Widget Web y dominio */}
      {activeTab === "widget" && (
        <div className="grid gap-8 pt-2 lg:grid-cols-5">
          <form
            onSubmit={saveWidgetConfig}
            className="space-y-5 rounded-2xl border border-app-border bg-white p-6 lg:col-span-3"
          >
            <h2 className="flex items-center gap-2 text-[16px] font-semibold text-app-ink">
              <Code2 strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
              <span>Widget web embebible</span>
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Texto del botón flotante</label>
                <input
                  type="text"
                  value={buttonLabel}
                  onChange={(e) => setButtonLabel(e.target.value)}
                  maxLength={40}
                  className={inputClass}
                />
              </div>
              <div className="flex items-end">
                <label className="flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl border border-app-input bg-white px-3.5 text-[13px] text-app-ink">
                  <input
                    type="checkbox"
                    checked={showServices}
                    onChange={(e) => setShowServices(e.target.checked)}
                    className="h-4 w-4 accent-brand-600"
                  />
                  <span>Mostrar tarjetas de servicios al abrir</span>
                </label>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Preguntas rápidas (una por línea)</label>
                <textarea
                  rows={4}
                  value={quickPromptsText}
                  onChange={(e) => setQuickPromptsText(e.target.value)}
                  className={textareaClass}
                />
              </div>
              <div>
                <label className={labelClass}>Orígenes permitidos (uno por línea)</label>
                <textarea
                  rows={4}
                  value={allowedOriginsText}
                  onChange={(e) => setAllowedOriginsText(e.target.value)}
                  placeholder="https://tuclinica.mx&#10;https://www.tuclinica.mx"
                  className={`${textareaClass} font-mono text-[13px]`}
                />
              </div>
            </div>

            <button type="submit" className={btnPrimary}>
              Guardar configuración del widget
            </button>

            <div className="border-t border-app-divider pt-5">
              <p className="text-[13px] text-app-secondary">
                Pega este código antes de <code className="font-mono">&lt;/body&gt;</code> en tu
                sitio web:
              </p>
              <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-app-ink p-3.5 font-mono text-[12px] text-emerald-300">
                <code className="flex-1 overflow-x-auto">{embedSnippet}</code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(embedSnippet);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  aria-label="Copiar código"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white transition-colors hover:bg-white/20"
                >
                  {copied ? (
                    <Check strokeWidth={1.75} className="h-4 w-4" />
                  ) : (
                    <Copy strokeWidth={1.75} className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* Live Preview + Custom Domain */}
          <div className="space-y-6 lg:col-span-2">
            <div className="rounded-2xl border border-app-border bg-white p-6">
              <h2 className="text-[15px] font-semibold text-app-ink">Vista previa del botón</h2>
              <div className="mt-4 flex h-36 flex-col items-end justify-end rounded-xl border border-dashed border-app-input bg-app-raised/50 p-4">
                <div
                  className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[14px] font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
                  style={{ backgroundColor: primaryColor }}
                >
                  <MessageCircle strokeWidth={1.75} className="h-4 w-4" />
                  <span>{buttonLabel || "¿Dudas o citas?"}</span>
                  <span className="h-2 w-2 rounded-full bg-emerald-300" />
                </div>
              </div>
              <p className="mt-3 text-[13px] text-app-muted">
                El color se sincroniza con el color primario en Agente y negocio.
              </p>
            </div>

            <form
              onSubmit={saveCustomDomain}
              className="space-y-4 rounded-2xl border border-app-border bg-white p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold text-app-ink">
                  <Globe strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
                  <span>Dominio personalizado</span>
                </h2>
                <StatusBadge tone="neutral">Enterprise</StatusBadge>
              </div>
              <input
                type="text"
                value={customDomain}
                onChange={(e) => setCustomDomain(e.target.value)}
                disabled={planCode !== "ENTERPRISE"}
                placeholder="chat.tuclinica.mx"
                className={`${inputClass} font-mono`}
              />
              <p className="text-[13px] text-app-muted">
                Crea un registro DNS <code className="font-mono">CNAME</code> apuntando a{" "}
                <code className="font-mono">atendik.com</code>
              </p>
              {planCode !== "ENTERPRISE" && customDomain && (
                <p className="text-[12px] text-amber-800">
                  Tu dominio personalizado está inactivo porque tu plan actual no es Enterprise.
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  disabled={planCode !== "ENTERPRISE"}
                  className={btnPrimary}
                >
                  Guardar dominio
                </button>
                {planCode !== "ENTERPRISE" && customDomain && (
                  <button
                    type="button"
                    onClick={clearCustomDomain}
                    className={btnDangerGhost}
                  >
                    Quitar dominio
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tab 2: WhatsApp y Meta */}
      {activeTab === "meta" && (
        <div className="space-y-8 pt-2">
          <CalloutBanner
            tone="info"
            title={
              <span className="inline-flex items-center gap-2">
                <span>WhatsApp Business autoservicio</span>
                {isWaConnected && <StatusBadge tone="active">Conectado</StatusBadge>}
              </span>
            }
            action={
              <button
                type="button"
                disabled={!metaEmbedded.configured || connectingWa}
                onClick={launchWhatsAppEmbeddedSignup}
                className={btnPrimary}
              >
                {connectingWa ? (
                  <>
                    <Loader2 strokeWidth={1.75} className="h-4 w-4 animate-spin" />
                    <span>Conectando</span>
                  </>
                ) : isWaConnected ? (
                  "Reconectar WhatsApp"
                ) : (
                  "Conectar WhatsApp en 1 clic"
                )}
              </button>
            }
          >
            <p>
              {isWaConnected
                ? `Canal activo (${waChannel?.name || "WhatsApp"} · ID ${waChannel?.phoneNumberId}).`
                : "Vincula tu número de WhatsApp Business en 1 clic sin copiar tokens manualmente."}
            </p>
            {!metaEmbedded.configured && (
              <p className="mt-1.5 text-[13px] text-amber-800">
                Para habilitar el botón autoservicio, configura{" "}
                <code className="font-mono font-medium">META_APP_ID</code>,{" "}
                <code className="font-mono font-medium">META_APP_SECRET</code> y{" "}
                <code className="font-mono font-medium">META_EMBEDDED_SIGNUP_CONFIG_ID</code> en
                tu servidor.
              </p>
            )}
          </CalloutBanner>

          {/* Brevo-style borderless key/value configuration block */}
          <div className="border-b border-app-divider pb-6">
            <h2 className="mb-3 text-[15px] font-semibold text-app-ink">
              Tu configuración de Webhook Meta
            </h2>
            <KeyValueList
              items={[
                {
                  label: "Webhook unificado (Tenant)",
                  value: <span className="font-mono text-[13px] text-brand-700">{webhookUrl}</span>,
                },
                {
                  label: "Webhook global",
                  value: (
                    <span className="font-mono text-[13px] text-app-ink">
                      {appUrl}/api/webhooks/meta
                    </span>
                  ),
                },
              ]}
            />
          </div>

          <div className="grid gap-8 lg:grid-cols-2">
            <div className="space-y-4">
              <h2 className="text-[16px] font-semibold text-app-ink">
                Configuración manual de canales Meta
              </h2>
              {channels
                .filter((c) => c.type !== "WEB")
                .map((ch) => (
                  <ChannelConfigCard key={ch.id} channel={ch} onSave={saveChannel} />
                ))}
            </div>

            <form
              onSubmit={runSimulator}
              className="h-fit space-y-4 rounded-2xl border border-app-border bg-white p-6"
            >
              <h2 className="flex items-center gap-2 text-[16px] font-semibold text-app-ink">
                <Send strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
                <span>Simulador de WhatsApp, IG y Messenger</span>
              </h2>
              <p className="text-[13px] text-app-secondary">
                Prueba el flujo omnicanal e inbox sin necesitar todavía una cuenta verificada de Meta
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Canal</label>
                  <select
                    value={simChannel}
                    onChange={(e) => setSimChannel(e.target.value as typeof simChannel)}
                    className={inputClass}
                  >
                    <option value="WHATSAPP">WhatsApp</option>
                    <option value="INSTAGRAM">Instagram DM</option>
                    <option value="MESSENGER">Messenger</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Nombre del cliente</label>
                  <input
                    type="text"
                    value={simName}
                    onChange={(e) => setSimName(e.target.value)}
                    placeholder="Nombre cliente"
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Mensaje entrante</label>
                <input
                  type="text"
                  value={simText}
                  onChange={(e) => setSimText(e.target.value)}
                  className={inputClass}
                />
              </div>
              <button type="submit" className={btnPrimary}>
                Simular mensaje entrante
              </button>
              {simReply && (
                <div className="whitespace-pre-wrap rounded-xl border border-app-border bg-app-raised/50 p-4 text-[13px] text-app-ink">
                  <div className="font-semibold text-app-secondary">Respuesta del agente</div>
                  <div className="mt-1.5 leading-relaxed">{simReply}</div>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Tab 3: Google Calendar */}
      {activeTab === "calendar" && (
        <div className="max-w-2xl space-y-6 pt-2">
          <div className="rounded-2xl border border-app-border bg-white p-6">
            <h2 className="flex items-center gap-2 text-[16px] font-semibold text-app-ink">
              <Calendar strokeWidth={1.75} className="h-5 w-5 text-brand-600" />
              <span>Sincronización Google Calendar</span>
            </h2>
            <p className="mt-1.5 text-[14px] leading-relaxed text-app-secondary">
              Lee eventos ocupados en tiempo real y crea, actualiza o cancela citas automáticamente
              cuando tus pacientes agendan por chat.
            </p>

            <div className="mt-5">
              {googleCal.connected ? (
                <CalloutBanner
                  tone="success"
                  title="Cuenta conectada"
                  action={
                    <button
                      type="button"
                      onClick={async () => {
                        setMsg("");
                        setErrMsg("");
                        const res = await fetch(`/api/tenants/${tenantSlug}/channels`, {
                          method: "PUT",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ kind: "disconnect_google" }),
                        });
                        if (res.ok) {
                          setMsg("Google Calendar desconectado y acceso revocado.");
                          loadData();
                        } else {
                          const data = await res.json().catch(() => ({}));
                          setErrMsg(data.error || "No se pudo desconectar Google Calendar.");
                        }
                      }}
                      className={btnDangerGhost}
                    >
                      Desconectar
                    </button>
                  }
                >
                  Sincronizando con{" "}
                  <span className="font-medium text-app-ink">
                    {googleCal.googleEmail || "Google Calendar"}
                  </span>
                </CalloutBanner>
              ) : (
                <div className="space-y-3">
                  <a
                    href={`/api/integrations/google/authorize?tenantSlug=${tenantSlug}`}
                    className={googleConfigured ? btnPrimary : `${btnSecondary} pointer-events-none opacity-50`}
                  >
                    Conectar Google Calendar (OAuth2)
                  </a>
                  {!googleConfigured && (
                    <CalloutBanner tone="warning" title="Faltan credenciales OAuth en el servidor">
                      Configura <code className="font-mono">GOOGLE_CLIENT_ID</code> y{" "}
                      <code className="font-mono">GOOGLE_CLIENT_SECRET</code> en{" "}
                      <code className="font-mono">.env</code> para activar OAuth.
                    </CalloutBanner>
                  )}
                </div>
              )}
            </div>

            <div className="mt-5 rounded-xl border border-app-divider bg-app-raised/50 p-4 text-[13px] leading-relaxed text-app-secondary">
              <div className="font-medium text-app-ink">Permisos solicitados y uso de datos</div>
              <p className="mt-1">
                Atendik solicita acceso únicamente a tu calendario principal para consultar horarios
                ocupados y crear, reprogramar o cancelar citas agendadas, además de tu correo de
                Google para mostrar la cuenta vinculada. Consulta nuestra{" "}
                <Link href="/privacy" className="font-medium text-brand-700 underline underline-offset-2">
                  Política de privacidad y Uso Limitado de Google
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Alertas y logs */}
      {activeTab === "notifications" && (
        <div className="grid gap-8 pt-2 lg:grid-cols-12">
          <form
            onSubmit={saveNotifications}
            className="h-fit space-y-5 rounded-2xl border border-app-border bg-white p-6 lg:col-span-5"
          >
            <h2 className="flex items-center gap-2 text-[16px] font-semibold text-app-ink">
              <Bell strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
              <span>Alertas y recordatorios</span>
            </h2>
            <div className="space-y-3">
              {[
                { key: "notifyOnBooking", label: "Notificar al agendar nueva cita" },
                { key: "notifyOnCancellation", label: "Notificar cancelaciones" },
                { key: "notifyOnHandoff", label: "Notificar cuando la IA solicite ayuda humana" },
                {
                  key: "sendAppointmentReminders",
                  label: "Enviar recordatorios automáticos de citas",
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex cursor-pointer items-center gap-3 text-[14px] text-app-ink"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(notifRule[item.key as keyof NotifRule])}
                    onChange={(e) =>
                      setNotifRule({ ...notifRule, [item.key]: e.target.checked })
                    }
                    className="h-4 w-4 accent-brand-600"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
            <div>
              <label className={labelClass}>Correos destinatarios (separados por coma)</label>
              <input
                type="text"
                value={notifRule.emailRecipients}
                onChange={(e) => setNotifRule({ ...notifRule, emailRecipients: e.target.value })}
                placeholder="recepcion@clinica.mx, admin@clinica.mx"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>WhatsApp destinatarios (separados por coma)</label>
              <input
                type="text"
                value={notifRule.whatsappRecipients}
                onChange={(e) =>
                  setNotifRule({ ...notifRule, whatsappRecipients: e.target.value })
                }
                placeholder="+525512345678"
                className={inputClass}
              />
            </div>
            <button type="submit" className={btnPrimary}>
              Guardar reglas de notificación
            </button>
          </form>

          <div className="lg:col-span-7">
            <h2 className="mb-3 text-[16px] font-semibold text-app-ink">
              Historial de notificaciones
            </h2>
            <TableShell>
              <table className="w-full text-left text-[14px]">
                <thead className="border-b border-app-divider bg-white text-[13px] font-semibold text-app-secondary">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Canal y tipo</th>
                    <th className="px-5 py-3.5 font-semibold">Destinatario</th>
                    <th className="px-5 py-3.5 font-semibold">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-app-divider">
                  {notifLogs.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-5 py-10 text-center text-[14px] text-app-muted">
                        No se han disparado notificaciones todavía
                      </td>
                    </tr>
                  ) : (
                    notifLogs.map((l) => (
                      <tr key={l.id} className="hover:bg-app-raised/50">
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-app-ink">
                            {formatNotificationChannel(l.channel)} ·{" "}
                            {formatNotificationType(l.type)}
                          </div>
                          {l.subject && (
                            <div className="mt-0.5 truncate text-[12px] text-app-muted">
                              {l.subject}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-[13px] text-app-secondary">
                          {l.recipient}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge tone={getNotificationStatusTone(l.status)}>
                            {formatNotificationStatus(l.status)}
                          </StatusBadge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </TableShell>
          </div>
        </div>
      )}
    </div>
  );
}

function ChannelConfigCard({
  channel,
  onSave,
}: {
  channel: ChannelRow;
  onSave: (ch: ChannelRow, newToken?: string) => Promise<void>;
}) {
  const [state, setState] = useState(channel);
  const [token, setToken] = useState("");

  return (
    <div className="space-y-3.5 rounded-2xl border border-app-border bg-white p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[14px] font-semibold text-app-ink">{state.type}</span>
          <StatusBadge tone={state.isActive ? "active" : "neutral"}>
            {state.isActive ? "Activo" : "Inactivo"}
          </StatusBadge>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-app-secondary">
          <input
            type="checkbox"
            checked={state.isActive}
            onChange={(e) => setState({ ...state, isActive: e.target.checked })}
            className="h-4 w-4 accent-brand-600"
          />
          <span>Habilitado</span>
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          type="text"
          placeholder={state.type === "WHATSAPP" ? "Phone Number ID" : "Page / IG Account ID"}
          value={state.type === "WHATSAPP" ? state.phoneNumberId : state.pageId}
          onChange={(e) =>
            setState(
              state.type === "WHATSAPP"
                ? { ...state, phoneNumberId: e.target.value }
                : { ...state, pageId: e.target.value }
            )
          }
          className={`${inputClass} font-mono text-[13px]`}
        />
        <input
          type="text"
          placeholder="Webhook Verify Token"
          value={state.webhookVerifyToken}
          onChange={(e) => setState({ ...state, webhookVerifyToken: e.target.value })}
          className={`${inputClass} font-mono text-[13px]`}
        />
      </div>
      <input
        type="password"
        placeholder={
          state.hasAccessToken
            ? `Token guardado (${state.accessTokenMasked})`
            : "Meta Permanent Access Token"
        }
        value={token}
        onChange={(e) => setToken(e.target.value)}
        className={`${inputClass} font-mono text-[13px]`}
      />
      <button
        type="button"
        onClick={() => {
          onSave(state, token || undefined);
          setToken("");
        }}
        className={btnSoft}
      >
        Guardar {state.type}
      </button>
    </div>
  );
}
