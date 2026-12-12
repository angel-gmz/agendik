import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { processDueAppointmentReminders } from "@/lib/notifications";

function safeCompareSecret(provided: string, expected: string): boolean {
  const a = crypto.createHash("sha256").update(provided, "utf8").digest();
  const b = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  const configuredSecret = process.env.CRON_SECRET?.trim();
  if (process.env.NODE_ENV === "production" && !configuredSecret) {
    return NextResponse.json(
      { error: "CRON_SECRET no está configurado en producción" },
      { status: 500 }
    );
  }

  const secret = request.headers.get("x-cron-secret")?.trim() || "";
  if (configuredSecret && (!secret || !safeCompareSecret(secret, configuredSecret))) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const result = await processDueAppointmentReminders();
  return NextResponse.json({ ok: true, ...result });
}
