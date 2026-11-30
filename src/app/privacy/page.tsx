import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AtendikLogo } from "@/components/AtendikLogo";

export const metadata: Metadata = {
  title: "Política de privacidad",
  description:
    "Conoce cómo Atendik protege los datos de tu clínica o spa, cifra integraciones con AES-256-GCM y utiliza Google Calendar y Mercado Pago.",
  alternates: {
    canonical: "/privacy",
  },
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-warm-bg px-4 py-12 text-warm-ink">
      <div className="mx-auto max-w-3xl rounded-2xl border border-warm-border bg-warm-card p-8 shadow-[0_1px_2px_rgba(31,27,22,0.05)] sm:p-10">
        <div className="mb-8 flex items-center justify-between gap-4 border-b border-warm-border pb-6">
          <Link href="/">
            <AtendikLogo tone="warm" />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 hover:underline"
          >
            <ArrowLeft strokeWidth={1.5} className="h-4 w-4" />
            <span>Volver al inicio</span>
          </Link>
        </div>

        <h1 className="text-3xl font-medium tracking-[-0.02em] text-warm-ink">
          Política de privacidad
        </h1>
        <p className="mt-2 font-mono text-xs text-warm-muted">
          Última actualización: Noviembre 2026
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-warm-secondary">
          <section>
            <h2 className="text-base font-medium text-warm-ink">1. Datos que recopilamos</h2>
            <p className="mt-2">
              Recopilamos únicamente los datos necesarios para operar cada workspace: correo y
              nombre de los administradores/asesores, configuración del negocio, documentos/FAQs
              subidos y los datos de contacto proporcionados por visitantes finales al conversar o
              agendar citas.
            </p>
          </section>

          <section>
            <h2 className="text-base font-medium text-warm-ink">
              2. Integraciones de terceros (Google Calendar, Meta y Mercado Pago)
            </h2>
            <p className="mt-2">
              Los tokens de acceso de Google Calendar, Meta Cloud API y claves BYOK se almacenan
              cifrados con AES-256-GCM. El acceso a Google Calendar se utiliza exclusivamente para
              consultar disponibilidad (free/busy) y sincronizar citas agendadas por el negocio. Los
              pagos de suscripciones son procesados directamente por Mercado Pago; no almacenamos
              datos de tarjetas bancarias.
            </p>
          </section>

          <section>
            <h2 className="text-base font-medium text-warm-ink">3. Aislamiento y seguridad</h2>
            <p className="mt-2">
              Toda la información está aislada lógicamente por workspace (
              <span className="font-mono text-xs text-warm-ink">tenantId</span>). Puedes solicitar
              la eliminación de tu cuenta y datos asociados en cualquier momento escribiendo a{" "}
              <span className="font-mono text-xs text-warm-ink">soporte@atendik.com</span>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
