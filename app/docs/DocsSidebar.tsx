"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { CATEGORY_LABEL_KEYS, CATEGORY_ORDER, HELP_MAP } from "./docs-nav";
import type { DocMeta } from "./lib/loader";

type IndexEntry = {
  slug: string;
  category: string;
  title: string;
  headings: string[];
};

const SEARCH_SHORTCUT = "⌘K";

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  const at = text.toLowerCase().indexOf(query.toLowerCase());
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-control bg-accent-soft px-0.5 font-medium text-accent-text">
        {text.slice(at, at + query.length)}
      </mark>
      {text.slice(at + query.length)}
    </>
  );
}

export default function DocsSidebar({ docs }: { docs: DocMeta[] }) {
  const t = useTranslations();
  const pathname = usePathname();
  const [index, setIndex] = useState<IndexEntry[]>([]);
  const [query, setQuery] = useState("");
  const [openCategory, setOpenCategory] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/docs-index")
      .then((response) => response.json())
      .then((data) => setIndex(data as IndexEntry[]))
      .catch(() => undefined);
  }, []);

  // ?from=/dashboard/tasks → pre-expand the matching category
  useEffect(() => {
    const from = new URLSearchParams(window.location.search).get("from");
    if (!from) return;
    const last = from.split("/").filter(Boolean).pop() ?? "";
    const category = HELP_MAP[last];
    if (category) setOpenCategory(category);
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const commandK =
        (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      const slash = event.key === "/" && !isTypingTarget(event.target);
      if (!commandK && !slash) return;
      event.preventDefault();
      inputRef.current?.focus();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const categories = CATEGORY_ORDER.filter((category) =>
    docs.some((doc) => doc.category === category),
  );

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return [];
    return index
      .map((entry) => ({
        entry,
        headings: entry.headings.filter((heading) =>
          heading.toLowerCase().includes(term),
        ),
      }))
      .filter(
        ({ entry, headings }) =>
          entry.title.toLowerCase().includes(term) || headings.length > 0,
      )
      .slice(0, 8);
  }, [index, query]);

  return (
    <aside className="w-full shrink-0 md:w-64">
      <div className="md:sticky md:top-20 md:h-[calc(100vh-5rem)] md:overflow-y-auto md:pr-2">
        <div className="relative">
          <label htmlFor="docs-search" className="sr-only">
            {t("search_docs")}
          </label>
          <input
            id="docs-search"
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setQuery("");
            }}
            placeholder={t("search_docs_hint")}
            className="w-full rounded-control border border-hairline bg-surface py-2 pl-3 pr-12 text-sm text-primary-text placeholder:text-muted-text transition-colors duration-200 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          />
          <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded-control border border-hairline bg-canvas px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-text">
            {SEARCH_SHORTCUT}
          </kbd>

          {results.length > 0 && (
            <ul className="lm-card absolute left-0 right-0 z-40 mt-2 max-h-80 overflow-auto border border-hairline bg-surface p-1">
              {results.map(({ entry, headings }) => (
                <li key={entry.slug}>
                  <Link
                    href={`/docs/${entry.slug}`}
                    onClick={() => setQuery("")}
                    className="block rounded-control px-3 py-2 text-sm text-primary-text transition-colors duration-200 hover:bg-accent-soft"
                  >
                    <Highlight text={entry.title} query={query} />
                    {headings.length > 0 && (
                      <span className="mt-0.5 block text-xs text-muted-text">
                        <Highlight text={headings[0]} query={query} />
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <nav className="mt-6 flex flex-col gap-4">
          {categories.map((category) => {
            const pages = docs.filter((doc) => doc.category === category);
            const collapsed = openCategory !== category && openCategory !== null;
            return (
              <div key={category}>
                <button
                  type="button"
                  onClick={() =>
                    setOpenCategory(collapsed ? category : openCategory === category ? null : category)
                  }
                  className="w-full text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-text transition-colors duration-200 hover:text-primary-text"
                >
                  {CATEGORY_LABEL_KEYS[category]
                    ? t(CATEGORY_LABEL_KEYS[category])
                    : category}
                </button>
                {!collapsed && (
                  <ul className="mt-2 flex flex-col gap-0.5">
                    {pages.map((doc) => {
                      const active = pathname === `/docs/${doc.slug}`;
                      return (
                        <li key={doc.slug}>
                          <Link
                            href={`/docs/${doc.slug}`}
                            className={`block rounded-control px-3 py-2 text-sm transition-colors duration-200 ${
                              active
                                ? "bg-accent-soft font-semibold text-accent-text"
                                : "text-muted-text hover:bg-accent-soft hover:text-primary-text"
                            }`}
                          >
                            {doc.title}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}
