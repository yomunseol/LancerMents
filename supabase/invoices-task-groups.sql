-- LancerMents schema reconciliation
-- Run once in the Supabase SQL editor. Safe to re-run (idempotent).
--
-- Matches exactly what the frontend queries:
--   invoices        number, line_items (+ LM-XXXXXX trigger)
--   task_groups     id, user_id, name, position, created_at
--   tasks           group_id
--   clients         created_by
--   notes           linked_client_id
--   session_ledger  session_id, user_id, device, browser, os, location, ip, last_active, revoked
--   session_2fa     user_id
--   docs_feedback   page, helpful, user_id
--
-- Workspace-scoped tables (tasks, clients, invoices, notes, deals) are gated
-- through public.workspaces.owner_id = auth.uid(); there is no workspace_members
-- table. task_groups is user-scoped (auth.uid() = user_id), matching useTaskGroups.

-- ===========================================================================
-- 1. invoices: number + line_items
-- ===========================================================================
alter table public.invoices add column if not exists number text;
alter table public.invoices
  add column if not exists line_items jsonb not null default '[]'::jsonb;

-- Give existing invoices a number derived from their id.
update public.invoices
set number = 'LM-' || upper(substr(md5(id::text), 1, 6))
where number is null;

create unique index if not exists invoices_workspace_number_key
  on public.invoices (workspace_id, number);

-- Every new invoice gets an LM-XXXXXX number unless the caller supplies one.
create or replace function public.assign_invoice_number()
returns trigger
language plpgsql
as $$
begin
  if new.number is null or new.number = '' then
    new.number := 'LM-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
  end if;
  return new;
end;
$$;

drop trigger if exists set_invoice_number on public.invoices;
create trigger set_invoice_number
  before insert on public.invoices
  for each row execute function public.assign_invoice_number();

-- ===========================================================================
-- 2. task_groups + tasks.group_id
-- ===========================================================================
create table if not exists public.task_groups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists task_groups_user_position_idx
  on public.task_groups (user_id, position);

-- Tasks reference their group; deleting a group unassigns its tasks.
alter table public.tasks
  add column if not exists group_id uuid references public.task_groups (id) on delete set null;

create index if not exists tasks_group_id_idx
  on public.tasks (group_id);

-- ===========================================================================
-- 3. clients.created_by + notes.linked_client_id
-- ===========================================================================
alter table public.clients
  add column if not exists created_by uuid references auth.users (id) on delete set null;

alter table public.notes
  add column if not exists linked_client_id uuid references public.clients (id) on delete set null;

create index if not exists notes_linked_client_id_idx
  on public.notes (linked_client_id);

-- ===========================================================================
-- 4. Session + docs tables (columns the app reads/writes)
-- ===========================================================================
alter table public.session_ledger
  add column if not exists session_id text,
  add column if not exists user_id uuid,
  add column if not exists device text,
  add column if not exists browser text,
  add column if not exists os text,
  add column if not exists location text,
  add column if not exists ip text,
  add column if not exists last_active timestamptz,
  add column if not exists revoked boolean not null default false;

-- trackSession() upserts with onConflict: "session_id".
create unique index if not exists session_ledger_session_id_key
  on public.session_ledger (session_id);

alter table public.session_2fa
  add column if not exists user_id uuid;

alter table public.docs_feedback
  add column if not exists page text,
  add column if not exists helpful boolean,
  add column if not exists user_id uuid;

-- ===========================================================================
-- 5. Row Level Security
-- ===========================================================================
-- Drop every existing policy on the tables below so this script is the single
-- source of truth (note: re-run only if no other policies were added manually).
do $$
declare pol record;
begin
  for pol in
    select schemaname, tablename, polname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'profiles', 'workspaces', 'tasks', 'task_groups', 'clients',
        'invoices', 'notes', 'deals', 'session_ledger', 'session_2fa',
        'docs_feedback'
      )
  loop
    execute format('drop policy %I on %I.%I', pol.polname, pol.schemaname, pol.tablename);
  end loop;
end $$;

-- profiles: one row per auth user.
alter table public.profiles enable row level security;
create policy "profiles_owner_all" on public.profiles
  for all to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- workspaces: owned rows only.
alter table public.workspaces enable row level security;
create policy "workspaces_owner_all" on public.workspaces
  for all to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- tasks: through the owning workspace.
alter table public.tasks enable row level security;
create policy "tasks_workspace_owner_all" on public.tasks
  for all to authenticated
  using (
    exists (select 1 from public.workspaces w
            where w.id = tasks.workspace_id and w.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.workspaces w
            where w.id = tasks.workspace_id and w.owner_id = auth.uid())
  );

-- clients: through the owning workspace.
alter table public.clients enable row level security;
create policy "clients_workspace_owner_all" on public.clients
  for all to authenticated
  using (
    exists (select 1 from public.workspaces w
            where w.id = clients.workspace_id and w.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.workspaces w
            where w.id = clients.workspace_id and w.owner_id = auth.uid())
  );

-- invoices: through the owning workspace.
alter table public.invoices enable row level security;
create policy "invoices_workspace_owner_all" on public.invoices
  for all to authenticated
  using (
    exists (select 1 from public.workspaces w
            where w.id = invoices.workspace_id and w.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.workspaces w
            where w.id = invoices.workspace_id and w.owner_id = auth.uid())
  );

-- notes: through the owning workspace.
alter table public.notes enable row level security;
create policy "notes_workspace_owner_all" on public.notes
  for all to authenticated
  using (
    exists (select 1 from public.workspaces w
            where w.id = notes.workspace_id and w.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.workspaces w
            where w.id = notes.workspace_id and w.owner_id = auth.uid())
  );

-- deals: through the owning workspace (read-only from the frontend today).
alter table public.deals enable row level security;
create policy "deals_workspace_owner_all" on public.deals
  for all to authenticated
  using (
    exists (select 1 from public.workspaces w
            where w.id = deals.workspace_id and w.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.workspaces w
            where w.id = deals.workspace_id and w.owner_id = auth.uid())
  );

-- task_groups: user-scoped (the frontend never sends workspace_id).
alter table public.task_groups enable row level security;
create policy "task_groups_owner_select" on public.task_groups
  for select to authenticated
  using (auth.uid() = user_id);
create policy "task_groups_owner_insert" on public.task_groups
  for insert to authenticated
  with check (auth.uid() = user_id);
create policy "task_groups_owner_update" on public.task_groups
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create policy "task_groups_owner_delete" on public.task_groups
  for delete to authenticated
  using (auth.uid() = user_id);

-- session_ledger: owner rows only (upsert needs select/insert/update).
alter table public.session_ledger enable row level security;
create policy "session_ledger_owner_all" on public.session_ledger
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- session_2fa: owner rows only.
alter table public.session_2fa enable row level security;
create policy "session_2fa_owner_all" on public.session_2fa
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- docs_feedback: anyone may leave feedback (user_id is null when signed out);
-- only the author can read it back.
alter table public.docs_feedback enable row level security;
create policy "docs_feedback_insert" on public.docs_feedback
  for insert to anon, authenticated
  with check (user_id is null or auth.uid() = user_id);
create policy "docs_feedback_owner_select" on public.docs_feedback
  for select to authenticated
  using (auth.uid() = user_id);

-- ===========================================================================
-- 6. Verification
-- ===========================================================================
select tablename, policyname, cmd
from pg_policies
where schemaname = 'public'
  and tablename in (
    'profiles', 'workspaces', 'tasks', 'task_groups', 'clients', 'invoices',
    'notes', 'deals', 'session_ledger', 'session_2fa', 'docs_feedback'
  )
order by tablename, policyname;

select table_name, column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name in ('invoices', 'tasks', 'task_groups', 'clients', 'notes')
  and column_name in ('number', 'line_items', 'group_id', 'created_by', 'linked_client_id', 'user_id', 'position')
order by table_name, column_name;
