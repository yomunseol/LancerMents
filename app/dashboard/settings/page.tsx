"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";
import SelectMenu from "@/app/components/SelectMenu";
import WorkspaceCreateForm from "@/app/components/WorkspaceCreateForm";
import {
  ACTIVE_WORKSPACE_KEY,
  DEFAULT_WORKSPACE_KEY,
  useWorkspace,
} from "../WorkspaceContext";

const fieldClass =
  "w-full rounded-lg border border-[#E2D8E0] bg-[#FFFFFF] px-4 py-3 text-sm text-[#151115] placeholder:text-[#151115]/80 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#151115] dark:border-[#4A2E46] dark:bg-[#221C21] dark:text-[#F8F4F7] dark:placeholder:text-[#D8A8D3]/80 dark:focus:ring-[#120D11]";

function SectionCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-b border-[#E2D8E0] py-6 first:pt-0 last:border-b-0 last:pb-0 dark:border-[#4A2E46]">
      <h2 className="text-sm font-medium tracking-normal text-[#151115]/80 dark:text-white/75">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const t = useTranslations();
  const { workspaces, activeWorkspace, refreshWorkspaces, switchWorkspace } = useWorkspace();

  const [defaultWorkspace, setDefaultWorkspace] = useState("");
  const [renameValue, setRenameValue] = useState("");
  const [fb, setFb] = useState<FeedbackState>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteInput, setDeleteInput] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [dangerBusy, setDangerBusy] = useState(false);

  useEffect(() => {
    setDefaultWorkspace(window.localStorage.getItem(DEFAULT_WORKSPACE_KEY) ?? "");
  }, [workspaces]);

  useEffect(() => {
    setRenameValue(activeWorkspace?.name ?? "");
  }, [activeWorkspace?.id, activeWorkspace?.name]);

  function chooseDefaultWorkspace(id: string) {
    setDefaultWorkspace(id);
    if (id) {
      window.localStorage.setItem(DEFAULT_WORKSPACE_KEY, id);
      switchWorkspace(id);
    } else {
      window.localStorage.removeItem(DEFAULT_WORKSPACE_KEY);
      window.localStorage.removeItem(ACTIVE_WORKSPACE_KEY);
    }
  }

  async function handleRename() {
    setFb(null);
    if (!activeWorkspace) return;
    const name = renameValue.trim();
    if (!name) {
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: "Workspace name cannot be empty.",
      });
      return;
    }

    try {
      const { error } = await supabase
        .from("workspaces")
        .update({ name })
        .eq("id", activeWorkspace.id);
      if (error) throw error;
      await refreshWorkspaces();
      setFb({ kind: "success", label: t("saved") });
    } catch (error) {
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(error) });
    }
  }

  async function handleSignOutAll() {
    setDangerBusy(true);
    try {
      const { error } = await supabase.auth.signOut({ scope: "global" });
      if (error) throw error;
      router.push("/login");
    } catch {
      setDangerBusy(false);
    }
  }

  async function handleDeleteAccount() {
    if (deleteInput !== "DELETE" || deletingAccount) return;
    setDeletingAccount(true);
    setDeleteError(null);
    try {
      const response = await fetch("/api/account/delete", { method: "POST" });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(payload?.error ?? "Account deletion failed");
      }
      await supabase.auth.signOut();
      router.push("/");
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Account deletion failed");
      setDeletingAccount(false);
    }
  }

  const defaultOptions = [
    { value: "", label: t("first_available") },
    ...workspaces.map((workspace) => ({
      value: workspace.id,
      label: workspace.name,
    })),
  ];

  return (
    <>
      <h1 className="text-2xl font-light tracking-[-0.025em] text-[#151115] sm:text-3xl dark:text-[#F8F4F7]">
        {t("settings")}
      </h1>
      <p className="mt-1 text-sm text-[#151115]/70 dark:text-white/75">
        {t("settings_sub")}
      </p>

      <div className="mt-8 max-w-2xl rounded-2xl border border-[#E2D8E0] bg-[#FFFFFF] p-8 pb-12 dark:border-[#4A2E46] dark:bg-[#221C21]">
        <SectionCard title={t("workspace_defaults")}>
          <div className="block text-sm font-medium text-[#151115] dark:text-[#F8F4F7]">
            <span className="mb-2 block">{t("default_workspace")}</span>
            <SelectMenu
              value={defaultWorkspace}
              options={defaultOptions}
              onChange={chooseDefaultWorkspace}
              label={t("default_workspace")}
            />
          </div>

          <div className="mt-4">
            <WorkspaceCreateForm
              onCreated={(workspace) => setDefaultWorkspace(workspace.id)}
            />
          </div>

          <div className="mt-4">
            <label className="block text-sm font-medium text-[#151115] dark:text-[#F8F4F7]">
              {t("rename_workspace")}
              <input
                value={renameValue}
                onChange={(event) => setRenameValue(event.target.value)}
                placeholder={t("workspace_name")}
                className={`mt-2 ${fieldClass}`}
              />
            </label>
            <button
              type="button"
              onClick={handleRename}
              disabled={!activeWorkspace}
              className="mt-3 rounded-md bg-[#85587D] px-6 py-2.5 text-sm font-semibold text-[#120D11] transition-all duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#D8A8D3] dark:text-[#120D11]"
            >
              {t("save_name")}
            </button>
            {fb && (
              <div className="mt-3">
                <FeedbackBanner
                  kind={fb.kind}
                  label={fb.label}
                  raw={fb.raw}
                  onRetry={fb.onRetry}
                />
              </div>
            )}
          </div>
        </SectionCard>

        <section className="mt-6 rounded-xl border border-red-500/40 bg-red-500/5 p-5 pb-10">
          <h2 className="text-sm font-medium tracking-normal text-red-600 dark:text-red-400">
            {t("danger_zone")}
          </h2>
          <p className="mt-2 text-sm text-[#151115]/70 dark:text-white/75">
            {t("danger_sub")}
          </p>
          <button
            type="button"
            onClick={handleSignOutAll}
            disabled={dangerBusy}
            className="mt-3 rounded-lg border border-red-500/40 px-4 py-2 text-sm font-semibold text-red-600 transition-all duration-200 hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50 dark:text-red-400"
          >
            {dangerBusy ? t("loading") : t("sign_out_all")}
          </button>

          <div className="mt-6 border-t border-red-500/20 pt-5">
            <h3 className="text-sm font-semibold text-red-600 dark:text-red-400">
              {t("delete_account")}
            </h3>
            <p className="mt-1 text-sm text-[#151115]/70 dark:text-white/75">
              {t("delete_account_sub")}
            </p>
            <button
              type="button"
              onClick={() => {
                setDeleteInput("");
                setDeleteError(null);
                setDeleteOpen(true);
              }}
              className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-all duration-200 hover:bg-red-700 dark:bg-red-500 dark:hover:bg-red-600"
            >
              {t("delete_account")}
            </button>
          </div>
        </section>
      </div>

      {deleteOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deletingAccount) {
              setDeleteOpen(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("delete_account")}
            className="w-full max-w-md rounded-xl border border-red-500/40 bg-[#FFFFFF] p-6 shadow-2xl dark:bg-[#221C21]"
          >
            <h2 className="text-lg font-bold text-[#151115] dark:text-[#F8F4F7]">
              {t("delete_account")}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#151115]/70 dark:text-white/75">
              {t("delete_account_sub")}
            </p>

            <label className="mt-4 block">
              <span className="mb-2 block text-sm font-medium text-[#151115] dark:text-[#F8F4F7]">
                {t("delete_confirm_prompt")}
              </span>
              <input
                value={deleteInput}
                onChange={(event) => setDeleteInput(event.target.value)}
                placeholder={t("delete_confirm_word")}
                autoFocus
                className={fieldClass}
              />
            </label>

            {deleteError && (
              <p role="alert" className="mt-3 break-all text-xs text-red-600 dark:text-red-400">
                {deleteError}
              </p>
            )}

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                disabled={deletingAccount}
                className="rounded-lg border border-[#E2D8E0] px-4 py-2 text-sm font-semibold text-[#151115] transition-colors duration-200 hover:bg-[#151115]/5 disabled:opacity-50 dark:border-[#4A2E46] dark:text-[#F8F4F7]"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteAccount()}
                disabled={deleteInput !== "DELETE" || deletingAccount}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors duration-200 hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-red-500 dark:hover:bg-red-600"
              >
                {deletingAccount ? t("loading") : t("delete_permanently")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
