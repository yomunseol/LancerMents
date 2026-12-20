-- Ensure every approval lifecycle event records a new invoice version.

CREATE OR REPLACE FUNCTION public.record_invoice_version_bump (
  p_invoice_id uuid,
  p_approval_state text,
  p_approved_by text DEFAULT NULL
)
  RETURNS integer
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  inv public.invoices%ROWTYPE;
  v_new_version integer;
BEGIN
  SELECT * INTO inv
  FROM public.invoices
  WHERE id = p_invoice_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice not found' USING ERRCODE = 'P0002';
  END IF;

  v_new_version := COALESCE(inv.current_version, 1) + 1;

  UPDATE public.invoices
    SET current_version = v_new_version,
        approval_state = p_approval_state,
        approved_at = CASE WHEN p_approval_state = 'approved' THEN now() ELSE NULL END,
        approved_by = CASE
          WHEN p_approval_state = 'approved'
            THEN COALESCE(NULLIF(trim(COALESCE(p_approved_by, '')), ''), inv.approved_by)
          ELSE NULL
        END
  WHERE id = inv.id;

  INSERT INTO public.invoice_versions (
    invoice_id,
    version,
    amount_snapshot,
    currency_snapshot,
    due_date_snapshot,
    line_items_snapshot
  )
  VALUES (
    inv.id,
    v_new_version,
    COALESCE(inv.amount, 0),
    COALESCE(NULLIF(to_jsonb(inv) ->> 'currency', ''), 'USD'),
    inv.due_date,
    COALESCE(inv.line_items, '[]'::jsonb)
  )
  ON CONFLICT (invoice_id, version) DO UPDATE
    SET amount_snapshot = EXCLUDED.amount_snapshot,
        currency_snapshot = EXCLUDED.currency_snapshot,
        due_date_snapshot = EXCLUDED.due_date_snapshot,
        line_items_snapshot = EXCLUDED.line_items_snapshot;

  RETURN v_new_version;
END;
$function$;

REVOKE ALL ON FUNCTION public.record_invoice_version_bump(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_invoice_version_bump(uuid, text, text) TO postgres, service_role;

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

  v_currency := COALESCE(NULLIF(to_jsonb(inv) ->> 'currency', ''), 'USD');
  v_token := public.generate_receipt_token();
  v_expires := now() + interval '7 days';

  UPDATE public.invoice_approvals
    SET status = 'superseded'
  WHERE invoice_id = inv.id
    AND status IN ('pending_verification', 'verified');

  v_version := public.record_invoice_version_bump(inv.id, 'pending_verification', NULL);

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
  v_version integer;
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

  IF approval.status <> 'pending_verification' THEN
    RAISE EXCEPTION 'Only pending approvals can be verified' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO inv FROM public.invoices WHERE id = approval.invoice_id;

  UPDATE public.invoice_approvals
    SET status = 'superseded'
  WHERE invoice_id = inv.id
    AND id <> approval.id
    AND status IN ('pending_verification', 'verified');

  v_version := public.record_invoice_version_bump(inv.id, 'approved', approval.approver_name);

  UPDATE public.invoice_approvals
    SET status = 'verified',
        verified_at = now(),
        version = v_version
  WHERE id = approval.id;

  RETURN jsonb_build_object(
    'ok', true,
    'approval_state', 'approved',
    'version', v_version
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.revoke_invoice_approval (
  p_approval_id uuid,
  p_decision_note text DEFAULT NULL
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  approval public.invoice_approvals%ROWTYPE;
  inv public.invoices%ROWTYPE;
  v_note text := NULLIF(trim(COALESCE(p_decision_note, '')), '');
  v_version integer;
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

  IF approval.status NOT IN ('pending_verification', 'verified') THEN
    RAISE EXCEPTION 'Only active approvals can be changed' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO inv FROM public.invoices WHERE id = approval.invoice_id;

  v_version := public.record_invoice_version_bump(inv.id, 'needs_reapproval', NULL);

  UPDATE public.invoice_approvals
    SET status = 'superseded'
  WHERE invoice_id = inv.id
    AND id <> approval.id
    AND status IN ('pending_verification', 'verified');

  UPDATE public.invoice_approvals
    SET status = 'revoked',
        decision_note = v_note,
        decided_at = now(),
        version = v_version
  WHERE id = approval.id;

  RETURN jsonb_build_object(
    'ok', true,
    'approval_state', 'needs_reapproval',
    'decision_note', v_note,
    'version', v_version
  );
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

  v_currency := COALESCE(NULLIF(to_jsonb(inv) ->> 'currency', ''), 'USD');
  v_token := public.generate_receipt_token();

  UPDATE public.invoice_approvals
    SET status = 'superseded'
  WHERE invoice_id = inv.id
    AND status IN ('pending_verification', 'verified');

  v_version := public.record_invoice_version_bump(inv.id, 'approved', v_name);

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

NOTIFY pgrst, 'reload schema';
