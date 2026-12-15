"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { formatDate } from "@/lib/format";
import { parseInvoiceLines } from "@/lib/collab";
import {
  approvePublicInvoice,
  fetchPublicInvoice,
  type PublicInvoice,
} from "@/lib/sharing";
import { LANCERMENTS_ICON_DATA_URI } from "@/lib/brand-icon";
import { rawReason } from "@/app/components/FeedbackBanner";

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

export default function SharedInvoicePage() {
  const params = useParams<{ token: string }>();
  const token = typeof params?.token === "string" ? params.token : "";
  const t = useTranslations();
  const locale = useLocale();

  const [invoice, setInvoice] = useState<PublicInvoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [approverName, setApproverName] = useState("");
  const [approving, setApproving] = useState(false);
  const [approvalError, setApprovalError] = useState<string | null>(null);
  const [justApproved, setJustApproved] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchPublicInvoice(token);
      if (!result) {
        setInvoice(null);
        setError(t("guest_not_found"));
        return;
      }
      setInvoice(result);
    } catch (loadError) {
      console.error("[shared-invoice] load failed", loadError);
      setError(rawReason(loadError));
    } finally {
      setLoading(false);
    }
  }, [token, t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function approve(event: FormEvent) {
    event.preventDefault();
    if (!invoice || approving) return;
    const name = approverName.trim();
    if (!name) {
      setApprovalError(t("your_name"));
      return;
    }
    setApproving(true);
    setApprovalError(null);
    try {
      const ok = await approvePublicInvoice(token, name);
      if (!ok) throw new Error(t("err_save"));
      setInvoice({
        ...invoice,
        approved_at: new Date().toISOString(),
        approved_by: name,
      });
      setJustApproved(true);
    } catch (approveError) {
      console.error("[shared-invoice] approve failed", approveError);
      setApprovalError(rawReason(approveError));
    } finally {
      setApproving(false);
    }
  }

  const items = invoice ? parseInvoiceLines(invoice.line_items) : [];
  const total = invoice?.amount ?? 0;
  const number = invoice?.number ?? "—";
  const isApproved = Boolean(invoice?.approved_at || justApproved);

  return (
    <div className="print-portal min-h-screen bg-[#F8F4F7] px-4 py-8 text-[#151115] dark:bg-[#120D12] dark:text-[#F8F2F6]">
      <div className="print-toolbar mx-auto mb-4 flex max-w-[820px] flex-wrap items-center justify-between gap-3">
        {invoice && isApproved ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <span>
              {invoice.approved_by
                ? t("approved_by", { name: invoice.approved_by })
                : t("approved")}
            </span>
          </span>
        ) : (
          <form onSubmit={(event) => void approve(event)} className="flex flex-wrap items-center gap-2">
            <input
              value={approverName}
              onChange={(event) => {
                setApproverName(event.target.value);
                if (approvalError) setApprovalError(null);
              }}
              placeholder={t("your_name")}
              aria-label={t("your_name")}
              className="h-11 w-full rounded-lg border border-[#E2B4CC]/40 sm:w-44 bg-[#FFFFFF] px-3 text-sm text-[#151115] placeholder:text-[#7E4E68]/70 focus:border-[#7E4E68] focus:outline-none dark:bg-[#1E161E] dark:text-[#F8F2F6] dark:placeholder:text-white/50"
            />
            <button
              type="submit"
              disabled={approving || !invoice}
              className="inline-flex h-11 items-center rounded-lg bg-[#7E4E68] px-4 text-sm font-semibold text-white transition-colors duration-200 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#E2B4CC] dark:text-[#120D12]"
            >
              {approving ? t("loading") : t("approve_invoice")}
            </button>
          </form>
        )}
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-11 items-center rounded-lg bg-[#E2B4CC] px-4 text-sm font-semibold text-[#120D12] transition-colors duration-200 hover:opacity-90"
        >
          {t("download_print_pdf")}
        </button>
      </div>

      {approvalError && (
        <p className="mx-auto mb-3 max-w-[820px] break-all rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 font-mono text-[11px] text-red-600 dark:text-red-400">
          {approvalError}
        </p>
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
    </div>
  );
}
