import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next");

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=missing-code`);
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
    return NextResponse.redirect(`${origin}/login?error=auth-code-error`);
  }

  const user = data.user;
  if (user) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("business_type,mfa_method")
      .eq("id", user.id)
      .maybeSingle();

    const mfaMethod = !profileError ? profile?.mfa_method : null;
    if (mfaMethod === "email" || mfaMethod === "totp") {
      const nextParam = next ? `?next=${encodeURIComponent(next)}` : "";
      return NextResponse.redirect(`${origin}/verify-2fa${nextParam}`);
    }

    if (next) {
      return NextResponse.redirect(`${origin}${next}`);
    }

    if (!profileError && !profile?.business_type) {
      return NextResponse.redirect(`${origin}/onboarding`);
    }
  } else if (next) {
    return NextResponse.redirect(`${origin}${next}`);
  }

  return NextResponse.redirect(`${origin}/dashboard`);
}
