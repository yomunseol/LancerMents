import { supabase } from "@/lib/supabase";

export type NoteRow = {
  id: string;
  workspace_id: string;
  title: string;
  content: string;
  pinned: boolean;
  updated_at: string;
  linked_client_id: string | null;
  linked_invoice_id: string | null;
  is_docked: boolean;
};

const FULL_COLUMNS =
  "id,workspace_id,title,content,pinned,updated_at,linked_client_id,linked_invoice_id,is_docked";
const LEGACY_COLUMNS = "id,workspace_id,title,content,pinned,updated_at";

const MISSING_COLUMN_CODES = ["42703", "PGRST204"];

type Result = { data: unknown; error: { code?: string } | null };

function hasMissingColumn(error: { code?: string } | null): boolean {
  return !!error && MISSING_COLUMN_CODES.includes(error.code ?? "");
}

function normalize(row: Partial<NoteRow> & { id: string; workspace_id: string }): NoteRow {
  return {
    id: row.id,
    workspace_id: row.workspace_id,
    title: row.title ?? "",
    content: row.content ?? "",
    pinned: Boolean(row.pinned),
    updated_at: row.updated_at ?? new Date().toISOString(),
    linked_client_id: row.linked_client_id ?? null,
    linked_invoice_id: row.linked_invoice_id ?? null,
    is_docked: Boolean(row.is_docked),
  };
}

export type NoteFilter = {
  clientId?: string | null;
  invoiceId?: string | null;
  docked?: boolean;
};

/** Notes for a workspace; falls back to the legacy column set when un-migrated. */
export async function loadNotes(
  workspaceId: string,
  filter: NoteFilter = {},
): Promise<NoteRow[]> {
  let result: Result = await supabase
    .from("notes")
    .select(FULL_COLUMNS)
    .eq("workspace_id", workspaceId)
    .order("updated_at", { ascending: false });

  if (hasMissingColumn(result.error)) {
    result = await supabase
      .from("notes")
      .select(LEGACY_COLUMNS)
      .eq("workspace_id", workspaceId)
      .order("updated_at", { ascending: false });
  }

  if (result.error) throw result.error;

  let rows = ((result.data ?? []) as unknown as NoteRow[]).map(normalize);

  // Filter in memory so the legacy fallback behaves identically.
  if (filter.docked) rows = rows.filter((row) => row.is_docked);
  if (filter.clientId) {
    rows = rows.filter((row) => row.linked_client_id === filter.clientId);
  }
  if (filter.invoiceId) {
    rows = rows.filter(
      (row) =>
        row.linked_invoice_id === filter.invoiceId ||
        (filter.clientId ? row.linked_client_id === filter.clientId : false),
    );
  }
  return rows;
}

export async function createNote(
  workspaceId: string,
  fields: Partial<Pick<NoteRow, "title" | "content" | "linked_client_id" | "linked_invoice_id" | "is_docked">> = {},
): Promise<NoteRow> {
  const payload = {
    workspace_id: workspaceId,
    title: fields.title ?? "",
    content: fields.content ?? "",
    ...(fields.linked_client_id ? { linked_client_id: fields.linked_client_id } : {}),
    ...(fields.linked_invoice_id ? { linked_invoice_id: fields.linked_invoice_id } : {}),
    ...(fields.is_docked ? { is_docked: true } : {}),
  };

  let result: Result = await supabase
    .from("notes")
    .insert(payload)
    .select(FULL_COLUMNS)
    .single();

  if (hasMissingColumn(result.error)) {
    // Persist the note even if the attachment/dock columns are unavailable yet.
    result = await supabase
      .from("notes")
      .insert({ workspace_id: workspaceId, title: payload.title, content: payload.content })
      .select(LEGACY_COLUMNS)
      .single();
  }

  if (result.error) throw result.error;
  return normalize(result.data as unknown as NoteRow);
}

export async function updateNote(
  id: string,
  patch: Partial<Pick<NoteRow, "title" | "content" | "pinned" | "is_docked" | "linked_client_id" | "linked_invoice_id">>,
): Promise<void> {
  const { error } = await supabase
    .from("notes")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

/** Human label for an attached note's context, e.g. "Client: Acme". */
export function attachmentLabel(
  note: NoteRow,
  clientNames: Record<string, string>,
  invoiceNumbers: Record<string, string>,
): { kind: "client" | "invoice"; value: string } | null {
  if (note.linked_invoice_id) {
    const number = invoiceNumbers[note.linked_invoice_id];
    if (number) return { kind: "invoice", value: number };
  }
  if (note.linked_client_id) {
    const name = clientNames[note.linked_client_id];
    if (name) return { kind: "client", value: name };
  }
  return null;
}
