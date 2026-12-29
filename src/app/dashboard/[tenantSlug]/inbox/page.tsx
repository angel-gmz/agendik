"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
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
type QueueFilter = "all" | "mine" | "unassigned" | "resolved";

interface AssignedUserInfo {
  id: string;
  name: string;
  email: string;
}

interface AgentOption {
  userId: string;
  name: string;
  email: string;
  availabilityStatus: "ONLINE" | "AWAY" | "OFFLINE";
  isOnline: boolean;
  activeChats: number;
  maxConcurrentChats: number;
}

interface ConversationItem {
  id: string;
  channel: string;
  status: ConversationStatus;
  needsHumanAttention: boolean;
  handoffReason: string | null;
  ticketNumber: number | null;
  assignedUser: AssignedUserInfo | null;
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
  ticketNumber: number | null;
  assignedUser: AssignedUserInfo | null;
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

function getContactInitials(name?: string | null): string {
  const clean = (name || "").trim();
  if (!clean) return "V";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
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
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id");
  const channelParam = searchParams.get("channel") || "";

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(initialId);
  const [mobileView, setMobileView] = useState<"list" | "chat">(initialId ? "chat" : "list");
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [channelFilter, setChannelFilter] = useState<string>(channelParam);
  const [queueFilter, setQueueFilter] = useState<QueueFilter>("all");
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [unreadIds, setUnreadIds] = useState<Set<string>>(() => new Set());
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    setChannelFilter(channelParam);
    setMobileView("list");
  }, [channelParam]);

  function handleChannelChange(nextChannel: string) {
    setChannelFilter(nextChannel);
    setMobileView("list");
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
  const mobileViewRef = useRef<"list" | "chat">(mobileView);
  const channelFilterRef = useRef<string>(channelFilter);
  const queueFilterRef = useRef<QueueFilter>(queueFilter);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef<boolean>(true);
  const prevDetailIdRef = useRef<string | null>(null);

  selectedIdRef.current = selectedId;
  mobileViewRef.current = mobileView;
  channelFilterRef.current = channelFilter;
  queueFilterRef.current = queueFilter;

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    const el = messagesContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  const loadAgents = useCallback(async () => {
    try {
      const res = await fetch(`/api/tenants/${tenantSlug}/presence`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setAgents(data.agents || []);
    } catch {
      // Ignore transient network errors
    }
  }, [tenantSlug]);

  const loadList = useCallback(async () => {
    const filter = channelFilterRef.current;
    const queue = queueFilterRef.current;
    const params = new URLSearchParams();
    if (filter) params.set("channel", filter);
    if (queue === "mine") params.set("assignment", "mine");
    else if (queue === "unassigned") params.set("assignment", "unassigned");
    else if (queue === "resolved") params.set("status", "RESOLVED");
    const qs = params.toString() ? `?${params.toString()}` : "";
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
  }, [loadList, channelFilter, queueFilter]);

  useEffect(() => {
    loadAgents();
  }, [loadAgents]);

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

        const isMobileListHiddenChat =
          typeof window !== "undefined" &&
          window.innerWidth < 1024 &&
          mobileViewRef.current === "list";

        if (
          event.message.role === "USER" &&
          (event.conversationId !== selectedIdRef.current || isMobileListHiddenChat)
        ) {
          setUnreadIds((prev) => {
            if (prev.has(event.conversationId)) return prev;
            const next = new Set(prev);
            next.add(event.conversationId);
            return next;
          });
        }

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
              ticketNumber:
                event.ticketNumber !== undefined ? event.ticketNumber : prev.ticketNumber,
              assignedUser:
                event.assignedUser !== undefined ? event.assignedUser : prev.assignedUser,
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
                  ticketNumber:
                    event.ticketNumber !== undefined ? event.ticketNumber : c.ticketNumber,
                  assignedUser:
                    event.assignedUser !== undefined ? event.assignedUser : c.assignedUser,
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
                    ticketNumber:
                      event.ticketNumber !== undefined ? event.ticketNumber : c.ticketNumber,
                    assignedUser:
                      event.assignedUser !== undefined ? event.assignedUser : c.assignedUser,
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
                  ticketNumber:
                    event.ticketNumber !== undefined ? event.ticketNumber : prev.ticketNumber,
                  assignedUser:
                    event.assignedUser !== undefined ? event.assignedUser : prev.assignedUser,
                }
              : prev
          );
        }
        loadAgents();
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

    const handlePresenceUpdated = () => {
      loadAgents();
    };

    es.addEventListener("connected", handleConnected);
    es.addEventListener("message.created", handleMessageCreated);
    es.addEventListener("conversation.updated", handleConversationUpdated);
    es.addEventListener("contact.updated", handleContactUpdated);
    es.addEventListener("presence.updated", handlePresenceUpdated);
    es.onerror = () => {
      setStreamStatus("reconnecting");
    };

    return () => {
      es.removeEventListener("connected", handleConnected);
      es.removeEventListener("message.created", handleMessageCreated);
      es.removeEventListener("conversation.updated", handleConversationUpdated);
      es.removeEventListener("contact.updated", handleContactUpdated);
      es.removeEventListener("presence.updated", handlePresenceUpdated);
      es.close();
    };
  }, [tenantSlug, loadList, loadDetail, loadAgents]);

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

  useEffect(() => {
    if (mobileView === "chat" && detail) {
      requestAnimationFrame(() => scrollToBottom("auto"));
    }
  }, [mobileView, detail, scrollToBottom]);

  function handleMessagesScroll() {
    const el = messagesContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    isNearBottomRef.current = distanceFromBottom < 100;
  }

  function markRead(conversationId: string) {
    setUnreadIds((prev) => {
      if (!prev.has(conversationId)) return prev;
      const next = new Set(prev);
      next.delete(conversationId);
      return next;
    });
  }

  async function handleManualRefresh() {
    setRefreshing(true);
    try {
      await Promise.all([loadList(), loadDetail()]);
    } finally {
      setRefreshing(false);
    }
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
        markRead(selectedId);
        if (data.message) {
          setDetail((prev) => {
            if (!prev || prev.id !== selectedId) return prev;
            if (prev.messages.some((m) => m.id === data.message.id)) return prev;
            return {
              ...prev,
              status: "HUMAN_HANDOFF",
              needsHumanAttention: false,
              ticketNumber: data.ticketNumber ?? prev.ticketNumber,
              assignedUser: data.assignedUser ?? prev.assignedUser,
              messages: [...prev.messages, data.message],
            };
          });
          loadAgents();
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
      const data = await res.json().catch(() => ({}));
      markRead(selectedId);
      setDetail((prev) =>
        prev && prev.id === selectedId
          ? {
              ...prev,
              status,
              needsHumanAttention: false,
              ticketNumber: data.ticketNumber !== undefined ? data.ticketNumber : prev.ticketNumber,
              assignedUser: data.assignedUser !== undefined ? data.assignedUser : prev.assignedUser,
            }
          : prev
      );
      setConversations((prev) =>
        sortConversations(
          prev.map((c) =>
            c.id === selectedId
              ? {
                  ...c,
                  status,
                  needsHumanAttention: false,
                  ticketNumber:
                    data.ticketNumber !== undefined ? data.ticketNumber : c.ticketNumber,
                  assignedUser:
                    data.assignedUser !== undefined ? data.assignedUser : c.assignedUser,
                }
              : c
          )
        )
      );
      loadAgents();
    }
  }

  async function handleAssignUser(nextUserId: string) {
    if (!selectedId) return;
    const res = await fetch(`/api/tenants/${tenantSlug}/conversations/${selectedId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assignedUserId: nextUserId || null }),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      setDetail((prev) =>
        prev && prev.id === selectedId
          ? {
              ...prev,
              status: data.status ?? prev.status,
              needsHumanAttention: false,
              ticketNumber: data.ticketNumber !== undefined ? data.ticketNumber : prev.ticketNumber,
              assignedUser: data.assignedUser !== undefined ? data.assignedUser : prev.assignedUser,
            }
          : prev
      );
      setConversations((prev) =>
        sortConversations(
          prev.map((c) =>
            c.id === selectedId
              ? {
                  ...c,
                  status: data.status ?? c.status,
                  needsHumanAttention: false,
                  ticketNumber:
                    data.ticketNumber !== undefined ? data.ticketNumber : c.ticketNumber,
                  assignedUser:
                    data.assignedUser !== undefined ? data.assignedUser : c.assignedUser,
                }
              : c
          )
        )
      );
      loadAgents();
    }
  }

  const attentionCount = conversations.filter((c) => c.needsHumanAttention).length;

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
    <div className="flex h-[calc(100dvh-3.5rem)] w-full min-w-0 flex-col lg:h-[calc(100vh-6rem)] lg:gap-5">
      {/* Desktop Header */}
      <div className="hidden shrink-0 lg:block">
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
              onClick={handleManualRefresh}
              className={btnSecondary}
              title="Actualizar ahora"
              aria-label="Actualizar ahora"
            >
              <RefreshCw
                strokeWidth={1.75}
                className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              />
              <span>Actualizar</span>
            </button>
          }
        />
      </div>

      {/* Mobile List Header (hidden while viewing a chat, WhatsApp-style) */}
      <div className={mobileView === "chat" ? "hidden" : "shrink-0 bg-app-card lg:hidden"}>
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-[20px] font-semibold tracking-[-0.02em] text-app-ink">
              {inboxTitle}
            </h1>
            <StatusBadge tone={streamStatus === "live" ? "active" : "warning"} dot>
              {streamStatus === "live" ? "En vivo" : "Reconectando"}
            </StatusBadge>
            {attentionCount > 0 && (
              <StatusBadge tone="warning" className="shrink-0">
                {attentionCount} atención
              </StatusBadge>
            )}
          </div>
          <button
            type="button"
            onClick={handleManualRefresh}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-app-input bg-app-card text-app-ink transition-colors hover:bg-app-raised"
            title="Actualizar ahora"
            aria-label="Actualizar ahora"
          >
            <RefreshCw
              strokeWidth={1.75}
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
          </button>
        </div>

        <UnderlineTabs
          tabs={CHANNEL_TABS}
          activeTab={channelFilter}
          onChange={handleChannelChange}
          className="px-4"
        />
      </div>

      <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 overflow-hidden bg-app-card lg:grid-cols-12 lg:rounded-2xl lg:border lg:border-app-border">
        {/* Conversation list */}
        <div
          className={`${
            mobileView === "chat" ? "hidden lg:flex" : "flex"
          } min-h-0 min-w-0 flex-col overflow-hidden lg:col-span-4 lg:border-r lg:border-app-divider`}
        >
          <div className="no-scrollbar flex shrink-0 items-center gap-1 overflow-x-auto border-b border-app-divider bg-app-card px-3 py-2">
            {(
              [
                { id: "all", label: "Todos" },
                { id: "mine", label: "Mis tickets" },
                { id: "unassigned", label: "Sin asignar" },
                { id: "resolved", label: "Resueltos" },
              ] as const
            ).map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setQueueFilter(q.id)}
                className={`inline-flex h-9 shrink-0 items-center rounded-full px-3 text-[13px] font-medium lg:h-7 lg:px-2.5 lg:text-[12px] transition-colors ${
                  queueFilter === q.id
                    ? "bg-brand-600 text-white"
                    : "text-app-secondary hover:bg-app-raised hover:text-app-ink"
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
          {conversations.length === 0 ? (
            <div className="p-8 text-center text-[14px] text-app-muted">
              No hay conversaciones en este canal
            </div>
          ) : (
            conversations.map((c) => {
              const active = c.id === selectedId;
              const isUnread = unreadIds.has(c.id);
              const statusDotClass = c.needsHumanAttention
                ? "bg-amber-500"
                : c.status === "RESOLVED"
                ? "bg-app-muted"
                : "bg-brand-600";
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(c.id);
                    markRead(c.id);
                    setMobileView("chat");
                  }}
                  className={`flex w-full min-w-0 items-center gap-3 overflow-hidden border-b border-l-2 border-b-app-divider px-4 py-3.5 text-left transition-colors duration-150 ${
                    c.needsHumanAttention ? "border-l-amber-500" : "border-l-transparent"
                  } ${
                    active
                      ? "bg-brand-50/70"
                      : c.needsHumanAttention
                      ? "bg-amber-50/40 hover:bg-amber-50/70 dark:bg-amber-950/20 dark:hover:bg-amber-950/35"
                      : "hover:bg-app-raised/60"
                  }`}
                >
                  <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[13px] font-semibold text-brand-700">
                    {getContactInitials(c.contact.name)}
                    <span
                      className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-app-card ${statusDotClass}`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[14px] font-semibold text-app-ink">
                        {c.ticketNumber ? `#${c.ticketNumber} · ` : ""}
                        {c.contact.name || "Visitante"}
                      </span>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {isUnread && (
                          <span className="inline-flex items-center rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                            Nuevo
                          </span>
                        )}
                        <span className="text-[11px] tabular-nums text-app-muted">
                          {new Date(c.lastMessageAt).toLocaleTimeString("es-MX", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    </div>
                    <p
                      className={`mt-0.5 truncate text-[13px] ${
                        isUnread ? "font-medium text-app-ink" : "text-app-secondary"
                      }`}
                    >
                      {c.messages[0]?.content || "Sin mensajes"}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
                      {c.needsHumanAttention ? (
                        <span className="inline-flex items-center gap-1 font-medium text-amber-800 dark:text-amber-300">
                          <AlertCircle strokeWidth={1.75} className="h-3 w-3" />
                          <span>Requiere humano</span>
                        </span>
                      ) : c.status === "HUMAN_HANDOFF" ? (
                        <span className="font-medium text-amber-800 dark:text-amber-300">
                          Control humano
                        </span>
                      ) : c.status === "RESOLVED" ? (
                        <span className="font-medium text-brand-700">Resuelta</span>
                      ) : (
                        <span className="font-medium text-brand-600">IA activa</span>
                      )}
                      <StatusBadge tone="neutral" className="!px-2 !py-0 text-[10px]">
                        {c.assignedUser
                          ? c.assignedUser.name.split(" ")[0]
                          : c.needsHumanAttention
                          ? "Sin asignar"
                          : c.channel}
                      </StatusBadge>
                    </div>
                  </div>
                </button>
              );
            })
          )}
          </div>
        </div>

        {/* Chat view */}
        <div
          className={`${
            mobileView === "list" ? "hidden lg:flex" : "flex"
          } min-h-0 min-w-0 flex-col overflow-x-hidden bg-app-card lg:col-span-8`}
        >
          {!detail ? (
            <div className="flex flex-1 items-center justify-center p-8 text-[14px] text-app-muted">
              Selecciona una conversación para ver el seguimiento
            </div>
          ) : (
            <>
              {/* Conversation Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-app-divider bg-app-card px-3 py-2.5 sm:px-5 sm:py-3.5">
                <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:min-w-[260px]">
                  <button
                    type="button"
                    onClick={() => setMobileView("list")}
                    aria-label="Volver a conversaciones"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-app-ink transition-colors hover:bg-app-raised lg:hidden"
                  >
                    <ArrowLeft strokeWidth={1.9} className="h-5 w-5" />
                  </button>
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[12px] font-semibold text-brand-700">
                    {getContactInitials(detail.contact.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[14px] font-semibold text-app-ink sm:text-[15px]">
                        {detail.ticketNumber ? `#${detail.ticketNumber} · ` : ""}
                        {detail.contact.name || "Visitante"}
                      </span>
                      <StatusBadge tone="neutral" className="shrink-0">
                        {detail.channel}
                      </StatusBadge>
                    </div>
                    <div className="truncate text-[12px] text-app-muted sm:text-[13px]">
                      <span className="tabular-nums">{detail.contact.phone || "Sin teléfono"}</span> ·{" "}
                      {detail.contact.email || "Sin correo"}
                    </div>
                  </div>
                </div>
                <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:shrink-0 sm:gap-2">
                  <select
                    aria-label="Asignar conversación"
                    value={detail.assignedUser?.id ?? ""}
                    onChange={(e) => handleAssignUser(e.target.value)}
                    className="h-9 min-w-[7rem] flex-1 truncate rounded-full sm:max-w-[170px] sm:flex-none border border-app-input bg-app-card px-2.5 text-[12px] font-medium text-app-ink focus:border-brand-600 focus:outline-none"
                  >
                    <option value="">Sin asignar</option>
                    {agents.map((a) => (
                      <option key={a.userId} value={a.userId}>
                        {a.isOnline ? "●" : a.availabilityStatus === "AWAY" ? "◐" : "○"}{" "}
                        {a.name} ({a.activeChats}/{a.maxConcurrentChats})
                      </option>
                    ))}
                  </select>
                  {detail.status !== "HUMAN_HANDOFF" ? (
                    <button
                      type="button"
                      onClick={() => updateStatus("HUMAN_HANDOFF")}
                      className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-100/80 px-2.5 text-[12px] font-medium text-amber-900 transition-colors hover:bg-amber-200/80 sm:px-3.5 sm:text-[13px]"
                    >
                      <Headphones strokeWidth={1.75} className="h-3.5 w-3.5" />
                      <span>Tomar control</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => updateStatus("AI_ACTIVE")}
                      className={`${btnSoft} !h-9 !px-2.5 !text-[12px] sm:!px-4 sm:!text-[14px]`}
                    >
                      <Bot strokeWidth={1.75} className="h-3.5 w-3.5" />
                      <span>Devolver a IA</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => updateStatus("RESOLVED")}
                    className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-app-input bg-app-card px-2.5 text-[12px] font-medium text-app-ink transition-colors hover:bg-app-raised sm:px-3.5 sm:text-[13px]"
                  >
                    <CheckCircle2 strokeWidth={1.75} className="h-3.5 w-3.5 text-brand-600" />
                    <span>Resolver</span>
                  </button>
                </div>
              </div>

              {detail.needsHumanAttention && detail.handoffReason && (
                <div className="flex items-start gap-2 border-b border-amber-200/70 sm:items-center bg-amber-50/80 px-3.5 py-2 text-[12px] text-amber-950 dark:border-amber-800/40 dark:bg-amber-950/35 dark:text-amber-200 sm:px-5">
                  <AlertCircle strokeWidth={1.75} className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 sm:mt-0 dark:text-amber-400" />
                  <span className="min-w-0 sm:truncate">
                    <span className="font-semibold">Motivo:</span> {detail.handoffReason}
                  </span>
                </div>
              )}

              {/* Messages */}
              <div
                ref={messagesContainerRef}
                onScroll={handleMessagesScroll}
                className="flex-1 space-y-3 overflow-x-hidden overflow-y-auto bg-[#fafbfc] px-3.5 py-4 sm:space-y-3.5 sm:p-6 dark:bg-[#12171d]"
              >
                {detail.messages.map((m) => {
                  const isUser = m.role === "USER";
                  const isHuman = m.role === "HUMAN_AGENT";
                  return (
                    <div
                      key={m.id}
                      className={`flex items-end gap-2 sm:gap-2.5 ${
                        isUser ? "justify-start" : "justify-end"
                      }`}
                    >
                      {isUser && (
                        <div className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full border border-app-border bg-app-card text-app-muted sm:flex">
                          <User strokeWidth={1.6} className="h-4 w-4" />
                        </div>
                      )}
                      <div
                        className={`min-w-0 max-w-[85%] whitespace-pre-wrap break-words [overflow-wrap:anywhere] rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed sm:max-w-[75%] sm:px-4 sm:py-3 ${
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
                className="flex items-center gap-2 border-t border-app-divider bg-app-card px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:gap-2.5 sm:p-4 sm:pb-4"
              >
                <input
                  type="text"
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Responder como asesor..."
                  className="h-10 min-w-0 flex-1 rounded-full border border-app-input bg-white px-4 text-[14px] text-app-ink placeholder:text-app-muted transition-colors focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15 focus:outline-none dark:bg-[#131920]"
                />
                <button
                  type="submit"
                  disabled={sending || !reply.trim()}
                  aria-label="Enviar respuesta"
                  className={`${btnPrimary} h-10 w-10 shrink-0 !px-0 sm:w-auto sm:!px-5`}
                >
                  <Send strokeWidth={1.75} className="h-4 w-4" />
                  <span className="hidden sm:inline">Enviar</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
