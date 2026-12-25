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
    <div className="lm-card w-full border border-hairline bg-surface p-4 transition-colors duration-200">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-primary-text">
            {t("available_for_chat")}
          </p>
          <p className="mt-0.5 text-xs leading-5 text-muted-text">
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
          className={`flex h-6 w-11 shrink-0 items-center rounded-full p-[3px] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-50 ${
            available
              ? "bg-accent"
              : "bg-control-border"
          }`}
        >
          <span
            className={`block h-4 w-4 shrink-0 rounded-full transition-transform duration-200 ${
              available
                ? "translate-x-5 bg-accent-foreground"
                : "translate-x-0 bg-surface"
            }`}
          />
        </button>
      </div>
      {error && (
        <p className="mt-2 break-all font-mono text-[10px] text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
