import { NextResponse, type NextRequest } from "next/server";
import { metric } from "@vercel/functions";
import { getCanonicalSiteUrl } from "@/lib/env";
import { resolvePostLoginRedirect } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { sanitizeRedirectPath } from "@/lib/validators/common";

/**
 * Handles OAuth callbacks (Google Sign-In) and PKCE verification redirects.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const errorDesc = searchParams.get("error_description") ?? searchParams.get("error");
  const next = sanitizeRedirectPath(searchParams.get("next"), "/");
  const canonicalOrigin = getCanonicalSiteUrl(origin);

  if (errorDesc) {
    metric("auth.callback", 1, { outcome: "error" });
    return NextResponse.redirect(
      `${canonicalOrigin}/auth/auth-error?reason=oauth_error&message=${encodeURIComponent(
        errorDesc
      )}&next=${encodeURIComponent(next)}`
    );
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      await supabase.rpc("ensure_starter_border");
      metric("auth.callback", 1, { outcome: "success" });
      const destination = await resolvePostLoginRedirect(next);
      return NextResponse.redirect(`${canonicalOrigin}${destination}`);
    }

    metric("auth.callback", 1, { outcome: "error" });
    const reason = error.message.toLowerCase().includes("code verifier")
      ? "cross_device_pkce"
      : "expired_or_used";

    return NextResponse.redirect(
      `${canonicalOrigin}/auth/auth-error?reason=${reason}&message=${encodeURIComponent(
        error.message
      )}&next=${encodeURIComponent(next)}`
    );
  }

  return NextResponse.redirect(
    `${canonicalOrigin}/auth/auth-error?reason=missing_code&next=${encodeURIComponent(next)}`
  );
}
