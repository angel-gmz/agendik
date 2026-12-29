"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bell,
  Calendar,
  CalendarCheck,
  Check,
  FileText,
  Globe,
  Headphones,
  Home,
  MessageSquare,
  Pause,
  Play,
  Send,
  UserCheck,
  Users,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/* 1. HERO COLLAGE VISUAL (Brevo Warm-Green dual-rail inbox + loop card)      */
/* -------------------------------------------------------------------------- */
const LOOP_STEPS = [
  { label: "Consulta precios", detail: "Valoración · $600 MXN" },
  { label: "Revisa Google Calendar", detail: "Libre mañana 10:00 y 11:30" },
  { label: "Cita confirmada", detail: "Laura Méndez · 10:00" },
];

export function HeroCollageVisual() {
  const [step, setStep] = useState(3); // Starts finished (all 3 visible)
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    let timer: ReturnType<typeof setTimeout>;
    if (step === 3) {
      timer = setTimeout(() => setStep(1), 2000);
    } else {
      timer = setTimeout(() => setStep((s) => s + 1), 750);
    }
    return () => clearTimeout(timer);
  }, [step, paused]);

  return (
    <div
      className="relative h-[300px] w-full overflow-hidden rounded-2xl border border-brand-200/70 sm:h-[420px] lg:h-[600px]"
      style={{
        background:
          "radial-gradient(120% 90% at 80% 10%, #d8eee1 0%, #ecf7f0 50%, #f6fbf8 100%)",
      }}
      onMouseEnter={() => {
        if (!paused) setStep(1);
      }}
    >
      {/* Main Atendik Brevo-style Inbox Window */}
      <div className="absolute left-4 top-4 w-[calc(100%-16px+24px)] overflow-hidden rounded-2xl border border-app-border bg-white shadow-[0_18px_48px_rgba(27,27,27,0.08)] sm:left-10 sm:top-10 sm:w-[calc(100%-40px+28px)] lg:left-14 lg:top-14 lg:w-[calc(100%-56px+28px)]">
        <div className="flex">
          {/* Mini Left Icon Rail (mirrors DashboardShell) */}
          <div className="hidden w-9 shrink-0 flex-col items-center gap-2 border-r border-app-railBorder bg-app-rail py-3 sm:flex">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-[9px] font-semibold text-white">
              A
            </span>
            <div className="mt-1 flex flex-col items-center gap-1.5 text-app-secondary">
              <span className="flex h-6 w-6 items-center justify-center rounded-md">
                <Home strokeWidth={1.7} className="h-3.5 w-3.5" />
              </span>
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-100 text-brand-700">
                <MessageSquare strokeWidth={1.7} className="h-3.5 w-3.5" />
              </span>
              <span className="flex h-6 w-6 items-center justify-center rounded-md">
                <Calendar strokeWidth={1.7} className="h-3.5 w-3.5" />
              </span>
              <span className="flex h-6 w-6 items-center justify-center rounded-md">
                <Users strokeWidth={1.7} className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            {/* Window Top Chrome */}
            <div className="flex items-center justify-between gap-2 border-b border-app-divider bg-white px-3 py-3 pr-9 sm:px-4 sm:pr-12">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-[10px] font-semibold text-white sm:hidden">
                  CS
                </span>
                <span className="truncate text-[13px] font-semibold text-app-ink">
                  Clínica Dental Sonrisa<span className="hidden sm:inline"> · Inbox</span>
                </span>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-brand-100 px-2.5 py-0.5 text-[11px] font-medium text-brand-700">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-600" />
                IA activa
              </span>
            </div>

            {/* Window Body */}
            <div className="grid sm:grid-cols-12">
              <div className="hidden border-r border-app-divider bg-white p-2.5 sm:col-span-4 sm:block">
                <div className="space-y-1">
                  {[
                    {
                      name: "Laura Méndez",
                      ch: "WA",
                      active: true,
                      preview: "A las 10:00 por favor",
                    },
                    {
                      name: "Carlos Vega",
                      ch: "IG",
                      active: false,
                      preview: "¿Aceptan tarjeta?",
                    },
                    {
                      name: "Sofía Ruiz",
                      ch: "Web",
                      active: false,
                      preview: "Reprogramar cita",
                    },
                  ].map((row) => (
                    <div
                      key={row.name}
                      className={`rounded-xl px-2.5 py-2 text-left transition-colors ${
                        row.active ? "bg-brand-50/70" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[12px] font-semibold text-app-ink">
                          {row.name}
                        </span>
                        <span className="rounded-full bg-app-raised px-1.5 py-0.5 text-[10px] font-medium text-app-secondary">
                          {row.ch}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-app-secondary">
                        {row.preview}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3 bg-[#fafbfc] p-4 pr-12 sm:col-span-8">
                <div className="flex justify-end">
                  <div className="max-w-[88%] rounded-2xl rounded-tr-sm bg-brand-600 px-3.5 py-2.5 text-[12px] leading-relaxed text-white">
                    Hola, ¿cuánto cuesta la consulta de valoración y tienen espacio mañana en la
                    mañana?
                  </div>
                </div>
                <div className="flex justify-start">
                  <div className="max-w-[92%] rounded-2xl rounded-tl-sm border border-app-border bg-white px-3.5 py-2.5 text-[12px] leading-relaxed text-app-ink">
                    La valoración cuesta{" "}
                    <span className="font-semibold tabular-nums">$600 MXN</span> (30 min). Mañana
                    tengo espacio a las <span className="font-semibold tabular-nums">10:00</span> y{" "}
                    <span className="font-semibold tabular-nums">11:30</span>. ¿Cuál horario
                    prefieres?
                  </div>
                </div>
                <div className="flex justify-end">
                  <div className="max-w-[80%] rounded-2xl rounded-tr-sm bg-brand-600 px-3.5 py-2.5 text-[12px] leading-relaxed text-white">
                    A las 10:00 por favor, a nombre de Laura Méndez.
                  </div>
                </div>
                <div className="rounded-xl bg-brand-50 px-3.5 py-2.5 text-[12px] text-brand-800">
                  <span className="font-semibold text-brand-900">Google Calendar actualizado</span>{" "}
                  · Consulta de Valoración · Mañana 10:00
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Floating result card (lower-left, hidden on phone) */}
      <div className="absolute bottom-7 left-7 hidden w-[300px] rounded-2xl border border-app-border bg-white p-4 shadow-[0_14px_34px_rgba(27,27,27,0.12)] sm:block">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-app-ink">
            <CalendarCheck strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
            <span>Agenda automática</span>
          </div>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Reanudar secuencia" : "Pausar secuencia"}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-app-input bg-white text-app-secondary transition-colors duration-150 hover:bg-app-raised hover:text-app-ink"
          >
            {paused ? (
              <Play strokeWidth={1.75} className="h-3 w-3" />
            ) : (
              <Pause strokeWidth={1.75} className="h-3 w-3" />
            )}
          </button>
        </div>

        <div className="mt-3 space-y-2">
          {LOOP_STEPS.map((item, idx) => {
            const visible = idx < step;
            return (
              <div
                key={item.label}
                className={`flex items-start gap-2.5 rounded-xl px-2.5 py-2 transition-[opacity,transform] duration-300 ${
                  visible ? "translate-y-0 opacity-100" : "translate-y-1 opacity-25"
                } ${idx === 2 && visible ? "bg-brand-50" : "bg-app-raised/70"}`}
              >
                <span
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                    visible ? "bg-brand-600 text-white" : "bg-black/10 text-transparent"
                  }`}
                >
                  <Check strokeWidth={2} className="h-2.5 w-2.5" />
                </span>
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-app-ink">{item.label}</div>
                  <div className="text-[11px] tabular-nums text-app-secondary">{item.detail}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. APP-FRAME SECTION (Full-width real product UI: Inbox + Human Handoff)   */
/* -------------------------------------------------------------------------- */
const THREADS = [
  {
    id: "laura",
    name: "Laura Méndez",
    channel: "WhatsApp",
    status: "Cita confirmada",
    time: "22:35",
    service: "Consulta de valoración · $600 MXN",
    slot: "Mañana · 10:00 – 10:30",
    messages: [
      {
        from: "patient",
        text: "Hola, ¿tienen espacio mañana para valoración dental y cuánto cuesta?",
        time: "22:34",
      },
      {
        from: "ai",
        text: "Hola Laura. La consulta de valoración cuesta $600 MXN (30 min). Mañana tengo disponible a las 10:00 y 11:30. ¿Cuál horario te aparto?",
        time: "22:34",
      },
      {
        from: "patient",
        text: "A las 10:00 por favor.",
        time: "22:35",
      },
      {
        from: "ai",
        text: "Listo. Quedó confirmada tu cita mañana a las 10:00 en Google Calendar. Te enviaremos recordatorio 24 horas antes.",
        time: "22:35",
      },
    ],
  },
  {
    id: "diego",
    name: "Diego Morales",
    channel: "Instagram DM",
    status: "Requiere humano",
    time: "21:18",
    service: "Urgencia / Dolor molar",
    slot: "Escalado a recepción",
    messages: [
      {
        from: "patient",
        text: "Hola, tengo inflamación fuerte desde ayer y fiebre leve, ¿me pueden recetar antibiótico?",
        time: "21:17",
      },
      {
        from: "ai",
        text: "No puedo recetar medicamentos ni dar diagnósticos médicos. Si tienes fiebre o inflamación intensa te recomiendo acudir a urgencias. Ya notifiqué a recepción para darte prioridad en agenda.",
        time: "21:18",
      },
    ],
  },
  {
    id: "valeria",
    name: "Valeria Castro",
    channel: "Web Chat",
    status: "IA activa",
    time: "19:42",
    service: "Limpieza facial profunda · $950 MXN",
    slot: "Jueves · 16:00 – 16:50",
    messages: [
      {
        from: "patient",
        text: "¿Cuánto dura la limpieza facial profunda y aceptan pago con tarjeta?",
        time: "19:41",
      },
      {
        from: "ai",
        text: "Dura 50 minutos, cuesta $950 MXN y aceptamos tarjeta de crédito, débito y transferencia. ¿Quieres que revise disponibilidad para esta semana?",
        time: "19:42",
      },
    ],
  },
];

export function AppFrameShowcase() {
  const [activeId, setActiveId] = useState(THREADS[0].id);
  const [humanMode, setHumanMode] = useState(false);
  const active = THREADS.find((t) => t.id === activeId) || THREADS[0];

  return (
    <div className="overflow-hidden rounded-2xl border border-app-border bg-white shadow-[0_12px_40px_rgba(27,27,27,0.06)]">
      {/* Top application bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-app-divider bg-white px-5 py-3.5">
        <div className="flex items-center gap-3">
          <span className="font-mono text-[12px] font-medium text-app-ink">
            atendik.app/dashboard/clinica-sonrisa/inbox
          </span>
          <span className="hidden items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-0.5 text-[12px] font-medium text-brand-700 sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-600" />
            Google Calendar sincronizado
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setHumanMode((v) => !v)}
            className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-[13px] font-medium transition-colors duration-150 active:scale-[0.98] ${
              humanMode
                ? "bg-app-ink text-white hover:bg-app-inkHover"
                : "border border-app-input bg-white text-app-ink hover:bg-app-raised"
            }`}
          >
            {humanMode ? (
              <>
                <Headphones strokeWidth={1.75} className="h-4 w-4" />
                <span>Control humano activo</span>
              </>
            ) : (
              <>
                <UserCheck strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
                <span>Tomar control humano</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Split window */}
      <div className="grid lg:grid-cols-12">
        {/* Conversation List */}
        <div className="divide-y divide-app-divider border-b border-app-divider bg-white lg:col-span-4 lg:border-b-0 lg:border-r">
          {THREADS.map((t) => {
            const selected = t.id === active.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveId(t.id);
                  setHumanMode(t.status === "Requiere humano");
                }}
                className={`block w-full px-5 py-4 text-left transition-colors duration-150 ${
                  selected ? "bg-brand-50/70" : "hover:bg-app-raised/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-semibold text-app-ink">{t.name}</span>
                  <span className="text-[12px] tabular-nums text-app-muted">{t.time}</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2 text-[12px]">
                  <span className="text-app-secondary">{t.channel}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      t.status === "Requiere humano"
                        ? "bg-amber-100/80 text-amber-900"
                        : t.status === "Cita confirmada"
                        ? "bg-brand-100 text-brand-700"
                        : "bg-brand-50 text-brand-700"
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Open thread */}
        <div className="flex flex-col lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-app-divider bg-white px-6 py-4">
            <div>
              <div className="text-[15px] font-semibold text-app-ink">{active.name}</div>
              <div className="mt-0.5 text-[13px] text-app-secondary">{active.service}</div>
            </div>
            <span className="rounded-full bg-app-raised px-3 py-1 text-[12px] font-medium tabular-nums text-app-ink">
              {active.slot}
            </span>
          </div>

          <div className="flex-1 space-y-3.5 bg-[#fafbfc] p-4 sm:p-6">
            {active.messages.map((m, i) => (
              <div
                key={i}
                className={`flex ${m.from === "patient" ? "justify-start" : "justify-end"}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-[14px] leading-relaxed ${
                    m.from === "patient"
                      ? "border border-app-border bg-white text-app-ink"
                      : "bg-brand-600 text-white"
                  }`}
                >
                  <p>{m.text}</p>
                  <div
                    className={`mt-1.5 text-right text-[11px] tabular-nums ${
                      m.from === "patient" ? "text-app-muted" : "text-brand-100"
                    }`}
                  >
                    {m.time} · {m.from === "patient" ? active.channel : "Atendik IA"}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-app-divider bg-white px-6 py-3.5 text-[13px] text-app-secondary">
            <span>
              {humanMode
                ? "IA pausada para este paciente. Tu respuesta sale directo por " + active.channel
                : "La IA responde automáticamente usando tus precios, PDFs y horarios reales"}
            </span>
            <span className="rounded-full bg-app-raised px-2.5 py-0.5 text-[12px] font-medium text-app-ink">
              {humanMode ? "Modo recepción" : "Modo autónomo"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. MOMENT 1: PINNED-CHAPTERS (3 steps on left + crossfading frame right)   */
/* -------------------------------------------------------------------------- */
const CHAPTERS = [
  {
    num: "01",
    title: "Carga tus servicios, precios y PDFs",
    body: "Elige la plantilla de clínica dental, consultorio médico o spa. Sube tu lista de precios, políticas de cancelación o preguntas frecuentes sin programar.",
    tag: "Base de conocimiento",
  },
  {
    num: "02",
    title: "Pruébalo en el simulador integrado",
    body: "Conversa como paciente real antes de publicarlo. Verifica cómo responde precios, escala síntomas urgentes y valida horarios libres.",
    tag: "Simulador en vivo",
  },
  {
    num: "03",
    title: "Conecta WhatsApp y Google Calendar",
    body: "Vincula WhatsApp Business, Instagram DM, Messenger y el chat de tu sitio web. Cada cita se guarda directo en tu calendario sin empalmes.",
    tag: "Operación 24/7",
  },
];

export function PinnedChaptersSection() {
  const [active, setActive] = useState(0);

  return (
    <div className="grid items-start gap-10 lg:grid-cols-12">
      {/* Left: 3 interactive chapters */}
      <div className="divide-y divide-app-divider lg:col-span-5">
        {CHAPTERS.map((ch, idx) => {
          const isOpen = active === idx;
          return (
            <button
              key={ch.num}
              type="button"
              onClick={() => setActive(idx)}
              className="block w-full py-6 text-left transition-colors duration-150 first:pt-0"
            >
              <div className="flex items-center justify-between gap-3">
                <span
                  className={`text-[12px] font-semibold tabular-nums ${
                    isOpen ? "text-brand-700" : "text-app-muted"
                  }`}
                >
                  {ch.num} · {ch.tag}
                </span>
                <span
                  className={`h-2.5 w-2.5 rounded-full transition-colors ${
                    isOpen ? "bg-brand-600" : "bg-app-border"
                  }`}
                />
              </div>
              <h3 className="mt-2 text-[20px] font-semibold tracking-[-0.02em] text-app-ink">
                {ch.title}
              </h3>
              <p
                className={`mt-2 text-[14px] leading-relaxed transition-opacity duration-200 ${
                  isOpen ? "text-app-secondary opacity-100" : "text-app-muted opacity-80"
                }`}
              >
                {ch.body}
              </p>
            </button>
          );
        })}
      </div>

      {/* Right: Crossfading real UI frame */}
      <div className="rounded-2xl border border-brand-200/60 bg-[#f4f9f6] p-6 lg:sticky lg:top-28 lg:col-span-7 lg:p-8">
        {active === 0 && (
          <div className="space-y-3 rounded-2xl border border-app-border bg-white p-5">
            <div className="flex items-center justify-between border-b border-app-divider pb-3">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-app-ink">
                <FileText strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
                <span>Documentos indexados</span>
              </div>
              <span className="rounded-full bg-app-raised px-2.5 py-0.5 text-[12px] font-medium tabular-nums text-app-secondary">
                3 / 50
              </span>
            </div>
            {[
              { name: "Lista-de-precios-2026.pdf", meta: "14 fragmentos · Listo" },
              { name: "Politicas-cancelacion-y-pagos.txt", meta: "6 fragmentos · Listo" },
              { name: "Protocolo-escalamiento-urgencias.md", meta: "4 fragmentos · Listo" },
            ].map((doc) => (
              <div
                key={doc.name}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-app-border bg-white px-4 py-3"
              >
                <span className="text-[14px] font-medium text-app-ink">{doc.name}</span>
                <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-[12px] font-medium text-brand-700">
                  {doc.meta}
                </span>
              </div>
            ))}
          </div>
        )}

        {active === 1 && (
          <div className="space-y-3.5 rounded-2xl border border-app-border bg-white p-5">
            <div className="flex items-center justify-between border-b border-app-divider pb-3">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-app-ink">
                <Send strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
                <span>Simulador de recepción</span>
              </div>
              <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[12px] font-medium text-brand-700">
                Prueba interna
              </span>
            </div>
            <div className="space-y-3 text-[14px]">
              <div className="rounded-2xl border border-app-border bg-[#fafbfc] px-4 py-3 text-app-ink">
                <span className="mb-1 block text-[11px] font-medium text-app-muted">
                  Paciente prueba
                </span>
                ¿Hacen factura fiscal y tienen espacio el sábado?
              </div>
              <div className="rounded-2xl bg-brand-600 px-4 py-3 text-white">
                <span className="mb-1 block text-[11px] font-medium text-brand-100">
                  Atendik IA
                </span>
                Sí emitimos factura CFDI al momento del pago. Este sábado tenemos espacio a las
                09:30 y 12:00. ¿Te aparto alguno?
              </div>
            </div>
          </div>
        )}

        {active === 2 && (
          <div className="space-y-3.5 rounded-2xl border border-app-border bg-white p-5">
            <div className="flex items-center justify-between border-b border-app-divider pb-3">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-app-ink">
                <CalendarCheck strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
                <span>Canales y calendario conectados</span>
              </div>
              <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-[12px] font-medium text-brand-700">
                En línea
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                { name: "WhatsApp Business", status: "Conectado · +52 55" },
                { name: "Google Calendar", status: "Sincronización bidireccional" },
                { name: "Instagram DM", status: "Activo · @clinicasonrisa" },
                { name: "Widget Web", status: "Instalado en tu sitio" },
              ].map((ch) => (
                <div
                  key={ch.name}
                  className="rounded-xl border border-app-border bg-app-raised/40 p-3.5"
                >
                  <div className="text-[14px] font-semibold text-app-ink">{ch.name}</div>
                  <div className="mt-1 text-[12px] text-app-secondary">{ch.status}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. OMNICHANNEL HUB & LANES DIAGRAM (Warm dark band)                        */
/* -------------------------------------------------------------------------- */
export function OmnichannelDiagram() {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 sm:p-8">
      <div className="grid items-center gap-6 lg:grid-cols-11">
        {/* Left: 4 Input channels */}
        <div className="space-y-2.5 lg:col-span-3">
          {[
            { name: "WhatsApp Business", icon: MessageSquare },
            { name: "Instagram DM", icon: MessageSquare },
            { name: "Messenger", icon: MessageSquare },
            { name: "Chat en tu sitio web", icon: Globe },
          ].map((item) => (
            <div
              key={item.name}
              className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-[13px] font-medium text-white"
            >
              <item.icon strokeWidth={1.7} className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{item.name}</span>
            </div>
          ))}
        </div>

        {/* Connector left -> center */}
        <div className="hidden lg:col-span-1 lg:flex lg:justify-center">
          <svg viewBox="0 0 60 120" className="h-28 w-full" aria-hidden="true">
            <path
              d="M0 15 C30 15, 30 60, 60 60"
              fill="none"
              stroke="#34d399"
              strokeWidth="1.5"
              className="ts-pulse-line"
            />
            <path
              d="M0 45 C30 45, 30 60, 60 60"
              fill="none"
              stroke="#34d399"
              strokeWidth="1.5"
              className="ts-pulse-line"
            />
            <path
              d="M0 75 C30 75, 30 60, 60 60"
              fill="none"
              stroke="#34d399"
              strokeWidth="1.5"
              className="ts-pulse-line"
            />
            <path
              d="M0 105 C30 105, 30 60, 60 60"
              fill="none"
              stroke="#34d399"
              strokeWidth="1.5"
              className="ts-pulse-line"
            />
          </svg>
        </div>

        {/* Center: Main Processor */}
        <div className="rounded-2xl border border-brand-500/40 bg-brand-600/20 p-6 text-center lg:col-span-3">
          <div className="text-[12px] font-medium text-emerald-300">Motor Atendik</div>
          <div className="mt-1 text-[18px] font-semibold text-white">Recepcionista IA</div>
          <p className="mt-2 text-[13px] leading-relaxed text-neutral-300">
            Lee tus precios, PDFs y reglas médicas. Valida horarios reales antes de confirmar.
          </p>
        </div>

        {/* Connector center -> right */}
        <div className="hidden lg:col-span-1 lg:flex lg:justify-center">
          <svg viewBox="0 0 60 120" className="h-28 w-full" aria-hidden="true">
            <path
              d="M0 60 C30 60, 30 22, 60 22"
              fill="none"
              stroke="#34d399"
              strokeWidth="1.5"
              className="ts-pulse-line"
            />
            <path
              d="M0 60 L60 60"
              fill="none"
              stroke="#6ee7b7"
              strokeWidth="1.5"
              className="ts-pulse-line"
            />
            <path
              d="M0 60 C30 60, 30 98, 60 98"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="1.5"
              className="ts-pulse-line"
            />
          </svg>
        </div>

        {/* Right: 3 Output lanes */}
        <div className="space-y-2.5 lg:col-span-3">
          {[
            { name: "Google Calendar", sub: "Agenda, reprograma y cancela", icon: CalendarCheck },
            { name: "Inbox compartido", sub: "Tu recepción entra en 1 clic", icon: UserCheck },
            { name: "Alertas y recordatorios", sub: "Urgencias y citas próximas", icon: Bell },
          ].map((out) => (
            <div
              key={out.name}
              className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3"
            >
              <out.icon strokeWidth={1.7} className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <div className="text-[13px] font-semibold text-white">{out.name}</div>
                <div className="text-[12px] text-neutral-400">{out.sub}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. MOMENT 2: COUNTER-ROLLS (Odometer proof figures on real brief facts)    */
/* -------------------------------------------------------------------------- */
const PROOF_FIGURES = [
  { target: 24, suffix: "/7", label: "Atención continua en WhatsApp, redes y web" },
  { target: 14, suffix: " días", label: "Prueba gratis con acceso completo sin tarjeta" },
  { target: 4, suffix: " canales", label: "WhatsApp, Instagram, Messenger y widget web" },
  { target: 499, prefix: "$", suffix: " MXN", label: "Planes mensuales en pesos con Stripe" },
];

export function CounterRollStrip() {
  const ref = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(1);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let animated = false;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !animated) {
          animated = true;
          const start = performance.now();
          const duration = 700;
          const tick = (now: number) => {
            const t = Math.min(1, (now - start) / duration);
            const eased = 1 - Math.pow(1 - t, 3);
            setProgress(eased);
            if (t < 1) requestAnimationFrame(tick);
          };
          setProgress(0.2);
          requestAnimationFrame(tick);
        }
      },
      { threshold: 0.35 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className="grid gap-6 border-b border-app-divider pb-12 sm:grid-cols-2 lg:grid-cols-4"
    >
      {PROOF_FIGURES.map((fig) => {
        const val = Math.round(fig.target * progress);
        return (
          <div key={fig.label}>
            <div className="text-3xl font-semibold tabular-nums tracking-[-0.03em] text-app-ink sm:text-4xl">
              {fig.prefix || ""}
              {val.toLocaleString("es-MX")}
              {fig.suffix}
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-app-secondary">{fig.label}</p>
          </div>
        );
      })}
    </div>
  );
}
