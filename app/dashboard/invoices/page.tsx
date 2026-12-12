"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import TierGate from "@/app/components/TierGate";
import { supabase } from "@/lib/supabase";
import { useWorkspaceGate } from "../useWorkspaceData";

type InvoiceRow = {
  id: string;
  amount: number | null;
  status: string | null;
  due_date: string | null;
  client_id: string | null;
};

type ClientRow = { id: string; name: string };

function statusKey(status: string | null): "status_draft" | "status_sent" | "status_paid" | "status_overdue" {
  if (status === "sent" || status === "paid" || status === "overdue") {
    return `status_${status}` as const;
  }
  return "status_draft";
}

export default function InvoicesPage() {
  const t = useTranslations();
  const ws = useWorkspaceGate();
  const params = useSearchParams();
  const creating = params.get("new") === "1";

  const [rows, setRows] = useState<InvoiceRow[]>([]);
  const [clientNames, setClientNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (!ws?.id) return; // WS-GATE
    setLoading(true);
    setFailed(false);
    try {
      const { data, error } = await supabase
        .from("invoices")
        .select("id,amount,status,due_date,client_id")
        .eq("workspace_id", ws.id)
        .order("created_at", { ascending: false });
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
      }
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [ws?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!ws?.id) return <div className="h-40 animate-pulse rounded-2xl bg-[#E2D8E0] dark:bg-[#4A2E46]" />; // WS-GATE

  return (
    <TierGate requiredTier="pipeline" featureKey="invoices">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-light tracking-[-0.025em] text-[#151115] sm:text-3xl dark:text-[#F8F4F7]">
          {t("invoices")}
        </h1>
      </div>

      {creating && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#85587D]/40 bg-[#85587D]/5 p-5 dark:border-[#D8A8D3]/40 dark:bg-[#D8A8D3]/5">
          <p className="text-sm text-[#151115] dark:text-[#F8F4F7]">
            {t("new_invoice")} · {t("free_beta")}
          </p>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-full bg-[#85587D] px-6 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:opacity-90 dark:bg-[#D8A8D3] dark:text-[#151115]"
          >
            {t("retry")}
          </button>
        </div>
      )}

      <ul className="mt-8 flex flex-col gap-3">
        {loading &&
          [0, 1, 2].map((i) => (
            <li
              key={i}
              className="h-16 animate-pulse rounded-xl bg-[#E2D8E0]/50 dark:bg-[#F8F4F7]/5"
              aria-hidden="true"
            />
          ))}

        {!loading && failed && (
          <li className="flex items-center justify-between gap-3 rounded-xl border border-[#E2D8E0] p-5 dark:border-white/[0.08]">
            <p className="text-sm opacity-60">{t("err_load")}</p>
            <button
              type="button"
              onClick={() => void load()}
              className="shrink-0 rounded-lg border border-[#E2D8E0] px-3 py-1.5 text-xs font-semibold dark:border-white/[0.08]"
            >
              {t("retry")}
            </button>
          </li>
        )}

        {!loading && !failed && rows.length === 0 && (
          <li className="rounded-xl border border-dashed border-[#E2D8E0] p-10 text-center text-sm opacity-60 dark:border-white/[0.08]">
            {t("no_invoices_yet")}
          </li>
        )}

        {!loading &&
          !failed &&
          rows.map((row) => (
            <li
              key={row.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#E2D8E0] bg-white p-5 dark:border-white/[0.08] dark:bg-[#141216]"
            >
              <div className="min-w-0">
                <p className="truncate font-mono text-xs text-[#151115]/60 dark:text-[#F8F4F7]/60">
                  {row.id.slice(0, 8).toUpperCase()}
                </p>
                <p className="truncate text-sm font-semibold text-[#151115] dark:text-[#F8F4F7]">
                  {(row.client_id && clientNames[row.client_id]) || t("no_client")}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                {row.due_date && (
                  <span className="hidden font-mono text-xs tabular-nums opacity-60 sm:inline">
                    {row.due_date}
                  </span>
                )}
                <span className="font-mono text-sm tabular-nums text-[#151115] dark:text-[#F8F4F7]">
                  ${Number(row.amount ?? 0).toFixed(2)}
                </span>
                <span className="rounded-full bg-[#85587D]/15 px-2.5 py-1 text-[11px] font-semibold text-[#85587D] dark:bg-[#D8A8D3]/15 dark:text-[#D8A8D3]">
                  {t(statusKey(row.status))}
                </span>
              </div>
            </li>
          ))}
      </ul>
    </TierGate>
  );
}
