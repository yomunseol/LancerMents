"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { FOCUS_ROW } from "@/app/components/dashboardStyles";
import {
  computeFixedPopover,
  fixedPopoverStyle,
  type FixedPopoverPosition,
} from "@/app/components/popoverPosition";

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
      className="shrink-0"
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
  defaultYear,
  minYear = 1900,
  maxYear,
}: {
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  onPick?: () => void;
  variant?: "field" | "pill";
  defaultYear?: number;
  minYear?: number;
  maxYear?: number;
}) {
  const t = useTranslations();
  const placeholderText = placeholder ?? t("select_date");
  const currentYear = new Date().getFullYear();
  const effectiveMaxYear = maxYear ?? currentYear + 10;
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"days" | "years">("days");
  const [position, setPosition] = useState<FixedPopoverPosition | null>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const selected = value ? value.slice(0, 10) : null;

  const initial = selected ?? todayIso();
  const [cursor, setCursor] = useState(() => {
    const [year, month] = initial.split("-").map(Number);
    return {
      year: selected ? year : (defaultYear ?? year),
      month: selected ? month - 1 : 0,
    };
  });
  const [yearPageStart, setYearPageStart] = useState(() => {
    const baseYear = selected
      ? Number(selected.slice(0, 4))
      : (defaultYear ?? currentYear);
    return Math.max(minYear, Math.floor(baseYear / 20) * 20);
  });

  useEffect(() => {
    if (selected) {
      const [year, month] = selected.split("-").map(Number);
      if (year && month) {
        setCursor({ year, month: month - 1 });
        setYearPageStart(Math.max(minYear, Math.floor(year / 20) * 20));
      }
    }
  }, [selected, minYear]);

  function measure() {
    const trigger = triggerRef.current;
    if (!trigger) return;
    setPosition(
      computeFixedPopover(trigger, {
        matchWidth: false,
        width: 288,
        maxHeight: 420,
        align: variant === "pill" ? "end" : "start",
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

  const yearGrid = useMemo(() => {
    const years: number[] = [];
    const end = Math.min(effectiveMaxYear, yearPageStart + 19);
    for (let y = yearPageStart; y <= end; y += 1) {
      years.push(y);
    }
    return years;
  }, [yearPageStart, effectiveMaxYear]);

  const today = todayIso();

  const triggerClass =
    variant === "pill"
      ? `inline-flex min-h-11 items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold tracking-widest transition-colors duration-200 motion-reduce:transition-none sm:min-h-0 ${
          selected
            ? "border-accent/40 text-accent-text hover:border-accent"
            : "border-hairline text-muted-text hover:border-accent hover:text-primary-text"
        } ${FOCUS_ROW}`
      : `flex min-h-11 w-full items-center justify-between gap-2 rounded-md border border-hairline bg-surface px-3 text-left text-sm text-primary-text transition-colors duration-200 hover:border-accent motion-reduce:transition-none sm:min-h-10 ${FOCUS_ROW}`;

  return (
    <div ref={wrapper} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          if (open) {
            setOpen(false);
            setView("days");
            return;
          }
          setView("days");
          setYearPageStart(Math.max(minYear, Math.floor(cursor.year / 20) * 20));
          measure();
          setOpen(true);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={triggerClass}
      >
        <span className="flex min-w-0 items-center gap-2">
          {variant === "field" && <CalendarIcon />}
          <span className={selected ? "" : "text-muted-text"}>
            {selected ? formatLabel(selected) : placeholderText}
          </span>
        </span>
        {variant === "field" && (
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
        )}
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
            className="lm-card fixed z-[70] origin-top overflow-y-auto rounded-md border border-hairline bg-surface p-4 transition-all duration-200 motion-reduce:transition-none"
          >
            {view === "years" ? (
              <>
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    disabled={yearPageStart <= minYear}
                    onClick={() =>
                      setYearPageStart((start) => Math.max(minYear, start - 20))
                    }
                    aria-label={t("prev_year")}
                    className={`flex h-11 w-11 items-center justify-center rounded-md text-mauve-ink transition-colors duration-200 hover:bg-mauve-accent-soft disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS_ROW}`}
                  >
                    <Chevron dir="left" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setView("days")}
                    className={`min-h-11 rounded-md px-3 text-sm font-semibold tabular-nums text-mauve-ink transition-colors duration-200 hover:bg-mauve-accent-soft ${FOCUS_ROW}`}
                  >
                    {yearPageStart} – {Math.min(effectiveMaxYear, yearPageStart + 19)}
                  </button>
                  <button
                    type="button"
                    disabled={yearPageStart + 20 > effectiveMaxYear}
                    onClick={() =>
                      setYearPageStart((start) =>
                        Math.min(Math.max(minYear, effectiveMaxYear - 19), start + 20),
                      )
                    }
                    aria-label={t("next_year")}
                    className={`flex h-11 w-11 items-center justify-center rounded-md text-mauve-ink transition-colors duration-200 hover:bg-mauve-accent-soft disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS_ROW}`}
                  >
                    <Chevron dir="right" />
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-4 gap-1.5">
                  {yearGrid.map((year) => {
                    const isCurrent = year === cursor.year;
                    return (
                      <button
                        key={year}
                        type="button"
                        onClick={() => {
                          setCursor((current) => ({ ...current, year }));
                          setView("days");
                        }}
                        className={`flex min-h-11 items-center justify-center rounded-md text-sm tabular-nums transition-colors duration-200 motion-reduce:transition-none ${
                          isCurrent
                            ? "bg-mauve-accent font-semibold text-mauve-accent-fg"
                            : "text-mauve-ink hover:bg-mauve-accent-soft"
                        } ${FOCUS_ROW}`}
                      >
                        {year}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() =>
                      setCursor((current) =>
                        current.month === 0
                          ? { year: Math.max(minYear, current.year - 1), month: 11 }
                          : { ...current, month: current.month - 1 },
                      )
                    }
                    aria-label={t("prev_month")}
                    className={`flex h-11 w-11 items-center justify-center rounded-md text-mauve-ink transition-colors duration-200 hover:bg-mauve-accent-soft sm:h-9 sm:w-9 ${FOCUS_ROW}`}
                  >
                    <Chevron dir="left" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setYearPageStart(
                        Math.max(minYear, Math.floor(cursor.year / 20) * 20),
                      );
                      setView("years");
                    }}
                    className={`min-h-11 rounded-md px-3 text-sm font-semibold text-mauve-ink transition-colors duration-200 hover:bg-mauve-accent-soft sm:min-h-9 ${FOCUS_ROW}`}
                  >
                    {MONTHS[cursor.month]} {cursor.year}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCursor((current) =>
                        current.month === 11
                          ? { year: Math.min(effectiveMaxYear, current.year + 1), month: 0 }
                          : { ...current, month: current.month + 1 },
                      )
                    }
                    aria-label={t("next_month")}
                    className={`flex h-11 w-11 items-center justify-center rounded-md text-mauve-ink transition-colors duration-200 hover:bg-mauve-accent-soft sm:h-9 sm:w-9 ${FOCUS_ROW}`}
                  >
                    <Chevron dir="right" />
                  </button>
                </div>

                <div className="mt-2 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setCursor((current) => ({
                        ...current,
                        year: Math.max(minYear, current.year - 1),
                      }))
                    }
                    aria-label={t("prev_year")}
                    className={`flex min-h-11 items-center justify-center rounded-md px-3 text-xs text-mauve-muted transition-colors duration-200 hover:bg-mauve-accent-soft hover:text-mauve-ink sm:min-h-8 ${FOCUS_ROW}`}
                  >
                    <span aria-hidden="true">«</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCursor((current) => ({
                        ...current,
                        year: Math.min(effectiveMaxYear, current.year + 1),
                      }))
                    }
                    aria-label={t("next_year")}
                    className={`flex min-h-11 items-center justify-center rounded-md px-3 text-xs text-mauve-muted transition-colors duration-200 hover:bg-mauve-accent-soft hover:text-mauve-ink sm:min-h-8 ${FOCUS_ROW}`}
                  >
                    <span aria-hidden="true">»</span>
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-7 gap-1">
                  {WEEKDAYS.map((day, index) => (
                    <span
                      key={`${day}-${index}`}
                      className="flex h-8 items-center justify-center text-xs text-mauve-muted"
                    >
                      {day}
                    </span>
                  ))}
                  {grid.map((cell, index) => {
                    if (!cell) return <span key={`empty-${index}`} className="h-11 w-11 sm:h-9 sm:w-9" />;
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
                        className={`flex h-11 w-11 items-center justify-center rounded-md text-sm tabular-nums transition-colors duration-200 motion-reduce:transition-none sm:h-9 sm:w-9 ${
                          isSelected
                            ? "bg-mauve-accent font-semibold text-mauve-accent-fg"
                            : "text-mauve-ink hover:bg-mauve-accent-soft"
                        } ${isToday && !isSelected ? "ring-1 ring-mauve-accent" : ""} ${FOCUS_ROW}`}
                      >
                        {Number(cell.slice(8, 10))}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            <div className="mt-3 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  onChange(null);
                  setOpen(false);
                  onPick?.();
                }}
                className={`min-h-11 rounded-md px-3 py-1.5 text-sm font-medium text-muted-text transition-colors duration-200 hover:bg-accent-soft hover:text-primary-text sm:min-h-0 ${FOCUS_ROW}`}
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
                className={`min-h-11 rounded-md px-3 py-1.5 text-sm font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft sm:min-h-0 ${FOCUS_ROW}`}
              >
                {t("today")}
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
