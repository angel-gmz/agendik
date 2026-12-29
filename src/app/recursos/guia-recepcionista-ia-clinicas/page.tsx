import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { MarketingFooter, MarketingHeader } from "@/components/MarketingChrome";
import {
  getSiteUrl,
  SITE_LAST_UPDATED,
  SITE_LAST_UPDATED_LABEL,
  SITE_NAME,
} from "@/lib/site-url";
import {
  buildBreadcrumbList,
  buildFaqPageNode,
  buildOrganizationNode,
  type FaqEntry,
} from "@/lib/seo/structured-data";

const PAGE_PATH = "/recursos/guia-recepcionista-ia-clinicas";
const PAGE_TITLE = "Cómo automatizar citas por WhatsApp y Google Calendar en clínicas";
const PAGE_DESCRIPTION =
  "Guía práctica 2026 para clínicas en México: diferencia entre bot de menú y recepcionista IA, requisitos de WhatsApp Business, reglas médicas y costos en MXN.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: PAGE_PATH,
  },
};

const GUIDE_FAQS: FaqEntry[] = [
  {
    q: "¿Qué necesito para conectar WhatsApp Business con un recepcionista de IA?",
    a: "Necesitas una cuenta de Meta Business y un número telefónico que puedas vincular mediante el registro oficial de Meta Cloud API (Embedded Signup). En Atendik primero puedes probar todo el flujo de citas con tu propio simulador antes de conectar tu número.",
  },
  {
    q: "¿Cómo se evitan citas empalmadas al automatizar por WhatsApp?",
    a: "La única forma confiable es consultar eventos ocupados (free/busy) en tiempo real contra tu calendario maestro —como Google Calendar— antes de proponer horarios y validar nuevamente el espacio al confirmar la reserva.",
  },
  {
    q: "¿Es seguro usar inteligencia artificial en una clínica médica o dental?",
    a: "Es seguro cuando se restringe estrictamente el alcance del asistente a tareas administrativas (precios, horarios, preparación previa, ubicación y agenda) y se bloquea cualquier diagnóstico o prescripción médica, derivando síntomas urgentes al equipo humano.",
  },
  {
    q: "¿Cuánto tarda configurar un asistente virtual para un consultorio?",
    a: "Con una plataforma autoservicio como Atendik, cargar tus servicios, subir tus preguntas frecuentes o PDF de precios, conectar Google Calendar y probar el agente toma alrededor de 15 minutos sin programación.",
  },
];

const ARCHITECTURE_CHECKLIST = [
  {
    component: "Base de conocimiento (RAG)",
    role: "Almacena tarifas, políticas de cancelación, ubicaciones y PDFs.",
    bestPractice: "Mantener precios exactos, duración en minutos y reglas de facturación CFDI.",
  },
  {
    component: "Motor de agenda bidireccional",
    role: "Lee disponibilidad real en Google Calendar y crea, mueve o cancela eventos.",
    bestPractice: "Validar correo o teléfono del titular antes de reprogramar o cancelar.",
  },
  {
    component: "Guardrails de seguridad clínica",
    role: "Impide diagnósticos, recetas o recomendaciones farmacológicas.",
    bestPractice: "Escalar síntomas de alerta al inbox humano y notificar a recepción.",
  },
  {
    component: "Inbox compartido con relevo",
    role: "Permite al personal humano pausar la IA y continuar el chat en 1 clic.",
    bestPractice: "Usar un solo hilo omnicanal para WhatsApp, Instagram, Messenger y web.",
  },
];

export default function ClinicAiGuidePage() {
  const baseUrl = getSiteUrl();
  const fullUrl = `${baseUrl}${PAGE_PATH}`;

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationNode(baseUrl),
      {
        "@type": "Article",
        "@id": `${fullUrl}#article`,
        headline: PAGE_TITLE,
        description: PAGE_DESCRIPTION,
        inLanguage: "es-MX",
        datePublished: "2026-12-01",
        dateModified: SITE_LAST_UPDATED,
        mainEntityOfPage: fullUrl,
        image: `${baseUrl}/opengraph-image`,
        author: {
          "@type": "Organization",
          name: SITE_NAME,
          url: baseUrl,
        },
        publisher: {
          "@id": `${baseUrl}/#organization`,
        },
        speakable: {
          "@type": "SpeakableSpecification",
          cssSelector: [".geo-speakable"],
        },
      },
      buildBreadcrumbList(baseUrl, [
        { name: "Inicio", path: "/" },
        { name: "Guía recepcionista IA para clínicas", path: PAGE_PATH },
      ]),
      buildFaqPageNode(`${fullUrl}#faq`, GUIDE_FAQS),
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
        <article>
          <header className="border-b border-app-divider bg-white py-14 lg:py-20">
            <div className="mx-auto max-w-[920px] px-6 lg:px-10">
              <nav aria-label="Breadcrumb" className="mb-5 text-[13px] text-app-muted">
                <Link href="/" className="hover:text-app-ink">
                  Inicio
                </Link>{" "}
                / <span className="text-app-ink">Guía IA para clínicas (2026)</span>
              </nav>

              <div className="flex flex-wrap items-center gap-3 text-[12px] text-app-muted">
                <span className="rounded-full bg-brand-50 px-3 py-1 font-medium text-brand-700">
                  Guía práctica
                </span>
                <span>Por Equipo Editorial Atendik</span>
                <span>·</span>
                <time dateTime={SITE_LAST_UPDATED}>Actualizado: {SITE_LAST_UPDATED_LABEL}</time>
              </div>

              <h1 className="mt-4 text-[34px] font-semibold leading-[1.12] tracking-[-0.025em] text-app-ink sm:text-[44px]">
                Cómo automatizar citas por WhatsApp y Google Calendar en clínicas en México (2026)
              </h1>

              <p className="geo-speakable mt-5 text-[17px] leading-[1.65] text-app-secondary">
                Un <strong className="font-semibold text-app-ink">recepcionista con IA</strong>{" "}
                para clínicas es un sistema conversacional conectado a la base de precios del
                negocio y a su calendario en tiempo real que atiende pacientes las 24 horas por
                WhatsApp, Instagram, Messenger y web. A diferencia de los bots tradicionales con
                menús numéricos, entiende preguntas abiertas, consulta horarios libres en Google
                Calendar y escala urgencias médicas a recepción humana en un clic.
              </p>
            </div>
          </header>

          <div className="bg-[#f4f9f6] py-14 lg:py-18">
            <div className="mx-auto max-w-[920px] space-y-12 px-6 text-[15px] leading-[1.75] text-app-secondary lg:px-10">
              <section>
                <h2 className="text-2xl font-semibold tracking-[-0.02em] text-app-ink">
                  1. ¿Cuál es la diferencia entre un bot de menú y un recepcionista con IA?
                </h2>
                <p className="geo-speakable mt-3">
                  Un bot de menú sigue árboles rígidos de decisión (como &ldquo;escribe 1 para
                  horarios, 2 para dirección&rdquo;) y falla cuando el paciente pregunta dos cosas
                  al mismo tiempo o solicita cambiar una cita existente. Un recepcionista con IA
                  combina comprensión de lenguaje natural con herramientas conectadas al calendario:
                  puede responder cuánto cuesta una limpieza dental, revisar qué espacios hay
                  mañana por la mañana y confirmar la reserva en Google Calendar dentro de la misma
                  conversación.
                </p>
                <p className="mt-3">
                  Para negocios de salud en México, este cambio impacta directamente en la tasa de
                  conversión nocturna: gran parte de los mensajes en{" "}
                  <Link href="/clinicas-dentales" className="font-medium text-brand-700 underline">
                    clínicas dentales
                  </Link>{" "}
                  y{" "}
                  <Link href="/spas-y-esteticas" className="font-medium text-brand-700 underline">
                    spas y clínicas estéticas
                  </Link>{" "}
                  llegan fuera del horario de oficina cuando recepción ya cerró.
                </p>
              </section>

              <section>
                <h2 className="text-2xl font-semibold tracking-[-0.02em] text-app-ink">
                  2. ¿Qué componentes necesita una arquitectura segura para salud?
                </h2>
                <p className="mt-3">
                  Automatizar la comunicación con pacientes exige separar claramente la operación
                  administrativa de la orientación clínica. La siguiente tabla resume los cuatro
                  componentes mínimos recomendados antes de activar WhatsApp en producción:
                </p>

                <div className="mt-6 overflow-hidden rounded-2xl border border-app-border bg-white">
                  <div className="overflow-x-auto">
                    <table className="stack-table w-full min-w-[600px] text-left text-[13px]">
                      <thead className="border-b border-app-divider bg-[#f8fbf9] text-[12px] font-semibold text-app-secondary">
                        <tr>
                          <th className="px-5 py-3.5">Componente</th>
                          <th className="px-5 py-3.5">Función principal</th>
                          <th className="px-5 py-3.5">Buena práctica clínica</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-app-divider text-app-secondary">
                        {ARCHITECTURE_CHECKLIST.map((row) => (
                          <tr key={row.component}>
                            <th scope="row" className="px-5 py-3.5 font-medium text-app-ink">
                              {row.component}
                            </th>
                            <td data-label="Función principal" className="px-5 py-3.5">{row.role}</td>
                            <td data-label="Buena práctica clínica" className="px-5 py-3.5">{row.bestPractice}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>

              <section>
                <h2 className="text-2xl font-semibold tracking-[-0.02em] text-app-ink">
                  3. ¿Cómo implementar la automatización en 4 pasos en menos de un día?
                </h2>
                <ol className="mt-4 list-decimal space-y-3 pl-5">
                  <li>
                    <strong className="font-semibold text-app-ink">
                      Define tu catálogo de servicios y duraciones:
                    </strong>{" "}
                    registra cada consulta o tratamiento con duración exacta (30, 45 o 60 min) y
                    precio en MXN para que el calendario calcule bloques válidos.
                  </li>
                  <li>
                    <strong className="font-semibold text-app-ink">
                      Carga tus preguntas frecuentes y documentos PDF:
                    </strong>{" "}
                    incluye políticas de cancelación, métodos de pago, facturación CFDI y
                    preparaciones previas a estudios o procedimientos.
                  </li>
                  <li>
                    <strong className="font-semibold text-app-ink">
                      Conecta Google Calendar y prueba en simulador:
                    </strong>{" "}
                    valida en un entorno de prueba que el asistente no invente tarifas y escale
                    correctamente síntomas urgentes antes de exponerlo al público.
                  </li>
                  <li>
                    <strong className="font-semibold text-app-ink">
                      Vincula WhatsApp Business, Instagram, Messenger y widget web:
                    </strong>{" "}
                    usa Meta Cloud API oficial para centralizar todas las conversaciones en un
                    inbox compartido con relevo humano inmediato.
                  </li>
                </ol>
              </section>

              <section>
                <h2 className="text-2xl font-semibold tracking-[-0.02em] text-app-ink">
                  4. ¿Cuánto cuesta automatizar en México?
                </h2>
                <p className="geo-speakable mt-3">
                  Los costos varían según el enfoque: contratar una agencia a la medida suele exigir
                  entre $10,000 y $40,000+ MXN iniciales más mantenimiento mensual, mientras que
                  una plataforma SaaS especializada como Atendik cuesta $0 de instalación y opera con
                  planes mensuales en pesos mexicanos vía Stripe: Consultorio ($499 MXN/mes para
                  1,500 mensajes y 2 canales), Clínica Pro ($799 MXN/mes para 5,000 mensajes y 4
                  canales) y Red y Agencias ($2,999 MXN/mes para 50,000 mensajes y dominio propio).
                  Puedes ver el desglose completo en nuestra{" "}
                  <Link href="/comparativa" className="font-medium text-brand-700 underline">
                    comparativa de alternativas en México
                  </Link>
                  .
                </p>
              </section>
            </div>
          </div>

          <section className="bg-white py-16 lg:py-20">
            <div className="mx-auto max-w-[920px] px-6 lg:px-10">
              <h2 className="text-2xl font-semibold tracking-[-0.02em] text-app-ink">
                Preguntas frecuentes sobre automatización de clínicas
              </h2>
              <div className="mt-8 divide-y divide-app-divider rounded-2xl border border-app-border bg-white">
                {GUIDE_FAQS.map((item) => (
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

              <div className="mt-10 flex flex-wrap items-center gap-3">
                <Link
                  href="/register"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-app-ink px-6 text-[14px] font-medium text-white hover:bg-app-inkHover"
                >
                  <span>Probar Atendik 14 días gratis</span>
                  <ArrowRight strokeWidth={1.75} className="h-4 w-4" />
                </Link>
                <Link
                  href="/consultorios-medicos"
                  className="inline-flex h-11 items-center rounded-full border border-app-input px-5 text-[14px] font-medium text-app-ink hover:bg-app-raised"
                >
                  Ver solución para consultorios médicos
                </Link>
              </div>
            </div>
          </section>
        </article>
      </main>

      <MarketingFooter />
    </div>
  );
}
