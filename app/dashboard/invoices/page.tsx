"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import TierGate from "@/app/components/TierGate";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";
import {
  FOCUS_ROW,
  HAIRLINE,
  MUTED_TEXT,
  WINDOW,
} from "@/app/components/dashboardStyles";
import { supabase } from "@/lib/supabase";
import InvoiceModal from "./InvoiceModal";
import { useWorkspaceGate } from "../useWorkspaceData";

type InvoiceRow = {
  id: string;
  number: string | null;
  amount: number | null;
  status: string | null;
  due_date: string | null;
  client_id: string | null;
  line_items: unknown;
};

type ClientRow = { id: string; name: string };

type View =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready" };

// `number` and `line_items` come from supabase/invoices-task-groups.sql. Reads
// fall back to the legacy columns when that migration has not been run yet.
const INVOICE_COLUMNS = "id,number,amount,status,due_date,client_id,line_items";
const INVOICE_COLUMNS_LEGACY = "id,amount,status,due_date,client_id";
const MISSING_COLUMN_CODES = ["PGRST204", "42703"];

type StatusKey = "status_draft" | "status_sent" | "status_paid" | "status_overdue";

function statusKey(status: string | null): StatusKey {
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
      return `bg-[#1E131B]/15 text-[#1E131B] dark:bg-[#DF9EC0]/10 dark:text-[#F6EFF4]`;
    case "overdue":
      return "bg-red-500/15 text-red-700 dark:text-red-400";
    default:
      return "bg-[#1E131B]/10 text-[#1E131B]/70 dark:bg-[#DF9EC0]/10 dark:text-[#DF9EC0]/70";
  }
}

// Matches the database backfill, so pre-migration rows still read LM-XXXXXX.
function invoiceNumber(row: InvoiceRow): string {
  if (row.number) return row.number;
  return `LM-${row.id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

function formatMoney(amount: number | null): string {
  return `$${Number(amount ?? 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function SkeletonRows() {
  return (
    <ul className="mt-8 flex flex-col gap-3" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <li key={i} className={`h-[84px] animate-pulse rounded-2xl border ${HAIRLINE}`}>
          <div className="h-full rounded-2xl bg-[rgba(138,67,104,0.28)]/50 dark:bg-[#DF9EC0]/5" />
        </li>
      ))}
    </ul>
  );
}

function InvoicesContent() {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const params = useSearchParams();
  const ws = useWorkspaceGate();

  const creating = params.get("new") === "1";
  const defaultClientId = params.get("client");

  const [rows, setRows] = useState<InvoiceRow[]>([]);
  const [clientNames, setClientNames] = useState<Record<string, string>>({});
  const [view, setView] = useState<View>({ status: "loading" });
  const [fb, setFb] = useState<FeedbackState>(null);

  const load = useCallback(async () => {
    if (!ws?.id) return; // WS-GATE
    setView({ status: "loading" });
    try {
      const base = (columns: string) =>
        supabase
          .from("invoices")
          .select(columns)
          .eq("workspace_id", ws.id as string)
          .order("created_at", { ascending: false });

      let result = await base(INVOICE_COLUMNS);
      if (result.error && MISSING_COLUMN_CODES.includes(result.error.code)) {
        result = await base(INVOICE_COLUMNS_LEGACY);
      }

      const { data, error } = result;
      if (error) throw error;

      const invoices = (data ?? []) as unknown as InvoiceRow[];

      const clientIds = Array.from(
        new Set(invoices.map((row) => row.client_id).filter((id): id is string => !!id)),
      );
      const map: Record<string, string> = {};
      if (clientIds.length > 0) {
        const { data: clients, error: clientsError } = await supabase
          .from("clients")
          .select("id,name")
          .in("id", clientIds);
        if (clientsError) throw clientsError;
        for (const client of (clients ?? []) as ClientRow[]) map[client.id] = client.name;
      }

      setClientNames(map);
      setRows(invoices);
      setView({ status: "ready" });
    } catch (loadError) {
      setView({ status: "error", message: rawReason(loadError) });
    }
  }, [ws?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  function openCreate() {
    router.push("/dashboard/invoices?new=1", { scroll: false });
  }

  function closeCreate() {
    router.replace("/dashboard/invoices", { scroll: false });
  }

  if (!ws?.id) {
    return <div className={`mt-8 h-40 animate-pulse rounded-2xl ${HAIRLINE} bg-[rgba(138,67,104,0.28)]/40 dark:bg-[#DF9EC0]/5`} />; // WS-GATE
  }

  return (
    <TierGate requiredTier="pipeline" featureKey="invoices">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-sans text-2xl font-light tracking-[-0.025em] text-[#1E131B] sm:text-3xl dark:text-[#F6EFF4]">
          {t("invoices")}
        </h1>
        <button
          type="button"
          onClick={openCreate}
          className={`inline-flex items-center gap-2 rounded-md bg-[#DF9EC0] px-6 py-2.5 text-sm font-semibold text-[#120D11] transition-all duration-200 hover:opacity-90 dark:bg-[#DF9EC0] dark:text-[#120D11] dark:hover:opacity-100 dark:hover:brightness-95 ${FOCUS_ROW}`}
        >
          <PlusIcon />
          {t("new_invoice")}
        </button>
      </div>

      {view.status === "loading" && <SkeletonRows />}

      {view.status === "error" && (
        <div className={`mt-8 rounded-2xl border p-5 ${WINDOW}`}>
          <FeedbackBanner
            kind="error"
            label={t("err_load")}
            raw={view.message}
            onRetry={() => void load()}
          />
        </div>
      )}

      {view.status === "ready" && rows.length === 0 && (
        <div className={`mt-8 rounded-2xl border border-dashed p-10 text-center ${HAIRLINE}`}>
          <p className={`text-sm ${MUTED_TEXT}`}>{t("no_invoices_yet")}</p>
        </div>
      )}

      {view.status === "ready" && rows.length > 0 && (
        <ul className="mt-8 flex flex-col gap-3">
          {rows.map((row) => (
            <li
              key={row.id}
              className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl border p-5 ${WINDOW}`}
            >
              <div className="min-w-0">
                <p className={`font-mono text-xs tabular-nums ${MUTED_TEXT}`}>
                  {invoiceNumber(row)}
                </p>
                <p className="truncate text-base font-semibold text-[#1E131B] dark:text-[#F6EFF4]">
                  {(row.client_id && clientNames[row.client_id]) || t("no_client")}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                {row.due_date && (
                  <span className={`font-mono text-xs tabular-nums ${MUTED_TEXT}`}>
                    {new Date(`${row.due_date}T00:00:00`).toLocaleDateString(locale, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                )}
                <span className="font-mono text-base font-semibold tabular-nums text-[#1E131B] dark:text-[#F6EFF4]">
                  {formatMoney(row.amount)}
                </span>
                <span
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold ${statusClass(row.status)}`}
                >
                  {t(statusKey(row.status))}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {creating && (
        <InvoiceModal
          workspaceId={ws.id}
          defaultClientId={defaultClientId}
          onClose={closeCreate}
          onSaved={() => {
            closeCreate();
            setFb({ kind: "success", label: t("saved") });
            void load();
          }}
        />
      )}

      {fb && (
        <div className="fixed bottom-4 end-4 z-[70] w-[min(22rem,calc(100vw-2rem))]">
          <FeedbackBanner kind={fb.kind} label={fb.label} raw={fb.raw} onRetry={fb.onRetry} />
        </div>
      )}

      <p className={`mt-4 text-xs tracking-normal ${MUTED_TEXT}`}>{t("free_beta")}</p>
    </TierGate>
  );
}

export default function InvoicesPage() {
  return (
    <Suspense fallback={<SkeletonRows />}>
      <InvoicesContent />
    </Suspense>
  );
}
