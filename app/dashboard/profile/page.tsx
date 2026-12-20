"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { canonicalPlan, saveProfile, type CanonicalPlan } from "@/lib/profile";
import { PLAN_TIERS } from "@/lib/plans";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";
import LanguageSelect from "@/app/components/LanguageSelect";
import AvailableForChatToggle from "@/app/components/AvailableForChatToggle";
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
  starter: { name: "Starter", price: "Free" },
  pro: { name: "Pro", price: "$12/mo" },
  expert: { name: "Expert", price: "$24/mo" },
  business: { name: "Business", price: "$48/mo" },
};

const fieldClass =
  "w-full rounded-lg border border-[#E2D8E0] bg-[#FFFFFF] px-4 py-3 text-sm text-[#151115] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#151115] dark:border-[#4A2E46] dark:bg-[#221C21] dark:text-[#F8F4F7] dark:focus:ring-[#120D11]";

const CARD =
  "rounded-xl border border-[#E2D8E0] bg-[#FFFFFF] p-6 dark:border-[#4A2E46] dark:bg-[#221C21]";

const PRIMARY_BUTTON = `rounded-md bg-[#85587D] px-6 py-2.5 text-sm font-semibold text-[#120D11] transition-all duration-200 hover:opacity-90 dark:bg-[#D8A8D3] dark:text-[#120D11] dark:hover:opacity-100 ${FOCUS_ROW}`;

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
  const [nameSaved, setNameSaved] = useState(false);
  const nameSavedTimer = useRef<number | null>(null);

  useEffect(() => {
    setDisplayName(profile?.display_name ?? "");
    if (profile?.locale) setLocale(profile.locale);
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ""));
  }, [profile?.display_name, profile?.locale]);

  useEffect(() => {
    return () => {
      if (nameSavedTimer.current !== null) {
        window.clearTimeout(nameSavedTimer.current);
        nameSavedTimer.current = null;
      }
    };
  }, []);

  const save = useCallback(
    async (
      patch: Record<string, string>,
      options?: { banner?: boolean },
    ): Promise<boolean> => {
      setFb(null);
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) throw new Error("Your session expired. Please sign in again.");
        const result = await saveProfile(user.id, patch);
        if (!result.ok) throw new Error(result.error);
        await refresh();
        if (options?.banner !== false) {
          setFb({ kind: "success", label: t("saved") });
        }
        return true;
      } catch (saveError) {
        setFb({ kind: "error", label: t("err_save"), raw: rawReason(saveError) });
        return false;
      }
    },
    [refresh, t],
  );

  async function handleSaveName() {
    const ok = await save(
      { display_name: displayName },
      { banner: false },
    );
    if (!ok) return;
    setNameSaved(true);
    if (nameSavedTimer.current !== null) {
      window.clearTimeout(nameSavedTimer.current);
    }
    nameSavedTimer.current = window.setTimeout(() => {
      setNameSaved(false);
      nameSavedTimer.current = null;
    }, 2500);
  }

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
      <h1 className="text-2xl font-light tracking-[-0.025em] text-[#151115] sm:text-3xl dark:text-[#F8F4F7]">{t("profile")}</h1>
      <p className="mt-1 text-sm text-[#151115]/70 dark:text-white/75">
        {t("profile_sub")}
      </p>

      <div className="mt-8 flex max-w-2xl flex-col gap-4">
        <SectionCard title={t("identity")}>
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-[#85587D] text-lg font-bold text-[#120D11] dark:bg-[#D8A8D3] dark:text-[#120D11]">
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
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => void handleSaveName()}
              className={PRIMARY_BUTTON}
            >
              {t("save_name")}
            </button>
            {nameSaved && (
              <span
                role="status"
                aria-live="polite"
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400"
              >
                {t("saved")}
              </span>
            )}
          </div>
          <p className={`mt-4 text-xs tracking-normal ${MUTED_TEXT}`}>{t("email")}</p>
          <p className="mt-1 text-sm text-[#151115] dark:text-[#F8F4F7]">{email || "—"}</p>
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
                      ? "bg-[#85587D] text-[#120D11] dark:bg-[#D8A8D3] dark:text-[#120D11]"
                      : "border border-[#E2D8E0] text-[#151115]/80 hover:border-[#151115] dark:border-[#4A2E46] dark:text-white/75 dark:hover:border-[#120D11]"
                  }`}
                >
                  {type.label}
                </button>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard title={t("plan")}>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#151115] p-4 dark:border-[#D8A8D3]">
            <div>
              <p className="text-base font-semibold text-[#151115] dark:text-[#F8F4F7]">
                {plan?.name ?? "No plan selected"}
              </p>
              <p className="text-sm text-[#151115]/70 dark:text-white/75">
                {plan
                  ? canonical === "starter"
                    ? t("sidebar_plan_free")
                    : plan.price
                  : "Free during Beta"}
              </p>
            </div>
            <Link
              href="/onboarding?edit=1&from=%2Fdashboard%2Fprofile"
              className={`rounded-lg bg-[#85587D] px-4 py-2 text-sm font-semibold text-[#120D11] transition-all duration-200 hover:opacity-90 dark:bg-[#D8A8D3] dark:text-[#120D11] ${FOCUS_ROW}`}
            >
              {t("change_plan")}
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {PLAN_TIERS.map((tier) => (
              <div
                key={tier.slug}
                className={`flex flex-col rounded-xl border p-4 transition-colors duration-200 ${
                  plan?.name === tier.name
                    ? "border-[#85587D] dark:border-[#D8A8D3]"
                    : "border-[#E2D8E0] dark:border-[#4A2E46]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#151115] dark:text-[#F8F4F7]">
                    {tier.name}
                  </p>
                  <span className="font-mono text-xs tabular-nums text-[#7E4E68] dark:text-[#D8A8D3]">
                    {tier.slug === "starter"
                      ? t("sidebar_plan_free")
                      : `$${tier.monthly}${t("per_month")}`}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#151115]/70 dark:text-white/75">
                  {t(tier.positionKey)}
                </p>
                {tier.popular && (
                  <span className="mt-1.5 w-fit rounded-full border border-[#85587D]/40 px-2 py-0.5 text-[10px] font-semibold text-[#85587D] dark:border-[#D8A8D3]/40 dark:text-[#D8A8D3]">
                    {t("best_for_solo")}
                  </span>
                )}
                {tier.comingSoon && (
                  <span className="mt-1.5 w-fit rounded-full border border-dashed border-[#E2D8E0] px-2 py-0.5 text-[10px] font-semibold text-[#151115]/80 dark:border-[#E2B4CC]/40 dark:text-white/75">
                    {t("coming_soon")}
                  </span>
                )}
                <ul className="mt-2.5 flex flex-col gap-1 text-xs text-[#151115]/80 dark:text-white/75">
                  {tier.features.map((key) => (
                    <li key={key} className="flex items-start gap-1.5">
                      <span className="mt-[3px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#85587D] dark:bg-[#D8A8D3]" />
                      <span>{t(key)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title={t("language")}>
          <LanguageSelect value={locale} onChange={chooseLocale} />
        </SectionCard>

        <AvailableForChatToggle />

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
