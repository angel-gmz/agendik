import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AtendikLogo } from "@/components/AtendikLogo";

export const metadata: Metadata = {
  title: "Términos de servicio",
  description:
    "Términos y condiciones de uso de Atendik: planes en MXN (Consultorio, Clínica Pro y Red y Agencias), facturación con Mercado Pago y uso aceptable.",
  alternates: {
    canonical: "/terms",
  },
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#f5faf7] px-4 py-12 text-app-ink">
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
        <p className="mt-2 text-[13px] text-app-muted">Última actualización: Noviembre 2026</p>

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
              3. Planes, cuotas y facturación
            </h2>
            <p className="mt-2">
              El uso de la plataforma está sujeto a los límites mensuales del plan contratado
              (Consultorio, Clínica Pro o Red y Agencias). Las suscripciones de pago se procesan de
              forma recurrente mediante Mercado Pago y pueden cancelarse en cualquier momento desde
              el panel de facturación.
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-app-ink">4. Uso aceptable</h2>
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
