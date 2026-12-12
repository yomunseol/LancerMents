"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { PLAN_TIERS } from "@/lib/plans";
import { FOCUS_RING } from "./landingStyles";
import PlanCard from "./PlanCard";

export default function PricingGrid() {
  const t = useTranslations();
  const [annual, setAnnual] = useState(false);

  const option = (active: boolean) =>
    `rounded-md px-4 py-1.5 text-sm font-semibold transition-all duration-200 ${FOCUS_RING} ${
      active
        ? "bg-[#DF9EC0] text-[#120D11] dark:bg-[#DF9EC0] dark:text-[#120D11]"
        : "text-[#1E131B]/70 hover:text-[#1E131B] dark:text-[#DF9EC0]/70 dark:hover:text-[#F6EFF4]"
    }`;

  return (
    <section
      id="pricing"
      className="mx-auto w-full max-w-5xl scroll-mt-24 border-t border-[rgba(138,67,104,0.28)] px-6 py-16 md:py-24 dark:border-[rgba(223,158,192,0.24)]"
    >
      <h2 className="max-w-2xl text-3xl font-light leading-[1.2] tracking-[-0.025em] text-[#1E131B] md:text-4xl dark:text-[#F6EFF4]">
        {t("pricing")}
      </h2>
      <p className="mt-3 max-w-2xl text-sm leading-[1.6] text-[#1E131B]/80 dark:text-[#DF9EC0]/80">
        {t("pricing_beta_note")}
      </p>

      <div className="mt-6 flex justify-start">
        <div className="inline-flex items-center rounded-md border border-[rgba(138,67,104,0.28)] p-1 dark:border-[rgba(223,158,192,0.24)]">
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
          <PlanCard key={plan.slug} plan={plan} annual={annual} />
        ))}
      </div>
    </section>
  );
}
