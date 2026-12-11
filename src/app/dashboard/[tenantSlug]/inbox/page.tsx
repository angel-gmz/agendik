"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Headphones,
  RefreshCw,
  Send,
  User,
} from "lucide-react";
import type { InboxRealtimeEvent } from "@/lib/realtime";
import {
  PageHeader,
  StatusBadge,
  UnderlineTabs,
  btnPrimary,
  btnSecondary,
  btnSoft,
} from "@/components/ui/brevo";

type ConversationStatus = "AI_ACTIVE" | "HUMAN_HANDOFF" | "RESOLVED";

interface ConversationItem {
  id: string;
  channel: string;
  status: ConversationStatus;
  needsHumanAttention: boolean;
  handoffReason: string | null;
  lastMessageAt: string;
  contact: { id: string; name: string | null; email: string | null; phone: string | null };
  messages: Array<{ content: string; role: string }>;
}

interface ConversationDetail {
  id: string;
  channel: string;
  status: ConversationStatus;
  needsHumanAttention: boolean;
  handoffReason: string | null;
  contact: {
    name: string | null;
    email: string | null;
    phone: string | null;
    appointments: Array<{
      id: string;
      startsAt: string;
      status: string;
      service: { name: string };
    }>;
  };
  messages: Array<{
    id: string;
    role: string;
    content: string;
    createdAt: string;
    tokensInput: number;
    tokensOutput: number;
  }>;
}

const CHANNEL_TABS = [
  { id: "", label: "Todos" },
  { id: "WEB", label: "Web" },
  { id: "WHATSAPP", label: "WhatsApp" },
  { id: "INSTAGRAM", label: "Instagram" },
  { id: "MESSENGER", label: "Messenger" },
] as const;

function sortConversations(items: ConversationItem[]): ConversationItem[] {
  return [...items].sort((a, b) => {
    if (a.needsHumanAttention !== b.needsHumanAttention) {
      return a.needsHumanAttention ? -1 : 1;
    }
    return new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime();
  });
}

export default function InboxPage() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id");
  const channelParam = searchParams.get("channel") || "";

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(initialId);
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [channelFilter, setChannelFilter] = useState<string>(channelParam);

  useEffect(() => {
    setChannelFilter(channelParam);
  }, [channelParam]);

  function handleChannelChange(nextChannel: string) {
    setChannelFilter(nextChannel);
    const params = new URLSearchParams(searchParams.toString());
    if (nextChannel) params.set("channel", nextChannel);
    else params.delete("channel");
    const qs = params.toString();
    router.replace(qs ? `/dashboard/${tenantSlug}/inbox?${qs}` : `/dashboard/${tenantSlug}/inbox`, {
      scroll: false,
    });
  }
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [streamStatus, setStreamStatus] = useState<"connecting" | "live" | "reconnecting">(
    "connecting"
  );

  const selectedIdRef = useRef<string | null>(selectedId);
  const channelFilterRef = useRef<string>(channelFilter);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef<boolean>(true);
  const prevDetailIdRef = useRef<string | null>(null);

  selectedIdRef.current = selectedId;
  channelFilterRef.current = channelFilter;

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    const el = messagesContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  const loadList = useCallback(async () => {
    const filter = channelFilterRef.current;
    const qs = filter ? `?channel=${encodeURIComponent(filter)}` : "";
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/conversations${qs}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      const list: ConversationItem[] = data.conversations || [];
      setConversations(list);
      if (!selectedIdRef.current && list.length > 0) {
        setSelectedId(list[0].id);
      }
    } catch {
      // Ignore transient network errors
    }
  }, [tenantSlug]);

  const loadDetail = useCallback(
    async (targetId?: string | null) => {
      const id = targetId ?? selectedIdRef.current;
      if (!id) return;
      try {
        const res = await fetch(`/api/tenants/${tenantSlug}/conversations/${id}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (selectedIdRef.current === id) {
          setDetail(data.conversation);
        }
      } catch {
        // Ignore transient network errors
      }
    },
    [tenantSlug]
  );

  useEffect(() => {
    loadList();
  }, [loadList, channelFilter]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    loadDetail(selectedId);
  }, [selectedId, loadDetail]);

  useEffect(() => {
    if (!tenantSlug) return;

    let hasConnectedOnce = false;
    setStreamStatus("connecting");

    const es = new EventSource(`/api/tenants/${tenantSlug}/inbox/stream`);

    const handleConnected = () => {
      setStreamStatus("live");
      if (hasConnectedOnce) {
        loadList();
        loadDetail();
      }
      hasConnectedOnce = true;
    };

    const handleMessageCreated = (ev: MessageEvent) => {
      try {
        const event = JSON.parse(ev.data) as Extract<
          InboxRealtimeEvent,
          { type: "message.created" }
        >;

        if (event.conversationId === selectedIdRef.current) {
          setDetail((prev) => {
            if (!prev || prev.id !== event.conversationId) return prev;
            const exists = prev.messages.some((m) => m.id === event.message.id);
            const nextMessages = exists ? prev.messages : [...prev.messages, event.message];
            return {
              ...prev,
              status: event.status ?? prev.status,
              needsHumanAttention:
                event.needsHumanAttention !== undefined
                  ? event.needsHumanAttention
                  : prev.needsHumanAttention,
              messages: nextMessages,
            };
          });
        }

        let foundInList = false;
        setConversations((prev) => {
          const idx = prev.findIndex((c) => c.id === event.conversationId);
          if (idx === -1) return prev;
          foundInList = true;
          const updated = prev.map((c) =>
            c.id === event.conversationId
              ? {
                  ...c,
                  lastMessageAt: event.lastMessageAt,
                  status: event.status ?? c.status,
                  needsHumanAttention:
                    event.needsHumanAttention !== undefined
                      ? event.needsHumanAttention
                      : c.needsHumanAttention,
                  messages: [{ content: event.message.content, role: event.message.role }],
                }
              : c
          );
          return sortConversations(updated);
        });

        const currentFilter = channelFilterRef.current;
        if (!foundInList && (!currentFilter || currentFilter === event.channel)) {
          loadList();
        }
      } catch {
        // Ignore malformed SSE payload
      }
    };

    const handleConversationUpdated = (ev: MessageEvent) => {
      try {
        const event = JSON.parse(ev.data) as Extract<
          InboxRealtimeEvent,
          { type: "conversation.updated" }
        >;

        setConversations((prev) =>
          sortConversations(
            prev.map((c) =>
              c.id === event.conversationId
                ? {
                    ...c,
                    status: event.status,
                    needsHumanAttention: event.needsHumanAttention,
                    handoffReason:
                      event.handoffReason !== undefined ? event.handoffReason : c.handoffReason,
                    lastMessageAt: event.lastMessageAt ?? c.lastMessageAt,
                  }
                : c
            )
          )
        );

        if (event.conversationId === selectedIdRef.current) {
          setDetail((prev) =>
            prev && prev.id === event.conversationId
              ? {
                  ...prev,
                  status: event.status,
                  needsHumanAttention: event.needsHumanAttention,
                  handoffReason:
                    event.handoffReason !== undefined ? event.handoffReason : prev.handoffReason,
                }
              : prev
          );
        }
      } catch {
        // Ignore malformed SSE payload
      }
    };

    const handleContactUpdated = (ev: MessageEvent) => {
      try {
        const event = JSON.parse(ev.data) as Extract<
          InboxRealtimeEvent,
          { type: "contact.updated" }
        >;

        setConversations((prev) =>
          prev.map((c) =>
            c.id === event.conversationId
              ? { ...c, contact: { ...c.contact, ...event.contact } }
              : c
          )
        );

        if (event.conversationId === selectedIdRef.current) {
          setDetail((prev) =>
            prev && prev.id === event.conversationId
              ? { ...prev, contact: { ...prev.contact, ...event.contact } }
              : prev
          );
        }
      } catch {
        // Ignore malformed SSE payload
      }
    };

    es.addEventListener("connected", handleConnected);
    es.addEventListener("message.created", handleMessageCreated);
    es.addEventListener("conversation.updated", handleConversationUpdated);
    es.addEventListener("contact.updated", handleContactUpdated);
    es.onerror = () => {
      setStreamStatus("reconnecting");
    };

    return () => {
      es.removeEventListener("connected", handleConnected);
      es.removeEventListener("message.created", handleMessageCreated);
      es.removeEventListener("conversation.updated", handleConversationUpdated);
      es.removeEventListener("contact.updated", handleContactUpdated);
      es.close();
    };
  }, [tenantSlug, loadList, loadDetail]);

  useEffect(() => {
    const intervalMs = streamStatus === "live" ? 30_000 : 5_000;
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      loadList();
      loadDetail();
    }, intervalMs);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        loadList();
        loadDetail();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [streamStatus, loadList, loadDetail]);

  useEffect(() => {
    if (!detail) return;
    const switchedConversation = prevDetailIdRef.current !== detail.id;
    prevDetailIdRef.current = detail.id;

    if (switchedConversation) {
      isNearBottomRef.current = true;
      requestAnimationFrame(() => scrollToBottom("auto"));
    } else if (isNearBottomRef.current) {
      requestAnimationFrame(() => scrollToBottom("smooth"));
    }
  }, [detail?.id, detail?.messages.length, scrollToBottom]);

  function handleMessagesScroll() {
    const el = messagesContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    isNearBottomRef.current = distanceFromBottom < 100;
  }

  async function sendHumanReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || !reply.trim() || sending) return;
    setSending(true);
    isNearBottomRef.current = true;
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/conversations/${selectedId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: reply.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        setReply("");
        if (data.message) {
          setDetail((prev) => {
            if (!prev || prev.id !== selectedId) return prev;
            if (prev.messages.some((m) => m.id === data.message.id)) return prev;
            return {
              ...prev,
              status: "HUMAN_HANDOFF",
              needsHumanAttention: false,
              messages: [...prev.messages, data.message],
            };
          });
        }
      }
    } finally {
      setSending(false);
    }
  }

  async function updateStatus(status: ConversationStatus) {
    if (!selectedId) return;
    const res = await fetch(`/api/tenants/${tenantSlug}/conversations/${selectedId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setDetail((prev) =>
        prev && prev.id === selectedId ? { ...prev, status, needsHumanAttention: false } : prev
      );
      setConversations((prev) =>
        sortConversations(
          prev.map((c) =>
            c.id === selectedId ? { ...c, status, needsHumanAttention: false } : c
          )
        )
      );
    }
  }

  const inboxTitle =
    channelFilter === "WHATSAPP"
      ? "WhatsApp"
      : channelFilter === "INSTAGRAM"
      ? "Instagram"
      : channelFilter === "MESSENGER"
      ? "Messenger"
      : channelFilter === "WEB"
      ? "Widget Web"
      : "Inbox";

  return (
    <div className="flex h-[calc(100vh-6rem)] flex-col gap-5">
      <div className="shrink-0">
        <PageHeader
          title={inboxTitle}
          subtitle="Supervisa conversaciones en tiempo real y toma el control humano cuando haga falta"
          badge={
            <StatusBadge tone={streamStatus === "live" ? "active" : "warning"} dot>
              {streamStatus === "live" ? "En vivo" : "Reconectando"}
            </StatusBadge>
          }
          action={
            <button
              type="button"
              onClick={() => {
                loadList();
                loadDetail();
              }}
              className={btnSecondary}
              title="Actualizar ahora"
              aria-label="Actualizar ahora"
            >
              <RefreshCw strokeWidth={1.75} className="h-4 w-4" />
              <span>Actualizar</span>
            </button>
          }
        />

        <UnderlineTabs
          tabs={CHANNEL_TABS}
          activeTab={channelFilter}
          onChange={handleChannelChange}
          className="-mt-2 lg:hidden"
        />
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden rounded-2xl border border-app-border bg-white lg:grid-cols-12">
        {/* Conversation list */}
        <div className="overflow-y-auto border-b border-app-divider lg:col-span-4 lg:border-b-0 lg:border-r">
          {conversations.length === 0 ? (
            <div className="p-8 text-center text-[14px] text-app-muted">
              No hay conversaciones en este canal
            </div>
          ) : (
            conversations.map((c) => {
              const active = c.id === selectedId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full border-b border-app-divider p-4 text-left transition-colors duration-150 ${
                    active ? "bg-brand-50/70" : "hover:bg-app-raised/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[14px] font-semibold text-app-ink">
                      {c.contact.name || "Visitante"}
                    </span>
                    <StatusBadge tone="neutral">{c.channel}</StatusBadge>
                  </div>
                  <p className="mt-1.5 truncate text-[13px] text-app-secondary">
                    {c.messages[0]?.content || "Sin mensajes"}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between text-[12px]">
                    {c.needsHumanAttention ? (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-800">
                        <AlertCircle strokeWidth={1.75} className="h-3.5 w-3.5" />
                        <span>Requiere humano</span>
                      </span>
                    ) : c.status === "HUMAN_HANDOFF" ? (
                      <span className="font-medium text-amber-800">Control humano</span>
                    ) : c.status === "RESOLVED" ? (
                      <span className="font-medium text-brand-700">Resuelta</span>
                    ) : (
                      <span className="font-medium text-brand-600">IA activa</span>
                    )}
                    <span className="tabular-nums text-app-muted">
                      {new Date(c.lastMessageAt).toLocaleTimeString("es-MX", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Chat view */}
        <div className="flex min-h-0 flex-col bg-white lg:col-span-8">
          {!detail ? (
            <div className="flex flex-1 items-center justify-center p-8 text-[14px] text-app-muted">
              Selecciona una conversación para ver el seguimiento
            </div>
          ) : (
            <>
              {/* Conversation Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-app-divider px-6 py-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-[15px] font-semibold text-app-ink">
                      {detail.contact.name || "Visitante"}
                    </span>
                    <StatusBadge tone="neutral">{detail.channel}</StatusBadge>
                  </div>
                  <div className="mt-0.5 text-[13px] text-app-muted">
                    {detail.contact.email || "Sin correo"} ·{" "}
                    <span className="tabular-nums">{detail.contact.phone || "Sin teléfono"}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {detail.status !== "HUMAN_HANDOFF" ? (
                    <button
                      type="button"
                      onClick={() => updateStatus("HUMAN_HANDOFF")}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-amber-100/80 px-3.5 text-[13px] font-medium text-amber-900 transition-colors hover:bg-amber-200/80"
                    >
                      <Headphones strokeWidth={1.75} className="h-3.5 w-3.5" />
                      <span>Tomar control</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => updateStatus("AI_ACTIVE")}
                      className={btnSoft}
                    >
                      <Bot strokeWidth={1.75} className="h-3.5 w-3.5" />
                      <span>Devolver a IA</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => updateStatus("RESOLVED")}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-app-input bg-app-card px-3.5 text-[13px] font-medium text-app-ink transition-colors hover:bg-app-raised"
                  >
                    <CheckCircle2 strokeWidth={1.75} className="h-3.5 w-3.5 text-brand-600" />
                    <span>Resolver</span>
                  </button>
                </div>
              </div>

              {/* Messages */}
              <div
                ref={messagesContainerRef}
                onScroll={handleMessagesScroll}
                className="flex-1 space-y-3.5 overflow-y-auto bg-[#fafbfc] p-6 dark:bg-[#12171d]"
              >
                {detail.messages.map((m) => {
                  const isUser = m.role === "USER";
                  const isHuman = m.role === "HUMAN_AGENT";
                  return (
                    <div
                      key={m.id}
                      className={`flex items-end gap-2.5 ${isUser ? "justify-start" : "justify-end"}`}
                    >
                      {isUser && (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-app-border bg-app-card text-app-muted">
                          <User strokeWidth={1.6} className="h-4 w-4" />
                        </div>
                      )}
                      <div
                        className={`max-w-[75%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-[14px] leading-relaxed ${
                          isUser
                            ? "border border-app-border bg-white text-app-ink dark:border-[#334150] dark:bg-[#1f2933]"
                            : isHuman
                            ? "bg-app-ink text-white dark:border dark:border-[#3d4f63] dark:bg-[#2a3847] dark:text-[#f1f5f9]"
                            : "bg-brand-600 text-white"
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-4 text-[11px] opacity-80">
                          <span className="font-medium">
                            {isUser ? "Cliente" : isHuman ? "Asesor" : "IA"}
                            {m.tokensInput + m.tokensOutput > 0 &&
                              ` · ${m.tokensInput + m.tokensOutput} tok`}
                          </span>
                          <span className="tabular-nums">
                            {new Date(m.createdAt).toLocaleTimeString("es-MX", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        {m.content}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Human Reply Form */}
              <form
                onSubmit={sendHumanReply}
                className="flex items-center gap-2.5 border-t border-app-divider bg-app-card p-4"
              >
                <input
                  type="text"
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Responder como asesor (pausa la IA automáticamente)"
                  className="h-10 flex-1 rounded-full border border-app-input bg-white px-4 text-[14px] text-app-ink placeholder:text-app-muted transition-colors focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15 focus:outline-none dark:bg-[#131920]"
                />
                <button
                  type="submit"
                  disabled={sending || !reply.trim()}
                  className={btnPrimary}
                >
                  <Send strokeWidth={1.75} className="h-4 w-4" />
                  <span>Enviar</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
