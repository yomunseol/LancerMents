import { supabase } from "@/lib/supabase";

export const CANONICAL_PLANS = ["starter", "pro", "expert", "business"] as const;
export type CanonicalPlan = (typeof CANONICAL_PLANS)[number];

export function canonicalPlan(
  value: string | null | undefined,
): CanonicalPlan | null {
  if (!value) return null;
  const key = value.toLowerCase().trim();
  if (!key || key === "free_beta") return null;
  if ((CANONICAL_PLANS as readonly string[]).includes(key)) {
    return key as CanonicalPlan;
  }
  return null;
}

export type RequiredPlan = "starter" | "pro" | "expert";

export const PLAN_RANK: Record<CanonicalPlan, number> = {
  starter: 0,
  pro: 1,
  expert: 2,
  business: 3,
};

/** starter < pro < expert < business. null / incomplete is always locked. */
export function planLocked(
  plan: CanonicalPlan | null | undefined,
  required: RequiredPlan,
): boolean {
  return (plan ? PLAN_RANK[plan] : -1) < PLAN_RANK[required];
}

export type SaveResult =
  | { ok: true; row: Record<string, unknown> }
  | { ok: false; error: string };

const DIRECT_PROFILE_COLUMNS = new Set([
  "business_type",
  "display_name",
  "locale",
  "available_for_chat",
]);

export async function saveProfile(
  id: string,
  patch: Record<string, unknown>,
): Promise<SaveResult> {
  const fields: Record<string, unknown> = { ...patch };

  if ("plan_type" in fields) {
    const canonical = canonicalPlan(fields.plan_type as string | null);
    if (!canonical) {
      return {
        ok: false,
        error: `plan_type: "${String(fields.plan_type)}" is not a canonical plan`,
      };
    }
    fields.plan_type = canonical;
  }

  if ("mfa_method" in fields) {
    const method = fields.mfa_method;
    if (method !== "email" && method !== "none") {
      return {
        ok: false,
        error: `mfa_method: "${String(method)}" is not a valid 2FA method`,
      };
    }
  }

  const directFields: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (key === "plan_type" || key === "mfa_method") continue;
    if (!DIRECT_PROFILE_COLUMNS.has(key)) {
      return { ok: false, error: `${key}: column is not user-editable` };
    }
    directFields[key] = value;
  }

  if ("plan_type" in fields) {
    const { error } = await supabase.rpc("set_my_plan_type", {
      p_plan: fields.plan_type as string,
    });
    if (error) return { ok: false, error: error.message };
  }

  if ("mfa_method" in fields) {
    const { error } = await supabase.rpc("set_my_mfa_method", {
      p_method: fields.mfa_method as string,
    });
    if (error) return { ok: false, error: error.message };
  }

  if (Object.keys(directFields).length > 0) {
    const { error: writeError } = await supabase
      .from("profiles")
      .update(directFields)
      .eq("id", id);
    if (writeError) return { ok: false, error: writeError.message };
  }

  const { data, error: readError } = await supabase
    .from("profiles")
    .select(
      "id,email,business_type,plan_type,created_at,display_name,mfa_method,locale,available_for_chat,collab_code",
    )
    .eq("id", id)
    .maybeSingle();

  if (readError) return { ok: false, error: readError.message };
  if (!data) return { ok: false, error: `profiles row ${id} missing after upsert` };

  const row = data as Record<string, unknown>;
  for (const [key, written] of Object.entries(fields)) {
    const read = row[key];
    if (key === "plan_type") {
      if (
        canonicalPlan(read as string | null) !==
        canonicalPlan(written as string | null)
      ) {
        return {
          ok: false,
          error: `plan_type: wrote "${String(written)}" re-read "${String(read)}"`,
        };
      }
      continue;
    }
    if (read !== written) {
      return {
        ok: false,
        error: `${key}: wrote "${String(written)}" re-read "${String(read)}"`,
      };
    }
  }

  return { ok: true, row };
}
