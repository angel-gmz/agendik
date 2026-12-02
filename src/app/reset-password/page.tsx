"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { AtendikLogo } from "@/components/AtendikLogo";
import { CalloutBanner, btnPrimary, inputClass, labelClass } from "@/components/ui/brevo";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError("Las contraseñas no coinciden");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo restablecer la contraseña");
      } else {
        setDone(true);
        setTimeout(() => router.push("/login"), 2000);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-app-border bg-white p-8 shadow-[0_4px_24px_rgba(27,27,27,0.04)] sm:p-10">
      <div className="mb-7">
        <Link href="/" className="inline-block">
          <AtendikLogo variant="warm-green" />
        </Link>
        <h1 className="mt-6 text-[26px] font-semibold leading-tight tracking-[-0.02em] text-app-ink">
          Nueva contraseña
        </h1>
        <p className="mt-1.5 text-[14px] text-app-secondary">Define tu nueva contraseña de acceso</p>
      </div>

      {done ? (
        <div className="space-y-4">
          <CalloutBanner tone="success">
            Contraseña actualizada correctamente. Redirigiendo a iniciar sesión.
          </CalloutBanner>
          <Link href="/login" className={`${btnPrimary} w-full`}>
            Iniciar sesión
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={labelClass}>Nueva contraseña</label>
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
          <div>
            <label className={labelClass}>Confirmar contraseña</label>
            <input
              type="password"
              required
              minLength={6}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Repite tu contraseña"
              className={inputClass}
            />
          </div>
          {error && <CalloutBanner tone="danger">{error}</CalloutBanner>}
          <button type="submit" disabled={loading || !token} className={`${btnPrimary} w-full`}>
            {loading && <Loader2 strokeWidth={1.75} className="h-4 w-4 animate-spin" />}
            <span>Guardar nueva contraseña</span>
          </button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5faf7] px-4 py-12 text-app-ink">
      <Suspense fallback={<Loader2 strokeWidth={1.6} className="h-5 w-5 animate-spin text-app-muted" />}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
