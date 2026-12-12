import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ChannelType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  dispatchChannelOutbound,
  parseMetaWebhookPayload,
  verifyMetaSignature,
} from "@/lib/integrations/meta";
import { processIncomingMessage } from "@/lib/ai/agent";

export const dynamic = "force-dynamic";

/**
 * Global Multi-Tenant Meta Webhook Verification (GET)
 * Configure a single webhook URL in Meta for Developers: https://atendik.com/api/webhooks/meta
 */
function safeCompareToken(provided: string, expected: string): boolean {
  const a = crypto.createHash("sha256").update(provided, "utf8").digest();
  const b = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(a, b);
}

export async function GET(request: NextRequest) {
  const mode = request.nextUrl.searchParams.get("hub.mode");
  const token = request.nextUrl.searchParams.get("hub.verify_token")?.trim() || "";
  const challenge = request.nextUrl.searchParams.get("hub.challenge");

  const globalVerifyToken =
    process.env.META_WEBHOOK_VERIFY_TOKEN?.trim().replace(/^["']|["']$/g, "") || "";

  if (mode === "subscribe" && challenge && token) {
    if (globalVerifyToken && safeCompareToken(token, globalVerifyToken)) {
      return new NextResponse(challenge, { status: 200 });
    }

    // Fallback: allow verifying against any tenant's generated token if global token isn't set
    if (!globalVerifyToken) {
      const matched = await prisma.channelConnection.findFirst({
        where: { webhookVerifyToken: token },
        select: { id: true },
      });
      if (matched) {
        return new NextResponse(challenge, { status: 200 });
      }
    }
  }

  console.warn(
    `[meta-webhook] GET verification rejected: mode=${mode || ""} hasGlobalToken=${Boolean(globalVerifyToken)} expectedLen=${globalVerifyToken.length} providedLen=${token.length}`
  );
  return new NextResponse("Forbidden", { status: 403 });
}

/**
 * Global Multi-Tenant Meta Webhook Inbound Messages (POST)
 * Routes incoming WhatsApp/Instagram/Messenger messages automatically by phoneNumberId / wabaId / pageId.
 */
export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signatureValid = verifyMetaSignature(
      rawBody,
      request.headers.get("x-hub-signature-256")
    );
    if (!signatureValid) {
      return NextResponse.json({ error: "Firma de Meta inválida" }, { status: 401 });
    }

    const payload = JSON.parse(rawBody) as Record<string, unknown>;
    const normalized = parseMetaWebhookPayload(payload);

    const processed: Array<{
      tenantSlug: string;
      channel: string;
      conversationId: string;
      replySent: boolean;
    }> = [];

    for (const msg of normalized) {
      let channelConn = null;

      if (msg.channel === ChannelType.WHATSAPP) {
        if (msg.phoneNumberId) {
          channelConn = await prisma.channelConnection.findFirst({
            where: {
              type: ChannelType.WHATSAPP,
              phoneNumberId: msg.phoneNumberId,
              isActive: true,
              tenant: { isActive: true },
            },
            include: { tenant: true },
          });
        }
        if (!channelConn && msg.wabaId) {
          channelConn = await prisma.channelConnection.findFirst({
            where: {
              type: ChannelType.WHATSAPP,
              externalAccountId: msg.wabaId,
              isActive: true,
              tenant: { isActive: true },
            },
            include: { tenant: true },
          });
        }
      } else if (msg.pageId) {
        channelConn = await prisma.channelConnection.findFirst({
          where: {
            type: msg.channel,
            pageId: msg.pageId,
            isActive: true,
            tenant: { isActive: true },
          },
          include: { tenant: true },
        });
      }

      if (!channelConn?.tenant) {
        console.warn(
          `[meta-webhook] No active channel matched channel=${msg.channel} phoneNumberId=${msg.phoneNumberId || ""} wabaId=${msg.wabaId || ""} pageId=${msg.pageId || ""}`
        );
        continue;
      }

      const result = await processIncomingMessage({
        tenantId: channelConn.tenant.id,
        channel: msg.channel,
        externalThreadId: msg.externalThreadId,
        externalUserId: msg.externalUserId,
        externalMessageId: msg.externalMessageId,
        senderName: msg.senderName,
        senderPhone: msg.senderPhone,
        text: msg.text,
      });

      let replySent = false;
      if (result.replyText) {
        const out = await dispatchChannelOutbound({
          connection: channelConn,
          channel: msg.channel,
          recipientId: msg.externalUserId,
          text: result.replyText,
        });
        replySent = out.ok;
        if (!out.ok) {
          console.error(
            `[meta-webhook] Outbound failed tenant=${channelConn.tenant.slug} channel=${msg.channel} error=${out.error}`
          );
        }
      }

      processed.push({
        tenantSlug: channelConn.tenant.slug,
        channel: msg.channel,
        conversationId: result.conversationId,
        replySent,
      });
    }

    return NextResponse.json({ ok: true, processed });
  } catch (err) {
    console.error("[meta-webhook] Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error procesando webhook de Meta" },
      { status: 500 }
    );
  }
}
