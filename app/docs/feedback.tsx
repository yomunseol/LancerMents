"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";

export default function Feedback({ page }: { page: string }) {
  const t = useTranslations();
  const [done, setDone] = useState(false);
  const [fb, setFb] = useState<FeedbackState>(null);
  const [busy, setBusy] = useState(false);

  async function send(helpful: boolean) {
    setFb(null);
    setBusy(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const { error: insertError } = await supabase
        .from("docs_feedback")
        .insert({ page, helpful, user_id: session?.user.id ?? null });

      if (insertError) throw insertError;
      setDone(true);
    } catch (sendError) {
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(sendError),
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="lm-card mt-12 border border-hairline bg-surface p-5">
      {done ? (
        <p className="text-sm font-medium text-green-800 dark:text-green-400">
          {t("feedback_recorded")}
        </p>
      ) : (
        <>
          <p className="text-sm font-medium text-primary-text">
            {t("helpful_q")}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => send(true)}
              disabled={busy}
              className="rounded-control bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition-colors duration-200 hover:bg-accent-hover disabled:opacity-50"
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => send(false)}
              disabled={busy}
              className="rounded-control px-4 py-2 text-sm font-semibold text-primary-text transition-colors duration-200 hover:bg-accent-soft disabled:opacity-50"
            >
              No
            </button>
          </div>
        </>
      )}
      {fb?.kind === "error" && (
        <div className="mt-2">
          <FeedbackBanner kind={fb.kind} label={fb.label} raw={fb.raw} />
        </div>
      )}
    </section>
  );
}
