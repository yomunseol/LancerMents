-- Enforce per-plan workspace limits on new workspace inserts.
-- Starter (engine) = 1, Pro (pipeline) = 2, Expert (studio) = 5, Business (business) = 10.

CREATE OR REPLACE FUNCTION public.workspace_limit_for_plan(p_plan text)
  RETURNS integer
  LANGUAGE sql
  IMMUTABLE
  AS $function$
  SELECT CASE lower(trim(COALESCE(p_plan, '')))
    WHEN 'pipeline' THEN 2
    WHEN 'the pipeline' THEN 2
    WHEN 'studio' THEN 5
    WHEN 'the studio' THEN 5
    WHEN 'business' THEN 10
    WHEN 'the business' THEN 10
    WHEN 'business plan' THEN 10
    WHEN 'business tier' THEN 10
    ELSE 1
  END;
$function$;

GRANT EXECUTE ON FUNCTION public.workspace_limit_for_plan(text) TO PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.enforce_workspace_plan_limit()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  v_plan text;
  v_limit integer;
  v_count integer;
BEGIN
  IF NEW.owner_id IS NULL THEN
    RAISE EXCEPTION 'Workspace owner is required' USING ERRCODE = '23502';
  END IF;

  SELECT COALESCE(NULLIF(trim(plan_type), ''), 'engine')
    INTO v_plan
  FROM public.profiles
  WHERE id = NEW.owner_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Workspace owner profile not found' USING ERRCODE = '23503';
  END IF;

  v_limit := public.workspace_limit_for_plan(v_plan);

  SELECT count(*)
    INTO v_count
  FROM public.workspaces
  WHERE owner_id = NEW.owner_id;

  IF v_count >= v_limit THEN
    RAISE EXCEPTION 'Workspace limit reached for your plan (% workspaces maximum). Upgrade to create more.', v_limit
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.enforce_workspace_plan_limit() TO PUBLIC, authenticated, service_role;

DROP TRIGGER IF EXISTS enforce_workspace_plan_limit ON public.workspaces;
CREATE TRIGGER enforce_workspace_plan_limit
  BEFORE INSERT ON public.workspaces
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_workspace_plan_limit();

NOTIFY pgrst, 'reload schema';
