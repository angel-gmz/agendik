import { EventEmitter } from "events";

export interface InboxMessagePayload {
  id: string;
  role: string;
  content: string;
  createdAt: string;
  tokensInput: number;
  tokensOutput: number;
}

export interface InboxAssignedUserPayload {
  id: string;
  name: string;
  email: string;
}

export type InboxRealtimeEvent =
  | {
      type: "message.created";
      tenantId: string;
      conversationId: string;
      channel: string;
      lastMessageAt: string;
      status?: "AI_ACTIVE" | "HUMAN_HANDOFF" | "RESOLVED";
      needsHumanAttention?: boolean;
      ticketNumber?: number | null;
      assignedUser?: InboxAssignedUserPayload | null;
      message: InboxMessagePayload;
    }
  | {
      type: "conversation.updated";
      tenantId: string;
      conversationId: string;
      status: "AI_ACTIVE" | "HUMAN_HANDOFF" | "RESOLVED";
      needsHumanAttention: boolean;
      handoffReason?: string | null;
      lastMessageAt?: string;
      ticketNumber?: number | null;
      assignedUser?: InboxAssignedUserPayload | null;
    }
  | {
      type: "contact.updated";
      tenantId: string;
      conversationId: string;
      contact: {
        name?: string | null;
        email?: string | null;
        phone?: string | null;
      };
    }
  | {
      type: "presence.updated";
      tenantId: string;
      userId: string;
      availabilityStatus: "ONLINE" | "AWAY" | "OFFLINE";
      lastSeenAt: string;
    };

const globalForRealtime = globalThis as unknown as {
  inboxEventEmitter: EventEmitter | undefined;
};

function getEmitter(): EventEmitter {
  if (!globalForRealtime.inboxEventEmitter) {
    const emitter = new EventEmitter();
    // Allow many concurrent dashboard tabs/agents across tenants
    emitter.setMaxListeners(500);
    globalForRealtime.inboxEventEmitter = emitter;
  }
  return globalForRealtime.inboxEventEmitter;
}

function tenantChannel(tenantId: string): string {
  return `inbox:${tenantId}`;
}

export function publishInboxEvent(event: InboxRealtimeEvent): void {
  try {
    getEmitter().emit(tenantChannel(event.tenantId), event);
  } catch {
    // Never break message processing if a listener throws
  }
}

export function subscribeTenantInbox(
  tenantId: string,
  listener: (event: InboxRealtimeEvent) => void
): () => void {
  const emitter = getEmitter();
  const channel = tenantChannel(tenantId);
  emitter.on(channel, listener);
  return () => {
    emitter.off(channel, listener);
  };
}
