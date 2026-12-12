"use client";

import { useTranslations } from "next-intl";
import TasksBoard from "./TasksBoard";
import ClientTimerCard from "./ClientTimerCard";
import InvoiceQuickView from "./InvoiceQuickView";
import { useWorkspace } from "./WorkspaceContext";

export default function DashboardPage() {
  const t = useTranslations();
  const { activeWorkspace } = useWorkspace();
  const workspaceId = activeWorkspace?.id ?? "";

  return (
    <>
      <h1 className="text-2xl font-light tracking-[-0.025em] text-[#151115] sm:text-3xl dark:text-[#F8F4F7]">
        {t("welcome")}
      </h1>
      <p className="mt-1 text-sm text-[#151115]/70 dark:text-[#F8F4F7]/70">
        {activeWorkspace?.name ?? t("no_workspaces")}
      </p>

      <div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.35fr_1fr]">
        <TasksBoard />

        <div className="flex flex-col gap-6">
          <ClientTimerCard workspaceId={workspaceId} />
          <InvoiceQuickView workspaceId={workspaceId} />
        </div>
      </div>
    </>
  );
}
