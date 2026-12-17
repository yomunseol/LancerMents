SET local check_function_bodies = off;

CREATE EXTENSION "pg_net" SCHEMA "public";

CREATE TABLE "public"."app_settings" (
  "key" text NOT NULL,
  "val" text NOT NULL,
  CONSTRAINT "app_settings_pkey" PRIMARY KEY (key)
);

ALTER TABLE "public"."app_settings"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."auth_otp_codes" (
  "id"         uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "user_id"    uuid                     NOT NULL,
  "code_hash"  text                     NOT NULL,
  "attempts"   integer                  DEFAULT 0,
  "used"       boolean                  DEFAULT false,
  "expires_at" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "auth_otp_codes_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."auth_otp_codes"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."calendar_events" (
  "id"           uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "workspace_id" uuid                     NOT NULL,
  "client_id"    uuid,
  "title"        text                     NOT NULL,
  "event_date"   date                     NOT NULL,
  "start_time"   text,
  "category"     text                     NOT NULL DEFAULT 'important'::text,
  "notes"        text,
  "created_at"   timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "calendar_events_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."calendar_events"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."clients" (
  "id"                uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "workspace_id"      uuid,
  "name"              text                     NOT NULL,
  "email"             text,
  "status"            text                     DEFAULT 'active'::text,
  "address_lat"       numeric,
  "address_lng"       numeric,
  "created_at"        timestamp with time zone DEFAULT now(),
  "address"           text,
  "created_by"        uuid,
  "linked_profile_id" uuid,
  "relationship_type" text                     NOT NULL DEFAULT 'client'::text,
  CONSTRAINT "clients_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."clients"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."collab_messages" (
  "id"         uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "thread_id"  uuid                     NOT NULL,
  "sender_id"  uuid                     NOT NULL,
  "body"       text                     NOT NULL,
  "attachment" jsonb,
  "read_at"    timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "collab_messages_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."collab_messages"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."collab_threads" (
  "id"                  uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "user_a"              uuid                     NOT NULL,
  "user_b"              uuid                     NOT NULL,
  "last_message_text"   text,
  "last_message_at"     timestamp with time zone NOT NULL DEFAULT now(),
  "created_at"          timestamp with time zone NOT NULL DEFAULT now(),
  "user_a_last_read_at" timestamp with time zone NOT NULL DEFAULT now(),
  "user_b_last_read_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "collab_threads_pkey" PRIMARY KEY (id),
  CONSTRAINT "collab_threads_user_a_user_b_key" UNIQUE (user_a, user_b)
);

ALTER TABLE "public"."collab_threads"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."contact_nicknames" (
  "user_id"        uuid                     NOT NULL,
  "target_user_id" uuid                     NOT NULL,
  "nickname"       text                     NOT NULL,
  "updated_at"     timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "contact_nicknames_pkey" PRIMARY KEY (user_id, target_user_id)
);

ALTER TABLE "public"."contact_nicknames"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."crm_deals" (
  "id"           uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "pipeline_id"  uuid,
  "title"        text                     NOT NULL,
  "value"        numeric(10,2),
  "stage"        text                     DEFAULT 'lead'::text,
  "client_email" text,
  "created_at"   timestamp with time zone DEFAULT now(),
  CONSTRAINT "crm_deals_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."crm_deals"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."crm_pipelines" (
  "id"           uuid NOT NULL DEFAULT gen_random_uuid(),
  "workspace_id" uuid,
  "name"         text NOT NULL DEFAULT 'Sales Pipeline'::text,
  CONSTRAINT "crm_pipelines_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."crm_pipelines"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."deals" (
  "id"           uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "workspace_id" uuid,
  "client_id"    uuid,
  "title"        text                     NOT NULL,
  "value"        numeric                  DEFAULT 0,
  "stage"        text                     DEFAULT 'lead'::text,
  "created_at"   timestamp with time zone DEFAULT now(),
  CONSTRAINT "deals_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."deals"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."dismissed_notifications" (
  "user_id"      uuid                     NOT NULL,
  "alert_key"    text                     NOT NULL,
  "dismissed_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "dismissed_notifications_pkey" PRIMARY KEY (user_id, alert_key)
);

ALTER TABLE "public"."dismissed_notifications"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."docs_feedback" (
  "id"         uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "page"       text                     NOT NULL,
  "helpful"    boolean                  NOT NULL,
  "user_id"    uuid,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "docs_feedback_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."docs_feedback"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."email_i18n" (
  "locale"  text    NOT NULL,
  "rtl"     boolean DEFAULT false,
  "subject" text,
  "body"    text,
  "expires" text,
  "ignore"  text,
  CONSTRAINT "email_i18n_pkey" PRIMARY KEY (LOCALE)
);

ALTER TABLE "public"."email_i18n"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."guest_chat_messages" (
  "id"          uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "room_id"     uuid                     NOT NULL,
  "sender_role" text                     NOT NULL,
  "sender_name" text                     NOT NULL,
  "body"        text                     NOT NULL DEFAULT ''::text,
  "attachment"  jsonb,
  "created_at"  timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "guest_chat_messages_pkey" PRIMARY KEY (id),
  CONSTRAINT "guest_chat_messages_sender_role_check" CHECK ((sender_role = ANY (ARRAY['owner'::text, 'guest'::text])))
);

ALTER TABLE "public"."guest_chat_messages"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."guest_chat_rooms" (
  "id"                 uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "workspace_id"       uuid                     NOT NULL,
  "owner_id"           uuid                     NOT NULL,
  "client_id"          uuid,
  "room_code"          text                     NOT NULL DEFAULT ('fc'::text || substr(replace((gen_random_uuid())::text, '-'::text, ''::text), 1, 8)),
  "title"              text                     NOT NULL DEFAULT 'Client Temp-Chat'::text,
  "guest_name"         text,
  "is_active"          boolean                  NOT NULL DEFAULT true,
  "owner_last_read_at" timestamp with time zone NOT NULL DEFAULT now(),
  "last_message_text"  text,
  "last_message_at"    timestamp with time zone NOT NULL DEFAULT now(),
  "created_at"         timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "guest_chat_rooms_pkey" PRIMARY KEY (id),
  CONSTRAINT "guest_chat_rooms_room_code_key" UNIQUE (room_code)
);

ALTER TABLE "public"."guest_chat_rooms"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."invoices" (
  "id"            uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "workspace_id"  uuid,
  "client_id"     uuid,
  "amount"        numeric                  DEFAULT 0,
  "status"        text                     DEFAULT 'draft'::text,
  "due_date"      date,
  "created_at"    timestamp with time zone DEFAULT now(),
  "number"        text,
  "line_items"    jsonb                    NOT NULL DEFAULT '[]'::jsonb,
  "issue_date"    date,
  "notes"         text,
  "share_token"   text,
  "share_enabled" boolean                  NOT NULL DEFAULT false,
  "approved_at"   timestamp with time zone,
  "approved_by"   text,
  CONSTRAINT "invoices_pkey" PRIMARY KEY (id),
  CONSTRAINT "invoices_share_token_key" UNIQUE (share_token)
);

ALTER TABLE "public"."invoices"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."metrics" (
  "id"           uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "workspace_id" uuid,
  "metric_type"  text                     NOT NULL,
  "value"        numeric                  NOT NULL,
  "recorded_on"  date                     NOT NULL,
  "created_at"   timestamp with time zone DEFAULT now(),
  CONSTRAINT "metrics_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."metrics"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."notes" (
  "id"                uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "workspace_id"      uuid,
  "title"             text,
  "content"           text,
  "pinned"            boolean                  DEFAULT false,
  "note_type"         text                     DEFAULT 'scratch'::text,
  "linked_client_id"  uuid,
  "linked_deal_id"    uuid,
  "updated_at"        timestamp with time zone DEFAULT now(),
  "linked_invoice_id" uuid,
  "is_docked"         boolean                  NOT NULL DEFAULT false,
  CONSTRAINT "notes_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."notes"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."organizer_items" (
  "id"              uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "workspace_id"    uuid                     NOT NULL,
  "client_id"       uuid,
  "title"           text                     NOT NULL,
  "category"        text                     NOT NULL DEFAULT 'Deliverable'::text,
  "rate"            numeric(12,2)            NOT NULL DEFAULT 0,
  "status"          text                     NOT NULL DEFAULT 'Planned'::text,
  "notes"           text,
  "created_at"      timestamp with time zone NOT NULL DEFAULT now(),
  "due_date"        date,
  "additional_info" text,
  CONSTRAINT "organizer_items_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."organizer_items"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."profiles" (
  "id"                 uuid                     NOT NULL,
  "email"              text,
  "business_type"      text,
  "plan_type"          text                     DEFAULT 'free_beta'::text,
  "created_at"         timestamp with time zone DEFAULT now(),
  "display_name"       text,
  "mfa_method"         text                     DEFAULT 'none'::text,
  "locale"             text                     DEFAULT 'en'::text,
  "available_for_chat" boolean                  NOT NULL DEFAULT false,
  "collab_code"        text                     DEFAULT encode(extensions.gen_random_bytes(5), 'hex'::text),
  CONSTRAINT "profiles_collab_code_key" UNIQUE (collab_code),
  CONSTRAINT "profiles_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."profiles"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."saved_collaborators" (
  "user_id"        uuid                     NOT NULL,
  "target_user_id" uuid                     NOT NULL,
  "created_at"     timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "saved_collaborators_pkey" PRIMARY KEY (user_id, target_user_id)
);

ALTER TABLE "public"."saved_collaborators"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."session_2fa" (
  "session_id"  text                     NOT NULL,
  "user_id"     uuid                     NOT NULL,
  "method"      text                     NOT NULL,
  "verified_at" timestamp with time zone DEFAULT now(),
  "enabled"     boolean                  NOT NULL DEFAULT false,
  "updated_at"  timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "session_2fa_pkey" PRIMARY KEY (session_id)
);

ALTER TABLE "public"."session_2fa"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."session_ledger" (
  "session_id"  text                     NOT NULL,
  "user_id"     uuid                     NOT NULL,
  "device"      text,
  "browser"     text,
  "os"          text,
  "location"    text,
  "ip"          text,
  "last_active" timestamp with time zone DEFAULT now(),
  "created_at"  timestamp with time zone DEFAULT now(),
  "revoked"     boolean                  DEFAULT false,
  CONSTRAINT "session_ledger_pkey" PRIMARY KEY (session_id)
);

ALTER TABLE "public"."session_ledger"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."spreadsheets" (
  "id"           uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "workspace_id" uuid,
  "name"         text                     NOT NULL,
  "data"         jsonb                    DEFAULT '{}'::jsonb,
  "updated_at"   timestamp with time zone DEFAULT now(),
  CONSTRAINT "spreadsheets_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."spreadsheets"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."task_groups" (
  "id"         uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "user_id"    uuid                     NOT NULL,
  "name"       text                     NOT NULL,
  "position"   integer                  NOT NULL DEFAULT 0,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "task_groups_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."task_groups"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."tasks" (
  "id"           uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "workspace_id" uuid,
  "title"        text                     NOT NULL,
  "is_completed" boolean                  DEFAULT false,
  "due_date"     date,
  "created_at"   timestamp with time zone DEFAULT now(),
  "group_id"     uuid,
  CONSTRAINT "tasks_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."tasks"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."workspaces" (
  "id"         uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "owner_id"   uuid,
  "name"       text                     NOT NULL,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "workspaces_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."workspaces"
  ENABLE ROW LEVEL SECURITY;

CREATE TYPE "public"."subscription_status" AS ENUM (
  'active',
  'past_due',
  'canceled',
  'trialing'
);

CREATE TYPE "public"."subscription_tier" AS ENUM (
  'basic',
  'plus',
  'pro'
);

CREATE OR REPLACE FUNCTION public.approve_shared_invoice (
  p_token         text,
  p_approver_name text DEFAULT 'Client'::text
)
  RETURNS boolean
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
BEGIN
  UPDATE public.invoices
  SET approved_at = COALESCE(approved_at, now()),
      approved_by = COALESCE(NULLIF(trim(p_approver_name), ''), 'Client')
  WHERE share_token = trim(p_token)
    AND share_enabled = true;

  RETURN FOUND;
END;
$function$;

CREATE OR REPLACE FUNCTION public.assign_invoice_number()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  AS $function$
begin
  if new.number is null or new.number = '' then
    new.number := 'LM-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.check_2fa (
  p_session_id text
)
  RETURNS boolean
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
begin
  if (select mfa_method from public.profiles where id = auth.uid()) = 'none' then return true; end if;
  return exists (select 1 from session_2fa where session_id = p_session_id and user_id = auth.uid());
end $function$;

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

CREATE OR REPLACE FUNCTION public.get_guest_chat_room (
  p_code text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  room_row record;
  msgs jsonb;
BEGIN
  SELECT r.*, COALESCE(p.display_name, w.name, 'LancerMents') AS owner_name
  INTO room_row
  FROM public.guest_chat_rooms r
  LEFT JOIN public.workspaces w ON w.id = r.workspace_id
  LEFT JOIN public.profiles p ON p.id = r.owner_id
  WHERE lower(r.room_code) = lower(trim(p_code))
    AND r.is_active = true
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', m.id,
      'sender_role', m.sender_role,
      'sender_name', m.sender_name,
      'body', m.body,
      'attachment', m.attachment,
      'created_at', m.created_at
    ) ORDER BY m.created_at ASC
  ), '[]'::jsonb)
  INTO msgs
  FROM public.guest_chat_messages m
  WHERE m.room_id = room_row.id;

  RETURN jsonb_build_object(
    'id', room_row.id,
    'room_code', room_row.room_code,
    'title', room_row.title,
    'guest_name', room_row.guest_name,
    'owner_name', room_row.owner_name,
    'messages', msgs
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_max_workspaces (
  tier public.subscription_tier
)
  RETURNS integer
  LANGUAGE sql
  STABLE
  AS $function$
  SELECT CASE tier
    WHEN 'basic' THEN 1
    WHEN 'plus' THEN 2
    WHEN 'pro' THEN 5
    ELSE 0
  END;
$function$;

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
    'client_name', c.name,
    'sender_name', COALESCE(p.display_name, w.name, 'LancerMents')
  )
  INTO result
  FROM public.invoices i
  LEFT JOIN public.clients c ON c.id = i.client_id
  LEFT JOIN public.workspaces w ON w.id = i.workspace_id
  LEFT JOIN public.profiles p ON p.id = w.owner_id
  WHERE i.share_token = trim(p_token)
    AND i.share_enabled = true
  LIMIT 1;

  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (NEW.id, NEW.email);
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_workspace()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  AS $function$
BEGIN
  INSERT INTO public.workspaces (owner_id, name) VALUES (NEW.id, 'My Workspace');
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.post_guest_chat_message (
  p_code       text,
  p_guest_name text,
  p_body       text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  target_room public.guest_chat_rooms%ROWTYPE;
  clean_name text;
  inserted_msg jsonb;
BEGIN
  SELECT * INTO target_room
  FROM public.guest_chat_rooms
  WHERE lower(room_code) = lower(trim(p_code))
    AND is_active = true
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Chat room not found or closed';
  END IF;

  clean_name := COALESCE(NULLIF(trim(p_guest_name), ''), target_room.guest_name, 'Guest Client');

  UPDATE public.guest_chat_rooms
  SET guest_name = clean_name,
      last_message_text = left(trim(p_body), 140),
      last_message_at = now()
  WHERE id = target_room.id;

  INSERT INTO public.guest_chat_messages (room_id, sender_role, sender_name, body)
  VALUES (target_room.id, 'guest', clean_name, trim(p_body))
  RETURNING jsonb_build_object(
    'id', id,
    'sender_role', sender_role,
    'sender_name', sender_name,
    'body', body,
    'attachment', attachment,
    'created_at', created_at
  ) INTO inserted_msg;

  RETURN inserted_msg;
END;
$function$;

CREATE OR REPLACE FUNCTION public.request_2fa_code (
  p_locale text DEFAULT 'en'::text
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
declare v_code text; v_hash text; v_email text; v_key text; v_from text;
        v_r email_i18n%rowtype; v_dir text; v_html text;
begin
  select email into v_email from auth.users where id = auth.uid();
  v_code := lpad((floor(random()*1000000)::int)::text, 6, '0');
  v_hash := encode(sha256(convert_to(v_code || auth.uid()::text, 'UTF8')), 'hex');
  insert into auth_otp_codes(user_id, code_hash, expires_at)
  values (auth.uid(), v_hash, now() + interval '60 minutes');
  select * into v_r from email_i18n where locale = p_locale;
  if not found then select * into v_r from email_i18n where locale = 'en'; end if;
  select val into v_key from app_settings where key = 'resend_api_key';
  select val into v_from from app_settings where key = 'email_from';
  v_dir := case when v_r.rtl then 'rtl' else 'ltr' end;
  v_html := '<html dir="'||v_dir||'"><body style="margin:0;background:#151115;font-family:sans-serif;padding:40px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#221C21;border:1px solid #4A2E46;border-radius:16px;overflow:hidden"><tr><td style="padding:40px 40px 20px;text-align:center"><h1 style="margin:0;font-size:24px;color:#F8F4F7">Lancer<span style="color:#D8A8D3">Ments</span></h1></td></tr><tr><td style="padding:0 40px 40px;text-align:center"><h2 style="margin:0 0 16px;font-size:20px;color:#F8F4F7">'||v_r.subject||'</h2><p style="margin:0 0 32px;font-size:15px;line-height:1.6;color:#F8F4F7;opacity:.8">'||v_r.body||'</p><div style="background:#151115;border:2px solid #D8A8D3;border-radius:12px;padding:24px;margin-bottom:32px"><span style="font-size:36px;font-weight:700;color:#D8A8D3;letter-spacing:8px;font-family:monospace">'||v_code||'</span></div><p style="margin:0 0 8px;font-size:13px;color:#F8F4F7;opacity:.5">'||v_r.expires||'</p><p style="margin:0;font-size:13px;color:#F8F4F7;opacity:.5">'||v_r.ignore||'</p></td></tr><tr><td style="background:#1A1419;padding:24px 40px;text-align:center;border-top:1px solid #4A2E46"><p style="margin:0;font-size:12px;color:#F8F4F7;opacity:.4">2026 Yomunseol • The Autopilot Workspace</p></td></tr></table></td></tr></table></body></html>';
  perform net.http_post(
    url := 'https://api.resend.com/emails',
    body := jsonb_build_object('from', v_from, 'to', jsonb_build_array(v_email), 'subject', v_r.subject, 'html', v_html)::text,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_key)
  );
end $function$;

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
  RETURNS event_trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'pg_catalog'
  AS $function$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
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
  values (p_session_id, auth.uid(), (select mfa_method from public.profiles where id = auth.uid()))
  on conflict (session_id) do update set verified_at = now();
  return true;
end $function$;

ALTER TABLE "public"."clients"
  ADD CONSTRAINT "clients_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id);

ALTER TABLE "public"."calendar_events"
  ADD CONSTRAINT "calendar_events_client_id_fkey" FOREIGN KEY (client_id) REFERENCES public.clients(id) ON DELETE SET NULL;

ALTER TABLE "public"."collab_messages"
  ADD CONSTRAINT "collab_messages_sender_id_fkey" FOREIGN KEY (sender_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."collab_messages"
  ADD CONSTRAINT "collab_messages_thread_id_fkey" FOREIGN KEY (thread_id) REFERENCES public.collab_threads(id) ON DELETE CASCADE;

ALTER TABLE "public"."collab_threads"
  ADD CONSTRAINT "collab_threads_user_a_fkey" FOREIGN KEY (user_a) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."collab_threads"
  ADD CONSTRAINT "collab_threads_user_b_fkey" FOREIGN KEY (user_b) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."contact_nicknames"
  ADD CONSTRAINT "contact_nicknames_target_user_id_fkey" FOREIGN KEY (target_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."contact_nicknames"
  ADD CONSTRAINT "contact_nicknames_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."crm_deals"
  ADD CONSTRAINT "crm_deals_pipeline_id_fkey" FOREIGN KEY (pipeline_id) REFERENCES public.crm_pipelines(id) ON DELETE CASCADE;

ALTER TABLE "public"."deals"
  ADD CONSTRAINT "deals_client_id_fkey" FOREIGN KEY (client_id) REFERENCES public.clients(id) ON DELETE SET NULL;

ALTER TABLE "public"."dismissed_notifications"
  ADD CONSTRAINT "dismissed_notifications_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."guest_chat_rooms"
  ADD CONSTRAINT "guest_chat_rooms_client_id_fkey" FOREIGN KEY (client_id) REFERENCES public.clients(id) ON DELETE SET NULL;

ALTER TABLE "public"."guest_chat_rooms"
  ADD CONSTRAINT "guest_chat_rooms_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."guest_chat_messages"
  ADD CONSTRAINT "guest_chat_messages_room_id_fkey" FOREIGN KEY (room_id) REFERENCES public.guest_chat_rooms(id) ON DELETE CASCADE;

ALTER TABLE "public"."invoices"
  ADD CONSTRAINT "invoices_client_id_fkey" FOREIGN KEY (client_id) REFERENCES public.clients(id) ON DELETE SET NULL;

ALTER TABLE "public"."notes"
  ADD CONSTRAINT "notes_linked_invoice_id_fkey" FOREIGN KEY (linked_invoice_id) REFERENCES public.invoices(id) ON DELETE SET NULL;

ALTER TABLE "public"."organizer_items"
  ADD CONSTRAINT "organizer_items_client_id_fkey" FOREIGN KEY (client_id) REFERENCES public.clients(id) ON DELETE SET NULL;

ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."clients"
  ADD CONSTRAINT "clients_linked_profile_id_fkey" FOREIGN KEY (linked_profile_id) REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE "public"."saved_collaborators"
  ADD CONSTRAINT "saved_collaborators_target_user_id_fkey" FOREIGN KEY (target_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."saved_collaborators"
  ADD CONSTRAINT "saved_collaborators_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."session_ledger"
  ADD CONSTRAINT "session_ledger_user_id_fkey" FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE "public"."task_groups"
  ADD CONSTRAINT "task_groups_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."tasks"
  ADD CONSTRAINT "tasks_group_id_fkey" FOREIGN KEY (group_id) REFERENCES public.task_groups(id) ON DELETE SET NULL;

ALTER TABLE "public"."workspaces"
  ADD CONSTRAINT "workspaces_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE "public"."calendar_events"
  ADD CONSTRAINT "calendar_events_workspace_id_fkey" FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;

ALTER TABLE "public"."clients"
  ADD CONSTRAINT "clients_workspace_id_fkey" FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;

ALTER TABLE "public"."deals"
  ADD CONSTRAINT "deals_workspace_id_fkey" FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;

ALTER TABLE "public"."guest_chat_rooms"
  ADD CONSTRAINT "guest_chat_rooms_workspace_id_fkey" FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;

ALTER TABLE "public"."invoices"
  ADD CONSTRAINT "invoices_workspace_id_fkey" FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;

ALTER TABLE "public"."metrics"
  ADD CONSTRAINT "metrics_workspace_id_fkey" FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;

ALTER TABLE "public"."notes"
  ADD CONSTRAINT "notes_workspace_id_fkey" FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;

ALTER TABLE "public"."organizer_items"
  ADD CONSTRAINT "organizer_items_workspace_id_fkey" FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;

ALTER TABLE "public"."spreadsheets"
  ADD CONSTRAINT "spreadsheets_workspace_id_fkey" FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;

ALTER TABLE "public"."tasks"
  ADD CONSTRAINT "tasks_workspace_id_fkey" FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;

CREATE INDEX calendar_events_workspace_date_idx ON public.calendar_events USING btree (workspace_id, event_date);

CREATE UNIQUE INDEX clients_workspace_linked_profile_idx ON public.clients USING btree (workspace_id, linked_profile_id)
  WHERE (linked_profile_id IS NOT NULL);

CREATE INDEX collab_messages_thread_idx ON public.collab_messages USING btree (thread_id, created_at);

CREATE INDEX collab_threads_users_idx ON public.collab_threads USING btree (user_a, user_b, last_message_at DESC);

CREATE INDEX invoices_share_token_idx ON public.invoices USING btree (share_token)
  WHERE (share_token IS NOT NULL);

CREATE UNIQUE INDEX invoices_workspace_number_key ON public.invoices USING btree (workspace_id, number);

CREATE INDEX notes_docked_idx ON public.notes USING btree (workspace_id, is_docked);

CREATE INDEX notes_linked_client_id_idx ON public.notes USING btree (linked_client_id);

CREATE INDEX notes_linked_invoice_id_idx ON public.notes USING btree (linked_invoice_id);

CREATE INDEX organizer_items_workspace_idx ON public.organizer_items USING btree (workspace_id, created_at DESC);

CREATE UNIQUE INDEX session_ledger_session_id_key ON public.session_ledger USING btree (session_id);

CREATE INDEX task_groups_user_position_idx ON public.task_groups USING btree (user_id, "position");

CREATE INDEX tasks_group_id_idx ON public.tasks USING btree (group_id);

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

CREATE TRIGGER set_invoice_number
  BEFORE INSERT ON public.invoices
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_invoice_number();

CREATE TRIGGER on_profile_created
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_workspace();

CREATE POLICY "calendar_events_workspace_owner_all" ON "public"."calendar_events"
  FOR ALL
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = calendar_events.workspace_id) AND (w.owner_id = auth.uid())))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = calendar_events.workspace_id) AND (w.owner_id = auth.uid())))));

CREATE POLICY "clients_workspace_owner_all" ON "public"."clients"
  FOR ALL
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = clients.workspace_id) AND (w.owner_id = auth.uid())))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = clients.workspace_id) AND (w.owner_id = auth.uid())))));

CREATE POLICY "collab_messages_participant_all" ON "public"."collab_messages"
  FOR ALL
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.collab_threads t
  WHERE ((t.id = collab_messages.thread_id) AND ((t.user_a = auth.uid()) OR (t.user_b = auth.uid()))))))
  WITH CHECK (((auth.uid() = sender_id) AND (EXISTS ( SELECT 1
   FROM public.collab_threads t
  WHERE ((t.id = collab_messages.thread_id) AND ((t.user_a = auth.uid()) OR (t.user_b = auth.uid())))))));

CREATE POLICY "collab_threads_participant_all" ON "public"."collab_threads"
  FOR ALL
  TO "authenticated"
  USING (((auth.uid() = user_a) OR (auth.uid() = user_b)))
  WITH CHECK (((auth.uid() = user_a) OR (auth.uid() = user_b)));

CREATE POLICY "contact_nicknames_owner_all" ON "public"."contact_nicknames"
  FOR ALL
  TO "authenticated"
  USING ((auth.uid() = user_id))
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "deals_workspace_owner_all" ON "public"."deals"
  FOR ALL
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = deals.workspace_id) AND (w.owner_id = auth.uid())))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = deals.workspace_id) AND (w.owner_id = auth.uid())))));

CREATE POLICY "dismissed_notifications_owner_all" ON "public"."dismissed_notifications"
  FOR ALL
  TO "authenticated"
  USING ((auth.uid() = user_id))
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "docs_feedback_insert_all" ON "public"."docs_feedback"
  FOR INSERT
  TO "anon", "authenticated"
  WITH CHECK (true);

CREATE POLICY "guest_messages_owner_all" ON "public"."guest_chat_messages"
  FOR ALL
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.guest_chat_rooms r
  WHERE ((r.id = guest_chat_messages.room_id) AND (r.owner_id = auth.uid())))))
  WITH CHECK (((sender_role = 'owner'::text) AND (EXISTS ( SELECT 1
   FROM public.guest_chat_rooms r
  WHERE ((r.id = guest_chat_messages.room_id) AND (r.owner_id = auth.uid()))))));

CREATE POLICY "guest_rooms_owner_all" ON "public"."guest_chat_rooms"
  FOR ALL
  TO "authenticated"
  USING ((auth.uid() = owner_id))
  WITH CHECK ((auth.uid() = owner_id));

CREATE POLICY "invoices_workspace_owner_all" ON "public"."invoices"
  FOR ALL
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = invoices.workspace_id) AND (w.owner_id = auth.uid())))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = invoices.workspace_id) AND (w.owner_id = auth.uid())))));

CREATE POLICY "owner_all_metrics" ON "public"."metrics"
  FOR ALL
  TO PUBLIC
  USING ((EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = metrics.workspace_id) AND (w.owner_id = auth.uid())))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = metrics.workspace_id) AND (w.owner_id = auth.uid())))));

CREATE POLICY "notes_workspace_owner_all" ON "public"."notes"
  FOR ALL
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = notes.workspace_id) AND (w.owner_id = auth.uid())))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = notes.workspace_id) AND (w.owner_id = auth.uid())))));

CREATE POLICY "organizer_items_workspace_owner_all" ON "public"."organizer_items"
  FOR ALL
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = organizer_items.workspace_id) AND (w.owner_id = auth.uid())))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = organizer_items.workspace_id) AND (w.owner_id = auth.uid())))));

CREATE POLICY "profiles_collab_directory_select" ON "public"."profiles"
  FOR SELECT
  TO "authenticated"
  USING (((auth.uid() = id) OR (available_for_chat = true) OR (EXISTS ( SELECT 1
   FROM public.collab_threads t
  WHERE (((t.user_a = auth.uid()) AND (t.user_b = profiles.id)) OR ((t.user_b = auth.uid()) AND (t.user_a = profiles.id)))))));

CREATE POLICY "profiles_owner_all" ON "public"."profiles"
  FOR ALL
  TO "authenticated"
  USING ((auth.uid() = id))
  WITH CHECK ((auth.uid() = id));

CREATE POLICY "saved_collaborators_owner_all" ON "public"."saved_collaborators"
  FOR ALL
  TO "authenticated"
  USING ((auth.uid() = user_id))
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "session_2fa_owner_all" ON "public"."session_2fa"
  FOR ALL
  TO "authenticated"
  USING ((auth.uid() = user_id))
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "session_ledger_owner_all" ON "public"."session_ledger"
  FOR ALL
  TO "authenticated"
  USING ((auth.uid() = user_id))
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "owner_all_spreadsheets" ON "public"."spreadsheets"
  FOR ALL
  TO PUBLIC
  USING ((EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = spreadsheets.workspace_id) AND (w.owner_id = auth.uid())))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = spreadsheets.workspace_id) AND (w.owner_id = auth.uid())))));

CREATE POLICY "task_groups_owner_delete" ON "public"."task_groups"
  FOR DELETE
  TO "authenticated"
  USING ((auth.uid() = user_id));

CREATE POLICY "task_groups_owner_insert" ON "public"."task_groups"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "task_groups_owner_select" ON "public"."task_groups"
  FOR SELECT
  TO "authenticated"
  USING ((auth.uid() = user_id));

CREATE POLICY "task_groups_owner_update" ON "public"."task_groups"
  FOR UPDATE
  TO "authenticated"
  USING ((auth.uid() = user_id))
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "tasks_workspace_owner_all" ON "public"."tasks"
  FOR ALL
  TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = tasks.workspace_id) AND (w.owner_id = auth.uid())))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM public.workspaces w
  WHERE ((w.id = tasks.workspace_id) AND (w.owner_id = auth.uid())))));

CREATE POLICY "workspaces_owner_all" ON "public"."workspaces"
  FOR ALL
  TO "authenticated"
  USING ((auth.uid() = owner_id))
  WITH CHECK ((auth.uid() = owner_id));

CREATE EVENT TRIGGER "ensure_rls"
  ON ddl_command_end
  WHEN TAG IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  EXECUTE FUNCTION "public"."rls_auto_enable"();

ALTER PUBLICATION "supabase_realtime" ADD TABLE "public"."collab_messages";

ALTER PUBLICATION "supabase_realtime" ADD TABLE "public"."collab_threads";

ALTER PUBLICATION "supabase_realtime" ADD TABLE "public"."guest_chat_messages";

ALTER PUBLICATION "supabase_realtime" ADD TABLE "public"."guest_chat_rooms";

COMMENT ON EXTENSION "pg_net" IS 'Async HTTP';

GRANT EXECUTE ON FUNCTION "public"."approve_shared_invoice"(text, text) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."approve_shared_invoice"(text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."approve_shared_invoice"(text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."approve_shared_invoice"(text, text) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."assign_invoice_number"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."assign_invoice_number"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."assign_invoice_number"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."assign_invoice_number"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."check_2fa"(text) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."check_2fa"(text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."check_2fa"(text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."check_2fa"(text) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."find_collab_user"(text) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."find_collab_user"(text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."find_collab_user"(text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."find_collab_user"(text) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."get_guest_chat_room"(text) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."get_guest_chat_room"(text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_guest_chat_room"(text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_guest_chat_room"(text) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."get_max_workspaces"(public.subscription_tier) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."get_max_workspaces"(public.subscription_tier) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_max_workspaces"(public.subscription_tier) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_max_workspaces"(public.subscription_tier) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."get_shared_invoice"(text) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."get_shared_invoice"(text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_shared_invoice"(text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_shared_invoice"(text) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."handle_new_user"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."handle_new_user"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."handle_new_user"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."handle_new_user"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."handle_new_workspace"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."handle_new_workspace"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."handle_new_workspace"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."handle_new_workspace"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."post_guest_chat_message"(text, text, text) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."post_guest_chat_message"(text, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."post_guest_chat_message"(text, text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."post_guest_chat_message"(text, text, text) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."request_2fa_code"(text) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."request_2fa_code"(text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."request_2fa_code"(text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."request_2fa_code"(text) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."rls_auto_enable"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."rls_auto_enable"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."rls_auto_enable"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."rls_auto_enable"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."verify_2fa_code"(text, text) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."verify_2fa_code"(text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."verify_2fa_code"(text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."verify_2fa_code"(text, text) TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."app_settings" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."app_settings" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."app_settings" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."app_settings" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."auth_otp_codes" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."auth_otp_codes" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."auth_otp_codes" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."auth_otp_codes" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."calendar_events" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."calendar_events" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."calendar_events" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."calendar_events" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."clients" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."clients" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."clients" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."clients" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."collab_messages" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."collab_messages" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."collab_messages" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."collab_messages" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."collab_threads" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."collab_threads" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."collab_threads" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."collab_threads" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."contact_nicknames" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."contact_nicknames" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."contact_nicknames" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."contact_nicknames" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."crm_deals" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."crm_deals" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."crm_deals" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."crm_deals" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."crm_pipelines" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."crm_pipelines" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."crm_pipelines" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."crm_pipelines" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."deals" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."deals" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."deals" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."deals" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."dismissed_notifications" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."dismissed_notifications" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."dismissed_notifications" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."dismissed_notifications" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."docs_feedback" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."docs_feedback" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."docs_feedback" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."docs_feedback" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."email_i18n" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."email_i18n" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."email_i18n" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."email_i18n" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."guest_chat_messages" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."guest_chat_messages" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."guest_chat_messages" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."guest_chat_messages" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."guest_chat_rooms" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."guest_chat_rooms" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."guest_chat_rooms" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."guest_chat_rooms" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."invoices" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."invoices" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."invoices" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."invoices" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."metrics" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."metrics" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."metrics" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."metrics" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."notes" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."notes" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."notes" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."notes" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."organizer_items" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."organizer_items" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."organizer_items" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."organizer_items" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."profiles" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."saved_collaborators" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."saved_collaborators" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."saved_collaborators" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."saved_collaborators" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."session_2fa" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."session_2fa" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."session_2fa" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."session_2fa" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."session_ledger" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."session_ledger" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."session_ledger" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."session_ledger" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."spreadsheets" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."spreadsheets" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."spreadsheets" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."spreadsheets" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."task_groups" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."task_groups" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."task_groups" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."task_groups" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."tasks" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."tasks" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."tasks" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."tasks" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."workspaces" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."workspaces" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."workspaces" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."workspaces" TO "service_role";

