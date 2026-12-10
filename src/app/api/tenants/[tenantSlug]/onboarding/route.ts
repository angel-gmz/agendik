import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireTenantAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ChannelType, Prisma } from "@prisma/client";
import { isGoogleOAuthConfigured } from "@/lib/integrations/google-calendar";
import { getMetaEmbeddedSignupConfig } from "@/lib/integrations/meta";

export const dynamic = "force-dynamic";

export interface OnboardingState {
  currentStep?: number;
  profileConfirmed?: boolean;
  scheduleConfirmed?: boolean;
  knowledgeReviewed?: boolean;
  channelsReviewed?: boolean;
}

function parseOnboardingState(raw: unknown): OnboardingState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const obj = raw as Record<string, unknown>;
  return {
    currentStep:
      typeof obj.currentStep === "number" && obj.currentStep >= 1 && obj.currentStep <= 5
        ? obj.currentStep
        : undefined,
    profileConfirmed: Boolean(obj.profileConfirmed),
    scheduleConfirmed: Boolean(obj.scheduleConfirmed),
    knowledgeReviewed: Boolean(obj.knowledgeReviewed),
    channelsReviewed: Boolean(obj.channelsReviewed),
  };
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { tenant } = await requireTenantAccess(tenantSlug);

    const [
      agentConfig,
      services,
      availabilityRules,
      faqs,
      documents,
      googleCalendar,
      whatsappChannel,
      totalConversations,
    ] = await Promise.all([
      prisma.agentConfig.findUnique({
        where: { tenantId: tenant.id },
        select: {
          agentName: true,
          tone: true,
          greetingMessage: true,
        },
      }),
      prisma.service.findMany({
        where: { tenantId: tenant.id, isActive: true },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          durationMinutes: true,
          priceCents: true,
          currency: true,
        },
      }),
      prisma.availabilityRule.findMany({
        where: { tenantId: tenant.id },
        orderBy: { dayOfWeek: "asc" },
        select: {
          dayOfWeek: true,
          startTime: true,
          endTime: true,
          isActive: true,
        },
      }),
      prisma.faqItem.findMany({
        where: { tenantId: tenant.id, isActive: true },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          question: true,
          answer: true,
          category: true,
        },
      }),
      prisma.knowledgeDocument.findMany({
        where: { tenantId: tenant.id },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          title: true,
          sourceType: true,
          status: true,
          chunkCount: true,
        },
      }),
      prisma.googleCalendarConnection.findUnique({
        where: { tenantId: tenant.id },
        select: {
          googleEmail: true,
        },
      }),
      prisma.channelConnection.findUnique({
        where: { tenantId_type: { tenantId: tenant.id, type: ChannelType.WHATSAPP } },
        select: {
          name: true,
          isActive: true,
          phoneNumberId: true,
          accessTokenEncrypted: true,
        },
      }),
      prisma.conversation.count({ where: { tenantId: tenant.id } }),
    ]);

    return NextResponse.json({
      tenant: {
        name: tenant.name,
        slug: tenant.slug,
        description: tenant.description || "",
        phone: tenant.phone || "",
        address: tenant.address || "",
        timezone: tenant.timezone,
        primaryColor: tenant.primaryColor,
        onboardingCompletedAt: tenant.onboardingCompletedAt,
        onboardingState: parseOnboardingState(tenant.onboardingStateJson),
      },
      agentConfig: agentConfig || {
        agentName: `Asistente de ${tenant.name}`,
        tone: "profesional y cercano",
        greetingMessage: "",
      },
      services,
      availabilityRules,
      faqs,
      documents,
      googleCalendar: googleCalendar
        ? { connected: true, googleEmail: googleCalendar.googleEmail || undefined }
        : { connected: false },
      googleOAuthConfigured: isGoogleOAuthConfigured(),
      whatsapp: {
        connected: Boolean(
          whatsappChannel?.isActive &&
            whatsappChannel?.phoneNumberId &&
            whatsappChannel?.accessTokenEncrypted
        ),
        name: whatsappChannel?.name || "WhatsApp Business",
        phoneNumberId: whatsappChannel?.phoneNumberId || "",
      },
      metaEmbeddedSignup: getMetaEmbeddedSignupConfig(),
      totalConversations,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Error cargando onboarding" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { tenant } = await requireTenantAccess(tenantSlug, ["OWNER", "ADMIN"]);
    const body = (await request.json()) as {
      state?: OnboardingState;
      completed?: boolean;
    };

    const currentState = parseOnboardingState(tenant.onboardingStateJson);
    const incoming = body.state && typeof body.state === "object" ? body.state : {};

    const nextState: OnboardingState = {
      ...currentState,
      ...(incoming.currentStep !== undefined
        ? {
            currentStep: Math.min(5, Math.max(1, Math.round(Number(incoming.currentStep) || 1))),
          }
        : {}),
      ...(incoming.profileConfirmed !== undefined
        ? { profileConfirmed: Boolean(incoming.profileConfirmed) }
        : {}),
      ...(incoming.scheduleConfirmed !== undefined
        ? { scheduleConfirmed: Boolean(incoming.scheduleConfirmed) }
        : {}),
      ...(incoming.knowledgeReviewed !== undefined
        ? { knowledgeReviewed: Boolean(incoming.knowledgeReviewed) }
        : {}),
      ...(incoming.channelsReviewed !== undefined
        ? { channelsReviewed: Boolean(incoming.channelsReviewed) }
        : {}),
    };

    const data: Prisma.TenantUpdateInput = {
      onboardingStateJson: nextState as Prisma.InputJsonValue,
    };

    if (body.completed === true) {
      data.onboardingCompletedAt = new Date();
    } else if (body.completed === false) {
      data.onboardingCompletedAt = null;
    }

    const updated = await prisma.tenant.update({
      where: { id: tenant.id },
      data,
      select: {
        onboardingCompletedAt: true,
        onboardingStateJson: true,
      },
    });

    return NextResponse.json({
      ok: true,
      onboardingCompletedAt: updated.onboardingCompletedAt,
      onboardingState: parseOnboardingState(updated.onboardingStateJson),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Error guardando progreso de onboarding" }, { status: 500 });
  }
}
