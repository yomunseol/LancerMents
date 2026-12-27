-- Per-side mute flags for collab threads and guest rooms (used by email handoff).

ALTER TABLE public.collab_threads
  ADD COLUMN IF NOT EXISTS user_a_muted boolean NOT NULL DEFAULT false;

ALTER TABLE public.collab_threads
  ADD COLUMN IF NOT EXISTS user_b_muted boolean NOT NULL DEFAULT false;

ALTER TABLE public.guest_chat_rooms
  ADD COLUMN IF NOT EXISTS owner_muted boolean NOT NULL DEFAULT false;

NOTIFY pgrst, 'reload schema';
