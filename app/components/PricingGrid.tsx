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
    `min-w-0 max-w-full whitespace-normal break-words rounded-full px-3 py-1.5 text-center text-sm font-semibold leading-5 transition-all duration-200 sm:px-4 ${FOCUS_RING} ${
      active
        ? "bg-accent text-accent-foreground"
        : "text-primary-text hover:bg-surface"
    }`;

  return (
    <section
      id="pricing"
      className="w-full scroll-mt-24 border-t border-hairline py-20 md:py-28"
    >
      <h2 className="max-w-2xl text-3xl font-light leading-[1.2] tracking-[var(--tracking-display)] text-primary-text md:text-4xl">
        {t("pricing")}
      </h2>
      <p className="mt-3 max-w-2xl text-sm leading-[1.6] text-muted-text">
        {t("pricing_beta_note")}
      </p>

      <div className="mt-6 flex justify-start">
        <div className="flex max-w-full flex-wrap items-center gap-1 rounded-2xl bg-accent-soft p-1 sm:rounded-full">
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
