import type { Metadata } from "next";
import Link from "next/link";
import ChatWidgetClient from "@/components/ChatWidgetClient";
import { getSiteUrl } from "@/lib/site-url";
import { buildBreadcrumbList } from "@/lib/seo/structured-data";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}): Promise<Metadata> {
  const { tenantSlug } = await params;
  const isDemo = tenantSlug === "clinica-demo";
  const title = isDemo
    ? "Chat Demo de Clínica Dental con IA"
    : `Asistente virtual | ${tenantSlug}`;
  const description = isDemo
    ? "Prueba en vivo a la recepcionista virtual de Atendik: consulta precios, disponibilidad en Google Calendar y agenda una cita de prueba en español."
    : "Conversa con el asistente virtual para resolver dudas frecuentes y agendar una cita.";

  return {
    title,
    description,
    alternates: {
      canonical: `/chat/${tenantSlug}`,
    },
    robots: isDemo ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export default async function PublicTenantChatPage({
  params,
}: {
  params: Promise<{ tenantSlug: string }>;
}) {
  const { tenantSlug } = await params;
  const isDemo = tenantSlug === "clinica-demo";
  const baseUrl = getSiteUrl();
  const demoStructuredData = isDemo
    ? {
        "@context": "https://schema.org",
        "@graph": [
          buildBreadcrumbList(baseUrl, [
            { name: "Inicio", path: "/" },
            { name: "Chat demo de clínica", path: "/chat/clinica-demo" },
          ]),
        ],
      }
    : null;

  return (
    <div className="max-sm:flex max-sm:h-[100dvh] max-sm:flex-col sm:min-h-[100dvh] bg-app-rail dark:bg-app-bg sm:px-4 sm:py-6">
      {demoStructuredData && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(demoStructuredData) }}
        />
      )}
      {isDemo && (
        <div className="mx-auto w-full max-w-2xl shrink-0 border-app-border bg-app-card px-4 py-1.5 max-sm:border-b sm:mb-4 sm:rounded-2xl sm:border sm:px-5 sm:py-4">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-[14px] font-semibold leading-tight text-app-ink sm:text-[18px]">
              Demo en vivo: Recepcionista con IA para clínica
            </h1>
            <Link
              href="/"
              className="shrink-0 whitespace-nowrap py-2.5 text-[13px] font-medium text-brand-700 underline sm:py-0 underline-offset-2"
            >
              Volver a Atendik
            </Link>
          </div>
          <p className="mt-1 hidden text-[13px] leading-relaxed text-app-secondary sm:block">
            Interactúa con el asistente virtual de ejemplo para consultar precios, validar
            horarios libres y probar el agendamiento automático de citas.
          </p>
        </div>
      )}
      <ChatWidgetClient tenantSlug={tenantSlug} embedded={false} />
    </div>
  );
}
