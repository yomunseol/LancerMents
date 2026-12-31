"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatCurrency, formatDate } from "@/lib/format";
import { rawReason } from "@/app/components/FeedbackBanner";
import SharedInvoiceModal from "@/app/components/SharedInvoiceModal";
import TaskFolderPickerModal from "@/app/components/TaskFolderPickerModal";
import {
  parseInvoiceLines,
  saveNoteFromAttachment,
  type CollabAttachment,
} from "@/lib/collab";

function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12l4 4L19 6" />
    </svg>
  );
}

function CircleIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="7" />
    </svg>
  );
}

const KICKER = "text-[10px] font-semibold uppercase tracking-wider text-accent-text";
const MUTED = "text-[11px] leading-5 text-muted-text";
const ACTION =
  "mt-2 inline-flex w-fit items-center gap-1 rounded-control bg-accent px-2.5 py-1 text-[11px] font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50";
const ACTION_OUTLINE =
  "mt-2 inline-flex w-fit items-center gap-1 rounded-control px-2.5 py-1 text-[11px] font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-50";

function invoiceStatusKey(
  status: string | null,
): "status_draft" | "status_sent" | "status_paid" | "status_overdue" {
  if (status === "sent" || status === "paid" || status === "overdue") {
    return `status_${status}` as const;
  }
  return "status_draft";
}

function statusClass(status: string | null): string {
  if (status === "paid") return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400";
  if (status === "overdue") return "bg-red-500/15 text-red-700 dark:text-red-400";
  return "bg-accent-soft text-accent-text";
}

export default function CollabAttachmentCard({
  attachment,
  received,
  workspaceId,
  clientId,
  onToast,
}: {
  attachment: CollabAttachment;
  received: boolean;
  workspaceId: string;
  clientId?: string | null;
  onToast: (message: string) => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const [busy, setBusy] = useState<"invoice" | "note" | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [folderTask, setFolderTask] = useState<{
    title: string;
    dueDate: string | null;
    clientId: string | null;
  } | null>(null);

  const card =
    "mt-1.5 w-full min-w-[13rem] rounded-card border border-hairline bg-canvas p-3 text-left";

  async function runAction(
    kind: "invoice" | "note",
    action: () => Promise<void>,
    successMessage: string,
  ) {
    if (busy) return;
    setBusy(kind);
    try {
      await action();
      onToast(successMessage);
    } catch (error) {
      onToast(`${t("err_save")} · ${rawReason(error)}`);
    } finally {
      setBusy(null);
    }
  }

  const folderModal = folderTask ? (
    <TaskFolderPickerModal
      workspaceId={workspaceId}
      title={folderTask.title}
      dueDate={folderTask.dueDate}
      clientId={folderTask.clientId ?? clientId ?? null}
      onClose={() => setFolderTask(null)}
      onSaved={(folderName) => {
        onToast(
          t("saved_to_folder", {
            title: folderTask.title,
            folder: folderName,
          }),
        );
        setFolderTask(null);
      }}
    />
  ) : null;

  if (attachment.type === "invoice_link") {
    const lines = parseInvoiceLines(attachment.line_items);
    const summary = lines
      .map((line) => line.label)
      .filter(Boolean)
      .join(", ");
    return (
      <div className={card}>
        <div className="flex items-center justify-between gap-2">
          <p className={`${KICKER} truncate`}>
            {t("invoice_link")} · {attachment.number ?? "—"}
          </p>
          {attachment.status && (
            <span
              className={`shrink-0 rounded-control px-1.5 py-0.5 text-[10px] font-semibold ${statusClass(attachment.status)}`}
            >
              {t(invoiceStatusKey(attachment.status))}
            </span>
          )}
        </div>
        {summary && (
          <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-muted-text">
            {summary}
          </p>
        )}
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <span className="font-mono text-sm font-bold tabular-nums text-primary-text">
            {formatCurrency(attachment.amount, locale)}
          </span>
          <a
            href={`/i/${attachment.token}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-semibold text-accent-text underline-offset-4 transition-colors duration-200 hover:text-accent-hover hover:underline"
          >
            {t("att_view_pdf")} →
          </a>
        </div>
      </div>
    );
  }

  if (attachment.type === "invoice") {
    const lines = parseInvoiceLines(attachment.line_items);
    const summary = lines
      .map((line) => line.label)
      .filter(Boolean)
      .join(", ");
    return (
      <div className={card}>
        <div className="flex items-center justify-between gap-2">
          <p className={`${KICKER} truncate`}>
            {t("invoice")} · {attachment.number ?? "—"}
          </p>
          <span
            className={`shrink-0 rounded-control px-1.5 py-0.5 text-[10px] font-semibold ${statusClass(attachment.status)}`}
          >
            {t(invoiceStatusKey(attachment.status))}
          </span>
        </div>
        {summary && (
          <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-muted-text">
            {summary}
          </p>
        )}
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <span className="font-mono text-sm font-bold tabular-nums text-primary-text">
            {formatCurrency(attachment.amount, locale)}
          </span>
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="text-[11px] font-semibold text-accent-text underline-offset-4 transition-colors duration-200 hover:text-accent-hover hover:underline"
          >
            {t("att_view_pdf")} →
          </button>
        </div>
        {previewOpen && (
          <SharedInvoiceModal
            attachment={attachment}
            onClose={() => setPreviewOpen(false)}
          />
        )}
      </div>
    );
  }

  if (attachment.type === "task") {
    return (
      <>
        <div className={card}>
          <p className={KICKER}>{t("att_task")}</p>
          <p className="mt-1 text-xs font-semibold text-primary-text">
            {attachment.title || "—"}
          </p>
          <div className={`mt-1 flex flex-wrap items-center gap-2 ${MUTED}`}>
            {attachment.due_date && (
              <span className="font-mono tabular-nums">
                {formatDate(attachment.due_date, locale)}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              {attachment.completed ? (
                <span className="text-emerald-700 dark:text-emerald-400">
                  <CheckIcon />
                </span>
              ) : (
                <CircleIcon />
              )}
              {attachment.completed ? t("completed") : t("att_open")}
            </span>
          </div>
          {received && (
            <button
              type="button"
              onClick={() =>
                setFolderTask({
                  title: attachment.title,
                  dueDate: attachment.due_date,
                  clientId: attachment.client_id ?? clientId ?? null,
                })
              }
              className={ACTION}
            >
              <span aria-hidden="true">+</span>
              {t("att_add_grid")}
            </button>
          )}
        </div>
        {folderModal}
      </>
    );
  }

  return (
    <div className={card}>
      <p className={KICKER}>{t("att_note")}</p>
      <p className="mt-1 text-xs font-semibold text-primary-text">
        {attachment.title || "—"}
      </p>
      {attachment.content && (
        <div className="mt-1 max-h-[3.75rem] overflow-y-auto whitespace-pre-wrap break-words text-[11px] leading-5 text-muted-text">
          {attachment.content}
        </div>
      )}
      {received && (
        <button
          type="button"
          disabled={busy !== null}
          onClick={() =>
            void runAction(
              "note",
              () =>
                saveNoteFromAttachment(
                  workspaceId,
                  attachment.title,
                  attachment.content,
                ),
              t("att_saved_note"),
            )
          }
          className={ACTION}
        >
          {t("att_save_note")}
        </button>
      )}
    </div>
  );
}
