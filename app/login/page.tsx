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

export default function LoginPage() {
  const router = useRouter();
  const t = useTranslations();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setFb(null);

    markTwoFactorPending();

    const { data: signInData, error: signInError } =
      await supabase.auth.signInWithPassword({ email, password });

    if (signInError || !signInData.user) {
      setLoading(false);
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(signInError) });
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("mfa_method")
      .eq("id", signInData.user.id)
      .single();

    if (profileError) {
      setLoading(false);
      setFb({ kind: "error", label: t("err_save"), raw: profileError.message });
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
        <label className="flex flex-col gap-1 text-sm font-medium text-primary-text">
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

      <p className="mt-6 text-sm text-muted-text">
        {t("need_account")}{" "}
        <Link
          href="/signup"
          className="font-medium text-accent hover:text-accent-hover hover:underline"
        >
          {t("signup")}
        </Link>
      </p>
    </div>
  );
}
