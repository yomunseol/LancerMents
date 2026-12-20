"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type TaskGroup = {
  id: string;
  name: string;
  position: number;
  workspace_id?: string;
};

export function useTaskGroups(workspaceId: string) {
  const [groups, setGroups] = useState<TaskGroup[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [supported, setSupported] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setGroups([]);
    setLoaded(false);
    setSupported(false);
    setError(null);

    if (!workspaceId) {
      return;
    }

    let active = true;
    (async () => {
      try {
        const { data, error: loadError } = await supabase
          .from("task_groups")
          .select("id,name,position,workspace_id")
          .eq("workspace_id", workspaceId)
          .order("position", { ascending: true })
          .order("created_at", { ascending: true });

        if (!active) return;
        if (loadError) throw loadError;
        setGroups((data ?? []) as TaskGroup[]);
        setSupported(true);
        setError(null);
      } catch (loadError) {
        if (active) {
          setGroups([]);
          setSupported(false);
          setError(loadError instanceof Error ? loadError.message : String(loadError));
        }
      } finally {
        if (active) setLoaded(true);
      }
    })();

    return () => {
      active = false;
    };
  }, [workspaceId]);

  const createGroup = useCallback(
    async (name: string): Promise<TaskGroup> => {
      const trimmed = name.trim();
      if (!trimmed) throw new Error("Group name is required");
      if (!workspaceId) throw new Error("Workspace not ready");

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Your session expired. Please sign in again.");

      const { data, error } = await supabase
        .from("task_groups")
        .insert({
          user_id: user.id,
          workspace_id: workspaceId,
          name: trimmed,
          position: groups.length,
        })
        .select("id,name,position,workspace_id")
        .single();

      if (error) throw error;

      const group = data as TaskGroup;
      setGroups((current) => [...current, group]);
      setSupported(true);
      return group;
    },
    [groups.length, workspaceId],
  );

  const renameGroup = useCallback(
    async (id: string, next: string) => {
      const name = next.trim();
      if (!name) throw new Error("Group name is required");
      if (!workspaceId) throw new Error("Workspace not ready");

      const previous = groups.find((group) => group.id === id)?.name ?? "";
      setGroups((current) =>
        current.map((group) => (group.id === id ? { ...group, name } : group)),
      );

      try {
        const { error } = await supabase
          .from("task_groups")
          .update({ name })
          .eq("id", id)
          .eq("workspace_id", workspaceId);
        if (error) throw error;
      } catch (renameError) {
        setGroups((current) =>
          current.map((group) =>
            group.id === id ? { ...group, name: previous } : group,
          ),
        );
        throw renameError;
      }
    },
    [groups, workspaceId],
  );

  const deleteGroup = useCallback(
    async (id: string) => {
      if (!workspaceId) throw new Error("Workspace not ready");
      const snapshot = groups;
      setGroups((current) => current.filter((group) => group.id !== id));

      try {
        const { error: unassignError } = await supabase
          .from("tasks")
          .update({ group_id: null })
          .eq("group_id", id)
          .eq("workspace_id", workspaceId);
        if (unassignError) throw unassignError;

        const { error } = await supabase
          .from("task_groups")
          .delete()
          .eq("id", id)
          .eq("workspace_id", workspaceId);
        if (error) throw error;
      } catch (deleteError) {
        setGroups(snapshot);
        throw deleteError;
      }
    },
    [groups, workspaceId],
  );

  return { groups, loaded, supported, error, createGroup, renameGroup, deleteGroup };
}
