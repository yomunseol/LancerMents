-- LancerMents — custom important calendar events.
-- Run once in the Supabase SQL editor. Safe to re-run.

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null,
  event_date date not null,
  start_time text,
  category text not null default 'important',
  client_id uuid references public.clients (id) on delete set null,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists calendar_events_workspace_date_idx
  on public.calendar_events (workspace_id, event_date);

alter table public.calendar_events enable row level security;

drop policy if exists "calendar_events_workspace_owner_all" on public.calendar_events;
create policy "calendar_events_workspace_owner_all" on public.calendar_events
  for all to authenticated
  using (
    exists (select 1 from public.workspaces w
            where w.id = calendar_events.workspace_id and w.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.workspaces w
            where w.id = calendar_events.workspace_id and w.owner_id = auth.uid())
  );
