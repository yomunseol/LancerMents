"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { LOCALE_LABELS, LOCALE_ORDER } from "@/lib/i18n/vocab";
import { FOCUS_ROW, POPOVER } from "@/app/components/dashboardStyles";
import {
  computeFixedPopover,
  fixedPopoverStyle,
  type FixedPopoverPosition,
} from "@/app/components/popoverPosition";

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

// Globe pill + viewport-level popover used for every language control in the product.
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
  const [position, setPosition] = useState<FixedPopoverPosition | null>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  function measure() {
    const trigger = triggerRef.current;
    if (!trigger) return;
    setPosition(
      computeFixedPopover(trigger, {
        matchWidth: false,
        width: 208,
        align: "start",
        maxHeight: 288,
      }),
    );
  }

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (
        !wrapper.current?.contains(target) &&
        !panelRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    function onViewportChange() {
      measure();
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("scroll", onViewportChange, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("scroll", onViewportChange, true);
    };
  }, [open]);

  const itemClass =
    "flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm text-muted-text transition-colors duration-200 hover:bg-accent-soft hover:text-primary-text motion-reduce:transition-none sm:min-h-0 " +
    FOCUS_ROW;

  return (
    <div ref={wrapper} className="relative w-fit">
      <button
        ref={triggerRef}
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          if (open) {
            setOpen(false);
            return;
          }
          measure();
          setOpen(true);
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${t("language")}: ${LOCALE_LABELS[value] ?? value}`}
        disabled={disabled}
        className={`flex min-h-11 items-center justify-between gap-2 rounded-md border border-hairline bg-surface px-3.5 text-sm text-primary-text transition-colors duration-200 hover:border-accent disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-10 ${FOCUS_ROW}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="text-primary-text">
            <GlobeIcon />
          </span>
          <span className="truncate">{LOCALE_LABELS[value] ?? value}</span>
        </span>
        <Chevron />
      </button>

      {open &&
        position &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={panelRef}
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
            style={fixedPopoverStyle(position)}
            className={`fixed z-[70] overflow-y-auto ${POPOVER}`}
          >
            <ul role="listbox" aria-label={t("language")}>
              {LOCALE_ORDER.map((code) => {
                const selected = code === value;
                return (
                  <li key={code}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={(event) => {
                        event.stopPropagation();
                        setOpen(false);
                        if (!selected) onChange(code);
                        triggerRef.current?.focus();
                      }}
                      className={`${itemClass} ${selected ? "font-semibold text-primary-text" : ""}`}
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
          </div>,
          document.body,
        )}
    </div>
  );
}
