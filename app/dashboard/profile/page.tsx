"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { canonicalPlan, type CanonicalPlan } from "@/lib/profile";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";
import LanguageSelect from "@/app/components/LanguageSelect";
import {
  FOCUS_ROW,
  MUTED_TEXT,
} from "@/app/components/dashboardStyles";
import { useProfile } from "../ProfileContext";

const BUSINESS_TYPES = [
  { id: "content-creator", label: "Content Creator" },
  { id: "freelance-artist", label: "Freelance Artist" },
  { id: "sole-entrepreneur", label: "Sole Entrepreneur" },
  { id: "team-company", label: "Team Company" },
];

const PLAN_LABELS: Record<CanonicalPlan, { name: string; price: string }> = {
  engine: { name: "Starter", price: "$9/mo" },
  pipeline: { name: "Pro", price: "$19/mo" },
  studio: { name: "Expert", price: "$49/mo" },
  business: { name: "Business", price: "$99/mo" },
};

const fieldClass =
  "w-full rounded-lg border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] px-4 py-3 text-sm text-[#1E131B] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#1E131B] dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720] dark:text-[#F6EFF4] dark:focus:ring-[#120D11]";

const CARD =
  "rounded-xl border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] p-6 dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720]";

const PRIMARY_BUTTON = `rounded-md bg-[#DF9EC0] px-6 py-2.5 text-sm font-semibold text-[#120D11] transition-all duration-200 hover:opacity-90 dark:bg-[#DF9EC0] dark:text-[#120D11] dark:hover:opacity-100 ${FOCUS_ROW}`;

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className={CARD}>
      <h2 className={`text-sm font-medium tracking-normal ${MUTED_TEXT}`}>{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function ProfilePage() {
  const t = useTranslations();
  const router = useRouter();
  const { profile, refresh } = useProfile();
  const [displayName, setDisplayName] = useState("");
  const [locale, setLocale] = useState("en");
  const [email, setEmail] = useState("");
  const [fb, setFb] = useState<FeedbackState>(null);

  useEffect(() => {
    setDisplayName(profile?.display_name ?? "");
    if (profile?.locale) setLocale(profile.locale);
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ""));
  }, [profile?.display_name, profile?.locale]);

  const save = useCallback(
    async (patch: Record<string, string>) => {
      setFb(null);
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) throw new Error("Your session expired. Please sign in again.");
        const { error: updateError } = await supabase
          .from("profiles")
          .update(patch)
          .eq("id", user.id);
        if (updateError) throw updateError;
        await refresh();
        setFb({ kind: "success", label: t("saved") });
      } catch (saveError) {
        setFb({ kind: "error", label: t("err_save"), raw: rawReason(saveError) });
      }
    },
    [refresh, t],
  );

  function chooseLocale(code: string) {
    setLocale(code);
    document.cookie = `lm_locale=${code}; path=/; max-age=31536000; samesite=lax`;
    document.cookie = `NEXT_LOCALE=${code}; path=/; max-age=31536000; samesite=lax`;
    window.localStorage.setItem("lancermonts.locale", code);
    save({ locale: code });
    router.refresh();
  }

  const initials = (displayName || email || "?")
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const canonical = canonicalPlan(profile?.plan_type ?? null);
  const plan = canonical ? PLAN_LABELS[canonical] : undefined;

  return (
    <>
      <h1 className="text-2xl font-light tracking-[-0.025em] text-[#1E131B] sm:text-3xl dark:text-[#F6EFF4]">{t("profile")}</h1>
      <p className="mt-1 text-sm text-[#1E131B]/70 dark:text-[#DF9EC0]/70">
        {t("profile_sub")}
      </p>

      <div className="mt-8 flex max-w-2xl flex-col gap-4">
        <SectionCard title={t("identity")}>
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-[#DF9EC0] text-lg font-bold text-[#120D11] dark:bg-[#DF9EC0] dark:text-[#120D11]">
              {initials || "?"}
            </span>
            <div className="min-w-0 flex-1">
              <input
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder={t("display_name")}
                className={fieldClass}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => save({ display_name: displayName })}
            className={`mt-3 ${PRIMARY_BUTTON}`}
          >
            {t("save_name")}
          </button>
          <p className={`mt-4 text-xs tracking-normal ${MUTED_TEXT}`}>{t("email")}</p>
          <p className="mt-1 text-sm text-[#1E131B] dark:text-[#F6EFF4]">{email || "—"}</p>
        </SectionCard>

        <SectionCard title={t("business_type")}>
          <div className="flex flex-wrap gap-2">
            {BUSINESS_TYPES.map((type) => {
              const selected = profile?.business_type === type.id;
              return (
                <button
                  key={type.id}
                  type="button"
                  onClick={() => save({ business_type: type.id })}
                  className={`rounded-md px-4 py-2 text-sm font-medium transition-all duration-200 ${FOCUS_ROW} ${
                    selected
                      ? "bg-[#DF9EC0] text-[#120D11] dark:bg-[#DF9EC0] dark:text-[#120D11]"
                      : "border border-[rgba(138,67,104,0.28)] text-[#1E131B]/80 hover:border-[#1E131B] dark:border-[rgba(223,158,192,0.24)] dark:text-[#DF9EC0]/80 dark:hover:border-[#120D11]"
                  }`}
                >
                  {type.label}
                </button>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard title={t("plan")}>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E131B] p-4 dark:border-[#DF9EC0]">
            <div>
              <p className="text-base font-semibold text-[#1E131B] dark:text-[#F6EFF4]">
                {plan?.name ?? "No plan selected"}
              </p>
              <p className="text-sm text-[#1E131B]/70 dark:text-[#DF9EC0]/70">
                {plan?.price ?? "Free during Beta"}
              </p>
            </div>
            <Link
              href="/onboarding?edit=1&from=%2Fdashboard%2Fprofile"
              className={`rounded-lg bg-[#DF9EC0] px-4 py-2 text-sm font-semibold text-[#120D11] transition-all duration-200 hover:opacity-90 dark:bg-[#DF9EC0] dark:text-[#120D11] ${FOCUS_ROW}`}
            >
              {t("change_plan")}
            </Link>
          </div>
        </SectionCard>

        <SectionCard title={t("language")}>
          <LanguageSelect value={locale} onChange={chooseLocale} />
        </SectionCard>

        {fb && (
          <FeedbackBanner
            kind={fb.kind}
            label={fb.label}
            raw={fb.raw}
            onRetry={fb.onRetry}
          />
        )}
      </div>
    </>
  );
}
