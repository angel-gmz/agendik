"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Trash2, Copy, Check, Loader2 } from "lucide-react";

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
        <Loader2 strokeWidth={1.5} className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.015em] text-app-ink">Equipo y roles</h1>
          <p className="mt-1 text-sm text-app-secondary">
            Invita asesores para atender el inbox y controla permisos (
            <span className="font-mono tabular-nums">
              {members.length}/{maxTeamMembers}
            </span>{" "}
            en plan {planName})
          </p>
        </div>
        <span className="rounded-md border border-app-border bg-app-card px-2.5 py-1 font-mono text-xs text-app-secondary">
          Tu rol: {currentRole}
        </span>
      </div>

      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {err}
        </div>
      )}

      {canManage && (
        <form
          onSubmit={handleInvite}
          className="space-y-4 rounded-xl border border-app-border bg-app-card p-6"
        >
          <h2 className="text-base font-medium text-app-ink">Invitar nuevo miembro</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="asesor@clinica.mx"
              className="h-9 rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none sm:col-span-2"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as "ADMIN" | "AGENT")}
              className="h-9 rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            >
              <option value="AGENT">AGENT (Inbox, citas y contactos)</option>
              <option value="ADMIN">ADMIN (Configuración, canales y plan)</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-600 px-4 text-xs font-medium text-white transition-colors duration-150 ease-unslop hover:bg-brand-700 disabled:opacity-50"
          >
            {submitting && <Loader2 strokeWidth={1.5} className="h-4 w-4 animate-spin" />}
            <span>Generar enlace de invitación</span>
          </button>

          {inviteUrl && (
            <div className="flex items-center gap-2 rounded-lg border border-app-border bg-app-bg p-3 text-xs">
              <code className="flex-1 truncate font-mono text-app-ink">{inviteUrl}</code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(inviteUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-600 px-3 font-medium text-white transition-colors duration-150 ease-unslop hover:bg-brand-700"
              >
                {copied ? (
                  <Check strokeWidth={1.5} className="h-3.5 w-3.5" />
                ) : (
                  <Copy strokeWidth={1.5} className="h-3.5 w-3.5" />
                )}
                <span>{copied ? "Copiado" : "Copiar"}</span>
              </button>
            </div>
          )}
        </form>
      )}

      {/* Active members */}
      <div className="rounded-xl border border-app-border bg-app-card p-6">
        <h2 className="mb-4 text-base font-medium text-app-ink">Miembros activos</h2>
        <div className="divide-y divide-app-border">
          {members.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <div className="text-sm font-medium text-app-ink">{m.user.name}</div>
                <div className="font-mono text-xs text-app-muted">{m.user.email}</div>
              </div>
              <div className="flex items-center gap-2">
                {canManage ? (
                  <select
                    value={m.role}
                    onChange={(e) => handleRoleChange(m.id, e.target.value)}
                    className="h-8 rounded-lg border border-app-border bg-white px-2.5 font-mono text-xs text-app-ink focus:border-brand-600 focus:outline-none"
                  >
                    <option value="OWNER">OWNER</option>
                    <option value="ADMIN">ADMIN</option>
                    <option value="AGENT">AGENT</option>
                  </select>
                ) : (
                  <span className="rounded-md bg-app-raised px-2 py-1 font-mono text-xs text-app-secondary">
                    {m.role}
                  </span>
                )}
                {canManage && m.role !== "OWNER" && (
                  <button
                    type="button"
                    onClick={() => handleDelete({ membershipId: m.id })}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-app-muted transition-colors duration-150 ease-unslop hover:bg-red-50 hover:text-red-600"
                    title="Remover miembro"
                    aria-label="Remover miembro"
                  >
                    <Trash2 strokeWidth={1.5} className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Pending invitations */}
      {invitations.length > 0 && (
        <div className="rounded-xl border border-app-border bg-app-card p-6">
          <h2 className="mb-4 text-base font-medium text-app-ink">Invitaciones pendientes</h2>
          <div className="divide-y divide-app-border">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs first:pt-0 last:pb-0"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-app-ink">{inv.email}</span>
                  <span className="rounded-md bg-app-raised px-2 py-0.5 font-mono text-[11px] text-app-secondary">
                    {inv.role}
                  </span>
                </div>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => handleDelete({ invitationId: inv.id })}
                    className="font-medium text-red-600 hover:underline"
                  >
                    Revocar
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
