"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FileText, Loader2, Plus, RefreshCw } from "lucide-react";
import {
  CalloutBanner,
  StatusBadge,
  TableShell,
  btnPrimary,
  btnSecondary,
  inputClass,
  labelClass,
  textareaClass,
} from "@/components/ui/brevo";

interface WhatsAppTemplateRow {
  id: string;
  name: string;
  status: string;
  category: string;
  language: string;
  bodyText: string;
}

interface WhatsAppTemplatesPanelProps {
  tenantSlug: string;
  isWaConnected: boolean;
  initialWabaId?: string;
  onWabaUpdated?: () => void | Promise<void>;
}

const DEFAULT_EXAMPLES = [
  "María López",
  "15 de mayo a las 10:00",
  "Clínica Central",
  "Dr. Pérez",
];

function getStatusTone(status: string): "active" | "warning" | "danger" | "neutral" {
  const upper = status.toUpperCase();
  if (upper === "APPROVED") return "active";
  if (upper === "PENDING" || upper === "IN_APPEAL") return "warning";
  if (upper === "REJECTED" || upper === "DISABLED") return "danger";
  return "neutral";
}

function getMaxPlaceholderIndex(bodyText: string): number {
  let max = 0;
  const regex = /\{\{(\d+)\}\}/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(bodyText)) !== null) {
    const idx = Number(match[1]);
    if (Number.isFinite(idx) && idx > max) {
      max = idx;
    }
  }
  return max;
}

export function WhatsAppTemplatesPanel({
  tenantSlug,
  isWaConnected,
  initialWabaId,
  onWabaUpdated,
}: WhatsAppTemplatesPanelProps) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [hasWabaId, setHasWabaId] = useState(false);
  const [wabaIdInput, setWabaIdInput] = useState(initialWabaId || "");
  const [templates, setTemplates] = useState<WhatsAppTemplateRow[]>([]);
  const [errMsg, setErrMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Create form state
  const [name, setName] = useState("recordatorio_cita_demo");
  const [category, setCategory] = useState<"UTILITY" | "MARKETING" | "AUTHENTICATION">("UTILITY");
  const [language, setLanguage] = useState("es_MX");
  const [bodyText, setBodyText] = useState(
    "Hola {{1}}, te recordamos tu cita programada para el {{2}}."
  );
  const [exampleValues, setExampleValues] = useState<string[]>([
    DEFAULT_EXAMPLES[0],
    DEFAULT_EXAMPLES[1],
  ]);

  const placeholderCount = useMemo(() => getMaxPlaceholderIndex(bodyText), [bodyText]);

  useEffect(() => {
    if (placeholderCount <= 0) return;
    setExampleValues((prev) =>
      Array.from({ length: placeholderCount }, (_, i) => prev[i] ?? DEFAULT_EXAMPLES[i] ?? `Ejemplo ${i + 1}`)
    );
  }, [placeholderCount]);

  const loadTemplates = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);
      setErrMsg("");

      try {
        const res = await fetch(`/api/tenants/${tenantSlug}/whatsapp-templates`, {
          cache: "no-store",
        });
        const data = await res.json().catch(() => ({}));
        setConfigured(Boolean(data.configured));
        setHasWabaId(Boolean(data.hasWabaId));
        if (data.wabaId) setWabaIdInput(String(data.wabaId));
        setTemplates(Array.isArray(data.templates) ? data.templates : []);
        if (!res.ok && data.error) {
          setErrMsg(String(data.error));
        }
      } catch {
        setErrMsg("Error de red al consultar las plantillas de WhatsApp.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [tenantSlug]
  );

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates, isWaConnected, initialWabaId]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setErrMsg("");
    setSuccessMsg("");
    setSubmitting(true);

    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/whatsapp-templates`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wabaId: wabaIdInput.trim() || undefined,
          name,
          category,
          language,
          bodyText,
          exampleValues:
            placeholderCount > 0 ? exampleValues.slice(0, placeholderCount) : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrMsg(data.error || "No se pudo crear la plantilla en Meta.");
        return;
      }

      const createdName = data.template?.name || name;
      setSuccessMsg(`Plantilla "${createdName}" creada en Meta (estado: ${data.template?.status || "PENDING"}).`);
      await loadTemplates(true);
      await onWabaUpdated?.();
    } catch {
      setErrMsg("Error de red al crear la plantilla en Meta.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5 rounded-2xl border border-app-border bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-[16px] font-semibold text-app-ink">
            <FileText strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
            <span>Plantillas de WhatsApp</span>
          </h2>
          <p className="mt-1 text-[13px] text-app-secondary">
            Administra y crea plantillas oficiales en tu cuenta de WhatsApp Business (WABA) directamente desde Atendik.
          </p>
        </div>
        <button
          type="button"
          disabled={loading || refreshing || !configured}
          onClick={() => loadTemplates(true)}
          className={btnSecondary}
        >
          {refreshing ? (
            <Loader2 strokeWidth={1.75} className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw strokeWidth={1.75} className="h-4 w-4" />
          )}
          <span>Actualizar</span>
        </button>
      </div>

      {!loading && !configured && (
        <CalloutBanner tone="info" title="WhatsApp aún no está configurado">
          Conecta tu cuenta arriba o pega tu Token de acceso temporal en{" "}
          <strong>Configuración avanzada / manual</strong> (abajo) para listar y crear plantillas en Meta.
        </CalloutBanner>
      )}

      {successMsg && <CalloutBanner tone="success">{successMsg}</CalloutBanner>}
      {errMsg && <CalloutBanner tone="danger" title={errMsg} />}

      {configured && (
        <>
          <form
            onSubmit={handleCreate}
            className="space-y-4 rounded-xl border border-app-divider bg-app-raised/40 p-4 sm:p-5"
          >
            <div className="text-[14px] font-semibold text-app-ink">
              Crear plantilla en Meta
            </div>

            {!hasWabaId && (
              <div>
                <label className={labelClass}>
                  WABA ID (Identificador de cuenta de WhatsApp Business)
                </label>
                <input
                  type="text"
                  required
                  value={wabaIdInput}
                  onChange={(e) => setWabaIdInput(e.target.value)}
                  placeholder="Ej. 123456789012345"
                  className={`${inputClass} font-mono`}
                />
                <p className="mt-1 text-[12px] text-app-muted">
                  Cópialo desde Meta for Developers &gt; Conectar en WhatsApp &gt; Paso 1: Pruébalo. Se guardará automáticamente.
                </p>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className={labelClass}>Nombre (solo minúsculas y _)</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="recordatorio_cita"
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>Categoría</label>
                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as "UTILITY" | "MARKETING" | "AUTHENTICATION")
                  }
                  className={inputClass}
                >
                  <option value="UTILITY">UTILITY (Utilidad)</option>
                  <option value="MARKETING">MARKETING</option>
                  <option value="AUTHENTICATION">AUTHENTICATION</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Idioma</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className={inputClass}
                >
                  <option value="es_MX">es_MX (Español México)</option>
                  <option value="es">es (Español)</option>
                  <option value="es_ES">es_ES (Español España)</option>
                  <option value="en_US">en_US (Inglés EE. UU.)</option>
                </select>
              </div>
            </div>

            <div>
              <label className={labelClass}>Cuerpo del mensaje</label>
              <textarea
                rows={3}
                required
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                placeholder="Hola {{1}}, te recordamos tu cita programada para el {{2}}."
                className={textareaClass}
              />
            </div>

            {placeholderCount > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {Array.from({ length: placeholderCount }, (_, idx) => (
                  <div key={idx}>
                    <label className={labelClass}>{`Ejemplo para {{${idx + 1}}}`}</label>
                    <input
                      type="text"
                      required
                      value={exampleValues[idx] ?? ""}
                      onChange={(e) => {
                        const next = [...exampleValues];
                        next[idx] = e.target.value;
                        setExampleValues(next);
                      }}
                      className={inputClass}
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[12px] text-app-muted">
                {hasWabaId && wabaIdInput
                  ? `WABA ID activo: ${wabaIdInput}`
                  : "Se enviará a Meta Graph API (POST /message_templates)"}
              </span>
              <button type="submit" disabled={submitting} className={btnPrimary}>
                {submitting ? (
                  <Loader2 strokeWidth={1.75} className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus strokeWidth={1.75} className="h-4 w-4" />
                )}
                <span>{submitting ? "Creando..." : "Crear plantilla"}</span>
              </button>
            </div>
          </form>

          <TableShell>
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-app-divider bg-app-raised/60 text-[12px] font-medium text-app-secondary">
                <tr>
                  <th className="px-4 py-3">Nombre</th>
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3">Idioma</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Contenido</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-app-divider">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-app-muted">
                      Cargando plantillas de Meta...
                    </td>
                  </tr>
                ) : templates.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-app-muted">
                      {hasWabaId
                        ? "No se encontraron plantillas en esta WABA todavía."
                        : "Ingresa tu WABA ID arriba para listar y crear plantillas."}
                    </td>
                  </tr>
                ) : (
                  templates.map((tpl) => (
                    <tr key={tpl.id || `${tpl.name}-${tpl.language}`}>
                      <td className="px-4 py-3 font-mono font-medium text-app-ink">
                        {tpl.name}
                      </td>
                      <td className="px-4 py-3 text-app-secondary">{tpl.category}</td>
                      <td className="px-4 py-3 font-mono text-app-secondary">{tpl.language}</td>
                      <td className="px-4 py-3">
                        <StatusBadge tone={getStatusTone(tpl.status)}>
                          {tpl.status}
                        </StatusBadge>
                      </td>
                      <td className="max-w-md truncate px-4 py-3 text-app-secondary" title={tpl.bodyText}>
                        {tpl.bodyText || "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </TableShell>
        </>
      )}
    </div>
  );
}
