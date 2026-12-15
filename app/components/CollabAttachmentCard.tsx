"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatCurrency, formatDate } from "@/lib/format";
import { rawReason } from "@/app/components/FeedbackBanner";
import SharedInvoiceModal from "@/app/components/SharedInvoiceModal";
import TaskFolderPickerModal from "@/app/components/TaskFolderPickerModal";
import {
  createDraftInvoiceFromOffer,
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

const KICKER =
  "text-[10px] font-semibold uppercase tracking-wider text-[#7E4E68] dark:text-[#E2B4CC]";
const MUTED = "text-[11px] leading-5 text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100";
const ACTION =
  "mt-2 inline-flex w-fit items-center gap-1 rounded-md bg-[#E2B4CC] px-2.5 py-1 text-[11px] font-semibold text-[#120D12] transition-colors duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";
const ACTION_OUTLINE =
  "mt-2 inline-flex w-fit items-center gap-1 rounded-md border border-[#E2B4CC]/40 px-2.5 py-1 text-[11px] font-semibold text-[#7E4E68] transition-colors duration-200 hover:bg-[#E2B4CC]/10 disabled:cursor-not-allowed disabled:opacity-50 dark:text-[#E2B4CC]";

function invoiceStatusKey(
  status: string | null,
): "status_draft" | "status_sent" | "status_paid" | "status_overdue" {
  if (status === "sent" || status === "paid" || status === "overdue") {
    return `status_${status}` as const;
  }
  return "status_draft";
}

function statusClass(status: string | null): string {
  if (status === "paid") return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400";
  if (status === "overdue") return "bg-red-500/15 text-red-600 dark:text-red-400";
  return "bg-[#85587D]/15 text-[#7E4E68] dark:bg-[#E2B4CC]/15 dark:text-[#E2B4CC]";
}

export default function CollabAttachmentCard({
  attachment,
  received,
  workspaceId,
  onToast,
}: {
  attachment: CollabAttachment;
  received: boolean;
  workspaceId: string;
  onToast: (message: string) => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const [busy, setBusy] = useState<"invoice" | "note" | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [folderTask, setFolderTask] = useState<{
    title: string;
    dueDate: string | null;
  } | null>(null);

  const card =
    "mt-1.5 w-full min-w-[13rem] rounded-xl border border-[#E2B4CC]/30 bg-[#F8F4F7] p-3 text-left dark:bg-[#261C26]";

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
              className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${statusClass(attachment.status)}`}
            >
              {t(invoiceStatusKey(attachment.status))}
            </span>
          )}
        </div>
        {summary && (
          <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-[#151115]/80 dark:text-white/75">
            {summary}
          </p>
        )}
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <span className="font-mono text-sm font-bold tabular-nums text-[#151115] dark:text-[#F8F2F6]">
            {formatCurrency(attachment.amount, locale)}
          </span>
          <a
            href={`/i/${attachment.token}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-semibold text-[#7E4E68] underline-offset-4 transition-colors duration-200 hover:underline dark:text-[#E2B4CC]"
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
            className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${statusClass(attachment.status)}`}
          >
            {t(invoiceStatusKey(attachment.status))}
          </span>
        </div>
        {summary && (
          <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-[#151115]/80 dark:text-white/75">
            {summary}
          </p>
        )}
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <span className="font-mono text-sm font-bold tabular-nums text-[#151115] dark:text-[#F8F2F6]">
            {formatCurrency(attachment.amount, locale)}
          </span>
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="text-[11px] font-semibold text-[#7E4E68] underline-offset-4 transition-colors duration-200 hover:underline dark:text-[#E2B4CC]"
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
          <p className="mt-1 text-xs font-semibold text-[#151115] dark:text-[#F8F2F6]">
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
                <span className="text-emerald-600 dark:text-emerald-400">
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

  if (attachment.type === "offer") {
    return (
      <>
        <div className={card}>
          <p className={KICKER}>{t("att_offer")}</p>
          <div className="mt-1 flex items-start justify-between gap-2">
            <p className="min-w-0 text-xs font-semibold text-[#151115] dark:text-[#F8F2F6]">
              {attachment.title || "—"}
            </p>
            <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-[#151115] dark:text-[#F8F2F6]">
              {formatCurrency(attachment.rate, locale)}
            </span>
          </div>
          {attachment.context && (
            <p className={`mt-1 line-clamp-2 ${MUTED}`}>{attachment.context}</p>
          )}
          {received && (
            <div className="flex flex-wrap items-start gap-2">
              <button
                type="button"
                onClick={() =>
                  setFolderTask({ title: attachment.title, dueDate: null })
                }
                className={ACTION}
              >
                <span aria-hidden="true">→</span>
                {t("att_to_grid")}
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() =>
                  void runAction(
                    "invoice",
                    () =>
                      createDraftInvoiceFromOffer(
                        workspaceId,
                        attachment.title,
                        attachment.rate,
                      ),
                    t("att_added_invoice"),
                  )
                }
                className={ACTION_OUTLINE}
              >
                <span aria-hidden="true">→</span>
                {t("att_draft_invoice")}
              </button>
            </div>
          )}
        </div>
        {folderModal}
      </>
    );
  }

  return (
    <div className={card}>
      <p className={KICKER}>{t("att_note")}</p>
      <p className="mt-1 text-xs font-semibold text-[#151115] dark:text-[#F8F2F6]">
        {attachment.title || "—"}
      </p>
      {attachment.content && (
        <div className="mt-1 max-h-[3.75rem] overflow-y-auto whitespace-pre-wrap break-words text-[11px] leading-5 text-[#151115]/80 dark:text-white/75">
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
