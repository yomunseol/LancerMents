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

export default function TaskGroupMenu({
  groups,
  currentGroupId,
  onMove,
}: {
  groups: TaskGroup[];
  currentGroupId: string | null;
  onMove: (groupId: string | null) => void;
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

  function choose(groupId: string | null) {
    setOpen(false);
    if (groupId !== currentGroupId) onMove(groupId);
    triggerRef.current?.focus();
  }

  const itemClass = `flex min-h-11 w-full items-center rounded-md px-3 py-2 text-left text-sm text-muted-text transition-colors duration-200 hover:bg-accent-soft hover:text-primary-text motion-reduce:transition-none sm:min-h-0 ${FOCUS_ROW}`;

  return (
    <div className="relative" ref={wrapper}>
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
        aria-label={t("groups.move")}
        title={t("groups.move")}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`flex h-11 w-11 items-center justify-center rounded-md text-muted-text transition-colors duration-200 hover:bg-accent-soft hover:text-primary-text motion-reduce:transition-none sm:h-7 sm:w-7 ${FOCUS_ROW}`}
      >
        <FolderIcon />
      </button>

      {open &&
        position &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={panelRef}
            role="menu"
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
            style={fixedPopoverStyle(position)}
            className={`fixed z-[70] overflow-y-auto ${POPOVER}`}
          >
            <button
              type="button"
              role="menuitem"
              onClick={(event) => {
                event.stopPropagation();
                choose(null);
              }}
              className={`${itemClass} ${currentGroupId === null ? "font-semibold text-primary-text" : ""}`}
            >
              {t("groups.noGroup")}
            </button>
            {groups.map((group) => (
              <button
                key={group.id}
                type="button"
                role="menuitem"
                onClick={(event) => {
                  event.stopPropagation();
                  choose(group.id);
                }}
                className={`${itemClass} ${currentGroupId === group.id ? "font-semibold text-primary-text" : ""}`}
              >
                {group.name}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
