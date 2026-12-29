import { prisma } from "../prisma";
import { AppointmentStatus, NotificationType } from "@prisma/client";
import {
  createGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
  getGoogleBusyIntervals,
  updateGoogleCalendarEvent,
} from "../integrations/google-calendar";
import { dispatchTenantNotification } from "../notifications";
import { recordUsage } from "../usage";
import { validateOptionalPhone } from "../validation";

export interface TimeSlot {
  startsAt: string; // ISO string
  endsAt: string;   // ISO string
  label: string;    // e.g. "10:00"
}

const DAY_NAMES_ES = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
];

function parseHHMM(hhmm: string): { hour: number; minute: number } {
  const [h, m] = hhmm.split(":").map(Number);
  return { hour: h || 0, minute: m || 0 };
}

function parseTimeToMinutes(hhmm: string): number {
  const { hour, minute } = parseHHMM(hhmm);
  return hour * 60 + minute;
}

function formatDateYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getZonedDateTimeParts(
  date: Date,
  timeZone: string
): {
  year: number;
  month: number;
  day: number;
  dayOfWeek: number;
  hour: number;
  minute: number;
  second: number;
  dateYmd: string;
} {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);

    const map: Record<string, string> = {};
    for (const part of parts) {
      if (part.type !== "literal") {
        map[part.type] = part.value;
      }
    }

    const year = Number(map.year);
    const month = Number(map.month);
    const day = Number(map.day);
    const rawHour = Number(map.hour);
    const hour = rawHour === 24 ? 0 : rawHour;
    const minute = Number(map.minute);
    const second = Number(map.second);
    const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    const dateYmd = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    return { year, month, day, dayOfWeek, hour, minute, second, dateYmd };
  } catch {
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    return {
      year,
      month,
      day,
      dayOfWeek: date.getDay(),
      hour: date.getHours(),
      minute: date.getMinutes(),
      second: date.getSeconds(),
      dateYmd: formatDateYMD(date),
    };
  }
}

export function zonedDateTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
  second = 0,
  ms = 0
): Date {
  try {
    const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second, ms);
    const p1 = getZonedDateTimeParts(new Date(utcGuess), timeZone);
    const offset1 =
      Date.UTC(p1.year, p1.month - 1, p1.day, p1.hour, p1.minute, p1.second, ms) - utcGuess;
    const adjusted = utcGuess - offset1;
    const p2 = getZonedDateTimeParts(new Date(adjusted), timeZone);
    const offset2 =
      Date.UTC(p2.year, p2.month - 1, p2.day, p2.hour, p2.minute, p2.second, ms) - adjusted;
    return new Date(utcGuess - offset2);
  } catch {
    return new Date(year, month - 1, day, hour, minute, second, ms);
  }
}

export function parseStartsAtInTimezone(isoOrLocal: string, timeZone: string): Date {
  const trimmed = String(isoOrLocal || "").trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
  if (match) {
    const [, y, m, d, hh, mm, ss] = match;
    return zonedDateTimeToUtc(
      Number(y),
      Number(m),
      Number(d),
      Number(hh),
      Number(mm),
      timeZone,
      Number(ss || "0"),
      0
    );
  }
  return new Date(trimmed);
}

export function validateAvailabilityWindow(params: {
  startsAt: Date;
  endsAt: Date;
  timeZone: string;
  rule: { startTime: string; endTime: string; isActive: boolean } | null;
  exception: {
    isBlocked: boolean;
    customStartTime: string | null;
    customEndTime: string | null;
    reason: string | null;
  } | null;
}): void {
  const { startsAt, endsAt, timeZone, rule, exception } = params;

  if (exception?.isBlocked) {
    throw new Error(
      exception.reason
        ? `La fecha está bloqueada (${exception.reason}). Por favor elige otro día.`
        : "Esta fecha está bloqueada y no admite citas."
    );
  }

  const startParts = getZonedDateTimeParts(startsAt, timeZone);
  const hasCustomHours = Boolean(
    exception && !exception.isBlocked && exception.customStartTime && exception.customEndTime
  );

  let startStr: string;
  let endStr: string;
  if (hasCustomHours) {
    startStr = exception!.customStartTime!;
    endStr = exception!.customEndTime!;
  } else if (rule?.isActive) {
    startStr = rule.startTime;
    endStr = rule.endTime;
  } else {
    throw new Error(
      `No hay atención disponible los días ${DAY_NAMES_ES[startParts.dayOfWeek]}. Por favor elige un día y horario dentro del horario laboral.`
    );
  }

  const open = parseHHMM(startStr);
  const close = parseHHMM(endStr);
  const windowStart = zonedDateTimeToUtc(
    startParts.year,
    startParts.month,
    startParts.day,
    open.hour,
    open.minute,
    timeZone
  );
  const windowEnd = zonedDateTimeToUtc(
    startParts.year,
    startParts.month,
    startParts.day,
    close.hour,
    close.minute,
    timeZone
  );

  if (windowStart >= windowEnd) {
    throw new Error("Horario laboral inválido para este día.");
  }

  if (startsAt < windowStart || endsAt > windowEnd) {
    throw new Error(
      `El horario seleccionado está fuera del horario laboral (${startStr} a ${endStr}). Por favor elige un horario dentro de la disponibilidad.`
    );
  }
}

async function assertWithinAvailability(
  tenantId: string,
  startsAt: Date,
  endsAt: Date,
  timeZone: string
) {
  const startParts = getZonedDateTimeParts(startsAt, timeZone);
  const [exception, rule] = await Promise.all([
    prisma.availabilityException.findUnique({
      where: { tenantId_date: { tenantId, date: startParts.dateYmd } },
    }),
    prisma.availabilityRule.findUnique({
      where: { tenantId_dayOfWeek: { tenantId, dayOfWeek: startParts.dayOfWeek } },
    }),
  ]);

  validateAvailabilityWindow({
    startsAt,
    endsAt,
    timeZone,
    rule,
    exception,
  });
}

export async function getAvailableSlots(params: {
  tenantId: string;
  dateStr: string; // "YYYY-MM-DD"
  serviceId?: string;
}): Promise<{
  date: string;
  service: { id: string; name: string; durationMinutes: number } | null;
  slots: TimeSlot[];
  reason?: string;
}> {
  const [service, tenant] = await Promise.all([
    params.serviceId
      ? prisma.service.findFirst({
          where: { id: params.serviceId, tenantId: params.tenantId, isActive: true },
        })
      : prisma.service.findFirst({
          where: { tenantId: params.tenantId, isActive: true },
          orderBy: { createdAt: "asc" },
        }),
    prisma.tenant.findUnique({
      where: { id: params.tenantId },
      select: { timezone: true },
    }),
  ]);

  if (!service) {
    return { date: params.dateStr, service: null, slots: [], reason: "No hay servicios activos configurados." };
  }

  const timeZone = tenant?.timezone || "America/Mexico_City";

  const [year, month, day] = params.dateStr.split("-").map(Number);
  if (!year || !month || !day) {
    return { date: params.dateStr, service, slots: [], reason: "Formato de fecha inválido. Usa YYYY-MM-DD." };
  }

  const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay();

  // Check exception first
  const exception = await prisma.availabilityException.findUnique({
    where: { tenantId_date: { tenantId: params.tenantId, date: params.dateStr } },
  });

  if (exception?.isBlocked) {
    return {
      date: params.dateStr,
      service,
      slots: [],
      reason: exception.reason || "Día bloqueado en la agenda.",
    };
  }

  const rule = await prisma.availabilityRule.findUnique({
    where: { tenantId_dayOfWeek: { tenantId: params.tenantId, dayOfWeek } },
  });

  const hasCustomHours = Boolean(
    exception && !exception.isBlocked && exception.customStartTime && exception.customEndTime
  );

  if (!hasCustomHours && (!rule || !rule.isActive)) {
    return { date: params.dateStr, service, slots: [], reason: "No hay atención este día de la semana." };
  }

  const startStr = hasCustomHours ? exception!.customStartTime! : rule!.startTime;
  const endStr = hasCustomHours ? exception!.customEndTime! : rule!.endTime;

  if (!startStr || !endStr) {
    return { date: params.dateStr, service, slots: [], reason: "Horario no configurado." };
  }

  const startMinutes = parseTimeToMinutes(startStr);
  const endMinutes = parseTimeToMinutes(endStr);

  const dayStart = zonedDateTimeToUtc(year, month, day, 0, 0, timeZone, 0, 0);
  const dayEnd = zonedDateTimeToUtc(year, month, day, 23, 59, timeZone, 59, 999);

  const [existingAppointments, googleBusy] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        tenantId: params.tenantId,
        status: { in: [AppointmentStatus.CONFIRMED, AppointmentStatus.PENDING] },
        startsAt: { gte: dayStart, lte: dayEnd },
      },
    }),
    getGoogleBusyIntervals(params.tenantId, dayStart, dayEnd, timeZone),
  ]);

  const busyIntervals: Array<{ start: Date; end: Date }> = [
    ...existingAppointments.map((a) => ({ start: a.startsAt, end: a.endsAt })),
    ...googleBusy,
  ];

  const slots: TimeSlot[] = [];
  const step = Math.min(30, service.durationMinutes);
  const now = new Date();

  for (let m = startMinutes; m + service.durationMinutes <= endMinutes; m += step) {
    const slotH = Math.floor(m / 60);
    const slotM = m % 60;
    const slotStart = zonedDateTimeToUtc(year, month, day, slotH, slotM, timeZone);
    const slotEnd = new Date(slotStart.getTime() + service.durationMinutes * 60 * 1000);

    if (slotStart <= now) continue;

    const overlaps = busyIntervals.some(
      (b) => slotStart < b.end && slotEnd > b.start
    );

    if (!overlaps) {
      const hh = String(slotH).padStart(2, "0");
      const mm = String(slotM).padStart(2, "0");
      slots.push({
        startsAt: slotStart.toISOString(),
        endsAt: slotEnd.toISOString(),
        label: `${hh}:${mm}`,
      });
    }
  }

  return {
    date: params.dateStr,
    service: { id: service.id, name: service.name, durationMinutes: service.durationMinutes },
    slots,
  };
}

const GENERIC_CONTACT_NAMES = new Set([
  "",
  "cliente",
  "visitante",
  "visitante web",
  "sin nombre",
  "desconocido",
]);

export function normalizePersonName(name?: string | null): string {
  return String(name || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

export function isGenericContactName(name?: string | null): boolean {
  return GENERIC_CONTACT_NAMES.has(normalizePersonName(name));
}

export function pickMatchingContactByEmail<T extends { name: string | null }>(
  candidates: T[],
  incomingName?: string | null
): T | null {
  if (candidates.length === 0) return null;
  if (isGenericContactName(incomingName)) return candidates[0];

  const normalizedIncoming = normalizePersonName(incomingName);
  const exactMatch = candidates.find(
    (c) => normalizePersonName(c.name) === normalizedIncoming
  );
  if (exactMatch) return exactMatch;

  const placeholderMatch = candidates.find((c) => isGenericContactName(c.name));
  if (placeholderMatch) return placeholderMatch;

  return null;
}

export async function findMatchingContactByEmail(
  tenantId: string,
  email?: string | null,
  incomingName?: string | null
) {
  const cleanEmail = String(email || "").trim();
  if (!cleanEmail) return null;

  const candidates = await prisma.contact.findMany({
    where: { tenantId, email: { equals: cleanEmail, mode: "insensitive" } },
    orderBy: { createdAt: "asc" },
  });

  return pickMatchingContactByEmail(candidates, incomingName);
}

export function buildContactFillUpdate(
  existing: { name: string | null; email: string | null; phone: string | null },
  incoming: { contactName?: string; contactEmail?: string; contactPhone?: string }
): { name?: string; email?: string; phone?: string } {
  const data: { name?: string; email?: string; phone?: string } = {};
  const cleanName = incoming.contactName?.trim();
  const cleanEmail = incoming.contactEmail?.trim();
  const cleanPhone = incoming.contactPhone?.trim();

  if (cleanName && isGenericContactName(existing.name)) {
    data.name = cleanName;
  }
  if (cleanEmail && !existing.email) {
    data.email = cleanEmail;
  }
  if (cleanPhone && !existing.phone) {
    data.phone = cleanPhone;
  }

  return data;
}

export async function snapshotMissingAppointmentNamesForContact(
  tenantId: string,
  contactId: string,
  previousName?: string | null
): Promise<void> {
  const fallback = previousName?.trim() || "Cliente";
  await prisma.appointment.updateMany({
    where: {
      tenantId,
      contactId,
      OR: [{ contactName: null }, { contactName: "" }],
    },
    data: { contactName: fallback },
  });
}

export const PAST_APPOINTMENT_ERROR =
  "No se puede agendar una cita en una fecha u hora pasada. Por favor elige un horario futuro.";

export function assertNotInPast(startsAt: Date, now: Date = new Date()): void {
  if (startsAt.getTime() <= now.getTime()) {
    throw new Error(PAST_APPOINTMENT_ERROR);
  }
}

function isSameBookedName(booked?: string | null, incoming?: string | null): boolean {
  const normalize = (value?: string | null) =>
    String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
  const a = normalize(booked);
  const b = normalize(incoming);
  if (a.length === 0 || b.length === 0) return true;
  // "Ana" and "Ana López" are the same person; "Ana López" and "Luis López" are not.
  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
  return shorter.every((word) => longer.includes(word));
}

export async function bookAppointment(params: {
  tenantId: string;
  contactId: string;
  serviceId?: string;
  conversationId?: string;
  startsAtIso: string;
  notes?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
}) {
  const tenant = await prisma.tenant.findUnique({ where: { id: params.tenantId } });
  if (!tenant) throw new Error("Tenant no encontrado");

  const service = params.serviceId
    ? await prisma.service.findFirst({
        where: { id: params.serviceId, tenantId: params.tenantId, isActive: true },
      })
    : await prisma.service.findFirst({
        where: { tenantId: params.tenantId, isActive: true },
      });

  if (!service) throw new Error("Servicio no encontrado");

  const startsAt = parseStartsAtInTimezone(params.startsAtIso, tenant.timezone);
  if (isNaN(startsAt.getTime())) throw new Error("Fecha/hora inválida");
  assertNotInPast(startsAt);
  const endsAt = new Date(startsAt.getTime() + service.durationMinutes * 60 * 1000);
  await assertWithinAvailability(params.tenantId, startsAt, endsAt, tenant.timezone);

  // Same customer re-confirming the same booking in chat: return it instead of
  // reporting their own appointment as a conflict (no new event or notification).
  if (params.conversationId) {
    const ownAppointment = await prisma.appointment.findFirst({
      where: {
        tenantId: params.tenantId,
        serviceId: service.id,
        startsAt,
        status: { in: [AppointmentStatus.CONFIRMED, AppointmentStatus.PENDING] },
        OR: [{ conversationId: params.conversationId }, { contactId: params.contactId }],
      },
      include: { service: true, contact: true },
    });
    if (ownAppointment && isSameBookedName(ownAppointment.contactName, params.contactName)) {
      return { ...ownAppointment, alreadyBooked: true };
    }
  }

  // Check overlap
  const conflict = await prisma.appointment.findFirst({
    where: {
      tenantId: params.tenantId,
      status: { in: [AppointmentStatus.CONFIRMED, AppointmentStatus.PENDING] },
      startsAt: { lt: endsAt },
      endsAt: { gt: startsAt },
    },
  });

  if (conflict) {
    throw new Error("Ese horario ya fue reservado. Por favor elige otro horario disponible.");
  }

  const validatedPhone = validateOptionalPhone(params.contactPhone);

  const existingContact = await prisma.contact.findUnique({
    where: { id: params.contactId },
  });
  if (!existingContact) {
    throw new Error("Contacto no encontrado");
  }

  const fillData = buildContactFillUpdate(existingContact, {
    ...params,
    contactPhone: validatedPhone || undefined,
  });
  if (fillData.name) {
    await snapshotMissingAppointmentNamesForContact(
      params.tenantId,
      existingContact.id,
      existingContact.name
    );
  }
  const contact =
    Object.keys(fillData).length > 0
      ? await prisma.contact.update({
          where: { id: existingContact.id },
          data: fillData,
        })
      : existingContact;

  const bookedName = params.contactName?.trim() || contact.name || "Cliente";
  const bookedEmail = params.contactEmail?.trim() || contact.email || undefined;
  const bookedPhone = validatedPhone || contact.phone || undefined;

  // Sync to Google Calendar if connected
  const gcalResult = await createGoogleCalendarEvent({
    tenantId: params.tenantId,
    summary: `${service.name} — ${bookedName}`,
    description: `Cita agendada vía Atendik.\nContacto: ${bookedName}\nEmail: ${bookedEmail || "N/A"}\nTeléfono: ${bookedPhone || "N/A"}\nNotas: ${params.notes || ""}`,
    startsAt,
    endsAt,
    attendeeEmail: bookedEmail,
    generateMeetLink: service.generateMeetLink,
  });

  const googleEventId = gcalResult?.eventId ?? null;
  const meetUrl = gcalResult?.meetUrl ?? null;

  const appointment = await prisma.appointment.create({
    data: {
      tenantId: params.tenantId,
      contactId: contact.id,
      serviceId: service.id,
      conversationId: params.conversationId,
      contactName: bookedName,
      startsAt,
      endsAt,
      status: AppointmentStatus.CONFIRMED,
      notes: params.notes,
      googleEventId,
      meetUrl,
    },
    include: {
      service: true,
      contact: true,
    },
  });

  await recordUsage(params.tenantId, { appointmentsCreated: 1 });

  const dateLabel = startsAt.toLocaleString("es-MX", {
    timeZone: tenant.timezone,
    dateStyle: "full",
    timeStyle: "short",
  });

  await dispatchTenantNotification({
    tenantId: params.tenantId,
    type: NotificationType.BOOKING,
    subject: `Nueva cita agendada: ${service.name}`,
    body: `Cliente: ${bookedName}\nEmail: ${bookedEmail || "N/A"}\nTeléfono: ${bookedPhone || "N/A"}\nServicio: ${service.name}\nFecha: ${dateLabel}${meetUrl ? `\nEnlace de Google Meet: ${meetUrl}` : ""}\nID de cita: ${appointment.id}`,
    extraEmail: bookedEmail,
  });

  return { ...appointment, alreadyBooked: false };
}

export async function findContactAppointments(params: {
  tenantId: string;
  contactId?: string;
  emailOrPhone?: string;
}) {
  const whereContact: Record<string, unknown> = { tenantId: params.tenantId };
  if (params.emailOrPhone) {
    const q = params.emailOrPhone.trim();
    const contacts = await prisma.contact.findMany({
      where: {
        tenantId: params.tenantId,
        OR: [
          { email: { equals: q, mode: "insensitive" } },
          { phone: { contains: q.replace(/\s+/g, "") } },
        ],
      },
      select: { id: true },
    });
    const ids = contacts.map((c) => c.id);
    if (params.contactId && !ids.includes(params.contactId)) ids.push(params.contactId);
    whereContact.contactId = { in: ids };
  } else if (params.contactId) {
    whereContact.contactId = params.contactId;
  }

  return prisma.appointment.findMany({
    where: {
      ...whereContact,
      status: { in: [AppointmentStatus.CONFIRMED, AppointmentStatus.PENDING] },
      startsAt: { gte: new Date() },
    },
    include: { service: true, contact: true },
    orderBy: { startsAt: "asc" },
  });
}

export async function rescheduleAppointment(params: {
  tenantId: string;
  appointmentId: string;
  newStartsAtIso: string;
  emailOrPhoneVerification?: string;
}) {
  const appt = await prisma.appointment.findFirst({
    where: { id: params.appointmentId, tenantId: params.tenantId },
    include: { service: true, contact: true, tenant: true },
  });

  if (!appt) throw new Error("Cita no encontrada.");
  if (appt.status === AppointmentStatus.CANCELLED) {
    throw new Error("No se puede reprogramar una cita cancelada.");
  }

  if (params.emailOrPhoneVerification) {
    const v = params.emailOrPhoneVerification.trim().toLowerCase();
    const matchesEmail = appt.contact.email?.toLowerCase() === v;
    const matchesPhone =
      appt.contact.phone?.replace(/[^0-9]/g, "").endsWith(v.replace(/[^0-9]/g, "")) &&
      v.replace(/[^0-9]/g, "").length >= 7;
    if (!matchesEmail && !matchesPhone) {
      throw new Error("El correo o teléfono no coincide con el titular de la cita.");
    }
  }

  const newStartsAt = parseStartsAtInTimezone(params.newStartsAtIso, appt.tenant.timezone);
  if (isNaN(newStartsAt.getTime())) throw new Error("Nueva fecha/hora inválida.");
  assertNotInPast(newStartsAt);
  const newEndsAt = new Date(newStartsAt.getTime() + appt.service.durationMinutes * 60 * 1000);
  await assertWithinAvailability(params.tenantId, newStartsAt, newEndsAt, appt.tenant.timezone);

  const conflict = await prisma.appointment.findFirst({
    where: {
      tenantId: params.tenantId,
      id: { not: appt.id },
      status: { in: [AppointmentStatus.CONFIRMED, AppointmentStatus.PENDING] },
      startsAt: { lt: newEndsAt },
      endsAt: { gt: newStartsAt },
    },
  });

  if (conflict) {
    throw new Error("El nuevo horario ya está ocupado. Elige otro horario.");
  }

  if (appt.googleEventId) {
    await updateGoogleCalendarEvent({
      tenantId: params.tenantId,
      googleEventId: appt.googleEventId,
      startsAt: newStartsAt,
      endsAt: newEndsAt,
    });
  }

  const updated = await prisma.appointment.update({
    where: { id: appt.id },
    data: { startsAt: newStartsAt, endsAt: newEndsAt, reminderSentAt: null },
    include: { service: true, contact: true },
  });

  const attendeeName = appt.contactName || appt.contact.name || "cliente";

  await dispatchTenantNotification({
    tenantId: params.tenantId,
    type: NotificationType.RESCHEDULE,
    subject: `Cita reprogramada: ${appt.service.name}`,
    body: `La cita de ${attendeeName} fue reprogramada para ${newStartsAt.toLocaleString("es-MX", { timeZone: appt.tenant.timezone, dateStyle: "full", timeStyle: "short" })}.`,
    extraEmail: appt.contact.email,
  });

  return updated;
}

export async function cancelAppointment(params: {
  tenantId: string;
  appointmentId: string;
  reason?: string;
  emailOrPhoneVerification?: string;
}) {
  const appt = await prisma.appointment.findFirst({
    where: { id: params.appointmentId, tenantId: params.tenantId },
    include: { service: true, contact: true, tenant: true },
  });

  if (!appt) throw new Error("Cita no encontrada.");

  if (params.emailOrPhoneVerification) {
    const v = params.emailOrPhoneVerification.trim().toLowerCase();
    const matchesEmail = appt.contact.email?.toLowerCase() === v;
    const matchesPhone =
      appt.contact.phone?.replace(/[^0-9]/g, "").endsWith(v.replace(/[^0-9]/g, "")) &&
      v.replace(/[^0-9]/g, "").length >= 7;
    if (!matchesEmail && !matchesPhone) {
      throw new Error("El correo o teléfono no coincide con el titular de la cita.");
    }
  }

  if (appt.googleEventId) {
    await deleteGoogleCalendarEvent(params.tenantId, appt.googleEventId);
  }

  const updated = await prisma.appointment.update({
    where: { id: appt.id },
    data: {
      status: AppointmentStatus.CANCELLED,
      cancellationReason: params.reason || "Cancelada por el cliente",
    },
    include: { service: true, contact: true },
  });

  const attendeeName = appt.contactName || appt.contact.name || "cliente";

  await dispatchTenantNotification({
    tenantId: params.tenantId,
    type: NotificationType.CANCELLATION,
    subject: `Cita cancelada: ${appt.service.name}`,
    body: `La cita de ${attendeeName} (${appt.startsAt.toLocaleString("es-MX", { timeZone: appt.tenant.timezone, dateStyle: "medium", timeStyle: "short" })}) fue cancelada. Motivo: ${params.reason || "No especificado"}.`,
    extraEmail: appt.contact.email,
  });

  return updated;
}

export function getNextDaysYMD(count = 7): string[] {
  const out: string[] = [];
  const base = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    out.push(formatDateYMD(d));
  }
  return out;
}
