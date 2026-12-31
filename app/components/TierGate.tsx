"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useProfile } from "@/app/dashboard/ProfileContext";
import { planLocked, type RequiredPlan } from "@/lib/profile";

export type GatedTier = RequiredPlan;

function useRevealed(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return shown;
}

function LockIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0 opacity-50"
    >
      <rect x="4" y="10" width="16" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function GateCard({
  heading,
  body,
  cta,
  href,
}: {
  heading: string;
  body: string;
  cta: string;
  href: string;
}) {
  const shown = useRevealed();
  return (
    <div className="py-16">
      <div
        className={`mx-auto max-w-2xl lm-card border border-hairline bg-surface p-10 transition-all duration-200 ${
          shown ? "scale-100 opacity-100" : "scale-[0.98] opacity-0"
        }`}
      >
        <h2 className="text-3xl font-bold text-primary-text">
          {heading}
        </h2>
        <p className="mt-3 max-w-xl text-sm leading-6 text-muted-text">{body}</p>
        <Link
          href={href}
          className="mt-8 inline-block rounded-control bg-accent px-5 py-2.5 font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
        >
          {cta}
        </Link>
      </div>
    </div>
  );
}

function CompactGate({
  body,
  cta,
  href,
}: {
  body: string;
  cta: string;
  href: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-control border border-hairline bg-surface p-3">
      <LockIcon />
      <span className="min-w-0 flex-1 truncate text-xs text-muted-text">{body}</span>
      <Link
        href={href}
        className="shrink-0 text-xs font-semibold text-accent-text underline transition-colors duration-200 hover:text-accent-hover"
      >
        {cta}
      </Link>
    </div>
  );
}

function Unlocked({ children }: { children: React.ReactNode }) {
  const shown = useRevealed();
  // Opacity only: a transform here would become the containing block for any
  // position: fixed descendant (e.g. page modals).
  return (
    <div
      className={`transition-opacity duration-200 ${
        shown ? "opacity-100" : "opacity-0"
      }`}
    >
      {children}
    </div>
  );
}

export default function TierGate({
  requiredTier,
  featureKey,
  compact = false,
  children,
}: {
  requiredTier: GatedTier;
  featureKey: string;
  compact?: boolean;
  children?: React.ReactNode;
}) {
  const t = useTranslations();
  const pathname = usePathname();
  const { planCanonical, profile, loading, refreshProfile } = useProfile();

  // Self-fetch fallback: context resolved but holds no profile yet.
  useEffect(() => {
    if (!loading && profile === null) {
      void refreshProfile();
    }
  }, [loading, profile, refreshProfile]);

  if (loading) {
    return (
      <div className="h-64 animate-pulse lm-card border border-hairline bg-accent-soft" />
    );
  }

  if (!planLocked(planCanonical, requiredTier)) {
    return <Unlocked>{children}</Unlocked>;
  }

  const href = `/onboarding?edit=1&from=${encodeURIComponent(pathname)}`;

  if (compact) {
    return <CompactGate body={t("gate_body")} cta={t("change_plan")} href={href} />;
  }

  return (
    <GateCard
      heading={t(featureKey)}
      body={t("gate_body")}
      cta={t("change_plan")}
      href={href}
    />
  );
}
