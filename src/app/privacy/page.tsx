import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AtendikLogo } from "@/components/AtendikLogo";
import { getSiteUrl } from "@/lib/site-url";
import { buildBreadcrumbList } from "@/lib/seo/structured-data";

export const metadata: Metadata = {
  title: "Política de privacidad",
  description:
    "Conoce cómo Atendik protege los datos de tu clínica o spa, cifra integraciones con AES-256-GCM y cumple con Google Calendar Limited Use, protección de IA/ML y Stripe.",
  alternates: {
    canonical: "/privacy",
  },
};

export default function PrivacyPage() {
  const baseUrl = getSiteUrl();
  const breadcrumbData = {
    "@context": "https://schema.org",
    "@graph": [
      buildBreadcrumbList(baseUrl, [
        { name: "Inicio", path: "/" },
        { name: "Política de privacidad", path: "/privacy" },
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
          Política de privacidad
        </h1>
        <p className="mt-2 text-[13px] text-app-muted">Última actualización: Diciembre 2026</p>

        <div className="mt-8 space-y-6 text-[14px] leading-relaxed text-app-secondary">
          <section>
            <h2 className="text-[16px] font-semibold text-app-ink">1. Datos que recopilamos</h2>
            <p className="mt-2">
              Recopilamos únicamente los datos necesarios para operar cada workspace: correo y
              nombre de los administradores/asesores, configuración del negocio, documentos/FAQs
              subidos, datos de contacto proporcionados por visitantes finales al conversar o agendar
              citas, así como correo de facturación e historial de eventos de suscripción (plan
              activo, cambios programados, fechas de renovación y enlaces a recibos/facturas de
              Stripe).
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-[16px] font-semibold text-app-ink">
              2. Uso de datos de APIs de Google (Google Calendar)
            </h2>
            <p>
              Cuando un administrador del workspace conecta su cuenta de Google de forma opcional,
              Atendik accede únicamente a los permisos mínimos indispensables para sincronizar
              disponibilidad y citas del negocio.
            </p>

            <div>
              <h3 className="text-[14px] font-semibold text-app-ink">
                2.1 Datos accedidos (Data Access)
              </h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>
                  <span className="font-mono text-[12.5px] text-app-ink [overflow-wrap:anywhere]">
                    https://www.googleapis.com/auth/userinfo.email
                  </span>
                  : correo electrónico de la cuenta de Google vinculada, utilizado únicamente para
                  mostrar qué cuenta está conectada dentro del panel de Atendik.
                </li>
                <li>
                  <span className="font-mono text-[12.5px] text-app-ink [overflow-wrap:anywhere]">
                    https://www.googleapis.com/auth/calendar.events.owned
                  </span>
                  : acceso al calendario principal (
                  <span className="font-mono text-[12.5px] text-app-ink [overflow-wrap:anywhere]">primary</span>) de tu
                  propiedad para: (a) consultar únicamente bloques horarios ocupados (campos{" "}
                  <span className="font-mono text-[12.5px] text-app-ink [overflow-wrap:anywhere]">start</span>,{" "}
                  <span className="font-mono text-[12.5px] text-app-ink [overflow-wrap:anywhere]">end</span>,{" "}
                  <span className="font-mono text-[12.5px] text-app-ink [overflow-wrap:anywhere]">status</span> y{" "}
                  <span className="font-mono text-[12.5px] text-app-ink [overflow-wrap:anywhere]">transparency</span>)
                  mediante proyección parcial de campos, sin leer títulos, descripciones,
                  ubicaciones ni listas de invitados de otros eventos; y (b) crear, reprogramar
                  (actualizar) y cancelar (eliminar) eventos de citas agendadas mediante Atendik
                  (servicio, nombre del cliente, fecha/hora, notas y correo de invitado opcional).
                </li>
              </ul>
              <p className="mt-2">
                Atendik <strong className="font-semibold text-app-ink">no</strong> recopila, genera
                ni procesa conjuntos de datos agregados ni anonimizados provenientes de Google
                Calendar para analítica, benchmarking ni fines secundarios.
              </p>
            </div>

            <div>
              <h3 className="text-[14px] font-semibold text-app-ink">
                2.2 Uso de los datos (Data Use) y usos prohibidos
              </h3>
              <p className="mt-1.5">
                Los datos obtenidos de Google Calendar se utilizan exclusivamente para funciones
                visibles al usuario: calcular horarios disponibles sin dobles reservas, agendar,
                reprogramar y cancelar citas, y mostrar la cuenta vinculada en el panel. Ningún
                dato crudo, derivado ni anonimizado de Google se utiliza jamás para publicidad
                dirigida, perfilamiento comercial, evaluación crediticia o de préstamos, ni para
                ningún propósito ajeno a la gestión de agenda del usuario.
              </p>
            </div>

            <div>
              <h3 className="text-[14px] font-semibold text-app-ink">
                2.3 Transferencia y compartición de datos (Data Transfer)
              </h3>
              <p className="mt-1.5">
                Atendik comparte datos únicamente con la infraestructura técnica estrictamente
                necesaria para operar el servicio (alojamiento en la nube y base de datos
                PostgreSQL) y con proveedores comerciales de inferencia de IA (OpenAI API y Google
                Gemini API en nivel de pago / Paid Tier bajo términos comerciales sin entrenamiento
                de modelos). Durante una conversación activa, el motor de citas calcula los horarios
                libres combinando la jornada del negocio con los intervalos ocupados y transmite{" "}
                <strong className="font-semibold text-app-ink">
                  únicamente los bloques de horarios disponibles derivados
                </strong>{" "}
                para formular la respuesta al paciente; nunca transmite tokens OAuth ni títulos,
                descripciones o asistentes de eventos privados de Google Calendar.
              </p>
              <p className="mt-2">
                Atendik <strong className="font-semibold text-app-ink">nunca</strong> vende, alquila
                ni transfiere datos crudos, derivados o anonimizados de usuarios de Google a
                anunciantes, brokers de datos ni a terceros que utilicen dicha información para
                entrenar modelos de IA o aprendizaje automático.
              </p>
            </div>

            <div>
              <h3 className="text-[14px] font-semibold text-app-ink">
                2.4 Restricciones de entrenamiento de IA/ML y Uso Limitado (Limited Use)
              </h3>
              <p className="mt-1.5">
                Los datos crudos, derivados o agregados recibidos a través de las APIs de Google
                Workspace no se utilizan para desarrollar, mejorar ni entrenar modelos generalizados
                de inteligencia artificial o aprendizaje automático, ni se transfieren a servicios
                de terceros que entrenen modelos con dichos datos.
              </p>
              <div className="mt-3 rounded-xl border border-brand-200 bg-brand-50/60 p-4 text-[13px] leading-relaxed text-app-ink">
                <p>
                  Atendik&apos;s use and transfer to any other app of information received from
                  Google APIs will adhere to the{" "}
                  <a
                    href="https://developers.google.com/terms/api-services-user-data-policy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-brand-700 underline underline-offset-2"
                  >
                    Google API Services User Data Policy
                  </a>
                  , including the Limited Use requirements.
                </p>
                <p className="mt-2">
                  The use of raw or derived user data received from Google Workspace APIs will
                  adhere to the Google User Data Policy, including the Limited Use requirements.
                  Atendik does not use Google Workspace API data to develop, improve, or train
                  generalized AI and/or ML models.
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-[14px] font-semibold text-app-ink">
                2.5 Protección y seguridad de datos de Google (Data Protection)
              </h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>
                  Cifrado en tránsito mediante HTTPS/TLS en todas las comunicaciones OAuth y llamadas
                  a la API de Google.
                </li>
                <li>
                  Cifrado en reposo mediante{" "}
                  <strong className="font-semibold text-app-ink">AES-256-GCM</strong> para el{" "}
                  <span className="font-mono text-[12.5px] text-app-ink [overflow-wrap:anywhere]">access_token</span> y{" "}
                  <span className="font-mono text-[12.5px] text-app-ink [overflow-wrap:anywhere]">refresh_token</span> de
                  Google.
                </li>
                <li>
                  Protección anti-CSRF mediante parámetro{" "}
                  <span className="font-mono text-[12.5px] text-app-ink [overflow-wrap:anywhere]">state</span> firmado con
                  HMAC-SHA256 y validación estricta de sesión y rol (
                  <span className="font-mono text-[12.5px] text-app-ink [overflow-wrap:anywhere]">OWNER</span>/
                  <span className="font-mono text-[12.5px] text-app-ink [overflow-wrap:anywhere]">ADMIN</span>).
                </li>
                <li>
                  Aislamiento lógico multi-tenant por{" "}
                  <span className="font-mono text-[12.5px] text-app-ink [overflow-wrap:anywhere]">tenantId</span> y
                  minimización de datos: únicamente almacenamos los tokens cifrados, el correo
                  vinculado, el identificador del calendario y el{" "}
                  <span className="font-mono text-[12.5px] text-app-ink [overflow-wrap:anywhere]">googleEventId</span> de
                  las citas creadas por Atendik (nunca copias completas de tu calendario).
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[14px] font-semibold text-app-ink">
                2.6 Retención, desconexión y eliminación de datos (Data Retention &amp; Deletion)
              </h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="font-semibold text-app-ink">Retención:</strong> los tokens
                  OAuth y el correo vinculado se conservan únicamente mientras la integración
                  permanezca conectada y el workspace esté activo; los identificadores{" "}
                  <span className="font-mono text-[12.5px] text-app-ink [overflow-wrap:anywhere]">googleEventId</span> se
                  mantienen junto al registro de la cita para permitir reprogramaciones o
                  cancelaciones.
                </li>
                <li>
                  <strong className="font-semibold text-app-ink">
                    Eliminación inmediata autoservicio:
                  </strong>{" "}
                  desde <span className="font-medium text-app-ink">Panel → Canales y alertas → Google Calendar → Desconectar</span>,
                  Atendik revoca inmediatamente el token en{" "}
                  <span className="font-mono text-[12.5px] text-app-ink [overflow-wrap:anywhere]">
                    https://oauth2.googleapis.com/revoke
                  </span>{" "}
                  y elimina de forma permanente los tokens cifrados y el registro de conexión de la
                  base de datos.
                </li>
                <li>
                  <strong className="font-semibold text-app-ink">Revocación desde Google:</strong>{" "}
                  puedes revocar el acceso en cualquier momento desde{" "}
                  <a
                    href="https://myaccount.google.com/permissions"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="[overflow-wrap:anywhere] font-medium text-brand-700 underline underline-offset-2"
                  >
                    https://myaccount.google.com/permissions
                  </a>
                  .
                </li>
                <li>
                  <strong className="font-semibold text-app-ink">
                    Eliminación completa de cuenta:
                  </strong>{" "}
                  puedes solicitar la baja definitiva de tu cuenta y de todos los datos asociados
                  escribiendo a{" "}
                  <span className="font-mono text-[13px] text-brand-700">soporte@atendik.com</span>;
                  las solicitudes se atienden en un plazo máximo de 30 días.
                </li>
              </ul>
            </div>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-app-ink">
              3. Otras integraciones de terceros (Meta Cloud API, BYOK y Stripe)
            </h2>
            <p className="mt-2">
              Los tokens de acceso de Meta Cloud API (WhatsApp, Instagram y Messenger) y las claves
              propias de IA (BYOK) se almacenan cifrados con AES-256-GCM; si cambias a un plan sin
              BYOK, tu clave cifrada permanece inactiva hasta que vuelvas a un plan compatible o
              decidas eliminarla desde la configuración del agente.
            </p>
            <p className="mt-2">
              Los pagos, prorrateos, programaciones de cambio de plan y recibos fiscales de
              suscripciones son gestionados directamente por Stripe. Atendik únicamente almacena
              identificadores técnicos de referencia de Stripe y nunca almacena números ni datos
              de tarjetas bancarias.
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-app-ink">
              4. Retención ante cambios de plan o cancelación
            </h2>
            <p className="mt-2">
              Disminuir de plan o cancelar la renovación automática de tu suscripción no elimina
              automáticamente tus documentos de conocimiento, conversaciones, citas, canales
              desactivados ni miembros del equipo. Conservas el control para eliminar recursos
              específicos o solicitar la baja total de tu cuenta.
            </p>
          </section>

          <section>
            <h2 className="text-[16px] font-semibold text-app-ink">
              5. Aislamiento general, seguridad y contacto
            </h2>
            <p className="mt-2">
              Toda la información está aislada lógicamente por workspace (
              <span className="font-mono text-[13px] text-app-ink">tenantId</span>). Para dudas de
              privacidad, ejercicio de derechos o eliminación de cuenta y datos asociados, escríbenos
              en cualquier momento a{" "}
              <span className="font-mono text-[13px] text-brand-700">soporte@atendik.com</span>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
