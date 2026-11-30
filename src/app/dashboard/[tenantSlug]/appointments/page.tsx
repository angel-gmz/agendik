"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Calendar, Clock, Plus, Trash2, Check, X, Ban } from "lucide-react";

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
  const [tab, setTab] = useState<"appointments" | "services" | "availability">("appointments");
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
    await fetch(`/api/tenants/${tenantSlug}/appointments`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ availabilityRules: rules }),
    });
    setMsg("Horarios semanales guardados.");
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-[-0.015em] text-app-ink">
            Citas y horarios
          </h1>
          <p className="mt-1 text-sm text-app-secondary">
            Administra citas agendadas por la IA o manualmente, servicios y disponibilidad
          </p>
        </div>
        <div className="flex gap-1.5">
          {[
            { id: "appointments", label: "Citas" },
            { id: "services", label: "Servicios" },
            { id: "availability", label: "Horarios y bloqueos" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors duration-150 ease-unslop ${
                tab === t.id
                  ? "bg-brand-600 text-white"
                  : "border border-app-border bg-app-card text-app-secondary hover:bg-app-raised hover:text-app-ink"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900">
          {msg}
        </div>
      )}

      {tab === "appointments" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            {appointments.length === 0 ? (
              <div className="rounded-xl border border-app-border bg-app-card p-8 text-center text-sm text-app-muted">
                No hay citas registradas
              </div>
            ) : (
              appointments.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-app-border bg-app-card p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Calendar strokeWidth={1.5} className="h-4 w-4 text-app-muted" />
                      <span className="text-sm font-medium text-app-ink">{a.service.name}</span>
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[11px] ${
                          a.status === "CONFIRMED"
                            ? "bg-emerald-50 text-emerald-800"
                            : a.status === "CANCELLED"
                            ? "bg-red-50 text-red-700"
                            : "bg-app-raised text-app-secondary"
                        }`}
                      >
                        {a.status}
                      </span>
                      {a.googleEventId && (
                        <span className="rounded-md border border-app-border bg-app-bg px-2 py-0.5 font-mono text-[11px] text-app-secondary">
                          Google Sync
                        </span>
                      )}
                    </div>
                    <div className="mt-1 font-mono text-xs tabular-nums text-app-secondary">
                      {new Date(a.startsAt).toLocaleString("es-MX", {
                        dateStyle: "full",
                        timeStyle: "short",
                      })}{" "}
                      · {a.service.durationMinutes} min
                    </div>
                    <div className="mt-0.5 text-xs text-app-muted">
                      {a.contact.name || "Cliente"} · {a.contact.email || "Sin correo"} ·{" "}
                      <span className="font-mono">{a.contact.phone || "Sin teléfono"}</span>
                    </div>
                  </div>
                  {a.status !== "CANCELLED" && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateApptStatus(a.id, "COMPLETED")}
                        title="Marcar completada"
                        aria-label="Marcar completada"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 transition-colors duration-150 ease-unslop hover:bg-emerald-100"
                      >
                        <Check strokeWidth={1.5} className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateApptStatus(a.id, "CANCELLED")}
                        title="Cancelar cita"
                        aria-label="Cancelar cita"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 transition-colors duration-150 ease-unslop hover:bg-red-100"
                      >
                        <X strokeWidth={1.5} className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Manual booking form */}
          <form
            onSubmit={createManualAppt}
            className="h-fit space-y-3 rounded-xl border border-app-border bg-app-card p-5"
          >
            <h2 className="text-base font-medium text-app-ink">Agendar cita manual</h2>
            <div>
              <label className="mb-1 block text-xs font-medium text-app-secondary">Servicio</label>
              <select
                value={apptServiceId}
                onChange={(e) => setApptServiceId(e.target.value)}
                className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.durationMinutes} min)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-app-secondary">
                Fecha y hora
              </label>
              <input
                type="datetime-local"
                required
                value={apptDate}
                onChange={(e) => setApptDate(e.target.value)}
                className="h-9 w-full rounded-lg border border-app-border bg-white px-3 font-mono text-sm text-app-ink focus:border-brand-600 focus:outline-none"
              />
            </div>
            <input
              type="text"
              required
              placeholder="Nombre del cliente"
              value={apptName}
              onChange={(e) => setApptName(e.target.value)}
              className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            />
            <input
              type="email"
              placeholder="Correo electrónico"
              value={apptEmail}
              onChange={(e) => setApptEmail(e.target.value)}
              className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            />
            <input
              type="text"
              placeholder="Teléfono"
              value={apptPhone}
              onChange={(e) => setApptPhone(e.target.value)}
              className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            />
            <button
              type="submit"
              className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-brand-600 text-sm font-medium text-white transition-colors duration-150 ease-unslop hover:bg-brand-700"
            >
              <Plus strokeWidth={1.5} className="h-4 w-4" />
              <span>Guardar cita</span>
            </button>
          </form>
        </div>
      )}

      {tab === "services" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            {services.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-xl border border-app-border bg-app-card p-4"
              >
                <div>
                  <div className="text-sm font-medium text-app-ink">{s.name}</div>
                  <div className="mt-0.5 font-mono text-xs tabular-nums text-app-muted">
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
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-app-muted transition-colors duration-150 ease-unslop hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 strokeWidth={1.5} className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={createService}
            className="h-fit space-y-3 rounded-xl border border-app-border bg-app-card p-5"
          >
            <h2 className="text-base font-medium text-app-ink">Nuevo servicio</h2>
            <input
              type="text"
              required
              placeholder="Ej. Limpieza dental"
              value={svcName}
              onChange={(e) => setSvcName(e.target.value)}
              className="h-9 w-full rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink focus:border-brand-600 focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs text-app-secondary">Duración (min)</label>
                <input
                  type="number"
                  min={10}
                  step={5}
                  value={svcDuration}
                  onChange={(e) => setSvcDuration(Number(e.target.value))}
                  className="h-9 w-full rounded-lg border border-app-border bg-white px-3 font-mono text-sm text-app-ink focus:border-brand-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-app-secondary">Precio (MXN)</label>
                <input
                  type="number"
                  min={0}
                  value={svcPrice}
                  onChange={(e) => setSvcPrice(Number(e.target.value))}
                  className="h-9 w-full rounded-lg border border-app-border bg-white px-3 font-mono text-sm text-app-ink focus:border-brand-600 focus:outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              className="h-9 w-full rounded-lg bg-brand-600 text-sm font-medium text-white transition-colors duration-150 ease-unslop hover:bg-brand-700"
            >
              Agregar servicio
            </button>
          </form>
        </div>
      )}

      {tab === "availability" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-app-border bg-app-card p-5">
            <h2 className="mb-4 flex items-center gap-2 text-base font-medium text-app-ink">
              <Clock strokeWidth={1.5} className="h-4 w-4 text-app-muted" />
              <span>Horario semanal</span>
            </h2>
            <div className="space-y-2.5">
              {rules.map((r, idx) => (
                <div key={r.dayOfWeek} className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={r.isActive}
                    onChange={(e) => {
                      const next = [...rules];
                      next[idx] = { ...r, isActive: e.target.checked };
                      setRules(next);
                    }}
                    className="h-4 w-4 rounded border-app-border accent-brand-600"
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
                    className="h-8 rounded-lg border border-app-border bg-white px-2 font-mono text-xs text-app-ink disabled:opacity-40"
                  />
                  <span className="text-xs text-app-muted">a</span>
                  <input
                    type="time"
                    value={r.endTime}
                    disabled={!r.isActive}
                    onChange={(e) => {
                      const next = [...rules];
                      next[idx] = { ...r, endTime: e.target.value };
                      setRules(next);
                    }}
                    className="h-8 rounded-lg border border-app-border bg-white px-2 font-mono text-xs text-app-ink disabled:opacity-40"
                  />
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={saveRules}
              className="mt-5 h-9 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white transition-colors duration-150 ease-unslop hover:bg-brand-700"
            >
              Guardar horarios
            </button>
          </div>

          <div className="rounded-xl border border-app-border bg-app-card p-5">
            <h2 className="mb-4 flex items-center gap-2 text-base font-medium text-app-ink">
              <Ban strokeWidth={1.5} className="h-4 w-4 text-red-600" />
              <span>Días bloqueados y festivos</span>
            </h2>
            <form onSubmit={addBlockedDate} className="mb-4 flex flex-wrap gap-2">
              <input
                type="date"
                required
                value={blockDate}
                onChange={(e) => setBlockDate(e.target.value)}
                className="h-9 rounded-lg border border-app-border bg-white px-3 font-mono text-sm text-app-ink"
              />
              <input
                type="text"
                placeholder="Motivo (ej. Festivo)"
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                className="h-9 flex-1 rounded-lg border border-app-border bg-white px-3 text-sm text-app-ink"
              />
              <button
                type="submit"
                className="h-9 rounded-lg bg-neutral-900 px-3 text-xs font-medium text-white transition-colors duration-150 ease-unslop hover:bg-neutral-800"
              >
                Bloquear
              </button>
            </form>
            <div className="space-y-2">
              {exceptions.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between rounded-lg border border-app-border bg-app-bg px-3 py-2 text-sm"
                >
                  <span>
                    <span className="font-mono font-medium text-app-ink">{ex.date}</span> —{" "}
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
                    className="text-app-muted transition-colors duration-150 ease-unslop hover:text-red-600"
                  >
                    <Trash2 strokeWidth={1.5} className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
