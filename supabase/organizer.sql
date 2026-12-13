-- LancerMents — Organizer: reusable packages / deliverables / milestones.
-- Run once in the Supabase SQL editor. Safe to re-run.

create table if not exists public.organizer_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null,
  client_id uuid references public.clients (id) on delete set null,
  category text,
  rate numeric not null default 0,
  status text not null default 'planned',
  notes text,
  created_at timestamptz not null default now()
);

alter table public.organizer_items
  add column if not exists notes text;

create index if not exists organizer_items_workspace_idx
  on public.organizer_items (workspace_id, created_at desc);

alter table public.organizer_items enable row level security;

drop policy if exists "organizer_items_workspace_owner_all" on public.organizer_items;
create policy "organizer_items_workspace_owner_all" on public.organizer_items
  for all to authenticated
  using (
    exists (select 1 from public.workspaces w
            where w.id = organizer_items.workspace_id and w.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.workspaces w
            where w.id = organizer_items.workspace_id and w.owner_id = auth.uid())
  );
