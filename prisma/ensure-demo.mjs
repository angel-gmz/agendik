/**
 * Garantiza que exista el negocio público de demostración (/chat/clinica-demo).
 *
 * Seguro para producción e idempotente: no crea usuarios ni contraseñas (a
 * diferencia de prisma/seed.ts) y no sobrescribe una demo que ya exista.
 */
import { PrismaClient } from "@prisma/client";

const DEMO_SLUG = "clinica-demo";
const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.tenant.findUnique({
    where: { slug: DEMO_SLUG },
    select: { id: true, isActive: true },
  });

  if (existing) {
    if (!existing.isActive) {
      await prisma.tenant.update({ where: { id: existing.id }, data: { isActive: true } });
      console.log("[ensure-demo] Demo reactivated.");
    } else {
      console.log("[ensure-demo] Demo already active.");
    }
    return;
  }

  const plan = await prisma.plan.findUnique({ where: { code: "PRO" } });
  if (!plan) throw new Error("PRO plan not found; run seed-plans.mjs first.");

  await prisma.tenant.create({
    data: {
      name: "Clínica Dental Sonrisa",
      slug: DEMO_SLUG,
      description: "Clínica dental ficticia para la demostración pública de Atendik.",
      timezone: "America/Mexico_City",
      primaryColor: "#0f766e",
      planId: plan.id,
      // Prueba sin fecha de vencimiento: no caduca ni cuenta como cliente de pago.
      subscriptionStatus: "TRIALING",
      trialEndsAt: null,
      onboardingCompletedAt: new Date(),
      agentConfig: {
        create: {
          agentName: "Sofía",
          tone: "cálido, profesional y claro",
          systemPrompt:
            "Eres Sofía, la recepcionista virtual de Clínica Dental Sonrisa, una clínica ficticia que sirve como demostración de Atendik. Respondes dudas sobre servicios, precios y horarios, y ayudas a agendar, reprogramar o cancelar citas de prueba. Sé cálida, clara y breve. Usa solo la información del negocio y nunca inventes precios. Nunca des diagnósticos ni recetes medicamentos; ante dolor intenso, fiebre o inflamación, recomienda atención presencial urgente. Si preguntan si la clínica es real, aclara que es una demostración y que las citas no son reales.",
          greetingMessage:
            "¡Hola! Soy Sofía, de Clínica Dental Sonrisa (clínica ficticia de demostración). Pregúntame precios u horarios, o agenda una cita de prueba. Puedes usar datos inventados.",
        },
      },
      channels: {
        create: {
          type: "WEB",
          name: "Demo web",
          isActive: true,
          widgetConfigJson: {
            buttonLabel: "¿Dudas o citas?",
            showServices: true,
            quickPrompts: [
              "¿Cuánto cuesta la valoración?",
              "Quiero agendar una limpieza",
              "¿Atienden los sábados?",
              "Me duele mucho una muela",
            ],
            allowedOrigins: [],
          },
        },
      },
      services: {
        create: [
          {
            name: "Consulta de Valoración",
            description: "Revisión inicial y plan de tratamiento, incluida ortodoncia.",
            durationMinutes: 30,
            priceCents: 60000,
          },
          {
            name: "Limpieza Dental",
            description: "Limpieza con ultrasonido, pulido y revisión general.",
            durationMinutes: 45,
            priceCents: 85000,
          },
          {
            name: "Blanqueamiento Dental LED",
            description: "Sesión de blanqueamiento en consultorio.",
            durationMinutes: 60,
            priceCents: 240000,
          },
        ],
      },
      availabilityRules: {
        create: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
          dayOfWeek,
          startTime: "09:00",
          endTime: dayOfWeek === 6 ? "14:00" : "18:00",
          isActive: dayOfWeek !== 0,
        })),
      },
      faqs: {
        create: [
          {
            category: "Horarios",
            question: "¿Cuál es su horario de atención?",
            answer:
              "Atendemos de lunes a viernes de 9:00 a 18:00 y sábados de 9:00 a 14:00. Los domingos cerramos.",
          },
          {
            category: "Ubicación",
            question: "¿Dónde están ubicados?",
            answer:
              "Esta es una clínica ficticia de demostración, así que no tiene dirección. En tu negocio aquí aparecería tu ubicación real.",
          },
          {
            category: "Pagos",
            question: "¿Qué métodos de pago aceptan?",
            answer: "Aceptamos efectivo, tarjeta de débito o crédito y transferencia bancaria.",
          },
          {
            category: "Citas",
            question: "¿Puedo cancelar o reprogramar mi cita?",
            answer:
              "Sí, sin costo, avisando con al menos 12 horas de anticipación por este mismo chat.",
          },
        ],
      },
      // Sin avisos: un chat público no debe enviar correos a direcciones de terceros.
      notificationRule: {
        create: {
          notifyOnBooking: false,
          notifyOnCancellation: false,
          notifyOnHandoff: false,
          sendAppointmentReminders: false,
        },
      },
    },
  });
  console.log("[ensure-demo] Demo created.");
}

main()
  .catch((err) => {
    console.error("[ensure-demo] Error:", err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
