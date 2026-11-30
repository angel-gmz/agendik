"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, Eye, EyeOff, Loader2 } from "lucide-react";
import { INDUSTRY_OPTIONS } from "@/lib/templates/industries";
import { AtendikLogo } from "@/components/AtendikLogo";

function toSlug(val: string) {
  return val
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 35);
}

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [slug, setSlug] = useState("");
  const [industry, setIndustry] = useState("clinic");
  const [timezone, setTimezone] = useState("America/Mexico_City");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          businessName,
          slug: slug || toSlug(businessName),
          timezone,
          industry,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo completar el registro");
        setLoading(false);
        return;
      }
      router.push(`/dashboard/${data.tenant.slug}`);
    } catch {
      setError("Error de conexión con el servidor");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-warm-bg px-4 py-10 text-warm-ink">
      <div className="w-full max-w-lg rounded-2xl border border-warm-border bg-warm-card p-8 shadow-[0_1px_2px_rgba(31,27,22,0.05)]">
        <div className="mb-6">
          <Link href="/" className="inline-block">
            <AtendikLogo tone="warm" />
          </Link>
          <h1 className="mt-5 text-2xl font-medium tracking-[-0.015em] text-warm-ink">
            Empieza tu prueba gratis
          </h1>
          <p className="mt-1 text-sm text-warm-secondary">
            14 días con acceso completo, sin tarjeta de crédito
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-warm-ink">Tu nombre</label>
              <input
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Dra. Ana García"
                className="h-10 w-full rounded-lg border border-warm-border bg-white px-3 text-sm text-warm-ink transition-colors duration-150 ease-unslop focus:border-brand-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-warm-ink">Correo</label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ana@clinicasonrisa.mx"
                className="h-10 w-full rounded-lg border border-warm-border bg-white px-3 text-sm text-warm-ink transition-colors duration-150 ease-unslop focus:border-brand-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-warm-ink">Contraseña</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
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

          <div>
            <label className="mb-1.5 block text-sm font-medium text-warm-ink">
              Nombre de tu clínica o negocio
            </label>
            <input
              type="text"
              required
              autoComplete="organization"
              value={businessName}
              onChange={(e) => {
                setBusinessName(e.target.value);
                setSlug(toSlug(e.target.value));
              }}
              placeholder="Clínica Dental Sonrisa"
              className="h-10 w-full rounded-lg border border-warm-border bg-white px-3 text-sm text-warm-ink transition-colors duration-150 ease-unslop focus:border-brand-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-warm-ink">
              Tipo de negocio (plantilla inicial)
            </label>
            <select
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="h-10 w-full rounded-lg border border-warm-border bg-white px-3 text-sm text-warm-ink transition-colors duration-150 ease-unslop focus:border-brand-600 focus:outline-none"
            >
              {INDUSTRY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label} — {opt.description}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-xl border border-warm-border bg-warm-bg/70 px-4 py-3">
            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              className="flex w-full items-center justify-between gap-2 text-xs font-medium text-warm-secondary transition-colors duration-150 ease-unslop hover:text-warm-ink"
            >
              <span className="truncate font-mono">
                {slug || "tu-clinica"}.{rootDomain} · CDMX
              </span>
              <ChevronDown
                strokeWidth={1.5}
                className={`h-4 w-4 shrink-0 transition-transform duration-150 ease-unslop ${
                  showAdvanced ? "rotate-180" : ""
                }`}
              />
            </button>

            {showAdvanced && (
              <div className="mt-3 space-y-3 border-t border-warm-border pt-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-warm-ink">
                    Enlace de tu chat público
                  </label>
                  <div className="flex items-center overflow-hidden rounded-lg border border-warm-border bg-white focus-within:border-brand-600">
                    <input
                      type="text"
                      required
                      value={slug}
                      onChange={(e) => setSlug(toSlug(e.target.value))}
                      placeholder="clinica-sonrisa"
                      className="h-9 w-full px-3 text-sm text-warm-ink focus:outline-none"
                    />
                    <span className="border-l border-warm-border bg-warm-bg px-3 py-2 font-mono text-xs text-warm-muted">
                      .{rootDomain}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-warm-ink">
                    Zona horaria
                  </label>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="h-9 w-full rounded-lg border border-warm-border bg-white px-3 text-sm text-warm-ink focus:border-brand-600 focus:outline-none"
                  >
                    <option value="America/Mexico_City">México Centro (CDMX)</option>
                    <option value="America/Monterrey">México Noreste (Monterrey)</option>
                    <option value="America/Tijuana">México Pacífico Norte (Tijuana)</option>
                    <option value="America/Cancun">México Sureste (Cancún)</option>
                    <option value="America/Bogota">Colombia (Bogotá)</option>
                    <option value="America/Lima">Perú (Lima)</option>
                    <option value="America/Santiago">Chile (Santiago)</option>
                    <option value="America/Argentina/Buenos_Aires">Argentina (Buenos Aires)</option>
                    <option value="Europe/Madrid">España (Madrid)</option>
                    <option value="America/New_York">EE. UU. Este (New York)</option>
                  </select>
                </div>
              </div>
            )}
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
            <span>Empezar prueba de 14 días</span>
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-warm-muted">
          Al registrarte aceptas los{" "}
          <Link href="/terms" className="underline hover:text-warm-ink">
            Términos de servicio
          </Link>{" "}
          y la{" "}
          <Link href="/privacy" className="underline hover:text-warm-ink">
            Política de privacidad
          </Link>
          .
        </p>

        <p className="mt-4 text-center text-sm text-warm-secondary">
          ¿Ya tienes cuenta?{" "}
          <Link href="/login" className="font-medium text-brand-700 hover:underline">
            Inicia sesión
          </Link>
        </p>
      </div>
    </div>
  );
}
