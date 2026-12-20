"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { intlLocale } from "@/lib/format";
import {
  BADGE,
  BORDER,
  FOCUS_ROW,
  MONO_LABEL,
  MUTED,
  WINDOW,
} from "./landingStyles";

const TEXT = {
  invoiceAria:
    "Preview of a LancerMents invoice summary with line items, total, status, and due date",
  invoiceTitle: "Invoice",
  invoiceNumber: "LM-04A2F1",
  invoiceClient: "Redline Pavings",
  invoiceStatus: "Sent",
  invoiceDue: "Due Nov 28",
  invoiceItems: [
    { label: "Landing page design", qty: 2, unitPrice: "$700", amount: "$1,400" },
    { label: "Frontend build", qty: 1, unitPrice: "$1,000", amount: "$1,000" },
  ],
  invoiceItemLabel: "Item",
  invoiceQtyLabel: "Qty",
  invoiceUnitPriceLabel: "Unit price",
  invoiceAmountLabel: "Amount",
  invoiceSubtotal: "Subtotal",
  invoiceTotal: "Total",
  invoiceTotalValue: "$2,400",
  invoiceApprovalLabel: "Approval status",
  invoiceApprovalStatus: "Approved",
  invoiceAdditionalInfoLabel: "Additional Information",
  invoiceAdditionalInfo:
    "Payment due within 14 days. Includes one round of revisions.",
  clientAria:
    "Preview of a LancerMents client card with contact details, status, and today's work timeline",
};

type Task = { id: string; titleKey: string; client: string; done: boolean };

type Client = {
  name: string;
  initials: string;
  email: string;
  address: string;
  sinceDate: string;
  rhythm: { time: string; label: string; state: string }[];
};

const INITIAL_TASKS: Task[] = [
  { id: "t1", titleKey: "mock_task_send_invoice", client: "Redline Pavings", done: false },
  { id: "t2", titleKey: "mock_task_review_menu", client: "HashMinim Cafe", done: true },
  { id: "t3", titleKey: "mock_task_book_call", client: "HashMinim Cafe", done: false },
];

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

function formatClock(total: number): string {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function formatSince(iso: string, locale: string): string {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(intlLocale(locale), {
    month: "short",
    year: "numeric",
  }).format(date);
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

function WindowTitle({ title }: { title: string }) {
  return (
    <div>
      <div className="flex h-11 items-center gap-3 px-4">
        <span className="flex items-center gap-1.5" aria-hidden="true">
          {[0, 1, 2].map((dot) => (
            <span
              key={dot}
              className="h-2.5 w-2.5 rounded-md bg-[#151115]/10 dark:bg-[#D8A8D3]/15"
            />
          ))}
        </span>
        <p className="min-w-0 flex-1 truncate text-center text-sm font-semibold text-[#151115] dark:text-[#F8F4F7]">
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
          className="block aspect-video w-full bg-[#151115] object-cover dark:bg-black"
        >
          {webm && <source src={webm} type="video/webm" />}
          {src && <source src={src} type="video/mp4" />}
        </video>
      ) : (
        <div className="flex aspect-video w-full items-center justify-center bg-[#F8F4F7] dark:bg-[#221C21] dark:text-[#F8F4F7]">
          <p className={`text-xs tracking-normal ${MUTED} dark:opacity-100`}>
            Screen recording coming soon
          </p>
        </div>
      )}
    </figure>
  );
}

export function DailyGridMockup() {
  const t = useTranslations();
  const locale = useLocale();
  const [tasks, setTasks] = useState<Task[]>(() => [
    ...INITIAL_TASKS,
    { id: "t4", titleKey: "mock_export_pdf", client: "Redline Pavings", done: false },
  ]);
  const [selected, setSelected] = useState("Redline Pavings");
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
    <section aria-label={t("mock_grid_aria")} className={`w-full overflow-hidden ${WINDOW}`}>
      <WindowTitle title={t("mock_grid_title")} />

      <div className="grid grid-cols-1 md:grid-cols-[1.1fr_1fr]">
        <div className={`flex min-w-0 flex-col gap-4 p-6 md:border-e ${BORDER}`}>
          <div className="flex items-center justify-between gap-3">
            <p className={MONO_LABEL}>{t("today")}</p>
            <p
              aria-live="polite"
              className={`text-xs tracking-normal ${MUTED} dark:opacity-100`}
            >
              {done}/{tasks.length} {t("mock_done")}
            </p>
          </div>

          <ul className="flex flex-col gap-1.5" aria-label={t("today")}>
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
                  className={`flex w-full min-w-0 items-center gap-3 rounded-lg py-2.5 ps-2.5 pe-3 text-left transition-colors duration-200 hover:bg-[#151115]/5 dark:hover:bg-[#151115]/10 ${FOCUS_ROW}`}
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border transition-colors duration-200 ${
                      task.done
                        ? "border-2 border-[#151115] bg-[#151115] dark:border-[#D8A8D3] dark:bg-[#D8A8D3] dark:text-[#120D11]"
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
                      className={`transition-transform duration-300 ease-spring text-[#FFFFFF] dark:text-[#120D11] ${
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
                      {t(task.titleKey)}
                    </span>
                    <span
                      className={`block truncate text-xs tracking-normal ${MUTED} dark:opacity-100`}
                    >
                      {task.client}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className="rounded-xl border border-[#85587D]/30 p-4 dark:border-[#D8A8D3]/30">
            <p className={MONO_LABEL}>{t("mock_notes")}</p>
            <p className="mt-2 text-sm leading-[1.6] text-[#151115]/80 dark:text-white/75">
              {t("mock_notes_body")}
            </p>
          </div>
        </div>

        <div
          className={`flex min-w-0 flex-col gap-4 border-t bg-[#FFFFFF] p-6 dark:bg-[#221C21] md:border-t-0 ${BORDER}`}
        >
          <p className={MONO_LABEL}>{t("mock_client")}</p>

          <ul className="flex flex-col gap-2" aria-label={t("mock_client")}>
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
                        ? "border-[#85587D]/60 bg-[#85587D]/[0.16] dark:border-[#D8A8D3]/60 dark:bg-[#D8A8D3]/[0.16]"
                        : "border-[#E2D8E0] bg-[#FFFFFF] hover:border-[#85587D]/40 dark:border-[#4A2E46] dark:bg-[#221C21] dark:hover:border-[#D8A8D3]/40"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#151115]/15 text-xs font-bold text-[#151115] dark:bg-[#D8A8D3]/10 dark:text-[#F8F4F7]"
                    >
                      {item.initials}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-[#151115] dark:text-[#F8F4F7]">
                        {item.name}
                      </span>
                      <span className={`block text-xs ${MUTED}`}>{item.email}</span>
                    </span>
                    <span className={`shrink-0 ${BADGE}`}>{t("status_active")}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <dl key={client.name} className="flex animate-fade-up flex-col gap-3">
            <div className="flex items-baseline justify-between gap-4">
              <dt className={`${MONO_LABEL} shrink-0`}>{t("email")}</dt>
              <dd className="min-w-0 break-all text-right text-sm text-[#151115] dark:text-[#F8F4F7]">
                {client.email}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className={`${MONO_LABEL} shrink-0`}>{t("mock_address")}</dt>
              <dd className="min-w-0 text-right text-sm text-[#151115] dark:text-[#F8F4F7]">
                {client.address}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className={`${MONO_LABEL} shrink-0`}>{t("mock_since")}</dt>
              <dd className="min-w-0 text-right text-sm text-[#151115] dark:text-[#F8F4F7]">
                {t("mock_client_since", { date: formatSince(client.sinceDate, locale) })}
              </dd>
            </div>
          </dl>

          <div className={`mt-auto flex items-center justify-between gap-3 border-t pt-4 ${BORDER}`}>
            <div className="min-w-0">
              <p className={MONO_LABEL}>{t("mock_client_timer")}</p>
              <p className="truncate text-sm font-semibold text-[#151115] dark:text-[#F8F4F7]">
                {client.name}
              </p>
            </div>
            <div className="flex min-w-0 shrink-0 items-center gap-2">
              <span
                role="timer"
                aria-label={t("mock_timer_aria", { client: client.name })}
                className="whitespace-nowrap font-mono text-lg font-semibold tabular-nums text-[#151115] dark:text-[#F8F4F7]"
              >
                {formatClock(seconds)}
              </span>
              <button
                type="button"
                onClick={() => setRunning((value) => !value)}
                aria-label={running ? t("mock_pause_timer") : t("mock_start_timer")}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#85587D] text-[#FFFFFF] transition-all duration-200 hover:brightness-110 active:translate-y-px dark:bg-[#D8A8D3] dark:text-[#120D11] ${FOCUS_ROW}`}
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

      <div className="overflow-x-auto px-6">
        <table className="w-full min-w-[420px] border-collapse text-sm">
          <thead>
            <tr className={`border-b text-left text-[11px] ${MUTED} ${BORDER}`}>
              <th className="py-2 font-medium">{TEXT.invoiceItemLabel}</th>
              <th className="w-16 py-2 text-right font-medium">
                {TEXT.invoiceQtyLabel}
              </th>
              <th className="w-24 py-2 text-right font-medium">
                {TEXT.invoiceUnitPriceLabel}
              </th>
              <th className="w-24 py-2 text-right font-medium">
                {TEXT.invoiceAmountLabel}
              </th>
            </tr>
          </thead>
          <tbody>
            {TEXT.invoiceItems.map((item) => (
              <tr
                key={item.label}
                className="border-b border-[#E2D8E0] dark:border-[#4A2E46]"
              >
                <td className="py-3 text-[#151115] dark:text-[#F8F4F7]">
                  {item.label}
                </td>
                <td className="py-3 text-right font-mono tabular-nums text-[#151115]/80 dark:text-white/75">
                  {item.qty}
                </td>
                <td className="py-3 text-right font-mono tabular-nums text-[#151115]/80 dark:text-white/75">
                  {item.unitPrice}
                </td>
                <td className="py-3 text-right font-mono tabular-nums text-[#151115]/80 dark:text-white/75">
                  {item.amount}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={`flex items-center justify-between border-t px-6 py-4 ${BORDER}`}>
        <span className={MONO_LABEL}>{TEXT.invoiceTotal}</span>
        <span className="text-2xl font-semibold tabular-nums text-[#151115] dark:text-[#F8F4F7]">
          {TEXT.invoiceTotalValue}
        </span>
      </div>

      <div className={`flex items-center justify-between gap-3 border-t px-6 py-3 ${BORDER}`}>
        <span className={`text-xs ${MUTED}`}>{TEXT.invoiceApprovalLabel}</span>
        <span className="inline-flex items-center rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
          {TEXT.invoiceApprovalStatus}
        </span>
      </div>

      <div className={`border-t px-6 py-3 ${BORDER}`}>
        <p className={`text-xs ${MUTED}`}>{TEXT.invoiceAdditionalInfoLabel}</p>
        <p className="mt-1 text-xs leading-[1.6] text-[#151115]/80 dark:text-white/75">
          {TEXT.invoiceAdditionalInfo}
        </p>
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
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#151115]/15 text-sm font-bold text-[#151115] dark:bg-[#D8A8D3]/10 dark:text-[#F8F4F7]"
        >
          {client.initials}
        </span>
        <p className="min-w-0 flex-1 truncate text-lg font-semibold text-[#151115] dark:text-[#F8F4F7]">
          {client.name}
        </p>
        <span className={BADGE}>{t("status_active")}</span>
      </div>

      <dl className={`flex flex-col gap-3 border-t px-5 py-4 text-sm ${BORDER}`}>
        <div className="flex items-baseline justify-between gap-4">
          <dt className={`${MONO_LABEL} shrink-0`}>{t("email")}</dt>
          <dd className="min-w-0 break-all text-right text-[#151115] dark:text-[#F8F4F7]">
            {client.email}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className={`${MONO_LABEL} shrink-0`}>{t("mock_address")}</dt>
          <dd className="min-w-0 truncate text-right text-[#151115] dark:text-[#F8F4F7]">
            {client.address}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className={`${MONO_LABEL} shrink-0`}>{t("mock_since")}</dt>
          <dd className="min-w-0 truncate text-right text-[#151115] dark:text-[#F8F4F7]">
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
                className={`h-2 w-2 shrink-0 rounded-md ${
                  step.state === "Now"
                    ? "bg-[#151115] dark:bg-[#D8A8D3] dark:text-[#120D11]"
                    : "bg-[#E2D8E0] dark:bg-[#4A2E46]"
                }`}
              />
              <span className="min-w-0 flex-1 truncate text-sm text-[#151115] dark:text-[#F8F4F7]">
                {step.label}
              </span>
              <span
                className={`text-xs tracking-normal ${MUTED} dark:opacity-100`}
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


