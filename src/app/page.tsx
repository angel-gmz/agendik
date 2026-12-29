import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, X } from "lucide-react";
import { MarketingFooter, MarketingHeader } from "@/components/MarketingChrome";
import {
  HeroCollageVisual,
  AppFrameShowcase,
  PinnedChaptersSection,
  OmnichannelDiagram,
  CounterRollStrip,
} from "@/components/LandingInteractive";
import { getSiteUrl, SITE_LAST_UPDATED, SITE_NAME } from "@/lib/site-url";
import {
  buildFaqPageNode,
  buildOrganizationNode,
  buildWebPageNode,
} from "@/lib/seo/structured-data";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

const CAPABILITIES = [
  {
    title: "Agenda real sin empalmes",
    desc: "Lee disponibilidad en Google Calendar y confirma, reprograma o cancela validando al titular de la cita.",
  },
  {
    title: "Reglas claras para salud",
    desc: "Abstención de diagnósticos y recetas. Ante síntomas urgentes indica acudir a urgencias y alerta a tu recepción.",
  },
  {
    title: "Relevo humano en un clic",
    desc: "Pausa la IA en cualquier conversación y responde tú mismo desde el inbox compartido sin cambiar de canal.",
  },
  {
    title: "Cobro en MXN y llave propia",
    desc: "Suscripciones transparentes con Stripe en pesos mexicanos y opción de conectar tu API Key de OpenAI o Gemini.",
  },
];

const PLANS = [
  {
    name: "Consultorio",
    price: "$499",
    period: "MXN / mes",
    badge: null,
    desc: "Para consultorios independientes o especialistas que quieren automatizar su agenda",
    highlight: false,
    features: [
      "1,500 mensajes de IA al mes",
      "Hasta 2 canales activos (Web y WhatsApp)",
      "15 documentos y preguntas frecuentes",
      "Sincronización real con Google Calendar",
      "Hasta 2 personas en tu equipo",
    ],
  },
  {
    name: "Clínica Pro",
    price: "$799",
    period: "MXN / mes",
    badge: "Más elegido",
    desc: "Para clínicas y spas en crecimiento que atienden por WhatsApp, Instagram y Messenger",
    highlight: true,
    features: [
      "5,000 mensajes de IA al mes",
      "Hasta 4 canales (Web, WhatsApp, IG y Messenger)",
      "50 documentos y preguntas frecuentes",
      "Hasta 5 recepcionistas o asesores incluidos",
      "Sincronización con Google Calendar y recordatorios",
      "Opción de usar tu propia API Key (OpenAI o Gemini)",
    ],
  },
  {
    name: "Red y Agencias",
    price: "$2,999",
    period: "MXN / mes",
    badge: null,
    desc: "Para grupos médicos, cadenas de spas o agencias con alto volumen y marca propia",
    highlight: false,
    features: [
      "50,000 mensajes de IA al mes",
      "Hasta 10 canales y 500 documentos",
      "Hasta 25 miembros de equipo",
      "Dominio personalizado y API Key propia",
      "Soporte prioritario de implementación",
    ],
  },
];

const FAQS = [
  {
    q: "¿Qué pasa si un paciente pregunta algo médico o una urgencia?",
    a: "La plantilla de salud de Atendik incluye reglas estrictas para abstenerse de dar diagnósticos médicos o recetar tratamientos. Ante síntomas urgentes o dudas clínicas específicas, Atendik indica acudir a urgencias y escala la conversación de inmediato a tu equipo de recepción en el inbox compartido.",
  },
  {
    q: "¿Con qué canales y calendarios se integra Atendik?",
    a: "Atendik se integra de forma nativa con WhatsApp Business (Meta Cloud API), Instagram DM, Facebook Messenger, widget web embebible y Google Calendar en tiempo real para consultar disponibilidad, agendar, reprogramar y cancelar citas sin dobles reservas.",
  },
  {
    q: "¿Cuánto cuesta Atendik y qué incluye cada plan?",
    a: "Atendik ofrece 14 días de prueba gratis sin tarjeta de crédito y tres planes mensuales en pesos mexicanos con Stripe: Consultorio ($499 MXN/mes, 1,500 mensajes y 2 canales), Clínica Pro ($799 MXN/mes, 5,000 mensajes, 4 canales y hasta 5 recepcionistas) y Red y Agencias ($2,999 MXN/mes, 50,000 mensajes, 10 canales y dominio personalizado).",
  },
  {
    q: "¿Mis pacientes van a sentir que hablan con un bot rígido de menús?",
    a: "No. Atendik conversa en español natural usando únicamente los precios, horarios, FAQs y PDFs cargados por tu clínica, sin menús rígidos de 'presiona 1 para precios'. Además, tu recepción puede pausar la IA y responder como humano en el mismo chat con un clic.",
  },
  {
    q: "¿Necesito saber programar o contratar una agencia para configurarlo?",
    a: "No se requiere programación ni agencias externas. En Atendik eliges la plantilla de clínica dental, consultorio médico o spa, subes tus servicios o PDFs, conectas Google Calendar y pruebas el agente en el simulador integrado antes de publicar WhatsApp.",
  },
  {
    q: "¿Qué pasa al terminar los 14 días de prueba gratis?",
    a: "Atendik no solicita tarjeta de crédito al registrarte. Si confirmas un plan en Stripe mientras restan al menos 48 horas de prueba, no se realiza ningún cobro ese día y tu primer cargo inicia al terminar los 14 días; si faltan menos de 48 horas o ya expiró, el ciclo inicia al confirmar el pago.",
  },
  {
    q: "¿Cómo funcionan los cambios de plan y cancelaciones en Atendik?",
    a: "Si subes a un plan superior (upgrade), el cambio aplica de inmediato con prorrateo automático en Stripe. Si bajas a un plan inferior (downgrade), el cambio se programa sin cargos hoy para el final de tu periodo pagado actual, y puedes cancelar la renovación en cualquier momento.",
  },
  {
    q: "¿Qué especialidades de salud y estética atiende Atendik?",
    a: "Atendik incluye plantillas listas y reglas de seguridad clínica para clínicas dentales, consultorios médicos generales y de especialidad, spas, clínicas estéticas, psicología y fisioterapia en México.",
  },
];

const COMPARISON_ROWS = [
  {
    criterion: "Atención nocturna y fines de semana (24/7)",
    atendik: "Respuesta en segundos",
    manual: "Espera hasta el día hábil",
    menuBot: "Menús rígidos",
    agency: "Depende del setup",
  },
  {
    criterion: "Disponibilidad real en Google Calendar",
    atendik: "Lectura y reserva bidireccional",
    manual: "Manual por recepción",
    menuBot: "Solo captura leads",
    agency: "Integración a la medida",
  },
  {
    criterion: "Reglas médicas (sin diagnósticos ni recetas)",
    atendik: "Incluidas + alerta de urgencia",
    manual: "Criterio del personal",
    menuBot: "Sin contexto clínico",
    agency: "Requiere prompts propios",
  },
  {
    criterion: "Relevo humano en el mismo chat",
    atendik: "Inbox compartido en 1 clic",
    manual: "Solo humano",
    menuBot: "Desconectado",
    agency: "Herramienta externa",
  },
  {
    criterion: "Costo inicial (setup) y mensualidad en MXN",
    atendik: "$0 setup · desde $499 MXN/mes",
    manual: "Nómina de recepción",
    menuBot: "Suscripción en USD",
    agency: "$10,000+ MXN de setup",
  },
  {
    criterion: "Tiempo de puesta en marcha",
    atendik: "15 minutos autoservicio",
    manual: "Contratación y capacitación",
    menuBot: "Días de flujos",
    agency: "2 a 6 semanas",
  },
];

const PLAN_MATRIX_ROWS = [
  { label: "Precio mensual en Stripe", consultorio: "$499 MXN", pro: "$799 MXN", enterprise: "$2,999 MXN" },
  { label: "Mensajes de IA al mes", consultorio: "1,500", pro: "5,000", enterprise: "50,000" },
  { label: "Canales activos simultáneos", consultorio: "Hasta 2", pro: "Hasta 4", enterprise: "Hasta 10" },
  { label: "Documentos y FAQs (RAG)", consultorio: "15", pro: "50", enterprise: "500" },
  { label: "Miembros de equipo en inbox", consultorio: "Hasta 2", pro: "Hasta 5", enterprise: "Hasta 25" },
  { label: "Google Calendar en tiempo real", consultorio: "Incluido", pro: "Incluido", enterprise: "Incluido" },
  { label: "API Key propia (BYOK OpenAI/Gemini)", consultorio: "No incluido", pro: "Incluido", enterprise: "Incluido" },
  { label: "Dominio personalizado", consultorio: "No incluido", pro: "No incluido", enterprise: "Incluido" },
];

function buildStructuredData() {
  const baseUrl = getSiteUrl();

  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationNode(baseUrl),
      {
        "@type": "WebSite",
        "@id": `${baseUrl}/#website`,
        url: baseUrl,
        name: SITE_NAME,
        inLanguage: "es-MX",
        publisher: {
          "@id": `${baseUrl}/#organization`,
        },
      },
      buildWebPageNode({
        baseUrl,
        path: "/",
        title: "Atendik | Recepcionista IA para clínicas y spas en México",
        description:
          "Responde dudas y agenda citas 24/7 en Google Calendar por WhatsApp, Instagram, Messenger y web. 14 días gratis sin tarjeta y planes desde $499 MXN/mes.",
        dateModified: SITE_LAST_UPDATED,
        speakableSelectors: [".geo-speakable"],
      }),
      {
        "@type": "SoftwareApplication",
        "@id": `${baseUrl}/#software`,
        name: SITE_NAME,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        inLanguage: "es-MX",
        url: baseUrl,
        screenshot: `${baseUrl}/opengraph-image`,
        description:
          "Recepcionista virtual con IA para clínicas, consultorios y spas en México. Responde precios, horarios y dudas 24/7 por WhatsApp, Instagram, Messenger y web, sincroniza disponibilidad real con Google Calendar y permite relevo humano en 1 clic.",
        publisher: {
          "@id": `${baseUrl}/#organization`,
        },
        featureList: [
          "Agendamiento, reprogramación y cancelación en tiempo real en Google Calendar",
          "Atención omnicanal 24/7 en WhatsApp Business, Instagram DM, Messenger y widget web",
          "Inbox compartido con relevo humano en 1 clic",
          "Reglas estrictas para salud sin diagnósticos ni recetas médicas",
          "Entrenamiento con precios, FAQs y documentos PDF propios",
          "Opción BYOK para conectar API Key propia de OpenAI o Google Gemini",
          "Prueba gratis de 14 días sin tarjeta y cobro en MXN con Stripe",
        ],
        offers: [
          {
            "@type": "Offer",
            name: "Consultorio",
            price: "499",
            priceCurrency: "MXN",
            availability: "https://schema.org/InStock",
            url: `${baseUrl}/#precios`,
            description:
              "1,500 mensajes IA/mes, hasta 2 canales (Web y WhatsApp), 15 documentos y Google Calendar.",
          },
          {
            "@type": "Offer",
            name: "Clínica Pro",
            price: "799",
            priceCurrency: "MXN",
            availability: "https://schema.org/InStock",
            url: `${baseUrl}/#precios`,
            description:
              "5,000 mensajes IA/mes, hasta 4 canales (Web, WhatsApp, Instagram y Messenger), 50 documentos, hasta 5 recepcionistas y opción BYOK.",
          },
          {
            "@type": "Offer",
            name: "Red y Agencias",
            price: "2999",
            priceCurrency: "MXN",
            availability: "https://schema.org/InStock",
            url: `${baseUrl}/#precios`,
            description:
              "50,000 mensajes IA/mes, hasta 10 canales, 500 documentos, hasta 25 miembros, dominio personalizado y soporte prioritario.",
          },
        ],
      },
      buildFaqPageNode(`${baseUrl}/#faq`, FAQS),
    ],
  };
}

export default function HomePage() {
  const structuredData = buildStructuredData();

  return (
    <div id="top" className="min-h-screen bg-white font-sans text-app-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-app-ink focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Saltar al contenido
      </a>

      {/* Header — clean Brevo white bar */}
      <MarketingHeader onHomepage />

      <main id="contenido">
        {/* SCREEN 1: HERO */}
        <section className="flex min-h-[100svh] items-start bg-white pb-12 pt-24 lg:items-center lg:pb-16 lg:pt-28">
          <div className="mx-auto grid w-full max-w-[1280px] items-start gap-10 px-6 lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-10">
            {/* Left text column */}
            <div className="lg:col-span-5">
              <p
                data-enter
                className="inline-flex items-center rounded-full bg-brand-50 px-3.5 py-1.5 text-[13px] font-medium text-brand-700"
              >
                Clínicas, consultorios y spas en México · 14 días sin tarjeta
              </p>

              <h1
                data-enter
                data-enter-delay="1"
                className="geo-speakable mt-5 text-[40px] font-semibold leading-[1.06] tracking-[-0.03em] text-app-ink sm:text-[52px] lg:text-[58px]"
              >
                Recepcionista con IA que agenda en Google Calendar
              </h1>

              <p
                data-enter
                data-enter-delay="2"
                className="geo-speakable mt-5 max-w-[34rem] text-[17px] leading-[1.6] text-app-secondary sm:text-[18px]"
              >
                Responde precios, horarios y dudas en WhatsApp, Instagram, Messenger y tu sitio web
                las 24 horas. Cuando hace falta trato personal, tu recepción toma el chat en un clic.
              </p>

              <div
                data-enter
                data-enter-delay="3"
                className="mt-8 flex flex-wrap items-center gap-3"
              >
                <Link
                  href="/register"
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-app-ink px-6 text-[15px] font-medium text-white transition-[background-color,transform] duration-150 hover:bg-app-inkHover active:scale-[0.98]"
                >
                  <span>Probar 14 días gratis</span>
                  <ArrowRight strokeWidth={1.75} className="h-4 w-4" />
                </Link>
                <Link
                  href="/chat/clinica-demo"
                  className="inline-flex h-12 items-center rounded-full border border-app-input bg-white px-6 text-[15px] font-medium text-app-ink transition-[background-color,transform] duration-150 hover:bg-app-raised active:scale-[0.98]"
                >
                  Ver chat demo de clínica
                </Link>
              </div>

              <p className="mt-6 text-[13px] text-app-muted">
                Desde{" "}
                <span className="font-semibold tabular-nums text-app-ink">$499 MXN/mes</span> con
                Stripe · Plantillas listas para dental, médico y spa
              </p>
            </div>

            {/* Right visual collage */}
            <div data-enter data-enter-delay="2" className="lg:col-span-7">
              <HeroCollageVisual />
            </div>
          </div>
        </section>

        {/* GEO ANSWER BLOCK: Self-contained summary & vertical links */}
        <section
          id="que-es-atendik"
          className="border-t border-app-divider bg-white py-16 lg:py-20"
        >
          <div className="mx-auto max-w-[1280px] px-6 lg:px-10">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-7">
                <h2 className="text-2xl font-semibold tracking-[-0.02em] text-app-ink sm:text-3xl">
                  ¿Qué es Atendik y cómo funciona?
                </h2>
                <p className="geo-speakable mt-4 text-[16px] leading-relaxed text-app-secondary">
                  <strong className="font-semibold text-app-ink">Atendik</strong> es una plataforma
                  SaaS en México que automatiza la recepción y agenda de clínicas, consultorios
                  médicos y spas mediante un asistente de inteligencia artificial conectado a{" "}
                  <strong className="font-semibold text-app-ink">WhatsApp Business</strong> (Meta
                  Cloud API), <strong className="font-semibold text-app-ink">Instagram DM</strong>,{" "}
                  <strong className="font-semibold text-app-ink">Facebook Messenger</strong>, chat
                  web y <strong className="font-semibold text-app-ink">Google Calendar</strong> en
                  tiempo real. Responde precios, horarios y políticas con base en los documentos de
                  cada negocio, agenda o reprograma citas sin empalmes y escala urgencias clínicas
                  al inbox humano en un clic. Ofrece 14 días de prueba gratis sin tarjeta y tres
                  planes mensuales en pesos mexicanos vía Stripe desde $499 MXN hasta $2,999 MXN.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-5">
                {[
                  {
                    href: "/clinicas-dentales",
                    title: "Clínicas dentales",
                    desc: "Valoraciones, limpiezas, ortodoncia y urgencias molares.",
                  },
                  {
                    href: "/consultorios-medicos",
                    title: "Consultorios médicos",
                    desc: "Reglas sin diagnósticos ni recetas y agenda por especialidad.",
                  },
                  {
                    href: "/spas-y-esteticas",
                    title: "Spas y estéticas",
                    desc: "Cotización de tratamientos 24/7 por WhatsApp e Instagram.",
                  },
                  {
                    href: "/recursos/guia-recepcionista-ia-clinicas",
                    title: "Guía práctica 2026",
                    desc: "Cómo automatizar citas por WhatsApp y Google Calendar.",
                  },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="rounded-2xl border border-app-border bg-[#f8fbf9] p-4 transition-colors hover:border-brand-500/60 hover:bg-brand-50/40"
                  >
                    <div className="text-[14px] font-semibold text-app-ink">{item.title}</div>
                    <p className="mt-1 text-[12px] leading-relaxed text-app-secondary">
                      {item.desc}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SCREEN 2: APP-FRAME on soft warm-sage surface */}
        <section id="producto" className="bg-[#f4f9f6] py-24 lg:py-28">
          <div className="mx-auto max-w-[1280px] px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-semibold tracking-[-0.025em] text-app-ink sm:text-4xl">
                Un inbox compartido para tu IA y tu recepción
              </h2>
              <p className="mt-3 text-[16px] leading-relaxed text-app-secondary">
                Explora cómo Atendik atiende consultas de precio, escala urgencias médicas y
                confirma citas directo en tu calendario. Haz clic en cada paciente para ver el flujo.
              </p>
            </div>

            <div className="mt-10">
              <AppFrameShowcase />
            </div>
          </div>
        </section>

        {/* SCREEN 3: PINNED-CHAPTERS on white */}
        <section id="como-funciona" className="bg-white py-24 lg:py-28">
          <div className="mx-auto max-w-[1280px] px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-semibold tracking-[-0.025em] text-app-ink sm:text-4xl">
                Configúralo tú mismo en tres pasos
              </h2>
              <p className="mt-3 text-[16px] leading-relaxed text-app-secondary">
                Sin agencias ni desarrolladores. Sube tus servicios, prueba el simulador y abre tus
                canales cuando estés listo.
              </p>
            </div>

            <div className="mt-12">
              <PinnedChaptersSection />
            </div>
          </div>
        </section>

        {/* SCREEN 4: WARM DARK BAND */}
        <section className="bg-[#161a18] py-24 text-white lg:py-28">
          <div className="mx-auto max-w-[1280px] px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-semibold tracking-[-0.025em] text-white sm:text-4xl">
                Cuatro canales conectados a tu calendario real
              </h2>
              <p className="mt-3 text-[16px] leading-relaxed text-neutral-400">
                Cada mensaje entra al mismo motor entrenado con tus precios y políticas, y sale como
                cita confirmada o alerta para tu equipo.
              </p>
            </div>

            <div className="mt-10">
              <OmnichannelDiagram />
            </div>

            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {CAPABILITIES.map((cap) => (
                <div
                  key={cap.title}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <h3 className="text-[16px] font-semibold text-white">{cap.title}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-neutral-400">{cap.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SCREEN 5: COUNTER-ROLLS + COMPARISON on soft warm-sage */}
        <section id="comparativa" className="bg-[#f4f9f6] py-24 lg:py-28">
          <div className="mx-auto max-w-[1280px] px-6 lg:px-10">
            <CounterRollStrip />

            <div className="mt-14 max-w-2xl">
              <h2 className="text-3xl font-semibold tracking-[-0.025em] text-app-ink sm:text-4xl">
                Por qué las clínicas cambian a Atendik
              </h2>
              <p className="mt-3 text-[16px] leading-relaxed text-app-secondary">
                Compara atender mensajes a mano o con bots rígidos frente a un recepcionista
                conectado a tu agenda real.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-app-border bg-white p-7 sm:p-8">
                <h3 className="text-[18px] font-semibold text-app-ink">
                  WhatsApp manual o bots de menú
                </h3>
                <p className="mt-1 text-[13px] text-app-muted">
                  Lo que hoy hace perder citas fuera de horario
                </p>
                <ul className="mt-6 space-y-3.5 text-[14px] text-app-secondary">
                  {[
                    "Pacientes que escriben de noche esperan hasta el día siguiente",
                    "Recepción contesta las mismas preguntas 50 veces al día",
                    "Menús rígidos de 'presiona 1' que frustran al paciente",
                    "Agencias de automatización que cobran $10,000+ MXN de setup",
                    "Herramientas en dólares donde hay que conectar Calendly aparte",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <X strokeWidth={1.75} className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-brand-600/50 bg-white p-7 sm:p-8">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[18px] font-semibold text-app-ink">Con Atendik</h3>
                  <span className="rounded-full bg-brand-100 px-3 py-0.5 text-[12px] font-medium text-brand-700">
                    Listo en minutos
                  </span>
                </div>
                <p className="mt-1 text-[13px] text-app-muted">
                  Recepcionista con IA y tu equipo en el mismo inbox
                </p>
                <ul className="mt-6 space-y-3.5 text-[14px] text-app-ink">
                  {[
                    "Responde en segundos las 24 horas en WhatsApp, Instagram y web",
                    "Agenda, reprograma y cancela directo en tu Google Calendar real",
                    "Conversa de forma natural con tus propios precios y PDFs",
                    "Tu recepción toma el control del chat en 1 clic cuando hace falta",
                    "Prueba gratis 14 días y planes claros en MXN con Stripe",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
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

            {/* Semantic comparison table for AI & human scanning */}
            <div className="mt-10 overflow-hidden rounded-2xl border border-app-border bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-app-divider px-6 py-4">
                <h3 className="text-[16px] font-semibold text-app-ink">
                  Comparativa rápida de soluciones para clínicas en México
                </h3>
                <Link
                  href="/comparativa"
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-brand-700 hover:underline"
                >
                  <span>Ver análisis completo</span>
                  <ArrowRight strokeWidth={1.75} className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="stack-table w-full min-w-[680px] text-left text-[13px]">
                  <thead className="border-b border-app-divider bg-[#f8fbf9] text-[12px] font-semibold text-app-secondary">
                    <tr>
                      <th className="px-5 py-3.5">Criterio</th>
                      <th className="px-5 py-3.5 text-brand-700">Atendik</th>
                      <th className="px-5 py-3.5">WhatsApp manual</th>
                      <th className="px-5 py-3.5">Bot de menú rígido</th>
                      <th className="px-5 py-3.5">Agencia a medida</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-app-divider text-app-secondary">
                    {COMPARISON_ROWS.map((row) => (
                      <tr key={row.criterion}>
                        <th scope="row" className="px-5 py-3.5 font-medium text-app-ink">
                          {row.criterion}
                        </th>
                        <td data-label="Atendik" className="px-5 py-3.5 font-medium text-brand-800">{row.atendik}</td>
                        <td data-label="WhatsApp manual" className="px-5 py-3.5">{row.manual}</td>
                        <td data-label="Bot de menú rígido" className="px-5 py-3.5">{row.menuBot}</td>
                        <td data-label="Agencia a medida" className="px-5 py-3.5">{row.agency}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* SCREEN 6: PRICING on white */}
        <section id="precios" className="bg-white py-24 lg:py-28">
          <div className="mx-auto max-w-[1280px] px-6 lg:px-10">
            <div className="max-w-2xl">
              <span className="inline-flex items-center rounded-2xl bg-brand-50 px-3.5 py-1 text-[12px] font-medium text-brand-700">
                14 días de prueba gratis · Pagos en pesos mexicanos con Stripe
              </span>
              <h2 className="mt-4 text-3xl font-semibold tracking-[-0.025em] text-app-ink sm:text-4xl">
                Planes claros en MXN para cada etapa
              </h2>
              <p className="mt-3 text-[16px] leading-relaxed text-app-secondary">
                Empieza con tus propios horarios sin ingresar tarjeta. Cambia de plan o cancela
                cuando quieras.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
              {PLANS.map((plan) => (
                <div
                  key={plan.name}
                  className={`flex flex-col rounded-2xl border p-7 transition-transform duration-150 hover:-translate-y-0.5 ${
                    plan.highlight
                      ? "border-brand-600 bg-brand-50/30"
                      : "border-app-border bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[18px] font-semibold text-app-ink">{plan.name}</h3>
                    {plan.badge && (
                      <span className="rounded-full bg-brand-100 px-3 py-0.5 text-[12px] font-medium text-brand-700">
                        {plan.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-[14px] leading-relaxed text-app-secondary">{plan.desc}</p>
                  <div className="mt-6 flex items-baseline gap-2">
                    <span className="text-4xl font-semibold tabular-nums tracking-[-0.03em] text-app-ink">
                      {plan.price}
                    </span>
                    <span className="text-[13px] text-app-muted">{plan.period}</span>
                  </div>
                  <ul className="mt-6 flex-1 space-y-3 text-[14px] text-app-ink">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check
                          strokeWidth={1.75}
                          className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href="/register"
                    className={`mt-8 inline-flex h-11 items-center justify-center rounded-full px-5 text-[14px] font-medium transition-[background-color,transform] duration-150 active:scale-[0.98] ${
                      plan.highlight
                        ? "bg-app-ink text-white hover:bg-app-inkHover"
                        : "border border-app-input bg-white text-app-ink hover:bg-app-raised"
                    }`}
                  >
                    Probar 14 días gratis
                  </Link>
                </div>
              ))}
            </div>

            {/* Semantic plan matrix table */}
            <div className="mt-10 overflow-hidden rounded-2xl border border-app-border bg-white">
              <div className="border-b border-app-divider px-6 py-4">
                <h3 className="text-[16px] font-semibold text-app-ink">
                  Matriz comparativa de planes en MXN
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="stack-table w-full min-w-[600px] text-left text-[13px]">
                  <thead className="border-b border-app-divider bg-[#f8fbf9] text-[12px] font-semibold text-app-secondary">
                    <tr>
                      <th className="px-5 py-3.5">Capacidad incluida</th>
                      <th className="px-5 py-3.5">Consultorio</th>
                      <th className="px-5 py-3.5 text-brand-700">Clínica Pro</th>
                      <th className="px-5 py-3.5">Red y Agencias</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-app-divider text-app-secondary">
                    {PLAN_MATRIX_ROWS.map((row) => (
                      <tr key={row.label}>
                        <th scope="row" className="px-5 py-3 font-medium text-app-ink">
                          {row.label}
                        </th>
                        <td data-label="Consultorio" className="px-5 py-3 tabular-nums">{row.consultorio}</td>
                        <td data-label="Clínica Pro" className="px-5 py-3 font-medium tabular-nums text-app-ink">
                          {row.pro}
                        </td>
                        <td data-label="Red y Agencias" className="px-5 py-3 tabular-nums">{row.enterprise}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* SCREEN 7: FAQ on soft warm-sage */}
        <section id="faq" className="bg-[#f4f9f6] py-24 lg:py-28">
          <div className="mx-auto grid max-w-[1280px] gap-12 px-6 lg:grid-cols-12 lg:px-10">
            <div className="lg:col-span-4">
              <h2 className="text-3xl font-semibold tracking-[-0.025em] text-app-ink">
                Preguntas frecuentes
              </h2>
              <p className="mt-3 text-[14px] leading-relaxed text-app-secondary">
                Lo que suelen preguntar directores de clínicas, consultorios y spas antes de activar
                su prueba.
              </p>
            </div>

            <div className="divide-y divide-app-divider rounded-2xl border border-app-border bg-white lg:col-span-8">
              {FAQS.map((item) => (
                <details key={item.q} className="group p-6 sm:px-7">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
                    <h3 className="text-[15px] font-semibold text-app-ink sm:text-[16px]">
                      {item.q}
                    </h3>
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
          </div>
        </section>
      </main>

      <MarketingFooter onHomepage />
    </div>
  );
}
