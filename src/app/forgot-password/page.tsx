"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { AtendikLogo } from "@/components/AtendikLogo";
import { CalloutBanner, btnPrimary, inputClass, labelClass } from "@/components/ui/brevo";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [devUrl, setDevUrl] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");
    setDevUrl("");
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Error enviando solicitud");
      } else {
        setMessage(data.message || "Solicitud enviada.");
        if (data.devResetUrl) setDevUrl(data.devResetUrl);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5faf7] px-4 py-12 text-app-ink">
      <div className="w-full max-w-md rounded-2xl border border-app-border bg-white p-8 shadow-[0_4px_24px_rgba(27,27,27,0.04)] sm:p-10">
        <div className="mb-7">
          <Link href="/" className="inline-block">
            <AtendikLogo variant="warm-green" />
          </Link>
          <h1 className="mt-6 text-[26px] font-semibold leading-tight tracking-[-0.02em] text-app-ink">
            Recuperar contraseña
          </h1>
          <p className="mt-1.5 text-[14px] text-app-secondary">
            Generaremos un enlace seguro para restablecer tu acceso
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={labelClass}>Correo electrónico</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@clinica.mx"
              className={inputClass}
            />
          </div>

          {error && <CalloutBanner tone="danger">{error}</CalloutBanner>}
          {message && <CalloutBanner tone="success">{message}</CalloutBanner>}
          {devUrl && (
            <CalloutBanner tone="info" title="Enlace directo (modo desarrollo / sin SMTP)">
              <Link href={devUrl} className="block break-all font-mono text-[12px] text-brand-700 underline">
                {devUrl}
              </Link>
            </CalloutBanner>
          )}

          <button type="submit" disabled={loading} className={`${btnPrimary} w-full`}>
            {loading && <Loader2 strokeWidth={1.75} className="h-4 w-4 animate-spin" />}
            <span>Enviar enlace de recuperación</span>
          </button>
        </form>

        <Link
          href="/login"
          className="mt-6 inline-flex items-center gap-2 text-[14px] font-medium text-brand-700 hover:underline"
        >
          <ArrowLeft strokeWidth={1.75} className="h-4 w-4" />
          <span>Volver a iniciar sesión</span>
        </Link>
      </div>
    </div>
  );
}
