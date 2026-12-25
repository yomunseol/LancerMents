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
import VerificationCodeCard from "@/app/components/VerificationCodeCard";

const fieldClass =
  "w-full rounded-control border border-hairline bg-surface px-4 py-3 text-sm text-primary-text placeholder:text-muted-text focus:outline-none focus:ring-2 focus:ring-accent";
const primaryButtonClass =
  "w-full rounded-control bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50";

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
        raw: t("passwords_mismatch"),
      });
      return;
    }

    if (getPasswordStrength(password) < 3) {
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: t("password_too_weak"),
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
    const token = otpCode.trim();
    if (token.length < 8) return;
    setFb(null);
    setLoading(true);

    const { error: verifyError } = await supabase.auth.verifyOtp({
      email,
      token,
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

  if (step === "otp") {
    return (
      <VerificationCodeCard
        title={t("verify_title")}
        description={t("auth.verificationCodeSent", { email })}
        code={otpCode}
        onCodeChange={setOtpCode}
        codeLength={8}
        loading={loading}
        submitLabel={t("auth.verify")}
        onSubmit={handleVerify}
        feedback={fb}
        onResend={handleResend}
        resendSeconds={resendIn}
      />
    );
  }

  return (
    <div className="mx-auto mt-20 max-w-md lm-card border border-hairline bg-surface p-8">
      <h1 className="text-2xl font-bold text-primary-text">
        {t("signup_title")}
      </h1>
      <p className="mt-2 text-sm text-muted-text">
        {t("signup_sub")}
      </p>

      <form onSubmit={handleSignup} className="mt-6 flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm font-medium text-primary-text">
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
        <label className="flex flex-col gap-1 text-sm font-medium text-primary-text">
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
        <label className="flex flex-col gap-1 text-sm font-medium text-primary-text">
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
          {loading ? t("loading") : t("signup")}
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

      <p className="mt-6 text-sm text-muted-text">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-medium text-accent hover:text-accent-hover hover:underline"
        >
          {t("login")}
        </Link>
      </p>
    </div>
  );
}
