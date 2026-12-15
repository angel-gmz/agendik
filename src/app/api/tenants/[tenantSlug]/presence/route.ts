import { NextRequest, NextResponse } from "next/server";
import { AgentAvailabilityStatus } from "@prisma/client";
import { AuthError, requireTenantAccess } from "@/lib/auth";
import { getTenantAgentsWithLoad, updateAgentPresence } from "@/lib/presence";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { tenant, session } = await requireTenantAccess(tenantSlug);
    const agents = await getTenantAgentsWithLoad(tenant.id);
    return NextResponse.json({
      currentUserId: session.userId,
      agents,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Error cargando presencia" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { tenant, session } = await requireTenantAccess(tenantSlug);

    // Supports both fetch JSON and navigator.sendBeacon text/plain JSON
    const raw = await request.text();
    let body: { status?: string; touchOnly?: boolean } = {};
    if (raw) {
      try {
        body = JSON.parse(raw);
      } catch {
        return NextResponse.json({ error: "Payload inválido" }, { status: 400 });
      }
    }

    const touchOnly = Boolean(body.touchOnly);
    let status: AgentAvailabilityStatus | undefined;

    if (!touchOnly) {
      const requested = String(body.status || "ONLINE").toUpperCase();
      if (!["ONLINE", "AWAY", "OFFLINE"].includes(requested)) {
        return NextResponse.json({ error: "Estado de presencia inválido" }, { status: 400 });
      }
      status = requested as AgentAvailabilityStatus;
    }

    const updated = await updateAgentPresence({
      tenantId: tenant.id,
      userId: session.userId,
      status,
      touchOnly,
    });

    if (!updated) {
      return NextResponse.json({ error: "Membresía no encontrada" }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      availabilityStatus: updated.availabilityStatus,
      lastSeenAt: updated.lastSeenAt,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Error actualizando presencia" }, { status: 500 });
  }
}
