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
    <div className="min-h-screen bg-[#F8F4F7] text-[#151115] transition-colors duration-300 dark:bg-[#120D12] dark:text-[#F8F2F6]">
      <main className="mx-auto max-w-5xl px-6 py-16 md:py-24">
        <h1 className="max-w-2xl break-words text-3xl font-light leading-[1.2] tracking-[-0.025em] sm:text-4xl">
          {t("credits_title")}
        </h1>
        <p className="mt-3 max-w-2xl text-pretty text-base leading-[1.6] text-[#151115]/80 dark:text-white/75 sm:text-lg">
          {t("credits_subtitle")}
        </p>

        <section className="mt-10 rounded-2xl border border-[#E2B4CC]/25 bg-[#FFFFFF] p-6 dark:bg-[#1E161E]">
          <h2 className="text-lg font-semibold tracking-tight text-[#151115] dark:text-[#F8F2F6]">
            {t("credits_early_testers")}
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {TESTERS.map((tester) => (
              <article
                key={tester.name}
                className="flex items-center gap-4 rounded-xl border border-[#E2B4CC]/25 bg-[#F8F4F7] p-4 dark:bg-[#120D12]"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#85587D] text-base font-bold text-white dark:bg-[#E2B4CC] dark:text-[#120D12]">
                  {tester.initials}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-semibold text-[#151115] dark:text-[#F8F2F6]">
                    {tester.name}
                  </p>
                  <span className="mt-1 inline-flex rounded-full border border-[#E2B4CC]/40 px-2.5 py-0.5 text-xs font-medium text-[#7E4E68] dark:text-[#E2B4CC]">
                    {t("credits_early_tester_role")}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-6 rounded-2xl border border-[#E2B4CC]/25 bg-[#FFFFFF] p-6 dark:bg-[#1E161E]">
          <p className="text-sm leading-6 text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100">
            {t("credits_callout")}
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
