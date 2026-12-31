import { getTranslations } from "next-intl/server";
import NotFoundCta from "./components/NotFoundCta";

export default async function NotFound() {
  const t = await getTranslations();

  return (
    <main className="flex min-h-[calc(100vh-4rem)] w-full items-center justify-center bg-[var(--mauve-canvas)] px-4 py-16 text-[var(--mauve-ink)] sm:px-6">
      <div className="lm-card w-full max-w-md border border-[var(--mauve-hairline)] bg-[var(--mauve-surface)] p-8 text-center sm:p-10">
        <p className="font-mono text-sm font-medium tabular-nums text-[var(--mauve-muted)]">
          404
        </p>

        <h1 className="mt-3 text-2xl font-light tracking-[-0.025em] text-[var(--mauve-ink)] sm:text-3xl">
          {t("not_found_title")}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-[var(--mauve-muted)] sm:text-base">
          {t("not_found_body")}
        </p>

        <div className="mt-8 flex items-center justify-center">
          <NotFoundCta />
        </div>
      </div>
    </main>
  );
}
