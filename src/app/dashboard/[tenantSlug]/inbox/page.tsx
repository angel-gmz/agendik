"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import {
  Bot,
  Headphones,
  Send,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  User,
} from "lucide-react";
import type { InboxRealtimeEvent } from "@/lib/realtime";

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
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id");

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(initialId);
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [channelFilter, setChannelFilter] = useState<string>("");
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
        // Guard against race conditions if the user switched conversations mid-flight
        if (selectedIdRef.current === id) {
          setDetail(data.conversation);
        }
      } catch {
        // Ignore transient network errors
      }
    },
    [tenantSlug]
  );

  // Reload list when tenant or channel filter changes
  useEffect(() => {
    loadList();
  }, [loadList, channelFilter]);

  // Reload detail when selected conversation changes
  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    loadDetail(selectedId);
  }, [selectedId, loadDetail]);

  // Real-time SSE subscription for the entire tenant inbox
  useEffect(() => {
    if (!tenantSlug) return;

    let hasConnectedOnce = false;
    setStreamStatus("connecting");

    const es = new EventSource(`/api/tenants/${tenantSlug}/inbox/stream`);

    const handleConnected = () => {
      setStreamStatus("live");
      if (hasConnectedOnce) {
        // Catch up on any events missed during a temporary disconnect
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

        // 1. Update active conversation messages immediately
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

        // 2. Update conversation list preview & ordering immediately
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

        // If this is a brand-new conversation matching the current filter, fetch list to get contact info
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

  // Safety fallback poll (slow when SSE is live, faster when reconnecting) + resync on tab focus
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

  // Smart auto-scroll when switching conversations or receiving new messages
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
        // Append immediately even before SSE arrives (deduped by id)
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

  return (
    <div className="flex h-[calc(100vh-6rem)] flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-medium tracking-[-0.015em] text-app-ink">Inbox</h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px] ${
                streamStatus === "live"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
              title={
                streamStatus === "live"
                  ? "Conectado en tiempo real (SSE)"
                  : "Reconectando al servidor en tiempo real"
              }
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  streamStatus === "live" ? "bg-emerald-600" : "bg-amber-600"
                }`}
              />
              <span>{streamStatus === "live" ? "En vivo" : "Reconectando"}</span>
            </span>
          </div>
          <p className="mt-1 text-sm text-app-secondary">
            Supervisa conversaciones en tiempo real y toma el control humano cuando haga falta
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {["", "WEB", "WHATSAPP", "INSTAGRAM", "MESSENGER"].map((ch) => (
            <button
              key={ch || "ALL"}
              type="button"
              onClick={() => setChannelFilter(ch)}
              className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors duration-150 ease-unslop ${
                channelFilter === ch
                  ? "bg-brand-600 text-white"
                  : "border border-app-border bg-app-card text-app-secondary hover:bg-app-raised hover:text-app-ink"
              }`}
            >
              {ch ? ch.charAt(0) + ch.slice(1).toLowerCase() : "Todos"}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              loadList();
              loadDetail();
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-app-border bg-app-card text-app-secondary transition-colors duration-150 ease-unslop hover:bg-app-raised hover:text-app-ink"
            title="Actualizar ahora"
            aria-label="Actualizar ahora"
          >
            <RefreshCw strokeWidth={1.5} className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden rounded-xl border border-app-border bg-app-card lg:grid-cols-12">
        {/* Conversation list */}
        <div className="overflow-y-auto border-r border-app-border lg:col-span-4">
          {conversations.length === 0 ? (
            <div className="p-6 text-center text-sm text-app-muted">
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
                  className={`w-full border-b border-app-border p-4 text-left transition-colors duration-150 ease-unslop ${
                    active ? "bg-app-raised" : "hover:bg-app-bg"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-app-ink">
                      {c.contact.name || "Visitante"}
                    </span>
                    <span className="rounded-md bg-app-bg px-1.5 py-0.5 font-mono text-[11px] text-app-muted">
                      {c.channel}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-app-secondary">
                    {c.messages[0]?.content || "Sin mensajes"}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    {c.needsHumanAttention ? (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                        <AlertCircle strokeWidth={1.5} className="h-3.5 w-3.5" />
                        <span>Requiere humano</span>
                      </span>
                    ) : c.status === "HUMAN_HANDOFF" ? (
                      <span className="font-medium text-amber-700">Control humano</span>
                    ) : c.status === "RESOLVED" ? (
                      <span className="font-medium text-emerald-700">Resuelta</span>
                    ) : (
                      <span className="font-medium text-brand-700">IA activa</span>
                    )}
                    <span className="font-mono text-[11px] tabular-nums text-app-muted">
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
        <div className="flex min-h-0 flex-col lg:col-span-8">
          {!detail ? (
            <div className="flex flex-1 items-center justify-center text-sm text-app-muted">
              Selecciona una conversación para ver el seguimiento
            </div>
          ) : (
            <>
              {/* Conversation Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-app-border px-5 py-3.5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-app-ink">
                      {detail.contact.name || "Visitante"}
                    </span>
                    <span className="rounded-md bg-app-raised px-2 py-0.5 font-mono text-[11px] text-app-secondary">
                      {detail.channel}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-app-muted">
                    {detail.contact.email || "Sin correo"} ·{" "}
                    <span className="font-mono">{detail.contact.phone || "Sin teléfono"}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {detail.status !== "HUMAN_HANDOFF" ? (
                    <button
                      type="button"
                      onClick={() => updateStatus("HUMAN_HANDOFF")}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 text-xs font-medium text-amber-900 transition-colors duration-150 ease-unslop hover:bg-amber-100"
                    >
                      <Headphones strokeWidth={1.5} className="h-3.5 w-3.5" />
                      <span>Tomar control</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => updateStatus("AI_ACTIVE")}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-600 px-3 text-xs font-medium text-white transition-colors duration-150 ease-unslop hover:bg-brand-700"
                    >
                      <Bot strokeWidth={1.5} className="h-3.5 w-3.5" />
                      <span>Devolver a IA</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => updateStatus("RESOLVED")}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-app-border bg-app-card px-3 text-xs font-medium text-app-ink transition-colors duration-150 ease-unslop hover:bg-app-raised"
                  >
                    <CheckCircle2 strokeWidth={1.5} className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Resolver</span>
                  </button>
                </div>
              </div>

              {/* Messages */}
              <div
                ref={messagesContainerRef}
                onScroll={handleMessagesScroll}
                className="flex-1 space-y-3 overflow-y-auto bg-app-bg p-5"
              >
                {detail.messages.map((m) => {
                  const isUser = m.role === "USER";
                  const isHuman = m.role === "HUMAN_AGENT";
                  return (
                    <div
                      key={m.id}
                      className={`flex items-end gap-2 ${isUser ? "justify-start" : "justify-end"}`}
                    >
                      {isUser && (
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-app-border bg-app-card text-app-muted">
                          <User strokeWidth={1.5} className="h-3.5 w-3.5" />
                        </div>
                      )}
                      <div
                        className={`max-w-[75%] whitespace-pre-wrap rounded-xl px-4 py-2.5 text-sm ${
                          isUser
                            ? "border border-app-border bg-app-card text-app-ink"
                            : isHuman
                            ? "bg-neutral-900 text-white"
                            : "bg-brand-600 text-white"
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-3 font-mono text-[11px] opacity-75">
                          <span>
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
                className="flex items-center gap-2 border-t border-app-border bg-app-card p-3"
              >
                <input
                  type="text"
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Responder como asesor (pausa la IA automáticamente)"
                  className="h-9 flex-1 rounded-lg border border-app-border bg-app-bg px-3 text-sm text-app-ink transition-colors duration-150 ease-unslop focus:border-brand-600 focus:bg-app-card focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !reply.trim()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-4 text-xs font-medium text-white transition-colors duration-150 ease-unslop hover:bg-brand-700 disabled:opacity-50"
                >
                  <Send strokeWidth={1.5} className="h-3.5 w-3.5" />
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
