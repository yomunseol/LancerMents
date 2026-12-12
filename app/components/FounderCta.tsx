"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useAuthState } from "./useAuthState";
import { BUTTON_PRIMARY } from "./landingStyles";

const GHOST =
  "inline-flex items-center justify-center rounded-lg px-1 py-2.5 text-sm font-semibold text-[#1E131B]/80 underline-offset-4 transition-colors duration-200 hover:text-[#1E131B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E131B] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:text-[#DF9EC0]/80 dark:hover:text-[#F6EFF4] dark:focus-visible:ring-[#120D11] dark:focus-visible:ring-offset-[#181816]";

export default function FounderCta() {
  const t = useTranslations();
  const plan = useAuthState();

  if (plan === "authed") {
    return (
      <div className="mt-6">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <Link href="/dashboard" className={BUTTON_PRIMARY}>
            {t("cta_my_workspace")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-6">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <Link href="/signup" className={BUTTON_PRIMARY}>
          {t("cta_try_free")}
        </Link>
        <Link href="/login" className={GHOST}>
          {t("cta_login_your_account")}
        </Link>
      </div>
      <p className="mt-3 text-xs text-[#1E131B]/80 dark:text-[#DF9EC0]/80">
        {t("cta_no_card_beta")}
      </p>
    </div>
  );
}
