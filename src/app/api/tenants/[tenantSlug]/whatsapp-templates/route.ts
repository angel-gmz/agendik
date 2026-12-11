import { NextRequest, NextResponse } from "next/server";
import { ChannelType } from "@prisma/client";
import { AuthError, requireTenantAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  createWhatsAppTemplate,
  deleteWhatsAppTemplate,
  listWhatsAppTemplates,
} from "@/lib/integrations/meta";

const ALLOWED_CATEGORIES = new Set(["UTILITY", "MARKETING", "AUTHENTICATION"]);

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { tenant } = await requireTenantAccess(tenantSlug);

    const connection = await prisma.channelConnection.findUnique({
      where: {
        tenantId_type: { tenantId: tenant.id, type: ChannelType.WHATSAPP },
      },
    });

    if (!connection || !connection.accessTokenEncrypted) {
      return NextResponse.json({
        configured: false,
        hasWabaId: false,
        wabaId: "",
        templates: [],
      });
    }

    const wabaId = (connection.externalAccountId || "").trim();
    if (!wabaId) {
      return NextResponse.json({
        configured: true,
        hasWabaId: false,
        wabaId: "",
        templates: [],
      });
    }

    const res = await listWhatsAppTemplates({ connection, wabaId });
    if (!res.ok) {
      return NextResponse.json(
        {
          configured: true,
          hasWabaId: true,
          wabaId,
          templates: [],
          error: res.error,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      configured: true,
      hasWabaId: true,
      wabaId,
      templates: res.templates,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error cargando plantillas de WhatsApp" },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { tenant } = await requireTenantAccess(tenantSlug, ["OWNER", "ADMIN"]);
    const body = await request.json();

    const name = String(body.name || "").trim();
    const bodyText = String(body.bodyText || "").trim();
    const language = String(body.language || "es_MX").trim();
    const categoryRaw = String(body.category || "UTILITY").trim().toUpperCase();
    const exampleValues = Array.isArray(body.exampleValues)
      ? body.exampleValues.map((v: unknown) => String(v ?? ""))
      : undefined;

    if (!name || !bodyText) {
      return NextResponse.json(
        { error: "El nombre y el cuerpo de la plantilla son obligatorios." },
        { status: 400 }
      );
    }

    if (!ALLOWED_CATEGORIES.has(categoryRaw)) {
      return NextResponse.json(
        { error: "Categoría inválida. Usa UTILITY, MARKETING o AUTHENTICATION." },
        { status: 400 }
      );
    }

    const connection = await prisma.channelConnection.findUnique({
      where: {
        tenantId_type: { tenantId: tenant.id, type: ChannelType.WHATSAPP },
      },
    });

    if (!connection || !connection.accessTokenEncrypted) {
      return NextResponse.json(
        {
          error:
            "Primero configura el token de acceso de WhatsApp en Configuración avanzada / manual.",
        },
        { status: 400 }
      );
    }

    const effectiveWabaId = String(body.wabaId || connection.externalAccountId || "").trim();
    if (!effectiveWabaId) {
      return NextResponse.json(
        { error: "Ingresa el WABA ID (Identificador de cuenta de WhatsApp Business)." },
        { status: 400 }
      );
    }

    if (effectiveWabaId !== (connection.externalAccountId || "").trim()) {
      await prisma.channelConnection.update({
        where: { id: connection.id },
        data: { externalAccountId: effectiveWabaId },
      });
    }

    const result = await createWhatsAppTemplate({
      connection,
      wabaId: effectiveWabaId,
      name,
      category: categoryRaw as "UTILITY" | "MARKETING" | "AUTHENTICATION",
      language,
      bodyText,
      exampleValues,
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error || "No se pudo crear la plantilla en Meta." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        template: {
          id: result.id || "",
          name: result.name || name,
          status: result.status || "PENDING",
          category: result.category || categoryRaw,
          language: result.language || language,
          bodyText,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error creando plantilla de WhatsApp" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ tenantSlug: string }> }
) {
  try {
    const { tenantSlug } = await context.params;
    const { tenant } = await requireTenantAccess(tenantSlug, ["OWNER", "ADMIN"]);

    const name = request.nextUrl.searchParams.get("name")?.trim() || "";
    if (!name) {
      return NextResponse.json(
        { error: "Falta el nombre de la plantilla a eliminar." },
        { status: 400 }
      );
    }

    const connection = await prisma.channelConnection.findUnique({
      where: {
        tenantId_type: { tenantId: tenant.id, type: ChannelType.WHATSAPP },
      },
    });

    if (!connection || !connection.accessTokenEncrypted || !connection.externalAccountId) {
      return NextResponse.json(
        { error: "WhatsApp no está configurado por completo para eliminar plantillas." },
        { status: 400 }
      );
    }

    const result = await deleteWhatsAppTemplate({ connection, name });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error || "No se pudo eliminar la plantilla en WhatsApp." },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Error eliminando plantilla de WhatsApp" },
      { status: 500 }
    );
  }
}
