import { NextRequest, NextResponse } from "next/server";
import { ChannelType } from "@prisma/client";
import { AuthError, requireTenantAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/crypto";
import { canActivateChannel } from "@/lib/billing/entitlements";
import {
  exchangeMetaEmbeddedCode,
  fetchWabaPhoneNumbers,
  registerWhatsAppPhoneNumber,
  resolveWabaIdFromToken,
  subscribeWabaToApp,
} from "@/lib/integrations/meta";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const tenantSlug = String(body.tenantSlug || "").trim();
    const code = String(body.code || "").trim();
    let wabaId = body.wabaId ? String(body.wabaId).trim() : "";
    let phoneNumberId = body.phoneNumberId ? String(body.phoneNumberId).trim() : "";

    if (!tenantSlug || !code) {
      return NextResponse.json(
        { error: "Faltan datos para completar la conexión con WhatsApp (tenantSlug o code)." },
        { status: 400 }
      );
    }

    const { tenant } = await requireTenantAccess(tenantSlug, ["OWNER", "ADMIN"]);

    const entitlement = await canActivateChannel(tenant.id, tenant.plan, ChannelType.WHATSAPP);
    if (!entitlement.allowed) {
      return NextResponse.json({ error: entitlement.reason }, { status: 403 });
    }

    // 1. Exchange Meta OAuth code for business access token
    const { accessToken } = await exchangeMetaEmbeddedCode(code);

    // 2. Resolve WABA ID if not received via postMessage session info
    if (!wabaId) {
      wabaId = (await resolveWabaIdFromToken(accessToken)) || "";
    }

    // 3. Resolve phone number metadata & fallback phoneNumberId
    let displayPhoneNumber = "";
    let verifiedName = "";
    if (wabaId) {
      const numbers = await fetchWabaPhoneNumbers(wabaId, accessToken);
      const matched =
        (phoneNumberId ? numbers.find((n) => n.id === phoneNumberId) : numbers[0]) || numbers[0];
      if (matched) {
        phoneNumberId = phoneNumberId || matched.id;
        displayPhoneNumber = matched.display_phone_number || "";
        verifiedName = matched.verified_name || "";
      }

      // 4. Subscribe the client's WABA to Atendik's global Meta webhook
      await subscribeWabaToApp(wabaId, accessToken);
    }

    if (!phoneNumberId) {
      return NextResponse.json(
        {
          error:
            "Meta autorizó la cuenta pero no se detectó un número de WhatsApp activo. Verifica que completaste el paso de número en el popup de Meta.",
        },
        { status: 400 }
      );
    }

    // 5. Best-effort Cloud API number registration
    await registerWhatsAppPhoneNumber(phoneNumberId, accessToken);

    // 6. Save encrypted credentials and activate WhatsApp channel for this tenant
    const channelName = displayPhoneNumber
      ? `WhatsApp Business (${displayPhoneNumber})`
      : verifiedName
      ? `WhatsApp Business (${verifiedName})`
      : "WhatsApp Business";

    await prisma.channelConnection.upsert({
      where: {
        tenantId_type: { tenantId: tenant.id, type: ChannelType.WHATSAPP },
      },
      create: {
        tenantId: tenant.id,
        type: ChannelType.WHATSAPP,
        name: channelName,
        isActive: true,
        externalAccountId: wabaId || null,
        phoneNumberId,
        accessTokenEncrypted: encryptSecret(accessToken),
      },
      update: {
        name: channelName,
        isActive: true,
        externalAccountId: wabaId || undefined,
        phoneNumberId,
        accessTokenEncrypted: encryptSecret(accessToken),
      },
    });

    return NextResponse.json({
      ok: true,
      wabaId: wabaId || null,
      phoneNumberId,
      displayPhoneNumber: displayPhoneNumber || null,
      message: displayPhoneNumber
        ? `WhatsApp ${displayPhoneNumber} conectado y activo.`
        : "WhatsApp Business conectado y activo.",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[meta-embedded-signup] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "No se pudo completar la conexión con WhatsApp Business.",
      },
      { status: 500 }
    );
  }
}
