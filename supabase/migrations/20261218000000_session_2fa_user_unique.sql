-- session_2fa stores a per-user 2FA preference keyed by user_id. PostgREST
-- needs a matching UNIQUE constraint/index on user_id for ON CONFLICT
-- (user_id) inference; otherwise Postgres raises 42P10.

-- Collapse duplicate per-user rows (verify_2fa_code historically inserted one
-- row per session), keeping the most recently updated row for each user.
DELETE FROM public.session_2fa older
USING public.session_2fa newer
WHERE older.user_id = newer.user_id
  AND older.session_id <> newer.session_id
  AND (
    older.updated_at < newer.updated_at
    OR (
      older.updated_at = newer.updated_at
      AND older.session_id < newer.session_id
    )
  );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.session_2fa'::regclass
      AND conname = 'session_2fa_user_id_key'
  ) THEN
    ALTER TABLE public.session_2fa
      ADD CONSTRAINT session_2fa_user_id_key UNIQUE (user_id);
  END IF;
END $$;

-- Keep verify_2fa_code compatible with the per-user uniqueness: update the
-- existing preference row (and bind it to the verifying session) instead of
-- inserting a second row for the same user.
CREATE OR REPLACE FUNCTION public.verify_2fa_code (
  p_code text,
  p_session_id text
)
  RETURNS boolean
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
AS $function$
declare v_hash text; v_row auth_otp_codes%rowtype;
begin
  v_hash := encode(sha256(convert_to(p_code || auth.uid()::text, 'UTF8')), 'hex');
  select * into v_row from auth_otp_codes
   where user_id = auth.uid() and code_hash = v_hash and used = false
     and expires_at > now() order by created_at desc limit 1;
  if v_row.id is null then return false; end if;
  if v_row.attempts >= 5 then return false; end if;
  update auth_otp_codes set used = true where id = v_row.id;
  insert into session_2fa(session_id, user_id, method)
  values (
    p_session_id,
    auth.uid(),
    coalesce((select mfa_method from public.profiles where id = auth.uid()), 'email')
  )
  on conflict (user_id) do update
    set session_id = excluded.session_id,
        method = excluded.method,
        verified_at = now(),
        updated_at = now();
  return true;
end $function$;

NOTIFY pgrst, 'reload schema';
