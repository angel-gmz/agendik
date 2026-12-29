"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  FileUp,
  Globe,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
} from "lucide-react";
import {
  CalloutBanner,
  StatusBadge,
  btnPrimary,
  btnSecondary,
  btnSoft,
  inputClass,
  labelClass,
} from "@/components/ui/brevo";
import {
  MetaWhatsAppConnect,
  type MetaEmbeddedConfig,
} from "@/components/MetaWhatsAppConnect";

interface ServiceItem {
  id: string;
  name: string;
  durationMinutes: number;
  priceCents: number;
  currency: string;
}

interface AvailabilityRuleItem {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isActive: boolean;
}

interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: string;
}

interface DocItem {
  id: string;
  title: string;
  sourceType: string;
  status: string;
  chunkCount: number;
}

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
}

const DAY_NAMES = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

const STEPS = [
  { id: 1, title: "Negocio y asistente", icon: Bot },
  { id: 2, title: "Servicios y agenda", icon: Calendar },
  { id: 3, title: "Conocimiento", icon: BookOpen },
  { id: 4, title: "Prueba tu IA", icon: MessageSquare },
  { id: 5, title: "Canales", icon: Sparkles },
] as const;

export default function OnboardingWizardPage() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();

  const stepParam = Number(searchParams.get("step"));
  const googleStatus = searchParams.get("google");

  const [step, setStep] = useState<number>(
    Number.isFinite(stepParam) && stepParam >= 1 && stepParam <= 5 ? stepParam : 1
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  // Step 1: Profile & Assistant
  const [tenantName, setTenantName] = useState("");
  const [agentName, setAgentName] = useState("");
  const [tone, setTone] = useState("profesional y cercano");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#1d734c");

  // Step 2: Services, Schedule & Google Calendar
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [rules, setRules] = useState<AvailabilityRuleItem[]>([]);
  const [newSvcName, setNewSvcName] = useState("");
  const [newSvcDuration, setNewSvcDuration] = useState(30);
  const [newSvcPrice, setNewSvcPrice] = useState(0);
  const [addingService, setAddingService] = useState(false);
  const [googleCal, setGoogleCal] = useState<{ connected: boolean; googleEmail?: string }>({
    connected: false,
  });
  const [googleOAuthConfigured, setGoogleOAuthConfigured] = useState(false);

  // Step 3: Knowledge
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [documents, setDocuments] = useState<DocItem[]>([]);
  const [knowledgeTab, setKnowledgeTab] = useState<"url" | "file" | "faq">("url");
  const [urlInput, setUrlInput] = useState("");
  const [faqQuestion, setFaqQuestion] = useState("");
  const [faqAnswer, setFaqAnswer] = useState("");
  const [uploadingKnowledge, setUploadingKnowledge] = useState(false);

  // Step 4: Test Chat
  const [chatMsgs, setChatMsgs] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatConvId, setChatConvId] = useState<string | null>(null);
  const [chatSending, setChatSending] = useState(false);

  // Step 5: Channels
  const [whatsapp, setWhatsapp] = useState<{
    connected: boolean;
    name: string;
    phoneNumberId: string;
  }>({ connected: false, name: "WhatsApp Business", phoneNumberId: "" });
  const [metaEmbedded, setMetaEmbedded] = useState<MetaEmbeddedConfig>({
    configured: false,
    appId: "",
    configId: "",
  });
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const loadOnboarding = useCallback(
    async (respectSavedStep: boolean) => {
      const res = await fetch(`/api/tenants/${tenantSlug}/onboarding`, { cache: "no-store" });
      if (!res.ok) {
        setErrMsg("No se pudo cargar la configuración inicial.");
        setLoading(false);
        return;
      }
      const data = await res.json();
      setTenantName(data.tenant?.name || "");
      setPhone(data.tenant?.phone || "");
      setAddress(data.tenant?.address || "");
      setPrimaryColor(data.tenant?.primaryColor || "#1d734c");
      setAgentName(data.agentConfig?.agentName || "");
      setTone(data.agentConfig?.tone || "profesional y cercano");
      setServices(data.services || []);
      setRules(
        data.availabilityRules?.length
          ? data.availabilityRules
          : [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
              dayOfWeek,
              startTime: "09:00",
              endTime: "18:00",
              isActive: dayOfWeek >= 1 && dayOfWeek <= 5,
            }))
      );
      setFaqs(data.faqs || []);
      setDocuments(data.documents || []);
      setGoogleCal(data.googleCalendar || { connected: false });
      setGoogleOAuthConfigured(Boolean(data.googleOAuthConfigured));
      setWhatsapp(data.whatsapp || { connected: false, name: "WhatsApp Business", phoneNumberId: "" });
      if (data.metaEmbeddedSignup) setMetaEmbedded(data.metaEmbeddedSignup);

      if (data.agentConfig?.greetingMessage && chatMsgs.length === 0) {
        setChatMsgs([{ role: "assistant", content: data.agentConfig.greetingMessage }]);
      }

      if (respectSavedStep && !stepParam && data.tenant?.onboardingState?.currentStep) {
        setStep(data.tenant.onboardingState.currentStep);
      }
      setLoading(false);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tenantSlug]
  );

  useEffect(() => {
    loadOnboarding(true);
  }, [loadOnboarding]);

  useEffect(() => {
    if (!googleStatus) return;
    if (googleStatus === "connected") {
      setMsg("Google Calendar conectado correctamente. Ya puedes continuar con tu configuración.");
      setErrMsg("");
      setStep(2);
    } else if (googleStatus === "denied") {
      setErrMsg("Conexión con Google Calendar cancelada. Puedes intentarlo cuando gustes.");
      setStep(2);
    } else if (googleStatus === "error") {
      setErrMsg("No se pudo completar la conexión con Google Calendar. Intenta de nuevo.");
      setStep(2);
    }
    router.replace(`/dashboard/${tenantSlug}/onboarding?step=2`, { scroll: false });
  }, [googleStatus, router, tenantSlug]);

  async function patchOnboarding(payload: {
    state?: Record<string, unknown>;
    completed?: boolean;
  }) {
    await fetch(`/api/tenants/${tenantSlug}/onboarding`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  }

  function goToStep(nextStep: number) {
    setMsg("");
    setErrMsg("");
    setStep(nextStep);
    router.replace(`/dashboard/${tenantSlug}/onboarding?step=${nextStep}`, { scroll: false });
  }

  async function handleSaveStep1(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrMsg("");
    setMsg("");
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/agent`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenant: { phone, address, primaryColor },
          agentConfig: { agentName, tone },
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrMsg(data.error || "No se pudo guardar la información del negocio.");
        return;
      }
      await patchOnboarding({ state: { profileConfirmed: true, currentStep: 2 } });
      goToStep(2);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddService(e: React.FormEvent) {
    e.preventDefault();
    if (!newSvcName.trim()) return;
    setAddingService(true);
    setErrMsg("");
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/appointments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "service",
          name: newSvcName.trim(),
          durationMinutes: newSvcDuration,
          price: newSvcPrice,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrMsg(data.error || "No se pudo agregar el servicio.");
        return;
      }
      setNewSvcName("");
      setNewSvcDuration(30);
      setNewSvcPrice(0);
      await loadOnboarding(false);
    } finally {
      setAddingService(false);
    }
  }

  async function handleSaveStep2() {
    setSaving(true);
    setErrMsg("");
    setMsg("");
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/appointments`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ availabilityRules: rules }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrMsg(data.error || "Revisa que los horarios activos tengan hora de fin posterior al inicio.");
        return;
      }
      await patchOnboarding({ state: { scheduleConfirmed: true, currentStep: 3 } });
      goToStep(3);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddUrl(e: React.FormEvent) {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setUploadingKnowledge(true);
    setErrMsg("");
    setMsg("");
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/knowledge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "url", url: urlInput.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrMsg(data.error || "No se pudo importar la URL.");
        return;
      }
      setUrlInput("");
      setMsg("Sitio web importado a la base de conocimiento.");
      await loadOnboarding(false);
    } finally {
      setUploadingKnowledge(false);
    }
  }

  async function handleUploadFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingKnowledge(true);
    setErrMsg("");
    setMsg("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("title", file.name);
      const res = await fetch(`/api/tenants/${tenantSlug}/knowledge`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrMsg(data.error || "No se pudo procesar el archivo.");
        return;
      }
      setMsg(`Documento "${file.name}" agregado correctamente.`);
      await loadOnboarding(false);
    } finally {
      setUploadingKnowledge(false);
      e.target.value = "";
    }
  }

  async function handleAddFaq(e: React.FormEvent) {
    e.preventDefault();
    if (!faqQuestion.trim() || !faqAnswer.trim()) return;
    setUploadingKnowledge(true);
    setErrMsg("");
    setMsg("");
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/knowledge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "faq",
          question: faqQuestion.trim(),
          answer: faqAnswer.trim(),
          category: "General",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrMsg(data.error || "No se pudo guardar la FAQ.");
        return;
      }
      setFaqQuestion("");
      setFaqAnswer("");
      setMsg("Pregunta frecuente agregada.");
      await loadOnboarding(false);
    } finally {
      setUploadingKnowledge(false);
    }
  }

  async function handleSaveStep3() {
    setSaving(true);
    try {
      await patchOnboarding({ state: { knowledgeReviewed: true, currentStep: 4 } });
      goToStep(4);
    } finally {
      setSaving(false);
    }
  }

  async function sendTestMessage(textToSend: string) {
    const clean = textToSend.trim();
    if (!clean || chatSending) return;
    setChatInput("");
    setChatMsgs((prev) => [...prev, { role: "user", content: clean }]);
    setChatSending(true);
    try {
      const res = await fetch(`/api/public/chat/${tenantSlug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: clean,
          conversationId: chatConvId || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.conversationId) setChatConvId(data.conversationId);
      setChatMsgs((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            data.replyText ||
            data.error ||
            "No se pudo obtener respuesta en este momento.",
        },
      ]);
    } catch {
      setChatMsgs((prev) => [
        ...prev,
        { role: "assistant", content: "Error de red al probar el asistente." },
      ]);
    } finally {
      setChatSending(false);
    }
  }

  async function handleFinishOnboarding() {
    setSaving(true);
    try {
      await patchOnboarding({
        completed: true,
        state: { channelsReviewed: true, currentStep: 5 },
      });
      router.push(`/dashboard/${tenantSlug}`);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-app-muted">
        <Loader2 strokeWidth={1.6} className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  const appUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const embedSnippet = `<script src="${appUrl}/widget.js" data-tenant="${tenantSlug}" data-color="${primaryColor}" async></script>`;
  const progressPct = Math.round((step / STEPS.length) * 100);

  return (
    <div className="space-y-6">
      {/* Header + Progress */}
      <div className="rounded-2xl border border-app-border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[12px] font-medium uppercase tracking-wider text-brand-700">
              Paso {step} de {STEPS.length} · {progressPct}% completado
            </div>
            <h1 className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-app-ink">
              Configura tu recepcionista virtual para {tenantName}
            </h1>
          </div>
          <Link href={`/dashboard/${tenantSlug}`} className={btnSecondary}>
            Continuar después
          </Link>
        </div>

        {/* Stepper pills */}
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {STEPS.map((s) => {
            const Icon = s.icon;
            const active = s.id === step;
            const passed = s.id < step;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => goToStep(s.id)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-[12px] font-medium leading-tight transition-colors last:col-span-2 sm:last:col-span-1 ${
                  active
                    ? "border-brand-600 bg-brand-50 text-brand-800"
                    : passed
                    ? "border-brand-200 bg-[#edf8f2] text-brand-700"
                    : "border-app-border bg-white text-app-secondary hover:bg-app-raised/60"
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${
                    active
                      ? "bg-brand-600 text-white"
                      : passed
                      ? "bg-brand-600 text-white"
                      : "bg-app-raised text-app-muted"
                  }`}
                >
                  {passed ? <Check strokeWidth={2.2} className="h-3 w-3" /> : s.id}
                </span>
                <Icon strokeWidth={1.75} className="hidden h-3.5 w-3.5 shrink-0 sm:block" />
                <span className="min-w-0 sm:truncate">{s.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {msg && <CalloutBanner tone="success">{msg}</CalloutBanner>}
      {errMsg && <CalloutBanner tone="danger">{errMsg}</CalloutBanner>}

      {/* STEP 1: Business & Assistant */}
      {step === 1 && (
        <form
          onSubmit={handleSaveStep1}
          className="space-y-5 rounded-2xl border border-app-border bg-white p-6 sm:p-8"
        >
          <div>
            <h2 className="text-[18px] font-semibold text-app-ink">
              1. Tu negocio y tu recepcionista
            </h2>
            <p className="mt-1 text-[14px] text-app-secondary">
              Ya prellenamos una base según tu industria. Ajusta el nombre, tono y datos de
              contacto de tu negocio.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Nombre del asistente virtual</label>
              <input
                type="text"
                required
                value={agentName}
                onChange={(e) => setAgentName(e.target.value)}
                placeholder="Ej. Sofía"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Tono de comunicación</label>
              <input
                type="text"
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                placeholder="profesional y cercano"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Teléfono del negocio (opcional)</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+52 55 1234 5678"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Color de marca</label>
              <div className="flex items-center gap-2.5">
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-10 w-12 cursor-pointer rounded-xl border border-app-input bg-white p-1"
                />
                <input
                  type="text"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className={`${inputClass} font-mono text-[13px]`}
                />
              </div>
            </div>
          </div>

          <div>
            <label className={labelClass}>Dirección o ubicación (opcional)</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Av. Reforma 250, Piso 4, CDMX"
              className={inputClass}
            />
          </div>

          <div className="flex justify-end border-t border-app-divider pt-5">
            <button type="submit" disabled={saving} className={btnPrimary}>
              {saving && <Loader2 strokeWidth={1.75} className="h-4 w-4 animate-spin" />}
              <span>Guardar y continuar</span>
              <ArrowRight strokeWidth={1.75} className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}

      {/* STEP 2: Services, Schedule & Google Calendar */}
      {step === 2 && (
        <div className="space-y-6 rounded-2xl border border-app-border bg-white p-6 sm:p-8">
          <div>
            <h2 className="text-[18px] font-semibold text-app-ink">
              2. Servicios, horarios y Google Calendar
            </h2>
            <p className="mt-1 text-[14px] text-app-secondary">
              Revisa tus servicios disponibles, ajusta tus horarios de atención y sincroniza tu
              calendario si deseas evitar empalmes.
            </p>
          </div>

          {/* Services summary + quick add */}
          <div className="space-y-3 rounded-xl border border-app-border bg-app-raised/30 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-app-ink">
                Servicios activos ({services.length})
              </h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {services.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-app-border bg-white px-3 py-2 text-[13px]"
                >
                  <span className="font-medium text-app-ink">{s.name}</span>{" "}
                  <span className="text-app-muted">
                    · {s.durationMinutes} min · $
                    {(s.priceCents / 100).toLocaleString("es-MX")} {s.currency}
                  </span>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddService}
              className="grid gap-2.5 border-t border-app-divider pt-3 sm:grid-cols-12"
            >
              <input
                type="text"
                value={newSvcName}
                onChange={(e) => setNewSvcName(e.target.value)}
                placeholder="Nuevo servicio (ej. Consulta de valoración)"
                className={`${inputClass} sm:col-span-5`}
              />
              <input
                type="number"
                min={5}
                max={480}
                value={newSvcDuration}
                onChange={(e) => setNewSvcDuration(Number(e.target.value) || 30)}
                placeholder="Min"
                className={`${inputClass} sm:col-span-2`}
              />
              <input
                type="number"
                min={0}
                value={newSvcPrice}
                onChange={(e) => setNewSvcPrice(Number(e.target.value) || 0)}
                placeholder="Precio"
                className={`${inputClass} sm:col-span-2`}
              />
              <button
                type="submit"
                disabled={addingService || !newSvcName.trim()}
                className={`${btnSoft} sm:col-span-3`}
              >
                <Plus strokeWidth={1.75} className="h-4 w-4" />
                <span>{addingService ? "Agregando..." : "Agregar"}</span>
              </button>
            </form>
          </div>

          {/* Weekly availability */}
          <div className="space-y-3">
            <h3 className="text-[14px] font-semibold text-app-ink">Horarios de atención</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {rules.map((rule) => (
                <div
                  key={rule.dayOfWeek}
                  className="flex items-center justify-between gap-2 rounded-xl border border-app-border px-3 py-2 text-[13px]"
                >
                  <label className="flex cursor-pointer items-center gap-2 font-medium text-app-ink">
                    <input
                      type="checkbox"
                      checked={rule.isActive}
                      onChange={(e) =>
                        setRules((prev) =>
                          prev.map((r) =>
                            r.dayOfWeek === rule.dayOfWeek
                              ? { ...r, isActive: e.target.checked }
                              : r
                          )
                        )
                      }
                      className="h-4 w-4 accent-brand-600"
                    />
                    <span className="w-8">{DAY_NAMES[rule.dayOfWeek]}</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="time"
                      disabled={!rule.isActive}
                      value={rule.startTime}
                      onChange={(e) =>
                        setRules((prev) =>
                          prev.map((r) =>
                            r.dayOfWeek === rule.dayOfWeek
                              ? { ...r, startTime: e.target.value }
                              : r
                          )
                        )
                      }
                      className="h-8 rounded-lg border border-app-input px-2 text-[12px] disabled:bg-app-raised disabled:text-app-muted"
                    />
                    <span className="text-app-muted">–</span>
                    <input
                      type="time"
                      disabled={!rule.isActive}
                      value={rule.endTime}
                      onChange={(e) =>
                        setRules((prev) =>
                          prev.map((r) =>
                            r.dayOfWeek === rule.dayOfWeek
                              ? { ...r, endTime: e.target.value }
                              : r
                          )
                        )
                      }
                      className="h-8 rounded-lg border border-app-input px-2 text-[12px] disabled:bg-app-raised disabled:text-app-muted"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Google Calendar */}
          <div className="rounded-xl border border-app-border bg-app-raised/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-[14px] font-semibold text-app-ink">
                  <Calendar strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
                  <span>Google Calendar</span>
                  {googleCal.connected ? (
                    <StatusBadge tone="active" dot>
                      Conectado
                    </StatusBadge>
                  ) : (
                    <StatusBadge tone="neutral">Opcional</StatusBadge>
                  )}
                </div>
                <p className="mt-1 text-[13px] text-app-secondary">
                  {googleCal.connected
                    ? `Sincronizando con ${googleCal.googleEmail || "tu cuenta de Google"}.`
                    : "Consulta horarios ocupados en tiempo real y crea eventos al agendar."}
                </p>
              </div>
              {!googleCal.connected && (
                <a
                  href={`/api/integrations/google/authorize?tenantSlug=${tenantSlug}&returnTo=onboarding`}
                  className={
                    googleOAuthConfigured
                      ? btnSecondary
                      : `${btnSecondary} pointer-events-none opacity-50`
                  }
                >
                  Conectar Google Calendar
                </a>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-app-divider pt-5">
            <button type="button" onClick={() => goToStep(1)} className={btnSecondary}>
              <ArrowLeft strokeWidth={1.75} className="h-4 w-4" />
              <span>Anterior</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveStep2}
              className={btnPrimary}
            >
              {saving && <Loader2 strokeWidth={1.75} className="h-4 w-4 animate-spin" />}
              <span>Guardar y continuar</span>
              <ArrowRight strokeWidth={1.75} className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Knowledge */}
      {step === 3 && (
        <div className="space-y-6 rounded-2xl border border-app-border bg-white p-6 sm:p-8">
          <div>
            <h2 className="text-[18px] font-semibold text-app-ink">
              3. Enséñale a tu asistente sobre tu negocio
            </h2>
            <p className="mt-1 text-[14px] text-app-secondary">
              Tienes{" "}
              <strong className="font-semibold text-app-ink">{faqs.length} FAQs</strong> y{" "}
              <strong className="font-semibold text-app-ink">
                {documents.length} documentos
              </strong>{" "}
              cargados. Agrega tu sitio web, un PDF de precios o una pregunta frecuente rápida.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: "url" as const, label: "Importar sitio web", icon: Globe },
              { id: "file" as const, label: "Subir PDF / TXT", icon: FileUp },
              { id: "faq" as const, label: "Agregar FAQ rápida", icon: BookOpen },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = knowledgeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setKnowledgeTab(tab.id)}
                  className={active ? btnSoft : btnSecondary}
                >
                  <Icon strokeWidth={1.75} className="h-4 w-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {knowledgeTab === "url" && (
            <form onSubmit={handleAddUrl} className="flex flex-wrap gap-2.5">
              <input
                type="url"
                required
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://tuclinica.mx/servicios"
                className={`${inputClass} flex-1`}
              />
              <button type="submit" disabled={uploadingKnowledge} className={btnPrimary}>
                {uploadingKnowledge ? "Importando..." : "Importar URL"}
              </button>
            </form>
          )}

          {knowledgeTab === "file" && (
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-app-input bg-app-raised/40 px-6 py-8 text-center transition-colors hover:bg-app-raised/70">
              <FileUp strokeWidth={1.6} className="h-6 w-6 text-brand-600" />
              <span className="mt-2 text-[14px] font-medium text-app-ink">
                {uploadingKnowledge
                  ? "Procesando archivo..."
                  : "Haz clic para seleccionar un archivo PDF o TXT"}
              </span>
              <span className="mt-1 text-[12px] text-app-muted">
                Extraeremos el texto automáticamente para que tu IA lo consulte
              </span>
              <input
                type="file"
                accept=".pdf,.txt,application/pdf,text/plain"
                disabled={uploadingKnowledge}
                onChange={handleUploadFile}
                className="hidden"
              />
            </label>
          )}

          {knowledgeTab === "faq" && (
            <form onSubmit={handleAddFaq} className="space-y-3">
              <div>
                <label className={labelClass}>Pregunta frecuente</label>
                <input
                  type="text"
                  required
                  value={faqQuestion}
                  onChange={(e) => setFaqQuestion(e.target.value)}
                  placeholder="¿Tienen estacionamiento?"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Respuesta</label>
                <input
                  type="text"
                  required
                  value={faqAnswer}
                  onChange={(e) => setFaqAnswer(e.target.value)}
                  placeholder="Sí, contamos con estacionamiento gratuito frente a la entrada."
                  className={inputClass}
                />
              </div>
              <button type="submit" disabled={uploadingKnowledge} className={btnSoft}>
                {uploadingKnowledge ? "Guardando..." : "Guardar FAQ"}
              </button>
            </form>
          )}

          <div className="flex items-center justify-between border-t border-app-divider pt-5">
            <button type="button" onClick={() => goToStep(2)} className={btnSecondary}>
              <ArrowLeft strokeWidth={1.75} className="h-4 w-4" />
              <span>Anterior</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveStep3}
              className={btnPrimary}
            >
              <span>Continuar</span>
              <ArrowRight strokeWidth={1.75} className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: Live Test Chat */}
      {step === 4 && (
        <div className="space-y-5 rounded-2xl border border-app-border bg-white p-6 sm:p-8">
          <div>
            <h2 className="text-[18px] font-semibold text-app-ink">
              4. Prueba tu asistente en vivo
            </h2>
            <p className="mt-1 text-[14px] text-app-secondary">
              Envía un mensaje de prueba para ver cómo responde {agentName || "tu asistente"} con
              tu información y horarios reales.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              "¿Qué horarios tienen?",
              "¿Qué servicios ofrecen?",
              "Quiero agendar una cita",
            ].map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={chatSending}
                onClick={() => sendTestMessage(prompt)}
                className="rounded-full border border-app-border bg-app-raised/60 px-3.5 py-1.5 text-[12px] font-medium text-app-ink transition-colors hover:bg-brand-50 hover:text-brand-700"
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="flex h-72 flex-col overflow-hidden rounded-xl border border-app-border bg-[#f9fbfa]">
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {chatMsgs.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[82%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[13px] leading-relaxed ${
                      m.role === "user"
                        ? "bg-app-ink text-white dark:bg-[#2a3847] dark:text-[#f1f5f9]"
                        : "border border-app-border bg-white text-app-ink"
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              {chatSending && (
                <div className="flex justify-start">
                  <div className="rounded-2xl border border-app-border bg-white px-4 py-2.5 text-[13px] text-app-muted">
                    Escribiendo...
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendTestMessage(chatInput);
              }}
              className="flex items-center gap-2 border-t border-app-divider bg-white p-2.5"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Escribe un mensaje de prueba..."
                className="h-9 flex-1 rounded-xl border border-app-input px-3 text-[13px] focus:border-brand-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={chatSending || !chatInput.trim()}
                className={btnPrimary}
              >
                <Send strokeWidth={1.75} className="h-3.5 w-3.5" />
                <span>Enviar</span>
              </button>
            </form>
          </div>

          <div className="flex items-center justify-between border-t border-app-divider pt-5">
            <button type="button" onClick={() => goToStep(3)} className={btnSecondary}>
              <ArrowLeft strokeWidth={1.75} className="h-4 w-4" />
              <span>Anterior</span>
            </button>
            <button type="button" onClick={() => goToStep(5)} className={btnPrimary}>
              <span>Ir al último paso</span>
              <ArrowRight strokeWidth={1.75} className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 5: Connect Channels */}
      {step === 5 && (
        <div className="space-y-6 rounded-2xl border border-app-border bg-white p-6 sm:p-8">
          <div>
            <h2 className="text-[18px] font-semibold text-app-ink">
              5. Activa tus canales (WhatsApp y Web)
            </h2>
            <p className="mt-1 text-[14px] text-app-secondary">
              Conecta WhatsApp Business ahora o copia el widget para tu sitio web. Si aún no
              tienes tu número listo, puedes finalizar y conectarlo después desde Canales.
            </p>
          </div>

          <MetaWhatsAppConnect
            variant="compact"
            tenantSlug={tenantSlug}
            metaEmbedded={metaEmbedded}
            isConnected={whatsapp.connected}
            connectedLabel={
              whatsapp.connected
                ? `${whatsapp.name} activo · ID ${whatsapp.phoneNumberId}`
                : undefined
            }
            onConnected={async () => {
              await loadOnboarding(false);
            }}
          />

          <div className="rounded-2xl border border-app-border bg-white p-5">
            <div className="flex items-center gap-2 text-[15px] font-semibold text-app-ink">
              <Code2 strokeWidth={1.75} className="h-4 w-4 text-brand-600" />
              <span>Widget Web embebible</span>
              <StatusBadge tone="active" dot>
                Activo
              </StatusBadge>
            </div>
            <p className="mt-1 text-[13px] text-app-secondary">
              Pega este código antes de <code className="font-mono">&lt;/body&gt;</code> en tu
              sitio web, o comparte el enlace directo{" "}
              <Link
                href={`/chat/${tenantSlug}`}
                target="_blank"
                className="font-medium text-brand-700 underline underline-offset-2"
              >
                /chat/{tenantSlug}
              </Link>
              .
            </p>
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-app-border bg-[#141a21] p-3 font-mono text-[12px] text-emerald-300 dark:border-[#2e3a47] dark:bg-[#0d1217]">
              <code className="min-w-0 flex-1 overflow-x-auto [overflow-wrap:anywhere]">{embedSnippet}</code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(embedSnippet);
                  setCopiedSnippet(true);
                  setTimeout(() => setCopiedSnippet(false), 2000);
                }}
                aria-label="Copiar código"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white transition-colors hover:bg-white/20"
              >
                {copiedSnippet ? (
                  <Check strokeWidth={1.75} className="h-4 w-4" />
                ) : (
                  <Copy strokeWidth={1.75} className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-app-divider pt-5">
            <button type="button" onClick={() => goToStep(4)} className={btnSecondary}>
              <ArrowLeft strokeWidth={1.75} className="h-4 w-4" />
              <span>Anterior</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleFinishOnboarding}
              className={btnPrimary}
            >
              {saving ? (
                <Loader2 strokeWidth={1.75} className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 strokeWidth={1.75} className="h-4 w-4" />
              )}
              <span>Finalizar y entrar al panel</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
