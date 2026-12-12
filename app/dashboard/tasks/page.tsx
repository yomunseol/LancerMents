"use client";

import { useTranslations } from "next-intl";
import TasksBoard from "../TasksBoard";

export default function TasksPage() {
  const t = useTranslations();

  return (
    <>
      <h1 className="text-2xl font-light tracking-[-0.025em] text-[#1E131B] sm:text-3xl dark:text-[#F6EFF4]">
        {t("nav.tasks")}
      </h1>
      <p className="mt-1 text-sm text-[#1E131B]/70 dark:text-[#DF9EC0]/70">
        {t("tasks_sub")}
      </p>
      <TasksBoard className="mt-8" />
    </>
  );
}
