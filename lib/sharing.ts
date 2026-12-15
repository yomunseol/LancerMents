import { supabase } from "@/lib/supabase";

export function generateShareToken(): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

export async function ensureInvoiceShareToken(
  invoiceId: string,
  existingToken: string | null,
): Promise<string> {
  if (existingToken) {
    const { error } = await supabase
      .from("invoices")
      .update({ share_enabled: true })
      .eq("id", invoiceId);
    if (error) throw error;
    return existingToken;
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const token = generateShareToken();
    const { data, error } = await supabase
      .from("invoices")
      .update({ share_token: token, share_enabled: true })
      .eq("id", invoiceId)
      .select("share_token")
      .single();
    if (!error && data && typeof data.share_token === "string") {
      return data.share_token;
    }
    if (error && (error as { code?: string }).code !== "23505") throw error;
  }
  throw new Error("Could not generate share link");
}

export async function setInvoiceShareEnabled(
  invoiceId: string,
  enabled: boolean,
): Promise<void> {
  const { error } = await supabase
    .from("invoices")
    .update({ share_enabled: enabled })
    .eq("id", invoiceId);
  if (error) throw error;
}

export type PublicInvoice = {
  number: string | null;
  sender_name: string | null;
  client_name: string | null;
  issue_date: string | null;
  due_date: string | null;
  status: string | null;
  line_items: unknown;
  amount: number | null;
  notes: string | null;
  approved_at: string | null;
  approved_by: string | null;
};

function asText(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (value === null || value === undefined) return null;
  return String(value);
}

function asNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

export function normalizePublicInvoice(data: unknown): PublicInvoice | null {
  let source: unknown = data;
  if (typeof source === "string") {
    try {
      source = JSON.parse(source);
    } catch {
      return null;
    }
  }
  if (Array.isArray(source)) source = source[0];
  if (!source || typeof source !== "object") return null;
  const raw = source as Record<string, unknown>;
  const nested =
    raw.invoice && typeof raw.invoice === "object"
      ? (raw.invoice as Record<string, unknown>)
      : raw;
  const row = { ...raw, ...nested };
  return {
    number: asText(row.number),
    sender_name: asText(
      row.sender_name ?? row.owner_name ?? row.sender ?? row.from_name,
    ),
    client_name: asText(
      row.client_name ?? row.bill_to ?? row.recipient_name ?? row.client,
    ),
    issue_date: asText(row.issue_date),
    due_date: asText(row.due_date),
    status: asText(row.status),
    line_items: row.line_items ?? row.items ?? null,
    amount: asNumber(row.amount ?? row.total),
    notes: asText(row.notes),
    approved_at: asText(row.approved_at),
    approved_by: asText(
      row.approved_by ?? row.approved_by_name ?? row.approver_name,
    ),
  };
}

export async function fetchPublicInvoice(
  token: string,
): Promise<PublicInvoice | null> {
  const { data, error } = await supabase.rpc("get_shared_invoice", {
    p_token: token,
  });
  if (error) throw error;
  return normalizePublicInvoice(data);
}

export async function approvePublicInvoice(
  token: string,
  approverName: string,
): Promise<boolean> {
  const { data, error } = await supabase.rpc("approve_shared_invoice", {
    p_token: token,
    p_approver_name: approverName,
  });
  if (error) throw error;
  return Boolean(data);
}
