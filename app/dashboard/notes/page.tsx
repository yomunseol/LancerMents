"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";
import { useWorkspaceGate } from "../useWorkspaceData";

type Note = {
  id: string;
  workspace_id: string;
  title: string;
  content: string;
  pinned: boolean;
  updated_at: string;
};

const PlusIcon = () => (
  <svg
    aria-hidden="true"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
  >
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export default function NotesPage() {
  const t = useTranslations();
  const ws = useWorkspaceGate();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [fb, setFb] = useState<FeedbackState>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const titleRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async (workspaceId: string) => {
    const { data, error: loadError } = await supabase
      .from("notes")
      .select("id,workspace_id,title,content,pinned,updated_at")
      .eq("workspace_id", workspaceId)
      .order("updated_at", { ascending: false });
    if (loadError) throw loadError;
    return (data ?? []) as Note[];
  }, []);

  useEffect(() => {
    let active = true;
    if (!ws?.id) return; // WS-GATE
    const workspaceId = ws.id;

    setLoading(true);
    setFb(null);
    load(workspaceId)
      .then((rows) => {
        if (!active) return;
        setNotes(rows);
        setSelectedId((prev) => prev ?? rows[0]?.id ?? null);
      })
      .catch((loadError) => {
        if (active) {
          setFb({
            kind: "error",
            label: t("err_load"),
            raw: rawReason(loadError),
            onRetry: () => load(workspaceId),
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ws?.id, load, t]);

  const selected = notes.find((note) => note.id === selectedId) ?? null;
  const pinned = notes.filter((note) => note.pinned);

  async function createNote() {
    if (!ws?.id || creating) return;
    setCreating(true);
    setFb(null);

    try {
      const { data, error: insertError } = await supabase
        .from("notes")
        .insert({ workspace_id: ws.id, title: "", content: "" })
        .select("id")
        .single();

      if (insertError) throw insertError;

      const rows = await load(ws.id);
      setNotes(rows);
      setSelectedId((data as { id: string }).id);
      setFb({ kind: "success", label: t("saved") });
      requestAnimationFrame(() => titleRef.current?.focus());
    } catch (createError) {
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(createError),
      });
    } finally {
      setCreating(false);
    }
  }

  async function persist(note: Note, patch: Partial<Note>) {
    const previous = notes;
    setNotes((rows) => rows.map((row) => (row.id === note.id ? { ...row, ...patch } : row)));
    setFb(null);

    const { error: writeError } = await supabase
      .from("notes")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", note.id);

    if (writeError) {
      setNotes(previous);
      setFb({
        kind: "error",
        label: t("err_save"),
        raw: rawReason(writeError),
      });
    } else {
      setFb({ kind: "success", label: t("saved") });
    }
  }

  if (loading && ws?.id) {
    return (
      <div className="flex flex-col gap-3">
        <div className="h-10 w-48 animate-pulse rounded-lg bg-[rgba(138,67,104,0.28)] dark:bg-[rgba(223,158,192,0.24)]" />
        <div className="h-64 animate-pulse rounded-2xl bg-[rgba(138,67,104,0.28)] dark:bg-[rgba(223,158,192,0.24)]" />
      </div>
    );
  }

  // Load failures render only the banner (never the rail/list alongside it).
  // Load errors carry onRetry; mutation errors omit it.
  if (fb?.kind === "error" && fb.onRetry) {
    return (
      <div>
        <h1 className="text-2xl font-bold text-[#1E131B] dark:text-[#F6EFF4]">
          {t("notes")}
        </h1>
        <div className="mt-6">
          <FeedbackBanner
            kind={fb.kind}
            label={fb.label}
            raw={fb.raw}
            onRetry={fb.onRetry}
          />
        </div>
      </div>
    );
  }

  const newButtonClass =
    "inline-flex items-center gap-2 rounded-lg bg-[#DF9EC0] px-4 py-2 text-sm font-semibold text-[#120D11] transition-colors duration-200 hover:opacity-90 disabled:opacity-50 dark:bg-[#DF9EC0] dark:text-[#120D11]";

  const rail = (
    <aside className="w-full shrink-0 md:w-64">
      <button
        type="button"
        onClick={createNote}
        disabled={creating || !ws?.id}
        className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[rgba(138,67,104,0.28)] p-3 text-sm font-semibold text-[#1E131B] transition-colors duration-200 hover:border-[#1E131B] hover:bg-[#1E131B]/5 disabled:opacity-50 dark:border-[rgba(223,158,192,0.24)] dark:text-[#F6EFF4] dark:hover:border-[#120D11] dark:hover:bg-[#171016]/5"
      >
        <PlusIcon />
        {t("new_note")}
      </button>

      {pinned.length > 0 && (
        <div className="mt-6">
          <p className="text-[11px] font-medium tracking-normal text-[#1E131B]/80 dark:text-[#DF9EC0]/80">
            {t("pinned")}
          </p>
          <ul className="mt-2 flex gap-2 overflow-x-auto pb-1 md:flex-col md:gap-1 md:overflow-visible md:pb-0">
            {pinned.map((note) => (
              <li key={note.id} className="shrink-0 md:shrink">
                <button
                  type="button"
                  onClick={() => setSelectedId(note.id)}
                  className={`max-w-[14rem] shrink-0 truncate rounded-lg px-3 py-2 text-left text-sm transition-colors duration-200 md:w-full ${
                    note.id === selectedId
                      ? "bg-[#1E131B]/10 text-[#1E131B] dark:bg-[#DF9EC0]/10 dark:text-[#F6EFF4]"
                      : "text-[#1E131B]/80 hover:bg-[#1E131B]/5 dark:text-[#DF9EC0]/80"
                  }`}
                >
                  {note.title || t("new_note")}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="mt-6 text-[11px] font-medium tracking-normal text-[#1E131B]/80 dark:text-[#DF9EC0]/80">
        {t("notes")}
      </p>
      <ul className="mt-2 flex gap-2 overflow-x-auto pb-1 md:max-h-[45vh] md:flex-col md:gap-1 md:overflow-x-visible md:overflow-y-auto md:pb-0">
        {notes.map((note) => (
          <li key={note.id} className="shrink-0 md:shrink">
            <button
              type="button"
              onClick={() => setSelectedId(note.id)}
              className={`w-full truncate rounded-lg px-3 py-2 text-left text-sm transition-colors duration-200 ${
                note.id === selectedId
                  ? "bg-[#1E131B]/10 text-[#1E131B] dark:bg-[#DF9EC0]/10 dark:text-[#F6EFF4]"
                  : "text-[#1E131B]/80 hover:bg-[#1E131B]/5 dark:text-[#DF9EC0]/80"
              }`}
            >
              {note.title || t("new_note")}
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[#1E131B] dark:text-[#F6EFF4]">{t("notes")}</h1>
        <button
          type="button"
          onClick={createNote}
          disabled={creating || !ws?.id}
          className={newButtonClass}
        >
          <PlusIcon />
          {t("new_note")}
        </button>
      </div>

      {fb && (
        <FeedbackBanner kind={fb.kind} label={fb.label} raw={fb.raw} onRetry={fb.onRetry} />
      )}

      <div className="mt-6 flex flex-col gap-6 md:flex-row">
        {rail}

        {selected ? (
            <div className="min-w-0 flex-1 rounded-2xl border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] p-6 dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720]">
              <input
                ref={titleRef}
                value={selected.title}
                onChange={(event) =>
                  setNotes((rows) =>
                    rows.map((row) =>
                      row.id === selected.id ? { ...row, title: event.target.value } : row,
                    ),
                  )
                }
                onBlur={(event) => persist(selected, { title: event.target.value })}
                placeholder={t("new_note")}
                className="w-full border-0 bg-transparent text-xl font-bold text-[#1E131B] outline-none focus:ring-0 dark:text-[#F6EFF4]"
              />
              <textarea
                value={selected.content}
                onChange={(event) =>
                  setNotes((rows) =>
                    rows.map((row) =>
                      row.id === selected.id ? { ...row, content: event.target.value } : row,
                    ),
                  )
                }
                onBlur={(event) => persist(selected, { content: event.target.value })}
                className="mt-4 h-[50vh] w-full resize-none border-0 bg-transparent text-sm leading-7 text-[#1E131B]/85 outline-none dark:text-[#DF9EC0]/85"
              />
            </div>
        ) : (
          <div className="min-w-0 flex-1 rounded-2xl border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] p-10 text-center dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720]">
            <p className="text-sm text-[#1E131B]/70 dark:text-[#DF9EC0]/70">{t("empty_notes")}</p>
            <button
              type="button"
              onClick={createNote}
              disabled={creating || !ws?.id}
              className={`mt-6 ${newButtonClass}`}
            >
              <PlusIcon />
              {t("new_note")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
