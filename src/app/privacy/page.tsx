import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AtendikLogo } from "@/components/AtendikLogo";
import { getSiteUrl } from "@/lib/site-url";
import { buildBreadcrumbList } from "@/lib/seo/structured-data";

export const metadata: Metadata = {
  title: "Política de privacidad",
  description:
    "Conoce cómo Atendik protege los datos de tu clínica o spa, cifra integraciones con AES-256-GCM y utiliza Google Calendar y Stripe.",
  alternates: {
    canonical: "/privacy",
  },
};

export default function PrivacyPage() {
  const baseUrl = getSiteUrl();
  const breadcrumbData = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbList(baseUrl, [
        { name: "Inicio", path: "/" },
        { name: "Política de privacidad", path: "/privacy" },
      ]),
    ],
  };

  return (
    <div className="min-h-screen bg-[#f5faf7] px-4 py-12 text-app-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbData) }}
      />
      <div className="mx-auto max-w-3xl rounded-2xl border border-app-border bg-white p-8 shadow-[0_4px_24px_rgba(27,27,27,0.04)] sm:p-10">
        <div className="mb-8 flex items-center justify-between gap-4 border-b border-app-divider pb-6">
          <Link href="/">
            <AtendikLogo variant="warm-green" />
          </Link>
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-app-input bg-white px-4 text-[13px] font-medium text-app-ink transition-colors hover:bg-app-raised"
          >
            <ArrowLeft strokeWidth={1.75} className="h-4 w-4" />
            <span>Volver al inicio</span>
          </Link>
        </div>

        <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-app-ink">
          Política de privacidad
        </h1>
        <p className="mt-2 text-[13px] text-app-muted">Última actualización: Diciembre 2026</p>

        <div className="mt-8 space-y-6 text-[14px] leading-relaxed text-app-secondary">
          <section>
            <h2 className="text-[16px] font-semibold text-app-ink">1. Datos que recopilamos</h2>
            <p className="mt-2">
              Recopilamos únicamente los datos necesarios para operar cada workspace: correo y
              nombre de los administradores/asesores, configuración del negocio, documentos/FAQs
              subidos, datos de contacto proporcionados por visitantes finales al conversar o agendar
              citas, así como correo de facturación e historial de eventos de suscripción (plan
              activo, cambios programados, fechas de renovación y enlaces a recibos/facturas de
              Stripe).
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-app-ink">
              2. Integraciones de terceros (Google Calendar, Meta y Stripe)
            </h2>
            <p className="mt-2">
              Los tokens de acceso de Google Calendar, Meta Cloud API y claves BYOK se almacenan
              cifrados con AES-256-GCM; si cambias a un plan sin BYOK, tu clave cifrada permanece
              inactiva hasta que vuelvas a un plan compatible o decidas eliminarla desde la
              configuración del agente. El acceso a Google Calendar se utiliza exclusivamente para
              consultar disponibilidad (free/busy) y sincronizar citas agendadas por el negocio.
            </p>
            <p className="mt-2">
              Los pagos, prorrateos, programaciones de cambio de plan y recibos fiscales de
              suscripciones son gestionados directamente por Stripe. Atendik únicamente almacena
              identificadores técnicos de referencia de Stripe y nunca almacena números ni datos
              de tarjetas bancarias.
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-app-ink">
              3. Retención ante cambios de plan o cancelación
            </h2>
            <p className="mt-2">
              Disminuir de plan o cancelar la renovación automática de tu suscripción no elimina
              automáticamente tus documentos de conocimiento, conversaciones, citas, canales
              desactivados ni miembros del equipo. Conservas el control para eliminar recursos
              específicos o solicitar la baja total de tu cuenta.
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-app-ink">4. Aislamiento y seguridad</h2>
            <p className="mt-2">
              Toda la información está aislada lógicamente por workspace (
              <span className="font-mono text-[13px] text-app-ink">tenantId</span>). Puedes
              solicitar la eliminación de tu cuenta y datos asociados en cualquier momento
              escribiendo a{" "}
              <span className="font-mono text-[13px] text-brand-700">soporte@atendik.com</span>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
