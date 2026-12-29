"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { BookOpen, FileText, Globe, Loader2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import {
  CalloutBanner,
  PageHeader,
  StatusBadge,
  TableShell,
  UnderlineTabs,
  btnPrimary,
  btnSecondary,
  inputClass,
  labelClass,
  textareaClass,
} from "@/components/ui/brevo";

interface Faq {
  id: string;
  question: string;
  answer: string;
  category: string;
}

interface KnowledgeDoc {
  id: string;
  title: string;
  sourceType: string;
  sourceUrl: string | null;
  status: string;
  chunkCount: number;
  createdAt: string;
}

export default function KnowledgePage() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const resolvedTab: "faqs" | "documents" = tabParam === "documents" ? "documents" : "faqs";
  const [activeTab, setActiveTab] = useState<"faqs" | "documents">(resolvedTab);

  useEffect(() => {
    setActiveTab(resolvedTab);
  }, [resolvedTab]);

  function handleTabChange(nextTab: "faqs" | "documents") {
    setActiveTab(nextTab);
    router.replace(`/dashboard/${tenantSlug}/knowledge?tab=${nextTab}`, { scroll: false });
  }
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [docs, setDocs] = useState<KnowledgeDoc[]>([]);
  const [maxDocs, setMaxDocs] = useState(10);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  // FAQ form
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [category, setCategory] = useState("General");

  // Inline FAQ edit state
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);
  const [editCategory, setEditCategory] = useState("");
  const [editQuestion, setEditQuestion] = useState("");
  const [editAnswer, setEditAnswer] = useState("");

  // Text / URL doc form
  const [docMode, setDocMode] = useState<"text" | "url" | "file">("text");
  const [docTitle, setDocTitle] = useState("");
  const [docContent, setDocContent] = useState("");
  const [docUrl, setDocUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const loadData = useCallback(async () => {
    const res = await fetch(`/api/tenants/${tenantSlug}/knowledge`);
    if (res.ok) {
      const data = await res.json();
      setFaqs(data.faqs || []);
      setDocs(data.documents || []);
      setMaxDocs(data.maxKnowledgeDocs || 10);
    }
  }, [tenantSlug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function addFaq(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/knowledge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "faq", question, answer, category }),
      });
      if (res.ok) {
        setQuestion("");
        setAnswer("");
        setMsg("FAQ agregada.");
        loadData();
      }
    } finally {
      setBusy(false);
    }
  }

  async function addDocument(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      let res: Response;
      if (docMode === "file" && file) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("title", docTitle || file.name);
        res = await fetch(`/api/tenants/${tenantSlug}/knowledge`, {
          method: "POST",
          body: fd,
        });
      } else {
        res = await fetch(`/api/tenants/${tenantSlug}/knowledge`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            docMode === "url"
              ? { kind: "url", title: docTitle, url: docUrl }
              : { kind: "text", title: docTitle, content: docContent }
          ),
        });
      }
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || "Error indexando documento");
      } else {
        setDocTitle("");
        setDocContent("");
        setDocUrl("");
        setFile(null);
        setMsg("Documento indexado correctamente en la base RAG.");
        loadData();
      }
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(kind: "faq" | "document", id: string) {
    await fetch(`/api/tenants/${tenantSlug}/knowledge?kind=${kind}&id=${id}`, {
      method: "DELETE",
    });
    loadData();
  }

  function startEditFaq(f: Faq) {
    setEditingFaqId(f.id);
    setEditCategory(f.category);
    setEditQuestion(f.question);
    setEditAnswer(f.answer);
  }

  async function saveEditFaq(e: React.FormEvent) {
    e.preventDefault();
    if (!editingFaqId) return;
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/knowledge`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "faq",
          id: editingFaqId,
          category: editCategory,
          question: editQuestion,
          answer: editAnswer,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg(data.error || "Error actualizando FAQ");
      } else {
        setEditingFaqId(null);
        setMsg("FAQ actualizada.");
        loadData();
      }
    } finally {
      setBusy(false);
    }
  }

  const headerByTab = {
    faqs: {
      title: "Preguntas frecuentes",
      subtitle: "Respuestas rápidas que tu asistente usa para contestar con precisión",
    },
    documents: {
      title: "Documentos RAG",
      subtitle: "Sube archivos PDF, TXT o URLs para entrenar la base de conocimiento",
    },
  } as const;
  const currentHeader = headerByTab[activeTab];

  return (
    <div className="space-y-6">
      <PageHeader title={currentHeader.title} subtitle={currentHeader.subtitle} />

      <UnderlineTabs
        tabs={[
          { id: "faqs", label: "Preguntas frecuentes", count: faqs.length },
          { id: "documents", label: "Documentos RAG", count: docs.length },
        ]}
        activeTab={activeTab}
        onChange={handleTabChange}
        className="lg:hidden"
      />

      {msg && <CalloutBanner tone="info">{msg}</CalloutBanner>}

      {activeTab === "faqs" && (
        <div className="grid grid-cols-1 gap-8 pt-2 lg:grid-cols-12">
          <form
            onSubmit={addFaq}
            className="h-fit space-y-4 rounded-2xl border border-app-border bg-white p-6 lg:col-span-5"
          >
            <h2 className="flex items-center gap-2 text-[16px] font-semibold text-app-ink">
              <BookOpen strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
              <span>Nueva pregunta frecuente</span>
            </h2>
            <div>
              <label className={labelClass}>Categoría</label>
              <input
                type="text"
                placeholder="Pagos, Horarios, Servicios"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Pregunta del paciente</label>
              <input
                type="text"
                required
                placeholder="¿Aceptan pagos con tarjeta?"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Respuesta oficial</label>
              <textarea
                required
                rows={4}
                placeholder="Respuesta oficial del consultorio"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                className={textareaClass}
              />
            </div>
            <button type="submit" disabled={busy} className={btnPrimary}>
              <Plus strokeWidth={1.75} className="h-4 w-4" />
              <span>Guardar FAQ</span>
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {faqs.length === 0 ? (
              <div className="rounded-2xl border border-app-border bg-white p-10 text-center text-[14px] text-app-muted">
                Aún no has agregado preguntas frecuentes
              </div>
            ) : (
              faqs.map((f) => (
                <div
                  key={f.id}
                  className="rounded-2xl border border-app-border bg-white p-5"
                >
                  {editingFaqId === f.id ? (
                    <form onSubmit={saveEditFaq} className="space-y-3">
                      <div>
                        <label className={labelClass}>Categoría</label>
                        <input
                          type="text"
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Pregunta</label>
                        <input
                          type="text"
                          required
                          value={editQuestion}
                          onChange={(e) => setEditQuestion(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Respuesta</label>
                        <textarea
                          required
                          rows={3}
                          value={editAnswer}
                          onChange={(e) => setEditAnswer(e.target.value)}
                          className={textareaClass}
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button type="submit" disabled={busy} className={btnPrimary}>
                          Guardar cambios
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingFaqId(null)}
                          className={btnSecondary}
                        >
                          Cancelar
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="relative flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <StatusBadge tone="neutral">{f.category}</StatusBadge>
                        <h3 className="mt-2.5 text-[15px] font-semibold text-app-ink">
                          {f.question}
                        </h3>
                        <p className="mt-1.5 text-[14px] leading-relaxed text-app-secondary">
                          {f.answer}
                        </p>
                      </div>
                      <div className="absolute -right-2 -top-2 flex shrink-0 items-center gap-1 sm:static">
                        <button
                          type="button"
                          onClick={() => startEditFaq(f)}
                          aria-label="Editar FAQ"
                          className="flex h-9 w-9 items-center justify-center rounded-full text-app-muted transition-colors hover:bg-app-raised hover:text-app-ink"
                        >
                          <Pencil strokeWidth={1.6} className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem("faq", f.id)}
                          aria-label="Eliminar FAQ"
                          className="flex h-9 w-9 items-center justify-center rounded-full text-app-muted transition-colors hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 strokeWidth={1.6} className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === "documents" && (
        <div className="grid grid-cols-1 gap-8 pt-2 lg:grid-cols-12">
          <form
            onSubmit={addDocument}
            className="h-fit space-y-4 rounded-2xl border border-app-border bg-white p-6 lg:col-span-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-[16px] font-semibold text-app-ink">
                <FileText strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
                <span>
                  Documentos{" "}
                  <span className="text-[13px] font-normal tabular-nums text-app-muted">
                    ({docs.length}/{maxDocs})
                  </span>
                </span>
              </h2>
              <div className="flex gap-1 rounded-full bg-app-raised p-1">
                {[
                  { id: "text", label: "Texto" },
                  { id: "file", label: "PDF / TXT" },
                  { id: "url", label: "URL" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setDocMode(m.id as typeof docMode)}
                    className={`h-7 rounded-full px-3 text-[12px] font-medium transition-colors ${
                      docMode === m.id
                        ? "bg-white text-app-ink shadow-sm"
                        : "text-app-secondary hover:text-app-ink"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className={labelClass}>Título del documento</label>
              <input
                type="text"
                placeholder="Ej. Lista de precios 2026"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                required={docMode !== "file"}
                className={inputClass}
              />
            </div>

            {docMode === "text" && (
              <div>
                <label className={labelClass}>Contenido</label>
                <textarea
                  required
                  rows={5}
                  placeholder="Pega políticas, lista de precios o manuales"
                  value={docContent}
                  onChange={(e) => setDocContent(e.target.value)}
                  className={textareaClass}
                />
              </div>
            )}

            {docMode === "url" && (
              <div>
                <label className={labelClass}>URL pública</label>
                <input
                  type="url"
                  required
                  placeholder="https://tuclinica.mx/preguntas-frecuentes"
                  value={docUrl}
                  onChange={(e) => setDocUrl(e.target.value)}
                  className={inputClass}
                />
              </div>
            )}

            {docMode === "file" && (
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-app-input bg-app-raised/40 p-6 text-[13px] text-app-secondary transition-colors hover:border-brand-600">
                <Upload strokeWidth={1.6} className="mb-2 h-5 w-5 text-brand-600" />
                <span className="font-medium text-app-ink">
                  {file ? file.name : "Seleccionar archivo .PDF, .TXT o .MD"}
                </span>
                <input
                  type="file"
                  accept=".pdf,.txt,.md"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>
            )}

            <button type="submit" disabled={busy} className={btnPrimary}>
              {busy ? (
                <Loader2 strokeWidth={1.75} className="h-4 w-4 animate-spin" />
              ) : (
                <Plus strokeWidth={1.75} className="h-4 w-4" />
              )}
              <span>Indexar documento</span>
            </button>
          </form>

          <div className="lg:col-span-7">
            <TableShell>
              <table className="stack-table w-full text-left text-[14px]">
                <thead className="border-b border-app-divider bg-white text-[13px] font-semibold text-app-secondary">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Documento</th>
                    <th className="px-5 py-3.5 font-semibold">Tipo</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Fragmentos</th>
                    <th className="px-5 py-3.5 font-semibold">Estado</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-app-divider">
                  {docs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-10 text-center text-[14px] text-app-muted"
                      >
                        No hay documentos indexados todavía
                      </td>
                    </tr>
                  ) : (
                    docs.map((d) => (
                      <tr key={d.id} className="hover:bg-app-raised/50">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2.5 font-medium text-app-ink">
                            {d.sourceType === "URL" ? (
                              <Globe strokeWidth={1.6} className="h-4 w-4 shrink-0 text-app-muted" />
                            ) : (
                              <FileText
                                strokeWidth={1.6}
                                className="h-4 w-4 shrink-0 text-app-muted"
                              />
                            )}
                            <span className="min-w-0 sm:truncate">{d.title}</span>
                          </div>
                        </td>
                        <td data-label="Tipo" className="px-5 py-4 text-[13px] text-app-secondary">
                          {d.sourceType}
                        </td>
                        <td data-label="Fragmentos" className="px-5 py-4 text-right tabular-nums text-app-secondary">
                          {d.chunkCount}
                        </td>
                        <td data-label="Estado" className="px-5 py-4">
                          <StatusBadge tone="active">{d.status}</StatusBadge>
                        </td>
                        <td data-label="Acción" className="stack-corner px-5 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => removeItem("document", d.id)}
                            aria-label="Eliminar documento"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-app-muted transition-colors hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 strokeWidth={1.6} className="h-4 w-4" />
                          </button>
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
