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
import { countUnreadCollabByThread } from "@/lib/collab";
import { countUnreadGuestRooms } from "@/lib/guest-chat";
import { useWorkspaceGate } from "@/app/dashboard/useWorkspaceData";
import { useCollabDock } from "@/app/dashboard/CollabDockContext";
import CollabChatPanel from "@/app/components/CollabChatPanel";

function StickyNoteIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11l5-5V5a2 2 0 0 0-2-2Z" />
      <path d="M15 21v-4a2 2 0 0 1 2-2h4" />
    </svg>
  );
}

function MessageCircleIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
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

// Bottom-right dock: dedicated Pinned Notes + Collab Chat triggers.
export default function CornerDock() {
  const t = useTranslations();
  const ws = useWorkspaceGate();
  const workspaceId = ws?.id ?? "";
  const { threadRequest } = useCollabDock();

  const [notesOpen, setNotesOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [meId, setMeId] = useState("");
  const [unreadByThread, setUnreadByThread] = useState<Record<string, number>>({});
  const [guestUnread, setGuestUnread] = useState(0);
  const unreadSeq = useRef(0);
  const clearedUnreadAt = useRef<Record<string, number>>({});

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
    const seq = ++unreadSeq.current;
    try {
      const map = await countUnreadCollabByThread(meId);
      if (seq !== unreadSeq.current) return;
      const now = Date.now();
      for (const [threadId, clearedAt] of Object.entries(clearedUnreadAt.current)) {
        if (now - clearedAt < 4000 && (map[threadId] ?? 0) > 0) {
          delete map[threadId];
        }
      }
      setUnreadByThread(map);
    } catch {
      /* keep the last known counts */
    }
  }, [meId]);

  const clearThreadUnread = useCallback((threadId: string) => {
    unreadSeq.current += 1;
    clearedUnreadAt.current[threadId] = Date.now();
    setUnreadByThread((current) => {
      if ((current[threadId] ?? 0) === 0 && !(threadId in current)) return current;
      const next = { ...current };
      delete next[threadId];
      return next;
    });
  }, []);

  const refreshGuestUnread = useCallback(async () => {
    if (!workspaceId) {
      setGuestUnread(0);
      return;
    }
    try {
      setGuestUnread(await countUnreadGuestRooms(workspaceId));
    } catch {
      /* keep the last known count */
    }
  }, [workspaceId]);

  const handleUnreadRefresh = useCallback(() => {
    void refreshUnread();
    void refreshGuestUnread();
  }, [refreshUnread, refreshGuestUnread]);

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
    if (!workspaceId) return;
    void refreshGuestUnread();
    function onGuestChatUpdated() {
      void refreshGuestUnread();
    }
    window.addEventListener("guest-chat-updated", onGuestChatUpdated);
    const channel = supabase
      .channel(`guest-rooms-${workspaceId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "guest_chat_messages" },
        () => {
          void refreshGuestUnread();
        },
      )
      .subscribe();
    return () => {
      window.removeEventListener("guest-chat-updated", onGuestChatUpdated);
      void supabase.removeChannel(channel);
    };
  }, [workspaceId, refreshGuestUnread]);

  useEffect(() => {
    if (!threadRequest) return;
    setChatOpen(true);
    setNotesOpen(false);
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

  const unreadTotal =
    Object.values(unreadByThread).reduce((sum, count) => sum + count, 0) +
    guestUnread;

  const triggerClass =
    "relative flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent-text transition-colors duration-200 hover:bg-accent hover:text-accent-foreground active:translate-y-px";

  const badgeClass =
    "absolute -top-1 -end-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 font-mono text-[10px] font-bold tabular-nums text-accent-foreground";

  return (
    <div className="fixed bottom-5 end-4 z-40 flex flex-col items-end gap-2 sm:end-5">
      {notesOpen && (
        <section
          aria-label={t("notes")}
          className="flex max-h-[70vh] w-[calc(100vw-2rem)] max-w-sm flex-col lm-card border border-hairline bg-surface sm:w-80"
        >
          <header className="flex items-center justify-between gap-2 border-b border-hairline px-3 py-2">
            <p className="text-xs font-semibold tracking-normal text-primary-text">
              {t("dock.title")}
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void quickPin()}
                disabled={busy}
                className="inline-flex items-center gap-1 rounded-control px-2 py-1 text-[11px] font-semibold text-accent-text transition-colors duration-200 hover:bg-accent-soft disabled:opacity-50"
              >
                <PlusIcon />
                {t("dock.quick_pin")}
              </button>
              <button
                type="button"
                onClick={() => setNotesOpen(false)}
                aria-label={t("dock.tuck")}
                className="flex h-6 w-6 items-center justify-center rounded-control text-muted-text transition-colors duration-200 hover:bg-accent-soft hover:text-primary-text"
              >
                <ChevronDownIcon />
              </button>
            </div>
          </header>

          <div className="space-y-2.5 overflow-y-auto p-3">
            {rows.length === 0 ? (
              <p className="text-xs leading-relaxed text-muted-text">
                {t("dock.empty")}
              </p>
            ) : (
              rows.map((row) => {
                const badgeLabel = attachmentLabel(row, clientNames, invoiceNumbers);
                return (
                  <article
                    key={row.id}
                    className="rounded-control border border-hairline bg-canvas p-2.5"
                  >
                    <div className="flex items-start gap-2">
                      <input
                        value={row.title}
                        onChange={(event) => scheduleSave(row.id, { title: event.target.value })}
                        placeholder={t("dock.note_title")}
                        aria-label={t("dock.note_title")}
                        className="min-w-0 flex-1 truncate bg-transparent text-xs font-semibold text-primary-text outline-none placeholder:text-muted-text"
                      />
                      <button
                        type="button"
                        onClick={() => void unpin(row.id)}
                        aria-label={t("dock.unpin")}
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-control text-muted-text transition-colors duration-200 hover:bg-accent-soft hover:text-primary-text"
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
                      className="mt-1.5 w-full resize-none bg-transparent text-xs leading-5 text-primary-text outline-none placeholder:text-muted-text"
                    />
                    {badgeLabel && (
                      <p className="mt-1 font-mono text-[10px] tabular-nums text-muted-text">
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
        </section>
      )}

      {chatOpen && (
        <section
          aria-label={t("dock_chat")}
          className="flex max-h-[75vh] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden lm-card border border-hairline bg-surface sm:w-[400px] sm:max-w-none"
        >
          {meId ? (
            <CollabChatPanel
              meId={meId}
              workspaceId={workspaceId}
              threadRequest={threadRequest}
              unreadByThread={unreadByThread}
              clearThreadUnread={clearThreadUnread}
              refreshUnread={handleUnreadRefresh}
            />
          ) : (
            <div className="space-y-2 p-3">
              <div className="h-10 animate-pulse rounded-control bg-accent-soft" />
              <div className="h-10 animate-pulse rounded-control bg-accent-soft" />
            </div>
          )}
        </section>
      )}

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => {
            const next = !notesOpen;
            setNotesOpen(next);
            if (next) {
              setChatOpen(false);
              void refreshNotes();
            }
          }}
          aria-expanded={notesOpen}
          aria-label={t("notes")}
          className={triggerClass}
        >
          <StickyNoteIcon />
          {rows.length > 0 && (
            <span className={badgeClass}>
              {rows.length > 99 ? "99+" : rows.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            const next = !chatOpen;
            setChatOpen(next);
            if (next) {
              setNotesOpen(false);
              void refreshUnread();
            }
          }}
          aria-expanded={chatOpen}
          aria-label={t("dock_chat")}
          className={triggerClass}
        >
          <MessageCircleIcon />
          {unreadTotal > 0 && (
            <span className={badgeClass}>
              {unreadTotal > 99 ? "99+" : unreadTotal}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
