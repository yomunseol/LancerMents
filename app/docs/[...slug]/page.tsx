import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getTranslations } from "next-intl/server";
import Feedback from "../feedback";
import { docDescription, docTitle, getDoc, listDocs } from "../lib/loader";
import { extractHeadings } from "../lib/headings";
import { CATEGORY_ORDER } from "../docs-nav";
import { mdxComponents } from "../mdx-components";
import LocalizedDocBody, {
  hasLocalizedBody,
  localizedHeadings,
} from "../localized-docs";

const SUPPORT_EMAIL = "support@lancerments.online";

type Params = { params: Promise<{ slug: string[] }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const doc = getDoc(slug.join("/"));
  if (!doc) return {};

  const t = await getTranslations();
  const title = docTitle(doc.meta, t);
  const description = docDescription(doc.meta, t);

  return {
    title: `${title} | LancerMents Docs`,
    description,
    openGraph: { title, description },
  };
}

export default async function DocPage({ params }: Params) {
  const { slug: parts } = await params;
  const slug = parts.join("/");
  const doc = getDoc(slug);
  if (!doc) notFound();

  const t = await getTranslations();
  const title = docTitle(doc.meta, t);
  const description = docDescription(doc.meta, t);
  const localized = hasLocalizedBody(slug);

  const all = listDocs();
  const ordered = CATEGORY_ORDER.flatMap((category) =>
    all
      .filter((item) => item.category === category)
      .sort((a, b) => a.order - b.order),
  );
  const index = ordered.findIndex((item) => item.slug === slug);
  const prev = index > 0 ? ordered[index - 1] : null;
  const next = index >= 0 && index < ordered.length - 1 ? ordered[index + 1] : null;
  const headings = localized
    ? localizedHeadings(slug, t)
    : extractHeadings(doc.content);

  return (
    <article className="max-w-5xl">
      <div className="xl:grid xl:grid-cols-[minmax(0,68ch)_200px] xl:gap-12">
        <div className="min-w-0 max-w-[68ch]">
          <h1 className="text-3xl font-semibold tracking-[-0.025em] text-primary-text sm:text-4xl">
            {title}
          </h1>
          <p className="mt-4 text-lg leading-8 text-muted-text">
            {description}
          </p>

          <div className="mt-10">
            {localized ? (
              <LocalizedDocBody slug={slug} t={t} />
            ) : (
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdxComponents}>
                {doc.content}
              </ReactMarkdown>
            )}
          </div>

          <Feedback page={slug} />

          <nav
            aria-label={t("docs_pages_nav")}
            className="mt-10 flex flex-wrap justify-between gap-4 border-t border-hairline pt-6"
          >
            {prev ? (
              <Link href={`/docs/${prev.slug}`} className="group max-w-[45%]">
                <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-text">
                  {t("docs_previous")}
                </span>
                <span className="mt-1 block text-sm font-medium text-primary-text transition-colors group-hover:text-accent-text">
                  ← {docTitle(prev, t)}
                </span>
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link
                href={`/docs/${next.slug}`}
                className="group ml-auto max-w-[45%] text-right"
              >
                <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-text">
                  {t("docs_next")}
                </span>
                <span className="mt-1 block text-sm font-medium text-primary-text transition-colors group-hover:text-accent-text">
                  {docTitle(next, t)} →
                </span>
              </Link>
            )}
          </nav>

          <div className="lm-card mt-8 border border-hairline bg-surface p-5 text-sm leading-7 text-muted-text">
            {t("docs_need_help")}{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-medium text-accent-text underline decoration-accent/40 underline-offset-4 transition-colors hover:text-accent-hover"
            >
              {SUPPORT_EMAIL}
            </a>
          </div>
        </div>

        {headings.length > 0 && (
          <aside className="hidden xl:block">
            <div className="sticky top-24">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-text">
                {t("docs_on_this_page")}
              </p>
              <ul className="mt-3 flex flex-col gap-2 border-l border-hairline pl-3">
                {headings.map((heading) => (
                  <li key={heading.id} className={heading.depth === 3 ? "pl-3" : ""}>
                    <a
                      href={`#${heading.id}`}
                      className="block text-xs leading-5 text-muted-text transition-colors duration-200 hover:text-accent-text"
                    >
                      {heading.text}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        )}
      </div>
    </article>
  );
}
