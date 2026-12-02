"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Users } from "lucide-react";
import {
  PageHeader,
  SearchPillInput,
  StatusBadge,
  TablePagination,
  TableShell,
} from "@/components/ui/brevo";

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

  useEffect(() => {
    fetch(`/api/tenants/${tenantSlug}/contacts`)
      .then((r) => r.json())
      .then((d) => setContacts(d.contacts || []));
  }, [tenantSlug]);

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

      <div>
        <SearchPillInput
          value={q}
          onChange={(val) => {
            setQ(val);
            setPage(1);
          }}
          placeholder="Busca contactos por nombre, correo o teléfono"
          className="w-full max-w-xs"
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
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-app-divider bg-white text-[13px] font-semibold text-app-secondary">
            <tr>
              <th className="px-5 py-3.5 font-semibold">Contacto</th>
              <th className="px-5 py-3.5 font-semibold">Correo y teléfono</th>
              <th className="px-5 py-3.5 font-semibold">Canales</th>
              <th className="px-5 py-3.5 text-right font-semibold">Chats</th>
              <th className="px-5 py-3.5 text-right font-semibold">Citas</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-app-divider">
            {paginated.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center text-[14px] text-app-muted">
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
                  <td className="px-5 py-4 font-medium text-app-ink">
                    {c.name || "Visitante"}
                  </td>
                  <td className="px-5 py-4 text-[13px] text-app-secondary">
                    <div>{c.email || "—"}</div>
                    <div className="mt-0.5 tabular-nums text-app-muted">{c.phone || "—"}</div>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex flex-wrap gap-1.5">
                      {c.whatsappId && <StatusBadge tone="active">WhatsApp</StatusBadge>}
                      {c.instagramId && <StatusBadge tone="neutral">Instagram</StatusBadge>}
                      {c.messengerId && <StatusBadge tone="neutral">Messenger</StatusBadge>}
                      {!c.whatsappId && !c.instagramId && !c.messengerId && (
                        <StatusBadge tone="neutral">Web</StatusBadge>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-4 text-right tabular-nums text-app-secondary">
                    {c._count.conversations}
                  </td>
                  <td className="px-5 py-4 text-right font-semibold tabular-nums text-brand-700">
                    {c._count.appointments}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </TableShell>
    </div>
  );
}
