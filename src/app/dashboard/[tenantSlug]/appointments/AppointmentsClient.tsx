"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Ban,
  Calendar,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Video,
  X,
} from "lucide-react";
import {
  CalloutBanner,
  PageHeader,
  SearchPillInput,
  StatusBadge,
  TablePagination,
  UnderlineTabs,
  btnPrimary,
  btnSecondary,
  inputClass,
  labelClass,
} from "@/components/ui/brevo";
import {
  APPOINTMENT_STATUS_OPTIONS,
  formatAppointmentStatus,
  getAppointmentStatusTone,
} from "@/lib/appointment-status";
import { isValidTimeRange } from "@/lib/validation";
import type {
  AppointmentPaginationMeta,
  AppointmentSort,
  SerializedAppointment,
} from "@/lib/scheduling/appointments-query";

const DAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const WEEK_DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const WEEKDAY_NUMS = [1, 2, 3, 4, 5];
const WEEKEND_NUMS = [6, 0];
const FETCH_TIMEOUT_MS = 10_000;

interface Service {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  priceCents: number;
  currency: string;
  isActive: boolean;
  generateMeetLink: boolean;
}

interface AvailabilityRule {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isActive: boolean;
}

interface AvailabilityException {
  id: string;
  date: string;
  isBlocked: boolean;
  customStartTime?: string | null;
  customEndTime?: string | null;
  reason: string | null;
}

export interface AppointmentsClientProps {
  tenantSlug: string;
  initialTab: "appointments" | "services" | "availability";
  initialData: {
    appointments: SerializedAppointment[];
    pagination: AppointmentPaginationMeta;
    totalAppointments: number;
    sort: AppointmentSort;
    services: Service[];
    availabilityRules: AvailabilityRule[];
    exceptions: AvailabilityException[];
    googleCalendarConnected?: boolean;
    timezone: string;
  };
}

class UnauthorizedError extends Error {
  constructor() {
    super("Sesión expirada");
  }
}

async function fetchJsonWithRetry<T>(url: string, signal?: AbortSignal): Promise<T> {
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    const attemptController = new AbortController();
    const timeoutId = window.setTimeout(() => attemptController.abort(), FETCH_TIMEOUT_MS);
    const onParentAbort = () => attemptController.abort();
    signal?.addEventListener("abort", onParentAbort, { once: true });

    try {
      const res = await fetch(url, {
        cache: "no-store",
        signal: attemptController.signal,
      });

      if (res.status === 401) {
        throw new UnauthorizedError();
      }

      if (res.status >= 500 && attempt === 0) {
        lastError = new Error(`Error del servidor (${res.status})`);
      } else if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || "No se pudo cargar la información de la agenda.");
      } else {
        return (await res.json()) as T;
      }
    } catch (err) {
      if (err instanceof UnauthorizedError || signal?.aborted) {
        throw err;
      }
      lastError = err;
      if (attempt === 1) {
        throw err;
      }
    } finally {
      window.clearTimeout(timeoutId);
      signal?.removeEventListener("abort", onParentAbort);
    }

    await new Promise((resolve) => window.setTimeout(resolve, 400));
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Tiempo de espera agotado al cargar la agenda.");
}

export default function AppointmentsClient({
  tenantSlug,
  initialTab,
  initialData,
}: AppointmentsClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const resolvedTab: "appointments" | "services" | "availability" =
    tabParam === "services" || tabParam === "availability"
      ? tabParam
      : tabParam === "appointments"
        ? "appointments"
        : initialTab;

  const [tab, setTab] = useState<"appointments" | "services" | "availability">(resolvedTab);

  useEffect(() => {
    setTab(resolvedTab);
  }, [resolvedTab]);

  function handleTabChange(nextTab: "appointments" | "services" | "availability") {
    setTab(nextTab);
    router.replace(`/dashboard/${tenantSlug}/appointments?tab=${nextTab}`, { scroll: false });
  }

  const initialActiveServices = initialData.services.filter((s) => s.isActive);

  const [appointments, setAppointments] = useState<SerializedAppointment[]>(
    initialData.appointments
  );
  const [pagination, setPagination] = useState<AppointmentPaginationMeta>(initialData.pagination);
  const [totalAppointments, setTotalAppointments] = useState<number>(
    initialData.totalAppointments
  );
  const [services, setServices] = useState<Service[]>(initialActiveServices);
  const [rules, setRules] = useState<AvailabilityRule[]>(initialData.availabilityRules);
  const [exceptions, setExceptions] = useState<AvailabilityException[]>(initialData.exceptions);
  const [googleCalendarConnected, setGoogleCalendarConnected] = useState<boolean>(
    Boolean(initialData.googleCalendarConnected)
  );
  const [tenantTimezone, setTenantTimezone] = useState<string | undefined>(
    initialData.timezone || undefined
  );

  const [listLoading, setListLoading] = useState(false);
  const [metaLoading, setMetaLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [msg, setMsg] = useState("");
  const [msgTone, setMsgTone] = useState<"info" | "success" | "danger">("info");
  const [manualFormError, setManualFormError] = useState("");
  const [rulesError, setRulesError] = useState("");
  const [copySourceDay, setCopySourceDay] = useState<number | null>(null);
  const [copyNote, setCopyNote] = useState("");
  const [submittingManual, setSubmittingManual] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");
  const [sort, setSort] = useState<AppointmentSort>(initialData.sort || "desc");
  const [page, setPage] = useState(initialData.pagination.page || 1);
  const [pageSize, setPageSize] = useState(initialData.pagination.pageSize || 20);

  // New Service form
  const [svcName, setSvcName] = useState("");
  const [svcDuration, setSvcDuration] = useState(30);
  const [svcPrice, setSvcPrice] = useState(0);
  const [svcGenerateMeet, setSvcGenerateMeet] = useState(false);

  // New Manual Appointment form
  const [apptServiceId, setApptServiceId] = useState(initialActiveServices[0]?.id || "");
  const [apptDate, setApptDate] = useState("");
  const [apptName, setApptName] = useState("");
  const [apptEmail, setApptEmail] = useState("");
  const [apptPhone, setApptPhone] = useState("");

  // New blocked date
  const [blockDate, setBlockDate] = useState("");
  const [blockReason, setBlockReason] = useState("");

  // Reschedule appointment inline state
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");

  const listAbortRef = useRef<AbortController | null>(null);
  const metaAbortRef = useRef<AbortController | null>(null);
  const didMountFiltersRef = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const fetchAppointments = useCallback(
    async (opts?: {
      page?: number;
      pageSize?: number;
      query?: string;
      status?: string;
      date?: string;
      sort?: AppointmentSort;
    }) => {
      listAbortRef.current?.abort();
      const controller = new AbortController();
      listAbortRef.current = controller;

      const targetPage = opts?.page ?? page;
      const targetPageSize = opts?.pageSize ?? pageSize;
      const targetQuery = opts?.query ?? debouncedQuery;
      const targetStatus = opts?.status ?? statusFilter;
      const targetDate = opts?.date ?? dateFilter;
      const targetSort = opts?.sort ?? sort;

      const qs = new URLSearchParams({
        section: "appointments",
        page: String(targetPage),
        pageSize: String(targetPageSize),
        sort: targetSort,
        status: targetStatus,
      });
      if (targetQuery.trim()) qs.set("q", targetQuery.trim());
      if (targetDate) qs.set("date", targetDate);

      setListLoading(true);
      setLoadError("");
      try {
        const data = await fetchJsonWithRetry<{
          appointments: SerializedAppointment[];
          pagination: AppointmentPaginationMeta;
          totalAppointments: number;
          timezone?: string;
        }>(`/api/tenants/${tenantSlug}/appointments?${qs.toString()}`, controller.signal);

        if (controller.signal.aborted) return;
        setAppointments(data.appointments || []);
        setPagination(
          data.pagination || {
            page: targetPage,
            pageSize: targetPageSize,
            total: (data.appointments || []).length,
            totalPages: 1,
            hasMore: false,
          }
        );
        if (typeof data.totalAppointments === "number") {
          setTotalAppointments(data.totalAppointments);
        }
        if (data.timezone) {
          setTenantTimezone(data.timezone);
        }
      } catch (err) {
        if (err instanceof UnauthorizedError) {
          window.location.replace("/login");
          return;
        }
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setLoadError(
          err instanceof Error
            ? err.message
            : "No se pudieron cargar las citas. Intenta nuevamente."
        );
      } finally {
        if (listAbortRef.current === controller) {
          setListLoading(false);
        }
      }
    },
    [tenantSlug, page, pageSize, debouncedQuery, statusFilter, dateFilter, sort]
  );

  const fetchMeta = useCallback(async () => {
    metaAbortRef.current?.abort();
    const controller = new AbortController();
    metaAbortRef.current = controller;

    setMetaLoading(true);
    setLoadError("");
    try {
      const data = await fetchJsonWithRetry<{
        services: Service[];
        availabilityRules: AvailabilityRule[];
        exceptions: AvailabilityException[];
        googleCalendarConnected?: boolean;
        timezone?: string;
      }>(`/api/tenants/${tenantSlug}/appointments?section=meta`, controller.signal);

      if (controller.signal.aborted) return;
      const activeServices = (data.services || []).filter((s) => s.isActive);
      setServices(activeServices);
      setRules(data.availabilityRules || []);
      setExceptions(data.exceptions || []);
      if (data.googleCalendarConnected !== undefined) {
        setGoogleCalendarConnected(Boolean(data.googleCalendarConnected));
      }
      if (data.timezone) {
        setTenantTimezone(data.timezone);
      }
      setApptServiceId((prev) => {
        if (prev && activeServices.some((s) => s.id === prev)) return prev;
        return activeServices[0]?.id || "";
      });
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        window.location.replace("/login");
        return;
      }
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setLoadError(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar los servicios y horarios. Intenta nuevamente."
      );
    } finally {
      if (metaAbortRef.current === controller) {
        setMetaLoading(false);
      }
    }
  }, [tenantSlug]);

  useEffect(() => {
    if (!didMountFiltersRef.current) {
      didMountFiltersRef.current = true;
      return;
    }
    fetchAppointments();
  }, [fetchAppointments]);

  useEffect(() => {
    return () => {
      listAbortRef.current?.abort();
      metaAbortRef.current?.abort();
    };
  }, []);

  function getManualDateWarning(dateVal: string): string | null {
    if (!dateVal) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(dateVal);
    if (!match) return null;
    const [, yStr, mStr, dStr, hhStr, mmStr] = match;
    const y = Number(yStr);
    const m = Number(mStr);
    const d = Number(dStr);
    const selectedLocal = new Date(y, m - 1, d, Number(hhStr), Number(mmStr));
    if (selectedLocal.getTime() <= Date.now()) {
      return "No puedes agendar una cita en una fecha u hora pasada.";
    }
    if (rules.length === 0) return null;
    const dateYmd = `${yStr}-${mStr}-${dStr}`;
    const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay();

    const exception = exceptions.find((ex) => ex.date === dateYmd);
    if (exception?.isBlocked) {
      return exception.reason
        ? `Fecha bloqueada (${exception.reason}).`
        : "Esta fecha está bloqueada y no admite citas.";
    }

    const hasCustomHours = Boolean(
      exception && !exception.isBlocked && exception.customStartTime && exception.customEndTime
    );

    let startStr: string;
    let endStr: string;
    if (hasCustomHours) {
      startStr = exception!.customStartTime!;
      endStr = exception!.customEndTime!;
    } else {
      const rule = rules.find((r) => r.dayOfWeek === dayOfWeek);
      if (!rule || !rule.isActive) {
        return `No hay atención disponible los días ${DAYS[dayOfWeek].toLowerCase()}.`;
      }
      startStr = rule.startTime;
      endStr = rule.endTime;
    }

    const [openH, openM] = startStr.split(":").map(Number);
    const [closeH, closeM] = endStr.split(":").map(Number);
    const openMin = (openH || 0) * 60 + (openM || 0);
    const closeMin = (closeH || 0) * 60 + (closeM || 0);
    const selectedService = services.find((s) => s.id === apptServiceId) || services[0];
    const durationMinutes = selectedService?.durationMinutes ?? 30;
    const startMin = Number(hhStr) * 60 + Number(mmStr);
    const endMin = startMin + durationMinutes;

    if (startMin < openMin || endMin > closeMin) {
      return `Fuera del horario laboral (${startStr} a ${endStr}).`;
    }
    return null;
  }

  const manualDateWarning = getManualDateWarning(apptDate);

  const hasActiveFilters = Boolean(
    searchQuery.trim() || statusFilter !== "ALL" || dateFilter
  );

  function clearAppointmentFilters() {
    setSearchQuery("");
    setDebouncedQuery("");
    setStatusFilter("ALL");
    setDateFilter("");
    setPage(1);
  }

  async function createManualAppt(e: React.FormEvent) {
    e.preventDefault();
    if (submittingManual) return;
    setMsg("");
    setManualFormError("");
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(apptDate)) {
      setMsgTone("danger");
      setMsg("Fecha y hora inválidas.");
      setManualFormError("Fecha y hora inválidas.");
      return;
    }

    const effectiveServiceId = apptServiceId || services[0]?.id || "";
    setSubmittingManual(true);
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/appointments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: effectiveServiceId,
          startsAt: apptDate,
          contactName: apptName,
          contactEmail: apptEmail,
          contactPhone: apptPhone,
        }),
      });
      if (res.status === 401) {
        window.location.replace("/login");
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const errText = data.error || "No se pudo crear la cita";
        setMsgTone("danger");
        setMsg(errText);
        setManualFormError(errText);
      } else {
        setApptName("");
        setApptEmail("");
        setApptPhone("");
        setApptDate("");
        setManualFormError("");
        setMsgTone("success");
        setMsg("Cita creada correctamente");

        // Reset filters and jump to page 1 sorted desc so newly booked future appointments are immediately visible
        setSearchQuery("");
        setDebouncedQuery("");
        setStatusFilter("ALL");
        setDateFilter("");
        setSort("desc");
        setPage(1);

        if (data.appointment) {
          const created = data.appointment as SerializedAppointment;
          setAppointments((prev) => {
            const withoutDup = prev.filter((item) => item.id !== created.id);
            return [created, ...withoutDup].slice(0, pageSize);
          });
          setTotalAppointments((prev) => prev + 1);
          setPagination((prev) => ({
            ...prev,
            page: 1,
            total: prev.total + 1,
            totalPages: Math.max(1, Math.ceil((prev.total + 1) / pageSize)),
            hasMore: prev.total + 1 > pageSize,
          }));
        }

        fetchAppointments({
          page: 1,
          pageSize,
          query: "",
          status: "ALL",
          date: "",
          sort: "desc",
        });
      }
    } finally {
      setSubmittingManual(false);
    }
  }

  async function updateApptStatus(appointmentId: string, actionOrStatus: string) {
    const payload =
      actionOrStatus === "CANCELLED"
        ? { appointmentId, action: "cancel" }
        : { appointmentId, status: actionOrStatus };
    const res = await fetch(`/api/tenants/${tenantSlug}/appointments`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.status === 401) {
      window.location.replace("/login");
      return;
    }
    fetchAppointments();
  }

  async function createService(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/tenants/${tenantSlug}/appointments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "service",
        name: svcName,
        durationMinutes: svcDuration,
        price: svcPrice,
        generateMeetLink: svcGenerateMeet,
      }),
    });
    if (res.status === 401) {
      window.location.replace("/login");
      return;
    }
    setSvcName("");
    setSvcPrice(0);
    setSvcGenerateMeet(false);
    fetchMeta();
  }

  async function toggleServiceMeet(serviceId: string, nextValue: boolean) {
    setServices((prev) =>
      prev.map((s) => (s.id === serviceId ? { ...s, generateMeetLink: nextValue } : s))
    );
    const res = await fetch(`/api/tenants/${tenantSlug}/appointments`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "toggle_service_meet",
        serviceId,
        generateMeetLink: nextValue,
      }),
    });
    if (res.status === 401) {
      window.location.replace("/login");
      return;
    }
    if (!res.ok) {
      fetchMeta();
    }
  }

  function isRuleRangeInvalid(r: AvailabilityRule): boolean {
    return r.isActive && !isValidTimeRange(r.startTime, r.endTime);
  }

  function applyScheduleToDays(
    source: AvailabilityRule,
    targetDays: number[],
    label: string
  ) {
    const targetSet = new Set(targetDays);
    setRules((prev) =>
      prev.map((rule) =>
        targetSet.has(rule.dayOfWeek)
          ? {
              ...rule,
              isActive: source.isActive,
              startTime: source.startTime,
              endTime: source.endTime,
            }
          : rule
      )
    );
    setRulesError("");
    setCopySourceDay(null);
    setCopyNote(
      `Horario de ${DAYS[source.dayOfWeek]} (${source.startTime}–${source.endTime}) copiado a ${label}. Haz clic en "Guardar horarios" para aplicar.`
    );
  }

  async function saveRules() {
    setMsg("");
    setRulesError("");
    const invalidDays = rules.filter(isRuleRangeInvalid);
    if (invalidDays.length > 0) {
      const errText = `La hora de fin debe ser posterior a la hora de inicio (${invalidDays
        .map((d) => DAYS[d.dayOfWeek])
        .join(", ")}).`;
      setMsgTone("danger");
      setMsg(errText);
      setRulesError(errText);
      return;
    }

    const res = await fetch(`/api/tenants/${tenantSlug}/appointments`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ availabilityRules: rules }),
    });
    if (res.status === 401) {
      window.location.replace("/login");
      return;
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const errText = data.error || "No se pudieron guardar los horarios.";
      setMsgTone("danger");
      setMsg(errText);
      setRulesError(errText);
    } else {
      setRulesError("");
      setMsgTone("success");
      setMsg("Horarios semanales guardados.");
      fetchMeta();
    }
  }

  async function submitReschedule(e: React.FormEvent) {
    e.preventDefault();
    if (!rescheduleId || !rescheduleDate) return;
    setMsg("");
    const res = await fetch(`/api/tenants/${tenantSlug}/appointments`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        appointmentId: rescheduleId,
        action: "reschedule",
        newStartsAt: rescheduleDate,
      }),
    });
    if (res.status === 401) {
      window.location.replace("/login");
      return;
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsgTone("danger");
      setMsg(data.error || "No se pudo reprogramar la cita.");
    } else {
      setRescheduleId(null);
      setRescheduleDate("");
      setMsgTone("success");
      setMsg("Cita reprogramada correctamente.");
      fetchAppointments();
    }
  }

  async function addBlockedDate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/tenants/${tenantSlug}/appointments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "exception",
        date: blockDate,
        isBlocked: true,
        reason: blockReason || "Día no laboral",
      }),
    });
    if (res.status === 401) {
      window.location.replace("/login");
      return;
    }
    setBlockDate("");
    setBlockReason("");
    fetchMeta();
  }

  const rangeStart =
    pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
  const rangeEnd = Math.min(pagination.total, pagination.page * pagination.pageSize);

  const headerByTab = {
    appointments: {
      title: "Citas",
      subtitle: "Administra citas agendadas por la IA o manualmente",
    },
    services: {
      title: "Servicios",
      subtitle: "Define los servicios, duraciones y precios que ofrece tu negocio",
    },
    availability: {
      title: "Horarios y bloqueos",
      subtitle: "Configura tu horario de atención y bloqueos de agenda",
    },
  } as const;
  const currentHeader = headerByTab[tab];

  return (
    <div className="space-y-6">
      <PageHeader title={currentHeader.title} subtitle={currentHeader.subtitle} />

      <UnderlineTabs
        tabs={[
          { id: "appointments", label: "Citas", count: totalAppointments },
          { id: "services", label: "Servicios", count: services.length },
          { id: "availability", label: "Horarios y bloqueos" },
        ]}
        activeTab={tab}
        onChange={handleTabChange}
        className="lg:hidden"
      />

      {msg && <CalloutBanner tone={msgTone}>{msg}</CalloutBanner>}

      {loadError && (
        <CalloutBanner
          tone="danger"
          action={
            <button
              type="button"
              onClick={() => {
                fetchAppointments();
                fetchMeta();
              }}
              className={`${btnSecondary} !h-9 !px-3.5 !text-[13px]`}
            >
              <RefreshCw strokeWidth={1.75} className="h-3.5 w-3.5" />
              <span>Reintentar</span>
            </button>
          }
        >
          {loadError}
        </CalloutBanner>
      )}

      {tab === "appointments" && (
        <div className="grid grid-cols-1 gap-8 pt-2 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            {(totalAppointments > 0 || hasActiveFilters) && (
              <div className="flex flex-wrap items-center gap-2.5 pb-1">
                <SearchPillInput
                  value={searchQuery}
                  onChange={(val) => {
                    setSearchQuery(val);
                    setPage(1);
                  }}
                  placeholder="Buscar por nombre, correo, teléfono o servicio"
                  className="w-full min-w-[220px] sm:w-auto sm:flex-1"
                />
                <select
                  aria-label="Filtrar por estado"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-10 min-w-[9rem] flex-1 rounded-xl border border-app-input bg-white px-3 text-[13px] font-medium text-app-ink focus:border-brand-600 focus:outline-none sm:min-w-0 sm:flex-none"
                >
                  {APPOINTMENT_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  aria-label="Filtrar por fecha"
                  value={dateFilter}
                  onChange={(e) => {
                    setDateFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-10 min-w-[9rem] flex-1 rounded-xl border border-app-input bg-white px-3 text-[13px] text-app-ink focus:border-brand-600 focus:outline-none sm:min-w-0 sm:flex-none"
                />
                <select
                  aria-label="Ordenar citas"
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value as AppointmentSort);
                    setPage(1);
                  }}
                  className="h-10 min-w-[9rem] flex-1 rounded-xl border border-app-input bg-white px-3 text-[13px] font-medium text-app-ink focus:border-brand-600 focus:outline-none sm:min-w-0 sm:flex-none"
                >
                  <option value="desc">Futuras y recientes</option>
                  <option value="upcoming">Próximas (desde hoy)</option>
                  <option value="asc">Más antiguas</option>
                </select>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAppointmentFilters}
                    className={`${btnSecondary} !h-10 !px-3.5 !text-[13px]`}
                  >
                    Limpiar filtros
                  </button>
                )}
              </div>
            )}

            {pagination.total > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-app-border bg-app-raised/30 px-4 py-2 text-[13px] text-app-secondary">
                <div className="flex items-center gap-2 tabular-nums">
                  <span>
                    Mostrando <strong className="font-semibold text-app-ink">{rangeStart}–{rangeEnd}</strong>{" "}
                    de <strong className="font-semibold text-app-ink">{pagination.total}</strong>{" "}
                    {hasActiveFilters ? "resultados" : "citas"}
                  </span>
                  {listLoading && (
                    <Loader2
                      aria-label="Actualizando lista"
                      className="h-3.5 w-3.5 animate-spin text-brand-600"
                    />
                  )}
                </div>
                {pagination.totalPages > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={pagination.page <= 1 || listLoading}
                      onClick={() => setPage(Math.max(1, pagination.page - 1))}
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-app-input bg-white px-2.5 text-[12px] font-medium text-app-ink transition-colors hover:bg-app-raised disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft strokeWidth={1.75} className="h-3.5 w-3.5" />
                      <span className="max-[359px]:hidden">Anterior</span>
                    </button>
                    <span className="px-1.5 tabular-nums text-[12px] text-app-muted">
                      Página {pagination.page} de {pagination.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={pagination.page >= pagination.totalPages || listLoading}
                      onClick={() => setPage(Math.min(pagination.totalPages, pagination.page + 1))}
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-app-input bg-white px-2.5 text-[12px] font-medium text-app-ink transition-colors hover:bg-app-raised disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <span className="max-[359px]:hidden">Siguiente</span>
                      <ChevronRight strokeWidth={1.75} className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {listLoading && appointments.length === 0 ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center justify-center gap-2.5 rounded-2xl border border-app-border bg-white p-10 text-[14px] text-app-muted"
              >
                <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
                <span>Cargando citas...</span>
              </div>
            ) : totalAppointments === 0 ? (
              <div className="rounded-2xl border border-app-border bg-white p-10 text-center text-[14px] text-app-muted">
                No hay citas registradas
              </div>
            ) : appointments.length === 0 ? (
              <div className="rounded-2xl border border-app-border bg-white p-10 text-center text-[14px] text-app-muted">
                <p>No se encontraron citas con los filtros seleccionados.</p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearAppointmentFilters}
                      className={`${btnSecondary} !h-9 !px-4 !text-[13px]`}
                    >
                      Limpiar filtros
                    </button>
                  )}
                  {sort === "upcoming" && (
                    <button
                      type="button"
                      onClick={() => {
                        setSort("desc");
                        setPage(1);
                      }}
                      className={`${btnSecondary} !h-9 !px-4 !text-[13px]`}
                    >
                      Ver todas las citas
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className={`space-y-3 transition-opacity ${listLoading ? "opacity-60" : ""}`}>
                  {appointments.map((a) => (
                    <div
                      key={a.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-app-border bg-white p-5 transition-colors hover:bg-app-raised/30"
                    >
                      <div className="min-w-0 [overflow-wrap:anywhere]">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <Calendar strokeWidth={1.6} className="h-4 w-4 text-brand-600" />
                          <span className="text-[15px] font-semibold text-app-ink">
                            {a.service.name}
                          </span>
                          <StatusBadge tone={getAppointmentStatusTone(a.status)}>
                            {formatAppointmentStatus(a.status)}
                          </StatusBadge>
                          {a.googleEventId && <StatusBadge tone="neutral">Google Sync</StatusBadge>}
                          {a.meetUrl && (
                            <a
                              href={a.meetUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-[12px] font-medium text-brand-700 transition-colors hover:bg-brand-100"
                            >
                              <Video strokeWidth={1.75} className="h-3.5 w-3.5" />
                              <span>Google Meet</span>
                            </a>
                          )}
                        </div>
                        <div className="mt-1.5 text-[13px] tabular-nums text-app-secondary">
                          {new Date(a.startsAt).toLocaleString("es-MX", {
                            timeZone: tenantTimezone,
                            dateStyle: "full",
                            timeStyle: "short",
                          })}{" "}
                          · {a.service.durationMinutes} min
                        </div>
                        <div className="mt-1 text-[13px] text-app-muted">
                          {a.contactName || a.contact.name || "Cliente"} ·{" "}
                          {a.contact.email || "Sin correo"} ·{" "}
                          <span className="tabular-nums">{a.contact.phone || "Sin teléfono"}</span>
                        </div>
                      </div>
                      {a.status !== "CANCELLED" && (
                        <div className="flex flex-col items-end gap-2">
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (rescheduleId === a.id) {
                                  setRescheduleId(null);
                                } else {
                                  setRescheduleId(a.id);
                                  setRescheduleDate("");
                                }
                              }}
                              title="Reprogramar cita"
                              aria-label="Reprogramar cita"
                              className="flex h-9 w-9 items-center justify-center rounded-full bg-app-raised text-app-ink transition-colors hover:bg-neutral-200"
                            >
                              <CalendarClock strokeWidth={1.75} className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateApptStatus(a.id, "COMPLETED")}
                              title="Marcar completada"
                              aria-label="Marcar completada"
                              className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-brand-700 transition-colors hover:bg-brand-100"
                            >
                              <Check strokeWidth={1.75} className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateApptStatus(a.id, "CANCELLED")}
                              title="Cancelar cita"
                              aria-label="Cancelar cita"
                              className="flex h-9 w-9 items-center justify-center rounded-full bg-red-50 text-red-700 transition-colors hover:bg-red-100"
                            >
                              <X strokeWidth={1.75} className="h-4 w-4" />
                            </button>
                          </div>
                          {rescheduleId === a.id && (
                            <form
                              onSubmit={submitReschedule}
                              className="flex flex-wrap items-center gap-2 pt-1"
                            >
                              <input
                                type="datetime-local"
                                required
                                value={rescheduleDate}
                                onChange={(e) => setRescheduleDate(e.target.value)}
                                className="h-9 rounded-xl border border-app-input bg-white px-3 text-[13px] text-app-ink focus:border-brand-600 focus:outline-none"
                              />
                              <button
                                type="submit"
                                className={`${btnPrimary} !h-9 !px-3.5 !text-[13px]`}
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setRescheduleId(null)}
                                className={`${btnSecondary} !h-9 !px-3 !text-[13px]`}
                              >
                                Cerrar
                              </button>
                            </form>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="rounded-2xl border border-app-border bg-white px-5 py-3">
                  <TablePagination
                    totalItems={pagination.total}
                    page={pagination.page}
                    pageSize={pageSize}
                    pageSizeOptions={[20, 50, 100]}
                    onPageChange={setPage}
                    onPageSizeChange={(next) => {
                      setPageSize(next);
                      setPage(1);
                    }}
                  />
                </div>
              </>
            )}
          </div>

          {/* Manual booking form */}
          <form
            onSubmit={createManualAppt}
            className="h-fit space-y-4 rounded-2xl border border-app-border bg-white p-6"
          >
            <h2 className="text-[16px] font-semibold text-app-ink">Agendar cita manual</h2>
            <div>
              <label htmlFor="manual-appt-service" className={labelClass}>
                Servicio
              </label>
              <select
                id="manual-appt-service"
                value={apptServiceId}
                onChange={(e) => {
                  setApptServiceId(e.target.value);
                  setManualFormError("");
                }}
                className={inputClass}
              >
                {services.length === 0 ? (
                  <option value="" disabled>
                    Sin servicios activos
                  </option>
                ) : (
                  services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.durationMinutes} min)
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label htmlFor="manual-appt-date" className={labelClass}>
                Fecha y hora
              </label>
              <input
                id="manual-appt-date"
                type="datetime-local"
                required
                value={apptDate}
                onChange={(e) => {
                  setApptDate(e.target.value);
                  setManualFormError("");
                }}
                className={inputClass}
              />
              {manualDateWarning && (
                <p className="mt-1.5 text-[12px] font-medium text-amber-700">
                  {manualDateWarning}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="manual-appt-name" className={labelClass}>
                Nombre del cliente
              </label>
              <input
                id="manual-appt-name"
                type="text"
                required
                placeholder="Ej. María López"
                value={apptName}
                onChange={(e) => setApptName(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="manual-appt-email" className={labelClass}>
                Correo electrónico
              </label>
              <input
                id="manual-appt-email"
                type="email"
                placeholder="cliente@correo.mx"
                value={apptEmail}
                onChange={(e) => setApptEmail(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="manual-appt-phone" className={labelClass}>
                Teléfono
              </label>
              <input
                id="manual-appt-phone"
                type="tel"
                placeholder="+52 55 1234 5678"
                value={apptPhone}
                onChange={(e) => {
                  setApptPhone(e.target.value);
                  setManualFormError("");
                }}
                className={inputClass}
              />
            </div>
            {manualFormError && (
              <div
                role="alert"
                className="rounded-xl bg-[#fef2f2] px-3.5 py-2.5 text-[13px] text-red-900"
              >
                {manualFormError}
              </div>
            )}
            <button
              type="submit"
              disabled={submittingManual || services.length === 0}
              className={`${btnPrimary} w-full`}
            >
              {submittingManual ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus strokeWidth={1.75} className="h-4 w-4" />
              )}
              <span>{submittingManual ? "Guardando..." : "Guardar cita"}</span>
            </button>
          </form>
        </div>
      )}

      {tab === "services" && (
        <div className="grid grid-cols-1 gap-8 pt-2 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            {metaLoading && services.length === 0 ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center justify-center gap-2.5 rounded-2xl border border-app-border bg-white p-10 text-[14px] text-app-muted"
              >
                <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
                <span>Cargando servicios...</span>
              </div>
            ) : services.length === 0 ? (
              <div className="rounded-2xl border border-app-border bg-white p-10 text-center text-[14px] text-app-muted">
                No hay servicios configurados aún
              </div>
            ) : (
              services.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-app-border bg-white px-5 py-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[15px] font-semibold text-app-ink">{s.name}</span>
                      {s.generateMeetLink && (
                        <StatusBadge tone="active">
                          <Video strokeWidth={1.75} className="mr-1 inline h-3 w-3" />
                          Google Meet
                        </StatusBadge>
                      )}
                    </div>
                    <div className="mt-0.5 text-[13px] tabular-nums text-app-secondary">
                      {s.durationMinutes} min ·{" "}
                      {s.priceCents > 0
                        ? `$${(s.priceCents / 100).toLocaleString("es-MX")} ${s.currency}`
                        : "Gratis / A cotizar"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleServiceMeet(s.id, !s.generateMeetLink)}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium transition-colors ${
                        s.generateMeetLink
                          ? "border-brand-200 bg-brand-50 text-brand-800 hover:bg-brand-100"
                          : "border-app-input bg-white text-app-secondary hover:bg-app-raised"
                      }`}
                      title="Activar o desactivar enlace automático de Google Meet"
                    >
                      <Video strokeWidth={1.75} className="h-3.5 w-3.5" />
                      <span>{s.generateMeetLink ? "Meet activo" : "Agregar Meet"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await fetch(
                          `/api/tenants/${tenantSlug}/appointments?kind=service&id=${s.id}`,
                          { method: "DELETE" }
                        );
                        if (res.status === 401) {
                          window.location.replace("/login");
                          return;
                        }
                        fetchMeta();
                      }}
                      aria-label="Eliminar servicio"
                      className="flex h-9 w-9 items-center justify-center rounded-full text-app-muted transition-colors hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 strokeWidth={1.6} className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={createService}
            className="h-fit space-y-4 rounded-2xl border border-app-border bg-white p-6"
          >
            <h2 className="text-[16px] font-semibold text-app-ink">Nuevo servicio</h2>
            <div>
              <label htmlFor="service-name" className={labelClass}>
                Nombre del servicio
              </label>
              <input
                id="service-name"
                type="text"
                required
                placeholder="Ej. Limpieza dental"
                value={svcName}
                onChange={(e) => setSvcName(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="service-duration" className={labelClass}>
                  Duración (min)
                </label>
                <input
                  id="service-duration"
                  type="number"
                  min={10}
                  step={5}
                  value={svcDuration}
                  onChange={(e) => setSvcDuration(Number(e.target.value))}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="service-price" className={labelClass}>
                  Precio (MXN)
                </label>
                <input
                  id="service-price"
                  type="number"
                  min={0}
                  value={svcPrice}
                  onChange={(e) => setSvcPrice(Number(e.target.value))}
                  className={inputClass}
                />
              </div>
            </div>
            <div className="rounded-xl border border-app-border bg-app-raised/40 p-3.5">
              <label className="flex cursor-pointer items-start gap-2.5 text-[13px] font-medium text-app-ink">
                <input
                  type="checkbox"
                  checked={svcGenerateMeet}
                  onChange={(e) => setSvcGenerateMeet(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-app-input text-brand-600 focus:ring-brand-600"
                />
                <span>
                  Generar enlace de Google Meet automáticamente
                  <span className="mt-0.5 block text-[12px] font-normal text-app-muted">
                    {googleCalendarConnected
                      ? "Se creará el Meet en Google Calendar, se agregará a la descripción y se enviará al cliente."
                      : "Requiere conectar Google Calendar en Canales para generar el enlace."}
                  </span>
                </span>
              </label>
            </div>
            <button type="submit" className={`${btnPrimary} w-full`}>
              <Plus strokeWidth={1.75} className="h-4 w-4" />
              <span>Agregar servicio</span>
            </button>
          </form>
        </div>
      )}

      {tab === "availability" && (
        <div className="grid grid-cols-1 gap-8 pt-2 lg:grid-cols-2">
          <div className="rounded-2xl border border-app-border bg-white p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-[16px] font-semibold text-app-ink">
                <Clock strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
                <span>Horario semanal</span>
              </h2>
              {rules.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const monday = rules.find((r) => r.dayOfWeek === 1) ?? rules[0];
                      if (monday) applyScheduleToDays(monday, WEEKDAY_NUMS, "Lunes a Viernes");
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-app-input bg-white px-3 text-[12px] font-medium text-app-ink transition-colors hover:bg-app-raised"
                  >
                    <Copy strokeWidth={1.75} className="h-3.5 w-3.5 text-brand-600" />
                    <span>Copiar Lunes a Lun–Vie</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const monday = rules.find((r) => r.dayOfWeek === 1) ?? rules[0];
                      if (monday) applyScheduleToDays(monday, WEEK_DISPLAY_ORDER, "toda la semana");
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-app-input bg-white px-3 text-[12px] font-medium text-app-secondary transition-colors hover:bg-app-raised hover:text-app-ink"
                  >
                    <span>A toda la semana</span>
                  </button>
                </div>
              )}
            </div>
            {copyNote && (
              <div className="mb-4 rounded-xl border border-brand-200 bg-brand-50/70 px-3.5 py-2 text-[12px] text-brand-900">
                {copyNote}
              </div>
            )}
            <div className="space-y-3">
              {metaLoading && rules.length === 0 ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-center gap-2 py-4 text-[14px] text-app-muted"
                >
                  <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
                  <span>Cargando horarios...</span>
                </div>
              ) : (
                [...rules]
                  .sort(
                    (a, b) =>
                      WEEK_DISPLAY_ORDER.indexOf(a.dayOfWeek) -
                      WEEK_DISPLAY_ORDER.indexOf(b.dayOfWeek)
                  )
                  .map((r) => {
                  const idx = rules.findIndex((item) => item.dayOfWeek === r.dayOfWeek);
                  const invalidRange = isRuleRangeInvalid(r);
                  const timeBorderClass = invalidRange
                    ? "border-red-500 focus:border-red-600 focus:outline-none"
                    : "border-app-input";
                  const isCopyOpen = copySourceDay === r.dayOfWeek;
                  return (
                    <div
                      key={r.dayOfWeek}
                      className={`space-y-2 rounded-xl border p-2.5 transition-colors ${
                        r.dayOfWeek === 6 && "mt-3"
                      } ${
                        r.isActive
                          ? "border-app-border/70 bg-white"
                          : "border-transparent bg-app-raised/40"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2.5 text-[14px]">
                        <input
                          id={`rule-active-${r.dayOfWeek}`}
                          type="checkbox"
                          checked={r.isActive}
                          onChange={(e) => {
                            const next = [...rules];
                            next[idx] = { ...r, isActive: e.target.checked };
                            setRules(next);
                            setRulesError("");
                            setCopyNote("");
                          }}
                          className="h-4 w-4 rounded border-app-input accent-brand-600"
                        />
                        <label
                          htmlFor={`rule-active-${r.dayOfWeek}`}
                          className="w-22 min-w-[5.5rem] flex-1 cursor-pointer sm:flex-none font-medium text-app-ink"
                        >
                          {DAYS[r.dayOfWeek]}
                        </label>
                        <input
                          type="time"
                          aria-label={`Hora de inicio ${DAYS[r.dayOfWeek]}`}
                          aria-invalid={invalidRange || undefined}
                          value={r.startTime}
                          disabled={!r.isActive}
                          onChange={(e) => {
                            const next = [...rules];
                            next[idx] = { ...r, startTime: e.target.value };
                            setRules(next);
                            setRulesError("");
                            setCopyNote("");
                          }}
                          className={`order-3 h-10 min-w-0 flex-1 rounded-xl border sm:order-none sm:h-9 sm:flex-none ${timeBorderClass} bg-white px-2 text-[13px] tabular-nums text-app-ink disabled:opacity-40 sm:px-2.5`}
                        />
                        <span className="order-3 text-[13px] text-app-muted sm:order-none">a</span>
                        <input
                          type="time"
                          aria-label={`Hora de fin ${DAYS[r.dayOfWeek]}`}
                          aria-invalid={invalidRange || undefined}
                          value={r.endTime}
                          disabled={!r.isActive}
                          onChange={(e) => {
                            const next = [...rules];
                            next[idx] = { ...r, endTime: e.target.value };
                            setRules(next);
                            setRulesError("");
                            setCopyNote("");
                          }}
                          className={`order-3 h-10 min-w-0 flex-1 rounded-xl border sm:order-none sm:h-9 sm:flex-none ${timeBorderClass} bg-white px-2 text-[13px] tabular-nums text-app-ink disabled:opacity-40 sm:px-2.5`}
                        />
                        {r.isActive ? (
                          <button
                            type="button"
                            onClick={() =>
                              setCopySourceDay(isCopyOpen ? null : r.dayOfWeek)
                            }
                            title={`Copiar horario de ${DAYS[r.dayOfWeek]} a otros días`}
                            className={`order-1 ml-auto inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-[12px] sm:order-none font-medium transition-colors ${
                              isCopyOpen
                                ? "border-brand-600 bg-brand-50 text-brand-800"
                                : "border-app-input bg-white text-app-secondary hover:bg-app-raised hover:text-app-ink"
                            }`}
                          >
                            <Copy strokeWidth={1.75} className="h-3 w-3" />
                            <span>Copiar</span>
                          </button>
                        ) : (
                          <span className="order-1 ml-auto text-[12px] text-app-muted sm:order-none">Cerrado</span>
                        )}
                        <span aria-hidden="true" className="order-2 -mt-2.5 h-0 basis-full sm:hidden" />
                      </div>
                      {isCopyOpen && (
                        <div className="flex flex-wrap items-center gap-1.5 border-t border-app-divider pt-2 pl-6 text-[12px]">
                          <span className="mr-1 text-app-muted">Copiar a:</span>
                          <button
                            type="button"
                            onClick={() =>
                              applyScheduleToDays(r, WEEKDAY_NUMS, "Lunes a Viernes")
                            }
                            className="rounded-full border border-app-input bg-white px-2.5 py-0.5 font-medium text-app-ink hover:bg-brand-50 hover:border-brand-300"
                          >
                            Lun–Vie
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              applyScheduleToDays(r, WEEKEND_NUMS, "fin de semana")
                            }
                            className="rounded-full border border-app-input bg-white px-2.5 py-0.5 font-medium text-app-ink hover:bg-brand-50 hover:border-brand-300"
                          >
                            Sáb–Dom
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              applyScheduleToDays(r, WEEK_DISPLAY_ORDER, "todos los días")
                            }
                            className="rounded-full border border-app-input bg-white px-2.5 py-0.5 font-medium text-app-ink hover:bg-brand-50 hover:border-brand-300"
                          >
                            Todos
                          </button>
                          {WEEK_DISPLAY_ORDER.filter((d) => d !== r.dayOfWeek).map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => applyScheduleToDays(r, [d], DAYS[d])}
                              className="rounded-full border border-app-border bg-app-raised/60 px-2 py-0.5 text-app-secondary hover:bg-brand-50 hover:text-brand-800"
                            >
                              {DAYS[d].slice(0, 3)}
                            </button>
                          ))}
                        </div>
                      )}
                      {invalidRange && (
                        <p role="alert" className="pl-7 text-[12px] font-medium text-red-700">
                          {DAYS[r.dayOfWeek]}: la hora de fin debe ser posterior a la hora de
                          inicio.
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            {rulesError && (
              <div
                role="alert"
                className="mt-4 rounded-xl bg-[#fef2f2] px-3.5 py-2.5 text-[13px] text-red-900"
              >
                {rulesError}
              </div>
            )}
            <button type="button" onClick={saveRules} className={`${btnPrimary} mt-6`}>
              Guardar horarios
            </button>
          </div>

          <div className="rounded-2xl border border-app-border bg-white p-6">
            <h2 className="mb-5 flex items-center gap-2 text-[16px] font-semibold text-app-ink">
              <Ban strokeWidth={1.75} className="h-4 w-4 text-red-600" />
              <span>Días bloqueados y festivos</span>
            </h2>
            <form onSubmit={addBlockedDate} className="mb-5 flex flex-wrap gap-2.5">
              <input
                type="date"
                aria-label="Fecha a bloquear"
                required
                value={blockDate}
                onChange={(e) => setBlockDate(e.target.value)}
                className="h-10 rounded-xl border border-app-input bg-white px-3 text-[14px] text-app-ink focus:border-brand-600 focus:outline-none"
              />
              <input
                type="text"
                aria-label="Motivo del bloqueo"
                placeholder="Motivo (ej. Festivo)"
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                className="h-10 flex-1 rounded-xl border border-app-input bg-white px-3.5 text-[14px] text-app-ink focus:border-brand-600 focus:outline-none"
              />
              <button type="submit" className={btnPrimary}>
                Bloquear
              </button>
            </form>
            <div className="space-y-2.5">
              {metaLoading && exceptions.length === 0 ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-center gap-2 py-2 text-[14px] text-app-muted"
                >
                  <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
                  <span>Cargando bloqueos...</span>
                </div>
              ) : exceptions.length === 0 ? (
                <p className="text-[14px] text-app-muted">Sin días bloqueados.</p>
              ) : (
                exceptions.map((ex) => (
                  <div
                    key={ex.id}
                    className="flex items-center justify-between rounded-xl border border-app-border bg-app-raised/40 px-4 py-2.5 text-[14px]"
                  >
                    <span>
                      <span className="font-medium tabular-nums text-app-ink">{ex.date}</span> —{" "}
                      <span className="text-app-secondary">{ex.reason || "Bloqueado"}</span>
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await fetch(
                          `/api/tenants/${tenantSlug}/appointments?kind=exception&id=${ex.id}`,
                          { method: "DELETE" }
                        );
                        if (res.status === 401) {
                          window.location.replace("/login");
                          return;
                        }
                        fetchMeta();
                      }}
                      aria-label="Eliminar bloqueo"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-app-muted transition-colors hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 strokeWidth={1.6} className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
