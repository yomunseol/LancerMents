"use client";

import { useTranslations } from "next-intl";
import TasksBoard from "../TasksBoard";

export default function TasksPage() {
  const t = useTranslations();

  return (
    <>
      <h1 className="text-2xl font-light tracking-[-0.025em] text-[#151115] sm:text-3xl dark:text-[#F8F4F7]">
        {t("nav.tasks")}
      </h1>
      <p className="mt-1 text-sm text-[#151115]/70 dark:text-[#F8F4F7]/70">
        {t("tasks_sub")}
      </p>
      <TasksBoard className="mt-8" />
    </>
  );
}
