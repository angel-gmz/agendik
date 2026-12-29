const DEFAULT_SITE_URL = "https://atendik.com";

/**
 * Returns the canonical public base URL for SEO/GEO metadata, sitemaps,
 * JSON-LD structured data, and llms.txt. Falls back to https://atendik.com
 * when NEXT_PUBLIC_APP_URL is unset or points to localhost.
 */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!raw) return DEFAULT_SITE_URL;

  try {
    const parsed = new URL(raw);
    if (
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "0.0.0.0"
    ) {
      return DEFAULT_SITE_URL;
    }
    return parsed.origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export const SITE_NAME = "Atendik";
export const SITE_EMAIL = "soporte@atendik.com";

/**
 * WhatsApp de ventas: solo dígitos con lada de país (ej. 52 + 10 dígitos).
 * Vacío = el botón y el enlace de WhatsApp no se muestran.
 */
export const SITE_WHATSAPP_NUMBER: string = "527141084662";
export const SITE_WHATSAPP_MESSAGE =
  "Hola, vi Atendik y quiero saber cómo funcionaría en mi negocio.";

export function getSiteWhatsAppUrl(): string | null {
  if (!/^\d{10,15}$/.test(SITE_WHATSAPP_NUMBER)) return null;
  return `https://wa.me/${SITE_WHATSAPP_NUMBER}?text=${encodeURIComponent(SITE_WHATSAPP_MESSAGE)}`;
}
export const SITE_LAST_UPDATED = "2026-12-05";
export const SITE_LAST_UPDATED_LABEL = "Diciembre 2026";

export function getSiteSameAsUrls(): string[] {
  const raw = process.env.NEXT_PUBLIC_SITE_SAME_AS?.trim();
  if (!raw) return [];
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter((item) => {
      try {
        const parsed = new URL(item);
        return parsed.protocol === "https:";
      } catch {
        return false;
      }
    });
}

export function getIndexNowKey(): string {
  return process.env.INDEXNOW_KEY?.trim() || "atendik-indexnow-2026-key-8f4b2c9e1a7d";
}
