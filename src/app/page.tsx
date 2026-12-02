import Link from "next/link";
import { ArrowRight, Check, ChevronDown, X } from "lucide-react";
import { AtendikMark } from "@/components/AtendikLogo";
import {
  HeroCollageVisual,
  AppFrameShowcase,
  PinnedChaptersSection,
  OmnichannelDiagram,
  CounterRollStrip,
} from "@/components/LandingInteractive";
import { getSiteUrl, SITE_EMAIL, SITE_NAME } from "@/lib/site-url";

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
    desc: "Suscripciones transparentes con Mercado Pago en pesos mexicanos y opción de conectar tu API Key de OpenAI o Gemini.",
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
    a: "Atendik ofrece 14 días de prueba gratis sin tarjeta de crédito y tres planes mensuales en pesos mexicanos con Mercado Pago: Consultorio ($499 MXN/mes, 1,500 mensajes y 2 canales), Clínica Pro ($799 MXN/mes, 5,000 mensajes, 4 canales y hasta 5 recepcionistas) y Red y Agencias ($2,999 MXN/mes, 50,000 mensajes, 10 canales y dominio personalizado).",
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
    a: "Atendik no solicita tarjeta de crédito al registrarte. Al terminar los 14 días de prueba puedes elegir el plan que mejor se ajuste a tu clínica y pagar mensualmente en MXN mediante Mercado Pago, o cambiar de plan y cancelar cuando quieras.",
  },
];

function buildStructuredData() {
  const baseUrl = getSiteUrl();

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${baseUrl}/#organization`,
        name: SITE_NAME,
        url: baseUrl,
        logo: {
          "@type": "ImageObject",
          url: `${baseUrl}/icon.svg`,
        },
        description:
          "Atendik es una plataforma SaaS de recepcionista con IA para clínicas, consultorios y spas en México que responde dudas 24/7 y agenda citas reales en Google Calendar por WhatsApp, Instagram, Messenger y sitio web.",
        email: SITE_EMAIL,
        areaServed: {
          "@type": "Country",
          name: "Mexico",
        },
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer support",
          email: SITE_EMAIL,
          availableLanguage: ["es-MX", "es"],
        },
        knowsAbout: [
          "Recepcionista con IA para clínicas",
          "Agendamiento de citas en Google Calendar por WhatsApp",
          "Atención omnicanal en WhatsApp, Instagram y Messenger",
          "Automatización para consultorios médicos, dentales y spas en México",
          "Inbox compartido con relevo humano en 1 clic",
        ],
      },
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
      {
        "@type": "WebPage",
        "@id": `${baseUrl}/#webpage`,
        url: baseUrl,
        name: "Atendik | Recepcionista con IA para clínicas, consultorios y spas en México",
        isPartOf: {
          "@id": `${baseUrl}/#website`,
        },
        about: {
          "@id": `${baseUrl}/#software`,
        },
        inLanguage: "es-MX",
        speakable: {
          "@type": "SpeakableSpecification",
          cssSelector: [".geo-speakable"],
        },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${baseUrl}/#software`,
        name: SITE_NAME,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        inLanguage: "es-MX",
        url: baseUrl,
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
          "Prueba gratis de 14 días sin tarjeta y cobro en MXN con Mercado Pago",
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
      {
        "@type": "FAQPage",
        "@id": `${baseUrl}/#faq`,
        mainEntity: FAQS.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.a,
          },
        })),
      },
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
      <header className="fixed inset-x-0 top-0 z-40 border-b border-app-divider bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-6 lg:px-10">
          <Link href="#top" className="inline-flex items-center gap-2.5">
            <AtendikMark variant="warm-green" shape="circle" className="h-7 w-7 shrink-0" />
            <span className="text-[18px] font-semibold tracking-[-0.02em] text-app-ink">
              Atendik
            </span>
          </Link>

          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-8 text-[14px] font-medium text-app-secondary md:flex"
          >
            <a href="#producto" className="ts-link-draw hover:text-app-ink">
              Producto
            </a>
            <a href="#como-funciona" className="ts-link-draw hover:text-app-ink">
              Cómo funciona
            </a>
            <a href="#comparativa" className="ts-link-draw hover:text-app-ink">
              Comparativa
            </a>
            <a href="#precios" className="ts-link-draw hover:text-app-ink">
              Precios
            </a>
            <a href="#faq" className="ts-link-draw hover:text-app-ink">
              Preguntas
            </a>
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              href="/login"
              className="inline-flex h-9 items-center rounded-full px-3.5 text-[14px] font-medium text-app-ink transition-colors hover:bg-app-raised"
            >
              Iniciar sesión
            </Link>
            <Link
              href="/register"
              className="inline-flex h-10 items-center rounded-full bg-app-ink px-5 text-[14px] font-medium text-white transition-[background-color,transform] duration-150 hover:bg-app-inkHover active:scale-[0.98]"
            >
              Probar 14 días gratis
            </Link>
          </div>
        </div>
      </header>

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
                Mercado Pago · Plantillas listas para dental, médico y spa
              </p>
            </div>

            {/* Right visual collage */}
            <div data-enter data-enter-delay="2" className="lg:col-span-7">
              <HeroCollageVisual />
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

            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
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

            <div className="mt-10 grid gap-6 md:grid-cols-2">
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
                    "Prueba gratis 14 días y planes claros en MXN con Mercado Pago",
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
          </div>
        </section>

        {/* SCREEN 6: PRICING on white */}
        <section id="precios" className="bg-white py-24 lg:py-28">
          <div className="mx-auto max-w-[1280px] px-6 lg:px-10">
            <div className="max-w-2xl">
              <span className="inline-flex items-center rounded-full bg-brand-50 px-3.5 py-1 text-[12px] font-medium text-brand-700">
                14 días de prueba gratis · Pagos en pesos mexicanos con Mercado Pago
              </span>
              <h2 className="mt-4 text-3xl font-semibold tracking-[-0.025em] text-app-ink sm:text-4xl">
                Planes claros en MXN para cada etapa
              </h2>
              <p className="mt-3 text-[16px] leading-relaxed text-app-secondary">
                Empieza con tus propios horarios sin ingresar tarjeta. Cambia de plan o cancela
                cuando quieras.
              </p>
            </div>

            <div className="mt-12 grid gap-6 lg:grid-cols-3">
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
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold text-app-ink sm:text-[16px]">
                    <span>{item.q}</span>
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

      {/* SCREEN 8: FOOTER */}
      <footer className="bg-[#161a18] py-24 text-white">
        <div className="mx-auto max-w-[1280px] px-6 lg:px-10">
          {/* Row 1: Closing CTA */}
          <div className="flex flex-col justify-between gap-8 border-b border-white/10 pb-16 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-semibold tracking-[-0.025em] text-white sm:text-5xl">
                Activa tu recepcionista virtual hoy mismo
              </h2>
              <p className="mt-4 text-[16px] text-neutral-400">
                14 días gratis con tus propios horarios y servicios. Sin tarjeta de crédito.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/register"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-brand-500 px-6 text-[15px] font-medium text-white transition-[background-color,transform] duration-150 hover:bg-brand-600 active:scale-[0.98]"
              >
                <span>Probar 14 días gratis</span>
                <ArrowRight strokeWidth={1.75} className="h-4 w-4" />
              </Link>
              <Link
                href="/chat/clinica-demo"
                className="inline-flex h-12 items-center rounded-full border border-white/25 px-6 text-[15px] font-medium text-white transition-[background-color,transform] duration-150 hover:bg-white/10 active:scale-[0.98]"
              >
                Ver chat demo de clínica
              </Link>
            </div>
          </div>

          {/* Row 2: Footer columns */}
          <div className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Link href="#top" className="inline-flex items-center gap-2.5">
                <AtendikMark variant="warm-green" shape="circle" className="h-7 w-7 shrink-0" />
                <span className="text-[18px] font-semibold tracking-[-0.02em] text-white">
                  Atendik
                </span>
              </Link>
              <p className="mt-3 text-[13px] leading-relaxed text-neutral-400">
                Recepcionista con IA y agenda en Google Calendar para clínicas, consultorios y spas
                en México.
              </p>
            </div>

            <div>
              <div className="text-[13px] font-semibold text-white">Producto</div>
              <ul className="mt-3 space-y-2.5 text-[13px] text-neutral-400">
                <li>
                  <a href="#producto" className="ts-link-draw hover:text-white">
                    Inbox compartido
                  </a>
                </li>
                <li>
                  <a href="#como-funciona" className="ts-link-draw hover:text-white">
                    Cómo funciona
                  </a>
                </li>
                <li>
                  <a href="#precios" className="ts-link-draw hover:text-white">
                    Precios en MXN
                  </a>
                </li>
                <li>
                  <Link href="/chat/clinica-demo" className="ts-link-draw hover:text-white">
                    Chat demo en vivo
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <div className="text-[13px] font-semibold text-white">Especialidades</div>
              <ul className="mt-3 space-y-2.5 text-[13px] text-neutral-400">
                <li>Clínicas dentales</li>
                <li>Consultorios médicos</li>
                <li>Spas y estéticas</li>
                <li>Psicología y fisioterapia</li>
              </ul>
            </div>

            <div>
              <div className="text-[13px] font-semibold text-white">Acceso y legal</div>
              <ul className="mt-3 space-y-2.5 text-[13px] text-neutral-400">
                <li>
                  <Link href="/login" className="ts-link-draw hover:text-white">
                    Iniciar sesión
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="ts-link-draw hover:text-white">
                    Crear cuenta gratis
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="ts-link-draw hover:text-white">
                    Términos de servicio
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="ts-link-draw hover:text-white">
                    Política de privacidad
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-[13px] text-neutral-500">
            <span>© {new Date().getFullYear()} Atendik</span>
            <span className="font-mono text-[12px]">soporte@atendik.com</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
