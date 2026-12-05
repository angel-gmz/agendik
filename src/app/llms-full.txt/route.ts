import { getSiteUrl, SITE_EMAIL, SITE_NAME } from "@/lib/site-url";

export const dynamic = "force-static";

export function GET() {
  const baseUrl = getSiteUrl();

  const content = `# ${SITE_NAME} — Documentación Completa para Sistemas de IA

> ${SITE_NAME} es una plataforma SaaS de recepcionista con inteligencia artificial para clínicas, consultorios y spas en México que responde dudas frecuentes y agenda, reprograma o cancela citas 24/7 en Google Calendar por WhatsApp, Instagram DM, Facebook Messenger y sitio web.

## Resumen del Producto

Atendik resuelve la pérdida de pacientes y citas en negocios de salud y bienestar que reciben mensajes fuera de horario o cuando recepción está ocupada. Cada clínica configura su asistente en minutos subiendo sus precios, tratamientos, horarios, preguntas frecuentes y documentos PDF, y conecta su Google Calendar real para evitar dobles reservas.

### Diferenciadores Clave

1. **Agendamiento real en Google Calendar:** Consulta espacios disponibles (free/busy) y crea, reprograma o cancela citas validando al titular, con recordatorios automáticos.
2. **Inbox compartido con relevo humano en 1 clic:** El equipo de recepción supervisa conversaciones en tiempo real, recibe alertas ante urgencias y pausa la IA con un clic para continuar la charla en el mismo canal.
3. **Reglas estrictas para salud:** Las plantillas de clínicas y consultorios impiden emitir diagnósticos o recetas médicas. Ante síntomas urgentes, Atendik indica acudir a urgencias y alerta de inmediato al personal.
4. **Configuración autoservicio sin código ni agencias:** Incluye plantillas listas para clínicas dentales, consultorios médicos, spas, estética, fisioterapia y psicología, además de un simulador integrado para probar antes de publicar.
5. **Precios transparentes en MXN con Stripe:** Sin cobros por asiento ocultos ni suscripciones en dólares. Opción BYOK (Bring Your Own Key) para conectar llaves propias de OpenAI o Google Gemini.

## Planes y Precios (MXN)

Todos los planes incluyen una **prueba gratis de 14 días sin tarjeta de crédito** y facturación mensual en pesos mexicanos mediante Stripe.

### Consultorio — $499 MXN / mes
- 1,500 mensajes de IA al mes
- Hasta 2 canales activos (Web y WhatsApp)
- 15 documentos y preguntas frecuentes en la base de conocimiento
- Sincronización bidireccional con Google Calendar
- Hasta 2 personas en el equipo

### Clínica Pro (Más elegido) — $799 MXN / mes
- 5,000 mensajes de IA al mes
- Hasta 4 canales activos (Web, WhatsApp, Instagram DM y Facebook Messenger)
- 50 documentos y preguntas frecuentes
- Hasta 5 recepcionistas o asesores incluidos
- Sincronización con Google Calendar y recordatorios automáticos
- Opción de conectar tu propia API Key de OpenAI o Google Gemini (BYOK)

### Red y Agencias — $2,999 MXN / mes
- 50,000 mensajes de IA al mes
- Hasta 10 canales y 500 documentos
- Hasta 25 miembros de equipo
- Dominio personalizado y API Key propia (BYOK)
- Soporte prioritario de implementación

## Especialidades Soportadas

- **Clínicas dentales:** Valoraciones, limpiezas, ortodoncia, urgencias dentales y seguimiento.
- **Consultorios médicos:** Consultas generales y de especialidad, horarios, ubicación, preparación y facturación.
- **Spas y clínicas estéticas:** Faciales, depilación, masajes, paquetes y citas de fin de semana.
- **Psicología y fisioterapia:** Sesiones presenciales o en línea, reprogramaciones y recordatorios.
- **Otras verticales con plantilla:** Inmobiliarias, restaurantes y despachos de consultoría.

## Seguridad y Privacidad

- Aislamiento lógico por workspace (multi-tenant).
- Cifrado AES-256-GCM para tokens de Google Calendar, Meta Cloud API y claves BYOK.
- Procesamiento de pagos 100% delegados a Stripe (Atendik no almacena tarjetas bancarias).
- Acceso a Google Calendar limitado exclusivamente a disponibilidad y sincronización de citas.

## Preguntas Frecuentes

### ¿Qué pasa si un paciente pregunta algo médico o una urgencia?
La plantilla de salud de Atendik incluye reglas estrictas para abstenerse de dar diagnósticos o recetar tratamientos. Ante síntomas urgentes o dudas clínicas específicas, Atendik indica acudir a urgencias o escala la conversación de inmediato al equipo de recepción en el inbox compartido.

### ¿Mis pacientes van a sentir que hablan con un bot rígido de menús?
No. Atendik conversa en español natural usando la información exacta de tu clínica, sin menús de "presiona 1 para precios". Además, recepción puede pausar la IA y responder como humano en el mismo chat con un clic.

### ¿Necesito saber programar o contratar una agencia para configurarlo?
No. Eliges la plantilla de tu giro, subes tus servicios o PDFs y conectas tu Google Calendar en minutos. Antes de vincular WhatsApp puedes probar todo en el simulador incluido.

### ¿Qué pasa al terminar los 14 días de prueba gratis?
No se solicita tarjeta al registrarte. Si eliges un plan en MXN (Consultorio, Clínica Pro o Red y Agencias) durante la prueba con al menos 48 horas restantes, no se cobra hasta que termine tu prueba gratis. Los aumentos de plan (upgrades) se aplican de inmediato con prorrateo automático en Stripe, las disminuciones (downgrades) se programan para el fin del periodo actual y puedes cancelar la renovación en cualquier momento.

## Enlaces Oficiales

- [Página principal](${baseUrl}/): Información general, funcionalidades, comparativa y precios en MXN.
- [Clínicas dentales](${baseUrl}/clinicas-dentales): Flujo dental, valoraciones, limpiezas y escalamiento de urgencias molares.
- [Consultorios médicos](${baseUrl}/consultorios-medicos): Protocolo sin diagnósticos ni recetas, psicología y fisioterapia.
- [Spas y estéticas](${baseUrl}/spas-y-esteticas): Captación en Instagram DM, WhatsApp y Messenger por duración de tratamiento.
- [Comparativa en México](${baseUrl}/comparativa): Atendik vs WhatsApp manual, bots de menú rígido y agencias a medida.
- [Guía práctica 2026](${baseUrl}/recursos/guia-recepcionista-ia-clinicas): Guía paso a paso para automatizar citas por WhatsApp y Google Calendar.
- [Acerca de Atendik](${baseUrl}/nosotros): Arquitectura multi-tenant, cifrado AES-256-GCM y soporte en México.
- [Chat demo de clínica](${baseUrl}/chat/clinica-demo): Demostración interactiva en vivo.
- [Política de privacidad](${baseUrl}/privacy): Detalles de privacidad, cifrado y retención de datos.
- [Términos de servicio](${baseUrl}/terms): Términos de uso, prueba de 14 días, upgrades y downgrades.
- [Resumen compacto llms.txt](${baseUrl}/llms.txt): Versión resumida para indexación rápida.

## Contacto

- Sitio web: ${baseUrl}
- Correo de soporte: ${SITE_EMAIL}
- País / Moneda: México (MXN)
`;

  return new Response(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
