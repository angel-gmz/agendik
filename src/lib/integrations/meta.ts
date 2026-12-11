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
  const raw = await res.text();
  let data: {
    access_token?: string;
    error?: { message?: string };
  } = {};
  try {
    data = JSON.parse(raw) as typeof data;
  } catch {
    data = {};
  }

  if (!res.ok || !data.access_token) {
    throw new Error(
      parseMetaGraphError(raw, "No se pudo completar la autorización con Meta.")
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
    throw new Error(
      parseMetaGraphError(errText, "No se pudo suscribir tu cuenta de WhatsApp Business al webhook.")
    );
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

function normalizeWhatsAppRecipient(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, "");
  // Mexico mobile numbers arrive from Meta webhooks as 521XXXXXXXXXX (13 digits),
  // while WhatsApp Cloud API / test allowlists expect 52XXXXXXXXXX (12 digits).
  if (/^521\d{10}$/.test(digits)) {
    return `52${digits.slice(3)}`;
  }
  return digits;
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
          to: normalizeWhatsAppRecipient(params.to),
          type: "text",
          text: { body: params.text },
        }),
      }
    );

    if (!res.ok) {
      return {
        ok: false,
        error: parseMetaGraphError(await res.text(), "No se pudo enviar el mensaje de WhatsApp."),
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Error de red al conectar con Meta/WhatsApp. Intenta nuevamente.",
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
          to: normalizeWhatsAppRecipient(params.to),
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
      return {
        ok: false,
        error: parseMetaGraphError(await res.text(), "No se pudo enviar la plantilla de WhatsApp."),
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Error de red al conectar con Meta/WhatsApp. Intenta nuevamente.",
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
      return {
        ok: false,
        error: parseMetaGraphError(await res.text(), "No se pudo enviar el mensaje a través de Meta."),
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Error de red al conectar con Meta/WhatsApp. Intenta nuevamente.",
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

export interface WhatsAppTemplateItem {
  id: string;
  name: string;
  status: string;
  category: string;
  language: string;
  bodyText: string;
}

interface MetaGraphErrorPayload {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
    error_user_msg?: string;
  };
}

const META_RATE_LIMIT_CODES = new Set([4, 17, 32, 613, 80007, 130429, 131048]);
const META_SERVER_ERROR_CODES = new Set([1, 2, 131000]);
const META_TEMPLATE_VAR_SUBCODES = new Set([2388040, 2388072]);

export function parseMetaGraphError(rawText: string, fallback: string): string {
  let parsed: MetaGraphErrorPayload | null = null;
  try {
    parsed = JSON.parse(rawText) as MetaGraphErrorPayload;
  } catch {
    parsed = null;
  }

  const errObj = parsed?.error;
  const code = errObj?.code;
  const subcode = errObj?.error_subcode;
  const type = errObj?.type;
  const rawMessage = errObj?.error_user_msg || errObj?.message || rawText;

  console.warn("[meta-graph] API error:", {
    code,
    subcode,
    type,
    message: rawMessage?.slice(0, 300),
  });

  const msg = rawMessage || "";

  // 1. Expired token
  if ((code === 190 && subcode === 463) || /session has expired|token.*expired/i.test(msg)) {
    return "El token de acceso de WhatsApp expiró. Actualízalo en la pestaña Conexión para continuar.";
  }

  // 2. Invalid or revoked token
  if (
    (code === 190 && subcode === 467) ||
    /error validating access token|invalid oauth|invalid access token|cannot parse access token|malformed/i.test(
      msg
    )
  ) {
    return "El token de acceso de WhatsApp es inválido o fue revocado. Actualízalo o vuelve a conectar tu cuenta en la pestaña Conexión.";
  }

  // 3. Other OAuth / session errors
  if (code === 190 || type === "OAuthException") {
    return "La sesión con Meta/WhatsApp ya no es válida. Vuelve a conectar tu cuenta o actualiza el token en la pestaña Conexión.";
  }

  // 4. Missing permissions
  if (
    code === 10 ||
    code === 200 ||
    (typeof code === "number" && code >= 200 && code < 300) ||
    /permission/i.test(msg)
  ) {
    return "Tu token de Meta no tiene permisos suficientes para esta acción. Verifica los permisos de WhatsApp Business en tu app de Meta.";
  }

  // 5. Rate limits
  if (
    (typeof code === "number" && META_RATE_LIMIT_CODES.has(code)) ||
    /rate limit|too many calls/i.test(msg)
  ) {
    return "Se alcanzó temporalmente el límite de solicitudes de Meta/WhatsApp. Intenta nuevamente en unos minutos.";
  }

  // 6. Duplicate template
  if (subcode === 2388024 || /already exists|duplicate/i.test(msg)) {
    return "Ya existe una plantilla con ese nombre e idioma en WhatsApp. Usa un nombre diferente.";
  }

  // 7. Invalid template variables / format
  if (
    (typeof subcode === "number" && META_TEMPLATE_VAR_SUBCODES.has(subcode)) ||
    /placeholder|variable.*start|variable.*end/i.test(msg)
  ) {
    return "El formato de las variables de la plantilla no es válido. Revisa los marcadores {{1}}, {{2}} y evita colocarlos al inicio o al final.";
  }

  // 8. Missing WABA / Phone Number / Resource
  if (
    (code === 100 && subcode === 33) ||
    /does not exist|unsupported get request/i.test(msg)
  ) {
    return "No se encontró la cuenta o recurso en Meta. Verifica que el WABA ID y el Phone Number ID sean correctos.";
  }

  // 9. Invalid parameter
  if (code === 100) {
    return "Meta rechazó la solicitud porque uno de los parámetros no es válido. Revisa los datos e intenta de nuevo.";
  }

  // 10. WhatsApp delivery errors
  if (code === 131030) {
    return "El número de destino no está en la lista de números de prueba permitidos en Meta.";
  }
  if (code === 131047) {
    return "Pasaron más de 24 horas desde el último mensaje del cliente. Envía una plantilla aprobada para retomar la conversación.";
  }
  if (code === 132000 || code === 132001) {
    return "La plantilla de WhatsApp no existe, aún no está aprobada o los datos enviados no coinciden.";
  }
  if (code === 131026) {
    return "No se pudo entregar el mensaje de WhatsApp al destinatario.";
  }

  // 11. Temporary Meta server error
  if (typeof code === "number" && META_SERVER_ERROR_CODES.has(code)) {
    return "Meta presentó un error temporal en sus servidores. Intenta nuevamente en unos momentos.";
  }

  return fallback;
}

export async function listWhatsAppTemplates(params: {
  connection: ChannelConnection;
  wabaId?: string;
}): Promise<{ ok: boolean; templates: WhatsAppTemplateItem[]; error?: string }> {
  const token = decryptSecret(params.connection.accessTokenEncrypted);
  const wabaId = (params.wabaId || params.connection.externalAccountId || "").trim();

  if (!token) {
    return { ok: false, templates: [], error: "Token de acceso de WhatsApp no configurado." };
  }
  if (!wabaId) {
    return { ok: false, templates: [], error: "WABA ID no configurado." };
  }

  try {
    const res = await fetch(
      `${GRAPH_BASE}/${encodeURIComponent(wabaId)}/message_templates?fields=id,name,status,category,language,components&limit=50`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      }
    );

    if (!res.ok) {
      const raw = await res.text();
      return {
        ok: false,
        templates: [],
        error: parseMetaGraphError(raw, "No se pudieron obtener las plantillas de WhatsApp."),
      };
    }

    const json = (await res.json()) as {
      data?: Array<{
        id?: string;
        name?: string;
        status?: string;
        category?: string;
        language?: string;
        components?: Array<{ type?: string; text?: string }>;
      }>;
    };

    const templates: WhatsAppTemplateItem[] = (json.data || []).map((item) => {
      const bodyComp = item.components?.find((c) => String(c.type || "").toUpperCase() === "BODY");
      return {
        id: String(item.id || ""),
        name: String(item.name || ""),
        status: String(item.status || "UNKNOWN"),
        category: String(item.category || ""),
        language: String(item.language || ""),
        bodyText: String(bodyComp?.text || ""),
      };
    });

    return { ok: true, templates };
  } catch {
    return {
      ok: false,
      templates: [],
      error: "Error de red al conectar con Meta/WhatsApp. Intenta nuevamente.",
    };
  }
}

export async function createWhatsAppTemplate(params: {
  connection: ChannelConnection;
  wabaId?: string;
  name: string;
  category: "UTILITY" | "MARKETING" | "AUTHENTICATION";
  language: string;
  bodyText: string;
  exampleValues?: string[];
}): Promise<{
  ok: boolean;
  id?: string;
  name?: string;
  status?: string;
  category?: string;
  language?: string;
  error?: string;
}> {
  const token = decryptSecret(params.connection.accessTokenEncrypted);
  const wabaId = (params.wabaId || params.connection.externalAccountId || "").trim();

  if (!token) {
    return { ok: false, error: "Token de acceso de WhatsApp no configurado." };
  }
  if (!wabaId) {
    return { ok: false, error: "WABA ID no configurado." };
  }

  const normalizedName = params.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "");

  if (!normalizedName || !/^[a-z0-9_]+$/.test(normalizedName)) {
    return {
      ok: false,
      error: "El nombre de la plantilla debe contener solo minúsculas, números y guiones bajos.",
    };
  }

  const bodyText = params.bodyText.trim();
  if (!bodyText) {
    return { ok: false, error: "El cuerpo del mensaje es obligatorio." };
  }

  let maxPlaceholder = 0;
  const regex = /\{\{(\d+)\}\}/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(bodyText)) !== null) {
    const idx = Number(match[1]);
    if (Number.isFinite(idx) && idx > maxPlaceholder) {
      maxPlaceholder = idx;
    }
  }

  const example =
    maxPlaceholder > 0
      ? {
          body_text: [
            Array.from({ length: maxPlaceholder }, (_, i) => {
              const val = params.exampleValues?.[i]?.trim();
              return val || `Ejemplo ${i + 1}`;
            }),
          ],
        }
      : undefined;

  const language = params.language.trim() || "es_MX";

  try {
    const res = await fetch(
      `${GRAPH_BASE}/${encodeURIComponent(wabaId)}/message_templates`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: normalizedName,
          language,
          category: params.category,
          components: [
            {
              type: "BODY",
              text: bodyText,
              ...(example ? { example } : {}),
            },
          ],
        }),
      }
    );

    if (!res.ok) {
      const raw = await res.text();
      return {
        ok: false,
        error: parseMetaGraphError(raw, "No se pudo crear la plantilla en Meta."),
      };
    }

    const json = (await res.json()) as {
      id?: string;
      status?: string;
      category?: string;
    };

    return {
      ok: true,
      id: json.id ? String(json.id) : undefined,
      name: normalizedName,
      status: json.status ? String(json.status) : "PENDING",
      category: json.category ? String(json.category) : params.category,
      language,
    };
  } catch {
    return {
      ok: false,
      error: "Error de red al conectar con Meta/WhatsApp. Intenta nuevamente.",
    };
  }
}

export async function deleteWhatsAppTemplate(params: {
  connection: ChannelConnection;
  wabaId?: string;
  name: string;
}): Promise<{ ok: boolean; error?: string }> {
  const token = decryptSecret(params.connection.accessTokenEncrypted);
  const wabaId = (params.wabaId || params.connection.externalAccountId || "").trim();
  const templateName = params.name.trim();

  if (!token) {
    return { ok: false, error: "Token de acceso de WhatsApp no configurado." };
  }
  if (!wabaId) {
    return { ok: false, error: "WABA ID no configurado." };
  }
  if (!templateName) {
    return { ok: false, error: "Falta el nombre de la plantilla a eliminar." };
  }

  try {
    const res = await fetch(
      `${GRAPH_BASE}/${encodeURIComponent(wabaId)}/message_templates?name=${encodeURIComponent(
        templateName
      )}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    if (!res.ok) {
      const raw = await res.text();
      return {
        ok: false,
        error: parseMetaGraphError(raw, "No se pudo eliminar la plantilla en WhatsApp."),
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Error de red al conectar con Meta/WhatsApp. Intenta nuevamente.",
    };
  }
}
