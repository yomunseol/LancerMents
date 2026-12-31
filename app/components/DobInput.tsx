"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";

const SEGMENT_CLASS =
  "min-h-11 w-full rounded-control border border-mauve-hairline bg-mauve-surface px-3 py-2 text-center text-base font-medium tabular-nums text-mauve-ink placeholder:text-mauve-muted transition-colors duration-200 focus:border-burgundy-mauve focus:outline-none focus:ring-2 focus:ring-burgundy-mauve";

function digitsOnly(raw: string, maxLen: number): string {
  return raw.replace(/\D/g, "").slice(0, maxLen);
}

function splitIso(value: string | null): { y: string; m: string; d: string } {
  if (!value) return { y: "", m: "", d: "" };
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) return { y: "", m: "", d: "" };
  return { y: match[1], m: match[2], d: match[3] };
}

/**
 * Low-tap, accessible date-of-birth entry:
 * - Segmented numeric inputs (YYYY / MM / DD) with auto-advance for fast typing.
 * - No native <input type="date"> or <select>.
 */
export default function DobInput({
  value,
  onChange,
  placeholder,
  hasError = false,
}: {
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  hasError?: boolean;
}) {
  const t = useTranslations();
  const labelBase = placeholder ?? t("date_of_birth");
  const initial = splitIso(value);
  const [year, setYear] = useState(initial.y);
  const [month, setMonth] = useState(initial.m);
  const [day, setDay] = useState(initial.d);

  const yearRef = useRef<HTMLInputElement>(null);
  const monthRef = useRef<HTMLInputElement>(null);
  const dayRef = useRef<HTMLInputElement>(null);

  function emit(nextYear: string, nextMonth: string, nextDay: string) {
    if (!nextYear && !nextMonth && !nextDay) {
      onChange(null);
      return;
    }
    if (nextYear.length === 4 && nextMonth.length >= 1 && nextDay.length >= 1) {
      const mPadded = nextMonth.padStart(2, "0");
      const dPadded = nextDay.padStart(2, "0");
      onChange(`${nextYear}-${mPadded}-${dPadded}`);
      return;
    }
    onChange(null);
  }

  return (
    <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-2">
        <input
          ref={yearRef}
          type="text"
          inputMode="numeric"
          autoComplete="bday-year"
          placeholder={"YYYY"}
          aria-label={`${labelBase} YYYY`}
          aria-invalid={hasError || undefined}
          maxLength={4}
          value={year}
          onChange={(event) => {
            const next = digitsOnly(event.target.value, 4);
            setYear(next);
            emit(next, month, day);
            if (next.length === 4) {
              monthRef.current?.focus();
            }
          }}
          className={SEGMENT_CLASS}
        />
        <input
          ref={monthRef}
          type="text"
          inputMode="numeric"
          autoComplete="bday-month"
          placeholder={"MM"}
          aria-label={`${labelBase} MM`}
          aria-invalid={hasError || undefined}
          maxLength={2}
          value={month}
          onChange={(event) => {
            const next = digitsOnly(event.target.value, 2);
            setMonth(next);
            emit(year, next, day);
            if (next.length === 2) {
              dayRef.current?.focus();
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Backspace" && month.length === 0) {
              yearRef.current?.focus();
            }
          }}
          className={SEGMENT_CLASS}
        />
        <input
          ref={dayRef}
          type="text"
          inputMode="numeric"
          autoComplete="bday-day"
          placeholder={"DD"}
          aria-label={`${labelBase} DD`}
          aria-invalid={hasError || undefined}
          maxLength={2}
          value={day}
          onChange={(event) => {
            const next = digitsOnly(event.target.value, 2);
            setDay(next);
            emit(year, month, next);
          }}
          onKeyDown={(event) => {
            if (event.key === "Backspace" && day.length === 0) {
              monthRef.current?.focus();
            }
          }}
          className={SEGMENT_CLASS}
        />
    </div>
  );
}
