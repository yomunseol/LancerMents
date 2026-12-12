"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import FolderIcon from "@/app/components/FolderIcon";
import { FOCUS_ROW, POPOVER } from "@/app/components/dashboardStyles";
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
  const [up, setUp] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);

  function toggle() {
    const rect = wrapper.current?.getBoundingClientRect();
    // Open upward when the row sits low in the viewport so the menu is not clipped.
    setUp(!!rect && window.innerHeight - rect.bottom < 220);
    setOpen((value) => !value);
  }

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

  function choose(groupId: string | null) {
    setOpen(false);
    if (groupId !== currentGroupId) onMove(groupId);
  }

  const itemClass =
    "block w-full rounded-lg px-3 py-2 text-left text-sm text-[#1E131B]/80 transition-colors duration-200 hover:bg-[#1E131B]/10 hover:text-[#1E131B] dark:text-[#DF9EC0]/80 dark:hover:bg-[#171016]/10 dark:hover:text-[#F6EFF4]";

  return (
    <div className="relative" ref={wrapper}>
      <button
        type="button"
        onClick={toggle}
        aria-label={t("groups.move")}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`flex h-7 w-7 items-center justify-center rounded-md text-[#1E131B]/80 transition-colors duration-200 hover:bg-[#1E131B]/10 hover:text-[#1E131B] dark:text-[#DF9EC0]/80 dark:hover:bg-[#171016]/10 dark:hover:text-[#F6EFF4] ${FOCUS_ROW}`}
      >
        <FolderIcon />
      </button>

      {open && (
        <div
          role="menu"
          className={`absolute end-0 z-50 w-48 ${POPOVER} ${
            up ? "bottom-full mb-2" : "top-full mt-2"
          }`}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => choose(null)}
            className={`${itemClass} ${currentGroupId === null ? "font-semibold" : ""}`}
          >
            {t("groups.noGroup")}
          </button>
          {groups.map((group) => (
            <button
              key={group.id}
              type="button"
              role="menuitem"
              onClick={() => choose(group.id)}
              className={`${itemClass} ${currentGroupId === group.id ? "font-semibold" : ""}`}
            >
              {group.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
