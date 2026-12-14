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

const TOC_LABEL = "On This Page";
const PREV_LABEL = "Previous";
const NEXT_LABEL = "Next";
const NAV_LABEL = "Documentation pages";
const SUPPORT_TEXT = "Need help? Email";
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
      <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_200px] xl:gap-10">
        <div className="min-w-0 max-w-3xl">
          <h1 className="text-3xl font-bold tracking-tight text-[#1A1318] dark:text-[#F8F2F6]">
            {title}
          </h1>
          <p className="mt-3 text-base leading-7 text-[#5E4D57] dark:text-[#C4B0BC] dark:opacity-100">
            {description}
          </p>

          <div className="mt-8">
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
            aria-label={NAV_LABEL}
            className="mt-10 flex flex-wrap justify-between gap-4 border-t border-[#E2D8E0] pt-6 dark:border-[#4A2E46]"
          >
            {prev ? (
              <Link href={`/docs/${prev.slug}`} className="group max-w-[45%]">
                <span className="block text-[11px] font-semibold tracking-widest text-[#5E4D57] dark:text-[#C4B0BC] dark:opacity-100">
                  {PREV_LABEL}
                </span>
                <span className="mt-1 block text-sm font-medium text-[#1A1318] group-hover:underline dark:text-[#F8F2F6]">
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
                <span className="block text-[11px] font-semibold tracking-widest text-[#5E4D57] dark:text-[#C4B0BC] dark:opacity-100">
                  {NEXT_LABEL}
                </span>
                <span className="mt-1 block text-sm font-medium text-[#1A1318] group-hover:underline dark:text-[#F8F2F6]">
                  {docTitle(next, t)} →
                </span>
              </Link>
            )}
          </nav>

          <div className="mt-8 rounded-xl border border-[#E2D8E0] bg-[#FFFFFF] p-4 text-sm text-[#5E4D57] dark:border-[#4A2E46] dark:bg-[#221C21] dark:text-[#C4B0BC] dark:opacity-100">
            {SUPPORT_TEXT}{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-medium text-[#1A1318] hover:underline dark:text-[#F8F2F6]"
            >
              {SUPPORT_EMAIL}
            </a>
          </div>
        </div>

        {headings.length > 0 && (
          <aside className="hidden xl:block">
            <div className="sticky top-24">
              <p className="text-[11px] font-semibold tracking-widest text-[#5E4D57] dark:text-[#C4B0BC] dark:opacity-100">
                {TOC_LABEL}
              </p>
              <ul className="mt-3 flex flex-col gap-2 border-l border-[#E2D8E0] pl-3 dark:border-[#4A2E46]">
                {headings.map((heading) => (
                  <li key={heading.id} className={heading.depth === 3 ? "pl-3" : ""}>
                    <a
                      href={`#${heading.id}`}
                      className="block text-xs leading-5 text-[#5E4D57] transition-colors duration-200 hover:text-[#1A1318] dark:text-[#C4B0BC] dark:opacity-100 dark:hover:text-[#F8F2F6]"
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
