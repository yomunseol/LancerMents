-- Email OTP codes are 8 digits across the app (Supabase Auth + /verify-2fa).
-- Update the custom email 2FA code generator to match.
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
  v_code := lpad((floor(random()*100000000)::int)::text, 8, '0');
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

NOTIFY pgrst, 'reload schema';
