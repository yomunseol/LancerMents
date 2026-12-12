"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  BADGE,
  BORDER,
  BUTTON_ICON,
  FOCUS_ROW,
  MONO_LABEL,
  MUTED,
  WINDOW,
} from "./landingStyles";

const TEXT = {
  gridAria:
    "Interactive preview of the LancerMents daily grid, with tasks you can check off, a notes panel, and a running client timer",
  gridTitle: "Daily grid",
  today: "Today",
  done: "done",
  notes: "Notes",
  notesBody:
    "Mori Architecture wants the homepage live before their launch on the 28th. Send the invoice after the final review.",
  timer: "Client timer",
  timerClient: "Mori Architecture",
  start: "Start timer",
  pause: "Pause timer",
  timerAriaFor: (client: string) => `Client timer for ${client}`,
  newInvoiceFor: (client: string) => `New invoice for ${client} →`,
  mockExportPdf: "Export Q4 brand guideline PDF",
  invoiceAria:
    "Preview of a LancerMents invoice summary with line items, total, status, and due date",
  invoiceTitle: "Invoice",
  invoiceNumber: "LM-04A2F1",
  invoiceClient: "Mori Architecture",
  invoiceStatus: "Sent",
  invoiceDue: "Due Nov 28",
  invoiceItems: [
    { label: "Landing page design", amount: "$1,400" },
    { label: "Frontend build", amount: "$1,000" },
  ],
  invoiceSubtotal: "Subtotal",
  invoiceTotal: "Total",
  invoiceTotalValue: "$2,400",
  invoiceFoot: "Payment status stays visible in the invoice list.",
  clientAria:
    "Preview of a LancerMents client card with contact details, status, and today's work timeline",
  clientTitle: "Client",
  clientName: "Mori Architecture",
  clientEmail: "billing@moriarch.design",
  clientStatus: "Active",
  clientAddress: "18 Marlow St, London",
  clientSince: "Client since Mar 2026",
  clientEmailLabel: "Email",
  clientAddressLabel: "Address",
  clientSinceLabel: "Since",
  rhythmTitle: "Today",
  rhythmAria: (client: string) => `Today's schedule for ${client}`,
};

type Task = { id: string; title: string; client: string; done: boolean };

type Client = {
  name: string;
  initials: string;
  email: string;
  address: string;
  since: string;
  rhythm: { time: string; label: string; state: string }[];
};

const INITIAL_TASKS: Task[] = [
  { id: "t1", title: "Send Mori Architecture invoice", client: "Mori Architecture", done: false },
  { id: "t2", title: "Review Sora Roasters menu copy", client: "Sora Roasters", done: true },
  { id: "t3", title: "Book Sora Roasters launch call", client: "Sora Roasters", done: false },
];

const CLIENTS: Client[] = [
  {
    name: TEXT.clientName,
    initials: "MA",
    email: TEXT.clientEmail,
    address: TEXT.clientAddress,
    since: TEXT.clientSince,
    rhythm: [
      { time: "09:30", label: "Kickoff call", state: "Past" },
      { time: "11:00", label: "Homepage draft", state: "Now" },
      { time: "14:15", label: "Invoice sent", state: "Later" },
      { time: "16:30", label: "Brand review", state: "Later" },
    ],
  },
  {
    name: "Sora Roasters",
    initials: "SR",
    email: "hello@soraroasters.coffee",
    address: "4 Roastery Lane, Bristol",
    since: "Client since Jan 2026",
    rhythm: [
      { time: "10:00", label: "Menu copy review", state: "Past" },
      { time: "12:30", label: "Launch call", state: "Now" },
      { time: "16:00", label: "Send quote", state: "Later" },
      { time: "17:15", label: "Invoice check", state: "Later" },
    ],
  },
];

const RHYTHM = [
  { time: "09:30", label: "Kickoff call", state: "Past" },
  { time: "11:00", label: "Homepage draft", state: "Now" },
  { time: "14:15", label: "Invoice sent", state: "Later" },
];

function formatClock(total: number): string {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function PlayIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
    </svg>
  );
}

function WindowTitle({ title, progress }: { title: string; progress?: number }) {
  return (
    <div>
      <div className="flex h-11 items-center gap-3 px-4">
        <span className="flex items-center gap-1.5" aria-hidden="true">
          {[0, 1, 2].map((dot) => (
            <span
              key={dot}
              className="h-2.5 w-2.5 rounded-full bg-[#151115]/10 dark:bg-[#F8F4F7]/15"
            />
          ))}
        </span>
        <p className="min-w-0 flex-1 truncate text-center text-sm font-semibold text-[#151115] dark:text-[#F8F4F7]">
          {title}
        </p>
        <span className="w-[42px]" aria-hidden="true" />
      </div>
      {progress === undefined ? (
        <div className={`border-t ${BORDER}`} />
      ) : (
        <div className="h-0.5 bg-[#E2D8E0] dark:bg-[#4A2E46]" aria-hidden="true">
          <div
            className="h-full bg-[#85587D] transition-[width] duration-500 ease-out dark:bg-[#D8A8D3]"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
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
          className="block aspect-video w-full bg-[#151115] object-cover dark:bg-black"
        >
          {webm && <source src={webm} type="video/webm" />}
          {src && <source src={src} type="video/mp4" />}
        </video>
      ) : (
        <div className="flex aspect-video w-full items-center justify-center bg-[#F8F4F7] dark:bg-[#151115]">
          <p className={`text-xs tracking-normal ${MUTED} opacity-65`}>
            Screen recording coming soon
          </p>
        </div>
      )}
    </figure>
  );
}

export function DailyGridMockup() {
  const t = useTranslations();
  const [tasks, setTasks] = useState<Task[]>(() => [
    ...INITIAL_TASKS,
    { id: "t4", title: t("mock_export_pdf"), client: "Mori Architecture", done: false },
  ]);
  const [selected, setSelected] = useState(TEXT.timerClient);
  const [seconds, setSeconds] = useState(107);
  const [running, setRunning] = useState(true);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);

  const done = tasks.filter((task) => task.done).length;
  const client = CLIENTS.find((item) => item.name === selected) ?? CLIENTS[0];

  return (
    <section aria-label={TEXT.gridAria} className={`w-full overflow-hidden ${WINDOW}`}>
      <WindowTitle title={TEXT.gridTitle} progress={Math.round((done / tasks.length) * 100)} />

      <div className="grid grid-cols-1 md:grid-cols-[1.1fr_1fr]">
        <div className={`flex min-w-0 flex-col gap-4 p-6 md:border-e ${BORDER}`}>
          <div className="flex items-center justify-between gap-3">
            <p className={MONO_LABEL}>{TEXT.today}</p>
            <p
              aria-live="polite"
              className={`text-xs tracking-normal ${MUTED} opacity-65`}
            >
              {done}/{tasks.length} {TEXT.done}
            </p>
          </div>

          <ul className="flex flex-col gap-1.5" aria-label={TEXT.today}>
            {tasks.map((task) => (
              <li key={task.id}>
                <button
                  type="button"
                  aria-pressed={task.done}
                  onClick={() =>
                    setTasks((current) =>
                      current.map((item) =>
                        item.id === task.id ? { ...item, done: !item.done } : item,
                      ),
                    )
                  }
                  className={`flex w-full min-w-0 items-center gap-3 rounded-lg py-2.5 ps-2.5 pe-3 text-left transition-colors duration-200 hover:bg-[#85587D]/5 dark:hover:bg-[#D8A8D3]/10 ${FOCUS_ROW}`}
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border transition-colors duration-200 ${
                      task.done
                        ? "border-2 border-[#85587D] bg-[#85587D] dark:border-[#D8A8D3] dark:bg-[#D8A8D3]"
                        : "border-2 border-black/35 dark:border-white/35"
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
                      className={`text-white transition-transform duration-300 ease-spring dark:text-[#151115] ${
                        task.done ? "scale-100" : "scale-0"
                      }`}
                    >
                      <path d="M5 12l4 4L19 6" />
                    </svg>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block truncate text-sm ${
                        task.done
                          ? `line-through ${MUTED}`
                          : "text-[#151115] dark:text-[#F8F4F7]"
                      }`}
                    >
                      {task.title}
                    </span>
                    <span
                      className={`block truncate text-xs tracking-normal ${MUTED} opacity-65`}
                    >
                      {task.client}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className={`rounded-xl border p-4 ${BORDER}`}>
            <p className={MONO_LABEL}>{TEXT.notes}</p>
            <p className="mt-2 text-sm leading-[1.6] text-[#151115]/80 dark:text-[#F8F4F7]/80">
              {TEXT.notesBody}
            </p>
          </div>
        </div>

        <div
          className={`flex min-w-0 flex-col gap-4 border-t bg-[#F8F4F7] p-6 dark:bg-[#151115] md:border-t-0 ${BORDER}`}
        >
          <p className={MONO_LABEL}>{TEXT.clientTitle}</p>

          <ul className="flex flex-col gap-2" aria-label={TEXT.clientTitle}>
            {CLIENTS.map((item) => {
              const active = item.name === selected;
              return (
                <li key={item.name}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelected(item.name)}
                    className={`flex w-full min-w-0 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors duration-200 ${FOCUS_ROW} ${
                      active
                        ? "border-[#85587D] bg-[#85587D]/5 dark:border-[#D8A8D3] dark:bg-[#D8A8D3]/10"
                        : "border-[#E2D8E0] bg-white hover:border-[#85587D]/40 dark:border-[#4A2E46] dark:bg-[#221C21] dark:hover:border-[#D8A8D3]/40"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#85587D]/15 text-xs font-bold text-[#85587D] dark:bg-[#D8A8D3]/15 dark:text-[#D8A8D3]"
                    >
                      {item.initials}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-[#151115] dark:text-[#F8F4F7]">
                        {item.name}
                      </span>
                      <span className={`block text-xs ${MUTED}`}>{item.email}</span>
                    </span>
                    <span className={`shrink-0 ${BADGE}`}>{TEXT.clientStatus}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <dl key={client.name} className="flex animate-fade-up flex-col gap-3">
            <div className="flex items-baseline justify-between gap-4">
              <dt className={`${MONO_LABEL} shrink-0`}>{TEXT.clientEmailLabel}</dt>
              <dd className="min-w-0 break-all text-right text-sm text-[#151115] dark:text-[#F8F4F7]">
                {client.email}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className={`${MONO_LABEL} shrink-0`}>{TEXT.clientAddressLabel}</dt>
              <dd className="min-w-0 text-right text-sm text-[#151115] dark:text-[#F8F4F7]">
                {client.address}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className={`${MONO_LABEL} shrink-0`}>{TEXT.clientSinceLabel}</dt>
              <dd className="min-w-0 text-right text-sm text-[#151115] dark:text-[#F8F4F7]">
                {client.since}
              </dd>
            </div>
          </dl>

          <button
            type="button"
            className={`flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold text-[#85587D] transition-colors duration-200 hover:bg-[#85587D]/5 dark:text-[#D8A8D3] dark:hover:bg-[#D8A8D3]/10 ${BORDER} ${FOCUS_ROW}`}
          >
            {TEXT.newInvoiceFor(client.name)}
          </button>

          <div className={`mt-auto flex items-center justify-between gap-3 border-t pt-4 ${BORDER}`}>
            <div className="min-w-0">
              <p className={MONO_LABEL}>{TEXT.timer}</p>
              <p className="truncate text-sm font-semibold text-[#151115] dark:text-[#F8F4F7]">
                {client.name}
              </p>
            </div>
            <div className="flex min-w-0 shrink-0 items-center gap-2">
              <span
                role="timer"
                aria-label={TEXT.timerAriaFor(client.name)}
                className="whitespace-nowrap font-mono text-lg font-semibold tabular-nums text-[#85587D] dark:text-[#D8A8D3]"
              >
                {formatClock(seconds)}
              </span>
              <button
                type="button"
                onClick={() => setRunning((value) => !value)}
                aria-label={running ? TEXT.pause : TEXT.start}
                className={BUTTON_ICON}
              >
                {running ? <PauseIcon /> : <PlayIcon />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function InvoiceMockup() {
  return (
    <figure aria-label={TEXT.invoiceAria} className={`w-full overflow-hidden ${WINDOW}`}>
      <WindowTitle title={TEXT.invoiceTitle} />

      <div className={`flex flex-wrap items-start justify-between gap-4 border-b px-6 py-5 ${BORDER}`}>
        <div className="min-w-0">
          <p className="text-lg font-semibold text-[#151115] dark:text-[#F8F4F7]">
            {TEXT.invoiceClient}
          </p>
          <p className={`mt-1 font-mono text-xs ${MUTED}`}>{TEXT.invoiceNumber}</p>
        </div>
        <div className="shrink-0 text-right">
          <span className={BADGE}>{TEXT.invoiceStatus}</span>
          <p className={`mt-2 text-xs ${MUTED}`}>{TEXT.invoiceDue}</p>
        </div>
      </div>

      <ul className="divide-y divide-[#E2D8E0] px-6 dark:divide-[#4A2E46]">
        {TEXT.invoiceItems.map((item) => (
          <li
            key={item.label}
            className="flex items-center justify-between gap-4 py-3 text-sm"
          >
            <span className="min-w-0 text-[#151115] dark:text-[#F8F4F7]">
              {item.label}
            </span>
            <span className="shrink-0 tabular-nums text-[#151115]/80 dark:text-[#F8F4F7]/80">
              {item.amount}
            </span>
          </li>
        ))}
      </ul>

      <div className={`flex items-center justify-between border-t px-6 py-4 ${BORDER}`}>
        <span className={MONO_LABEL}>{TEXT.invoiceTotal}</span>
        <span className="text-2xl font-semibold tabular-nums text-[#151115] dark:text-[#F8F4F7]">
          {TEXT.invoiceTotalValue}
        </span>
      </div>

      <p className={`border-t px-6 py-3 text-xs leading-[1.6] ${MUTED} ${BORDER}`}>
        {TEXT.invoiceFoot}
      </p>
    </figure>
  );
}

export function ClientCardMockup() {
  return (
    <figure aria-label={TEXT.clientAria} className={`w-full overflow-hidden ${WINDOW}`}>
      <WindowTitle title={TEXT.clientTitle} />

      <div className="flex items-center gap-3 px-5 py-5">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#85587D]/15 text-sm font-bold text-[#85587D] dark:bg-[#D8A8D3]/15 dark:text-[#D8A8D3]"
        >
          {CLIENTS[0].initials}
        </span>
        <p className="min-w-0 flex-1 truncate text-lg font-semibold text-[#151115] dark:text-[#F8F4F7]">
          {TEXT.clientName}
        </p>
        <span className={BADGE}>{TEXT.clientStatus}</span>
      </div>

      <dl className={`flex flex-col gap-3 border-t px-5 py-4 text-sm ${BORDER}`}>
        <div className="flex items-baseline justify-between gap-4">
          <dt className={`${MONO_LABEL} shrink-0`}>{TEXT.clientEmailLabel}</dt>
          <dd className="min-w-0 break-all text-right text-[#151115] dark:text-[#F8F4F7]">
            {TEXT.clientEmail}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className={`${MONO_LABEL} shrink-0`}>{TEXT.clientAddressLabel}</dt>
          <dd className="min-w-0 truncate text-right text-[#151115] dark:text-[#F8F4F7]">
            {TEXT.clientAddress}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className={`${MONO_LABEL} shrink-0`}>{TEXT.clientSinceLabel}</dt>
          <dd className="min-w-0 truncate text-right text-[#151115] dark:text-[#F8F4F7]">
            {TEXT.clientSince}
          </dd>
        </div>
      </dl>

      <div className={`border-t px-5 py-4 ${BORDER}`}>
        <p className={MONO_LABEL}>{TEXT.rhythmTitle}</p>
        <ol className="mt-4 flex flex-col gap-3" aria-label={TEXT.rhythmAria(TEXT.clientName)}>
          {RHYTHM.map((step) => (
            <li key={step.time} className="flex items-center gap-3">
              <span className={`w-11 shrink-0 font-mono text-xs tabular-nums ${MUTED}`}>
                {step.time}
              </span>
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${
                  step.state === "Now"
                    ? "bg-[#85587D] dark:bg-[#D8A8D3]"
                    : "bg-[#E2D8E0] dark:bg-[#4A2E46]"
                }`}
              />
              <span className="min-w-0 flex-1 truncate text-sm text-[#151115] dark:text-[#F8F4F7]">
                {step.label}
              </span>
              <span
                className={`text-xs tracking-normal ${MUTED} opacity-65`}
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
