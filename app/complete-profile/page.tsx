"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { MIN_SIGNUP_AGE, dobErrorKey, validateDateOfBirth } from "@/lib/age";
import { saveDateOfBirth } from "@/app/actions/age-gate";
import DobInput from "@/app/components/DobInput";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";

export default function CompleteProfilePage() {
  const router = useRouter();
  const t = useTranslations();
  const [checking, setChecking] = useState(true);
  const [dateOfBirth, setDateOfBirth] = useState<string | null>(null);
  const [dobError, setDobError] = useState<string | null>(null);
  const [fb, setFb] = useState<FeedbackState>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();
        if (!active) return;
        if (userError || !user) {
          router.replace("/login");
          return;
        }

        const { data: dob, error: dobLoadError } = await supabase.rpc(
          "get_my_date_of_birth",
        );
        if (!active) return;
        if (dobLoadError) throw dobLoadError;
        if (dob) {
          router.replace("/dashboard");
          return;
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
  }, [router, t]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFb(null);
    setDobError(null);

    const validation = validateDateOfBirth(dateOfBirth);
    if (!validation.ok) {
      setDobError(
        t(dobErrorKey(validation.reason), { age: MIN_SIGNUP_AGE }),
      );
      return;
    }

    setLoading(true);
    const result = await saveDateOfBirth(validation.date);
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

    router.replace("/dashboard");
  }

  if (checking) {
    return (
      <main className="mx-auto mt-20 max-w-md px-4">
        <p className="text-sm text-muted-text">{t("loading")}</p>
      </main>
    );
  }

  return (
    <main className="mx-auto mt-20 max-w-md px-4">
      <div className="lm-card border border-hairline bg-surface p-8">
        <h1 className="text-2xl font-bold text-primary-text">
          {t("dob_prompt_title")}
        </h1>
        <p className="mt-2 text-sm text-muted-text">
          {t("dob_prompt_sub", { age: MIN_SIGNUP_AGE })}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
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
            className="w-full rounded-control bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? t("loading") : t("continue")}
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
      </div>
    </main>
  );
}
