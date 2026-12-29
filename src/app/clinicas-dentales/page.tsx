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

const PAGE_PATH = "/clinicas-dentales";
const PAGE_TITLE = "Recepcionista con IA para clínicas dentales";
const PAGE_DESCRIPTION =
  "Automatiza citas de valoración, limpieza y ortodoncia por WhatsApp y Google Calendar 24/7. Prueba Atendik 14 días gratis sin tarjeta desde $499 MXN/mes.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: PAGE_PATH,
  },
};

const DENTAL_FAQS: FaqEntry[] = [
  {
    q: "¿Cómo agenda Atendik citas de valoración o limpieza dental en Google Calendar?",
    a: "Atendik consulta la disponibilidad real de tu Google Calendar según la duración de cada servicio dental (por ejemplo, 30 min para valoración o 45 min para limpieza), ofrece horarios libres al paciente por WhatsApp o web y crea el evento confirmado al instante.",
  },
  {
    q: "¿Qué hace la IA si un paciente escribe por dolor molar intenso o urgencia dental?",
    a: "La plantilla dental de Atendik se abstiene de recetar analgésicos, antibióticos o emitir diagnósticos clínicos. Ante signos de alarma como fiebre, inflamación severa o dolor agudo, recomienda atención presencial urgente y escala el chat de inmediato a tu recepción en el inbox compartido.",
  },
  {
    q: "¿Puede responder precios de ortodoncia, resinas, extracciones o planes de pago?",
    a: "Sí. Cargas tu lista de servicios, rangos de precios o PDFs informativos y Atendik responde exclusivamente con los datos autorizados de tu clínica, sin inventar promociones ni costos.",
  },
  {
    q: "¿Cuánto cuesta Atendik para un consultorio o clínica dental en México?",
    a: "Incluye 14 días de prueba gratis sin tarjeta y planes mensuales en MXN con Stripe: Consultorio ($499 MXN/mes, 1,500 mensajes), Clínica Pro ($799 MXN/mes, 5,000 mensajes y 4 canales) y Red y Agencias ($2,999 MXN/mes).",
  },
];

const DENTAL_FLOW_ROWS = [
  {
    scenario: "Paciente pregunta precio de limpieza o valoración a las 22:30",
    manual: "Responde hasta el día siguiente; alto riesgo de que agende en otra clínica.",
    atendik: "Responde en segundos con tu tarifa exacta y ofrece los próximos horarios libres.",
  },
  {
    scenario: "Reprogramación o cancelación de cita de ortodoncia",
    manual: "Recepción busca manualmente en libreta o calendario y edita el horario.",
    atendik: "Valida correo o teléfono del paciente, mueve la cita en Google Calendar y libera el espacio.",
  },
  {
    scenario: "Consulta por dolor agudo, absceso o sangrado",
    manual: "Depende de cuándo revise el teléfono la persona en turno.",
    atendik: "Se abstiene de recetar, sugiere valoración urgente y dispara alerta al equipo humano.",
  },
  {
    scenario: "Recordatorio para reducir inasistencias (no-shows)",
    manual: "Mensajes copiados y pegados uno por uno cada mañana.",
    atendik: "Recordatorios automáticos configurables por correo o WhatsApp antes de cada cita.",
  },
];

export default function DentalClinicsPage() {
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
        { name: "Clínicas dentales", path: PAGE_PATH },
      ]),
      buildFaqPageNode(`${baseUrl}${PAGE_PATH}#faq`, DENTAL_FAQS),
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
              / <span className="text-app-ink">Clínicas dentales</span>
            </nav>

            <span className="inline-flex rounded-2xl bg-brand-50 px-3.5 py-1 text-[12px] font-medium text-brand-700">
              Odontología y clínicas dentales en México · Actualizado: {SITE_LAST_UPDATED_LABEL}
            </span>

            <h1 className="mt-4 max-w-3xl text-[34px] font-semibold leading-[1.1] tracking-[-0.025em] text-app-ink sm:text-[46px]">
              Recepcionista con IA para clínicas dentales que agenda por WhatsApp
            </h1>

            <p className="geo-speakable mt-5 max-w-3xl text-[17px] leading-[1.65] text-app-secondary">
              <strong className="font-semibold text-app-ink">
                Atendik para clínicas dentales
              </strong>{" "}
              es un asistente virtual conectado a WhatsApp Business, Instagram DM, Messenger y
              Google Calendar que responde tarifas de valoración, limpieza, resinas y ortodoncia las
              24 horas, agenda o reprograma citas sin empalmes y escala urgencias dentales a tu
              recepción en un clic. Funciona desde $499 MXN/mes con 14 días de prueba gratis sin
              tarjeta.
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
                href="/chat/clinica-demo"
                className="inline-flex h-11 items-center rounded-full border border-app-input bg-white px-6 text-[14px] font-medium text-app-ink transition-colors hover:bg-app-raised"
              >
                Probar demo dental en vivo
              </Link>
            </div>
          </div>
        </section>

        <section className="bg-[#f4f9f6] py-16 lg:py-20">
          <div className="mx-auto max-w-[1120px] px-6 lg:px-10">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-app-ink sm:text-3xl">
              Qué resuelve en el día a día de un consultorio dental
            </h2>
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              {[
                {
                  title: "Valoraciones y primera vez",
                  points: [
                    "Responde costo de consulta de valoración y requisitos de primera visita.",
                    "Muestra horarios libres reales según duración del sillón dental.",
                    "Solicita nombre completo y correo o teléfono antes de confirmar.",
                  ],
                },
                {
                  title: "Seguimiento y ortodoncia",
                  points: [
                    "Permite reprogramar o cancelar validando la titularidad del paciente.",
                    "Envía recordatorios previos para reducir huecos por inasistencia.",
                    "Mantiene historial completo en el inbox compartido del equipo.",
                  ],
                },
                {
                  title: "Seguridad clínica estricta",
                  points: [
                    "Nunca receta medicamentos ni sugiere diagnósticos odontológicos.",
                    "Escala casos de dolor agudo, fiebre o trauma dental a recepción.",
                    "Relevo humano en un clic cuando el caso requiere trato personal.",
                  ],
                },
              ].map((card) => (
                <div
                  key={card.title}
                  className="rounded-2xl border border-app-border bg-white p-6"
                >
                  <h3 className="text-[17px] font-semibold text-app-ink">{card.title}</h3>
                  <ul className="mt-4 space-y-2.5 text-[14px] text-app-secondary">
                    {card.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <Check
                          strokeWidth={1.75}
                          className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                        />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="mt-10 overflow-hidden rounded-2xl border border-app-border bg-white">
              <div className="border-b border-app-divider px-6 py-4">
                <h2 className="text-[17px] font-semibold text-app-ink">
                  Recepción dental manual vs. Atendik con Google Calendar
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="stack-table w-full min-w-[620px] text-left text-[13px]">
                  <thead className="border-b border-app-divider bg-[#f8fbf9] text-[12px] font-semibold text-app-secondary">
                    <tr>
                      <th className="px-5 py-3.5">Escenario en clínica dental</th>
                      <th className="px-5 py-3.5">Atención manual</th>
                      <th className="px-5 py-3.5 text-brand-700">Con Atendik</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-app-divider text-app-secondary">
                    {DENTAL_FLOW_ROWS.map((row) => (
                      <tr key={row.scenario}>
                        <th scope="row" className="px-5 py-3.5 font-medium text-app-ink">
                          {row.scenario}
                        </th>
                        <td data-label="Atención manual" className="px-5 py-3.5">{row.manual}</td>
                        <td data-label="Con Atendik" className="px-5 py-3.5 font-medium text-brand-800">{row.atendik}</td>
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
              Preguntas frecuentes para clínicas dentales
            </h2>
            <div className="mt-8 divide-y divide-app-divider rounded-2xl border border-app-border bg-white">
              {DENTAL_FAQS.map((item) => (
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
                href="/consultorios-medicos"
                className="rounded-full border border-app-input px-4 py-2 font-medium text-app-ink hover:bg-app-raised"
              >
                Ver solución para consultorios médicos
              </Link>
              <Link
                href="/spas-y-esteticas"
                className="rounded-full border border-app-input px-4 py-2 font-medium text-app-ink hover:bg-app-raised"
              >
                Ver solución para spas y estéticas
              </Link>
              <Link
                href="/comparativa"
                className="rounded-full border border-app-input px-4 py-2 font-medium text-app-ink hover:bg-app-raised"
              >
                Comparativa frente a bots y agencias
              </Link>
              <Link
                href="/recursos/guia-recepcionista-ia-clinicas"
                className="rounded-full border border-app-input px-4 py-2 font-medium text-app-ink hover:bg-app-raised"
              >
                Leer guía de implementación 2026
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
