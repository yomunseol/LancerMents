-- LancerMents — invoice issue dates + internal notes.
-- Run once in the Supabase SQL editor. Safe to re-run.
--
-- `status` already exists and carries 'archived' for archived invoices, so no
-- separate flag column is required.

alter table public.invoices
  add column if not exists issue_date date,
  add column if not exists notes text;

-- Backfill issue dates from the creation timestamp.
update public.invoices
set issue_date = created_at::date
where issue_date is null;

create index if not exists invoices_workspace_status_idx
  on public.invoices (workspace_id, status);

-- RLS is unchanged: invoices stay workspace-scoped through workspaces.owner_id.
