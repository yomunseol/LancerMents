"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { formatDate } from "@/lib/format";
import { logInvoiceAmendment } from "@/lib/sharing";
import {
  formatTimeDuration,
  loadTimeEntries,
  markTimeEntriesInvoiced,
  type TimeEntry,
} from "@/lib/time-entries";
import DatePicker from "@/app/components/DatePicker";
import FeedbackBanner, { rawReason } from "@/app/components/FeedbackBanner";
import WindowFrame from "@/app/components/WindowFrame";
import {
  ACCENT_TEXT,
  FIELD,
  FOCUS_ROW,
  HAIRLINE,
  MUTED_TEXT,
  PANE_LABEL,
} from "@/app/components/dashboardStyles";

type ClientOption = { id: string; name: string };
type Line = { id: string; label: string; qty: string; unit_price: string };

type StoredLine = {
  label: string;
  qty: number;
  unit_price: number;
  amount: number;
};

function lineAmount(line: Line): number {
  const qty = Number(line.qty);
  const unit = Number(line.unit_price);
  if (!Number.isFinite(qty) || !Number.isFinite(unit)) return 0;
  return Math.round(qty * unit * 100) / 100;
}

export type EditableInvoice = {
  id: string;
  client_id: string | null;
  amount: number | null;
  status: string | null;
  due_date: string | null;
  issue_date?: string | null;
  notes?: string | null;
  line_items?: unknown;
  billing_contact_email?: string | null;
  current_version?: number | null;
  approval_state?: string | null;
};

const NUMBER_RETRIES = 3;
const STATUSES = ["draft", "sent", "paid", "overdue"] as const;
const MISSING_COLUMN_CODES = ["42703", "PGRST204"];

function XIcon({ size = 14 }: { size?: number }) {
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

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="ml-2 shrink-0"
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

type DropdownOption = { value: string; label: string };

// Self-contained dropdown so the chevron never overflows the field border.
function Dropdown({
  value,
  options,
  onChange,
  label,
  buttonRef,
}: {
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  label: string;
  buttonRef?: React.RefObject<HTMLButtonElement>;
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

  return (
    <div ref={wrapper} className="relative w-full">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        className="flex w-full items-center justify-between gap-2 overflow-hidden rounded-control border border-hairline bg-surface px-3.5 py-2.5 text-sm text-primary-text transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
      >
        <span className="min-w-0 truncate">{selected?.label ?? ""}</span>
        <ChevronDownIcon />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={label}
          className="lm-card absolute start-0 top-full z-30 mt-1 max-h-56 w-full overflow-y-auto border border-hairline bg-surface p-1"
        >
          {options.map((option) => (
            <li key={option.value || "none"}>
              <button
                type="button"
                role="option"
                aria-selected={option.value === value}
                onClick={() => {
                  setOpen(false);
                  onChange(option.value);
                }}
                className={`block w-full truncate rounded-control px-2.5 py-1.5 text-left text-sm transition-colors duration-200 ${
                  option.value === value
                    ? "bg-accent-soft font-semibold text-accent"
                    : "text-primary-text hover:bg-accent-soft"
                }`}
              >
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const ICON_BUTTON = `flex h-11 w-11 shrink-0 items-center justify-center rounded-control sm:h-7 sm:w-7 text-muted-text transition-colors duration-200 hover:bg-accent-soft hover:text-primary-text disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent ${FOCUS_ROW}`;

function toLines(items: Line[]): StoredLine[] {
  return items
    .map((item) => {
      const qty = Number(item.qty);
      const unit_price = Number(item.unit_price);
      return {
        label: item.label.trim(),
        qty: Number.isFinite(qty) ? qty : 0,
        unit_price: Number.isFinite(unit_price) ? unit_price : 0,
        amount: lineAmount(item),
      };
    })
    .filter(
      (line) =>
        line.label.length > 0 &&
        line.qty > 0 &&
        Number.isFinite(line.unit_price) &&
        line.amount > 0,
    );
}

function fromStored(
  value: unknown,
  fallbackAmount = 0,
  fallbackLabel = "",
): Line[] {
  let source: unknown = value;
  if (typeof source === "string") {
    try {
      source = JSON.parse(source);
    } catch {
      source = null;
    }
  }
  const rows: unknown[] = Array.isArray(source) ? source : [];

  const parsed = rows
    .map((entry: unknown) => {
      const line = entry as {
        label?: unknown;
        description?: unknown;
        amount?: unknown;
        qty?: unknown;
        unit_price?: unknown;
        unitPrice?: unknown;
        price?: unknown;
      };
      const label =
        typeof line.label === "string"
          ? line.label
          : typeof line.description === "string"
            ? line.description
            : "";
      const amountNum =
        typeof line.amount === "number" ? line.amount : Number(line.amount ?? 0);
      const amountValid = Number.isFinite(amountNum);
      const rawQty = line.qty;
      const rawUnit = line.unit_price ?? line.unitPrice ?? line.price;
      const hasQty =
        rawQty !== undefined &&
        rawQty !== null &&
        rawQty !== "" &&
        Number.isFinite(Number(rawQty)) &&
        Number(rawQty) > 0;
      const hasUnit =
        rawUnit !== undefined &&
        rawUnit !== null &&
        rawUnit !== "" &&
        Number.isFinite(Number(rawUnit));

      if (!hasQty || !hasUnit) {
        // Legacy amount-only line → 1 × amount.
        return {
          label,
          qty: "1",
          unit_price: hasUnit
            ? String(Number(rawUnit))
            : amountValid
              ? String(amountNum)
              : "",
        };
      }
      return {
        label,
        qty: String(Number(rawQty)),
        unit_price: String(Number(rawUnit)),
      };
    })
    .filter((line) => line.label || line.unit_price);

  if (parsed.length === 0) {
    // Hydrate a legacy amount-only invoice so the total is accurate.
    if (fallbackAmount > 0) {
      return [
        {
          id: "1",
          label: fallbackLabel,
          qty: "1",
          unit_price: String(fallbackAmount),
        },
      ];
    }
    return [{ id: "1", label: "", qty: "1", unit_price: "" }];
  }

  return parsed.map((line, index) => ({ id: String(index + 1), ...line }));
}

export default function InvoiceModal({
  workspaceId,
  defaultClientId,
  invoice,
  amendmentMode = false,
  onClose,
  onSaved,
  onDelete,
}: {
  workspaceId: string;
  defaultClientId?: string | null;
  invoice?: EditableInvoice | null;
  amendmentMode?: boolean;
  onClose: () => void;
  onSaved: () => void;
  onDelete?: () => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const editing = Boolean(invoice);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [unbilledTime, setUnbilledTime] = useState<TimeEntry[]>([]);
  const [timeLoading, setTimeLoading] = useState(false);
  const [timeError, setTimeError] = useState<string | null>(null);
  const [addedEntryIds, setAddedEntryIds] = useState<string[]>([]);
  const [clientId, setClientId] = useState(invoice?.client_id ?? defaultClientId ?? "");
  const [status, setStatus] = useState(invoice?.status ?? "draft");
  const [issueDate, setIssueDate] = useState<string | null>(invoice?.issue_date ?? null);
  const [due, setDue] = useState<string | null>(invoice?.due_date ?? null);
  const [additionalInfo, setAdditionalInfo] = useState(invoice?.notes ?? "");
  const [billingContact, setBillingContact] = useState(
    invoice?.billing_contact_email ?? "",
  );
  const [amendmentNote, setAmendmentNote] = useState("");
  const [items, setItems] = useState<Line[]>(() =>
    fromStored(invoice?.line_items, invoice?.amount ?? 0, t("services_rendered")),
  );
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<{ label: string; raw?: string } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const clientRef = useRef<HTMLButtonElement>(null);
  const nextLineId = useRef(items.length);

  useEffect(() => {
    let active = true;
    supabase
      .from("clients")
      .select("id,name")
      .eq("workspace_id", workspaceId)
      .order("name", { ascending: true })
      .then(({ data }) => {
        if (active) setClients((data ?? []) as ClientOption[]);
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  useEffect(() => {
    let active = true;
    if (!workspaceId || !clientId) {
      setUnbilledTime([]);
      setTimeLoading(false);
      setTimeError(null);
      return;
    }
    setTimeLoading(true);
    setTimeError(null);
    loadTimeEntries(workspaceId, { clientId, unbilled: true, limit: 50 })
      .then((rows) => {
        if (active) setUnbilledTime(rows);
      })
      .catch((error) => {
        if (active) setTimeError(rawReason(error));
      })
      .finally(() => {
        if (active) setTimeLoading(false);
      });
    return () => {
      active = false;
    };
  }, [workspaceId, clientId]);

  function addTimeEntryLine(entry: TimeEntry) {
    if (addedEntryIds.includes(entry.id)) return;
    nextLineId.current += 1;
    const label = t("time_entry_line", {
      date: formatDate(entry.started_at, locale),
      duration: formatTimeDuration(entry.duration_seconds),
    });
    setItems((current) => [
      ...current,
      { id: String(nextLineId.current), label, qty: "1", unit_price: "" },
    ]);
    setAddedEntryIds((current) => [...current, entry.id]);
  }

  // Held in a ref so the effect below runs once; otherwise every keystroke in a
  // line item would re-run it and pull focus back to the client selector.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onCloseRef.current();
    }

    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    clientRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  function updateLine(id: string, patch: Partial<Line>) {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }

  function addLine() {
    nextLineId.current += 1;
    setItems((current) => [
      ...current,
      { id: String(nextLineId.current), label: "", qty: "1", unit_price: "" },
    ]);
  }

  function removeLine(id: string) {
    setItems((current) => current.filter((item) => item.id !== id));
  }

  const lines = toLines(items);
  const total = Math.round(lines.reduce((sum, line) => sum + line.amount, 0) * 100) / 100;

  async function persistPayload(payload: Record<string, unknown>): Promise<{
    error: { code?: string } | null;
    id: string | null;
  }> {
    if (invoice) {
      const { error } = await supabase.from("invoices").update(payload).eq("id", invoice.id);
      if (!error) return { error: null, id: invoice.id };
      return { error, id: null };
    }

    let lastError: { code?: string } | null = null;
    for (let attempt = 0; attempt < NUMBER_RETRIES; attempt += 1) {
      const { data, error } = await supabase
        .from("invoices")
        .insert(payload)
        .select("id")
        .single();
      if (!error) {
        const insertedId =
          data && typeof (data as { id?: unknown }).id === "string"
            ? (data as { id: string }).id
            : null;
        return { error: null, id: insertedId };
      }
      lastError = error;
      if (error.code !== "23505") return { error, id: null };
    }
    return { error: lastError, id: null };
  }

  async function save() {
    if (saving || lines.length === 0 || !workspaceId) return;

    let materialChanged = false;
    if (invoice && amendmentMode) {
      const originalLines = toLines(
        fromStored(
          invoice.line_items,
          invoice.amount ?? 0,
          t("services_rendered"),
        ),
      );
      materialChanged =
        total !== Number(invoice.amount ?? 0) ||
        (due ?? null) !== (invoice.due_date ?? null) ||
        JSON.stringify(lines) !== JSON.stringify(originalLines);
    }

    setSaving(true);
    setFailure(null);
    try {
      const base: Record<string, unknown> = {
        client_id: clientId || null,
        amount: total,
        status,
        due_date: due,
        line_items: lines,
      };
      const extended = {
        ...base,
        issue_date: issueDate || null,
        notes: additionalInfo.trim() || null,
        billing_contact_email: billingContact.trim() || null,
      };

      const payload = invoice ? extended : { ...extended, workspace_id: workspaceId };
      let result = await persistPayload(payload);

      // Tolerate a database without the optional columns.
      if (result.error && MISSING_COLUMN_CODES.includes(result.error.code ?? "")) {
        const fallback = invoice ? base : { ...base, workspace_id: workspaceId };
        result = await persistPayload(fallback);
      }

      if (result.error) throw result.error;
      if (addedEntryIds.length > 0 && result.id) {
        try {
          await markTimeEntriesInvoiced(addedEntryIds, workspaceId, result.id);
        } catch {
          /* the invoice is saved even if entries could not be linked */
        }
      }
      if (invoice && amendmentMode && materialChanged) {
        await logInvoiceAmendment(invoice.id, amendmentNote.trim() || null);
      }
      onSaved();
    } catch (saveError) {
      setFailure({ label: t("err_save"), raw: rawReason(saveError) });
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    void save();
  }

  const cancelClass = `rounded-control px-6 py-2.5 text-sm font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_ROW}`;

  const clientOptions: DropdownOption[] = [
    {
      value: "",
      label: clients.length === 0 ? t("empty_clients") : t("no_client"),
    },
    ...clients.map((client) => ({ value: client.id, label: client.name })),
  ];

  const statusOptions: DropdownOption[] = STATUSES.map((key) => ({
    value: key,
    label: t(`status_${key}`),
  }));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      onMouseDown={(event) => {
        if (!panelRef.current?.contains(event.target as Node)) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="invoice-modal-title"
        className="lm-card relative my-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-hairline bg-surface p-4 sm:p-6"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t("cancel")}
          className={`absolute end-3.5 top-[7px] z-10 ${ICON_BUTTON}`}
        >
          <XIcon />
        </button>

        <WindowFrame
          title={editing ? t("edit_invoice") : t("new_invoice")}
          showDots={false}
        >
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5 pt-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="block">
                <span className={`mb-2 block text-sm font-medium text-primary-text`}>
                  {t("inv.client")}
                </span>
                <Dropdown
                  value={clientId}
                  options={clientOptions}
                  onChange={setClientId}
                  label={t("inv.client")}
                  buttonRef={clientRef}
                />
              </div>

              <div className="block">
                <span className={`mb-2 block text-sm font-medium text-primary-text`}>
                  {t("status")}
                </span>
                <Dropdown
                  value={status}
                  options={statusOptions}
                  onChange={setStatus}
                  label={t("status")}
                />
              </div>

              <div>
                <span className={`mb-2 block text-sm font-medium text-primary-text`}>
                  {t("issue_date")}
                </span>
                <DatePicker variant="field" value={issueDate} onChange={setIssueDate} />
              </div>

              <div>
                <span className={`mb-2 block text-sm font-medium text-primary-text`}>
                  {t("due_date")}
                </span>
                <DatePicker variant="field" value={due} onChange={setDue} />
              </div>
            </div>

            {clientId && (
              <div className="rounded-control border border-hairline bg-canvas p-3">
                <p className="text-sm font-medium text-primary-text">
                  {t("unbilled_time")}
                </p>
                {timeLoading ? (
                  <div className="mt-2 space-y-1.5">
                    <div className="h-8 animate-pulse rounded-control bg-accent-soft" />
                    <div className="h-8 animate-pulse rounded-control bg-accent-soft" />
                  </div>
                ) : timeError ? (
                  <p className="mt-2 break-all font-mono text-[10px] text-red-700 dark:text-red-400">
                    {timeError}
                  </p>
                ) : unbilledTime.length === 0 ? (
                  <p className={`mt-2 text-xs leading-5 ${MUTED_TEXT}`}>
                    {t("no_unbilled_time")}
                  </p>
                ) : (
                  <ul className="mt-2 flex max-h-40 flex-col gap-1.5 overflow-y-auto">
                    {unbilledTime.map((entry) => {
                      const added = addedEntryIds.includes(entry.id);
                      return (
                        <li
                          key={entry.id}
                          className="flex items-center justify-between gap-2 rounded-control border border-hairline bg-surface px-2.5 py-1.5"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-semibold text-primary-text">
                              {formatDate(entry.started_at, locale)}
                            </span>
                            <span className="block truncate font-mono text-[10px] tabular-nums text-muted-text">
                              {formatTimeDuration(entry.duration_seconds)}
                              {entry.note ? ` · ${entry.note}` : ""}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => addTimeEntryLine(entry)}
                            disabled={added}
                            className={`shrink-0 rounded-control px-2.5 py-1 text-[11px] font-semibold text-accent transition-colors duration-200 hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_ROW}`}
                          >
                            {added ? t("saved") : t("add_to_invoice")}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}

            <label className="block">
              <span className={`mb-2 block text-sm font-medium text-primary-text`}>
                {t("billing_contact_email")}
              </span>
              <input
                type="email"
                value={billingContact}
                onChange={(event) => setBillingContact(event.target.value)}
                placeholder={t("billing_contact_email_ph")}
                className={FIELD}
              />
            </label>

            <fieldset>
              <legend className={`mb-2 block text-sm font-medium text-primary-text`}>
                {t("inv.items")}
              </legend>
              <div className="mb-1.5 hidden items-center gap-1.5 text-[11px] font-medium text-muted-text sm:flex">
                <span className="min-w-0 flex-1">{t("inv_item_col")}</span>
                <span className="w-16 shrink-0 text-center">{t("inv_qty")}</span>
                <span className="w-28 shrink-0 text-right">{t("inv_unit_price")}</span>
                <span className="w-24 shrink-0 text-right">{t("inv_line_total")}</span>
                <span className="w-7 shrink-0" aria-hidden="true" />
              </div>
              <div className="overflow-x-auto">
              <ul className="flex flex-col gap-2">
                {items.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center gap-1.5 sm:flex-nowrap">
                    <input
                      value={item.label}
                      onChange={(event) => updateLine(item.id, { label: event.target.value })}
                      placeholder={t("inv.description")}
                      aria-label={t("inv_item_col")}
                      className={`${FIELD} min-w-0 basis-full flex-1 sm:basis-auto`}
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={item.qty}
                      onChange={(event) =>
                        updateLine(item.id, {
                          qty: event.target.value.replace(/[^0-9]/g, ""),
                        })
                      }
                      placeholder={"1"}
                      aria-label={t("inv_qty")}
                      className="lm-numeric h-11 w-16 shrink-0 rounded-control border border-hairline bg-surface px-1 text-center font-mono text-sm text-primary-text transition-colors duration-200 focus:border-accent focus:outline-none sm:h-10"
                    />
                    <span className="flex shrink-0">
                      <span
                        className={`flex h-11 w-7 items-center justify-center rounded-l-control border sm:h-10 ${HAIRLINE} text-sm ${MUTED_TEXT}`}
                      >
                        $
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={item.unit_price}
                        onChange={(event) =>
                          updateLine(item.id, {
                            unit_price: event.target.value.replace(/[^0-9.]/g, ""),
                          })
                        }
                        placeholder="0.00"
                        aria-label={t("inv_unit_price")}
                        className="lm-numeric -ml-px h-11 w-24 rounded-r-control border border-hairline bg-surface px-2 text-right font-mono text-sm text-primary-text transition-colors duration-200 focus:border-accent focus:outline-none sm:h-10"
                      />
                    </span>
                    <span className="lm-amount w-24 shrink-0 text-right font-mono text-sm font-semibold text-primary-text">
                      $
                      {lineAmount(item).toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeLine(item.id)}
                      aria-label={t("inv.remove_item")}
                      disabled={items.length === 1}
                      className={ICON_BUTTON}
                    >
                      <XIcon />
                    </button>
                  </li>
                ))}
              </ul>
              </div>
              <button
                type="button"
                onClick={addLine}
                className={`mt-3 inline-flex items-center gap-1.5 rounded-control px-2 py-1.5 text-sm font-medium transition-colors duration-200 hover:bg-accent-soft ${ACCENT_TEXT} ${FOCUS_ROW}`}
              >
                <PlusIcon />
                {t("inv.add_item")}
              </button>
              {lines.length === 0 && (
                <p className={`mt-2 text-xs leading-5 ${MUTED_TEXT}`}>{t("inv.need_items")}</p>
              )}
            </fieldset>

            {amendmentMode && (
              <label className="block">
                <span className={`mb-2 block text-sm font-medium text-primary-text`}>
                  {t("amendment_reason")}
                </span>
                <textarea
                  value={amendmentNote}
                  onChange={(event) => setAmendmentNote(event.target.value)}
                  rows={2}
                  placeholder={t("amendment_reason_placeholder")}
                  className={`${FIELD} h-auto resize-none py-2 leading-6`}
                />
              </label>
            )}

            <label className="block">
              <span className={`mb-2 block text-sm font-medium text-primary-text`}>
                {t("additional_information")}
              </span>
              <textarea
                value={additionalInfo}
                onChange={(event) => setAdditionalInfo(event.target.value)}
                rows={3}
                className={`${FIELD} h-auto resize-none py-2 leading-6`}
              />
            </label>

            <div className={`flex items-center justify-between border-t pt-4 ${HAIRLINE}`}>
              <span className={PANE_LABEL}>{t("inv.total")}</span>
              <span className="lm-amount font-mono text-2xl font-semibold text-primary-text">
                ${total.toLocaleString("en-US", { minimumFractionDigits: 2 })}
              </span>
            </div>

            {failure && (
              <FeedbackBanner
                kind="error"
                label={failure.label}
                raw={failure.raw}
                onRetry={() => void save()}
              />
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                {onDelete && (
                  <button
                    type="button"
                    onClick={onDelete}
                    disabled={saving}
                    className="rounded-control px-4 py-2.5 text-sm font-semibold text-red-700 transition-colors duration-200 hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50 dark:text-red-400"
                  >
                    {t("delete")}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap justify-end gap-3">
                <button type="button" onClick={onClose} disabled={saving} className={cancelClass}>
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={saving || lines.length === 0}
                  className={`rounded-control bg-accent px-6 py-2.5 text-sm font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_ROW}`}
                >
                  {t("save")}
                </button>
              </div>
            </div>
          </form>
        </WindowFrame>
      </div>
    </div>
  );
}
