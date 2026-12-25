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
        className="w-full max-w-sm lm-card border border-hairline bg-surface p-4"
      >
        <p className="text-sm font-semibold text-primary-text">
          {t("nickname_set")}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted-text">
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
          className="mt-3 h-9 w-full rounded-control border border-hairline bg-surface px-3 text-xs text-primary-text placeholder:text-muted-text transition-colors duration-200 focus:border-accent focus:outline-none"
        />
        {error && (
          <p className="mt-2 break-all font-mono text-[10px] text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => void handleReset()}
            disabled={busy || !currentNickname}
            className="me-auto rounded-control px-2.5 py-1.5 text-[11px] font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t("nickname_reset")}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-control px-2.5 py-1.5 text-[11px] font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft disabled:opacity-50"
          >
            {t("cancel")}
          </button>
          <button
            type="submit"
            disabled={busy || !value.trim()}
            className="rounded-control bg-accent px-3 py-1.5 text-[11px] font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t("save")}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
