import { supabase } from "@/lib/supabase";
import {
  normalizeCollabAttachment,
  type CollabAttachment,
} from "@/lib/collab";

export type GuestRoom = {
  id: string;
  workspace_id: string;
  owner_id: string | null;
  client_id: string | null;
  title: string;
  room_code: string;
  is_active: boolean;
  created_at: string;
  last_message_at: string | null;
  last_message_text: string | null;
  owner_last_read_at: string | null;
};

export type GuestMessage = {
  id: string;
  room_id: string | null;
  sender_name: string;
  sender_role: "owner" | "guest" | string;
  body: string;
  attachment: CollabAttachment | null;
  created_at: string;
};

const ROOM_COLUMNS =
  "id,workspace_id,owner_id,client_id,title,room_code,is_active,created_at,last_message_at,last_message_text,owner_last_read_at";
const MESSAGE_COLUMNS =
  "id,room_id,sender_name,sender_role,body,attachment,created_at";

function asText(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (value === null || value === undefined) return null;
  return String(value);
}

function normalizeMessage(raw: unknown, fallbackRoomId: string | null = null): GuestMessage | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const id = asText(row.id);
  if (!id) return null;
  const role = asText(row.sender_role) ?? (row.is_owner ? "owner" : "guest");
  return {
    id,
    room_id: asText(row.room_id) ?? fallbackRoomId,
    sender_name: asText(row.sender_name ?? row.guest_name) ?? "Guest",
    sender_role: role === "owner" || role === "guest" ? role : "guest",
    body: typeof row.body === "string" ? row.body : "",
    attachment: normalizeCollabAttachment(row.attachment),
    created_at: asText(row.created_at) ?? new Date().toISOString(),
  };
}

function normalizeRoom(raw: unknown): GuestRoom | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const code = asText(row.room_code ?? row.code);
  if (!code) return null;
  return {
    id: asText(row.id) ?? code,
    workspace_id: asText(row.workspace_id) ?? "",
    owner_id: asText(row.owner_id),
    client_id: asText(row.client_id),
    title: asText(row.title) ?? "",
    room_code: code,
    is_active: row.is_active === false ? false : Boolean(row.is_active ?? true),
    created_at: asText(row.created_at) ?? new Date().toISOString(),
    last_message_at: asText(row.last_message_at),
    last_message_text: asText(row.last_message_text),
    owner_last_read_at: asText(row.owner_last_read_at),
  };
}

export function generateGuestChatCode(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const digits = Array.from(bytes, (byte) => String(byte % 10)).join("");
  return `fc${digits}`;
}

export async function loadGuestRooms(workspaceId: string): Promise<GuestRoom[]> {
  const { data, error } = await supabase
    .from("guest_chat_rooms")
    .select(ROOM_COLUMNS)
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  const rooms = ((data ?? []) as unknown[])
    .map((row) => normalizeRoom(row))
    .filter((room): room is GuestRoom => room !== null);
  return rooms.sort((a, b) => {
    if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
    const aTime = a.last_message_at ?? a.created_at;
    const bTime = b.last_message_at ?? b.created_at;
    return bTime.localeCompare(aTime);
  });
}

export async function createGuestRoom(input: {
  workspaceId: string;
  ownerId: string;
  title: string;
  clientId?: string | null;
}): Promise<GuestRoom> {
  const title = input.title.trim();
  if (!title) throw new Error("Room title is required");
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const code = generateGuestChatCode();
    const { data, error } = await supabase
      .from("guest_chat_rooms")
      .insert({
        workspace_id: input.workspaceId,
        owner_id: input.ownerId,
        client_id: input.clientId || null,
        title,
        room_code: code,
        is_active: true,
      })
      .select(ROOM_COLUMNS)
      .single();
    if (!error && data) {
      const room = normalizeRoom(data);
      if (room) return room;
    }
    if (error && (error as { code?: string }).code !== "23505") throw error;
  }
  throw new Error("Could not create chat room");
}

export async function setGuestRoomActive(
  roomId: string,
  active: boolean,
): Promise<void> {
  const { error } = await supabase
    .from("guest_chat_rooms")
    .update({ is_active: active })
    .eq("id", roomId);
  if (error) throw error;
}

export async function deleteGuestRoom(roomId: string): Promise<void> {
  const { error } = await supabase
    .from("guest_chat_rooms")
    .delete()
    .eq("id", roomId);
  if (error) throw error;
}

export async function loadGuestMessages(
  roomId: string,
): Promise<GuestMessage[]> {
  const { data, error } = await supabase
    .from("guest_chat_messages")
    .select(MESSAGE_COLUMNS)
    .eq("room_id", roomId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return ((data ?? []) as unknown[])
    .map((row) => normalizeMessage(row, roomId))
    .filter((message): message is GuestMessage => message !== null);
}

export async function sendGuestRoomMessage(input: {
  roomId: string;
  senderName: string;
  body: string;
  attachment?: CollabAttachment | null;
  preview?: string | null;
}): Promise<GuestMessage> {
  const trimmed = input.body.trim();
  if (!trimmed && !input.attachment) throw new Error("Empty message");
  const { data, error } = await supabase
    .from("guest_chat_messages")
    .insert({
      room_id: input.roomId,
      sender_name: input.senderName || "Host",
      sender_role: "owner",
      body: trimmed,
      attachment: input.attachment ?? null,
    })
    .select(MESSAGE_COLUMNS)
    .single();
  if (error) {
    console.error("[guest-chat] send failed", error);
    throw error;
  }
  const message = normalizeMessage(data, input.roomId);
  if (!message) throw new Error("Could not read sent message");
  const preview = trimmed || input.preview || null;
  try {
    const { error: roomError } = await supabase
      .from("guest_chat_rooms")
      .update({
        last_message_at: message.created_at,
        last_message_text: preview,
        owner_last_read_at: message.created_at,
      })
      .eq("id", input.roomId);
    if (roomError) console.error("[guest-chat] room preview update failed", roomError);
  } catch (roomError) {
    console.error("[guest-chat] room preview update threw", roomError);
  }
  return message;
}

/** Mark a guest room as read by its host. */
export async function markGuestRoomRead(roomId: string): Promise<void> {
  const { error } = await supabase
    .from("guest_chat_rooms")
    .update({ owner_last_read_at: new Date().toISOString() })
    .eq("id", roomId);
  if (error) throw error;
}

/** Count active guest rooms with guest activity newer than the host's last read. */
export async function countUnreadGuestRooms(
  workspaceId: string,
): Promise<number> {
  if (!workspaceId) return 0;
  const { data, error } = await supabase
    .from("guest_chat_rooms")
    .select("id,last_message_at,owner_last_read_at,is_active")
    .eq("workspace_id", workspaceId)
    .eq("is_active", true);
  if (error) throw error;
  let count = 0;
  for (const row of (data ?? []) as {
    last_message_at: string | null;
    owner_last_read_at: string | null;
  }[]) {
    if (!row.last_message_at) continue;
    const lastMs = new Date(row.last_message_at).getTime();
    const readMs = row.owner_last_read_at
      ? new Date(row.owner_last_read_at).getTime()
      : 0;
    if (Number.isFinite(lastMs) && lastMs > readMs) count += 1;
  }
  return count;
}

export async function fetchPublicGuestRoom(
  code: string,
): Promise<{ room: GuestRoom; messages: GuestMessage[] } | null> {
  const { data, error } = await supabase.rpc("get_guest_chat_room", {
    p_code: code,
  });
  if (error) throw error;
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
  const roomSource =
    raw.room && typeof raw.room === "object"
      ? (raw.room as Record<string, unknown>)
      : raw;
  const room = normalizeRoom(roomSource) ?? normalizeRoom(raw);
  if (!room) return null;
  const messagesRaw =
    raw.messages ?? raw.guest_messages ?? raw.chat_messages ?? roomSource.messages;
  const messages = Array.isArray(messagesRaw)
    ? messagesRaw
        .map((row) => normalizeMessage(row, room.id))
        .filter((message): message is GuestMessage => message !== null)
    : [];
  return { room, messages };
}

export async function postPublicGuestMessage(input: {
  code: string;
  guestName: string;
  body: string;
}): Promise<void> {
  const { error } = await supabase.rpc("post_guest_chat_message", {
    p_code: input.code,
    p_guest_name: input.guestName.trim() || "Guest",
    p_body: input.body.trim(),
  });
  if (error) throw error;
}
