-- Version snapshots and rollback-as-new-version support.

CREATE TABLE IF NOT EXISTS public.invoice_versions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.invoices (id) ON DELETE CASCADE,
  version integer NOT NULL,
  amount_snapshot numeric NOT NULL DEFAULT 0,
  currency_snapshot text NOT NULL DEFAULT 'USD',
  due_date_snapshot date,
  line_items_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb,
  change_note text,
  rollback_of_version integer,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT invoice_versions_pkey PRIMARY KEY (id),
  CONSTRAINT invoice_versions_invoice_version_key UNIQUE (invoice_id, version)
);

CREATE INDEX IF NOT EXISTS invoice_versions_invoice_idx
  ON public.invoice_versions (invoice_id, version DESC, created_at DESC);

ALTER TABLE public.invoice_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "invoice_versions_owner_select" ON public.invoice_versions;
CREATE POLICY "invoice_versions_owner_select" ON public.invoice_versions
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1
    FROM public.invoices i
    JOIN public.workspaces w ON w.id = i.workspace_id
    WHERE i.id = invoice_versions.invoice_id
      AND w.owner_id = auth.uid()
  ));

REVOKE ALL ON TABLE public.invoice_versions FROM anon;
GRANT SELECT ON TABLE public.invoice_versions TO authenticated;
GRANT ALL ON TABLE public.invoice_versions TO service_role;

-- Backfill the current snapshot for every existing invoice.
INSERT INTO public.invoice_versions (
  invoice_id,
  version,
  amount_snapshot,
  currency_snapshot,
  due_date_snapshot,
  line_items_snapshot
)
SELECT
  i.id,
  COALESCE(i.current_version, 1),
  COALESCE(i.amount, 0),
  COALESCE(NULLIF(to_jsonb(i) ->> 'currency', ''), 'USD'),
  i.due_date,
  COALESCE(i.line_items, '[]'::jsonb)
FROM public.invoices i
ON CONFLICT (invoice_id, version) DO NOTHING;

-- Backfill historical approval versions where snapshot details exist.
INSERT INTO public.invoice_versions (
  invoice_id,
  version,
  amount_snapshot,
  currency_snapshot,
  due_date_snapshot,
  line_items_snapshot
)
SELECT DISTINCT ON (a.invoice_id, a.version)
  a.invoice_id,
  a.version,
  a.amount_snapshot,
  COALESCE(a.currency_snapshot, 'USD'),
  a.due_date_snapshot,
  '[]'::jsonb
FROM public.invoice_approvals a
ORDER BY a.invoice_id, a.version, a.submitted_at ASC
ON CONFLICT (invoice_id, version) DO NOTHING;

-- Attach existing amendment notes to matching version snapshots.
UPDATE public.invoice_versions v
SET change_note = am.amendment_note
FROM (
  SELECT DISTINCT ON (invoice_id, version)
    invoice_id,
    version,
    amendment_note
  FROM public.invoice_amendments
  WHERE amendment_note IS NOT NULL
  ORDER BY invoice_id, version, created_at DESC
) am
WHERE v.invoice_id = am.invoice_id
  AND v.version = am.version
  AND v.change_note IS NULL;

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

    INSERT INTO public.invoice_versions (
      invoice_id,
      version,
      amount_snapshot,
      currency_snapshot,
      due_date_snapshot,
      line_items_snapshot
    )
    VALUES (
      NEW.id,
      NEW.current_version,
      COALESCE(NEW.amount, 0),
      COALESCE(NULLIF(to_jsonb(NEW) ->> 'currency', ''), 'USD'),
      NEW.due_date,
      COALESCE(NEW.line_items, '[]'::jsonb)
    )
    ON CONFLICT (invoice_id, version) DO UPDATE
      SET amount_snapshot = EXCLUDED.amount_snapshot,
          currency_snapshot = EXCLUDED.currency_snapshot,
          due_date_snapshot = EXCLUDED.due_date_snapshot,
          line_items_snapshot = EXCLUDED.line_items_snapshot;
  END IF;

  RETURN NEW;
END;
$function$;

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
  v_version integer;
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

  v_version := COALESCE(inv.current_version, 1);

  INSERT INTO public.invoice_amendments (invoice_id, version, amendment_note)
  VALUES (inv.id, v_version, v_note)
  RETURNING * INTO v_row;

  INSERT INTO public.invoice_versions (
    invoice_id,
    version,
    amount_snapshot,
    currency_snapshot,
    due_date_snapshot,
    line_items_snapshot,
    change_note
  )
  VALUES (
    inv.id,
    v_version,
    COALESCE(inv.amount, 0),
    COALESCE(NULLIF(to_jsonb(inv) ->> 'currency', ''), 'USD'),
    inv.due_date,
    COALESCE(inv.line_items, '[]'::jsonb),
    v_note
  )
  ON CONFLICT (invoice_id, version) DO UPDATE
    SET change_note = COALESCE(EXCLUDED.change_note, public.invoice_versions.change_note);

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

CREATE OR REPLACE FUNCTION public.rollback_invoice_version (
  p_invoice_id uuid,
  p_target_version integer,
  p_note text DEFAULT NULL
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  inv public.invoices%ROWTYPE;
  target public.invoice_versions%ROWTYPE;
  v_old_version integer;
  v_new_version integer;
  v_note text := NULLIF(trim(COALESCE(p_note, '')), '');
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

  SELECT * INTO target
  FROM public.invoice_versions
  WHERE invoice_id = inv.id
    AND version = p_target_version
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Version % not found', p_target_version USING ERRCODE = 'P0002';
  END IF;

  v_old_version := COALESCE(inv.current_version, 1);
  IF p_target_version = v_old_version THEN
    RAISE EXCEPTION 'Already on version %', p_target_version USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.invoices
    SET amount = target.amount_snapshot,
        line_items = COALESCE(target.line_items_snapshot, '[]'::jsonb),
        due_date = target.due_date_snapshot
  WHERE id = inv.id;

  SELECT COALESCE(current_version, v_old_version)
    INTO v_new_version
  FROM public.invoices
  WHERE id = inv.id;

  IF v_new_version = v_old_version THEN
    v_new_version := v_old_version + 1;
    UPDATE public.invoices
      SET current_version = v_new_version,
          approval_state = 'needs_reapproval',
          approved_at = NULL,
          approved_by = NULL
    WHERE id = inv.id;

    UPDATE public.invoice_approvals
      SET status = 'superseded'
    WHERE invoice_id = inv.id
      AND version = v_old_version
      AND status IN ('verified', 'pending_verification');
  END IF;

  UPDATE public.invoices
    SET approval_state = 'needs_reapproval',
        approved_at = NULL,
        approved_by = NULL
  WHERE id = inv.id;

  UPDATE public.invoice_approvals
    SET status = 'superseded'
  WHERE invoice_id = inv.id
    AND status IN ('verified', 'pending_verification');

  INSERT INTO public.invoice_versions (
    invoice_id,
    version,
    amount_snapshot,
    currency_snapshot,
    due_date_snapshot,
    line_items_snapshot,
    change_note,
    rollback_of_version
  )
  VALUES (
    inv.id,
    v_new_version,
    target.amount_snapshot,
    COALESCE(target.currency_snapshot, 'USD'),
    target.due_date_snapshot,
    COALESCE(target.line_items_snapshot, '[]'::jsonb),
    v_note,
    p_target_version
  )
  ON CONFLICT (invoice_id, version) DO UPDATE
    SET rollback_of_version = EXCLUDED.rollback_of_version,
        change_note = COALESCE(EXCLUDED.change_note, public.invoice_versions.change_note);

  RETURN jsonb_build_object(
    'ok', true,
    'version', v_new_version,
    'rollback_of_version', p_target_version,
    'approval_state', 'needs_reapproval'
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.rollback_invoice_version(uuid, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rollback_invoice_version(uuid, integer, text) TO authenticated, service_role;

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
    'amendment_note', latest_version.change_note,
    'rollback_of_version', latest_version.rollback_of_version,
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
    SELECT v.change_note,
           v.rollback_of_version
    FROM public.invoice_versions v
    WHERE v.invoice_id = i.id
      AND v.version = COALESCE(i.current_version, 1)
    ORDER BY v.created_at DESC
    LIMIT 1
  ) latest_version ON true
  WHERE i.share_token = trim(p_token)
    AND i.share_enabled = true
  LIMIT 1;

  RETURN result;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_shared_invoice(text) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
