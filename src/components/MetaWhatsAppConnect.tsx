"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Clock, Loader2, MessageCircle, X } from "lucide-react";
import {
  CalloutBanner,
  StatusBadge,
  btnPrimary,
  btnSecondary,
} from "@/components/ui/brevo";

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

export interface MetaEmbeddedConfig {
  configured: boolean;
  appId: string;
  configId: string;
}

interface MetaWhatsAppConnectProps {
  tenantSlug: string;
  metaEmbedded: MetaEmbeddedConfig;
  isConnected: boolean;
  connectedLabel?: string;
  onConnected?: (message: string) => void | Promise<void>;
  variant?: "card" | "compact";
}

const PREFLIGHT_ITEMS = [
  {
    id: "fb_admin",
    label: "Tengo acceso a mi cuenta de Facebook como administrador del negocio.",
  },
  {
    id: "phone_ready",
    label:
      "Tengo a la mano el número de teléfono para recibir un código por SMS o llamada ahora mismo.",
  },
  {
    id: "no_mobile_app",
    label:
      "Entiendo que este número no puede estar activo en la app móvil de WhatsApp (si ya lo uso ahí, debo eliminar esa cuenta primero o usar un número dedicado).",
  },
] as const;

export function MetaWhatsAppConnect({
  tenantSlug,
  metaEmbedded,
  isConnected,
  connectedLabel,
  onConnected,
  variant = "card",
}: MetaWhatsAppConnectProps) {
  const [connecting, setConnecting] = useState(false);
  const [preflightOpen, setPreflightOpen] = useState(false);
  const [checks, setChecks] = useState<Record<string, boolean>>({
    fb_admin: false,
    phone_ready: false,
    no_mobile_app: false,
  });
  const [errMsg, setErrMsg] = useState("");
  const [errHint, setErrHint] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const embeddedSessionRef = useRef<{ wabaId?: string; phoneNumberId?: string }>({});
  const fbInitializedRef = useRef(false);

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

  function openPreflight() {
    if (!metaEmbedded.configured || connecting) return;
    setErrMsg("");
    setErrHint("");
    setSuccessMsg("");
    setChecks({ fb_admin: false, phone_ready: false, no_mobile_app: false });
    setPreflightOpen(true);
  }

  async function launchWhatsAppEmbeddedSignup() {
    if (!metaEmbedded.configured) return;
    setPreflightOpen(false);
    setErrMsg("");
    setErrHint("");
    setSuccessMsg("");
    setConnecting(true);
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
            setConnecting(false);
            setErrMsg("Conexión cancelada o no autorizada en Meta.");
            setErrHint(
              "Verifica que tu navegador no haya bloqueado la ventana emergente de Facebook y que hayas completado los permisos solicitados."
            );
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
                const rawError = json.error || "No se pudo completar la conexión de WhatsApp.";
                setErrMsg(rawError);
                setErrHint(
                  "Confirma que completaste la verificación por SMS o llamada en Meta y que el número no esté registrado actualmente en la app móvil de WhatsApp."
                );
              } else {
                const okMessage = json.message || "WhatsApp Business conectado y activo.";
                setSuccessMsg(okMessage);
                await onConnected?.(okMessage);
              }
            })
            .catch(() => {
              setErrMsg("Error de red al guardar la conexión de WhatsApp.");
              setErrHint("Revisa tu conexión a internet e intenta nuevamente.");
            })
            .finally(() => {
              setConnecting(false);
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
      setConnecting(false);
      setErrMsg(err instanceof Error ? err.message : "Error abriendo el popup de Meta.");
      setErrHint(
        "Si usas bloqueador de anuncios o popups, desactívalo temporalmente para esta página e intenta de nuevo."
      );
    }
  }

  const allChecked = PREFLIGHT_ITEMS.every((item) => checks[item.id]);

  const actionButton = (
    <button
      type="button"
      disabled={!metaEmbedded.configured || connecting}
      onClick={openPreflight}
      className={btnPrimary}
    >
      {connecting ? (
        <>
          <Loader2 strokeWidth={1.75} className="h-4 w-4 animate-spin" />
          <span>Conectando</span>
        </>
      ) : isConnected ? (
        "Reconectar WhatsApp"
      ) : (
        "Conectar WhatsApp en 1 clic"
      )}
    </button>
  );

  return (
    <div className="space-y-3">
      {variant === "compact" ? (
        <div className="rounded-2xl border border-app-border bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <MessageCircle strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
                <span className="text-[15px] font-semibold text-app-ink">
                  WhatsApp Business (1 clic)
                </span>
                {isConnected ? (
                  <StatusBadge tone="active" dot>
                    Conectado
                  </StatusBadge>
                ) : (
                  <StatusBadge tone="neutral">Opcional</StatusBadge>
                )}
              </div>
              <p className="mt-1 text-[13px] leading-relaxed text-app-secondary">
                {isConnected
                  ? connectedLabel || "Canal WhatsApp Business conectado y activo."
                  : "Conecta tu número oficial sin copiar tokens. Toma ~2 minutos con tu cuenta de Facebook."}
              </p>
              {!metaEmbedded.configured && (
                <p className="mt-1.5 text-[12px] text-amber-800">
                  El servidor aún no tiene configuradas las variables{" "}
                  <code className="font-mono">META_APP_ID</code>,{" "}
                  <code className="font-mono">META_APP_SECRET</code> y{" "}
                  <code className="font-mono">META_EMBEDDED_SIGNUP_CONFIG_ID</code>.
                </p>
              )}
            </div>
            <div className="shrink-0">{actionButton}</div>
          </div>
        </div>
      ) : (
        <CalloutBanner
          tone="info"
          title={
            <span className="inline-flex items-center gap-2">
              <span>WhatsApp Business autoservicio</span>
              {isConnected && <StatusBadge tone="active">Conectado</StatusBadge>}
            </span>
          }
          action={actionButton}
        >
          <p>
            {isConnected
              ? connectedLabel || "Canal WhatsApp Business conectado y activo."
              : "Vincula tu número de WhatsApp Business en 1 clic sin copiar tokens manualmente."}
          </p>
          {!metaEmbedded.configured && (
            <p className="mt-1.5 text-[13px] text-amber-800">
              Para habilitar el botón autoservicio, configura{" "}
              <code className="font-mono font-medium">META_APP_ID</code>,{" "}
              <code className="font-mono font-medium">META_APP_SECRET</code> y{" "}
              <code className="font-mono font-medium">META_EMBEDDED_SIGNUP_CONFIG_ID</code> en tu
              servidor.
            </p>
          )}
        </CalloutBanner>
      )}

      {successMsg && <CalloutBanner tone="success">{successMsg}</CalloutBanner>}

      {errMsg && (
        <CalloutBanner tone="danger" title={errMsg}>
          {errHint && <p>{errHint}</p>}
        </CalloutBanner>
      )}

      {/* Pre-flight Modal */}
      {preflightOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="meta-preflight-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
        >
          <div className="w-full max-w-lg rounded-2xl border border-app-border bg-white p-6 shadow-[0_20px_60px_rgba(0,0,0,0.18)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-[12px] font-medium text-brand-700">
                  <Clock strokeWidth={1.75} className="h-3.5 w-3.5" />
                  <span>~2 minutos · Se abrirá una ventana emergente de Meta</span>
                </div>
                <h3
                  id="meta-preflight-title"
                  className="mt-3 text-[18px] font-semibold text-app-ink"
                >
                  Antes de conectar WhatsApp Business
                </h3>
                <p className="mt-1 text-[13px] text-app-secondary">
                  Confirma estos 3 puntos para evitar que Meta interrumpa la conexión a mitad del
                  proceso:
                </p>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setPreflightOpen(false)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-app-muted transition-colors hover:bg-app-raised hover:text-app-ink"
              >
                <X strokeWidth={1.75} className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-2.5">
              {PREFLIGHT_ITEMS.map((item) => {
                const checked = Boolean(checks[item.id]);
                return (
                  <label
                    key={item.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-[13px] leading-relaxed transition-colors ${
                      checked
                        ? "border-brand-300 bg-brand-50/60 text-app-ink"
                        : "border-app-border bg-white text-app-secondary hover:bg-app-raised/50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setChecks((prev) => ({ ...prev, [item.id]: e.target.checked }))
                      }
                      className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
                    />
                    <span>{item.label}</span>
                  </label>
                );
              })}
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-app-raised/70 px-3.5 py-3 text-[12px] leading-relaxed text-app-secondary">
              <AlertCircle strokeWidth={1.75} className="mt-0.5 h-4 w-4 shrink-0 text-app-muted" />
              <span>
                <strong className="font-medium text-app-ink">Nota para producción:</strong> Si más
                adelante deseas enviar recordatorios automáticos fuera de la ventana de 24 horas,
                recuerda agregar un método de pago en Meta Business Suite.
              </span>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPreflightOpen(false)}
                className={btnSecondary}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!allChecked}
                onClick={launchWhatsAppEmbeddedSignup}
                className={btnPrimary}
              >
                <CheckCircle2 strokeWidth={1.75} className="h-4 w-4" />
                <span>Continuar a Meta</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
