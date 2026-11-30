"use client";

import { useEffect, useRef, useState } from "react";
import {
  CalendarCheck,
  Check,
  FileText,
  Headphones,
  MessageSquare,
  Pause,
  Play,
  UserCheck,
  Send,
  Globe,
  Bell,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/* 1. HERO COLLAGE VISUAL (Dealt hero: collage on lit sky ground + loop card) */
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
      className="relative h-[300px] w-full overflow-hidden rounded-2xl border border-black/[0.08] sm:h-[420px] lg:h-[600px]"
      style={{
        background:
          "radial-gradient(120% 90% at 80% 10%, #d8e8fb 0%, #eaf2fc 48%, #f3f7fc 100%)",
      }}
      onMouseEnter={() => {
        if (!paused) setStep(1);
      }}
    >
      {/* Main Atendik Inbox Window — inset 48-64px from top/left, clipped cleanly at right & bottom */}
      <div className="absolute left-4 top-4 w-[calc(100%-16px+24px)] overflow-hidden rounded-xl border border-black/[0.1] bg-white shadow-[0_18px_48px_rgba(17,17,17,0.08)] sm:left-10 sm:top-10 sm:w-[calc(100%-40px+28px)] lg:left-14 lg:top-14 lg:w-[calc(100%-56px+28px)]">
        {/* Window Top Chrome */}
        <div className="flex items-center justify-between border-b border-black/[0.08] bg-[#fafafa] px-4 py-3 pr-12">
          <div className="flex items-center gap-2.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#1a4be0] font-mono-ts text-[11px] font-medium text-white">
              CS
            </span>
            <span className="text-xs font-medium text-[#111111]">
              Clínica Dental Sonrisa · Inbox
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2 py-0.5 font-mono-ts text-[11px] text-emerald-800">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            IA activa
          </span>
        </div>

        {/* Window Body: Sidebar hidden on mobile, visible on sm+ */}
        <div className="grid sm:grid-cols-12">
          <div className="hidden border-r border-black/[0.07] bg-[#fafafa] p-3 sm:col-span-4 sm:block">
            <div className="space-y-1.5">
              {[
                { name: "Laura Méndez", ch: "WA", active: true, preview: "A las 10:00 por favor" },
                { name: "Carlos Vega", ch: "IG", active: false, preview: "¿Aceptan tarjeta?" },
                { name: "Sofía Ruiz", ch: "Web", active: false, preview: "Reprogramar cita" },
              ].map((row) => (
                <div
                  key={row.name}
                  className={`rounded-lg px-2.5 py-2 text-left ${
                    row.active ? "bg-white ring-1 ring-black/[0.08]" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium text-[#111111]">{row.name}</span>
                    <span className="font-mono-ts text-[10px] text-[#555555]">{row.ch}</span>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-[#555555]">{row.preview}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3 p-4 pr-12 sm:col-span-8">
            <div className="flex justify-end">
              <div className="max-w-[88%] rounded-xl rounded-tr-sm bg-[#1a4be0] px-3.5 py-2.5 text-xs leading-relaxed text-white">
                Hola, ¿cuánto cuesta la consulta de valoración y tienen espacio mañana en la mañana?
              </div>
            </div>
            <div className="flex justify-start">
              <div className="max-w-[92%] rounded-xl rounded-tl-sm border border-black/[0.08] bg-[#fafafa] px-3.5 py-2.5 text-xs leading-relaxed text-[#111111]">
                La valoración cuesta <span className="font-mono-ts font-medium">$600 MXN</span> (30
                min). Mañana tengo espacio a las{" "}
                <span className="font-mono-ts font-medium">10:00</span> y{" "}
                <span className="font-mono-ts font-medium">11:30</span>. ¿Cuál horario prefieres?
              </div>
            </div>
            <div className="flex justify-end">
              <div className="max-w-[80%] rounded-xl rounded-tr-sm bg-[#1a4be0] px-3.5 py-2.5 text-xs leading-relaxed text-white">
                A las 10:00 por favor, a nombre de Laura Méndez.
              </div>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-xs text-emerald-950">
              <span className="font-medium">Google Calendar actualizado</span> · Consulta de
              Valoración · Mañana 10:00
            </div>
          </div>
        </div>
      </div>

      {/* Small floating result card (lower-left, hidden on phone per collage spec) */}
      <div className="absolute bottom-7 left-7 hidden w-[300px] rounded-xl border border-black/[0.1] bg-white p-4 shadow-[0_14px_34px_rgba(17,17,17,0.12)] sm:block">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-[#111111]">
            <CalendarCheck strokeWidth={1.5} className="h-4 w-4 text-[#1a4be0]" />
            <span>Agenda automática</span>
          </div>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Reanudar secuencia" : "Pausar secuencia"}
            className="flex h-6 w-6 items-center justify-center rounded-full border border-black/[0.1] bg-[#f4f4f4] text-[#555555] transition-colors duration-150 hover:bg-[#eaeaea] hover:text-[#111111]"
          >
            {paused ? (
              <Play strokeWidth={1.5} className="h-3 w-3" />
            ) : (
              <Pause strokeWidth={1.5} className="h-3 w-3" />
            )}
          </button>
        </div>

        <div className="mt-3 space-y-2">
          {LOOP_STEPS.map((item, idx) => {
            const visible = idx < step;
            return (
              <div
                key={item.label}
                className={`flex items-start gap-2.5 rounded-lg px-2 py-1.5 transition-[opacity,transform] duration-300 ${
                  visible ? "translate-y-0 opacity-100" : "translate-y-1 opacity-25"
                } ${idx === 2 && visible ? "bg-emerald-50/80" : "bg-[#fafafa]"}`}
              >
                <span
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                    visible ? "bg-[#1a4be0] text-white" : "bg-black/10 text-transparent"
                  }`}
                >
                  <Check strokeWidth={2} className="h-2.5 w-2.5" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#111111]">{item.label}</div>
                  <div className="font-mono-ts text-[11px] text-[#555555]">{item.detail}</div>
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
    <div className="overflow-hidden rounded-2xl border border-black/[0.09] bg-white shadow-[0_12px_40px_rgba(17,17,17,0.06)]">
      {/* Top application bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] bg-[#f4f4f4] px-5 py-3">
        <div className="flex items-center gap-3">
          <span className="font-mono-ts text-xs font-medium text-[#111111]">
            atendik.app/dashboard/clinica-sonrisa/inbox
          </span>
          <span className="hidden rounded-md bg-white px-2 py-0.5 font-mono-ts text-[11px] text-[#555555] sm:inline-block">
            Google Calendar sincronizado
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setHumanMode((v) => !v)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors duration-150 active:scale-[0.98] ${
              humanMode
                ? "bg-[#111111] text-white"
                : "border border-black/[0.12] bg-white text-[#111111] hover:bg-[#eaeaea]"
            }`}
          >
            {humanMode ? (
              <>
                <Headphones strokeWidth={1.5} className="h-3.5 w-3.5" />
                <span>Control humano activo</span>
              </>
            ) : (
              <>
                <UserCheck strokeWidth={1.5} className="h-3.5 w-3.5 text-[#1a4be0]" />
                <span>Tomar control humano</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Split window */}
      <div className="grid lg:grid-cols-12">
        {/* Conversation List */}
        <div className="divide-y divide-black/[0.06] border-b border-black/[0.08] bg-[#fafafa] lg:col-span-4 lg:border-b-0 lg:border-r">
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
                  selected ? "bg-white" : "hover:bg-black/[0.02]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[#111111]">{t.name}</span>
                  <span className="font-mono-ts text-[11px] text-[#555555]">{t.time}</span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#555555]">{t.channel}</span>
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono-ts text-[11px] ${
                      t.status === "Requiere humano"
                        ? "bg-amber-100 text-amber-900"
                        : t.status === "Cita confirmada"
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-[#f4f4f4] text-[#1a4be0]"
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
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.07] px-6 py-4">
            <div>
              <div className="text-sm font-medium text-[#111111]">{active.name}</div>
              <div className="mt-0.5 font-mono-ts text-xs text-[#555555]">{active.service}</div>
            </div>
            <span className="rounded-md border border-black/[0.08] bg-[#f4f4f4] px-2.5 py-1 font-mono-ts text-xs text-[#111111]">
              {active.slot}
            </span>
          </div>

          <div className="flex-1 space-y-3 bg-white p-6">
            {active.messages.map((m, i) => (
              <div
                key={i}
                className={`flex ${m.from === "patient" ? "justify-start" : "justify-end"}`}
              >
                <div
                  className={`max-w-[82%] rounded-xl px-4 py-2.5 text-sm leading-relaxed ${
                    m.from === "patient"
                      ? "border border-black/[0.08] bg-[#f4f4f4] text-[#111111]"
                      : "bg-[#1a4be0] text-white"
                  }`}
                >
                  <p>{m.text}</p>
                  <div
                    className={`mt-1 text-right font-mono-ts text-[11px] ${
                      m.from === "patient" ? "text-[#555555]" : "text-blue-100"
                    }`}
                  >
                    {m.time} · {m.from === "patient" ? active.channel : "Atendik IA"}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between border-t border-black/[0.07] bg-[#fafafa] px-6 py-3 text-xs text-[#555555]">
            <span>
              {humanMode
                ? "IA pausada para este paciente. Tu respuesta sale directo por " + active.channel
                : "La IA responde automáticamente usando tus precios, PDFs y horarios reales"}
            </span>
            <span className="font-mono-ts text-[#111111]">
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
      <div className="divide-y divide-black/[0.08] lg:col-span-5">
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
                  className={`font-mono-ts text-xs font-medium ${
                    isOpen ? "text-[#1a4be0]" : "text-[#555555]"
                  }`}
                >
                  {ch.num} · {ch.tag}
                </span>
                <span
                  className={`h-2 w-2 rounded-full transition-colors ${
                    isOpen ? "bg-[#1a4be0]" : "bg-black/15"
                  }`}
                />
              </div>
              <h3 className="mt-2 font-display-ts text-xl font-medium tracking-[-0.02em] text-[#111111]">
                {ch.title}
              </h3>
              <p
                className={`mt-2 text-sm leading-relaxed transition-opacity duration-200 ${
                  isOpen ? "text-[#555555] opacity-100" : "text-[#555555]/70 opacity-75"
                }`}
              >
                {ch.body}
              </p>
            </button>
          );
        })}
      </div>

      {/* Right: Crossfading real UI frame */}
      <div className="rounded-2xl border border-black/[0.08] bg-[#f4f4f4] p-6 lg:sticky lg:top-28 lg:col-span-7 lg:p-8">
        {active === 0 && (
          <div className="space-y-3 rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="flex items-center justify-between border-b border-black/[0.07] pb-3">
              <div className="flex items-center gap-2 text-sm font-medium text-[#111111]">
                <FileText strokeWidth={1.5} className="h-4 w-4 text-[#1a4be0]" />
                <span>Documentos indexados</span>
              </div>
              <span className="font-mono-ts text-xs text-[#555555]">3 / 50</span>
            </div>
            {[
              { name: "Lista-de-precios-2026.pdf", meta: "14 fragmentos · Listo" },
              { name: "Politicas-cancelacion-y-pagos.txt", meta: "6 fragmentos · Listo" },
              { name: "Protocolo-escalamiento-urgencias.md", meta: "4 fragmentos · Listo" },
            ].map((doc) => (
              <div
                key={doc.name}
                className="flex items-center justify-between rounded-lg border border-black/[0.06] bg-[#fafafa] px-4 py-3"
              >
                <span className="text-sm font-medium text-[#111111]">{doc.name}</span>
                <span className="font-mono-ts text-xs text-emerald-700">{doc.meta}</span>
              </div>
            ))}
          </div>
        )}

        {active === 1 && (
          <div className="space-y-3 rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="flex items-center justify-between border-b border-black/[0.07] pb-3">
              <div className="flex items-center gap-2 text-sm font-medium text-[#111111]">
                <Send strokeWidth={1.5} className="h-4 w-4 text-[#1a4be0]" />
                <span>Simulador de recepción</span>
              </div>
              <span className="font-mono-ts text-xs text-[#1a4be0]">Prueba interna</span>
            </div>
            <div className="space-y-2.5 text-sm">
              <div className="rounded-lg bg-[#f4f4f4] px-4 py-2.5 text-[#111111]">
                <span className="block font-mono-ts text-[11px] text-[#555555]">Paciente prueba</span>
                ¿Hacen factura fiscal y tienen espacio el sábado?
              </div>
              <div className="rounded-lg bg-[#1a4be0] px-4 py-2.5 text-white">
                <span className="block font-mono-ts text-[11px] text-blue-100">Atendik IA</span>
                Sí emitimos factura CFDI al momento del pago. Este sábado tenemos espacio a las
                09:30 y 12:00. ¿Te aparto alguno?
              </div>
            </div>
          </div>
        )}

        {active === 2 && (
          <div className="space-y-3 rounded-xl border border-black/[0.08] bg-white p-5">
            <div className="flex items-center justify-between border-b border-black/[0.07] pb-3">
              <div className="flex items-center gap-2 text-sm font-medium text-[#111111]">
                <CalendarCheck strokeWidth={1.5} className="h-4 w-4 text-[#1a4be0]" />
                <span>Canales y calendario conectados</span>
              </div>
              <span className="font-mono-ts text-xs text-emerald-700">En línea</span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {[
                { name: "WhatsApp Business", status: "Conectado · +52 55" },
                { name: "Google Calendar", status: "Sincronización bidireccional" },
                { name: "Instagram DM", status: "Activo · @clinicasonrisa" },
                { name: "Widget Web", status: "Instalado en tu sitio" },
              ].map((ch) => (
                <div
                  key={ch.name}
                  className="rounded-lg border border-black/[0.06] bg-[#fafafa] p-3.5"
                >
                  <div className="text-sm font-medium text-[#111111]">{ch.name}</div>
                  <div className="mt-1 font-mono-ts text-xs text-[#555555]">{ch.status}</div>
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
/* 4. OMNICHANNEL HUB & LANES DIAGRAM (for Dark Band — House Rule 7)          */
/* -------------------------------------------------------------------------- */
export function OmnichannelDiagram() {
  return (
    <div className="rounded-2xl border border-white/[0.12] bg-white/[0.03] p-6 sm:p-8">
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
              className="flex items-center gap-2.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3.5 py-2.5 text-xs font-medium text-white"
            >
              <item.icon strokeWidth={1.5} className="h-4 w-4 shrink-0 text-blue-400" />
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
              stroke="#60a5fa"
              strokeWidth="1.5"
              className="ts-pulse-line"
            />
            <path
              d="M0 45 C30 45, 30 60, 60 60"
              fill="none"
              stroke="#60a5fa"
              strokeWidth="1.5"
              className="ts-pulse-line"
            />
            <path
              d="M0 75 C30 75, 30 60, 60 60"
              fill="none"
              stroke="#60a5fa"
              strokeWidth="1.5"
              className="ts-pulse-line"
            />
            <path
              d="M0 105 C30 105, 30 60, 60 60"
              fill="none"
              stroke="#60a5fa"
              strokeWidth="1.5"
              className="ts-pulse-line"
            />
          </svg>
        </div>

        {/* Center: Main Processor */}
        <div className="rounded-xl border border-blue-400/40 bg-[#1a4be0]/20 p-5 text-center lg:col-span-3">
          <div className="font-mono-ts text-[11px] text-blue-300">Motor Atendik</div>
          <div className="mt-1 font-display-ts text-lg font-medium text-white">
            Recepcionista IA
          </div>
          <p className="mt-2 text-xs leading-relaxed text-neutral-300">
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
              stroke="#60a5fa"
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
              className="flex items-start gap-2.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3.5 py-2.5"
            >
              <out.icon strokeWidth={1.5} className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <div className="text-xs font-medium text-white">{out.name}</div>
                <div className="text-[11px] text-neutral-400">{out.sub}</div>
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
  { target: 499, prefix: "$", suffix: " MXN", label: "Planes mensuales en pesos con Mercado Pago" },
];

export function CounterRollStrip() {
  const ref = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(1); // Rests on real figures before & after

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
    <div ref={ref} className="grid gap-6 border-b border-black/[0.08] pb-12 sm:grid-cols-2 lg:grid-cols-4">
      {PROOF_FIGURES.map((fig) => {
        const val = Math.round(fig.target * progress);
        return (
          <div key={fig.label}>
            <div className="font-mono-ts text-3xl font-medium tabular-nums tracking-[-0.03em] text-[#111111] sm:text-4xl">
              {fig.prefix || ""}
              {val.toLocaleString("es-MX")}
              {fig.suffix}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#555555]">{fig.label}</p>
          </div>
        );
      })}
    </div>
  );
}
