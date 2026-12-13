"use client";

import { useTranslations } from "next-intl";

/**
 * Five-tier password strength.
 *
 * Cumulative minimum thresholds, evaluated from the highest tier down. There
 * are deliberately NO upper length caps: adding characters can only hold or
 * raise a tier, never lower it.
 *
 *   5 Resilient  len >= 12 + upper + lower + (specials + numbers) >= 2
 *   4 Strong     len >= 10 + upper + lower + special + number
 *   3 Moderate   len >= 8  + upper + lower + (special OR number)
 *   2 Common     len >= 5
 *   1 Weak       len >= 1
 */
export function getPasswordStrength(password: string): number {
  if (!password) return 0;

  const length = password.length;
  if (length >= 1 && length < 5) return 1;

  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const digitCount = (password.match(/\d/g) ?? []).length;
  const specialCount = (password.match(/[^A-Za-z0-9]/g) ?? []).length;

  if (length >= 12 && hasUpper && hasLower && specialCount + digitCount >= 2) {
    return 5;
  }

  if (length >= 10 && hasUpper && hasLower && hasSpecial && hasDigit) {
    return 4;
  }

  if (length >= 8 && hasUpper && hasLower && (hasSpecial || hasDigit)) {
    return 3;
  }

  return 2;
}

const TIERS = [
  null,
  { color: "bg-red-500", width: "20%", textColor: "text-red-600 dark:text-red-400", key: "strength_weak" },
  { color: "bg-orange-500", width: "40%", textColor: "text-orange-600 dark:text-orange-400", key: "strength_common" },
  { color: "bg-amber-500", width: "60%", textColor: "text-amber-600 dark:text-amber-400", key: "strength_moderate" },
  { color: "bg-emerald-500", width: "80%", textColor: "text-emerald-600 dark:text-emerald-400", key: "strength_strong" },
  { color: "bg-[#E2B4CC]", width: "100%", textColor: "text-[#7E4E68] dark:text-[#E2B4CC]", key: "strength_resilient" },
] as const;

export default function PasswordStrengthBar({ password }: { password: string }) {
  const t = useTranslations();
  const level = getPasswordStrength(password);
  const tier = level > 0 ? TIERS[level] : null;

  // Empty field: render nothing at all, so no bare track line shows above the next input.
  if (!password || !tier) return null;

  return (
    <div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-md bg-[#E2D8E0] dark:bg-[#33232F]">
        <div
          className={`h-full rounded-md transition-all duration-500 ease-out ${tier.color}`}
          style={{ width: tier.width }}
        />
      </div>
      <p
        className={`mt-1.5 text-xs font-medium transition-colors duration-500 ${tier.textColor}`}
      >
        {t(tier.key)}
      </p>
    </div>
  );
}
