import { supabase } from "@/lib/supabase";

export type TaskFolder = {
  id: string;
  name: string;
  position: number;
};

export async function loadTaskFolders(workspaceId: string): Promise<TaskFolder[]> {
  const { data, error } = await supabase
    .from("task_groups")
    .select("id,name,position")
    .eq("workspace_id", workspaceId)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as TaskFolder[];
}

const MISSING_COLUMN_CODES = ["42703", "PGRST204"];

export async function saveTaskToFolder(input: {
  workspaceId: string;
  title: string;
  dueDate?: string | null;
  clientId?: string | null;
  groupId: string | null;
}): Promise<void> {
  const title = input.title.trim();
  if (!title) throw new Error("Task title is required");

  const base: Record<string, unknown> = {
    workspace_id: input.workspaceId,
    title,
    group_id: input.groupId,
  };
  if (input.dueDate) base.due_date = input.dueDate;

  const withClient = { ...base, client_id: input.clientId ?? null };
  let { error } = await supabase.from("tasks").insert(withClient);
  if (
    error &&
    MISSING_COLUMN_CODES.includes((error as { code?: string }).code ?? "")
  ) {
    // Older tasks table has no client_id column — save without it.
    ({ error } = await supabase.from("tasks").insert(base));
  }
  if (error) throw error;
}
