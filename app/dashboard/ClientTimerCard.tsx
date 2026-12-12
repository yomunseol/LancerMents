"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useClients } from "@/app/components/useClients";
import { useClientTimer } from "@/app/components/useClientTimer";

function PlayIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
    </svg>
  );
}

export default function ClientTimerCard({ workspaceId }: { workspaceId: string }) {
  const t = useTranslations();
  const clients = useClients(workspaceId);
  const timer = useClientTimer(workspaceId);

  const storedMissing =
    timer.clientId !== null && !clients.some((client) => client.id === timer.clientId);

  return (
    <section className="rounded-xl border border-[#E2D8E0] bg-white p-6 dark:border-white/[0.08] dark:bg-[#141216]">
      <p className="text-[11px] tracking-widest opacity-60">{t("time.client")}</p>

      <select
        value={timer.clientId ?? ""}
        onChange={(event) => {
          const next =
            clients.find((client) => client.id === event.target.value) ?? null;
          timer.selectClient(next?.id ?? null, next?.name ?? null);
        }}
        aria-label={t("time.selectClient")}
        className="mt-2 w-full max-w-[14rem] cursor-pointer truncate rounded-lg border border-[#E2D8E0] bg-white px-3 py-2 text-sm font-semibold text-[#151115] transition-colors duration-200 focus:border-[#85587D] focus:outline-none focus:ring-2 focus:ring-[#85587D]/30 dark:border-white/[0.08] dark:bg-[#141216] dark:text-[#F8F4F7] dark:focus:border-[#D8A8D3] dark:focus:ring-[#D8A8D3]/30"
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

      <div className="mt-5 flex items-center justify-between gap-3">
        <span
          className="font-mono text-3xl font-semibold tabular-nums text-[#85587D] dark:text-[#D8A8D3]"
          aria-live="polite"
        >
          {timer.formatted}
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={timer.toggle}
            aria-label={timer.running ? t("time.pause") : t("time.start")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#85587D] text-white transition-colors duration-200 hover:brightness-95 focus:outline-none focus:ring-2 focus:ring-[#85587D] dark:bg-[#D8A8D3] dark:text-[#151115] dark:focus:ring-[#D8A8D3]"
          >
            {timer.running ? <PauseIcon /> : <PlayIcon />}
          </button>
          <Link
            href="/dashboard/time"
            className="text-[11px] tracking-widest opacity-60 transition-opacity duration-200 hover:opacity-100"
          >
            {t("time.view")}
          </Link>
        </div>
      </div>
    </section>
  );
}
