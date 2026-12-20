"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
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
import AttachedNotes from "@/app/components/AttachedNotes";
import InvoiceModal, { type EditableInvoice } from "./InvoiceModal";
import InvoicePrintSheet, { type PrintableInvoice } from "./InvoicePrintSheet";
import InvoiceApprovals from "./InvoiceApprovals";
import { parseInvoiceLines } from "@/lib/collab";
import {
  ensureInvoiceShareToken,
  setInvoiceShareEnabled,
  type ApprovalState,
} from "@/lib/sharing";
import { useWorkspaceGate } from "../useWorkspaceData";

type InvoiceRow = EditableInvoice & {
  number: string | null;
  created_at?: string | null;
  share_token?: string | null;
  share_enabled?: boolean | null;
  approved_at?: string | null;
  approved_by?: string | null;
};

type ClientRow = { id: string; name: string; email: string | null };

type View =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready" };

type Tab = "active" | "archived";

// `number`, `line_items`, `issue_date`, and `notes` come from the SQL
// migrations. Reads fall back to the legacy columns until they are applied.
const INVOICE_COLUMNS =
  "id,number,amount,status,due_date,client_id,line_items,issue_date,notes,created_at,share_token,share_enabled,approved_at,approved_by,current_version,billing_contact_email,approval_state";
const INVOICE_COLUMNS_LEGACY = "id,amount,status,due_date,client_id,created_at";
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
      return `bg-[#151115]/15 text-[#151115] dark:bg-[#D8A8D3]/10 dark:text-[#F8F4F7]`;
    case "overdue":
      return "bg-red-500/15 text-red-700 dark:text-red-400";
    default:
      return "bg-[#151115]/10 text-[#151115]/70 dark:bg-[#D8A8D3]/10 dark:text-white/75";
  }
}

function approvalStateOf(value: string | null | undefined): ApprovalState {
  if (
    value === "pending_verification" ||
    value === "approved" ||
    value === "needs_reapproval"
  ) {
    return value;
  }
  return "none";
}

function approvalStateKey(state: ApprovalState): string {
  if (state === "pending_verification") return "approval_pending_verification";
  if (state === "approved") return "approval_verified";
  if (state === "needs_reapproval") return "approval_needs_reapproval";
  return "approval_none";
}

function approvalStateClass(state: ApprovalState): string {
  if (state === "approved") {
    return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400";
  }
  if (state === "needs_reapproval") {
    return "bg-red-500/15 text-red-600 dark:text-red-400";
  }
  if (state === "pending_verification") {
    return "bg-[#85587D]/15 text-[#7E4E68] dark:bg-[#E2B4CC]/15 dark:text-[#E2B4CC]";
  }
  return "bg-[#151115]/10 text-[#151115]/70 dark:bg-[#D8A8D3]/10 dark:text-white/75";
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
          <div className="h-full rounded-2xl bg-[#E2D8E0]/50 dark:bg-[#D8A8D3]/5" />
        </li>
      ))}
    </ul>
  );
}

const ACTION =
  "inline-flex min-h-11 items-center rounded-md border border-[#E2B4CC]/40 px-2.5 py-1 text-[11px] font-semibold text-[#7E4E68] transition-colors duration-200 hover:bg-[#E2B4CC]/10 sm:min-h-0 dark:text-[#E2B4CC]";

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
  const [clientEmails, setClientEmails] = useState<Record<string, string>>({});
  const [view, setView] = useState<View>({ status: "loading" });
  const [fb, setFb] = useState<FeedbackState>(null);
  const [openNotesId, setOpenNotesId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("active");
  const [editing, setEditing] = useState<InvoiceRow | null>(null);
  const [approvalsForId, setApprovalsForId] = useState<string | null>(null);
  const [printing, setPrinting] = useState<InvoiceRow | null>(null);
  const [shareBusyId, setShareBusyId] = useState<string | null>(null);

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
      const names: Record<string, string> = {};
      const emails: Record<string, string> = {};
      if (clientIds.length > 0) {
        const { data: clients, error: clientsError } = await supabase
          .from("clients")
          .select("id,name,email")
          .in("id", clientIds);
        if (clientsError) throw clientsError;
        for (const client of (clients ?? []) as ClientRow[]) {
          names[client.id] = client.name;
          if (client.email) emails[client.id] = client.email;
        }
      }

      setClientNames(names);
      setClientEmails(emails);
      setRows(invoices);
      setView({ status: "ready" });
    } catch (loadError) {
      setView({ status: "error", message: rawReason(loadError) });
    }
  }, [ws?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  // Print only after the sheet has mounted; `afterprint` closes the preview.
  useEffect(() => {
    if (!printing) return;
    function after() {
      setPrinting(null);
    }
    window.addEventListener("afterprint", after);
    const frame = requestAnimationFrame(() => window.print());
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("afterprint", after);
    };
  }, [printing]);

  function openCreate() {
    router.push("/dashboard/invoices?new=1", { scroll: false });
  }

  function closeCreate() {
    router.replace("/dashboard/invoices", { scroll: false });
  }

  async function setArchived(row: InvoiceRow, archived: boolean) {
    setFb(null);
    try {
      const { error } = await supabase
        .from("invoices")
        .update({ status: archived ? "archived" : "draft" })
        .eq("id", row.id);
      if (error) throw error;
      await load();
    } catch (archiveError) {
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(archiveError) });
    }
  }

  async function remove(row: InvoiceRow): Promise<boolean> {
    if (!window.confirm(t("sure"))) return false;
    setFb(null);
    try {
      const { error } = await supabase.from("invoices").delete().eq("id", row.id);
      if (error) throw error;
      setRows((current) => current.filter((entry) => entry.id !== row.id));
      return true;
    } catch (deleteError) {
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(deleteError) });
      return false;
    }
  }

  if (!ws?.id) {
    return <div className={`mt-8 h-40 animate-pulse rounded-2xl ${HAIRLINE} bg-[#E2D8E0]/40 dark:bg-[#D8A8D3]/5`} />; // WS-GATE
  }

  const visibleRows = rows.filter((row) =>
    tab === "archived" ? row.status === "archived" : row.status !== "archived",
  );
  const approvalsInvoice = approvalsForId
    ? rows.find((row) => row.id === approvalsForId) ?? null
    : null;

  async function generateTempLink(row: InvoiceRow) {
    setFb(null);
    setShareBusyId(row.id);
    try {
      const token = await ensureInvoiceShareToken(
        row.id,
        row.share_token ?? null,
      );
      try {
        await navigator.clipboard.writeText(
          `${window.location.origin}/i/${token}`,
        );
      } catch {
        /* clipboard may be blocked; link still generated */
      }
      const patch = { share_token: token, share_enabled: true };
      setRows((current) =>
        current.map((item) => (item.id === row.id ? { ...item, ...patch } : item)),
      );
      setPrinting((current) =>
        current && current.id === row.id ? { ...current, ...patch } : current,
      );
      setFb({ kind: "success", label: t("temp_link_copied") });
    } catch (shareError) {
      console.error("[invoices] temp link failed", shareError);
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(shareError) });
    } finally {
      setShareBusyId(null);
    }
  }

  async function disableTempLink(row: InvoiceRow) {
    setFb(null);
    setShareBusyId(row.id);
    try {
      await setInvoiceShareEnabled(row.id, false);
      setRows((current) =>
        current.map((item) =>
          item.id === row.id ? { ...item, share_enabled: false } : item,
        ),
      );
      setPrinting((current) =>
        current && current.id === row.id
          ? { ...current, share_enabled: false }
          : current,
      );
      setFb({ kind: "success", label: t("saved") });
    } catch (shareError) {
      console.error("[invoices] disable link failed", shareError);
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(shareError) });
    } finally {
      setShareBusyId(null);
    }
  }

  const printable: PrintableInvoice | null = printing
    ? {
        number: invoiceNumber(printing),
        clientName:
          (printing.client_id && clientNames[printing.client_id]) || t("no_client"),
        clientEmail: printing.client_id ? clientEmails[printing.client_id] ?? null : null,
        issueDate: printing.issue_date ?? printing.created_at ?? null,
        dueDate: printing.due_date,
        items: parseInvoiceLines(printing.line_items),
        total: Number(printing.amount ?? 0),
        notes: printing.notes ?? null,
        approvalState: printing.approval_state ?? "none",
      }
    : null;

  return (
    <TierGate requiredTier="pipeline" featureKey="invoices">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-sans text-2xl font-light tracking-[-0.025em] text-[#151115] sm:text-3xl dark:text-[#F8F4F7]">
            {t("invoices")}
          </h1>
          <span className="rounded-full border border-[#E2B4CC]/40 px-2.5 py-1 text-[11px] font-semibold text-[#7E4E68] dark:text-[#E2B4CC]">
            {t("free_beta")}
          </span>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className={`inline-flex items-center gap-2 rounded-md bg-[#85587D] px-6 py-2.5 text-sm font-semibold text-[#120D11] transition-all duration-200 hover:opacity-90 dark:bg-[#D8A8D3] dark:text-[#120D11] dark:hover:opacity-100 dark:hover:brightness-95 ${FOCUS_ROW}`}
        >
          <PlusIcon />
          {t("new_invoice")}
        </button>
      </div>

      <div className="mt-5 inline-flex overflow-hidden rounded-full border border-[#E2B4CC]/40">
        {(["active", "archived"] as Tab[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            aria-pressed={tab === key}
            className={`px-3 py-1 text-xs font-semibold transition-colors duration-200 ${
              tab === key
                ? "bg-[#85587D] text-[#120D11] dark:bg-[#D8A8D3] dark:text-[#120D11]"
                : "text-[#151115]/80 hover:bg-[#151115]/5 dark:text-white/75 dark:hover:bg-[#271D27]"
            }`}
          >
            {key === "active" ? t("active") : t("archived")}
          </button>
        ))}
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

      {view.status === "ready" && visibleRows.length === 0 && (
        <div className={`mt-8 rounded-2xl border border-dashed p-10 text-center ${HAIRLINE}`}>
          <p className={`text-sm ${MUTED_TEXT}`}>{t("no_invoices_yet")}</p>
        </div>
      )}

      {view.status === "ready" && visibleRows.length > 0 && (
        <ul className="mt-8 flex flex-col gap-3">
          {visibleRows.map((row) => (
            <li key={row.id} className={`rounded-2xl border p-5 ${WINDOW}`}>
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                <div className="min-w-0">
                  <p className={`font-mono text-xs tabular-nums ${MUTED_TEXT}`}>
                    {invoiceNumber(row)}
                  </p>
                  <p className="truncate text-base font-semibold text-[#151115] dark:text-[#F8F4F7]">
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
                  <span className="font-mono text-base font-semibold tabular-nums text-[#151115] dark:text-[#F8F4F7]">
                    {formatMoney(row.amount)}
                  </span>
                  <span
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold ${statusClass(row.status)}`}
                  >
                    {t(statusKey(row.status))}
                  </span>
                  {approvalStateOf(row.approval_state) !== "none" ? (
                    <span
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold ${approvalStateClass(approvalStateOf(row.approval_state))}`}
                    >
                      {t(approvalStateKey(approvalStateOf(row.approval_state)))}
                    </span>
                  ) : row.approved_at ? (
                    <span className="rounded-md bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      {row.approved_by
                        ? t("approved_by", { name: row.approved_by })
                        : t("approved")}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditing(row)}
                  className={ACTION}
                >
                  {t("edit_invoice")}
                </button>
                <button
                  type="button"
                  onClick={() => setApprovalsForId(row.id)}
                  className={ACTION}
                >
                  {t("approvals")}
                </button>
                <button
                  type="button"
                  onClick={() => void setArchived(row, row.status !== "archived")}
                  className={ACTION}
                >
                  {row.status === "archived" ? t("unarchive") : t("archive")}
                </button>
                <button type="button" onClick={() => setPrinting(row)} className={ACTION}>
                  {t("print_pdf")}
                </button>
                <button
                  type="button"
                  disabled={shareBusyId === row.id}
                  onClick={() => void generateTempLink(row)}
                  className={`${ACTION} disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  {row.share_enabled ? t("temp_link") : t("temp_link")}
                </button>
                {row.share_enabled && (
                  <button
                    type="button"
                    disabled={shareBusyId === row.id}
                    onClick={() => void disableTempLink(row)}
                    className="rounded-md border border-red-500/40 px-2.5 py-1 text-[11px] font-semibold text-red-600 transition-colors duration-200 hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50 dark:text-red-400"
                  >
                    {t("disable_link")}
                  </button>
                )}
                {(row.status ?? "draft") === "draft" && (
                  <button
                    type="button"
                    onClick={() => void remove(row)}
                    className="rounded-md border border-red-500/40 px-2.5 py-1 text-[11px] font-semibold text-red-600 transition-colors duration-200 hover:bg-red-500/10 dark:text-red-400"
                  >
                    {t("delete")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setOpenNotesId((current) => (current === row.id ? null : row.id))
                  }
                  aria-expanded={openNotesId === row.id}
                  className={`ms-auto ${ACTION}`}
                >
                  {t("attached_notes")}
                </button>
              </div>

              {openNotesId === row.id && (
                <AttachedNotes
                  workspaceId={ws.id}
                  clientId={row.client_id}
                  invoiceId={row.id}
                  className="mt-3 border-t border-[#E2B4CC]/25 pt-3"
                />
              )}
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

      {approvalsInvoice && (
        <InvoiceApprovals
          invoiceId={approvalsInvoice.id}
          invoiceNumber={invoiceNumber(approvalsInvoice)}
          currentVersion={approvalsInvoice.current_version ?? 1}
          onClose={() => setApprovalsForId(null)}
          onChanged={() => void load()}
        />
      )}

      {editing && (
        <InvoiceModal
          workspaceId={ws.id}
          invoice={editing}
          amendmentMode
          onClose={() => setEditing(null)}
          onDelete={
            (editing.status ?? "draft") === "draft"
              ? () => {
                  void remove(editing).then((deleted) => {
                    if (deleted) setEditing(null);
                  });
                }
              : undefined
          }
          onSaved={() => {
            setEditing(null);
            setFb({ kind: "success", label: t("saved") });
            void load();
          }}
        />
      )}

      {printable &&
        printing &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="print-portal fixed inset-0 z-[80] overflow-y-auto bg-[#151115]/70 p-4">
            <div className="print-toolbar mx-auto mb-3 flex max-w-[820px] flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={shareBusyId === printing.id}
                onClick={() => void generateTempLink(printing)}
                className="inline-flex min-h-11 items-center rounded-md border border-white/30 px-4 py-2 text-sm font-semibold text-white transition-colors duration-200 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {printing.share_enabled
                  ? t("temp_link")
                  : t("generate_temp_link")}
              </button>
              {printing.share_enabled && (
                <button
                  type="button"
                  disabled={shareBusyId === printing.id}
                  onClick={() => void disableTempLink(printing)}
                  className="rounded-md border border-red-400/50 px-4 py-2 text-sm font-semibold text-red-200 transition-colors duration-200 hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {t("disable_link")}
                </button>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-11 items-center rounded-md bg-[#D8A8D3] px-4 py-2 text-sm font-semibold text-[#151115]"
              >
                {t("print_pdf")}
              </button>
              <button
                type="button"
                onClick={() => setPrinting(null)}
                className="inline-flex min-h-11 items-center rounded-md border border-white/30 px-4 py-2 text-sm font-semibold text-white"
              >
                {t("cancel")}
              </button>
            </div>
            <InvoicePrintSheet invoice={printable} />
          </div>,
          document.body,
        )}

      {fb && (
        <div className="fixed bottom-4 end-4 z-[90] w-[min(22rem,calc(100vw-2rem))]">
          <FeedbackBanner kind={fb.kind} label={fb.label} raw={fb.raw} onRetry={fb.onRetry} />
        </div>
      )}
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
