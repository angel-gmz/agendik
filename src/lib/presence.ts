import { AgentAvailabilityStatus, ConversationStatus, TenantRole } from "@prisma/client";
import { prisma } from "./prisma";
import { publishInboxEvent } from "./realtime";

export const PRESENCE_TTL_MS = 60_000;

export interface TenantAgentLoad {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  role: TenantRole;
  availabilityStatus: AgentAvailabilityStatus;
  lastSeenAt: Date | null;
  lastAssignedAt: Date | null;
  maxConcurrentChats: number;
  activeChats: number;
  isOnline: boolean;
  hasCapacity: boolean;
}

export type AvailableAgent = TenantAgentLoad;

export function isEffectivelyOnline(
  member: { availabilityStatus: AgentAvailabilityStatus; lastSeenAt: Date | null },
  now = Date.now()
): boolean {
  if (member.availabilityStatus !== AgentAvailabilityStatus.ONLINE) return false;
  if (!member.lastSeenAt) return false;
  return now - member.lastSeenAt.getTime() <= PRESENCE_TTL_MS;
}

export async function getTenantAgentsWithLoad(tenantId: string): Promise<TenantAgentLoad[]> {
  const [memberships, activeCounts] = await Promise.all([
    prisma.tenantMembership.findMany({
      where: { tenantId },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.conversation.groupBy({
      by: ["assignedUserId"],
      where: {
        tenantId,
        status: ConversationStatus.HUMAN_HANDOFF,
        assignedUserId: { not: null },
      },
      _count: { _all: true },
    }),
  ]);

  const countByUser = new Map<string, number>();
  for (const row of activeCounts) {
    if (row.assignedUserId) {
      countByUser.set(row.assignedUserId, row._count._all);
    }
  }

  const now = Date.now();
  return memberships.map((m) => {
    const activeChats = countByUser.get(m.userId) ?? 0;
    const isOnline = isEffectivelyOnline(
      { availabilityStatus: m.availabilityStatus, lastSeenAt: m.lastSeenAt },
      now
    );
    return {
      membershipId: m.id,
      userId: m.userId,
      name: m.user.name,
      email: m.user.email,
      role: m.role,
      availabilityStatus: m.availabilityStatus,
      lastSeenAt: m.lastSeenAt,
      lastAssignedAt: m.lastAssignedAt,
      maxConcurrentChats: m.maxConcurrentChats,
      activeChats,
      isOnline,
      hasCapacity: activeChats < m.maxConcurrentChats,
    };
  });
}

export async function getAvailableAgents(tenantId: string): Promise<AvailableAgent[]> {
  const agents = await getTenantAgentsWithLoad(tenantId);
  return agents
    .filter((a) => a.isOnline && a.hasCapacity)
    .sort((a, b) => {
      if (a.activeChats !== b.activeChats) {
        return a.activeChats - b.activeChats;
      }
      const aTime = a.lastAssignedAt ? a.lastAssignedAt.getTime() : 0;
      const bTime = b.lastAssignedAt ? b.lastAssignedAt.getTime() : 0;
      if (aTime !== bTime) {
        return aTime - bTime;
      }
      return a.userId.localeCompare(b.userId);
    });
}

export async function updateAgentPresence(params: {
  tenantId: string;
  userId: string;
  status?: AgentAvailabilityStatus;
  touchOnly?: boolean;
}) {
  const now = new Date();
  const membership = await prisma.tenantMembership.findUnique({
    where: {
      tenantId_userId: {
        tenantId: params.tenantId,
        userId: params.userId,
      },
    },
  });
  if (!membership) return null;

  const nextStatus = params.touchOnly
    ? membership.availabilityStatus
    : params.status ?? AgentAvailabilityStatus.ONLINE;

  const updated = await prisma.tenantMembership.update({
    where: { id: membership.id },
    data: {
      lastSeenAt: now,
      ...(params.touchOnly ? {} : { availabilityStatus: nextStatus }),
    },
  });

  publishInboxEvent({
    type: "presence.updated",
    tenantId: params.tenantId,
    userId: params.userId,
    availabilityStatus: updated.availabilityStatus,
    lastSeenAt: now.toISOString(),
  });

  return updated;
}

export async function markUserOfflineEverywhere(userId: string): Promise<void> {
  const memberships = await prisma.tenantMembership.findMany({
    where: { userId },
    select: { id: true, tenantId: true },
  });
  if (memberships.length === 0) return;

  const now = new Date();
  await prisma.tenantMembership.updateMany({
    where: { userId },
    data: {
      availabilityStatus: AgentAvailabilityStatus.OFFLINE,
    },
  });

  for (const m of memberships) {
    publishInboxEvent({
      type: "presence.updated",
      tenantId: m.tenantId,
      userId,
      availabilityStatus: "OFFLINE",
      lastSeenAt: now.toISOString(),
    });
  }
}
