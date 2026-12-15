"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import { formatDate } from "@/lib/format";
import { parseInvoiceLines, type InvoiceAttachment } from "@/lib/collab";
import { LANCERMENTS_ICON_DATA_URI } from "@/lib/brand-icon";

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

// Self-contained shared-invoice preview + print sheet (rendered from msg.attachment).
export default function SharedInvoiceModal({
  attachment,
  onClose,
}: {
  attachment: InvoiceAttachment;
  onClose: () => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  if (!mounted) return null;

  const items = parseInvoiceLines(attachment.line_items);
  const total = attachment.amount ?? 0;
  const number = attachment.number ?? "—";

  return createPortal(
    <div
      className="print-portal fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        className="my-auto w-full max-w-[820px]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="print-toolbar mb-3 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-md bg-[#E2B4CC] px-4 py-2 text-sm font-semibold text-[#120D12] transition-colors duration-200 hover:opacity-90"
          >
            {t("print_save_pdf")}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-white/30 px-4 py-2 text-sm font-semibold text-white transition-colors duration-200 hover:bg-white/10"
          >
            {t("close")}
          </button>
        </div>

        <div
          className="print-sheet relative mx-auto w-full max-w-[820px] overflow-x-auto rounded-lg bg-[#FFFFFF] p-5 text-[#1A1318] shadow-2xl sm:p-10"
          style={{ colorScheme: "light" }}
        >
          <header className="flex items-start justify-between gap-6 border-b border-[#7E4E68]/30 pb-5">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#7E4E68]">
                {t("invoice")}
              </p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums">{number}</p>
              <span
                className={`mt-2 inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${statusClass(attachment.status)}`}
              >
                {t(statusKey(attachment.status))}
              </span>
            </div>
            <dl className="shrink-0 text-right text-xs">
              <div>
                <dt className="font-semibold uppercase tracking-[0.14em] text-[#7E4E68]">
                  {t("issue_date")}
                </dt>
                <dd className="mt-0.5 font-mono tabular-nums">
                  {formatDate(attachment.issue_date, locale)}
                </dd>
              </div>
              <div className="mt-2">
                <dt className="font-semibold uppercase tracking-[0.14em] text-[#7E4E68]">
                  {t("due_date")}
                </dt>
                <dd className="mt-0.5 font-mono tabular-nums">
                  {formatDate(attachment.due_date, locale)}
                </dd>
              </div>
            </dl>
          </header>

          <section className="mt-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7E4E68]">
              {t("att_from")}
            </p>
            <p className="mt-1 text-base font-semibold">
              {attachment.sender_name || "—"}
            </p>
          </section>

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

          {attachment.notes && (
            <section className="mt-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#7E4E68]">
                {t("additional_information")}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-xs leading-6 text-[#1A1318]">
                {attachment.notes}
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
      </div>
    </div>,
    document.body,
  );
}
