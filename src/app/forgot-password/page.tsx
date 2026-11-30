"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, ArrowLeft } from "lucide-react";
import { AtendikLogo } from "@/components/AtendikLogo";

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
    <div className="flex min-h-screen items-center justify-center bg-warm-bg px-4 py-12 text-warm-ink">
      <div className="w-full max-w-md rounded-2xl border border-warm-border bg-warm-card p-8 shadow-[0_1px_2px_rgba(31,27,22,0.05)]">
        <div className="mb-6">
          <Link href="/" className="inline-block">
            <AtendikLogo tone="warm" />
          </Link>
          <h1 className="mt-5 text-2xl font-medium tracking-[-0.015em] text-warm-ink">
            Recuperar contraseña
          </h1>
          <p className="mt-1 text-sm text-warm-secondary">
            Generaremos un enlace seguro para restablecer tu acceso
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-warm-ink">
              Correo electrónico
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@clinica.mx"
              className="h-10 w-full rounded-lg border border-warm-border bg-white px-3 text-sm text-warm-ink transition-colors duration-150 ease-unslop focus:border-brand-600 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}
          {message && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {message}
            </div>
          )}
          {devUrl && (
            <div className="rounded-xl border border-warm-border bg-warm-bg p-3 text-xs text-warm-ink">
              <div className="font-medium">Enlace directo (modo desarrollo / sin SMTP)</div>
              <Link href={devUrl} className="mt-1 block break-all font-mono text-brand-700 underline">
                {devUrl}
              </Link>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white transition-colors duration-150 ease-unslop hover:bg-brand-700 disabled:opacity-60"
          >
            {loading && <Loader2 strokeWidth={1.5} className="h-4 w-4 animate-spin" />}
            <span>Enviar enlace de recuperación</span>
          </button>
        </form>

        <Link
          href="/login"
          className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-brand-700 hover:underline"
        >
          <ArrowLeft strokeWidth={1.5} className="h-4 w-4" />
          <span>Volver a iniciar sesión</span>
        </Link>
      </div>
    </div>
  );
}
