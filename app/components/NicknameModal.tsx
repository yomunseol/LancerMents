"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { rawReason } from "@/app/components/FeedbackBanner";

export default function NicknameModal({
  targetName,
  currentNickname,
  onClose,
  onSave,
  onReset,
}: {
  targetName: string;
  currentNickname: string | null;
  onClose: () => void;
  onSave: (nickname: string) => Promise<void>;
  onReset: () => Promise<void>;
}) {
  const t = useTranslations();
  const [value, setValue] = useState(currentNickname ?? targetName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    const nickname = value.trim();
    if (!nickname || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onSave(nickname);
      onClose();
    } catch (saveError) {
      setError(rawReason(saveError));
    } finally {
      setBusy(false);
    }
  }

  async function handleReset() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await onReset();
      onClose();
    } catch (resetError) {
      setError(rawReason(resetError));
    } finally {
      setBusy(false);
    }
  }

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={(event) => void handleSave(event)}
        className="w-full max-w-sm rounded-xl border border-[#E2B4CC]/40 bg-[#FFFFFF] p-4 shadow-2xl dark:border-[#E2B4CC]/30 dark:bg-[#1E161E]"
      >
        <p className="text-sm font-semibold text-[#151115] dark:text-[#F8F2F6]">
          {t("nickname_set")}
        </p>
        <p className="mt-0.5 truncate text-xs text-[#7E4E68] dark:text-[#C4B0BC]">
          {targetName}
        </p>
        <input
          ref={inputRef}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            if (error) setError(null);
          }}
          placeholder={t("nickname_placeholder")}
          aria-label={t("nickname_placeholder")}
          className="mt-3 h-9 w-full rounded-lg border border-[#E2B4CC]/30 bg-[#FFFFFF] px-3 text-xs text-[#151115] placeholder:text-[#7E4E68]/70 transition-colors duration-200 focus:border-[#7E4E68] focus:outline-none dark:bg-[#261C26] dark:text-[#F8F2F6] dark:placeholder:text-white/60"
        />
        {error && (
          <p className="mt-2 break-all font-mono text-[10px] text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => void handleReset()}
            disabled={busy || !currentNickname}
            className="me-auto rounded-md border border-[#E2B4CC]/40 px-2.5 py-1.5 text-[11px] font-semibold text-[#7E4E68] transition-colors duration-200 hover:bg-[#E2B4CC]/10 disabled:cursor-not-allowed disabled:opacity-50 dark:text-[#E2B4CC]"
          >
            {t("nickname_reset")}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-md border border-[#E2B4CC]/40 px-2.5 py-1.5 text-[11px] font-semibold text-[#7E4E68] transition-colors duration-200 hover:bg-[#E2B4CC]/10 disabled:opacity-50 dark:text-[#E2B4CC]"
          >
            {t("cancel")}
          </button>
          <button
            type="submit"
            disabled={busy || !value.trim()}
            className="rounded-md bg-[#85587D] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#E2B4CC] dark:text-[#120D12]"
          >
            {t("save")}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
