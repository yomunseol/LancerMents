"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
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
      className="shrink-0 text-[#1E131B] dark:text-[#F6EFF4]"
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
}: {
  plan: PlanDef;
  annual?: boolean;
  selected?: boolean;
  onSelect?: (slug: string) => void;
  current?: boolean;
  compact?: boolean;
}) {
  const t = useTranslations();
  const price = annual ? plan.annual : plan.monthly;
  const emphasized = plan.popular || selected;

  const classes = `relative flex w-full flex-col rounded-2xl border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] text-left transition-all duration-200 dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720] ${
    compact ? "p-5" : "p-6"
  } ${emphasized ? "ring-2 ring-[#1E131B] dark:ring-[#DF9EC0]" : ""} ${
    plan.comingSoon ? "opacity-90" : ""
  }`;

  const content = (
    <>
      {plan.popular && (
        <span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-[#DF9EC0] px-3 py-1 text-xs font-bold text-[#120D11] dark:bg-[#DF9EC0] dark:text-[#120D11]">
          {t("best_for_solo")}
        </span>
      )}
      {plan.comingSoon && (
        <span className="absolute right-4 top-4 rounded-md border border-dashed border-[rgba(138,67,104,0.28)] px-3 py-1 text-xs opacity-70 dark:border-[rgba(223,158,192,0.24)]">
          {t("coming_soon")}
        </span>
      )}
      {current && (
        <span className="absolute left-4 top-4 rounded-md bg-[#1E131B]/15 px-2 py-1 text-xs font-bold text-[#1E131B] dark:bg-[#DF9EC0]/10 dark:text-[#F6EFF4]">
          {t("current_plan")}
        </span>
      )}

      <h3 className="text-lg font-light tracking-[-0.025em] text-[#1E131B] dark:text-[#F6EFF4]">
        {plan.name}
      </h3>

      <p className="mt-2 flex items-baseline gap-2">
        {annual && (
          <span className="text-sm text-[#1E131B]/80 line-through dark:text-[#DF9EC0]/80">
            ${plan.monthly * 12}
          </span>
        )}
        <span className="text-4xl font-extrabold text-[#1E131B] dark:text-[#F6EFF4]">
          ${price}
        </span>
        <span className="text-sm opacity-70">
          {annual ? t("per_year") : t("per_month")}
        </span>
      </p>

      <p className="mt-3 text-sm opacity-70">{t(plan.positionKey)}</p>

      <ul className="mt-5 flex flex-col gap-2 text-sm">
        {plan.features.map((key) => (
          <li
            key={key}
            className="flex items-center gap-2 text-[#1E131B] dark:text-[#F6EFF4]"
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
          {plan.comingSoon ? (
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="w-full cursor-not-allowed rounded-lg border border-[rgba(138,67,104,0.28)] px-4 py-2.5 text-sm font-semibold text-[#1E131B]/80 opacity-60 dark:border-[rgba(223,158,192,0.24)] dark:text-[#DF9EC0]/80"
            >
              {t("coming_soon")}
            </button>
          ) : (
            <Link
              href="/signup"
              className="block w-full rounded-lg bg-[#DF9EC0] px-4 py-2.5 text-center text-sm font-semibold text-[#120D11] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 dark:bg-[#DF9EC0] dark:text-[#120D11]"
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
