"use client";

import { useTranslations } from "next-intl";
import TierGate from "@/app/components/TierGate";
import { useWorkspaceGate } from "../useWorkspaceData";

export default function AnalyticsPage() {
  const t = useTranslations();
  const ws = useWorkspaceGate();

  if (!ws?.id) return <div className="h-40 animate-pulse rounded-2xl bg-[#E2D8E0] dark:bg-[#4A2E46]" />; // WS-GATE

  return (
    <TierGate requiredTier="pipeline" featureKey="analytics">
      <h1 className="text-2xl font-light tracking-[-0.025em] text-[#151115] sm:text-3xl dark:text-[#F8F4F7]">
        {t("analytics")}
      </h1>
    </TierGate>
  );
}
