import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireTenantAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret, maskSecret } from "@/lib/crypto";
import { canUseByok } from "@/lib/billing/entitlements";
import {
  getPlatformDefaultModel,
  getPlatformDefaultProvider,
  normalizeAiModel,
} from "@/lib/ai/provider";
import { AiProvider } from "@prisma/client";
import {
  BUSINESS_NAME_VALIDATION_ERROR,
  validateHexColor,
  validateOptionalEmail,
  validateOptionalPhone,
  validateRequiredName,
  validateTimezone,
} from "@/lib/validation";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { tenant } = await requireTenantAccess(tenantSlug);
    const config = await prisma.agentConfig.findUnique({
      where: { tenantId: tenant.id },
    });

    const hasPlatformOpenAi = Boolean(process.env.OPENAI_API_KEY);
    const hasPlatformGoogle = Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY);
    const byokRaw = decryptSecret(config?.byokApiKeyEncrypted);
    const hasByokKey = Boolean(byokRaw);
    const canSelectModel = Boolean(tenant.plan.allowByok && hasByokKey);

    const managedProvider = getPlatformDefaultProvider();
    const managedModel = getPlatformDefaultModel(managedProvider);

    const effectiveProvider = canSelectModel && config ? config.provider : managedProvider;
    const effectiveModel =
      canSelectModel && config
        ? normalizeAiModel(config.provider, config.model)
        : managedModel;

    return NextResponse.json({
      tenant: {
        name: tenant.name,
        slug: tenant.slug,
        description: tenant.description || "",
        timezone: tenant.timezone,
        email: tenant.email || "",
        phone: tenant.phone || "",
        website: tenant.website || "",
        address: tenant.address || "",
        primaryColor: tenant.primaryColor,
        allowByok: tenant.plan.allowByok,
      },
      agentConfig: config
        ? {
            agentName: config.agentName,
            systemPrompt: config.systemPrompt,
            tone: config.tone,
            greetingMessage: config.greetingMessage,
            handoffMessage: config.handoffMessage,
            offlineHandoffMessage: config.offlineHandoffMessage,
            provider: effectiveProvider,
            model: effectiveModel,
            temperature: config.temperature,
            isActive: config.isActive,
            autoEscalateOnUnknown: config.autoEscalateOnUnknown,
            hasByokKey,
            byokKeyMasked: maskSecret(byokRaw),
          }
        : null,
      runtimeStatus: {
        hasPlatformOpenAi,
        hasPlatformGoogle,
        managedProvider,
        managedModel,
        canSelectModel,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Error obteniendo configuración" }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { tenant } = await requireTenantAccess(tenantSlug, ["OWNER", "ADMIN"]);
    const body = await request.json();

    if (body.tenant) {
      let validatedName = tenant.name;
      if (body.tenant.name !== undefined) {
        try {
          validatedName = validateRequiredName(
            typeof body.tenant.name === "string" || body.tenant.name === null
              ? body.tenant.name
              : String(body.tenant.name),
            BUSINESS_NAME_VALIDATION_ERROR
          );
        } catch (err) {
          return NextResponse.json(
            { error: err instanceof Error ? err.message : BUSINESS_NAME_VALIDATION_ERROR },
            { status: 400 }
          );
        }
      }

      let validatedEmail: string | null | undefined = undefined;
      if (body.tenant.email !== undefined) {
        try {
          validatedEmail = validateOptionalEmail(
            typeof body.tenant.email === "string" || body.tenant.email === null
              ? body.tenant.email
              : String(body.tenant.email)
          );
        } catch (err) {
          return NextResponse.json(
            { error: err instanceof Error ? err.message : "Correo inválido" },
            { status: 400 }
          );
        }
      }

      let validatedPhone: string | null | undefined = undefined;
      if (body.tenant.phone !== undefined) {
        try {
          validatedPhone = validateOptionalPhone(
            typeof body.tenant.phone === "string" || body.tenant.phone === null
              ? body.tenant.phone
              : String(body.tenant.phone)
          );
        } catch (err) {
          return NextResponse.json(
            { error: err instanceof Error ? err.message : "Teléfono inválido" },
            { status: 400 }
          );
        }
      }

      let validatedTimezone = tenant.timezone;
      if (body.tenant.timezone !== undefined) {
        try {
          validatedTimezone = validateTimezone(
            typeof body.tenant.timezone === "string" || body.tenant.timezone === null
              ? body.tenant.timezone
              : String(body.tenant.timezone)
          );
        } catch (err) {
          return NextResponse.json(
            { error: err instanceof Error ? err.message : "Zona horaria inválida" },
            { status: 400 }
          );
        }
      }

      let validatedColor = tenant.primaryColor;
      if (body.tenant.primaryColor !== undefined) {
        try {
          validatedColor = validateHexColor(
            typeof body.tenant.primaryColor === "string" || body.tenant.primaryColor === null
              ? body.tenant.primaryColor
              : String(body.tenant.primaryColor)
          );
        } catch (err) {
          return NextResponse.json(
            { error: err instanceof Error ? err.message : "Color inválido" },
            { status: 400 }
          );
        }
      }

      await prisma.tenant.update({
        where: { id: tenant.id },
        data: {
          name: validatedName,
          description: body.tenant.description ?? undefined,
          timezone: validatedTimezone,
          email: body.tenant.email !== undefined ? validatedEmail : undefined,
          phone: body.tenant.phone !== undefined ? validatedPhone : undefined,
          website: body.tenant.website ?? undefined,
          address: body.tenant.address ?? undefined,
          primaryColor: validatedColor,
        },
      });
    }

    if (body.agentConfig) {
      const ac = body.agentConfig;
      const existing = await prisma.agentConfig.findUnique({
        where: { tenantId: tenant.id },
        select: { byokApiKeyEncrypted: true },
      });

      let byokUpdate: string | null | undefined = undefined;
      let willHaveByok = Boolean(decryptSecret(existing?.byokApiKeyEncrypted));

      if (ac.clearByokKey === true) {
        byokUpdate = null;
        willHaveByok = false;
      } else if (typeof ac.byokApiKey === "string") {
        if (ac.byokApiKey.trim() === "") {
          byokUpdate = null;
          willHaveByok = false;
        } else {
          const byokCheck = canUseByok(tenant.plan);
          if (!byokCheck.allowed) {
            return NextResponse.json({ error: byokCheck.reason }, { status: 403 });
          }
          byokUpdate = encryptSecret(ac.byokApiKey.trim());
          willHaveByok = true;
        }
      }

      const managedProvider = getPlatformDefaultProvider();
      const managedModel = getPlatformDefaultModel(managedProvider);
      const canCustomizeModel = Boolean(tenant.plan.allowByok && willHaveByok);

      const nextProvider = canCustomizeModel
        ? ac.provider === "GOOGLE"
          ? AiProvider.GOOGLE
          : AiProvider.OPENAI
        : managedProvider;
      const nextModel = canCustomizeModel
        ? normalizeAiModel(nextProvider, ac.model)
        : managedModel;

      await prisma.agentConfig.upsert({
        where: { tenantId: tenant.id },
        create: {
          tenantId: tenant.id,
          agentName: ac.agentName || "Asistente Virtual",
          systemPrompt: ac.systemPrompt || "",
          tone: ac.tone || "profesional",
          greetingMessage: ac.greetingMessage || "¡Hola!",
          handoffMessage: ac.handoffMessage || "Te transfiero con un asesor.",
          ...(ac.offlineHandoffMessage !== undefined
            ? { offlineHandoffMessage: ac.offlineHandoffMessage }
            : {}),
          provider: nextProvider,
          model: nextModel,
          temperature: Number(ac.temperature ?? 0.3),
          isActive: Boolean(ac.isActive ?? true),
          autoEscalateOnUnknown: Boolean(ac.autoEscalateOnUnknown ?? true),
          byokApiKeyEncrypted: byokUpdate ?? null,
        },
        update: {
          agentName: ac.agentName,
          systemPrompt: ac.systemPrompt,
          tone: ac.tone,
          greetingMessage: ac.greetingMessage,
          handoffMessage: ac.handoffMessage,
          ...(ac.offlineHandoffMessage !== undefined
            ? { offlineHandoffMessage: ac.offlineHandoffMessage }
            : {}),
          provider: nextProvider,
          model: nextModel,
          temperature: Number(ac.temperature ?? 0.3),
          isActive: Boolean(ac.isActive ?? true),
          autoEscalateOnUnknown: Boolean(ac.autoEscalateOnUnknown ?? true),
          ...(byokUpdate !== undefined ? { byokApiKeyEncrypted: byokUpdate } : {}),
        },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Error guardando configuración" }, { status: 500 });
  }
}
