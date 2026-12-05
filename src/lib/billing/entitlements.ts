import { ChannelType, Plan, SubscriptionStatus } from "@prisma/client";
import { prisma } from "../prisma";
import { decryptSecret } from "../crypto";
import { getTenantUsageSummary } from "../usage";

export interface EntitlementCheck {
  allowed: boolean;
  reason?: string;
}

export interface SubscriptionAccessStatus {
  isTrialing: boolean;
  isTrialExpired: boolean;
  trialDaysRemaining: number | null;
  hasActiveAccess: boolean;
}

export function getSubscriptionAccessStatus(tenant: {
  subscriptionStatus: SubscriptionStatus;
  trialEndsAt: Date | null;
}): SubscriptionAccessStatus {
  const now = Date.now();
  const isTrialing = tenant.subscriptionStatus === SubscriptionStatus.TRIALING;

  if (isTrialing) {
    if (!tenant.trialEndsAt) {
      return {
        isTrialing: true,
        isTrialExpired: false,
        trialDaysRemaining: 14,
        hasActiveAccess: true,
      };
    }
    const diffMs = tenant.trialEndsAt.getTime() - now;
    const isTrialExpired = diffMs <= 0;
    const trialDaysRemaining = isTrialExpired
      ? 0
      : Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
    return {
      isTrialing: true,
      isTrialExpired,
      trialDaysRemaining,
      hasActiveAccess: !isTrialExpired,
    };
  }

  return {
    isTrialing: false,
    isTrialExpired: false,
    trialDaysRemaining: null,
    hasActiveAccess: tenant.subscriptionStatus === SubscriptionStatus.ACTIVE,
  };
}

export async function canActivateChannel(
  tenantId: string,
  plan: Plan,
  targetType: ChannelType
): Promise<EntitlementCheck> {
  const existing = await prisma.channelConnection.findUnique({
    where: { tenantId_type: { tenantId, type: targetType } },
  });

  if (existing?.isActive) {
    return { allowed: true };
  }

  const activeCount = await prisma.channelConnection.count({
    where: { tenantId, isActive: true },
  });

  if (activeCount >= plan.maxChannels) {
    return {
      allowed: false,
      reason: `Tu plan ${plan.name} permite hasta ${plan.maxChannels} canales activos. Actualiza tu plan en Plan y Facturación para activar más canales.`,
    };
  }

  return { allowed: true };
}

export async function canAddKnowledgeDoc(
  tenantId: string,
  plan: Plan
): Promise<EntitlementCheck> {
  const docCount = await prisma.knowledgeDocument.count({ where: { tenantId } });
  if (docCount >= plan.maxKnowledgeDocs) {
    return {
      allowed: false,
      reason: `Has alcanzado el límite de ${plan.maxKnowledgeDocs} documentos de tu plan ${plan.name}. Actualiza tu plan para subir más.`,
    };
  }
  return { allowed: true };
}

export function canUseByok(plan: Plan): EntitlementCheck {
  if (!plan.allowByok) {
    return {
      allowed: false,
      reason: `Tu plan ${plan.name} no incluye BYOK (tu propia API Key). Actualiza al plan Pro o Enterprise.`,
    };
  }
  return { allowed: true };
}

export function canUseGoogleCalendar(plan: Plan): EntitlementCheck {
  if (!plan.allowGoogleCalendar) {
    return {
      allowed: false,
      reason: `Tu plan ${plan.name} no incluye sincronización con Google Calendar. Actualiza tu plan.`,
    };
  }
  return { allowed: true };
}

export async function canInviteMember(
  tenantId: string,
  plan: Plan
): Promise<EntitlementCheck> {
  const [membersCount, pendingInvitationsCount] = await Promise.all([
    prisma.tenantMembership.count({ where: { tenantId } }),
    prisma.tenantInvitation.count({
      where: {
        tenantId,
        acceptedAt: null,
        expiresAt: { gt: new Date() },
      },
    }),
  ]);

  if (membersCount + pendingInvitationsCount >= plan.maxTeamMembers) {
    return {
      allowed: false,
      reason: `Tu plan ${plan.name} permite hasta ${plan.maxTeamMembers} miembros de equipo (${membersCount} activos y ${pendingInvitationsCount} invitaciones pendientes). Actualiza tu plan o revoca una invitación para agregar más asesores.`,
    };
  }
  return { allowed: true };
}

export async function canAddMemberOnAccept(
  tenantId: string,
  plan: Plan
): Promise<EntitlementCheck> {
  const membersCount = await prisma.tenantMembership.count({ where: { tenantId } });
  if (membersCount >= plan.maxTeamMembers) {
    return {
      allowed: false,
      reason: `Este equipo alcanzó el límite de ${plan.maxTeamMembers} miembros del plan ${plan.name}.`,
    };
  }
  return { allowed: true };
}

export async function getTenantResourceCounts(tenantId: string) {
  const [activeChannels, knowledgeDocs, teamMembers] = await Promise.all([
    prisma.channelConnection.count({ where: { tenantId, isActive: true } }),
    prisma.knowledgeDocument.count({ where: { tenantId } }),
    prisma.tenantMembership.count({ where: { tenantId } }),
  ]);

  return { activeChannels, knowledgeDocs, teamMembers };
}

export interface DowngradeResourceImpact {
  activeChannels: number;
  maxChannels: number;
  excessChannels: number;
  knowledgeDocs: number;
  maxKnowledgeDocs: number;
  excessKnowledgeDocs: number;
  teamMembers: number;
  maxTeamMembers: number;
  excessTeamMembers: number;
  monthlyMessagesUsed: number;
  targetMessageLimit: number;
  exceedsMonthlyMessages: boolean;
  monthlyTokensUsed: number;
  targetTokenLimit: number;
  exceedsMonthlyTokens: boolean;
  losesByok: boolean;
  losesCustomDomain: boolean;
  blockedByChannels: boolean;
  blockReason: string | null;
}

export async function getDowngradeResourceImpact(
  tenantId: string,
  currentPlan: Plan,
  targetPlan: Plan
): Promise<DowngradeResourceImpact> {
  const [counts, usage, tenantInfo] = await Promise.all([
    getTenantResourceCounts(tenantId),
    getTenantUsageSummary(tenantId),
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        customDomain: true,
        agentConfig: { select: { byokApiKeyEncrypted: true } },
      },
    }),
  ]);

  const excessChannels = Math.max(0, counts.activeChannels - targetPlan.maxChannels);
  const excessKnowledgeDocs = Math.max(0, counts.knowledgeDocs - targetPlan.maxKnowledgeDocs);
  const excessTeamMembers = Math.max(0, counts.teamMembers - targetPlan.maxTeamMembers);
  const blockedByChannels = excessChannels > 0;

  return {
    activeChannels: counts.activeChannels,
    maxChannels: targetPlan.maxChannels,
    excessChannels,
    knowledgeDocs: counts.knowledgeDocs,
    maxKnowledgeDocs: targetPlan.maxKnowledgeDocs,
    excessKnowledgeDocs,
    teamMembers: counts.teamMembers,
    maxTeamMembers: targetPlan.maxTeamMembers,
    excessTeamMembers,
    monthlyMessagesUsed: usage.messagesCount,
    targetMessageLimit: targetPlan.monthlyMessageLimit,
    exceedsMonthlyMessages: usage.messagesCount >= targetPlan.monthlyMessageLimit,
    monthlyTokensUsed: usage.totalTokens,
    targetTokenLimit: targetPlan.monthlyTokenLimit,
    exceedsMonthlyTokens: usage.totalTokens >= targetPlan.monthlyTokenLimit,
    losesByok: Boolean(
      currentPlan.allowByok &&
        !targetPlan.allowByok &&
        decryptSecret(tenantInfo?.agentConfig?.byokApiKeyEncrypted)
    ),
    losesCustomDomain: Boolean(
      currentPlan.code === "ENTERPRISE" &&
        targetPlan.code !== "ENTERPRISE" &&
        tenantInfo?.customDomain
    ),
    blockedByChannels,
    blockReason: blockedByChannels
      ? `Actualmente tienes ${counts.activeChannels} canales activos y el plan ${targetPlan.name} permite hasta ${targetPlan.maxChannels}. Desactiva ${excessChannels} ${
          excessChannels === 1 ? "canal" : "canales"
        } antes de cambiar a este plan.`
      : null,
  };
}
