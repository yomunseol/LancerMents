"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { FOCUS_ROW, POPOVER } from "@/app/components/dashboardStyles";
import {
  computeFixedPopover,
  fixedPopoverStyle,
  type FixedPopoverPosition,
} from "@/app/components/popoverPosition";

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
      className={`shrink-0 opacity-70 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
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
  size = "md",
  triggerRef: externalTriggerRef,
}: {
  id?: string;
  value: string;
  options: SelectMenuOption[];
  onChange: (value: string) => void;
  label: string;
  tooltip?: string;
  disabled?: boolean;
  size?: "md" | "sm";
  triggerRef?: { current: HTMLButtonElement | null };
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<FixedPopoverPosition | null>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();
  const focusOnOpen = useRef<"selected" | "first" | "last" | null>(null);

  function measure() {
    const trigger = triggerRef.current;
    if (!trigger) return;
    setPosition(computeFixedPopover(trigger, { matchWidth: true, minWidth: 160 }));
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
    const panel = panelRef.current;
    if (!panel) return;
    const buttons = Array.from(
      panel.querySelectorAll<HTMLButtonElement>('[role="option"]'),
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

  function toggleOpen() {
    if (disabled) return;
    if (open) {
      setOpen(false);
      return;
    }
    measure();
    setOpen(true);
  }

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
      measure();
      setOpen(true);
    }
  }

  function handleListKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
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
      panelRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [],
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

  const triggerSize =
    size === "sm"
      ? "min-h-11 gap-2 rounded-md px-3 py-2 text-xs sm:min-h-9"
      : "gap-3 rounded-md px-4 py-3 text-sm";
  const optionSize =
    size === "sm"
      ? "min-h-11 gap-2 px-2.5 py-2 text-xs sm:min-h-0 sm:py-1.5"
      : "min-h-11 gap-3 px-3 py-2 text-sm sm:min-h-0";

  return (
    <div ref={wrapper} className="relative w-full">
      <button
        ref={(node) => {
          triggerRef.current = node;
          if (externalTriggerRef) externalTriggerRef.current = node;
        }}
        id={id}
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          toggleOpen();
        }}
        onKeyDown={handleTriggerKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={`${label}: ${selected?.label ?? ""}`}
        data-tooltip={tooltip}
        title={tooltip}
        data-tooltip-pos="bottom"
        disabled={disabled}
        className={`lm-tooltip relative flex w-full items-center justify-between border border-hairline bg-surface text-left text-primary-text transition-colors duration-200 hover:border-accent disabled:cursor-not-allowed disabled:opacity-50 ${triggerSize} ${FOCUS_ROW}`}
      >
        <span className="min-w-0 truncate">{selected?.label ?? ""}</span>
        <Chevron open={open} />
      </button>

      {open &&
        position &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={panelRef}
            onKeyDown={handleListKeyDown}
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
            className={`fixed z-[70] overflow-y-auto ${POPOVER}`}
            style={fixedPopoverStyle(position)}
          >
            <ul
              id={listboxId}
              role="listbox"
              aria-label={label}
              className="w-full"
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
                      onClick={(event) => {
                        event.stopPropagation();
                        setOpen(false);
                        onChange(option.value);
                        triggerRef.current?.focus();
                      }}
                      className={`flex w-full items-center justify-between rounded-md text-left transition-colors duration-200 hover:bg-accent-soft motion-reduce:transition-none ${FOCUS_ROW} ${optionSize} ${
                        active
                          ? "font-semibold text-accent-text"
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
          </div>,
          document.body,
        )}
    </div>
  );
}
