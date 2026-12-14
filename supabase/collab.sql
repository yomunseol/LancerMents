-- LancerMents — B2B Collab: 1-on-1 threads, messages, saved collaborators.
-- Matches the live Supabase schema (collab_threads, collab_messages,
-- saved_collaborators, profiles.available_for_chat / collab_code,
-- find_collab_user). Safe to re-run.

create table if not exists public.collab_threads (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references auth.users (id) on delete cascade,
  user_b uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  unique (user_a, user_b),
  check (user_a < user_b)
);

create table if not exists public.collab_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.collab_threads (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create table if not exists public.saved_collaborators (
  user_id uuid not null references auth.users (id) on delete cascade,
  target_user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, target_user_id)
);

create index if not exists collab_messages_thread_idx
  on public.collab_messages (thread_id, created_at);

create index if not exists saved_collaborators_user_idx
  on public.saved_collaborators (user_id);

alter table public.profiles
  add column if not exists available_for_chat boolean not null default false;

alter table public.profiles
  add column if not exists collab_code text;

update public.profiles
set collab_code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
where collab_code is null;

create unique index if not exists profiles_collab_code_idx
  on public.profiles (upper(collab_code));

-- RLS -----------------------------------------------------------------------

alter table public.collab_threads enable row level security;
alter table public.collab_messages enable row level security;
alter table public.saved_collaborators enable row level security;

drop policy if exists "profiles_collab_directory_select" on public.profiles;
create policy "profiles_collab_directory_select" on public.profiles
  for select to authenticated
  using (available_for_chat = true);

drop policy if exists "collab_threads_participant_all" on public.collab_threads;
create policy "collab_threads_participant_all" on public.collab_threads
  for all to authenticated
  using (auth.uid() in (user_a, user_b))
  with check (auth.uid() in (user_a, user_b));

drop policy if exists "collab_messages_participant_select" on public.collab_messages;
create policy "collab_messages_participant_select" on public.collab_messages
  for select to authenticated
  using (
    exists (
      select 1 from public.collab_threads t
      where t.id = collab_messages.thread_id
        and auth.uid() in (t.user_a, t.user_b)
    )
  );

drop policy if exists "collab_messages_participant_insert" on public.collab_messages;
create policy "collab_messages_participant_insert" on public.collab_messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.collab_threads t
      where t.id = collab_messages.thread_id
        and auth.uid() in (t.user_a, t.user_b)
    )
  );

drop policy if exists "collab_messages_participant_update" on public.collab_messages;
create policy "collab_messages_participant_update" on public.collab_messages
  for update to authenticated
  using (
    exists (
      select 1 from public.collab_threads t
      where t.id = collab_messages.thread_id
        and auth.uid() in (t.user_a, t.user_b)
    )
  );

drop policy if exists "saved_collaborators_owner_all" on public.saved_collaborators;
create policy "saved_collaborators_owner_all" on public.saved_collaborators
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Lookup by email or collab code ---------------------------------------------

create or replace function public.find_collab_user(lookup_value text)
returns table (
  id uuid,
  display_name text,
  business_type text,
  email text,
  collab_code text
)
language sql
security definer
set search_path = public
stable
as $$
  select p.id, p.display_name, p.business_type, p.email, p.collab_code
  from public.profiles p
  where lower(p.email) = lower(trim(lookup_value))
     or upper(p.collab_code) = upper(trim(lookup_value))
  limit 1;
$$;

grant execute on function public.find_collab_user(text) to authenticated;

-- Realtime for live chat -----------------------------------------------------

do $$
begin
  alter publication supabase_realtime add table public.collab_messages;
exception
  when duplicate_object then null;
end $$;
