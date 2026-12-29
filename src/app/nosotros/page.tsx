import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { MarketingFooter, MarketingHeader } from "@/components/MarketingChrome";
import { getSiteUrl, SITE_EMAIL, SITE_LAST_UPDATED_LABEL } from "@/lib/site-url";
import {
  buildBreadcrumbList,
  buildOrganizationNode,
  buildWebPageNode,
} from "@/lib/seo/structured-data";

const PAGE_PATH = "/nosotros";
const PAGE_TITLE = "Acerca de Atendik y arquitectura de seguridad";
const PAGE_DESCRIPTION =
  "Conoce cómo funciona Atendik por dentro: plataforma SaaS mexicana con aislamiento multi-tenant, cifrado AES-256-GCM, Stripe en MXN y reglas clínicas.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: PAGE_PATH,
  },
};

const ARCHITECTURE_PILLARS = [
  {
    layer: "Aislamiento lógico multi-tenant",
    implementation:
      "Cada clínica opera bajo un identificador único (tenantId) que separa conversaciones, documentos RAG, contactos, citas y permisos por rol (OWNER, ADMIN, AGENT).",
  },
  {
    layer: "Cifrado de credenciales (AES-256-GCM)",
    implementation:
      "Los tokens OAuth de Google Calendar, credenciales de Meta Cloud API y claves API propias (BYOK) se almacenan cifrados con AES-256-GCM.",
  },
  {
    layer: "Seguridad en respuestas de salud",
    implementation:
      "Las plantillas clínicas restringen al asistente de emitir diagnósticos o recetas médicas y fuerzan el escalamiento a recepción ante síntomas urgentes.",
  },
  {
    layer: "Facturación y pagos en MXN vía Stripe",
    implementation:
      "Atendik delega el procesamiento de tarjetas a Stripe. Los upgrades se prorratean al instante, los downgrades se programan al fin de ciclo y los precios son transparentes en pesos mexicanos.",
  },
];

export default function AboutPage() {
  const baseUrl = getSiteUrl();
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationNode(baseUrl),
      buildWebPageNode({
        baseUrl,
        path: PAGE_PATH,
        title: `${PAGE_TITLE} | Atendik`,
        description: PAGE_DESCRIPTION,
        type: "AboutPage",
        speakableSelectors: [".geo-speakable"],
      }),
      buildBreadcrumbList(baseUrl, [
        { name: "Inicio", path: "/" },
        { name: "Nosotros", path: PAGE_PATH },
      ]),
    ],
  };

  return (
    <div className="min-h-screen bg-white font-sans text-app-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <MarketingHeader />

      <main className="pt-24">
        <section className="border-b border-app-divider bg-white py-14 lg:py-20">
          <div className="mx-auto max-w-[1120px] px-6 lg:px-10">
            <nav aria-label="Breadcrumb" className="mb-5 text-[13px] text-app-muted">
              <Link href="/" className="hover:text-app-ink">
                Inicio
              </Link>{" "}
              / <span className="text-app-ink">Nosotros</span>
            </nav>

            <span className="inline-flex items-center gap-1.5 rounded-2xl bg-brand-50 px-3.5 py-1 text-[12px] font-medium text-brand-700">
              <ShieldCheck strokeWidth={1.75} className="h-3.5 w-3.5" />
              <span>Plataforma SaaS en México · Actualizado: {SITE_LAST_UPDATED_LABEL}</span>
            </span>

            <h1 className="mt-4 max-w-3xl text-[34px] font-semibold leading-[1.1] tracking-[-0.025em] text-app-ink sm:text-[46px]">
              Recepción inteligente diseñada para clínicas y negocios de citas en México
            </h1>

            <p className="geo-speakable mt-5 max-w-3xl text-[17px] leading-[1.65] text-app-secondary">
              <strong className="font-semibold text-app-ink">Atendik</strong> nace en México para
              resolver un problema concreto de consultorios médicos, clínicas dentales y spas:
              cientos de mensajes de pacientes que llegan por WhatsApp, Instagram o Messenger fuera
              de horario y se pierden por falta de respuesta o agendas desconectadas. Nuestro enfoque
              combina autoservicio en minutos, precios claros en MXN y control humano en un clic.
            </p>
          </div>
        </section>

        <section className="bg-[#f4f9f6] py-16 lg:py-20">
          <div className="mx-auto max-w-[1120px] px-6 lg:px-10">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-app-ink sm:text-3xl">
              Principios técnicos y operativos de Atendik
            </h2>

            <div className="mt-8 overflow-hidden rounded-2xl border border-app-border bg-white">
              <div className="overflow-x-auto">
                <table className="stack-table w-full min-w-[600px] text-left text-[13px]">
                  <thead className="border-b border-app-divider bg-[#f8fbf9] text-[12px] font-semibold text-app-secondary">
                    <tr>
                      <th className="px-5 py-3.5">Pilar</th>
                      <th className="px-5 py-3.5">Implementación verificable</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-app-divider text-app-secondary">
                    {ARCHITECTURE_PILLARS.map((item) => (
                      <tr key={item.layer}>
                        <th scope="row" className="px-5 py-4 font-medium text-app-ink">
                          {item.layer}
                        </th>
                        <td data-label="Implementación verificable" className="px-5 py-4 leading-relaxed">{item.implementation}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              {[
                {
                  label: "Modelo de precios",
                  value: "$499 – $2,999 MXN/mes",
                  note: "Sin comisiones por cita ni costos ocultos de implementación.",
                },
                {
                  label: "Contacto directo",
                  value: SITE_EMAIL,
                  note: "Soporte técnico, privacidad y solicitudes de eliminación de datos.",
                },
                {
                  label: "Documentación legal",
                  value: "Términos y Privacidad",
                  note: "Reglas transparentes sobre prueba de 14 días, cambios de plan y datos.",
                },
              ].map((card) => (
                <div
                  key={card.label}
                  className="rounded-2xl border border-app-border bg-white p-6"
                >
                  <div className="text-[12px] font-medium text-app-muted">{card.label}</div>
                  <div className="mt-1 text-[17px] font-semibold text-app-ink">{card.value}</div>
                  <p className="mt-2 text-[13px] leading-relaxed text-app-secondary">{card.note}</p>
                </div>
              ))}
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-3">
              <Link
                href="/register"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-app-ink px-6 text-[14px] font-medium text-white hover:bg-app-inkHover"
              >
                <span>Crear cuenta gratis 14 días</span>
                <ArrowRight strokeWidth={1.75} className="h-4 w-4" />
              </Link>
              <Link
                href="/terms"
                className="inline-flex h-11 items-center rounded-full border border-app-input bg-white px-5 text-[14px] font-medium text-app-ink hover:bg-app-raised"
              >
                Términos de servicio
              </Link>
              <Link
                href="/privacy"
                className="inline-flex h-11 items-center rounded-full border border-app-input bg-white px-5 text-[14px] font-medium text-app-ink hover:bg-app-raised"
              >
                Política de privacidad
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
