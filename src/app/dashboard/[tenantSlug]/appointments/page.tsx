"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Ban, Calendar, CalendarClock, Check, Clock, Loader2, Plus, Trash2, X } from "lucide-react";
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
  filterAppointments,
  formatAppointmentStatus,
  getAppointmentStatusTone,
} from "@/lib/appointment-status";
import { isValidTimeRange } from "@/lib/validation";

const DAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

interface Service {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  priceCents: number;
  currency: string;
  isActive: boolean;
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

interface Appointment {
  id: string;
  contactName?: string | null;
  startsAt: string;
  endsAt: string;
  status: string;
  notes: string | null;
  googleEventId: string | null;
  contact: { name: string | null; email: string | null; phone: string | null };
  service: { name: string; durationMinutes: number };
}

export default function AppointmentsPage() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const resolvedTab: "appointments" | "services" | "availability" =
    tabParam === "services" || tabParam === "availability" ? tabParam : "appointments";
  const [tab, setTab] = useState<"appointments" | "services" | "availability">(resolvedTab);

  useEffect(() => {
    setTab(resolvedTab);
  }, [resolvedTab]);

  function handleTabChange(nextTab: "appointments" | "services" | "availability") {
    setTab(nextTab);
    router.replace(`/dashboard/${tenantSlug}/appointments?tab=${nextTab}`, { scroll: false });
  }
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [rules, setRules] = useState<AvailabilityRule[]>([]);
  const [exceptions, setExceptions] = useState<AvailabilityException[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [msgTone, setMsgTone] = useState<"info" | "success" | "danger">("info");
  const [tenantTimezone, setTenantTimezone] = useState<string | undefined>(undefined);
  const [manualFormError, setManualFormError] = useState("");
  const [rulesError, setRulesError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // New Service form
  const [svcName, setSvcName] = useState("");
  const [svcDuration, setSvcDuration] = useState(30);
  const [svcPrice, setSvcPrice] = useState(0);

  // New Manual Appointment form
  const [apptServiceId, setApptServiceId] = useState("");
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

  const loadData = useCallback(async () => {
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/appointments`);
      if (res.status === 401) {
        window.location.replace("/login");
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setAppointments(data.appointments || []);
        const activeServices = (data.services || []).filter((s: Service) => s.isActive);
        setServices(activeServices);
        setRules(data.availabilityRules || []);
        setExceptions(data.exceptions || []);
        setTenantTimezone(data.timezone || undefined);
        if (activeServices.length > 0) {
          setApptServiceId((prev) => prev || activeServices[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [tenantSlug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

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

  const filteredAppointments = filterAppointments(appointments, {
    query: searchQuery,
    status: statusFilter,
    date: dateFilter,
    timeZone: tenantTimezone,
  });
  const hasActiveFilters = Boolean(
    searchQuery.trim() || statusFilter !== "ALL" || dateFilter
  );
  const totalPages = Math.max(1, Math.ceil(filteredAppointments.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedAppointments = filteredAppointments.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  function clearAppointmentFilters() {
    setSearchQuery("");
    setStatusFilter("ALL");
    setDateFilter("");
    setPage(1);
  }

  async function createManualAppt(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setManualFormError("");
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(apptDate)) {
      setMsgTone("danger");
      setMsg("Fecha y hora inválidas.");
      setManualFormError("Fecha y hora inválidas.");
      return;
    }
    const res = await fetch(`/api/tenants/${tenantSlug}/appointments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceId: apptServiceId,
        startsAt: apptDate,
        contactName: apptName,
        contactEmail: apptEmail,
        contactPhone: apptPhone,
      }),
    });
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
      loadData();
    }
  }

  async function updateApptStatus(appointmentId: string, actionOrStatus: string) {
    const payload =
      actionOrStatus === "CANCELLED"
        ? { appointmentId, action: "cancel" }
        : { appointmentId, status: actionOrStatus };
    await fetch(`/api/tenants/${tenantSlug}/appointments`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    loadData();
  }

  async function createService(e: React.FormEvent) {
    e.preventDefault();
    await fetch(`/api/tenants/${tenantSlug}/appointments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "service",
        name: svcName,
        durationMinutes: svcDuration,
        price: svcPrice,
      }),
    });
    setSvcName("");
    setSvcPrice(0);
    loadData();
  }

  function isRuleRangeInvalid(r: AvailabilityRule): boolean {
    return r.isActive && !isValidTimeRange(r.startTime, r.endTime);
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
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsgTone("danger");
      setMsg(data.error || "No se pudo reprogramar la cita.");
    } else {
      setRescheduleId(null);
      setRescheduleDate("");
      setMsgTone("success");
      setMsg("Cita reprogramada correctamente.");
      loadData();
    }
  }

  async function addBlockedDate(e: React.FormEvent) {
    e.preventDefault();
    await fetch(`/api/tenants/${tenantSlug}/appointments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "exception",
        date: blockDate,
        isBlocked: true,
        reason: blockReason || "Día no laboral",
      }),
    });
    setBlockDate("");
    setBlockReason("");
    loadData();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Citas y horarios"
        subtitle="Administra citas agendadas por la IA o manualmente, servicios y disponibilidad"
      />

      <UnderlineTabs
        tabs={[
          { id: "appointments", label: "Citas", count: loading ? undefined : appointments.length },
          { id: "services", label: "Servicios", count: loading ? undefined : services.length },
          { id: "availability", label: "Horarios y bloqueos" },
        ]}
        activeTab={tab}
        onChange={handleTabChange}
      />

      {msg && <CalloutBanner tone={msgTone}>{msg}</CalloutBanner>}

      {tab === "appointments" && (
        <div className="grid gap-8 pt-2 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            {!loading && appointments.length > 0 && (
              <div className="flex flex-wrap items-center gap-2.5 pb-1">
                <SearchPillInput
                  value={searchQuery}
                  onChange={(val) => {
                    setSearchQuery(val);
                    setPage(1);
                  }}
                  placeholder="Buscar por nombre, correo, teléfono o servicio"
                  className="min-w-[220px] flex-1"
                />
                <select
                  aria-label="Filtrar por estado"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-10 rounded-xl border border-app-input bg-white px-3 text-[13px] font-medium text-app-ink focus:border-brand-600 focus:outline-none"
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
                  className="h-10 rounded-xl border border-app-input bg-white px-3 text-[13px] text-app-ink focus:border-brand-600 focus:outline-none"
                />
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

            {loading ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center justify-center gap-2.5 rounded-2xl border border-app-border bg-white p-10 text-[14px] text-app-muted"
              >
                <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
                <span>Cargando citas...</span>
              </div>
            ) : appointments.length === 0 ? (
              <div className="rounded-2xl border border-app-border bg-white p-10 text-center text-[14px] text-app-muted">
                No hay citas registradas
              </div>
            ) : filteredAppointments.length === 0 ? (
              <div className="rounded-2xl border border-app-border bg-white p-10 text-center text-[14px] text-app-muted">
                <p>No se encontraron citas con los filtros seleccionados.</p>
                <button
                  type="button"
                  onClick={clearAppointmentFilters}
                  className={`${btnSecondary} mt-4 !h-9 !px-4 !text-[13px]`}
                >
                  Limpiar filtros
                </button>
              </div>
            ) : (
              <>
                {paginatedAppointments.map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-app-border bg-white p-5 transition-colors hover:bg-app-raised/30"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Calendar strokeWidth={1.6} className="h-4 w-4 text-brand-600" />
                        <span className="text-[15px] font-semibold text-app-ink">
                          {a.service.name}
                        </span>
                        <StatusBadge tone={getAppointmentStatusTone(a.status)}>
                          {formatAppointmentStatus(a.status)}
                        </StatusBadge>
                        {a.googleEventId && <StatusBadge tone="neutral">Google Sync</StatusBadge>}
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
                        {a.contactName || a.contact.name || "Cliente"} · {a.contact.email || "Sin correo"} ·{" "}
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
                          <form onSubmit={submitReschedule} className="flex flex-wrap items-center gap-2 pt-1">
                            <input
                              type="datetime-local"
                              required
                              value={rescheduleDate}
                              onChange={(e) => setRescheduleDate(e.target.value)}
                              className="h-9 rounded-xl border border-app-input bg-white px-3 text-[13px] text-app-ink focus:border-brand-600 focus:outline-none"
                            />
                            <button type="submit" className={`${btnPrimary} !h-9 !px-3.5 !text-[13px]`}>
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
                <div className="rounded-2xl border border-app-border bg-white px-5 py-3">
                  <TablePagination
                    totalItems={filteredAppointments.length}
                    page={safePage}
                    pageSize={pageSize}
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
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.durationMinutes} min)
                  </option>
                ))}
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
            <button type="submit" className={`${btnPrimary} w-full`}>
              <Plus strokeWidth={1.75} className="h-4 w-4" />
              <span>Guardar cita</span>
            </button>
          </form>
        </div>
      )}

      {tab === "services" && (
        <div className="grid gap-8 pt-2 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            {loading ? (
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
                  className="flex items-center justify-between rounded-2xl border border-app-border bg-white px-5 py-4"
                >
                  <div>
                    <div className="text-[15px] font-semibold text-app-ink">{s.name}</div>
                    <div className="mt-0.5 text-[13px] tabular-nums text-app-secondary">
                      {s.durationMinutes} min ·{" "}
                      {s.priceCents > 0
                        ? `$${(s.priceCents / 100).toLocaleString("es-MX")} ${s.currency}`
                        : "Gratis / A cotizar"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(
                        `/api/tenants/${tenantSlug}/appointments?kind=service&id=${s.id}`,
                        { method: "DELETE" }
                      );
                      loadData();
                    }}
                    aria-label="Eliminar servicio"
                    className="flex h-9 w-9 items-center justify-center rounded-full text-app-muted transition-colors hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 strokeWidth={1.6} className="h-4 w-4" />
                  </button>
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
            <button type="submit" className={`${btnPrimary} w-full`}>
              <Plus strokeWidth={1.75} className="h-4 w-4" />
              <span>Agregar servicio</span>
            </button>
          </form>
        </div>
      )}

      {tab === "availability" && (
        <div className="grid gap-8 pt-2 lg:grid-cols-2">
          <div className="rounded-2xl border border-app-border bg-white p-6">
            <h2 className="mb-5 flex items-center gap-2 text-[16px] font-semibold text-app-ink">
              <Clock strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
              <span>Horario semanal</span>
            </h2>
            <div className="space-y-3">
              {loading ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-center gap-2 py-4 text-[14px] text-app-muted"
                >
                  <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
                  <span>Cargando horarios...</span>
                </div>
              ) : (
                rules.map((r, idx) => {
                  const invalidRange = isRuleRangeInvalid(r);
                  const timeBorderClass = invalidRange
                    ? "border-red-500 focus:border-red-600 focus:outline-none"
                    : "border-app-input";
                  return (
                    <div key={r.dayOfWeek} className="space-y-1">
                      <div className="flex flex-wrap items-center gap-3 text-[14px]">
                        <input
                          id={`rule-active-${r.dayOfWeek}`}
                          type="checkbox"
                          checked={r.isActive}
                          onChange={(e) => {
                            const next = [...rules];
                            next[idx] = { ...r, isActive: e.target.checked };
                            setRules(next);
                            setRulesError("");
                          }}
                          className="h-4 w-4 rounded border-app-input accent-brand-600"
                        />
                        <label
                          htmlFor={`rule-active-${r.dayOfWeek}`}
                          className="w-24 cursor-pointer font-medium text-app-ink"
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
                          }}
                          className={`h-9 rounded-xl border ${timeBorderClass} bg-white px-3 text-[13px] tabular-nums text-app-ink disabled:opacity-40`}
                        />
                        <span className="text-[13px] text-app-muted">a</span>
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
                          }}
                          className={`h-9 rounded-xl border ${timeBorderClass} bg-white px-3 text-[13px] tabular-nums text-app-ink disabled:opacity-40`}
                        />
                      </div>
                      {invalidRange && (
                        <p role="alert" className="pl-7 text-[12px] font-medium text-red-700">
                          {DAYS[r.dayOfWeek]}: la hora de fin debe ser posterior a la hora de inicio.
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
              {loading ? (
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
                        await fetch(
                          `/api/tenants/${tenantSlug}/appointments?kind=exception&id=${ex.id}`,
                          { method: "DELETE" }
                        );
                        loadData();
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
