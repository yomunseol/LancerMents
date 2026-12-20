-- Scope task folders (task_groups) strictly to a workspace.

ALTER TABLE public.task_groups
  ADD COLUMN IF NOT EXISTS workspace_id uuid REFERENCES public.workspaces (id) ON DELETE CASCADE;

DO $$
DECLARE
  grp record;
  v_ws uuid;
BEGIN
  FOR grp IN
    SELECT DISTINCT user_id
    FROM public.task_groups
    WHERE workspace_id IS NULL
  LOOP
    SELECT id INTO v_ws
    FROM public.workspaces
    WHERE owner_id = grp.user_id
    ORDER BY created_at ASC, id ASC
    LIMIT 1;

    IF v_ws IS NULL THEN
      INSERT INTO public.workspaces (owner_id, name)
      VALUES (grp.user_id, 'My Workspace')
      RETURNING id INTO v_ws;
    END IF;

    UPDATE public.task_groups
      SET workspace_id = v_ws
    WHERE user_id = grp.user_id
      AND workspace_id IS NULL;
  END LOOP;
END $$;

ALTER TABLE public.task_groups
  ALTER COLUMN workspace_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS task_groups_workspace_position_idx
  ON public.task_groups (workspace_id, "position");

-- Drop cross-workspace task links before tightening folder scope.
UPDATE public.tasks t
SET group_id = NULL
FROM public.task_groups tg
WHERE t.group_id = tg.id
  AND t.workspace_id IS DISTINCT FROM tg.workspace_id;

DROP POLICY IF EXISTS "task_groups_owner_select" ON public.task_groups;
DROP POLICY IF EXISTS "task_groups_owner_insert" ON public.task_groups;
DROP POLICY IF EXISTS "task_groups_owner_update" ON public.task_groups;
DROP POLICY IF EXISTS "task_groups_owner_delete" ON public.task_groups;
DROP POLICY IF EXISTS "task_groups_workspace_owner_all" ON public.task_groups;

CREATE POLICY "task_groups_workspace_owner_all" ON public.task_groups
  FOR ALL
  TO "authenticated"
  USING (
    EXISTS (
      SELECT 1
      FROM public.workspaces w
      WHERE w.id = task_groups.workspace_id
        AND w.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.workspaces w
      WHERE w.id = task_groups.workspace_id
        AND w.owner_id = auth.uid()
    )
  );

NOTIFY pgrst, 'reload schema';
