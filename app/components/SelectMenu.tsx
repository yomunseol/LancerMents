"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { FOCUS_ROW, POPOVER } from "@/app/components/dashboardStyles";

export type SelectMenuOption = { value: string; label: string };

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
      className={`shrink-0 opacity-70 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function CheckIcon() {
  return (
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
      <path d="M5 12l4 4L19 6" />
    </svg>
  );
}

export default function SelectMenu({
  id,
  value,
  options,
  onChange,
  label,
  tooltip,
  disabled,
}: {
  id?: string;
  value: string;
  options: SelectMenuOption[];
  onChange: (value: string) => void;
  label: string;
  tooltip?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxId = useId();
  const focusOnOpen = useRef<"selected" | "first" | "last" | null>(null);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const buttons = Array.from(
      wrapper.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ??
        [],
    );
    if (buttons.length === 0) return;
    const requested = focusOnOpen.current;
    focusOnOpen.current = null;
    if (requested === "first") {
      buttons[0]?.focus();
      return;
    }
    if (requested === "last") {
      buttons[buttons.length - 1]?.focus();
      return;
    }
    const selectedIndex = buttons.findIndex(
      (button) => button.getAttribute("aria-selected") === "true",
    );
    buttons[selectedIndex >= 0 ? selectedIndex : 0]?.focus();
  }, [open]);

  function handleTriggerKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (
      event.key === "ArrowDown" ||
      event.key === "ArrowUp" ||
      event.key === "Home" ||
      event.key === "End"
    ) {
      event.preventDefault();
      focusOnOpen.current =
        event.key === "ArrowUp" || event.key === "End" ? "last" : "selected";
      setOpen(true);
    }
  }

  function handleWrapperKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (!open) return;
    if (event.key === "Tab") {
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    const buttons = Array.from(
      wrapper.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ??
        [],
    );
    if (buttons.length === 0) return;
    event.preventDefault();
    const currentIndex = buttons.indexOf(
      document.activeElement as HTMLButtonElement,
    );
    let nextIndex = currentIndex;
    if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = buttons.length - 1;
    else if (event.key === "ArrowDown")
      nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % buttons.length;
    else
      nextIndex =
        currentIndex < 0
          ? buttons.length - 1
          : (currentIndex - 1 + buttons.length) % buttons.length;
    buttons[nextIndex]?.focus();
  }

  const selected =
    options.find((option) => option.value === value) ?? options[0];

  return (
    <div
      ref={wrapper}
      onKeyDown={handleWrapperKeyDown}
      className="relative w-full"
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        onClick={() => setOpen((next) => !next)}
        onKeyDown={handleTriggerKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={`${label}: ${selected?.label ?? ""}`}
        data-tooltip={tooltip}
        data-tooltip-pos="bottom"
        disabled={disabled}
        className={`lm-tooltip relative flex w-full items-center justify-between gap-3 rounded-control border border-hairline bg-surface px-4 py-3 text-left text-sm text-primary-text transition-colors duration-200 hover:border-accent disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_ROW}`}
      >
        <span className="min-w-0 truncate">{selected?.label ?? ""}</span>
        <Chevron open={open} />
      </button>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={label}
          className={`absolute start-0 top-full z-50 mt-2 max-h-64 w-full overflow-y-auto ${POPOVER}`}
        >
          {options.map((option) => {
            const active = option.value === value;
            return (
              <li key={option.value || "empty"}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  tabIndex={-1}
                  onClick={() => {
                    setOpen(false);
                    onChange(option.value);
                    triggerRef.current?.focus();
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-control px-3 py-2 text-left text-sm transition-colors duration-200 hover:bg-accent-soft ${FOCUS_ROW} ${
                    active
                      ? "font-semibold text-accent"
                      : "text-muted-text hover:text-primary-text"
                  }`}
                >
                  <span className="min-w-0 truncate">{option.label}</span>
                  {active && <CheckIcon />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
