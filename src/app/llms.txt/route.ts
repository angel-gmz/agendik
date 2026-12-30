import { getSiteUrl, SITE_EMAIL, SITE_NAME } from "@/lib/site-url";

export const dynamic = "force-static";

export function GET() {
  const baseUrl = getSiteUrl();

  const content = `# ${SITE_NAME}

> Recepcionista con IA para clínicas, consultorios y spas en México que responde dudas 24/7 y agenda citas reales en Google Calendar por WhatsApp, Instagram, Messenger y web.

## Producto

- [Página principal](${baseUrl}/): Descripción completa de Atendik, inbox compartido con relevo humano en 1 clic, integraciones omnicanal, planes en MXN y preguntas frecuentes.
- [Chat demo de clínica en vivo](${baseUrl}/chat/clinica-demo): Demostración interactiva de un agente de clínica dental atendiendo consultas y citas en tiempo real.

## Especialidades

- [Recepcionista IA para clínicas dentales](${baseUrl}/clinicas-dentales): Valoraciones, limpiezas, ortodoncia, agenda en Google Calendar y escalamiento de urgencias dentales.
- [Recepcionista IA para consultorios médicos](${baseUrl}/consultorios-medicos): Atención administrativa para médicos, psicólogos y fisioterapeutas con abstención de diagnósticos y recetas.
- [Recepcionista IA para spas y clínicas estéticas](${baseUrl}/spas-y-esteticas): Respuesta instantánea en Instagram DM, WhatsApp y Messenger por duración de tratamiento.

## Recursos y Comparativa

- [Blog](${baseUrl}/blog): Mensajes listos para copiar y consejos para negocios que trabajan con cita.
- [Atendik vs alternativas en México](${baseUrl}/comparativa): Comparativa objetiva en MXN frente a WhatsApp manual, bots de menú rígido y agencias a medida.
- [Guía práctica de recepcionista IA para clínicas (2026)](${baseUrl}/recursos/guia-recepcionista-ia-clinicas): Cómo conectar WhatsApp Business y Google Calendar con reglas de seguridad clínica.

## Empresa y Legal

- [Acerca de Atendik](${baseUrl}/nosotros): Propósito, aislamiento multi-tenant, cifrado AES-256-GCM y arquitectura de pagos en MXN vía Stripe.
- [Política de privacidad](${baseUrl}/privacy): Detalla el manejo de datos, cifrado de credenciales, retención ante cambios de plan y Google Calendar.
- [Términos de servicio](${baseUrl}/terms): Condiciones de uso, prueba gratis de 14 días, upgrades prorrateados, downgrades programados y cancelación.

## Key Facts

- Producto: Plataforma SaaS B2B de recepcionista con IA y agendamiento omnicanal
- Mercado principal: Clínicas dentales, consultorios médicos, clínicas estéticas, spas, psicología y fisioterapia en México
- Canales soportados: WhatsApp Business (Meta Cloud API), Instagram DM, Facebook Messenger y widget web embebible
- Agenda: Sincronización bidireccional en tiempo real con Google Calendar (disponibilidad, agendar, reprogramar y cancelar)
- Seguridad médica: Abstención estricta de diagnósticos y recetas; escalamiento inmediato a recepción humana en 1 clic
- Precios: Prueba gratis de 14 días sin tarjeta; planes desde $499 MXN/mes hasta $2,999 MXN/mes con Stripe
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
