"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { createNote, loadNotes, type NoteRow } from "@/lib/notes";
import { MUTED_TEXT } from "@/app/components/dashboardStyles";

function PlusIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

// Notes linked to a client and/or invoice. Quick capture writes straight to
// public.notes with the matching foreign key.
export default function AttachedNotes({
  workspaceId,
  clientId,
  invoiceId,
  contextLabel,
  hideHeading = false,
  className = "",
}: {
  workspaceId: string;
  clientId?: string | null;
  invoiceId?: string | null;
  // e.g. the selected client's name, shown after the section title.
  contextLabel?: string;
  // Lets a parent own the section heading (avoids duplicate titles).
  hideHeading?: boolean;
  className?: string;
}) {
  const t = useTranslations();
  const [rows, setRows] = useState<NoteRow[]>([]);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const linkedClientId = clientId ?? null;

  const refresh = useCallback(async () => {
    if (!workspaceId) return;
    if (!linkedClientId && !invoiceId) {
      setRows([]);
      return;
    }
    try {
      setRows(await loadNotes(workspaceId, { clientId: linkedClientId, invoiceId }));
    } catch {
      setRows([]);
    }
  }, [workspaceId, linkedClientId, invoiceId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function attach(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || saving || !workspaceId) return;
    if (!linkedClientId && !invoiceId) return;
    setSaving(true);
    try {
      const created = await createNote(workspaceId, {
        title: text.slice(0, 60),
        content: text,
        linked_client_id: linkedClientId,
        linked_invoice_id: invoiceId ?? null,
      });
      setRows((current) => [created, ...current]);
      setDraft("");
      window.dispatchEvent(new Event("notes-updated"));
    } catch {
      /* keep the typed text so the user can retry */
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={className}>
      {!hideHeading && (
        <h3 className="min-w-0 truncate text-[11px] font-medium tracking-normal text-[#151115]/80 dark:text-white/75">
          {t("attached_notes")}
          {contextLabel ? ` · ${contextLabel}` : ""}
        </h3>
      )}

      <ul className="mt-2 flex flex-col gap-1.5">
        {rows.length === 0 && (
          <li className={`text-xs leading-relaxed ${MUTED_TEXT}`}>{t("no_attached_notes")}</li>
        )}
        {rows.map((note) => (
          <li
            key={note.id}
            className="rounded-md border border-[#E2B4CC]/25 bg-[#F8F4F7] px-2.5 py-2 dark:bg-[#1E161E]"
          >
            <p className="truncate text-xs font-semibold text-[#151115] dark:text-[#F8F2F6]">
              {note.title || t("new_note")}
            </p>
            {note.content && note.content !== note.title && (
              <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-[#151115]/80 dark:text-white/75">
                {note.content}
              </p>
            )}
          </li>
        ))}
      </ul>

      <form onSubmit={attach} className="mt-2 flex items-center gap-1.5">
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={t("attach_note")}
          aria-label={t("attach_note")}
          className="h-8 min-w-0 flex-1 rounded-md border border-[#E2B4CC]/40 bg-transparent px-2 text-xs text-[#151115] placeholder:text-[#151115]/50 focus:border-[#7E4E68] focus:outline-none dark:text-[#F8F2F6] dark:placeholder:text-white/60 dark:focus:border-[#E2B4CC]"
        />
        <button
          type="submit"
          disabled={saving || !draft.trim()}
          aria-label={t("attached_notes")}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E2B4CC]/40 text-[#7E4E68] transition-colors duration-200 hover:bg-[#E2B4CC]/10 disabled:opacity-40 dark:text-[#E2B4CC]"
        >
          <PlusIcon />
        </button>
      </form>
    </section>
  );
}
