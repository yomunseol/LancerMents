"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";
import VerificationCodeCard from "@/app/components/VerificationCodeCard";
import { markTwoFactorVerified } from "@/app/components/useAuthState";

export default function Verify2faPage() {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();

  const [method, setMethod] = useState<"email" | "totp" | null>(null);
  const [userId, setUserId] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [factorId, setFactorId] = useState("");
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [nextPath, setNextPath] = useState("/dashboard");
  const [fb, setFb] = useState<FeedbackState>(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    (async () => {
      const params = new URLSearchParams(window.location.search);
      const next = params.get("next") || "/dashboard";
      setNextPath(next);

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session) {
          router.replace("/login");
          return;
        }
        setUserId(session.user.id);
        setSessionId(session.access_token);

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("mfa_method")
          .eq("id", session.user.id)
          .maybeSingle();
        if (profileError) throw profileError;

        const m = ((profile as { mfa_method?: string | null } | null)?.mfa_method) ?? "none";

        if (m === "none") {
          markTwoFactorVerified(session.user.id);
          router.replace(next);
          return;
        }

        // Active 2FA (including mfa_method === 'email') must always verify
        // here; never auto-redirect to the dashboard from a stale flag.
        setMethod(m === "totp" ? "totp" : "email");

        if (m === "totp") {
          const { data: factors } = await supabase.auth.mfa.listFactors();
          const totp = factors?.totp?.find((factor) => factor.status === "verified");
          setFactorId(totp?.id ?? "");
        }
      } catch (loadError) {
        setFb({
          kind: "error",
          label: t("err_load"),
          raw: rawReason(loadError),
        });
      } finally {
        setChecking(false);
      }
    })();
  }, [router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function sendCode() {
    setFb(null);
    try {
      const { error: rpcError } = await supabase.rpc("request_2fa_code", {
        p_locale: locale,
      });
      if (rpcError) throw rpcError;
      setCooldown(30);
    } catch (sendError) {
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(sendError),
      });
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const requiredLength = method === "totp" ? 6 : 8;
    if (code.trim().length < requiredLength) return;
    setFb(null);
    setLoading(true);

    try {
      if (method === "email") {
        const { data, error: rpcError } = await supabase.rpc("verify_2fa_code", {
          p_code: code,
          p_session_id: sessionId,
        });
        if (rpcError) throw rpcError;
        if (data === true) {
          markTwoFactorVerified(userId);
          router.replace(nextPath);
          return;
        }
        setFb({ kind: "error", label: t("invalid_code") });
      } else if (method === "totp") {
        const { data: challenge, error: challengeError } =
          await supabase.auth.mfa.challenge({ factorId });
        if (challengeError) throw challengeError;

        const { error: verifyError } = await supabase.auth.mfa.verify({
          factorId,
          challengeId: challenge.id,
          code,
        });
        if (verifyError) {
          setFb({ kind: "error", label: t("invalid_code") });
          return;
        }
        markTwoFactorVerified(userId);
        router.replace(nextPath);
      } else {
        router.replace(nextPath);
      }
    } catch (submitError) {
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(submitError),
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <VerificationCodeCard
      title={t("verify_title")}
      description={
        method === "totp" ? t("auth.totpHint") : t("auth.verificationCodeHint")
      }
      code={code}
      onCodeChange={setCode}
      codeLength={method === "totp" ? 6 : 8}
      loading={loading}
      checking={checking}
      submitLabel={t("auth.verify")}
      onSubmit={handleSubmit}
      feedback={fb}
      onResend={method === "email" ? sendCode : undefined}
      resendSeconds={cooldown}
    />
  );
}
