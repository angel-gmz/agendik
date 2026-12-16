import { AppointmentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getZonedDateTimeParts, zonedDateTimeToUtc } from "@/lib/scheduling/engine";

export type AppointmentSort = "desc" | "asc" | "upcoming";
export type AppointmentSection = "all" | "appointments" | "meta";

export interface SerializedAppointment {
  id: string;
  contactName?: string | null;
  startsAt: string;
  endsAt: string;
  status: string;
  notes: string | null;
  googleEventId: string | null;
  meetUrl: string | null;
  contact: { name: string | null; email: string | null; phone: string | null };
  service: { name: string; durationMinutes: number };
}

export interface AppointmentPaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
}

export interface AppointmentsMetaData {
  services: Array<{
    id: string;
    name: string;
    description: string | null;
    durationMinutes: number;
    priceCents: number;
    currency: string;
    isActive: boolean;
    generateMeetLink: boolean;
  }>;
  googleCalendarConnected: boolean;
  availabilityRules: Array<{
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    isActive: boolean;
  }>;
  exceptions: Array<{
    id: string;
    date: string;
    isBlocked: boolean;
    customStartTime: string | null;
    customEndTime: string | null;
    reason: string | null;
  }>;
}

const VALID_STATUS_SET = new Set<string>(Object.values(AppointmentStatus));

const APPOINTMENT_LIST_SELECT = {
  id: true,
  contactName: true,
  startsAt: true,
  endsAt: true,
  status: true,
  notes: true,
  googleEventId: true,
  meetUrl: true,
  contact: { select: { name: true, email: true, phone: true } },
  service: { select: { name: true, durationMinutes: true } },
} as const;

export function normalizeAppointmentSearchQuery(value?: string | null): string {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function escapeSqlLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function parseAppointmentListParams(searchParams: URLSearchParams): {
  page: number;
  pageSize: number;
  query: string;
  status: string;
  date: string;
  sort: AppointmentSort;
  section: AppointmentSection;
} {
  const rawPage = Number(searchParams.get("page") || "1");
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  const rawPageSize = Number(searchParams.get("pageSize") || "20");
  const pageSize = Number.isFinite(rawPageSize)
    ? Math.min(100, Math.max(1, Math.floor(rawPageSize)))
    : 20;

  const query = (searchParams.get("q") || searchParams.get("query") || "").trim().slice(0, 120);

  const rawStatus = (searchParams.get("status") || "ALL").trim().toUpperCase();
  const status = VALID_STATUS_SET.has(rawStatus) ? rawStatus : "ALL";

  const rawDate = (searchParams.get("date") || "").trim();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : "";

  const rawSort = (searchParams.get("sort") || "desc").trim().toLowerCase();
  const sort: AppointmentSort =
    rawSort === "asc" || rawSort === "upcoming" || rawSort === "desc" ? rawSort : "desc";

  const rawSection = (searchParams.get("section") || "all").trim().toLowerCase();
  const section: AppointmentSection =
    rawSection === "appointments" || rawSection === "meta" || rawSection === "all"
      ? rawSection
      : "all";

  return { page, pageSize, query, status, date, sort, section };
}

export function getUtcDateRangeForYmd(
  dateYmd: string,
  timeZone: string
): { startUtc: Date; endUtc: Date } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateYmd);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const startUtc = zonedDateTimeToUtc(year, month, day, 0, 0, timeZone, 0, 0);
  const nextDayUtc = new Date(Date.UTC(year, month - 1, day + 1));
  const endUtc = zonedDateTimeToUtc(
    nextDayUtc.getUTCFullYear(),
    nextDayUtc.getUTCMonth() + 1,
    nextDayUtc.getUTCDate(),
    0,
    0,
    timeZone,
    0,
    0
  );

  return { startUtc, endUtc };
}

export function getStartOfTodayUtc(timeZone: string, now: Date = new Date()): Date {
  const parts = getZonedDateTimeParts(now, timeZone);
  return zonedDateTimeToUtc(parts.year, parts.month, parts.day, 0, 0, timeZone, 0, 0);
}

export async function queryTenantAppointments(params: {
  tenantId: string;
  timezone: string;
  page?: number;
  pageSize?: number;
  query?: string;
  status?: string;
  date?: string;
  sort?: AppointmentSort;
}): Promise<{
  appointments: SerializedAppointment[];
  pagination: AppointmentPaginationMeta;
  totalAppointments: number;
  sort: AppointmentSort;
}> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(100, Math.max(1, Math.floor(params.pageSize ?? 20)));
  const sort: AppointmentSort = params.sort ?? "desc";
  const statusFilter =
    params.status && VALID_STATUS_SET.has(params.status) ? (params.status as AppointmentStatus) : null;
  const normalizedQuery = normalizeAppointmentSearchQuery(params.query);

  let gteStartsAt: Date | undefined;
  let ltStartsAt: Date | undefined;

  if (params.date) {
    const dayRange = getUtcDateRangeForYmd(params.date, params.timezone);
    if (dayRange) {
      gteStartsAt = dayRange.startUtc;
      ltStartsAt = dayRange.endUtc;
    }
  }

  if (sort === "upcoming") {
    const startOfToday = getStartOfTodayUtc(params.timezone);
    gteStartsAt = gteStartsAt
      ? new Date(Math.max(gteStartsAt.getTime(), startOfToday.getTime()))
      : startOfToday;
  }

  const totalAppointmentsPromise = prisma.appointment.count({
    where: { tenantId: params.tenantId },
  });

  if (!normalizedQuery) {
    const where: Prisma.AppointmentWhereInput = {
      tenantId: params.tenantId,
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(gteStartsAt || ltStartsAt
        ? {
            startsAt: {
              ...(gteStartsAt ? { gte: gteStartsAt } : {}),
              ...(ltStartsAt ? { lt: ltStartsAt } : {}),
            },
          }
        : {}),
    };

    const orderBy: Prisma.AppointmentOrderByWithRelationInput[] =
      sort === "desc"
        ? [{ startsAt: "desc" }, { createdAt: "desc" }]
        : sort === "upcoming"
          ? [{ startsAt: "asc" }, { createdAt: "desc" }]
          : [{ startsAt: "asc" }, { createdAt: "asc" }];

    const [totalAppointments, total] = await Promise.all([
      totalAppointmentsPromise,
      prisma.appointment.count({ where }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const skip = (safePage - 1) * pageSize;

    const rows =
      total > 0
        ? await prisma.appointment.findMany({
            where,
            select: APPOINTMENT_LIST_SELECT,
            orderBy,
            skip,
            take: pageSize,
          })
        : [];

    return {
      appointments: rows.map((row) => ({
        ...row,
        startsAt: row.startsAt.toISOString(),
        endsAt: row.endsAt.toISOString(),
      })),
      pagination: {
        page: safePage,
        pageSize,
        total,
        totalPages,
        hasMore: safePage < totalPages,
      },
      totalAppointments,
      sort,
    };
  }

  const likePattern = `%${escapeSqlLikePattern(normalizedQuery)}%`;
  const conditions: Prisma.Sql[] = [Prisma.sql`a."tenantId" = ${params.tenantId}`];

  if (statusFilter) {
    conditions.push(Prisma.sql`a."status"::text = ${statusFilter}`);
  }
  if (gteStartsAt) {
    conditions.push(Prisma.sql`a."startsAt" >= ${gteStartsAt}`);
  }
  if (ltStartsAt) {
    conditions.push(Prisma.sql`a."startsAt" < ${ltStartsAt}`);
  }

  conditions.push(Prisma.sql`
    translate(
      lower(
        concat_ws(
          ' ',
          coalesce(nullif(btrim(a."contactName"), ''), c."name", ''),
          coalesce(c."email", ''),
          coalesce(c."phone", ''),
          coalesce(s."name", '')
        )
      ),
      'áéíóúàèìòùäëïöüñ',
      'aeiouaeiouaeioun'
    ) LIKE ${likePattern} ESCAPE '\\'
  `);

  const whereSql = Prisma.join(conditions, " AND ");

  const countRowsPromise = prisma.$queryRaw<Array<{ count: number }>>`
    SELECT COUNT(*)::int AS count
    FROM "Appointment" a
    JOIN "Contact" c ON c."id" = a."contactId"
    JOIN "Service" s ON s."id" = a."serviceId"
    WHERE ${whereSql}
  `;

  const [totalAppointments, countRows] = await Promise.all([
    totalAppointmentsPromise,
    countRowsPromise,
  ]);

  const total = Number(countRows[0]?.count ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const offset = (safePage - 1) * pageSize;

  let orderBySql: Prisma.Sql;
  switch (sort) {
    case "desc":
      orderBySql = Prisma.raw(`a."startsAt" DESC, a."createdAt" DESC`);
      break;
    case "upcoming":
      orderBySql = Prisma.raw(`a."startsAt" ASC, a."createdAt" DESC`);
      break;
    case "asc":
      orderBySql = Prisma.raw(`a."startsAt" ASC, a."createdAt" ASC`);
      break;
  }

  const idRows =
    total > 0
      ? await prisma.$queryRaw<Array<{ id: string }>>`
          SELECT a."id"
          FROM "Appointment" a
          JOIN "Contact" c ON c."id" = a."contactId"
          JOIN "Service" s ON s."id" = a."serviceId"
          WHERE ${whereSql}
          ORDER BY ${orderBySql}
          LIMIT ${pageSize} OFFSET ${offset}
        `
      : [];

  const ids = idRows.map((r) => r.id);
  const hydratedRows =
    ids.length > 0
      ? await prisma.appointment.findMany({
          where: { id: { in: ids } },
          select: APPOINTMENT_LIST_SELECT,
        })
      : [];

  const byId = new Map(hydratedRows.map((row) => [row.id, row]));
  const orderedRows = ids
    .map((id) => byId.get(id))
    .filter((row): row is NonNullable<typeof row> => Boolean(row));

  return {
    appointments: orderedRows.map((row) => ({
      ...row,
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(),
    })),
    pagination: {
      page: safePage,
      pageSize,
      total,
      totalPages,
      hasMore: safePage < totalPages,
    },
    totalAppointments,
    sort,
  };
}

export async function queryTenantAgendaMeta(tenantId: string): Promise<AppointmentsMetaData> {
  const [services, availabilityRules, exceptions, gcalConn] = await Promise.all([
    prisma.service.findMany({
      where: { tenantId },
      select: {
        id: true,
        name: true,
        description: true,
        durationMinutes: true,
        priceCents: true,
        currency: true,
        isActive: true,
        generateMeetLink: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.availabilityRule.findMany({
      where: { tenantId },
      select: {
        dayOfWeek: true,
        startTime: true,
        endTime: true,
        isActive: true,
      },
      orderBy: { dayOfWeek: "asc" },
    }),
    prisma.availabilityException.findMany({
      where: { tenantId },
      select: {
        id: true,
        date: true,
        isBlocked: true,
        customStartTime: true,
        customEndTime: true,
        reason: true,
      },
      orderBy: { date: "asc" },
    }),
    prisma.googleCalendarConnection.findUnique({
      where: { tenantId },
      select: { syncEnabled: true },
    }),
  ]);

  return {
    services,
    availabilityRules,
    exceptions,
    googleCalendarConnected: Boolean(gcalConn?.syncEnabled),
  };
}
