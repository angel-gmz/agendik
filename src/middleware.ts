import { NextRequest, NextResponse } from "next/server";
import { extractSubdomain } from "./lib/subdomain";

const SESSION_COOKIE_NAME = "agenteia_session";
const NO_STORE_CACHE_CONTROL = "private, no-store, no-cache, must-revalidate, max-age=0";

const MAX_DOMAIN_CACHE_ENTRIES = 500;
const domainCache = new Map<string, { slug: string | null; expiresAt: number }>();

function isProtectedPath(pathname: string): boolean {
  return (
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/") ||
    pathname === "/superadmin" ||
    pathname.startsWith("/superadmin/")
  );
}

function withNoStore(res: NextResponse): NextResponse {
  res.headers.set("Cache-Control", NO_STORE_CACHE_CONTROL);
  res.headers.set("Pragma", "no-cache");
  return res;
}

function redirectToLogin(request: NextRequest): NextResponse {
  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  return withNoStore(NextResponse.redirect(loginUrl));
}

async function resolveCustomDomainSlug(
  request: NextRequest,
  hostWithoutPort: string
): Promise<string | null> {
  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000")
    .split(":")[0]
    .toLowerCase();

  if (
    !hostWithoutPort ||
    hostWithoutPort === "localhost" ||
    hostWithoutPort === "127.0.0.1" ||
    hostWithoutPort === rootDomain ||
    hostWithoutPort === `www.${rootDomain}` ||
    hostWithoutPort.endsWith(`.${rootDomain}`)
  ) {
    return null;
  }

  const cached = domainCache.get(hostWithoutPort);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.slug;
  }

  try {
    const res = await fetch(
      `${request.nextUrl.origin}/api/public/resolve-domain?host=${encodeURIComponent(hostWithoutPort)}`,
      { cache: "no-store" }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { slug?: string | null };
    const slug = data.slug || null;
    if (domainCache.size >= MAX_DOMAIN_CACHE_ENTRIES) {
      const now = Date.now();
      for (const [key, entry] of domainCache.entries()) {
        if (entry.expiresAt <= now) domainCache.delete(key);
      }
      if (domainCache.size >= MAX_DOMAIN_CACHE_ENTRIES) {
        const oldestKey = domainCache.keys().next().value;
        if (oldestKey !== undefined) domainCache.delete(oldestKey);
      }
    }
    domainCache.set(hostWithoutPort, { slug, expiresAt: Date.now() + 60_000 });
    return slug;
  } catch {
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const host = request.headers.get("host");
  const hostWithoutPort = (host || "").toLowerCase().split(":")[0];
  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000")
    .split(":")[0]
    .toLowerCase();

  if (
    rootDomain &&
    rootDomain !== "localhost" &&
    !/^\d+\.\d+\.\d+\.\d+$/.test(rootDomain) &&
    hostWithoutPort === `www.${rootDomain}`
  ) {
    const targetUrl = new URL(
      `${pathname}${request.nextUrl.search}`,
      `https://${rootDomain}`
    );
    return NextResponse.redirect(targetUrl, 301);
  }

  // Skip static assets and internal Next routes
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/widget.js") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const hasSessionCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  if (isProtectedPath(pathname) && !hasSessionCookie) {
    return redirectToLogin(request);
  }

  let tenantSlug = extractSubdomain(host);

  if (!tenantSlug) {
    tenantSlug = await resolveCustomDomainSlug(request, hostWithoutPort);
  }

  if (tenantSlug) {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-tenant-slug", tenantSlug);

    if (pathname === "/") {
      const url = request.nextUrl.clone();
      url.pathname = `/chat/${tenantSlug}`;
      return NextResponse.rewrite(url, { request: { headers: requestHeaders } });
    }

    if (pathname === "/admin" || pathname === "/panel") {
      if (!hasSessionCookie) {
        return redirectToLogin(request);
      }
      const url = request.nextUrl.clone();
      url.pathname = `/dashboard/${tenantSlug}`;
      return withNoStore(NextResponse.rewrite(url, { request: { headers: requestHeaders } }));
    }

    const res = NextResponse.next({ request: { headers: requestHeaders } });
    return isProtectedPath(pathname) ? withNoStore(res) : res;
  }

  const res = NextResponse.next();
  return isProtectedPath(pathname) ? withNoStore(res) : res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
