import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/supabase";

const TOKEN_PATTERN = /^[a-f0-9]{32,128}$/i;

function getAdminClient() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? SUPABASE_URL;
  if (!serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function confirmationHtml(message: string, ok: boolean): string {
  const heading = ok ? "Email notifications turned off" : "Invalid unsubscribe link";
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${heading} — LancerMents</title>
</head>
<body style="margin:0;padding:48px 16px;background-color:#f8f2f6;color:#151115;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <main style="max-width:480px;margin:0 auto;background-color:#fdf9fc;border:1px solid #d7c1d0;border-radius:12px;overflow:hidden;">
    <section style="padding:28px;">
      <h1 style="margin:0 0 12px 0;font-size:20px;font-weight:500;line-height:1.35;color:#151115;">${heading}</h1>
      <p style="margin:0;font-size:14px;line-height:1.6;color:#5e4d57;">${message}</p>
    </section>
    <footer style="padding:14px 28px;border-top:1px solid #d7c1d0;font-size:12px;color:#5e4d57;">
      LancerMents &bull; support@lancerments.online
    </footer>
  </main>
</body>
</html>`;
}

async function unsubscribeByToken(request: Request): Promise<
  | { ok: true }
  | { ok: false; status: number; message: string }
> {
  const url = new URL(request.url);
  const token = url.searchParams.get("token")?.trim() ?? "";

  if (!token || !TOKEN_PATTERN.test(token)) {
    return {
      ok: false,
      status: 400,
      message: "This unsubscribe link is missing or invalid.",
    };
  }

  const admin = getAdminClient();
  if (!admin) {
    return {
      ok: false,
      status: 500,
      message: "Unable to process this request right now.",
    };
  }

  const { data: profile, error: lookupError } = await admin
    .from("profiles")
    .select("id")
    .eq("email_unsubscribe_token", token)
    .maybeSingle();

  if (lookupError) {
    return {
      ok: false,
      status: 500,
      message: "Unable to process this request right now.",
    };
  }

  if (!profile) {
    return {
      ok: false,
      status: 400,
      message: "This unsubscribe link is invalid or has expired.",
    };
  }

  const { error: updateError } = await admin
    .from("profiles")
    .update({ email_notifications_enabled: false })
    .eq("id", profile.id);

  if (updateError) {
    return {
      ok: false,
      status: 500,
      message: "Unable to process this request right now.",
    };
  }

  return { ok: true };
}

export async function GET(request: Request) {
  const result = await unsubscribeByToken(request);
  if (!result.ok) {
    return new Response(confirmationHtml(result.message, false), {
      status: result.status,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  return new Response(
    confirmationHtml(
      "You will no longer receive away-message or upcoming task digest emails from LancerMents.",
      true,
    ),
    {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    },
  );
}

// RFC 8058 one-click unsubscribe.
export async function POST(request: Request) {
  const result = await unsubscribeByToken(request);
  if (!result.ok) {
    return Response.json({ ok: false, error: result.message }, { status: result.status });
  }

  return Response.json({ ok: true }, { status: 200 });
}
