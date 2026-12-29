"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { AtendikLogo } from "@/components/AtendikLogo";
import { CalloutBanner, btnPrimary, inputClass, labelClass } from "@/components/ui/brevo";

export default function LoginPage() {
  const showDevDemoCredentials = process.env.NODE_ENV !== "production";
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
    <div className="flex min-h-screen items-center justify-center bg-[#f5faf7] px-4 py-12 text-app-ink">
      <div className="w-full max-w-md rounded-2xl border border-app-border bg-white p-8 shadow-[0_4px_24px_rgba(27,27,27,0.04)] sm:p-10">
        <div className="mb-7">
          <Link href="/" className="inline-block">
            <AtendikLogo variant="warm-green" />
          </Link>
          <h1 className="mt-6 text-[26px] font-semibold leading-tight tracking-[-0.02em] text-app-ink">
            Iniciar sesión
          </h1>
          <p className="mt-1.5 text-[14px] text-app-secondary">
            Accede al panel de tu recepcionista con IA
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className={labelClass}>
              Correo
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@clinica.mx"
              className={inputClass}
            />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="login-password" className="text-[13px] font-medium text-app-ink">
                Contraseña
              </label>
              <Link
                href="/forgot-password"
                className="-my-2 py-2 text-[13px] font-medium text-brand-700 hover:underline"
              >
                ¿Olvidaste tu contraseña?
              </Link>
            </div>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={`${inputClass} pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-app-muted transition-colors hover:text-app-ink"
              >
                {showPassword ? (
                  <EyeOff strokeWidth={1.6} className="h-4 w-4" />
                ) : (
                  <Eye strokeWidth={1.6} className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {error && <CalloutBanner tone="danger">{error}</CalloutBanner>}

          <button type="submit" disabled={loading} className={`${btnPrimary} mt-2 w-full`}>
            {loading && <Loader2 strokeWidth={1.75} className="h-4 w-4 animate-spin" />}
            <span>Entrar al panel</span>
          </button>
        </form>

        {showDevDemoCredentials && (
          <div className="mt-6 rounded-xl bg-brand-50 px-4 py-3.5 text-[13px] text-app-secondary">
            <div className="font-semibold text-app-ink">Cuenta demo de clínica</div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="font-mono text-[12px]">admin@agenteia.local / admin1234</span>
              <button
                type="button"
                onClick={() => {
                  setEmail("admin@agenteia.local");
                  setPassword("admin1234");
                }}
                className="shrink-0 font-medium text-brand-700 underline underline-offset-2"
              >
                Autocompletar
              </button>
            </div>
          </div>
        )}

        <p className="mt-6 text-center text-[14px] text-app-secondary">
          ¿Nuevo en Atendik?{" "}
          <Link href="/register" className="font-medium text-brand-700 hover:underline">
            Crea tu cuenta gratis
          </Link>
        </p>
      </div>
    </div>
  );
}
