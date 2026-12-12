"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import FolderIcon from "@/app/components/FolderIcon";
import { FOCUS_ROW, POPOVER } from "@/app/components/dashboardStyles";
import type { TaskGroup } from "@/app/components/useTaskGroups";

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

// Hand-built pill dropdown for picking the group of a task being added. The
// popover opens upward so it never clips off the bottom of the viewport.
export default function GroupSelect({
  groups,
  value,
  onChange,
  disabled,
}: {
  groups: TaskGroup[];
  value: string | null;
  onChange: (groupId: string | null) => void;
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

  const current = groups.find((group) => group.id === value) ?? null;
  const itemClass = `block w-full rounded-lg px-3 py-2 text-left text-sm text-[#1E131B]/80 transition-colors duration-200 hover:bg-[#1E131B]/10 hover:text-[#1E131B] dark:text-[#DF9EC0]/80 dark:hover:bg-[#171016]/10 dark:hover:text-[#F6EFF4]`;

  return (
    <div ref={wrapper} className="relative">
      <button
        type="button"
        onClick={() => setOpen((next) => !next)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t("groups.select")}
        disabled={disabled}
        className={`flex h-10 max-w-[11rem] items-center gap-1.5 rounded-lg border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] px-2.5 text-sm text-[#1E131B] transition-colors duration-200 hover:border-[#1E131B] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720] dark:text-[#F6EFF4] dark:hover:border-[#120D11] ${FOCUS_ROW}`}
      >
        <FolderIcon className="h-4 w-4 shrink-0 text-[#1E131B] dark:text-[#F6EFF4]" />
        <span className="truncate">{current?.name ?? t("groups.noGroup")}</span>
        <Chevron />
      </button>

      {open && (
        <ul role="listbox" className={`absolute bottom-full end-0 z-50 mb-2 w-48 ${POPOVER}`}>
          <li>
            <button
              type="button"
              role="option"
              aria-selected={value === null}
              onClick={() => {
                setOpen(false);
                onChange(null);
              }}
              className={`${itemClass} ${value === null ? "font-semibold text-[#1E131B] dark:text-[#F6EFF4]" : ""}`}
            >
              {t("groups.noGroup")}
            </button>
          </li>
          {groups.map((group) => (
            <li key={group.id}>
              <button
                type="button"
                role="option"
                aria-selected={group.id === value}
                onClick={() => {
                  setOpen(false);
                  onChange(group.id);
                }}
                className={`${itemClass} ${group.id === value ? "font-semibold text-[#1E131B] dark:text-[#F6EFF4]" : ""}`}
              >
                {group.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
