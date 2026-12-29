"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Pencil, Users, X } from "lucide-react";
import {
  CalloutBanner,
  PageHeader,
  SearchPillInput,
  StatusBadge,
  TablePagination,
  TableShell,
  btnPrimary,
  btnSecondary,
  inputClass,
  labelClass,
  textareaClass,
} from "@/components/ui/brevo";
import {
  validateOptionalEmail,
  validateOptionalPhone,
  validateRequiredName,
} from "@/lib/validation";

interface ContactRow {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  whatsappId: string | null;
  instagramId: string | null;
  messengerId: string | null;
  notes: string | null;
  _count: { conversations: number; appointments: number };
}

export default function ContactsPage() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [feedback, setFeedback] = useState<{ tone: "success" | "danger"; text: string } | null>(
    null
  );

  // Edit contact modal state
  const [editing, setEditing] = useState<ContactRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editError, setEditError] = useState("");
  const [saving, setSaving] = useState(false);

  const loadContacts = useCallback(async () => {
    const res = await fetch(`/api/tenants/${tenantSlug}/contacts`);
    if (res.status === 401) {
      window.location.replace("/login");
      return;
    }
    if (res.ok) {
      const d = await res.json();
      setContacts(d.contacts || []);
    }
  }, [tenantSlug]);

  useEffect(() => {
    loadContacts();
  }, [loadContacts]);

  function openEdit(c: ContactRow) {
    setEditing(c);
    setEditName(c.name || "");
    setEditEmail(c.email || "");
    setEditPhone(c.phone || "");
    setEditNotes(c.notes || "");
    setEditError("");
    setFeedback(null);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setEditError("");
    setFeedback(null);

    let validName: string;
    let validEmail: string | null;
    let validPhone: string | null;
    try {
      validName = validateRequiredName(editName);
      validEmail = validateOptionalEmail(editEmail);
      validPhone = validateOptionalPhone(editPhone);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Datos de contacto inválidos.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/contacts`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing.id,
          name: validName,
          email: validEmail,
          phone: validPhone,
          notes: editNotes.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setEditError(data.error || "No se pudo actualizar el contacto");
      } else {
        setEditing(null);
        setEditError("");
        setFeedback({ tone: "success", text: "Contacto actualizado correctamente." });
        loadContacts();
      }
    } finally {
      setSaving(false);
    }
  }

  const filtered = contacts.filter((c) => {
    if (!q.trim()) return true;
    const hay = `${c.name || ""} ${c.email || ""} ${c.phone || ""}`.toLowerCase();
    return hay.includes(q.toLowerCase());
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contactos"
        subtitle="Clientes capturados desde Web, WhatsApp, Instagram y Messenger"
      />

      {feedback && <CalloutBanner tone={feedback.tone}>{feedback.text}</CalloutBanner>}

      <div>
        <SearchPillInput
          value={q}
          onChange={(val) => {
            setQ(val);
            setPage(1);
          }}
          placeholder="Busca contactos por nombre, correo o teléfono"
          className="w-full sm:max-w-xs"
        />
      </div>

      <TableShell
        footer={
          <TablePagination
            totalItems={filtered.length}
            page={safePage}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(next) => {
              setPageSize(next);
              setPage(1);
            }}
          />
        }
      >
        <table className="stack-table w-full text-left text-[14px]">
          <thead className="border-b border-app-divider bg-white text-[13px] font-semibold text-app-secondary">
            <tr>
              <th className="px-5 py-3.5 font-semibold">Contacto</th>
              <th className="px-5 py-3.5 font-semibold">Correo y teléfono</th>
              <th className="px-5 py-3.5 font-semibold">Canales</th>
              <th className="px-5 py-3.5 text-right font-semibold">Chats</th>
              <th className="px-5 py-3.5 text-right font-semibold">Citas</th>
              <th className="px-5 py-3.5 text-right font-semibold">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-app-divider">
            {paginated.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-[14px] text-app-muted">
                  <Users strokeWidth={1.6} className="mx-auto mb-2.5 h-5 w-5" />
                  No se encontraron contactos
                </td>
              </tr>
            ) : (
              paginated.map((c) => (
                <tr
                  key={c.id}
                  className="transition-colors duration-150 hover:bg-app-raised/50"
                >
                  <td className="px-5 py-4">
                    <div className="font-medium text-app-ink">{c.name || "Visitante"}</div>
                    {c.notes && (
                      <div className="mt-0.5 max-w-[260px] truncate text-[12px] text-app-muted">
                        {c.notes}
                      </div>
                    )}
                  </td>
                  <td data-label="Correo y teléfono" className="px-5 py-4 text-[13px] text-app-secondary">
                    <div>{c.email || "—"}</div>
                    <div className="mt-0.5 tabular-nums text-app-muted">{c.phone || "—"}</div>
                  </td>
                  <td data-label="Canales" className="px-5 py-4">
                    <div className="flex flex-wrap gap-1.5">
                      {c.whatsappId && <StatusBadge tone="active">WhatsApp</StatusBadge>}
                      {c.instagramId && <StatusBadge tone="neutral">Instagram</StatusBadge>}
                      {c.messengerId && <StatusBadge tone="neutral">Messenger</StatusBadge>}
                      {!c.whatsappId && !c.instagramId && !c.messengerId && (
                        <StatusBadge tone="neutral">Web</StatusBadge>
                      )}
                    </div>
                  </td>
                  <td data-label="Chats" className="px-5 py-4 text-right tabular-nums text-app-secondary">
                    {c._count.conversations}
                  </td>
                  <td data-label="Citas" className="px-5 py-4 text-right font-semibold tabular-nums text-brand-700">
                    {c._count.appointments}
                  </td>
                  <td data-label="Acciones" className="stack-corner px-5 py-4 text-right">
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      aria-label={`Editar contacto ${c.name || ""}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-app-muted transition-colors hover:bg-app-raised hover:text-app-ink"
                    >
                      <Pencil strokeWidth={1.6} className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </TableShell>

      {/* Edit Contact Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={saveEdit}
            noValidate
            className="w-full max-w-md space-y-4 rounded-2xl border border-app-border bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-app-divider pb-3">
              <h2 className="text-[17px] font-semibold text-app-ink">Editar contacto</h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Cerrar"
                className="flex h-8 w-8 items-center justify-center rounded-full text-app-muted hover:bg-app-raised hover:text-app-ink"
              >
                <X strokeWidth={1.75} className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label htmlFor="edit-contact-name" className={labelClass}>
                Nombre *
              </label>
              <input
                id="edit-contact-name"
                type="text"
                required
                aria-required="true"
                value={editName}
                onChange={(e) => {
                  setEditName(e.target.value);
                  setEditError("");
                }}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="edit-contact-email" className={labelClass}>
                Correo
              </label>
              <input
                id="edit-contact-email"
                type="email"
                value={editEmail}
                onChange={(e) => {
                  setEditEmail(e.target.value);
                  setEditError("");
                }}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="edit-contact-phone" className={labelClass}>
                Teléfono
              </label>
              <input
                id="edit-contact-phone"
                type="tel"
                placeholder="+52 55 1234 5678"
                value={editPhone}
                onChange={(e) => {
                  setEditPhone(e.target.value);
                  setEditError("");
                }}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="edit-contact-notes" className={labelClass}>
                Notas
              </label>
              <textarea
                id="edit-contact-notes"
                rows={3}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className={textareaClass}
              />
            </div>
            {editError && (
              <div
                role="alert"
                className="rounded-xl bg-[#fef2f2] px-3.5 py-2.5 text-[13px] text-red-900"
              >
                {editError}
              </div>
            )}
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className={btnSecondary}
              >
                Cancelar
              </button>
              <button type="submit" disabled={saving} className={btnPrimary}>
                {saving ? "Guardando..." : "Guardar cambios"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
