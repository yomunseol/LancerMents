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
import DobInput from "@/app/components/DobInput";
import { MIN_SIGNUP_AGE, dobErrorKey, validateDateOfBirth } from "@/lib/age";
import { signUpWithAge } from "@/app/actions/age-gate";

const fieldClass =
  "w-full rounded-control border border-hairline bg-surface px-4 py-3 text-sm text-primary-text placeholder:text-muted-text focus:outline-none focus:ring-2 focus:ring-accent";
const primaryButtonClass =
  "w-full rounded-control bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50";

function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {open ? (
        <>
          <path d="M2.5 12C3.5 9.5 7 5 12 5s8.5 4.5 9.5 7c-1 2.5-4.5 7-9.5 7s-8.5-4.5-9.5-7Z" />
          <circle cx="12" cy="12" r="3" />
        </>
      ) : (
        <>
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6A2 2 0 0 0 13.4 13.4" />
          <path d="M9.9 5.2A9.8 9.8 0 0 1 12 5c5 0 8.5 4.5 9.5 7-.4 1-1.2 2.3-2.4 3.5" />
          <path d="M6.2 6.9C4.5 8.2 3.2 10.1 2.5 12c1 2.5 4.5 7 9.5 7 1.2 0 2.3-.2 3.3-.6" />
        </>
      )}
    </svg>
  );
}

export default function SignupPage() {
  const router = useRouter();
  const t = useTranslations();
  const [step, setStep] = useState<"credentials" | "otp">("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [fb, setFb] = useState<FeedbackState>(null);
  const [loading, setLoading] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [dateOfBirth, setDateOfBirth] = useState<string | null>(null);
  const [dobError, setDobError] = useState<string | null>(null);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn(resendIn - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  async function handleSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFb(null);
    setPasswordError(null);

    if (getPasswordStrength(password) < 3) {
      setPasswordError(t("password_too_weak"));
      return;
    }

    const dobCheck = validateDateOfBirth(dateOfBirth);
    if (!dobCheck.ok) {
      setDobError(t(dobErrorKey(dobCheck.reason), { age: MIN_SIGNUP_AGE }));
      return;
    }

    setLoading(true);

    const result = await signUpWithAge({
      email,
      password,
      dateOfBirth: dobCheck.date,
    });

    setLoading(false);

    if (!result.ok) {
      if (result.reason === "auth" || result.reason === "save") {
        setFb({
          kind: "error",
          label: t("err_save"),
          raw: result.message ?? t("err_save"),
        });
      } else {
        setDobError(t(dobErrorKey(result.reason), { age: MIN_SIGNUP_AGE }));
      }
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
    setFb({ kind: "success", label: t("auth.codeSent") });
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
        onBack={() => {
          setStep("credentials");
          setOtpCode("");
          setFb(null);
        }}
        backLabel={t("auth.changeEmail")}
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
        <div className="flex flex-col gap-1">
          <label
            htmlFor="signup-password"
            className="text-sm font-medium text-primary-text"
          >
            {t("password")}
          </label>
          <div className="relative">
            <input
              id="signup-password"
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (passwordError) setPasswordError(null);
              }}
              placeholder="••••••••"
              aria-invalid={Boolean(passwordError)}
              aria-describedby="signup-password-requirement"
              className={`${fieldClass} min-h-[52px] pe-14`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              aria-pressed={showPassword}
              aria-label={
                showPassword ? t("auth.hidePassword") : t("auth.showPassword")
              }
              className="absolute end-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-muted-text transition-colors duration-200 hover:bg-accent-soft hover:text-primary-text focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <EyeIcon open={showPassword} />
            </button>
          </div>
          <PasswordStrengthBar password={password} />
          <p
            id="signup-password-requirement"
            className="text-xs text-muted-text"
          >
            {t("auth.passwordRequirement")}
          </p>
          {passwordError && (
            <p
              role="alert"
              className="text-xs font-medium text-red-700 dark:text-red-400"
            >
              {passwordError}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-primary-text">
            {t("date_of_birth")}
          </span>
          <DobInput
            value={dateOfBirth}
            onChange={(value) => {
              setDateOfBirth(value);
              if (dobError) setDobError(null);
            }}
            placeholder={t("date_of_birth")}
            hasError={Boolean(dobError)}
          />
          <p className="text-xs text-muted-text">
            {t("dob_help", { age: MIN_SIGNUP_AGE })}
          </p>
          {dobError && (
            <p
              role="alert"
              className="text-xs font-medium text-red-700 dark:text-red-400"
            >
              {dobError}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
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
          className="font-medium text-accent-text hover:text-accent-hover hover:underline"
        >
          {t("login")}
        </Link>
      </p>
    </div>
  );
}
