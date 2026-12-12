"use client";

import { useTranslations } from "next-intl";
import TierGate from "@/app/components/TierGate";
import { useWorkspaceGate } from "../useWorkspaceData";

export default function AnalyticsPage() {
  const t = useTranslations();
  const ws = useWorkspaceGate();

  if (!ws?.id) return <div className="h-40 animate-pulse rounded-2xl bg-[rgba(138,67,104,0.28)] dark:bg-[rgba(223,158,192,0.24)]" />; // WS-GATE

  return (
    <TierGate requiredTier="pipeline" featureKey="analytics">
      <h1 className="text-2xl font-light tracking-[-0.025em] text-[#1E131B] sm:text-3xl dark:text-[#F6EFF4]">
        {t("analytics")}
      </h1>
    </TierGate>
  );
}
