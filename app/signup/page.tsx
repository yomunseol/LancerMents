"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import PasswordStrengthBar, {
  getPasswordStrength,
} from "../components/PasswordStrengthBar";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";

const fieldClass =
  "w-full rounded-lg border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] px-4 py-3 text-sm text-[#1E131B] placeholder:text-[#1E131B]/70 focus:outline-none focus:ring-2 focus:ring-[#1E131B] dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720] dark:text-[#F6EFF4] dark:placeholder:text-[#DF9EC0]/70 dark:focus:ring-[#120D11]";
const primaryButtonClass =
  "w-full rounded-lg bg-[#DF9EC0] px-4 py-3 text-sm font-semibold text-[#120D11] transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#DF9EC0] dark:text-[#120D11]";
const otpInputClass =
  "w-full max-w-[280px] mx-auto rounded-xl border border-[rgba(138,67,104,0.28)] bg-[#F3E7EE] px-4 py-4 text-center font-mono text-2xl tracking-[0.5em] text-[#1E131B] outline-none focus:ring-2 focus:ring-[#1E131B] dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720] dark:text-[#F6EFF4] dark:focus:ring-[#120D11]";

export default function SignupPage() {
  const router = useRouter();
  const t = useTranslations();
  const [step, setStep] = useState<"credentials" | "otp">("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [fb, setFb] = useState<FeedbackState>(null);
  const [loading, setLoading] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn(resendIn - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  async function handleSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFb(null);

    if (password !== confirmPassword) {
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: "Passwords do not match.",
      });
      return;
    }

    if (getPasswordStrength(password) < 3) {
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: "Please choose a stronger password (at least Moderate).",
      });
      return;
    }

    setLoading(true);

    const { error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    setLoading(false);

    if (signUpError) {
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(signUpError) });
      return;
    }

    setStep("otp");
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFb(null);
    setLoading(true);

    const { error: verifyError } = await supabase.auth.verifyOtp({
      email,
      token: otpCode,
      type: "signup",
    });

    setLoading(false);

    if (verifyError) {
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(verifyError) });
      return;
    }

    router.push("/onboarding");
  }

  async function handleResend() {
    if (resendIn > 0) return;
    setFb(null);

    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email,
    });

    if (resendError) {
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(resendError) });
      return;
    }

    setResendIn(30);
    setFb({ kind: "success", label: t("saved") });
  }

  return (
    <div className="mx-auto mt-20 max-w-md rounded-2xl border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] p-8 dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720]">
      {step === "credentials" ? (
        <>
          <h1 className="text-2xl font-bold text-[#1E131B] dark:text-[#F6EFF4]">
            {t("signup_title")}
          </h1>
          <p className="mt-2 text-sm text-[#1E131B]/70 dark:text-[#DF9EC0]/70">
            {t("signup_sub")}
          </p>

          <form onSubmit={handleSignup} className="mt-6 flex flex-col gap-4">
            <label className="flex flex-col gap-1 text-sm font-medium text-[#1E131B] dark:text-[#F6EFF4]">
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
            <label className="flex flex-col gap-1 text-sm font-medium text-[#1E131B] dark:text-[#F6EFF4]">
              {t("password")}
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
                className={fieldClass}
              />
            </label>
            <PasswordStrengthBar password={password} />
            <label className="flex flex-col gap-1 text-sm font-medium text-[#1E131B] dark:text-[#F6EFF4]">
              {t("confirm_password")}
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="••••••••"
                className={fieldClass}
              />
            </label>

            <button
              type="submit"
              disabled={loading || getPasswordStrength(password) < 3}
              className={primaryButtonClass}
            >
              {loading ? "Creating account…" : "Sign Up"}
            </button>

            {fb && (
              <FeedbackBanner
                kind={fb.kind}
                label={fb.label}
                raw={fb.raw}
                onRetry={fb.onRetry}
              />
            )}
          </form>

          <p className="mt-6 text-sm text-[#1E131B]/70 dark:text-[#DF9EC0]/70">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-[#1E131B] hover:underline dark:text-[#F6EFF4]"
            >
              {t("login")}
            </Link>
          </p>
        </>
      ) : (
        <>
          <div className="text-center">
            <h1 className="text-2xl font-bold text-[#1E131B] dark:text-[#F6EFF4]">
              {t("verify_title")}
            </h1>
            <p className="mt-2 text-sm text-[#1E131B]/70 dark:text-[#DF9EC0]/70">
              We sent a 6-digit code to{" "}
              <span className="font-medium text-[#1E131B] dark:text-[#F6EFF4]">
                {email}
              </span>
              . Enter it below to verify.
            </p>
          </div>

          <form
            onSubmit={handleVerify}
            className="mt-6 flex flex-col items-center gap-4"
          >
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              maxLength={6}
              value={otpCode}
              onChange={(event) => setOtpCode(event.target.value)}
              placeholder="000000"
              className={otpInputClass}
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full max-w-[280px] rounded-lg bg-[#DF9EC0] px-4 py-3 text-sm font-semibold text-[#120D11] transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#DF9EC0] dark:text-[#120D11]"
            >
              {loading ? "Verifying…" : "Verify"}
            </button>

            {fb && (
              <FeedbackBanner
                kind={fb.kind}
                label={fb.label}
                raw={fb.raw}
                onRetry={fb.onRetry}
              />
            )}
          </form>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={handleResend}
              disabled={resendIn > 0}
              className="text-sm font-medium text-[#1E131B] transition-opacity hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-60 dark:text-[#F6EFF4]"
            >
              {resendIn > 0 ? `Resend in ${resendIn}s...` : "Didn't get the code? Resend"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
