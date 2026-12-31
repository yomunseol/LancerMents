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
  "w-full rounded-control border border-hairline bg-surface px-4 py-3 text-sm text-primary-text transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-accent/25";

const CARD =
  "lm-card border border-hairline bg-surface p-6";

const PRIMARY_BUTTON = `rounded-control bg-accent px-6 py-2.5 text-sm font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover ${FOCUS_ROW}`;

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
      <h1 className="text-2xl font-light tracking-[-0.025em] text-primary-text sm:text-3xl">{t("profile")}</h1>
      <p className="mt-1 text-sm text-muted-text">
        {t("profile_sub")}
      </p>

      <div className="mt-8 flex max-w-2xl flex-col gap-4">
        <SectionCard title={t("identity")}>
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-control bg-accent text-lg font-bold text-accent-foreground">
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
          <p className="mt-1 text-sm text-primary-text">{email || "—"}</p>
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
 ? "bg-accent text-accent-foreground"
 : "text-muted-text hover:bg-accent-soft hover:text-primary-text"
 }`}
                >
                  {type.label}
                </button>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard title={t("plan")}>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-hairline p-4 sm:p-5">
            <div className="min-w-0">
              <p className="break-words text-base font-semibold text-primary-text">
                {plan?.name ?? "No plan selected"}
              </p>
              <p className="mt-0.5 break-words text-sm text-muted-text">
                {plan
                  ? canonical === "starter"
                    ? t("sidebar_plan_free")
                    : plan.price
                  : "Free during Beta"}
              </p>
            </div>
            <Link
              href="/onboarding?edit=1&from=%2Fdashboard%2Fprofile"
              className={`inline-flex min-h-11 shrink-0 items-center justify-center rounded-control bg-accent px-5 py-2.5 text-center text-sm font-semibold leading-5 text-accent-foreground transition-colors duration-200 hover:bg-accent-hover ${FOCUS_ROW}`}
            >
              {t("change_plan")}
            </Link>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {PLAN_TIERS.map((tier) => (
              <div
                key={tier.slug}
                className={`flex h-full min-w-0 flex-col rounded-xl border p-5 transition-colors duration-200 ${
                  plan?.name === tier.name
                    ? "border-accent bg-accent-soft/30"
                    : tier.comingSoon
                      ? "border-dashed border-hairline"
                      : "border-hairline"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <p className="min-w-0 break-words text-sm font-semibold text-primary-text">
                      {tier.name}
                    </p>
                    {tier.popular && (
                      <span className="inline-flex w-fit shrink-0 items-center whitespace-nowrap rounded-full border border-accent/40 px-2 py-0.5 text-[10px] font-semibold leading-4 text-accent-text">
                        {t("best_for_solo")}
                      </span>
                    )}
                    {tier.comingSoon && (
                      <span className="inline-flex w-fit shrink-0 items-center whitespace-nowrap rounded-full border border-hairline bg-surface-raised px-2 py-0.5 text-[10px] font-semibold leading-4 text-muted-text">
                        {t("coming_soon")}
                      </span>
                    )}
                  </div>
                  <span className="lm-numeric shrink-0 whitespace-nowrap font-mono text-xs leading-5 text-accent-text">
                    {tier.slug === "starter"
                      ? t("sidebar_plan_free")
                      : `$${tier.monthly}${t("per_month")}`}
                  </span>
                </div>
                <p className="mt-2 break-words text-xs leading-5 text-muted-text">
                  {t(tier.positionKey)}
                </p>
                <ul className="mt-4 flex flex-col gap-2 text-xs leading-5 text-muted-text">
                  {tier.features.map((key) => (
                    <li key={key} className="flex items-start gap-2">
                      <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                      <span className="min-w-0 break-words">{t(key)}</span>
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
