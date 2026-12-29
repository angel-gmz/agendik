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

const PAGE_PATH = "/spas-y-esteticas";
const PAGE_TITLE = "Recepcionista IA para spas y clínicas estéticas";
const PAGE_DESCRIPTION =
  "Convierte mensajes de Instagram DM, WhatsApp y Messenger en citas confirmadas en Google Calendar para tu spa o clínica estética. 14 días gratis en México.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: PAGE_PATH,
  },
};

const SPA_FAQS: FaqEntry[] = [
  {
    q: "¿Puedo conectar Instagram DM, WhatsApp Business y Facebook Messenger en un mismo lugar?",
    a: "Sí. Con el plan Clínica Pro ($799 MXN/mes) conectas hasta 4 canales simultáneos (Widget Web, WhatsApp Business, Instagram DM y Messenger) centralizados en un mismo inbox compartido para hasta 5 asesores.",
  },
  {
    q: "¿Cómo maneja la IA tratamientos con diferente duración como faciales o depilación?",
    a: "Cada servicio configurado en Atendik tiene su propia duración en minutos (por ejemplo, 30, 50 o 90 min). Al consultar Google Calendar, el asistente solo ofrece bloques horarios donde cabe la duración completa del tratamiento.",
  },
  {
    q: "¿Puede responder preguntas sobre paquetes, cuidados previos o métodos de pago?",
    a: "Sí. Subes tus menús de servicios, PDFs de paquetes o políticas de anticipo y cancelación, y el asistente responde en español natural citando exactamente tus condiciones.",
  },
  {
    q: "¿Qué pasa si un cliente pide una recomendación estética personalizada?",
    a: "Cuando la consulta requiere evaluación de piel, contraindicaciones o seguimiento VIP, tu equipo puede tomar el control del chat en un clic desde el inbox sin que el cliente cambie de conversación.",
  },
];

const SPA_CHANNELS_TABLE = [
  {
    channel: "Instagram DM",
    useCase: "Prospectos que responden a reels o anuncios de faciales, botox o depilación.",
    automation: "Cotiza el tratamiento al instante y agenda la cita de valoración.",
  },
  {
    channel: "WhatsApp Business",
    useCase: "Pacientes recurrentes que agendan retoques, masajes o reprograman horarios.",
    automation: "Lee Google Calendar en vivo y envía recordatorios antes de la sesión.",
  },
  {
    channel: "Facebook Messenger",
    useCase: "Campañas locales de promociones y paquetes por temporada.",
    automation: "Resuelve dudas de precios y ubicación 24/7 sin menú numérico.",
  },
  {
    channel: "Widget Web embebible",
    useCase: "Visitantes en tu sitio web que buscan reservar sin llamar por teléfono.",
    automation: "Atiende en tu propio dominio y sincroniza con el mismo calendario.",
  },
];

export default function SpasAndAestheticsPage() {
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
        { name: "Spas y estéticas", path: PAGE_PATH },
      ]),
      buildFaqPageNode(`${baseUrl}${PAGE_PATH}#faq`, SPA_FAQS),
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
              / <span className="text-app-ink">Spas y estéticas</span>
            </nav>

            <span className="inline-flex rounded-2xl bg-brand-50 px-3.5 py-1 text-[12px] font-medium text-brand-700">
              Spas, medicina estética y dermatología · Actualizado: {SITE_LAST_UPDATED_LABEL}
            </span>

            <h1 className="mt-4 max-w-3xl text-[34px] font-semibold leading-[1.1] tracking-[-0.025em] text-app-ink sm:text-[46px]">
              Convierte mensajes de Instagram y WhatsApp en citas para tu spa o clínica estética
            </h1>

            <p className="geo-speakable mt-5 max-w-3xl text-[17px] leading-[1.65] text-app-secondary">
              <strong className="font-semibold text-app-ink">
                Atendik para spas y clínicas estéticas
              </strong>{" "}
              responde automáticamente precios de tratamientos, duración de sesiones, promociones y
              cuidados previos por Instagram DM, WhatsApp Business, Messenger y chat web, agenda
              espacios libres en Google Calendar y entrega la conversación a tus asesoras en un clic
              cuando hace falta cierre personalizado.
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
                Ver demostración en vivo
              </Link>
            </div>
          </div>
        </section>

        <section className="bg-[#f4f9f6] py-16 lg:py-20">
          <div className="mx-auto max-w-[1120px] px-6 lg:px-10">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-app-ink sm:text-3xl">
              Atención omnicanal pensada para ventas y reservas estéticas
            </h2>
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-app-border bg-white p-6">
                <h3 className="text-[17px] font-semibold text-app-ink">
                  Sin perder leads de pauta en redes sociales
                </h3>
                <ul className="mt-4 space-y-2.5 text-[14px] text-app-secondary">
                  {[
                    "Responde en segundos cuando un prospecto escribe de noche tras ver un anuncio.",
                    "Comparte tarifas, paquetes y duración exacta de cada tratamiento.",
                    "Cierra la cita en Google Calendar sin mandar enlaces externos complicados.",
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
                  Escalable para cadenas y sucursales
                </h3>
                <ul className="mt-4 space-y-2.5 text-[14px] text-app-secondary">
                  {[
                    "Hasta 5 miembros en Clínica Pro ($799 MXN/mes) o 25 en Red y Agencias.",
                    "Dominio personalizado y hasta 10 canales en Red y Agencias ($2,999 MXN/mes).",
                    "Opción BYOK para conectar tu propia API Key de OpenAI o Google Gemini.",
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
                  Flujo omnicanal para spas y medicina estética
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="stack-table w-full min-w-[600px] text-left text-[13px]">
                  <thead className="border-b border-app-divider bg-[#f8fbf9] text-[12px] font-semibold text-app-secondary">
                    <tr>
                      <th className="px-5 py-3.5">Canal</th>
                      <th className="px-5 py-3.5">Origen del cliente</th>
                      <th className="px-5 py-3.5 text-brand-700">Acción automática de Atendik</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-app-divider text-app-secondary">
                    {SPA_CHANNELS_TABLE.map((row) => (
                      <tr key={row.channel}>
                        <th scope="row" className="px-5 py-3.5 font-medium text-app-ink">
                          {row.channel}
                        </th>
                        <td data-label="Origen del cliente" className="px-5 py-3.5">{row.useCase}</td>
                        <td data-label="Acción automática de Atendik" className="px-5 py-3.5 font-medium text-brand-800">
                          {row.automation}
                        </td>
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
              Preguntas frecuentes para spas y clínicas estéticas
            </h2>
            <div className="mt-8 divide-y divide-app-divider rounded-2xl border border-app-border bg-white">
              {SPA_FAQS.map((item) => (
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
                Clínicas dentales
              </Link>
              <Link
                href="/consultorios-medicos"
                className="rounded-full border border-app-input px-4 py-2 font-medium text-app-ink hover:bg-app-raised"
              >
                Consultorios médicos
              </Link>
              <Link
                href="/comparativa"
                className="rounded-full border border-app-input px-4 py-2 font-medium text-app-ink hover:bg-app-raised"
              >
                Comparativa en MXN
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
