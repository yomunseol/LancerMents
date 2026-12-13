"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import TierGate from "@/app/components/TierGate";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";
import { HAIRLINE, MUTED_TEXT, PANE_LABEL, WINDOW } from "@/app/components/dashboardStyles";
import { useWorkspaceGate } from "../useWorkspaceData";

type Invoice = {
  id: string;
  number?: string | null;
  amount: number | null;
  status: string | null;
  client_id: string | null;
  created_at?: string | null;
};

type Task = {
  id: string;
  title?: string;
  is_completed: boolean;
  created_at?: string | null;
  client_id?: string | null;
};

type Client = { id: string; name: string; status?: string | null };

const MISSING_COLUMN_CODES = ["42703", "PGRST204"];

type QueryResult = { data: unknown; error: { code?: string } | null };

function formatMoney(amount: number, locale: string): string {
  return `$${Number(amount ?? 0).toLocaleString(locale || "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function axisMoney(value: number): string {
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

function invoiceLabel(invoice: Invoice): string {
  return invoice.number ?? `LM-${invoice.id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

function statusClass(status: string | null): string {
  switch (status) {
    case "paid":
      return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400";
    case "sent":
      return "bg-[#E2B4CC]/25 text-[#7E4E68] dark:bg-[#E2B4CC]/15 dark:text-[#E2B4CC]";
    case "overdue":
      return "bg-red-500/15 text-red-600 dark:text-red-400";
    default:
      return "bg-[#151115]/10 text-[#151115]/70 dark:bg-white/10 dark:text-white/75";
  }
}

export default function AnalyticsPage() {
  const t = useTranslations();
  const locale = useLocale();
  const ws = useWorkspaceGate();

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [fb, setFb] = useState<FeedbackState>(null);

  const load = useCallback(
    async (workspaceId: string) => {
      setFb(null);
      setLoading(true);
      try {
        let invoiceResult: QueryResult = await supabase
          .from("invoices")
          .select("id,number,amount,status,client_id,created_at")
          .eq("workspace_id", workspaceId)
          .order("created_at", { ascending: false });
        if (invoiceResult.error && MISSING_COLUMN_CODES.includes(invoiceResult.error.code ?? "")) {
          invoiceResult = await supabase
            .from("invoices")
            .select("id,amount,status,client_id,created_at")
            .eq("workspace_id", workspaceId)
            .order("created_at", { ascending: false });
        }
        if (invoiceResult.error) throw invoiceResult.error;

        let taskResult: QueryResult = await supabase
          .from("tasks")
          .select("id,title,is_completed,created_at,client_id")
          .eq("workspace_id", workspaceId)
          .order("created_at", { ascending: false });
        if (taskResult.error && MISSING_COLUMN_CODES.includes(taskResult.error.code ?? "")) {
          taskResult = await supabase
            .from("tasks")
            .select("id,title,is_completed,created_at")
            .eq("workspace_id", workspaceId)
            .order("created_at", { ascending: false });
        }
        if (taskResult.error) throw taskResult.error;

        let clientResult: QueryResult = await supabase
          .from("clients")
          .select("id,name,status")
          .eq("workspace_id", workspaceId)
          .order("name", { ascending: true });
        if (clientResult.error && MISSING_COLUMN_CODES.includes(clientResult.error.code ?? "")) {
          clientResult = await supabase
            .from("clients")
            .select("id,name")
            .eq("workspace_id", workspaceId)
            .order("name", { ascending: true });
        }
        if (clientResult.error) throw clientResult.error;

        setInvoices((invoiceResult.data ?? []) as unknown as Invoice[]);
        setTasks((taskResult.data ?? []) as unknown as Task[]);
        setClients((clientResult.data ?? []) as Client[]);
      } catch (loadError) {
        setFb({ kind: "error", label: t("err_load"), raw: rawReason(loadError) });
      } finally {
        setLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    if (!ws?.id) return; // WS-GATE
    void load(ws.id);
  }, [ws?.id, load]);

  const metrics = useMemo(() => {
    const paid = invoices
      .filter((invoice) => invoice.status === "paid")
      .reduce((sum, invoice) => sum + Number(invoice.amount ?? 0), 0);
    const pending = invoices
      .filter((invoice) => invoice.status !== "paid" && invoice.status !== "archived")
      .reduce((sum, invoice) => sum + Number(invoice.amount ?? 0), 0);
    const completed = tasks.filter((task) => task.is_completed).length;
    const completion = tasks.length > 0 ? (completed / tasks.length) * 100 : 0;
    const activeClients = clients.filter((client) => client.status !== "blocked").length;
    return { paid, pending, completed, completion, activeClients };
  }, [invoices, tasks, clients]);

  const breakdown = useMemo(() => {
    const rows = clients.map((client) => {
      const clientInvoices = invoices.filter((invoice) => invoice.client_id === client.id);
      const paid = clientInvoices
        .filter((invoice) => invoice.status === "paid")
        .reduce((sum, invoice) => sum + Number(invoice.amount ?? 0), 0);
      const pending = clientInvoices
        .filter((invoice) => invoice.status !== "paid" && invoice.status !== "archived")
        .reduce((sum, invoice) => sum + Number(invoice.amount ?? 0), 0);
      const taskCount = tasks.filter((task) => task.client_id === client.id).length;
      return { id: client.id, name: client.name, paid, pending, taskCount };
    });
    return rows.sort((a, b) => b.paid + b.pending - (a.paid + a.pending));
  }, [clients, invoices, tasks]);

  const monthly = useMemo(() => {
    const now = new Date();
    const buckets = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
      return {
        key: `${date.getFullYear()}-${date.getMonth()}`,
        label: date.toLocaleDateString(locale, { month: "short" }),
        paid: 0,
        pending: 0,
      };
    });
    const map = new Map(buckets.map((bucket) => [bucket.key, bucket]));

    for (const invoice of invoices) {
      if (!invoice.created_at) continue;
      const date = new Date(invoice.created_at);
      if (Number.isNaN(date.getTime())) continue;
      const bucket = map.get(`${date.getFullYear()}-${date.getMonth()}`);
      if (!bucket) continue;
      const amount = Number(invoice.amount ?? 0);
      if (invoice.status === "paid") bucket.paid += amount;
      else if (invoice.status !== "archived") bucket.pending += amount;
    }

    return buckets;
  }, [invoices, locale]);

  const maxValue = Math.max(1, ...breakdown.map((row) => row.paid + row.pending));
  const monthlyMax = Math.max(1, ...monthly.map((bucket) => bucket.paid + bucket.pending));
  const recentInvoices = invoices.slice(0, 5);
  const recentTasks = tasks.slice(0, 5);

  if (!ws?.id || loading) {
    return (
      <div className={`h-64 animate-pulse rounded-2xl border ${HAIRLINE} bg-[#E2D8E0]/40 dark:bg-[#E2B4CC]/5`} />
    );
  }

  const cards = [
    {
      key: "kpi_total_paid",
      sub: t("kpi_total_paid_sub"),
      value: formatMoney(metrics.paid, locale),
    },
    {
      key: "kpi_unpaid_drafts",
      sub: t("kpi_unpaid_drafts_sub"),
      value: formatMoney(metrics.pending, locale),
    },
    {
      key: "kpi_active_clients",
      sub: t("kpi_active_clients_sub"),
      value: String(metrics.activeClients),
    },
  ];

  return (
    <TierGate requiredTier="pipeline" featureKey="analytics">
      <h1 className="text-2xl font-light tracking-[-0.025em] text-[#151115] sm:text-3xl dark:text-[#F8F4F7]">
        {t("analytics")}
      </h1>
      {fb && (
        <div className="mt-4">
          <FeedbackBanner kind={fb.kind} label={fb.label} raw={fb.raw} onRetry={fb.onRetry} />
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <div key={card.key} className={`rounded-2xl border p-5 ${WINDOW}`}>
            <p className={PANE_LABEL}>{t(card.key)}</p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#151115] dark:text-[#F8F2F6]">
              {card.value}
            </p>
            <p className={`mt-1 text-xs leading-5 ${MUTED_TEXT}`}>{card.sub}</p>
          </div>
        ))}
      </div>

      <section className={`mt-6 rounded-2xl border p-5 ${WINDOW}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={PANE_LABEL}>{t("monthly_revenue")}</p>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#7E4E68] dark:bg-[#E2B4CC]" />
              <span className={MUTED_TEXT}>{t("legend_paid")}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#7E4E68]/30 dark:bg-[#E2B4CC]/30" />
              <span className={MUTED_TEXT}>{t("legend_pending")}</span>
            </span>
          </div>
        </div>

        <div className="mt-5 flex gap-2 sm:gap-3">
          <div className="flex h-40 flex-col justify-between pb-5 text-right">
            <span className={`font-mono text-xs tabular-nums ${MUTED_TEXT}`}>{axisMoney(monthlyMax)}</span>
            <span className={`font-mono text-xs tabular-nums ${MUTED_TEXT}`}>{axisMoney(monthlyMax / 2)}</span>
            <span className={`font-mono text-xs tabular-nums ${MUTED_TEXT}`}>$0</span>
          </div>
          <div className="relative min-w-0 flex-1">
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-40">
              <div className="absolute inset-x-0 top-0 border-b border-dashed border-[#E2B4CC]/15" />
              <div className="absolute inset-x-0 top-1/2 border-b border-dashed border-[#E2B4CC]/15" />
              <div className="absolute inset-x-0 bottom-0 border-b border-dashed border-[#E2B4CC]/15" />
            </div>
            <div className="relative flex items-end justify-between gap-2 sm:gap-3">
          {monthly.map((bucket) => (
            <div
              key={bucket.key}
              className="group relative flex min-w-0 flex-1 flex-col items-center justify-end gap-2"
            >
              <div className="relative flex h-40 w-full max-w-14 items-end justify-center">
                <div
                  className="flex h-full w-full flex-col justify-end overflow-hidden rounded-t-md"
                  title={`${t("legend_paid")}: ${formatMoney(bucket.paid, locale)} · ${t("legend_pending")}: ${formatMoney(bucket.pending, locale)}`}
                >
                  <span
                    className="w-full bg-[#7E4E68]/30 dark:bg-[#E2B4CC]/30"
                    style={{ height: `${(bucket.pending / monthlyMax) * 100}%` }}
                  />
                  <span
                    className="w-full bg-[#7E4E68] dark:bg-[#E2B4CC]"
                    style={{ height: `${(bucket.paid / monthlyMax) * 100}%` }}
                  />
                </div>
                <div className="pointer-events-none absolute bottom-full z-10 mb-1 hidden w-max max-w-[11rem] rounded-lg border border-[#E2B4CC]/30 bg-[#FFFFFF] p-2 text-left shadow-xl group-hover:block dark:bg-[#1E161E]">
                  <p className="font-mono text-[10px] tabular-nums text-[#151115] dark:text-[#F8F2F6]">
                    {t("legend_paid")}: {formatMoney(bucket.paid, locale)}
                  </p>
                  <p className="font-mono text-[10px] tabular-nums text-[#7E4E68] dark:text-[#E2B4CC]">
                    {t("legend_pending")}: {formatMoney(bucket.pending, locale)}
                  </p>
                </div>
              </div>
              <span className={`font-mono text-[10px] tabular-nums ${MUTED_TEXT}`}>
                {bucket.label}
              </span>
            </div>
          ))}
</div>
          </div>
        </div>

        {monthly.every((bucket) => bucket.paid + bucket.pending === 0) && (
          <p className={`mt-3 text-xs ${MUTED_TEXT}`}>{t("no_revenue")}</p>
        )}
      </section>

      <section className={`mt-6 rounded-2xl border p-5 ${WINDOW}`}>
        <p className={PANE_LABEL}>{t("client_breakdown")}</p>
        {breakdown.length === 0 ? (
          <p className={`mt-3 text-sm ${MUTED_TEXT}`}>{t("empty_clients")}</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-4">
            {breakdown.map((row) => (
              <li key={row.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="min-w-0 truncate text-sm font-semibold text-[#151115] dark:text-[#F8F2F6]">
                    {row.name}
                  </span>
                  <span className={`font-mono text-xs tabular-nums ${MUTED_TEXT}`}>
                    {formatMoney(row.paid, locale)} · {row.taskCount}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E2B4CC]/15">
                  <div className="flex h-full">
                    <span
                      className="h-full bg-[#7E4E68] dark:bg-[#E2B4CC]"
                      style={{ width: `${(row.paid / maxValue) * 100}%` }}
                    />
                    <span
                      className="h-full bg-[#7E4E68]/40 dark:bg-[#E2B4CC]/40"
                      style={{ width: `${(row.pending / maxValue) * 100}%` }}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className={`rounded-2xl border p-5 ${WINDOW}`}>
          <p className={PANE_LABEL}>{t("recent_billing")}</p>
          {recentInvoices.length === 0 ? (
            <p className={`mt-3 text-sm ${MUTED_TEXT}`}>{t("no_invoices_yet")}</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {recentInvoices.map((invoice) => (
                <li
                  key={invoice.id}
                  className="flex items-center gap-3 rounded-lg border border-[#E2B4CC]/20 px-3 py-2"
                >
                  <span className="min-w-0 flex-1 truncate font-mono text-xs font-semibold tabular-nums text-[#7E4E68] dark:text-[#E2B4CC]">
                    {invoiceLabel(invoice)}
                  </span>
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#151115] dark:text-[#F8F2F6]">
                    {formatMoney(Number(invoice.amount ?? 0), locale)}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusClass(invoice.status)}`}>
                    {t(`status_${invoice.status ?? "draft"}`)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`rounded-2xl border p-5 ${WINDOW}`}>
          <p className={PANE_LABEL}>{t("task_progress")}</p>
          <p className="mt-2 font-mono text-lg font-semibold tabular-nums text-[#151115] dark:text-[#F8F2F6]">
            {metrics.completed}/{tasks.length}
          </p>
          {recentTasks.length === 0 ? (
            <p className={`mt-2 text-sm ${MUTED_TEXT}`}>{t("no_activity")}</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {recentTasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center gap-2 rounded-lg border border-[#E2B4CC]/20 px-3 py-2"
                >
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      task.is_completed
                        ? "bg-[#7E4E68] dark:bg-[#E2B4CC]"
                        : "bg-[#E2B4CC]/40"
                    }`}
                  />
                  <span
                    className={`min-w-0 flex-1 truncate text-xs ${
                      task.is_completed
                        ? `line-through ${MUTED_TEXT}`
                        : "text-[#151115] dark:text-[#F8F2F6]"
                    }`}
                  >
                    {task.title ?? t("tasks.empty")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </TierGate>
  );
}
