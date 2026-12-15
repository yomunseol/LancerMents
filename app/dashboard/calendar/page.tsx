"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";
import {
  FOCUS_ROW,
  HAIRLINE,
  MUTED_TEXT,
  PANE_LABEL,
} from "@/app/components/dashboardStyles";
import { useWorkspaceGate } from "../useWorkspaceData";

type Task = {
  id: string;
  title: string;
  due_date: string | null;
  is_completed: boolean;
  client_id?: string | null;
};

type Invoice = {
  id: string;
  number: string | null;
  issue_date?: string | null;
  due_date: string | null;
  amount: number | null;
  status: string | null;
  client_id: string | null;
};

type CalEvent = {
  id: string;
  title: string;
  event_date: string;
  start_time: string | null;
  category: string | null;
  client_id: string | null;
  notes: string | null;
};

type Client = { id: string; name: string };

type Filter = "all" | "tasks" | "invoices" | "events";

type DayItem =
  | { kind: "task"; task: Task }
  | { kind: "issued"; invoice: Invoice }
  | { kind: "due"; invoice: Invoice }
  | { kind: "event"; event: CalEvent };

const FILTERS: Filter[] = ["all", "tasks", "invoices", "events"];

const TASK_COLUMNS = "id,title,due_date,is_completed,client_id";
const TASK_COLUMNS_LEGACY = "id,title,due_date,is_completed";
const INVOICE_COLUMNS = "id,number,issue_date,due_date,amount,status,client_id";
const INVOICE_COLUMNS_LEGACY = "id,amount,status,due_date,client_id";
const EVENT_COLUMNS = "id,title,event_date,start_time,category,client_id,notes";

const MISSING_COLUMN_CODES = ["42703", "PGRST204"];
const MISSING_TABLE_CODES = ["42P01", "PGRST205"];

type QueryResult = { data: unknown; error: { code?: string } | null };

function toIso(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function todayIso(): string {
  const now = new Date();
  return toIso(now.getFullYear(), now.getMonth(), now.getDate());
}

function dayOf(value: string | null | undefined): string | null {
  return value ? String(value).slice(0, 10) : null;
}

function invoiceNumber(invoice: Invoice): string {
  if (invoice.number) return invoice.number;
  return `LM-${invoice.id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

type ViewMode = "day" | "week" | "month";

const HOURS = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, "0"));
const TIME_SLOTS = Array.from({ length: 48 }, (_, index) => {
  const hour = String(Math.floor(index / 2)).padStart(2, "0");
  return `${hour}:${index % 2 === 0 ? "00" : "30"}`;
});

function ClockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

// Mauve time picker: 30-minute slots in a scrollable popover (no native popup).
function TimePicker({
  value,
  onChange,
  placeholder,
  clearLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  clearLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapper} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-[#E2B4CC]/30 bg-[#FFFFFF] px-2.5 font-mono text-sm tabular-nums text-[#151115] transition-colors duration-200 dark:bg-[#1E161E] dark:text-[#F8F2F6] ${FOCUS_ROW}`}
      >
        <span className={value ? "" : `font-sans text-[#151115]/60 dark:text-white/75`}>
          {value || placeholder}
        </span>
        <ClockIcon />
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute start-0 top-full z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-[#E2B4CC]/30 bg-[#FFFFFF] p-1 shadow-xl dark:bg-[#1E161E]"
        >
          <li>
            <button
              type="button"
              role="option"
              aria-selected={!value}
              onClick={() => {
                setOpen(false);
                onChange("");
              }}
              className="block w-full rounded-md px-2.5 py-1.5 text-left text-xs font-semibold text-[#7E4E68] hover:bg-[#E2B4CC]/10 dark:text-[#E2B4CC]"
            >
              {clearLabel}
            </button>
          </li>
          {TIME_SLOTS.map((slot) => (
            <li key={slot}>
              <button
                type="button"
                role="option"
                aria-selected={slot === value}
                onClick={() => {
                  setOpen(false);
                  onChange(slot);
                }}
                className={`block w-full rounded-md px-2.5 py-1.5 text-left font-mono text-xs tabular-nums transition-colors duration-200 ${
                  slot === value
                    ? "bg-[#E2B4CC]/20 font-semibold text-[#7E4E68] dark:text-[#E2B4CC]"
                    : "text-[#151115] hover:bg-[#E2B4CC]/10 dark:text-[#F8F2F6]"
                }`}
              >
                {slot}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Chevron({ dir }: { dir: "left" | "right" | "down" }) {
  const path =
    dir === "left" ? "M15 6l-6 6 6 6" : dir === "right" ? "M9 6l6 6-6 6" : "M6 9l6 6 6-6";
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d={path} />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12l4 4L19 6" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </svg>
  );
}

// Compact mauve client picker (no native select).
function ClientPicker({
  clients,
  value,
  onChange,
  placeholder,
}: {
  clients: Client[];
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const selected = clients.find((client) => client.id === value);

  return (
    <div ref={wrapper} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#E2B4CC]/25 bg-[#FFFFFF] px-3 py-2 text-sm text-[#151115] dark:bg-[#261C26] dark:text-[#F8F2F6]"
      >
        <span className="min-w-0 truncate">{selected?.name ?? placeholder}</span>
        <Chevron dir="down" />
      </button>
      {open && (
        <ul
          role="listbox"
          className="absolute start-0 top-full z-30 mt-1 max-h-52 w-full overflow-y-auto rounded-lg border border-[#E2B4CC]/25 bg-[#FFFFFF] p-1 shadow-xl dark:bg-[#261C26]"
        >
          <li>
            <button
              type="button"
              role="option"
              aria-selected={!value}
              onClick={() => {
                setOpen(false);
                onChange("");
              }}
              className="block w-full truncate rounded-md px-2.5 py-1.5 text-left text-sm text-[#151115] hover:bg-[#E2B4CC]/10 dark:text-[#F8F2F6]"
            >
              {placeholder}
            </button>
          </li>
          {clients.map((client) => (
            <li key={client.id}>
              <button
                type="button"
                role="option"
                aria-selected={client.id === value}
                onClick={() => {
                  setOpen(false);
                  onChange(client.id);
                }}
                className={`block w-full truncate rounded-md px-2.5 py-1.5 text-left text-sm ${
                  client.id === value
                    ? "bg-[#E2B4CC]/20 font-semibold text-[#7E4E68] dark:text-[#E2B4CC]"
                    : "text-[#151115] hover:bg-[#E2B4CC]/10 dark:text-[#F8F2F6]"
                }`}
              >
                {client.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function CalendarPage() {
  const t = useTranslations();
  const locale = useLocale();
  const ws = useWorkspaceGate();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [events, setEvents] = useState<CalEvent[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [eventsSupported, setEventsSupported] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<ViewMode>("month");
  const [selected, setSelected] = useState<string>(() => todayIso());
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [fb, setFb] = useState<FeedbackState>(null);
  const [loading, setLoading] = useState(true);

  const [eventTitle, setEventTitle] = useState("");
  const [eventTime, setEventTime] = useState("");
  const [eventClient, setEventClient] = useState("");
  const [savingEvent, setSavingEvent] = useState(false);
  const eventTitleRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async (workspaceId: string) => {
    setFb(null);
    setLoading(true);

    // All four sources are fetched in parallel; each applies its own legacy
    // column fallback so one un-migrated table never blocks the calendar.
    const fetchTasks = async (): Promise<Task[]> => {
      let result: QueryResult = await supabase
        .from("tasks")
        .select(TASK_COLUMNS)
        .eq("workspace_id", workspaceId)
        .order("due_date", { ascending: true });
      if (result.error && MISSING_COLUMN_CODES.includes(result.error.code ?? "")) {
        result = await supabase
          .from("tasks")
          .select(TASK_COLUMNS_LEGACY)
          .eq("workspace_id", workspaceId)
          .order("due_date", { ascending: true });
      }
      if (result.error) throw result.error;
      return (result.data ?? []) as unknown as Task[];
    };

    const fetchInvoices = async (): Promise<Invoice[]> => {
      let result: QueryResult = await supabase
        .from("invoices")
        .select(INVOICE_COLUMNS)
        .eq("workspace_id", workspaceId);
      if (result.error && MISSING_COLUMN_CODES.includes(result.error.code ?? "")) {
        result = await supabase
          .from("invoices")
          .select(INVOICE_COLUMNS_LEGACY)
          .eq("workspace_id", workspaceId);
      }
      if (result.error) throw result.error;
      return (result.data ?? []) as unknown as Invoice[];
    };

    const fetchEvents = async (): Promise<{ rows: CalEvent[]; supported: boolean }> => {
      const result = await supabase
        .from("calendar_events")
        .select(EVENT_COLUMNS)
        .eq("workspace_id", workspaceId)
        .order("event_date", { ascending: true });
      if (result.error) {
        if (MISSING_TABLE_CODES.includes(result.error.code ?? "")) {
          return { rows: [], supported: false };
        }
        throw result.error;
      }
      return { rows: (result.data ?? []) as unknown as CalEvent[], supported: true };
    };

    const fetchClients = async (): Promise<Client[]> => {
      const result = await supabase
        .from("clients")
        .select("id,name")
        .eq("workspace_id", workspaceId)
        .order("name", { ascending: true });
      if (result.error) throw result.error;
      return (result.data ?? []) as Client[];
    };

    try {
      const [taskRows, invoiceRows, eventData, clientRows] = await Promise.all([
        fetchTasks(),
        fetchInvoices(),
        fetchEvents(),
        fetchClients(),
      ]);

      setTasks(taskRows);
      setInvoices(invoiceRows);
      setEvents(eventData.rows);
      setEventsSupported(eventData.supported);
      setClients(clientRows);
    } catch (loadError) {
      setFb({
        kind: "error",
        label: t("err_load"),
        raw: rawReason(loadError),
        onRetry: () => void load(workspaceId),
      });
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (!ws?.id) return; // WS-GATE
    void load(ws.id);
  }, [ws?.id, load]);

  const clientName = useCallback(
    (id: string | null | undefined) =>
      id ? clients.find((client) => client.id === id)?.name ?? "" : "",
    [clients],
  );

  const itemsByDay = useMemo(() => {
    const map = new Map<string, DayItem[]>();
    const push = (day: string | null, item: DayItem) => {
      if (!day) return;
      const list = map.get(day) ?? [];
      list.push(item);
      map.set(day, list);
    };

    tasks.forEach((task) => {
      if (task.due_date) push(dayOf(task.due_date), { kind: "task", task });
    });
    invoices.forEach((invoice) => {
      if (invoice.issue_date) push(dayOf(invoice.issue_date), { kind: "issued", invoice });
      if (invoice.due_date) push(dayOf(invoice.due_date), { kind: "due", invoice });
    });
    events.forEach((event) => push(dayOf(event.event_date), { kind: "event", event }));

    return map;
  }, [tasks, invoices, events]);

  const matchesFilter = useCallback(
    (item: DayItem) => {
      if (filter === "all") return true;
      if (filter === "tasks") return item.kind === "task";
      if (filter === "events") return item.kind === "event";
      return item.kind === "issued" || item.kind === "due";
    },
    [filter],
  );

  const itemsFor = useCallback(
    (day: string) => (itemsByDay.get(day) ?? []).filter(matchesFilter),
    [itemsByDay, matchesFilter],
  );

  const cells = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1);
    const lead = first.getDay();
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const out: (string | null)[] = [];
    for (let i = 0; i < lead; i += 1) out.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      out.push(toIso(cursor.year, cursor.month, day));
    }
    while (out.length % 7 !== 0) out.push(null);
    return out;
  }, [cursor]);

  const weekdays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) =>
        new Date(2024, 0, 7 + index).toLocaleDateString(locale, { weekday: "short" }),
      ),
    [locale],
  );

  const weekDays = useMemo(() => {
    const date = new Date(`${selected}T00:00:00`);
    const offset = (date.getDay() + 6) % 7; // Monday-first
    const monday = new Date(date);
    monday.setDate(date.getDate() - offset);
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(monday);
      day.setDate(monday.getDate() + index);
      return toIso(day.getFullYear(), day.getMonth(), day.getDate());
    });
  }, [selected]);

  function badgeFor(item: DayItem): { text: string; className: string } {
    if (item.kind === "task") {
      return {
        text: t("task_badge", { title: item.task.title }),
        className:
          "bg-[#E2B4CC]/25 text-[#7E4E68] dark:bg-[#E2B4CC]/15 dark:text-[#E2B4CC]",
      };
    }
    if (item.kind === "issued") {
      return {
        text: t("issued_badge", { number: invoiceNumber(item.invoice) }),
        className:
          "bg-[#7E4E68]/10 text-[#7E4E68] dark:bg-[#B8A3B0]/15 dark:text-[#B8A3B0]",
      };
    }
    if (item.kind === "due") {
      return {
        text: t("due_badge", {
          number: invoiceNumber(item.invoice),
          amount: `$${Number(item.invoice.amount ?? 0).toLocaleString(locale || "en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`,
        }),
        className:
          "bg-[#E8B48E]/25 text-[#8A4B2A] dark:bg-[#E8B48E]/15 dark:text-[#F0C4AE]",
      };
    }
    return {
      text: `${item.event.start_time ? `${item.event.start_time} ` : ""}${item.event.title}`,
      className: "bg-[#7E4E68] text-[#FFFFFF] dark:bg-[#E2B4CC] dark:text-[#120D12]",
    };
  }

  const monthLabel = new Date(cursor.year, cursor.month, 1).toLocaleDateString(locale, {
    month: "long",
    year: "numeric",
  });

  const selectedLabel = new Date(`${selected}T00:00:00`).toLocaleDateString(locale, {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const agenda = itemsFor(selected);
  const today = todayIso();

  async function toggleTask(task: Task) {
    const next = !task.is_completed;
    setTasks((current) =>
      current.map((entry) =>
        entry.id === task.id ? { ...entry, is_completed: next } : entry,
      ),
    );
    const { error } = await supabase
      .from("tasks")
      .update({ is_completed: next })
      .eq("id", task.id);
    if (error) {
      setTasks((current) =>
        current.map((entry) =>
          entry.id === task.id ? { ...entry, is_completed: task.is_completed } : entry,
        ),
      );
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(error) });
    }
  }

  async function removeEvent(event: CalEvent) {
    setFb(null);
    try {
      const { error } = await supabase.from("calendar_events").delete().eq("id", event.id);
      if (error) throw error;
      setEvents((current) => current.filter((entry) => entry.id !== event.id));
    } catch (deleteError) {
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(deleteError) });
    }
  }

  async function saveEvent(formEvent: React.FormEvent) {
    formEvent.preventDefault();
    const title = eventTitle.trim();
    if (!title || !ws?.id || savingEvent) return;
    setSavingEvent(true);
    setFb(null);
    try {
      const { data, error } = await supabase
        .from("calendar_events")
        .insert({
          workspace_id: ws.id,
          title,
          event_date: selected,
          start_time: eventTime || null,
          client_id: eventClient || null,
          category: "important",
        })
        .select(EVENT_COLUMNS)
        .single();
      if (error) throw error;
      setEvents((current) => [...current, data as unknown as CalEvent]);
      setEventTitle("");
      setEventTime("");
      setEventClient("");
      setFb({ kind: "success", label: t("saved") });
    } catch (saveError) {
      setFb({ kind: "error", label: t("err_save"), raw: rawReason(saveError) });
    } finally {
      setSavingEvent(false);
    }
  }

  function jumpToToday() {
    const now = new Date();
    setCursor({ year: now.getFullYear(), month: now.getMonth() });
    setSelected(today);
  }

  function focusNewEvent() {
    jumpToToday();
    requestAnimationFrame(() => eventTitleRef.current?.focus());
  }

  if (!ws?.id || loading) {
    return (
      <div className={`mt-8 h-72 animate-pulse rounded-2xl border ${HAIRLINE} bg-[#E2D8E0]/40 dark:bg-[#D8A8D3]/5`} />
    );
  }

  if (fb?.kind === "error" && fb.onRetry && agenda.length === 0 && tasks.length === 0) {
    return (
      <>
        <h1 className="text-2xl font-light tracking-[-0.025em] text-[#151115] sm:text-3xl dark:text-[#F8F4F7]">
          {t("calendar")}
        </h1>
        <div className="mt-8">
          <FeedbackBanner kind={fb.kind} label={fb.label} raw={fb.raw} onRetry={fb.onRetry} />
        </div>
      </>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-light tracking-[-0.025em] text-[#151115] sm:text-3xl dark:text-[#F8F4F7]">
        {t("calendar")}
      </h1>
      <p className="mt-1 text-sm text-[#151115]/70 dark:text-white/75">{t("cal_sub")}</p>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label={t("prev_month")}
            onClick={() =>
              setCursor((current) =>
                current.month === 0
                  ? { year: current.year - 1, month: 11 }
                  : { ...current, month: current.month - 1 },
              )
            }
            className={`flex h-11 w-11 items-center justify-center rounded-lg border border-[#E2B4CC]/25 sm:h-8 sm:w-8 text-[#151115] transition-colors duration-200 hover:bg-[#E2B4CC]/10 dark:text-[#F8F2F6] ${FOCUS_ROW}`}
          >
            <Chevron dir="left" />
          </button>
          <span className="min-w-[9.5rem] text-center font-mono text-sm font-semibold tabular-nums text-[#151115] dark:text-[#F8F2F6]">
            {monthLabel}
          </span>
          <button
            type="button"
            aria-label={t("next_month")}
            onClick={() =>
              setCursor((current) =>
                current.month === 11
                  ? { year: current.year + 1, month: 0 }
                  : { ...current, month: current.month + 1 },
              )
            }
            className={`flex h-11 w-11 items-center justify-center rounded-lg border border-[#E2B4CC]/25 sm:h-8 sm:w-8 text-[#151115] transition-colors duration-200 hover:bg-[#E2B4CC]/10 dark:text-[#F8F2F6] ${FOCUS_ROW}`}
          >
            <Chevron dir="right" />
          </button>
          <button
            type="button"
            onClick={jumpToToday}
            className={`ms-1 inline-flex min-h-11 items-center rounded-lg border border-[#E2B4CC]/40 px-3 py-1.5 text-xs font-semibold text-[#7E4E68] sm:min-h-0 transition-colors duration-200 hover:bg-[#E2B4CC]/10 dark:text-[#E2B4CC] ${FOCUS_ROW}`}
          >
            {t("today")}
          </button>

          <div className="ms-2 inline-flex overflow-hidden rounded-lg border border-[#E2B4CC]/40">
            {(["day", "week", "month"] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setView(mode)}
                aria-pressed={view === mode}
                className={`inline-flex min-h-11 items-center px-2.5 py-1.5 text-xs font-semibold transition-colors duration-200 sm:min-h-0 ${
                  view === mode
                    ? "bg-[#7E4E68] text-[#FFFFFF] dark:bg-[#E2B4CC] dark:text-[#120D12]"
                    : "text-[#151115]/80 hover:bg-[#E2B4CC]/10 dark:text-white/75"
                }`}
              >
                {t(`view_${mode}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {FILTERS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              aria-pressed={filter === key}
              className={`inline-flex min-h-11 items-center rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors duration-200 sm:min-h-0 ${
                filter === key
                  ? "border-[#7E4E68] bg-[#7E4E68] text-[#FFFFFF] dark:border-[#E2B4CC] dark:bg-[#E2B4CC] dark:text-[#120D12]"
                  : "border-[#E2B4CC]/40 text-[#151115]/80 hover:bg-[#E2B4CC]/10 dark:text-white/75"
              }`}
            >
              {key === "all" ? t("all") : key === "tasks" ? t("nav.tasks") : key === "invoices" ? t("invoices") : t("events")}
            </button>
          ))}
          <button
            type="button"
            onClick={focusNewEvent}
            className={`inline-flex min-h-11 items-center rounded-lg bg-[#7E4E68] px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] sm:min-h-0 transition-colors duration-200 hover:brightness-110 dark:bg-[#E2B4CC] dark:text-[#120D12] ${FOCUS_ROW}`}
          >
            {t("new_event")}
          </button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_1fr]">
        <section className={`rounded-2xl border p-4 sm:p-5 ${HAIRLINE} bg-[#FFFFFF] dark:bg-[#1E161E]`}>
          {view === "month" && (
            <div className="grid grid-cols-7 gap-1.5">
              {weekdays.map((day) => (
                <span
                  key={day}
                  className={`flex h-7 items-center justify-center text-[11px] tracking-normal ${MUTED_TEXT}`}
                >
                  {day}
                </span>
              ))}
              {cells.map((cell, index) => {
                if (!cell) return <span key={`empty-${index}`} className="min-h-[92px]" />;
                const dayItems = itemsFor(cell);
                const isSelected = cell === selected;
                const isToday = cell === today;
                return (
                  <button
                    key={cell}
                    type="button"
                    onClick={() => setSelected(cell)}
                    className={`flex min-h-[92px] flex-col gap-1 rounded-lg border p-1.5 text-left transition-colors duration-200 ${FOCUS_ROW} ${
                      isSelected
                        ? "border-[#E2B4CC] bg-[#E2B4CC]/10"
                        : "border-[#E2B4CC]/20 hover:bg-[#E2B4CC]/5"
                    }`}
                  >
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isToday
                          ? "font-bold text-[#7E4E68] dark:text-[#E2B4CC]"
                          : "text-[#151115] dark:text-[#F8F2F6]"
                      }`}
                    >
                      {Number(cell.slice(8, 10))}
                    </span>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      {dayItems.slice(0, 2).map((item, itemIndex) => {
                        const badge = badgeFor(item);
                        return (
                          <span
                            key={`${item.kind}-${itemIndex}`}
                            className={`truncate rounded px-1 py-0.5 text-[10px] font-semibold ${badge.className}`}
                          >
                            {badge.text}
                          </span>
                        );
                      })}
                      {dayItems.length > 2 && (
                        <span className={`text-[10px] ${MUTED_TEXT}`}>+{dayItems.length - 2}</span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {view === "week" && (
            <div className="overflow-x-auto">
              <div className="grid min-w-[640px] grid-cols-7 gap-1.5">
                {weekDays.map((day) => {
                  const dayDate = new Date(`${day}T00:00:00`);
                  const dayItems = itemsFor(day);
                  const isSelected = day === selected;
                  const isToday = day === today;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => {
                        setSelected(day);
                        setView("day");
                      }}
                      className={`flex min-h-[240px] flex-col gap-1.5 rounded-lg border p-2 text-left transition-colors duration-200 ${FOCUS_ROW} ${
                        isSelected
                          ? "border-[#E2B4CC] bg-[#E2B4CC]/10"
                          : "border-[#E2B4CC]/20 hover:bg-[#E2B4CC]/5"
                      }`}
                    >
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={`text-[10px] uppercase tracking-wider ${MUTED_TEXT}`}>
                          {dayDate.toLocaleDateString(locale, { weekday: "short" })}
                        </span>
                        <span
                          className={`font-mono text-xs tabular-nums ${
                            isToday
                              ? "font-bold text-[#7E4E68] dark:text-[#E2B4CC]"
                              : "text-[#151115] dark:text-[#F8F2F6]"
                          }`}
                        >
                          {dayDate.getDate()}
                        </span>
                      </span>
                      <span className="flex min-w-0 flex-col gap-1">
                        {dayItems.length === 0 && (
                          <span className={`text-[10px] ${MUTED_TEXT}`}>—</span>
                        )}
                        {dayItems.slice(0, 5).map((item, itemIndex) => {
                          const badge = badgeFor(item);
                          return (
                            <span
                              key={`${item.kind}-${itemIndex}`}
                              className={`truncate rounded px-1 py-0.5 text-[10px] ${badge.className}`}
                            >
                              {badge.text}
                            </span>
                          );
                        })}
                        {dayItems.length > 5 && (
                          <span className={`text-[10px] ${MUTED_TEXT}`}>+{dayItems.length - 5}</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {view === "day" && (
            <div>
              <div className="flex flex-wrap items-center gap-2 border-b border-[#E2B4CC]/25 pb-3">
                <span className={`${PANE_LABEL} shrink-0`}>{t("allday_due")}</span>
                {agenda.filter((item) => item.kind !== "event" || !item.event.start_time).length === 0 ? (
                  <span className={`text-xs ${MUTED_TEXT}`}>{t("no_items_day")}</span>
                ) : (
                  agenda
                    .filter((item) => item.kind !== "event" || !item.event.start_time)
                    .map((item, itemIndex) => {
                      const badge = badgeFor(item);
                      return (
                        <span
                          key={`allday-${itemIndex}`}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${badge.className}`}
                        >
                          {badge.text}
                        </span>
                      );
                    })
                )}
              </div>

              <div className="mt-2 max-h-[60vh] overflow-y-auto">
                {HOURS.map((hour) => {
                  const hourEvents = agenda.filter(
                    (item) =>
                      item.kind === "event" &&
                      (item.event.start_time ?? "").slice(0, 2) === hour,
                  );
                  return (
                    <div key={hour} className="flex gap-3 border-b border-[#E2B4CC]/15 py-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEventTime(`${hour}:00`);
                          requestAnimationFrame(() => eventTitleRef.current?.focus());
                        }}
                        className={`w-14 shrink-0 self-start rounded px-1 text-left font-mono text-[11px] tabular-nums text-[#7E4E68] transition-colors duration-200 hover:bg-[#E2B4CC]/10 dark:text-[#E2B4CC] ${FOCUS_ROW}`}
                      >
                        {hour}:00
                      </button>
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        {hourEvents.length === 0 ? (
                          <span aria-hidden="true" className="h-4" />
                        ) : (
                          hourEvents.map((item) => {
                            if (item.kind !== "event") return null;
                            const badge = badgeFor(item);
                            return (
                              <span
                                key={item.event.id}
                                className={`truncate rounded px-1.5 py-0.5 text-[10px] font-semibold ${badge.className}`}
                              >
                                {badge.text}
                              </span>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <aside className={`rounded-2xl border p-5 ${HAIRLINE} bg-[#FFFFFF] dark:bg-[#1E161E]`}>
          <p className={`${PANE_LABEL} font-mono`}>{selectedLabel}</p>

          {fb && (
            <div className="mt-3">
              <FeedbackBanner kind={fb.kind} label={fb.label} raw={fb.raw} onRetry={fb.onRetry} />
            </div>
          )}

          <ul className="mt-4 flex flex-col gap-2.5">
            {agenda.length === 0 && (
              <li className={`text-sm leading-6 ${MUTED_TEXT}`}>{t("no_items_day")}</li>
            )}

            {agenda.map((item, index) => {
              if (item.kind === "task") {
                const checked = item.task.is_completed;
                return (
                  <li
                    key={`t-${item.task.id}`}
                    className="flex items-center gap-3 rounded-lg border border-[#E2B4CC]/20 px-3 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => void toggleTask(item.task)}
                      aria-pressed={checked}
                      aria-label={item.task.title}
                      className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border-2 transition-colors duration-200 ${
                        checked
                          ? "border-[#7E4E68] bg-[#7E4E68] text-white dark:border-[#E2B4CC] dark:bg-[#E2B4CC] dark:text-[#120D12]"
                          : "border-[#151115]/35 dark:border-white/35"
                      }`}
                    >
                      {checked && <CheckIcon />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm font-semibold ${
                          checked
                            ? `line-through ${MUTED_TEXT}`
                            : "text-[#151115] dark:text-[#F8F2F6]"
                        }`}
                      >
                        {item.task.title}
                      </p>
                      {clientName(item.task.client_id) && (
                        <p className={`mt-0.5 truncate font-mono text-[10px] tabular-nums ${MUTED_TEXT}`}>
                          {clientName(item.task.client_id)}
                        </p>
                      )}
                    </div>
                  </li>
                );
              }

              if (item.kind === "issued" || item.kind === "due") {
                const invoice = item.invoice;
                return (
                  <li key={`${item.kind}-${invoice.id}-${index}`}>
                    <Link
                      href="/dashboard/invoices"
                      className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-[#E2B4CC]/20 px-3 py-2.5 transition-colors duration-200 hover:bg-[#E2B4CC]/5"
                    >
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#7E4E68] dark:text-[#E2B4CC]">
                        {invoiceNumber(invoice)}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm text-[#151115] dark:text-[#F8F2F6]">
                        {clientName(invoice.client_id)}
                      </span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#151115] dark:text-[#F8F2F6]">
                        ${Number(invoice.amount ?? 0).toLocaleString(locale || "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      <span className={`w-full font-mono text-[10px] tabular-nums ${MUTED_TEXT}`}>
                        {item.kind === "issued" ? t("issue_date") : t("due_date")}
                      </span>
                    </Link>
                  </li>
                );
              }

              const event = item.event;
              return (
                <li
                  key={`e-${event.id}`}
                  className="flex items-start gap-3 rounded-lg border border-[#E2B4CC]/30 bg-[#E2B4CC]/5 px-3 py-2.5"
                >
                  <span className="font-mono text-xs tabular-nums text-[#7E4E68] dark:text-[#E2B4CC]">
                    {event.start_time || "—"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#151115] dark:text-[#F8F2F6]">
                      {event.title}
                    </p>
                    {clientName(event.client_id) && (
                      <p className={`mt-0.5 truncate text-[10px] ${MUTED_TEXT}`}>
                        {clientName(event.client_id)}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void removeEvent(event)}
                    aria-label={t("delete")}
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[#151115]/70 sm:h-6 sm:w-6 transition-colors duration-200 hover:bg-red-500/10 hover:text-red-600 dark:text-white/75 dark:hover:text-red-400 ${FOCUS_ROW}`}
                  >
                    <TrashIcon />
                  </button>
                </li>
              );
            })}
          </ul>

          <form
            onSubmit={saveEvent}
            className={`mt-5 flex flex-col gap-2.5 border-t pt-4 ${HAIRLINE}`}
          >
            <p className={PANE_LABEL}>{t("schedule_event")}</p>
            {eventsSupported ? (
              <>
                <input
                  ref={eventTitleRef}
                  value={eventTitle}
                  onChange={(event) => setEventTitle(event.target.value)}
                  placeholder={t("event_title")}
                  aria-label={t("event_title")}
                  className="h-9 w-full rounded-lg border border-[#E2B4CC]/25 bg-[#FFFFFF] px-3 text-sm text-[#151115] placeholder:text-[#151115]/50 focus:border-[#7E4E68] focus:outline-none dark:bg-[#261C26] dark:text-[#F8F2F6] dark:placeholder:text-[#B8A3B0] dark:focus:border-[#E2B4CC]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className={`mb-1 block text-[11px] ${MUTED_TEXT}`}>{t("event_time")}</span>
                    <TimePicker
                      value={eventTime}
                      onChange={setEventTime}
                      placeholder={t("event_time")}
                      clearLabel={t("clear")}
                    />
                  </label>
                  <div>
                    <span className={`mb-1 block text-[11px] ${MUTED_TEXT}`}>{t("client_optional")}</span>
                    <ClientPicker
                      clients={clients}
                      value={eventClient}
                      onChange={setEventClient}
                      placeholder={t("client_optional")}
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingEvent || !eventTitle.trim()}
                  className={`mt-1 rounded-lg bg-[#7E4E68] px-4 py-2 text-sm font-semibold text-[#FFFFFF] transition-colors duration-200 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#E2B4CC] dark:text-[#120D12] ${FOCUS_ROW}`}
                >
                  {t("save_event")}
                </button>
              </>
            ) : (
              <p className={`text-xs leading-relaxed ${MUTED_TEXT}`}>
                {t("calendar_unavailable")}
              </p>
            )}
          </form>
        </aside>
      </div>
    </div>
  );
}
