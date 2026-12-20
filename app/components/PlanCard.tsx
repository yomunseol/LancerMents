"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { CanonicalPlan } from "@/lib/profile";
import type { PlanDef } from "@/lib/plans";

function CheckIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0 text-[#85587D] dark:text-[#D8A8D3]"
    >
      <path d="M5 12l4 4L19 6" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0 opacity-60"
    >
      <rect x="4" y="10" width="16" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export default function PlanCard({
  plan,
  annual = false,
  selected = false,
  onSelect,
  current = false,
  compact = false,
  signedIn = false,
  currentPlan = null,
}: {
  plan: PlanDef;
  annual?: boolean;
  selected?: boolean;
  onSelect?: (slug: string) => void;
  current?: boolean;
  compact?: boolean;
  signedIn?: boolean;
  currentPlan?: CanonicalPlan | null;
}) {
  const t = useTranslations();
  const price = annual ? plan.annual : plan.monthly;
  const emphasized = plan.popular || selected;
  const isCurrentPlan = signedIn && currentPlan === plan.slug;
  const switchHref = `/onboarding?edit=1&from=${encodeURIComponent("/#pricing")}`;

  const classes = `relative flex w-full flex-col rounded-2xl border border-[#E2D8E0] bg-white text-left transition-all duration-200 dark:border-white/[0.08] dark:bg-[#141216] ${
    compact ? "p-5" : "p-6"
  } ${emphasized ? "ring-2 ring-[#85587D] dark:ring-[#D8A8D3]" : ""} ${
    plan.comingSoon ? "opacity-90" : ""
  }`;

  const content = (
    <>
      {plan.popular && (
        <span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-[#85587D] px-3 py-1 text-xs font-bold text-white dark:bg-[#D8A8D3] dark:text-[#151115]">
          {t("best_for_solo")}
        </span>
      )}
      {plan.comingSoon && (
        <span
          className={
            compact
              ? "mb-3 inline-flex w-fit rounded-full border border-dashed border-[#E2D8E0] px-2.5 py-0.5 text-[11px] font-semibold text-[#151115]/80 dark:border-[#E2B4CC]/40 dark:text-white/75"
              : "absolute right-4 top-4 rounded-full border border-dashed border-[#E2D8E0] px-3 py-1 text-xs text-[#151115]/80 dark:border-[#E2B4CC]/40 dark:text-white/75"
          }
        >
          {t("coming_soon")}
        </span>
      )}
      {current && (
        <span className="absolute left-4 top-4 rounded-full bg-[#85587D]/15 px-2 py-1 text-xs font-bold text-[#85587D] dark:bg-[#D8A8D3]/15 dark:text-[#D8A8D3]">
          {t("current_plan")}
        </span>
      )}

      <h3 className="text-lg font-light tracking-[-0.025em] text-[#151115] dark:text-[#F8F4F7]">
        {plan.name}
      </h3>

      <p className="mt-2 flex items-baseline gap-2">
        {plan.slug === "starter" ? (
          <span className="text-4xl font-extrabold text-[#151115] dark:text-[#F8F4F7]">
            {t("sidebar_plan_free")}
          </span>
        ) : (
          <>
            {annual && plan.monthly * 12 > plan.annual && (
              <span className="text-sm text-[#151115]/60 line-through dark:text-[#DFD8DD]">
                ${plan.monthly * 12}
              </span>
            )}
            <span className="text-4xl font-extrabold text-[#151115] dark:text-[#F8F4F7]">
              ${price}
            </span>
            <span className="text-sm opacity-70">
              {annual ? t("per_year") : t("per_month")}
            </span>
          </>
        )}
      </p>

      <p className="mt-3 text-sm opacity-70">{t(plan.positionKey)}</p>

      <ul className="mt-5 flex flex-col gap-2 text-sm">
        {plan.features.map((key) => (
          <li
            key={key}
            className="flex items-center gap-2 text-[#151115] dark:text-[#F8F4F7]"
          >
            <CheckIcon />
            <span>{t(key)}</span>
          </li>
        ))}
        {plan.lockedFeatures?.map((label) => (
          <li key={label} className="flex items-center gap-2 opacity-70">
            <LockIcon />
            <span>{label}</span>
          </li>
        ))}
      </ul>

      {!onSelect && (
        <div className="mt-auto pt-6">
          {signedIn ? (
            isCurrentPlan ? (
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="w-full cursor-not-allowed rounded-lg border border-[#E2D8E0] px-4 py-2.5 text-sm font-semibold text-[#151115]/50 opacity-60 dark:border-[#4A2E46] dark:text-[#DFD8DD]"
              >
                {t("current_plan")}
              </button>
            ) : (
              <Link
                href={switchHref}
                className="block w-full rounded-lg bg-[#85587D] px-4 py-2.5 text-center text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 dark:bg-[#D8A8D3] dark:text-[#151115]"
              >
                {t("switch_to_plan", { plan: plan.name })}
              </Link>
            )
          ) : plan.comingSoon ? (
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="w-full cursor-not-allowed rounded-lg border border-[#E2D8E0] px-4 py-2.5 text-sm font-semibold text-[#151115]/50 opacity-60 dark:border-[#4A2E46] dark:text-[#DFD8DD]"
            >
              {t("coming_soon")}
            </button>
          ) : (
            <Link
              href="/signup"
              className="block w-full rounded-lg bg-[#85587D] px-4 py-2.5 text-center text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 dark:bg-[#D8A8D3] dark:text-[#151115]"
            >
              {t("start_free_beta")}
            </Link>
          )}
        </div>
      )}
    </>
  );

  if (onSelect) {
    return (
      <button
        type="button"
        aria-pressed={selected}
        onClick={() => onSelect(plan.slug)}
        className={classes}
      >
        {content}
      </button>
    );
  }

  return <article className={classes}>{content}</article>;
}
