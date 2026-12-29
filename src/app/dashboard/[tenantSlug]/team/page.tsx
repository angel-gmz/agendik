"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Check, Copy, Crown, Headphones, Loader2, Minus, ShieldCheck, Trash2 } from "lucide-react";
import {
  ALL_ROLES,
  INVITABLE_ROLES,
  ROLE_METADATA,
  TenantRoleKey,
  getRoleLabel,
} from "@/lib/roles";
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
  availabilityStatus?: "ONLINE" | "AWAY" | "OFFLINE";
  isOnline?: boolean;
  activeChats?: number;
  maxConcurrentChats?: number;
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

  async function handleMaxChatsChange(membershipId: string, maxConcurrentChats: number) {
    setMsg("");
    setErr("");
    const res = await fetch(`/api/tenants/${tenantSlug}/team`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ membershipId, maxConcurrentChats }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErr(data.error || "No se pudo actualizar el límite");
    } else {
      setMsg("Capacidad actualizada.");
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
        badge={<StatusBadge tone="neutral">Tu rol: {getRoleLabel(currentRole)}</StatusBadge>}
      />

      {msg && <CalloutBanner tone="success">{msg}</CalloutBanner>}
      {err && <CalloutBanner tone="danger">{err}</CalloutBanner>}

      {canManage && (
        <form
          onSubmit={handleInvite}
          className="space-y-4 rounded-2xl border border-app-border bg-white p-6"
        >
          <h2 className="text-[16px] font-semibold text-app-ink">Invitar nuevo miembro</h2>
          <div>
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
            <span className={labelClass}>Selecciona el rol y sus permisos</span>
            <div
              role="radiogroup"
              aria-label="Rol del nuevo miembro"
              className="mt-1.5 grid gap-3 sm:grid-cols-2"
            >
              {INVITABLE_ROLES.map((r) => {
                const meta = ROLE_METADATA[r];
                const selected = role === r;
                const Icon = r === "ADMIN" ? ShieldCheck : Headphones;
                return (
                  <button
                    key={r}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setRole(r)}
                    className={`flex flex-col rounded-xl border p-4 text-left transition-colors ${
                      selected
                        ? "border-brand-600 bg-brand-50/60 ring-1 ring-brand-600"
                        : "border-app-border bg-white hover:bg-app-raised/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Icon
                          strokeWidth={1.75}
                          className={`h-4 w-4 ${selected ? "text-brand-700" : "text-app-secondary"}`}
                        />
                        <span className="text-[14px] font-semibold text-app-ink">
                          {meta.label}
                        </span>
                      </div>
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          selected
                            ? "border-brand-600 bg-brand-600 text-white"
                            : "border-app-input bg-white"
                        }`}
                      >
                        {selected && <Check strokeWidth={2.5} className="h-2.5 w-2.5" />}
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] text-app-secondary">{meta.shortDescription}</p>
                    <ul className="mt-2.5 space-y-1">
                      {meta.permissions.map((perm) => (
                        <li
                          key={perm}
                          className="flex items-start gap-1.5 text-[12px] text-app-ink"
                        >
                          <Check
                            strokeWidth={2}
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600"
                          />
                          <span>{perm}</span>
                        </li>
                      ))}
                      {meta.restrictions?.map((rest) => (
                        <li
                          key={rest}
                          className="flex items-start gap-1.5 text-[12px] text-app-muted"
                        >
                          <Minus
                            strokeWidth={2}
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-app-muted"
                          />
                          <span>{rest}</span>
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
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

      {/* Permissions guide */}
      <div className="space-y-3">
        <h2 className="text-[16px] font-semibold text-app-ink">Permisos por rol</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {ALL_ROLES.map((roleKey: TenantRoleKey) => {
            const meta = ROLE_METADATA[roleKey];
            const Icon =
              roleKey === "OWNER" ? Crown : roleKey === "ADMIN" ? ShieldCheck : Headphones;
            return (
              <div
                key={roleKey}
                className="rounded-2xl border border-app-border bg-white p-5"
              >
                <div className="flex items-center gap-2">
                  <Icon strokeWidth={1.75} className="h-4 w-4 text-brand-700" />
                  <h3 className="text-[15px] font-semibold text-app-ink">{meta.label}</h3>
                </div>
                <p className="mt-1 text-[13px] text-app-secondary">{meta.shortDescription}</p>
                <ul className="mt-3 space-y-1.5">
                  {meta.permissions.map((perm) => (
                    <li
                      key={perm}
                      className="flex items-start gap-2 text-[13px] text-app-ink"
                    >
                      <Check
                        strokeWidth={2}
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600"
                      />
                      <span>{perm}</span>
                    </li>
                  ))}
                  {meta.restrictions?.map((rest) => (
                    <li
                      key={rest}
                      className="flex items-start gap-2 text-[13px] text-app-muted"
                    >
                      <Minus
                        strokeWidth={2}
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-app-muted"
                      />
                      <span>{rest}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      {/* Active members */}
      <div className="space-y-3">
        <h2 className="text-[16px] font-semibold text-app-ink">Miembros activos</h2>
        <TableShell>
          <table className="stack-table w-full text-left text-[14px]">
            <thead className="border-b border-app-divider bg-white text-[13px] font-semibold text-app-secondary">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Nombre</th>
                <th className="px-5 py-3.5 font-semibold">Correo</th>
                <th className="px-5 py-3.5 font-semibold">Estado</th>
                <th className="px-5 py-3.5 font-semibold">Carga / Máx.</th>
                <th className="px-5 py-3.5 font-semibold">Rol</th>
                {canManage && <th className="px-5 py-3.5 text-right font-semibold">Acción</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-app-divider">
              {members.map((m) => (
                <tr key={m.id} className="hover:bg-app-raised/50">
                  <td className="px-5 py-4 font-medium text-app-ink">{m.user.name}</td>
                  <td data-label="Correo" className="px-5 py-4 text-[13px] text-app-secondary">{m.user.email}</td>
                  <td data-label="Estado" className="px-5 py-4">
                    {m.isOnline ? (
                      <StatusBadge tone="active" dot>
                        Disponible
                      </StatusBadge>
                    ) : m.availabilityStatus === "AWAY" ? (
                      <StatusBadge tone="warning" dot>
                        Ausente
                      </StatusBadge>
                    ) : (
                      <StatusBadge tone="neutral" dot>
                        Desconectado
                      </StatusBadge>
                    )}
                  </td>
                  <td data-label="Carga / máx." className="px-5 py-4 text-[13px] tabular-nums text-app-secondary">
                    <div className="flex items-center gap-1.5">
                      <span>{m.activeChats ?? 0} /</span>
                      {canManage ? (
                        <select
                          aria-label={`Máximo de chats para ${m.user.name}`}
                          value={m.maxConcurrentChats ?? 5}
                          onChange={(e) => handleMaxChatsChange(m.id, Number(e.target.value))}
                          className="h-8 rounded-lg border border-app-input bg-white px-2 text-[12px] font-medium text-app-ink focus:border-brand-600 focus:outline-none"
                        >
                          {[1, 2, 3, 5, 8, 10, 15, 20].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span>{m.maxConcurrentChats ?? 5}</span>
                      )}
                    </div>
                  </td>
                  <td data-label="Rol" className="px-5 py-4">
                    {canManage ? (
                      <select
                        value={m.role}
                        onChange={(e) => handleRoleChange(m.id, e.target.value)}
                        className="h-9 rounded-lg border border-app-input bg-white px-2.5 text-[13px] font-medium text-app-ink focus:border-brand-600 focus:outline-none"
                      >
                        <option value="OWNER">Propietario</option>
                        <option value="ADMIN">Administrador</option>
                        <option value="AGENT">Asesor</option>
                      </select>
                    ) : (
                      <StatusBadge tone="neutral">{getRoleLabel(m.role)}</StatusBadge>
                    )}
                  </td>
                  {canManage && (
                    <td data-label="Acción" className="px-5 py-4 text-right">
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
            <table className="stack-table w-full text-left text-[14px]">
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
                    <td data-label="Rol" className="px-5 py-4">
                      <StatusBadge tone="neutral">{getRoleLabel(inv.role)}</StatusBadge>
                    </td>
                    {canManage && (
                      <td data-label="Acción" className="px-5 py-4 text-right">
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
