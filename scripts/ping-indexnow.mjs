import fs from "fs";
import path from "path";

function readEnvFallback(name) {
  if (process.env[name]?.trim()) return process.env[name].trim();
  const envPath = path.join(process.cwd(), ".env");
  if (fs.existsSync(envPath)) {
    const raw = fs.readFileSync(envPath, "utf8");
    const match = raw.match(new RegExp(`^${name}="?([^\\r\\n"]+)"?`, "m"));
    if (match?.[1]) return match[1].trim();
  }
  return "";
}

const DEFAULT_KEY = "atendik-indexnow-2026-key-8f4b2c9e1a7d";
const rawBaseUrl = readEnvFallback("NEXT_PUBLIC_APP_URL") || "https://atendik.com";
const baseUrl = rawBaseUrl.startsWith("http://localhost")
  ? "https://atendik.com"
  : rawBaseUrl.replace(/\/+$/, "");
const key = readEnvFallback("INDEXNOW_KEY") || DEFAULT_KEY;
const host = new URL(baseUrl).host;

async function main() {
  const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
  if (!sitemapRes.ok) {
    throw new Error(`No se pudo descargar ${baseUrl}/sitemap.xml (HTTP ${sitemapRes.status})`);
  }
  const xml = await sitemapRes.text();
  const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].trim()).filter(Boolean);

  if (urls.length === 0) {
    throw new Error("El sitemap.xml no devolvió URLs.");
  }

  const payload = {
    host,
    key,
    keyLocation: `${baseUrl}/.well-known/indexnow-key.txt`,
    urlList: urls,
  };

  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`IndexNow respondió HTTP ${res.status}: ${text}`);
  }

  console.log(`[seo:indexnow] Enviadas ${urls.length} URLs a IndexNow (HTTP ${res.status}):`);
  for (const url of urls) {
    console.log(`  - ${url}`);
  }
}

main().catch((err) => {
  console.error("[seo:indexnow] Error:", err.message || err);
  process.exit(1);
});
