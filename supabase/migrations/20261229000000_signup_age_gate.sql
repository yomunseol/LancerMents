-- 16+ signup age gate.
-- date_of_birth and age_confirmed_at are private to the user's own profile:
-- direct SELECT on these two columns is revoked from API roles and exposed only
-- through auth.uid()-scoped SECURITY DEFINER RPCs.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS date_of_birth date,
  ADD COLUMN IF NOT EXISTS age_confirmed_at timestamp with time zone;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Table-level grants cover every column, so restrict SELECT/UPDATE to an
-- explicit allow-list. date_of_birth and age_confirmed_at are omitted and can
-- only be read/written through the auth.uid()-scoped RPCs below.
REVOKE SELECT, UPDATE ON public.profiles FROM anon, authenticated;

GRANT SELECT (
  id, email, business_type, plan_type, created_at, display_name,
  mfa_method, locale, available_for_chat, collab_code
) ON public.profiles TO authenticated;

GRANT UPDATE (
  email, business_type, plan_type, display_name, mfa_method, locale,
  available_for_chat, collab_code
) ON public.profiles TO authenticated;

CREATE OR REPLACE FUNCTION public.get_my_date_of_birth()
  RETURNS date
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
    SELECT date_of_birth FROM public.profiles WHERE id = auth.uid();
$function$;

-- Single SQL source for the minimum signup age.
-- Keep this value aligned with MIN_SIGNUP_AGE in lib/age.ts.
CREATE OR REPLACE FUNCTION public.signup_min_age()
  RETURNS integer
  LANGUAGE sql
  IMMUTABLE
  SET search_path TO 'public'
  AS $function$
    SELECT 16;
$function$;

CREATE OR REPLACE FUNCTION public.assert_signup_age(p_date_of_birth date)
  RETURNS void
  LANGUAGE plpgsql
  STABLE
  SET search_path TO 'public'
  AS $function$
DECLARE
  min_age integer := public.signup_min_age();
BEGIN
  IF p_date_of_birth IS NULL THEN
    RAISE EXCEPTION 'Date of birth is required';
  END IF;

  IF p_date_of_birth >= CURRENT_DATE THEN
    RAISE EXCEPTION 'Date of birth must be a real date in the past';
  END IF;

  IF p_date_of_birth > (CURRENT_DATE - make_interval(years => min_age))::date THEN
    RAISE EXCEPTION 'You must be at least % years old', min_age;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.signup_min_age() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.assert_signup_age(date) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.set_my_date_of_birth(
  p_date_of_birth date
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  dob date := p_date_of_birth;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  PERFORM public.assert_signup_age(dob);

  UPDATE public.profiles
  SET date_of_birth = dob,
      age_confirmed_at = now()
  WHERE id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  RETURN jsonb_build_object('ok', true, 'date_of_birth', dob);
END;
$function$;

REVOKE ALL ON FUNCTION public.get_my_date_of_birth() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_date_of_birth() TO authenticated;

REVOKE ALL ON FUNCTION public.set_my_date_of_birth(date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_my_date_of_birth(date) TO authenticated;

-- Validate signup metadata server-side, enforce 16+, and store the private DOB.
CREATE OR REPLACE FUNCTION public.handle_new_user()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  dob_text text;
  dob_date date;
BEGIN
  dob_text := NULLIF(btrim(COALESCE(NEW.raw_user_meta_data ->> 'date_of_birth', '')), '');

  IF dob_text IS NOT NULL THEN
    IF dob_text !~ '^\d{4}-\d{2}-\d{2}$' THEN
      RAISE EXCEPTION 'Date of birth must use YYYY-MM-DD';
    END IF;

    dob_date := dob_text::date;
    PERFORM public.assert_signup_age(dob_date);

    INSERT INTO public.profiles (id, email, date_of_birth, age_confirmed_at)
    VALUES (NEW.id, NEW.email, dob_date, now());
  ELSE
    INSERT INTO public.profiles (id, email)
    VALUES (NEW.id, NEW.email);
  END IF;

  RETURN NEW;
END;
$function$;

NOTIFY pgrst, 'reload schema';
