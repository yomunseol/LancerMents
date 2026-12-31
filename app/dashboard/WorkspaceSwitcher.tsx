"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { useWorkspace } from "./WorkspaceContext";
import WorkspaceCreateForm from "@/app/components/WorkspaceCreateForm";
import { FOCUS_ROW, POPOVER } from "@/app/components/dashboardStyles";
import {
  computeFixedPopover,
  fixedPopoverStyle,
  type FixedPopoverPosition,
} from "@/app/components/popoverPosition";

function Chevron({ open }: { open: boolean }) {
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
      className={`shrink-0 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="16"
      height="16"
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

export default function WorkspaceSwitcher() {
  const t = useTranslations();
  const { workspaces, activeWorkspace, switchWorkspace, ready } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const [creating, setCreating] = useState(false);
  const [position, setPosition] = useState<FixedPopoverPosition | null>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  function measure() {
    const trigger = triggerRef.current;
    if (!trigger) return;
    setPosition(
      computeFixedPopover(trigger, {
        matchWidth: true,
        minWidth: 220,
        maxHeight: 400,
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

  // Entrance: scale-95/opacity-0 -> scale-100/opacity-100 (200ms).
  useEffect(() => {
    if (!open) {
      setShown(false);
      setCreating(false);
      return;
    }
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, [open]);

  if (!ready) {
    return (
      <div className="h-12 w-full animate-pulse rounded-md bg-hairline" />
    );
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
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-md border border-hairline bg-surface px-4 py-3 text-sm font-semibold text-primary-text transition-colors duration-200 hover:border-accent motion-reduce:transition-none ${FOCUS_ROW}`}
      >
        <span className="truncate">{activeWorkspace?.name ?? "No workspace"}</span>
        <Chevron open={open} />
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
            className={`fixed z-[70] max-h-80 origin-top overflow-auto transition-all duration-200 motion-reduce:transition-none ${POPOVER} ${
              shown ? "scale-100 opacity-100" : "scale-95 opacity-0"
            }`}
          >
            <ul role="listbox" className="flex flex-col">
              {workspaces.length === 0 && (
                <li className="px-4 py-2.5 text-sm text-muted-text">{t("no_workspaces")}</li>
              )}
              {workspaces.map((workspace) => {
                const active = workspace.id === activeWorkspace?.id;
                return (
                  <li key={workspace.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={(event) => {
                        event.stopPropagation();
                        switchWorkspace(workspace.id);
                        setOpen(false);
                      }}
                      className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-4 py-2.5 text-left text-sm transition-colors duration-200 hover:bg-accent-soft motion-reduce:transition-none sm:min-h-0 ${
                        active
                          ? "font-semibold text-accent-text"
                          : "text-primary-text"
                      } ${FOCUS_ROW}`}
                    >
                      <span className="truncate">{workspace.name}</span>
                      {active && <CheckIcon />}
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="mt-1 border-t border-hairline pt-1">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setCreating((current) => !current);
                }}
                aria-expanded={creating}
                className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-4 py-2.5 text-left text-sm font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft motion-reduce:transition-none sm:min-h-0 ${FOCUS_ROW}`}
              >
                <span>{t("new_workspace")}</span>
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {creating && (
                <div className="px-2 pb-2 pt-1">
                  <WorkspaceCreateForm
                    compact
                    onCreated={() => {
                      setCreating(false);
                      setOpen(false);
                    }}
                  />
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
