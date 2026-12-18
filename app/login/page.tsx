"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";
import VerificationCodeCard from "@/app/components/VerificationCodeCard";
import {
  clearTwoFactorState,
  markTwoFactorPending,
  markTwoFactorVerified,
} from "@/app/components/useAuthState";

const fieldClass =
  "w-full rounded-lg border border-[#E2B4CC]/25 bg-[#FFFFFF] px-4 py-3 text-sm text-[#1A1318] placeholder:text-[#7E4E68]/70 focus:outline-none focus:ring-2 focus:ring-[#7E4E68]/40 dark:bg-[#261C26] dark:text-[#F8F2F6] dark:placeholder:text-[#B8A3B0] dark:focus:ring-[#E2B4CC]/40";
const primaryButtonClass =
  "w-full rounded-lg bg-[#7E4E68] px-4 py-3 text-sm font-semibold text-[#FFFFFF] transition-colors hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#E2B4CC] dark:text-[#120D12] dark:opacity-100";

export default function LoginPage() {
  const router = useRouter();
  const t = useTranslations();
  const [step, setStep] = useState<"credentials" | "verify-2fa">("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [fb, setFb] = useState<FeedbackState>(null);
  const [loading, setLoading] = useState(false);
  const [isCheckingMfa, setIsCheckingMfa] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [debugMfaMethod, setDebugMfaMethod] = useState("not checked");

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  useEffect(() => {
    const authError = new URLSearchParams(window.location.search).get("error");
    if (authError === "auth-code-error") {
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: "We couldn't verify that sign-in link. Please log in again.",
      });
    } else if (authError === "missing-code") {
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: "That link is missing its verification code. Please try again.",
      });
    }
  }, []);

  async function routeAfterAuth() {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) {
        router.push("/login");
        return;
      }

      const { data, error: profileError } = await supabase
        .from("profiles")
        .select("business_type,plan_type,mfa_method")
        .eq("id", user.id)
        .maybeSingle();
      if (profileError) throw profileError;

      const profile = data as {
        business_type?: string | null;
        plan_type?: string | null;
        mfa_method?: string | null;
      } | null;

      const mfaMethod = profile?.mfa_method ?? null;
      setDebugMfaMethod(String(mfaMethod));
      if (mfaMethod === "email" || mfaMethod === "totp") {
        const verifiedFor =
          typeof window !== "undefined"
            ? window.sessionStorage.getItem("lm_2fa_verified_for")
            : null;
        if (verifiedFor !== user.id) {
          if (mfaMethod === "email") {
            // Never leave /login before verifying the emailed 2FA code.
            setStep("verify-2fa");
          } else {
            router.push("/verify-2fa");
          }
          return;
        }
      }

      const business = profile?.business_type;
      const plan = profile?.plan_type;

      router.push(business && plan ? "/dashboard" : "/onboarding");
    } catch (error) {
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(error) });
    }
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setFb(null);

    // Clear any stale verification flag before creating a new session.
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem("lm_2fa_verified_for");
    }

    const { data: signInData, error: signInError } =
      await supabase.auth.signInWithPassword({ email, password });

    if (signInError || !signInData.user) {
      setLoading(false);
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(signInError) });
      return;
    }

    // Pending 2FA sessions are not fully signed in until the code is verified.
    setIsCheckingMfa(true);
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("mfa_method")
      .eq("id", signInData.user.id)
      .maybeSingle();

    if (profileError) {
      setDebugMfaMethod(`error: ${profileError.message}`);
      setIsCheckingMfa(false);
      setLoading(false);
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: profileError.message,
      });
      return;
    }

    const mfaMethod =
      (profile as { mfa_method?: string | null } | null)?.mfa_method ?? null;
    setDebugMfaMethod(String(mfaMethod));
    console.debug("[login] profiles.mfa_method =", mfaMethod);

    if (mfaMethod === "email") {
      markTwoFactorPending(signInData.user.id);
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false },
      });
      setIsCheckingMfa(false);
      setLoading(false);
      if (otpError) {
        setFb({
          kind: "error",
          label: t("err_save"),
          raw: rawReason(otpError),
        });
        return;
      }
      setCode("");
      setResendIn(30);
      setStep("verify-2fa");
      return;
    }

    if (mfaMethod === "totp") {
      markTwoFactorPending(signInData.user.id);
      setIsCheckingMfa(false);
      setLoading(false);
      router.push("/verify-2fa");
      return;
    }

    clearTwoFactorState();
    setIsCheckingMfa(false);
    setLoading(false);
    await routeAfterAuth();
  }

  async function resendCode() {
    if (resendIn > 0) return;
    setFb(null);
    const { error: otpError } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false },
    });
    if (otpError) {
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(otpError) });
      return;
    }
    setResendIn(30);
    setFb({ kind: "success", label: t("saved") });
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = code.trim();
    if (token.length < 8) return;
    setLoading(true);
    setFb(null);

    const { data: verifyData, error: verifyError } =
      await supabase.auth.verifyOtp({
        email,
        token,
        type: "email",
      });

    setLoading(false);

    if (verifyError) {
      setFb({ kind: "error", label: t("invalid_code"), raw: rawReason(verifyError) });
      return;
    }

    const verifiedUserId =
      verifyData.user?.id ??
      verifyData.session?.user.id ??
      (await supabase.auth.getUser()).data.user?.id;
    if (verifiedUserId) {
      markTwoFactorVerified(verifiedUserId);
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem("lm_2fa_verified_for", verifiedUserId);
      }
    }
    await routeAfterAuth();
  }

  if (step === "verify-2fa") {
    return (
      <>
        <VerificationCodeCard
          title={t("two_factor")}
          description={t("auth.verificationCodeHint")}
          code={code}
          onCodeChange={setCode}
          codeLength={8}
          loading={loading}
          submitLabel={t("auth.verify")}
          onSubmit={handleVerify}
          feedback={fb}
          onResend={resendCode}
          resendSeconds={resendIn}
          onBack={() => setStep("credentials")}
          backLabel={t("auth.backToLogin")}
        />
        <p className="mx-auto mt-3 max-w-md text-center font-mono text-[11px] text-[#151115]/60 dark:text-white/60">
          debug: profiles.mfa_method = {debugMfaMethod}
        </p>
      </>
    );
  }

  return (
    <div className="mx-auto mt-20 max-w-md rounded-2xl border border-[#E2D8E0] bg-[#FFFFFF] p-8 dark:border-[#4A2E46] dark:bg-[#221C21]">
      <h1 className="text-2xl font-bold text-[#151115] dark:text-[#F8F4F7]">
        {t("welcome")}
      </h1>
      <p className="mt-2 text-sm text-[#151115]/70 dark:text-white/75">
        {t("login_sub")}
      </p>
      <p className="mt-1 font-mono text-[11px] text-[#151115]/60 dark:text-white/60">
        debug: profiles.mfa_method = {debugMfaMethod}
      </p>

      <form onSubmit={handleLogin} className="mt-6 flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm font-medium text-[#151115] dark:text-[#F8F4F7]">
          {t("email")}
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className={fieldClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-[#151115] dark:text-[#F8F4F7]">
          {t("password")}
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
            className={fieldClass}
          />
        </label>

        <button
          type="submit"
          disabled={loading || isCheckingMfa}
          className={primaryButtonClass}
        >
          {loading || isCheckingMfa ? t("loading") : t("login")}
        </button>
      </form>

      {fb && (
        <div className="mt-4">
          <FeedbackBanner
            kind={fb.kind}
            label={fb.label}
            raw={fb.raw}
            onRetry={fb.onRetry}
          />
        </div>
      )}

      <p className="mt-6 text-sm text-[#151115]/70 dark:text-white/75">
        {t("need_account")}{" "}
        <Link
          href="/signup"
          className="font-medium text-[#151115] hover:underline dark:text-[#F8F4F7]"
        >
          {t("signup")}
        </Link>
      </p>
    </div>
  );
}
