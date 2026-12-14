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
  description:
    "Guides for the LancerMents workspace: setup, the Daily Grid, clients, invoices, calendar, analytics, the Organizer, and help.",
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
      <h1 className="text-4xl font-bold tracking-tight text-[#1A1318] dark:text-[#F8F2F6]">
        {t("docs_title")}
      </h1>
      <p className="mt-3 text-base leading-7 text-[#5E4D57] dark:text-[#C4B0BC] dark:opacity-100">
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
              className="rounded-2xl border border-[#E2D8E0] bg-[#FFFFFF] p-6 transition-all duration-200 hover:border-[#151115] dark:border-[#4A2E46] dark:bg-[#221C21] dark:hover:border-[#120D11]"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1A1318]/10 text-[#1A1318] dark:bg-[#D8A8D3]/10 dark:text-[#F8F2F6]">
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
                  <h2 className="text-lg font-semibold text-[#1A1318] dark:text-[#F8F2F6]">
                    {CATEGORY_LABELS[category] ?? category}
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-[#5E4D57] dark:text-[#C4B0BC] dark:opacity-100">
                    {CATEGORY_DESCRIPTIONS[category] ?? ""}
                  </p>
                </div>
              </div>

              <ul className="mt-4 flex flex-col gap-1.5">
                {pages.map((doc) => (
                  <li key={doc.slug}>
                    <Link
                      href={`/docs/${doc.slug}`}
                      className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm font-medium text-[#1A1318] transition-colors duration-200 hover:bg-[#1A1318]/10 hover:text-[#1A1318] dark:text-[#F8F2F6] dark:hover:bg-[#151115]/10 dark:hover:text-[#F8F2F6]"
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
            <h2 className="text-2xl font-bold tracking-tight text-[#1A1318] dark:text-[#F8F2F6]">
              {section.title}
            </h2>
            <p className="mt-1 text-xs font-semibold tracking-widest text-[#5E4D57] dark:text-[#C4B0BC] dark:opacity-100">
              {section.updated}
            </p>
            {section.paragraphs.map((paragraph) => (
              <p
                key={paragraph}
                className="mt-4 text-sm leading-7 text-[#5E4D57] dark:text-[#C4B0BC] dark:opacity-100"
              >
                {paragraph}
              </p>
            ))}
            {section.bullets && (
              <ul className="mt-4 flex list-disc flex-col gap-2 pl-5 text-sm leading-7 text-[#5E4D57] dark:text-[#C4B0BC] dark:opacity-100">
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
