import { getSiteUrl, SITE_EMAIL, SITE_NAME } from "@/lib/site-url";

export const dynamic = "force-static";

export function GET() {
  const baseUrl = getSiteUrl();

  const content = `# ${SITE_NAME}

> Recepcionista con IA para clínicas, consultorios y spas en México que responde dudas 24/7 y agenda citas reales en Google Calendar por WhatsApp, Instagram, Messenger y web.

## Producto

- [Página principal](${baseUrl}/): Descripción completa de Atendik, inbox compartido con relevo humano en 1 clic, integraciones omnicanal, planes en MXN y preguntas frecuentes.
- [Inbox compartido y flujo en vivo](${baseUrl}/#producto): Muestra cómo Atendik responde precios, escala urgencias médicas a recepción y confirma citas directamente en Google Calendar.
- [Cómo funciona en 3 pasos](${baseUrl}/#como-funciona): Explica el onboarding autoservicio en minutos: elegir plantilla de salud, cargar precios o PDFs, probar en simulador y conectar canales.
- [Comparativa frente a WhatsApp manual y bots de menú](${baseUrl}/#comparativa): Contrasta atención manual, bots rígidos y agencias de automatización frente a un recepcionista IA conectado al calendario real.
- [Chat demo de clínica en vivo](${baseUrl}/chat/clinica-demo): Demostración interactiva de un agente de clínica atendiendo consultas y citas en tiempo real.

## Planes y Precios (MXN)

- [Precios de Atendik](${baseUrl}/#precios): Prueba gratis de 14 días sin tarjeta y tres planes mensuales en pesos mexicanos vía Mercado Pago: Consultorio ($499 MXN/mes), Clínica Pro ($799 MXN/mes) y Red y Agencias ($2,999 MXN/mes).
- [Preguntas frecuentes](${baseUrl}/#faq): Respuestas directas sobre seguridad médica, trato humano, configuración sin código, integraciones y facturación en MXN.

## Legal

- [Política de privacidad](${baseUrl}/privacy): Detalla el manejo de datos, cifrado AES-256-GCM de credenciales, aislamiento por workspace y uso exclusivo de Google Calendar.
- [Términos de servicio](${baseUrl}/terms): Condiciones de uso, cuotas mensuales por plan, suscripciones con Mercado Pago y políticas de uso aceptable.

## Key Facts

- Producto: Plataforma SaaS B2B de recepcionista con IA y agendamiento omnicanal
- Mercado principal: Clínicas dentales, consultorios médicos, clínicas estéticas, spas, psicología y fisioterapia en México
- Canales soportados: WhatsApp Business (Meta Cloud API), Instagram DM, Facebook Messenger y widget web embebible
- Agenda: Sincronización bidireccional en tiempo real con Google Calendar (disponibilidad, agendar, reprogramar y cancelar)
- Seguridad médica: Abstención estricta de diagnósticos y recetas; escalamiento inmediato a recepción humana en 1 clic
- Precios: Prueba gratis de 14 días sin tarjeta; planes desde $499 MXN/mes hasta $2,999 MXN/mes con Mercado Pago
- Versión extendida para análisis profundo: ${baseUrl}/llms-full.txt

## Contact

- Website: ${baseUrl}
- Support: ${SITE_EMAIL}
`;

  return new Response(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
