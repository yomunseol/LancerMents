"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import {
  AuthErrorCta,
  ErrorHomeLink,
  ErrorRetryButton,
} from "./components/ErrorActionButtons";
import { useAuthSession } from "./components/useAuthState";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations();
  const { state } = useAuthSession();
  const signedIn = state === "authed";

  useEffect(() => {
    console.error("[app/error]", error);
  }, [error]);

  return (
    <main className="flex min-h-[calc(100vh-4rem)] w-full items-center justify-center bg-[var(--mauve-canvas)] px-4 py-16 text-[var(--mauve-ink)] sm:px-6">
      <div className="lm-card w-full max-w-md border border-[var(--mauve-hairline)] bg-[var(--mauve-surface)] p-8 text-center sm:p-10">
        <p className="font-mono text-sm font-medium tabular-nums text-[var(--mauve-muted)]">
          500
        </p>

        <h1 className="mt-3 text-2xl font-light tracking-[-0.025em] text-[var(--mauve-ink)] sm:text-3xl">
          {t("error_title")}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-[var(--mauve-muted)] sm:text-base">
          {t("error_body")}
        </p>

        {error.digest && (
          <details className="mt-4 text-xs text-[var(--mauve-muted)]">
            <summary className="inline-block cursor-pointer rounded-control px-2 py-1 font-medium underline-offset-2 hover:text-[var(--mauve-ink)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mauve-accent)]">
              {t("error_reference")}
            </summary>
            <p className="mt-2 break-all font-mono tabular-nums">
              {error.digest}
            </p>
          </details>
        )}

        <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          {signedIn ? (
            <AuthErrorCta variant="primary" />
          ) : (
            <ErrorHomeLink variant="primary" />
          )}
          <ErrorRetryButton onClick={() => reset()} variant="secondary" />
        </div>
      </div>
    </main>
  );
}
