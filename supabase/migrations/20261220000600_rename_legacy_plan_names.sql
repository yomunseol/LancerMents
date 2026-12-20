-- Rename legacy plan_type values to Starter/Pro/Expert/Business slugs and
-- align workspace limits with the new canonical plan names.

UPDATE public.profiles
SET plan_type = CASE lower(trim(plan_type))
  WHEN 'engine' THEN 'starter'
  WHEN 'engine-room' THEN 'starter'
  WHEN 'engine room' THEN 'starter'
  WHEN 'the engine room' THEN 'starter'
  WHEN 'pipeline' THEN 'pro'
  WHEN 'the pipeline' THEN 'pro'
  WHEN 'studio' THEN 'expert'
  WHEN 'the studio' THEN 'expert'
  WHEN 'business' THEN 'business'
  WHEN 'the business' THEN 'business'
  WHEN 'business plan' THEN 'business'
  WHEN 'business tier' THEN 'business'
  ELSE plan_type
END
WHERE lower(trim(plan_type)) IN (
  'engine',
  'engine-room',
  'engine room',
  'the engine room',
  'pipeline',
  'the pipeline',
  'studio',
  'the studio',
  'business',
  'the business',
  'business plan',
  'business tier'
);

CREATE OR REPLACE FUNCTION public.workspace_limit_for_plan(p_plan text)
  RETURNS integer
  LANGUAGE sql
  IMMUTABLE
  AS $function$
  SELECT CASE lower(trim(COALESCE(p_plan, '')))
    WHEN 'pro' THEN 2
    WHEN 'expert' THEN 5
    WHEN 'business' THEN 10
    ELSE 1
  END;
$function$;

GRANT EXECUTE ON FUNCTION public.workspace_limit_for_plan(text) TO PUBLIC, anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
