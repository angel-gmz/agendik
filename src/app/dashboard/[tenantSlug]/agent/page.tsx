"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { KeyRound, Loader2, Save } from "lucide-react";
import {
  CalloutBanner,
  PageHeader,
  UnderlineTabs,
  btnPrimary,
  inputClass,
  labelClass,
  textareaClass,
} from "@/components/ui/brevo";

export default function AgentConfigPage() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const [activeTab, setActiveTab] = useState<"behavior" | "business" | "model">("behavior");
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
    provider: "OPENAI",
    model: "gpt-4o-mini",
    temperature: 0.3,
    isActive: true,
    autoEscalateOnUnknown: true,
    hasByokKey: false,
    byokKeyMasked: "",
  });

  const [newByokKey, setNewByokKey] = useState("");
  const [runtime, setRuntime] = useState({ hasPlatformOpenAi: false, hasPlatformGoogle: false });

  useEffect(() => {
    fetch(`/api/tenants/${tenantSlug}/agent`)
      .then((r) => r.json())
      .then((data) => {
        if (data.tenant) setTenant(data.tenant);
        if (data.agentConfig) setAgent(data.agentConfig);
        if (data.runtimeStatus) setRuntime(data.runtimeStatus);
      })
      .finally(() => setLoading(false));
  }, [tenantSlug]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    setIsError(false);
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

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <PageHeader
        title="Agente y negocio"
        subtitle="Personaliza el comportamiento del recepcionista, el modelo de IA y los datos del consultorio"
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

      <UnderlineTabs
        tabs={[
          { id: "behavior", label: "Comportamiento IA" },
          { id: "business", label: "Datos del consultorio" },
          { id: "model", label: "Modelo y API Key" },
        ]}
        activeTab={activeTab}
        onChange={setActiveTab}
      />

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

          <div className="grid gap-4 sm:grid-cols-2">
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
        </div>
      )}

      {activeTab === "business" && (
        <div className="max-w-3xl space-y-5 rounded-2xl border border-app-border bg-white p-6">
          <div>
            <label className={labelClass}>Nombre del negocio o consultorio</label>
            <input
              type="text"
              value={tenant.name}
              onChange={(e) => setTenant({ ...tenant, name: e.target.value })}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Descripción</label>
            <textarea
              rows={3}
              value={tenant.description}
              onChange={(e) => setTenant({ ...tenant, description: e.target.value })}
              className={textareaClass}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Correo</label>
              <input
                type="email"
                value={tenant.email}
                onChange={(e) => setTenant({ ...tenant, email: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Teléfono</label>
              <input
                type="text"
                value={tenant.phone}
                onChange={(e) => setTenant({ ...tenant, phone: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Dirección</label>
            <input
              type="text"
              value={tenant.address}
              onChange={(e) => setTenant({ ...tenant, address: e.target.value })}
              className={inputClass}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Zona horaria</label>
              <input
                type="text"
                value={tenant.timezone}
                onChange={(e) => setTenant({ ...tenant, timezone: e.target.value })}
                className={`${inputClass} font-mono text-[13px]`}
              />
            </div>
            <div>
              <label className={labelClass}>Color primario del widget</label>
              <div className="flex items-center gap-2.5">
                <input
                  type="color"
                  value={tenant.primaryColor}
                  onChange={(e) => setTenant({ ...tenant, primaryColor: e.target.value })}
                  className="h-10 w-12 cursor-pointer rounded-xl border border-app-input bg-white p-1"
                />
                <input
                  type="text"
                  value={tenant.primaryColor}
                  onChange={(e) => setTenant({ ...tenant, primaryColor: e.target.value })}
                  className={`${inputClass} font-mono text-[13px]`}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "model" && (
        <div className="max-w-3xl space-y-5 rounded-2xl border border-app-border bg-white p-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className={labelClass}>Proveedor</label>
              <select
                value={agent.provider}
                onChange={(e) => {
                  const p = e.target.value;
                  setAgent({
                    ...agent,
                    provider: p,
                    model: p === "GOOGLE" ? "gemini-3.1-flash-lite" : "gpt-4o-mini",
                  });
                }}
                className={inputClass}
              >
                <option value="OPENAI">OpenAI</option>
                <option value="GOOGLE">Google Gemini</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Modelo</label>
              <select
                value={agent.model}
                onChange={(e) => setAgent({ ...agent, model: e.target.value })}
                className={inputClass}
              >
                {agent.provider === "OPENAI" ? (
                  <>
                    <option value="gpt-4o-mini">gpt-4o-mini</option>
                    <option value="gpt-4o">gpt-4o</option>
                  </>
                ) : (
                  <>
                    <option value="gemini-flash-latest">gemini-flash-latest</option>
                    <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite</option>
                    <option value="gemini-3.8-flash">gemini-3.8-flash</option>
                    <option value="gemini-3.1-pro-preview">gemini-3.1-pro-preview</option>
                  </>
                )}
              </select>
            </div>
            <div>
              <label className={labelClass}>
                Temperatura <span className="tabular-nums text-app-muted">({agent.temperature})</span>
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={agent.temperature}
                onChange={(e) => setAgent({ ...agent, temperature: Number(e.target.value) })}
                className="mt-3 w-full accent-brand-600"
              />
            </div>
          </div>

          <div className="rounded-xl border border-app-border bg-app-raised/40 p-5">
            <div className="flex items-center gap-2 text-[14px] font-semibold text-app-ink">
              <KeyRound strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
              <span>Tu propia API Key (opcional, cifrada AES-256)</span>
            </div>
            {agent.hasByokKey && (
              <div className="mt-1.5 text-[13px] text-brand-700">
                Clave guardada: <span className="font-mono">{agent.byokKeyMasked}</span>
              </div>
            )}
            <input
              type="password"
              value={newByokKey}
              onChange={(e) => setNewByokKey(e.target.value)}
              placeholder="sk-... o AIza... (dejar vacío para mantener la actual)"
              className={`${inputClass} mt-3 font-mono text-[13px]`}
            />
          </div>
        </div>
      )}
    </form>
  );
}
