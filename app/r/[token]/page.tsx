"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { formatDate, intlLocale } from "@/lib/format";
import { LANCERMENTS_ICON_DATA_URI } from "@/lib/brand-icon";
import { rawReason } from "@/app/components/FeedbackBanner";
import SiteFooter from "@/app/components/SiteFooter";
import { fetchInvoiceReceipt, type InvoiceReceipt } from "@/lib/sharing";

function statusKey(status: string): string {
  if (status === "verified") return "approval_verified";
  if (status === "superseded") return "approval_superseded";
  if (status === "revoked") return "approval_revoked";
  return "approval_pending_verification";
}

function statusClass(status: string): string {
  if (status === "verified") return "bg-emerald-500/15 text-emerald-700";
  if (status === "revoked") return "bg-red-500/15 text-red-700";
  if (status === "superseded") return "bg-[#E2B4CC]/30 text-[#7E4E68]";
  return "bg-[#E2B4CC]/30 text-[#7E4E68]";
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

export default function InvoiceReceiptPage() {
  const params = useParams<{ token: string }>();
  const token = typeof params?.token === "string" ? params.token : "";
  const t = useTranslations();
  const locale = useLocale();

  const [receipt, setReceipt] = useState<InvoiceReceipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchInvoiceReceipt(token);
      if (!result) {
        setReceipt(null);
        setError(t("invoice_link_unavailable"));
        return;
      }
      setReceipt(result);
    } catch (loadError) {
      console.error("[receipt] load failed", loadError);
      setError(rawReason(loadError));
    } finally {
      setLoading(false);
    }
  }, [token, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const number = receipt?.invoice_number ?? "—";

  return (
    <div className="print-portal min-h-screen bg-[#F8F4F7] px-4 py-8 text-[#151115] dark:bg-[#120D12] dark:text-[#F8F2F6]">
      <div className="print-toolbar mx-auto mb-4 flex max-w-[820px] justify-end">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-11 items-center rounded-lg bg-[#E2B4CC] px-4 text-sm font-semibold text-[#120D12] transition-colors duration-200 hover:opacity-90"
        >
          {t("download_print_pdf")}
        </button>
      </div>

      {loading ? (
        <div className="mx-auto h-[480px] w-full max-w-[820px] animate-pulse rounded-xl bg-[#E2B4CC]/15" />
      ) : error || !receipt ? (
        <div className="mx-auto max-w-[820px] rounded-xl border border-[#E2B4CC]/30 bg-[#FFFFFF] p-8 text-center text-sm text-[#7E4E68] dark:bg-[#1E161E] dark:text-[#C4B0BC] dark:opacity-100">
          <p>{error ?? t("invoice_link_unavailable")}</p>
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
          <header className="flex items-start justify-between gap-6 border-b border-[#7E4E68]/30 pb-5">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#7E4E68]">
                {t("invoice")}
              </p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                {number}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${statusClass(receipt.status)}`}
                >
                  {t(statusKey(receipt.status))}
                </span>
              </div>
            </div>
            <dl className="shrink-0 text-right text-xs">
              <div>
                <dt className="font-semibold uppercase tracking-[0.14em] text-[#7E4E68]">
                  {t("inv.amount")}
                </dt>
                <dd className="mt-0.5 font-mono text-base font-bold tabular-nums">
                  {formatSnapshot(
                    receipt.amount_snapshot,
                    receipt.currency_snapshot,
                    locale,
                  )}
                </dd>
              </div>
              {receipt.due_date_snapshot && (
                <div className="mt-2">
                  <dt className="font-semibold uppercase tracking-[0.14em] text-[#7E4E68]">
                    {t("due_date")}
                  </dt>
                  <dd className="mt-0.5 font-mono tabular-nums">
                    {formatDate(receipt.due_date_snapshot, locale)}
                  </dd>
                </div>
              )}
            </dl>
          </header>

          <div className="mt-6 flex flex-wrap items-start gap-x-12 gap-y-4">
            <section>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7E4E68]">
                {t("att_from")}
              </p>
              <p className="mt-1 text-base font-semibold">
                {receipt.sender_name || "—"}
              </p>
            </section>
            <section>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7E4E68]">
                {t("bill_to")}
              </p>
              <p className="mt-1 text-base font-semibold">
                {receipt.client_name || "—"}
              </p>
            </section>
          </div>

          <section className="mt-6 grid gap-4 rounded-lg border border-[#7E4E68]/20 p-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7E4E68]">
                {t("approver_name")}
              </p>
              <p className="mt-1 font-semibold">{receipt.approver_name}</p>
              <p className="mt-0.5 text-xs text-[#7E4E68]">
                {receipt.approver_email}
              </p>
            </div>
            <div className="flex flex-col gap-1 text-xs">
              <div>
                <span className="text-[#7E4E68]">
                  {t("approval_submitted_at")}:{" "}
                </span>
                <span className="font-mono tabular-nums">
                  {formatTimestamp(receipt.submitted_at, locale)}
                </span>
              </div>
              {receipt.verified_at && (
                <div>
                  <span className="text-[#7E4E68]">
                    {t("approval_verified_at")}:{" "}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatTimestamp(receipt.verified_at, locale)}
                  </span>
                </div>
              )}
            </div>
            {receipt.approver_note && (
              <div className="sm:col-span-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7E4E68]">
                  {t("approver_note")}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-xs leading-6 text-[#1A1318]">
                  {receipt.approver_note}
                </p>
              </div>
            )}
          </section>

          <footer className="mt-10 border-t border-[#7E4E68]/25 pt-4">
            <div className="inline-flex items-center gap-1.5 text-xs">
              <span className="text-[#7E4E68]">{t("made_with")}</span>
              <img
                src={LANCERMENTS_ICON_DATA_URI}
                alt=""
                className="h-4 w-4 rounded-sm object-contain"
                style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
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
