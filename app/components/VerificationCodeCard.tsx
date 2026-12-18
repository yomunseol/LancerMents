"use client";

import type { FormEvent, ReactNode } from "react";
import { useTranslations } from "next-intl";
import FeedbackBanner, { type FeedbackState } from "@/app/components/FeedbackBanner";

type VerificationCodeCardProps = {
  title: string;
  description?: ReactNode;
  code: string;
  onCodeChange: (value: string) => void;
  codeLength?: number;
  loading?: boolean;
  checking?: boolean;
  submitLabel?: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  feedback?: FeedbackState;
  onResend?: () => void;
  resendSeconds?: number;
  resendLabel?: string;
  onBack?: () => void;
  backLabel?: string;
};

const CARD =
  "mx-auto mt-20 max-w-md rounded-2xl border border-[#E2D8E0] bg-[#FFFFFF] p-8 dark:border-[#4A2E46] dark:bg-[#221C21]";
const CODE_INPUT =
  "mx-auto w-full max-w-[280px] rounded-xl border border-[#E2D8E0] bg-[#F8F4F7] px-4 py-4 tracking-[0.35em] text-center font-mono text-xl text-[#151115] outline-none transition-all duration-200 focus:ring-2 focus:ring-[#85587D] dark:border-[#4A2E46] dark:bg-[#1E161E] dark:text-[#F8F4F7] dark:focus:ring-[#D8A8D3]";
const PRIMARY_BUTTON =
  "w-full max-w-[280px] rounded-lg bg-[#85587D] px-4 py-3 text-sm font-semibold text-white transition-all duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#D8A8D3] dark:text-[#120D11]";

export default function VerificationCodeCard({
  title,
  description,
  code,
  onCodeChange,
  codeLength = 8,
  loading = false,
  checking = false,
  submitLabel,
  onSubmit,
  feedback,
  onResend,
  resendSeconds = 0,
  resendLabel,
  onBack,
  backLabel,
}: VerificationCodeCardProps) {
  const t = useTranslations();
  const digits = "0".repeat(codeLength);
  const numericPattern = codeLength === 8 ? "[0-9]{8}" : "[0-9]{6}";

  return (
    <div className={CARD}>
      <div className="text-center">
        <h1 className="text-2xl font-bold text-[#151115] dark:text-[#F8F4F7]">
          {title}
        </h1>
        {description && (
          <p className="mt-2 text-sm text-[#151115]/70 dark:text-white/75">
            {description}
          </p>
        )}
      </div>

      {checking ? (
        <p className="py-8 text-center text-sm opacity-50">{t("loading")}</p>
      ) : (
        <>
          <form onSubmit={onSubmit} className="mt-6 flex flex-col items-center gap-4">
            <label className="flex w-full max-w-[280px] flex-col gap-1.5 text-center text-sm font-medium text-[#151115] dark:text-[#F8F4F7]">
              {t("auth.verificationCodePlaceholder")}
              <input
                type="text"
                inputMode="numeric"
                pattern={numericPattern}
                maxLength={codeLength}
                autoComplete="one-time-code"
                required
                value={code}
                onChange={(event) =>
                  onCodeChange(
                    event.target.value.replace(/\D/g, "").slice(0, codeLength),
                  )
                }
                placeholder={digits}
                className={CODE_INPUT}
              />
            </label>
            <button
              type="submit"
              disabled={loading || code.trim().length < codeLength}
              className={PRIMARY_BUTTON}
            >
              {loading ? t("auth.verifying") : (submitLabel ?? t("auth.verify"))}
            </button>
            {feedback && (
              <div className="w-full max-w-[280px]">
                <FeedbackBanner
                  kind={feedback.kind}
                  label={feedback.label}
                  raw={feedback.raw}
                  onRetry={feedback.onRetry}
                />
              </div>
            )}
          </form>

          {(onResend || onBack) && (
            <div className="mt-6 flex flex-col items-center gap-3">
              {onResend && (
                <button
                  type="button"
                  onClick={onResend}
                  disabled={resendSeconds > 0}
                  className="text-sm font-medium text-[#151115] transition-opacity hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-60 dark:text-[#F8F4F7]"
                >
                  {resendSeconds > 0
                    ? t("auth.resendIn", { seconds: resendSeconds })
                    : (resendLabel ?? t("auth.didntGetCode"))}
                </button>
              )}
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="text-sm font-medium text-[#151115]/70 transition-opacity hover:opacity-70 dark:text-white/75"
                >
                  {backLabel ?? t("auth.backToLogin")}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
