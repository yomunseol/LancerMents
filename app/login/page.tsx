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
import LancerMentsLogoMark from "@/app/components/LancerMentsLogoMark";

const fieldClass =
  "w-full rounded-lg border border-[#E2B4CC]/25 bg-[#FFFFFF] px-4 py-3 text-sm text-[#1A1318] placeholder:text-[#7E4E68]/70 focus:outline-none focus:ring-2 focus:ring-[#7E4E68]/40 dark:bg-[#261C26] dark:text-[#F8F2F6] dark:placeholder:text-[#B8A3B0] dark:focus:ring-[#E2B4CC]/40";
const primaryButtonClass =
  "w-full rounded-lg bg-[#7E4E68] px-4 py-3 text-sm font-semibold text-[#FFFFFF] transition-colors hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#E2B4CC] dark:text-[#120D12] dark:opacity-100";

export default function LoginPage() {
  const router = useRouter();
  const t = useTranslations();
  const [step, setStep] = useState<"credentials" | "mfa">("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [factorId, setFactorId] = useState("");
  const [fb, setFb] = useState<FeedbackState>(null);
  const [loading, setLoading] = useState(false);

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
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
        return;
      }

      const { data } = await supabase
        .from("profiles")
        .select("business_type,plan_type")
        .eq("id", user.id)
        .maybeSingle();

      const business = (data as { business_type?: string | null } | null)?.business_type;
      const plan = (data as { plan_type?: string | null } | null)?.plan_type;

      router.push(business && plan ? "/dashboard" : "/onboarding");
    } catch {
      router.push("/dashboard");
    }
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = supabase;

    setLoading(true);
    setFb(null);

    const { error: signInError } = await client.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError) {
      setLoading(false);
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(signInError) });
      return;
    }

    const { data: aal } = await client.auth.mfa.getAuthenticatorAssuranceLevel();

    if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
      const { data: factors } = await client.auth.mfa.listFactors();
      const totp = factors?.totp?.[0];

      setLoading(false);

      if (!totp) {
          await routeAfterAuth();
        return;
      }

      setFactorId(totp.id);
      setStep("mfa");
      return;
    }

    setLoading(false);
      await routeAfterAuth();
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = supabase;

    setLoading(true);
    setFb(null);

    const { data: challenge, error: challengeError } =
      await client.auth.mfa.challenge({ factorId });

    if (challengeError) {
      setLoading(false);
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(challengeError) });
      return;
    }

    const { error: verifyError } = await client.auth.mfa.verify({
      factorId,
      challengeId: challenge.id,
      code,
    });

    setLoading(false);

    if (verifyError) {
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(verifyError) });
      return;
    }

      await routeAfterAuth();
  }

  return (
    <div className="mx-auto mt-20 max-w-md rounded-2xl border border-[#E2D8E0] bg-[#FFFFFF] p-8 dark:border-[#4A2E46] dark:bg-[#221C21]">
      {step === "credentials" ? (
        <>
          <div className="mb-4 flex items-center gap-2">
            <LancerMentsLogoMark alt="" className="h-6 w-6 rounded-md object-contain" />
            <span className="text-base font-semibold tracking-tight text-[#151115] dark:text-[#F8F4F7]">
              LancerMents
            </span>
          </div>
          <h1 className="text-2xl font-bold text-[#151115] dark:text-[#F8F4F7]">
            {t("welcome")}
          </h1>
          <p className="mt-2 text-sm text-[#151115]/70 dark:text-white/75">
            {t("login_sub")}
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

            <button type="submit" disabled={loading} className={primaryButtonClass}>
              {loading ? t("loading") : t("login")}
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
            Need an account?{" "}
            <Link
              href="/signup"
              className="font-medium text-[#151115] hover:underline dark:text-[#F8F4F7]"
            >
              {t("signup")}
            </Link>
          </p>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-bold text-[#151115] dark:text-[#F8F4F7]">
            {t("two_factor")}
          </h1>
          <p className="mt-2 text-sm text-[#151115]/70 dark:text-white/75">
            {t("verify_sub")}
          </p>

          <form onSubmit={handleVerify} className="mt-6 flex flex-col gap-4">
            <label className="flex flex-col gap-1 text-sm font-medium text-[#151115] dark:text-[#F8F4F7]">
              6-digit code
              <input
                inputMode="numeric"
                required
                maxLength={6}
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="123456"
                className={fieldClass}
              />
            </label>
            <button type="submit" disabled={loading} className={primaryButtonClass}>
              {loading ? "Verifying…" : "Verify"}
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

          <button
            type="button"
            onClick={() => setStep("credentials")}
            className="mt-6 text-sm font-medium text-[#151115]/70 hover:opacity-70 dark:text-white/75"
          >
            {t("back_to_login")}
          </button>
        </>
      )}
    </div>
  );
}
