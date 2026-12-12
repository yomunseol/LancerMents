"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type TaskGroup = {
  id: string;
  name: string;
  position: number;
};

export function useTaskGroups(workspaceId: string) {
  const [groups, setGroups] = useState<TaskGroup[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [supported, setSupported] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!workspaceId) {
      setGroups([]);
      setLoaded(false);
      setSupported(false);
      setError(null);
      return;
    }

    let active = true;
    (async () => {
      try {
        // The table is user-scoped (no workspace_id); RLS already limits rows to
        // the signed-in user, so a bare select returns exactly their groups.
        const { data, error: loadError } = await supabase
          .from("task_groups")
          .select("id,name,position")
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
          // Keep the raw reason so the board can show why groups are unavailable.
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

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Your session expired. Please sign in again.");

      const { data, error } = await supabase
        .from("task_groups")
        .insert({ user_id: user.id, name: trimmed, position: groups.length })
        .select("id,name,position")
        .single();

      if (error) throw error;

      const group = data as TaskGroup;
      setGroups((current) => [...current, group]);
      setSupported(true);
      return group;
    },
    [groups.length],
  );

  const renameGroup = useCallback(async (id: string, next: string) => {
    const name = next.trim();
    if (!name) throw new Error("Group name is required");

    const previous = groups.find((group) => group.id === id)?.name ?? "";
    setGroups((current) =>
      current.map((group) => (group.id === id ? { ...group, name } : group)),
    );

    try {
      const { error } = await supabase
        .from("task_groups")
        .update({ name })
        .eq("id", id);
      if (error) throw error;
    } catch (renameError) {
      setGroups((current) =>
        current.map((group) =>
          group.id === id ? { ...group, name: previous } : group,
        ),
      );
      throw renameError;
    }
  }, [groups]);

  const deleteGroup = useCallback(async (id: string) => {
    const snapshot = groups;
    setGroups((current) => current.filter((group) => group.id !== id));

    try {
      // Unassign first so no task keeps a dangling group reference.
      const { error: unassignError } = await supabase
        .from("tasks")
        .update({ group_id: null })
        .eq("group_id", id);
      if (unassignError) throw unassignError;

      const { error } = await supabase.from("task_groups").delete().eq("id", id);
      if (error) throw error;
    } catch (deleteError) {
      setGroups(snapshot);
      throw deleteError;
    }
  }, [groups]);

  return { groups, loaded, supported, error, createGroup, renameGroup, deleteGroup };
}
