"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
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
  WINDOW,
} from "@/app/components/dashboardStyles";

type ClientOption = { id: string; name: string };
type Line = { id: string; label: string; amount: string };

type StoredLine = { label: string; amount: number };

const NUMBER_RETRIES = 3;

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

const ICON_BUTTON = `flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#1E131B]/80 transition-colors duration-200 hover:bg-[#1E131B]/10 hover:text-[#1E131B] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent dark:text-[#DF9EC0]/80 dark:hover:bg-[#171016]/10 dark:hover:text-[#F6EFF4] ${FOCUS_ROW}`;

function toLines(items: Line[]): StoredLine[] {
  return items
    .map((item) => ({ label: item.label.trim(), amount: Number(item.amount) }))
    .filter((line) => line.label.length > 0 && Number.isFinite(line.amount) && line.amount > 0);
}

export default function InvoiceModal({
  workspaceId,
  defaultClientId,
  onClose,
  onSaved,
}: {
  workspaceId: string;
  defaultClientId: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations();
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [clientId, setClientId] = useState(defaultClientId ?? "");
  const [due, setDue] = useState<string | null>(null);
  const [items, setItems] = useState<Line[]>([{ id: "1", label: "", amount: "" }]);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<{ label: string; raw?: string } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const clientRef = useRef<HTMLSelectElement>(null);
  const nextLineId = useRef(1);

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
      { id: String(nextLineId.current), label: "", amount: "" },
    ]);
  }

  function removeLine(id: string) {
    setItems((current) => current.filter((item) => item.id !== id));
  }

  const lines = toLines(items);
  const total = Math.round(lines.reduce((sum, line) => sum + line.amount, 0) * 100) / 100;

  async function save() {
    if (saving || lines.length === 0 || !workspaceId) return;

    setSaving(true);
    setFailure(null);
    try {
      // The database assigns the LM-XXXXXX number; a rare collision is retried.
      let saved: { id: string } | null = null;
      for (let attempt = 0; attempt < NUMBER_RETRIES && !saved; attempt += 1) {
        const { data, error } = await supabase
          .from("invoices")
          .insert({
            workspace_id: workspaceId,
            client_id: clientId || null,
            amount: total,
            status: "draft",
            due_date: due,
            line_items: lines,
          })
          .select("id")
          .single();

        if (!error) {
          saved = data as { id: string } | null;
        } else if (error.code !== "23505" || attempt === NUMBER_RETRIES - 1) {
          throw error;
        }
      }
      if (!saved) throw new Error(t("err_save"));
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

  const cancelClass = `rounded-md border px-6 py-2.5 text-sm font-semibold text-[#1E131B] transition-colors duration-200 hover:bg-[#1E131B]/5 disabled:cursor-not-allowed disabled:opacity-50 dark:text-[#F6EFF4] dark:hover:bg-[#171016]/10 ${HAIRLINE} ${FOCUS_ROW}`;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-[#1E131B]/60 p-4 sm:items-center dark:bg-black/70"
      onMouseDown={(event) => {
        if (!panelRef.current?.contains(event.target as Node)) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="invoice-modal-title"
        className={`relative my-auto w-full max-w-2xl ${WINDOW} shadow-2xl`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t("cancel")}
          className={`absolute end-3.5 top-[7px] z-10 ${ICON_BUTTON}`}
        >
          <XIcon />
        </button>

        <WindowFrame title={t("new_invoice")}>
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5 p-6">
            <p className={`text-xs tracking-normal ${MUTED_TEXT}`}>{t("free_beta")}</p>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={`mb-2 block text-sm font-medium text-[#1E131B] dark:text-[#F6EFF4]`}>
                  {t("inv.client")}
                </span>
                <select
                  ref={clientRef}
                  value={clientId}
                  onChange={(event) => setClientId(event.target.value)}
                  className={`${FIELD} cursor-pointer`}
                >
                  {clients.length === 0 && (
                    <option value="">{t("empty_clients")}</option>
                  )}
                  {clients.length > 0 && <option value="">{t("no_client")}</option>}
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.name}
                    </option>
                  ))}
                </select>
              </label>

              <div>
                <span className={`mb-2 block text-sm font-medium text-[#1E131B] dark:text-[#F6EFF4]`}>
                  {t("due_date")}
                </span>
                <DatePicker variant="field" value={due} onChange={setDue} />
              </div>
            </div>

            <fieldset>
              <legend className={`mb-2 block text-sm font-medium text-[#1E131B] dark:text-[#F6EFF4]`}>
                {t("inv.items")}
              </legend>
              <ul className="flex flex-col gap-2">
                {items.map((item) => (
                  <li key={item.id} className="flex items-center gap-2">
                    <input
                      value={item.label}
                      onChange={(event) => updateLine(item.id, { label: event.target.value })}
                      placeholder={t("inv.description")}
                      aria-label={t("inv.description")}
                      className={`${FIELD} min-w-0 flex-1`}
                    />
                    <span className="flex shrink-0">
                      <span
                        className={`flex h-10 w-8 items-center justify-center rounded-l-lg border ${HAIRLINE} text-sm ${MUTED_TEXT}`}
                      >
                        $
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="0.01"
                        value={item.amount}
                        onChange={(event) => updateLine(item.id, { amount: event.target.value })}
                        placeholder="0.00"
                        aria-label={t("inv.amount")}
                        className={`-ml-px h-10 w-28 rounded-r-lg border text-right font-mono tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${FIELD}`}
                      />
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
              <button
                type="button"
                onClick={addLine}
                className={`mt-3 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium transition-colors duration-200 hover:bg-[#1E131B]/10 dark:hover:bg-[#171016]/10 ${ACCENT_TEXT} ${FOCUS_ROW}`}
              >
                <PlusIcon />
                {t("inv.add_item")}
              </button>
              {lines.length === 0 && (
                <p className={`mt-2 text-xs leading-5 ${MUTED_TEXT}`}>{t("inv.need_items")}</p>
              )}
            </fieldset>

            <div className={`flex items-center justify-between border-t pt-4 ${HAIRLINE}`}>
              <span className={PANE_LABEL}>{t("inv.total")}</span>
              <span className="font-mono text-2xl font-semibold tabular-nums text-[#1E131B] dark:text-[#F6EFF4]">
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

            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" onClick={onClose} disabled={saving} className={cancelClass}>
                {t("cancel")}
              </button>
              <button
                type="submit"
                disabled={saving || lines.length === 0}
                className={`rounded-md bg-[#DF9EC0] px-6 py-2.5 text-sm font-semibold text-[#120D11] transition-all duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#DF9EC0] dark:text-[#120D11] dark:hover:opacity-100 dark:hover:brightness-95 ${FOCUS_ROW}`}
              >
                {t("save")}
              </button>
            </div>
          </form>
        </WindowFrame>
      </div>
    </div>
  );
}
