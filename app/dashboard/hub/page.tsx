"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import AvailableForChatToggle from "@/app/components/AvailableForChatToggle";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";
import { useCollabDock } from "../CollabDockContext";
import { useWorkspaceGate } from "../useWorkspaceData";
import MoreVerticalIcon from "@/app/components/MoreVerticalIcon";
import NicknameModal from "@/app/components/NicknameModal";
import {
  ensureCollabThread,
  findCollabUser,
  initialsOf,
  loadCollabDirectory,
  loadContactNicknames,
  loadSavedCollaborators,
  requireUserId,
  resetContactNickname,
  roleKey,
  saveCollaborator,
  saveContactNickname,
  syncPartnerClient,
  unsaveCollaborator,
  unsyncPartnerClient,
  type CollabDirectoryProfile,
} from "@/lib/collab";

type FilterId = "all" | "creators" | "freelancers" | "saved";

const FILTERS: { id: FilterId; key: string }[] = [
  { id: "all", key: "filter_all" },
  { id: "creators", key: "filter_creators" },
  { id: "freelancers", key: "filter_freelancers" },
  { id: "saved", key: "filter_saved" },
];

function MessageCircleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
    </svg>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  );
}

export default function HubPage() {
  const t = useTranslations();
  const router = useRouter();
  const { openThread } = useCollabDock();
  const ws = useWorkspaceGate();
  const workspaceId = ws?.id ?? "";

  const [meId, setMeId] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<CollabDirectoryProfile[]>([]);
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<FilterId>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [fb, setFb] = useState<FeedbackState>(null);
  const [joinChecked, setJoinChecked] = useState(false);
  const [nicknameMap, setNicknameMap] = useState<Record<string, string>>({});
  const [nicknameTarget, setNicknameTarget] =
    useState<CollabDirectoryProfile | null>(null);

  const displayNameOf = useCallback(
    (profile: { id: string; display_name: string | null }): string =>
      nicknameMap[profile.id] ||
      profile.display_name ||
      profile.id.slice(0, 8),
    [nicknameMap],
  );

  async function saveNickname(profile: CollabDirectoryProfile, nickname: string) {
    if (!meId) throw new Error("Not signed in");
    await saveContactNickname(meId, profile.id, nickname);
    setNicknameMap((current) => ({ ...current, [profile.id]: nickname }));
  }

  async function resetNickname(profile: CollabDirectoryProfile) {
    if (!meId) throw new Error("Not signed in");
    await resetContactNickname(meId, profile.id);
    setNicknameMap((current) => {
      const next = { ...current };
      delete next[profile.id];
      return next;
    });
  }

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const me = await requireUserId();
      setMeId(me);
      const [directory, savedIds, nicknames] = await Promise.all([
        loadCollabDirectory(me),
        loadSavedCollaborators(me),
        loadContactNicknames(me).catch(() => ({}) as Record<string, string>),
      ]);
      setProfiles(directory);
      setSaved(new Set(savedIds));
      setNicknameMap(nicknames);
    } catch (loadError) {
      setError(rawReason(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // ?join=CODE — open the shared invite straight into the chat dock.
  useEffect(() => {
    if (!meId || joinChecked) return;
    const code = new URLSearchParams(window.location.search).get("join");
    setJoinChecked(true);
    if (!code) return;
    (async () => {
      try {
        const found = await findCollabUser(code);
        if (!found) {
          setFb({ kind: "error", label: t("dock_user_not_found") });
          return;
        }
        if (found.id === meId) {
          setFb({ kind: "error", label: t("dock_self_chat") });
          return;
        }
        const threadId = await ensureCollabThread(meId, found.id);
        openThread(threadId);
        router.replace("/dashboard/hub");
      } catch (joinError) {
        setFb({
          kind: "error",
          label: t("err_load"),
          raw: rawReason(joinError),
        });
      }
    })();
  }, [meId, joinChecked, openThread, router, t]);

  async function messageProfile(profile: CollabDirectoryProfile) {
    if (!meId || busyId) return;
    setBusyId(profile.id);
    setFb(null);
    try {
      const threadId = await ensureCollabThread(meId, profile.id);
      openThread(threadId);
    } catch (actionError) {
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(actionError),
      });
    } finally {
      setBusyId(null);
    }
  }

  async function toggleSaved(profile: CollabDirectoryProfile) {
    if (!meId) return;
    const wasSaved = saved.has(profile.id);
    setSaved((current) => {
      const next = new Set(current);
      if (wasSaved) next.delete(profile.id);
      else next.add(profile.id);
      return next;
    });
    try {
      if (wasSaved) {
        await unsaveCollaborator(meId, profile.id);
        if (workspaceId) await unsyncPartnerClient(workspaceId, profile.id);
      } else {
        await saveCollaborator(meId, profile.id);
        if (workspaceId) {
          try {
            await syncPartnerClient(workspaceId, meId, {
              id: profile.id,
              display_name: profile.display_name,
            });
          } catch (syncError) {
            await unsaveCollaborator(meId, profile.id).catch(() => undefined);
            throw syncError;
          }
        }
      }
    } catch (saveError) {
      if (!wasSaved && workspaceId) {
        // saved_collaborators was already rolled back above when sync failed;
        // if the initial save failed too this delete is a harmless no-op.
        await unsaveCollaborator(meId, profile.id).catch(() => undefined);
      }
      setSaved((current) => {
        const next = new Set(current);
        if (wasSaved) next.add(profile.id);
        else next.delete(profile.id);
        return next;
      });
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(saveError),
      });
    }
  }

  const visible = useMemo(() => {
    if (filter === "creators") {
      return profiles.filter((profile) => profile.business_type === "content-creator");
    }
    if (filter === "freelancers") {
      return profiles.filter((profile) => profile.business_type === "freelance-artist");
    }
    if (filter === "saved") {
      return profiles.filter((profile) => saved.has(profile.id));
    }
    return profiles;
  }, [profiles, saved, filter]);

  function roleLabel(businessType: string | null): string {
    if (!businessType) return "—";
    const key = roleKey(businessType);
    return key ? t(key) : businessType;
  }

  const pillClass = (active: boolean) =>
    `inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition-colors duration-200 sm:min-h-0 ${
      active
        ? "border-[#E2B4CC] bg-[#E2B4CC] text-[#120D12]"
        : "border-[#E2B4CC]/40 text-[#7E4E68] hover:bg-[#E2B4CC]/10 dark:text-[#C4B0BC] dark:opacity-100"
    }`;

  const iconButton =
    "flex h-11 w-11 shrink-0 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-[#E2B4CC]/40 text-[#7E4E68] transition-colors duration-200 hover:bg-[#E2B4CC]/10 disabled:cursor-not-allowed disabled:opacity-50 dark:text-[#E2B4CC]";

  return (
    <>
      <h1 className="text-2xl font-light tracking-[-0.025em] text-[#151115] sm:text-3xl dark:text-[#F8F4F7]">
        {t("hub_title")}
      </h1>
      <p className="mt-1 text-sm text-[#151115]/70 dark:text-white/75">
        {t("hub_sub")}
      </p>

      <div className="mt-8 flex flex-col gap-4">
        <AvailableForChatToggle />

        <div className="flex flex-wrap items-center gap-1.5">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
              className={pillClass(filter === item.id)}
            >
              {t(item.key)}
            </button>
          ))}
        </div>

        {fb && (
          <FeedbackBanner
            kind={fb.kind}
            label={fb.label}
            raw={fb.raw}
            onRetry={fb.onRetry}
          />
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div
                key={item}
                className="h-[72px] animate-pulse rounded-xl border border-[#E2D8E0] bg-[#FFFFFF] dark:border-[#E2B4CC]/25 dark:bg-[#1E161E]"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4">
            <p className="text-sm font-medium text-red-600 dark:text-red-400">
              {t("err_load")}
            </p>
            <p className="mt-1 break-all font-mono text-[11px] opacity-75">
              {error}
            </p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-3 rounded-md border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-600 transition-colors duration-200 hover:bg-red-500/10 dark:text-red-400"
            >
              {t("retry")}
            </button>
          </div>
        ) : visible.length === 0 ? (
          <div className="rounded-xl border border-[#E2D8E0] bg-[#FFFFFF] p-10 text-center dark:border-[#E2B4CC]/25 dark:bg-[#1E161E]">
            <p className="text-sm text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100">
              {filter === "saved" ? t("hub_empty_saved") : t("hub_empty")}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((profile) => {
              const isSaved = saved.has(profile.id);
              return (
                <article
                  key={profile.id}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    setNicknameTarget(profile);
                  }}
                  className="flex items-center gap-3 rounded-xl border border-[#E2D8E0] bg-[#FFFFFF] p-4 transition-colors duration-200 dark:border-[#E2B4CC]/25 dark:bg-[#1E161E]"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#85587D] text-sm font-bold text-white dark:bg-[#E2B4CC] dark:text-[#120D12]">
                    {initialsOf(displayNameOf(profile))}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#151115] dark:text-[#F8F2F6]">
                      {displayNameOf(profile)}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100">
                      {roleLabel(profile.business_type)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setNicknameTarget(profile)}
                      aria-label={t("nickname_set")}
                      title={t("nickname_set")}
                      className={iconButton}
                    >
                      <MoreVerticalIcon />
                    </button>
                    <button
                      type="button"
                      onClick={() => void messageProfile(profile)}
                      disabled={busyId === profile.id}
                      aria-label={t("start_chat")}
                      title={t("start_chat")}
                      className={iconButton}
                    >
                      <MessageCircleIcon />
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleSaved(profile)}
                      aria-label={isSaved ? t("unsave_creator") : t("save")}
                      title={isSaved ? t("unsave_creator") : t("save")}
                      aria-pressed={isSaved}
                      className={`${iconButton} ${
                        isSaved
                          ? "border-[#E2B4CC] bg-[#E2B4CC]/15 text-[#7E4E68] dark:text-[#E2B4CC]"
                          : ""
                      }`}
                    >
                      <HeartIcon filled={isSaved} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
      {nicknameTarget && meId && (
        <NicknameModal
          targetName={
            nicknameTarget.display_name || nicknameTarget.id.slice(0, 8)
          }
          currentNickname={nicknameMap[nicknameTarget.id] ?? null}
          onClose={() => setNicknameTarget(null)}
          onSave={(nickname) => saveNickname(nicknameTarget, nickname)}
          onReset={() => resetNickname(nicknameTarget)}
        />
      )}
    </>
  );
}
