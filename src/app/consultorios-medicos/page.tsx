import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import { MarketingFooter, MarketingHeader } from "@/components/MarketingChrome";
import { getSiteUrl, SITE_LAST_UPDATED_LABEL } from "@/lib/site-url";
import {
  buildBreadcrumbList,
  buildFaqPageNode,
  buildWebPageNode,
  type FaqEntry,
} from "@/lib/seo/structured-data";

const PAGE_PATH = "/consultorios-medicos";
const PAGE_TITLE = "Recepcionista IA para consultorios médicos";
const PAGE_DESCRIPTION =
  "Asistente virtual para consultorios médicos, psicología y fisioterapia en México. Agenda en Google Calendar sin dar diagnósticos ni recetas. 14 días gratis.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: PAGE_PATH,
  },
};

const MEDICAL_FAQS: FaqEntry[] = [
  {
    q: "¿Atendik puede dar diagnósticos médicos o recomendar medicamentos por chat?",
    a: "No. Todas las plantillas de salud de Atendik incorporan reglas estrictas de abstención médica: el asistente nunca diagnostica padecimientos ni sugiere fármacos o dosis. Cuando detecta síntomas urgentes, recomienda acudir a urgencias y transfiere la conversación al equipo humano.",
  },
  {
    q: "¿Sirve para consultorios de psicología, nutrición, pediatría o fisioterapia?",
    a: "Sí. Puedes configurar múltiples servicios con su duración y tarifa exacta (por ejemplo, sesión presencial de 50 minutos o consulta subsecuente) y definir tus horarios y excepciones por día festivo.",
  },
  {
    q: "¿Cómo protege Atendik la privacidad de la información de mis pacientes?",
    a: "Cada consultorio opera en un workspace lógicamente aislado (tenantId) y las credenciales de Google Calendar, Meta Cloud API y claves BYOK se almacenan cifradas con AES-256-GCM.",
  },
  {
    q: "¿Cuánto cuesta y qué pasa si mi asistente médico necesita intervención humana?",
    a: "Los planes empiezan en $499 MXN/mes tras 14 días gratis sin tarjeta. Desde el inbox compartido, tu asistente o médico puede pausar la IA y responder en vivo con un solo clic en el mismo hilo de WhatsApp, Instagram o web.",
  },
];

const MEDICAL_TABLE_ROWS = [
  {
    capability: "Abstención de diagnósticos y recetas",
    detail: "Reglas de sistema obligatorias que bloquean consejo médico automatizado.",
  },
  {
    capability: "Escalamiento inmediato de urgencias",
    detail: "Marca la conversación con alerta humana y notifica por correo o WhatsApp.",
  },
  {
    capability: "Agenda por duración de consulta",
    detail: "Consulta Google Calendar en tiempo real para evitar citas empalmadas.",
  },
  {
    capability: "Recordatorios automáticos",
    detail: "Envía avisos 24 horas antes (configurables) para reducir citas perdidas.",
  },
  {
    capability: "Documentación y preparaciones previas",
    detail: "Responde dudas de ayuno, ubicación, estacionamiento y facturación CFDI con tus PDFs.",
  },
];

export default function MedicalOfficesPage() {
  const baseUrl = getSiteUrl();
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      buildWebPageNode({
        baseUrl,
        path: PAGE_PATH,
        title: `${PAGE_TITLE} | Atendik`,
        description: PAGE_DESCRIPTION,
        speakableSelectors: [".geo-speakable"],
      }),
      buildBreadcrumbList(baseUrl, [
        { name: "Inicio", path: "/" },
        { name: "Consultorios médicos", path: PAGE_PATH },
      ]),
      buildFaqPageNode(`${baseUrl}${PAGE_PATH}#faq`, MEDICAL_FAQS),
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
              / <span className="text-app-ink">Consultorios médicos</span>
            </nav>

            <span className="inline-flex rounded-2xl bg-brand-50 px-3.5 py-1 text-[12px] font-medium text-brand-700">
              Medicina, psicología y fisioterapia · Actualizado: {SITE_LAST_UPDATED_LABEL}
            </span>

            <h1 className="mt-4 max-w-3xl text-[34px] font-semibold leading-[1.1] tracking-[-0.025em] text-app-ink sm:text-[46px]">
              Recepcionista con IA para consultorios médicos, terapia y rehabilitación
            </h1>

            <p className="geo-speakable mt-5 max-w-3xl text-[17px] leading-[1.65] text-app-secondary">
              <strong className="font-semibold text-app-ink">
                Atendik para consultorios médicos
              </strong>{" "}
              automatiza la atención administrativa de pacientes por WhatsApp, Instagram, Messenger y
              web sin cruzar límites clínicos: informa costos de consulta, ubicación, horarios y
              preparación previa, agenda directamente en Google Calendar y transfiere casos urgentes
              al personal médico o de recepción en un clic.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/register"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-app-ink px-6 text-[14px] font-medium text-white transition-colors hover:bg-app-inkHover"
              >
                <span>Probar 14 días gratis</span>
                <ArrowRight strokeWidth={1.75} className="h-4 w-4" />
              </Link>
              <Link
                href="/recursos/guia-recepcionista-ia-clinicas"
                className="inline-flex h-11 items-center rounded-full border border-app-input bg-white px-6 text-[14px] font-medium text-app-ink transition-colors hover:bg-app-raised"
              >
                Ver guía de implementación
              </Link>
            </div>
          </div>
        </section>

        <section className="bg-[#f4f9f6] py-16 lg:py-20">
          <div className="mx-auto max-w-[1120px] px-6 lg:px-10">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-app-ink sm:text-3xl">
              Controles clínicos y operativos incluidos
            </h2>
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-app-border bg-white p-6">
                <h3 className="text-[17px] font-semibold text-app-ink">
                  Especialidades compatibles
                </h3>
                <ul className="mt-4 space-y-2.5 text-[14px] text-app-secondary">
                  {[
                    "Medicina general, medicina interna, pediatría y ginecología.",
                    "Psicología clínica, psiquiatría y terapia presencial o en línea.",
                    "Fisioterapia, quiropráctica, ortopedia y rehabilitación.",
                    "Nutrición clínica y laboratorios con citas programadas.",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check
                        strokeWidth={1.75}
                        className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-app-border bg-white p-6">
                <h3 className="text-[17px] font-semibold text-app-ink">
                  Lo que tu asistente nunca inventa
                </h3>
                <ul className="mt-4 space-y-2.5 text-[14px] text-app-secondary">
                  {[
                    "Respuestas basadas únicamente en tus FAQs, tarifas y PDFs cargados.",
                    "Disponibilidad leída en tiempo real desde Google Calendar.",
                    "Validación de correo o teléfono antes de cancelar o mover una cita.",
                    "Abstención explícita ante solicitudes de recetas o diagnósticos.",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check
                        strokeWidth={1.75}
                        className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-10 overflow-hidden rounded-2xl border border-app-border bg-white">
              <div className="border-b border-app-divider px-6 py-4">
                <h2 className="text-[17px] font-semibold text-app-ink">
                  Matriz de funciones para consultorios médicos
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="stack-table w-full min-w-[540px] text-left text-[13px]">
                  <thead className="border-b border-app-divider bg-[#f8fbf9] text-[12px] font-semibold text-app-secondary">
                    <tr>
                      <th className="px-5 py-3.5">Capacidad</th>
                      <th className="px-5 py-3.5">Cómo opera en Atendik</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-app-divider text-app-secondary">
                    {MEDICAL_TABLE_ROWS.map((row) => (
                      <tr key={row.capability}>
                        <th scope="row" className="px-5 py-3.5 font-medium text-app-ink">
                          {row.capability}
                        </th>
                        <td data-label="Cómo opera en Atendik" className="px-5 py-3.5">{row.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-white py-16 lg:py-20">
          <div className="mx-auto max-w-[1120px] px-6 lg:px-10">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-app-ink sm:text-3xl">
              Preguntas frecuentes para consultorios médicos
            </h2>
            <div className="mt-8 divide-y divide-app-divider rounded-2xl border border-app-border bg-white">
              {MEDICAL_FAQS.map((item) => (
                <details key={item.q} className="group p-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
                    <h3 className="text-[15px] font-semibold text-app-ink">{item.q}</h3>
                    <ChevronDown
                      strokeWidth={1.75}
                      className="h-4 w-4 shrink-0 text-app-muted transition-transform duration-150 group-open:rotate-180"
                    />
                  </summary>
                  <p className="geo-speakable mt-3 text-[14px] leading-relaxed text-app-secondary">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>

            <div className="mt-10 flex flex-wrap gap-3 text-[13px]">
              <Link
                href="/clinicas-dentales"
                className="rounded-full border border-app-input px-4 py-2 font-medium text-app-ink hover:bg-app-raised"
              >
                Ver solución para clínicas dentales
              </Link>
              <Link
                href="/spas-y-esteticas"
                className="rounded-full border border-app-input px-4 py-2 font-medium text-app-ink hover:bg-app-raised"
              >
                Ver solución para spas y estéticas
              </Link>
              <Link
                href="/nosotros"
                className="rounded-full border border-app-input px-4 py-2 font-medium text-app-ink hover:bg-app-raised"
              >
                Seguridad y arquitectura de Atendik
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
