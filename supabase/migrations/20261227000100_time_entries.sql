-- Time entries recorded by the workspace timer, billable on invoices.

CREATE TABLE IF NOT EXISTS public.time_entries (
  "id"               uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "workspace_id"     uuid                     NOT NULL,
  "client_id"        uuid,
  "task_id"          uuid,
  "started_at"       timestamp with time zone NOT NULL,
  "ended_at"         timestamp with time zone NOT NULL,
  "duration_seconds" integer                  NOT NULL DEFAULT 0,
  "note"             text,
  "invoice_id"       uuid,
  "created_at"       timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "time_entries_pkey" PRIMARY KEY (id),
  CONSTRAINT "time_entries_duration_check" CHECK (duration_seconds >= 0)
);

ALTER TABLE public.time_entries
  ADD CONSTRAINT "time_entries_workspace_id_fkey" FOREIGN KEY (workspace_id)
    REFERENCES public.workspaces (id) ON DELETE CASCADE;

ALTER TABLE public.time_entries
  ADD CONSTRAINT "time_entries_client_id_fkey" FOREIGN KEY (client_id)
    REFERENCES public.clients (id) ON DELETE SET NULL;

ALTER TABLE public.time_entries
  ADD CONSTRAINT "time_entries_task_id_fkey" FOREIGN KEY (task_id)
    REFERENCES public.tasks (id) ON DELETE SET NULL;

ALTER TABLE public.time_entries
  ADD CONSTRAINT "time_entries_invoice_id_fkey" FOREIGN KEY (invoice_id)
    REFERENCES public.invoices (id) ON DELETE SET NULL;

ALTER TABLE public.time_entries
  ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "time_entries_workspace_owner_all" ON public.time_entries;

CREATE POLICY "time_entries_workspace_owner_all" ON public.time_entries
  FOR ALL
  TO "authenticated"
  USING (
    EXISTS (
      SELECT 1
      FROM public.workspaces w
      WHERE w.id = time_entries.workspace_id
        AND w.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.workspaces w
      WHERE w.id = time_entries.workspace_id
        AND w.owner_id = auth.uid()
    )
  );

CREATE INDEX IF NOT EXISTS time_entries_workspace_client_idx
  ON public.time_entries (workspace_id, client_id, started_at DESC);

CREATE INDEX IF NOT EXISTS time_entries_task_idx
  ON public.time_entries (task_id);

CREATE INDEX IF NOT EXISTS time_entries_invoice_idx
  ON public.time_entries (invoice_id);

NOTIFY pgrst, 'reload schema';
