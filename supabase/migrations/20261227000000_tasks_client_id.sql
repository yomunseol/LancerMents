-- Promote the manual tasks.client_id reference into the migration history.

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS client_id uuid REFERENCES public.clients (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS tasks_client_id_idx
  ON public.tasks (client_id);

CREATE INDEX IF NOT EXISTS tasks_workspace_client_idx
  ON public.tasks (workspace_id, client_id);

NOTIFY pgrst, 'reload schema';
