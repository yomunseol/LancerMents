import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import SiteFooter from "@/app/components/SiteFooter";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return {
    title: `${t("credits_title")} | LancerMents`,
    description: t("credits_subtitle"),
    openGraph: {
      title: t("credits_title"),
      description: t("credits_subtitle"),
    },
  };
}

const TESTERS = [
  { name: "Jibeom Lee", initials: "JL" },
  { name: "Sidney Scott", initials: "SS" },
  { name: "Minjae Kang", initials: "MK" },
  { name: "Philip Suh", initials: "PS" },
];

export default async function CreditsPage() {
  const t = await getTranslations();
  return (
    <div className="min-h-screen bg-canvas text-primary-text transition-colors duration-300">
      <main className="mx-auto max-w-5xl px-6 py-16 md:py-24">
        <h1 className="max-w-2xl break-words text-3xl font-light leading-[1.2] tracking-[-0.025em] sm:text-4xl">
          {t("credits_title")}
        </h1>
        <p className="mt-3 max-w-2xl text-pretty text-base leading-[1.6] text-muted-text sm:text-lg">
          {t("credits_subtitle")}
        </p>

        <section className="mt-10 lm-card border border-hairline bg-surface p-6">
          <h2 className="text-lg font-semibold tracking-tight text-primary-text">
            {t("credits_early_testers")}
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {TESTERS.map((tester) => (
              <article
                key={tester.name}
                className="flex items-center gap-4 rounded-card border border-hairline bg-canvas p-4"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-base font-bold text-accent-foreground">
                  {tester.initials}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-semibold text-primary-text">
                    {tester.name}
                  </p>
                  <span className="mt-1 inline-flex rounded-full border border-hairline px-2.5 py-0.5 text-xs font-medium text-accent-text">
                    {t("credits_early_tester_role")}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-6 lm-card border border-hairline bg-surface p-6">
          <p className="text-sm leading-6 text-muted-text">
            {t("credits_callout")}
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
