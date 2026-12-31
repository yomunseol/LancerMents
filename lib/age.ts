export const MIN_SIGNUP_AGE = 16;

export type DobErrorReason = "required" | "invalid" | "underage";

export type DobValidation =
  | { ok: true; date: string }
  | { ok: false; reason: DobErrorReason };

export type AgeGateResult =
  | { ok: true }
  | {
      ok: false;
      reason: DobErrorReason | "auth" | "save";
      message?: string;
    };

/** Validate a yyyy-mm-dd date: real, strictly before today, and at least MIN_SIGNUP_AGE. */
export function validateDateOfBirth(
  value: string | null | undefined,
  today: Date = new Date(),
): DobValidation {
  const raw = (value ?? "").trim();
  if (!raw) return { ok: false, reason: "required" };

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!match) return { ok: false, reason: "invalid" };

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return { ok: false, reason: "invalid" };
  }

  const todayUtc = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  if (date.getTime() >= todayUtc) {
    return { ok: false, reason: "invalid" };
  }

  let age = today.getFullYear() - year;
  const monthDiff = today.getMonth() - (month - 1);
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
    age -= 1;
  }

  if (age < MIN_SIGNUP_AGE) return { ok: false, reason: "underage" };
  return { ok: true, date: raw };
}

export function dobErrorKey(reason: DobErrorReason): string {
  if (reason === "required") return "dob_required";
  if (reason === "underage") return "dob_underage";
  return "dob_invalid";
}
