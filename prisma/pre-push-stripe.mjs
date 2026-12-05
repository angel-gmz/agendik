import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function tableExists(tableName) {
  const rows = await prisma.$queryRawUnsafe(
    `SELECT to_regclass('public."${tableName}"')::text AS reg`
  );
  return Boolean(rows?.[0]?.reg);
}

async function main() {
  if (await tableExists("Plan")) {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "Plan" ADD COLUMN IF NOT EXISTS "stripeProductId" TEXT;`
    );
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "Plan" ADD COLUMN IF NOT EXISTS "stripePriceId" TEXT;`
    );
  }

  if (await tableExists("Tenant")) {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "Tenant" ADD COLUMN IF NOT EXISTS "billingEmail" TEXT;`
    );
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "Tenant" ADD COLUMN IF NOT EXISTS "stripeCustomerId" TEXT;`
    );
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "Tenant" ADD COLUMN IF NOT EXISTS "stripeSubscriptionId" TEXT;`
    );
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "Tenant" ADD COLUMN IF NOT EXISTS "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false;`
    );
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "Tenant" ADD COLUMN IF NOT EXISTS "pendingPlanId" TEXT;`
    );
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "Tenant" ADD COLUMN IF NOT EXISTS "pendingPlanEffectiveAt" TIMESTAMP(3);`
    );
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "Tenant" ADD COLUMN IF NOT EXISTS "stripeScheduleId" TEXT;`
    );
    await prisma.$executeRawUnsafe(
      `CREATE UNIQUE INDEX IF NOT EXISTS "Tenant_stripeCustomerId_key" ON "Tenant"("stripeCustomerId");`
    );
    await prisma.$executeRawUnsafe(
      `CREATE UNIQUE INDEX IF NOT EXISTS "Tenant_stripeSubscriptionId_key" ON "Tenant"("stripeSubscriptionId");`
    );
  }

  if (await tableExists("BillingEvent")) {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "BillingEvent" ALTER COLUMN "provider" SET DEFAULT 'STRIPE';`
    );
  }

  console.log("[pre-push-stripe] Stripe billing columns verified.");
}

main()
  .catch((err) => {
    console.error("[pre-push-stripe] Error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
