"use client";

import { useEffect, useRef, useState } from "react";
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
  value,
  options,
  onChange,
  label,
  disabled,
}: {
  value: string;
  options: SelectMenuOption[];
  onChange: (value: string) => void;
  label: string;
  disabled?: boolean;
}) {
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

  const selected =
    options.find((option) => option.value === value) ?? options[0];

  return (
    <div ref={wrapper} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((next) => !next)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${selected?.label ?? ""}`}
        disabled={disabled}
        className={`flex w-full items-center justify-between gap-3 rounded-lg border border-[#E2D8E0] bg-[#FFFFFF] px-4 py-3 text-left text-sm text-[#151115] transition-colors duration-200 hover:border-[#151115] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#4A2E46] dark:bg-[#221C21] dark:text-[#F8F4F7] dark:hover:border-[#120D11] ${FOCUS_ROW}`}
      >
        <span className="min-w-0 truncate">{selected?.label ?? ""}</span>
        <Chevron open={open} />
      </button>

      {open && (
        <ul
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
                  onClick={() => {
                    setOpen(false);
                    onChange(option.value);
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors duration-200 hover:bg-[#151115]/10 dark:hover:bg-[#151115]/10 ${
                    active
                      ? "font-semibold text-[#151115] dark:text-[#F8F4F7]"
                      : "text-[#151115]/80 dark:text-white/75"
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
