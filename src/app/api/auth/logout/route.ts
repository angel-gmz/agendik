import { NextResponse } from "next/server";
import { clearSessionCookie, getSession } from "@/lib/auth";
import { markUserOfflineEverywhere } from "@/lib/presence";

export async function POST() {
  try {
    const session = await getSession();
    if (session?.userId) {
      await markUserOfflineEverywhere(session.userId);
    }
  } catch {
    // Never fail logout if presence cleanup fails
  }
  await clearSessionCookie();
  return NextResponse.json(
    { ok: true },
    {
      headers: {
        "Cache-Control": "private, no-store, no-cache, must-revalidate, max-age=0",
      },
    }
  );
}
