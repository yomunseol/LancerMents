-- Forward-only migration: Polish Pass 5 Resend email functions.
--   1. Pass body as jsonb (no ::text cast) to net.http_post in _lm_send_resend_email.
--   2. Redesign _lm_wrap_email_card (Signature Mauve light) with an understated inline
--      Unsubscribe link in the footer instead of a large button.
--   3. Include formatted due dates on tasks and invoices (and event date) in
--      _lm_send_notification_digest while keeping the strict 8-hour cooldown and guards.

-- ---------------------------------------------------------------------------
-- 1. _lm_send_resend_email: pass jsonb body (no ::text cast)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._lm_send_resend_email(
  p_to              text,
  p_subject         text,
  p_html            text,
  p_unsubscribe_url text
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  v_key text;
BEGIN
  IF p_to IS NULL OR btrim(p_to) = '' THEN
    RETURN;
  END IF;

  SELECT NULLIF(btrim(val), '') INTO v_key
  FROM public.app_settings
  WHERE key = 'resend_api_key'
  LIMIT 1;

  IF v_key IS NULL THEN
    RETURN;
  END IF;

  BEGIN
    PERFORM net.http_post(
      url := 'https://api.resend.com/emails',
      body := jsonb_build_object(
        'from', 'LancerMents <support@lancerments.online>',
        'to', jsonb_build_array(btrim(p_to)),
        'subject', COALESCE(p_subject, ''),
        'html', COALESCE(p_html, ''),
        'headers', jsonb_build_object(
          'List-Unsubscribe', '<' || p_unsubscribe_url || '>',
          'List-Unsubscribe-Post', 'List-Unsubscribe=One-Click'
        )
      ),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || v_key
      )
    );
  EXCEPTION WHEN OTHERS THEN
    -- Never block the underlying database insert if HTTP dispatch fails.
    NULL;
  END;
END;
$function$;

-- ---------------------------------------------------------------------------
-- 2. _lm_wrap_email_card: refined Signature Mauve light card + quiet footer link
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._lm_wrap_email_card(
  p_heading         text,
  p_content_html    text,
  p_unsubscribe_url text
)
  RETURNS text
  LANGUAGE sql
  IMMUTABLE
  SET search_path TO 'public'
  AS $function$
  SELECT '<!doctype html>'
    || '<html lang="en">'
    || '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>'
    || '<body style="margin:0;padding:36px 16px;background-color:#f8f2f6;color:#151115;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">'
    || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">'
    || '<tr><td align="center">'
    || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background-color:#fdf9fc;border:1px solid #d7c1d0;border-radius:14px;overflow:hidden;">'
    || '<tr><td style="padding:32px 32px 26px 32px;">'
    || '<h1 style="margin:0 0 18px 0;font-size:20px;font-weight:500;line-height:1.35;letter-spacing:-0.02em;color:#151115;">'
    || public._lm_escape_html(p_heading)
    || '</h1>'
    || COALESCE(p_content_html, '')
    || '</td></tr>'
    || '<tr><td style="padding:16px 32px;border-top:1px solid #d7c1d0;font-size:12px;line-height:1.5;color:#5e4d57;">'
    || 'LancerMents &bull; support@lancerments.online &bull; '
    || '<a href="' || public._lm_escape_html(p_unsubscribe_url) || '" style="font-size:12px;color:#5e4d57;text-decoration:underline;text-underline-offset:2px;">Unsubscribe</a>'
    || '</td></tr>'
    || '</table>'
    || '</td></tr>'
    || '</table>'
    || '</body></html>';
$function$;

-- ---------------------------------------------------------------------------
-- 3. _lm_send_notification_digest: include due dates on tasks & invoices
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._lm_send_notification_digest(p_user_id uuid)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  v_email        text;
  v_enabled      boolean;
  v_token        text;
  v_last_sent_at timestamptz;
  v_items_html   text := '';
  v_total        integer := 0;
  v_shown        integer := 0;
  v_extra        integer := 0;
  v_rec          record;
  v_date_html    text;
  v_unsub_url    text;
  v_html         text;
  v_subject      text := E'What\u2019s coming up on LancerMents';
  v_heading      text := E'What\u2019s coming up:';
  v_key          text;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN;
  END IF;

  -- Fast-fail before querying items if API key is missing/blank.
  SELECT NULLIF(btrim(val), '') INTO v_key
  FROM public.app_settings
  WHERE key = 'resend_api_key'
  LIMIT 1;
  IF v_key IS NULL THEN
    RETURN;
  END IF;

  SELECT
    COALESCE(NULLIF(btrim(u.email), ''), NULLIF(btrim(p.email), '')),
    p.email_notifications_enabled,
    p.email_unsubscribe_token,
    p.last_notification_email_at
  INTO v_email, v_enabled, v_token, v_last_sent_at
  FROM public.profiles p
  LEFT JOIN auth.users u ON u.id = p.id
  WHERE p.id = p_user_id;

  IF NOT FOUND OR v_enabled IS DISTINCT FROM true OR v_email IS NULL THEN
    RETURN;
  END IF;

  IF v_last_sent_at IS NOT NULL AND v_last_sent_at > now() - interval '8 hours' THEN
    RETURN;
  END IF;

  -- Collect upcoming/due non-dismissed tasks, calendar events, and unpaid invoices
  -- owned by this user across their workspaces.
  FOR v_rec IN
    WITH items AS (
      SELECT
        'task'::text AS kind,
        t.title AS label,
        t.due_date AS sort_date,
        t.created_at AS sort_created
      FROM public.tasks t
      JOIN public.workspaces w ON w.id = t.workspace_id
      WHERE w.owner_id = p_user_id
        AND COALESCE(t.is_completed, false) = false
        AND (
          (t.due_date IS NOT NULL AND t.due_date <= CURRENT_DATE + 3)
          OR (v_last_sent_at IS NOT NULL AND t.created_at > v_last_sent_at)
        )
        AND NOT EXISTS (
          SELECT 1 FROM public.dismissed_notifications dn
          WHERE dn.user_id = p_user_id AND dn.alert_key = 'task-' || t.id::text
        )

      UNION ALL

      SELECT
        'event'::text AS kind,
        CASE
          WHEN e.start_time IS NOT NULL AND btrim(e.start_time) <> ''
            THEN btrim(e.start_time) || ' ' || e.title
          ELSE e.title
        END AS label,
        e.event_date AS sort_date,
        e.created_at AS sort_created
      FROM public.calendar_events e
      JOIN public.workspaces w ON w.id = e.workspace_id
      WHERE w.owner_id = p_user_id
        AND e.event_date BETWEEN CURRENT_DATE AND CURRENT_DATE + 3
        AND NOT EXISTS (
          SELECT 1 FROM public.dismissed_notifications dn
          WHERE dn.user_id = p_user_id AND dn.alert_key = 'event-' || e.id::text
        )

      UNION ALL

      SELECT
        'invoice'::text AS kind,
        COALESCE(NULLIF(btrim(i.number), ''), 'LM-' || upper(substr(replace(i.id::text, '-', ''), 1, 6))) AS label,
        i.due_date AS sort_date,
        i.created_at AS sort_created
      FROM public.invoices i
      JOIN public.workspaces w ON w.id = i.workspace_id
      WHERE w.owner_id = p_user_id
        AND COALESCE(i.status, 'draft') NOT IN ('paid', 'archived')
        AND i.due_date IS NOT NULL
        AND i.due_date <= CURRENT_DATE + 3
        AND NOT EXISTS (
          SELECT 1 FROM public.dismissed_notifications dn
          WHERE dn.user_id = p_user_id AND dn.alert_key = 'invoice-' || i.id::text
        )
    )
    SELECT
      kind,
      label,
      CASE
        WHEN sort_date IS NOT NULL THEN to_char(sort_date, 'Mon FMDD')
        ELSE NULL
      END AS due_label,
      count(*) OVER () AS total_count
    FROM items
    WHERE NULLIF(btrim(label), '') IS NOT NULL
    ORDER BY sort_date ASC NULLS LAST, sort_created DESC
    LIMIT 25
  LOOP
    v_total := v_rec.total_count::integer;
    v_shown := v_shown + 1;

    IF v_rec.due_label IS NOT NULL AND v_rec.kind IN ('task', 'invoice') THEN
      v_date_html := ' <span style="color:#5e4d57;">&mdash; Due '
        || public._lm_escape_html(v_rec.due_label)
        || '</span>';
    ELSIF v_rec.due_label IS NOT NULL THEN
      v_date_html := ' <span style="color:#5e4d57;">&mdash; '
        || public._lm_escape_html(v_rec.due_label)
        || '</span>';
    ELSE
      v_date_html := '';
    END IF;

    v_items_html := v_items_html
      || '<li style="margin:0 0 10px 0;font-size:14px;line-height:1.5;color:#151115;">'
      || public._lm_escape_html(v_rec.label)
      || v_date_html
      || '</li>';
  END LOOP;

  IF v_shown = 0 THEN
    RETURN;
  END IF;

  -- Ensure opaque unsubscribe token and atomically claim the 8-hour cooldown slot.
  IF v_token IS NULL OR btrim(v_token) = '' THEN
    v_token := encode(extensions.gen_random_bytes(24), 'hex');
  END IF;

  UPDATE public.profiles
  SET
    last_notification_email_at = now(),
    email_unsubscribe_token = v_token
  WHERE id = p_user_id
    AND email_notifications_enabled = true
    AND (last_notification_email_at IS NULL OR last_notification_email_at <= now() - interval '8 hours');

  IF NOT FOUND THEN
    RETURN;
  END IF;

  v_extra := GREATEST(v_total - v_shown, 0);
  v_items_html := '<ul style="margin:0;padding:0 0 0 20px;">' || v_items_html || '</ul>';
  IF v_extra > 0 THEN
    v_items_html := v_items_html
      || '<p style="margin:12px 0 0 0;font-size:13px;color:#5e4d57;">+ '
      || v_extra::text || ' more in LancerMents</p>';
  END IF;

  v_unsub_url := public._lm_email_site_url() || '/api/email/unsubscribe?token=' || v_token;
  v_html := public._lm_wrap_email_card(v_heading, v_items_html, v_unsub_url);

  PERFORM public._lm_send_resend_email(v_email, v_subject, v_html, v_unsub_url);
END;
$function$;

-- ---------------------------------------------------------------------------
-- 4. Maintain strict EXECUTE privileges
-- ---------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public._lm_send_resend_email(text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._lm_wrap_email_card(text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._lm_send_notification_digest(uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public._lm_send_resend_email(text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public._lm_wrap_email_card(text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public._lm_send_notification_digest(uuid) TO service_role;

NOTIFY pgrst, 'reload schema';
