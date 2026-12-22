"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useAuthSession } from "./useAuthState";

function BookOpenIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 6.5C10.5 5 8.5 4.5 6 4.5H4v13h2c2.5 0 4.5.5 6 2 1.5-1.5 3.5-2 6-2h2v-13h-2c-2.5 0-4.5.5-6 2Z" />
      <path d="M12 6.5v13" />
    </svg>
  );
}

export default function GlobalNav() {
  const t = useTranslations();
  const pathname = usePathname();
  const { state } = useAuthSession();

  // The dashboard has its own sidebar chrome; never stack marketing nav above it.
  if (
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/i/") ||
    pathname.startsWith("/r/") ||
    pathname.startsWith("/c/")
  ) {
    return null;
  }

  const docsActive = pathname.startsWith("/docs");

  return (
    <header className="sticky top-0 z-50 border-b border-transparent bg-white/80 backdrop-blur transition-colors duration-200 dark:bg-[#151115]/80">
      <nav className="mx-auto flex h-16 w-full max-w-5xl items-center justify-center gap-1.5 px-4 sm:h-20 sm:gap-3 sm:px-6">
        <Link
          href="/docs"
          aria-label={t("docs")}
          className={`flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-sm font-semibold transition-all duration-200 sm:gap-2 sm:px-3 ${
            docsActive
              ? "border border-[#85587D]/20 bg-[#85587D]/5 text-[#85587D] dark:border-[#D8A8D3]/20 dark:bg-[#D8A8D3]/5 dark:text-[#D8A8D3]"
              : "text-[#151115] hover:bg-[#85587D]/10 dark:text-[#F8F4F7] dark:hover:bg-[#D8A8D3]/10"
          }`}
        >
          <BookOpenIcon />
          <span>{t("docs")}</span>
        </Link>

        {state === "authed" ? (
          <Link
            href="/dashboard"
            className="flex h-10 shrink-0 items-center whitespace-nowrap rounded-lg border border-[#E2D8E0] px-2.5 text-sm font-semibold text-[#151115] transition-all duration-200 hover:shadow-lg sm:px-4 dark:border-[#4A2E46] dark:text-[#F8F4F7]"
          >
            {t("nav.dashboard")}
          </Link>
        ) : (
          <>
            <Link
              href="/login"
              className="flex h-10 shrink-0 items-center whitespace-nowrap rounded-lg px-2.5 text-sm font-semibold text-[#151115] transition-opacity duration-200 hover:opacity-70 sm:px-3 dark:text-[#F8F4F7]"
            >
              {t("login")}
            </Link>
            <Link
              href="/signup"
              className="flex h-10 shrink-0 items-center whitespace-nowrap rounded-full bg-[#85587D] px-3 text-sm font-semibold text-white transition-all duration-200 hover:opacity-90 sm:px-4 dark:bg-[#D8A8D3] dark:text-[#151115]"
            >
              {t("signup")}
            </Link>
          </>
        )}
      </nav>
    </header>
  );
}
