"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { saveProfile } from "@/lib/profile";
import { LOCALE_LABELS, LOCALE_ORDER } from "@/lib/i18n/vocab";
import { PAYMENT_NOTE } from "@/lib/site-content";

const NAV_LABEL = "Help, policies, and contact";
const ALSO_BUILDING = "Also building";
const SUPPORT_EMAIL = "support@lancerments.online";

const pillClass =
  "flex h-9 items-center gap-2 rounded-md border border-[#1E131B]/50 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1E131B] transition-all duration-150 hover:bg-[#1E131B]/10 focus:outline-none focus:ring-2 focus:ring-[#1E131B] dark:border-[#DF9EC0]/50 dark:text-[#F6EFF4] dark:hover:bg-[#171016]/10 dark:focus:ring-[#120D11]";

function GlobeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

export default function SiteFooter() {
  const t = useTranslations();
  const router = useRouter();
  const activeLocale = useLocale();
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);
  const linkClass =
    "text-[#1E131B]/70 transition-colors duration-200 hover:text-[#1E131B] dark:text-[#DF9EC0]/70 dark:hover:text-[#F6EFF4]";

  useEffect(() => {
    if (!langOpen) return;

    function onPointerDown(event: MouseEvent) {
      if (!langRef.current?.contains(event.target as Node)) setLangOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setLangOpen(false);
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [langOpen]);

  function chooseLocale(code: string) {
    document.cookie = `lm_locale=${code}; path=/; max-age=31536000; samesite=lax`;
    window.localStorage.setItem("lancermonts.locale", code);
    setLangOpen(false);

    supabase.auth
      .getUser()
      .then(async ({ data }) => {
        if (!data.user) return;
        const result = await saveProfile(data.user.id, { locale: code });
        if (!result.ok) throw new Error(result.error);
        return result;
      })
      .catch(() => {
        /* locale still applies via cookie */
      });

    router.refresh();
  }

  return (
    <footer className="border-t border-[rgba(138,67,104,0.28)] py-10 dark:border-[rgba(223,158,192,0.24)]">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <p className="text-sm font-semibold text-[#1E131B] dark:text-[#F6EFF4]">
              LancerMents
            </p>
            <p className="mt-2 text-xs leading-5 text-[#1E131B]/70 dark:text-[#DF9EC0]/70">
              {t("billing_after_beta")}
            </p>
          </div>

          <div className="flex flex-col items-start gap-4 md:items-end">
            <div ref={langRef} className="relative">
              <button
                type="button"
                onClick={() => setLangOpen((open) => !open)}
                aria-expanded={langOpen}
                aria-haspopup="listbox"
                aria-label={`${t("language")}: ${activeLocale.toUpperCase()}`}
                className={pillClass}
              >
                <GlobeIcon />
                <span aria-hidden="true">{activeLocale.toUpperCase()}</span>
                <ChevronDownIcon />
              </button>

              {langOpen && (
                <div
                  role="listbox"
                  aria-label={t("language")}
                  className="absolute bottom-full left-0 z-50 mb-2 max-h-80 w-44 origin-bottom overflow-auto rounded-xl border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] p-1 shadow-xl transition-all duration-200 md:left-auto md:right-0 dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720]"
                >
                  {LOCALE_ORDER.map((code) => {
                    const active = code === activeLocale;
                    return (
                      <button
                        key={code}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => chooseLocale(code)}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors duration-200 ${
                          active
                            ? "text-[#1E131B] dark:text-[#F6EFF4]"
                            : "text-[#1E131B] hover:bg-[#1E131B]/10 dark:text-[#F6EFF4] dark:hover:bg-[#171016]/10"
                        }`}
                      >
                        <span className="truncate">{LOCALE_LABELS[code]}</span>
                        {active && (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <nav
              aria-label={NAV_LABEL}
              className="flex flex-wrap gap-x-6 gap-y-2.5 text-sm md:justify-end md:pe-1"
            >
              <Link href="/docs" className={linkClass}>
                {t("docs")}
              </Link>
              <Link href="/docs#security" className={linkClass}>
                {t("security")}
              </Link>
              <Link href="/docs#privacy" className={linkClass}>
                {t("footer_privacy")}
              </Link>
              <Link href="/docs#terms" className={linkClass}>
                {t("footer_terms")}
              </Link>
              <a href={`mailto:${SUPPORT_EMAIL}`} className={linkClass}>
                {SUPPORT_EMAIL}
              </a>
            </nav>
          </div>
        </div>

        <p className="text-xs leading-5 text-[#1E131B]/80 dark:text-[#DF9EC0]/80">
          {PAYMENT_NOTE}
        </p>

        <p className="text-xs text-[#1E131B]/80 dark:text-[#DF9EC0]/80">
          2026{" "}
          <a
            href="https://github.com"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#1E131B] hover:underline dark:text-[#F6EFF4]"
          >
            Yomunseol
          </a>{" "}
          <span aria-hidden="true">•</span> {ALSO_BUILDING}{" "}
          <a
            href="https://caremunicate.online"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#1E131B] hover:underline dark:text-[#F6EFF4]"
          >
            Caremunicate
          </a>
        </p>
      </div>
    </footer>
  );
}
