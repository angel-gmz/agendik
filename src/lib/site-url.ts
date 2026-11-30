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
