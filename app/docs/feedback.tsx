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
    <section className="mt-12 rounded-xl border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] p-5 dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720]">
      {done ? (
        <p className="text-sm font-medium text-green-600 dark:text-green-400">
          {t("feedback_recorded")}
        </p>
      ) : (
        <>
          <p className="text-sm font-medium text-[#1E131B] dark:text-[#F6EFF4]">
            {t("helpful_q")}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => send(true)}
              disabled={busy}
              className="rounded-lg bg-[#DF9EC0] px-4 py-2 text-sm font-semibold text-[#120D11] transition-all duration-200 hover:opacity-90 disabled:opacity-50 dark:bg-[#DF9EC0] dark:text-[#120D11]"
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => send(false)}
              disabled={busy}
              className="rounded-lg border border-[rgba(138,67,104,0.28)] px-4 py-2 text-sm font-semibold text-[#1E131B] transition-all duration-200 hover:shadow-lg disabled:opacity-50 dark:border-[rgba(223,158,192,0.24)] dark:text-[#F6EFF4]"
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
