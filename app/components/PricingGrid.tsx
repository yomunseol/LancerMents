"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { PLAN_TIERS } from "@/lib/plans";
import { FOCUS_RING } from "./landingStyles";
import { useAuthSession } from "./useAuthState";
import PlanCard from "./PlanCard";

export default function PricingGrid() {
  const t = useTranslations();
  const { state, plan: currentPlan } = useAuthSession();
  const signedIn = state === "authed";
  const [annual, setAnnual] = useState(false);

  const option = (active: boolean) =>
    `rounded-full px-4 py-1.5 text-sm font-semibold transition-all duration-200 ${FOCUS_RING} ${
      active
        ? "bg-[#85587D] text-white dark:bg-[#D8A8D3] dark:text-[#151115]"
        : "text-[#151115]/70 hover:text-[#85587D] dark:text-white/75 dark:hover:text-[#D8A8D3]"
    }`;

  return (
    <section
      id="pricing"
      className="mx-auto w-full max-w-5xl scroll-mt-24 border-t border-[#E2D8E0] px-6 py-16 md:py-24 dark:border-[#4A2E46]"
    >
      <h2 className="max-w-2xl text-3xl font-light leading-[1.2] tracking-[-0.025em] text-[#151115] md:text-4xl dark:text-[#F8F4F7]">
        {t("pricing")}
      </h2>
      <p className="mt-3 max-w-2xl text-sm leading-[1.6] text-[#151115]/60 dark:text-[#DFD8DD]">
        {t("pricing_beta_note")}
      </p>

      <div className="mt-6 flex justify-start">
        <div className="inline-flex items-center rounded-full border border-[#E2D8E0] p-1 dark:border-[#4A2E46]">
          <button
            type="button"
            onClick={() => setAnnual(false)}
            aria-pressed={!annual}
            className={option(!annual)}
          >
            {t("monthly")}
          </button>
          <button
            type="button"
            onClick={() => setAnnual(true)}
            aria-pressed={annual}
            className={option(annual)}
          >
            {t("annual_save")}
          </button>
        </div>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
        {PLAN_TIERS.map((plan) => (
          <PlanCard
            key={plan.slug}
            plan={plan}
            annual={annual}
            signedIn={signedIn}
            currentPlan={currentPlan}
          />
        ))}
      </div>
    </section>
  );
}
