import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireTenantAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { snapshotMissingAppointmentNamesForContact } from "@/lib/scheduling/engine";
import {
  validateOptionalEmail,
  validateOptionalPhone,
  validateRequiredName,
} from "@/lib/validation";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { tenant } = await requireTenantAccess(tenantSlug);

    const contacts = await prisma.contact.findMany({
      where: { tenantId: tenant.id },
      include: {
        _count: {
          select: { conversations: true, appointments: true },
        },
        appointments: {
          orderBy: { startsAt: "desc" },
          take: 3,
          include: { service: { select: { name: true } } },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 200,
    });

    return NextResponse.json({ contacts });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Error cargando contactos" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { tenant } = await requireTenantAccess(tenantSlug);
    const body = await request.json();

    const contactId = typeof body.id === "string" ? body.id.trim() : "";
    if (!contactId) {
      return NextResponse.json({ error: "ID de contacto requerido" }, { status: 400 });
    }

    let validatedName: string | undefined = undefined;
    if (body.name !== undefined) {
      try {
        validatedName = validateRequiredName(
          typeof body.name === "string" || body.name === null ? body.name : String(body.name)
        );
      } catch (err) {
        return NextResponse.json(
          { error: err instanceof Error ? err.message : "Nombre inválido" },
          { status: 400 }
        );
      }
    }

    let validatedEmail: string | null | undefined = undefined;
    if (body.email !== undefined) {
      try {
        validatedEmail = validateOptionalEmail(
          typeof body.email === "string" || body.email === null ? body.email : String(body.email)
        );
      } catch (err) {
        return NextResponse.json(
          { error: err instanceof Error ? err.message : "Correo inválido" },
          { status: 400 }
        );
      }
    }

    let validatedPhone: string | null | undefined = undefined;
    if (body.phone !== undefined) {
      try {
        validatedPhone = validateOptionalPhone(
          typeof body.phone === "string" || body.phone === null ? body.phone : String(body.phone)
        );
      } catch (err) {
        return NextResponse.json(
          { error: err instanceof Error ? err.message : "Teléfono inválido" },
          { status: 400 }
        );
      }
    }

    const existing = await prisma.contact.findFirst({
      where: { id: contactId, tenantId: tenant.id },
      select: { id: true, name: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Contacto no encontrado" }, { status: 404 });
    }

    if (body.name !== undefined && validatedName !== existing.name) {
      await snapshotMissingAppointmentNamesForContact(tenant.id, contactId, existing.name);
    }

    const updated = await prisma.contact.updateMany({
      where: { id: contactId, tenantId: tenant.id },
      data: {
        name: body.name !== undefined ? validatedName : undefined,
        email: body.email !== undefined ? validatedEmail : undefined,
        phone: body.phone !== undefined ? validatedPhone : undefined,
        notes:
          body.notes !== undefined
            ? typeof body.notes === "string"
              ? body.notes.trim() || null
              : null
            : undefined,
      },
    });

    if (updated.count === 0) {
      return NextResponse.json({ error: "Contacto no encontrado" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Error actualizando contacto" }, { status: 500 });
  }
}
