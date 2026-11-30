"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Search, Users } from "lucide-react";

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.015em] text-app-ink">Contactos</h1>
          <p className="mt-1 text-sm text-app-secondary">
            Clientes capturados desde Web, WhatsApp, Instagram y Messenger
          </p>
        </div>
        <div className="relative">
          <Search
            strokeWidth={1.5}
            className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-app-muted"
          />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar"
            className="h-9 w-64 rounded-lg border border-app-border bg-app-card pl-9 pr-3 text-sm text-app-ink transition-colors duration-150 ease-unslop focus:border-brand-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-app-border bg-app-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-app-border bg-app-bg text-xs font-medium text-app-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Contacto</th>
              <th className="px-4 py-3 font-medium">Correo y teléfono</th>
              <th className="px-4 py-3 font-medium">Canales</th>
              <th className="px-4 py-3 text-right font-medium">Chats</th>
              <th className="px-4 py-3 text-right font-medium">Citas</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-app-border">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-app-muted">
                  <Users strokeWidth={1.5} className="mx-auto mb-2 h-4 w-4" />
                  No se encontraron contactos
                </td>
              </tr>
            ) : (
              filtered.map((c) => (
                <tr
                  key={c.id}
                  className="transition-colors duration-150 ease-unslop hover:bg-app-bg"
                >
                  <td className="px-4 py-3 font-medium text-app-ink">{c.name || "Visitante"}</td>
                  <td className="px-4 py-3 text-xs text-app-secondary">
                    <div>{c.email || "—"}</div>
                    <div className="font-mono text-app-muted">{c.phone || "—"}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                      {c.whatsappId && (
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-800">
                          WA
                        </span>
                      )}
                      {c.instagramId && (
                        <span className="rounded-md bg-app-raised px-2 py-0.5 text-app-secondary">
                          IG
                        </span>
                      )}
                      {c.messengerId && (
                        <span className="rounded-md bg-app-raised px-2 py-0.5 text-app-secondary">
                          FB
                        </span>
                      )}
                      {!c.whatsappId && !c.instagramId && !c.messengerId && (
                        <span className="rounded-md bg-app-raised px-2 py-0.5 text-app-muted">
                          Web
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-app-secondary">
                    {c._count.conversations}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-brand-700">
                    {c._count.appointments}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
