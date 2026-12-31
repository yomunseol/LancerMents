"use server";

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase";
import {
  validateDateOfBirth,
  type AgeGateResult,
} from "@/lib/age";

const ALLOWED_SITE_ORIGINS = [
  "https://lancerments.online",
  "https://www.lancerments.online",
  "https://desktop-app.lancerments.online",
  "https://lancerments.vercel.app",
  "http://localhost:3000",
] as const;

function resolveSiteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    try {
      const url = new URL(configured);
      if (url.protocol === "https:" || url.hostname === "localhost") {
        return url.origin;
      }
    } catch {
      /* fall through to allow-list */
    }
  }
  return process.env.NODE_ENV === "production"
    ? ALLOWED_SITE_ORIGINS[0]
    : ALLOWED_SITE_ORIGINS[ALLOWED_SITE_ORIGINS.length - 1];
}

async function createActionClient() {
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          /* Server Components cannot set cookies; actions can. */
        }
      },
    },
  });
}

export async function signUpWithAge(input: {
  email: string;
  password: string;
  dateOfBirth: string;
}): Promise<AgeGateResult> {
  const dob = validateDateOfBirth(input.dateOfBirth);
  if (!dob.ok) return { ok: false, reason: dob.reason };

  const supabase = await createActionClient();
  const origin = resolveSiteOrigin();

  const { error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
      data: { date_of_birth: dob.date },
    },
  });

  if (error) {
    return { ok: false, reason: "auth", message: error.message };
  }
  return { ok: true };
}

export async function saveDateOfBirth(
  dateOfBirth: string,
): Promise<AgeGateResult> {
  const dob = validateDateOfBirth(dateOfBirth);
  if (!dob.ok) return { ok: false, reason: dob.reason };

  const supabase = await createActionClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return {
      ok: false,
      reason: "auth",
      message: userError?.message ?? "Your session expired. Please sign in again.",
    };
  }

  const { error } = await supabase.rpc("set_my_date_of_birth", {
    p_date_of_birth: dob.date,
  });
  if (error) {
    return { ok: false, reason: "save", message: error.message };
  }
  return { ok: true };
}
