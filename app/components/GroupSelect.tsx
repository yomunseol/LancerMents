"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import FolderIcon from "@/app/components/FolderIcon";
import { FOCUS_ROW, POPOVER } from "@/app/components/dashboardStyles";
import {
  computeFixedPopover,
  fixedPopoverStyle,
  type FixedPopoverPosition,
} from "@/app/components/popoverPosition";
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

// Hand-built hairline dropdown for picking the group of a task being added.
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
        width: 192,
        align: "end",
        maxHeight: 260,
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

  const current = groups.find((group) => group.id === value) ?? null;
  const itemClass = `flex min-h-11 w-full items-center rounded-md px-3 py-2 text-left text-sm text-muted-text transition-colors duration-200 hover:bg-accent-soft hover:text-primary-text motion-reduce:transition-none sm:min-h-0 ${FOCUS_ROW}`;

  function choose(groupId: string | null) {
    setOpen(false);
    onChange(groupId);
    triggerRef.current?.focus();
  }

  return (
    <div ref={wrapper} className="relative">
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
        aria-label={t("groups.select")}
        disabled={disabled}
        className={`flex min-h-11 max-w-[11rem] items-center justify-between gap-1.5 rounded-md border border-hairline bg-surface px-2.5 text-sm text-primary-text transition-colors duration-200 hover:border-accent disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-10 ${FOCUS_ROW}`}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <FolderIcon className="h-4 w-4 shrink-0 text-accent-text" />
          <span className="truncate">{current?.name ?? t("groups.noGroup")}</span>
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
            <ul role="listbox" aria-label={t("groups.select")}>
              <li>
                <button
                  type="button"
                  role="option"
                  aria-selected={value === null}
                  onClick={(event) => {
                    event.stopPropagation();
                    choose(null);
                  }}
                  className={`${itemClass} ${value === null ? "font-semibold text-primary-text" : ""}`}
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
                    onClick={(event) => {
                      event.stopPropagation();
                      choose(group.id);
                    }}
                    className={`${itemClass} ${group.id === value ? "font-semibold text-primary-text" : ""}`}
                  >
                    {group.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>,
          document.body,
        )}
    </div>
  );
}
