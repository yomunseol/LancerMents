"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { getStoredTheme, resolveDark, setTheme, type ThemeMode } from "@/lib/theme";
import { useAuthState } from "./useAuthState";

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
  "bg-[#1E131B]/15 text-[#1E131B] dark:bg-[#171016]/20 dark:text-[#F6EFF4]";

const segmentIdleClass =
  "text-[#1E131B]/80 hover:text-[#1E131B] dark:text-[#DF9EC0]/80 dark:hover:text-[#F6EFF4]";

export default function GlobalNav() {
  const t = useTranslations();
  const pathname = usePathname();

  const plan = useAuthState();
  const [initials, setInitials] = useState("");
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const stored = getStoredTheme();
    setDark(resolveDark(stored));

    (async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          return;
        }

        const { data } = await supabase
          .from("profiles")
          .select("display_name")
          .eq("id", user.id)
          .maybeSingle();

        const name =
          (data as { display_name?: string | null } | null)?.display_name ??
          user.email ??
          "";
        setInitials(
          name
            .split(/[\s@.]+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase())
            .join("") || "?",
        );
      } catch {
        /* stay guest */
      }
    })();
  }, []);

  function chooseTheme(mode: ThemeMode) {
    setDark(mode === "dark");
    setTheme(mode);
  }

  // The dashboard has its own sidebar chrome; never stack marketing nav above it.
  if (pathname.startsWith("/dashboard")) return null;

  return (
    <header className="sticky top-0 z-50 border-b border-transparent bg-white/80 backdrop-blur transition-colors duration-200 dark:bg-[#211720]/80 dark:text-[#DF9EC0]/80">
      <div className="mx-auto flex h-20 w-full max-w-5xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <img
            src="/icon.png"
            alt=""
            aria-hidden="true"
            width={24}
            height={24}
            className="h-6 w-6 shrink-0 object-contain transition-transform duration-200 hover:scale-105"
          />
          <span className="text-[25px] font-extrabold tracking-tight text-[#1E131B] dark:text-[#F6EFF4]">
            LancerMents
          </span>
          {pathname.startsWith("/docs") && (
            <span className="rounded-md border border-[rgba(138,67,104,0.28)] px-2 py-0.5 text-[11px] font-semibold tracking-wide text-[#1E131B]/70 dark:border-[rgba(223,158,192,0.24)] dark:text-[#DF9EC0]/70">
              {t("docs")}
            </span>
          )}
        </Link>

        <div className="flex items-center gap-3">
          <Link
            href="/docs"
            aria-label={t("docs")}
            className={`flex h-11 items-center gap-2 rounded-lg px-3 transition-all duration-200 hover:bg-[#1E131B]/10 focus:outline-none focus:ring-2 focus:ring-[#1E131B] dark:hover:bg-[#171016]/10 dark:focus:ring-[#120D11] ${
              pathname.startsWith("/docs")
                ? "border border-[#1E131B]/20 bg-[#1E131B]/5 text-[#1E131B] dark:border-[#DF9EC0]/20 dark:bg-[#DF9EC0]/10 dark:text-[#F6EFF4]"
                : "text-[#1E131B] dark:text-[#F6EFF4]"
            }`}
          >
            <BookOpenIcon />
            <span className="hidden md:inline">{t("docs")}</span>
          </Link>

          <div
            role="group"
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex h-11 items-center gap-0.5 rounded-md border border-[#1E131B]/50 p-1 dark:border-[#DF9EC0]/50"
          >
            <button
              type="button"
              onClick={() => chooseTheme("light")}
              aria-pressed={!dark}
              aria-label={t("light")}
              className={`flex h-9 w-9 items-center justify-center rounded-md transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E131B] dark:focus-visible:ring-[#120D11] ${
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
              className={`flex h-9 w-9 items-center justify-center rounded-md transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E131B] dark:focus-visible:ring-[#120D11] ${
                dark ? segmentActiveClass : segmentIdleClass
              }`}
            >
              <MoonIcon />
            </button>
          </div>

          {plan === "guest" ? (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3 py-2 text-sm font-semibold text-[#1E131B] transition-opacity duration-200 hover:opacity-70 dark:text-[#F6EFF4]"
              >
                {t("login")}
              </Link>
              <Link
                href="/signup"
                className="rounded-md bg-[#DF9EC0] px-4 py-2 text-sm font-semibold text-[#120D11] transition-all duration-200 hover:opacity-90 dark:bg-[#DF9EC0] dark:text-[#120D11]"
              >
                {t("get_started")}
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/dashboard"
                className="hidden rounded-lg border border-[rgba(138,67,104,0.28)] px-4 py-2 text-sm font-semibold text-[#1E131B] transition-all duration-200 hover:shadow-lg sm:inline-block dark:border-[rgba(223,158,192,0.24)] dark:text-[#F6EFF4]"
              >
                {t("nav.dashboard")}
              </Link>
              <Link
                href="/dashboard/profile"
                aria-label={t("profile")}
                className="flex h-11 w-11 items-center justify-center rounded-md bg-[#DF9EC0] text-sm font-bold text-[#120D11] transition-all duration-200 hover:opacity-90 dark:bg-[#DF9EC0] dark:text-[#120D11]"
              >
                {initials || "?"}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
