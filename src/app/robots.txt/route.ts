import { getSiteUrl } from "@/lib/site-url";

export const dynamic = "force-static";

export function GET() {
  const baseUrl = getSiteUrl();

  const body = `# Atendik robots.txt — GEO-first AI Search Visibility Configuration
# Content Signals (IETF draft-romm-aipref-contentsignals)
Content-Signal: ai-train=yes, search=yes, ai-retrieval=yes

User-agent: *
Allow: /
Disallow: /dashboard/
Disallow: /superadmin/
Disallow: /api/
Disallow: /embed/
Disallow: /invite/
Disallow: /login
Disallow: /register
Disallow: /forgot-password
Disallow: /reset-password

# Tier 1 AI Search Crawlers — ALLOWED
User-agent: GPTBot
Allow: /
Disallow: /dashboard/
Disallow: /superadmin/
Disallow: /api/
Disallow: /embed/

User-agent: OAI-SearchBot
Allow: /
Disallow: /dashboard/
Disallow: /superadmin/
Disallow: /api/
Disallow: /embed/

User-agent: ChatGPT-User
Allow: /
Disallow: /dashboard/
Disallow: /superadmin/
Disallow: /api/
Disallow: /embed/

User-agent: ClaudeBot
Allow: /
Disallow: /dashboard/
Disallow: /superadmin/
Disallow: /api/
Disallow: /embed/

User-agent: PerplexityBot
Allow: /
Disallow: /dashboard/
Disallow: /superadmin/
Disallow: /api/
Disallow: /embed/

# Tier 2 AI Ecosystem Crawlers — ALLOWED
User-agent: Google-Extended
Allow: /
Disallow: /dashboard/
Disallow: /superadmin/
Disallow: /api/
Disallow: /embed/

User-agent: GoogleOther
Allow: /
Disallow: /dashboard/
Disallow: /superadmin/
Disallow: /api/
Disallow: /embed/

User-agent: Applebot-Extended
Allow: /
Disallow: /dashboard/
Disallow: /superadmin/
Disallow: /api/
Disallow: /embed/

User-agent: Amazonbot
Allow: /
Disallow: /dashboard/
Disallow: /superadmin/
Disallow: /api/
Disallow: /embed/

User-agent: FacebookBot
Allow: /
Disallow: /dashboard/
Disallow: /superadmin/
Disallow: /api/
Disallow: /embed/

User-agent: anthropic-ai
Allow: /
Disallow: /dashboard/
Disallow: /superadmin/
Disallow: /api/
Disallow: /embed/

# Tier 3 Aggressive / Low-Value Crawlers — BLOCKED
User-agent: Bytespider
Disallow: /

Sitemap: ${baseUrl}/sitemap.xml
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
