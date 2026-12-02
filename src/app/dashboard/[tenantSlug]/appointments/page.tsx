"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Ban, Calendar, CalendarClock, Check, Clock, Plus, Trash2, X } from "lucide-react";
import {
  CalloutBanner,
  PageHeader,
  StatusBadge,
  UnderlineTabs,
  btnPrimary,
  btnSecondary,
  inputClass,
  labelClass,
} from "@/components/ui/brevo";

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
  reason: string | null;
}

interface Appointment {
  id: string;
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
  const [msg, setMsg] = useState("");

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
    const res = await fetch(`/api/tenants/${tenantSlug}/appointments`);
    if (res.ok) {
      const data = await res.json();
      setAppointments(data.appointments || []);
      setServices((data.services || []).filter((s: Service) => s.isActive));
      setRules(data.availabilityRules || []);
      setExceptions(data.exceptions || []);
      if (!apptServiceId && data.services?.length > 0) {
        setApptServiceId(data.services[0].id);
      }
    }
  }, [tenantSlug, apptServiceId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function createManualAppt(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch(`/api/tenants/${tenantSlug}/appointments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceId: apptServiceId,
        startsAt: new Date(apptDate).toISOString(),
        contactName: apptName,
        contactEmail: apptEmail,
        contactPhone: apptPhone,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "No se pudo crear la cita");
    } else {
      setApptName("");
      setApptEmail("");
      setApptPhone("");
      setApptDate("");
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

  async function saveRules() {
    setMsg("");
    const res = await fetch(`/api/tenants/${tenantSlug}/appointments`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ availabilityRules: rules }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg(data.error || "No se pudieron guardar los horarios.");
    } else {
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
        newStartsAt: new Date(rescheduleDate).toISOString(),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg(data.error || "No se pudo reprogramar la cita.");
    } else {
      setRescheduleId(null);
      setRescheduleDate("");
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
          { id: "appointments", label: "Citas", count: appointments.length },
          { id: "services", label: "Servicios", count: services.length },
          { id: "availability", label: "Horarios y bloqueos" },
        ]}
        activeTab={tab}
        onChange={handleTabChange}
      />

      {msg && <CalloutBanner tone="info">{msg}</CalloutBanner>}

      {tab === "appointments" && (
        <div className="grid gap-8 pt-2 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            {appointments.length === 0 ? (
              <div className="rounded-2xl border border-app-border bg-white p-10 text-center text-[14px] text-app-muted">
                No hay citas registradas
              </div>
            ) : (
              appointments.map((a) => (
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
                      <StatusBadge
                        tone={
                          a.status === "CONFIRMED" || a.status === "COMPLETED"
                            ? "active"
                            : a.status === "CANCELLED"
                            ? "danger"
                            : "neutral"
                        }
                      >
                        {a.status}
                      </StatusBadge>
                      {a.googleEventId && <StatusBadge tone="neutral">Google Sync</StatusBadge>}
                    </div>
                    <div className="mt-1.5 text-[13px] tabular-nums text-app-secondary">
                      {new Date(a.startsAt).toLocaleString("es-MX", {
                        dateStyle: "full",
                        timeStyle: "short",
                      })}{" "}
                      · {a.service.durationMinutes} min
                    </div>
                    <div className="mt-1 text-[13px] text-app-muted">
                      {a.contact.name || "Cliente"} · {a.contact.email || "Sin correo"} ·{" "}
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
              ))
            )}
          </div>

          {/* Manual booking form */}
          <form
            onSubmit={createManualAppt}
            className="h-fit space-y-4 rounded-2xl border border-app-border bg-white p-6"
          >
            <h2 className="text-[16px] font-semibold text-app-ink">Agendar cita manual</h2>
            <div>
              <label className={labelClass}>Servicio</label>
              <select
                value={apptServiceId}
                onChange={(e) => setApptServiceId(e.target.value)}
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
              <label className={labelClass}>Fecha y hora</label>
              <input
                type="datetime-local"
                required
                value={apptDate}
                onChange={(e) => setApptDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Nombre del cliente</label>
              <input
                type="text"
                required
                placeholder="Ej. María López"
                value={apptName}
                onChange={(e) => setApptName(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Correo electrónico</label>
              <input
                type="email"
                placeholder="cliente@correo.mx"
                value={apptEmail}
                onChange={(e) => setApptEmail(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Teléfono</label>
              <input
                type="text"
                placeholder="+52 55 1234 5678"
                value={apptPhone}
                onChange={(e) => setApptPhone(e.target.value)}
                className={inputClass}
              />
            </div>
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
            {services.length === 0 ? (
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
              <label className={labelClass}>Nombre del servicio</label>
              <input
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
                <label className={labelClass}>Duración (min)</label>
                <input
                  type="number"
                  min={10}
                  step={5}
                  value={svcDuration}
                  onChange={(e) => setSvcDuration(Number(e.target.value))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Precio (MXN)</label>
                <input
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
              {rules.map((r, idx) => (
                <div key={r.dayOfWeek} className="flex flex-wrap items-center gap-3 text-[14px]">
                  <input
                    type="checkbox"
                    checked={r.isActive}
                    onChange={(e) => {
                      const next = [...rules];
                      next[idx] = { ...r, isActive: e.target.checked };
                      setRules(next);
                    }}
                    className="h-4 w-4 rounded border-app-input accent-brand-600"
                  />
                  <span className="w-24 font-medium text-app-ink">{DAYS[r.dayOfWeek]}</span>
                  <input
                    type="time"
                    value={r.startTime}
                    disabled={!r.isActive}
                    onChange={(e) => {
                      const next = [...rules];
                      next[idx] = { ...r, startTime: e.target.value };
                      setRules(next);
                    }}
                    className="h-9 rounded-xl border border-app-input bg-white px-3 text-[13px] tabular-nums text-app-ink disabled:opacity-40"
                  />
                  <span className="text-[13px] text-app-muted">a</span>
                  <input
                    type="time"
                    value={r.endTime}
                    disabled={!r.isActive}
                    onChange={(e) => {
                      const next = [...rules];
                      next[idx] = { ...r, endTime: e.target.value };
                      setRules(next);
                    }}
                    className="h-9 rounded-xl border border-app-input bg-white px-3 text-[13px] tabular-nums text-app-ink disabled:opacity-40"
                  />
                </div>
              ))}
            </div>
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
                required
                value={blockDate}
                onChange={(e) => setBlockDate(e.target.value)}
                className="h-10 rounded-xl border border-app-input bg-white px-3 text-[14px] text-app-ink focus:border-brand-600 focus:outline-none"
              />
              <input
                type="text"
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
              {exceptions.length === 0 ? (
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
