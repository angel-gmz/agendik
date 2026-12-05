import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function isValidTimeRange(startTime, endTime) {
  const hhmmRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
  const startMatch = hhmmRegex.exec(String(startTime || "").trim());
  const endMatch = hhmmRegex.exec(String(endTime || "").trim());
  if (!startMatch || !endMatch) return false;
  const startMin = Number(startMatch[1]) * 60 + Number(startMatch[2]);
  const endMin = Number(endMatch[1]) * 60 + Number(endMatch[2]);
  return startMin < endMin;
}

async function main() {
  const plans = [
    {
      code: "FREE",
      name: "Consultorio",
      description:
        "Para consultorios independientes o especialistas que quieren automatizar su agenda.",
      priceMonthlyCents: 49900,
      currency: "MXN",
      monthlyMessageLimit: 1500,
      monthlyTokenLimit: 1_500_000,
      maxChannels: 2,
      maxKnowledgeDocs: 15,
      maxTeamMembers: 2,
      allowByok: false,
      allowGoogleCalendar: true,
    },
    {
      code: "PRO",
      name: "Clínica Pro",
      description:
        "Para clínicas y spas en crecimiento que atienden por WhatsApp, Instagram y Messenger.",
      priceMonthlyCents: 79900,
      currency: "MXN",
      monthlyMessageLimit: 5000,
      monthlyTokenLimit: 5_000_000,
      maxChannels: 4,
      maxKnowledgeDocs: 50,
      maxTeamMembers: 5,
      allowByok: true,
      allowGoogleCalendar: true,
    },
    {
      code: "ENTERPRISE",
      name: "Red y Agencias",
      description:
        "Para grupos médicos, cadenas de spas o agencias con alto volumen y marca propia.",
      priceMonthlyCents: 299900,
      currency: "MXN",
      monthlyMessageLimit: 50000,
      monthlyTokenLimit: 50_000_000,
      maxChannels: 10,
      maxKnowledgeDocs: 500,
      maxTeamMembers: 25,
      allowByok: true,
      allowGoogleCalendar: true,
    },
  ];

  for (const plan of plans) {
    const { code, ...planData } = plan;
    await prisma.plan.upsert({
      where: { code },
      update: planData,
      create: plan,
    });
  }

  console.log(
    "[seed-plans] Plans synchronized: Consultorio ($499), Clínica Pro ($799), Red y Agencias ($2,999 MXN)."
  );

  const backfilledCount = await prisma.$executeRawUnsafe(`
    UPDATE "Appointment" a
    SET "contactName" = COALESCE(NULLIF(BTRIM(c."name"), ''), 'Cliente')
    FROM "Contact" c
    WHERE a."contactId" = c."id"
      AND (a."contactName" IS NULL OR BTRIM(a."contactName") = '')
  `);
  if (backfilledCount > 0) {
    console.log(`[seed-plans] Backfilled contactName on ${backfilledCount} legacy appointments.`);
  }

  const activeRules = await prisma.availabilityRule.findMany({
    where: { isActive: true },
    select: { id: true, tenantId: true, dayOfWeek: true, startTime: true, endTime: true },
  });
  let repairedRules = 0;
  for (const rule of activeRules) {
    if (!isValidTimeRange(rule.startTime, rule.endTime)) {
      await prisma.availabilityRule.update({
        where: { id: rule.id },
        data: { startTime: "09:00", endTime: "18:00" },
      });
      repairedRules++;
    }
  }
  if (repairedRules > 0) {
    console.log(
      `[seed-plans] Repaired ${repairedRules} invalid active availability rules to 09:00–18:00.`
    );
  }
}

main()
  .catch((err) => {
    console.error("[seed-plans] Error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
