ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS mfa_method text DEFAULT NULL;

NOTIFY pgrst, 'reload schema';
