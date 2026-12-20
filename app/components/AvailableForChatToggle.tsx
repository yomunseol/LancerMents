"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { setAvailableForChat } from "@/lib/collab";
import { rawReason } from "@/app/components/FeedbackBanner";

// Shared "Available for chat" toggle card (User Hub + Profile).
export default function AvailableForChatToggle() {
  const t = useTranslations();
  const [meId, setMeId] = useState<string | null>(null);
  const [available, setAvailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user || cancelled) return;
        setMeId(user.id);
        const { data, error: loadError } = await supabase
          .from("profiles")
          .select("available_for_chat")
          .eq("id", user.id)
          .maybeSingle();
        if (loadError) throw loadError;
        if (!cancelled) {
          setAvailable(
            Boolean((data as { available_for_chat?: boolean } | null)?.available_for_chat),
          );
        }
      } catch (loadError) {
        if (!cancelled) setError(rawReason(loadError));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function toggle() {
    if (!meId || busy) return;
    const next = !available;
    setBusy(true);
    setError(null);
    setAvailable(next);
    try {
      await setAvailableForChat(meId, next);
    } catch (toggleError) {
      setAvailable(!next);
      setError(rawReason(toggleError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full rounded-xl border border-[#E2B4CC]/25 bg-[#FFFFFF] p-4 transition-colors duration-200 dark:bg-[#1E161E]">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#151115] dark:text-[#F8F2F6]">
            {t("available_for_chat")}
          </p>
          <p className="mt-0.5 text-xs leading-5 text-[#7E4E68] dark:text-[#C4B0BC] dark:opacity-100">
            {t("available_for_chat_sub")}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={available}
          aria-label={t("available_for_chat")}
          disabled={loading || busy || !meId}
          onClick={() => void toggle()}
          className={`flex h-6 w-11 shrink-0 items-center rounded-full border p-[3px] transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${
            available
              ? "border-[#E2B4CC] bg-[#E2B4CC]"
              : "border-[#7E4E68]/40 bg-[#F8F4F7] dark:border-[#E2B4CC]/40 dark:bg-[#120D12]"
          }`}
        >
          <span
            className={`block h-4 w-4 shrink-0 rounded-full transition-transform duration-200 ${
              available
                ? "translate-x-5 bg-[#120D12]"
                : "translate-x-0 bg-[#7E4E68] dark:bg-[#E2B4CC]"
            }`}
          />
        </button>
      </div>
      {error && (
        <p className="mt-2 break-all font-mono text-[10px] text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
