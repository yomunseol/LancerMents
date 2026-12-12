"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { LOCALE_LABELS, LOCALE_ORDER } from "@/lib/i18n/vocab";
import { FOCUS_ROW, POPOVER } from "@/app/components/dashboardStyles";

function GlobeIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
    </svg>
  );
}

function Chevron() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0 opacity-70"
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

// Globe pill + popover used for every language control in the product.
export default function LanguageSelect({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
}) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const itemClass =
    "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm text-[#1E131B]/80 transition-colors duration-200 hover:bg-[#1E131B]/10 hover:text-[#1E131B] dark:text-[#DF9EC0]/80 dark:hover:bg-[#171016]/10 dark:hover:text-[#F6EFF4]";

  return (
    <div ref={wrapper} className="relative w-fit">
      <button
        type="button"
        onClick={() => setOpen((next) => !next)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${t("language")}: ${LOCALE_LABELS[value] ?? value}`}
        disabled={disabled}
        className={`flex h-10 items-center gap-2 rounded-md border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] px-4 text-sm text-[#1E131B] transition-colors duration-200 hover:border-[#1E131B] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720] dark:text-[#F6EFF4] dark:hover:border-[#120D11] ${FOCUS_ROW}`}
      >
        <span className="text-[#1E131B] dark:text-[#F6EFF4]">
          <GlobeIcon />
        </span>
        <span className="truncate">{LOCALE_LABELS[value] ?? value}</span>
        <Chevron />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={t("language")}
          className={`absolute start-0 top-full z-50 mt-2 max-h-72 w-48 overflow-y-auto ${POPOVER}`}
        >
          {LOCALE_ORDER.map((code) => {
            const selected = code === value;
            return (
              <li key={code}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    setOpen(false);
                    if (!selected) onChange(code);
                  }}
                  className={`${itemClass} ${selected ? "font-semibold text-[#1E131B] dark:text-[#F6EFF4]" : ""}`}
                >
                  <span className="truncate">{LOCALE_LABELS[code]}</span>
                  {selected && (
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className="shrink-0"
                    >
                      <path d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
