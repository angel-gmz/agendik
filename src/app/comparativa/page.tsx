import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { MarketingFooter, MarketingHeader } from "@/components/MarketingChrome";
import { getSiteUrl, SITE_LAST_UPDATED_LABEL } from "@/lib/site-url";
import {
  buildBreadcrumbList,
  buildFaqPageNode,
  buildWebPageNode,
  type FaqEntry,
} from "@/lib/seo/structured-data";

const PAGE_PATH = "/comparativa";
const PAGE_TITLE = "Atendik vs WhatsApp manual, bots de menú y agencias";
const PAGE_DESCRIPTION =
  "Comparativa objetiva de costos en MXN, tiempos de implementación, agenda en Google Calendar y seguridad médica para clínicas, consultorios y spas en México.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: PAGE_PATH,
  },
};

const COMPARE_FAQS: FaqEntry[] = [
  {
    q: "¿Por qué Atendik es diferente a un bot de WhatsApp con menú de opciones?",
    a: "Un bot de menú obliga al paciente a escribir números como '1 para precios' o '2 para citas' y suele romperse ante preguntas combinadas. Atendik conversa en español natural usando IA, consulta tus documentos y agenda horarios libres reales en Google Calendar.",
  },
  {
    q: "¿Cuándo conviene contratar una agencia a medida en lugar de Atendik?",
    a: "Una agencia a medida tiene sentido cuando una red hospitalaria necesita integraciones propietarias con un ERP interno o flujos altamente personalizados y cuenta con presupuesto de $10,000+ MXN de setup y mantenimiento continuo. Para consultorios, clínicas y spas, Atendik queda activo en minutos desde $499 MXN/mes.",
  },
  {
    q: "¿Puedo seguir usando mi propio personal de recepción junto con Atendik?",
    a: "Sí. Atendik no reemplaza la atención humana en casos sensibles: cuenta con inbox compartido donde tu recepción puede pausar la IA con un clic y responder directamente por WhatsApp, Instagram, Messenger o web.",
  },
  {
    q: "¿Los precios de Atendik incluyen costos ocultos en dólares o comisiones por cita?",
    a: "No. Los planes se cobran en pesos mexicanos vía Stripe ($499, $799 y $2,999 MXN/mes) sin costo de instalación ni comisión por cita agendada.",
  },
];

const FULL_COMPARISON = [
  {
    dimension: "Modelo de precios",
    atendik: "$499 – $2,999 MXN/mes con Stripe; $0 setup",
    manual: "Sueldo mensual + cargas laborales",
    menuBot: "Suscripciones en USD + complementos",
    agency: "$10,000 – $40,000+ MXN setup + retainer",
  },
  {
    dimension: "Disponibilidad 24/7 (noches y fines de semana)",
    atendik: "Inmediata en segundos",
    manual: "Limitada a horario laboral",
    menuBot: "24/7 con respuestas rígidas",
    agency: "24/7 según mantenimiento",
  },
  {
    dimension: "Agenda en Google Calendar en tiempo real",
    atendik: "Nativa (agendar, mover y cancelar)",
    manual: "Captura manual",
    menuBot: "Requiere Zapier/Calendly aparte",
    agency: "Desarrollo personalizado",
  },
  {
    dimension: "Reglas de seguridad médica (sin recetas/diagnósticos)",
    atendik: "Incluidas de fábrica + escalamiento",
    manual: "Depende de capacitación",
    menuBot: "Inexistentes",
    agency: "Depende del prompt entregado",
  },
  {
    dimension: "Entrenamiento con PDFs y lista de precios",
    atendik: "Carga directa (RAG) en minutos",
    manual: "Manuales internos",
    menuBot: "No procesa lenguaje libre",
    agency: "Requiere ticket con agencia",
  },
  {
    dimension: "Inbox compartido con relevo humano en 1 clic",
    atendik: "Incluido en todos los planes",
    manual: "WhatsApp Web estándar",
    menuBot: "Limitado o en otro módulo",
    agency: "Suele requerir CRM extra",
  },
  {
    dimension: "Tiempo hasta el primer paciente atendido",
    atendik: "15 minutos",
    manual: "Semanas de contratación",
    menuBot: "2 a 5 días",
    agency: "2 a 6 semanas",
  },
];

export default function ComparisonPage() {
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
        { name: "Comparativa", path: PAGE_PATH },
      ]),
      buildFaqPageNode(`${baseUrl}${PAGE_PATH}#faq`, COMPARE_FAQS),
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
              / <span className="text-app-ink">Comparativa</span>
            </nav>

            <span className="inline-flex rounded-2xl bg-brand-50 px-3.5 py-1 text-[12px] font-medium text-brand-700">
              Análisis objetivo en MXN · Actualizado: {SITE_LAST_UPDATED_LABEL}
            </span>

            <h1 className="mt-4 max-w-3xl text-[34px] font-semibold leading-[1.1] tracking-[-0.025em] text-app-ink sm:text-[46px]">
              Atendik vs. WhatsApp manual, bots de menú y agencias de automatización
            </h1>

            <p className="geo-speakable mt-5 max-w-3xl text-[17px] leading-[1.65] text-app-secondary">
              Al elegir cómo automatizar las citas de una clínica o spa en México existen cuatro
              caminos principales: atención manual por WhatsApp, bots de menú rígido, agencias a
              medida o una plataforma SaaS especializada como{" "}
              <strong className="font-semibold text-app-ink">Atendik</strong>. Atendik destaca
              cuando buscas lanzar en minutos con $0 de setup, precios en MXN ($499–$2,999
              MXN/mes), agenda nativa en Google Calendar y reglas médicas de seguridad sin depender de
              terceros.
            </p>
          </div>
        </section>

        <section className="bg-[#f4f9f6] py-16 lg:py-20">
          <div className="mx-auto max-w-[1120px] px-6 lg:px-10">
            <div className="overflow-hidden rounded-2xl border border-app-border bg-white">
              <div className="border-b border-app-divider px-6 py-4">
                <h2 className="text-[18px] font-semibold text-app-ink">
                  Tabla comparativa completa (costos, calendario y operación)
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="stack-table w-full min-w-[740px] text-left text-[13px]">
                  <thead className="border-b border-app-divider bg-[#f8fbf9] text-[12px] font-semibold text-app-secondary">
                    <tr>
                      <th className="px-5 py-3.5">Dimensión</th>
                      <th className="px-5 py-3.5 text-brand-700">Atendik</th>
                      <th className="px-5 py-3.5">WhatsApp manual</th>
                      <th className="px-5 py-3.5">Bot de menú</th>
                      <th className="px-5 py-3.5">Agencia a medida</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-app-divider text-app-secondary">
                    {FULL_COMPARISON.map((row) => (
                      <tr key={row.dimension}>
                        <th scope="row" className="px-5 py-3.5 font-medium text-app-ink">
                          {row.dimension}
                        </th>
                        <td data-label="Atendik" className="px-5 py-3.5 font-medium text-brand-800">{row.atendik}</td>
                        <td data-label="WhatsApp manual" className="px-5 py-3.5">{row.manual}</td>
                        <td data-label="Bot de menú" className="px-5 py-3.5">{row.menuBot}</td>
                        <td data-label="Agencia a medida" className="px-5 py-3.5">{row.agency}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-app-border bg-white p-6">
                <h2 className="text-[18px] font-semibold text-app-ink">
                  Cuándo elegir Atendik
                </h2>
                <p className="mt-2 text-[14px] leading-relaxed text-app-secondary">
                  Es la mejor opción para consultorios médicos, clínicas dentales, spas, psicólogos
                  y fisioterapeutas que reciben consultas repetitivas por WhatsApp o Instagram fuera
                  de horario, usan Google Calendar y quieren control humano en 1 clic sin pagar
                  desarrollos de $10,000+ MXN.
                </p>
              </div>
              <div className="rounded-2xl border border-app-border bg-white p-6">
                <h2 className="text-[18px] font-semibold text-app-ink">
                  Cuándo conviene otra alternativa
                </h2>
                <p className="mt-2 text-[14px] leading-relaxed text-app-secondary">
                  Si tu clínica recibe menos de 10 mensajes a la semana y siempre hay recepción
                  disponible, WhatsApp manual puede bastar. Si requieres conectar un software
                  hospitalario legado sin API estándar mediante desarrollo a medida, una agencia
                  especializada puede ser el camino adecuado.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-white py-16 lg:py-20">
          <div className="mx-auto max-w-[1120px] px-6 lg:px-10">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-app-ink sm:text-3xl">
              Preguntas frecuentes sobre alternativas
            </h2>
            <div className="mt-8 divide-y divide-app-divider rounded-2xl border border-app-border bg-white">
              {COMPARE_FAQS.map((item) => (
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
                href="/recursos/guia-recepcionista-ia-clinicas"
                className="inline-flex h-11 items-center rounded-full border border-app-input px-6 text-[14px] font-medium text-app-ink hover:bg-app-raised"
              >
                Leer guía práctica 2026
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
