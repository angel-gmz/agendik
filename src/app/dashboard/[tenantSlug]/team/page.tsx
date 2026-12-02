"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Check, Copy, Loader2, Trash2 } from "lucide-react";
import {
  CalloutBanner,
  PageHeader,
  StatusBadge,
  TableShell,
  btnDangerGhost,
  btnPrimary,
  btnSoft,
  inputClass,
  labelClass,
} from "@/components/ui/brevo";

interface MemberRow {
  id: string;
  role: "OWNER" | "ADMIN" | "AGENT";
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
}

interface InvitationRow {
  id: string;
  email: string;
  role: "OWNER" | "ADMIN" | "AGENT";
  token: string;
  expiresAt: string;
}

export default function TeamPage() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [invitations, setInvitations] = useState<InvitationRow[]>([]);
  const [currentRole, setCurrentRole] = useState<string>("AGENT");
  const [maxTeamMembers, setMaxTeamMembers] = useState<number>(2);
  const [planName, setPlanName] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"ADMIN" | "AGENT">("AGENT");
  const [submitting, setSubmitting] = useState(false);
  const [inviteUrl, setInviteUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const loadTeam = useCallback(async () => {
    const res = await fetch(`/api/tenants/${tenantSlug}/team`);
    if (res.ok) {
      const data = await res.json();
      setMembers(data.members || []);
      setInvitations(data.invitations || []);
      setCurrentRole(data.currentRole || "AGENT");
      setMaxTeamMembers(data.maxTeamMembers || 2);
      setPlanName(data.planName || "");
    }
    setLoading(false);
  }, [tenantSlug]);

  useEffect(() => {
    loadTeam();
  }, [loadTeam]);

  const canManage = currentRole === "OWNER" || currentRole === "ADMIN";

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMsg("");
    setErr("");
    setInviteUrl("");
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/team`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "No se pudo invitar al miembro");
      } else {
        setEmail("");
        setInviteUrl(data.inviteUrl || "");
        setMsg("Invitación creada. Comparte el enlace seguro con el asesor.");
        loadTeam();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleChange(membershipId: string, nextRole: string) {
    setMsg("");
    setErr("");
    const res = await fetch(`/api/tenants/${tenantSlug}/team`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ membershipId, role: nextRole }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErr(data.error || "No se pudo cambiar el rol");
    } else {
      setMsg("Rol actualizado.");
      loadTeam();
    }
  }

  async function handleDelete(params: { membershipId?: string; invitationId?: string }) {
    setMsg("");
    setErr("");
    const qs = params.membershipId
      ? `membershipId=${encodeURIComponent(params.membershipId)}`
      : `invitationId=${encodeURIComponent(params.invitationId || "")}`;
    const res = await fetch(`/api/tenants/${tenantSlug}/team?${qs}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErr(data.error || "No se pudo eliminar");
    } else {
      setMsg("Registro eliminado.");
      loadTeam();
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
    <div className="space-y-6">
      <PageHeader
        title="Equipo y roles"
        subtitle={
          <>
            Invita asesores para atender el inbox y controla permisos (
            <span className="font-medium tabular-nums text-app-ink">
              {members.length}/{maxTeamMembers}
            </span>{" "}
            en plan {planName})
          </>
        }
        badge={<StatusBadge tone="neutral">Tu rol: {currentRole}</StatusBadge>}
      />

      {msg && <CalloutBanner tone="success">{msg}</CalloutBanner>}
      {err && <CalloutBanner tone="danger">{err}</CalloutBanner>}

      {canManage && (
        <form
          onSubmit={handleInvite}
          className="space-y-4 rounded-2xl border border-app-border bg-white p-6"
        >
          <h2 className="text-[16px] font-semibold text-app-ink">Invitar nuevo miembro</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className={labelClass}>Correo electrónico</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="asesor@clinica.mx"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Rol</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as "ADMIN" | "AGENT")}
                className={inputClass}
              >
                <option value="AGENT">AGENT (Inbox, citas y contactos)</option>
                <option value="ADMIN">ADMIN (Configuración, canales y plan)</option>
              </select>
            </div>
          </div>
          <button type="submit" disabled={submitting} className={btnPrimary}>
            {submitting && <Loader2 strokeWidth={1.75} className="h-4 w-4 animate-spin" />}
            <span>Generar enlace de invitación</span>
          </button>

          {inviteUrl && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-brand-200 bg-brand-50 p-3.5 text-[13px]">
              <code className="min-w-0 flex-1 truncate font-mono text-app-ink">{inviteUrl}</code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(inviteUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className={btnSoft}
              >
                {copied ? (
                  <Check strokeWidth={1.75} className="h-4 w-4" />
                ) : (
                  <Copy strokeWidth={1.75} className="h-4 w-4" />
                )}
                <span>{copied ? "Copiado" : "Copiar enlace"}</span>
              </button>
            </div>
          )}
        </form>
      )}

      {/* Active members */}
      <div className="space-y-3">
        <h2 className="text-[16px] font-semibold text-app-ink">Miembros activos</h2>
        <TableShell>
          <table className="w-full text-left text-[14px]">
            <thead className="border-b border-app-divider bg-white text-[13px] font-semibold text-app-secondary">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Nombre</th>
                <th className="px-5 py-3.5 font-semibold">Correo</th>
                <th className="px-5 py-3.5 font-semibold">Rol</th>
                {canManage && <th className="px-5 py-3.5 text-right font-semibold">Acción</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-app-divider">
              {members.map((m) => (
                <tr key={m.id} className="hover:bg-app-raised/50">
                  <td className="px-5 py-4 font-medium text-app-ink">{m.user.name}</td>
                  <td className="px-5 py-4 text-[13px] text-app-secondary">{m.user.email}</td>
                  <td className="px-5 py-4">
                    {canManage ? (
                      <select
                        value={m.role}
                        onChange={(e) => handleRoleChange(m.id, e.target.value)}
                        className="h-9 rounded-lg border border-app-input bg-white px-2.5 text-[13px] font-medium text-app-ink focus:border-brand-600 focus:outline-none"
                      >
                        <option value="OWNER">OWNER</option>
                        <option value="ADMIN">ADMIN</option>
                        <option value="AGENT">AGENT</option>
                      </select>
                    ) : (
                      <StatusBadge tone="neutral">{m.role}</StatusBadge>
                    )}
                  </td>
                  {canManage && (
                    <td className="px-5 py-4 text-right">
                      {m.role !== "OWNER" && (
                        <button
                          type="button"
                          onClick={() => handleDelete({ membershipId: m.id })}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-app-muted transition-colors hover:bg-red-50 hover:text-red-700"
                          title="Remover miembro"
                          aria-label="Remover miembro"
                        >
                          <Trash2 strokeWidth={1.6} className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      </div>

      {/* Pending invitations */}
      {invitations.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-[16px] font-semibold text-app-ink">Invitaciones pendientes</h2>
          <TableShell>
            <table className="w-full text-left text-[14px]">
              <thead className="border-b border-app-divider bg-white text-[13px] font-semibold text-app-secondary">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Correo invitado</th>
                  <th className="px-5 py-3.5 font-semibold">Rol</th>
                  {canManage && <th className="px-5 py-3.5 text-right font-semibold">Acción</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-app-divider">
                {invitations.map((inv) => (
                  <tr key={inv.id} className="hover:bg-app-raised/50">
                    <td className="px-5 py-4 font-medium text-app-ink">{inv.email}</td>
                    <td className="px-5 py-4">
                      <StatusBadge tone="neutral">{inv.role}</StatusBadge>
                    </td>
                    {canManage && (
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete({ invitationId: inv.id })}
                          className={btnDangerGhost}
                        >
                          Revocar
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
        </div>
      )}
    </div>
  );
}
