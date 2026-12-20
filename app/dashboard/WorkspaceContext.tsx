"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { supabase } from "@/lib/supabase";
import { rawReason } from "@/app/components/FeedbackBanner";
import { workspaceLimitForPlan } from "@/lib/plans";
import { useProfile } from "./ProfileContext";

export type Workspace = {
  id: string;
  name: string;
  owner_id: string;
};

type WorkspaceContextValue = {
  workspaces: Workspace[];
  activeWorkspace: Workspace | null;
  workspaceLimit: number;
  createWorkspace: (name: string) => Promise<Workspace>;
  switchWorkspace: (id: string) => void;
  refreshWorkspaces: () => Promise<void>;
  loading: boolean;
  ready: boolean;
  error: string | null;
};

export const ACTIVE_WORKSPACE_KEY = "lm_active_ws";
export const DEFAULT_WORKSPACE_KEY = "lancermonts.defaultWorkspaceId";

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { planCanonical, loading: profileLoading } = useProfile();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const workspaceLimit = workspaceLimitForPlan(planCanonical);

  const load = useCallback(async () => {
    setError(null);

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      const user = session?.user ?? null;

      if (!user) {
        setWorkspaces([]);
        setActiveId(null);
        return;
      }

      const workspaceResult = await supabase
        .from("workspaces")
        .select("id,name,owner_id")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: true });

      if (workspaceResult.error) throw workspaceResult.error;

      let rows = (workspaceResult.data ?? []) as Workspace[];

      if (rows.length === 0) {
        const { data: created, error: createError } = await supabase
          .from("workspaces")
          .insert({ owner_id: user.id, name: "My Workspace" })
          .select("id,name,owner_id")
          .single();

        if (createError) throw createError;
        rows = created ? [created as Workspace] : [];
      }

      setWorkspaces(rows);

      const stored =
        typeof window === "undefined"
          ? null
          : window.localStorage.getItem(ACTIVE_WORKSPACE_KEY);
      const storedDefault =
        typeof window === "undefined"
          ? null
          : window.localStorage.getItem(DEFAULT_WORKSPACE_KEY);

      // Clamp a stale id (e.g. a deleted test user's workspace) out of storage.
      if (
        stored &&
        !rows.some((row) => row.id === stored) &&
        typeof window !== "undefined"
      ) {
        window.localStorage.removeItem(ACTIVE_WORKSPACE_KEY);
      }
      if (
        storedDefault &&
        !rows.some((row) => row.id === storedDefault) &&
        typeof window !== "undefined"
      ) {
        window.localStorage.removeItem(DEFAULT_WORKSPACE_KEY);
      }

      // Explicit session override wins; otherwise fall back to the saved
      // default workspace before picking the first available row.
      const storedValid = rows.find((row) => row.id === stored)?.id ?? null;
      const defaultValid = rows.find((row) => row.id === storedDefault)?.id ?? null;
      const next = storedValid ?? defaultValid ?? rows[0]?.id ?? null;
      setActiveId(next);
      if (next && typeof window !== "undefined") {
        window.localStorage.setItem(ACTIVE_WORKSPACE_KEY, next);
      }
    } catch (loadError) {
      setError(rawReason(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const switchWorkspace = useCallback((id: string) => {
    setActiveId(id);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(ACTIVE_WORKSPACE_KEY, id);
    }
  }, []);

  const createWorkspace = useCallback(
    async (rawName: string): Promise<Workspace> => {
      const name = rawName.trim();
      if (!name) throw new Error("Enter a workspace name.");
      if (profileLoading) throw new Error("Loading your plan. Try again.");
      if (workspaces.length >= workspaceLimit) {
        throw new Error("Workspace limit reached for your plan.");
      }

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Not signed in.");

      const { data, error } = await supabase
        .from("workspaces")
        .insert({ owner_id: user.id, name })
        .select("id,name,owner_id")
        .single();
      if (error) throw error;
      if (!data) throw new Error("Workspace was not created.");

      const created = data as Workspace;
      setWorkspaces((current) =>
        current.some((row) => row.id === created.id)
          ? current
          : [...current, created],
      );
      setActiveId(created.id);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(ACTIVE_WORKSPACE_KEY, created.id);
        window.localStorage.setItem(DEFAULT_WORKSPACE_KEY, created.id);
      }
      await load();
      return created;
    },
    [workspaces.length, workspaceLimit, profileLoading, load],
  );

  const activeWorkspace = useMemo(
    () => workspaces.find((row) => row.id === activeId) ?? null,
    [workspaces, activeId],
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      workspaces,
      activeWorkspace,
      workspaceLimit,
      createWorkspace,
      switchWorkspace,
      refreshWorkspaces: load,
      loading,
      ready: !loading,
      error,
    }),
    [
      workspaces,
      activeWorkspace,
      workspaceLimit,
      createWorkspace,
      switchWorkspace,
      load,
      loading,
      error,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider");
  }
  return context;
}
