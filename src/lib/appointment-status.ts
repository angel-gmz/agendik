export const APPOINTMENT_STATUS_LABELS: Record<string, string> = {
  CONFIRMED: "Programada",
  PENDING: "Pendiente",
  COMPLETED: "Completada",
  CANCELLED: "Cancelada",
  NO_SHOW: "No asistió",
};

export function formatAppointmentStatus(status: string): string {
  return APPOINTMENT_STATUS_LABELS[status] ?? status;
}

export function getAppointmentStatusTone(
  status: string
): "active" | "neutral" | "warning" | "danger" {
  switch (status) {
    case "CONFIRMED":
    case "COMPLETED":
      return "active";
    case "CANCELLED":
    case "NO_SHOW":
      return "danger";
    case "PENDING":
      return "warning";
    default:
      return "neutral";
  }
}

export const APPOINTMENT_STATUS_OPTIONS = [
  { value: "ALL", label: "Todos los estados" },
  { value: "CONFIRMED", label: "Programada" },
  { value: "PENDING", label: "Pendiente" },
  { value: "COMPLETED", label: "Completada" },
  { value: "CANCELLED", label: "Cancelada" },
  { value: "NO_SHOW", label: "No asistió" },
] as const;

function normalizeSearchText(value?: string | null): string {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function getAppointmentDateYmd(startsAtIso: string, timeZone?: string): string {
  const date = new Date(startsAtIso);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
}

export function filterAppointments<
  T extends {
    startsAt: string;
    status: string;
    contactName?: string | null;
    contact: { name: string | null; email: string | null; phone: string | null };
    service: { name: string };
  },
>(
  appointments: T[],
  filters: {
    query?: string;
    status?: string;
    date?: string;
    timeZone?: string;
  }
): T[] {
  const normalizedQuery = normalizeSearchText(filters.query);
  const statusFilter = filters.status && filters.status !== "ALL" ? filters.status : "";
  const dateFilter = String(filters.date || "").trim();

  return appointments.filter((a) => {
    if (statusFilter && a.status !== statusFilter) {
      return false;
    }

    if (dateFilter && getAppointmentDateYmd(a.startsAt, filters.timeZone) !== dateFilter) {
      return false;
    }

    if (normalizedQuery) {
      const effectiveName = a.contactName?.trim() || a.contact.name || "";
      const haystack = normalizeSearchText(
        `${effectiveName} ${a.contact.email || ""} ${a.contact.phone || ""} ${a.service.name || ""}`
      );
      if (!haystack.includes(normalizedQuery)) {
        return false;
      }
    }

    return true;
  });
}
