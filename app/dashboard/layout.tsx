"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { NAV_GROUPS, isNavLocked, type NavIcon } from "./nav-config";
import { useProfile } from "./ProfileContext";
import { WorkspaceProvider, useWorkspace } from "./WorkspaceContext";
import WorkspaceSwitcher from "./WorkspaceSwitcher";
import { CollabDockProvider } from "./CollabDockContext";
import CornerDock from "@/app/components/CornerDock";
import ClientsSubNav from "@/app/components/ClientsSubNav";
import LancerMentsLogoMark from "@/app/components/LancerMentsLogoMark";

const ICON_PATHS: Record<NavIcon, string> = {
  dashboard: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  tasks: "M4 7l2 2 4-4M14 8h6M4 17l2 2 4-4M14 18h6",
  notes: "M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7",
  calendar: "M4 6h16v15H4zM4 10h16M9 3v4M15 3v4",
  clients: "M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M5 20a7 7 0 0 1 14 0",
  crm: "M3 7h18v13H3zM8 7V4h8v3M3 13h18",
  invoices: "M6 3h12v18H6zM9 8h6M9 12h6M9 16h4",
  analytics: "M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3",
  organizer: "M12 3l9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5",
  hub: "M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M2 20a6 6 0 0 1 12 0M14 14.5a6 6 0 0 1 8 5.5",
  profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M5 20a7 7 0 0 1 14 0",
  security: "M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z",
  settings:
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19.4 13.5l1.6-.9-2-3.4-1.6.9a7.6 7.6 0 0 0-1.8-1L15.4 7h-4l-.2 2.1a7.6 7.6 0 0 0-1.8 1l-1.6-.9-2 3.4 1.6.9a7.6 7.6 0 0 0 0 2.1l-1.6.9 2 3.4 1.6-.9c.5.4 1.1.8 1.8 1l.2 2.1h4l.2-2.1c.7-.2 1.3-.6 1.8-1l1.6.9 2-3.4-1.6-.9a7.6 7.6 0 0 0 0-2.1Z",
};

function NavIconSvg({ icon }: { icon: NavIcon }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d={ICON_PATHS[icon]} />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
      className="shrink-0 opacity-50"
    >
      <rect x="4" y="10" width="16" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );
}



function BellIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" />
      <path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </svg>
  );
}

type AlertKind = "task" | "invoice" | "event";
type AlertItem = { id: string; kind: AlertKind; title: string; date: string; href: string };

function isoDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function shiftDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00`);
  date.setDate(date.getDate() + days);
  return isoDay(date);
}

function alertKey(item: AlertItem): string {
  return `${item.kind}-${item.id}-${item.date}`;
}

function NotificationsBell() {
  const t = useTranslations();
  const { activeWorkspace } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [overdue, setOverdue] = useState<AlertItem[]>([]);
  const [approaching, setApproaching] = useState<AlertItem[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const workspaceId = activeWorkspace?.id;
    if (!workspaceId) {
      setDismissed(new Set());
      return;
    }
    try {
      const raw = window.localStorage.getItem(
        `lancerments_dismissed_alerts_${workspaceId}`,
      );
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      setDismissed(
        new Set(
          Array.isArray(parsed)
            ? parsed.filter((entry): entry is string => typeof entry === "string")
            : [],
        ),
      );
    } catch {
      setDismissed(new Set());
    }
  }, [activeWorkspace?.id]);

  function persistDismissed(next: Set<string>, workspaceId: string) {
    setDismissed(next);
    try {
      window.localStorage.setItem(
        `lancerments_dismissed_alerts_${workspaceId}`,
        JSON.stringify([...next]),
      );
    } catch {
      /* storage unavailable — dismissal stays in memory */
    }
  }

  function dismissAlert(item: AlertItem) {
    const workspaceId = activeWorkspace?.id;
    if (!workspaceId) return;
    const next = new Set(dismissed);
    next.add(alertKey(item));
    persistDismissed(next, workspaceId);
  }

  function markAllRead() {
    const workspaceId = activeWorkspace?.id;
    if (!workspaceId) return;
    const next = new Set(dismissed);
    for (const item of [...overdue, ...approaching]) next.add(alertKey(item));
    persistDismissed(next, workspaceId);
  }

  async function refresh() {
    const workspaceId = activeWorkspace?.id;
    if (!workspaceId) {
      setOverdue([]);
      setApproaching([]);
      return;
    }

    const today = isoDay(new Date());
    const horizon = shiftDays(today, 3);

    try {
      const [taskResult, invoiceResult, eventResult] = await Promise.all([
        supabase
          .from("tasks")
          .select("id,title,due_date,is_completed")
          .eq("workspace_id", workspaceId),
        supabase
          .from("invoices")
          .select("id,number,due_date,status,amount")
          .eq("workspace_id", workspaceId),
        supabase
          .from("calendar_events")
          .select("id,title,event_date,start_time")
          .eq("workspace_id", workspaceId),
      ]);

      const nextOverdue: AlertItem[] = [];
      const nextApproaching: AlertItem[] = [];

      for (const task of (taskResult.data ?? []) as {
        id: string;
        title: string;
        due_date: string | null;
        is_completed: boolean;
      }[]) {
        const due = task.due_date ? String(task.due_date).slice(0, 10) : null;
        if (task.is_completed || !due) continue;
        const item: AlertItem = {
          id: task.id,
          kind: "task",
          title: task.title,
          date: due,
          href: "/dashboard/tasks",
        };
        if (due < today) nextOverdue.push(item);
        else if (due <= horizon) nextApproaching.push(item);
      }

      for (const invoice of (invoiceResult.data ?? []) as {
        id: string;
        number: string | null;
        due_date: string | null;
        status: string | null;
      }[]) {
        const due = invoice.due_date ? String(invoice.due_date).slice(0, 10) : null;
        const status = invoice.status ?? "draft";
        if (!due || status === "paid" || status === "archived") continue;
        const item: AlertItem = {
          id: invoice.id,
          kind: "invoice",
          title:
            invoice.number ??
            `LM-${invoice.id.replace(/-/g, "").slice(0, 6).toUpperCase()}`,
          date: due,
          href: "/dashboard/invoices",
        };
        if (due < today) nextOverdue.push(item);
        else if (due <= horizon) nextApproaching.push(item);
      }

      if (!eventResult.error) {
        for (const event of (eventResult.data ?? []) as {
          id: string;
          title: string;
          event_date: string;
          start_time: string | null;
        }[]) {
          const day = String(event.event_date).slice(0, 10);
          if (day < today || day > horizon) continue;
          nextApproaching.push({
            id: event.id,
            kind: "event",
            title: `${event.start_time ? `${event.start_time} ` : ""}${event.title}`,
            date: day,
            href: "/dashboard/calendar",
          });
        }
      }

      const byDate = (a: AlertItem, b: AlertItem) => a.date.localeCompare(b.date);
      setOverdue(nextOverdue.sort(byDate));
      setApproaching(nextApproaching.sort(byDate));
    } catch {
      setOverdue([]);
      setApproaching([]);
    }
  }

  useEffect(() => {
    void refresh();
  }, [activeWorkspace?.id]);

  useEffect(() => {
    if (open) void refresh();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (popoverRef.current?.contains(target)) return;
      if (buttonRef.current?.contains(target)) return;
      setOpen(false);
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

  const activeOverdue = overdue.filter((item) => !dismissed.has(alertKey(item)));
  const activeApproaching = approaching.filter(
    (item) => !dismissed.has(alertKey(item)),
  );
  const count = activeOverdue.length + activeApproaching.length;

  const groups: { key: "overdue" | "approaching"; items: AlertItem[] }[] = [
    { key: "overdue", items: activeOverdue },
    { key: "approaching", items: activeApproaching },
  ];

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        ref={buttonRef}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((current) => !current);
        }}
        onMouseDown={(event) => event.stopPropagation()}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t("notifications")}
        className="relative flex h-8 w-8 items-center justify-center rounded-full border border-[#E2B4CC]/25 bg-[#FFFFFF] text-[#7E4E68] transition-colors duration-200 hover:bg-[#E2B4CC]/10 dark:bg-[#1E161E] dark:text-[#E2B4CC]"
      >
        <BellIcon />
        {count > 0 && (
          <span className="absolute -top-1 -end-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E2B4CC] px-1 font-mono text-[10px] font-bold tabular-nums text-[#120D12]">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>

      {open && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label={t("notifications")}
          className="fixed left-4 top-14 z-[70] max-h-[75vh] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border border-[#E2B4CC]/30 bg-[#FFFFFF] p-4 shadow-2xl dark:bg-[#1E161E] sm:left-60"
        >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#151115] dark:text-[#F8F2F6]">
                {t("notifications")}
              </p>
              {count > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="rounded-md border border-[#E2B4CC]/40 px-2 py-1 text-[10px] font-semibold text-[#7E4E68] transition-colors duration-200 hover:bg-[#E2B4CC]/10 dark:text-[#E2B4CC]"
                >
                  {t("mark_all_read")}
                </button>
              )}
            </div>

            {count === 0 ? (
              <p className="mt-2 text-xs leading-relaxed text-[#151115]/80 dark:text-white/75">
                {t("no_alerts")}
              </p>
            ) : (
              <div className="mt-2 flex max-h-80 flex-col gap-3 overflow-y-auto">
                {groups.map((group) =>
                  group.items.length === 0 ? null : (
                    <section key={group.key}>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#7E4E68] dark:text-[#E2B4CC]">
                        {t(group.key)}
                      </p>
                      <ul className="mt-1 flex flex-col gap-1">
                        {group.items.map((item) => (
                          <li
                            key={alertKey(item)}
                            className="flex items-center gap-1"
                          >
                            <Link
                              href={item.href}
                              onClick={() => setOpen(false)}
                              className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 transition-colors duration-200 hover:bg-[#E2B4CC]/10"
                            >
                              <span className="min-w-0 flex-1 truncate text-xs text-[#151115] dark:text-[#F8F2F6]">
                                {item.title}
                              </span>
                              <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#151115]/80 dark:text-white/75">
                                {item.date.slice(5)}
                              </span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => dismissAlert(item)}
                              aria-label={t("dismiss")}
                              className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[#7E4E68] transition-colors duration-200 hover:bg-[#E2B4CC]/15 dark:text-[#C4B0BC] dark:opacity-100"
                            >
                              <span aria-hidden="true">×</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ),
                )}
              </div>
            )}
        </div>
      )}
    </div>
  );
}

function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations();
  const { planCanonical } = useProfile();
  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  return (
    <aside className="sticky top-0 flex h-screen w-full shrink-0 flex-col overflow-y-auto border-b border-[#E2D8E0] bg-[#FFFFFF] p-6 md:w-64 md:border-b-0 md:border-e dark:border-[#4A2E46] dark:bg-[#221C21]">
      <div className="flex items-center justify-between gap-2 pt-5 pb-3">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <LancerMentsLogoMark alt="" className="h-6 w-6 shrink-0 rounded-md object-contain" />
          <span className="truncate text-xl font-semibold tracking-tight text-[#151115] dark:text-[#F8F4F7]">
            LancerMents
          </span>
        </Link>
        <NotificationsBell />
      </div>

      <div className="mt-6">
        <WorkspaceSwitcher />
      </div>

      <nav className="mt-6 flex flex-1 flex-col gap-5">
        {NAV_GROUPS.map((group, index) => (
          <div key={group.labelKey} className="flex flex-col gap-1">
            <p
              className={`px-3 pb-1 text-[11px] tracking-normal text-[#151115]/80 dark:text-white/75 ${
                index === NAV_GROUPS.length - 1 ? "pt-3" : ""
              }`}
            >
              {t(group.labelKey)}
            </p>
            {group.items.map((item) => {
              const active =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname.startsWith(item.href);
              const locked = isNavLocked(item, planCanonical);

              return (
                <div key={item.href} className="flex flex-col">
                  <Link
                    href={item.href}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all duration-200 ${
                      active
                        ? "bg-[#151115]/10 font-semibold text-[#151115] dark:bg-[#D8A8D3]/10 dark:text-[#F8F4F7]"
                        : "font-medium text-[#151115]/80 hover:bg-[#151115]/10 dark:text-white/75 dark:hover:bg-[#151115]/10"
                    }`}
                  >
                    <NavIconSvg icon={item.icon} />
                    <span className="flex-1 truncate">{t(`nav.${item.key}`)}</span>
                    {locked && <LockIcon />}
                  </Link>
                  {item.key === "clients" && (
                    <Suspense fallback={null}>
                      <ClientsSubNav />
                    </Suspense>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </nav>

      <p className="mt-4 px-1 text-xs text-[#151115]/80 dark:text-white/75">
        Public beta · Free
      </p>

      <div className="mt-3">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full rounded-lg border border-[#E2D8E0] px-3 py-2 text-sm font-semibold text-[#151115] transition-all duration-200 hover:shadow-lg dark:border-[#4A2E46] dark:text-[#F8F4F7]"
        >
          {t("logout")}
        </button>
      </div>
    </aside>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <WorkspaceProvider>
      <CollabDockProvider>
        <div className="flex min-h-screen flex-col bg-[#F8F4F7] text-[#151115] transition-colors duration-300 md:flex-row dark:bg-[#151115] dark:text-[#F8F4F7]">
          <Sidebar />
          <main className="min-w-0 flex-1 px-4 pt-8 pb-12 md:px-10">{children}</main>
          <CornerDock />
        </div>
      </CollabDockProvider>
    </WorkspaceProvider>
  );
}
