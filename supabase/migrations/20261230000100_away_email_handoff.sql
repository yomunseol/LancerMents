-- Forward-only migration: Pass 5 away-message & notification/task digest email handoff via pg_net + Resend.
-- Strictly enforces an 8-hour cooldown on BOTH email types, initializes existing rows to now()
-- so old backlog never sends, reads resend_api_key strictly from app_settings inside SECURITY DEFINER,
-- escapes all interpolated HTML, and includes RFC 8058 List-Unsubscribe headers using opaque tokens.

CREATE EXTENSION IF NOT EXISTS pg_net;

-- ---------------------------------------------------------------------------
-- 1. Minimal email notification state columns on public.profiles
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email_notifications_enabled boolean NOT NULL DEFAULT true;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email_unsubscribe_token text
    DEFAULT encode(extensions.gen_random_bytes(24), 'hex');

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS last_notification_email_at timestamptz DEFAULT now();

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS last_message_email_at timestamptz DEFAULT now();

-- Backfill existing rows so no pre-existing backlog ever sends and every user has an opaque token.
UPDATE public.profiles
SET email_unsubscribe_token = encode(extensions.gen_random_bytes(24), 'hex')
WHERE email_unsubscribe_token IS NULL OR btrim(email_unsubscribe_token) = '';

UPDATE public.profiles
SET last_notification_email_at = now()
WHERE last_notification_email_at IS NULL;

UPDATE public.profiles
SET last_message_email_at = now()
WHERE last_message_email_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_email_unsubscribe_token_key
  ON public.profiles (email_unsubscribe_token);

-- ---------------------------------------------------------------------------
-- 2. Internal HTML escaping & Resend sender helpers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._lm_escape_html(p_text text)
  RETURNS text
  LANGUAGE sql
  IMMUTABLE
  SET search_path TO 'public'
  AS $function$
  SELECT replace(
    replace(
      replace(
        replace(
          replace(COALESCE(p_text, ''), '&', '&amp;'),
          '<', '&lt;'
        ),
        '>', '&gt;'
      ),
      '"', '&quot;'
    ),
    '''', '&#39;'
  );
$function$;

CREATE OR REPLACE FUNCTION public._lm_email_site_url()
  RETURNS text
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  v_url text;
BEGIN
  SELECT NULLIF(btrim(val), '') INTO v_url
  FROM public.app_settings
  WHERE key IN ('site_url', 'app_url')
  ORDER BY CASE key WHEN 'site_url' THEN 0 ELSE 1 END
  LIMIT 1;

  v_url := rtrim(COALESCE(v_url, 'https://lancerments.online'), '/');
  RETURN v_url;
END;
$function$;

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
      )::text,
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
    || '<body style="margin:0;padding:32px 16px;background-color:#f8f2f6;color:#151115;font-family:-apple-system,BlinkMacSystemFont,''Segoe UI'',Roboto,Helvetica,Arial,sans-serif;">'
    || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">'
    || '<tr><td align="center">'
    || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:540px;background-color:#fdf9fc;border:1px solid #d7c1d0;border-radius:12px;overflow:hidden;">'
    || '<tr><td style="padding:28px 28px 20px 28px;">'
    || '<h1 style="margin:0 0 16px 0;font-size:20px;font-weight:500;line-height:1.35;color:#151115;">' || public._lm_escape_html(p_heading) || '</h1>'
    || COALESCE(p_content_html, '')
    || '<div style="margin:24px 0 0 0;">'
    || '<a href="' || public._lm_escape_html(p_unsubscribe_url) || '" style="display:inline-block;padding:8px 14px;border:1px solid #d7c1d0;border-radius:6px;background-color:#f8f2f6;color:#151115;font-size:13px;font-weight:500;text-decoration:none;">Unsubscribe</a>'
    || '</div>'
    || '</td></tr>'
    || '<tr><td style="padding:14px 28px;border-top:1px solid #d7c1d0;font-size:12px;color:#5e4d57;">'
    || 'LancerMents &bull; support@lancerments.online'
    || '</td></tr>'
    || '</table>'
    || '</td></tr>'
    || '</table>'
    || '</body></html>';
$function$;

-- ---------------------------------------------------------------------------
-- 3. Template A — Notifications / Tasks digest (8-hour strict cooldown)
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
    SELECT label, count(*) OVER () AS total_count
    FROM items
    WHERE NULLIF(btrim(label), '') IS NOT NULL
    ORDER BY sort_date ASC NULLS LAST, sort_created DESC
    LIMIT 25
  LOOP
    v_total := v_rec.total_count::integer;
    v_shown := v_shown + 1;
    v_items_html := v_items_html
      || '<li style="margin:0 0 8px 0;font-size:14px;line-height:1.5;color:#151115;">'
      || public._lm_escape_html(v_rec.label)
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
-- 4. Template B — Unread messages away email (8-hour strict cooldown)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._lm_send_unread_message_email(p_recipient_id uuid)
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
  v_total        integer := 0;
  v_sender_count integer := 0;
  v_sender_id    uuid;
  v_sender_name  text;
  v_shown        integer := 0;
  v_extra        integer := 0;
  v_quotes_html  text := '';
  v_rec          record;
  v_subject      text;
  v_heading      text;
  v_unsub_url    text;
  v_html         text;
  v_key          text;
BEGIN
  IF p_recipient_id IS NULL THEN
    RETURN;
  END IF;

  -- Fast-fail before querying messages if API key is missing/blank.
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
    p.last_message_email_at
  INTO v_email, v_enabled, v_token, v_last_sent_at
  FROM public.profiles p
  LEFT JOIN auth.users u ON u.id = p.id
  WHERE p.id = p_recipient_id;

  IF NOT FOUND OR v_enabled IS DISTINCT FROM true OR v_email IS NULL THEN
    RETURN;
  END IF;

  IF v_last_sent_at IS NOT NULL AND v_last_sent_at > now() - interval '8 hours' THEN
    RETURN;
  END IF;

  -- Count fresh unread messages in unmuted threads for this recipient.
  SELECT
    count(*)::integer,
    count(DISTINCT m.sender_id)::integer,
    min(m.sender_id::text)::uuid
  INTO v_total, v_sender_count, v_sender_id
  FROM public.collab_messages m
  JOIN public.collab_threads t ON t.id = m.thread_id
  WHERE (t.user_a = p_recipient_id OR t.user_b = p_recipient_id)
    AND m.sender_id <> p_recipient_id
    AND m.read_at IS NULL
    AND (
      (t.user_a = p_recipient_id AND COALESCE(t.user_a_muted, false) = false AND m.created_at > COALESCE(t.user_a_last_read_at, '-infinity'::timestamptz))
      OR
      (t.user_b = p_recipient_id AND COALESCE(t.user_b_muted, false) = false AND m.created_at > COALESCE(t.user_b_last_read_at, '-infinity'::timestamptz))
    )
    AND m.created_at > COALESCE(v_last_sent_at, '-infinity'::timestamptz);

  IF v_total = 0 THEN
    RETURN;
  END IF;

  -- Fetch the latest 10 fresh unread messages, displayed oldest-to-newest.
  FOR v_rec IN
    SELECT sub.body
    FROM (
      SELECT m.body, m.created_at
      FROM public.collab_messages m
      JOIN public.collab_threads t ON t.id = m.thread_id
      WHERE (t.user_a = p_recipient_id OR t.user_b = p_recipient_id)
        AND m.sender_id <> p_recipient_id
        AND m.read_at IS NULL
        AND (
          (t.user_a = p_recipient_id AND COALESCE(t.user_a_muted, false) = false AND m.created_at > COALESCE(t.user_a_last_read_at, '-infinity'::timestamptz))
          OR
          (t.user_b = p_recipient_id AND COALESCE(t.user_b_muted, false) = false AND m.created_at > COALESCE(t.user_b_last_read_at, '-infinity'::timestamptz))
        )
        AND m.created_at > COALESCE(v_last_sent_at, '-infinity'::timestamptz)
      ORDER BY m.created_at DESC
      LIMIT 10
    ) sub
    ORDER BY sub.created_at ASC
  LOOP
    v_shown := v_shown + 1;
    v_quotes_html := v_quotes_html
      || '<p style="margin:0 0 8px 0;padding:10px 12px;border-left:2px solid #d7c1d0;background-color:#f8f2f6;border-radius:0 6px 6px 0;font-size:14px;line-height:1.5;color:#151115;">'
      || '&ldquo;' || public._lm_escape_html(v_rec.body) || '&rdquo;'
      || '</p>';
  END LOOP;

  -- Ensure opaque unsubscribe token and atomically claim the 8-hour cooldown slot.
  IF v_token IS NULL OR btrim(v_token) = '' THEN
    v_token := encode(extensions.gen_random_bytes(24), 'hex');
  END IF;

  UPDATE public.profiles
  SET
    last_message_email_at = now(),
    email_unsubscribe_token = v_token
  WHERE id = p_recipient_id
    AND email_notifications_enabled = true
    AND (last_message_email_at IS NULL OR last_message_email_at <= now() - interval '8 hours');

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_sender_count = 1 AND v_sender_id IS NOT NULL THEN
    SELECT COALESCE(
      NULLIF(btrim(n.nickname), ''),
      NULLIF(btrim(p.display_name), ''),
      'Someone'
    )
    INTO v_sender_name
    FROM public.profiles p
    LEFT JOIN public.contact_nicknames n
      ON n.user_id = p_recipient_id AND n.target_user_id = v_sender_id
    WHERE p.id = v_sender_id;

    v_sender_name := COALESCE(v_sender_name, 'Someone');
    v_subject := v_sender_name || ' messaged you while you were away';
    v_heading := v_subject;
  ELSE
    v_subject := 'You have new messages while you were away';
    v_heading := v_subject;
  END IF;

  v_extra := GREATEST(v_total - v_shown, 0);
  IF v_extra > 0 THEN
    v_quotes_html := v_quotes_html
      || '<p style="margin:12px 0 0 0;font-size:13px;color:#5e4d57;">+ '
      || v_extra::text || ' more in LancerMents</p>';
  END IF;

  v_unsub_url := public._lm_email_site_url() || '/api/email/unsubscribe?token=' || v_token;
  v_html := public._lm_wrap_email_card(v_heading, v_quotes_html, v_unsub_url);

  PERFORM public._lm_send_resend_email(v_email, v_subject, v_html, v_unsub_url);
END;
$function$;

-- ---------------------------------------------------------------------------
-- 5. Triggers for fresh new notifications/tasks and collab messages
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._lm_trg_workspace_notification_email()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  v_owner_id uuid;
BEGIN
  IF NEW.workspace_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT w.owner_id INTO v_owner_id
  FROM public.workspaces w
  WHERE w.id = NEW.workspace_id;

  IF v_owner_id IS NOT NULL THEN
    PERFORM public._lm_send_notification_digest(v_owner_id);
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public._lm_trg_collab_message_email()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  v_recipient_id uuid;
  v_muted        boolean := false;
BEGIN
  SELECT
    CASE WHEN t.user_a = NEW.sender_id THEN t.user_b ELSE t.user_a END,
    CASE WHEN t.user_a = NEW.sender_id THEN COALESCE(t.user_b_muted, false) ELSE COALESCE(t.user_a_muted, false) END
  INTO v_recipient_id, v_muted
  FROM public.collab_threads t
  WHERE t.id = NEW.thread_id;

  IF v_recipient_id IS NOT NULL AND v_muted = false THEN
    PERFORM public._lm_send_unread_message_email(v_recipient_id);
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS lm_tasks_notification_email ON public.tasks;
CREATE TRIGGER lm_tasks_notification_email
  AFTER INSERT ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public._lm_trg_workspace_notification_email();

DROP TRIGGER IF EXISTS lm_calendar_events_notification_email ON public.calendar_events;
CREATE TRIGGER lm_calendar_events_notification_email
  AFTER INSERT ON public.calendar_events
  FOR EACH ROW
  EXECUTE FUNCTION public._lm_trg_workspace_notification_email();

DROP TRIGGER IF EXISTS lm_invoices_notification_email ON public.invoices;
CREATE TRIGGER lm_invoices_notification_email
  AFTER INSERT ON public.invoices
  FOR EACH ROW
  EXECUTE FUNCTION public._lm_trg_workspace_notification_email();

DROP TRIGGER IF EXISTS lm_collab_messages_away_email ON public.collab_messages;
CREATE TRIGGER lm_collab_messages_away_email
  AFTER INSERT ON public.collab_messages
  FOR EACH ROW
  EXECUTE FUNCTION public._lm_trg_collab_message_email();

-- ---------------------------------------------------------------------------
-- 6. Lock down EXECUTE privileges on all helper/trigger functions
-- ---------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public._lm_escape_html(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._lm_email_site_url() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._lm_send_resend_email(text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._lm_wrap_email_card(text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._lm_send_notification_digest(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._lm_send_unread_message_email(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._lm_trg_workspace_notification_email() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._lm_trg_collab_message_email() FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public._lm_escape_html(text) TO service_role;
GRANT EXECUTE ON FUNCTION public._lm_email_site_url() TO service_role;
GRANT EXECUTE ON FUNCTION public._lm_send_resend_email(text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public._lm_wrap_email_card(text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public._lm_send_notification_digest(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public._lm_send_unread_message_email(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public._lm_trg_workspace_notification_email() TO service_role;
GRANT EXECUTE ON FUNCTION public._lm_trg_collab_message_email() TO service_role;

NOTIFY pgrst, 'reload schema';
