"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useAuthSession } from "./useAuthState";

export const ERROR_BUTTON_BASE =
  "inline-flex min-h-11 items-center justify-center rounded-control px-6 py-2.5 text-sm font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mauve-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--mauve-surface)]";

export const ERROR_PRIMARY_BUTTON = `${ERROR_BUTTON_BASE} bg-[var(--mauve-accent)] text-[var(--mauve-accent-fg)] hover:bg-[var(--mauve-accent-hover)]`;

export const ERROR_SECONDARY_BUTTON = `${ERROR_BUTTON_BASE} border border-[var(--mauve-hairline)] bg-transparent text-[var(--mauve-ink)] hover:bg-[var(--mauve-accent-soft)]`;

export function AuthErrorCta({
  variant = "primary",
}: {
  variant?: "primary" | "secondary";
}) {
  const t = useTranslations();
  const { state } = useAuthSession();
  const signedIn = state === "authed";

  return (
    <Link
      href={signedIn ? "/dashboard" : "/login"}
      className={
        variant === "primary" ? ERROR_PRIMARY_BUTTON : ERROR_SECONDARY_BUTTON
      }
    >
      {signedIn ? t("go_to_dashboard") : t("login")}
    </Link>
  );
}

export function ErrorRetryButton({
  onClick,
  variant = "primary",
}: {
  onClick: () => void;
  variant?: "primary" | "secondary";
}) {
  const t = useTranslations();

  return (
    <button
      type="button"
      onClick={onClick}
      className={
        variant === "primary" ? ERROR_PRIMARY_BUTTON : ERROR_SECONDARY_BUTTON
      }
    >
      {t("retry")}
    </button>
  );
}

export function ErrorHomeLink({
  variant = "primary",
}: {
  variant?: "primary" | "secondary";
}) {
  const t = useTranslations();

  return (
    <Link
      href="/"
      className={
        variant === "primary" ? ERROR_PRIMARY_BUTTON : ERROR_SECONDARY_BUTTON
      }
    >
      {t("not_found_home")}
    </Link>
  );
}
