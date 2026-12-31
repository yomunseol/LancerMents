-- Forward-only security hardening migration.
-- Fixes:
--   1. Restrict public.profiles UPDATE grant to safe user-editable columns only.
--   2. Restrict public.profiles SELECT to the owner's row; expose non-sensitive
--      collab directory fields through auth.uid()-gated SECURITY DEFINER RPCs.
--   3. Lock down public.session_2fa so clients cannot forge verified rows.
--   4. Harden request_2fa_code / verify_2fa_code (CSPRNG, 10m TTL, lockout,
--      60s per-user resend throttle).
--   5. Tighten SECURITY DEFINER search_path and EXECUTE grants.

-- ---------------------------------------------------------------------------
-- 1. public.profiles: lock down UPDATE to safe user-editable columns only
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "profiles_owner_all" ON public.profiles;
DROP POLICY IF EXISTS "profiles_collab_directory_select" ON public.profiles;

DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.profiles FROM PUBLIC, anon, authenticated;

-- Explicitly excludes: id, email, plan_type, mfa_method, collab_code,
-- created_at, date_of_birth, age_confirmed_at.
GRANT UPDATE (
  business_type,
  display_name,
  locale,
  available_for_chat
) ON public.profiles TO authenticated;

-- Controlled writes for the sensitive columns excluded from the UPDATE grant.
CREATE OR REPLACE FUNCTION public.set_my_plan_type(p_plan text)
  RETURNS text
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  v_plan text := lower(trim(COALESCE(p_plan, '')));
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  IF v_plan NOT IN ('starter', 'pro', 'expert', 'business') THEN
    RAISE EXCEPTION 'Invalid plan type' USING ERRCODE = '22023';
  END IF;

  UPDATE public.profiles SET plan_type = v_plan WHERE id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found' USING ERRCODE = 'P0002';
  END IF;

  RETURN v_plan;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_my_mfa_method(p_method text)
  RETURNS text
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  v_method text := lower(trim(COALESCE(p_method, '')));
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  IF v_method NOT IN ('email', 'none') THEN
    RAISE EXCEPTION 'Invalid 2FA method' USING ERRCODE = '22023';
  END IF;

  UPDATE public.profiles SET mfa_method = v_method WHERE id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found' USING ERRCODE = 'P0002';
  END IF;

  RETURN v_method;
END;
$function$;

CREATE OR REPLACE FUNCTION public.ensure_my_collab_code()
  RETURNS text
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  v_uid      uuid := auth.uid();
  v_existing text;
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes    bytea;
  v_code     text;
  v_attempt  integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  SELECT collab_code INTO v_existing FROM public.profiles WHERE id = v_uid;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_existing IS NOT NULL AND length(v_existing) > 0 THEN
    RETURN v_existing;
  END IF;

  FOR v_attempt IN 1..5 LOOP
    v_bytes := extensions.gen_random_bytes(8);
    SELECT string_agg(substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1), '' ORDER BY i)
      INTO v_code
      FROM generate_series(0, 7) AS g(i);
    BEGIN
      UPDATE public.profiles SET collab_code = v_code WHERE id = v_uid;
      RETURN v_code;
    EXCEPTION WHEN unique_violation THEN
      -- Retry with a fresh code on collision.
    END;
  END LOOP;

  RAISE EXCEPTION 'Could not generate a collab code' USING ERRCODE = 'P0001';
END;
$function$;

REVOKE ALL ON FUNCTION public.set_my_plan_type(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_my_plan_type(text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.set_my_mfa_method(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_my_mfa_method(text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.ensure_my_collab_code() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_my_collab_code() TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Collab directory & partner lookup RPCs (non-sensitive columns only)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_collab_directory()
  RETURNS TABLE (
    id                 uuid,
    display_name       text,
    business_type      text,
    available_for_chat boolean
  )
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  RETURN QUERY
  SELECT p.id, p.display_name, p.business_type, p.available_for_chat
  FROM public.profiles p
  WHERE p.available_for_chat = true
    AND p.id <> auth.uid()
  ORDER BY p.display_name ASC NULLS LAST;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_collab_profiles(
  p_ids uuid[]
)
  RETURNS TABLE (
    id            uuid,
    display_name  text,
    business_type text
  )
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  IF p_ids IS NULL OR array_length(p_ids, 1) IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT p.id, p.display_name, p.business_type
  FROM public.profiles p
  WHERE p.id = ANY(p_ids)
    AND (
      p.id = auth.uid()
      OR p.available_for_chat = true
      OR EXISTS (
        SELECT 1
        FROM public.collab_threads t
        WHERE (t.user_a = auth.uid() AND t.user_b = p.id)
           OR (t.user_b = auth.uid() AND t.user_a = p.id)
      )
    );
END;
$function$;

-- ---------------------------------------------------------------------------
-- 3. public.session_2fa: read-only for authenticated users
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "session_2fa_owner_all" ON public.session_2fa;
DROP POLICY IF EXISTS "session_2fa_owner_select" ON public.session_2fa;
CREATE POLICY "session_2fa_owner_select" ON public.session_2fa
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.session_2fa FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.session_2fa TO authenticated;
GRANT ALL ON public.session_2fa TO service_role;

-- ---------------------------------------------------------------------------
-- 4. OTP hardening: CSPRNG, 10-minute TTL, 60s resend cooldown, 5-try lockout
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.request_2fa_code (
  p_locale text DEFAULT 'en'::text
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  v_uid   uuid := auth.uid();
  v_bytes bytea;
  v_num   bigint;
  v_code  text;
  v_hash  text;
  v_email text;
  v_key   text;
  v_from  text;
  v_r     email_i18n%ROWTYPE;
  v_dir   text;
  v_html  text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  -- Per-user resend throttle (60 seconds).
  IF EXISTS (
    SELECT 1
    FROM public.auth_otp_codes
    WHERE user_id = v_uid
      AND created_at > now() - interval '60 seconds'
  ) THEN
    RAISE EXCEPTION 'Please wait 60 seconds before requesting another verification code'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_uid;
  IF v_email IS NULL THEN
    RAISE EXCEPTION 'User email not found' USING ERRCODE = 'P0002';
  END IF;

  -- CSPRNG 8-digit code from 4 random bytes (unsigned 32-bit mod 100,000,000).
  v_bytes := extensions.gen_random_bytes(4);
  v_num := (get_byte(v_bytes, 0)::bigint << 24)
         | (get_byte(v_bytes, 1)::bigint << 16)
         | (get_byte(v_bytes, 2)::bigint << 8)
         | get_byte(v_bytes, 3)::bigint;
  v_code := lpad((v_num % 100000000)::text, 8, '0');
  v_hash := encode(sha256(convert_to(v_code || v_uid::text, 'UTF8')), 'hex');

  INSERT INTO public.auth_otp_codes (user_id, code_hash, expires_at, attempts, used)
  VALUES (v_uid, v_hash, now() + interval '10 minutes', 0, false);

  SELECT * INTO v_r FROM public.email_i18n WHERE locale = p_locale;
  IF NOT FOUND THEN
    SELECT * INTO v_r FROM public.email_i18n WHERE locale = 'en';
  END IF;

  SELECT val INTO v_key FROM public.app_settings WHERE key = 'resend_api_key';
  SELECT val INTO v_from FROM public.app_settings WHERE key = 'email_from';

  v_dir := CASE WHEN v_r.rtl THEN 'rtl' ELSE 'ltr' END;
  v_html := '<html dir="'||v_dir||'"><body style="margin:0;background:#151115;font-family:sans-serif;padding:40px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#221C21;border:1px solid #4A2E46;border-radius:16px;overflow:hidden"><tr><td style="padding:40px 40px 20px;text-align:center"><h1 style="margin:0;font-size:24px;color:#F8F4F7">Lancer<span style="color:#D8A8D3">Ments</span></h1></td></tr><tr><td style="padding:0 40px 40px;text-align:center"><h2 style="margin:0 0 16px;font-size:20px;color:#F8F4F7">'||COALESCE(v_r.subject, '')||'</h2><p style="margin:0 0 32px;font-size:15px;line-height:1.6;color:#F8F4F7;opacity:.8">'||COALESCE(v_r.body, '')||'</p><div style="background:#151115;border:2px solid #D8A8D3;border-radius:12px;padding:24px;margin-bottom:32px"><span style="font-size:36px;font-weight:700;color:#D8A8D3;letter-spacing:8px;font-family:monospace">'||v_code||'</span></div><p style="margin:0 0 8px;font-size:13px;color:#F8F4F7;opacity:.5">'||COALESCE(v_r.expires, '')||'</p><p style="margin:0;font-size:13px;color:#F8F4F7;opacity:.5">'||COALESCE(v_r.ignore, '')||'</p></td></tr><tr><td style="background:#1A1419;padding:24px 40px;text-align:center;border-top:1px solid #4A2E46"><p style="margin:0;font-size:12px;color:#F8F4F7;opacity:.4">2026 Yomunseol • The Autopilot Workspace</p></td></tr></table></td></tr></table></body></html>';

  PERFORM net.http_post(
    url := 'https://api.resend.com/emails',
    body := jsonb_build_object(
      'from', v_from,
      'to', jsonb_build_array(v_email),
      'subject', v_r.subject,
      'html', v_html
    )::text,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_key
    )
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.verify_2fa_code (
  p_code       text,
  p_session_id text
)
  RETURNS boolean
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  v_uid      uuid := auth.uid();
  v_hash     text;
  v_row      public.auth_otp_codes%ROWTYPE;
  v_attempts integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  IF p_code IS NULL OR btrim(p_code) = '' OR p_session_id IS NULL OR btrim(p_session_id) = '' THEN
    RETURN false;
  END IF;

  -- Lock the latest active OTP row for this user.
  SELECT * INTO v_row
  FROM public.auth_otp_codes
  WHERE user_id = v_uid
    AND used = false
    AND expires_at > now()
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF v_row.id IS NULL THEN
    RETURN false;
  END IF;

  IF COALESCE(v_row.attempts, 0) >= 5 THEN
    UPDATE public.auth_otp_codes
    SET used = true
    WHERE id = v_row.id;
    RETURN false;
  END IF;

  v_hash := encode(sha256(convert_to(btrim(p_code) || v_uid::text, 'UTF8')), 'hex');

  IF v_row.code_hash <> v_hash THEN
    v_attempts := COALESCE(v_row.attempts, 0) + 1;
    UPDATE public.auth_otp_codes
    SET attempts = v_attempts,
        used = (v_attempts >= 5)
    WHERE id = v_row.id;
    RETURN false;
  END IF;

  UPDATE public.auth_otp_codes
  SET used = true
  WHERE id = v_row.id;

  INSERT INTO public.session_2fa (session_id, user_id, method, verified_at, enabled, updated_at)
  VALUES (
    btrim(p_session_id),
    v_uid,
    COALESCE((SELECT mfa_method FROM public.profiles WHERE id = v_uid), 'email'),
    now(),
    true,
    now()
  )
  ON CONFLICT (user_id) DO UPDATE
    SET session_id = EXCLUDED.session_id,
        method = EXCLUDED.method,
        verified_at = now(),
        enabled = true,
        updated_at = now();

  RETURN true;
END;
$function$;

-- ---------------------------------------------------------------------------
-- 5. SECURITY DEFINER search_path, auth.uid() checks, and minimal EXECUTE grants
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_2fa (
  p_session_id text
)
  RETURNS boolean
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RETURN false;
  END IF;

  IF (SELECT mfa_method FROM public.profiles WHERE id = v_uid) = 'none' THEN
    RETURN true;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.session_2fa
    WHERE session_id = p_session_id
      AND user_id = v_uid
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.find_collab_user (
  lookup_value text
)
  RETURNS TABLE (
    id                 uuid,
    display_name       text,
    business_type      text,
    available_for_chat boolean
  )
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  RETURN QUERY
  SELECT p.id, p.display_name, p.business_type, p.available_for_chat
  FROM public.profiles p
  LEFT JOIN auth.users u ON u.id = p.id
  WHERE p.id <> auth.uid()
    AND (
      lower(u.email) = lower(trim(lookup_value))
      OR lower(p.collab_code) = lower(trim(lookup_value))
    )
  LIMIT 1;
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_workspace()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
BEGIN
  INSERT INTO public.workspaces (owner_id, name) VALUES (NEW.id, 'My Workspace');
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.request_2fa_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_2fa_code(text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.verify_2fa_code(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_2fa_code(text, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.check_2fa(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_2fa(text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.find_collab_user(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.find_collab_user(text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.list_collab_directory() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_collab_directory() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_collab_profiles(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_collab_profiles(uuid[]) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
