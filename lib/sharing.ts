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

export type ApprovalState =
  | "none"
  | "pending_verification"
  | "approved"
  | "needs_reapproval";

export type ApprovalStatus =
  | "pending_verification"
  | "verified"
  | "superseded"
  | "revoked";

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
  current_version: number;
  approval_state: ApprovalState;
  billing_contact_email: string | null;
  receipt_token: string | null;
  receipt_expires_at: string | null;
  latest_approver_name: string | null;
  latest_approver_email: string | null;
  latest_approval_status: ApprovalStatus | null;
  latest_submitted_at: string | null;
  latest_approval_note: string | null;
  disapproval_note: string | null;
  disapproval_at: string | null;
  amendment_note: string | null;
  rollback_of_version: number | null;
};

export type InvoiceApproval = {
  id: string;
  invoice_id: string;
  version: number;
  amount_snapshot: number;
  currency_snapshot: string;
  due_date_snapshot: string | null;
  approver_name: string;
  approver_email: string;
  approver_note: string | null;
  status: ApprovalStatus;
  decision_note: string | null;
  decided_at: string | null;
  receipt_token: string | null;
  receipt_expires_at: string | null;
  submitted_at: string | null;
  verified_at: string | null;
};

export type InvoiceAmendment = {
  id: string;
  invoice_id: string;
  version: number;
  amendment_note: string | null;
  created_at: string | null;
};

export type InvoiceVersion = {
  id: string;
  invoice_id: string;
  version: number;
  amount_snapshot: number;
  currency_snapshot: string;
  due_date_snapshot: string | null;
  line_items_snapshot: unknown;
  change_note: string | null;
  rollback_of_version: number | null;
  created_at: string | null;
};

export type LoggedAmendment = {
  id: string;
  version: number;
  amendment_note: string | null;
  created_at: string | null;
};

export type InvoiceReceipt = {
  id: string;
  invoice_id: string;
  invoice_number: string | null;
  version: number;
  amount_snapshot: number;
  currency_snapshot: string;
  due_date_snapshot: string | null;
  approver_name: string;
  approver_email: string;
  approver_note: string | null;
  status: ApprovalStatus;
  receipt_expires_at: string | null;
  submitted_at: string | null;
  verified_at: string | null;
  sender_name: string | null;
  client_name: string | null;
};

export type SubmittedApproval = {
  id: string;
  version: number;
  status: ApprovalStatus;
  receipt_token: string;
  receipt_expires_at: string | null;
  submitted_at: string | null;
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

function asObject(value: unknown): Record<string, unknown> | null {
  let source: unknown = value;
  if (typeof source === "string") {
    try {
      source = JSON.parse(source);
    } catch {
      return null;
    }
  }
  if (Array.isArray(source)) source = source[0];
  if (!source || typeof source !== "object") return null;
  return source as Record<string, unknown>;
}

function asApprovalState(value: unknown): ApprovalState {
  if (
    value === "pending_verification" ||
    value === "approved" ||
    value === "needs_reapproval"
  ) {
    return value;
  }
  return "none";
}

function asApprovalStatus(value: unknown): ApprovalStatus | null {
  if (
    value === "pending_verification" ||
    value === "verified" ||
    value === "superseded" ||
    value === "revoked"
  ) {
    return value;
  }
  return null;
}

export function normalizePublicInvoice(data: unknown): PublicInvoice | null {
  const parsed = asObject(data);
  if (!parsed) return null;
  const nested =
    parsed.invoice && typeof parsed.invoice === "object"
      ? (parsed.invoice as Record<string, unknown>)
      : parsed;
  const row = { ...parsed, ...nested };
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
    current_version: asNumber(row.current_version) ?? 1,
    approval_state: asApprovalState(row.approval_state),
    billing_contact_email: asText(row.billing_contact_email),
    receipt_token: asText(row.receipt_token),
    receipt_expires_at: asText(row.receipt_expires_at),
    latest_approver_name: asText(row.latest_approver_name),
    latest_approver_email: asText(row.latest_approver_email),
    latest_approval_status: asApprovalStatus(row.latest_approval_status),
    latest_submitted_at: asText(row.latest_submitted_at),
    latest_approval_note: asText(row.latest_approval_note),
    disapproval_note: asText(row.disapproval_note),
    disapproval_at: asText(row.disapproval_at),
    amendment_note: asText(row.amendment_note),
    rollback_of_version: asNumber(row.rollback_of_version),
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

export async function submitInvoiceApproval(
  token: string,
  input: { name: string; email: string; note?: string | null },
): Promise<SubmittedApproval> {
  const note = input.note?.trim() ?? "";
  const { data, error } = await supabase.rpc("submit_invoice_approval", {
    p_token: token,
    p_approver_name: input.name,
    p_approver_email: input.email,
    p_approver_note: note.length > 0 ? note : null,
  });
  if (error) throw error;
  const row = asObject(data);
  const receiptToken = asText(row?.receipt_token);
  if (!row || !receiptToken) throw new Error("Could not create receipt link");
  return {
    id: asText(row.id) ?? "",
    version: asNumber(row.version) ?? 1,
    status: asApprovalStatus(row.status) ?? "pending_verification",
    receipt_token: receiptToken,
    receipt_expires_at: asText(row.receipt_expires_at),
    submitted_at: asText(row.submitted_at),
  };
}

const APPROVAL_COLUMNS =
  "id,invoice_id,version,amount_snapshot,currency_snapshot,due_date_snapshot,approver_name,approver_email,approver_note,status,decision_note,decided_at,receipt_token,receipt_expires_at,submitted_at,verified_at";

export async function listInvoiceApprovals(
  invoiceId: string,
): Promise<InvoiceApproval[]> {
  const { data, error } = await supabase
    .from("invoice_approvals")
    .select(APPROVAL_COLUMNS)
    .eq("invoice_id", invoiceId)
    .order("version", { ascending: false })
    .order("submitted_at", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    id: asText(row.id) ?? "",
    invoice_id: asText(row.invoice_id) ?? "",
    version: asNumber(row.version) ?? 1,
    amount_snapshot: asNumber(row.amount_snapshot) ?? 0,
    currency_snapshot: asText(row.currency_snapshot) ?? "USD",
    due_date_snapshot: asText(row.due_date_snapshot),
    approver_name: asText(row.approver_name) ?? "",
    approver_email: asText(row.approver_email) ?? "",
    approver_note: asText(row.approver_note),
    status: asApprovalStatus(row.status) ?? "pending_verification",
    decision_note: asText(row.decision_note),
    decided_at: asText(row.decided_at),
    receipt_token: asText(row.receipt_token),
    receipt_expires_at: asText(row.receipt_expires_at),
    submitted_at: asText(row.submitted_at),
    verified_at: asText(row.verified_at),
  }));
}

export async function verifyInvoiceApproval(
  approvalId: string,
): Promise<number | null> {
  const { data, error } = await supabase.rpc("verify_invoice_approval", {
    p_approval_id: approvalId,
  });
  if (error) throw error;
  return asNumber(asObject(data)?.version);
}

export async function revokeInvoiceApproval(
  approvalId: string,
  decisionNote?: string | null,
): Promise<number | null> {
  const note = decisionNote?.trim() ?? "";
  const { data, error } = await supabase.rpc("revoke_invoice_approval", {
    p_approval_id: approvalId,
    p_decision_note: note.length > 0 ? note : null,
  });
  if (error) throw error;
  return asNumber(asObject(data)?.version);
}

export async function recordManualInvoiceApproval(
  invoiceId: string,
  input: { name: string; email: string; note?: string | null },
): Promise<number | null> {
  const note = input.note?.trim() ?? "";
  const { data, error } = await supabase.rpc("record_manual_invoice_approval", {
    p_invoice_id: invoiceId,
    p_approver_name: input.name,
    p_approver_email: input.email,
    p_approver_note: note.length > 0 ? note : null,
  });
  if (error) throw error;
  return asNumber(asObject(data)?.version);
}

export async function listInvoiceAmendments(
  invoiceId: string,
): Promise<InvoiceAmendment[]> {
  const { data, error } = await supabase
    .from("invoice_amendments")
    .select("id,invoice_id,version,amendment_note,created_at")
    .eq("invoice_id", invoiceId)
    .order("version", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    id: asText(row.id) ?? "",
    invoice_id: asText(row.invoice_id) ?? "",
    version: asNumber(row.version) ?? 1,
    amendment_note: asText(row.amendment_note),
    created_at: asText(row.created_at),
  }));
}

export async function logInvoiceAmendment(
  invoiceId: string,
  amendmentNote?: string | null,
): Promise<LoggedAmendment> {
  const note = amendmentNote?.trim() ?? "";
  const { data, error } = await supabase.rpc("log_invoice_amendment", {
    p_invoice_id: invoiceId,
    p_amendment_note: note.length > 0 ? note : null,
  });
  if (error) throw error;
  const row = asObject(data);
  return {
    id: asText(row?.id) ?? "",
    version: asNumber(row?.version) ?? 1,
    amendment_note: asText(row?.amendment_note),
    created_at: asText(row?.created_at),
  };
}

export async function listInvoiceVersions(
  invoiceId: string,
): Promise<InvoiceVersion[]> {
  const { data, error } = await supabase
    .from("invoice_versions")
    .select(
      "id,invoice_id,version,amount_snapshot,currency_snapshot,due_date_snapshot,line_items_snapshot,change_note,rollback_of_version,created_at",
    )
    .eq("invoice_id", invoiceId)
    .order("version", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    id: asText(row.id) ?? "",
    invoice_id: asText(row.invoice_id) ?? "",
    version: asNumber(row.version) ?? 1,
    amount_snapshot: asNumber(row.amount_snapshot) ?? 0,
    currency_snapshot: asText(row.currency_snapshot) ?? "USD",
    due_date_snapshot: asText(row.due_date_snapshot),
    line_items_snapshot: row.line_items_snapshot ?? null,
    change_note: asText(row.change_note),
    rollback_of_version: asNumber(row.rollback_of_version),
    created_at: asText(row.created_at),
  }));
}

export async function rollbackInvoiceVersion(
  invoiceId: string,
  targetVersion: number,
  note?: string | null,
): Promise<number | null> {
  const trimmed = note?.trim() ?? "";
  const { data, error } = await supabase.rpc("rollback_invoice_version", {
    p_invoice_id: invoiceId,
    p_target_version: targetVersion,
    p_note: trimmed.length > 0 ? trimmed : null,
  });
  if (error) throw error;
  return asNumber(asObject(data)?.version);
}

export async function fetchInvoiceReceipt(
  receiptToken: string,
): Promise<InvoiceReceipt | null> {
  const { data, error } = await supabase.rpc("get_invoice_receipt", {
    p_receipt_token: receiptToken,
  });
  if (error) throw error;
  const row = asObject(data);
  if (!row) return null;
  return {
    id: asText(row.id) ?? "",
    invoice_id: asText(row.invoice_id) ?? "",
    invoice_number: asText(row.invoice_number),
    version: asNumber(row.version) ?? 1,
    amount_snapshot: asNumber(row.amount_snapshot) ?? 0,
    currency_snapshot: asText(row.currency_snapshot) ?? "USD",
    due_date_snapshot: asText(row.due_date_snapshot),
    approver_name: asText(row.approver_name) ?? "",
    approver_email: asText(row.approver_email) ?? "",
    approver_note: asText(row.approver_note),
    status: asApprovalStatus(row.status) ?? "pending_verification",
    receipt_expires_at: asText(row.receipt_expires_at),
    submitted_at: asText(row.submitted_at),
    verified_at: asText(row.verified_at),
    sender_name: asText(row.sender_name),
    client_name: asText(row.client_name),
  };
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

