import { NextRequest, NextResponse } from "next/server";
import { requireTenantAccess } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/crypto";
import {
  exchangeGoogleCode,
  type GoogleOAuthReturnTo,
  verifyGoogleOAuthState,
} from "@/lib/integrations/google-calendar";

function buildReturnUrl(
  appUrl: string,
  tenantSlug: string,
  returnTo: GoogleOAuthReturnTo,
  status: "connected" | "denied" | "error"
): string {
  if (returnTo === "onboarding") {
    return `${appUrl}/dashboard/${tenantSlug}/onboarding?step=2&google=${status}`;
  }
  return `${appUrl}/dashboard/${tenantSlug}/channels?tab=calendar&google=${status}`;
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const oauthError = request.nextUrl.searchParams.get("error");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const verified = state ? verifyGoogleOAuthState(state) : null;
  if (!verified) {
    return NextResponse.redirect(`${appUrl}/?google_error=invalid_state`);
  }

  if (oauthError) {
    return NextResponse.redirect(
      buildReturnUrl(appUrl, verified.tenantSlug, verified.returnTo, "denied")
    );
  }

  if (!code) {
    return NextResponse.redirect(
      buildReturnUrl(appUrl, verified.tenantSlug, verified.returnTo, "error")
    );
  }

  try {
    const { session, tenant } = await requireTenantAccess(verified.tenantSlug, [
      "OWNER",
      "ADMIN",
    ]);
    if (session.userId !== verified.userId) {
      return NextResponse.redirect(
        buildReturnUrl(appUrl, verified.tenantSlug, verified.returnTo, "error")
      );
    }

    const tokens = await exchangeGoogleCode(code);

    // Fetch user email
    let googleEmail: string | undefined;
    try {
      const profileRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      });
      if (profileRes.ok) {
        const profile = (await profileRes.json()) as { email?: string };
        googleEmail = profile.email;
      }
    } catch {
      // Optional
    }

    await prisma.googleCalendarConnection.upsert({
      where: { tenantId: tenant.id },
      create: {
        tenantId: tenant.id,
        googleEmail,
        calendarId: "primary",
        accessTokenEncrypted: encryptSecret(tokens.access_token),
        refreshTokenEncrypted: tokens.refresh_token
          ? encryptSecret(tokens.refresh_token)
          : null,
        tokenExpiresAt: tokens.expires_in
          ? new Date(Date.now() + tokens.expires_in * 1000)
          : null,
        syncEnabled: true,
      },
      update: {
        googleEmail,
        accessTokenEncrypted: encryptSecret(tokens.access_token),
        refreshTokenEncrypted: tokens.refresh_token
          ? encryptSecret(tokens.refresh_token)
          : undefined,
        tokenExpiresAt: tokens.expires_in
          ? new Date(Date.now() + tokens.expires_in * 1000)
          : null,
        syncEnabled: true,
      },
    });

    return NextResponse.redirect(
      buildReturnUrl(appUrl, tenant.slug, verified.returnTo, "connected")
    );
  } catch {
    return NextResponse.redirect(
      buildReturnUrl(appUrl, verified.tenantSlug, verified.returnTo, "error")
    );
  }
}
