"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { isSessionRevoked, trackSession, touchSession } from "@/lib/sessions";
import PasswordStrengthBar, {
  getPasswordStrength,
} from "@/app/components/PasswordStrengthBar";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";

type Method = "none" | "email";

const fieldClass =
  "w-full rounded-lg border border-[#E2D8E0] bg-[#FFFFFF] px-4 py-3 text-sm text-[#151115] placeholder:text-[#151115]/80 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#151115] dark:border-[#4A2E46] dark:bg-[#221C21] dark:text-[#F8F4F7] dark:placeholder:text-[#D8A8D3]/80 dark:focus:ring-[#120D11]";

async function saveTwoFactorPreference(input: {
  userId: string;
  sessionId: string;
  enabled: boolean;
  method: Method;
}): Promise<void> {
  const { userId, sessionId, enabled, method } = input;
  const { data: existing, error: selectError } = await supabase
    .from("session_2fa")
    .select("session_id")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (selectError) throw selectError;

  const patch = {
    enabled,
    method,
    updated_at: new Date().toISOString(),
  };

  if (existing) {
    const { error: updateError } = await supabase
      .from("session_2fa")
      .update(patch)
      .eq("user_id", userId);
    if (updateError) throw updateError;
    return;
  }

  const { error: insertError } = await supabase.from("session_2fa").insert({
    session_id: sessionId || crypto.randomUUID(),
    user_id: userId,
    ...patch,
  });
  if (insertError) {
    if (insertError.code === "23505") {
      const { error: retryError } = await supabase
        .from("session_2fa")
        .update(patch)
        .eq("user_id", userId);
      if (retryError) throw retryError;
      return;
    }
    throw insertError;
  }
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-[#E2D8E0] py-6 first:pt-0 last:border-b-0 last:pb-0 dark:border-[#4A2E46]">
      <h2 className="text-sm font-medium tracking-normal text-[#151115]/80 dark:text-white/75">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function SecurityPage() {
  const t = useTranslations();
  const pathname = usePathname();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwFb, setPwFb] = useState<FeedbackState>(null);

  const [userId, setUserId] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [mode, setMode] = useState<Method>("none");
  const [selected, setSelected] = useState<Method | null>(null);
  const [password, setPassword] = useState("");
  const [fb, setFb] = useState<FeedbackState>(null);
  const [dbError, setDbError] = useState<string | null>(null);

  const loadSecurity = useCallback<() => Promise<void>>(async () => {
    try {
      setDbError(null);
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return;

      setSessionId(session.access_token);
      setUserId(session.user.id);

      // Read the true 2FA preference directly from profiles.mfa_method.
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("mfa_method")
        .eq("id", session.user.id)
        .maybeSingle();
      if (profileError) throw profileError;
      const profileMethod =
        (profile as { mfa_method?: string | null } | null)?.mfa_method ?? null;
      setMode(profileMethod === "email" ? "email" : "none");

      await trackSession(session.access_token, session.user.id);
    } catch (loadError) {
      const message = rawReason(loadError);
      setDbError(message);
      setFb({
        kind: "error",
        label: t("err_load"),
        raw: message,
        onRetry: loadSecurity,
      });
    }
  }, []);

  useEffect(() => {
    void loadSecurity();
  }, [loadSecurity]);

  // Heartbeat: refresh last_active on load, every 5 minutes, and on route change.
  useEffect(() => {
    if (!sessionId) return;
    touchSession(sessionId);
    const interval = setInterval(() => touchSession(sessionId), 300000);
    return () => clearInterval(interval);
  }, [sessionId, pathname]);

  // Revoked enforcement: focus + every 60s.
  useEffect(() => {
    if (!sessionId) return;
    const check = async () => {
      if (await isSessionRevoked(sessionId)) {
        await supabase.auth.signOut();
        window.location.replace("/login?revoked=1");
      }
    };
    const onFocus = () => void check();
    window.addEventListener("focus", onFocus);
    const interval = setInterval(() => void check(), 60000);
    return () => {
      window.removeEventListener("focus", onFocus);
      clearInterval(interval);
    };
  }, [sessionId]);

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPwFb(null);

    if (newPassword !== confirmPassword) {
      setPwFb({ kind: "error", label: t("passwords_mismatch") });
      return;
    }
    if (getPasswordStrength(newPassword) < 3) {
      setPwFb({ kind: "error", label: t("password_too_weak") });
      return;
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user?.email) throw new Error("Your session expired. Please sign in again.");

      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });
      if (reauthError) throw new Error("Your current password is incorrect.");

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (updateError) throw updateError;

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwFb({ kind: "success", label: t("saved") });
    } catch (changeError) {
      setPwFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(changeError),
      });
    }
  }

  function chooseMethod(next: Method) {
    if (next === mode) return;
    setFb(null);
    setPassword("");
    setSelected(next);
  }

  async function handleConfirmPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFb(null);
    setDbError(null);
    if (!selected || !userId) return;

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user?.email) throw new Error("Your session expired. Please sign in again.");

      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password,
      });
      if (reauthError) throw new Error("Incorrect password.");

      const expectedMfaMethod: "email" | "none" =
        selected === "email" ? "email" : "none";
      const { data: updatedProfile, error: updateProfileError } =
        selected === "email"
          ? await supabase
              .from("profiles")
              .update({ mfa_method: "email" })
              .eq("id", user.id)
              .select("id, mfa_method")
              .single()
          : await supabase
              .from("profiles")
              .update({ mfa_method: "none" })
              .eq("id", user.id)
              .select("id, mfa_method")
              .single();

      if (updateProfileError) {
        console.error("[security] mfa_method update failed", updateProfileError);
        throw new Error(updateProfileError.message);
      }

      const savedMfaMethod =
        (updatedProfile as { id?: string; mfa_method?: string | null } | null)
          ?.mfa_method ?? null;
      if (selected === "email" && savedMfaMethod !== "email") {
        const message = `Email 2FA did not save: expected mfa_method "email" but got "${String(savedMfaMethod)}"`;
        console.error("[security]", message, updatedProfile);
        throw new Error(message);
      }
      if (savedMfaMethod !== expectedMfaMethod) {
        const message = `mfa_method mismatch: expected "${expectedMfaMethod}" but got "${String(savedMfaMethod)}"`;
        console.error("[security]", message, updatedProfile);
        throw new Error(message);
      }

      // Immediately re-fetch from Supabase to verify the persisted DB value.
      const { data: persistedProfile, error: persistedError } = await supabase
        .from("profiles")
        .select("mfa_method")
        .eq("id", user.id)
        .single();
      if (persistedError) {
        console.error("[security] mfa_method re-fetch failed", persistedError);
        throw new Error(persistedError.message);
      }
      const persistedMfaMethod =
        (persistedProfile as { mfa_method?: string | null } | null)
          ?.mfa_method ?? null;
      if (selected === "email" && persistedMfaMethod !== "email") {
        const message = `Email 2FA did not persist: DB profiles.mfa_method is "${String(persistedMfaMethod)}" instead of "email"`;
        console.error("[security]", message, persistedProfile);
        throw new Error(message);
      }
      if (persistedMfaMethod !== expectedMfaMethod) {
        const message = `mfa_method persistence mismatch: expected "${expectedMfaMethod}" but DB has "${String(persistedMfaMethod)}"`;
        console.error("[security]", message, persistedProfile);
        throw new Error(message);
      }

      try {
        await saveTwoFactorPreference({
          userId,
          sessionId,
          enabled: selected !== "none",
          method: selected,
        });
      } catch (secondaryError) {
        // profiles.mfa_method is authoritative; keep it saved even if the
        // secondary session_2fa mirror is temporarily unavailable.
        console.error("[security] session_2fa sync failed", secondaryError);
      }

      setMode(persistedMfaMethod === "email" ? "email" : "none");
      setSelected(null);
      setPassword("");
      setFb({ kind: "success", label: t("saved") });
    } catch (confirmError) {
      const message = rawReason(confirmError);
      setDbError(message);
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: message,
      });
    }
  }


  return (
    <>
      <h1 className="text-2xl font-light tracking-[-0.025em] text-[#151115] sm:text-3xl dark:text-[#F8F4F7]">
        {t("security")}
      </h1>
      <p className="mt-1 text-sm text-[#151115]/70 dark:text-white/75">
        {t("two_factor")}, {t("change_password")}.
      </p>

      <div className="mt-8 max-w-2xl rounded-2xl border border-[#E2D8E0] bg-[#FFFFFF] p-8 dark:border-[#4A2E46] dark:bg-[#221C21]">
        <SectionCard title={t("change_password")}>
          <form onSubmit={handleChangePassword} className="flex flex-col gap-4">
            <input type="password" required autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder={t("password")} className={fieldClass} />
            <input type="password" required autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder={t("password_new")} className={fieldClass} />
            <PasswordStrengthBar password={newPassword} />
            <input type="password" required autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder={t("confirm_password")} className={fieldClass} />
            {pwFb && (
              <FeedbackBanner kind={pwFb.kind} label={pwFb.label} raw={pwFb.raw} onRetry={pwFb.onRetry} />
            )}
            <button type="submit" className="w-fit rounded-md bg-[#85587D] px-6 py-2.5 text-sm font-semibold text-[#120D11] transition-all duration-200 hover:opacity-90 dark:bg-[#D8A8D3] dark:text-[#120D11]">
              {t("save")}
            </button>
          </form>
        </SectionCard>

        <SectionCard title={t("two_factor")}>
          {mode === "email" && (
            <div className="mb-4">
              <span className="inline-flex w-fit items-center rounded-full bg-green-500/15 px-3 py-1 text-xs font-semibold text-green-600 dark:text-green-400">
                {t("active_email_2fa")}
              </span>
            </div>
          )}
          {dbError && (
            <p
              role="alert"
              className="mb-4 break-all text-xs font-medium text-red-600 dark:text-red-400"
            >
              {dbError}
            </p>
          )}
          {fb && (
            <FeedbackBanner kind={fb.kind} label={fb.label} raw={fb.raw} onRetry={fb.onRetry} />
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2D8E0] p-4 dark:border-[#4A2E46]">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#151115] dark:text-[#F8F4F7]">
                {t("method_email")}
              </p>
              <p className="mt-1 text-xs opacity-70">{t("auth.emailCodeHint")}</p>
              <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#151115]/60 dark:text-white/60">
                {mode === "email" ? t("enabled") : t("disabled")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => chooseMethod(mode === "email" ? "none" : "email")}
              aria-pressed={mode === "email"}
              className="shrink-0 rounded-lg border border-[#E2D8E0] px-4 py-2 text-sm font-semibold text-[#151115] transition-all duration-200 hover:shadow-lg dark:border-[#4A2E46] dark:text-[#F8F4F7]"
            >
              {mode === "email" ? t("disable_email_2fa") : t("enable_email_2fa")}
            </button>
          </div>

          {selected && (
            <form onSubmit={handleConfirmPassword} className="mt-4 flex flex-col gap-3">
              <p className="text-sm opacity-70">
                {t("confirm_password")}
              </p>
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t("password")} className={fieldClass} />
              <div className="flex gap-2">
                <button type="submit" className="rounded-lg bg-[#85587D] px-4 py-2 text-sm font-semibold text-white transition-all duration-200 hover:opacity-90 dark:bg-[#D8A8D3] dark:text-[#120D11]">
                  {selected === "email" ? t("enable_email_2fa") : t("disable_email_2fa")}
                </button>
                <button type="button" onClick={() => { setSelected(null); setPassword(""); }} className="rounded-lg border border-[#E2D8E0] px-4 py-2 text-sm font-semibold transition-all duration-200 dark:border-[#4A2E46]">
                  {t("cancel")}
                </button>
              </div>
            </form>
          )}
        </SectionCard>
      </div>
    </>
  );
}
