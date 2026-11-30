"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { BookOpen, FileText, Globe, Plus, Trash2, Upload, Loader2 } from "lucide-react";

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
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [docs, setDocs] = useState<KnowledgeDoc[]>([]);
  const [maxDocs, setMaxDocs] = useState(10);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  // FAQ form
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [category, setCategory] = useState("General");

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-medium tracking-[-0.015em] text-app-ink">
          Base de conocimiento
        </h1>
        <p className="mt-1 text-sm text-app-secondary">
          Entrena a tu recepcionista con preguntas frecuentes y documentos PDF, TXT o URLs
        </p>
      </div>

      {msg && (
        <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900">
          {msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* FAQs Section */}
        <div className="space-y-4">
          <form
            onSubmit={addFaq}
            className="space-y-3 rounded-xl border border-app-border bg-app-card p-5"
          >
            <h2 className="flex items-center gap-2 text-base font-medium text-app-ink">
              <BookOpen strokeWidth={1.5} className="h-4 w-4 text-app-muted" />
              <span>Nueva pregunta frecuente</span>
            </h2>
            <input
              type="text"
              placeholder="Categoría (ej. Pagos, Horarios, Servicios)"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            />
            <input
              type="text"
              required
              placeholder="Pregunta del paciente"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            />
            <textarea
              required
              rows={3}
              placeholder="Respuesta oficial del consultorio"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              className="w-full rounded-lg border border-app-border bg-white px-3 py-2 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-4 text-xs font-medium text-white transition-colors duration-150 ease-unslop hover:bg-brand-700 disabled:opacity-50"
            >
              <Plus strokeWidth={1.5} className="h-4 w-4" />
              <span>Guardar FAQ</span>
            </button>
          </form>

          <div className="space-y-3">
            {faqs.map((f) => (
              <div
                key={f.id}
                className="rounded-xl border border-app-border bg-app-card p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="rounded-md bg-app-raised px-2 py-0.5 font-mono text-[11px] text-app-secondary">
                      {f.category}
                    </span>
                    <h3 className="mt-2 text-sm font-medium text-app-ink">{f.question}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-app-secondary">{f.answer}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem("faq", f.id)}
                    aria-label="Eliminar FAQ"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-app-muted transition-colors duration-150 ease-unslop hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 strokeWidth={1.5} className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* RAG Documents Section */}
        <div className="space-y-4">
          <form
            onSubmit={addDocument}
            className="space-y-3 rounded-xl border border-app-border bg-app-card p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-medium text-app-ink">
                <FileText strokeWidth={1.5} className="h-4 w-4 text-app-muted" />
                <span>
                  Documentos{" "}
                  <span className="font-mono text-xs text-app-muted">
                    ({docs.length}/{maxDocs})
                  </span>
                </span>
              </h2>
              <div className="flex gap-1">
                {[
                  { id: "text", label: "Texto" },
                  { id: "file", label: "PDF / TXT" },
                  { id: "url", label: "URL" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setDocMode(m.id as typeof docMode)}
                    className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors duration-150 ease-unslop ${
                      docMode === m.id
                        ? "bg-brand-600 text-white"
                        : "bg-app-raised text-app-secondary hover:text-app-ink"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <input
              type="text"
              placeholder="Título del documento"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              required={docMode !== "file"}
              className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            />

            {docMode === "text" && (
              <textarea
                required
                rows={4}
                placeholder="Pega políticas, lista de precios o manuales"
                value={docContent}
                onChange={(e) => setDocContent(e.target.value)}
                className="w-full rounded-lg border border-app-border bg-white px-3 py-2 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
              />
            )}

            {docMode === "url" && (
              <input
                type="url"
                required
                placeholder="https://tuclinica.mx/preguntas-frecuentes"
                value={docUrl}
                onChange={(e) => setDocUrl(e.target.value)}
                className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
              />
            )}

            {docMode === "file" && (
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-neutral-300 bg-app-bg p-5 text-xs text-app-secondary transition-colors duration-150 ease-unslop hover:border-brand-600">
                <Upload strokeWidth={1.5} className="mb-1.5 h-4 w-4 text-app-muted" />
                <span>{file ? file.name : "Seleccionar archivo .PDF o .TXT"}</span>
                <input
                  type="file"
                  accept=".pdf,.txt,.md"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>
            )}

            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-4 text-xs font-medium text-white transition-colors duration-150 ease-unslop hover:bg-brand-700 disabled:opacity-50"
            >
              {busy ? (
                <Loader2 strokeWidth={1.5} className="h-4 w-4 animate-spin" />
              ) : (
                <Plus strokeWidth={1.5} className="h-4 w-4" />
              )}
              <span>Indexar documento</span>
            </button>
          </form>

          <div className="space-y-3">
            {docs.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-app-border bg-app-card p-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {d.sourceType === "URL" ? (
                      <Globe strokeWidth={1.5} className="h-4 w-4 shrink-0 text-app-muted" />
                    ) : (
                      <FileText strokeWidth={1.5} className="h-4 w-4 shrink-0 text-app-muted" />
                    )}
                    <span className="truncate text-sm font-medium text-app-ink">{d.title}</span>
                  </div>
                  <div className="mt-1 font-mono text-xs text-app-muted">
                    {d.sourceType} · {d.chunkCount} fragmentos ·{" "}
                    <span className="text-emerald-700">{d.status}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeItem("document", d.id)}
                  aria-label="Eliminar documento"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-app-muted transition-colors duration-150 ease-unslop hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 strokeWidth={1.5} className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
