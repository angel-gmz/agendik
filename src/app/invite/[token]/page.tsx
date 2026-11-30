"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, CheckCircle2 } from "lucide-react";
import { AtendikLogo } from "@/components/AtendikLogo";

interface InviteInfo {
  email: string;
  role: string;
  tenantName: string;
  tenantSlug: string;
  expired: boolean;
  accepted: boolean;
  userExists: boolean;
}

export default function AcceptInvitePage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch(`/api/invitations/${token}/accept`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) setError(d.error || "Invitación inválida");
        else setInfo(d);
      })
      .finally(() => setLoading(false));
  }, [token]);

  async function handleAccept(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch(`/api/invitations/${token}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo aceptar la invitación");
        setSubmitting(false);
        return;
      }
      router.push(`/dashboard/${data.tenantSlug}`);
    } catch {
      setError("Error de conexión");
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-warm-bg text-warm-muted">
        <Loader2 strokeWidth={1.5} className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-warm-bg px-4 py-12 text-warm-ink">
      <div className="w-full max-w-md rounded-2xl border border-warm-border bg-warm-card p-8 shadow-[0_1px_2px_rgba(31,27,22,0.05)]">
        <div className="mb-6">
          <Link href="/" className="inline-block">
            <AtendikLogo tone="warm" />
          </Link>
          <h1 className="mt-5 text-2xl font-medium tracking-[-0.015em] text-warm-ink">
            Invitación al equipo
          </h1>
          <p className="mt-1 text-sm text-warm-secondary">
            {info ? `Consultorio: ${info.tenantName}` : "Verificando enlace"}
          </p>
        </div>

        {!info || info.expired || info.accepted ? (
          <div className="space-y-4 text-sm text-warm-secondary">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
              {error ||
                (info?.accepted
                  ? "Esta invitación ya fue aceptada."
                  : "Esta invitación ha expirado.")}
            </div>
            <Link
              href="/login"
              className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-brand-600 px-4 text-sm font-medium text-white transition-colors duration-150 ease-unslop hover:bg-brand-700"
            >
              Ir a iniciar sesión
            </Link>
          </div>
        ) : (
          <form onSubmit={handleAccept} className="space-y-4">
            <div className="rounded-xl border border-warm-border bg-warm-bg p-3.5 text-xs leading-relaxed text-warm-secondary">
              Has sido invitado a <span className="font-medium text-warm-ink">{info.tenantName}</span>{" "}
              como <span className="font-mono text-warm-ink">{info.role}</span> con el correo{" "}
              <span className="font-mono text-warm-ink">{info.email}</span>.
            </div>

            {!info.userExists && (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-warm-ink">Tu nombre</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nombre completo"
                  className="h-10 w-full rounded-lg border border-warm-border bg-white px-3 text-sm text-warm-ink focus:border-brand-600 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-sm font-medium text-warm-ink">
                {info.userExists ? "Tu contraseña actual" : "Crea una contraseña"}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="h-10 w-full rounded-lg border border-warm-border bg-white px-3 text-sm text-warm-ink focus:border-brand-600 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white transition-colors duration-150 ease-unslop hover:bg-brand-700 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 strokeWidth={1.5} className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 strokeWidth={1.5} className="h-4 w-4" />
              )}
              <span>Aceptar invitación y entrar</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
