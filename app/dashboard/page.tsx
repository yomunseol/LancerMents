"use client";

import { useTranslations } from "next-intl";
import TasksBoard from "./TasksBoard";
import ClientPane from "./ClientPane";
import { useWorkspace } from "./WorkspaceContext";

export default function DashboardPage() {
  const t = useTranslations();
  const { activeWorkspace } = useWorkspace();

  return (
    <>
      <h1 className="font-sans text-2xl font-light tracking-[-0.025em] text-[#1E131B] sm:text-3xl dark:text-[#F6EFF4]">
        {t("welcome")}
      </h1>
      <p className="mt-1 text-sm text-[#1E131B]/70 dark:text-[#DF9EC0]/70">
        {activeWorkspace?.name ?? t("no_workspaces")}
      </p>

      <TasksBoard
        className="mt-8"
        frame={{
          title: t("daily_grid"),
          aside: (query) => <ClientPane query={query} />,
        }}
      />
    </>
  );
}
