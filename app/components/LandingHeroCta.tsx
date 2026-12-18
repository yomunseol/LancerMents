"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useAuthSession } from "./useAuthState";
import { BUTTON_PILL } from "./landingStyles";

export default function LandingHeroCta() {
  const t = useTranslations();
  const { state } = useAuthSession();
  const signedIn = state === "authed";

  return (
    <Link
      href={signedIn ? "/dashboard" : "/signup"}
      className={`mt-7 ${BUTTON_PILL}`}
    >
      {signedIn ? t("go_to_dashboard") : t("hero_cta")}
    </Link>
  );
}
