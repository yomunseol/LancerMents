import { supabase } from "@/lib/supabase";
import { invoiceNumber } from "@/lib/format";
import { createNote } from "@/lib/notes";

export type CollabMe = {
  id: string;
  display_name: string | null;
  business_type: string | null;
  available_for_chat: boolean;
  collab_code: string | null;
};

export type CollabDirectoryProfile = {
  id: string;
  display_name: string | null;
  business_type: string | null;
  available_for_chat: boolean;
  collab_code: string | null;
};

export type CollabPartner = {
  id: string;
  display_name: string | null;
  business_type: string | null;
};

export type CollabLookupUser = CollabPartner & {
  email: string | null;
  collab_code: string | null;
};

export type CollabThreadRow = {
  id: string;
  user_a: string;
  user_b: string;
  created_at: string;
  last_message_at: string | null;
  last_message_text: string | null;
  user_a_last_read_at: string | null;
  user_b_last_read_at: string | null;
};

export type InvoiceAttachment = {
  type: "invoice";
  id: string;
  number: string | null;
  amount: number | null;
  status: string | null;
  line_items: unknown;
  issue_date: string | null;
  due_date: string | null;
  notes: string | null;
  sender_name?: string | null;
};

export type TaskAttachment = {
  type: "task";
  id: string;
  title: string;
  due_date: string | null;
  completed: boolean;
};

export type OfferAttachment = {
  type: "offer";
  id: string;
  title: string;
  category: string | null;
  rate: number | null;
  status: string | null;
  context: string | null;
};

export type NoteAttachment = {
  type: "note";
  id: string;
  title: string;
  content: string;
};

export type InvoiceLinkAttachment = {
  type: "invoice_link";
  token: string;
  number: string | null;
  amount: number | null;
  status?: string | null;
  line_items?: unknown;
  issue_date?: string | null;
  due_date?: string | null;
  notes?: string | null;
  sender_name?: string | null;
};

export type CollabAttachment =
  | InvoiceAttachment
  | TaskAttachment
  | OfferAttachment
  | NoteAttachment
  | InvoiceLinkAttachment;

export type CollabMessage = {
  id: string;
  thread_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
  attachment: CollabAttachment | null;
};

function asTextOrNull(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (value === null || value === undefined) return null;
  return String(value);
}

export function normalizeCollabAttachment(value: unknown): CollabAttachment | null {
  let raw: unknown = value;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const id =
    typeof row.id === "string" ? row.id : row.id != null ? String(row.id) : "";
  if (!id) return null;

  if (row.type === "invoice") {
    return {
      type: "invoice",
      id,
      number: asTextOrNull(row.number),
      amount: toNumberOrNull(row.amount),
      status: asTextOrNull(row.status),
      line_items: row.line_items ?? null,
      issue_date: asTextOrNull(row.issue_date),
      due_date: asTextOrNull(row.due_date),
      notes: asTextOrNull(row.notes),
      sender_name: asTextOrNull(row.sender_name),
    };
  }
  if (row.type === "task") {
    return {
      type: "task",
      id,
      title: typeof row.title === "string" ? row.title : "",
      due_date: asTextOrNull(row.due_date),
      completed: Boolean(row.completed),
    };
  }
  if (row.type === "offer") {
    return {
      type: "offer",
      id,
      title: typeof row.title === "string" ? row.title : "",
      category: asTextOrNull(row.category),
      rate: toNumberOrNull(row.rate),
      status: asTextOrNull(row.status),
      context: asTextOrNull(row.context),
    };
  }
  if (row.type === "note") {
    return {
      type: "note",
      id,
      title: typeof row.title === "string" ? row.title : "",
      content: typeof row.content === "string" ? row.content : "",
    };
  }
  if (row.type === "invoice_link") {
    const token = typeof row.token === "string" ? row.token : "";
    if (!token) return null;
    return {
      type: "invoice_link",
      token,
      number: asTextOrNull(row.number),
      amount: toNumberOrNull(row.amount),
      status: asTextOrNull(row.status),
      line_items: row.line_items ?? null,
      issue_date: asTextOrNull(row.issue_date),
      due_date: asTextOrNull(row.due_date),
      notes: asTextOrNull(row.notes),
      sender_name: asTextOrNull(row.sender_name),
    };
  }
  return null;
}

export type CollabThread = {
  id: string;
  partner: CollabPartner | null;
  lastMessage: CollabMessage | null;
  lastMessageText: string | null;
  lastActivity: string;
  unread: boolean;
};

export const ROLE_KEYS: Record<string, string> = {
  "content-creator": "role_content_creator",
  "freelance-artist": "role_freelance_artist",
  "sole-entrepreneur": "role_sole_entrepreneur",
  "team-company": "role_team_company",
};

export function roleKey(businessType: string | null | undefined): string | null {
  if (!businessType) return null;
  return ROLE_KEYS[businessType.trim().toLowerCase()] ?? null;
}

export function initialsOf(name: string | null | undefined): string {
  return (
    (name ?? "")
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?"
  );
}

export function pairKey(
  me: string,
  other: string,
): { user_a: string; user_b: string } {
  return me < other ? { user_a: me, user_b: other } : { user_a: other, user_b: me };
}

export async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error("Not signed in");
  return data.user.id;
}

export async function loadMyCollabProfile(meId: string): Promise<CollabMe> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id,display_name,business_type,available_for_chat,collab_code")
    .eq("id", meId)
    .maybeSingle();
  if (error) throw error;
  const row = (data ?? {}) as Partial<CollabMe>;
  return {
    id: meId,
    display_name: row.display_name ?? null,
    business_type: row.business_type ?? null,
    available_for_chat: Boolean(row.available_for_chat),
    collab_code: row.collab_code ?? null,
  };
}

function generateCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

export async function ensureCollabCode(me: CollabMe): Promise<string> {
  if (me.collab_code) return me.collab_code;
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = generateCode();
    const { data, error } = await supabase
      .from("profiles")
      .update({ collab_code: code })
      .eq("id", me.id)
      .select("collab_code")
      .single();
    if (!error && data && typeof data.collab_code === "string") {
      return data.collab_code;
    }
  }
  throw new Error("Could not generate a collab code");
}

export async function setAvailableForChat(
  meId: string,
  value: boolean,
): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update({ available_for_chat: value })
    .eq("id", meId);
  if (error) throw error;

  const { data, error: readError } = await supabase
    .from("profiles")
    .select("available_for_chat")
    .eq("id", meId)
    .maybeSingle();
  if (readError) throw readError;
  if (!data || Boolean(data.available_for_chat) !== value) {
    throw new Error("available_for_chat was not saved");
  }
}

function normalizeLookupRow(raw: unknown): CollabLookupUser | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const id =
    typeof row.id === "string"
      ? row.id
      : typeof row.user_id === "string"
        ? row.user_id
        : null;
  if (!id) return null;
  return {
    id,
    display_name:
      typeof row.display_name === "string"
        ? row.display_name
        : typeof row.name === "string"
          ? row.name
          : null,
    business_type:
      typeof row.business_type === "string" ? row.business_type : null,
    email: typeof row.email === "string" ? row.email : null,
    collab_code:
      typeof row.collab_code === "string"
        ? row.collab_code
        : typeof row.code === "string"
          ? row.code
          : null,
  };
}

export async function findCollabUser(
  lookupValue: string,
): Promise<CollabLookupUser | null> {
  const value = lookupValue.trim();
  if (!value) return null;
  const { data, error } = await supabase.rpc("find_collab_user", {
    lookup_value: value,
  });
  if (error) throw error;
  const rows = Array.isArray(data) ? data : data ? [data] : [];
  for (const row of rows) {
    const normalized = normalizeLookupRow(row);
    if (normalized) return normalized;
  }
  return null;
}

export async function ensureCollabThread(
  meId: string,
  otherId: string,
): Promise<string> {
  const { user_a, user_b } = pairKey(meId, otherId);

  const existing = await supabase
    .from("collab_threads")
    .select("id")
    .eq("user_a", user_a)
    .eq("user_b", user_b)
    .maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data && typeof existing.data.id === "string") {
    return existing.data.id;
  }

  const inserted = await supabase
    .from("collab_threads")
    .insert({ user_a, user_b })
    .select("id")
    .single();
  if (inserted.error) {
    if (inserted.error.code === "23505") {
      const again = await supabase
        .from("collab_threads")
        .select("id")
        .eq("user_a", user_a)
        .eq("user_b", user_b)
        .maybeSingle();
      if (again.error) throw again.error;
      if (again.data && typeof again.data.id === "string") return again.data.id;
    }
    throw inserted.error;
  }
  return inserted.data.id as string;
}

export async function loadCollabThreadMeta(
  threadId: string,
  meId: string,
): Promise<{ id: string; partner: CollabPartner | null } | null> {
  const { data, error } = await supabase
    .from("collab_threads")
    .select("id,user_a,user_b")
    .eq("id", threadId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as { id: string; user_a: string; user_b: string };
  const partnerId = row.user_a === meId ? row.user_b : row.user_a;
  const { data: partnerData, error: partnerError } = await supabase
    .from("profiles")
    .select("id,display_name,business_type")
    .eq("id", partnerId)
    .maybeSingle();
  if (partnerError) throw partnerError;
  const partner = partnerData as CollabPartner | null;
  return {
    id: row.id,
    partner: partner
      ? {
          id: partner.id,
          display_name: partner.display_name ?? null,
          business_type: partner.business_type ?? null,
        }
      : { id: partnerId, display_name: null, business_type: null },
  };
}

export async function loadCollabThreads(meId: string): Promise<CollabThread[]> {
  const { data: threadData, error: threadError } = await supabase
    .from("collab_threads")
    .select(
      "id,user_a,user_b,created_at,last_message_at,last_message_text,user_a_last_read_at,user_b_last_read_at",
    )
    .or(`user_a.eq.${meId},user_b.eq.${meId}`)
    .order("last_message_at", { ascending: false });
  if (threadError) throw threadError;
  const threads = (threadData ?? []) as CollabThreadRow[];
  if (threads.length === 0) return [];

  const partnerIds = Array.from(
    new Set(threads.map((thread) => (thread.user_a === meId ? thread.user_b : thread.user_a))),
  );
  const partnerResult = await supabase
    .from("profiles")
    .select("id,display_name,business_type")
    .in("id", partnerIds);
  if (partnerResult.error) throw partnerResult.error;
  const partners = new Map<string, CollabPartner>();
  for (const partner of (partnerResult.data ?? []) as CollabPartner[]) {
    partners.set(partner.id, partner);
  }

  const messageResult = await supabase
    .from("collab_messages")
    .select("id,thread_id,sender_id,body,created_at,read_at,attachment")
    .in("thread_id", threads.map((thread) => thread.id))
    .order("created_at", { ascending: false });
  if (messageResult.error) throw messageResult.error;
  const lastByThread = new Map<string, CollabMessage>();
  for (const raw of (messageResult.data ?? []) as CollabMessage[]) {
    if (!lastByThread.has(raw.thread_id)) {
      lastByThread.set(raw.thread_id, {
        ...raw,
        body: raw.body ?? "",
        attachment: normalizeCollabAttachment(raw.attachment),
      });
    }
  }

  return threads.map((thread) => {
    const partnerId = thread.user_a === meId ? thread.user_b : thread.user_a;
    const message = lastByThread.get(thread.id) ?? null;
    const lastActivity =
      message?.created_at ?? thread.last_message_at ?? thread.created_at;
    const myLastRead =
      thread.user_a === meId
        ? thread.user_a_last_read_at
        : thread.user_b_last_read_at;
    const lastActivityMs = new Date(lastActivity).getTime();
    const lastReadMs = myLastRead ? new Date(myLastRead).getTime() : 0;
    const unread =
      message !== null &&
      message.sender_id !== meId &&
      Number.isFinite(lastActivityMs) &&
      lastActivityMs > lastReadMs;
    return {
      id: thread.id,
      partner: partners.get(partnerId) ?? {
        id: partnerId,
        display_name: null,
        business_type: null,
      },
      lastMessage: message,
      lastMessageText: thread.last_message_text ?? null,
      lastActivity,
      unread,
    };
  });
}

export async function loadCollabMessages(
  threadId: string,
): Promise<CollabMessage[]> {
  const { data, error } = await supabase
    .from("collab_messages")
    .select("id,thread_id,sender_id,body,created_at,read_at,attachment")
    .eq("thread_id", threadId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return ((data ?? []) as CollabMessage[]).map((message) => ({
    ...message,
    body: message.body ?? "",
    attachment: normalizeCollabAttachment(message.attachment),
  }));
}

export async function sendCollabMessage(
  threadId: string,
  senderId: string,
  body: string,
  attachment: CollabAttachment | null = null,
  summary: string | null = null,
): Promise<CollabMessage> {
  const trimmed = body.trim();
  if (!trimmed && !attachment) throw new Error("Empty message");
  const payload = {
    thread_id: threadId,
    sender_id: senderId,
    body: trimmed,
    attachment: attachment ?? null,
  };
  const { data, error } = await supabase
    .from("collab_messages")
    .insert(payload)
    .select("id,thread_id,sender_id,body,created_at,read_at,attachment")
    .single();
  if (error) {
    console.error("[collab] sendCollabMessage failed", { error, payload });
    const detail = [error.message, error.details, error.hint, error.code ? `(${error.code})` : ""]
      .filter(Boolean)
      .join(" ");
    throw new Error(detail || error.message || "Could not send message");
  }
  const row = data as CollabMessage;
  const message: CollabMessage = {
    ...row,
    body: row.body ?? trimmed,
    attachment:
      normalizeCollabAttachment(row.attachment) ??
      normalizeCollabAttachment(attachment),
  };
  const preview = trimmed || summary || null;
  try {
    const { error: threadError } = await supabase
      .from("collab_threads")
      .update({ last_message_at: message.created_at, last_message_text: preview })
      .eq("id", threadId);
    if (threadError) {
      console.error("[collab] last_message_text update failed", threadError);
    }
  } catch (threadError) {
    console.error("[collab] last_message_text update threw", threadError);
  }
  return message;
}

export async function markCollabThreadRead(
  threadId: string,
  meId: string,
): Promise<void> {
  const now = new Date().toISOString();
  const { data: threadRow, error: threadReadError } = await supabase
    .from("collab_threads")
    .select("user_a,user_b")
    .eq("id", threadId)
    .maybeSingle();
  if (threadReadError) throw threadReadError;
  if (threadRow) {
    const row = threadRow as { user_a: string; user_b: string };
    const column =
      row.user_a === meId ? "user_a_last_read_at" : "user_b_last_read_at";
    const { error: threadError } = await supabase
      .from("collab_threads")
      .update({ [column]: now })
      .eq("id", threadId);
    if (threadError) throw threadError;
  }
  const { error } = await supabase
    .from("collab_messages")
    .update({ read_at: now })
    .eq("thread_id", threadId)
    .neq("sender_id", meId)
    .is("read_at", null);
  if (error) throw error;
}

export async function countUnreadCollabMessages(
  meId: string,
): Promise<number> {
  const { count, error } = await supabase
    .from("collab_messages")
    .select("id", { count: "exact", head: true })
    .is("read_at", null)
    .neq("sender_id", meId);
  if (error) throw error;
  return count ?? 0;
}

export async function countUnreadCollabByThread(
  meId: string,
): Promise<Record<string, number>> {
  const threads = await loadCollabThreads(meId);
  const map: Record<string, number> = {};
  for (const thread of threads) {
    if (thread.unread) map[thread.id] = 1;
  }
  return map;
}

export async function loadCollabDirectory(
  meId: string,
): Promise<CollabDirectoryProfile[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id,display_name,business_type,available_for_chat,collab_code")
    .eq("available_for_chat", true)
    .neq("id", meId)
    .order("display_name", { ascending: true });
  if (error) throw error;
  return ((data ?? []) as CollabDirectoryProfile[]).map((profile) => ({
    id: profile.id,
    display_name: profile.display_name ?? null,
    business_type: profile.business_type ?? null,
    available_for_chat: Boolean(profile.available_for_chat),
    collab_code: profile.collab_code ?? null,
  }));
}

export async function loadSavedCollaborators(meId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("saved_collaborators")
    .select("target_user_id")
    .eq("user_id", meId);
  if (error) throw error;
  return ((data ?? []) as { target_user_id: string }[]).map(
    (row) => row.target_user_id,
  );
}

export async function saveCollaborator(
  meId: string,
  targetId: string,
): Promise<void> {
  const { error } = await supabase
    .from("saved_collaborators")
    .insert({ user_id: meId, target_user_id: targetId });
  if (error && error.code !== "23505") throw error;
}

export async function unsaveCollaborator(
  meId: string,
  targetId: string,
): Promise<void> {
  const { error } = await supabase
    .from("saved_collaborators")
    .delete()
    .eq("user_id", meId)
    .eq("target_user_id", targetId);
  if (error) throw error;
}

export type ContactNicknameMap = Record<string, string>;

export async function loadContactNicknames(
  userId: string,
): Promise<ContactNicknameMap> {
  const { data, error } = await supabase
    .from("contact_nicknames")
    .select("target_user_id,nickname")
    .eq("user_id", userId);
  if (error) throw error;
  const map: ContactNicknameMap = {};
  for (const row of (data ?? []) as {
    target_user_id: string;
    nickname: string;
  }[]) {
    if (row.target_user_id && typeof row.nickname === "string" && row.nickname.trim()) {
      map[row.target_user_id] = row.nickname.trim();
    }
  }
  return map;
}

export async function saveContactNickname(
  userId: string,
  targetUserId: string,
  nickname: string,
): Promise<void> {
  const trimmed = nickname.trim();
  if (!trimmed) throw new Error("Nickname is required");
  const { error } = await supabase
    .from("contact_nicknames")
    .upsert(
      {
        user_id: userId,
        target_user_id: targetUserId,
        nickname: trimmed,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,target_user_id" },
    );
  if (error) throw error;
}

export async function resetContactNickname(
  userId: string,
  targetUserId: string,
): Promise<void> {
  const { error } = await supabase
    .from("contact_nicknames")
    .delete()
    .eq("user_id", userId)
    .eq("target_user_id", targetUserId);
  if (error) throw error;
}

async function findPartnerClient(
  workspaceId: string,
  partnerId: string,
): Promise<{ id: string } | null> {
  const { data, error } = await supabase
    .from("clients")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("linked_profile_id", partnerId)
    .maybeSingle();
  if (error) throw error;
  return (data as { id: string } | null) ?? null;
}

// Upsert the saved collaborator as a Partner record in public.clients.
export async function syncPartnerClient(
  workspaceId: string,
  meId: string,
  partner: { id: string; display_name: string | null; email?: string | null },
): Promise<void> {
  const name =
    (partner.display_name ?? "").trim() ||
    (partner.email ?? "").trim() ||
    partner.id.slice(0, 8);

  const existing = await findPartnerClient(workspaceId, partner.id);
  if (existing) {
    const { error } = await supabase
      .from("clients")
      .update({ name, relationship_type: "partner" })
      .eq("id", existing.id);
    if (error) throw error;
    return;
  }

  const { error: insertError } = await supabase.from("clients").insert({
    workspace_id: workspaceId,
    name,
    email: partner.email ?? null,
    linked_profile_id: partner.id,
    relationship_type: "partner",
    status: "active",
    created_by: meId,
  });

  if (insertError) {
    if (insertError.code === "23505") {
      const again = await findPartnerClient(workspaceId, partner.id);
      if (again) {
        const { error } = await supabase
          .from("clients")
          .update({ name, relationship_type: "partner" })
          .eq("id", again.id);
        if (error) throw error;
        return;
      }
    }
    throw insertError;
  }
}

// Leaving the Partners view must never delete a client that has attached data.
export async function unsyncPartnerClient(
  workspaceId: string,
  partnerId: string,
): Promise<void> {
  const existing = await findPartnerClient(workspaceId, partnerId);
  if (!existing) return;

  const [notesResult, invoicesResult] = await Promise.all([
    supabase
      .from("notes")
      .select("id", { count: "exact", head: true })
      .eq("linked_client_id", existing.id),
    supabase
      .from("invoices")
      .select("id", { count: "exact", head: true })
      .eq("client_id", existing.id),
  ]);
  if (notesResult.error) throw notesResult.error;
  if (invoicesResult.error) throw invoicesResult.error;

  const hasHistory =
    (notesResult.count ?? 0) > 0 || (invoicesResult.count ?? 0) > 0;
  if (hasHistory) return;

  const { error } = await supabase
    .from("clients")
    .update({ relationship_type: null })
    .eq("id", existing.id);
  if (error) throw error;
}

// Phase 2 — chat attachments -------------------------------------------------

export type InvoiceLine = {
  label: string;
  qty: number;
  unit_price: number;
  amount: number;
};

export function parseInvoiceLines(value: unknown): InvoiceLine[] {
  let parsed: unknown = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  const lines: InvoiceLine[] = [];
  for (const entry of parsed) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as Record<string, unknown>;
    const label =
      typeof row.label === "string"
        ? row.label
        : typeof row.description === "string"
          ? row.description
          : "";
    const amountNum = Number(row.amount);
    const amountFallback = Number.isFinite(amountNum) ? amountNum : 0;
    const rawQty = row.qty;
    const rawUnit = row.unit_price ?? row.unitPrice ?? row.price;
    const hasQty =
      rawQty !== undefined &&
      rawQty !== null &&
      rawQty !== "" &&
      Number.isFinite(Number(rawQty)) &&
      Number(rawQty) > 0;
    const hasUnit =
      rawUnit !== undefined &&
      rawUnit !== null &&
      rawUnit !== "" &&
      Number.isFinite(Number(rawUnit));

    if (!hasQty || !hasUnit) {
      // Legacy line (amount only): default to 1 × amount.
      lines.push({
        label,
        qty: 1,
        unit_price: amountFallback,
        amount: amountFallback,
      });
    } else {
      const qty = Number(rawQty);
      const unit_price = Number(rawUnit);
      lines.push({
        label,
        qty,
        unit_price,
        amount: Math.round(qty * unit_price * 100) / 100,
      });
    }
  }
  return lines;
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

export type AttachableInvoice = InvoiceAttachment & {
  clientName: string | null;
  shareToken?: string | null;
};

export async function listAttachableInvoices(
  workspaceId: string,
): Promise<AttachableInvoice[]> {
  const [invoicesResult, clientsResult] = await Promise.all([
    supabase
      .from("invoices")
      .select("id,number,amount,status,line_items,issue_date,due_date,notes,client_id,share_token")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false })
      .limit(40),
    supabase
      .from("clients")
      .select("id,name")
      .eq("workspace_id", workspaceId),
  ]);
  if (invoicesResult.error) throw invoicesResult.error;
  const names: Record<string, string> = {};
  if (!clientsResult.error) {
    for (const client of (clientsResult.data ?? []) as { id: string; name: string }[]) {
      names[client.id] = client.name;
    }
  }
  return ((invoicesResult.data ?? []) as Record<string, unknown>[]).map((row) => ({
    type: "invoice",
    id: String(row.id),
    number:
      typeof row.number === "string" && row.number
        ? row.number
        : invoiceNumber(String(row.id)),
    amount: toNumberOrNull(row.amount),
    status: typeof row.status === "string" ? row.status : null,
    line_items: row.line_items ?? null,
    issue_date: typeof row.issue_date === "string" ? row.issue_date : null,
    due_date: typeof row.due_date === "string" ? row.due_date : null,
    notes: typeof row.notes === "string" ? row.notes : null,
    clientName:
      typeof row.client_id === "string" ? names[row.client_id] ?? null : null,
    shareToken: typeof row.share_token === "string" ? row.share_token : null,
  }));
}

export async function listAttachableTasks(
  workspaceId: string,
): Promise<TaskAttachment[]> {
  const { data, error } = await supabase
    .from("tasks")
    .select("id,title,due_date,is_completed")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .limit(40);
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    type: "task",
    id: String(row.id),
    title: String(row.title ?? ""),
    due_date: typeof row.due_date === "string" ? row.due_date : null,
    completed: Boolean(row.is_completed),
  }));
}

export async function listAttachableOffers(
  workspaceId: string,
): Promise<OfferAttachment[]> {
  const { data, error } = await supabase
    .from("organizer_items")
    .select("id,title,category,rate,status,notes")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .limit(40);
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    type: "offer",
    id: String(row.id),
    title: String(row.title ?? ""),
    category: typeof row.category === "string" ? row.category : null,
    rate: toNumberOrNull(row.rate),
    status: typeof row.status === "string" ? row.status : null,
    context: typeof row.notes === "string" ? row.notes : null,
  }));
}

export async function listAttachableNotes(
  workspaceId: string,
): Promise<NoteAttachment[]> {
  const { data, error } = await supabase
    .from("notes")
    .select("id,title,content")
    .eq("workspace_id", workspaceId)
    .order("updated_at", { ascending: false })
    .limit(40);
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    type: "note",
    id: String(row.id),
    title: String(row.title ?? ""),
    content: String(row.content ?? ""),
  }));
}


const NUMBER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateInvoiceNumber(): string {
  let suffix = "";
  for (let index = 0; index < 6; index += 1) {
    suffix += NUMBER_ALPHABET[Math.floor(Math.random() * NUMBER_ALPHABET.length)];
  }
  return `LM-${suffix}`;
}

export async function createDraftInvoiceFromOffer(
  workspaceId: string,
  title: string,
  rate: number | null,
): Promise<void> {
  const amount =
    rate !== null && Number.isFinite(Number(rate))
      ? Math.round(Number(rate) * 100) / 100
      : 0;
  const base = {
    workspace_id: workspaceId,
    client_id: null,
    status: "draft",
    amount,
    line_items: [{ label: title, qty: 1, unit_price: amount, amount }],
  };
  let lastError: unknown = new Error("Could not create draft invoice");
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { error } = await supabase
      .from("invoices")
      .insert({ ...base, number: generateInvoiceNumber() });
    if (!error) return;
    lastError = error;
    if ((error as { code?: string }).code !== "23505") break;
  }
  throw lastError;
}

export async function saveNoteFromAttachment(
  workspaceId: string,
  title: string,
  content: string,
): Promise<void> {
  await createNote(workspaceId, {
    title: title.trim().slice(0, 120),
    content,
  });
}
