"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatCurrency, formatRelative } from "@/lib/format";
import {
  listAttachableInvoices,
  listAttachableNotes,
  listAttachableTasks,
  type AttachableInvoice,
  type CollabAttachment,
  type NoteAttachment,
  type TaskAttachment,
} from "@/lib/collab";
import {
  deleteGuestRoom,
  loadGuestMessages,
  markGuestRoomRead,
  sendGuestRoomMessage,
  setGuestRoomActive,
  type GuestMessage,
  type GuestRoom,
} from "@/lib/guest-chat";
import { ensureInvoiceShareToken } from "@/lib/sharing";
import { copyText } from "@/lib/clipboard";
import { rawReason } from "@/app/components/FeedbackBanner";
import CollabAttachmentCard from "@/app/components/CollabAttachmentCard";

type AttachTab = "invoice" | "task" | "note";
type PickerItem =
  | AttachableInvoice
  | TaskAttachment
  | NoteAttachment;

const ATTACH_TABS: { id: AttachTab; key: string }[] = [
  { id: "invoice", key: "invoice" },
  { id: "task", key: "att_task" },
  { id: "note", key: "att_note" },
];

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6" />
    </svg>
  );
}

export default function GuestChatPanel({
  room,
  meName,
  workspaceId,
  clientName,
  onBack,
  onRoomChange,
  onToast,
  onDeleted,
}: {
  room: GuestRoom;
  meName: string;
  workspaceId: string;
  clientName?: string | null;
  onBack: () => void;
  onRoomChange: (room: GuestRoom) => void;
  onToast: (message: string) => void;
  onDeleted: (roomId: string) => void;
}) {
  const t = useTranslations();
  const locale = useLocale();

  const [messages, setMessages] = useState<GuestMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<AttachTab>("invoice");
  const [pickerItems, setPickerItems] = useState<
    Partial<Record<AttachTab, PickerItem[]>>
  >({});
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [selectedAttachment, setSelectedAttachment] =
    useState<CollabAttachment | null>(null);
  const [toggleBusy, setToggleBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const refreshMessages = useCallback(async () => {
    try {
      const rows = await loadGuestMessages(room.id);
      setMessages(rows);
      setError(null);
      void markGuestRoomRead(room.id)
        .then(() => window.dispatchEvent(new Event("guest-chat-updated")))
        .catch(() => undefined);
    } catch (loadError) {
      setError(rawReason(loadError));
    } finally {
      setLoading(false);
    }
  }, [room.id]);

  useEffect(() => {
    void refreshMessages();
    const timer = setInterval(() => void refreshMessages(), 3000);
    return () => clearInterval(timer);
  }, [refreshMessages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  const loadPicker = useCallback(
    async (tab: AttachTab) => {
      if (!workspaceId) return;
      setPickerLoading(true);
      setPickerError(null);
      try {
        let items: PickerItem[];
        if (tab === "invoice") items = await listAttachableInvoices(workspaceId);
        else if (tab === "task") items = await listAttachableTasks(workspaceId);
        else items = await listAttachableNotes(workspaceId);
        setPickerItems((current) => ({ ...current, [tab]: items }));
      } catch (loadError) {
        setPickerError(rawReason(loadError));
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

  async function pickItem(item: PickerItem) {
    if (item.type === "invoice") {
      try {
        const token = await ensureInvoiceShareToken(
          item.id,
          item.shareToken ?? null,
        );
        setSelectedAttachment({
          type: "invoice_link",
          token,
          number: item.number,
          amount: item.amount,
          status: item.status,
          line_items: item.line_items,
          issue_date: item.issue_date,
          due_date: item.due_date,
          notes: item.notes,
          sender_name: meName || null,
        });
        setPickerOpen(false);
      } catch (shareError) {
        setPickerError(rawReason(shareError));
      }
      return;
    }
    if (item.type === "task") {
      setSelectedAttachment({
        type: "task",
        id: item.id,
        title: item.title,
        due_date: item.due_date,
        completed: item.completed,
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

  function summaryOf(attachment: CollabAttachment): string {
    if (attachment.type === "invoice_link") {
      return t("att_shared_invoice", { number: attachment.number ?? "—" });
    }
    if (attachment.type === "invoice") {
      return t("att_shared_invoice", { number: attachment.number ?? "—" });
    }
    if (attachment.type === "task") {
      return t("att_shared_task", { title: attachment.title || "—" });
    }
    return t("att_shared_note", { title: attachment.title || "—" });
  }

  async function submitMessage(event: FormEvent) {
    event.preventDefault();
    if (sending) return;
    if (!text.trim() && !selectedAttachment) return;
    setSending(true);
    setError(null);
    try {
      const attachment = selectedAttachment;
      const created = await sendGuestRoomMessage({
        roomId: room.id,
        senderName: meName || "Host",
        body: text,
        attachment,
        preview: attachment ? summaryOf(attachment) : null,
      });
      setText("");
      setSelectedAttachment(null);
      setPickerOpen(false);
      setMessages((current) =>
        current.some((message) => message.id === created.id)
          ? current
          : [...current, created],
      );
    } catch (sendError) {
      console.error("[guest-chat] owner send failed", sendError);
      const detail = rawReason(sendError);
      setError(detail);
      onToast(`${t("err_save")} · ${detail}`);
    } finally {
      setSending(false);
    }
  }

  async function copyRoomLink() {
    const copied = await copyText(
      `${window.location.origin}/c/${room.room_code}`,
    );
    onToast(copied ? t("dock_copied") : t("copy_failed"));
  }

  async function toggleRoomActive() {
    if (toggleBusy) return;
    setToggleBusy(true);
    try {
      const next = !room.is_active;
      await setGuestRoomActive(room.id, next);
      onRoomChange({ ...room, is_active: next });
      onToast(t("saved"));
    } catch (toggleError) {
      onToast(`${t("err_save")} · ${rawReason(toggleError)}`);
    } finally {
      setToggleBusy(false);
    }
  }

  async function deleteRoom() {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteGuestRoom(room.id);
      onToast(t("temp_chat_deleted"));
      onDeleted(room.id);
    } catch (error) {
      console.error("[guest-chat] delete failed", error);
      onToast(`${t("err_save")} · ${rawReason(error)}`);
      setDeleting(false);
    }
  }

  const subTabClass = (active: boolean) =>
    `rounded-control px-2.5 py-1 text-[11px] font-semibold transition-colors duration-200 ${
      active
        ? "bg-accent text-accent-foreground"
        : "text-muted-text hover:bg-accent-soft hover:text-primary-text"
    }`;

  const inputClass =
    "h-9 min-w-0 flex-1 rounded-control border border-hairline bg-surface px-3 text-xs text-primary-text placeholder:text-muted-text transition-colors duration-200 focus:border-accent focus:outline-none";

  function renderPickerRow(item: PickerItem) {
    if (item.type === "invoice") {
      return (
        <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
          <span className="truncate font-mono text-[11px] font-semibold tabular-nums text-primary-text">
            {item.number ?? "—"}
          </span>
          <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-text">
            {formatCurrency(item.amount, locale)}
          </span>
        </span>
      );
    }
    if (item.type === "task") {
      return (
        <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
          <span className="truncate text-[11px] text-primary-text">
            {item.title || "—"}
          </span>
          {item.completed && <span className="shrink-0 text-[10px]">✓</span>}
        </span>
      );
    }
    return (
      <span className="truncate text-[11px] font-semibold text-primary-text">
        {item.title || "—"}
      </span>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 border-b border-hairline px-3 py-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={t("back")}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-control text-accent-text transition-colors duration-200 hover:bg-accent-soft"
        >
          ←
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-primary-text">
            {room.title || room.room_code}
          </p>
          <span className="mt-0.5 flex flex-wrap items-center gap-1">
            <span className="inline-flex rounded-full border border-hairline bg-accent-soft px-1.5 py-0.5 text-[10px] text-accent-text">
              {t("temp_chat_pill", { code: room.room_code })}
            </span>
            {clientName && (
              <span className="inline-flex max-w-full truncate rounded-full border border-hairline px-1.5 py-0.5 text-[10px] text-muted-text">
                {t("badge_client", { name: clientName })}
              </span>
            )}
          </span>
        </div>
        <button
          type="button"
          onClick={() => void toggleRoomActive()}
          disabled={toggleBusy}
          className="shrink-0 rounded-control px-2 py-1 text-[11px] font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft disabled:opacity-50"
        >
          {room.is_active ? t("close_room") : t("reopen_room")}
        </button>
        <button
          type="button"
          onClick={() => setConfirmDelete((current) => !current)}
          aria-label={t("delete")}
          aria-expanded={confirmDelete}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-muted-text transition-colors duration-200 hover:bg-red-500/10 hover:text-red-700 sm:h-8 sm:w-8 dark:hover:text-red-400"
        >
          <TrashIcon />
        </button>
      </div>

      {confirmDelete && (
        <div className="flex flex-wrap items-center justify-end gap-2 border-b border-hairline px-3 py-2">
          <span className="me-auto text-[11px] font-semibold text-muted-text">
            {t("delete_forever_q")}
          </span>
          <button
            type="button"
            onClick={() => void deleteRoom()}
            disabled={deleting}
            className="inline-flex min-h-11 items-center rounded-control bg-red-500/15 px-3 py-1 text-[11px] font-semibold text-red-700 transition-colors duration-200 hover:bg-red-500/20 disabled:opacity-50 sm:min-h-0 dark:text-red-400"
          >
            {t("confirm")}
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(false)}
            disabled={deleting}
            className="inline-flex min-h-11 items-center rounded-control px-3 py-1 text-[11px] font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft disabled:opacity-50 sm:min-h-0"
          >
            {t("cancel")}
          </button>
        </div>
      )}

      <div className="flex items-center gap-2 border-b border-hairline px-3 py-1.5">
        <button
          type="button"
          onClick={() => void copyRoomLink()}
          className="rounded-control px-2 py-1 text-[11px] font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft"
        >
          {t("dock_copy_link")}
        </button>
        <button
          type="button"
          onClick={() => {
            setPickerOpen(true);
            selectPickerTab("invoice");
          }}
          className="rounded-control px-2 py-1 text-[11px] font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft"
        >
          {t("share_invoice_link")}
        </button>
      </div>

      <div className="max-h-[44vh] min-h-28 flex-1 space-y-2 overflow-y-auto p-3">
        {loading ? (
          <div className="space-y-2">
            <div className="h-9 w-2/3 animate-pulse rounded-control bg-accent-soft" />
            <div className="ms-auto h-9 w-1/2 animate-pulse rounded-control bg-accent-soft" />
          </div>
        ) : messages.length === 0 ? (
          <p className="px-1 py-6 text-center text-xs text-muted-text">
            {t("dock_no_messages")}
          </p>
        ) : (
          messages.map((message) => {
            const mine = message.sender_role === "owner";
            const bubble = `max-w-[84%] rounded-card px-3 py-2 text-xs leading-5 ${
              mine
                ? "ms-auto bg-accent text-accent-foreground"
                : "bg-accent-soft text-primary-text"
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
                      clientId={room.client_id}
                      onToast={onToast}
                    />
                  </div>
                  <p className="font-mono text-[10px] tabular-nums text-muted-text">
                    {formatRelative(message.created_at, locale)}
                  </p>
                </div>
              );
            }
            return (
              <div key={message.id} className={bubble}>
                {!mine && (
                  <p className="mb-0.5 text-[10px] font-semibold text-muted-text">
                    {message.sender_name}
                  </p>
                )}
                <p className="whitespace-pre-wrap break-words">{message.body}</p>
                <p
                  className={`mt-1 font-mono text-[10px] tabular-nums ${
                    mine ? "text-accent-foreground" : "text-muted-text"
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

      {error && (
        <p className="mx-3 mb-1 break-all font-mono text-[10px] text-red-700 dark:text-red-400">
          {error}
        </p>
      )}

      {room.is_active ? (
        <div className="relative border-t border-hairline">
          {pickerOpen && (
            <div className="absolute bottom-full start-2 end-2 z-10 mb-1 rounded-card border border-hairline bg-surface p-2">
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
                    <div className="h-8 animate-pulse rounded-control bg-accent-soft" />
                    <div className="h-8 animate-pulse rounded-control bg-accent-soft" />
                  </div>
                ) : pickerError ? (
                  <p className="break-all p-1 font-mono text-[10px] text-red-700 dark:text-red-400">
                    {pickerError}
                  </p>
                ) : (pickerItems[pickerTab] ?? []).length === 0 ? (
                  <p className="px-2 py-3 text-center text-[11px] text-muted-text">
                    {t("att_empty")}
                  </p>
                ) : (
                  <ul className="flex flex-col gap-0.5">
                    {(pickerItems[pickerTab] ?? []).map((item) => (
                      <li key={`${item.type}-${item.id}`}>
                        <button
                          type="button"
                          onClick={() => void pickItem(item)}
                          className="flex w-full items-center gap-2 rounded-control px-2 py-1.5 text-left transition-colors duration-200 hover:bg-accent-soft"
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
              <span className="inline-flex min-w-0 items-center gap-1.5 rounded-control border border-hairline bg-canvas px-2 py-1 text-[11px] text-primary-text">
                <span className="truncate">{summaryOf(selectedAttachment)}</span>
              </span>
              <button
                type="button"
                onClick={() => setSelectedAttachment(null)}
                aria-label={t("att_remove")}
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-control text-muted-text transition-colors duration-200 hover:bg-accent-soft hover:text-primary-text"
              >
                ×
              </button>
            </div>
          )}

          <form
            onSubmit={(event) => void submitMessage(event)}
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
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-surface text-accent-text transition-colors duration-200 hover:bg-accent-soft"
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
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-control bg-accent px-3 text-xs font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <SendIcon />
              {t("dock_send")}
            </button>
          </form>
        </div>
      ) : (
        <p className="border-t border-hairline px-3 py-3 text-center text-[11px] text-muted-text">
          {t("room_closed")}
        </p>
      )}
    </div>
  );
}
