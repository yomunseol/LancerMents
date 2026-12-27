"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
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

function NotesInner() {
  const t = useTranslations();
  const ws = useWorkspaceGate();
  const searchParams = useSearchParams();
  const requestedNoteId = searchParams.get("note");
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
        const requested = requestedNoteId
          ? rows.find((row) => row.id === requestedNoteId)
          : undefined;
        if (requested) {
          setSelectedId(requested.id);
          setActiveFilter("all");
        } else {
          setSelectedId((prev) =>
            prev && rows.some((row) => row.id === prev)
              ? prev
              : rows[0]?.id ?? null,
          );
        }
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
  }, [ws?.id, load, loadContext, t, requestedNoteId]);

  useEffect(() => {
    if (!requestedNoteId) return;
    if (!notes.some((note) => note.id === requestedNoteId)) return;
    setSelectedId(requestedNoteId);
    setActiveFilter("all");
  }, [requestedNoteId, notes]);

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
        <div className="h-10 w-48 animate-pulse rounded-control bg-accent-soft" />
        <div className="h-64 animate-pulse rounded-card bg-accent-soft" />
      </div>
    );
  }

  if (fb?.kind === "error" && fb.onRetry) {
    return (
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.025em] text-primary-text">{t("notes")}</h1>
        <div className="mt-6">
          <FeedbackBanner kind={fb.kind} label={fb.label} raw={fb.raw} onRetry={fb.onRetry} />
        </div>
      </div>
    );
  }

  const noteItemClass = (active: boolean) =>
    `w-full truncate rounded-lg px-3 py-2 text-left text-sm transition-colors duration-200 ${
      active
        ? "bg-accent-soft text-accent"
        : "text-muted-text hover:bg-accent-soft hover:text-primary-text"
    }`;

  const iconButtonClass =
    "flex h-6 w-6 shrink-0 items-center justify-center rounded-control transition-colors duration-200 hover:bg-accent-soft hover:text-accent";

  const pillClass =
    "inline-flex items-center gap-1.5 rounded-control bg-surface px-2.5 py-1 text-[11px] font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft";

  const menuClass =
    "lm-card absolute z-20 mt-1 max-h-56 w-56 overflow-y-auto border border-hairline bg-surface p-1";

  const optionClass =
    "block w-full truncate rounded-control px-2 py-1.5 text-left text-xs text-primary-text transition-colors duration-200 hover:bg-accent-soft";

  const selectedClientName = clientName(selected?.linked_client_id ?? null);
  const selectedInvoiceNumber = invoiceNumber(selected?.linked_invoice_id ?? null);

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-[-0.025em] text-primary-text">{t("notes")}</h1>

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
            className="lm-card flex w-full items-center justify-center gap-2 p-3 text-sm font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft disabled:opacity-50"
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
                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold transition-colors duration-200 ${
 active
 ? "bg-accent text-accent-foreground"
 : "text-muted-text hover:bg-accent-soft hover:text-primary-text"
 }`}
                >
                  {t(`filter_${key}`)}
                  <span className="font-mono text-[10px] tabular-nums">{counts[key]}</span>
                </button>
              );
            })}
          </div>

          <ul className="mt-3 flex gap-2 overflow-x-auto pb-1 md:max-h-[50vh] md:flex-col md:gap-1 md:overflow-x-visible md:overflow-y-auto md:pb-0">
            {filteredNotes.length === 0 && (
              <li className="px-1 text-xs leading-relaxed text-muted-text">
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
                    className={`${iconButtonClass} text-muted-text hover:bg-red-500/10 hover:text-red-700 dark:hover:text-red-400`}
                  >
                    <TrashIcon />
                  </button>
                </div>
                {badgeFor(note) && (
                  <p className="lm-numeric mt-0.5 truncate px-1 font-mono text-[10px] text-muted-text">
                    {badgeFor(note)}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </aside>

        {selected ? (
          <div className="lm-card min-w-0 flex-1 border border-hairline bg-surface p-6">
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
              className="w-full border-0 bg-transparent text-xl font-semibold text-primary-text outline-none focus:ring-0"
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
 ? "bg-accent text-accent-foreground"
 : ""
 }`}
              >
                <PinIcon active={selected.is_docked} />
                {selected.is_docked ? t("unpin") : t("pin_dock")}
              </button>
            </div>

            {badgeFor(selected) && (
              <p className="lm-numeric mt-2 font-mono text-[11px] text-muted-text">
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
              className="mt-4 h-[50vh] w-full resize-none border-0 bg-transparent text-sm leading-7 text-primary-text/85 outline-none"
            />
          </div>
        ) : (
          <div className="lm-card min-w-0 flex-1 border border-hairline bg-surface p-10 text-center">
            <p className="text-sm text-muted-text">{t("empty_notes")}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function NotesPage() {
  return (
    <Suspense fallback={null}>
      <NotesInner />
    </Suspense>
  );
}
