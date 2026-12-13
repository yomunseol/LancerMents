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

  const loadSecurity = useCallback<() => Promise<void>>(async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return;

      setSessionId(session.access_token);
      setUserId(session.user.id);

      // Email-code 2FA preference lives in public.session_2fa.
      const { data: twoFactor } = await supabase
        .from("session_2fa")
        .select("enabled")
        .eq("user_id", session.user.id)
        .maybeSingle();

      setMode((twoFactor as { enabled?: boolean } | null)?.enabled ? "email" : "none");

      await trackSession(session.access_token, session.user.id);
    } catch (loadError) {
      setFb({
        kind: "error",
        label: t("err_load"),
        raw: rawReason(loadError),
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

      const { error: upsertError } = await supabase
        .from("session_2fa")
        .upsert(
          { user_id: userId, enabled: selected === "email", updated_at: new Date().toISOString() },
          { onConflict: "user_id" },
        );
      if (upsertError) throw upsertError;

      setMode(selected);
      setSelected(null);
      setPassword("");
      setFb({ kind: "success", label: t("saved") });
    } catch (confirmError) {
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(confirmError),
      });
    }
  }

  const METHODS: { id: Method; title: string; sub: string }[] = [
    { id: "none", title: t("method_none"), sub: t("mf_none_sub") },
    { id: "email", title: t("method_email"), sub: t("mf_email_sub") },
  ];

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
            <input type="password" required autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder={`${t("password")} (new)`} className={fieldClass} />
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
          {fb && (
            <FeedbackBanner kind={fb.kind} label={fb.label} raw={fb.raw} onRetry={fb.onRetry} />
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {METHODS.map((option) => {
              const active = mode === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => chooseMethod(option.id)}
                  aria-pressed={active}
                  className={`rounded-xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 ${
                    active
                      ? "border-2 border-[#151115] dark:border-[#D8A8D3]"
                      : "border-[#E2D8E0] dark:border-[#4A2E46]"
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#151115] dark:text-[#F8F4F7]">
                      {option.title}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        active
                          ? "bg-green-500/15 text-green-600 dark:text-green-400"
                          : "bg-red-500/15 text-red-600 dark:text-red-400"
                      }`}
                    >
                      {active ? t("enabled") : t("disabled")}
                    </span>
                  </span>
                  <span className="mt-2 block text-xs opacity-70">{option.sub}</span>
                </button>
              );
            })}
          </div>

          {selected && (
            <form onSubmit={handleConfirmPassword} className="mt-4 flex flex-col gap-3">
              <p className="text-sm opacity-70">
                {t("confirm_password")}
              </p>
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t("password")} className={fieldClass} />
              <div className="flex gap-2">
                <button type="submit" className="rounded-lg bg-[#85587D] px-4 py-2 text-sm font-semibold text-[#120D11] transition-all duration-200 hover:opacity-90 dark:bg-[#D8A8D3] dark:text-[#120D11]">
                  {t("continue")}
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
