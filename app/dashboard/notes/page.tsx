"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";
import {
  createNote as createNoteRow,
  loadNotes,
  updateNote,
  type NoteRow,
} from "@/lib/notes";
import { useWorkspaceGate } from "../useWorkspaceData";

type Filter = "all" | "pinned" | "attached" | "unlinked";

const FILTERS: Filter[] = ["all", "pinned", "attached", "unlinked"];

type ClientOption = { id: string; name: string };
type InvoiceOption = { id: string; number: string };

const PlusIcon = () => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

function PinIcon({ active }: { active: boolean }) {
  return (
    <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill={active ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 17v5M9 3h6l-1 6 3 3v2H7v-2l3-3z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </svg>
  );
}

function notifyNotesUpdated() {
  window.dispatchEvent(new Event("notes-updated"));
}

export default function NotesPage() {
  const t = useTranslations();
  const ws = useWorkspaceGate();
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [invoices, setInvoices] = useState<InvoiceOption[]>([]);
  const [activeFilter, setActiveFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);
  const [fb, setFb] = useState<FeedbackState>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [picker, setPicker] = useState<"client" | "invoice" | null>(null);
  const titleRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async (workspaceId: string) => loadNotes(workspaceId), []);

  const loadContext = useCallback(async (workspaceId: string) => {
    try {
      const [clientsResult, invoicesResult] = await Promise.all([
        supabase.from("clients").select("id,name").eq("workspace_id", workspaceId).order("name", { ascending: true }),
        supabase.from("invoices").select("id,number").eq("workspace_id", workspaceId).order("created_at", { ascending: false }),
      ]);
      setClients(
        ((clientsResult.data ?? []) as { id: string; name: string }[]).map((row) => ({
          id: row.id,
          name: row.name,
        })),
      );
      setInvoices(
        ((invoicesResult.data ?? []) as { id: string; number: string | null }[]).map((row) => ({
          id: row.id,
          number: row.number ?? `LM-${row.id.replace(/-/g, "").slice(0, 6).toUpperCase()}`,
        })),
      );
    } catch {
      /* pickers degrade to empty lists */
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (!ws?.id) return; // WS-GATE
    const workspaceId = ws.id;

    setLoading(true);
    setFb(null);
    Promise.all([load(workspaceId), loadContext(workspaceId)])
      .then(([rows]) => {
        if (!active) return;
        setNotes(rows);
        setSelectedId((prev) => prev ?? rows[0]?.id ?? null);
      })
      .catch((loadError) => {
        if (active) {
          setFb({ kind: "error", label: t("err_load"), raw: rawReason(loadError), onRetry: () => load(workspaceId) });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ws?.id, load, loadContext, t]);

  const selected = notes.find((note) => note.id === selectedId) ?? null;

  const counts = useMemo(
    () => ({
      all: notes.length,
      pinned: notes.filter((note) => Boolean(note.is_docked)).length,
      attached: notes.filter((note) => Boolean(note.linked_client_id || note.linked_invoice_id)).length,
      unlinked: notes.filter((note) => !note.linked_client_id && !note.linked_invoice_id).length,
    }),
    [notes],
  );

  const filteredNotes = useMemo(() => {
    switch (activeFilter) {
      case "pinned":
        return notes.filter((note) => Boolean(note.is_docked));
      case "attached":
        return notes.filter((note) => Boolean(note.linked_client_id || note.linked_invoice_id));
      case "unlinked":
        return notes.filter((note) => !note.linked_client_id && !note.linked_invoice_id);
      default:
        return notes;
    }
  }, [notes, activeFilter]);

  const clientName = useCallback(
    (id: string | null) => clients.find((client) => client.id === id)?.name ?? "",
    [clients],
  );
  const invoiceNumber = useCallback(
    (id: string | null) => invoices.find((invoice) => invoice.id === id)?.number ?? "",
    [invoices],
  );

  function badgeFor(note: NoteRow): string | null {
    if (note.linked_invoice_id) {
      const number = invoiceNumber(note.linked_invoice_id);
      if (number) return t("badge_invoice", { number });
    }
    if (note.linked_client_id) {
      const name = clientName(note.linked_client_id);
      if (name) return t("badge_client", { name });
    }
    return null;
  }

  async function handleCreate() {
    if (!ws?.id || creating) return;
    setCreating(true);
    setFb(null);

    try {
      const created = await createNoteRow(ws.id, {});
      const rows = await load(ws.id);
      setNotes(rows);
      setSelectedId(created.id);
      setFb({ kind: "success", label: t("saved") });
      notifyNotesUpdated();
      requestAnimationFrame(() => titleRef.current?.focus());
    } catch (createError) {
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(createError) });
    } finally {
      setCreating(false);
    }
  }

  async function persist(note: NoteRow, patch: Partial<NoteRow>) {
    const previous = notes;
    setNotes((rows) => rows.map((row) => (row.id === note.id ? { ...row, ...patch } : row)));
    setFb(null);

    try {
      await updateNote(note.id, patch);
      notifyNotesUpdated();
    } catch (writeError) {
      setNotes(previous);
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(writeError) });
    }
  }

  async function handleDelete(note: NoteRow) {
    setFb(null);
    try {
      const { error } = await supabase.from("notes").delete().eq("id", note.id);
      if (error) throw error;
      const remaining = notes.filter((row) => row.id !== note.id);
      setNotes(remaining);
      setSelectedId((current) => (current === note.id ? remaining[0]?.id ?? null : current));
      notifyNotesUpdated();
    } catch (deleteError) {
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(deleteError) });
    }
  }

  if (loading && ws?.id) {
    return (
      <div className="flex flex-col gap-3">
        <div className="h-10 w-48 animate-pulse rounded-lg bg-[#E2D8E0] dark:bg-[#4A2E46]" />
        <div className="h-64 animate-pulse rounded-2xl bg-[#E2D8E0] dark:bg-[#4A2E46]" />
      </div>
    );
  }

  if (fb?.kind === "error" && fb.onRetry) {
    return (
      <div>
        <h1 className="text-2xl font-bold text-[#151115] dark:text-[#F8F4F7]">{t("notes")}</h1>
        <div className="mt-6">
          <FeedbackBanner kind={fb.kind} label={fb.label} raw={fb.raw} onRetry={fb.onRetry} />
        </div>
      </div>
    );
  }

  const noteItemClass = (active: boolean) =>
    `w-full truncate rounded-lg border px-3 py-2 text-left text-sm transition-colors duration-200 ${
      active
        ? "border-[#151115]/10 bg-[#151115]/10 text-[#151115] dark:border-[#E2B4CC]/45 dark:bg-[#271D27] dark:text-[#F8F2F6]"
        : "border-transparent text-[#151115]/80 hover:bg-[#151115]/5 dark:border-[#E2B4CC]/25 dark:text-[#F8F2F6]/85 dark:hover:bg-[#271D27]"
    }`;

  const iconButtonClass =
    "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#E2B4CC]/40 transition-colors duration-200 hover:bg-[#E2B4CC]/10";

  const pillClass =
    "inline-flex items-center gap-1.5 rounded-full border border-[#E2B4CC]/40 bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-semibold text-[#151115] transition-colors duration-200 hover:bg-[#E2B4CC]/10 dark:bg-[#291E29] dark:text-[#F8F2F6]";

  const menuClass =
    "absolute z-20 mt-1 max-h-56 w-56 overflow-y-auto rounded-lg border border-[#E2B4CC]/25 bg-[#FFFFFF] p-1 shadow-xl dark:bg-[#291E29]";

  const optionClass =
    "block w-full truncate rounded-md px-2 py-1.5 text-left text-xs text-[#151115]/85 transition-colors duration-200 hover:bg-[#E2B4CC]/15 dark:text-[#F8F2F6]";

  const selectedClientName = clientName(selected?.linked_client_id ?? null);
  const selectedInvoiceNumber = invoiceNumber(selected?.linked_invoice_id ?? null);

  return (
    <div>
      <h1 className="text-2xl font-bold text-[#151115] dark:text-[#F8F4F7]">{t("notes")}</h1>

      {fb && (
        <div className="mt-3">
          <FeedbackBanner kind={fb.kind} label={fb.label} raw={fb.raw} onRetry={fb.onRetry} />
        </div>
      )}

      <div className="mt-6 flex flex-col gap-6 md:flex-row">
        <aside className="w-full shrink-0 md:w-80">
          <button
            type="button"
            onClick={() => void handleCreate()}
            disabled={creating || !ws?.id}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#E2D8E0] p-3 text-sm font-semibold text-[#151115] transition-colors duration-200 hover:border-[#151115] hover:bg-[#151115]/5 disabled:opacity-50 dark:border-[#E2B4CC]/25 dark:text-[#F8F2F6] dark:hover:border-[#E2B4CC]/45 dark:hover:bg-[#271D27]"
          >
            <PlusIcon />
            {t("new_note")}
          </button>

          <div className="mt-4 flex items-center gap-1.5">
            {FILTERS.map((key) => {
              const active = activeFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveFilter(key)}
                  aria-pressed={active}
                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors duration-200 ${
                    active
                      ? "border-[#85587D] bg-[#85587D] text-[#120D11] dark:border-[#D8A8D3] dark:bg-[#D8A8D3] dark:text-[#120D11]"
                      : "border-[#E2B4CC]/40 text-[#151115]/80 hover:bg-[#151115]/5 dark:text-white/75 dark:hover:bg-[#271D27]"
                  }`}
                >
                  {t(`filter_${key}`)}
                  <span className="font-mono text-[10px] tabular-nums opacity-80">{counts[key]}</span>
                </button>
              );
            })}
          </div>

          <ul className="mt-3 flex gap-2 overflow-x-auto pb-1 md:max-h-[50vh] md:flex-col md:gap-1 md:overflow-x-visible md:overflow-y-auto md:pb-0">
            {filteredNotes.length === 0 && (
              <li className="px-1 text-xs leading-relaxed text-[#151115]/80 dark:text-white/75">
                {t("no_notes_filter")}
              </li>
            )}
            {filteredNotes.map((note) => (
              <li key={note.id} className="shrink-0 md:shrink">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedId(note.id)}
                    className={noteItemClass(note.id === selectedId)}
                  >
                    {note.is_docked ? "★ " : ""}
                    {note.title || t("new_note")}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(note)}
                    aria-label={t("delete_note")}
                    className={`${iconButtonClass} text-[#151115]/70 hover:bg-red-500/10 hover:text-red-600 dark:text-white/75 dark:hover:text-red-400`}
                  >
                    <TrashIcon />
                  </button>
                </div>
                {badgeFor(note) && (
                  <p className="mt-0.5 truncate px-1 font-mono text-[10px] tabular-nums text-[#7E4E68] dark:text-[#B8A3B0]">
                    {badgeFor(note)}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </aside>

        {selected ? (
          <div className="min-w-0 flex-1 rounded-2xl border border-[#E2B4CC]/25 bg-[#FFFFFF] p-6 dark:bg-[#1E161E]">
            <input
              ref={titleRef}
              value={selected.title}
              onChange={(event) =>
                setNotes((rows) =>
                  rows.map((row) => (row.id === selected.id ? { ...row, title: event.target.value } : row)),
                )
              }
              onBlur={(event) => persist(selected, { title: event.target.value })}
              placeholder={t("new_note")}
              className="w-full border-0 bg-transparent text-xl font-bold text-[#151115] outline-none focus:ring-0 dark:text-[#F8F2F6]"
            />

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setPicker((current) => (current === "client" ? null : "client"))}
                  aria-expanded={picker === "client"}
                  className={pillClass}
                >
                  {selectedClientName || t("link_client")}
                </button>
                {picker === "client" && (
                  <>
                    <button
                      type="button"
                      aria-label={t("cancel")}
                      onClick={() => setPicker(null)}
                      className="fixed inset-0 z-10 cursor-default"
                    />
                    <div className={menuClass}>
                      <button
                        type="button"
                        onClick={() => {
                          void persist(selected, { linked_client_id: null });
                          setPicker(null);
                        }}
                        className={optionClass}
                      >
                        {t("no_link")}
                      </button>
                      {clients.map((client) => (
                        <button
                          key={client.id}
                          type="button"
                          onClick={() => {
                            void persist(selected, { linked_client_id: client.id });
                            setPicker(null);
                          }}
                          className={optionClass}
                        >
                          {client.name}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setPicker((current) => (current === "invoice" ? null : "invoice"))}
                  aria-expanded={picker === "invoice"}
                  className={pillClass}
                >
                  {selectedInvoiceNumber || t("link_invoice")}
                </button>
                {picker === "invoice" && (
                  <>
                    <button
                      type="button"
                      aria-label={t("cancel")}
                      onClick={() => setPicker(null)}
                      className="fixed inset-0 z-10 cursor-default"
                    />
                    <div className={menuClass}>
                      <button
                        type="button"
                        onClick={() => {
                          void persist(selected, { linked_invoice_id: null });
                          setPicker(null);
                        }}
                        className={optionClass}
                      >
                        {t("no_link")}
                      </button>
                      {invoices.map((invoice) => (
                        <button
                          key={invoice.id}
                          type="button"
                          onClick={() => {
                            void persist(selected, { linked_invoice_id: invoice.id });
                            setPicker(null);
                          }}
                          className={optionClass}
                        >
                          {invoice.number}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => void persist(selected, { is_docked: !selected.is_docked })}
                aria-pressed={selected.is_docked}
                className={`${pillClass} ${
                  selected.is_docked
                    ? "border-[#85587D] bg-[#85587D] text-[#120D11] dark:border-[#D8A8D3] dark:bg-[#D8A8D3] dark:text-[#120D11]"
                    : ""
                }`}
              >
                <PinIcon active={selected.is_docked} />
                {selected.is_docked ? t("unpin") : t("pin_dock")}
              </button>
            </div>

            {badgeFor(selected) && (
              <p className="mt-2 font-mono text-[11px] tabular-nums text-[#7E4E68] dark:text-[#B8A3B0]">
                {badgeFor(selected)}
              </p>
            )}

            <textarea
              value={selected.content}
              onChange={(event) =>
                setNotes((rows) =>
                  rows.map((row) => (row.id === selected.id ? { ...row, content: event.target.value } : row)),
                )
              }
              onBlur={(event) => persist(selected, { content: event.target.value })}
              className="mt-4 h-[50vh] w-full resize-none border-0 bg-transparent text-sm leading-7 text-[#151115]/85 outline-none dark:text-[#F8F2F6]"
            />
          </div>
        ) : (
          <div className="min-w-0 flex-1 rounded-2xl border border-[#E2B4CC]/25 bg-[#FFFFFF] p-10 text-center dark:bg-[#1E161E]">
            <p className="text-sm text-[#151115]/70 dark:text-white/75">{t("empty_notes")}</p>
          </div>
        )}
      </div>
    </div>
  );
}
