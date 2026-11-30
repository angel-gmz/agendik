"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import {
  Code2,
  Calendar,
  Bell,
  Send,
  Copy,
  Check,
  MessageCircle,
  Loader2,
  Globe,
  CheckCircle2,
} from "lucide-react";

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
  const [channels, setChannels] = useState<ChannelRow[]>([]);
  const [primaryColor, setPrimaryColor] = useState("#4f46e5");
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
        if (Array.isArray(webCh.widgetConfigJson.quickPrompts) && webCh.widgetConfigJson.quickPrompts.length > 0) {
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

  // Listen to Meta WA_EMBEDDED_SIGNUP postMessage to capture waba_id & phone_number_id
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
        <Loader2 strokeWidth={1.5} className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-medium tracking-[-0.015em] text-app-ink">
          Canales y alertas
        </h1>
        <p className="mt-1 text-sm text-app-secondary">
          Configura tu widget web, conecta Meta (WhatsApp, Instagram y Messenger), sincroniza Google
          Calendar y define alertas
        </p>
      </div>

      {msg && (
        <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900">
          {msg}
        </div>
      )}
      {errMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errMsg}
        </div>
      )}

      {/* Widget Web Configurator & Embed */}
      <div className="grid gap-6 lg:grid-cols-5">
        <form
          onSubmit={saveWidgetConfig}
          className="space-y-4 rounded-xl border border-app-border bg-app-card p-6 lg:col-span-3"
        >
          <h2 className="flex items-center gap-2 text-base font-medium text-app-ink">
            <Code2 strokeWidth={1.5} className="h-4 w-4 text-app-muted" />
            <span>Widget web embebible</span>
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-app-secondary">
                Texto del botón flotante
              </label>
              <input
                type="text"
                value={buttonLabel}
                onChange={(e) => setButtonLabel(e.target.value)}
                maxLength={40}
                className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
              />
            </div>
            <div className="flex items-end">
              <label className="flex h-9 w-full items-center gap-2 rounded-lg border border-app-border bg-app-bg px-3 text-xs text-app-ink">
                <input
                  type="checkbox"
                  checked={showServices}
                  onChange={(e) => setShowServices(e.target.checked)}
                  className="accent-brand-600"
                />
                <span>Mostrar tarjetas de servicios al abrir</span>
              </label>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-app-secondary">
                Preguntas rápidas (una por línea)
              </label>
              <textarea
                rows={4}
                value={quickPromptsText}
                onChange={(e) => setQuickPromptsText(e.target.value)}
                className="w-full rounded-lg border border-app-border bg-white px-3 py-2 text-xs text-app-ink focus:border-brand-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-app-secondary">
                Orígenes permitidos (opcional, uno por línea)
              </label>
              <textarea
                rows={4}
                value={allowedOriginsText}
                onChange={(e) => setAllowedOriginsText(e.target.value)}
                placeholder="https://tuclinica.mx&#10;https://www.tuclinica.mx"
                className="w-full rounded-lg border border-app-border bg-white px-3 py-2 font-mono text-xs text-app-ink focus:border-brand-600 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="h-9 rounded-lg bg-brand-600 px-4 text-xs font-medium text-white transition-colors duration-150 ease-unslop hover:bg-brand-700"
          >
            Guardar configuración del widget
          </button>

          <div className="pt-2">
            <p className="text-xs text-app-muted">
              Pega este código antes de <code className="font-mono">&lt;/body&gt;</code> en tu sitio
              web:
            </p>
            <div className="mt-2 flex items-center gap-2 rounded-lg bg-neutral-900 p-3 font-mono text-xs text-emerald-300">
              <code className="flex-1 overflow-x-auto">{embedSnippet}</code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(embedSnippet);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                aria-label="Copiar código"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white/10 text-white transition-colors duration-150 ease-unslop hover:bg-white/20"
              >
                {copied ? (
                  <Check strokeWidth={1.5} className="h-4 w-4" />
                ) : (
                  <Copy strokeWidth={1.5} className="h-4 w-4" />
                )}
              </button>
            </div>
            <div className="mt-2.5 text-xs text-app-secondary">
              Webhook unificado Meta:{" "}
              <span className="font-mono font-medium text-brand-700">{webhookUrl}</span>
            </div>
          </div>
        </form>

        {/* Live Widget Preview + Custom Domain */}
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-xl border border-app-border bg-app-card p-6">
            <h2 className="text-sm font-medium text-app-ink">Vista previa del botón</h2>
            <div className="mt-4 flex h-36 flex-col items-end justify-end rounded-lg border border-dashed border-neutral-300 bg-app-bg p-4">
              <div
                className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
                style={{ backgroundColor: primaryColor }}
              >
                <MessageCircle strokeWidth={1.5} className="h-4 w-4" />
                <span>{buttonLabel || "¿Dudas o citas?"}</span>
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
              </div>
            </div>
            <p className="mt-2.5 text-xs text-app-muted">
              El color se sincroniza con el color primario en Agente y negocio
            </p>
          </div>

          <form
            onSubmit={saveCustomDomain}
            className="space-y-3 rounded-xl border border-app-border bg-app-card p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-medium text-app-ink">
                <Globe strokeWidth={1.5} className="h-4 w-4 text-app-muted" />
                <span>Dominio personalizado</span>
              </h2>
              <span className="rounded-md border border-app-border bg-app-raised px-2 py-0.5 font-mono text-[11px] text-app-secondary">
                Enterprise
              </span>
            </div>
            <input
              type="text"
              value={customDomain}
              onChange={(e) => setCustomDomain(e.target.value)}
              disabled={planCode !== "ENTERPRISE"}
              placeholder="chat.tuclinica.mx"
              className="h-9 w-full rounded-lg border border-app-border bg-white px-3 font-mono text-sm text-app-ink focus:border-brand-600 focus:outline-none disabled:bg-app-raised"
            />
            <p className="text-xs text-app-muted">
              Crea un registro DNS <code className="font-mono">CNAME</code> apuntando a{" "}
              <code className="font-mono">atendik.com</code>
            </p>
            <button
              type="submit"
              disabled={planCode !== "ENTERPRISE"}
              className="h-9 rounded-lg bg-neutral-900 px-4 text-xs font-medium text-white transition-colors duration-150 ease-unslop hover:bg-neutral-800 disabled:opacity-50"
            >
              Guardar dominio
            </button>
          </form>
        </div>
      </div>

      {/* Meta Channels + Simulator */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-xl border border-app-border bg-app-card p-6">
          <h2 className="flex items-center gap-2 text-base font-medium text-app-ink">
            <MessageCircle strokeWidth={1.5} className="h-4 w-4 text-app-muted" />
            <span>Conectores Meta (WhatsApp, IG y Messenger)</span>
          </h2>

          {/* 1-Click WhatsApp Embedded Signup Card */}
          {(() => {
            const waChannel = channels.find((c) => c.type === "WHATSAPP");
            const isWaConnected = Boolean(
              waChannel?.isActive && waChannel?.phoneNumberId && waChannel?.hasAccessToken
            );
            return (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-medium text-emerald-950">
                      <span>WhatsApp Business autoservicio</span>
                      {isWaConnected && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2 py-0.5 font-mono text-[11px] text-white">
                          <CheckCircle2 strokeWidth={1.5} className="h-3 w-3" />
                          <span>Conectado</span>
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-emerald-900">
                      {isWaConnected
                        ? `Canal activo (${waChannel?.name || "WhatsApp"} · ID ${waChannel?.phoneNumberId}).`
                        : "Vincula tu número de WhatsApp Business en 1 clic sin copiar tokens manualmente."}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!metaEmbedded.configured || connectingWa}
                    onClick={launchWhatsAppEmbeddedSignup}
                    className="inline-flex h-9 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-xs font-medium text-white transition-colors duration-150 ease-unslop hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-neutral-400"
                  >
                    {connectingWa ? (
                      <>
                        <Loader2 strokeWidth={1.5} className="h-3.5 w-3.5 animate-spin" />
                        <span>Conectando</span>
                      </>
                    ) : isWaConnected ? (
                      "Reconectar WhatsApp"
                    ) : (
                      "Conectar WhatsApp en 1 clic"
                    )}
                  </button>
                </div>
                {!metaEmbedded.configured && (
                  <p className="mt-2.5 text-xs text-amber-800">
                    Para habilitar el botón autoservicio, configura{" "}
                    <code className="font-mono font-medium">META_APP_ID</code>,{" "}
                    <code className="font-mono font-medium">META_APP_SECRET</code> y{" "}
                    <code className="font-mono font-medium">META_EMBEDDED_SIGNUP_CONFIG_ID</code>{" "}
                    en tu servidor (webhook global:{" "}
                    <code className="font-mono">{appUrl}/api/webhooks/meta</code>).
                  </p>
                )}
              </div>
            );
          })()}

          {channels
            .filter((c) => c.type !== "WEB")
            .map((ch) => (
              <ChannelConfigCard key={ch.id} channel={ch} onSave={saveChannel} />
            ))}
        </div>

        <div className="space-y-6">
          {/* Omnichannel Webhook Simulator */}
          <form
            onSubmit={runSimulator}
            className="space-y-3 rounded-xl border border-app-border bg-app-card p-6"
          >
            <h2 className="flex items-center gap-2 text-base font-medium text-app-ink">
              <Send strokeWidth={1.5} className="h-4 w-4 text-app-muted" />
              <span>Simulador de WhatsApp, IG y Messenger</span>
            </h2>
            <p className="text-xs text-app-secondary">
              Prueba el flujo omnicanal e inbox sin necesitar todavía una cuenta verificada de Meta
            </p>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={simChannel}
                onChange={(e) => setSimChannel(e.target.value as typeof simChannel)}
                className="h-9 rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
              >
                <option value="WHATSAPP">WhatsApp</option>
                <option value="INSTAGRAM">Instagram DM</option>
                <option value="MESSENGER">Messenger</option>
              </select>
              <input
                type="text"
                value={simName}
                onChange={(e) => setSimName(e.target.value)}
                placeholder="Nombre cliente"
                className="h-9 rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
              />
            </div>
            <input
              type="text"
              value={simText}
              onChange={(e) => setSimText(e.target.value)}
              className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            />
            <button
              type="submit"
              className="h-9 rounded-lg bg-brand-600 px-4 text-xs font-medium text-white transition-colors duration-150 ease-unslop hover:bg-brand-700"
            >
              Simular mensaje entrante
            </button>
            {simReply && (
              <div className="whitespace-pre-wrap rounded-lg border border-app-border bg-app-bg p-3 text-xs text-app-ink">
                <div className="font-medium text-app-muted">Respuesta del agente</div>
                <div className="mt-1">{simReply}</div>
              </div>
            )}
          </form>

          {/* Google Calendar */}
          <div className="rounded-xl border border-app-border bg-app-card p-6">
            <h2 className="flex items-center gap-2 text-base font-medium text-app-ink">
              <Calendar strokeWidth={1.5} className="h-4 w-4 text-app-muted" />
              <span>Sincronización Google Calendar</span>
            </h2>
            <p className="mt-1 text-xs text-app-secondary">
              Lee eventos ocupados en tiempo real y crea, actualiza o cancela citas automáticamente
            </p>
            <div className="mt-4">
              {googleCal.connected ? (
                <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs">
                  <span className="font-medium text-emerald-900">
                    Conectado: <span className="font-mono">{googleCal.googleEmail || "Google Calendar"}</span>
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/tenants/${tenantSlug}/channels`, {
                        method: "PUT",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ kind: "disconnect_google" }),
                      });
                      loadData();
                    }}
                    className="font-medium text-red-700 hover:underline"
                  >
                    Desconectar
                  </button>
                </div>
              ) : (
                <a
                  href={`/api/integrations/google/authorize?tenantSlug=${tenantSlug}`}
                  className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-medium text-white transition-colors duration-150 ease-unslop ${
                    googleConfigured
                      ? "bg-brand-600 hover:bg-brand-700"
                      : "bg-neutral-400"
                  }`}
                >
                  Conectar Google Calendar (OAuth2)
                </a>
              )}
              {!googleConfigured && !googleCal.connected && (
                <p className="mt-2 text-xs text-amber-800">
                  Configura <code className="font-mono">GOOGLE_CLIENT_ID</code> y{" "}
                  <code className="font-mono">GOOGLE_CLIENT_SECRET</code> en{" "}
                  <code className="font-mono">.env</code> para activar OAuth.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Notifications & Logs */}
      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={saveNotifications}
          className="space-y-4 rounded-xl border border-app-border bg-app-card p-6"
        >
          <h2 className="flex items-center gap-2 text-base font-medium text-app-ink">
            <Bell strokeWidth={1.5} className="h-4 w-4 text-app-muted" />
            <span>Alertas y recordatorios</span>
          </h2>
          <div className="space-y-2.5">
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
                className="flex items-center gap-2.5 text-xs text-app-ink"
              >
                <input
                  type="checkbox"
                  checked={Boolean(notifRule[item.key as keyof NotifRule])}
                  onChange={(e) =>
                    setNotifRule({ ...notifRule, [item.key]: e.target.checked })
                  }
                  className="accent-brand-600"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-app-secondary">
              Correos destinatarios (separados por coma)
            </label>
            <input
              type="text"
              value={notifRule.emailRecipients}
              onChange={(e) => setNotifRule({ ...notifRule, emailRecipients: e.target.value })}
              placeholder="recepcion@clinica.mx, admin@clinica.mx"
              className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-app-secondary">
              WhatsApp destinatarios (separados por coma)
            </label>
            <input
              type="text"
              value={notifRule.whatsappRecipients}
              onChange={(e) => setNotifRule({ ...notifRule, whatsappRecipients: e.target.value })}
              placeholder="+525512345678"
              className="h-9 w-full rounded-lg border border-app-border bg-white px-3 font-mono text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="h-9 rounded-lg bg-brand-600 px-4 text-xs font-medium text-white transition-colors duration-150 ease-unslop hover:bg-brand-700"
          >
            Guardar reglas de notificación
          </button>
        </form>

        <div className="rounded-xl border border-app-border bg-app-card p-6">
          <h2 className="mb-4 text-base font-medium text-app-ink">Historial de notificaciones</h2>
          {notifLogs.length === 0 ? (
            <p className="text-xs text-app-muted">No se han disparado notificaciones</p>
          ) : (
            <div className="max-h-72 divide-y divide-app-border overflow-y-auto">
              {notifLogs.map((l) => (
                <div key={l.id} className="py-2.5 text-xs first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-app-ink">
                      [{l.channel}] {l.type} → {l.recipient}
                    </span>
                    <span className="rounded-md border border-app-border bg-app-bg px-2 py-0.5 font-mono text-[11px] text-app-secondary">
                      {l.status}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-app-muted">{l.subject}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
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
    <div className="space-y-3 rounded-lg border border-app-border bg-app-bg p-4">
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs font-medium text-app-ink">{state.type}</span>
        <label className="flex items-center gap-1.5 text-xs text-app-secondary">
          <input
            type="checkbox"
            checked={state.isActive}
            onChange={(e) => setState({ ...state, isActive: e.target.checked })}
            className="accent-brand-600"
          />
          <span>Activo</span>
        </label>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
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
          className="h-8 rounded-lg border border-app-border bg-white px-2.5 font-mono text-xs text-app-ink focus:border-brand-600 focus:outline-none"
        />
        <input
          type="text"
          placeholder="Webhook Verify Token"
          value={state.webhookVerifyToken}
          onChange={(e) => setState({ ...state, webhookVerifyToken: e.target.value })}
          className="h-8 rounded-lg border border-app-border bg-white px-2.5 font-mono text-xs text-app-ink focus:border-brand-600 focus:outline-none"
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
        className="h-8 w-full rounded-lg border border-app-border bg-white px-2.5 font-mono text-xs text-app-ink focus:border-brand-600 focus:outline-none"
      />
      <button
        type="button"
        onClick={() => {
          onSave(state, token || undefined);
          setToken("");
        }}
        className="h-8 rounded-lg bg-neutral-900 px-3 text-xs font-medium text-white transition-colors duration-150 ease-unslop hover:bg-neutral-800"
      >
        Guardar {state.type}
      </button>
    </div>
  );
}
