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
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l1.41 1.41" />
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

const segmentActiveClass = "rounded-full bg-accent text-accent-foreground shadow-sm";

const segmentIdleClass = "rounded-full text-primary-text hover:bg-surface";

const FOCUS_LINK =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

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
      <header className="sticky top-0 z-50 border-b border-hairline bg-canvas/90 backdrop-blur-md transition-colors duration-200">
        <nav className="mx-auto flex h-16 w-full max-w-6xl items-center justify-center gap-1.5 px-6 md:h-[72px] md:gap-3 md:px-8">
          <Link
            href="/docs"
            aria-label={t("docs")}
            className={`flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-control px-2.5 text-sm font-semibold transition-colors duration-200 sm:gap-2 sm:px-3 ${FOCUS_LINK} ${
              docsActive
                ? "bg-accent-soft text-accent-text"
                : "text-primary-text hover:bg-accent-soft"
            }`}
          >
            <BookOpenIcon />
            <span>{t("docs")}</span>
          </Link>

          {state === "authed" ? (
            <Link
              href="/dashboard"
              className={`flex h-10 shrink-0 items-center whitespace-nowrap rounded-control px-2.5 text-sm font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft sm:px-4 ${FOCUS_LINK}`}
            >
              {t("nav.dashboard")}
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className={`flex h-10 shrink-0 items-center whitespace-nowrap rounded-control px-2.5 text-sm font-semibold text-primary-text transition-colors duration-200 hover:text-accent-text sm:px-3 ${FOCUS_LINK}`}
              >
                {t("login")}
              </Link>
              <Link
                href="/signup"
                className={`flex h-10 shrink-0 items-center whitespace-nowrap rounded-control bg-accent px-3 text-sm font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover sm:px-4 ${FOCUS_LINK}`}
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
    <header className="sticky top-0 z-50 border-b border-hairline bg-canvas/90 backdrop-blur-md transition-colors duration-200">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:px-6 md:h-[72px] md:px-8">
        <Link href="/" className={`flex min-w-0 shrink-0 items-center gap-2 rounded-control sm:gap-2.5 ${FOCUS_LINK}`}>
          <LancerMentsLogoMark className="h-5 w-5 shrink-0 rounded-control object-contain transition-transform duration-200 hover:scale-105 sm:h-6 sm:w-6" />
          <span className="whitespace-nowrap text-lg font-semibold tracking-tight text-primary-text sm:text-xl">
            LancerMents
          </span>
          {pathname.startsWith("/docs") && (
            <span className="hidden rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-text sm:inline">
              {t("docs")}
            </span>
          )}
        </Link>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <Link
            href="/docs"
            aria-label={t("docs")}
            className={`flex h-10 w-10 items-center justify-center gap-2 rounded-control px-0 transition-colors duration-200 hover:bg-accent-soft sm:w-auto sm:px-3 ${FOCUS_LINK} ${
              pathname.startsWith("/docs")
                ? "bg-accent-soft text-accent-text"
                : "text-primary-text"
            }`}
          >
            <BookOpenIcon />
            <span className="hidden md:inline">{t("docs")}</span>
          </Link>

          <div
            role="group"
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex h-10 items-center gap-0.5 rounded-full bg-accent-soft p-0.5 sm:gap-1"
          >
            <button
              type="button"
              onClick={() => chooseTheme("light")}
              aria-pressed={!dark}
              aria-label={t("light")}
              className={`flex h-8 w-8 items-center justify-center transition-colors duration-150 sm:h-9 sm:w-9 ${FOCUS_LINK} ${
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
              className={`flex h-8 w-8 items-center justify-center transition-colors duration-150 sm:h-9 sm:w-9 ${FOCUS_LINK} ${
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
                className={`hidden h-10 items-center rounded-control px-4 text-sm font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft sm:inline-flex ${FOCUS_LINK}`}
              >
                {t("nav.dashboard")}
              </Link>
              <Link
                href="/dashboard/profile"
                aria-label={t("profile")}
                className={`flex h-10 w-10 items-center justify-center rounded-full bg-accent text-sm font-bold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover ${FOCUS_LINK}`}
              >
                {initials || "?"}
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className={`hidden h-10 items-center whitespace-nowrap rounded-control px-3 text-sm font-semibold text-primary-text transition-colors duration-200 hover:text-accent-text sm:inline-flex ${FOCUS_LINK}`}
              >
                {t("login")}
              </Link>
              <Link
                href="/signup"
                className={`inline-flex h-10 items-center whitespace-nowrap rounded-control bg-accent px-3 text-sm font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover sm:px-4 ${FOCUS_LINK}`}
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
