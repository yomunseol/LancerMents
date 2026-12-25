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
  "mx-auto mt-20 max-w-md lm-card border border-hairline bg-surface p-8";
const CODE_INPUT =
  "mx-auto w-full max-w-[280px] rounded-control border border-hairline bg-canvas px-4 py-4 tracking-[0.35em] text-center font-mono text-xl text-primary-text outline-none transition-all duration-200 focus:ring-2 focus:ring-accent";
const PRIMARY_BUTTON =
  "w-full max-w-[280px] rounded-control bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50";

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
        <h1 className="text-2xl font-bold text-primary-text">
          {title}
        </h1>
        {description && (
          <p className="mt-2 text-sm text-muted-text">
            {description}
          </p>
        )}
      </div>

      {checking ? (
        <p className="py-8 text-center text-sm text-muted-text">{t("loading")}</p>
      ) : (
        <>
          <form onSubmit={onSubmit} className="mt-6 flex flex-col items-center gap-4">
            <label className="flex w-full max-w-[280px] flex-col gap-1.5 text-center text-sm font-medium text-primary-text">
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
                  className="text-sm font-medium text-primary-text transition-colors hover:underline disabled:cursor-not-allowed disabled:opacity-60"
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
                  className="text-sm font-medium text-muted-text transition-colors hover:text-primary-text"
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
