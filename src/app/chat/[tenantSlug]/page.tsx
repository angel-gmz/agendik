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
    <div className="min-h-[100dvh] bg-app-rail dark:bg-app-bg sm:px-4 sm:py-6">
      {demoStructuredData && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(demoStructuredData) }}
        />
      )}
      {isDemo && (
        <div className="mx-auto mb-4 max-w-2xl rounded-2xl border border-app-border bg-app-card px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-[18px] font-semibold text-app-ink">
              Demo en vivo: Recepcionista con IA para clínica
            </h1>
            <Link
              href="/"
              className="text-[13px] font-medium text-brand-700 underline underline-offset-2"
            >
              Volver a Atendik
            </Link>
          </div>
          <p className="mt-1 text-[13px] leading-relaxed text-app-secondary">
            Interactúa con el asistente virtual de ejemplo para consultar precios, validar
            horarios libres y probar el agendamiento automático de citas.
          </p>
        </div>
      )}
      <ChatWidgetClient tenantSlug={tenantSlug} embedded={false} />
    </div>
  );
}
