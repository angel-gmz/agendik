"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Save, KeyRound, Loader2 } from "lucide-react";

export default function AgentConfigPage() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const [tenant, setTenant] = useState({
    name: "",
    description: "",
    timezone: "America/Mexico_City",
    email: "",
    phone: "",
    website: "",
    address: "",
    primaryColor: "#0f766e",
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
        setMsg(d.error || "Error al guardar");
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-app-muted">
        <Loader2 strokeWidth={1.5} className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.015em] text-app-ink">
            Agente y negocio
          </h1>
          <p className="mt-1 text-sm text-app-secondary">
            Personaliza el comportamiento del recepcionista, el modelo de IA y los datos del
            consultorio
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white transition-colors duration-150 ease-unslop hover:bg-brand-700 disabled:opacity-50"
        >
          {saving ? (
            <Loader2 strokeWidth={1.5} className="h-4 w-4 animate-spin" />
          ) : (
            <Save strokeWidth={1.5} className="h-4 w-4" />
          )}
          <span>Guardar cambios</span>
        </button>
      </div>

      {msg && (
        <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900">
          {msg}
        </div>
      )}

      {!runtime.hasPlatformOpenAi && !runtime.hasPlatformGoogle && !agent.hasByokKey && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
          <span className="font-medium">Modo simulador local activo:</span> No hay API Key global (
          <code className="font-mono">OPENAI_API_KEY</code> /{" "}
          <code className="font-mono">GOOGLE_GENERATIVE_AI_API_KEY</code>) ni BYOK configurada. El
          agente responderá usando el simulador local de FAQs y citas hasta que agregues una clave.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Agent Persona & LLM */}
        <div className="space-y-4 rounded-xl border border-app-border bg-app-card p-6">
          <h2 className="text-base font-medium text-app-ink">Comportamiento y modelo</h2>

          <div className="flex items-center justify-between gap-4 rounded-lg border border-app-border bg-app-bg p-3.5">
            <div>
              <div className="text-sm font-medium text-app-ink">Agente IA activo</div>
              <div className="mt-0.5 text-xs text-app-muted">
                Si lo desactivas, los chats pasarán directo al inbox sin respuesta automática
              </div>
            </div>
            <input
              type="checkbox"
              checked={agent.isActive}
              onChange={(e) => setAgent({ ...agent, isActive: e.target.checked })}
              className="h-4 w-4 rounded border-app-border accent-brand-600"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-app-secondary">
                Nombre del agente
              </label>
              <input
                type="text"
                value={agent.agentName}
                onChange={(e) => setAgent({ ...agent, agentName: e.target.value })}
                className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-app-secondary">Tono</label>
              <input
                type="text"
                value={agent.tone}
                onChange={(e) => setAgent({ ...agent, tone: e.target.value })}
                className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-app-secondary">
                Proveedor
              </label>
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
                className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
              >
                <option value="OPENAI">OpenAI</option>
                <option value="GOOGLE">Google Gemini</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-app-secondary">Modelo</label>
              <select
                value={agent.model}
                onChange={(e) => setAgent({ ...agent, model: e.target.value })}
                className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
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
              <label className="mb-1.5 block text-xs font-medium text-app-secondary">
                Temperatura <span className="font-mono">({agent.temperature})</span>
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={agent.temperature}
                onChange={(e) => setAgent({ ...agent, temperature: Number(e.target.value) })}
                className="mt-2 w-full accent-brand-600"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-app-secondary">
              Instrucciones base (system prompt)
            </label>
            <textarea
              rows={4}
              value={agent.systemPrompt}
              onChange={(e) => setAgent({ ...agent, systemPrompt: e.target.value })}
              className="w-full rounded-lg border border-app-border bg-white px-3 py-2 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-app-secondary">
              Mensaje de bienvenida
            </label>
            <textarea
              rows={2}
              value={agent.greetingMessage}
              onChange={(e) => setAgent({ ...agent, greetingMessage: e.target.value })}
              className="w-full rounded-lg border border-app-border bg-white px-3 py-2 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-app-secondary">
              Mensaje al transferir a un humano
            </label>
            <textarea
              rows={2}
              value={agent.handoffMessage}
              onChange={(e) => setAgent({ ...agent, handoffMessage: e.target.value })}
              className="w-full rounded-lg border border-app-border bg-white px-3 py-2 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            />
          </div>

          <div className="rounded-lg border border-app-border bg-app-bg p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-app-ink">
              <KeyRound strokeWidth={1.5} className="h-4 w-4 text-app-muted" />
              <span>Tu propia API Key (opcional, cifrada AES-256)</span>
            </div>
            {agent.hasByokKey && (
              <div className="mt-1.5 text-xs text-emerald-700">
                Clave guardada: <span className="font-mono">{agent.byokKeyMasked}</span>
              </div>
            )}
            <input
              type="password"
              value={newByokKey}
              onChange={(e) => setNewByokKey(e.target.value)}
              placeholder="sk-... o AIza... (dejar vacío para mantener la actual)"
              className="mt-2 h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            />
          </div>
        </div>

        {/* Business Profile */}
        <div className="space-y-4 rounded-xl border border-app-border bg-app-card p-6">
          <h2 className="text-base font-medium text-app-ink">Perfil del negocio y marca</h2>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-app-secondary">Nombre</label>
            <input
              type="text"
              value={tenant.name}
              onChange={(e) => setTenant({ ...tenant, name: e.target.value })}
              className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-app-secondary">
              Descripción
            </label>
            <textarea
              rows={3}
              value={tenant.description}
              onChange={(e) => setTenant({ ...tenant, description: e.target.value })}
              className="w-full rounded-lg border border-app-border bg-white px-3 py-2 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-app-secondary">Correo</label>
              <input
                type="email"
                value={tenant.email}
                onChange={(e) => setTenant({ ...tenant, email: e.target.value })}
                className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-app-secondary">
                Teléfono
              </label>
              <input
                type="text"
                value={tenant.phone}
                onChange={(e) => setTenant({ ...tenant, phone: e.target.value })}
                className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-app-secondary">Dirección</label>
            <input
              type="text"
              value={tenant.address}
              onChange={(e) => setTenant({ ...tenant, address: e.target.value })}
              className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-app-secondary">
                Zona horaria
              </label>
              <input
                type="text"
                value={tenant.timezone}
                onChange={(e) => setTenant({ ...tenant, timezone: e.target.value })}
                className="h-9 w-full rounded-lg border border-app-border bg-white px-3 font-mono text-sm text-app-ink focus:border-brand-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-app-secondary">
                Color primario del widget
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={tenant.primaryColor}
                  onChange={(e) => setTenant({ ...tenant, primaryColor: e.target.value })}
                  className="h-9 w-12 cursor-pointer rounded-lg border border-app-border bg-white p-0.5"
                />
                <input
                  type="text"
                  value={tenant.primaryColor}
                  onChange={(e) => setTenant({ ...tenant, primaryColor: e.target.value })}
                  className="h-9 w-full rounded-lg border border-app-border bg-white px-3 font-mono text-sm text-app-ink focus:border-brand-600 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
