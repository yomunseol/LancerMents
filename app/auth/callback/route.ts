import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase";

function sanitizeNextPath(raw: string | null, origin: string): string | null {
  if (!raw) return null;
  if (!raw.startsWith("/") || raw.startsWith("//")) return null;
  if (raw.includes("\\") || raw.includes("@")) return null;
  try {
    const resolved = new URL(raw, origin);
    if (resolved.origin !== origin) return null;
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const safeNext = sanitizeNextPath(searchParams.get("next"), origin);

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=missing-code", origin));
  }

  const cookieStore = await cookies();
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          cookieStore.set(name, value, options);
        });
      },
    },
  });

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(new URL("/login?error=auth-code-error", origin));
  }

  const user = data.user;
  if (user) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("business_type,mfa_method")
      .eq("id", user.id)
      .maybeSingle();

    const mfaMethod = !profileError ? profile?.mfa_method : null;
    if (mfaMethod === "email") {
      const target = new URL("/verify-2fa", origin);
      if (safeNext) target.searchParams.set("next", safeNext);
      return NextResponse.redirect(target);
    }

    if (safeNext) {
      return NextResponse.redirect(new URL(safeNext, origin));
    }

    if (!profileError && !profile?.business_type) {
      return NextResponse.redirect(new URL("/onboarding", origin));
    }
  } else if (safeNext) {
    return NextResponse.redirect(new URL(safeNext, origin));
  }

  return NextResponse.redirect(new URL("/dashboard", origin));
}
