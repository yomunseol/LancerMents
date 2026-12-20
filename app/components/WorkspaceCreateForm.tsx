"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { rawReason } from "@/app/components/FeedbackBanner";
import { FOCUS_ROW } from "@/app/components/dashboardStyles";
import { PLAN_TIERS } from "@/lib/plans";
import { useWorkspace, type Workspace } from "@/app/dashboard/WorkspaceContext";
import { useProfile } from "@/app/dashboard/ProfileContext";

const inputClass =
  "w-full min-w-0 rounded-lg border border-[#E2D8E0] bg-[#FFFFFF] px-4 py-3 text-sm text-[#151115] placeholder:text-[#151115]/60 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#151115] dark:border-[#4A2E46] dark:bg-[#221C21] dark:text-[#F8F4F7] dark:placeholder:text-[#D8A8D3]/60 dark:focus:ring-[#120D11]";

const buttonClass = `inline-flex h-11 w-full shrink-0 items-center justify-center rounded-md bg-[#85587D] px-5 text-sm font-semibold text-white transition-all duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#D8A8D3] dark:text-[#120D11] sm:h-10 ${FOCUS_ROW}`;

export default function WorkspaceCreateForm({
  compact = false,
  onCreated,
}: {
  compact?: boolean;
  onCreated?: (workspace: Workspace) => void;
}) {
  const t = useTranslations();
  const { workspaces, workspaceLimit, ready, createWorkspace } = useWorkspace();
  const { planCanonical, loading: profileLoading } = useProfile();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!ready) {
    return (
      <div
        aria-hidden="true"
        className={`animate-pulse rounded-lg bg-[#E2D8E0] dark:bg-[#4A2E46] ${
          compact ? "h-10 w-full" : "h-11 w-full"
        }`}
      />
    );
  }

  const atLimit = workspaces.length >= workspaceLimit;
  const planName =
    (planCanonical &&
      PLAN_TIERS.find((tier) => tier.slug === planCanonical)?.name) ||
    "Starter";
  const limitMessage =
    planCanonical === "starter" || !planCanonical
      ? t("workspace_limit_starter")
      : t("workspace_limit_reached", { plan: planName, limit: workspaceLimit });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setNotice(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t("err_name_required"));
      return;
    }
    if (atLimit) {
      setError(limitMessage);
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const created = await createWorkspace(trimmed);
      setName("");
      setNotice(t("saved"));
      onCreated?.(created);
    } catch (createError) {
      const reason = rawReason(createError);
      setError(/workspace limit/i.test(reason) ? limitMessage : reason);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      noValidate
      className={`flex flex-col gap-1.5 ${compact ? "" : "mt-1"}`}
    >
      {!compact && (
        <label className="block text-sm font-medium text-[#151115] dark:text-[#F8F4F7]">
          {t("new_workspace")}
        </label>
      )}
      <div className="flex flex-col gap-2">
        <input
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (error) setError(null);
            if (notice) setNotice(null);
          }}
          placeholder={t("workspace_name")}
          aria-label={t("new_workspace")}
          disabled={busy || profileLoading}
          className={`${inputClass} ${compact ? "px-3 py-2 text-xs" : ""}`}
        />
        <button
          type="submit"
          disabled={busy || profileLoading}
          className={`${buttonClass} ${compact ? "h-10 text-xs" : ""}`}
        >
          {busy ? t("loading") : t("create_workspace")}
        </button>
      </div>
      {!profileLoading && atLimit && !error && (
        <p
          className={`text-xs leading-5 ${
            compact
              ? "text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100"
              : "text-[#151115]/70 dark:text-white/75"
          }`}
        >
          {limitMessage}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="break-words text-xs leading-5 text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="text-xs leading-5 text-emerald-700 dark:text-emerald-400"
        >
          {notice}
        </p>
      )}
    </form>
  );
}
