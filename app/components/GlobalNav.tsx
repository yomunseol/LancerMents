"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { getStoredTheme, resolveDark, setTheme, type ThemeMode } from "@/lib/theme";
import { useAuthSession } from "./useAuthState";
import LancerMentsLogoMark from "./LancerMentsLogoMark";

function SunIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

function BookOpenIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 6.5C10.5 5 8.5 4.5 6 4.5H4v13h2c2.5 0 4.5.5 6 2 1.5-1.5 3.5-2 6-2h2v-13h-2c-2.5 0-4.5.5-6 2Z" />
      <path d="M12 6.5v13" />
    </svg>
  );
}

const segmentActiveClass =
  "bg-[#85587D]/15 text-[#85587D] dark:bg-[#D8A8D3]/20 dark:text-[#D8A8D3]";

const segmentIdleClass =
  "text-[#151115]/50 hover:text-[#151115] dark:text-[#DFD8DD] dark:hover:text-[#F8F4F7]";

export default function GlobalNav() {
  const t = useTranslations();
  const pathname = usePathname();
  const isDesktop = process.env.NEXT_PUBLIC_APP_TARGET === "desktop";

  const { state, initials } = useAuthSession();
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const stored = getStoredTheme();
    setDark(resolveDark(stored));
  }, []);

  function chooseTheme(mode: ThemeMode) {
    setDark(mode === "dark");
    setTheme(mode);
  }

  // The dashboard has its own sidebar chrome; never stack marketing nav above it.
  if (
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/i/") ||
    pathname.startsWith("/r/") ||
    pathname.startsWith("/c/")
  ) {
    return null;
  }

  if (isDesktop) {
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

  return (
    <header className="sticky top-0 z-50 border-b border-transparent bg-white/80 backdrop-blur transition-colors duration-200 dark:bg-[#151115]/80">
      <div className="mx-auto flex h-20 w-full max-w-5xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <LancerMentsLogoMark className="h-6 w-6 rounded-md object-contain transition-transform duration-200 hover:scale-105" />
          <span className="text-[25px] font-semibold tracking-tight text-[#151115] dark:text-[#F8F4F7]">
            LancerMents
          </span>
          {pathname.startsWith("/docs") && (
            <span className="rounded-full border border-[#E2D8E0] px-2 py-0.5 text-[11px] font-semibold tracking-wide text-[#151115]/70 dark:border-[#4A2E46] dark:text-white/75">
              {t("docs")}
            </span>
          )}
        </Link>

        <div className="flex items-center gap-3">
          <Link
            href="/docs"
            aria-label={t("docs")}
            className={`flex h-11 items-center gap-2 rounded-lg px-3 transition-all duration-200 hover:bg-[#85587D]/10 focus:outline-none focus:ring-2 focus:ring-[#85587D] dark:hover:bg-[#D8A8D3]/10 dark:focus:ring-[#D8A8D3] ${
              pathname.startsWith("/docs")
                ? "border border-[#85587D]/20 bg-[#85587D]/5 text-[#85587D] dark:border-[#D8A8D3]/20 dark:bg-[#D8A8D3]/5 dark:text-[#D8A8D3]"
                : "text-[#151115] dark:text-[#F8F4F7]"
            }`}
          >
            <BookOpenIcon />
            <span className="hidden md:inline">{t("docs")}</span>
          </Link>

          <div
            role="group"
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex h-11 items-center gap-0.5 rounded-full border border-[#85587D]/50 p-1 dark:border-[#D8A8D3]/50"
          >
            <button
              type="button"
              onClick={() => chooseTheme("light")}
              aria-pressed={!dark}
              aria-label={t("light")}
              className={`flex h-9 w-9 items-center justify-center rounded-full transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#85587D] dark:focus-visible:ring-[#D8A8D3] ${
                dark ? segmentIdleClass : segmentActiveClass
              }`}
            >
              <SunIcon />
            </button>
            <button
              type="button"
              onClick={() => chooseTheme("dark")}
              aria-pressed={dark}
              aria-label={t("dark")}
              className={`flex h-9 w-9 items-center justify-center rounded-full transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#85587D] dark:focus-visible:ring-[#D8A8D3] ${
                dark ? segmentActiveClass : segmentIdleClass
              }`}
            >
              <MoonIcon />
            </button>
          </div>

          {state === "authed" ? (
            <>
              <Link
                href="/dashboard"
                className="hidden rounded-lg border border-[#E2D8E0] px-4 py-2 text-sm font-semibold text-[#151115] transition-all duration-200 hover:shadow-lg sm:inline-block dark:border-[#4A2E46] dark:text-[#F8F4F7]"
              >
                {t("nav.dashboard")}
              </Link>
              <Link
                href="/dashboard/profile"
                aria-label={t("profile")}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[#85587D] text-sm font-bold text-white transition-all duration-200 hover:opacity-90 dark:bg-[#D8A8D3] dark:text-[#151115]"
              >
                {initials || "?"}
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3 py-2 text-sm font-semibold text-[#151115] transition-opacity duration-200 hover:opacity-70 dark:text-[#F8F4F7]"
              >
                {t("login")}
              </Link>
              <Link
                href="/signup"
                className="rounded-full bg-[#85587D] px-4 py-2 text-sm font-semibold text-white transition-all duration-200 hover:opacity-90 dark:bg-[#D8A8D3] dark:text-[#151115]"
              >
                {t("signup")}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
