"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";
import VerificationCodeCard from "@/app/components/VerificationCodeCard";
import { markTwoFactorVerified } from "@/app/components/useAuthState";

export default function Verify2faPage() {
  const t = useTranslations();
  const router = useRouter();

  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [fb, setFb] = useState<FeedbackState>(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const autoSentOtpRef = useRef(false);

  function completeVerification(uid: string) {
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("lm_2fa_verified_for", uid);
      window.sessionStorage.removeItem("lm_2fa_pending");
    }
    markTwoFactorVerified(uid);
    router.replace("/dashboard");
  }

  async function sendEmailOtp(targetEmail: string): Promise<boolean> {
    setFb(null);
    const { error: otpError } = await supabase.auth.signInWithOtp({
      email: targetEmail,
      options: { shouldCreateUser: false },
    });
    if (otpError) {
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(otpError),
      });
      return false;
    }
    setCooldown(30);
    return true;
  }

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();
        if (!active) return;
        if (userError) throw userError;
        if (!user) {
          router.replace("/login");
          return;
        }

        setUserId(user.id);
        setEmail(user.email ?? "");

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("mfa_method")
          .eq("id", user.id)
          .single();

        if (!active) return;
        if (profileError) throw profileError;

        const mfaMethod =
          (profile as { mfa_method?: string | null } | null)?.mfa_method ?? null;

        if (mfaMethod !== "email") {
          if (typeof window !== "undefined") {
            window.sessionStorage.setItem("lm_2fa_verified_for", user.id);
            window.sessionStorage.removeItem("lm_2fa_pending");
          }
          markTwoFactorVerified(user.id);
          router.replace("/dashboard");
          return;
        }

        if (!user.email) {
          throw new Error("Missing email for 2FA verification.");
        }
        if (!autoSentOtpRef.current) {
          autoSentOtpRef.current = true;
          // Do not drop OTP errors on Strict Mode's first effect cleanup.
          await sendEmailOtp(user.email);
        }
      } catch (loadError) {
        if (active) {
          setFb({
            kind: "error",
            label: t("err_load"),
            raw: rawReason(loadError),
          });
        }
      } finally {
        if (active) setChecking(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function resendEmailCode() {
    if (cooldown > 0 || !email) return;
    const sent = await sendEmailOtp(email);
    if (sent) {
      setFb({ kind: "success", label: t("saved") });
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (code.trim().length < 8) return;
    setFb(null);
    setLoading(true);

    try {
      if (!email) throw new Error("Missing email for 2FA verification.");
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token: code.trim(),
        type: "email",
      });
      if (verifyError) {
        setFb({
          kind: "error",
          label: t("invalid_code"),
          raw: rawReason(verifyError),
        });
        return;
      }
      if (userId) {
        completeVerification(userId);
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
      description={t("auth.verificationCodeHint")}
      code={code}
      onCodeChange={setCode}
      codeLength={8}
      loading={loading}
      checking={checking}
      submitLabel={t("auth.verify")}
      onSubmit={handleSubmit}
      feedback={fb}
      onResend={resendEmailCode}
      resendSeconds={cooldown}
      resendLabel={t("resend")}
    />
  );
}
