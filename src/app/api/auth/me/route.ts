import { NextResponse } from "next/server";
import { getCurrentUserWithTenants } from "@/lib/auth";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate, max-age=0",
};

export async function GET() {
  const user = await getCurrentUserWithTenants();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401, headers: NO_STORE_HEADERS });
  }
  return NextResponse.json(
    {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        isSuperAdmin: user.isSuperAdmin,
      },
      tenants: user.memberships.map((m) => ({
        id: m.tenant.id,
        name: m.tenant.name,
        slug: m.tenant.slug,
        role: m.role,
        plan: m.tenant.plan.code,
      })),
    },
    { headers: NO_STORE_HEADERS }
  );
}
