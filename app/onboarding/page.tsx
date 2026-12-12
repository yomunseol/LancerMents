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
    title: "Content Creator",
    description: "For creators managing brands, sponsors, and drops",
  },
  {
    id: "freelance-artist",
    title: "Freelance Artist",
    description: "For artists juggling commissions and clients",
  },
  {
    id: "sole-entrepreneur",
    title: "Sole Entrepreneur",
    description: "For founders running invoicing and pipeline solo",
  },
  {
    id: "team-company",
    title: "Team Company",
    description: "For small teams coordinating workspaces and roles",
  },
];

const CARD_BASE =
  "w-full min-h-[100px] cursor-pointer rounded-2xl p-8 text-left transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5";

function businessCardClass(selected: boolean): string {
  return selected
    ? "border-2 border-[#1E131B] bg-[#1E131B]/5 dark:border-[#DF9EC0] dark:bg-[#DF9EC0] dark:text-[#120D11]"
    : "border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720]";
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
          setEditMode(true);
          setCurrentPlan(canonicalPlan(plan));
          setPlanType(canonicalPlan(plan) ?? "");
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

  async function finishOnboarding() {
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
          ? document.cookie.match(/NEXT_LOCALE=([^;]+)/)?.[1]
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
        <p className="text-sm opacity-50">Loading…</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-20">
      <p className="mb-2 text-sm font-semibold text-[#1E131B] dark:text-[#F6EFF4]">
        Step {step} of 2
      </p>
      <div className="h-1 w-full rounded-md bg-[rgba(138,67,104,0.28)] dark:bg-[rgba(223,158,192,0.24)]">
        <div
          className={`h-1 rounded-md bg-[#1E131B] transition-all duration-500 dark:bg-[#DF9EC0] dark:text-[#120D11] ${
            editMode || step === 2 ? "w-full" : "w-1/2"
          }`}
        />
      </div>

      {step === 1 ? (
        <section className="mt-12">
          <h1 className="text-3xl font-bold text-[#1E131B] dark:text-[#F6EFF4]">
            {t("work_title")}
          </h1>
          <p className="mt-2 opacity-70">
            {"We'll tailor your workspace to fit your workflow."}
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
                  <span className="block text-lg font-bold text-[#1E131B] dark:text-[#F6EFF4]">
                    {type.title}
                  </span>
                  <span className="mt-1 block text-sm opacity-70">
                    {type.description}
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
              className="w-full rounded-lg bg-[#DF9EC0] px-6 py-2.5 text-base font-semibold text-[#120D11] transition-all duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 md:w-auto dark:bg-[#DF9EC0] dark:text-[#120D11]"
            >
              {t("continue")}
            </button>
          </div>
        </section>
      ) : (
        <section className="mt-12">
          <h1 className="text-2xl font-light tracking-[-0.025em] text-[#1E131B] sm:text-3xl dark:text-[#F6EFF4]">
            {t("plan_title")}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-[1.6] text-[#1E131B]/80 dark:text-[#DF9EC0]/80">
            {t("pricing_beta_note")}
          </p>

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
            {PLAN_TIERS.map((plan) => (
              <PlanCard
                key={plan.slug}
                plan={plan}
                compact
                selected={planType === plan.slug}
                current={editMode && currentPlan === plan.slug}
                onSelect={setPlanType}
              />
            ))}
          </div>

          <div className="mt-12 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            {!editMode && (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-full rounded-lg border border-[rgba(138,67,104,0.28)] px-6 py-2.5 text-base font-semibold text-[#1E131B] transition-all duration-200 hover:shadow-lg md:w-auto dark:border-[rgba(223,158,192,0.24)] dark:text-[#F6EFF4]"
              >
                {t("back")}
              </button>
            )}
            <button
              type="button"
              onClick={finishOnboarding}
              disabled={loading || !planType}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#DF9EC0] px-6 py-2.5 text-base font-semibold text-[#120D11] transition-all duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 md:w-auto dark:bg-[#DF9EC0] dark:text-[#120D11]"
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
