"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useClients } from "@/app/components/useClients";
import { useClientTimer } from "@/app/components/useClientTimer";
import { useWorkspaceGate } from "../useWorkspaceData";

const CARD =
  "rounded-2xl border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] shadow-xl dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720]";
const LABEL = "text-[11px] tracking-widest opacity-60";

function PlayIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
    </svg>
  );
}

export default function TimePage() {
  const t = useTranslations();
  const ws = useWorkspaceGate();
  const workspaceId = ws?.id ?? "";
  const clients = useClients(workspaceId);
  const timer = useClientTimer(workspaceId);

  if (!ws) {
    return (
      <div className="h-40 animate-pulse rounded-2xl border border-[rgba(138,67,104,0.28)] bg-[rgba(138,67,104,0.28)]/40 dark:border-[rgba(223,158,192,0.24)] dark:bg-[rgba(223,158,192,0.24)]/30" />
    );
  }

  const storedMissing =
    timer.clientId !== null && !clients.some((client) => client.id === timer.clientId);

  return (
    <>
      <h1 className="text-2xl font-light tracking-[-0.025em] text-[#1E131B] sm:text-3xl dark:text-[#F6EFF4]">
        {t("time.title")}
      </h1>
      <p className="mt-1 text-sm text-[#1E131B]/70 dark:text-[#DF9EC0]/70">
        {t("time.selectClient")}
      </p>

      <section className={`mt-8 max-w-2xl ${CARD}`}>
        <div className="flex items-center justify-between border-b border-[rgba(138,67,104,0.28)] px-5 py-4 dark:border-[rgba(223,158,192,0.24)]">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-md bg-[#1E131B] dark:bg-[#DF9EC0] dark:text-[#120D11]" />
            <h2 className="text-sm font-semibold text-[#1E131B] dark:text-[#F6EFF4]">
              {t("time.title")}
            </h2>
            <span className={LABEL}>{t("time.client")}</span>
          </div>
        </div>

        <div className="px-5 py-5">
          <label className={`block ${LABEL}`} htmlFor="time-client">
            {t("time.selectClient")}
          </label>
          <select
            id="time-client"
            value={timer.clientId ?? ""}
            onChange={(event) => {
              const next = clients.find((client) => client.id === event.target.value) ?? null;
              timer.selectClient(next?.id ?? null, next?.name ?? null);
            }}
            disabled={clients.length === 0 && !storedMissing}
            className="mt-2 h-10 w-full rounded-lg border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] px-3 text-sm text-[#1E131B] transition-colors duration-200 focus:border-[#1E131B] focus:outline-none focus:ring-2 focus:ring-[#1E131B]/30 disabled:opacity-60 dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720] dark:text-[#F6EFF4] dark:focus:border-[#120D11] dark:focus:ring-[#120D11]/30"
          >
            <option value="">
              {clients.length === 0 ? t("time.noClients") : t("time.none")}
            </option>
            {storedMissing && (
              <option value={timer.clientId ?? ""}>
                {timer.clientName ?? t("time.none")}
              </option>
            )}
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name}
              </option>
            ))}
          </select>

          <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
            <span
              className="font-mono text-4xl font-semibold tabular-nums text-[#1E131B] dark:text-[#F6EFF4]"
              aria-live="polite"
            >
              {timer.formatted}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={timer.toggle}
                aria-label={timer.running ? t("time.pause") : t("time.start")}
                className="flex h-10 w-10 items-center justify-center rounded-md bg-[#DF9EC0] text-[#120D11] transition-colors duration-200 hover:opacity-90 dark:bg-[#DF9EC0] dark:text-[#120D11]"
              >
                {timer.running ? <PauseIcon /> : <PlayIcon />}
              </button>
              <button
                type="button"
                onClick={timer.reset}
                className="rounded-lg border border-[rgba(138,67,104,0.28)] px-3 py-2 text-sm font-semibold text-[#1E131B] transition-colors duration-200 hover:border-[#1E131B] dark:border-[rgba(223,158,192,0.24)] dark:text-[#F6EFF4] dark:hover:border-[#120D11]"
              >
                {t("time.reset")}
              </button>
            </div>
          </div>
        </div>
      </section>

      <Link
        href="/dashboard/tasks"
        className="mt-6 inline-block text-sm font-medium text-[#1E131B] hover:underline dark:text-[#F6EFF4]"
      >
        {t("back")}
      </Link>
    </>
  );
}
