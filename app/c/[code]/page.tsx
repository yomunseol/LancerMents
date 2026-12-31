"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { formatCurrency, formatDate } from "@/lib/format";
import { parseInvoiceLines, type CollabAttachment } from "@/lib/collab";
import {
  fetchPublicGuestRoom,
  postPublicGuestMessage,
  type GuestMessage,
  type GuestRoom,
} from "@/lib/guest-chat";
import { rawReason } from "@/app/components/FeedbackBanner";

const NAME_STORAGE_KEY = "lancerments_guest_name";

function AttachmentView({
  attachment,
  locale,
  viewLabel,
  invoiceLinkLabel,
}: {
  attachment: CollabAttachment;
  locale: string;
  viewLabel: string;
  invoiceLinkLabel: string;
}) {
  const box =
    "mt-1.5 rounded-control border border-hairline bg-canvas p-3 text-left text-primary-text";
  if (attachment.type === "invoice_link") {
    const lines = parseInvoiceLines(attachment.line_items);
    return (
      <div className={box}>
        <p className="text-[10px] font-semibold uppercase tracking-wider text-accent-text">
          {invoiceLinkLabel} · {attachment.number ?? "—"}
        </p>
        {lines.length > 0 && (
          <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-muted-text">
            {lines.map((line) => line.label).filter(Boolean).join(", ")}
          </p>
        )}
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <span className="font-mono text-sm font-bold tabular-nums">
            {formatCurrency(attachment.amount, locale)}
          </span>
          <Link
            href={`/i/${attachment.token}`}
            className="text-[11px] font-semibold text-accent-text underline-offset-4 hover:text-accent-hover hover:underline"
          >
            {viewLabel} →
          </Link>
        </div>
      </div>
    );
  }
  if (attachment.type === "invoice") {
    return (
      <div className={box}>
        <p className="text-[10px] font-semibold uppercase tracking-wider text-accent-text">
          {invoiceLinkLabel} · {attachment.number ?? "—"}
        </p>
        <p className="mt-1 font-mono text-sm font-bold tabular-nums">
          {formatCurrency(attachment.amount, locale)}
        </p>
      </div>
    );
  }
  if (attachment.type === "task") {
    return (
      <div className={box}>
        <p className="text-[10px] font-semibold uppercase tracking-wider text-accent-text">
          {attachment.completed ? "✓" : "•"}
        </p>
        <p className="mt-0.5 text-xs font-semibold">{attachment.title || "—"}</p>
        {attachment.due_date && (
          <p className="mt-0.5 font-mono text-[10px] tabular-nums text-muted-text">
            {formatDate(attachment.due_date, locale)}
          </p>
        )}
      </div>
    );
  }
  return (
    <div className={box}>
      <p className="text-xs font-semibold">{attachment.title || "—"}</p>
      {attachment.content && (
        <div className="mt-1 max-h-[3.75rem] overflow-y-auto whitespace-pre-wrap break-words text-[11px] leading-5 text-muted-text">
          {attachment.content}
        </div>
      )}
    </div>
  );
}

export default function GuestChatPage() {
  const params = useParams<{ code: string }>();
  const code = typeof params?.code === "string" ? params.code : "";
  const t = useTranslations();
  const locale = useLocale();
  const [room, setRoom] = useState<GuestRoom | null>(null);
  const [messages, setMessages] = useState<GuestMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guestName, setGuestName] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(NAME_STORAGE_KEY);
      if (stored) setGuestName(stored);
    } catch {
      /* ignore */
    }
  }, []);

  const load = useCallback(async () => {
    if (!code) return;
    try {
      const result = await fetchPublicGuestRoom(code);
      if (!result) {
        setNotFound(true);
        setRoom(null);
        setMessages([]);
      } else {
        setNotFound(false);
        setRoom(result.room);
        setMessages(result.messages);
        setError(null);
      }
    } catch (loadError) {
      console.error("[guest-chat] poll failed", loadError);
      setError(rawReason(loadError));
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 3000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    const name = guestName.trim();
    if (!body || sending) return;
    if (!name) {
      setSendError(t("your_name"));
      return;
    }
    setSending(true);
    setSendError(null);
    try {
      window.localStorage.setItem(NAME_STORAGE_KEY, name);
      await postPublicGuestMessage({ code, guestName: name, body });
      setDraft("");
      await load();
    } catch (sendFailure) {
      console.error("[guest-chat] send failed", sendFailure);
      setSendError(rawReason(sendFailure));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-primary-text">
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-4 py-8">
        <header className="mb-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-accent-text">
              {t("temp_chat")}
            </p>
            <h1 className="truncate text-xl font-semibold tracking-tight">
              {room?.title || code}
            </h1>
            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-muted-text">
              {room?.room_code ?? code}
            </p>
          </div>
          {room && !room.is_active && (
            <span className="shrink-0 rounded-full border border-hairline px-2.5 py-1 text-[11px] font-semibold text-muted-text">
              {t("room_closed")}
            </span>
          )}
        </header>

        {loading ? (
          <div className="flex flex-1 flex-col gap-2">
            <div className="h-12 w-2/3 animate-pulse rounded-control bg-accent-soft" />
            <div className="ms-auto h-12 w-1/2 animate-pulse rounded-control bg-accent-soft" />
          </div>
        ) : notFound ? (
          <div className="flex flex-1 items-center justify-center">
            <p className="rounded-card border border-hairline bg-surface p-6 text-center text-sm text-muted-text">
              {t("guest_not_found")}
            </p>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-3 overflow-y-auto rounded-card border border-hairline bg-surface p-4">
              {messages.length === 0 && (
                <p className="py-8 text-center text-xs text-muted-text">
                  {t("dock_no_messages")}
                </p>
              )}
              {messages.map((message) => {
                const fromHost = message.sender_role === "owner";
                return (
                  <div
                    key={message.id}
                    className={`flex flex-col ${fromHost ? "items-start" : "items-end"}`}
                  >
                    <span className="mb-0.5 text-[10px] font-semibold text-muted-text">
                      {fromHost ? `${message.sender_name} · ${t("host")}` : message.sender_name}
                    </span>
                    {message.body && (
                      <div
                        className={`max-w-[85%] rounded-card px-3 py-2 text-xs leading-5 ${
                          fromHost
                            ? "bg-accent-soft text-primary-text"
                            : "bg-accent text-accent-foreground"
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{message.body}</p>
                      </div>
                    )}
                    {message.attachment && (
                      <div className="w-full max-w-[85%]">
                        <AttachmentView
                          attachment={message.attachment}
                          locale={locale}
                          viewLabel={t("att_view_pdf")}
                          invoiceLinkLabel={t("invoice_link")}
                        />
                      </div>
                    )}
                    <span className="mt-0.5 font-mono text-[10px] tabular-nums text-muted-text">
                      {new Date(message.created_at).toLocaleTimeString(locale || "en-US", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>

            {error && (
              <p className="mt-2 break-all font-mono text-[11px] text-red-700 dark:text-red-400">{error}</p>
            )}

            {room?.is_active ? (
              <form
                onSubmit={(event) => void sendMessage(event)}
                className="mt-3 flex flex-col gap-2"
              >
                <input
                  value={guestName}
                  onChange={(event) => {
                    setGuestName(event.target.value);
                    if (sendError) setSendError(null);
                  }}
                  placeholder={t("your_name")}
                  aria-label={t("your_name")}
                  className="h-11 w-full rounded-control border border-hairline bg-surface px-3 text-sm text-primary-text placeholder:text-muted-text focus:border-accent focus:outline-none sm:w-56"
                />
                <div className="flex items-center gap-2">
                  <input
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder={t("dock_write_message")}
                    aria-label={t("dock_write_message")}
                    className="h-11 min-w-0 flex-1 rounded-control border border-hairline bg-surface px-3 text-sm text-primary-text placeholder:text-muted-text focus:border-accent focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="inline-flex h-11 shrink-0 items-center rounded-control bg-accent px-4 text-sm font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {t("dock_send")}
                  </button>
                </div>
                {sendError && (
                  <p className="break-all font-mono text-[11px] text-red-700 dark:text-red-400">
                    {sendError}
                  </p>
                )}
              </form>
            ) : (
              <p className="mt-3 rounded-card border border-hairline bg-surface p-3 text-center text-xs text-muted-text">
                {t("room_closed")}
              </p>
            )}
          </>
        )}
      </main>
    </div>
  );
}
