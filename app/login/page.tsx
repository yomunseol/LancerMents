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
import {
  markTwoFactorPending,
  markTwoFactorVerified,
} from "@/app/components/useAuthState";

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

export default function LoginPage() {
  const router = useRouter();
  const t = useTranslations();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fb, setFb] = useState<FeedbackState>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const authError = new URLSearchParams(window.location.search).get("error");
    if (authError === "auth-code-error") {
      setFb({
        kind: "error",
        label: t("auth.linkInvalid"),
      });
    } else if (authError === "missing-code") {
      setFb({
        kind: "error",
        label: t("auth.linkMissingCode"),
      });
    }
  }, [t]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setFb(null);

    markTwoFactorPending();

    const { data: signInData, error: signInError } =
      await supabase.auth.signInWithPassword({ email, password });

    if (signInError || !signInData.user) {
      setLoading(false);
      setFb({ kind: "error", label: t("login_failed"), raw: rawReason(signInError) });
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("mfa_method")
      .eq("id", signInData.user.id)
      .single();

    if (profileError) {
      setLoading(false);
      setFb({ kind: "error", label: t("login_failed"), raw: profileError.message });
      return;
    }

    const mfaMethod =
      (profile as { mfa_method?: string | null } | null)?.mfa_method ?? null;

    if (mfaMethod === "email") {
      markTwoFactorPending(signInData.user.id);
      setLoading(false);
      router.replace("/verify-2fa");
      return;
    }

    markTwoFactorVerified(signInData.user.id);
    setLoading(false);
    router.replace("/dashboard");
  }

  return (
    <div className="mx-auto mt-20 max-w-md lm-card border border-hairline bg-surface p-8">
      <h1 className="text-2xl font-bold text-primary-text">
        {t("welcome")}
      </h1>
      <p className="mt-2 text-sm text-muted-text">
        {t("login_sub")}
      </p>

      <form onSubmit={handleLogin} className="mt-6 flex flex-col gap-4">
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
            htmlFor="login-password"
            className="text-sm font-medium text-primary-text"
          >
            {t("password")}
          </label>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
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
        </div>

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

      <p className="mt-6 text-sm text-muted-text">
        {t("need_account")}{" "}
        <Link
          href="/signup"
          className="font-medium text-accent-text hover:text-accent-hover hover:underline"
        >
          {t("signup")}
        </Link>
      </p>
    </div>
  );
}
