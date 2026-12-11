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

function formatTemplateStatus(status: string): string {
  switch (status.toUpperCase()) {
    case "APPROVED":
      return "Aprobada";
    case "PENDING":
    case "IN_APPEAL":
      return "En revisión";
    case "REJECTED":
      return "Rechazada";
    case "PAUSED":
      return "Pausada";
    case "DISABLED":
      return "Desactivada";
    default:
      return status;
  }
}

function formatTemplateCategory(category: string): string {
  switch (category.toUpperCase()) {
    case "UTILITY":
      return "Avisos y citas";
    case "MARKETING":
      return "Promociones";
    case "AUTHENTICATION":
      return "Verificación";
    default:
      return category;
  }
}

function formatTemplateLanguage(lang: string): string {
  switch (lang) {
    case "es_MX":
      return "Español (MX)";
    case "es":
      return "Español";
    case "es_ES":
      return "Español (ES)";
    case "en_US":
      return "Inglés (US)";
    default:
      return lang;
  }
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
  const [name, setName] = useState("recordatorio_cita");
  const [category, setCategory] = useState<"UTILITY" | "MARKETING" | "AUTHENTICATION">("UTILITY");
  const [language, setLanguage] = useState("es_MX");
  const [bodyText, setBodyText] = useState(
    "Hola {{1}}, te recordamos tu cita programada para el {{2}} con nuestro equipo. Responde si necesitas reprogramar."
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
      setSuccessMsg(
        `Tu plantilla "${createdName}" se envió correctamente (${formatTemplateStatus(
          data.template?.status || "PENDING"
        )}).`
      );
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
            Crea y gestiona mensajes preaprobados de WhatsApp para recordatorios de citas y avisos a tus clientes.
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
        <CalloutBanner tone="info" title="Conecta WhatsApp para comenzar">
          Vincula tu cuenta de WhatsApp Business arriba para crear y ver tus plantillas de mensajes.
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
              Nueva plantilla de mensaje
            </div>

            {!hasWabaId && (
              <div>
                <label className={labelClass}>
                  ID de cuenta de WhatsApp Business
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
                  Solo es necesario si conectaste tu número de forma manual.
                </p>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className={labelClass}>Nombre de la plantilla</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="ej. recordatorio_cita"
                  className={`${inputClass} font-mono`}
                />
                <p className="mt-1 text-[11px] text-app-muted">
                  Se guardará en minúsculas y sin espacios.
                </p>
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
                  <option value="UTILITY">Avisos y recordatorios</option>
                  <option value="MARKETING">Promociones y novedades</option>
                  <option value="AUTHENTICATION">Códigos de verificación</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Idioma</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className={inputClass}
                >
                  <option value="es_MX">Español (México)</option>
                  <option value="es">Español (General)</option>
                  <option value="es_ES">Español (España)</option>
                  <option value="en_US">Inglés (EE. UU.)</option>
                </select>
              </div>
            </div>

            <div>
              <label className={labelClass}>Mensaje</label>
              <textarea
                rows={3}
                required
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                placeholder="Hola {{1}}, te recordamos tu cita programada para el {{2}} con nuestro equipo. Responde si necesitas reprogramar."
                className={textareaClass}
              />
              <p className="mt-1 text-[12px] text-app-muted">
                Usa {"{{1}}"}, {"{{2}}"} para datos dinámicos (como el nombre o la fecha). No los coloques al inicio ni al final del texto.
              </p>
            </div>

            {placeholderCount > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {Array.from({ length: placeholderCount }, (_, idx) => (
                  <div key={idx}>
                    <label className={labelClass}>{`Dato de ejemplo ${idx + 1} ({{${idx + 1}}})`}</label>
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
                WhatsApp suele aprobar las plantillas nuevas en pocos minutos.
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
                      Cargando tus plantillas...
                    </td>
                  </tr>
                ) : templates.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-app-muted">
                      {hasWabaId
                        ? "Aún no tienes plantillas creadas. Crea la primera arriba para empezar."
                        : "Ingresa tu ID de cuenta arriba para ver y crear tus plantillas."}
                    </td>
                  </tr>
                ) : (
                  templates.map((tpl) => (
                    <tr key={tpl.id || `${tpl.name}-${tpl.language}`}>
                      <td className="px-4 py-3 font-mono font-medium text-app-ink">
                        {tpl.name}
                      </td>
                      <td className="px-4 py-3 text-app-secondary">
                        {formatTemplateCategory(tpl.category)}
                      </td>
                      <td className="px-4 py-3 text-app-secondary">
                        {formatTemplateLanguage(tpl.language)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge tone={getStatusTone(tpl.status)}>
                          {formatTemplateStatus(tpl.status)}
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
