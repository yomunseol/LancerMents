CREATE TABLE IF NOT EXISTS public.contact_nicknames (
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  target_user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  nickname text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, target_user_id)
);

ALTER TABLE public.contact_nicknames ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "contact_nicknames_owner_all" ON public.contact_nicknames;
CREATE POLICY "contact_nicknames_owner_all" ON public.contact_nicknames
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

NOTIFY pgrst, 'reload schema';
