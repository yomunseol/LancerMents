import { supabase } from "@/lib/supabase";

export type TimeEntry = {
  id: string;
  workspace_id: string;
  client_id: string | null;
  task_id: string | null;
  started_at: string;
  ended_at: string;
  duration_seconds: number;
  note: string | null;
  invoice_id: string | null;
  created_at: string;
};

const TIME_ENTRY_COLUMNS =
  "id,workspace_id,client_id,task_id,started_at,ended_at,duration_seconds,note,invoice_id,created_at";

const MISSING_TABLE_CODES = ["42P01", "PGRST205", "PGRST204", "42703"];

function errorCode(error: unknown): string {
  return (error as { code?: string } | null)?.code ?? "";
}

export function isMissingTimeEntriesError(error: unknown): boolean {
  return MISSING_TABLE_CODES.includes(errorCode(error));
}

/** Compact duration label, e.g. "1h 30m", "45m", "40s". */
export function formatTimeDuration(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds)
    ? Math.max(0, Math.round(totalSeconds))
    : 0;
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h`;
  if (minutes > 0) return `${minutes}m`;
  return `${safe % 60}s`;
}

function normalizeTimeEntry(raw: unknown): TimeEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  if (typeof row.id !== "string" || typeof row.workspace_id !== "string") {
    return null;
  }
  return {
    id: row.id,
    workspace_id: row.workspace_id,
    client_id: typeof row.client_id === "string" ? row.client_id : null,
    task_id: typeof row.task_id === "string" ? row.task_id : null,
    started_at:
      typeof row.started_at === "string"
        ? row.started_at
        : new Date().toISOString(),
    ended_at:
      typeof row.ended_at === "string"
        ? row.ended_at
        : new Date().toISOString(),
    duration_seconds: Number.isFinite(Number(row.duration_seconds))
      ? Math.max(0, Math.round(Number(row.duration_seconds)))
      : 0,
    note: typeof row.note === "string" ? row.note : null,
    invoice_id: typeof row.invoice_id === "string" ? row.invoice_id : null,
    created_at:
      typeof row.created_at === "string"
        ? row.created_at
        : new Date().toISOString(),
  };
}

export type TimeEntryFilter = {
  clientId?: string | null;
  unbilled?: boolean;
  limit?: number;
  // Surface missing-table errors instead of returning an empty list.
  throwOnMissing?: boolean;
};

/** Workspace-scoped time entries; returns [] when the table is not migrated yet. */
export async function loadTimeEntries(
  workspaceId: string,
  filter: TimeEntryFilter = {},
): Promise<TimeEntry[]> {
  if (!workspaceId) return [];
  const { data, error } = await supabase
    .from("time_entries")
    .select(TIME_ENTRY_COLUMNS)
    .eq("workspace_id", workspaceId)
    .order("started_at", { ascending: false })
    .limit(filter.limit ?? 200);
  if (error) {
    if (isMissingTimeEntriesError(error) && !filter.throwOnMissing) return [];
    throw error;
  }
  let rows = ((data ?? []) as unknown[])
    .map(normalizeTimeEntry)
    .filter((row): row is TimeEntry => row !== null);
  if (filter.clientId) {
    rows = rows.filter((row) => row.client_id === filter.clientId);
  }
  if (filter.unbilled) {
    rows = rows.filter((row) => !row.invoice_id);
  }
  return rows;
}

export async function saveTimeEntry(input: {
  workspaceId: string;
  clientId: string | null;
  taskId?: string | null;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  note?: string | null;
}): Promise<TimeEntry | null> {
  if (!input.workspaceId) return null;
  const duration = Math.max(0, Math.round(input.durationSeconds));
  if (duration <= 0) return null;
  const { data, error } = await supabase
    .from("time_entries")
    .insert({
      workspace_id: input.workspaceId,
      client_id: input.clientId,
      task_id: input.taskId ?? null,
      started_at: input.startedAt,
      ended_at: input.endedAt,
      duration_seconds: duration,
      note: input.note ?? null,
    })
    .select(TIME_ENTRY_COLUMNS)
    .single();
  if (error) throw error;
  return normalizeTimeEntry(data);
}

export async function markTimeEntriesInvoiced(
  entryIds: string[],
  workspaceId: string,
  invoiceId: string,
): Promise<void> {
  if (entryIds.length === 0 || !workspaceId || !invoiceId) return;
  const { error } = await supabase
    .from("time_entries")
    .update({ invoice_id: invoiceId })
    .in("id", entryIds)
    .eq("workspace_id", workspaceId);
  if (error && !isMissingTimeEntriesError(error)) throw error;
}
