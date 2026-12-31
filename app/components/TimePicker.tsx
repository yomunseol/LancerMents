"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FOCUS_ROW, POPOVER } from "@/app/components/dashboardStyles";
import {
  computeFixedPopover,
  fixedPopoverStyle,
  type FixedPopoverPosition,
} from "@/app/components/popoverPosition";

// 24-hour slots in 30-minute steps, formatted SSR-safe with hour12: false.
const TIME_SLOTS = Array.from({ length: 48 }, (_, index) => {
  const hour = Math.floor(index / 2);
  const minute = index % 2 === 0 ? 0 : 30;
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(new Date(Date.UTC(2024, 0, 1, hour, minute)));
});

function ClockIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0 opacity-70"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 opacity-70 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

export default function TimePicker({
  id,
  value,
  onChange,
  placeholder,
  clearLabel,
  label,
  tooltip,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  clearLabel: string;
  label?: string;
  tooltip?: string;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<FixedPopoverPosition | null>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  function measure() {
    const trigger = triggerRef.current;
    if (!trigger) return;
    setPosition(computeFixedPopover(trigger, { matchWidth: true, minWidth: 120 }));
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

  useEffect(() => {
    if (!open) return;
    const selected = panelRef.current?.querySelector<HTMLButtonElement>(
      '[aria-selected="true"]',
    );
    if (selected) {
      selected.focus({ preventScroll: true });
      selected.scrollIntoView({ block: "center", inline: "nearest" });
    } else {
      panelRef.current
        ?.querySelector<HTMLButtonElement>('[role="option"]')
        ?.focus();
    }
  }, [open]);

  const selectedLabel = value || placeholder;
  const triggerClass =
    "lm-tooltip relative flex min-h-11 w-full items-center justify-between gap-2 rounded-md border border-hairline bg-surface px-3 py-2 text-left text-xs text-primary-text transition-colors duration-200 hover:border-accent sm:min-h-9 " +
    FOCUS_ROW;

  return (
    <div ref={wrapper} className="relative w-full">
      <button
        ref={triggerRef}
        id={id}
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
        aria-controls={listboxId}
        aria-label={`${label ?? placeholder}: ${selectedLabel}`}
        data-tooltip={tooltip}
        title={tooltip}
        className={triggerClass}
      >
        <span className="flex min-w-0 items-center gap-2">
          <ClockIcon />
          <span
            className={
              value
                ? "lm-numeric truncate font-mono tabular-nums"
                : "truncate text-muted-text"
            }
          >
            {selectedLabel}
          </span>
        </span>
        <Chevron open={open} />
      </button>

      {open &&
        position &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={panelRef}
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
            className={`fixed z-[70] overflow-y-auto ${POPOVER}`}
            style={fixedPopoverStyle(position)}
          >
            <ul id={listboxId} role="listbox" aria-label={label ?? placeholder}>
              <li>
                <button
                  type="button"
                  role="option"
                  aria-selected={!value}
                  onClick={(event) => {
                    event.stopPropagation();
                    setOpen(false);
                    onChange("");
                    triggerRef.current?.focus();
                  }}
                  className={`flex min-h-11 w-full items-center rounded-md px-3 py-2 text-left text-xs font-semibold text-accent-text transition-colors duration-200 hover:bg-accent-soft motion-reduce:transition-none sm:min-h-0 sm:py-1.5 ${FOCUS_ROW}`}
                >
                  {clearLabel}
                </button>
              </li>
              {TIME_SLOTS.map((slot) => {
                const active = slot === value;
                return (
                  <li key={slot}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={(event) => {
                        event.stopPropagation();
                        setOpen(false);
                        onChange(slot);
                        triggerRef.current?.focus();
                      }}
                      className={`lm-numeric flex min-h-11 w-full items-center justify-between rounded-md px-3 py-2 text-left font-mono text-xs tabular-nums transition-colors duration-200 hover:bg-accent-soft motion-reduce:transition-none sm:min-h-0 sm:py-1.5 ${FOCUS_ROW} ${
                        active
                          ? "bg-accent-soft font-semibold text-accent-text"
                          : "text-primary-text"
                      }`}
                    >
                      {slot}
                      {active && (
                        <svg
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                          className="shrink-0"
                        >
                          <path d="M5 12l4 4L19 6" />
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
