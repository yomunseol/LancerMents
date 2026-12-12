import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { listDocs } from "./lib/loader";
import {
  CATEGORY_DESCRIPTIONS,
  CATEGORY_ICON_PATHS,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
} from "./docs-nav";
import { POLICY_SECTIONS } from "@/lib/site-content";

export const metadata: Metadata = {
  title: "LancerMents Docs",
  description: "Guides for the LancerMents workspace: setup, the daily grid, money, and help.",
  openGraph: {
    title: "LancerMents Docs",
    description: "Guides for the LancerMents workspace.",
  },
};

export default async function DocsIndexPage() {
  const t = await getTranslations();
  const docs = listDocs();
  const categories = CATEGORY_ORDER.filter((category) =>
    docs.some((doc) => doc.category === category),
  );

  return (
    <>
      <h1 className="text-4xl font-bold tracking-tight text-[#1E131B] dark:text-[#F6EFF4]">
        {t("docs_title")}
      </h1>
      <p className="mt-3 text-base leading-7 text-[#1E131B]/70 dark:text-[#DF9EC0]/70">
        {t("docs_sub")}
      </p>

      <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2">
        {categories.map((category) => {
          const pages = docs
            .filter((doc) => doc.category === category)
            .sort((a, b) => a.order - b.order);

          return (
            <article
              key={category}
              className="rounded-2xl border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] p-6 transition-all duration-200 hover:border-[#1E131B] dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720] dark:hover:border-[#120D11]"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1E131B]/10 text-[#1E131B] dark:bg-[#DF9EC0]/10 dark:text-[#F6EFF4]">
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d={CATEGORY_ICON_PATHS[category] ?? ""} />
                  </svg>
                </span>
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold text-[#1E131B] dark:text-[#F6EFF4]">
                    {CATEGORY_LABELS[category] ?? category}
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-[#1E131B]/70 dark:text-[#DF9EC0]/70">
                    {CATEGORY_DESCRIPTIONS[category] ?? ""}
                  </p>
                </div>
              </div>

              <ul className="mt-4 flex flex-col gap-1.5">
                {pages.map((doc) => (
                  <li key={doc.slug}>
                    <Link
                      href={`/docs/${doc.slug}`}
                      className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm font-medium text-[#1E131B] transition-colors duration-200 hover:bg-[#1E131B]/10 hover:text-[#1E131B] dark:text-[#F6EFF4] dark:hover:bg-[#171016]/10 dark:hover:text-[#F6EFF4]"
                    >
                      <span className="min-w-0 truncate">{doc.title}</span>
                      <span aria-hidden="true" className="shrink-0 opacity-40">
                        →
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>

      <div className="mt-14 flex flex-col gap-12">
        {POLICY_SECTIONS.map((section) => (
          <section key={section.id} id={section.id} className="scroll-mt-24">
            <h2 className="text-2xl font-bold tracking-tight text-[#1E131B] dark:text-[#F6EFF4]">
              {section.title}
            </h2>
            <p className="mt-1 text-xs font-semibold tracking-widest opacity-50">
              {section.updated}
            </p>
            {section.paragraphs.map((paragraph) => (
              <p
                key={paragraph}
                className="mt-4 text-sm leading-7 text-[#1E131B]/80 dark:text-[#DF9EC0]/80"
              >
                {paragraph}
              </p>
            ))}
            {section.bullets && (
              <ul className="mt-4 flex list-disc flex-col gap-2 pl-5 text-sm leading-7 text-[#1E131B]/80 dark:text-[#DF9EC0]/80">
                {section.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
