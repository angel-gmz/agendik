import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AtendikLogo } from "@/components/AtendikLogo";
import { getSiteUrl } from "@/lib/site-url";
import { buildBreadcrumbList } from "@/lib/seo/structured-data";

export const metadata: Metadata = {
  title: "Términos de servicio",
  description:
    "Términos y condiciones de uso de Atendik: prueba gratis de 14 días, planes en MXN, upgrades prorrateados, downgrades programados, cancelación y uso aceptable.",
  alternates: {
    canonical: "/terms",
  },
};

export default function TermsPage() {
  const baseUrl = getSiteUrl();
  const breadcrumbData = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbList(baseUrl, [
        { name: "Inicio", path: "/" },
        { name: "Términos de servicio", path: "/terms" },
      ]),
    ],
  };

  return (
    <div className="min-h-screen bg-[#f5faf7] px-4 py-12 text-app-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbData) }}
      />
      <div className="mx-auto max-w-3xl rounded-2xl border border-app-border bg-white p-8 shadow-[0_4px_24px_rgba(27,27,27,0.04)] sm:p-10">
        <div className="mb-8 flex items-center justify-between gap-4 border-b border-app-divider pb-6">
          <Link href="/">
            <AtendikLogo variant="warm-green" />
          </Link>
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-app-input bg-white px-4 text-[13px] font-medium text-app-ink transition-colors hover:bg-app-raised"
          >
            <ArrowLeft strokeWidth={1.75} className="h-4 w-4" />
            <span>Volver al inicio</span>
          </Link>
        </div>

        <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-app-ink">
          Términos de servicio
        </h1>
        <p className="mt-2 text-[13px] text-app-muted">Última actualización: Diciembre 2026</p>

        <div className="mt-8 space-y-6 text-[14px] leading-relaxed text-app-secondary">
          <section>
            <h2 className="text-[16px] font-semibold text-app-ink">1. Objeto del servicio</h2>
            <p className="mt-2">
              Atendik proporciona una plataforma SaaS multi-tenant para crear y operar agentes de
              inteligencia artificial orientados a atención al cliente, resolución de preguntas
              frecuentes (RAG) y agendamiento de citas en canales web y mensajería.
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-app-ink">2. Cuentas y responsabilidades</h2>
            <p className="mt-2">
              Cada cliente (tenant) es responsable de la veracidad de la información cargada en su
              base de conocimiento, del cumplimiento de las políticas de WhatsApp/Meta y Google
              Calendar cuando conecte cuentas de terceros, y de la confidencialidad de sus
              credenciales y API keys (BYOK).
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-app-ink">
              3. Prueba gratis de 14 días
            </h2>
            <p className="mt-2">
              Al crear un nuevo workspace obtienes 14 días de prueba gratis sin necesidad de
              registrar una tarjeta bancaria. Si eliges y confirmas un plan en Stripe mientras tu
              prueba sigue vigente y restan al menos 48 horas, no se realizará ningún cargo ese
              día y tu primer cobro automático iniciará al finalizar el periodo de prueba. Si faltan
              menos de 48 horas para el término de la prueba o esta ya finalizó, el ciclo de
              facturación iniciará al completar el pago en Stripe.
            </p>
            <p className="mt-2">
              Durante una prueba confirmada con método de pago puedes cambiar de plan sin cobros
              inmediatos (respetando el límite de canales activos del plan destino) o cancelar la
              suscripción antes de que se efectúe el primer cargo.
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-app-ink">
              4. Planes, cuotas y facturación recurrente
            </h2>
            <p className="mt-2">
              El uso de la plataforma está sujeto a las cuotas y funcionalidades del plan contratado
              en MXN: <span className="font-medium text-app-ink">Consultorio</span> ($499
              MXN/mes), <span className="font-medium text-app-ink">Clínica Pro</span> ($799
              MXN/mes) o <span className="font-medium text-app-ink">Red y Agencias</span> ($2,999
              MXN/mes). Los límites de mensajes y tokens de IA se contabilizan por mes calendario,
              mientras que las cuotas de canales activos, documentos de conocimiento, miembros de
              equipo, API Key propia (BYOK) y dominio personalizado dependen del plan activo.
            </p>
            <p className="mt-2">
              Las suscripciones se cobran de forma mensual y recurrente mediante Stripe. Si un cobro
              recurrente falla y la cuenta entra en estado de pago vencido, el asistente virtual
              automático podrá pausarse temporalmente y no será posible cambiar de plan hasta
              regularizar el método de pago desde el portal de Stripe.
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-app-ink">
              5. Cambios de plan (aumentos y disminuciones)
            </h2>
            <p className="mt-2">
              <span className="font-medium text-app-ink">Aumento de plan (Upgrade):</span> Al pasar
              a un plan superior, el cambio se aplica de forma inmediata sobre tu misma suscripción
              mediante prorrateo automático en Stripe: se acredita el tiempo no utilizado del plan
              actual y se cobra la diferencia proporcional por los días restantes del ciclo vigente
              (más impuestos aplicables). Antes de confirmar verás el desglose estimado o exacto en
              pantalla; confirmar la mejora anula cualquier cambio programado o cancelación
              pendiente. Si el cargo prorrateado no puede cobrarse a tu tarjeta, el plan no se
              actualizará hasta regularizar el pago.
            </p>
            <p className="mt-2">
              <span className="font-medium text-app-ink">Disminución de plan (Downgrade):</span> Al
              elegir un plan inferior, no se realizan cargos ni reembolsos inmediatos. El cambio se
              programa para entrar en vigor automáticamente al finalizar tu periodo de facturación
              actual, conservando los beneficios de tu plan vigente hasta la fecha de corte. Puedes
              cancelar el cambio programado en cualquier momento antes de esa fecha desde el panel
              de facturación.
            </p>
            <p className="mt-2 font-medium text-app-ink">
              Política de recursos al cambiar a un plan inferior:
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                <span className="font-medium text-app-ink">Canales activos:</span> Si tus canales
                activos superan el límite del plan destino, deberás desactivar los canales
                excedentes antes de confirmar el cambio.
              </li>
              <li>
                <span className="font-medium text-app-ink">Documentos y equipo:</span> No eliminamos
                documentos ni expulsamos miembros automáticamente; conservas los existentes, pero no
                podrás subir documentos nuevos ni invitar o aceptar más miembros hasta situarte por
                debajo del límite del plan vigente.
              </li>
              <li>
                <span className="font-medium text-app-ink">API Key propia (BYOK):</span> Si bajas a
                un plan sin BYOK (Consultorio), el agente cambiará automáticamente al motor de IA
                administrado por Atendik. Tu clave cifrada permanecerá guardada inactiva por si
                regresas a un plan compatible, o puedes eliminarla manualmente.
              </li>
              <li>
                <span className="font-medium text-app-ink">Dominio personalizado:</span> Función
                exclusiva de Red y Agencias (Enterprise). Al bajar de plan, el dominio deja de
                resolver y podrás desvincularlo en cualquier momento desde el panel de Canales.
              </li>
              <li>
                <span className="font-medium text-app-ink">Cuotas mensuales:</span> Una vez que el
                nuevo plan entra en vigor, los topes mensuales de mensajes y tokens se ajustan a los
                del plan destino para el mes calendario en curso.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-app-ink">
              6. Cancelación, reactivación y reembolsos
            </h2>
            <p className="mt-2">
              Puedes cancelar la renovación automática de tu suscripción en cualquier momento desde
              el panel de facturación o el portal de Stripe. Al cancelar, conservarás acceso a tu
              plan hasta el final del periodo ya pagado (o hasta el término de tu periodo de prueba)
              y se liberará cualquier cambio de plan que estuviera programado. Antes de la fecha de
              corte podrás reactivar la renovación automática sin cargos adicionales inmediatos.
            </p>
            <p className="mt-2">
              Los cargos recurrentes y cobros prorrateados ya procesados no son reembolsables por
              periodos parciales no utilizados, salvo disposición legal aplicable o error de cobro
              atribuible a la plataforma, en cuyo caso puedes escribirnos a{" "}
              <span className="font-mono text-[13px] text-brand-700">soporte@atendik.com</span>.
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-app-ink">7. Uso aceptable</h2>
            <p className="mt-2">
              Queda prohibido utilizar la plataforma para envío de spam, suplantación de identidad,
              actividades ilícitas o intentos de evadir los límites de seguridad y rate limiting.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
