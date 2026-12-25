"use client";

import { useTranslations } from "next-intl";
import TasksBoard from "../TasksBoard";

export default function TasksPage() {
  const t = useTranslations();

  return (
    <>
      <h1 className="text-2xl font-light tracking-[-0.025em] text-primary-text sm:text-3xl">
        {t("nav.tasks")}
      </h1>
      <p className="mt-1 text-sm text-muted-text">
        {t("tasks_sub")}
      </p>
      <TasksBoard className="mt-8" />
    </>
  );
}
