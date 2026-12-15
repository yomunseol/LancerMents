"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { formatDate } from "@/lib/format";
import TierGate from "@/app/components/TierGate";
import DatePicker from "@/app/components/DatePicker";
import TaskFolderPickerModal from "@/app/components/TaskFolderPickerModal";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";
import {
  FOCUS_ROW,
  HAIRLINE,
  MUTED_TEXT,
  PANE_LABEL,
  WINDOW,
} from "@/app/components/dashboardStyles";
import { useWorkspaceGate } from "../useWorkspaceData";

type Status = "planned" | "active" | "ready";

type OrganizerItem = {
  id: string;
  title: string;
  client_id: string | null;
  category: string | null;
  rate: number | null;
  status: string | null;
  notes: string | null;
  due_date: string | null;
  additional_info: string | null;
};

type Client = { id: string; name: string };

const STATUSES: Status[] = ["planned", "active", "ready"];
const MISSING_TABLE_CODES = ["42P01", "PGRST205"];

function formatMoney(amount: number | null, locale: string): string {
  return `$${Number(amount ?? 0).toLocaleString(locale || "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

type DraftInvoice = {
  id: string;
  number: string | null;
  amount: number | null;
  status: string | null;
  client_id: string | null;
  line_items: unknown;
  notes: string | null;
};

type StoredLine = { label: string; qty: number; unit_price: number; amount: number };

type ToastState = { id: number; message: string; href?: string };

function invoiceNumber(row: { id: string; number?: string | null }): string {
  if (row.number) return row.number;
  return `LM-${row.id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

// Accepts a jsonb array, a JSON string, or nullish, and reads either `label`
// (our modal) or `description` (legacy rows) so stored lines are preserved.
function parseLineItems(value: unknown): StoredLine[] {
  let source: unknown = value;
  if (typeof source === "string") {
    try {
      source = JSON.parse(source);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(source)) return [];

  const lines: StoredLine[] = [];
  for (const entry of source) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as {
      label?: unknown;
      description?: unknown;
      amount?: unknown;
      qty?: unknown;
      unit_price?: unknown;
    };
    const label =
      typeof record.label === "string"
        ? record.label
        : typeof record.description === "string"
          ? record.description
          : "";
    const parsedAmount =
      typeof record.amount === "number" ? record.amount : Number(record.amount ?? 0);
    const amount = Number.isFinite(parsedAmount) ? parsedAmount : 0;
    const rawQty = record.qty;
    const rawUnit = record.unit_price;
    const hasQty =
      rawQty !== undefined && rawQty !== null && rawQty !== "" &&
      Number.isFinite(Number(rawQty)) && Number(rawQty) > 0;
    const hasUnit =
      rawUnit !== undefined && rawUnit !== null && rawUnit !== "" &&
      Number.isFinite(Number(rawUnit));
    if (hasQty && hasUnit) {
      const qty = Number(rawQty);
      const unitPrice = Number(rawUnit);
      lines.push({
        label,
        qty,
        unit_price: unitPrice,
        amount: Math.round(qty * unitPrice * 100) / 100,
      });
    } else if (label || Number.isFinite(parsedAmount)) {
      lines.push({ label, qty: 1, unit_price: amount, amount });
    }
  }
  return lines;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

const NUMBER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function generateInvoiceNumber(): string {
  let suffix = "";
  for (let index = 0; index < 6; index += 1) {
    suffix += NUMBER_ALPHABET[Math.floor(Math.random() * NUMBER_ALPHABET.length)];
  }
  return `LM-${suffix}`;
}

function statusClass(status: string | null): string {
  switch (status) {
    case "active":
      return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400";
    case "ready":
      return "bg-[#E2B4CC]/20 text-[#7E4E68] dark:text-[#E2B4CC]";
    default:
      return "bg-[#151115]/10 text-[#151115]/70 dark:bg-white/10 dark:text-white/75";
  }
}

type DropdownOption = { value: string; label: string };

function ChevronDown({ className = "h-4 w-4 shrink-0 text-[#C4B0BC]" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function CloseIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

function Dropdown({
  value,
  options,
  onChange,
  ariaLabel,
  variant = "field",
  disabled,
}: {
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  variant?: "field" | "pill";
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const selected = options.find((option) => option.value === value);

  const triggerClass =
    variant === "pill"
      ? `inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${statusClass(value)} ${FOCUS_ROW}`
      : "relative inline-flex w-full items-center justify-between gap-2 rounded-lg border border-[#E2B4CC]/25 bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#151115] transition-colors duration-200 hover:border-[#7E4E68]/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7E4E68]/40 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#261C26] dark:text-[#F8F2F6] dark:hover:border-[#E2B4CC]/50";

  return (
    <div ref={wrapper} className={variant === "pill" ? "relative shrink-0" : "relative w-full"}>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        disabled={disabled}
        className={triggerClass}
      >
        <span className="truncate">{selected?.label ?? ""}</span>
        <ChevronDown
          className={variant === "pill" ? "h-3 w-3 shrink-0" : "h-4 w-4 shrink-0 text-[#C4B0BC]"}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className="absolute right-0 z-50 mt-1.5 w-full min-w-[160px] rounded-xl border border-[#E2B4CC]/30 bg-[#FFFFFF] p-1 shadow-xl dark:bg-[#1E161E]"
        >
          {options.map((option) => {
            const active = option.value === value;
            return (
              <li key={option.value || "none"}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    setOpen(false);
                    onChange(option.value);
                  }}
                  className={`block w-full truncate rounded-lg px-3 py-1.5 text-left text-sm transition-colors duration-200 ${
                    active
                      ? "bg-[#E2B4CC]/20 font-semibold text-[#7E4E68] dark:text-[#E2B4CC]"
                      : "text-[#151115] hover:bg-[#E2B4CC]/10 dark:text-[#F8F2F6]"
                  }`}
                >
                  {option.label}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function OrganizerPage() {
  const t = useTranslations();
  const locale = useLocale();
  const ws = useWorkspaceGate();

  const [items, setItems] = useState<OrganizerItem[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [supported, setSupported] = useState(true);
  const [loading, setLoading] = useState(true);
  const [fb, setFb] = useState<FeedbackState>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [rate, setRate] = useState("");
  const [status, setStatus] = useState<Status>("planned");
  const [clientId, setClientId] = useState("");
  const [notes, setNotes] = useState("");
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [additionalInfo, setAdditionalInfo] = useState("");
  const [showMoreDetails, setShowMoreDetails] = useState(false);

  const [gridItem, setGridItem] = useState<OrganizerItem | null>(null);
  const [invoiceItem, setInvoiceItem] = useState<OrganizerItem | null>(null);
  const [draftInvoices, setDraftInvoices] = useState<DraftInvoice[]>([]);
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
  const [invoiceBusy, setInvoiceBusy] = useState<"merge" | "create" | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const load = useCallback(async (workspaceId: string) => {
    setFb(null);
    setLoading(true);
    try {
      const [itemResult, clientResult] = await Promise.all([
        supabase
          .from("organizer_items")
          .select(
            "id,title,client_id,category,rate,status,notes,due_date,additional_info",
          )
          .eq("workspace_id", workspaceId)
          .order("created_at", { ascending: false }),
        supabase
          .from("clients")
          .select("id,name")
          .eq("workspace_id", workspaceId)
          .order("name", { ascending: true }),
      ]);

      setClients((clientResult.data ?? []) as Client[]);

      if (itemResult.error) {
        if (MISSING_TABLE_CODES.includes(itemResult.error.code ?? "")) {
          setItems([]);
          setSupported(false);
          setFb({
            kind: "error",
            label: t("err_load"),
            raw: itemResult.error.message,
          });
          return;
        }
        throw itemResult.error;
      }

      setItems((itemResult.data ?? []) as OrganizerItem[]);
      setSupported(true);
    } catch (loadError) {
      setFb({ kind: "error", label: t("err_load"), raw: rawReason(loadError) });
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (!ws?.id) return; // WS-GATE
    void load(ws.id);
  }, [ws?.id, load]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 8000);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    if (!invoiceItem) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !invoiceBusy) setInvoiceItem(null);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [invoiceItem, invoiceBusy]);

  const clientName = useMemo(() => {
    const map = new Map(clients.map((client) => [client.id, client.name]));
    return (id: string | null) => (id ? map.get(id) ?? "" : "");
  }, [clients]);

  async function addItem(event: React.FormEvent) {
    event.preventDefault();
    if (!ws?.id || saving) return;
    const name = title.trim();
    if (!name) return;

    setSaving(true);
    setFb(null);
    try {
      const { data, error } = await supabase
        .from("organizer_items")
        .insert({
          workspace_id: ws.id,
          title: name,
          client_id: clientId || null,
          category: category.trim() || null,
          rate: Number(rate) || 0,
          status,
          notes: notes.trim() || null,
          due_date: dueDate || null,
          additional_info: additionalInfo.trim() || null,
        })
        .select(
          "id,title,client_id,category,rate,status,notes,due_date,additional_info",
        )
        .single();
      if (error) throw error;

      setItems((current) => [data as OrganizerItem, ...current]);
      setTitle("");
      setCategory("");
      setRate("");
      setClientId("");
      setNotes("");
      setDueDate(null);
      setAdditionalInfo("");
      setShowMoreDetails(false);
      setStatus("planned");
      setFb({ kind: "success", label: t("saved") });
    } catch (saveError) {
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(saveError) });
    } finally {
      setSaving(false);
    }
  }

  async function loadDraftInvoices(workspaceId: string) {
    setDraftLoading(true);
    setDraftError(null);
    try {
      const { data, error } = await supabase
        .from("invoices")
        .select("id,number,amount,status,client_id,line_items,notes")
        .eq("workspace_id", workspaceId)
        .eq("status", "draft")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setDraftInvoices((data ?? []) as DraftInvoice[]);
    } catch (loadError) {
      setDraftInvoices([]);
      setDraftError(rawReason(loadError));
    } finally {
      setDraftLoading(false);
    }
  }

  function openSendInvoice(item: OrganizerItem) {
    if (busyId) return;
    setInvoiceItem(item);
    setSelectedInvoiceId("");
    setDraftError(null);
    setDraftInvoices([]);
    if (ws?.id) void loadDraftInvoices(ws.id);
  }

  function closeSendInvoice() {
    if (invoiceBusy) return;
    setInvoiceItem(null);
    setSelectedInvoiceId("");
    setDraftError(null);
  }

  async function mergeIntoInvoice() {
    if (!invoiceItem || !ws?.id || !selectedInvoiceId || invoiceBusy) return;
    const target = draftInvoices.find((row) => row.id === selectedInvoiceId);
    if (!target) return;

    const item = invoiceItem;
    setInvoiceBusy("merge");
    setDraftError(null);
    try {
      const amount = Number(item.rate ?? 0);
      const nextLines = [
        ...parseLineItems(target.line_items),
        { label: item.title, qty: 1, unit_price: amount, amount },
      ];
      const total = roundMoney(nextLines.reduce((sum, line) => sum + line.amount, 0));
      const extraNote = item.additional_info?.trim();
      const patch: Record<string, unknown> = {
        line_items: nextLines,
        amount: total,
      };
      if (extraNote) {
        patch.notes = [target.notes?.trim(), extraNote].filter(Boolean).join("\n\n");
      }

      const { error } = await supabase
        .from("invoices")
        .update(patch)
        .eq("id", target.id);
      if (error) throw error;

      const number = invoiceNumber(target);
      setInvoiceItem(null);
      setSelectedInvoiceId("");
      setToast({
        id: Date.now(),
        message: t("merged_toast", { offer: item.title, number }),
        href: "/dashboard/invoices",
      });
    } catch (mergeError) {
      setDraftError(rawReason(mergeError));
    } finally {
      setInvoiceBusy(null);
    }
  }

  async function createInvoice() {
    if (!invoiceItem || !ws?.id || invoiceBusy) return;
    const item = invoiceItem;
    setInvoiceBusy("create");
    setDraftError(null);
    try {
      const amount = Number(item.rate ?? 0);
      const base = {
        workspace_id: ws.id,
        client_id: item.client_id,
        status: "draft",
        amount,
        line_items: [{ label: item.title, qty: 1, unit_price: amount, amount }],
        due_date: item.due_date || null,
        notes: item.additional_info?.trim() || null,
      };

      let created: { id: string; number: string | null } | null = null;
      let lastError: unknown = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const { data, error } = await supabase
          .from("invoices")
          .insert({ ...base, number: generateInvoiceNumber() })
          .select("id,number")
          .single();
        if (!error) {
          created = data as { id: string; number: string | null };
          break;
        }
        lastError = error;
        if (error.code !== "23505") break;
      }
      if (!created) throw lastError ?? new Error("Invoice was not created.");

      const number = invoiceNumber(created);
      setInvoiceItem(null);
      setToast({
        id: Date.now(),
        message: t("created_toast", { number, offer: item.title }),
        href: "/dashboard/invoices",
      });
    } catch (createError) {
      setDraftError(rawReason(createError));
    } finally {
      setInvoiceBusy(null);
    }
  }

  async function removeItem(item: OrganizerItem) {
    if (busyId) return;
    setBusyId(item.id);
    setFb(null);
    try {
      const { error } = await supabase
        .from("organizer_items")
        .delete()
        .eq("id", item.id);
      if (error) throw error;
      setItems((current) => current.filter((entry) => entry.id !== item.id));
    } catch (deleteError) {
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(deleteError) });
    } finally {
      setBusyId(null);
    }
  }

  async function changeStatus(item: OrganizerItem, next: Status) {
    setItems((current) =>
      current.map((entry) => (entry.id === item.id ? { ...entry, status: next } : entry)),
    );
    const { error } = await supabase
      .from("organizer_items")
      .update({ status: next })
      .eq("id", item.id);
    if (error) {
      setItems((current) =>
        current.map((entry) =>
          entry.id === item.id ? { ...entry, status: item.status } : entry,
        ),
      );
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(error) });
    }
  }

  if (!ws?.id || loading) {
    return (
      <div className={`mt-8 h-64 animate-pulse rounded-2xl border ${HAIRLINE} bg-[#E2D8E0]/40 dark:bg-[#E2B4CC]/5`} />
    );
  }

  const clientOptions: DropdownOption[] = [
    { value: "", label: t("no_client") },
    ...clients.map((client) => ({ value: client.id, label: client.name })),
  ];
  const statusOptions: DropdownOption[] = STATUSES.map((key) => ({
    value: key,
    label: t(`org_${key}`),
  }));

  return (
    <TierGate requiredTier="studio" featureKey="organizer">
      <h1 className="text-2xl font-light tracking-[-0.025em] text-[#151115] sm:text-3xl dark:text-[#F8F4F7]">
        {t("organizer")}
      </h1>
      <p className="mt-1 max-w-2xl text-sm text-[#151115]/70 dark:text-white/75">
        {t("organizer_sub")}
      </p>

      {fb && (
        <div className="mt-4">
          <FeedbackBanner kind={fb.kind} label={fb.label} raw={fb.raw} onRetry={fb.onRetry} />
        </div>
      )}

      <form
        onSubmit={addItem}
        className={`mt-6 rounded-2xl border p-5 ${WINDOW}`}
      >
        <p className={PANE_LABEL}>{t("organizer_new")}</p>
        {supported ? (
          <div className="mt-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-end gap-2 lg:flex-nowrap">
              <label className="block min-w-0 flex-1 basis-full sm:basis-auto">
                <span className={`mb-1.5 block text-xs ${MUTED_TEXT}`}>{t("organizer_item")}</span>
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder={t("organizer_item_ph")}
                  aria-label={t("organizer_item")}
                  className="h-11 w-full rounded-lg border border-[#E2B4CC]/25 bg-[#FFFFFF] px-3.5 text-sm text-[#151115] placeholder:text-[#151115]/50 transition-colors duration-200 focus:border-[#7E4E68] focus:outline-none sm:h-10 dark:bg-[#261C26] dark:text-[#F8F2F6] dark:placeholder:text-[#B8A3B0] dark:focus:border-[#E2B4CC]"
                />
              </label>

              <div className="block w-full sm:w-44 lg:w-48">
                <span className={`mb-1.5 block text-xs ${MUTED_TEXT}`}>{t("inv.client")}</span>
                <Dropdown
                  value={clientId}
                  options={clientOptions}
                  onChange={setClientId}
                  ariaLabel={t("inv.client")}
                />
              </div>

              <div className="block w-32 shrink-0">
                <span className={`mb-1.5 block text-xs ${MUTED_TEXT}`}>{t("organizer_rate")}</span>
                <div className="flex h-11 items-center rounded-lg border border-[#E2B4CC]/25 bg-[#FFFFFF] px-3 font-mono sm:h-10 tabular-nums transition-colors duration-200 focus-within:border-[#7E4E68] dark:bg-[#261C26] dark:focus-within:border-[#E2B4CC]">
                  <span className="mr-1.5 select-none text-[#C4B0BC]">$</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={rate}
                    onChange={(event) => setRate(event.target.value.replace(/[^0-9.]/g, ""))}
                    placeholder="0.00"
                    aria-label={t("organizer_rate")}
                    className="w-full bg-transparent text-right font-mono text-sm tabular-nums text-[#151115] placeholder:text-[#151115]/45 focus:outline-none dark:text-[#F8F2F6] dark:placeholder:text-[#B8A3B0]"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowMoreDetails((current) => !current)}
                aria-expanded={showMoreDetails}
                className={`inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#E2B4CC]/25 sm:h-10 px-3 text-xs font-semibold text-[#7E4E68] transition-colors duration-200 hover:bg-[#E2B4CC]/10 dark:bg-[#261C26] dark:text-[#E2B4CC] ${FOCUS_ROW}`}
              >
                <span aria-hidden="true">{showMoreDetails ? "−" : "+"}</span>
                {t("more_details")}
              </button>

              <button
                type="submit"
                disabled={saving || !title.trim()}
                className={`inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#7E4E68] sm:h-10 px-5 text-sm font-semibold text-white transition-colors duration-200 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#E2B4CC] dark:text-[#120D12] ${FOCUS_ROW}`}
              >
                {t("add")}
              </button>
            </div>

            {showMoreDetails && (
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E2B4CC]/25 bg-[#F8F4F7] p-4 md:grid-cols-6 dark:bg-[#1E161E]">
                <label className="block md:col-span-3">
                  <span className={`mb-1.5 block text-xs ${MUTED_TEXT}`}>{t("organizer_category")}</span>
                  <input
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    aria-label={t("organizer_category")}
                    className="h-11 w-full rounded-lg border border-[#E2B4CC]/25 bg-[#FFFFFF] px-3.5 text-sm text-[#151115] placeholder:text-[#151115]/50 transition-colors duration-200 focus:border-[#7E4E68] focus:outline-none sm:h-10 dark:bg-[#261C26] dark:text-[#F8F2F6] dark:placeholder:text-[#B8A3B0] dark:focus:border-[#E2B4CC]"
                  />
                </label>

                <div className="block md:col-span-3">
                  <span className={`mb-1.5 block text-xs ${MUTED_TEXT}`}>{t("organizer_status")}</span>
                  <Dropdown
                    value={status}
                    options={statusOptions}
                    onChange={(value) => setStatus(value as Status)}
                    ariaLabel={t("organizer_status")}
                  />
                </div>

                <div className="block md:col-span-3">
                  <span className={`mb-1.5 block text-xs ${MUTED_TEXT}`}>{t("due_date")}</span>
                  <DatePicker value={dueDate} onChange={setDueDate} />
                </div>

                <label className="block md:col-span-3">
                  <span className={`mb-1.5 block text-xs ${MUTED_TEXT}`}>{t("organizer_context")}</span>
                  <input
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder={t("organizer_context_ph")}
                    aria-label={t("organizer_context")}
                    className="h-11 w-full rounded-lg border border-[#E2B4CC]/25 bg-[#FFFFFF] px-3.5 text-sm text-[#151115] placeholder:text-[#151115]/50 transition-colors duration-200 focus:border-[#7E4E68] focus:outline-none sm:h-10 dark:bg-[#261C26] dark:text-[#F8F2F6] dark:placeholder:text-[#B8A3B0] dark:focus:border-[#E2B4CC]"
                  />
                </label>

                <label className="block md:col-span-6">
                  <span className={`mb-1.5 block text-xs ${MUTED_TEXT}`}>{t("additional_information")}</span>
                  <input
                    value={additionalInfo}
                    onChange={(event) => setAdditionalInfo(event.target.value)}
                    placeholder={t("organizer_additional_info_ph")}
                    aria-label={t("additional_information")}
                    className="h-11 w-full rounded-lg border border-[#E2B4CC]/25 bg-[#FFFFFF] px-3.5 text-sm text-[#151115] placeholder:text-[#151115]/50 transition-colors duration-200 focus:border-[#7E4E68] focus:outline-none sm:h-10 dark:bg-[#261C26] dark:text-[#F8F2F6] dark:placeholder:text-[#B8A3B0] dark:focus:border-[#E2B4CC]"
                  />
                </label>
              </div>
            )}
          </div>
        ) : (
          <p className={`mt-2 text-sm ${MUTED_TEXT}`}>{t("organizer_empty")}</p>
        )}
      </form>

      <div className={`mt-6 rounded-2xl border ${WINDOW}`}>
        {items.length === 0 ? (
          <p className={`p-8 text-center text-sm leading-6 ${MUTED_TEXT}`}>
            {t("organizer_empty")}
          </p>
        ) : (
          <ul className="divide-y divide-[#E2B4CC]/20">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-3 p-4 md:flex-row md:items-start md:justify-between md:gap-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[#151115] dark:text-[#F8F2F6]">
                    {item.title}
                  </p>
                  <div className={`mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs ${MUTED_TEXT}`}>
                    <span className="rounded-md bg-[#E2B4CC]/15 px-1.5 py-0.5 font-medium text-[#7E4E68] dark:text-[#E2B4CC]">
                      {item.category || "—"}
                    </span>
                    <span className="opacity-40">·</span>
                    <span className="truncate">{clientName(item.client_id) || t("no_client")}</span>
                  </div>
                  <p className={`mt-1.5 text-xs leading-5 ${MUTED_TEXT}`}>
                    <span className="font-semibold">{t("organizer_context")}:</span>{" "}
                    {item.notes || "—"}
                  </p>
                  {item.due_date && (
                    <p className={`mt-1 text-xs leading-5 ${MUTED_TEXT}`}>
                      <span className="font-semibold">{t("due_date")}:</span>{" "}
                      <span className="font-mono tabular-nums">
                        {formatDate(item.due_date, locale)}
                      </span>
                    </p>
                  )}
                  {item.additional_info && (
                    <p className={`mt-1 text-xs leading-5 ${MUTED_TEXT}`}>
                      <span className="font-semibold">
                        {t("additional_information")}:
                      </span>{" "}
                      {item.additional_info}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 md:justify-end">
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#151115] dark:text-[#F8F2F6]">
                    {formatMoney(item.rate, locale)}
                  </span>

                  <Dropdown
                    variant="pill"
                    value={item.status ?? "planned"}
                    options={statusOptions}
                    onChange={(value) => void changeStatus(item, value as Status)}
                    ariaLabel={t("organizer_status")}
                    disabled={busyId === item.id}
                  />

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setGridItem(item)}
                      disabled={busyId === item.id}
                      className={`inline-flex min-h-11 items-center rounded-md border border-[#E2B4CC]/40 px-2.5 py-1 text-[11px] font-semibold text-[#7E4E68] transition-colors sm:min-h-0 duration-200 hover:bg-[#E2B4CC]/10 disabled:opacity-50 dark:text-[#E2B4CC] ${FOCUS_ROW}`}
                    >
                      {t("send_to_grid")}
                    </button>
                    <button
                      type="button"
                      onClick={() => openSendInvoice(item)}
                      disabled={busyId === item.id}
                      className={`inline-flex min-h-11 items-center rounded-md border border-[#E2B4CC]/40 px-2.5 py-1 text-[11px] font-semibold text-[#7E4E68] transition-colors sm:min-h-0 duration-200 hover:bg-[#E2B4CC]/10 disabled:opacity-50 dark:text-[#E2B4CC] ${FOCUS_ROW}`}
                    >
                      {t("draft_invoice")}
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeItem(item)}
                      disabled={busyId === item.id}
                      className={`inline-flex min-h-11 items-center rounded-md border border-red-500/40 px-2.5 py-1 text-[11px] font-semibold text-red-600 sm:min-h-0 transition-colors duration-200 hover:bg-red-500/10 disabled:opacity-50 dark:text-red-400 ${FOCUS_ROW}`}
                    >
                      {t("delete")}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {gridItem && (
        <TaskFolderPickerModal
          workspaceId={ws.id}
          title={gridItem.title}
          dueDate={gridItem.due_date}
          clientId={gridItem.client_id}
          onClose={() => setGridItem(null)}
          onSaved={(folderName) => {
            const savedTitle = gridItem.title;
            setGridItem(null);
            setFb(null);
            setToast({
              id: Date.now(),
              message: t("saved_to_folder", {
                title: savedTitle,
                folder: folderName,
              }),
            });
          }}
        />
      )}

      {invoiceItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeSendInvoice();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="send-invoice-title"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2B4CC]/30 bg-[#FFFFFF] p-6 shadow-2xl dark:bg-[#1E161E]"
          >
            <div className="flex items-start justify-between gap-3">
              <h2
                id="send-invoice-title"
                className="text-lg font-semibold text-[#151115] dark:text-[#F8F2F6]"
              >
                {t("send_invoice_title")}
              </h2>
              <button
                type="button"
                onClick={closeSendInvoice}
                disabled={invoiceBusy !== null}
                aria-label={t("cancel")}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[#151115]/80 sm:h-8 sm:w-8 transition-colors duration-200 hover:bg-[#151115]/10 disabled:opacity-50 dark:text-white/75 dark:hover:bg-[#151115]/10 ${FOCUS_ROW}`}
              >
                <CloseIcon />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-[#E2B4CC]/25 bg-[#F8F4F7] p-4 dark:bg-[#261C26]">
              <p className={`text-xs ${MUTED_TEXT}`}>{t("organizer_item")}</p>
              <p className="mt-1 truncate text-sm font-semibold text-[#151115] dark:text-[#F8F2F6]">
                {invoiceItem.title}
              </p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#151115] dark:text-[#F8F2F6]">
                {formatMoney(invoiceItem.rate, locale)}
              </p>
            </div>

            {draftError && (
              <p role="alert" className="mt-3 break-all text-xs text-red-600 dark:text-red-400">
                {draftError}
              </p>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <section className="flex flex-col rounded-xl border border-[#E2B4CC]/30 bg-[#F8F4F7] p-4 dark:bg-[#261C26]">
                <h3 className="text-sm font-semibold text-[#151115] dark:text-[#F8F2F6]">
                  {t("merge_existing_invoice")}
                </h3>
                <p className={`mt-1 text-xs leading-5 ${MUTED_TEXT}`}>{t("merge_existing_sub")}</p>

                <div className="mt-3 max-h-44 overflow-y-auto rounded-lg border border-[#E2B4CC]/25 bg-[#FFFFFF] p-1 dark:bg-[#1E161E]">
                  {draftLoading ? (
                    <p className={`px-3 py-3 text-xs ${MUTED_TEXT}`}>{t("loading")}</p>
                  ) : draftInvoices.length === 0 ? (
                    <p className={`px-3 py-3 text-xs ${MUTED_TEXT}`}>{t("no_draft_invoices")}</p>
                  ) : (
                    draftInvoices.map((row) => {
                      const active = row.id === selectedInvoiceId;
                      return (
                        <button
                          key={row.id}
                          type="button"
                          onClick={() => setSelectedInvoiceId(row.id)}
                          aria-pressed={active}
                          className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left transition-colors duration-200 ${
                            active ? "bg-[#E2B4CC]/20" : "hover:bg-[#E2B4CC]/10"
                          }`}
                        >
                          <span className="min-w-0">
                            <span className="block font-mono text-xs font-semibold tabular-nums text-[#151115] dark:text-[#F8F2F6]">
                              {invoiceNumber(row)}
                            </span>
                            <span className={`block truncate text-[11px] ${MUTED_TEXT}`}>
                              {clientName(row.client_id) || t("no_client")}
                            </span>
                          </span>
                          <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[#151115] dark:text-[#F8F2F6]">
                            {formatMoney(row.amount, locale)}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void mergeIntoInvoice()}
                  disabled={!selectedInvoiceId || invoiceBusy !== null || draftLoading}
                  className={`mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#7E4E68] sm:h-10 px-4 text-sm font-semibold text-white transition-colors duration-200 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#E2B4CC] dark:text-[#120D12] ${FOCUS_ROW}`}
                >
                  {invoiceBusy === "merge" ? t("loading") : t("merge_invoice_button")}
                </button>
              </section>

              <section className="flex flex-col rounded-xl border border-[#E2B4CC]/30 bg-[#F8F4F7] p-4 dark:bg-[#261C26]">
                <h3 className="text-sm font-semibold text-[#151115] dark:text-[#F8F2F6]">
                  {t("create_new_invoice")}
                </h3>
                <p className={`mt-1 text-xs leading-5 ${MUTED_TEXT}`}>{t("create_new_sub")}</p>
                <div className="mt-auto pt-3">
                  <button
                    type="button"
                    onClick={() => void createInvoice()}
                    disabled={invoiceBusy !== null}
                    className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#7E4E68] sm:h-10 px-4 text-sm font-semibold text-white transition-colors duration-200 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#E2B4CC] dark:text-[#120D12] ${FOCUS_ROW}`}
                  >
                    {invoiceBusy === "create" ? t("loading") : t("create_draft_button")}
                  </button>
                </div>
              </section>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={closeSendInvoice}
                disabled={invoiceBusy !== null}
                className={`inline-flex min-h-11 items-center rounded-md border px-6 py-2.5 text-sm font-semibold text-[#151115] transition-colors duration-200 hover:bg-[#151115]/5 disabled:cursor-not-allowed disabled:opacity-50 dark:text-[#F8F4F7] dark:hover:bg-[#151115]/10 ${HAIRLINE} ${FOCUS_ROW}`}
              >
                {t("cancel")}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 end-4 z-[80] w-[min(22rem,calc(100vw-2rem))] rounded-xl border border-[#E2B4CC]/30 bg-[#FFFFFF] p-3.5 shadow-2xl dark:bg-[#1E161E]"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm leading-5 text-[#151115] dark:text-[#F8F2F6]">{toast.message}</p>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label={t("cancel")}
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#151115]/70 transition-colors duration-200 hover:bg-[#151115]/10 dark:text-white/75 dark:hover:bg-[#151115]/10 ${FOCUS_ROW}`}
            >
              <CloseIcon size={12} />
            </button>
          </div>
          {toast.href && (
            <Link
              href={toast.href}
              onClick={() => setToast(null)}
              className="mt-2 inline-block text-xs font-semibold text-[#7E4E68] hover:underline dark:text-[#E2B4CC]"
            >
              {t("view_invoice")}
            </Link>
          )}
        </div>
      )}
    </TierGate>
  );
}
