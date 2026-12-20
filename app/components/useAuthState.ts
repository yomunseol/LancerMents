"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { canonicalPlan, type CanonicalPlan } from "@/lib/profile";

export type AuthState = "guest" | "pending_2fa" | "authed";

export type AuthSession = {
  state: AuthState;
  user: User | null;
  loading: boolean;
  plan: CanonicalPlan | null;
  displayName: string | null;
  initials: string;
};

const TWO_FACTOR_STORAGE_KEY = "session_2fa_verified";
const TWO_FACTOR_PENDING_KEY = "lm_2fa_pending";
const TWO_FACTOR_VERIFIED_FOR_KEY = "lm_2fa_verified_for";
const TWO_FACTOR_COOKIE = "lm_2fa_verified";
const TWO_FACTOR_EVENT = "lm-session-2fa-change";
const TWO_FACTOR_MAX_AGE = 60 * 60 * 24 * 365;

type ProfileRow = {
  display_name: string | null;
  plan_type: string | null;
  mfa_method: string | null;
  email: string | null;
};

function dispatchTwoFactorChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(TWO_FACTOR_EVENT));
  }
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${name}=`;
  const entry = document.cookie
    .split("; ")
    .find((part) => part.startsWith(prefix));
  if (!entry) return null;
  const raw = entry.slice(prefix.length);
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function writeCookie(name: string, value: string, maxAge: number) {
  if (typeof document === "undefined") return;
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; secure"
      : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; samesite=lax${secure}`;
}

function clearCookie(name: string) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=; path=/; max-age=0; samesite=lax`;
}

function setTwoFactorCookie(value: "0" | "1") {
  writeCookie(TWO_FACTOR_COOKIE, value, TWO_FACTOR_MAX_AGE);
}

function clearTwoFactorCookie() {
  clearCookie(TWO_FACTOR_COOKIE);
}

function persistVerifiedFor(userId: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TWO_FACTOR_VERIFIED_FOR_KEY, userId);
  window.sessionStorage.setItem(TWO_FACTOR_VERIFIED_FOR_KEY, userId);
  writeCookie(TWO_FACTOR_VERIFIED_FOR_KEY, userId, TWO_FACTOR_MAX_AGE);
}

function clearPersistedVerifiedFor() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TWO_FACTOR_VERIFIED_FOR_KEY);
  window.sessionStorage.removeItem(TWO_FACTOR_VERIFIED_FOR_KEY);
  clearCookie(TWO_FACTOR_VERIFIED_FOR_KEY);
}

export function markTwoFactorPending(userId?: string) {
  if (typeof window === "undefined") return;
  if (userId) {
    window.sessionStorage.setItem(TWO_FACTOR_PENDING_KEY, userId);
  }
  clearPersistedVerifiedFor();
  window.sessionStorage.setItem(TWO_FACTOR_STORAGE_KEY, "false");
  setTwoFactorCookie("0");
  dispatchTwoFactorChange();
}

export function markTwoFactorVerified(userId?: string) {
  if (typeof window === "undefined") return;
  if (userId) {
    persistVerifiedFor(userId);
  }
  window.sessionStorage.removeItem(TWO_FACTOR_PENDING_KEY);
  window.sessionStorage.setItem(TWO_FACTOR_STORAGE_KEY, "true");
  setTwoFactorCookie("1");
  dispatchTwoFactorChange();
}

export function clearTwoFactorState() {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(TWO_FACTOR_STORAGE_KEY);
  window.sessionStorage.removeItem(TWO_FACTOR_PENDING_KEY);
  window.sessionStorage.removeItem("lm_pending_2fa");
  clearPersistedVerifiedFor();
  clearTwoFactorCookie();
  dispatchTwoFactorChange();
}

export function readTwoFactorVerifiedFor(): string | null {
  if (typeof window === "undefined") return null;
  const stored = window.localStorage.getItem(TWO_FACTOR_VERIFIED_FOR_KEY);
  if (stored) return stored;
  const fromCookie = readCookie(TWO_FACTOR_VERIFIED_FOR_KEY);
  if (fromCookie) {
    try {
      window.localStorage.setItem(TWO_FACTOR_VERIFIED_FOR_KEY, fromCookie);
    } catch {
      /* localStorage unavailable */
    }
    return fromCookie;
  }
  const fromSession = window.sessionStorage.getItem(TWO_FACTOR_VERIFIED_FOR_KEY);
  if (fromSession) {
    persistVerifiedFor(fromSession);
    return fromSession;
  }
  return null;
}

export function readSession2faVerified(): boolean | null {
  if (typeof window === "undefined") return null;
  const value = window.sessionStorage.getItem(TWO_FACTOR_STORAGE_KEY);
  if (value === "true") return true;
  if (value === "false") return false;
  return readTwoFactorVerifiedFor() ? true : null;
}

export function isSession2faPending(
  mfaMethod: string | null | undefined,
  userId?: string,
): boolean {
  if (!mfaMethod || mfaMethod === "none") return false;
  if (userId) return readTwoFactorVerifiedFor() !== userId;
  return readSession2faVerified() !== true;
}

function initialsFrom(name: string): string {
  return (
    name
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || ""
  );
}

/**
 * Shared auth + profile state for public chrome/CTAs.
 * Subscribes to Supabase auth changes so logout clears the UI immediately,
 * and treats a session with pending 2FA as not fully signed in.
 */
export function useAuthSession(): AuthSession {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [verifiedFor, setVerifiedFor] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setVerifiedFor(readTwoFactorVerifiedFor());
    refresh();
    window.addEventListener(TWO_FACTOR_EVENT, refresh);
    return () => window.removeEventListener(TWO_FACTOR_EVENT, refresh);
  }, []);

  useEffect(() => {
    let active = true;

    async function syncUser(nextUser: User | null) {
      if (!active) return;
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("display_name,plan_type,mfa_method,email")
          .eq("id", nextUser.id)
          .maybeSingle();
        if (!active) return;
        if (error) {
          setProfile(null);
        } else {
          setProfile((data as ProfileRow | null) ?? null);
        }
      } catch {
        if (active) setProfile(null);
      } finally {
        if (active) setLoading(false);
      }
    }

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (active) void syncUser(session?.user ?? null);
      })
      .catch(() => {
        if (active) void syncUser(null);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session?.user) {
        clearTwoFactorState();
        if (!active) return;
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }
      const nextUser = session.user;
      // Defer Supabase queries out of the auth callback to avoid deadlocks.
      setTimeout(() => {
        if (active) void syncUser(nextUser);
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const mfaActive = profile?.mfa_method === "email";
  const pending2fa = Boolean(user && mfaActive && verifiedFor !== user.id);
  const state: AuthState = !user ? "guest" : pending2fa ? "pending_2fa" : "authed";
  const displayName = profile?.display_name ?? profile?.email ?? user?.email ?? null;

  return {
    state,
    user,
    loading,
    plan: canonicalPlan(profile?.plan_type ?? null),
    displayName,
    initials: displayName ? initialsFrom(displayName) : "",
  };
}

export function useAuthState(): AuthState {
  return useAuthSession().state;
}
