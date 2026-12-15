import { ConversationStatus, NotificationType, Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { getAvailableAgents } from "./presence";
import { publishInboxEvent, InboxAssignedUserPayload } from "./realtime";
import { recordUsage } from "./usage";
import { dispatchTenantNotification } from "./notifications";

export const DEFAULT_ONLINE_HANDOFF_MSG =
  "Entendido, estoy transfiriendo tu conversación con un asesor humano del equipo. En breve te atenderán.";

export const DEFAULT_OFFLINE_HANDOFF_MSG =
  "En este momento no hay un asesor humano conectado, pero ya registré un ticket pendiente para que el equipo te contacte en cuanto esté disponible. Mientras tanto, puedo seguir ayudándote por aquí.";

export interface AttemptHandoffResult {
  transferred: boolean;
  ticketNumber: number;
  assignedUser: InboxAssignedUserPayload | null;
  replyMessage: string;
  status: ConversationStatus;
}

export async function getNextTicketNumber(
  tx: Prisma.TransactionClient,
  tenantId: string
): Promise<number> {
  const agg = await tx.conversation.aggregate({
    where: { tenantId },
    _max: { ticketNumber: true },
  });
  return (agg._max.ticketNumber ?? 0) + 1;
}

export async function attemptHumanHandoff(params: {
  tenantId: string;
  tenantName: string;
  conversationId: string;
  reason: string;
  contactName?: string | null;
  lastMessage?: string;
  handoffMessage?: string | null;
  offlineHandoffMessage?: string | null;
}): Promise<AttemptHandoffResult> {
  const available = await getAvailableAgents(params.tenantId);
  const now = new Date();

  if (available.length > 0) {
    const winner = available[0];

    const { ticketNumber } = await prisma.$transaction(async (tx) => {
      const existing = await tx.conversation.findUnique({
        where: { id: params.conversationId },
        select: { ticketNumber: true },
      });
      const nextTicket =
        existing?.ticketNumber ?? (await getNextTicketNumber(tx, params.tenantId));

      await tx.conversation.update({
        where: { id: params.conversationId },
        data: {
          status: ConversationStatus.HUMAN_HANDOFF,
          needsHumanAttention: true,
          handoffReason: params.reason,
          assignedUserId: winner.userId,
          assignedAt: now,
          ticketNumber: nextTicket,
        },
      });

      await tx.tenantMembership.update({
        where: { id: winner.membershipId },
        data: { lastAssignedAt: now },
      });

      return { ticketNumber: nextTicket };
    });

    const assignedUser: InboxAssignedUserPayload = {
      id: winner.userId,
      name: winner.name,
      email: winner.email,
    };

    publishInboxEvent({
      type: "conversation.updated",
      tenantId: params.tenantId,
      conversationId: params.conversationId,
      status: ConversationStatus.HUMAN_HANDOFF,
      needsHumanAttention: true,
      handoffReason: params.reason,
      ticketNumber,
      assignedUser,
    });

    await recordUsage(params.tenantId, { humanHandoffCount: 1 });
    await dispatchTenantNotification({
      tenantId: params.tenantId,
      type: NotificationType.HANDOFF,
      subject: `Ticket #${ticketNumber} asignado a ${winner.name} — ${params.tenantName}`,
      body: `Motivo: ${params.reason}\nAsesor asignado: ${winner.name} (${winner.email})\nCliente: ${params.contactName || "Visitante"}\nÚltimo mensaje: ${params.lastMessage || ""}`,
      extraEmail: winner.email,
    });

    const replyMessage =
      params.handoffMessage?.trim() || DEFAULT_ONLINE_HANDOFF_MSG;

    return {
      transferred: true,
      ticketNumber,
      assignedUser,
      replyMessage,
      status: ConversationStatus.HUMAN_HANDOFF,
    };
  }

  // No online agents with capacity: register a pending ticket and keep AI active
  const { ticketNumber } = await prisma.$transaction(async (tx) => {
    const existing = await tx.conversation.findUnique({
      where: { id: params.conversationId },
      select: { ticketNumber: true },
    });
    const nextTicket =
      existing?.ticketNumber ?? (await getNextTicketNumber(tx, params.tenantId));

    await tx.conversation.update({
      where: { id: params.conversationId },
      data: {
        status: ConversationStatus.AI_ACTIVE,
        needsHumanAttention: true,
        handoffReason: params.reason,
        assignedUserId: null,
        ticketNumber: nextTicket,
      },
    });

    return { ticketNumber: nextTicket };
  });

  publishInboxEvent({
    type: "conversation.updated",
    tenantId: params.tenantId,
    conversationId: params.conversationId,
    status: ConversationStatus.AI_ACTIVE,
    needsHumanAttention: true,
    handoffReason: params.reason,
    ticketNumber,
    assignedUser: null,
  });

  await recordUsage(params.tenantId, { humanHandoffCount: 1 });
  await dispatchTenantNotification({
    tenantId: params.tenantId,
    type: NotificationType.HANDOFF,
    subject: `Ticket pendiente #${ticketNumber} (sin asesores en línea) — ${params.tenantName}`,
    body: `No había asesores disponibles en línea.\nMotivo: ${params.reason}\nCliente: ${params.contactName || "Visitante"}\nÚltimo mensaje: ${params.lastMessage || ""}`,
  });

  const baseOfflineMsg =
    params.offlineHandoffMessage?.trim() || DEFAULT_OFFLINE_HANDOFF_MSG;
  const replyMessage = baseOfflineMsg.includes("#")
    ? baseOfflineMsg
    : `${baseOfflineMsg} (Ticket #${ticketNumber})`;

  return {
    transferred: false,
    ticketNumber,
    assignedUser: null,
    replyMessage,
    status: ConversationStatus.AI_ACTIVE,
  };
}
