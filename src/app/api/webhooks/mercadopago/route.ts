import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      deprecated: true,
      message: "Webhook de Mercado Pago deprecado. La facturación migró a Stripe (/api/webhooks/stripe).",
    },
    { status: 410 }
  );
}
