"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatCurrency, formatDate, intlLocale } from "@/lib/format";
import {
  BADGE,
  BORDER,
  FOCUS_RING,
  FOCUS_ROW,
  MONO_LABEL,
  MUTED,
  WINDOW,
} from "./landingStyles";

const TEXT = {
  invoiceAria:
    "Preview of a LancerMents invoice summary with line items, total, status, and due date",
  clientAria:
    "Preview of a LancerMents client card with contact details, status, and today's work timeline",
};

const DEMO_INVOICE_SHEET = {
  number: "LM-04A2F1",
  clientName: "Redline Pavings",
  clientEmail: "billing@redlinepavings.co",
  issueDate: "2026-11-14",
  dueDate: "2026-11-28",
  amount: 2400,
  items: [
    { label: "Landing page design", qty: 2, unit_price: 700, amount: 1400 },
    { label: "Frontend build", qty: 1, unit_price: 1000, amount: 1000 },
  ],
  notes: "Payment due within 14 days. Includes one round of revisions.",
};

type MockTask = {
  id: string;
  titleKey?: string;
  title?: string;
  client: string;
  due: string;
  done: boolean;
};

const INITIAL_TASKS: MockTask[] = [
  { id: "t1", titleKey: "mock_task_send_invoice", client: "Redline Pavings", due: "Nov 28", done: false },
  { id: "t2", titleKey: "mock_task_review_menu", client: "HashMinim Cafe", due: "Nov 27", done: true },
  { id: "t3", titleKey: "mock_task_book_call", client: "HashMinim Cafe", due: "today", done: false },
  { id: "t4", titleKey: "mock_export_pdf", client: "Redline Pavings", due: "Dec 02", done: false },
];

const COLLAB = {
  room: "Project kickoff",
  code: "fc20481592",
  rpName: "Redline Pavings",
  rpInitials: "RP",
  lineRp: "Here is my invoice – add your comments.",
  lineYou: "All set and approved for Friday.",
  invoiceTitle: "Attached Invoice · LM-2048",
  invoiceNumber: "LM-2048",
  noteTitle: "Kickoff call notes",
  clientEmail: "billing@redlinepavings.co",
  issueDate: "2026-11-14",
  dueDate: "2026-11-28",
  invoiceNotes: "Payment due within 14 days. Includes one round of revisions.",
  amount: 480,
  items: [
    { label: "Landing page design", qty: 2, unit_price: 150, amount: 300 },
    { label: "Frontend build", qty: 1, unit_price: 180, amount: 180 },
  ],
};

type DemoChatMessage = {
  id: string;
  author: "rp" | "you";
  body: string;
  time: string;
  invoice?: boolean;
};

const INITIAL_CHAT: DemoChatMessage[] = [
  { id: "m1", author: "rp", body: COLLAB.lineRp, time: "10:24", invoice: true },
  { id: "m2", author: "you", body: COLLAB.lineYou, time: "10:26" },
];

type DemoChatContextValue = {
  messages: DemoChatMessage[];
  sendMessage: (raw: string) => void;
};

const DemoChatContext = createContext<DemoChatContextValue | null>(null);

export function DemoChatProvider({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const [messages, setMessages] = useState<DemoChatMessage[]>(() => INITIAL_CHAT);
  const nextId = useRef(1);

  const sendMessage = useCallback(
    (raw: string) => {
      const body = raw.trim();
      if (!body) return;
      const time = new Date().toLocaleTimeString(intlLocale(locale), {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
      nextId.current += 1;
      const id = `m-${Date.now()}-${nextId.current}`;
      setMessages((current) => [
        ...current,
        { id, author: "you", body, time },
      ]);
    },
    [locale],
  );

  const value = useMemo(
    () => ({ messages, sendMessage }),
    [messages, sendMessage],
  );

  return (
    <DemoChatContext.Provider value={value}>{children}</DemoChatContext.Provider>
  );
}

function useDemoChat(): DemoChatContextValue {
  const context = useContext(DemoChatContext);
  if (!context) {
    throw new Error("useDemoChat must be used inside DemoChatProvider");
  }
  return context;
}

type Client = {
  name: string;
  initials: string;
  email: string;
  address: string;
  sinceDate: string;
  rhythm: { time: string; label: string; state: string }[];
};

const CLIENTS: Client[] = [
  {
    name: "Redline Pavings",
    initials: "RP",
    email: "billing@redlinepavings.co",
    address: "42 Kiln Yard, Leeds",
    sinceDate: "2026-03-01",
    rhythm: [
      { time: "09:30", label: "Kickoff call", state: "Past" },
      { time: "11:00", label: "Driveway quote", state: "Now" },
      { time: "14:15", label: "Invoice sent", state: "Later" },
      { time: "16:30", label: "Site visit", state: "Later" },
    ],
  },
  {
    name: "HashMinim Cafe",
    initials: "HC",
    email: "hello@hashminimcafe.co",
    address: "8 Cobble Row, Manchester",
    sinceDate: "2026-01-01",
    rhythm: [
      { time: "10:00", label: "Menu board proof", state: "Past" },
      { time: "12:30", label: "Espresso bar quote", state: "Now" },
      { time: "16:00", label: "Send cafe invoice", state: "Later" },
      { time: "17:15", label: "Deposit check", state: "Later" },
    ],
  },
];

const RHYTHM = [
  { time: "09:30", label: "Kickoff call", state: "Past" },
  { time: "11:00", label: "Driveway quote", state: "Now" },
  { time: "14:15", label: "Invoice sent", state: "Later" },
];

function formatSince(iso: string, locale: string): string {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(intlLocale(locale), {
    month: "short",
    year: "numeric",
  }).format(date);
}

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

function ChevronDownIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 2 11 13" />
      <path d="M22 2 15 22l-4-9-9-4Z" />
    </svg>
  );
}

function WindowTitle({ title }: { title: string }) {
  return (
    <div>
      <div className="flex h-11 items-center gap-3 px-4">
        <span className="flex items-center gap-1.5" aria-hidden="true">
          {[0, 1, 2].map((dot) => (
            <span
              key={dot}
              className="h-2.5 w-2.5 rounded-full bg-control-border"
            />
          ))}
        </span>
        <p className="min-w-0 flex-1 truncate text-center text-sm font-semibold text-primary-text">
          {title}
        </p>
        <span className="w-[42px]" aria-hidden="true" />
      </div>
      <div className={`border-t ${BORDER}`} />
    </div>
  );
}

export function DemoVideoWindow({
  title,
  src,
  webm,
  poster,
}: {
  title: string;
  src?: string;
  webm?: string;
  poster?: string;
}) {
  return (
    <figure aria-label={title} className={`w-full overflow-hidden ${WINDOW}`}>
      <WindowTitle title={title} />
      {src || webm ? (
        <video
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          poster={poster}
          className="block aspect-video w-full bg-black object-cover"
        >
          {webm && <source src={webm} type="video/webm" />}
          {src && <source src={src} type="video/mp4" />}
        </video>
      ) : (
        <div className="flex aspect-video w-full items-center justify-center bg-canvas text-primary-text">
          <p className={`text-xs tracking-normal ${MUTED}`}>
            Screen recording coming soon
          </p>
        </div>
      )}
    </figure>
  );
}

type DemoNote = {
  id: string;
  title: string;
  content: string;
  badge?: string;
};

export function TasksTabMockup() {
  const t = useTranslations();
  const { messages, sendMessage } = useDemoChat();
  const [tasks, setTasks] = useState<MockTask[]>(() => INITIAL_TASKS);
  const [query, setQuery] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [notesOpen, setNotesOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [notes, setNotes] = useState<DemoNote[]>(() => [
    {
      id: "n1",
      title: COLLAB.noteTitle,
      content: t("mock_notes_body"),
      badge: t("badge_invoice", { number: COLLAB.invoiceNumber }),
    },
  ]);
  const [nextNoteId, setNextNoteId] = useState(2);
  const [draft, setDraft] = useState("");
  const chatListRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (chatOpen && chatListRef.current) {
      chatListRef.current.scrollTop = chatListRef.current.scrollHeight;
    }
  }, [chatOpen, messages.length]);

  const done = tasks.filter((task) => task.done).length;
  const progress = tasks.length > 0 ? (done / tasks.length) * 100 : 0;
  const needle = query.trim().toLowerCase();
  const visible = tasks.filter((task) => {
    if (!needle) return true;
    const title = task.titleKey ? t(task.titleKey) : task.title ?? "";
    return `${title} ${task.client}`.toLowerCase().includes(needle);
  });

  function toggleTask(id: string) {
    setTasks((current) =>
      current.map((task) =>
        task.id === id ? { ...task, done: !task.done } : task,
      ),
    );
  }

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    setTasks((current) => [
      ...current,
      {
        id: `t-${current.length + 1}`,
        title,
        client: COLLAB.rpName,
        due: "today",
        done: false,
      },
    ]);
    setNewTitle("");
  }

  function sendMiniMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!body) return;
    sendMessage(body);
    setDraft("");
  }

  function addNote() {
    setNotes((current) => [
      { id: `n-${nextNoteId}`, title: "", content: "" },
      ...current,
    ]);
    setNextNoteId((current) => current + 1);
  }

  function removeNote(id: string) {
    setNotes((current) => current.filter((note) => note.id !== id));
  }

  function updateNote(id: string, patch: Partial<DemoNote>) {
    setNotes((current) =>
      current.map((note) => (note.id === id ? { ...note, ...patch } : note)),
    );
  }

  const triggerClass =
    "relative flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent-text transition-colors duration-200 hover:bg-accent hover:text-accent-foreground active:translate-y-px";
  const badgeClass =
    "absolute -top-1 -end-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 font-mono text-[10px] font-bold tabular-nums text-accent-foreground";

  return (
    <section
      aria-label={t("nav.tasks")}
      className={`relative w-full overflow-hidden ${WINDOW}`}
    >
      <WindowTitle title={t("nav.tasks")} />

      <div className="relative">
        <div className="min-w-0 p-4 pb-20 sm:p-6 sm:pb-24">
          <div className="relative mb-4 flex items-center">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute start-3 flex text-muted-text"
            >
              <SearchIcon />
            </span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("grid.search_placeholder")}
              aria-label={t("grid.search_placeholder")}
              className="h-10 w-full min-w-0 rounded-control bg-surface-raised ps-9 pe-10 text-sm text-primary-text placeholder:text-muted-text transition-colors duration-200 hover:bg-accent-soft focus:outline-none focus:ring-2 focus:ring-accent/30 [appearance:none] [&::-webkit-search-cancel-button]:appearance-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t("grid.clear_search")}
                className={`absolute end-1.5 flex h-7 w-7 items-center justify-center rounded-control text-muted-text transition-colors duration-200 hover:bg-surface hover:text-primary-text ${FOCUS_ROW}`}
              >
                <XIcon />
              </button>
            )}
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className={MONO_LABEL}>{t("dashboard.today")}</p>
            <p
              aria-live="polite"
              className={`font-mono text-xs tabular-nums ${MUTED}`}
            >
              {done}/{tasks.length} {t("dashboard.done")}
            </p>
          </div>
          <div
            aria-hidden="true"
            className="mt-3 h-1 overflow-hidden rounded-full bg-hairline"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out motion-reduce:transition-none"
              style={{ width: `${progress}%` }}
            />
          </div>

          <ul
            className="mt-4 flex flex-col gap-1"
            aria-label={t("dashboard.today")}
          >
            {visible.map((task) => (
              <li key={task.id}>
                <button
                  type="button"
                  aria-pressed={task.done}
                  onClick={() => toggleTask(task.id)}
                  className={`group flex w-full min-w-0 items-center gap-3 rounded-control px-3 py-2.5 text-left transition-colors duration-200 hover:bg-accent-soft ${FOCUS_ROW}`}
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-control border-2 transition-colors duration-200 ${
                      task.done
                        ? "border-accent bg-accent text-accent-foreground"
                        : "border-control-border bg-surface"
                    }`}
                  >
                    <svg
                      width="11"
                      height="11"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className={`text-accent-foreground transition-transform duration-300 ease-spring ${
                        task.done ? "scale-100" : "scale-0"
                      }`}
                    >
                      <path d="M5 12l4 4L19 6" />
                    </svg>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`relative block w-fit max-w-full truncate text-sm font-semibold transition-colors duration-300 ${
                        task.done ? "text-accent-text" : "text-primary-text"
                      }`}
                    >
                      {task.titleKey ? t(task.titleKey) : task.title}
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute start-0 top-1/2 h-px -translate-y-1/2 bg-accent transition-[width] duration-300 ease-out motion-reduce:transition-none ${
                          task.done ? "w-full" : "w-0"
                        }`}
                      />
                    </span>
                    <span
                      className={`mt-0.5 block truncate text-xs ${MUTED} ${
                        task.done ? "line-through" : ""
                      }`}
                    >
                      {task.client}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 whitespace-nowrap font-mono text-[11px] tabular-nums transition-colors duration-200 ${
                      task.done
                        ? MUTED
                        : "text-muted-text group-hover:text-accent-text"
                    }`}
                  >
                    {task.due === "today" ? t("common.today") : task.due}
                  </span>
                </button>
              </li>
            ))}
            {visible.length === 0 && (
              <li className="rounded-control px-3 py-3 text-xs leading-5 text-muted-text">
                {needle ? t("grid.no_results") : t("tasks.empty")}
              </li>
            )}
          </ul>

          <form onSubmit={addTask} className="mt-4 flex min-w-0 items-center gap-2">
            <input
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              placeholder={t("dashboard.add_task_placeholder")}
              aria-label={t("dashboard.add_task_placeholder")}
              className="h-10 min-w-0 flex-1 rounded-control bg-surface-raised px-3.5 text-sm text-primary-text placeholder:text-muted-text transition-colors duration-200 hover:bg-accent-soft focus:outline-none focus:ring-2 focus:ring-accent/30"
            />
            <button
              type="submit"
              aria-label={t("add_task_aria")}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-accent text-accent-foreground transition-colors duration-200 hover:bg-accent-hover active:scale-95 ${FOCUS_ROW}`}
            >
              <PlusIcon />
            </button>
          </form>

        </div>

        <div className="absolute bottom-4 end-4 z-30 flex flex-col items-end gap-2 sm:bottom-5 sm:end-5">
          {notesOpen && (
            <section
              aria-label={t("notes")}
              className="flex max-h-[24rem] w-[min(20rem,calc(100vw-4.5rem))] flex-col lm-card border border-hairline bg-surface sm:w-80"
            >
              <header className="flex items-center justify-between gap-2 border-b border-hairline px-3 py-2">
                <p className="text-xs font-semibold tracking-normal text-primary-text">
                  {t("dock.title")}
                </p>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={addNote}
                    className="inline-flex items-center gap-1 rounded-control px-2 py-1 text-[11px] font-semibold text-accent-text transition-colors duration-200 hover:bg-accent-soft"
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
                {notes.length === 0 ? (
                  <p className="text-xs leading-relaxed text-muted-text">
                    {t("dock.empty")}
                  </p>
                ) : (
                  notes.map((note) => (
                    <article
                      key={note.id}
                      className="rounded-control border border-hairline bg-canvas p-2.5"
                    >
                      <div className="flex items-start gap-2">
                        <input
                          value={note.title}
                          onChange={(event) =>
                            updateNote(note.id, { title: event.target.value })
                          }
                          placeholder={t("dock.note_title")}
                          aria-label={t("dock.note_title")}
                          className="min-w-0 flex-1 truncate bg-transparent text-xs font-semibold text-primary-text outline-none placeholder:text-muted-text"
                        />
                        <button
                          type="button"
                          onClick={() => removeNote(note.id)}
                          aria-label={t("dock.unpin")}
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-control text-muted-text transition-colors duration-200 hover:bg-accent-soft hover:text-primary-text"
                        >
                          <XIcon />
                        </button>
                      </div>
                      <textarea
                        value={note.content}
                        onChange={(event) =>
                          updateNote(note.id, { content: event.target.value })
                        }
                        placeholder={t("dock.note_body")}
                        aria-label={t("dock.note_body")}
                        rows={3}
                        className="mt-1.5 w-full resize-none bg-transparent text-xs leading-5 text-primary-text outline-none placeholder:text-muted-text"
                      />
                      {note.badge && (
                        <p className="mt-1 font-mono text-[10px] tabular-nums text-muted-text">
                          {note.badge}
                        </p>
                      )}
                    </article>
                  ))
                )}
              </div>
            </section>
          )}

          {chatOpen && (
            <section
              aria-label={t("dock_chat")}
              className="flex max-h-[26rem] w-[min(24rem,calc(100vw-4.5rem))] flex-col overflow-hidden lm-card border border-hairline bg-surface sm:w-[400px]"
            >
              <header className="flex items-center gap-2.5 border-b border-hairline px-3 py-2">
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent-text"
                >
                  {COLLAB.rpInitials}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-primary-text">
                    {COLLAB.room}
                  </p>
                  <span className="mt-0.5 inline-flex rounded-full border border-hairline px-1.5 py-0.5 text-[10px] text-accent-text">
                    {t("temp_chat_pill", { code: COLLAB.code })}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setChatOpen(false)}
                  aria-label={t("dock.tuck")}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-control text-muted-text transition-colors duration-200 hover:bg-accent-soft hover:text-primary-text"
                >
                  <ChevronDownIcon />
                </button>
              </header>
              <ul
                ref={chatListRef}
                aria-live="polite"
                className="flex max-h-64 min-h-28 flex-1 flex-col gap-2 overflow-y-auto p-3"
              >
                {messages.map((message) => {
                  const mine = message.author === "you";
                  const bubble = `max-w-[84%] rounded-card px-3 py-2 text-xs leading-5 ${
                    mine
                      ? "ms-auto bg-accent text-accent-foreground"
                      : "bg-canvas text-primary-text"
                  }`;
                  if (message.invoice) {
                    return (
                      <li
                        key={message.id}
                        className={`flex flex-col gap-1 ${mine ? "items-end" : "items-start"}`}
                      >
                        {message.body && (
                          <div className={bubble}>
                            <p className="whitespace-pre-wrap break-words">
                              {message.body}
                            </p>
                          </div>
                        )}
                        <p className="font-mono text-[10px] tabular-nums text-muted-text">
                          {message.time}
                        </p>
                      </li>
                    );
                  }
                  return (
                    <li
                      key={message.id}
                      className={`flex ${mine ? "justify-end" : "justify-start"}`}
                    >
                      <div className={bubble}>
                        {!mine && (
                          <p className="mb-0.5 text-[10px] font-semibold text-muted-text">
                            {COLLAB.rpName}
                          </p>
                        )}
                        <p className="whitespace-pre-wrap break-words">
                          {message.body}
                        </p>
                        <p
                          className={`mt-1 font-mono text-[10px] tabular-nums ${
                            mine ? "text-accent-foreground" : "text-muted-text"
                          }`}
                        >
                          {message.time}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <form
                onSubmit={sendMiniMessage}
                className="flex min-w-0 items-center gap-2 border-t border-hairline p-2.5"
              >
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder={t("dock_write_message")}
                  aria-label={t("dock_write_message")}
                  autoComplete="off"
                  className="h-9 min-w-0 flex-1 rounded-control bg-canvas px-3 text-xs text-primary-text placeholder:text-muted-text transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                />
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  aria-label={t("dock_send")}
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-control bg-accent px-3 text-xs font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <SendIcon />
                  <span className="hidden sm:inline">{t("dock_send")}</span>
                </button>
              </form>
            </section>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                const next = !notesOpen;
                setNotesOpen(next);
                if (next) setChatOpen(false);
              }}
              aria-expanded={notesOpen}
              aria-label={t("notes")}
              className={triggerClass}
            >
              <StickyNoteIcon />
              {notes.length > 0 && (
                <span className={badgeClass}>
                  {notes.length > 99 ? "99+" : notes.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !chatOpen;
                setChatOpen(next);
                if (next) setNotesOpen(false);
              }}
              aria-expanded={chatOpen}
              aria-label={t("dock_chat")}
              className={triggerClass}
            >
              <MessageCircleIcon />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function CollabChatMockup() {
  const t = useTranslations();
  const locale = useLocale();
  const { messages, sendMessage } = useDemoChat();
  const [draft, setDraft] = useState("");
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const invoiceRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!invoiceOpen) return;
    invoiceRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [invoiceOpen]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length]);

  function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!body) return;
    sendMessage(body);
    setDraft("");
  }

  const invoiceTotal = formatCurrency(COLLAB.amount, locale);
  const invoiceSummary = COLLAB.items.map((line) => line.label).join(", ");

  return (
    <section
      aria-label={t("feature_tasks_title")}
      className={`w-full overflow-hidden ${WINDOW}`}
    >
      <WindowTitle title={t("chat")} />

      <div
        className={`grid grid-cols-1 ${
          invoiceOpen
            ? "md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]"
            : ""
        }`}
      >
        <div className="flex min-w-0 flex-col">
          <div
            className={`flex items-center justify-between gap-3 border-b px-5 py-4 sm:px-7 ${BORDER}`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent-text"
              >
                {COLLAB.rpInitials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-primary-text">
                  {COLLAB.room}
                </p>
                <span className="mt-0.5 inline-flex rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent-text">
                  {t("temp_chat_pill", { code: COLLAB.code })}
                </span>
              </div>
            </div>
          </div>

          <ul
            ref={listRef}
            aria-live="polite"
            className="flex min-h-[17rem] max-h-[26rem] flex-1 flex-col gap-4 overflow-y-auto px-5 py-6 sm:px-7 sm:py-8 lg:px-9"
          >
            {messages.map((message) => {
              const mine = message.author === "you";
              const bubble = `rounded-card px-4 py-2.5 text-sm leading-6 ${
                mine
                  ? "ms-auto bg-accent text-accent-foreground"
                  : "bg-accent-soft text-primary-text"
              }`;
              if (message.invoice) {
                return (
                  <li
                    key={message.id}
                    className={`flex flex-col gap-1.5 ${
                      mine ? "items-end" : "items-start"
                    }`}
                  >
                    {message.body && (
                      <div className={`max-w-[min(34rem,92%)] ${bubble}`}>
                        <p className="whitespace-pre-wrap break-words">
                          {message.body}
                        </p>
                      </div>
                    )}
                    <div className="w-full max-w-[min(34rem,92%)]">
                      <button
                        type="button"
                        onClick={() => setInvoiceOpen(true)}
                        aria-expanded={invoiceOpen}
                        className={`w-full rounded-card bg-surface-raised p-3.5 text-left transition-colors duration-200 hover:bg-accent-soft ${FOCUS_ROW}`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-accent-text">
                            {t("invoice")} · {COLLAB.invoiceNumber}
                          </span>
                          <span className="shrink-0 rounded-control bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent-text">
                            {t("status_sent")}
                          </span>
                        </span>
                        <span className="mt-1 line-clamp-2 block text-[11px] leading-5 text-muted-text">
                          {invoiceSummary}
                        </span>
                        <span className="mt-1.5 flex items-center justify-between gap-2">
                          <span className="font-mono text-sm font-bold tabular-nums text-primary-text">
                            {invoiceTotal}
                          </span>
                          <span className="text-[11px] font-semibold text-accent-text">
                            {t("view_invoice")}
                          </span>
                        </span>
                      </button>
                    </div>
                    <p className="font-mono text-[10px] tabular-nums text-muted-text">
                      {message.time}
                    </p>
                  </li>
                );
              }
              return (
                <li
                  key={message.id}
                  className={`flex ${mine ? "justify-end" : "justify-start"}`}
                >
                  <div className={`max-w-[min(34rem,92%)] ${bubble}`}>
                    {!mine && (
                      <p className="mb-0.5 text-[10px] font-semibold text-muted-text">
                        {COLLAB.rpName}
                      </p>
                    )}
                    <p className="whitespace-pre-wrap break-words">
                      {message.body}
                    </p>
                    <p
                      className={`mt-1 font-mono text-[10px] tabular-nums ${
                        mine ? "text-accent-foreground" : "text-muted-text"
                      }`}
                    >
                      {message.time}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>

          <form
            onSubmit={handleSend}
            className={`flex min-w-0 items-center gap-2 border-t px-5 py-4 sm:px-7 ${BORDER}`}
          >
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={t("dock_write_message")}
              aria-label={t("dock_write_message")}
              autoComplete="off"
              className="h-11 min-w-0 flex-1 rounded-control bg-surface-raised px-3.5 text-sm text-primary-text placeholder:text-muted-text transition-colors duration-200 hover:bg-accent-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              aria-label={t("dock_send")}
              className={`inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-control bg-accent px-3.5 text-sm font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING}`}
            >
              <SendIcon />
              <span className="hidden sm:inline">{t("dock_send")}</span>
            </button>
          </form>
        </div>

        {invoiceOpen && (
          <aside
            ref={invoiceRef}
            aria-label={COLLAB.invoiceTitle}
            className={`min-w-0 animate-fade-up border-t bg-surface-raised p-5 sm:p-7 md:border-s md:border-t-0 ${BORDER}`}
          >
            <header className="flex items-start justify-between gap-4 border-b border-hairline pb-5">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent-text">
                  {t("invoice")}
                </p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-primary-text">
                  {COLLAB.invoiceNumber}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="inline-flex rounded-control bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-text">
                    {t("status_sent")}
                  </span>
                  <span className="inline-flex rounded-control bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    {t("approved")}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInvoiceOpen(false)}
                aria-label={t("close")}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-muted-text transition-colors duration-200 hover:bg-accent-soft hover:text-primary-text ${FOCUS_ROW}`}
              >
                <XIcon />
              </button>
            </header>

            <div className="mt-5 flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
              <section className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-text">
                  {t("bill_to")}
                </p>
                <p className="mt-1 text-sm font-semibold text-primary-text">
                  {COLLAB.rpName}
                </p>
                <p className="mt-0.5 truncate text-xs text-muted-text">
                  {COLLAB.clientEmail}
                </p>
              </section>
              <dl className="shrink-0 text-left text-xs sm:text-right">
                <div>
                  <dt className="font-semibold uppercase tracking-[0.14em] text-accent-text">
                    {t("issue_date")}
                  </dt>
                  <dd className="mt-0.5 font-mono tabular-nums text-primary-text">
                    {formatDate(COLLAB.issueDate, locale)}
                  </dd>
                </div>
                <div className="mt-2">
                  <dt className="font-semibold uppercase tracking-[0.14em] text-accent-text">
                    {t("due_date")}
                  </dt>
                  <dd className="mt-0.5 font-mono tabular-nums text-primary-text">
                    {formatDate(COLLAB.dueDate, locale)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[320px] border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-hairline text-left text-[10px] uppercase tracking-[0.12em] text-accent-text">
                    <th className="py-2 pe-2 font-semibold">{t("item")}</th>
                    <th className="w-10 py-2 text-right font-semibold">
                      {t("inv_qty")}
                    </th>
                    <th className="w-20 py-2 text-right font-semibold">
                      {t("inv_unit_price")}
                    </th>
                    <th className="w-20 py-2 text-right font-semibold">
                      {t("inv.amount")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {COLLAB.items.map((line, index) => (
                    <tr
                      key={`${line.label}-${index}`}
                      className="border-b border-hairline"
                    >
                      <td className="py-2.5 pe-2 text-primary-text">
                        {line.label}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-muted-text">
                        {line.qty}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-muted-text">
                        {formatCurrency(line.unit_price, locale)}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-primary-text">
                        {formatCurrency(line.amount, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-hairline pt-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-text">
                {t("inv.total")}
              </span>
              <span className="font-mono text-2xl font-bold tabular-nums text-primary-text">
                {invoiceTotal}
              </span>
            </div>

            <section className="mt-4 flex items-center justify-between gap-3 border-t border-hairline pt-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-text">
                {t("approval_status")}
              </span>
              <span className="font-mono text-xs tabular-nums text-primary-text">
                {t("approval_verified")}
              </span>
            </section>

            <section className="mt-5 border-t border-hairline pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-accent-text">
                {t("additional_information")}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-xs leading-6 text-primary-text/85">
                {COLLAB.invoiceNotes}
              </p>
            </section>

            <footer className="mt-6 border-t border-hairline pt-3">
              <p className="inline-flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-accent-text">{t("made_with")}</span>
                <span className="font-semibold text-primary-text">LancerMents</span>
                <span className="font-mono tabular-nums text-accent-text">
                  · {COLLAB.invoiceNumber}
                </span>
              </p>
            </footer>
          </aside>
        )}
      </div>
    </section>
  );
}

export function InvoiceMockup() {
  const t = useTranslations();
  const locale = useLocale();
  const invoice = DEMO_INVOICE_SHEET;

  return (
    <figure aria-label={TEXT.invoiceAria} className={`w-full overflow-hidden ${WINDOW}`}>
      <WindowTitle title={t("invoice")} />

      <div className="p-6 sm:p-8">
        <header className="flex flex-col gap-5 border-b border-hairline pb-6 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent-text">
              {t("invoice")}
            </p>
            <p className="mt-1.5 font-mono text-lg font-bold leading-6 tabular-nums text-primary-text">
              {invoice.number}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex rounded-control bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-text">
                {t("status_sent")}
              </span>
              <span className="inline-flex rounded-control bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                {t("approved")}
              </span>
            </div>
          </div>
          <dl className="shrink-0 text-left text-xs leading-5 sm:text-right">
            <div>
              <dt className="font-semibold uppercase tracking-[0.14em] text-accent-text">
                {t("issue_date")}
              </dt>
              <dd className="mt-1 font-mono tabular-nums text-primary-text">
                {formatDate(invoice.issueDate, locale)}
              </dd>
            </div>
            <div className="mt-4">
              <dt className="font-semibold uppercase tracking-[0.14em] text-accent-text">
                {t("due_date")}
              </dt>
              <dd className="mt-1 font-mono tabular-nums text-primary-text">
                {formatDate(invoice.dueDate, locale)}
              </dd>
            </div>
          </dl>
        </header>

        <section className="mt-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-text">
            {t("bill_to")}
          </p>
          <p className="mt-1.5 text-base font-semibold leading-6 text-primary-text">
            {invoice.clientName}
          </p>
          <p className="mt-1 text-xs leading-5 text-muted-text">
            {invoice.clientEmail}
          </p>
        </section>

        <ul className="mt-7 flex flex-col sm:hidden">
          {invoice.items.map((item, index) => (
            <li
              key={`${item.label}-mobile-${index}`}
              className={`py-4 ${
                index < invoice.items.length - 1
                  ? "border-b border-hairline"
                  : ""
              }`}
            >
              <p className="break-words text-sm leading-6 text-primary-text">
                {item.label}
              </p>
              <p className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 font-mono text-xs leading-5 tabular-nums text-muted-text">
                <span>
                  {item.qty} × {formatCurrency(item.unit_price, locale)}
                </span>
                <span className="text-sm text-primary-text">
                  {formatCurrency(item.amount, locale)}
                </span>
              </p>
            </li>
          ))}
        </ul>

        <div className="mt-7 hidden overflow-x-auto sm:block">
          <table className="w-full min-w-[420px] border-collapse text-sm leading-6">
            <thead>
              <tr className="border-b border-hairline text-left text-[11px] uppercase tracking-[0.14em] text-accent-text">
                <th className="py-3 pe-4 font-semibold">{t("item")}</th>
                <th className="w-16 py-3 text-right font-semibold">
                  {t("inv_qty")}
                </th>
                <th className="w-28 py-3 text-right font-semibold">
                  {t("inv_unit_price")}
                </th>
                <th className="w-28 py-3 text-right font-semibold">
                  {t("inv.amount")}
                </th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((item, index) => (
                <tr
                  key={`${item.label}-${index}`}
                  className={
                    index < invoice.items.length - 1
                      ? "border-b border-hairline"
                      : ""
                  }
                >
                  <td className="py-4 pe-4 align-top text-primary-text">
                    {item.label}
                  </td>
                  <td className="w-16 whitespace-nowrap py-4 align-top text-right font-mono tabular-nums text-primary-text">
                    {item.qty}
                  </td>
                  <td className="w-28 whitespace-nowrap py-4 align-top text-right font-mono tabular-nums text-primary-text">
                    {formatCurrency(item.unit_price, locale)}
                  </td>
                  <td className="w-28 whitespace-nowrap py-4 align-top text-right font-mono tabular-nums text-primary-text">
                    {formatCurrency(item.amount, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-text">
            {t("inv.total")}
          </span>
          <span className="font-mono text-2xl font-bold leading-8 tabular-nums text-primary-text">
            {formatCurrency(invoice.amount, locale)}
          </span>
        </div>

        <section className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-text">
            {t("approval_status")}
          </span>
          <span className="font-mono text-xs leading-5 tabular-nums text-primary-text">
            {t("approval_verified")}
          </span>
        </section>

        <section className="mt-6 border-t border-hairline pt-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-accent-text">
            {t("additional_information")}
          </p>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-primary-text/85">
            {invoice.notes}
          </p>
        </section>

        <footer className="mt-8 border-t border-hairline pt-5">
          <p className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-5">
            <span className="text-accent-text">{t("made_with")}</span>
            <span className="font-semibold text-primary-text">LancerMents</span>
            <span className="font-mono tabular-nums text-accent-text">
              · {invoice.number}
            </span>
          </p>
        </footer>
      </div>
    </figure>
  );
}

export function ClientCardMockup() {
  const t = useTranslations();
  const locale = useLocale();
  const client = CLIENTS[0];

  return (
    <figure aria-label={TEXT.clientAria} className={`w-full overflow-hidden ${WINDOW}`}>
      <WindowTitle title={t("mock_client")} />

      <div className="flex items-center gap-3 px-5 py-5">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-accent-soft text-sm font-bold text-primary-text"
        >
          {client.initials}
        </span>
        <p className="min-w-0 flex-1 truncate text-lg font-semibold text-primary-text">
          {client.name}
        </p>
        <span className={BADGE}>{t("status_active")}</span>
      </div>

      <dl className={`flex flex-col gap-3 border-t px-5 py-4 text-sm ${BORDER}`}>
        <div className="flex items-baseline justify-between gap-4">
          <dt className={`${MONO_LABEL} shrink-0`}>{t("email")}</dt>
          <dd className="min-w-0 break-all text-right text-primary-text">
            {client.email}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className={`${MONO_LABEL} shrink-0`}>{t("mock_address")}</dt>
          <dd className="min-w-0 truncate text-right text-primary-text">
            {client.address}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className={`${MONO_LABEL} shrink-0`}>{t("mock_since")}</dt>
          <dd className="min-w-0 truncate text-right text-primary-text">
            {t("mock_client_since", { date: formatSince(client.sinceDate, locale) })}
          </dd>
        </div>
      </dl>

      <div className={`border-t px-5 py-4 ${BORDER}`}>
        <p className={MONO_LABEL}>{t("today")}</p>
        <ol className="mt-4 flex flex-col gap-3" aria-label={t("mock_rhythm_aria", { client: client.name })}>
          {RHYTHM.map((step) => (
            <li key={step.time} className="flex items-center gap-3">
              <span className={`w-11 shrink-0 font-mono text-xs tabular-nums ${MUTED}`}>
                {step.time}
              </span>
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${
                  step.state === "Now"
                    ? "bg-accent"
                    : "bg-control-border"
                }`}
              />
              <span className="min-w-0 flex-1 truncate text-sm text-primary-text">
                {step.label}
              </span>
              <span
                className={`text-xs tracking-normal ${MUTED}`}
              >
                {step.state}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </figure>
  );
}
