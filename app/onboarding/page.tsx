"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { canonicalPlan, saveProfile, type CanonicalPlan } from "@/lib/profile";
import { PLAN_TIERS } from "@/lib/plans";
import PlanCard from "@/app/components/PlanCard";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";
import { useProfile } from "@/app/dashboard/ProfileContext";

type BusinessType = {
  id: string;
  title: string;
  description: string;
};

const BUSINESS_TYPES: BusinessType[] = [
  {
    id: "content-creator",
    title: "bt_content_creator",
    description: "bt_content_creator_desc",
  },
  {
    id: "freelance-artist",
    title: "bt_freelance_artist",
    description: "bt_freelance_artist_desc",
  },
  {
    id: "sole-entrepreneur",
    title: "bt_sole_entrepreneur",
    description: "bt_sole_entrepreneur_desc",
  },
  {
    id: "team-company",
    title: "bt_team_company",
    description: "bt_team_company_desc",
  },
];

const CARD_BASE =
  "lm-card w-full min-h-[100px] cursor-pointer p-8 text-left transition-colors duration-200";

function businessCardClass(selected: boolean): string {
  return selected
    ? "border-2 border-accent bg-accent-soft"
    : "border border-hairline bg-surface";
}

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path
        d="M22 12a10 10 0 0 0-10-10"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function OnboardingPage() {
  const router = useRouter();
  const t = useTranslations();
  const { refreshProfile } = useProfile();
  const [checking, setChecking] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const [returnTo, setReturnTo] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const [businessType, setBusinessType] = useState("");
  const [planType, setPlanType] = useState("");
  const [currentPlan, setCurrentPlan] = useState<CanonicalPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [fb, setFb] = useState<FeedbackState>(null);

  useEffect(() => {
    let active = true;

    (async () => {
      const params = new URLSearchParams(window.location.search);
      const edit = params.get("edit") === "1";
      const from = params.get("from");
      if (from) setReturnTo(decodeURIComponent(from));

      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (!active) return;
        if (!sessionData.session) {
          router.replace("/signup");
          return;
        }

        const { data: profile } = await supabase
          .from("profiles")
          .select("business_type,plan_type")
          .eq("id", sessionData.session.user.id)
          .maybeSingle();

        if (!active) return;

        const business = (profile as { business_type?: string | null } | null)?.business_type;
        const plan = (profile as { plan_type?: string | null } | null)?.plan_type;

        if (business && plan) {
          if (!edit) {
            router.replace("/dashboard");
            return;
          }
          // PLAN-CHANGE MODE
          const canonical = canonicalPlan(plan);
          const tier = PLAN_TIERS.find((item) => item.slug === canonical);
          setEditMode(true);
          setCurrentPlan(canonical);
          setPlanType(
            canonical && tier && !tier.comingSoon ? canonical : "",
          );
          setStep(2);
          setChecking(false);
          return;
        }

        setStep(business ? 2 : 1);
        setChecking(false);
      } catch {
        if (active) router.replace("/signup");
      }
    })();

    return () => {
      active = false;
    };
  }, [router]);

  const selectedPlan = PLAN_TIERS.find((tier) => tier.slug === planType);
  const planAvailable = Boolean(selectedPlan && !selectedPlan.comingSoon);

  function choosePlan(slug: string) {
    const tier = PLAN_TIERS.find((item) => item.slug === slug);
    if (tier && !tier.comingSoon) setPlanType(slug);
  }

  async function finishOnboarding() {
    if (!planAvailable) return;
    setFb(null);
    setLoading(true);

    try {
      await new Promise((resolve) => setTimeout(resolve, 1000));

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) throw new Error("Your session expired. Please sign in again.");

      const currentLocale =
        (typeof document !== "undefined"
          ? document.cookie.match(/lm_locale=([^;]+)/)?.[1]
          : null) ??
        (typeof window !== "undefined"
          ? window.localStorage.getItem("lancermonts.locale")
          : null) ??
        "en";

      const patch = editMode
        ? { plan_type: planType }
        : { business_type: businessType, plan_type: planType, locale: currentLocale };

      const result = await saveProfile(user.id, patch);
      if (!result.ok) throw new Error(result.error);

      await refreshProfile();
      router.push(returnTo || "/dashboard");
    } catch (saveError) {
      setLoading(false);
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(saveError) });
    }
  }

  if (checking) {
    return (
      <main className="mx-auto max-w-4xl px-6 py-20">
        <p className="text-sm text-muted-text">{t("loading")}</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-20">
      <p className="mb-2 text-sm font-semibold text-primary-text">
        {t("onboarding_step", { step })}
      </p>
      <div className="h-1 w-full rounded-full bg-hairline">
        <div
          className={`h-1 rounded-full bg-accent transition-all duration-500 ${
            editMode || step === 2 ? "w-full" : "w-1/2"
          }`}
        />
      </div>

      {step === 1 ? (
        <section className="mt-12">
          <h1 className="text-3xl font-bold text-primary-text">
            {t("work_title")}
          </h1>
          <p className="mt-2 text-muted-text">
            {t("work_sub")}
          </p>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
            {BUSINESS_TYPES.map((type) => {
              const selected = businessType === type.id;
              return (
                <button
                  key={type.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setBusinessType(type.id)}
                  className={`${CARD_BASE} ${businessCardClass(selected)}`}
                >
                  <span className="block text-lg font-bold text-primary-text">
                    {t(type.title)}
                  </span>
                  <span className="mt-1 block text-sm text-muted-text">
                    {t(type.description)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-12 flex justify-end">
            <button
              type="button"
              disabled={!businessType}
              onClick={() => setStep(2)}
              className="w-full rounded-control bg-accent px-6 py-2.5 text-base font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 md:w-auto"
            >
              {t("continue")}
            </button>
          </div>
        </section>
      ) : (
        <section className="mt-12">
          <h1 className="text-2xl font-light tracking-[-0.025em] text-primary-text sm:text-3xl">
            {t("plan_title")}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-[1.6] text-muted-text">
            {t("pricing_beta_note")}
          </p>

          <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-2">
            {PLAN_TIERS.map((plan) => (
              <PlanCard
                key={plan.slug}
                plan={plan}
                compact
                selected={planType === plan.slug}
                current={editMode && currentPlan === plan.slug}
                onSelect={choosePlan}
              />
            ))}
          </div>

          <div className="mt-12 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            {!editMode && (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-full rounded-control px-6 py-2.5 text-base font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft md:w-auto"
              >
                {t("back")}
              </button>
            )}
            <button
              type="button"
              onClick={finishOnboarding}
              disabled={loading || !planAvailable}
              className="flex w-full items-center justify-center gap-2 rounded-control bg-accent px-6 py-2.5 text-base font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 md:w-auto"
            >
              {loading ? (
                <>
                  <Spinner />
                  {t("loading")}
                </>
              ) : editMode ? (
                t("change_plan")
              ) : (
                t("continue")
              )}
            </button>
          </div>

          {fb && (
            <FeedbackBanner
              kind={fb.kind}
              label={fb.label}
              raw={fb.raw}
              onRetry={fb.onRetry}
            />
          )}
        </section>
      )}
    </main>
  );
}
