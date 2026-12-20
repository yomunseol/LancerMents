"use client";

import { useLocale, useTranslations } from "next-intl";
import { LANCERMENTS_ICON_DATA_URI } from "@/lib/brand-icon";

export type PrintableInvoice = {
  number: string;
  clientName: string;
  clientEmail: string | null;
  issueDate: string | null;
  dueDate: string | null;
  items: { label: string; qty: number; unit_price: number; amount: number }[];
  total: number;
  notes: string | null;
  approvalState?: string | null;
};

function approvalStateKey(state: string | null | undefined): string {
  if (state === "pending_verification") return "approval_pending_verification";
  if (state === "approved") return "approval_verified";
  if (state === "needs_reapproval") return "approval_needs_reapproval";
  return "approval_none";
}

function formatMoney(amount: number, locale: string): string {
  return `$${Number(amount ?? 0).toLocaleString(locale || "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value: string | null, locale: string): string {
  if (!value) return "—";
  const date = new Date(value.length > 10 ? value : `${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(locale || "en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function InvoicePrintSheet({ invoice }: { invoice: PrintableInvoice }) {
  const t = useTranslations();
  const locale = useLocale();

  return (
    <div
      className="print-sheet relative mx-auto w-full max-w-[820px] overflow-x-auto bg-[#FFFFFF] p-5 text-[#1A1318] shadow-2xl sm:p-10"
      style={{ colorScheme: "light" }}
    >
      <header className="flex items-start justify-between gap-6 border-b border-[#7E4E68]/30 pb-5">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#7E4E68]">
            {t("invoice")}
          </p>
        </div>
        <dl className="shrink-0 text-right text-xs">
          <div>
            <dt className="font-semibold uppercase tracking-[0.14em] text-[#7E4E68]">
              {t("issue_date")}
            </dt>
            <dd className="mt-0.5 font-mono tabular-nums">{formatDate(invoice.issueDate, locale)}</dd>
          </div>
          <div className="mt-2">
            <dt className="font-semibold uppercase tracking-[0.14em] text-[#7E4E68]">
              {t("due_date")}
            </dt>
            <dd className="mt-0.5 font-mono tabular-nums">{formatDate(invoice.dueDate, locale)}</dd>
          </div>
        </dl>
      </header>

      <section className="mt-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7E4E68]">
          {t("bill_to")}
        </p>
        <p className="mt-1 text-base font-semibold">{invoice.clientName}</p>
        {invoice.clientEmail && (
          <p className="mt-0.5 text-xs text-[#7E4E68]">{invoice.clientEmail}</p>
        )}
      </section>

      <table className="mt-6 w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-[#7E4E68]/30 text-left text-[11px] uppercase tracking-[0.14em] text-[#7E4E68]">
            <th className="py-2 font-semibold">{t("item")}</th>
            <th className="w-16 py-2 text-right font-semibold">{t("inv_qty")}</th>
            <th className="w-28 py-2 text-right font-semibold">{t("inv_unit_price")}</th>
            <th className="w-28 py-2 text-right font-semibold">{t("inv.amount")}</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.length === 0
            ? invoice.total > 0 && (
                <tr className="border-b border-[#7E4E68]/15">
                  <td className="py-2.5">{t("services_rendered")}</td>
                  <td className="w-16 py-2.5 text-right font-mono tabular-nums">1</td>
                  <td className="w-28 py-2.5 text-right font-mono tabular-nums">
                    {formatMoney(invoice.total, locale)}
                  </td>
                  <td className="w-28 py-2.5 text-right font-mono tabular-nums">
                    {formatMoney(invoice.total, locale)}
                  </td>
                </tr>
              )
            : invoice.items.map((line, index) => (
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
      </table>

      <div className="mt-4 flex items-center justify-between border-t-2 border-[#1A1318] pt-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7E4E68]">
          {t("inv.total")}
        </span>
        <span className="font-mono text-2xl font-bold tabular-nums">
          {formatMoney(invoice.total, locale)}
        </span>
      </div>

      <section className="mt-4 flex items-center justify-between gap-3 border-t border-[#7E4E68]/20 pt-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7E4E68]">
          {t("approval_status")}
        </span>
        <span className="font-mono text-xs tabular-nums text-[#1A1318]">
          {t(approvalStateKey(invoice.approvalState))}
        </span>
      </section>

      {invoice.notes && (
        <section className="mt-6">
          <p className="text-xs uppercase tracking-wider text-[#7E4E68]">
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
            alt="LancerMents"
            className="w-4 h-4 rounded-sm object-contain"
          />
          <span className="font-semibold text-[#1A1318]">LancerMents</span>
          <span className="text-[#7E4E68] font-mono">· {invoice.number}</span>
        </div>
      </footer>
    </div>
  );
}
