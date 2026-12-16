import crypto from "crypto";
import { prisma } from "../prisma";
import { decryptSecret, encryptSecret } from "../crypto";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const GOOGLE_CALENDAR_API = "https://www.googleapis.com/calendar/v3";
const DEV_AUTH_SECRET = "dev-auth-secret-change-in-production-32chars!!";

export const GOOGLE_CALENDAR_SCOPES = [
  "https://www.googleapis.com/auth/calendar.events.owned",
  "https://www.googleapis.com/auth/userinfo.email",
] as const;

function getOAuthStateSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret || (process.env.NODE_ENV === "production" && secret === DEV_AUTH_SECRET)) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET debe estar configurado con un valor seguro en producción.");
    }
    return DEV_AUTH_SECRET;
  }
  return secret;
}

export type GoogleOAuthReturnTo = "channels" | "onboarding";

export function createGoogleOAuthState(payload: {
  tenantSlug: string;
  userId: string;
  returnTo?: GoogleOAuthReturnTo;
}): string {
  const encoded = Buffer.from(
    JSON.stringify({
      tenantSlug: payload.tenantSlug,
      userId: payload.userId,
      returnTo: payload.returnTo === "onboarding" ? "onboarding" : "channels",
      iat: Date.now(),
    }),
    "utf8"
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getOAuthStateSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyGoogleOAuthState(
  state: string,
  maxAgeMs = 10 * 60 * 1000
): { tenantSlug: string; userId: string; returnTo: GoogleOAuthReturnTo } | null {
  try {
    const parts = state.split(".");
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    if (!encoded || !sig) return null;

    const expectedSig = crypto
      .createHmac("sha256", getOAuthStateSecret())
      .update(encoded)
      .digest("base64url");

    const sigBuf = Buffer.from(sig, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as {
      tenantSlug?: unknown;
      userId?: unknown;
      returnTo?: unknown;
      iat?: unknown;
    };

    if (
      typeof parsed.tenantSlug !== "string" ||
      !parsed.tenantSlug ||
      typeof parsed.userId !== "string" ||
      !parsed.userId ||
      typeof parsed.iat !== "number" ||
      !Number.isFinite(parsed.iat)
    ) {
      return null;
    }

    const now = Date.now();
    if (parsed.iat < now - maxAgeMs || parsed.iat > now + 60_000) {
      return null;
    }

    const returnTo: GoogleOAuthReturnTo =
      parsed.returnTo === "onboarding" ? "onboarding" : "channels";

    return { tenantSlug: parsed.tenantSlug, userId: parsed.userId, returnTo };
  } catch {
    return null;
  }
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function buildGoogleAuthUrl(
  tenantSlug: string,
  userId: string,
  returnTo: GoogleOAuthReturnTo = "channels"
): string {
  const clientId = process.env.GOOGLE_CLIENT_ID || "";
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI ||
    `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/integrations/google/callback`;

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    scope: GOOGLE_CALENDAR_SCOPES.join(" "),
    state: createGoogleOAuthState({ tenantSlug, userId, returnTo }),
  });

  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

export async function exchangeGoogleCode(code: string) {
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI ||
    `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/integrations/google/callback`;

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID || "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!res.ok) {
    throw new Error(`Google OAuth error: ${await res.text()}`);
  }

  return (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
  };
}

async function getValidAccessToken(tenantId: string): Promise<{
  accessToken: string;
  calendarId: string;
} | null> {
  const conn = await prisma.googleCalendarConnection.findUnique({
    where: { tenantId },
  });

  if (!conn || !conn.syncEnabled) return null;

  let accessToken = decryptSecret(conn.accessTokenEncrypted);
  const refreshToken = decryptSecret(conn.refreshTokenEncrypted);

  const isExpired =
    conn.tokenExpiresAt && conn.tokenExpiresAt.getTime() < Date.now() + 60_000;

  if ((!accessToken || isExpired) && refreshToken && isGoogleOAuthConfigured()) {
    try {
      const res = await fetch(GOOGLE_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: process.env.GOOGLE_CLIENT_ID || "",
          client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
          refresh_token: refreshToken,
          grant_type: "refresh_token",
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { access_token: string; expires_in?: number };
        accessToken = data.access_token;
        await prisma.googleCalendarConnection.update({
          where: { tenantId },
          data: {
            accessTokenEncrypted: encryptSecret(data.access_token),
            tokenExpiresAt: data.expires_in
              ? new Date(Date.now() + data.expires_in * 1000)
              : null,
          },
        });
      }
    } catch {
      return null;
    }
  }

  if (!accessToken) return null;
  return { accessToken, calendarId: conn.calendarId || "primary" };
}

function getZonedOffsetMs(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = part.value;
    }
  }

  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const rawHour = Number(map.hour);
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(map.minute);
  const second = Number(map.second);

  return Date.UTC(year, month - 1, day, hour, minute, second, 0) - date.getTime();
}

function parseDateOnlyInTimezone(ymd: string, timeZone = "America/Mexico_City"): Date {
  try {
    const [year, month, day] = ymd.split("-").map(Number);
    if (!year || !month || !day) {
      return new Date(`${ymd}T00:00:00Z`);
    }
    const utcGuess = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
    const offset1 = getZonedOffsetMs(new Date(utcGuess), timeZone);
    const adjusted = utcGuess - offset1;
    const offset2 = getZonedOffsetMs(new Date(adjusted), timeZone);
    return new Date(utcGuess - offset2);
  } catch {
    return new Date(`${ymd}T00:00:00Z`);
  }
}

export async function getGoogleBusyIntervals(
  tenantId: string,
  timeMin: Date,
  timeMax: Date,
  timeZone?: string
): Promise<Array<{ start: Date; end: Date }>> {
  const auth = await getValidAccessToken(tenantId);
  if (!auth) return [];

  try {
    const query = new URLSearchParams({
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "250",
      fields: "items(start,end,status,transparency)",
    });

    const res = await fetch(
      `${GOOGLE_CALENDAR_API}/calendars/${encodeURIComponent(auth.calendarId)}/events?${query.toString()}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${auth.accessToken}`,
        },
      }
    );

    if (!res.ok) return [];
    const data = (await res.json()) as {
      items?: Array<{
        status?: string;
        transparency?: string;
        start?: { dateTime?: string; date?: string };
        end?: { dateTime?: string; date?: string };
      }>;
    };

    const intervals: Array<{ start: Date; end: Date }> = [];
    for (const item of data.items ?? []) {
      if (item.status === "cancelled" || item.transparency === "transparent") {
        continue;
      }

      let start: Date | null = null;
      let end: Date | null = null;

      if (item.start?.dateTime && item.end?.dateTime) {
        start = new Date(item.start.dateTime);
        end = new Date(item.end.dateTime);
      } else if (item.start?.date && item.end?.date) {
        start = parseDateOnlyInTimezone(item.start.date, timeZone);
        end = parseDateOnlyInTimezone(item.end.date, timeZone);
      }

      if (
        start &&
        end &&
        !isNaN(start.getTime()) &&
        !isNaN(end.getTime()) &&
        start < end
      ) {
        intervals.push({ start, end });
      }
    }

    return intervals;
  } catch {
    return [];
  }
}

export async function revokeGoogleCalendarToken(tenantId: string): Promise<void> {
  const conn = await prisma.googleCalendarConnection.findUnique({
    where: { tenantId },
  });
  if (!conn) return;

  const refreshToken = decryptSecret(conn.refreshTokenEncrypted);
  const accessToken = decryptSecret(conn.accessTokenEncrypted);
  const tokenToRevoke = refreshToken || accessToken;
  if (!tokenToRevoke) return;

  try {
    await fetch(GOOGLE_REVOKE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: tokenToRevoke }),
    });
  } catch {
    // Non-blocking revocation if user already revoked externally
  }
}

export interface CreateGoogleEventResult {
  eventId: string;
  meetUrl: string | null;
}

export async function createGoogleCalendarEvent(params: {
  tenantId: string;
  summary: string;
  description: string;
  startsAt: Date;
  endsAt: Date;
  attendeeEmail?: string | null;
  generateMeetLink?: boolean;
}): Promise<CreateGoogleEventResult | null> {
  const auth = await getValidAccessToken(params.tenantId);
  if (!auth) return null;

  try {
    const query = params.generateMeetLink ? "?conferenceDataVersion=1" : "";
    const res = await fetch(
      `${GOOGLE_CALENDAR_API}/calendars/${encodeURIComponent(auth.calendarId)}/events${query}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${auth.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          summary: params.summary,
          description: params.description,
          start: { dateTime: params.startsAt.toISOString() },
          end: { dateTime: params.endsAt.toISOString() },
          attendees: params.attendeeEmail ? [{ email: params.attendeeEmail }] : undefined,
          ...(params.generateMeetLink
            ? {
                conferenceData: {
                  createRequest: {
                    requestId: crypto.randomUUID(),
                    conferenceSolutionKey: { type: "hangoutsMeet" },
                  },
                },
              }
            : {}),
        }),
      }
    );

    if (!res.ok) return null;
    const data = (await res.json()) as {
      id?: string;
      hangoutLink?: string;
      conferenceData?: {
        entryPoints?: Array<{ entryPointType?: string; uri?: string }>;
      };
    };
    if (!data.id) return null;

    const meetUrl =
      data.hangoutLink ||
      data.conferenceData?.entryPoints?.find((ep) => ep.entryPointType === "video")?.uri ||
      null;

    if (meetUrl) {
      // Also append the Meet link into the event description for easy visibility
      try {
        await fetch(
          `${GOOGLE_CALENDAR_API}/calendars/${encodeURIComponent(auth.calendarId)}/events/${encodeURIComponent(data.id)}`,
          {
            method: "PATCH",
            headers: {
              Authorization: `Bearer ${auth.accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              description: `${params.description}\n\nEnlace de Google Meet: ${meetUrl}`,
            }),
          }
        );
      } catch {
        // Non-blocking: the event and Meet link were already created
      }
    }

    return { eventId: data.id, meetUrl };
  } catch {
    return null;
  }
}

export async function updateGoogleCalendarEvent(params: {
  tenantId: string;
  googleEventId: string;
  startsAt: Date;
  endsAt: Date;
}): Promise<void> {
  const auth = await getValidAccessToken(params.tenantId);
  if (!auth) return;

  try {
    await fetch(
      `${GOOGLE_CALENDAR_API}/calendars/${encodeURIComponent(auth.calendarId)}/events/${encodeURIComponent(params.googleEventId)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${auth.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          start: { dateTime: params.startsAt.toISOString() },
          end: { dateTime: params.endsAt.toISOString() },
        }),
      }
    );
  } catch {
    // Non-blocking sync
  }
}

export async function deleteGoogleCalendarEvent(
  tenantId: string,
  googleEventId: string
): Promise<void> {
  const auth = await getValidAccessToken(tenantId);
  if (!auth) return;

  try {
    await fetch(
      `${GOOGLE_CALENDAR_API}/calendars/${encodeURIComponent(auth.calendarId)}/events/${encodeURIComponent(googleEventId)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${auth.accessToken}`,
        },
      }
    );
  } catch {
    // Non-blocking sync
  }
}
