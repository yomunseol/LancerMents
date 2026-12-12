"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";

type InvoiceRow = {
  id: string;
  amount: number | null;
  status: string | null;
  client_id: string | null;
};

type ClientRow = { id: string; name: string };

function statusKey(status: string | null): "status_draft" | "status_sent" | "status_paid" | "status_overdue" {
  if (status === "sent" || status === "paid" || status === "overdue") {
    return `status_${status}` as const;
  }
  return "status_draft";
}

function statusClass(status: string | null): string {
  switch (status) {
    case "paid":
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400";
    case "sent":
      return "bg-[#85587D]/15 text-[#85587D] dark:bg-[#D8A8D3]/15 dark:text-[#D8A8D3]";
    case "overdue":
      return "bg-red-500/15 text-red-700 dark:text-red-400";
    default:
      return "bg-[#151115]/10 text-[#151115]/70 dark:bg-[#F8F4F7]/10 dark:text-[#F8F4F7]/70";
  }
}

export default function InvoiceQuickView({ workspaceId }: { workspaceId: string }) {
  const t = useTranslations();
  const [rows, setRows] = useState<InvoiceRow[]>([]);
  const [clientNames, setClientNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (!workspaceId) return; // WS-GATE
    setLoading(true);
    setFailed(false);
    try {
      const { data, error } = await supabase
        .from("invoices")
        .select("id,amount,status,client_id")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false })
        .limit(4);
      if (error) throw error;

      const invoices = (data ?? []) as InvoiceRow[];
      setRows(invoices);

      const clientIds = Array.from(
        new Set(invoices.map((row) => row.client_id).filter((id): id is string => !!id)),
      );
      if (clientIds.length > 0) {
        const { data: clients } = await supabase
          .from("clients")
          .select("id,name")
          .in("id", clientIds);
        const map: Record<string, string> = {};
        for (const client of (clients ?? []) as ClientRow[]) map[client.id] = client.name;
        setClientNames(map);
      } else {
        setClientNames({});
      }
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="rounded-xl border border-[#E2D8E0] bg-white p-6 dark:border-white/[0.08] dark:bg-[#141216]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-[#151115] dark:text-[#F8F4F7]">
          {t("invoices")}
        </h2>
        {rows.length > 0 && (
          <span className="shrink-0 text-xs opacity-60">{rows.length}</span>
        )}
      </div>

      {loading ? (
        <div className="mt-4 flex flex-col gap-2" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-12 animate-pulse rounded-lg bg-[#E2D8E0]/50 dark:bg-[#F8F4F7]/5"
            />
          ))}
        </div>
      ) : failed ? (
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-sm opacity-60">{t("err_load")}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="shrink-0 rounded-lg border border-[#E2D8E0] px-3 py-1.5 text-xs font-semibold transition-colors duration-200 hover:bg-[#85587D]/5 dark:border-white/[0.08] dark:hover:bg-[#D8A8D3]/10"
          >
            {t("retry")}
          </button>
        </div>
      ) : rows.length === 0 ? (
        <p className="mt-4 text-sm leading-[1.6] opacity-60">{t("no_invoices_yet")}</p>
      ) : (
        <ul className="mt-4 flex flex-col divide-y divide-[#E2D8E0] dark:divide-white/[0.08]">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate font-mono text-xs text-[#151115]/60 dark:text-[#F8F4F7]/60">
                  {row.id.slice(0, 8).toUpperCase()}
                </p>
                <p className="truncate text-sm font-semibold text-[#151115] dark:text-[#F8F4F7]">
                  {(row.client_id && clientNames[row.client_id]) || t("no_client")}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="font-mono text-sm tabular-nums text-[#151115] dark:text-[#F8F4F7]">
                  ${Number(row.amount ?? 0).toFixed(2)}
                </span>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusClass(row.status)}`}
                >
                  {t(statusKey(row.status))}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Link
        href="/dashboard/invoices?new=1"
        className="mt-5 flex w-full items-center justify-center rounded-full bg-[#85587D] px-6 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:opacity-90 dark:bg-[#D8A8D3] dark:text-[#151115]"
      >
        + {t("new_invoice")}
      </Link>
    </section>
  );
}
