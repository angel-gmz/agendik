"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { AtendikLogo } from "@/components/AtendikLogo";
import { CalloutBanner, btnPrimary, inputClass, labelClass } from "@/components/ui/brevo";
import { getRoleLabel } from "@/lib/roles";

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
      <div className="flex min-h-screen items-center justify-center bg-[#f5faf7] text-app-muted">
        <Loader2 strokeWidth={1.6} className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5faf7] px-4 py-12 text-app-ink">
      <div className="w-full max-w-md rounded-2xl border border-app-border bg-white p-8 shadow-[0_4px_24px_rgba(27,27,27,0.04)] sm:p-10">
        <div className="mb-7">
          <Link href="/" className="inline-block">
            <AtendikLogo variant="warm-green" />
          </Link>
          <h1 className="mt-6 text-[26px] font-semibold leading-tight tracking-[-0.02em] text-app-ink">
            Invitación al equipo
          </h1>
          <p className="mt-1.5 text-[14px] text-app-secondary">
            {info ? `Consultorio: ${info.tenantName}` : "Verificando enlace"}
          </p>
        </div>

        {!info || info.expired || info.accepted ? (
          <div className="space-y-4">
            <CalloutBanner tone="warning">
              {error ||
                (info?.accepted
                  ? "Esta invitación ya fue aceptada."
                  : "Esta invitación ha expirado.")}
            </CalloutBanner>
            <Link href="/login" className={`${btnPrimary} w-full`}>
              Ir a iniciar sesión
            </Link>
          </div>
        ) : (
          <form onSubmit={handleAccept} className="space-y-4">
            <CalloutBanner tone="info">
              Has sido invitado a{" "}
              <span className="font-semibold text-app-ink">{info.tenantName}</span> como{" "}
              <span className="font-medium text-app-ink">{getRoleLabel(info.role)}</span> con el correo{" "}
              <span className="font-medium text-app-ink">{info.email}</span>.
            </CalloutBanner>

            {!info.userExists && (
              <div>
                <label className={labelClass}>Tu nombre</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nombre completo"
                  className={inputClass}
                />
              </div>
            )}

            <div>
              <label className={labelClass}>
                {info.userExists ? "Tu contraseña actual" : "Crea una contraseña"}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className={inputClass}
              />
            </div>

            {error && <CalloutBanner tone="danger">{error}</CalloutBanner>}

            <button type="submit" disabled={submitting} className={`${btnPrimary} w-full`}>
              {submitting ? (
                <Loader2 strokeWidth={1.75} className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 strokeWidth={1.75} className="h-4 w-4" />
              )}
              <span>Aceptar invitación y entrar</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
