"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { KeyRound, Loader2, Save } from "lucide-react";
import {
  CalloutBanner,
  PageHeader,
  UnderlineTabs,
  btnDangerGhost,
  btnPrimary,
  inputClass,
  labelClass,
  textareaClass,
} from "@/components/ui/brevo";
import {
  EMAIL_HTML_PATTERN,
  HEX_COLOR_HTML_PATTERN,
  PHONE_HTML_PATTERN,
  getBusinessFieldErrors,
} from "@/lib/validation";

export default function AgentConfigPage() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const resolvedTab: "behavior" | "business" | "model" =
    tabParam === "business" || tabParam === "model" ? tabParam : "behavior";
  const [activeTab, setActiveTab] = useState<"behavior" | "business" | "model">(resolvedTab);

  useEffect(() => {
    setActiveTab(resolvedTab);
  }, [resolvedTab]);

  function handleTabChange(nextTab: "behavior" | "business" | "model") {
    setActiveTab(nextTab);
    router.replace(`/dashboard/${tenantSlug}/agent?tab=${nextTab}`, { scroll: false });
  }
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [isError, setIsError] = useState(false);

  const [tenant, setTenant] = useState({
    name: "",
    description: "",
    timezone: "America/Mexico_City",
    email: "",
    phone: "",
    website: "",
    address: "",
    primaryColor: "#1d734c",
    allowByok: false,
  });

  const [agent, setAgent] = useState({
    agentName: "",
    systemPrompt: "",
    tone: "",
    greetingMessage: "",
    handoffMessage: "",
    offlineHandoffMessage: "",
    provider: "OPENAI",
    model: "gpt-4o-mini",
    temperature: 0.3,
    isActive: true,
    autoEscalateOnUnknown: true,
    hasByokKey: false,
    byokKeyMasked: "",
  });

  const [newByokKey, setNewByokKey] = useState("");
  const [runtime, setRuntime] = useState({
    hasPlatformOpenAi: false,
    hasPlatformGoogle: false,
    managedProvider: "OPENAI",
    managedModel: "gpt-4o-mini",
    canSelectModel: false,
  });

  const loadConfig = useCallback(async () => {
    const r = await fetch(`/api/tenants/${tenantSlug}/agent`);
    if (r.status === 401) {
      window.location.replace("/login");
      return;
    }
    const data = await r.json();
    if (data.tenant) setTenant(data.tenant);
    if (data.agentConfig) setAgent(data.agentConfig);
    if (data.runtimeStatus) setRuntime(data.runtimeStatus);
    setLoading(false);
  }, [tenantSlug]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  async function handleClearByok() {
    setSaving(true);
    setMsg("");
    setIsError(false);
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/agent`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentConfig: {
            ...agent,
            clearByokKey: true,
          },
        }),
      });
      if (res.ok) {
        setNewByokKey("");
        await loadConfig();
        setMsg("Clave propia eliminada. Tu agente ahora usa el motor administrado por Atendik.");
      } else {
        const d = await res.json().catch(() => ({}));
        setIsError(true);
        setMsg(d.error || "No se pudo quitar la clave propia");
      }
    } finally {
      setSaving(false);
    }
  }

  const businessErrors = getBusinessFieldErrors({
    name: tenant.name,
    email: tenant.email,
    phone: tenant.phone,
    timezone: tenant.timezone,
    primaryColor: tenant.primaryColor,
  });
  const hasBusinessErrors = Boolean(
    businessErrors.name ||
      businessErrors.email ||
      businessErrors.phone ||
      businessErrors.timezone ||
      businessErrors.primaryColor
  );

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setIsError(false);

    if (hasBusinessErrors) {
      const firstError =
        businessErrors.name ||
        businessErrors.email ||
        businessErrors.phone ||
        businessErrors.timezone ||
        businessErrors.primaryColor ||
        "Revisa los datos del consultorio.";
      setIsError(true);
      setMsg(firstError);
      setActiveTab("business");
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        tenant,
        agentConfig: {
          ...agent,
          ...(newByokKey ? { byokApiKey: newByokKey } : {}),
        },
      };
      const res = await fetch(`/api/tenants/${tenantSlug}/agent`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setNewByokKey("");
        await loadConfig();
        setMsg("Configuración guardada correctamente.");
      } else {
        const d = await res.json();
        setIsError(true);
        setMsg(d.error || "Error al guardar");
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-app-muted">
        <Loader2 strokeWidth={1.6} className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  const headerByTab = {
    behavior: {
      title: "Personalidad IA",
      subtitle: "Define el tono, instrucciones y reglas de atención de tu asistente",
    },
    business: {
      title: "Datos del consultorio",
      subtitle: "Administra el nombre, dirección, contacto y colores de tu negocio",
    },
    model: {
      title: "Motor IA y API Key",
      subtitle: "Elige el modelo de inteligencia artificial y configura tu clave propia (BYOK)",
    },
  } as const;
  const currentHeader = headerByTab[activeTab];

  return (
    <form onSubmit={handleSave} noValidate className="space-y-6">
      <PageHeader
        title={currentHeader.title}
        subtitle={currentHeader.subtitle}
        action={
          <button type="submit" disabled={saving} className={btnPrimary}>
            {saving ? (
              <Loader2 strokeWidth={1.75} className="h-4 w-4 animate-spin" />
            ) : (
              <Save strokeWidth={1.75} className="h-4 w-4" />
            )}
            <span>Guardar cambios</span>
          </button>
        }
      />

      {activeTab !== "business" && (
        <UnderlineTabs
          tabs={[
            { id: "behavior", label: "Comportamiento IA" },
            { id: "model", label: "Motor IA y API Key" },
          ]}
          activeTab={activeTab}
          onChange={handleTabChange}
          className="lg:hidden"
        />
      )}

      {msg && (
        <CalloutBanner tone={isError ? "danger" : "success"}>{msg}</CalloutBanner>
      )}

      {!runtime.hasPlatformOpenAi && !runtime.hasPlatformGoogle && !agent.hasByokKey && (
        <CalloutBanner tone="warning" title="Modo simulador local activo">
          No hay API Key global (<code className="font-mono">OPENAI_API_KEY</code> /{" "}
          <code className="font-mono">GOOGLE_GENERATIVE_AI_API_KEY</code>) ni BYOK configurada. El
          agente responderá usando el simulador local de FAQs y citas hasta que agregues una clave.
        </CalloutBanner>
      )}

      {activeTab === "behavior" && (
        <div className="max-w-3xl space-y-5 rounded-2xl border border-app-border bg-white p-6">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-app-border bg-app-raised/40 p-4">
            <div>
              <div className="text-[14px] font-semibold text-app-ink">Agente IA activo</div>
              <div className="mt-0.5 text-[13px] text-app-secondary">
                Si lo desactivas, los chats pasarán directo al inbox sin respuesta automática
              </div>
            </div>
            <input
              type="checkbox"
              checked={agent.isActive}
              onChange={(e) => setAgent({ ...agent, isActive: e.target.checked })}
              className="h-4 w-4 rounded accent-brand-600"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Nombre del agente</label>
              <input
                type="text"
                value={agent.agentName}
                onChange={(e) => setAgent({ ...agent, agentName: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Tono de comunicación</label>
              <input
                type="text"
                value={agent.tone}
                onChange={(e) => setAgent({ ...agent, tone: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Instrucciones base (system prompt)</label>
            <textarea
              rows={5}
              value={agent.systemPrompt}
              onChange={(e) => setAgent({ ...agent, systemPrompt: e.target.value })}
              className={textareaClass}
            />
          </div>

          <div>
            <label className={labelClass}>Mensaje de bienvenida</label>
            <textarea
              rows={2}
              value={agent.greetingMessage}
              onChange={(e) => setAgent({ ...agent, greetingMessage: e.target.value })}
              className={textareaClass}
            />
          </div>

          <div>
            <label className={labelClass}>Mensaje al transferir a un humano</label>
            <textarea
              rows={2}
              value={agent.handoffMessage}
              onChange={(e) => setAgent({ ...agent, handoffMessage: e.target.value })}
              className={textareaClass}
            />
          </div>

          <div>
            <label className={labelClass}>
              Mensaje cuando no hay asesores en línea (ticket pendiente)
            </label>
            <textarea
              rows={2}
              value={agent.offlineHandoffMessage}
              onChange={(e) => setAgent({ ...agent, offlineHandoffMessage: e.target.value })}
              placeholder="En este momento no hay un asesor humano conectado, pero ya registré un ticket pendiente..."
              className={textareaClass}
            />
            <p className="mt-1 text-[12px] text-app-muted">
              Si no hay ningún asesor disponible, la IA registra un ticket pendiente sin desconectarse y sigue atendiendo al cliente.
            </p>
          </div>
        </div>
      )}

      {activeTab === "business" && (
        <div className="max-w-3xl space-y-5 rounded-2xl border border-app-border bg-white p-6">
          <div>
            <label htmlFor="business-name" className={labelClass}>
              Nombre del negocio o consultorio *
            </label>
            <input
              id="business-name"
              type="text"
              required
              pattern=".*\S.*"
              aria-required="true"
              aria-invalid={Boolean(businessErrors.name) || undefined}
              value={tenant.name}
              onChange={(e) => {
                setTenant({ ...tenant, name: e.target.value });
                if (isError) {
                  setMsg("");
                  setIsError(false);
                }
              }}
              className={`${inputClass} ${
                businessErrors.name ? "!border-red-500 focus:!border-red-600 focus:!ring-red-600/15" : ""
              }`}
            />
            {businessErrors.name && (
              <p role="alert" className="mt-1.5 text-[12px] font-medium text-red-700">
                {businessErrors.name}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="business-description" className={labelClass}>
              Descripción
            </label>
            <textarea
              id="business-description"
              rows={3}
              value={tenant.description}
              onChange={(e) => setTenant({ ...tenant, description: e.target.value })}
              className={textareaClass}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="business-email" className={labelClass}>
                Correo
              </label>
              <input
                id="business-email"
                type="email"
                pattern={EMAIL_HTML_PATTERN}
                placeholder="contacto@clinica.mx"
                aria-invalid={Boolean(businessErrors.email) || undefined}
                value={tenant.email}
                onChange={(e) => {
                  setTenant({ ...tenant, email: e.target.value });
                  if (isError) {
                    setMsg("");
                    setIsError(false);
                  }
                }}
                className={`${inputClass} ${
                  businessErrors.email
                    ? "!border-red-500 focus:!border-red-600 focus:!ring-red-600/15"
                    : ""
                }`}
              />
              {businessErrors.email && (
                <p role="alert" className="mt-1.5 text-[12px] font-medium text-red-700">
                  {businessErrors.email}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="business-phone" className={labelClass}>
                Teléfono
              </label>
              <input
                id="business-phone"
                type="tel"
                pattern={PHONE_HTML_PATTERN}
                placeholder="+52 55 1234 5678"
                aria-invalid={Boolean(businessErrors.phone) || undefined}
                value={tenant.phone}
                onChange={(e) => {
                  setTenant({ ...tenant, phone: e.target.value });
                  if (isError) {
                    setMsg("");
                    setIsError(false);
                  }
                }}
                className={`${inputClass} ${
                  businessErrors.phone
                    ? "!border-red-500 focus:!border-red-600 focus:!ring-red-600/15"
                    : ""
                }`}
              />
              {businessErrors.phone && (
                <p role="alert" className="mt-1.5 text-[12px] font-medium text-red-700">
                  {businessErrors.phone}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="business-address" className={labelClass}>
              Dirección
            </label>
            <input
              id="business-address"
              type="text"
              value={tenant.address}
              onChange={(e) => setTenant({ ...tenant, address: e.target.value })}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="business-timezone" className={labelClass}>
                Zona horaria *
              </label>
              <input
                id="business-timezone"
                type="text"
                required
                aria-required="true"
                aria-invalid={Boolean(businessErrors.timezone) || undefined}
                value={tenant.timezone}
                onChange={(e) => {
                  setTenant({ ...tenant, timezone: e.target.value });
                  if (isError) {
                    setMsg("");
                    setIsError(false);
                  }
                }}
                className={`${inputClass} font-mono text-[13px] ${
                  businessErrors.timezone
                    ? "!border-red-500 focus:!border-red-600 focus:!ring-red-600/15"
                    : ""
                }`}
              />
              {businessErrors.timezone && (
                <p role="alert" className="mt-1.5 text-[12px] font-medium text-red-700">
                  {businessErrors.timezone}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="business-color" className={labelClass}>
                Color primario del widget
              </label>
              <div className="flex items-center gap-2.5">
                <input
                  type="color"
                  aria-label="Selector de color primario"
                  value={
                    /^#[0-9a-fA-F]{6}$/.test(tenant.primaryColor)
                      ? tenant.primaryColor
                      : "#1d734c"
                  }
                  onChange={(e) => {
                    setTenant({ ...tenant, primaryColor: e.target.value });
                    if (isError) {
                      setMsg("");
                      setIsError(false);
                    }
                  }}
                  className="h-10 w-12 cursor-pointer rounded-xl border border-app-input bg-white p-1"
                />
                <input
                  id="business-color"
                  type="text"
                  required
                  pattern={HEX_COLOR_HTML_PATTERN}
                  aria-invalid={Boolean(businessErrors.primaryColor) || undefined}
                  value={tenant.primaryColor}
                  onChange={(e) => {
                    setTenant({ ...tenant, primaryColor: e.target.value });
                    if (isError) {
                      setMsg("");
                      setIsError(false);
                    }
                  }}
                  className={`${inputClass} font-mono text-[13px] ${
                    businessErrors.primaryColor
                      ? "!border-red-500 focus:!border-red-600 focus:!ring-red-600/15"
                      : ""
                  }`}
                />
              </div>
              {businessErrors.primaryColor && (
                <p role="alert" className="mt-1.5 text-[12px] font-medium text-red-700">
                  {businessErrors.primaryColor}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === "model" && (
        <div className="max-w-3xl space-y-6 rounded-2xl border border-app-border bg-white p-6">
          {!(tenant.allowByok && (agent.hasByokKey || newByokKey.trim().length > 0)) ? (
            <CalloutBanner tone="info" title="Motor IA administrado por Atendik">
              Tu asistente opera automáticamente con nuestro motor optimizado de alta velocidad y
              precisión para atención médica y citas, sin necesidad de configuraciones técnicas.
            </CalloutBanner>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Proveedor (BYOK)</label>
                <select
                  value={agent.provider}
                  onChange={(e) => {
                    const p = e.target.value;
                    setAgent({
                      ...agent,
                      provider: p,
                      model: p === "GOOGLE" ? "gemini-2.5-flash-lite" : "gpt-4o-mini",
                    });
                  }}
                  className={inputClass}
                >
                  <option value="OPENAI">OpenAI</option>
                  <option value="GOOGLE">Google Gemini</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Modelo personalizado</label>
                <select
                  value={agent.model}
                  onChange={(e) => setAgent({ ...agent, model: e.target.value })}
                  className={inputClass}
                >
                  {agent.provider === "OPENAI" ? (
                    <>
                      <option value="gpt-4o-mini">gpt-4o-mini (Recomendado)</option>
                      <option value="gpt-4.1-nano">gpt-4.1-nano (Ultra económico)</option>
                      <option value="gpt-4.1-mini">gpt-4.1-mini (Mayor precisión)</option>
                      <option value="gpt-5-mini">gpt-5-mini (Razonamiento)</option>
                      <option value="gpt-4o">gpt-4o (Máxima capacidad)</option>
                      {![
                        "gpt-4o-mini",
                        "gpt-4.1-nano",
                        "gpt-4.1-mini",
                        "gpt-5-mini",
                        "gpt-4o",
                      ].includes(agent.model) && (
                        <option value={agent.model}>{agent.model}</option>
                      )}
                    </>
                  ) : (
                    <>
                      <option value="gemini-2.5-flash-lite">
                        gemini-2.5-flash-lite (Recomendado — Ultra económico)
                      </option>
                      <option value="gemini-3.5-flash-lite">
                        gemini-3.5-flash-lite (Mayor precisión)
                      </option>
                      <option value="gemini-flash-latest">
                        gemini-flash-latest (Alias estable)
                      </option>
                      <option value="gemini-3.8-flash">
                        gemini-3.8-flash (Mayor razonamiento)
                      </option>
                      <option value="gemini-3.1-pro-preview">
                        gemini-3.1-pro-preview (Máxima capacidad)
                      </option>
                      {![
                        "gemini-2.5-flash-lite",
                        "gemini-3.5-flash-lite",
                        "gemini-flash-latest",
                        "gemini-3.8-flash",
                        "gemini-3.1-pro-preview",
                      ].includes(agent.model) && (
                        <option value={agent.model}>{agent.model}</option>
                      )}
                    </>
                  )}
                </select>
              </div>
            </div>
          )}

          <div>
            <label className={labelClass}>
              Creatividad de respuestas (Temperatura{" "}
              <span className="tabular-nums text-app-muted">{agent.temperature}</span>)
            </label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.1}
              value={agent.temperature}
              onChange={(e) => setAgent({ ...agent, temperature: Number(e.target.value) })}
              className="mt-2 w-full max-w-sm accent-brand-600"
            />
            <p className="mt-1 text-[12px] text-app-muted">
              Recomendado entre 0.2 y 0.4 para respuestas precisas sobre precios y horarios.
            </p>
          </div>

          {tenant.allowByok ? (
            <div className="rounded-xl border border-app-border bg-app-raised/40 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[14px] font-semibold text-app-ink">
                  <KeyRound strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
                  <span>Tu propia API Key (BYOK opcional, cifrada AES-256)</span>
                </div>
                {agent.hasByokKey && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleClearByok}
                    className={btnDangerGhost}
                  >
                    Quitar clave propia
                  </button>
                )}
              </div>
              <p className="mt-1 text-[13px] text-app-secondary">
                Si agregas tu propia clave de OpenAI o Gemini podrás elegir proveedor y modelo
                personalizado.
              </p>
              {agent.hasByokKey && (
                <div className="mt-2 text-[13px] text-brand-700">
                  Clave activa: <span className="font-mono">{agent.byokKeyMasked}</span>
                </div>
              )}
              <input
                type="password"
                value={newByokKey}
                onChange={(e) => setNewByokKey(e.target.value)}
                placeholder="sk-... o AIza... (dejar vacío para mantener la actual)"
                className={`${inputClass} mt-3 font-mono text-[13px]`}
              />
              <p className="mt-2 text-[12px] text-app-muted">
                Si conectas Google Calendar junto con una clave propia (BYOK), utiliza una cuenta
                comercial / Paid Tier (OpenAI API o Google Gemini de pago) sin entrenamiento de
                modelos sobre datos de la API, conforme a las políticas de Google Workspace.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-app-border bg-app-raised/40 p-5 text-[13px] text-app-secondary">
              <div className="flex items-center gap-2 font-semibold text-app-ink">
                <KeyRound strokeWidth={1.75} className="h-4 w-4 text-app-muted" />
                <span>API Key propia (BYOK)</span>
              </div>
              <p className="mt-1.5 leading-relaxed">
                La opción para conectar tu propia clave de OpenAI o Google Gemini y elegir modelo
                personalizado está disponible en los planes{" "}
                <span className="font-medium text-app-ink">Clínica Pro</span> y{" "}
                <span className="font-medium text-app-ink">Red y Agencias</span>.{" "}
                <Link
                  href={`/dashboard/${tenantSlug}/billing`}
                  className="font-medium text-brand-700 underline underline-offset-2"
                >
                  Ver planes
                </Link>
              </p>
            </div>
          )}
        </div>
      )}
    </form>
  );
}
