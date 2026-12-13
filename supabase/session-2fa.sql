-- LancerMents — Email-code 2FA preference (per user).
-- Run once in the Supabase SQL editor. Safe to re-run.

create table if not exists public.session_2fa (
  user_id uuid primary key references auth.users (id) on delete cascade,
  enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.session_2fa
  add column if not exists enabled boolean not null default false;

alter table public.session_2fa enable row level security;

drop policy if exists "session_2fa_owner_all" on public.session_2fa;
create policy "session_2fa_owner_all" on public.session_2fa
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
