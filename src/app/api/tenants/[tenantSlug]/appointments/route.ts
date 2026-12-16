import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireTenantAccess, requireTenantContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  parseAppointmentListParams,
  queryTenantAgendaMeta,
  queryTenantAppointments,
} from "@/lib/scheduling/appointments-query";
import {
  bookAppointment,
  cancelAppointment,
  findMatchingContactByEmail,
  rescheduleAppointment,
} from "@/lib/scheduling/engine";
import { isValidTimeRange, validateOptionalPhone } from "@/lib/validation";
import { AppointmentStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate, max-age=0",
};

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { tenant } = await requireTenantContext(tenantSlug);
    const params = parseAppointmentListParams(request.nextUrl.searchParams);

    if (params.section === "appointments") {
      const apptResult = await queryTenantAppointments({
        tenantId: tenant.id,
        timezone: tenant.timezone,
        page: params.page,
        pageSize: params.pageSize,
        query: params.query,
        status: params.status,
        date: params.date,
        sort: params.sort,
      });

      return NextResponse.json(
        {
          ...apptResult,
          timezone: tenant.timezone,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (params.section === "meta") {
      const meta = await queryTenantAgendaMeta(tenant.id);
      return NextResponse.json(
        {
          ...meta,
          timezone: tenant.timezone,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const [apptResult, meta] = await Promise.all([
      queryTenantAppointments({
        tenantId: tenant.id,
        timezone: tenant.timezone,
        page: params.page,
        pageSize: params.pageSize,
        query: params.query,
        status: params.status,
        date: params.date,
        sort: params.sort,
      }),
      queryTenantAgendaMeta(tenant.id),
    ]);

    return NextResponse.json(
      {
        ...apptResult,
        ...meta,
        timezone: tenant.timezone,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Error cargando agenda" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  let createdContactId: string | null = null;
  try {
    const { tenantSlug } = await context.params;
    const { tenant } = await requireTenantAccess(tenantSlug);
    const body = await request.json();

    // 1. Create Service
    if (body.kind === "service") {
      const service = await prisma.service.create({
        data: {
          tenantId: tenant.id,
          name: String(body.name || "").trim(),
          description: body.description || undefined,
          durationMinutes: Number(body.durationMinutes || 30),
          priceCents: Math.round(Number(body.price || 0) * 100),
          currency: body.currency || "MXN",
          color: body.color || "#4f46e5",
          generateMeetLink: Boolean(body.generateMeetLink),
        },
      });
      return NextResponse.json({ service });
    }

    // 2. Create Availability Exception (blocked date)
    if (body.kind === "exception") {
      const ex = await prisma.availabilityException.upsert({
        where: { tenantId_date: { tenantId: tenant.id, date: body.date } },
        create: {
          tenantId: tenant.id,
          date: body.date,
          isBlocked: Boolean(body.isBlocked ?? true),
          customStartTime: body.customStartTime || null,
          customEndTime: body.customEndTime || null,
          reason: body.reason || "Bloqueo manual",
        },
        update: {
          isBlocked: Boolean(body.isBlocked ?? true),
          customStartTime: body.customStartTime || null,
          customEndTime: body.customEndTime || null,
          reason: body.reason || "Bloqueo manual",
        },
      });
      return NextResponse.json({ exception: ex });
    }

    // 3. Manual Appointment Creation
    if (!body.startsAt) {
      return NextResponse.json(
        { error: "Fecha y hora son requeridas." },
        { status: 400 }
      );
    }

    const cleanName = typeof body.contactName === "string" ? body.contactName.trim() : "";
    const cleanEmail = typeof body.contactEmail === "string" ? body.contactEmail.trim() : "";
    const cleanPhone = typeof body.contactPhone === "string" ? body.contactPhone.trim() : "";
    const validatedPhone = validateOptionalPhone(cleanPhone);

    let contact = cleanEmail
      ? await findMatchingContactByEmail(tenant.id, cleanEmail, cleanName)
      : null;

    if (!contact) {
      contact = await prisma.contact.create({
        data: {
          tenantId: tenant.id,
          name: cleanName || "Cliente",
          email: cleanEmail || undefined,
          phone: validatedPhone || undefined,
        },
      });
      createdContactId = contact.id;
    }

    const appt = await bookAppointment({
      tenantId: tenant.id,
      contactId: contact.id,
      serviceId: body.serviceId,
      startsAtIso: body.startsAt,
      notes: body.notes,
      contactName: cleanName || undefined,
      contactEmail: cleanEmail || undefined,
      contactPhone: validatedPhone || undefined,
    });

    return NextResponse.json({ appointment: appt });
  } catch (err) {
    if (createdContactId) {
      await prisma.contact.delete({ where: { id: createdContactId } }).catch(() => {});
    }
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error creando elemento" },
      { status: 400 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { tenant } = await requireTenantAccess(tenantSlug, ["OWNER", "ADMIN"]);
    const body = await request.json();

    if (Array.isArray(body.availabilityRules)) {
      for (const r of body.availabilityRules) {
        const startStr = String(r.startTime ?? "09:00");
        const endStr = String(r.endTime ?? "18:00");
        if (Boolean(r.isActive) && !isValidTimeRange(startStr, endStr)) {
          return NextResponse.json(
            {
              error:
                "La hora de fin debe ser posterior a la hora de inicio en los días activos.",
            },
            { status: 400 }
          );
        }
      }

      for (const r of body.availabilityRules) {
        await prisma.availabilityRule.upsert({
          where: {
            tenantId_dayOfWeek: { tenantId: tenant.id, dayOfWeek: Number(r.dayOfWeek) },
          },
          create: {
            tenantId: tenant.id,
            dayOfWeek: Number(r.dayOfWeek),
            startTime: String(r.startTime || "09:00"),
            endTime: String(r.endTime || "18:00"),
            isActive: Boolean(r.isActive),
          },
          update: {
            startTime: String(r.startTime || "09:00"),
            endTime: String(r.endTime || "18:00"),
            isActive: Boolean(r.isActive),
          },
        });
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Payload inválido" }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Error guardando horarios" }, { status: 500 });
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

    if (body.action === "cancel") {
      const updated = await cancelAppointment({
        tenantId: tenant.id,
        appointmentId: body.appointmentId,
        reason: body.reason || "Cancelada desde el panel",
      });
      return NextResponse.json({ appointment: updated });
    }

    if (body.action === "reschedule") {
      const newStartsAt = body.newStartsAt || body.startsAt;
      if (!body.appointmentId || !newStartsAt) {
        return NextResponse.json(
          { error: "appointmentId y newStartsAt son requeridos" },
          { status: 400 }
        );
      }
      const updated = await rescheduleAppointment({
        tenantId: tenant.id,
        appointmentId: body.appointmentId,
        newStartsAtIso: newStartsAt,
      });
      return NextResponse.json({ appointment: updated });
    }

    if (body.action === "toggle_service_meet") {
      const { role } = await requireTenantAccess(tenantSlug, ["OWNER", "ADMIN"]);
      void role;
      const serviceId = String(body.serviceId || "");
      if (!serviceId) {
        return NextResponse.json({ error: "serviceId requerido" }, { status: 400 });
      }
      await prisma.service.updateMany({
        where: { id: serviceId, tenantId: tenant.id },
        data: { generateMeetLink: Boolean(body.generateMeetLink) },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.status && Object.values(AppointmentStatus).includes(body.status)) {
      await prisma.appointment.updateMany({
        where: { id: body.appointmentId, tenantId: tenant.id },
        data: { status: body.status },
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Acción inválida" }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error actualizando cita" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { tenant } = await requireTenantAccess(tenantSlug, ["OWNER", "ADMIN"]);
    const kind = request.nextUrl.searchParams.get("kind");
    const id = request.nextUrl.searchParams.get("id");

    if (!id) return NextResponse.json({ error: "ID requerido" }, { status: 400 });

    if (kind === "service") {
      await prisma.service.updateMany({
        where: { id, tenantId: tenant.id },
        data: { isActive: false },
      });
    } else if (kind === "exception") {
      await prisma.availabilityException.deleteMany({ where: { id, tenantId: tenant.id } });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Error eliminando" }, { status: 500 });
  }
}
