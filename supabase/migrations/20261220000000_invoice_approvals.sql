-- Versioned invoice approvals with soft-gate sign-off and temporary receipts.

ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS current_version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS billing_contact_email text,
  ADD COLUMN IF NOT EXISTS approval_state text NOT NULL DEFAULT 'none';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'invoices_approval_state_check'
      AND conrelid = 'public.invoices'::regclass
  ) THEN
    ALTER TABLE public.invoices
      ADD CONSTRAINT invoices_approval_state_check
      CHECK (approval_state IN ('none', 'pending_verification', 'approved', 'needs_reapproval'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.invoice_approvals (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.invoices (id) ON DELETE CASCADE,
  version integer NOT NULL,
  amount_snapshot numeric NOT NULL,
  currency_snapshot text NOT NULL DEFAULT 'USD',
  due_date_snapshot date,
  approver_name text NOT NULL,
  approver_email text NOT NULL,
  approver_note text,
  status text NOT NULL CHECK (status IN ('pending_verification', 'verified', 'superseded', 'revoked')),
  receipt_token text UNIQUE,
  receipt_expires_at timestamp with time zone,
  submitted_at timestamp with time zone NOT NULL DEFAULT now(),
  verified_at timestamp with time zone,
  CONSTRAINT invoice_approvals_pkey PRIMARY KEY (id)
);

CREATE INDEX IF NOT EXISTS invoice_approvals_invoice_idx
  ON public.invoice_approvals (invoice_id, version DESC, submitted_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS invoice_approvals_receipt_token_idx
  ON public.invoice_approvals (receipt_token)
  WHERE receipt_token IS NOT NULL;

ALTER TABLE public.invoice_approvals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "invoice_approvals_owner_select" ON public.invoice_approvals;
CREATE POLICY "invoice_approvals_owner_select" ON public.invoice_approvals
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1
    FROM public.invoices i
    JOIN public.workspaces w ON w.id = i.workspace_id
    WHERE i.id = invoice_approvals.invoice_id
      AND w.owner_id = auth.uid()
  ));

DROP POLICY IF EXISTS "invoice_approvals_owner_insert" ON public.invoice_approvals;
CREATE POLICY "invoice_approvals_owner_insert" ON public.invoice_approvals
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1
    FROM public.invoices i
    JOIN public.workspaces w ON w.id = i.workspace_id
    WHERE i.id = invoice_approvals.invoice_id
      AND w.owner_id = auth.uid()
  ));

DROP POLICY IF EXISTS "invoice_approvals_owner_update" ON public.invoice_approvals;
CREATE POLICY "invoice_approvals_owner_update" ON public.invoice_approvals
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1
    FROM public.invoices i
    JOIN public.workspaces w ON w.id = i.workspace_id
    WHERE i.id = invoice_approvals.invoice_id
      AND w.owner_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1
    FROM public.invoices i
    JOIN public.workspaces w ON w.id = i.workspace_id
    WHERE i.id = invoice_approvals.invoice_id
      AND w.owner_id = auth.uid()
  ));

REVOKE ALL ON TABLE public.invoice_approvals FROM anon;
GRANT SELECT, INSERT, UPDATE ON TABLE public.invoice_approvals TO authenticated;
GRANT ALL ON TABLE public.invoice_approvals TO service_role;

CREATE OR REPLACE FUNCTION public.generate_receipt_token()
  RETURNS text
  LANGUAGE sql
  VOLATILE
  AS $function$
  SELECT 'rcpt_' || replace(gen_random_uuid()::text, '-', '');
$function$;

REVOKE ALL ON FUNCTION public.generate_receipt_token() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.generate_receipt_token() TO postgres, service_role;

CREATE OR REPLACE FUNCTION public.handle_invoice_material_update()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
BEGIN
  IF NEW.amount IS DISTINCT FROM OLD.amount
     OR NEW.line_items IS DISTINCT FROM OLD.line_items
     OR NEW.due_date IS DISTINCT FROM OLD.due_date
     OR (to_jsonb(NEW) -> 'currency') IS DISTINCT FROM (to_jsonb(OLD) -> 'currency')
  THEN
    NEW.current_version := COALESCE(OLD.current_version, 1) + 1;
    NEW.approval_state := 'needs_reapproval';
    NEW.approved_at := NULL;
    NEW.approved_by := NULL;

    UPDATE public.invoice_approvals
      SET status = 'superseded'
    WHERE invoice_id = OLD.id
      AND version = COALESCE(OLD.current_version, 1)
      AND status IN ('verified', 'pending_verification');
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS bump_invoice_on_material_update ON public.invoices;
CREATE TRIGGER bump_invoice_on_material_update
  BEFORE UPDATE ON public.invoices
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_invoice_material_update();

CREATE OR REPLACE FUNCTION public.get_shared_invoice (
  p_token text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  result jsonb;
BEGIN
  SELECT jsonb_build_object(
    'id', i.id,
    'number', i.number,
    'status', i.status,
    'amount', i.amount,
    'line_items', i.line_items,
    'issue_date', i.issue_date,
    'due_date', i.due_date,
    'notes', i.notes,
    'approved_at', i.approved_at,
    'approved_by', i.approved_by,
    'current_version', COALESCE(i.current_version, 1),
    'approval_state', COALESCE(i.approval_state, 'none'),
    'billing_contact_email', i.billing_contact_email,
    'receipt_token', latest.receipt_token,
    'receipt_expires_at', latest.receipt_expires_at,
    'latest_approver_name', latest.approver_name,
    'latest_approver_email', latest.approver_email,
    'latest_approval_status', latest.status,
    'latest_submitted_at', latest.submitted_at,
    'client_name', c.name,
    'sender_name', COALESCE(p.display_name, w.name, 'LancerMents')
  )
  INTO result
  FROM public.invoices i
  LEFT JOIN public.clients c ON c.id = i.client_id
  LEFT JOIN public.workspaces w ON w.id = i.workspace_id
  LEFT JOIN public.profiles p ON p.id = w.owner_id
  LEFT JOIN LATERAL (
    SELECT a.receipt_token,
           a.receipt_expires_at,
           a.approver_name,
           a.approver_email,
           a.status,
           a.submitted_at
    FROM public.invoice_approvals a
    WHERE a.invoice_id = i.id
      AND a.version = COALESCE(i.current_version, 1)
      AND a.status IN ('pending_verification', 'verified')
    ORDER BY a.submitted_at DESC
    LIMIT 1
  ) latest ON true
  WHERE i.share_token = trim(p_token)
    AND i.share_enabled = true
  LIMIT 1;

  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.submit_invoice_approval (
  p_token text,
  p_approver_name text,
  p_approver_email text,
  p_approver_note text DEFAULT NULL
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  inv public.invoices%ROWTYPE;
  v_name text := NULLIF(trim(p_approver_name), '');
  v_email text := NULLIF(trim(p_approver_email), '');
  v_note text := NULLIF(trim(COALESCE(p_approver_note, '')), '');
  v_version integer;
  v_currency text;
  v_token text;
  v_expires timestamp with time zone;
  v_approval public.invoice_approvals%ROWTYPE;
BEGIN
  SELECT * INTO inv
  FROM public.invoices
  WHERE share_token = trim(p_token)
    AND share_enabled = true
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice share link is not available' USING ERRCODE = 'P0002';
  END IF;

  IF v_name IS NULL THEN
    RAISE EXCEPTION 'Approver name is required' USING ERRCODE = '22023';
  END IF;

  IF v_email IS NULL OR position('@' in v_email) = 0 THEN
    RAISE EXCEPTION 'A valid approver email is required' USING ERRCODE = '22023';
  END IF;

  IF COALESCE(inv.approval_state, 'none') = 'approved' THEN
    RAISE EXCEPTION 'This invoice version is already verified' USING ERRCODE = 'P0001';
  END IF;

  v_version := COALESCE(inv.current_version, 1);
  v_currency := COALESCE(NULLIF(to_jsonb(inv) ->> 'currency', ''), 'USD');
  v_token := public.generate_receipt_token();
  v_expires := now() + interval '7 days';

  UPDATE public.invoice_approvals
    SET status = 'superseded'
  WHERE invoice_id = inv.id
    AND version = v_version
    AND status = 'pending_verification';

  INSERT INTO public.invoice_approvals (
    invoice_id,
    version,
    amount_snapshot,
    currency_snapshot,
    due_date_snapshot,
    approver_name,
    approver_email,
    approver_note,
    status,
    receipt_token,
    receipt_expires_at,
    submitted_at
  )
  VALUES (
    inv.id,
    v_version,
    COALESCE(inv.amount, 0),
    v_currency,
    inv.due_date,
    v_name,
    v_email,
    v_note,
    'pending_verification',
    v_token,
    v_expires,
    now()
  )
  RETURNING * INTO v_approval;

  UPDATE public.invoices
    SET approval_state = 'pending_verification'
  WHERE id = inv.id;

  RETURN jsonb_build_object(
    'id', v_approval.id,
    'version', v_approval.version,
    'status', v_approval.status,
    'receipt_token', v_approval.receipt_token,
    'receipt_expires_at', v_approval.receipt_expires_at,
    'submitted_at', v_approval.submitted_at
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_invoice_receipt (
  p_receipt_token text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  result jsonb;
BEGIN
  SELECT jsonb_build_object(
    'id', a.id,
    'invoice_id', a.invoice_id,
    'invoice_number', i.number,
    'version', a.version,
    'amount_snapshot', a.amount_snapshot,
    'currency_snapshot', a.currency_snapshot,
    'due_date_snapshot', a.due_date_snapshot,
    'approver_name', a.approver_name,
    'approver_email', a.approver_email,
    'approver_note', a.approver_note,
    'status', a.status,
    'receipt_expires_at', a.receipt_expires_at,
    'submitted_at', a.submitted_at,
    'verified_at', a.verified_at,
    'sender_name', COALESCE(p.display_name, w.name, 'LancerMents'),
    'client_name', c.name
  )
  INTO result
  FROM public.invoice_approvals a
  JOIN public.invoices i ON i.id = a.invoice_id
  LEFT JOIN public.clients c ON c.id = i.client_id
  LEFT JOIN public.workspaces w ON w.id = i.workspace_id
  LEFT JOIN public.profiles p ON p.id = w.owner_id
  WHERE a.receipt_token = trim(p_receipt_token)
    AND a.receipt_expires_at IS NOT NULL
    AND a.receipt_expires_at > now()
  LIMIT 1;

  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.verify_invoice_approval (
  p_approval_id uuid
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  approval public.invoice_approvals%ROWTYPE;
  inv public.invoices%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  SELECT a.* INTO approval
  FROM public.invoice_approvals a
  JOIN public.invoices i ON i.id = a.invoice_id
  JOIN public.workspaces w ON w.id = i.workspace_id
  WHERE a.id = p_approval_id
    AND w.owner_id = auth.uid()
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Approval not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO inv FROM public.invoices WHERE id = approval.invoice_id;

  IF approval.version <> COALESCE(inv.current_version, 1) THEN
    RAISE EXCEPTION 'This approval belongs to an older invoice version' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.invoice_approvals
    SET status = 'superseded'
  WHERE invoice_id = approval.invoice_id
    AND version = approval.version
    AND id <> approval.id
    AND status IN ('pending_verification', 'verified');

  UPDATE public.invoice_approvals
    SET status = 'verified',
        verified_at = now()
  WHERE id = approval.id;

  UPDATE public.invoices
    SET approval_state = 'approved',
        approved_at = now(),
        approved_by = approval.approver_name
  WHERE id = approval.invoice_id;

  RETURN jsonb_build_object('ok', true, 'approval_state', 'approved');
END;
$function$;

CREATE OR REPLACE FUNCTION public.revoke_invoice_approval (
  p_approval_id uuid
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  approval public.invoice_approvals%ROWTYPE;
  inv public.invoices%ROWTYPE;
  v_state text := 'none';
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  SELECT a.* INTO approval
  FROM public.invoice_approvals a
  JOIN public.invoices i ON i.id = a.invoice_id
  JOIN public.workspaces w ON w.id = i.workspace_id
  WHERE a.id = p_approval_id
    AND w.owner_id = auth.uid()
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Approval not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO inv FROM public.invoices WHERE id = approval.invoice_id;

  UPDATE public.invoice_approvals
    SET status = 'revoked'
  WHERE id = approval.id;

  IF approval.version = COALESCE(inv.current_version, 1) THEN
    IF EXISTS (
      SELECT 1
      FROM public.invoice_approvals
      WHERE invoice_id = approval.invoice_id
        AND version = approval.version
        AND id <> approval.id
        AND status = 'verified'
    ) THEN
      v_state := 'approved';
    ELSIF EXISTS (
      SELECT 1
      FROM public.invoice_approvals
      WHERE invoice_id = approval.invoice_id
        AND version = approval.version
        AND id <> approval.id
        AND status = 'pending_verification'
    ) THEN
      v_state := 'pending_verification';
    ELSIF approval.status = 'verified' THEN
      v_state := 'needs_reapproval';
    ELSE
      v_state := 'none';
    END IF;

    UPDATE public.invoices
      SET approval_state = v_state,
          approved_at = CASE WHEN v_state = 'approved' THEN approved_at ELSE NULL END,
          approved_by = CASE WHEN v_state = 'approved' THEN approved_by ELSE NULL END
    WHERE id = approval.invoice_id;
  END IF;

  RETURN jsonb_build_object('ok', true, 'approval_state', v_state);
END;
$function$;

CREATE OR REPLACE FUNCTION public.record_manual_invoice_approval (
  p_invoice_id uuid,
  p_approver_name text,
  p_approver_email text,
  p_approver_note text DEFAULT NULL
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  inv public.invoices%ROWTYPE;
  v_name text := NULLIF(trim(p_approver_name), '');
  v_email text := NULLIF(trim(p_approver_email), '');
  v_note text := NULLIF(trim(COALESCE(p_approver_note, '')), '');
  v_version integer;
  v_currency text;
  v_token text;
  v_expires timestamp with time zone := now() + interval '7 days';
  v_approval public.invoice_approvals%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '28000';
  END IF;

  SELECT i.* INTO inv
  FROM public.invoices i
  JOIN public.workspaces w ON w.id = i.workspace_id
  WHERE i.id = p_invoice_id
    AND w.owner_id = auth.uid()
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_name IS NULL THEN
    RAISE EXCEPTION 'Approver name is required' USING ERRCODE = '22023';
  END IF;

  IF v_email IS NULL OR position('@' in v_email) = 0 THEN
    RAISE EXCEPTION 'A valid approver email is required' USING ERRCODE = '22023';
  END IF;

  v_version := COALESCE(inv.current_version, 1);
  v_currency := COALESCE(NULLIF(to_jsonb(inv) ->> 'currency', ''), 'USD');
  v_token := public.generate_receipt_token();

  UPDATE public.invoice_approvals
    SET status = 'superseded'
  WHERE invoice_id = inv.id
    AND version = v_version
    AND status IN ('pending_verification', 'verified');

  INSERT INTO public.invoice_approvals (
    invoice_id,
    version,
    amount_snapshot,
    currency_snapshot,
    due_date_snapshot,
    approver_name,
    approver_email,
    approver_note,
    status,
    receipt_token,
    receipt_expires_at,
    submitted_at,
    verified_at
  )
  VALUES (
    inv.id,
    v_version,
    COALESCE(inv.amount, 0),
    v_currency,
    inv.due_date,
    v_name,
    v_email,
    v_note,
    'verified',
    v_token,
    v_expires,
    now(),
    now()
  )
  RETURNING * INTO v_approval;

  UPDATE public.invoices
    SET approval_state = 'approved',
        approved_at = now(),
        approved_by = v_name
  WHERE id = inv.id;

  RETURN jsonb_build_object(
    'id', v_approval.id,
    'version', v_approval.version,
    'status', v_approval.status,
    'receipt_token', v_approval.receipt_token,
    'receipt_expires_at', v_approval.receipt_expires_at,
    'submitted_at', v_approval.submitted_at,
    'verified_at', v_approval.verified_at
  );
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_shared_invoice(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_invoice_approval(text, text, text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_invoice_receipt(text) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.verify_invoice_approval(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_invoice_approval(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.revoke_invoice_approval(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.revoke_invoice_approval(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.record_manual_invoice_approval(uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_manual_invoice_approval(uuid, text, text, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.handle_invoice_material_update() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.handle_invoice_material_update() TO postgres, service_role;

NOTIFY pgrst, 'reload schema';
