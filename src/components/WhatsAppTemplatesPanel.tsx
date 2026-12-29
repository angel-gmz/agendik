"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import {
  FileText,
  Info,
  Loader2,
  MessageCircle,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  CalloutBanner,
  StatusBadge,
  TableShell,
  btnDangerGhost,
  btnPrimary,
  btnSecondary,
  btnSoft,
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

const TEMPLATE_PRESETS: Array<{
  id: string;
  label: string;
  name: string;
  category: "UTILITY" | "MARKETING" | "AUTHENTICATION";
  language: string;
  bodyText: string;
  examples: string[];
}> = [
  {
    id: "reminder",
    label: "Recordatorio de cita",
    name: "recordatorio_cita",
    category: "UTILITY",
    language: "es_MX",
    bodyText:
      "Hola {{1}}, te recordamos tu cita programada para el {{2}} con nuestro equipo. Responde si necesitas reprogramar.",
    examples: ["María López", "15 de mayo a las 10:00"],
  },
  {
    id: "confirm",
    label: "Confirmación de reserva",
    name: "confirmacion_cita",
    category: "UTILITY",
    language: "es_MX",
    bodyText:
      "Hola {{1}}, tu cita para {{2}} ha quedado confirmada para el {{3}}. ¡Te esperamos!",
    examples: ["Carlos Ruiz", "Limpieza dental", "jueves a las 11:30"],
  },
  {
    id: "followup",
    label: "Seguimiento",
    name: "seguimiento_cliente",
    category: "UTILITY",
    language: "es_MX",
    bodyText:
      "Hola {{1}}, esperamos que te encuentres muy bien. ¿Te gustaría agendar tu próxima visita de {{2}} con nosotros?",
    examples: ["Ana Torres", "consulta de seguimiento"],
  },
];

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

function renderPreviewParts(bodyText: string, exampleValues: string[]) {
  const parts = bodyText.split(/(\{\{\d+\}\})/g);
  return parts.map((part, idx) => {
    const match = /^\{\{(\d+)\}\}$/.exec(part);
    if (!match) {
      return <Fragment key={idx}>{part}</Fragment>;
    }
    const varIndex = Number(match[1]) - 1;
    const sample = exampleValues[varIndex]?.trim() || `Dato ${match[1]}`;
    return (
      <span
        key={idx}
        className="rounded bg-brand-50 px-1 py-0.5 font-medium text-brand-700"
      >
        {sample}
      </span>
    );
  });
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
  const [deletingName, setDeletingName] = useState<string | null>(null);
  const [configured, setConfigured] = useState(false);
  const [hasWabaId, setHasWabaId] = useState(false);
  const [wabaIdInput, setWabaIdInput] = useState(initialWabaId || "");
  const [templates, setTemplates] = useState<WhatsAppTemplateRow[]>([]);
  const [errMsg, setErrMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Create form state
  const [name, setName] = useState(TEMPLATE_PRESETS[0].name);
  const [category, setCategory] = useState<"UTILITY" | "MARKETING" | "AUTHENTICATION">(
    TEMPLATE_PRESETS[0].category
  );
  const [language, setLanguage] = useState(TEMPLATE_PRESETS[0].language);
  const [bodyText, setBodyText] = useState(TEMPLATE_PRESETS[0].bodyText);
  const [exampleValues, setExampleValues] = useState<string[]>(TEMPLATE_PRESETS[0].examples);

  const placeholderCount = useMemo(() => getMaxPlaceholderIndex(bodyText), [bodyText]);

  useEffect(() => {
    if (placeholderCount <= 0) return;
    setExampleValues((prev) =>
      Array.from(
        { length: placeholderCount },
        (_, i) => prev[i] ?? DEFAULT_EXAMPLES[i] ?? `Ejemplo ${i + 1}`
      )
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

  function applyPreset(preset: (typeof TEMPLATE_PRESETS)[number]) {
    setErrMsg("");
    setSuccessMsg("");
    setName(preset.name);
    setCategory(preset.category);
    setLanguage(preset.language);
    setBodyText(preset.bodyText);
    setExampleValues(preset.examples);
  }

  function insertNextVariable() {
    const nextIdx = placeholderCount + 1;
    setBodyText((prev) => {
      const trimmed = prev.trimEnd();
      return trimmed ? `${trimmed} {{${nextIdx}}} ` : `Hola {{${nextIdx}}}, `;
    });
  }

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
        setErrMsg(data.error || "No se pudo crear la plantilla en WhatsApp.");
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
      setErrMsg("Error de red al crear la plantilla en WhatsApp.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(templateName: string) {
    if (
      !window.confirm(
        `¿Eliminar la plantilla "${templateName}" de WhatsApp? Esta acción no se puede deshacer.`
      )
    ) {
      return;
    }

    setErrMsg("");
    setSuccessMsg("");
    setDeletingName(templateName);

    try {
      const res = await fetch(
        `/api/tenants/${tenantSlug}/whatsapp-templates?name=${encodeURIComponent(
          templateName
        )}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrMsg(data.error || "No se pudo eliminar la plantilla en WhatsApp.");
        return;
      }

      setSuccessMsg(`Plantilla "${templateName}" eliminada correctamente.`);
      await loadTemplates(true);
    } catch {
      setErrMsg("Error de red al eliminar la plantilla.");
    } finally {
      setDeletingName(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-app-border bg-white p-6">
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

        {/* 3-step didactic bar */}
        <div className="mt-5 grid gap-2.5 rounded-xl border border-app-divider bg-app-raised/50 p-3.5 text-[12px] text-app-secondary sm:grid-cols-3">
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-semibold text-white">
              1
            </span>
            <span>Elige un ejemplo o redacta</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-semibold text-white">
              2
            </span>
            <span>Revisa la vista previa</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-semibold text-white">
              3
            </span>
            <span>Envíala a aprobación</span>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {!loading && !configured && (
            <CalloutBanner tone="info" title="Conecta WhatsApp para comenzar">
              Vincula tu cuenta de WhatsApp Business en la pestaña{" "}
              <strong>WhatsApp y Meta</strong> para crear y ver tus plantillas de mensajes.
            </CalloutBanner>
          )}
          {successMsg && <CalloutBanner tone="success">{successMsg}</CalloutBanner>}
          {errMsg && <CalloutBanner tone="danger" title={errMsg} />}
        </div>

        {configured && (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left column: form */}
            <form
              onSubmit={handleCreate}
              className="space-y-4 rounded-xl border border-app-divider bg-app-raised/40 p-4 sm:p-5 lg:col-span-7"
            >
              <div>
                <div className="flex items-center gap-1.5 text-[12px] font-medium text-app-secondary">
                  <Sparkles strokeWidth={1.75} className="h-3.5 w-3.5 text-brand-600" />
                  <span>Ejemplos listos para usar</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {TEMPLATE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className={btnSoft}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {!hasWabaId && (
                <div>
                  <label className={labelClass}>ID de cuenta de WhatsApp Business</label>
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

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className={`${labelClass} mb-0`}>Mensaje</label>
                  <button
                    type="button"
                    onClick={insertNextVariable}
                    className="inline-flex items-center gap-1 rounded-lg border border-app-border bg-white px-2.5 py-1 text-[12px] font-medium text-brand-700 transition-colors hover:bg-brand-50"
                  >
                    <Plus strokeWidth={1.75} className="h-3.5 w-3.5" />
                    <span>{`Insertar dato ({{${placeholderCount + 1}}})`}</span>
                  </button>
                </div>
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
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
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

            {/* Right column: live WhatsApp preview */}
            <div className="flex flex-col rounded-xl border border-app-divider bg-white p-4 sm:p-5 lg:col-span-5">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-app-ink">
                <MessageCircle strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
                <span>Vista previa en WhatsApp</span>
              </div>
              <p className="mt-1 text-[12px] text-app-secondary">
                Así verá el mensaje tu cliente en su celular.
              </p>

              <div className="mt-4 flex flex-1 flex-col justify-between rounded-xl bg-[#efeae2] p-4">
                <div className="max-w-[92%] rounded-xl rounded-tl-sm bg-white px-3.5 py-2.5 text-[13px] leading-relaxed text-app-ink shadow-sm">
                  <div className="whitespace-pre-wrap break-words">
                    {bodyText.trim()
                      ? renderPreviewParts(bodyText, exampleValues)
                      : "Escribe tu mensaje a la izquierda para ver la vista previa..."}
                  </div>
                  <div className="mt-1.5 text-right text-[10px] text-app-muted">
                    10:00 a. m. ✓✓
                  </div>
                </div>

                <p className="mt-4 text-[11px] leading-relaxed text-[#54656f]">
                  Los datos resaltados en verde se reemplazarán automáticamente por el nombre, fecha u otros datos reales de cada cliente.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Templates table */}
      {configured && (
        <div className="space-y-3 rounded-2xl border border-app-border bg-white p-6">
          <div>
            <h3 className="text-[15px] font-semibold text-app-ink">
              Tus plantillas en WhatsApp
            </h3>
            <p className="mt-1 flex items-start gap-1.5 text-[12px] text-app-secondary">
              <Info strokeWidth={1.75} className="mt-0.5 h-3.5 w-3.5 shrink-0 text-app-muted" />
              <span>
                WhatsApp incluye algunas plantillas de muestra por defecto en cuentas nuevas o de prueba (como{" "}
                <code className="font-mono">hello_world</code> o{" "}
                <code className="font-mono">jaspers_market_*</code>). Puedes eliminarlas en cualquier momento con el botón{" "}
                <strong>Eliminar</strong>.
              </span>
            </p>
          </div>

          <TableShell>
            <table className="stack-table w-full text-left text-[13px]">
              <thead className="border-b border-app-divider bg-app-raised/60 text-[12px] font-medium text-app-secondary">
                <tr>
                  <th className="px-4 py-3">Nombre</th>
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3">Idioma</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Contenido</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-app-divider">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-app-muted">
                      Cargando tus plantillas...
                    </td>
                  </tr>
                ) : templates.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-app-muted">
                      {hasWabaId
                        ? "Aún no tienes plantillas creadas. Crea la primera arriba para empezar."
                        : "Ingresa tu ID de cuenta arriba para ver y crear tus plantillas."}
                    </td>
                  </tr>
                ) : (
                  templates.map((tpl) => {
                    const isDeleting = deletingName === tpl.name;
                    return (
                      <tr key={tpl.id || `${tpl.name}-${tpl.language}`}>
                        <td className="px-4 py-3 font-mono font-medium text-app-ink">
                          {tpl.name}
                        </td>
                        <td data-label="Categoría" className="px-4 py-3 text-app-secondary">
                          {formatTemplateCategory(tpl.category)}
                        </td>
                        <td data-label="Idioma" className="px-4 py-3 text-app-secondary">
                          {formatTemplateLanguage(tpl.language)}
                        </td>
                        <td data-label="Estado" className="px-4 py-3">
                          <StatusBadge tone={getStatusTone(tpl.status)}>
                            {formatTemplateStatus(tpl.status)}
                          </StatusBadge>
                        </td>
                        <td data-label="Contenido"
                          className="max-w-sm truncate px-4 py-3 text-app-secondary"
                          title={tpl.bodyText}
                        >
                          {tpl.bodyText || "—"}
                        </td>
                        <td data-label="Acciones" className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => handleDelete(tpl.name)}
                            className={`${btnDangerGhost} inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px]`}
                          >
                            {isDeleting ? (
                              <Loader2 strokeWidth={1.75} className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 strokeWidth={1.75} className="h-3.5 w-3.5" />
                            )}
                            <span>{isDeleting ? "Eliminando..." : "Eliminar"}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </TableShell>
        </div>
      )}
    </div>
  );
}
