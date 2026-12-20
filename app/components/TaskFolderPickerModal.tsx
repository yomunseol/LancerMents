"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { rawReason } from "@/app/components/FeedbackBanner";
import {
  loadTaskFolders,
  saveTaskToFolder,
  type TaskFolder,
} from "@/lib/task-folders";

const GENERAL = "__general__";

function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

// Centered mauve folder picker shown before saving an item to Tasks.
export default function TaskFolderPickerModal({
  workspaceId,
  title,
  dueDate,
  clientId,
  onClose,
  onSaved,
}: {
  workspaceId: string;
  title: string;
  dueDate?: string | null;
  clientId?: string | null;
  onClose: () => void;
  onSaved: (folderName: string) => void;
}) {
  const t = useTranslations();
  const [mounted, setMounted] = useState(false);
  const [folders, setFolders] = useState<TaskFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let active = true;
    setFolders([]);
    setLoading(true);
    setLoadError(null);
    loadTaskFolders(workspaceId)
      .then((rows) => {
        if (active) setFolders(rows);
      })
      .catch((error) => {
        if (active) setLoadError(rawReason(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !savingId) onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose, savingId]);

  if (!mounted) return null;

  async function choose(folder: TaskFolder | null) {
    if (savingId) return;
    const key = folder ? folder.id : GENERAL;
    setSavingId(key);
    setSaveError(null);
    try {
      await saveTaskToFolder({
        workspaceId,
        title,
        dueDate: dueDate ?? null,
        clientId: clientId ?? null,
        groupId: folder ? folder.id : null,
      });
      onSaved(folder ? folder.name : t("folder_no_folder"));
    } catch (error) {
      setSaveError(rawReason(error));
      setSavingId(null);
    }
  }

  const rowClass =
    "flex w-full items-center justify-between gap-2 rounded-lg border border-[#E2B4CC]/25 bg-[#F8F4F7] px-3 py-2.5 text-left text-sm font-medium text-[#151115] transition-colors duration-200 hover:border-[#E2B4CC]/60 hover:bg-[#E2B4CC]/10 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#261C26] dark:text-[#F8F2F6]";

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-4"
      onClick={() => {
        if (!savingId) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("folder_pick_title")}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[#E2B4CC]/30 bg-[#FFFFFF] p-6 shadow-2xl dark:bg-[#1E161E]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-[#151115] dark:text-[#F8F2F6]">
              {t("folder_pick_title")}
            </h2>
            <p className="mt-1 truncate text-xs text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100">
              {title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={savingId !== null}
            aria-label={t("close")}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#151115]/80 transition-colors duration-200 hover:bg-[#151115]/10 disabled:opacity-50 dark:text-[#C4B0BC] dark:opacity-100 dark:hover:bg-[#151115]/10"
          >
            <CloseIcon />
          </button>
        </div>

        {loadError && (
          <p className="mt-3 break-all font-mono text-[10px] text-red-600 dark:text-red-400">
            {loadError}
          </p>
        )}
        {saveError && (
          <p className="mt-3 break-all font-mono text-[10px] text-red-600 dark:text-red-400">
            {saveError}
          </p>
        )}

        <div className="mt-4 flex max-h-[50vh] flex-col gap-1.5 overflow-y-auto">
          <button
            type="button"
            onClick={() => void choose(null)}
            disabled={savingId !== null}
            className={rowClass}
          >
            <span className="min-w-0 truncate font-semibold">
              {t("folder_no_folder")}
            </span>
          </button>

          {loading ? (
            <div className="mt-1 space-y-1.5">
              <div className="h-10 animate-pulse rounded-lg bg-[#E2B4CC]/15" />
              <div className="h-10 animate-pulse rounded-lg bg-[#E2B4CC]/15" />
            </div>
          ) : folders.length === 0 ? (
            <p className="px-2 py-2 text-xs text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100">
              {t("folder_empty")}
            </p>
          ) : (
            folders.map((folder) => (
              <button
                key={folder.id}
                type="button"
                onClick={() => void choose(folder)}
                disabled={savingId !== null}
                className={rowClass}
              >
                <span className="min-w-0 truncate">{folder.name}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
