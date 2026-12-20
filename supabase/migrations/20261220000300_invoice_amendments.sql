-- Invoice amendments and disapproval / request-changes reasons.

ALTER TABLE public.invoice_approvals
  ADD COLUMN IF NOT EXISTS decision_note text,
  ADD COLUMN IF NOT EXISTS decided_at timestamp with time zone;

CREATE TABLE IF NOT EXISTS public.invoice_amendments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.invoices (id) ON DELETE CASCADE,
  version integer NOT NULL,
  amendment_note text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT invoice_amendments_pkey PRIMARY KEY (id)
);

CREATE INDEX IF NOT EXISTS invoice_amendments_invoice_idx
  ON public.invoice_amendments (invoice_id, version DESC, created_at DESC);

ALTER TABLE public.invoice_amendments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "invoice_amendments_owner_select" ON public.invoice_amendments;
CREATE POLICY "invoice_amendments_owner_select" ON public.invoice_amendments
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1
    FROM public.invoices i
    JOIN public.workspaces w ON w.id = i.workspace_id
    WHERE i.id = invoice_amendments.invoice_id
      AND w.owner_id = auth.uid()
  ));

DROP POLICY IF EXISTS "invoice_amendments_owner_insert" ON public.invoice_amendments;
CREATE POLICY "invoice_amendments_owner_insert" ON public.invoice_amendments
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1
    FROM public.invoices i
    JOIN public.workspaces w ON w.id = i.workspace_id
    WHERE i.id = invoice_amendments.invoice_id
      AND w.owner_id = auth.uid()
  ));

REVOKE ALL ON TABLE public.invoice_amendments FROM anon;
GRANT SELECT, INSERT ON TABLE public.invoice_amendments TO authenticated;
GRANT ALL ON TABLE public.invoice_amendments TO service_role;

DROP FUNCTION IF EXISTS public.revoke_invoice_approval(uuid);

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
  v_state text := 'none';
  v_note text := NULLIF(trim(COALESCE(p_decision_note, '')), '');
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
    SET status = 'revoked',
        decision_note = v_note,
        decided_at = now()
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
    ELSE
      v_state := 'needs_reapproval';
    END IF;

    UPDATE public.invoices
      SET approval_state = v_state,
          approved_at = CASE WHEN v_state = 'approved' THEN approved_at ELSE NULL END,
          approved_by = CASE WHEN v_state = 'approved' THEN approved_by ELSE NULL END
    WHERE id = approval.invoice_id;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'approval_state', v_state,
    'decision_note', v_note
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.revoke_invoice_approval(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.revoke_invoice_approval(uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.log_invoice_amendment (
  p_invoice_id uuid,
  p_amendment_note text DEFAULT NULL
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  inv public.invoices%ROWTYPE;
  v_note text := NULLIF(trim(COALESCE(p_amendment_note, '')), '');
  v_row public.invoice_amendments%ROWTYPE;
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

  INSERT INTO public.invoice_amendments (invoice_id, version, amendment_note)
  VALUES (inv.id, COALESCE(inv.current_version, 1), v_note)
  RETURNING * INTO v_row;

  RETURN jsonb_build_object(
    'id', v_row.id,
    'version', v_row.version,
    'amendment_note', v_row.amendment_note,
    'created_at', v_row.created_at
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.log_invoice_amendment(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_invoice_amendment(uuid, text) TO authenticated, service_role;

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
    'latest_approval_note', latest.approver_note,
    'disapproval_note', decision_approval.decision_note,
    'disapproval_at', decision_approval.decided_at,
    'amendment_note', latest_amendment.amendment_note,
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
           a.approver_note,
           a.status,
           a.submitted_at
    FROM public.invoice_approvals a
    WHERE a.invoice_id = i.id
      AND a.version = COALESCE(i.current_version, 1)
      AND a.status IN ('pending_verification', 'verified')
    ORDER BY a.submitted_at DESC
    LIMIT 1
  ) latest ON true
  LEFT JOIN LATERAL (
    SELECT a.decision_note,
           a.decided_at
    FROM public.invoice_approvals a
    WHERE a.invoice_id = i.id
      AND a.version = COALESCE(i.current_version, 1)
      AND a.status = 'revoked'
      AND a.decision_note IS NOT NULL
    ORDER BY COALESCE(a.decided_at, a.submitted_at) DESC
    LIMIT 1
  ) decision_approval ON true
  LEFT JOIN LATERAL (
    SELECT am.amendment_note
    FROM public.invoice_amendments am
    WHERE am.invoice_id = i.id
      AND am.version = COALESCE(i.current_version, 1)
    ORDER BY am.created_at DESC
    LIMIT 1
  ) latest_amendment ON true
  WHERE i.share_token = trim(p_token)
    AND i.share_enabled = true
  LIMIT 1;

  RETURN result;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_shared_invoice(text) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
