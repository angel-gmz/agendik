"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { AtendikLogo } from "@/components/AtendikLogo";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Error al iniciar sesión");
        setLoading(false);
        return;
      }

      if (data.defaultTenant?.slug) {
        router.push(`/dashboard/${data.defaultTenant.slug}`);
      } else {
        router.push("/register");
      }
    } catch {
      setError("Error de conexión con el servidor");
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
            Iniciar sesión
          </h1>
          <p className="mt-1 text-sm text-warm-secondary">
            Accede al panel de tu recepcionista con IA
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-warm-ink">Correo</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@clinica.mx"
              className="h-10 w-full rounded-lg border border-warm-border bg-white px-3 text-sm text-warm-ink transition-colors duration-150 ease-unslop focus:border-brand-600 focus:outline-none"
            />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="block text-sm font-medium text-warm-ink">Contraseña</label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-brand-700 hover:underline"
              >
                ¿Olvidaste tu contraseña?
              </Link>
            </div>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-10 w-full rounded-lg border border-warm-border bg-white px-3 pr-10 text-sm text-warm-ink transition-colors duration-150 ease-unslop focus:border-brand-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-warm-muted transition-colors duration-150 ease-unslop hover:text-warm-ink"
              >
                {showPassword ? (
                  <EyeOff strokeWidth={1.5} className="h-4 w-4" />
                ) : (
                  <Eye strokeWidth={1.5} className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white transition-colors duration-150 ease-unslop hover:bg-brand-700 disabled:opacity-60"
          >
            {loading && <Loader2 strokeWidth={1.5} className="h-4 w-4 animate-spin" />}
            <span>Entrar al panel</span>
          </button>
        </form>

        <div className="mt-5 rounded-xl border border-warm-border bg-warm-bg p-3.5 text-xs text-warm-secondary">
          <div className="font-medium text-warm-ink">Cuenta demo de clínica</div>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="font-mono">admin@agenteia.local / admin1234</span>
            <button
              type="button"
              onClick={() => {
                setEmail("admin@agenteia.local");
                setPassword("admin1234");
              }}
              className="shrink-0 font-medium text-brand-700 underline"
            >
              Autocompletar
            </button>
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-warm-secondary">
          ¿Nuevo en Atendik?{" "}
          <Link href="/register" className="font-medium text-brand-700 hover:underline">
            Crea tu cuenta gratis
          </Link>
        </p>
      </div>
    </div>
  );
}
