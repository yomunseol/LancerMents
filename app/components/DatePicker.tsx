"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function toIso(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function todayIso(): string {
  const now = new Date();
  return toIso(now.getFullYear(), now.getMonth(), now.getDate());
}

function formatLabel(value: string): string {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function CalendarIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      aria-hidden="true"
      className="shrink-0 opacity-70"
    >
      <rect x="4" y="6" width="16" height="15" rx="2" />
      <path d="M4 10h16M9 3v4M15 3v4" />
    </svg>
  );
}

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={dir === "left" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
    </svg>
  );
}

export default function DatePicker({
  value,
  onChange,
  placeholder,
  onPick,
  variant = "field",
}: {
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  onPick?: () => void;
  variant?: "field" | "pill";
}) {
  const t = useTranslations();
  const placeholderText = placeholder ?? t("select_date");
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const selected = value ? value.slice(0, 10) : null;

  const initial = selected ?? todayIso();
  const [cursor, setCursor] = useState(() => {
    const [year, month] = initial.split("-").map(Number);
    return { year, month: month - 1 };
  });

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

  const grid = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1);
    const start = first.getDay();
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < start; i += 1) cells.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push(toIso(cursor.year, cursor.month, day));
    }
    return cells;
  }, [cursor]);

  const today = todayIso();

  const triggerClass =
    variant === "pill"
      ? `inline-flex items-center rounded-md border px-2.5 py-1 text-[11px] font-semibold tracking-widest transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#1E131B]/30 dark:focus:ring-[#120D11]/30 ${
          selected
            ? "border-[#1E131B]/40 text-[#1E131B] hover:border-[#1E131B] dark:border-[#DF9EC0]/40 dark:text-[#F6EFF4] dark:hover:border-[#120D11]"
            : "border-[rgba(138,67,104,0.28)] text-[#1E131B]/80 hover:border-[#1E131B] dark:border-[rgba(223,158,192,0.24)] dark:text-[#DF9EC0]/80 dark:hover:border-[#120D11]"
        }`
      : "flex h-10 w-full items-center gap-2 rounded-lg border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] px-3 text-left text-sm text-[#1E131B] transition-colors duration-200 hover:border-[#1E131B] focus:outline-none focus:ring-2 focus:ring-[#1E131B] dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720] dark:text-[#F6EFF4] dark:hover:border-[#120D11] dark:focus:ring-[#120D11]";

  return (
    <div ref={wrapper} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className={triggerClass}
      >
        {variant === "field" && <CalendarIcon />}
        <span className={selected ? "" : "opacity-60"}>
          {selected ? formatLabel(selected) : placeholderText}
        </span>
      </button>

      {open && (
        <div
          className={`absolute z-50 mt-2 w-72 origin-top rounded-2xl border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] p-4 shadow-2xl transition-all duration-200 dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720] ${
            variant === "pill" ? "end-0" : "start-0"
          }`}
        >
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() =>
                setCursor((current) =>
                  current.month === 0
                    ? { year: current.year - 1, month: 11 }
                    : { ...current, month: current.month - 1 },
                )
              }
              aria-label={t("prev_month")}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#1E131B] transition-colors duration-200 hover:bg-[#1E131B]/10 dark:text-[#F6EFF4] dark:hover:bg-[#171016]/10"
            >
              <Chevron dir="left" />
            </button>
            <span className="text-sm font-semibold text-[#1E131B] dark:text-[#F6EFF4]">
              {MONTHS[cursor.month]} {cursor.year}
            </span>
            <button
              type="button"
              onClick={() =>
                setCursor((current) =>
                  current.month === 11
                    ? { year: current.year + 1, month: 0 }
                    : { ...current, month: current.month + 1 },
                )
              }
              aria-label={t("next_month")}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#1E131B] transition-colors duration-200 hover:bg-[#1E131B]/10 dark:text-[#F6EFF4] dark:hover:bg-[#171016]/10"
            >
              <Chevron dir="right" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-7 gap-1">
            {WEEKDAYS.map((day, index) => (
              <span
                key={`${day}-${index}`}
                className="flex h-8 items-center justify-center text-xs opacity-60"
              >
                {day}
              </span>
            ))}
            {grid.map((cell, index) => {
              if (!cell) return <span key={`empty-${index}`} className="h-9 w-9" />;
              const isSelected = cell === selected;
              const isToday = cell === today;
              return (
                <button
                  key={cell}
                  type="button"
                  onClick={() => {
                    onChange(cell);
                    setOpen(false);
                    onPick?.();
                  }}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg text-sm transition-colors duration-200 ${
                    isSelected
                      ? "bg-[#DF9EC0] font-semibold text-[#120D11] dark:bg-[#DF9EC0] dark:text-[#120D11]"
                      : "text-[#1E131B] hover:bg-[#1E131B]/10 dark:text-[#F6EFF4] dark:hover:bg-[#171016]/10"
                  } ${isToday && !isSelected ? "ring-1 ring-[#1E131B] dark:ring-[#DF9EC0]" : ""}`}
                >
                  {Number(cell.slice(8, 10))}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                onChange(null);
                setOpen(false);
                onPick?.();
              }}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-[#1E131B]/70 transition-colors duration-200 hover:bg-[#1E131B]/10 dark:text-[#DF9EC0]/70 dark:hover:bg-[#171016]/10"
            >
              {t("clear")}
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(today);
                setOpen(false);
                onPick?.();
              }}
              className="rounded-lg px-3 py-1.5 text-sm font-semibold text-[#1E131B] transition-colors duration-200 hover:bg-[#1E131B]/10 dark:text-[#F6EFF4] dark:hover:bg-[#171016]/10"
            >
              {t("today")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
