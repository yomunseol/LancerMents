"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { useClientTimer } from "@/app/components/useClientTimer";
import {
  ACCENT_TEXT,
  FOCUS_ROW,
  HAIRLINE,
  MUTED_TEXT,
  PANE_LABEL,
} from "@/app/components/dashboardStyles";
import { rawReason } from "@/app/components/FeedbackBanner";
import { useWorkspaceGate } from "./useWorkspaceData";

type ClientRow = {
  id: string;
  name: string;
  email: string | null;
  status: string | null;
  created_at: string;
};

const BADGE = `rounded-md border border-[#1E131B]/40 px-2.5 py-1 text-xs tracking-normal ${ACCENT_TEXT} dark:border-[#DF9EC0]/40`;

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function PlayIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
    </svg>
  );
}

// Right pane of the daily grid: pick a client, invoice them, run their timer.
// `query` comes from the daily grid search bar and filters the client list live.
export default function ClientPane({ query = "" }: { query?: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const ws = useWorkspaceGate();
  const workspaceId = ws?.id ?? "";
  const timer = useClientTimer(workspaceId);

  const [clients, setClients] = useState<ClientRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!workspaceId) return; // WS-GATE
    let active = true;
    setLoading(true);
    setFailed(null);
    (async () => {
      try {
        const { data, error } = await supabase
          .from("clients")
          .select("id,name,email,status,created_at")
          .eq("workspace_id", workspaceId)
          .order("name", { ascending: true });
        if (error) throw error;
        if (active) setClients((data ?? []) as ClientRow[]);
      } catch (loadError) {
        if (active) setFailed(rawReason(loadError));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [workspaceId, attempt]);

  const needle = query.trim().toLowerCase();
  const filtered = needle
    ? clients.filter(
        (client) =>
          client.name.toLowerCase().includes(needle) ||
          (client.email ?? "").toLowerCase().includes(needle),
      )
    : clients;

  const active = clients.find((client) => client.id === timer.clientId) ?? clients[0] ?? null;

  function pick(client: ClientRow) {
    if (timer.clientId !== client.id) timer.selectClient(client.id, client.name);
  }

  function handleToggle() {
    // Starting the timer with no client chosen runs it for the highlighted one.
    if (!timer.running && active && timer.clientId !== active.id) {
      timer.selectClient(active.id, active.name);
    }
    timer.toggle();
  }

  const invoiceHref = active
    ? `/dashboard/invoices?new=1&client=${encodeURIComponent(active.id)}`
    : "/dashboard/invoices?new=1";

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <p className={PANE_LABEL}>{t("grid.client")}</p>

      {loading ? (
        <div className="flex flex-col gap-2" aria-hidden="true">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-[52px] animate-pulse rounded-xl border border-[rgba(138,67,104,0.28)]/70 dark:border-[rgba(223,158,192,0.24)] dark:bg-[#DF9EC0]/5"
            />
          ))}
        </div>
      ) : failed ? (
        <div>
          <p role="alert" className={`text-sm ${MUTED_TEXT}`}>
            {t("err_load")}{" "}
            <span className="break-all font-mono text-xs text-red-600 dark:text-red-400">
              {failed}
            </span>
          </p>
          <button
            type="button"
            onClick={() => setAttempt((value) => value + 1)}
            className={`mt-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors duration-200 hover:bg-[#1E131B]/5 dark:hover:bg-[#171016]/10 ${HAIRLINE}`}
          >
            {t("retry")}
          </button>
        </div>
      ) : clients.length === 0 ? (
        <div className={`rounded-xl border p-4 ${HAIRLINE}`}>
          <p className="text-sm leading-6 text-[#1E131B]/80 dark:text-[#DF9EC0]/80">
            {t("empty_clients")}
          </p>
          <Link
            href="/dashboard/clients"
            className={`mt-2 inline-block text-sm font-semibold hover:underline ${ACCENT_TEXT} ${FOCUS_ROW}`}
          >
            {t("add_client")} →
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className={`rounded-xl border p-4 ${HAIRLINE}`}>
          <p className="text-sm leading-6 text-[#1E131B]/80 dark:text-[#DF9EC0]/80">
            {t("grid.no_results")}
          </p>
        </div>
      ) : (
        <ul
          className="flex max-h-[220px] flex-col gap-2 overflow-y-auto pr-1"
          style={{
            maskImage:
              "linear-gradient(to bottom, black calc(100% - 2.5rem), transparent)",
            WebkitMaskImage:
              "linear-gradient(to bottom, black calc(100% - 2.5rem), transparent)",
          }}
        >
          {filtered.map((client) => {
            const selected = client.id === active?.id;
            const statusKey = client.status ? `status_${client.status}` : null;
            const statusLabel =
              client.status && statusKey && t.has(statusKey)
                ? t(statusKey as "status_active")
                : client.status;

            return (
              <li key={client.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => pick(client)}
                  className={`flex w-full min-w-0 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors duration-200 ${FOCUS_ROW} ${
                    selected
                      ? "border-[#8A4368] bg-[#8A4368]/5 dark:border-[#DF9EC0] dark:bg-[#DF9EC0]/10"
                      : `hover:border-[#161615]/40 dark:hover:border-[#F2F0EB]/40 ${HAIRLINE}`
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#1E131B]/15 text-xs font-bold text-[#1E131B] dark:bg-[#DF9EC0]/10 dark:text-[#F6EFF4]"
                  >
                    {initials(client.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[#1E131B] dark:text-[#F6EFF4]">
                      {client.name}
                    </span>
                    <span className={`block truncate text-xs ${MUTED_TEXT}`}>
                      {client.email ?? "\u00A0"}
                    </span>
                  </span>
                  {statusLabel && <span className={`${BADGE} shrink-0`}>{statusLabel}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {active && (
        <dl key={active.id} className="flex animate-fade-up flex-col gap-3">
          <div className="flex items-baseline justify-between gap-4">
            <dt className={`${PANE_LABEL} shrink-0`}>{t("email")}</dt>
            <dd className="min-w-0 break-all text-right text-sm text-[#1E131B] dark:text-[#F6EFF4]">
              {active.email || "—"}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <dt className={`${PANE_LABEL} shrink-0`}>{t("grid.since")}</dt>
            <dd className="min-w-0 text-right font-mono text-sm tabular-nums text-[#1E131B] dark:text-[#F6EFF4]">
              {t("grid.client_since", {
                date: new Date(active.created_at).toLocaleDateString(locale, {
                  month: "short",
                  year: "numeric",
                }),
              })}
            </dd>
          </div>
        </dl>
      )}

      <div className="border-t border-dashed border-[#8A4368]/25 dark:border-[#DF9EC0]/25" />

      <Link
        href={invoiceHref}
        className={`flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-center text-sm font-semibold transition-colors duration-200 hover:bg-[#1E131B]/5 dark:hover:bg-[#DF9EC0]/10 ${ACCENT_TEXT} ${HAIRLINE} ${FOCUS_ROW}`}
      >
        {active
          ? t("grid.new_invoice_for", { client: active.name })
          : `${t("grid.new_invoice")} →`}
      </Link>

      <div className={`mt-auto flex items-center justify-between gap-3 border-t pt-4 ${HAIRLINE}`}>
        <div className="min-w-0">
          <p className={PANE_LABEL}>
            {timer.clientName
              ? t("time.billable", { client: timer.clientName })
              : t("time.billable_idle")}
          </p>
          <p className="truncate text-sm font-semibold text-[#1E131B] dark:text-[#F6EFF4]">
            {timer.clientName ?? active?.name ?? t("time.noClients")}
          </p>
        </div>
        <div className="flex min-w-0 shrink-0 items-center gap-2">
          <span
            role="timer"
            aria-live="off"
            className="whitespace-nowrap font-mono text-lg font-semibold tabular-nums text-[#8A4368] dark:text-[#DF9EC0]"
          >
            {timer.formatted}
          </span>
          <button
            type="button"
            onClick={handleToggle}
            aria-label={timer.running ? t("time.pause") : t("time.start")}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#8A4368] text-[#120D11] transition-all duration-200 hover:brightness-110 active:translate-y-px dark:bg-[#DF9EC0] dark:text-[#120D11] ${FOCUS_ROW} ${
              timer.running ? "animate-pulse ring-2 ring-[#8A4368]/40 dark:ring-[#DF9EC0]/40" : ""
            }`}
          >
            {timer.running ? <PauseIcon /> : <PlayIcon />}
          </button>
          <Link
            href="/dashboard/time"
            className={`text-xs tracking-normal ${MUTED_TEXT} transition-opacity duration-200 hover:opacity-100 ${FOCUS_ROW} rounded`}
          >
            {t("time.view")}
          </Link>
        </div>
      </div>
    </div>
  );
}
