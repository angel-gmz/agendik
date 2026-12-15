import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireTenantAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ConversationStatus, MessageRole } from "@prisma/client";
import { dispatchChannelOutbound } from "@/lib/integrations/meta";
import { publishInboxEvent } from "@/lib/realtime";
import { getNextTicketNumber } from "@/lib/handoff";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenantSlug: string; conversationId: string }> }
) {
  try {
    const { tenantSlug, conversationId } = await context.params;
    const { tenant } = await requireTenantAccess(tenantSlug);

    const conversation = await prisma.conversation.findFirst({
      where: { id: conversationId, tenantId: tenant.id },
      include: {
        contact: {
          include: {
            appointments: {
              include: { service: true },
              orderBy: { startsAt: "desc" },
              take: 10,
            },
          },
        },
        assignedUser: { select: { id: true, name: true, email: true } },
        messages: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!conversation) {
      return NextResponse.json({ error: "Conversación no encontrada" }, { status: 404 });
    }

    return NextResponse.json({ conversation });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Error cargando conversación" }, { status: 500 });
  }
}

/**
 * Send human agent reply and automatically switch conversation to HUMAN_HANDOFF
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenantSlug: string; conversationId: string }> }
) {
  try {
    const { tenantSlug, conversationId } = await context.params;
    const { tenant, session } = await requireTenantAccess(tenantSlug);
    const body = await request.json();
    const content = String(body.content || "").trim();

    if (!content) {
      return NextResponse.json({ error: "Mensaje vacío" }, { status: 400 });
    }

    const conversation = await prisma.conversation.findFirst({
      where: { id: conversationId, tenantId: tenant.id },
      include: { contact: true },
    });

    if (!conversation) {
      return NextResponse.json({ error: "Conversación no encontrada" }, { status: 404 });
    }

    const message = await prisma.message.create({
      data: {
        tenantId: tenant.id,
        conversationId: conversation.id,
        role: MessageRole.HUMAN_AGENT,
        content,
      },
    });

    const now = new Date();
    const ticketNumber =
      conversation.ticketNumber ??
      (await prisma.$transaction((tx) => getNextTicketNumber(tx, tenant.id)));

    await prisma.conversation.update({
      where: { id: conversation.id },
      data: {
        status: ConversationStatus.HUMAN_HANDOFF,
        needsHumanAttention: false,
        assignedUserId: session.userId,
        assignedAt: conversation.assignedAt ?? now,
        ticketNumber,
        lastMessageAt: now,
      },
    });

    const assignedUser = {
      id: session.userId,
      name: session.name,
      email: session.email,
    };

    publishInboxEvent({
      type: "message.created",
      tenantId: tenant.id,
      conversationId: conversation.id,
      channel: conversation.channel,
      lastMessageAt: now.toISOString(),
      status: ConversationStatus.HUMAN_HANDOFF,
      needsHumanAttention: false,
      ticketNumber,
      assignedUser,
      message: {
        id: message.id,
        role: message.role,
        content: message.content,
        createdAt: message.createdAt.toISOString(),
        tokensInput: message.tokensInput,
        tokensOutput: message.tokensOutput,
      },
    });

    // Forward reply to WhatsApp / IG / Messenger if external channel
    const externalRecipient =
      conversation.contact.whatsappId ||
      conversation.contact.instagramId ||
      conversation.contact.messengerId;

    if (externalRecipient && conversation.channel !== "WEB") {
      const conn = await prisma.channelConnection.findUnique({
        where: { tenantId_type: { tenantId: tenant.id, type: conversation.channel } },
      });
      await dispatchChannelOutbound({
        connection: conn,
        channel: conversation.channel,
        recipientId: externalRecipient,
        text: content,
      });
    }

    return NextResponse.json({ message, assignedUser, ticketNumber });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Error enviando respuesta" }, { status: 500 });
  }
}

/**
 * Toggle AI_ACTIVE / HUMAN_HANDOFF / RESOLVED and/or reassign conversation
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ tenantSlug: string; conversationId: string }> }
) {
  try {
    const { tenantSlug, conversationId } = await context.params;
    const { tenant, session } = await requireTenantAccess(tenantSlug);
    const body = await request.json();

    const existing = await prisma.conversation.findFirst({
      where: { id: conversationId, tenantId: tenant.id },
      select: { id: true, status: true, assignedUserId: true, ticketNumber: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Conversación no encontrada" }, { status: 404 });
    }

    const hasStatus = body.status !== undefined;
    const hasAssignedUser = body.assignedUserId !== undefined;

    if (!hasStatus && !hasAssignedUser) {
      return NextResponse.json({ error: "Nada que actualizar" }, { status: 400 });
    }

    let nextStatus = existing.status;
    if (hasStatus) {
      const requestedStatus = body.status as ConversationStatus;
      if (!Object.values(ConversationStatus).includes(requestedStatus)) {
        return NextResponse.json({ error: "Estado inválido" }, { status: 400 });
      }
      nextStatus = requestedStatus;
    } else if (hasAssignedUser && body.assignedUserId) {
      nextStatus = ConversationStatus.HUMAN_HANDOFF;
    }

    let nextAssignedUserId: string | null = existing.assignedUserId;
    if (hasAssignedUser) {
      if (body.assignedUserId === null || body.assignedUserId === "") {
        nextAssignedUserId = null;
      } else {
        const candidateId = String(body.assignedUserId);
        const member = await prisma.tenantMembership.findUnique({
          where: {
            tenantId_userId: { tenantId: tenant.id, userId: candidateId },
          },
        });
        if (!member) {
          return NextResponse.json({ error: "Asesor no pertenece al equipo" }, { status: 400 });
        }
        nextAssignedUserId = candidateId;
      }
    } else if (nextStatus === ConversationStatus.HUMAN_HANDOFF) {
      nextAssignedUserId = existing.assignedUserId ?? session.userId;
    } else if (
      nextStatus === ConversationStatus.AI_ACTIVE ||
      nextStatus === ConversationStatus.RESOLVED
    ) {
      nextAssignedUserId = null;
    }

    const now = new Date();
    const ticketNumber =
      existing.ticketNumber ??
      (nextStatus === ConversationStatus.HUMAN_HANDOFF || nextAssignedUserId
        ? await prisma.$transaction((tx) => getNextTicketNumber(tx, tenant.id))
        : null);

    const updated = await prisma.conversation.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        needsHumanAttention: false,
        assignedUserId: nextAssignedUserId,
        assignedAt: nextAssignedUserId ? now : null,
        resolvedAt: nextStatus === ConversationStatus.RESOLVED ? now : null,
        ticketNumber,
      },
      include: {
        assignedUser: { select: { id: true, name: true, email: true } },
      },
    });

    publishInboxEvent({
      type: "conversation.updated",
      tenantId: tenant.id,
      conversationId: updated.id,
      status: updated.status,
      needsHumanAttention: updated.needsHumanAttention,
      ticketNumber: updated.ticketNumber,
      assignedUser: updated.assignedUser,
    });

    return NextResponse.json({
      ok: true,
      status: updated.status,
      assignedUser: updated.assignedUser,
      ticketNumber: updated.ticketNumber,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Error actualizando estado" }, { status: 500 });
  }
}
