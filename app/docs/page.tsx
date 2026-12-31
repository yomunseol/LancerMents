import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { docTitle, listDocs } from "./lib/loader";
import {
  CATEGORY_DESCRIPTION_KEYS,
  CATEGORY_ICON_PATHS,
  CATEGORY_LABEL_KEYS,
  CATEGORY_ORDER,
} from "./docs-nav";

export const metadata: Metadata = {
  title: "LancerMents Docs",
  description:
    "Guides for the LancerMents workspace: setup, the Daily Grid, clients, invoices, calendar, analytics, and help.",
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
      <h1 className="text-4xl font-semibold tracking-[-0.025em] text-primary-text">
        {t("docs_title")}
      </h1>
      <p className="mt-4 max-w-[68ch] text-lg leading-8 text-muted-text">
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
              className="lm-card border border-hairline bg-surface p-6 transition-colors duration-200 hover:border-accent"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent-text">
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
                  <h2 className="text-lg font-semibold text-primary-text">
                    {CATEGORY_LABEL_KEYS[category]
                      ? t(CATEGORY_LABEL_KEYS[category])
                      : category}
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-muted-text">
                    {CATEGORY_DESCRIPTION_KEYS[category]
                      ? t(CATEGORY_DESCRIPTION_KEYS[category])
                      : ""}
                  </p>
                </div>
              </div>

              <ul className="mt-4 flex flex-col gap-1.5">
                {pages.map((doc) => (
                  <li key={doc.slug}>
                    <Link
                      href={`/docs/${doc.slug}`}
                      className="flex items-center justify-between gap-3 rounded-control px-2 py-1.5 text-sm font-medium text-primary-text transition-colors duration-200 hover:bg-accent-soft hover:text-accent-text"
                    >
                      <span className="min-w-0 truncate">{docTitle(doc, t)}</span>
                      <span aria-hidden="true" className="shrink-0 text-accent-text">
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

      <Link
        href="/trust"
        className="lm-card mt-10 flex items-center justify-between gap-3 border border-hairline bg-surface p-6 transition-colors duration-200 hover:border-accent"
      >
        <span className="text-lg font-semibold text-primary-text">
          {t("trust_title")}
        </span>
        <span aria-hidden="true" className="shrink-0 text-accent-text">
          →
        </span>
      </Link>
    </>
  );
}
