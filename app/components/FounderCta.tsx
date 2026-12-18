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
    <div className="rounded-2xl border border-[#E2D8E0] bg-white p-8 dark:border-white/[0.08] dark:bg-[#131115] sm:p-10">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#85587D] dark:text-[#D8A8D3]">
        {t("founder.eyebrow")}
      </p>
      <h2 className="mt-2 break-words text-2xl font-light leading-[1.2] tracking-[-0.025em] text-[#151115] sm:text-3xl dark:text-[#F8F4F7]">
        {t("founder.heading")}
      </h2>
      <p className="mt-4 text-base leading-[1.6] text-[#151115]/80 dark:text-white/75">
        {t("founder.paragraph1")}
      </p>
      <p className="mt-4 text-base leading-[1.6] text-[#151115]/80 dark:text-white/75">
        {t("founder.paragraph2")}
      </p>
      <p className="mt-6 flex flex-wrap items-center gap-2 text-sm font-semibold text-[#85587D] dark:text-[#D8A8D3]">
        <span>{t("founder.signature")}</span>
        <span aria-hidden="true" className="text-[#151115]/40 dark:text-white/40">
          •
        </span>
        <span className="text-xs font-medium text-[#151115]/70 dark:text-white/75">
          {t("founder.role")}
        </span>
      </p>
      <Link
        href={signedIn ? "/dashboard" : "/signup"}
        className={`mt-4 inline-flex items-center rounded-md text-sm font-semibold text-[#85587D] underline-offset-4 transition-colors duration-200 hover:underline dark:text-[#D8A8D3] ${FOCUS_RING}`}
      >
        {signedIn ? t("go_to_dashboard") : t("founder.cta")} →
      </Link>
    </div>
  );
}
