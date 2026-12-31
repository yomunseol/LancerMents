"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useAuthSession } from "./useAuthState";
import { FOCUS_RING } from "./landingStyles";

export default function FounderCta() {
  const t = useTranslations();
  const { state } = useAuthSession();
  const signedIn = state === "authed";

  return (
    <div className="lm-card bg-surface-raised p-8 sm:p-10">
      <h2 className="break-words text-2xl font-light leading-[1.2] tracking-[var(--tracking-display)] text-primary-text sm:text-3xl">
        {t("founder.heading")}
      </h2>
      <p className="mt-4 text-base leading-[1.6] text-muted-text">
        {t("founder.paragraph1")}
      </p>
      <p className="mt-4 text-base leading-[1.6] text-muted-text">
        {t("founder.paragraph2")}
      </p>
      <p className="mt-6 text-sm font-semibold text-accent-text">
        {t("founder.signature")}
      </p>
      <Link
        href={signedIn ? "/dashboard" : "/signup"}
        className={`mt-4 inline-flex items-center rounded-control text-sm font-semibold text-accent-text underline-offset-4 transition-colors duration-200 hover:text-accent-hover hover:underline ${FOCUS_RING}`}
      >
        {signedIn ? t("go_to_dashboard") : t("founder.cta")} →
      </Link>
    </div>
  );
}
