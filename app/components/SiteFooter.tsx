"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { saveProfile } from "@/lib/profile";
import { LOCALE_LABELS, LOCALE_ORDER } from "@/lib/i18n/vocab";
import SmartLink from "./SmartLink";

const NAV_LABEL = "Help, policies, and contact";
const SUPPORT_EMAIL = "support@lancerments.online";
const BUILDER_LINK_CLASS =
  "rounded-control font-medium text-accent underline-offset-4 transition-colors duration-200 hover:text-accent-hover hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

function renderBuilderNote(text: string) {
  const yomunseol = "Yomunseol";
  const caremunicate = "Caremunicate";
  const yIndex = text.indexOf(yomunseol);
  const cIndex = text.indexOf(caremunicate);
  if (yIndex < 0 || cIndex < 0 || cIndex < yIndex) return text;

  return (
    <>
      {text.slice(0, yIndex)}
      <SmartLink
        href="https://www.github.com/yomunseol"
        className={BUILDER_LINK_CLASS}
      >
        {yomunseol}
      </SmartLink>
      {text.slice(yIndex + yomunseol.length, cIndex)}
      <SmartLink
        href="https://www.caremunicate.online"
        className={BUILDER_LINK_CLASS}
      >
        {caremunicate}
      </SmartLink>
      {text.slice(cIndex + caremunicate.length)}
    </>
  );
}

const pillClass =
  "flex h-9 items-center gap-2 rounded-full bg-surface-raised px-3 text-xs font-medium text-primary-text transition-colors duration-150 hover:bg-accent-soft hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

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
  const isDesktop = process.env.NEXT_PUBLIC_APP_TARGET === "desktop";
  const pathname = usePathname();
  const isDocsRoute =
    pathname === "/docs" || pathname.startsWith("/docs/");
  const activeLocale = useLocale();
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);
  const linkClass =
    "rounded-control text-primary-text underline-offset-4 transition-colors duration-200 hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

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

  if (isDesktop && !isDocsRoute) return null;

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
    <footer className="border-t border-hairline bg-canvas py-12">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 md:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <p className="text-sm font-semibold tracking-tight text-primary-text">
              LancerMents
            </p>
            <p className="mt-2 text-xs leading-5 text-muted-text">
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
                  className="lm-card absolute bottom-full left-0 z-50 mb-2 max-h-80 w-44 origin-bottom overflow-auto border border-hairline bg-surface p-1 transition-all duration-200 md:left-auto md:right-0"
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
                        className={`flex w-full items-center justify-between rounded-control px-3 py-2 text-left text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                          active
                            ? "bg-accent-soft text-accent"
                            : "text-primary-text hover:bg-accent-soft"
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
              <Link href="/docs/releases-verification/releases" className={linkClass}>
                {t("docs_cat_downloads")}
              </Link>
              <Link href="/trust" className={linkClass}>
                {t("footer_trust")}
              </Link>
              <Link href="/credits" className={linkClass}>
                {t("credits_title")}
              </Link>
              <a href={`mailto:${SUPPORT_EMAIL}`} className={linkClass}>
                {SUPPORT_EMAIL}
              </a>
            </nav>
          </div>
        </div>

        <div className="flex">
          <SmartLink
            href="https://www.zerogpt.com"
            className="lm-zerogpt-badge lm-zerogpt-badge--mauve lm-zerogpt-badge--light"
          >
            <span className="lm-zerogpt-icon-wrap" aria-hidden="true">
              <img
                src="https://www.zerogpt.com/favicon.png"
                alt=""
                width={16}
                height={16}
                loading="lazy"
              />
            </span>
            <span>{t("zerogpt_badge")}</span>
          </SmartLink>
        </div>

        <p className="text-xs leading-5 text-muted-text">
          {t("footer_payment_note")}
        </p>

        <p className="text-xs leading-5 text-muted-text">
          {renderBuilderNote(t("footer_builder_note"))}
        </p>
      </div>
    </footer>
  );
}
