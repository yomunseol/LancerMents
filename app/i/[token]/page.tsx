"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { formatDate } from "@/lib/format";
import { parseInvoiceLines } from "@/lib/collab";
import {
  fetchPublicInvoice,
  submitInvoiceApproval,
  type PublicInvoice,
} from "@/lib/sharing";
import { LANCERMENTS_ICON_DATA_URI } from "@/lib/brand-icon";
import { rawReason } from "@/app/components/FeedbackBanner";
import SiteFooter from "@/app/components/SiteFooter";

function formatMoney(amount: number | null, locale: string): string {
  return `$${Number(amount ?? 0).toLocaleString(locale || "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function statusKey(
  status: string | null,
): "status_draft" | "status_sent" | "status_paid" | "status_overdue" {
  if (status === "sent" || status === "paid" || status === "overdue") {
    return `status_${status}` as const;
  }
  return "status_draft";
}

function statusClass(status: string | null): string {
  if (status === "paid") return "bg-emerald-500/15 text-emerald-700";
  if (status === "overdue") return "bg-red-500/15 text-red-700";
  return "bg-[#E2B4CC]/30 text-[#7E4E68]";
}

function approvalStateKey(state: string | null): string {
  if (state === "pending_verification") return "approval_pending_verification";
  if (state === "approved") return "approval_verified";
  if (state === "needs_reapproval") return "approval_needs_reapproval";
  return "approval_none";
}

function approvalStateClass(state: string | null): string {
  if (state === "approved") {
    return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400";
  }
  if (state === "needs_reapproval") {
    return "bg-red-500/15 text-red-600 dark:text-red-400";
  }
  return "bg-[#E2B4CC]/30 text-[#151115] dark:bg-[#E2B4CC]/20 dark:text-[#F8F2F6]";
}

export default function SharedInvoicePage() {
  const params = useParams<{ token: string }>();
  const token = typeof params?.token === "string" ? params.token : "";
  const t = useTranslations();
  const locale = useLocale();

  const [invoice, setInvoice] = useState<PublicInvoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [approverName, setApproverName] = useState("");
  const [approverEmail, setApproverEmail] = useState("");
  const [approverNote, setApproverNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [approvalError, setApprovalError] = useState<string | null>(null);

  const requestIdRef = useRef(0);
  const lastVersionRef = useRef<number | null>(null);

  const load = useCallback(
    async (silent = false) => {
      if (!token) return;
      const requestId = ++requestIdRef.current;
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const result = await fetchPublicInvoice(token);
        if (requestId !== requestIdRef.current) return;
        if (!result) {
          setInvoice(null);
          setError(t("guest_not_found"));
          return;
        }
        if (
          lastVersionRef.current !== null &&
          lastVersionRef.current !== result.current_version
        ) {
          setApprovalError(null);
          setApproverNote("");
        }
        lastVersionRef.current = result.current_version;
        setError(null);
        setInvoice(result);
      } catch (loadError) {
        if (requestId !== requestIdRef.current) return;
        console.error("[shared-invoice] load failed", loadError);
        if (silent) return;
        setError(rawReason(loadError));
      } finally {
        if (!silent && requestId === requestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [token, t],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    function reload() {
      if (document.visibilityState === "hidden") return;
      void load(true);
    }
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) void load(true);
    }
    window.addEventListener("focus", reload);
    document.addEventListener("visibilitychange", reload);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("focus", reload);
      document.removeEventListener("visibilitychange", reload);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [load]);

  async function submitApproval(event: FormEvent) {
    event.preventDefault();
    if (!invoice || submitting) return;
    const name = approverName.trim();
    const email = approverEmail.trim();
    if (!name) {
      setApprovalError(t("err_name_required"));
      return;
    }
    if (!email || !email.includes("@")) {
      setApprovalError(t("err_email_invalid"));
      return;
    }
    setSubmitting(true);
    setApprovalError(null);
    try {
      const note = approverNote.trim();
      const result = await submitInvoiceApproval(token, {
        name,
        email,
        note: note || null,
      });
      setInvoice({
        ...invoice,
        current_version: result.version,
        approval_state: "pending_verification",
        receipt_token: result.receipt_token,
        receipt_expires_at: result.receipt_expires_at,
        latest_approver_name: name,
        latest_approver_email: email,
        latest_approval_status: "pending_verification",
        latest_submitted_at: result.submitted_at,
        latest_approval_note: note || null,
        disapproval_note: null,
      });
      lastVersionRef.current = result.version;
      setApproverNote("");
    } catch (submitError) {
      console.error("[shared-invoice] submit approval failed", submitError);
      setApprovalError(rawReason(submitError));
    } finally {
      setSubmitting(false);
    }
  }

  const items = invoice ? parseInvoiceLines(invoice.line_items) : [];
  const total = invoice?.amount ?? 0;
  const number = invoice?.number ?? "—";
  const approvalState = invoice?.approval_state ?? "none";
  const showApprovalForm =
    approvalState !== "approved" && approvalState !== "pending_verification";
  const needsReapproval = approvalState === "needs_reapproval";
  const inputClass =
    "h-11 w-full rounded-lg border border-[#E2B4CC]/40 bg-[#FFFFFF] px-3 text-sm text-[#151115] placeholder:text-[#7E4E68]/70 focus:border-[#7E4E68] focus:outline-none dark:bg-[#1E161E] dark:text-[#F8F2F6] dark:placeholder:text-white/50";

  return (
    <div className="print-portal min-h-screen bg-[#F8F4F7] px-4 py-8 text-[#151115] dark:bg-[#120D12] dark:text-[#F8F2F6]">
      {invoice && (
        <div className="print-toolbar mx-auto mb-4 max-w-[820px] rounded-xl border border-[#E2B4CC]/30 bg-[#FFFFFF] p-4 dark:bg-[#1E161E]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100">
                {t("approval_status_label")}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${approvalStateClass(approvalState)}`}
                >
                  {t(approvalStateKey(approvalState))}
                </span>
              </div>
              {invoice.billing_contact_email && (
                <p className="mt-1 text-xs text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100">
                  {t("approval_requested_from", {
                    email: invoice.billing_contact_email,
                  })}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-11 shrink-0 items-center rounded-lg bg-[#E2B4CC] px-4 text-sm font-semibold text-[#120D12] transition-colors duration-200 hover:opacity-90"
            >
              {t("download_print_pdf")}
            </button>
          </div>

          {needsReapproval &&
            (invoice.disapproval_note || invoice.amendment_note) && (
              <div className="mt-3 flex flex-col gap-1.5 rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2 text-xs leading-5 text-[#151115] dark:text-[#F8F2F6]">
                {invoice.disapproval_note && (
                  <p>
                    {t("changes_requested_note", {
                      note: invoice.disapproval_note,
                    })}
                  </p>
                )}
                {invoice.amendment_note && (
                  <p>
                    {t("invoice_updated_note", {
                      note: invoice.amendment_note,
                    })}
                  </p>
                )}
              </div>
            )}

          {approvalState === "approved" ? (
            <p className="mt-3 text-sm text-[#151115] dark:text-[#F8F2F6]">
              {invoice.latest_approver_name
                ? t("approved_by", { name: invoice.latest_approver_name })
                : t("approval_verified")}
            </p>
          ) : approvalState === "pending_verification" ? (
            <p className="mt-3 text-sm text-[#151115] dark:text-[#F8F2F6]">
              {t("approval_submitted_confirmation")}
            </p>
          ) : showApprovalForm ? (
            <form
              onSubmit={(event) => void submitApproval(event)}
              noValidate
              className="mt-3 flex flex-col gap-2"
            >
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={approverName}
                  onChange={(event) => {
                    setApproverName(event.target.value);
                    if (approvalError) setApprovalError(null);
                  }}
                  placeholder={t("your_name")}
                  aria-label={t("approver_name")}
                  className={inputClass}
                />
                <input
                  type="email"
                  value={approverEmail}
                  onChange={(event) => {
                    setApproverEmail(event.target.value);
                    if (approvalError) setApprovalError(null);
                  }}
                  placeholder={t("email")}
                  aria-label={t("email")}
                  className={inputClass}
                />
              </div>
              <input
                value={approverNote}
                onChange={(event) => setApproverNote(event.target.value)}
                placeholder={t("approver_note_placeholder")}
                aria-label={t("approver_note")}
                className={inputClass}
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-11 items-center justify-center rounded-lg bg-[#7E4E68] px-4 text-sm font-semibold text-white transition-colors duration-200 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#E2B4CC] dark:text-[#120D12]"
              >
                {submitting ? t("loading") : t("submit_approval")}
              </button>
            </form>
          ) : null}

          {approvalError && (
            <p
              role="alert"
              className="mt-3 break-all rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 font-mono text-[11px] text-red-600 dark:text-red-400"
            >
              {approvalError}
            </p>
          )}
        </div>
      )}

      {loading ? (
        <div className="mx-auto h-[520px] w-full max-w-[820px] animate-pulse rounded-xl bg-[#E2B4CC]/15" />
      ) : error || !invoice ? (
        <div className="mx-auto max-w-[820px] rounded-xl border border-[#E2B4CC]/30 bg-[#FFFFFF] p-8 text-center text-sm text-[#7E4E68] dark:bg-[#1E161E] dark:text-[#C4B0BC] dark:opacity-100">
          <p>{error ?? t("guest_not_found")}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-3 rounded-md border border-[#E2B4CC]/40 px-3 py-1.5 text-xs font-semibold text-[#7E4E68] dark:text-[#E2B4CC]"
          >
            {t("retry")}
          </button>
        </div>
      ) : (
        <div
          className="print-sheet relative mx-auto w-full max-w-[820px] overflow-x-auto rounded-lg bg-[#FFFFFF] p-5 text-[#1A1318] shadow-2xl sm:p-10"
          style={{ colorScheme: "light" }}
        >
          <header className="flex flex-col gap-4 border-b border-[#7E4E68]/30 pb-5 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#7E4E68]">
                {t("invoice")}
              </p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums">{number}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${statusClass(invoice.status)}`}
                >
                  {t(statusKey(invoice.status))}
                </span>
                {invoice.approved_at && (
                  <span className="inline-flex rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                    {invoice.approved_by
                      ? t("approved_by", { name: invoice.approved_by })
                      : t("approved")}
                  </span>
                )}
              </div>
            </div>
            <dl className="shrink-0 text-left text-xs sm:text-right">
              <div>
                <dt className="font-semibold uppercase tracking-[0.14em] text-[#7E4E68]">
                  {t("issue_date")}
                </dt>
                <dd className="mt-0.5 font-mono tabular-nums">
                  {formatDate(invoice.issue_date, locale)}
                </dd>
              </div>
              <div className="mt-2">
                <dt className="font-semibold uppercase tracking-[0.14em] text-[#7E4E68]">
                  {t("due_date")}
                </dt>
                <dd className="mt-0.5 font-mono tabular-nums">
                  {formatDate(invoice.due_date, locale)}
                </dd>
              </div>
            </dl>
          </header>

          <div className="mt-6 flex flex-wrap items-start gap-x-12 gap-y-4">
            <section>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7E4E68]">
                {t("att_from")}
              </p>
              <p className="mt-1 text-base font-semibold">
                {invoice.sender_name || "—"}
              </p>
            </section>
            <section>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7E4E68]">
                {t("bill_to")}
              </p>
              <p className="mt-1 text-base font-semibold">
                {invoice.client_name || "—"}
              </p>
            </section>
          </div>

          <div className="mt-6 overflow-x-auto"><table className="w-full min-w-[420px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#7E4E68]/30 text-left text-[11px] uppercase tracking-[0.14em] text-[#7E4E68]">
                <th className="py-2 font-semibold">{t("item")}</th>
                <th className="w-16 py-2 text-right font-semibold">{t("inv_qty")}</th>
                <th className="w-28 py-2 text-right font-semibold">{t("inv_unit_price")}</th>
                <th className="w-28 py-2 text-right font-semibold">{t("inv.amount")}</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0
                ? total > 0 && (
                    <tr className="border-b border-[#7E4E68]/15">
                      <td className="py-2.5">{t("services_rendered")}</td>
                      <td className="w-16 py-2.5 text-right font-mono tabular-nums">1</td>
                      <td className="w-28 py-2.5 text-right font-mono tabular-nums">
                        {formatMoney(total, locale)}
                      </td>
                      <td className="w-28 py-2.5 text-right font-mono tabular-nums">
                        {formatMoney(total, locale)}
                      </td>
                    </tr>
                  )
                : items.map((line, index) => (
                    <tr key={`${line.label}-${index}`} className="border-b border-[#7E4E68]/15">
                      <td className="py-2.5">{line.label}</td>
                      <td className="w-16 py-2.5 text-right font-mono tabular-nums">
                        {line.qty}
                      </td>
                      <td className="w-28 py-2.5 text-right font-mono tabular-nums">
                        {formatMoney(line.unit_price, locale)}
                      </td>
                      <td className="w-28 py-2.5 text-right font-mono tabular-nums">
                        {formatMoney(line.amount, locale)}
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table></div>

          <div className="mt-4 flex items-center justify-between border-t-2 border-[#1A1318] pt-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7E4E68]">
              {t("inv.total")}
            </span>
            <span className="font-mono text-2xl font-bold tabular-nums">
              {formatMoney(total, locale)}
            </span>
          </div>

          <section className="mt-4 flex items-center justify-between gap-3 border-t border-[#7E4E68]/20 pt-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7E4E68]">
              {t("approval_status")}
            </span>
            <span className="font-mono text-xs tabular-nums text-[#1A1318]">
              {t(approvalStateKey(approvalState))}
            </span>
          </section>

          {invoice.notes && (
            <section className="mt-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#7E4E68]">
                {t("additional_information")}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-xs leading-6 text-[#1A1318]">
                {invoice.notes}
              </p>
            </section>
          )}

          <footer className="mt-10 border-t border-[#7E4E68]/25 pt-4">
            <div className="inline-flex items-center gap-1.5 text-xs">
              <span className="text-[#7E4E68]">{t("made_with")}</span>
              <img
                src={LANCERMENTS_ICON_DATA_URI}
                alt=""
                className="h-4 w-4 rounded-sm object-contain"
              />
              <span className="font-semibold text-[#1A1318]">LancerMents</span>
              <span className="font-mono text-[#7E4E68]">· {number}</span>
            </div>
          </footer>
        </div>
      )}
      <div className="print-toolbar mx-auto mt-10 max-w-5xl">
        <SiteFooter />
      </div>
    </div>
  );
}
