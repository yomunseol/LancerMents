"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { formatCurrency, formatDate, formatRelative } from "@/lib/format";
import {
  ensureCollabCode,
  ensureCollabThread,
  findCollabUser,
  initialsOf,
  listAttachableInvoices,
  listAttachableNotes,
  listAttachableOffers,
  listAttachableTasks,
  loadCollabMessages,
  loadCollabThreadMeta,
  loadCollabThreads,
  loadMyCollabProfile,
  markCollabThreadRead,
  normalizeCollabAttachment,
  roleKey,
  sendCollabMessage,
  type AttachableInvoice,
  type CollabAttachment,
  type CollabMessage,
  type CollabPartner,
  type CollabThread,
  type TaskAttachment,
  type OfferAttachment,
  type NoteAttachment,
} from "@/lib/collab";
import { rawReason } from "@/app/components/FeedbackBanner";
import CollabAttachmentCard from "@/app/components/CollabAttachmentCard";
import {
  useCollabDock,
  type ThreadRequest,
} from "@/app/dashboard/CollabDockContext";

type Section = "chats" | "new" | "thread";
type AttachTab = "invoice" | "task" | "offer" | "note";

const ATTACH_TABS: { id: AttachTab; key: string }[] = [
  { id: "invoice", key: "invoice" },
  { id: "task", key: "att_task" },
  { id: "offer", key: "att_offer" },
  { id: "note", key: "att_note" },
];

type PickerItem =
  | AttachableInvoice
  | TaskAttachment
  | OfferAttachment
  | NoteAttachment;

function SendIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function PaperclipIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 11.5l-8.5 8.5a5 5 0 0 1-7-7L14 4.5a3.5 3.5 0 0 1 5 5L10.5 18a2 2 0 0 1-2.8-2.8L15 7.9" />
    </svg>
  );
}

export default function CollabChatPanel({
  meId,
  threadRequest,
  unreadByThread,
  clearThreadUnread,
  refreshUnread,
  workspaceId,
}: {
  meId: string;
  threadRequest: ThreadRequest | null;
  unreadByThread: Record<string, number>;
  clearThreadUnread: (threadId: string) => void;
  refreshUnread: () => void;
  workspaceId: string;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const { ackThread } = useCollabDock();

  const [section, setSection] = useState<Section>("chats");
  const [threads, setThreads] = useState<CollabThread[]>([]);
  const [threadsLoading, setThreadsLoading] = useState(true);
  const [threadsError, setThreadsError] = useState<string | null>(null);
  const [activeThread, setActiveThread] = useState<{
    id: string;
    partner: CollabPartner | null;
  } | null>(null);
  const [messages, setMessages] = useState<CollabMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<AttachTab>("invoice");
  const [pickerItems, setPickerItems] = useState<
    Partial<Record<AttachTab, PickerItem[]>>
  >({});
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [selectedAttachment, setSelectedAttachment] = useState<CollabAttachment | null>(null);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const [lookupValue, setLookupValue] = useState("");
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [myCode, setMyCode] = useState<string | null>(null);
  const [myName, setMyName] = useState("");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const refreshThreads = useCallback(async () => {
    setThreadsLoading(true);
    setThreadsError(null);
    try {
      const rows = await loadCollabThreads(meId);
      setThreads(rows);
    } catch (error) {
      setThreadsError(rawReason(error));
    } finally {
      setThreadsLoading(false);
    }
  }, [meId]);

  useEffect(() => {
    setOrigin(window.location.origin);
    void refreshThreads();
  }, [refreshThreads]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const profile = await loadMyCollabProfile(meId);
        if (!cancelled) setMyName(profile.display_name ?? "");
        const code = await ensureCollabCode(profile);
        if (!cancelled) setMyCode(code);
      } catch (error) {
        if (!cancelled) setInviteError(rawReason(error));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [meId]);

  // A request from the User Hub (or an invite link) opens that thread directly.
  useEffect(() => {
    if (!threadRequest) return;
    const request = threadRequest;
    ackThread(request.nonce);
    let cancelled = false;
    setMessages([]);
    (async () => {
      try {
        const meta = await loadCollabThreadMeta(request.threadId, meId);
        if (cancelled) return;
        setActiveThread(
          meta ?? {
            id: request.threadId,
            partner: { id: "", display_name: null, business_type: null },
          },
        );
        setSection("thread");
      } catch (error) {
        if (!cancelled) setThreadsError(rawReason(error));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [threadRequest, meId, ackThread]);

  useEffect(() => {
    if (section !== "thread" || !activeThread) return;
    const threadId = activeThread.id;
    let cancelled = false;

    setMessagesLoading(true);
    setMessagesError(null);
    loadCollabMessages(threadId)
      .then((rows) => {
        if (!cancelled) setMessages(rows);
      })
      .catch((error) => {
        if (!cancelled) setMessagesError(rawReason(error));
      })
      .finally(() => {
        if (!cancelled) setMessagesLoading(false);
      });

    // Zero this thread locally right away, then persist read_at and re-count.
    clearThreadUnread(threadId);
    void markCollabThreadRead(threadId, meId)
      .then(() => refreshUnread())
      .catch(() => undefined);

    const channel = supabase
      .channel(`collab-thread-${threadId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "collab_messages",
          filter: `thread_id=eq.${threadId}`,
        },
        (payload) => {
          const rawIncoming = payload.new as CollabMessage & {
            attachment?: unknown;
          };
          const incoming: CollabMessage = {
            ...rawIncoming,
            body: rawIncoming.body ?? "",
            attachment: normalizeCollabAttachment(rawIncoming.attachment),
          };
          setMessages((current) =>
            current.some((message) => message.id === incoming.id)
              ? current
              : [...current, incoming],
          );
          if (incoming.sender_id !== meId) {
            clearThreadUnread(threadId);
            void markCollabThreadRead(threadId, meId)
              .then(() => refreshUnread())
              .catch(() => undefined);
          }
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [section, activeThread, meId, clearThreadUnread, refreshUnread]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, section]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  // Switching threads clears any half-built attachment.
  useEffect(() => {
    setPickerOpen(false);
    setPickerError(null);
    setSelectedAttachment(null);
    setPickerItems({});
    setToast(null);
  }, [activeThread?.id, section]);

  const showToast = useCallback((message: string) => {
    setToast({ id: Date.now(), message });
  }, []);

  const loadPicker = useCallback(
    async (tab: AttachTab) => {
      if (!workspaceId) return;
      setPickerLoading(true);
      setPickerError(null);
      try {
        let items: PickerItem[];
        if (tab === "invoice") items = await listAttachableInvoices(workspaceId);
        else if (tab === "task") items = await listAttachableTasks(workspaceId);
        else if (tab === "offer") items = await listAttachableOffers(workspaceId);
        else items = await listAttachableNotes(workspaceId);
        setPickerItems((current) => ({ ...current, [tab]: items }));
      } catch (error) {
        setPickerError(rawReason(error));
      } finally {
        setPickerLoading(false);
      }
    },
    [workspaceId],
  );

  function selectPickerTab(tab: AttachTab) {
    setPickerTab(tab);
    setPickerError(null);
    if (!pickerItems[tab]) void loadPicker(tab);
  }

  function summaryOf(attachment: CollabAttachment): string {
    if (attachment.type === "invoice") {
      return t("att_shared_invoice", {
        number: attachment.number ?? attachment.id.slice(0, 6).toUpperCase(),
      });
    }
    if (attachment.type === "task") {
      return t("att_shared_task", { title: attachment.title || "—" });
    }
    if (attachment.type === "offer") {
      return t("att_shared_offer", { title: attachment.title || "—" });
    }
    return t("att_shared_note", { title: attachment.title || "—" });
  }

  function pickItem(item: PickerItem) {
    if (item.type === "invoice") {
      setSelectedAttachment({
        type: "invoice",
        id: item.id,
        number: item.number,
        amount: item.amount,
        status: item.status,
        line_items: item.line_items,
        issue_date: item.issue_date,
        due_date: item.due_date,
        notes: item.notes,
        sender_name: myName || null,
      });
    } else if (item.type === "task") {
      setSelectedAttachment({
        type: "task",
        id: item.id,
        title: item.title,
        due_date: item.due_date,
        completed: item.completed,
      });
    } else if (item.type === "offer") {
      setSelectedAttachment({
        type: "offer",
        id: item.id,
        title: item.title,
        category: item.category,
        rate: item.rate,
        status: item.status,
        context: item.context,
      });
    } else {
      setSelectedAttachment({
        type: "note",
        id: item.id,
        title: item.title,
        content: item.content,
      });
    }
    setPickerOpen(false);
  }

  async function openThread(thread: CollabThread) {
    setMessages([]);
    setActiveThread({ id: thread.id, partner: thread.partner });
    setSection("thread");
  }

  async function handleSendMessage(event: FormEvent) {
    event.preventDefault();
    if (!activeThread || sending) return;
    if (!text.trim() && !selectedAttachment) return;
    setSending(true);
    setMessagesError(null);
    try {
      const created = await sendCollabMessage(
        activeThread.id,
        meId,
        text,
        selectedAttachment,
        selectedAttachment ? summaryOf(selectedAttachment) : null,
      );
      setText("");
      setSelectedAttachment(null);
      setPickerOpen(false);
      setMessages((current) =>
        current.some((message) => message.id === created.id)
          ? current
          : [...current, created],
      );
      if (created.attachment) {
        void refreshThreads();
      }
    } catch (error) {
      const detail = rawReason(error);
      console.error("[collab] send failed", error);
      setMessagesError(detail);
      showToast(`${t("err_save")} · ${detail}`);
    } finally {
      setSending(false);
    }
  }

  async function lookupUser(event: FormEvent) {
    event.preventDefault();
    const value = lookupValue.trim();
    if (!value || lookupBusy) return;
    setLookupBusy(true);
    setLookupError(null);
    try {
      const found = await findCollabUser(value);
      if (!found) {
        setLookupError(t("dock_user_not_found"));
        return;
      }
      if (found.id === meId) {
        setLookupError(t("dock_self_chat"));
        return;
      }
      const threadId = await ensureCollabThread(meId, found.id);
      setLookupValue("");
      setMessages([]);
      setActiveThread({
        id: threadId,
        partner: {
          id: found.id,
          display_name: found.display_name,
          business_type: found.business_type,
        },
      });
      setSection("thread");
      void refreshThreads();
    } catch (error) {
      setLookupError(rawReason(error));
    } finally {
      setLookupBusy(false);
    }
  }

  async function copyInvite() {
    if (!myCode) return;
    try {
      await navigator.clipboard.writeText(`${origin}/dashboard/hub?join=${myCode}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      setInviteError(rawReason(error));
    }
  }

  const subTabClass = (active: boolean) =>
    `rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors duration-200 ${
      active
        ? "bg-[#E2B4CC] text-[#120D12]"
        : "text-[#151115]/80 hover:bg-[#E2B4CC]/10 dark:text-[#C4B0BC] dark:opacity-100"
    }`;

  const inputClass =
    "h-9 min-w-0 flex-1 rounded-lg border border-[#E2B4CC]/25 bg-[#FFFFFF] px-3 text-xs text-[#151115] placeholder:text-[#7E4E68]/70 transition-colors duration-200 focus:border-[#7E4E68] focus:outline-none dark:bg-[#120D12] dark:text-[#F8F2F6] dark:placeholder:text-white/60";

  function rolePill(businessType: string | null) {
    const key = roleKey(businessType);
    return key ? t(key) : businessType;
  }

  function statusKey(status: string | null) {
    if (status === "sent" || status === "paid" || status === "overdue") {
      return `status_${status}`;
    }
    return "status_draft";
  }

  function renderPickerRow(item: PickerItem) {
    if (item.type === "invoice") {
      return (
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex items-center justify-between gap-2">
            <span className="truncate font-mono text-[11px] font-semibold tabular-nums text-[#151115] dark:text-[#F8F2F6]">
              {item.number ?? "—"}
            </span>
            <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100">
              {formatCurrency(item.amount, locale)}
            </span>
          </span>
          <span className="flex items-center justify-between gap-2 text-[10px] text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100">
            <span className="truncate">{item.clientName ?? "—"}</span>
            <span className="shrink-0">{t(statusKey(item.status))}</span>
          </span>
        </span>
      );
    }
    if (item.type === "task") {
      return (
        <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
          <span className="truncate text-[11px] text-[#151115] dark:text-[#F8F2F6]">
            {item.title || "—"}
          </span>
          <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100">
            {item.due_date ? formatDate(item.due_date, locale) : ""}
            {item.completed ? " ✓" : ""}
          </span>
        </span>
      );
    }
    if (item.type === "offer") {
      return (
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex items-center justify-between gap-2">
            <span className="truncate text-[11px] font-semibold text-[#151115] dark:text-[#F8F2F6]">
              {item.title || "—"}
            </span>
            <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100">
              {formatCurrency(item.rate, locale)}
            </span>
          </span>
          {(item.category || item.context) && (
            <span className="truncate text-[10px] text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100">
              {[item.category, item.context].filter(Boolean).join(" · ")}
            </span>
          )}
        </span>
      );
    }
    return (
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[11px] font-semibold text-[#151115] dark:text-[#F8F2F6]">
          {item.title || "—"}
        </span>
        {item.content && (
          <span className="truncate text-[10px] text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100">
            {item.content}
          </span>
        )}
      </span>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {section === "thread" && activeThread ? (
        <>
          <div className="flex items-center gap-2 border-b border-[#E2B4CC]/25 px-3 py-2">
            <button
              type="button"
              onClick={() => {
                setSection("chats");
                setActiveThread(null);
                void refreshThreads();
              }}
              aria-label={t("back")}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#7E4E68] transition-colors duration-200 hover:bg-[#E2B4CC]/10 dark:text-[#E2B4CC]"
            >
              ←
            </button>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#85587D]/15 text-xs font-bold text-[#7E4E68] dark:bg-[#E2B4CC]/15 dark:text-[#E2B4CC]">
              {initialsOf(activeThread.partner?.display_name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#151115] dark:text-[#F8F2F6]">
                {activeThread.partner?.display_name || activeThread.partner?.id.slice(0, 8)}
              </p>
              {activeThread.partner?.business_type && (
                <span className="mt-0.5 inline-flex rounded-full border border-[#E2B4CC]/40 px-1.5 py-0.5 text-[10px] text-[#7E4E68] dark:text-[#E2B4CC]">
                  {rolePill(activeThread.partner.business_type)}
                </span>
              )}
            </div>
          </div>

          <div className="max-h-[46vh] min-h-28 flex-1 space-y-2 overflow-y-auto p-3">
            {messagesLoading ? (
              <div className="space-y-2">
                <div className="h-9 w-2/3 animate-pulse rounded-xl bg-[#E2B4CC]/15" />
                <div className="ms-auto h-9 w-1/2 animate-pulse rounded-xl bg-[#E2B4CC]/15" />
              </div>
            ) : messages.length === 0 ? (
              <p className="px-1 py-6 text-center text-xs text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100">
                {t("dock_no_messages")}
              </p>
            ) : (
              messages.map((message) => {
                const mine = message.sender_id === meId;
                const bubble = `max-w-[84%] rounded-xl px-3 py-2 text-xs leading-5 ${
                  mine
                    ? "ms-auto bg-[#E2B4CC] text-[#120D12]"
                    : "bg-[#F8F4F7] text-[#151115] dark:bg-[#271D27] dark:text-[#F8F2F6]"
                }`;
                if (message.attachment) {
                  return (
                    <div
                      key={message.id}
                      className={`flex flex-col gap-1 ${mine ? "items-end" : "items-start"}`}
                    >
                      {message.body && (
                        <div className={bubble}>
                          <p className="whitespace-pre-wrap break-words">{message.body}</p>
                        </div>
                      )}
                      <div className="w-full max-w-[92%] sm:max-w-[88%]">
                        <CollabAttachmentCard
                          attachment={message.attachment}
                          received={!mine}
                          workspaceId={workspaceId}
                          onToast={showToast}
                        />
                      </div>
                      <p
                        className={`font-mono text-[10px] tabular-nums ${
                          mine
                            ? "text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100"
                            : "text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100"
                        }`}
                      >
                        {formatRelative(message.created_at, locale)}
                      </p>
                    </div>
                  );
                }
                return (
                  <div key={message.id} className={bubble}>
                    <p className="whitespace-pre-wrap break-words">{message.body}</p>
                    <p
                      className={`mt-1 font-mono text-[10px] tabular-nums ${
                        mine
                          ? "text-[#120D12]/70"
                          : "text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100"
                      }`}
                    >
                      {formatRelative(message.created_at, locale)}
                    </p>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          {messagesError && (
            <p className="mx-3 mb-1 break-all font-mono text-[10px] text-red-600 dark:text-red-400">
              {messagesError}
            </p>
          )}

          {toast && (
            <div
              role="status"
              aria-live="polite"
              className="mx-3 mb-1 rounded-md border border-[#E2B4CC]/40 bg-[#F8F4F7] px-2.5 py-1.5 text-[11px] text-[#151115] dark:bg-[#261C26] dark:text-[#F8F2F6]"
            >
              {toast.message}
            </div>
          )}

          <div className="relative border-t border-[#E2B4CC]/25">
            {pickerOpen && (
              <div className="absolute bottom-full start-2 end-2 z-10 mb-1 rounded-xl border border-[#E2B4CC]/30 bg-[#FFFFFF] p-2 shadow-2xl dark:bg-[#1E161E]">
                <div className="flex items-center gap-1">
                  {ATTACH_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => selectPickerTab(tab.id)}
                      className={subTabClass(pickerTab === tab.id)}
                    >
                      {t(tab.key)}
                    </button>
                  ))}
                </div>
                <div className="mt-2 max-h-56 overflow-y-auto">
                  {pickerLoading ? (
                    <div className="space-y-1.5 p-1">
                      <div className="h-8 animate-pulse rounded-md bg-[#E2B4CC]/15" />
                      <div className="h-8 animate-pulse rounded-md bg-[#E2B4CC]/15" />
                    </div>
                  ) : pickerError ? (
                    <div className="p-1">
                      <p className="break-all font-mono text-[10px] text-red-600 dark:text-red-400">
                        {pickerError}
                      </p>
                      <button
                        type="button"
                        onClick={() => void loadPicker(pickerTab)}
                        className="mt-1.5 rounded-md border border-[#E2B4CC]/40 px-2 py-1 text-[11px] font-semibold text-[#7E4E68] dark:text-[#E2B4CC]"
                      >
                        {t("retry")}
                      </button>
                    </div>
                  ) : (pickerItems[pickerTab] ?? []).length === 0 ? (
                    <p className="px-2 py-3 text-center text-[11px] text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100">
                      {t("att_empty")}
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-0.5">
                      {(pickerItems[pickerTab] ?? []).map((item) => (
                        <li key={`${item.type}-${item.id}`}>
                          <button
                            type="button"
                            onClick={() => pickItem(item)}
                            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors duration-200 hover:bg-[#E2B4CC]/10"
                          >
                            {renderPickerRow(item)}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {selectedAttachment && (
              <div className="flex items-center justify-between gap-2 px-2.5 pt-2">
                <span className="inline-flex min-w-0 items-center gap-1.5 rounded-lg border border-[#E2B4CC]/30 bg-[#F8F4F7] px-2 py-1 text-[11px] text-[#151115] dark:bg-[#261C26] dark:text-[#F8F2F6]">
                  <PaperclipIcon />
                  <span className="truncate">{summaryOf(selectedAttachment)}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedAttachment(null)}
                  aria-label={t("att_remove")}
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[#7E4E68] transition-colors duration-200 hover:bg-[#E2B4CC]/10 dark:text-[#E2B4CC]"
                >
                  ×
                </button>
              </div>
            )}

            <form
              onSubmit={(event) => void handleSendMessage(event)}
              className="flex items-center gap-2 p-2.5"
            >
              <button
                type="button"
                onClick={() => {
                  const next = !pickerOpen;
                  setPickerOpen(next);
                  if (next && !pickerItems[pickerTab]) void loadPicker(pickerTab);
                }}
                aria-label={t("att_attach")}
                aria-expanded={pickerOpen}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2B4CC]/25 bg-[#FFFFFF] text-[#7E4E68] transition-colors duration-200 hover:border-[#E2B4CC]/60 dark:bg-[#261C26] dark:text-[#E2B4CC]"
              >
                <PlusIcon />
              </button>
              <input
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder={t("dock_write_message")}
                aria-label={t("dock_write_message")}
                className={inputClass}
              />
              <button
                type="submit"
                disabled={sending || (!text.trim() && !selectedAttachment)}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-[#E2B4CC] px-3 text-xs font-semibold text-[#120D12] transition-colors duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <SendIcon />
                {t("dock_send")}
              </button>
            </form>
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center gap-1 border-b border-[#E2B4CC]/25 px-3 py-2">
            <button
              type="button"
              onClick={() => {
                setSection("chats");
                setLookupError(null);
                void refreshThreads();
              }}
              className={subTabClass(section === "chats")}
            >
              {t("dock_my_chats")}
            </button>
            <button
              type="button"
              onClick={() => {
                setSection("new");
                setThreadsError(null);
              }}
              className={subTabClass(section === "new")}
            >
              {t("dock_new_chat")}
            </button>
          </div>

          {section === "chats" ? (
            <div className="max-h-[52vh] min-h-28 flex-1 overflow-y-auto p-2">
              {threadsLoading ? (
                <div className="space-y-2 p-1">
                  <div className="h-12 animate-pulse rounded-lg bg-[#E2B4CC]/15" />
                  <div className="h-12 animate-pulse rounded-lg bg-[#E2B4CC]/15" />
                </div>
              ) : threadsError ? (
                <div className="flex flex-col items-start gap-2 p-2">
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {t("err_load")}
                  </p>
                  <p className="break-all font-mono text-[10px] opacity-75">
                    {threadsError}
                  </p>
                  <button
                    type="button"
                    onClick={() => void refreshThreads()}
                    className="rounded-md border border-[#E2B4CC]/40 px-3 py-1 text-xs font-semibold text-[#7E4E68] dark:text-[#E2B4CC]"
                  >
                    {t("retry")}
                  </button>
                </div>
              ) : threads.length === 0 ? (
                <p className="px-2 py-6 text-center text-xs leading-5 text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100">
                  {t("dock_no_chats")}
                </p>
              ) : (
                <ul className="flex flex-col gap-0.5">
                  {threads.map((thread) => (
                    <li key={thread.id}>
                      <button
                        type="button"
                        onClick={() => void openThread(thread)}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors duration-200 hover:bg-[#E2B4CC]/10"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#85587D]/15 text-xs font-bold text-[#7E4E68] dark:bg-[#E2B4CC]/15 dark:text-[#E2B4CC]">
                          {initialsOf(thread.partner?.display_name)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-semibold text-[#151115] dark:text-[#F8F2F6]">
                              {thread.partner?.display_name || thread.partner?.id.slice(0, 8)}
                            </span>
                            {thread.partner?.business_type && (
                              <span className="shrink-0 rounded-full border border-[#E2B4CC]/40 px-1.5 py-0.5 text-[10px] text-[#7E4E68] dark:text-[#E2B4CC]">
                                {rolePill(thread.partner.business_type)}
                              </span>
                            )}
                            {(unreadByThread[thread.id] ?? 0) > 0 && (
                              <span className="ms-auto inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-[#E2B4CC] px-1 font-mono text-[9px] font-bold tabular-nums text-[#120D12]">
                                {unreadByThread[thread.id] > 99
                                  ? "99+"
                                  : unreadByThread[thread.id]}
                              </span>
                            )}
                            <span
                              className={`${
                                (unreadByThread[thread.id] ?? 0) > 0 ? "" : "ms-auto"
                              } shrink-0 font-mono text-[10px] tabular-nums text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100`}
                            >
                              {formatRelative(thread.lastActivity, locale)}
                            </span>
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] text-[#151115]/80 dark:text-white/75">
                            {thread.lastMessage?.body ||
                              thread.lastMessageText ||
                              t("dock_no_messages")}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-4 p-3">
              <div>
                <p className="text-xs font-semibold text-[#151115] dark:text-[#F8F2F6]">
                  {t("dock_lookup_label")}
                </p>
                <form
                  onSubmit={(event) => void lookupUser(event)}
                  className="mt-2 flex items-center gap-2"
                >
                  <input
                    value={lookupValue}
                    onChange={(event) => setLookupValue(event.target.value)}
                    placeholder={t("dock_lookup_placeholder")}
                    aria-label={t("dock_lookup_label")}
                    className={inputClass}
                  />
                  <button
                    type="submit"
                    disabled={lookupBusy || !lookupValue.trim()}
                    className="h-9 shrink-0 rounded-md bg-[#E2B4CC] px-3 text-xs font-semibold text-[#120D12] transition-colors duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {t("search")}
                  </button>
                </form>
                {lookupError && (
                  <p className="mt-2 break-all font-mono text-[10px] text-red-600 dark:text-red-400">
                    {lookupError}
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-[#E2B4CC]/25 bg-[#F8F4F7] p-3 dark:bg-[#120D12]">
                <p className="text-xs font-semibold text-[#151115] dark:text-[#F8F2F6]">
                  {t("dock_invite_title")}
                </p>
                {myCode ? (
                  <>
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        readOnly
                        value={`${origin}/dashboard/hub?join=${myCode}`}
                        aria-label={t("dock_invite_title")}
                        onFocus={(event) => event.target.select()}
                        className={`${inputClass} font-mono tabular-nums`}
                      />
                      <button
                        type="button"
                        onClick={() => void copyInvite()}
                        className="h-9 shrink-0 rounded-md border border-[#E2B4CC]/40 px-3 text-xs font-semibold text-[#7E4E68] transition-colors duration-200 hover:bg-[#E2B4CC]/10 dark:text-[#E2B4CC]"
                      >
                        {copied ? t("dock_copied") : t("dock_copy_link")}
                      </button>
                    </div>
                    <p className="mt-2 font-mono text-[11px] font-semibold tracking-wider text-[#7E4E68] tabular-nums dark:text-[#E2B4CC]">
                      {myCode}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-[11px] text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100">
                    {inviteError ?? t("dock_invite_unavailable")}
                  </p>
                )}
                {inviteError && myCode && (
                  <p className="mt-2 break-all font-mono text-[10px] text-red-600 dark:text-red-400">
                    {inviteError}
                  </p>
                )}
                <Link
                  href="/dashboard/hub"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#7E4E68] underline-offset-4 transition-colors duration-200 hover:underline dark:text-[#E2B4CC]"
                >
                  {t("dock_open_hub")} →
                </Link>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
