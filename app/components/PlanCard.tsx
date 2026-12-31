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
      className="mt-0.5 shrink-0 text-accent-text"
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
      className="mt-0.5 shrink-0"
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
  const isCurrentPlan = signedIn && currentPlan === plan.slug;
  const unavailable = Boolean(plan.comingSoon);
  const switchHref = `/onboarding?edit=1&from=${encodeURIComponent("/#pricing")}`;

  const classes = `relative lm-card flex w-full min-w-0 flex-col border border-hairline bg-surface text-left text-primary-text transition-all duration-200 ${
    compact ? "p-5" : "p-6"
  } ${unavailable ? "border-dashed" : ""}`;

  const content = (
    <>
      {plan.popular && (
        <span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">
          {t("best_for_solo")}
        </span>
      )}

      {(current || unavailable) && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {current && (
            <span className="inline-flex w-fit items-center whitespace-nowrap rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-bold text-accent-text">
              {t("current_plan")}
            </span>
          )}
          {unavailable && (
            <span className="inline-flex w-fit items-center whitespace-nowrap rounded-full border border-hairline bg-surface-raised px-2.5 py-1 text-[11px] font-semibold text-muted-text">
              {t("coming_soon")}
            </span>
          )}
        </div>
      )}

      <h3 className="break-words text-lg font-light tracking-[-0.025em] text-primary-text">
        {plan.name}
      </h3>

      <p className="mt-2 flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
        {plan.slug === "starter" ? (
          <span className="text-4xl font-extrabold leading-tight tabular-nums text-primary-text">
            {t("sidebar_plan_free")}
          </span>
        ) : (
          <>
            {annual && plan.monthly * 12 > plan.annual && (
              <span className="text-sm tabular-nums text-muted-text line-through">
                ${plan.monthly * 12}
              </span>
            )}
            <span className="text-4xl font-extrabold leading-tight tabular-nums text-primary-text">
              ${price}
            </span>
            <span className="text-sm text-muted-text">
              {annual ? t("per_year") : t("per_month")}
            </span>
          </>
        )}
      </p>

      <p className="mt-3 break-words text-sm leading-6 text-muted-text">
        {t(plan.positionKey)}
      </p>

      <ul className="mt-5 flex flex-col gap-2.5 text-sm leading-6">
        {plan.features.map((key) => (
          <li
            key={key}
            className="flex items-start gap-2 text-primary-text"
          >
            <CheckIcon />
            <span className="min-w-0 break-words">{t(key)}</span>
          </li>
        ))}
        {plan.lockedFeatures?.map((label) => (
          <li key={label} className="flex items-start gap-2 text-muted-text">
            <LockIcon />
            <span className="min-w-0 break-words">{label}</span>
          </li>
        ))}
      </ul>

      {!onSelect && (
        <div className="mt-auto pt-6">
          {unavailable ? (
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="w-full cursor-not-allowed rounded-control border border-hairline bg-surface-raised px-4 py-2.5 text-center text-sm font-semibold leading-5 text-muted-text"
            >
              {t("coming_soon")}
            </button>
          ) : signedIn ? (
            isCurrentPlan ? (
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="w-full cursor-not-allowed rounded-control px-4 py-2.5 text-sm font-semibold text-muted-text"
              >
                {t("current_plan")}
              </button>
            ) : (
              <Link
                href={switchHref}
                className="block w-full break-words rounded-control bg-accent px-4 py-2.5 text-center text-sm font-semibold leading-5 text-accent-foreground transition-colors duration-200 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                {t("switch_to_plan", { plan: plan.name })}
              </Link>
            )
          ) : (
            <Link
              href="/signup"
              className="block w-full rounded-control bg-accent px-4 py-2.5 text-center text-sm font-semibold leading-5 text-accent-foreground transition-colors duration-200 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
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
        disabled={unavailable}
        aria-disabled={unavailable || undefined}
        aria-pressed={unavailable ? undefined : selected}
        onClick={() => {
          if (!unavailable) onSelect(plan.slug);
        }}
        className={`${classes} whitespace-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${
          unavailable ? "cursor-not-allowed" : "cursor-pointer"
        }`}
      >
        {content}
      </button>
    );
  }

  return <article className={classes}>{content}</article>;
}
