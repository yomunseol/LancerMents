-- LancerMents — Notes: attachable + dockable note columns.
-- Run once in the Supabase SQL editor. Safe to re-run.
--
-- The app degrades gracefully (legacy column set) until this is applied, but
-- the dock, invoice attachments, and filter pills need these columns to persist.

alter table public.notes
  add column if not exists linked_invoice_id uuid references public.invoices (id) on delete set null;

alter table public.notes
  add column if not exists is_docked boolean not null default false;

create index if not exists notes_linked_invoice_id_idx
  on public.notes (linked_invoice_id);

create index if not exists notes_docked_idx
  on public.notes (workspace_id, is_docked);

-- RLS is unchanged: notes remain workspace-scoped through workspaces.owner_id.
