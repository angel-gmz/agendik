import crypto from "crypto";
import { ChannelConnection, ChannelType } from "@prisma/client";
import { decryptSecret } from "../crypto";

const GRAPH_VERSION = "v21.0";
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

export interface NormalizedInboundMessage {
  channel: ChannelType;
  externalUserId: string;
  externalThreadId: string;
  externalMessageId?: string;
  senderName?: string;
  senderPhone?: string;
  phoneNumberId?: string;
  wabaId?: string;
  pageId?: string;
  text: string;
}

export function getMetaEmbeddedSignupConfig() {
  const appId = process.env.META_APP_ID?.trim() || "";
  const appSecret = process.env.META_APP_SECRET?.trim() || "";
  const configId = process.env.META_EMBEDDED_SIGNUP_CONFIG_ID?.trim() || "";
  return {
    configured: Boolean(appId && appSecret && configId),
    appId,
    configId,
  };
}

export function verifyMetaSignature(rawBody: string, signatureHeader: string | null): boolean {
  const appSecret = process.env.META_APP_SECRET?.trim();
  if (!appSecret) {
    return process.env.NODE_ENV !== "production";
  }
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }
  const provided = signatureHeader.slice("sha256=".length).trim();
  const expected = crypto.createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  try {
    const providedBuf = Buffer.from(provided, "hex");
    const expectedBuf = Buffer.from(expected, "hex");
    if (providedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(providedBuf, expectedBuf);
  } catch {
    return false;
  }
}

/**
 * Parses Meta Graph API webhooks for WhatsApp Cloud API, Instagram DM, and Facebook Messenger.
 */
export function parseMetaWebhookPayload(payload: Record<string, unknown>): NormalizedInboundMessage[] {
  const results: NormalizedInboundMessage[] = [];
  const objType = String(payload.object || "");
  const entries = Array.isArray(payload.entry) ? payload.entry : [];

  // 1. WhatsApp Cloud API
  if (objType === "whatsapp_business_account") {
    for (const entry of entries as Array<Record<string, unknown>>) {
      const wabaId = entry.id ? String(entry.id) : undefined;
      const changes = Array.isArray(entry.changes) ? entry.changes : [];
      for (const change of changes as Array<Record<string, unknown>>) {
        const value = (change.value || {}) as Record<string, unknown>;
        const metadata = (value.metadata || {}) as Record<string, unknown>;
        const phoneNumberId = metadata.phone_number_id
          ? String(metadata.phone_number_id)
          : undefined;
        const contacts = Array.isArray(value.contacts)
          ? (value.contacts as Array<Record<string, unknown>>)
          : [];
        const messages = Array.isArray(value.messages)
          ? (value.messages as Array<Record<string, unknown>>)
          : [];

        for (const msg of messages) {
          const textObj = msg.text as Record<string, unknown> | undefined;
          const text = typeof textObj?.body === "string" ? textObj.body.trim() : "";
          const from = String(msg.from || "");
          if (!text || !from) continue;

          const matchedContact = contacts.find((c) => String(c.wa_id || "") === from);
          const profile = matchedContact?.profile as Record<string, unknown> | undefined;

          results.push({
            channel: ChannelType.WHATSAPP,
            externalUserId: from,
            externalThreadId: `wa_${from}`,
            externalMessageId: msg.id ? String(msg.id) : undefined,
            senderName: typeof profile?.name === "string" ? profile.name : undefined,
            senderPhone: `+${from.replace(/^\+/, "")}`,
            phoneNumberId,
            wabaId,
            text,
          });
        }
      }
    }
    return results;
  }

  // 2. Instagram DM & Facebook Messenger
  if (objType === "instagram" || objType === "page") {
    const channel = objType === "instagram" ? ChannelType.INSTAGRAM : ChannelType.MESSENGER;
    for (const entry of entries as Array<Record<string, unknown>>) {
      const entryPageId = entry.id ? String(entry.id) : undefined;
      const messagingList = Array.isArray(entry.messaging) ? entry.messaging : [];
      for (const event of messagingList as Array<Record<string, unknown>>) {
        const sender = event.sender as Record<string, unknown> | undefined;
        const recipient = event.recipient as Record<string, unknown> | undefined;
        const message = event.message as Record<string, unknown> | undefined;
        if (!sender?.id || !message?.text || message.is_echo) continue;

        const senderId = String(sender.id);
        const pageId = recipient?.id ? String(recipient.id) : entryPageId;
        results.push({
          channel,
          externalUserId: senderId,
          externalThreadId: `${channel.toLowerCase()}_${senderId}`,
          externalMessageId: message.mid ? String(message.mid) : undefined,
          pageId,
          text: String(message.text).trim(),
        });
      }
    }
    return results;
  }

  return results;
}

/**
 * Exchanges the authorization code from WhatsApp Embedded Signup for a business access token.
 */
export async function exchangeMetaEmbeddedCode(code: string): Promise<{ accessToken: string }> {
  const appId = process.env.META_APP_ID?.trim();
  const appSecret = process.env.META_APP_SECRET?.trim();
  if (!appId || !appSecret) {
    throw new Error("META_APP_ID y META_APP_SECRET son obligatorios para Embedded Signup.");
  }

  const url = new URL(`${GRAPH_BASE}/oauth/access_token`);
  url.searchParams.set("client_id", appId);
  url.searchParams.set("client_secret", appSecret);
  url.searchParams.set("code", code);

  const res = await fetch(url.toString(), { method: "GET" });
  const data = (await res.json()) as {
    access_token?: string;
    error?: { message?: string };
  };

  if (!res.ok || !data.access_token) {
    throw new Error(
      data?.error?.message || `No se pudo intercambiar el código de Meta (HTTP ${res.status})`
    );
  }

  return { accessToken: data.access_token };
}

/**
 * Subscribes a client's WhatsApp Business Account (WABA) to this Meta App's global webhook.
 */
export async function subscribeWabaToApp(wabaId: string, accessToken: string): Promise<void> {
  const res = await fetch(`${GRAPH_BASE}/${encodeURIComponent(wabaId)}/subscribed_apps`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`No se pudo suscribir el WABA ${wabaId} al webhook: ${errText}`);
  }
}

/**
 * Fetches phone numbers associated with a WABA (used as fallback or to get display phone number).
 */
export async function fetchWabaPhoneNumbers(
  wabaId: string,
  accessToken: string
): Promise<Array<{ id: string; display_phone_number?: string; verified_name?: string }>> {
  const res = await fetch(
    `${GRAPH_BASE}/${encodeURIComponent(wabaId)}/phone_numbers?fields=id,display_phone_number,verified_name`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) return [];
  const data = (await res.json()) as {
    data?: Array<{ id: string; display_phone_number?: string; verified_name?: string }>;
  };
  return Array.isArray(data.data) ? data.data : [];
}

/**
 * Resolves WABA IDs granted to a token via debug_token if the frontend didn't receive session info.
 */
export async function resolveWabaIdFromToken(accessToken: string): Promise<string | null> {
  const appId = process.env.META_APP_ID?.trim();
  const appSecret = process.env.META_APP_SECRET?.trim();
  if (!appId || !appSecret) return null;

  const url = new URL(`${GRAPH_BASE}/debug_token`);
  url.searchParams.set("input_token", accessToken);
  url.searchParams.set("access_token", `${appId}|${appSecret}`);

  const res = await fetch(url.toString());
  if (!res.ok) return null;

  const payload = (await res.json()) as {
    data?: {
      granular_scopes?: Array<{ scope?: string; target_ids?: string[] }>;
    };
  };

  const scopes = payload.data?.granular_scopes || [];
  const wabaScope = scopes.find(
    (s) =>
      s.scope === "whatsapp_business_management" || s.scope === "whatsapp_business_messaging"
  );
  return wabaScope?.target_ids?.[0] || null;
}

/**
 * Best-effort Cloud API registration for a freshly connected WhatsApp phone number.
 */
export async function registerWhatsAppPhoneNumber(
  phoneNumberId: string,
  accessToken: string
): Promise<void> {
  try {
    await fetch(`${GRAPH_BASE}/${encodeURIComponent(phoneNumberId)}/register`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        pin: "000000",
      }),
    });
  } catch {
    // Non-fatal if already registered
  }
}

export async function sendWhatsAppText(params: {
  connection: ChannelConnection;
  to: string;
  text: string;
}): Promise<{ ok: boolean; error?: string }> {
  const token = decryptSecret(params.connection.accessTokenEncrypted);
  const phoneNumberId = params.connection.phoneNumberId;

  if (!token || !phoneNumberId) {
    return { ok: false, error: "WhatsApp accessToken o phoneNumberId no configurados" };
  }

  try {
    const res = await fetch(
      `${GRAPH_BASE}/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: params.to.replace(/[^0-9]/g, ""),
          type: "text",
          text: { body: params.text },
        }),
      }
    );

    if (!res.ok) {
      return { ok: false, error: await res.text() };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error de red con Meta WhatsApp API",
    };
  }
}

export async function sendWhatsAppTemplate(params: {
  connection: ChannelConnection;
  to: string;
  templateName: string;
  languageCode?: string;
  bodyParams?: string[];
}): Promise<{ ok: boolean; error?: string }> {
  const token = decryptSecret(params.connection.accessTokenEncrypted);
  const phoneNumberId = params.connection.phoneNumberId;

  if (!token || !phoneNumberId) {
    return { ok: false, error: "WhatsApp accessToken o phoneNumberId no configurados" };
  }

  try {
    const components =
      params.bodyParams && params.bodyParams.length > 0
        ? [
            {
              type: "body",
              parameters: params.bodyParams.map((text) => ({
                type: "text",
                text,
              })),
            },
          ]
        : undefined;

    const res = await fetch(
      `${GRAPH_BASE}/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: params.to.replace(/[^0-9]/g, ""),
          type: "template",
          template: {
            name: params.templateName,
            language: { code: params.languageCode || "es_MX" },
            ...(components ? { components } : {}),
          },
        }),
      }
    );

    if (!res.ok) {
      return { ok: false, error: await res.text() };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error de red con Meta WhatsApp Template API",
    };
  }
}

export async function sendMetaPageMessage(params: {
  connection: ChannelConnection;
  recipientId: string;
  text: string;
}): Promise<{ ok: boolean; error?: string }> {
  const token = decryptSecret(params.connection.accessTokenEncrypted);
  const pageId = params.connection.pageId || "me";

  if (!token) {
    return { ok: false, error: "Token de página de Meta no configurado" };
  }

  try {
    const res = await fetch(
      `${GRAPH_BASE}/${encodeURIComponent(pageId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          recipient: { id: params.recipientId },
          message: { text: params.text },
        }),
      }
    );

    if (!res.ok) {
      return { ok: false, error: await res.text() };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error de red con Meta Send API",
    };
  }
}

export async function dispatchChannelOutbound(params: {
  connection: ChannelConnection | null;
  channel: ChannelType;
  recipientId: string;
  text: string;
}): Promise<{ ok: boolean; simulated?: boolean; error?: string }> {
  if (params.channel === ChannelType.WEB) {
    return { ok: true };
  }

  if (!params.connection || !params.connection.accessTokenEncrypted) {
    return { ok: true, simulated: true };
  }

  if (params.channel === ChannelType.WHATSAPP) {
    return sendWhatsAppText({
      connection: params.connection,
      to: params.recipientId,
      text: params.text,
    });
  }

  return sendMetaPageMessage({
    connection: params.connection,
    recipientId: params.recipientId,
    text: params.text,
  });
}
