"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import { formatDate, intlLocale } from "@/lib/format";
import { rawReason } from "@/app/components/FeedbackBanner";
import { FIELD, FOCUS_ROW } from "@/app/components/dashboardStyles";
import {
  listInvoiceApprovals,
  listInvoiceVersions,
  recordManualInvoiceApproval,
  revokeInvoiceApproval,
  rollbackInvoiceVersion,
  verifyInvoiceApproval,
  type ApprovalStatus,
  type InvoiceApproval,
  type InvoiceVersion,
} from "@/lib/sharing";

type Feedback = {
  kind: "success" | "error";
  message: string;
  raw?: string;
};

function statusKey(status: ApprovalStatus): string {
  switch (status) {
    case "verified":
      return "approval_verified";
    case "superseded":
      return "approval_superseded";
    case "revoked":
      return "approval_revoked";
    default:
      return "approval_pending_verification";
  }
}

function statusBadgeClass(status: ApprovalStatus): string {
  if (status === "verified") {
    return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400";
  }
  if (status === "revoked") {
    return "bg-red-500/15 text-red-600 dark:text-red-400";
  }
  if (status === "superseded") {
    return "bg-[#151115]/10 text-[#151115]/60 dark:bg-[#D8A8D3]/10 dark:text-white/60";
  }
  return "bg-[#85587D]/15 text-[#7E4E68] dark:bg-[#E2B4CC]/15 dark:text-[#E2B4CC]";
}

function formatTimestamp(value: string | null, locale: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return formatDate(value, locale);
  return new Intl.DateTimeFormat(intlLocale(locale), {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatSnapshot(
  amount: number,
  currency: string,
  locale: string,
): string {
  try {
    return new Intl.NumberFormat(intlLocale(locale), {
      style: "currency",
      currency: currency || "USD",
    }).format(Number(amount ?? 0));
  } catch {
    return `${currency || "USD"} ${Number(amount ?? 0).toFixed(2)}`;
  }
}

function CloseIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export default function InvoiceApprovals({
  invoiceId,
  invoiceNumber,
  currentVersion,
  onClose,
  onChanged,
}: {
  invoiceId: string;
  invoiceNumber: string;
  currentVersion: number;
  onClose: () => void;
  onChanged: () => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const [mounted, setMounted] = useState(false);
  const [approvals, setApprovals] = useState<InvoiceApproval[]>([]);
  const [versions, setVersions] = useState<InvoiceVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const [decisionId, setDecisionId] = useState<string | null>(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [rollbackTarget, setRollbackTarget] = useState<number | null>(null);
  const [rollbackNote, setRollbackNote] = useState("");
  const [manualOpen, setManualOpen] = useState(false);
  const [manualName, setManualName] = useState("");
  const [manualEmail, setManualEmail] = useState("");
  const [manualNote, setManualNote] = useState("");
  const [activeVersion, setActiveVersion] = useState(currentVersion);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setActiveVersion(currentVersion);
  }, [currentVersion]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [approvalRows, versionRows] = await Promise.all([
        listInvoiceApprovals(invoiceId),
        listInvoiceVersions(invoiceId),
      ]);
      setApprovals(approvalRows);
      setVersions(versionRows);
    } catch (loadError) {
      setError(rawReason(loadError));
    } finally {
      setLoading(false);
    }
  }, [invoiceId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const approvalHistory = useMemo(
    () =>
      [...approvals].sort((a, b) =>
        (b.submitted_at ?? "").localeCompare(a.submitted_at ?? ""),
      ),
    [approvals],
  );

  const versionHistory = useMemo(
    () => [...versions].sort((a, b) => b.version - a.version),
    [versions],
  );

  async function verify(approvalId: string) {
    if (busyKey) return;
    setBusyKey(`verify-${approvalId}`);
    setFeedback(null);
    try {
      const version = await verifyInvoiceApproval(approvalId);
      if (version !== null) setActiveVersion(version);
      await load();
      onChanged();
      setFeedback({ kind: "success", message: t("approval_verified_done") });
    } catch (actionError) {
      setFeedback({
        kind: "error",
        message: t("err_save"),
        raw: rawReason(actionError),
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function disapprove(approvalId: string) {
    if (busyKey) return;
    setBusyKey(`disapprove-${approvalId}`);
    setFeedback(null);
    try {
      const version = await revokeInvoiceApproval(
        approvalId,
        decisionNote.trim() || null,
      );
      if (version !== null) setActiveVersion(version);
      setDecisionId(null);
      setDecisionNote("");
      await load();
      onChanged();
      setFeedback({ kind: "success", message: t("approval_revoked_done") });
    } catch (actionError) {
      setFeedback({
        kind: "error",
        message: t("err_save"),
        raw: rawReason(actionError),
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function rollbackToVersion(targetVersion: number) {
    if (busyKey) return;
    setBusyKey(`rollback-${targetVersion}`);
    setFeedback(null);
    try {
      const version = await rollbackInvoiceVersion(
        invoiceId,
        targetVersion,
        rollbackNote.trim() || null,
      );
      if (version !== null) setActiveVersion(version);
      setRollbackTarget(null);
      setRollbackNote("");
      await load();
      onChanged();
      setFeedback({
        kind: "success",
        message: t("rollback_done", { version: targetVersion }),
      });
    } catch (actionError) {
      setFeedback({
        kind: "error",
        message: t("err_save"),
        raw: rawReason(actionError),
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function recordManual() {
    if (busyKey) return;
    const name = manualName.trim();
    const email = manualEmail.trim();
    if (!name) {
      setFeedback({ kind: "error", message: t("err_name_required") });
      return;
    }
    if (!email || !email.includes("@")) {
      setFeedback({ kind: "error", message: t("err_email_invalid") });
      return;
    }
    setBusyKey("manual");
    setFeedback(null);
    try {
      const version = await recordManualInvoiceApproval(invoiceId, {
        name,
        email,
        note: manualNote.trim() || null,
      });
      if (version !== null) setActiveVersion(version);
      setManualName("");
      setManualEmail("");
      setManualNote("");
      setManualOpen(false);
      await load();
      onChanged();
      setFeedback({ kind: "success", message: t("approval_recorded_done") });
    } catch (actionError) {
      setFeedback({
        kind: "error",
        message: t("err_save"),
        raw: rawReason(actionError),
      });
    } finally {
      setBusyKey(null);
    }
  }

  if (!mounted) return null;

  const actionButton = `rounded-md border border-[#E2B4CC]/40 px-2.5 py-1 text-[11px] font-semibold text-[#7E4E68] transition-colors duration-200 hover:bg-[#E2B4CC]/10 disabled:cursor-not-allowed disabled:opacity-50 dark:text-[#E2B4CC] ${FOCUS_ROW}`;

  return createPortal(
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/65 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("approvals")}
        className="my-auto w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E2D8E0] bg-[#FFFFFF] p-5 shadow-2xl dark:border-[#4A2E46] dark:bg-[#221C21] sm:p-6"
        style={{ maxHeight: "90vh" }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-[#151115] dark:text-[#F8F4F7]">
              {t("approvals")}
            </h2>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-[#151115]/70 dark:text-white/75">
              {invoiceNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[#151115]/80 transition-colors duration-200 hover:bg-[#151115]/10 dark:text-white/75 dark:hover:bg-white/10 ${FOCUS_ROW}`}
          >
            <CloseIcon />
          </button>
        </div>

        {feedback && (
          <p
            role={feedback.kind === "error" ? "alert" : "status"}
            className={`mt-3 rounded-md border px-3 py-2 text-xs ${
              feedback.kind === "error"
                ? "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
            }`}
          >
            {feedback.message}
            {feedback.raw && (
              <span className="mt-1 block break-all font-mono text-[10px]">
                {feedback.raw}
              </span>
            )}
          </p>
        )}

        <div className="mt-5">
          {loading ? (
            <div className="space-y-2">
              <div className="h-20 animate-pulse rounded-xl bg-[#E2D8E0]/60 dark:bg-[#4A2E46]/40" />
              <div className="h-24 animate-pulse rounded-xl bg-[#E2D8E0]/60 dark:bg-[#4A2E46]/40" />
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-500/40 p-4">
              <p className="text-xs text-red-600 dark:text-red-400">
                {t("err_load")}
              </p>
              <p className="mt-1 break-all font-mono text-[10px] text-red-600 dark:text-red-400">
                {error}
              </p>
              <button
                type="button"
                onClick={() => void load()}
                className={`mt-2 ${actionButton}`}
              >
                {t("retry")}
              </button>
            </div>
          ) : (
            <>
              <p className="text-xs font-medium tracking-normal text-[#151115]/80 dark:text-[#DFD8DD]">
                {t("version_history")}
              </p>
              {versionHistory.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-[#E2D8E0] p-6 text-center text-xs text-[#151115]/70 dark:border-[#4A2E46] dark:text-white/75">
                  {t("approval_no_history")}
                </p>
              ) : (
                <ul className="mt-3 flex flex-col gap-2.5">
                  {versionHistory.map((version) => (
                    <li
                      key={version.id}
                      className="rounded-xl border border-[#E2D8E0] p-4 dark:border-[#4A2E46]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold tabular-nums text-[#151115] dark:text-[#F8F4F7]">
                              {version.rollback_of_version
                                ? t("rollback_version_label", {
                                    version: version.version,
                                    source: version.rollback_of_version,
                                  })
                                : `v${version.version}`}
                            </span>
                            {version.version === activeVersion && (
                              <span className="inline-flex rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                {t("version_current")}
                              </span>
                            )}
                            <span className="font-mono text-xs font-semibold tabular-nums text-[#151115]/80 dark:text-white/75">
                              {formatSnapshot(
                                version.amount_snapshot,
                                version.currency_snapshot,
                                locale,
                              )}
                            </span>
                          </div>
                          <p className="mt-1 font-mono text-[10px] tabular-nums text-[#151115]/70 dark:text-white/75">
                            {formatTimestamp(version.created_at, locale)}
                          </p>
                          {version.change_note && (
                            <p className="mt-1.5 whitespace-pre-wrap text-xs leading-5 text-[#151115]/80 dark:text-white/75">
                              {version.change_note}
                            </p>
                          )}
                        </div>
                        {version.version === activeVersion ? (
                          <button
                            type="button"
                            onClick={() => setManualOpen((open) => !open)}
                            aria-expanded={manualOpen}
                            className={actionButton}
                          >
                            {t("approval_record_manual")}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyKey === `rollback-${version.version}`}
                            onClick={() => {
                              setRollbackTarget((current) =>
                                current === version.version ? null : version.version,
                              );
                              setRollbackNote("");
                            }}
                            className={actionButton}
                          >
                            {t("approval_rollback")}
                          </button>
                        )}
                      </div>
                      {version.version === activeVersion && manualOpen && (
                        <div className="mt-3 rounded-xl border border-[#E2D8E0] p-4 dark:border-[#4A2E46]">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <input
                              value={manualName}
                              onChange={(event) => setManualName(event.target.value)}
                              placeholder={t("approver_name")}
                              aria-label={t("approver_name")}
                              className={FIELD}
                            />
                            <input
                              type="email"
                              value={manualEmail}
                              onChange={(event) => setManualEmail(event.target.value)}
                              placeholder={t("email")}
                              aria-label={t("email")}
                              className={FIELD}
                            />
                          </div>
                          <input
                            value={manualNote}
                            onChange={(event) => setManualNote(event.target.value)}
                            placeholder={t("approver_note_placeholder")}
                            aria-label={t("approver_note")}
                            className={`${FIELD} mt-3`}
                          />
                          <div className="mt-3 flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setManualOpen(false)}
                              className={actionButton}
                            >
                              {t("cancel")}
                            </button>
                            <button
                              type="button"
                              disabled={busyKey === "manual"}
                              onClick={() => void recordManual()}
                              className={`rounded-md bg-[#85587D] px-3 py-1.5 text-xs font-semibold text-white transition-colors duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#D8A8D3] dark:text-[#120D11] ${FOCUS_ROW}`}
                            >
                              {busyKey === "manual"
                                ? t("loading")
                                : t("approval_record")}
                            </button>
                          </div>
                        </div>
                      )}
                      {rollbackTarget === version.version && (
                        <div className="mt-3 rounded-lg border border-[#E2D8E0] p-3 dark:border-[#4A2E46]">
                          <input
                            value={rollbackNote}
                            onChange={(event) => setRollbackNote(event.target.value)}
                            placeholder={t("rollback_note_placeholder")}
                            aria-label={t("rollback_note_placeholder")}
                            className={FIELD}
                          />
                          <div className="mt-2 flex flex-wrap justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setRollbackTarget(null);
                                setRollbackNote("");
                              }}
                              className={actionButton}
                            >
                              {t("cancel")}
                            </button>
                            <button
                              type="button"
                              disabled={busyKey === `rollback-${version.version}`}
                              onClick={() => void rollbackToVersion(version.version)}
                              className={`rounded-md bg-[#85587D] px-3 py-1.5 text-xs font-semibold text-white transition-colors duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#D8A8D3] dark:text-[#120D11] ${FOCUS_ROW}`}
                            >
                              {busyKey === `rollback-${version.version}`
                                ? t("loading")
                                : t("approval_rollback_to", {
                                    version: version.version,
                                  })}
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              <p className="mt-6 text-xs font-medium tracking-normal text-[#151115]/80 dark:text-[#DFD8DD]">
                {t("approval_history")}
              </p>
              {approvalHistory.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-[#E2D8E0] p-6 text-center text-xs text-[#151115]/70 dark:border-[#4A2E46] dark:text-white/75">
                  {t("approval_no_history")}
                </p>
              ) : (
                <ul className="mt-3 flex flex-col gap-2.5">
              {approvalHistory.map((approval) => {
                const faded = approval.status === "superseded";
                const isPending = approval.status === "pending_verification";
                const isVerified = approval.status === "verified";
                const canDisapprove = isPending || isVerified;

                return (
                  <li
                    key={approval.id}
                    className={`rounded-xl border border-[#E2D8E0] p-4 dark:border-[#4A2E46] ${
                      faded ? "opacity-60" : ""
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs tabular-nums text-[#151115]/80 dark:text-white/75">
                            {`v${approval.version}`}
                          </span>
                          <span
                            className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${statusBadgeClass(approval.status)}`}
                          >
                            {t(statusKey(approval.status))}
                          </span>
                          <span className="font-mono text-xs font-semibold tabular-nums text-[#151115] dark:text-[#F8F4F7]">
                            {formatSnapshot(
                              approval.amount_snapshot,
                              approval.currency_snapshot,
                              locale,
                            )}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm font-semibold text-[#151115] dark:text-[#F8F4F7]">
                          {approval.approver_name}
                        </p>
                        <p className="text-xs text-[#151115]/70 dark:text-white/75">
                          {approval.approver_email}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {isPending && approval.version === activeVersion && (
                          <button
                            type="button"
                            disabled={busyKey === `verify-${approval.id}`}
                            onClick={() => void verify(approval.id)}
                            className={`rounded-md bg-[#85587D] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#D8A8D3] dark:text-[#120D11] ${FOCUS_ROW}`}
                          >
                            {busyKey === `verify-${approval.id}`
                              ? t("loading")
                              : t("approval_verify")}
                          </button>
                        )}
                        {canDisapprove && (
                          <button
                            type="button"
                            disabled={busyKey === `disapprove-${approval.id}`}
                            onClick={() => {
                              setDecisionId((current) =>
                                current === approval.id ? null : approval.id,
                              );
                              setDecisionNote("");
                            }}
                            className="rounded-md border border-red-500/40 px-2.5 py-1 text-[11px] font-semibold text-red-600 transition-colors duration-200 hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50 dark:text-red-400"
                          >
                            {t("approval_disapprove")}
                          </button>
                        )}
                      </div>
                    </div>

                    <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-[#151115]/70 dark:text-white/75">
                      <div>
                        <dt className="inline">{t("approval_submitted_at")}: </dt>
                        <dd className="inline font-mono tabular-nums">
                          {formatTimestamp(approval.submitted_at, locale)}
                        </dd>
                      </div>
                      {approval.verified_at && (
                        <div>
                          <dt className="inline">{t("approval_verified_at")}: </dt>
                          <dd className="inline font-mono tabular-nums">
                            {formatTimestamp(approval.verified_at, locale)}
                          </dd>
                        </div>
                      )}
                    </dl>

                    {approval.approver_note && (
                      <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-[#151115]/80 dark:text-white/75">
                        {approval.approver_note}
                      </p>
                    )}

                    {approval.decision_note && (
                      <div className="mt-2 rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2">
                        <p className="text-[11px] font-semibold text-red-600 dark:text-red-400">
                          {t("approval_changes_requested")}
                        </p>
                        <p className="mt-0.5 whitespace-pre-wrap text-xs leading-5 text-[#151115] dark:text-[#F8F4F7]">
                          {approval.decision_note}
                        </p>
                      </div>
                    )}

                    {decisionId === approval.id && (
                      <div className="mt-3 rounded-lg border border-[#E2D8E0] p-3 dark:border-[#4A2E46]">
                        <textarea
                          value={decisionNote}
                          onChange={(event) => setDecisionNote(event.target.value)}
                          rows={2}
                          placeholder={t("approval_changes_requested_ph")}
                          aria-label={t("approval_changes_requested_ph")}
                          className={`${FIELD} h-auto resize-none py-2 leading-5`}
                        />
                        <div className="mt-2 flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setDecisionId(null);
                              setDecisionNote("");
                            }}
                            className={actionButton}
                          >
                            {t("cancel")}
                          </button>
                          <button
                            type="button"
                            disabled={busyKey === `disapprove-${approval.id}`}
                            onClick={() => void disapprove(approval.id)}
                            className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors duration-200 hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-red-500 dark:hover:bg-red-600"
                          >
                            {busyKey === `disapprove-${approval.id}`
                              ? t("loading")
                              : t("confirm")}
                          </button>
                        </div>
                      </div>
                    )}

                  </li>
                );
              })}
                </ul>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
