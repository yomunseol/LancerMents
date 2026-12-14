"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import {
  attachmentLabel,
  createNote,
  loadNotes,
  updateNote,
  type NoteRow,
} from "@/lib/notes";
import { countUnreadCollabMessages } from "@/lib/collab";
import { useWorkspaceGate } from "@/app/dashboard/useWorkspaceData";
import { useCollabDock } from "@/app/dashboard/CollabDockContext";
import CollabChatPanel from "@/app/components/CollabChatPanel";

type DockTab = "notes" | "collab";

function MoreHorizontalIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="12" r="1.7" />
      <circle cx="12" cy="12" r="1.7" />
      <circle cx="19" cy="12" r="1.7" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function UnpinIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

// Unified bottom-right dock: pinned notes stack + Collab Chat (••• trigger).
export default function CornerDock() {
  const t = useTranslations();
  const ws = useWorkspaceGate();
  const workspaceId = ws?.id ?? "";
  const { threadRequest } = useCollabDock();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<DockTab>("notes");
  const [meId, setMeId] = useState("");
  const [unread, setUnread] = useState(0);

  const [rows, setRows] = useState<NoteRow[]>([]);
  const [clientNames, setClientNames] = useState<Record<string, string>>({});
  const [invoiceNumbers, setInvoiceNumbers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const refreshNotes = useCallback(async () => {
    if (!workspaceId) return;
    try {
      const docked = await loadNotes(workspaceId, { docked: true });
      setRows(docked);

      const clientIds = Array.from(
        new Set(docked.map((row) => row.linked_client_id).filter((id): id is string => !!id)),
      );
      const invoiceIds = Array.from(
        new Set(docked.map((row) => row.linked_invoice_id).filter((id): id is string => !!id)),
      );

      if (clientIds.length > 0) {
        const { data } = await supabase.from("clients").select("id,name").in("id", clientIds);
        const map: Record<string, string> = {};
        for (const client of (data ?? []) as { id: string; name: string }[]) {
          map[client.id] = client.name;
        }
        setClientNames(map);
      }
      if (invoiceIds.length > 0) {
        const { data } = await supabase.from("invoices").select("id,number").in("id", invoiceIds);
        const map: Record<string, string> = {};
        for (const invoice of (data ?? []) as { id: string; number: string | null }[]) {
          if (invoice.number) map[invoice.id] = invoice.number;
        }
        setInvoiceNumbers(map);
      }
    } catch {
      setRows([]);
    }
  }, [workspaceId]);

  const refreshUnread = useCallback(async () => {
    if (!meId) return;
    try {
      setUnread(await countUnreadCollabMessages(meId));
    } catch {
      /* keep the last known count */
    }
  }, [meId]);

  const handleUnreadRefresh = useCallback(() => {
    void refreshUnread();
  }, [refreshUnread]);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) setMeId(data.user.id);
    });
  }, []);

  useEffect(() => {
    if (!meId) return;
    void refreshUnread();
    const channel = supabase
      .channel("collab-inbox")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "collab_messages" },
        () => {
          void refreshUnread();
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [meId, refreshUnread]);

  useEffect(() => {
    if (!workspaceId) return;
    void refreshNotes();

    // The Notes hub dispatches this after any pin/attach/delete so the dock
    // reflects changes immediately without a reload.
    function onNotesUpdated() {
      void refreshNotes();
    }
    window.addEventListener("notes-updated", onNotesUpdated);
    return () => window.removeEventListener("notes-updated", onNotesUpdated);
  }, [workspaceId, refreshNotes]);

  useEffect(() => {
    if (!threadRequest) return;
    setOpen(true);
    setTab("collab");
  }, [threadRequest?.nonce, threadRequest]);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of Object.values(pending)) clearTimeout(timer);
    };
  }, []);

  function patchLocal(id: string, patch: Partial<NoteRow>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  function scheduleSave(id: string, patch: { title?: string; content?: string }) {
    patchLocal(id, patch);
    if (timers.current[id]) clearTimeout(timers.current[id]);
    timers.current[id] = setTimeout(() => {
      void updateNote(id, patch).catch(() => undefined);
      delete timers.current[id];
    }, 700);
  }

  async function quickPin() {
    if (!workspaceId || busy) return;
    setBusy(true);
    try {
      const created = await createNote(workspaceId, { is_docked: true });
      setRows((current) => [created, ...current]);
    } catch {
      /* keep the dock usable even if the insert fails */
    } finally {
      setBusy(false);
    }
  }

  async function unpin(id: string) {
    setRows((current) => current.filter((row) => row.id !== id));
    try {
      await updateNote(id, { is_docked: false });
    } catch {
      void refreshNotes();
    }
  }

  if (!workspaceId) return null;

  const badge = rows.length + unread;

  const tabClass = (active: boolean) =>
    `rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors duration-200 ${
      active
        ? "bg-[#E2B4CC] text-[#120D12]"
        : "text-[#151115]/80 hover:bg-[#E2B4CC]/10 dark:text-[#C4B0BC] dark:opacity-100 dark:hover:bg-[#1E161E]"
    }`;

  return (
    <div className="fixed bottom-5 end-5 z-40 flex flex-col items-end gap-2">
      {open && (
        <section
          aria-label={t("dock.title")}
          className="flex max-h-[70vh] w-80 flex-col rounded-2xl border border-[#E2B4CC]/25 bg-[#FFFFFF] shadow-2xl sm:w-96 dark:bg-[#1E161E]"
        >
          <header className="flex items-center justify-between gap-2 border-b border-[#E2B4CC]/25 px-3 py-2">
            <div
              role="tablist"
              className="flex items-center gap-1 rounded-lg border border-[#E2B4CC]/25 bg-[#F8F4F7] p-0.5 dark:bg-[#120D12]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === "notes"}
                onClick={() => setTab("notes")}
                className={tabClass(tab === "notes")}
              >
                {t("notes")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "collab"}
                onClick={() => {
                  setTab("collab");
                  void refreshUnread();
                }}
                className={tabClass(tab === "collab")}
              >
                {t("dock_chat")}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("dock.tuck")}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#151115]/80 transition-colors duration-200 hover:bg-[#151115]/10 dark:text-white/75 dark:hover:bg-[#D8A8D3]/10"
            >
              <ChevronDownIcon />
            </button>
          </header>

          {tab === "notes" ? (
            <>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <p className="text-xs font-semibold tracking-normal text-[#151115] dark:text-white/75">
                  {t("dock.title")}
                </p>
                <button
                  type="button"
                  onClick={() => void quickPin()}
                  disabled={busy}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E2B4CC]/40 px-2 py-1 text-[11px] font-semibold text-[#7E4E68] transition-colors duration-200 hover:bg-[#E2B4CC]/10 disabled:opacity-50 dark:text-[#E2B4CC]"
                >
                  <PlusIcon />
                  {t("dock.quick_pin")}
                </button>
              </div>

              <div className="space-y-2.5 overflow-y-auto p-3 pt-0">
                {rows.length === 0 ? (
                  <p className="text-xs leading-relaxed text-[#151115]/80 dark:text-white/75">
                    {t("dock.empty")}
                  </p>
                ) : (
                  rows.map((row) => {
                    const badgeLabel = attachmentLabel(row, clientNames, invoiceNumbers);
                    return (
                      <article
                        key={row.id}
                        className="rounded-lg border border-[#E2B4CC]/25 bg-[#F8F4F7] p-2.5 dark:bg-[#120D12]"
                      >
                        <div className="flex items-start gap-2">
                          <input
                            value={row.title}
                            onChange={(event) => scheduleSave(row.id, { title: event.target.value })}
                            placeholder={t("dock.note_title")}
                            aria-label={t("dock.note_title")}
                            className="min-w-0 flex-1 truncate bg-transparent text-xs font-semibold text-[#151115] outline-none placeholder:text-[#151115]/50 dark:text-[#F8F2F6] dark:placeholder:text-white/60"
                          />
                          <button
                            type="button"
                            onClick={() => void unpin(row.id)}
                            aria-label={t("dock.unpin")}
                            className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[#151115]/70 transition-colors duration-200 hover:bg-[#151115]/10 hover:text-[#151115] dark:text-white/75 dark:hover:bg-[#D8A8D3]/10 dark:hover:text-[#F8F4F7]"
                          >
                            <UnpinIcon />
                          </button>
                        </div>
                        <textarea
                          value={row.content}
                          onChange={(event) => scheduleSave(row.id, { content: event.target.value })}
                          placeholder={t("dock.note_body")}
                          aria-label={t("dock.note_body")}
                          rows={3}
                          className="mt-1.5 w-full resize-none bg-transparent text-xs leading-5 text-[#151115]/85 outline-none placeholder:text-[#151115]/50 dark:text-[#F8F2F6] dark:placeholder:text-white/60"
                        />
                        {badgeLabel && (
                          <p className="mt-1 font-mono text-[10px] tabular-nums text-[#7E4E68] dark:text-[#B8A3B0]">
                            {badgeLabel.kind === "invoice"
                              ? t("badge_invoice", { number: badgeLabel.value })
                              : t("badge_client", { name: badgeLabel.value })}
                          </p>
                        )}
                      </article>
                    );
                  })
                )}
              </div>
            </>
          ) : meId ? (
            <CollabChatPanel
              meId={meId}
              workspaceId={workspaceId}
              threadRequest={threadRequest}
              onUnreadRefresh={handleUnreadRefresh}
            />
          ) : (
            <div className="space-y-2 p-3">
              <div className="h-10 animate-pulse rounded-lg bg-[#E2B4CC]/15" />
              <div className="h-10 animate-pulse rounded-lg bg-[#E2B4CC]/15" />
            </div>
          )}
        </section>
      )}

      <button
        type="button"
        onClick={() => {
          setOpen((value) => !value);
          if (!open) {
            void refreshNotes();
            void refreshUnread();
          }
        }}
        aria-expanded={open}
        aria-label={t("dock.open")}
        className="relative flex h-12 w-12 items-center justify-center rounded-full border border-[#E2B4CC]/30 bg-[#1E161E] text-[#E2B4CC] shadow-xl transition-transform duration-200 hover:scale-105 active:translate-y-px"
      >
        <MoreHorizontalIcon />
        {badge > 0 && !open && (
          <span className="absolute -top-1 -end-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E2B4CC] px-1 font-mono text-[10px] font-bold tabular-nums text-[#120D12]">
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </button>
    </div>
  );
}
