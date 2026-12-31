"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import FeedbackBanner from "@/app/components/FeedbackBanner";
import SelectMenu from "@/app/components/SelectMenu";
import { useClients } from "@/app/components/useClients";
import { useTimer } from "@/app/components/useClientTimer";
import { formatTimeDuration } from "@/lib/time-entries";
import { useWorkspaceGate } from "../useWorkspaceData";

const CARD = "lm-card bg-surface";
const LABEL = "text-xs font-medium text-muted-text";

export default function TimerPage() {
  const t = useTranslations();
  const ws = useWorkspaceGate();
  const workspaceId = ws?.id ?? "";
  const clients = useClients(workspaceId);
  const timer = useTimer();

  if (!ws) {
    return (
      <div className="lm-card h-40 animate-pulse bg-surface-raised" />
    );
  }

  const storedMissing =
    timer.clientId !== null && !clients.some((client) => client.id === timer.clientId);
  const clientOptions = [
    {
      value: "",
      label: clients.length === 0 ? t("time.noClients") : t("time.none"),
    },
    ...(storedMissing
      ? [
          {
            value: timer.clientId ?? "",
            label: timer.clientName ?? t("time.none"),
          },
        ]
      : []),
    ...clients.map((client) => ({ value: client.id, label: client.name })),
  ];

  const toggleLabel = timer.running ? t("time.pause") : t("time.start");
  const toggleHint = timer.running ? t("time.pauseHint") : t("time.startHint");

  function handleClientChange(nextId: string) {
    if (!nextId) {
      timer.selectClient(null, null);
      return;
    }
    if (nextId === timer.clientId) return;
    const next = clients.find((client) => client.id === nextId) ?? null;
    if (next) timer.selectClient(next.id, next.name, null, null);
  }

  return (
    <>
      <h1 className="text-2xl font-light tracking-[var(--tracking-display)] text-primary-text sm:text-3xl">
        {t("time.title")}
      </h1>
      <p className="mt-1 text-sm text-muted-text">
        {t("time.selectClient")}
      </p>

      <section className={`mt-8 max-w-2xl ${CARD} p-6`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-accent" />
            <h2 className="text-sm font-semibold text-primary-text">
              {t("time.title")}
            </h2>
            <span className={LABEL}>{t("time.client")}</span>
          </div>
        </div>

        <div className="mt-5">
          <label className={`block ${LABEL}`} htmlFor="time-client">
            {t("time.selectClient")}
          </label>
          <div className="mt-2 min-w-0">
            <SelectMenu
              id="time-client"
              value={timer.clientId ?? ""}
              options={clientOptions}
              onChange={handleClientChange}
              label={t("time.selectClient")}
              tooltip={t("time.selectClient")}
            />
          </div>

          {timer.clientId && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Link
                href={`/dashboard/clients/${timer.clientId}`}
                title={t("timer_view_client")}
                className="inline-flex items-center gap-1.5 rounded-md border border-hairline bg-surface px-2.5 py-1 text-xs font-medium text-muted-text transition-colors duration-200 hover:border-accent hover:bg-accent-soft hover:text-primary-text"
              >
                {timer.clientName ?? t("time.client")}
                <span aria-hidden="true">→</span>
              </Link>
              {timer.taskId && timer.taskTitle && (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-hairline bg-surface-raised px-2.5 py-1 text-xs font-medium text-muted-text">
                  <span>{t("timer_task")}:</span>
                  <span className="text-primary-text">{timer.taskTitle}</span>
                </span>
              )}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
            <button
              type="button"
              role="button"
              onClick={timer.toggle}
              aria-label={toggleLabel}
              aria-pressed={timer.running}
              data-tooltip={toggleHint}
              data-tooltip-pos="bottom"
              className="lm-tooltip lm-numeric relative -ms-3 inline-flex min-h-12 cursor-pointer items-center rounded-control px-3 py-2 font-mono text-5xl font-semibold leading-none tracking-[-0.02em] text-primary-text transition-colors duration-200 hover:bg-accent-soft hover:text-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 sm:text-6xl"
            >
              <span aria-live="polite">{timer.formatted}</span>
            </button>
            <button
              type="button"
              onClick={timer.reset}
              data-tooltip={t("time.resetHint")}
              data-tooltip-pos="bottom"
              data-tooltip-align="end"
              className="lm-tooltip relative inline-flex min-h-11 items-center rounded-control px-4 py-2.5 text-sm font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              {t("time.reset")}
            </button>
          </div>

          {timer.saveFeedback && (
            <div className="mt-4">
              <FeedbackBanner
                key={timer.saveFeedback.at}
                kind={timer.saveFeedback.kind}
                label={
                  timer.saveFeedback.kind === "success"
                    ? t("timer_saved")
                    : t("timer_save_failed")
                }
                raw={
                  timer.saveFeedback.kind === "success"
                    ? formatTimeDuration(timer.saveFeedback.durationSeconds)
                    : timer.saveFeedback.raw
                }
              />
            </div>
          )}
        </div>
      </section>
    </>
  );
}
