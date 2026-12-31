"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { formatCurrency, formatDate } from "@/lib/format";
import {
  formatTimeDuration,
  loadTimeEntries,
  type TimeEntry,
} from "@/lib/time-entries";
import FeedbackBanner, {
  rawReason,
  type FeedbackState,
} from "@/app/components/FeedbackBanner";
import { useTimer } from "@/app/components/useClientTimer";
import { FOCUS_ROW } from "@/app/components/dashboardStyles";
import { useWorkspaceGate } from "../../useWorkspaceData";

type Client = {
  id: string;
  workspace_id: string;
  name: string;
  email: string | null;
  status: string | null;
  address: string | null;
  address_lat: number | null;
  address_lng: number | null;
  created_at: string;
};

type Note = { id: string; title: string | null };
type Deal = { id: string; title: string; value: number | null; stage: string | null };
type Invoice = { id: string; amount: number | null; status: string | null };
type TaskRow = {
  id: string;
  title: string;
  due_date: string | null;
  is_completed: boolean;
};
type GuestRoomRow = {
  id: string;
  title: string;
  room_code: string;
  is_active: boolean;
};

const BORDER = "border-hairline";
const CARD = `lm-card border bg-surface p-6 ${BORDER}`;
const sectionLabelClass = "text-[11px] tracking-normal text-muted-text";

function invoiceStatusKey(
  status: string | null,
): "status_draft" | "status_sent" | "status_paid" | "status_overdue" {
  if (status === "sent" || status === "paid" || status === "overdue") {
    return `status_${status}` as const;
  }
  return "status_draft";
}

function StatusPill({ status }: { status: string | null }) {
  const t = useTranslations();
  const value = status === "blocked" ? "blocked" : "active";
  return (
    <span
      className={`rounded-control border px-2.5 py-1 text-[11px] font-semibold tracking-normal ${
        value === "blocked"
          ? "border-red-500/40 text-red-700 dark:text-red-400"
          : "border-accent/40 text-accent-text"
      }`}
    >
      {t(`status_${value}`)}
    </span>
  );
}

export default function ClientDetailPage() {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const ws = useWorkspaceGate();
  const timer = useTimer();
  const params = useParams<{ id: string | string[] }>();
  const rawId = params?.id;
  const id = Array.isArray(rawId) ? rawId[0] : rawId ?? "";

  const [client, setClient] = useState<Client | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
  const [guestRooms, setGuestRooms] = useState<GuestRoomRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [fb, setFb] = useState<FeedbackState>(null);

  const load = useCallback(
    async (clientId: string, workspaceId: string) => {
      setFb(null);
      setLoading(true);
      try {
        const { data, error: loadError } = await supabase
          .from("clients")
          .select(
            "id,workspace_id,name,email,status,address,address_lat,address_lng,created_at",
          )
          .eq("id", clientId)
          .eq("workspace_id", workspaceId)
          .maybeSingle();

        if (loadError) throw loadError;

        const row = (data as Client | null) ?? null;
        setClient(row);

        if (row) {
          const tasksPromise = (async (): Promise<TaskRow[]> => {
            const { data: taskData, error: taskError } = await supabase
              .from("tasks")
              .select("id,title,due_date,is_completed")
              .eq("workspace_id", workspaceId)
              .eq("client_id", clientId)
              .order("created_at", { ascending: false })
              .limit(30);
            if (taskError) {
              const code = (taskError as { code?: string }).code ?? "";
              if (code === "42703" || code === "PGRST204") return [];
              throw taskError;
            }
            return (taskData ?? []) as TaskRow[];
          })();

          const [notesResult, dealsResult, invoicesResult, taskRows, timeRows, roomsResult] =
            await Promise.all([
              supabase
                .from("notes")
                .select("id,title")
                .eq("linked_client_id", clientId)
                .limit(20),
              supabase
                .from("deals")
                .select("id,title,value,stage")
                .eq("client_id", clientId)
                .limit(20),
              supabase
                .from("invoices")
                .select("id,amount,status")
                .eq("client_id", clientId)
                .limit(20),
              tasksPromise,
              loadTimeEntries(workspaceId, { clientId, limit: 50 }),
              supabase
                .from("guest_chat_rooms")
                .select("id,title,room_code,is_active")
                .eq("workspace_id", workspaceId)
                .eq("client_id", clientId)
                .order("created_at", { ascending: false })
                .limit(20),
            ]);
          setNotes((notesResult.data ?? []) as Note[]);
          setDeals((dealsResult.data ?? []) as Deal[]);
          setInvoices((invoicesResult.data ?? []) as Invoice[]);
          setTasks(taskRows);
          setTimeEntries(timeRows);
          setGuestRooms((roomsResult.data ?? []) as GuestRoomRow[]);
        }
      } catch (loadError) {
        setFb({
          kind: "error",
          label: t("err_load"),
          raw: rawReason(loadError),
          onRetry: () => {
            void load(clientId, workspaceId);
          },
        });
      } finally {
        setLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    if (!ws?.id || !id) return; // WS-GATE
    void load(id, ws.id);
  }, [ws?.id, id, load]);

  if (loading || !ws) {
    return (
      <div className="lm-card h-40 animate-pulse border border-hairline bg-accent-soft" />
    );
  }

  function logTime(task?: TaskRow) {
    if (!client) return;
    timer.selectClient(
      client.id,
      client.name,
      task?.id ?? null,
      task?.title ?? null,
    );
    router.push("/dashboard/timer");
  }

  if (!client) {
    if (fb) {
      return (
        <FeedbackBanner
          kind={fb.kind}
          label={fb.label}
          raw={fb.raw}
          onRetry={fb.onRetry}
        />
      );
    }
    return (
      <div className="mt-8">
        <p className="text-sm text-muted-text">{t("empty_clients")}</p>
        <Link
          href="/dashboard/clients"
          className="mt-4 inline-block text-sm font-semibold text-accent-text hover:text-accent-hover hover:underline"
        >
          {t("back")}
        </Link>
      </div>
    );
  }

  return (
    <>
      <Link
        href="/dashboard/clients"
        className="text-sm font-semibold text-accent-text transition-colors duration-200 hover:text-accent-hover hover:underline"
      >
        {t("back")}
      </Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className={sectionLabelClass}>{t("client_detail_title")}</p>
          <h1 className="mt-1 text-2xl font-light tracking-[-0.025em] text-primary-text sm:text-3xl">
            {client.name}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => logTime()}
            title={t("timer_log_time_hint")}
            className={`inline-flex items-center rounded-md border border-hairline bg-surface px-3 py-1.5 text-xs font-semibold text-primary-text transition-colors duration-200 hover:border-accent hover:bg-accent-soft hover:text-accent-text ${FOCUS_ROW}`}
          >
            {t("timer_log_time")}
          </button>
          <StatusPill status={client.status} />
        </div>
      </div>

      {fb && (
        <div className="mt-6">
          <FeedbackBanner
            kind={fb.kind}
            label={fb.label}
            raw={fb.raw}
            onRetry={fb.onRetry}
          />
        </div>
      )}

      <section className={`mt-6 ${CARD}`}>
        <h2 className={sectionLabelClass}>{t("client_detail_title")}</h2>
        <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <dt className={sectionLabelClass}>{t("email")}</dt>
            <dd className="mt-1 text-sm text-primary-text">
              {client.email ?? "—"}
            </dd>
          </div>
          <div>
            <dt className={sectionLabelClass}>{t("status")}</dt>
            <dd className="mt-1 text-sm text-primary-text">
              {t(client.status === "blocked" ? "status_blocked" : "status_active")}
            </dd>
          </div>
          <div>
            <dt className={sectionLabelClass}>{t("client_name")}</dt>
            <dd className="mt-1 text-sm text-primary-text">
              {client.name}
            </dd>
          </div>
        </dl>
      </section>

      <section className={`mt-6 ${CARD}`}>
        <h2 className={sectionLabelClass}>{t("location")}</h2>
        <p className="mt-3 text-sm text-primary-text">
          {client.address ?? "—"}
        </p>
      </section>

      <section className={`mt-6 ${CARD}`}>
        <h2 className={sectionLabelClass}>{t("notes")}</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {notes.length === 0 && (
            <p className="text-sm text-muted-text">{t("no_linked_notes")}</p>
          )}
          {notes.map((note) => (
            <Link
              key={note.id}
              href={`/dashboard/notes?note=${note.id}`}
              className={`rounded-control px-3 py-1 text-xs font-medium text-muted-text transition-colors duration-200 hover:bg-accent-soft hover:text-primary-text`}
            >
              {note.title?.trim() || "—"}
            </Link>
          ))}
        </div>
      </section>

      <section className={`mt-6 ${CARD}`}>
        <h2 className={sectionLabelClass}>{t("linked_tasks")}</h2>
        <ul className="mt-2 flex flex-col gap-2">
          {tasks.length === 0 && (
            <li className="text-sm text-muted-text">{t("no_linked_tasks")}</li>
          )}
          {tasks.map((task) => (
            <li
              key={task.id}
              className={`flex items-center justify-between gap-3 rounded-control border px-3 py-2 text-sm ${BORDER}`}
            >
              <span className="min-w-0 truncate text-primary-text">
                {task.title}
              </span>
              <span className="flex shrink-0 items-center gap-2 font-mono text-xs tabular-nums text-muted-text">
                {task.due_date && <span>{formatDate(task.due_date, locale)}</span>}
                {task.is_completed && <span>✓</span>}
                <button
                  type="button"
                  onClick={() => logTime(task)}
                  title={t("timer_log_time_hint")}
                  className={`rounded-md border border-hairline bg-surface px-2 py-0.5 text-[11px] font-semibold text-primary-text transition-colors duration-200 hover:border-accent hover:bg-accent-soft hover:text-accent-text ${FOCUS_ROW}`}
                >
                  {t("timer_log_time")}
                </button>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className={`mt-6 ${CARD}`}>
        <h2 className={sectionLabelClass}>{t("time_entries")}</h2>
        <ul className="mt-2 flex flex-col gap-2">
          {timeEntries.length === 0 && (
            <li className="text-sm text-muted-text">{t("no_time_entries")}</li>
          )}
          {timeEntries.map((entry) => (
            <li
              key={entry.id}
              className={`flex items-center justify-between gap-3 rounded-control border px-3 py-2 text-sm ${BORDER}`}
            >
              <span className="min-w-0 flex-1 truncate text-primary-text">
                {formatDate(entry.started_at, locale)}
                {entry.note ? ` · ${entry.note}` : ""}
              </span>
              <span className="flex shrink-0 items-center gap-2 font-mono text-xs tabular-nums text-muted-text">
                <span>{formatTimeDuration(entry.duration_seconds)}</span>
                <span className="rounded-full border border-hairline px-1.5 py-0.5 text-[10px]">
                  {entry.invoice_id ? t("billed") : t("unbilled")}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className={`mt-6 ${CARD}`}>
        <h2 className={sectionLabelClass}>{t("guest_rooms")}</h2>
        <ul className="mt-2 flex flex-col gap-2">
          {guestRooms.length === 0 && (
            <li className="text-sm text-muted-text">{t("no_guest_rooms")}</li>
          )}
          {guestRooms.map((room) => (
            <li
              key={room.id}
              className={`flex items-center justify-between gap-3 rounded-control border px-3 py-2 text-sm ${BORDER}`}
            >
              <a
                href={`/c/${room.room_code}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 truncate font-semibold text-accent-text hover:text-accent-hover hover:underline"
              >
                {room.title || room.room_code}
              </a>
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-text">
                {room.is_active ? t("status_active") : t("room_closed")}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className={`mt-6 ${CARD}`}>
        <h2 className={sectionLabelClass}>{t("deals")}</h2>
        <ul className="mt-2 flex flex-col gap-2">
          {deals.length === 0 && (
            <li className="text-sm text-muted-text">{t("no_deals_yet")}</li>
          )}
          {deals.map((deal) => (
            <li
              key={deal.id}
              className={`flex items-center justify-between rounded-control border px-3 py-2 text-sm ${BORDER}`}
            >
              <span className="text-primary-text">{deal.title}</span>
              <span className="font-semibold text-primary-text">
                {formatCurrency(deal.value, locale)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className={`mt-6 ${CARD}`}>
        <h2 className={sectionLabelClass}>{t("invoices")}</h2>
        <ul className="mt-2 flex flex-col gap-2">
          {invoices.length === 0 && (
            <li className="text-sm text-muted-text">{t("no_invoices_yet")}</li>
          )}
          {invoices.map((invoice) => (
            <li
              key={invoice.id}
              className={`flex items-center justify-between rounded-control border px-3 py-2 text-sm ${BORDER}`}
            >
              <span className="text-muted-text">
                {t(invoiceStatusKey(invoice.status))}
              </span>
              <span className="font-semibold text-primary-text">
                {formatCurrency(invoice.amount, locale)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
