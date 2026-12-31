"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { readTwoFactorVerifiedFor } from "@/app/components/useAuthState";
import { getStoredTheme, resolveDark, setTheme } from "@/lib/theme";
import { NAV_GROUPS, isNavLocked, type NavIcon } from "./nav-config";
import { useProfile } from "./ProfileContext";
import { WorkspaceProvider } from "./WorkspaceContext";
import WorkspaceSwitcher from "./WorkspaceSwitcher";
import { CollabDockProvider } from "./CollabDockContext";
import { TimerProvider, useTimer } from "@/app/components/useClientTimer";
import CornerDock from "@/app/components/CornerDock";
import ClientsSubNav from "@/app/components/ClientsSubNav";
import LancerMentsLogoMark from "@/app/components/LancerMentsLogoMark";
import { PLAN_TIERS } from "@/lib/plans";

const isDesktop = process.env.NEXT_PUBLIC_APP_TARGET === "desktop";

const SIDEBAR_COLLAPSED_KEY = "lm_sidebar_collapsed";
const SIDEBAR_WIDTH_KEY = "lm_sidebar_width";
const SIDEBAR_DEFAULT_WIDTH = 240;
const SIDEBAR_MIN_WIDTH = 210;
const SIDEBAR_MAX_WIDTH = 340;
const SIDEBAR_COLLAPSE_THRESHOLD = 185;
const SIDEBAR_RESTORE_MIN_WIDTH = 220;

const ICON_PATHS: Record<NavIcon, string> = {
  tasks: "M4 7l2 2 4-4M14 8h6M4 17l2 2 4-4M14 18h6",
  timer: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2",
  notes: "M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7",
  calendar: "M4 6h16v15H4zM4 10h16M9 3v4M15 3v4",
  clients: "M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M5 20a7 7 0 0 1 14 0",
  crm: "M3 7h18v13H3zM8 7V4h8v3M3 13h18",
  invoices: "M6 3h12v18H6zM9 8h6M9 12h6M9 16h4",
  analytics: "M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3",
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
  return `${item.kind}-${item.id}`;
}

function NotificationsBell() {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [overdue, setOverdue] = useState<AlertItem[]>([]);
  const [approaching, setApproaching] = useState<AlertItem[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [dismissedKeys, setDismissedKeys] = useState<string[]>([]);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Load persistent dismissals once the signed-in user is known.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user || !active) return;
        setUserId(user.id);
        const { data, error } = await supabase
          .from("dismissed_notifications")
          .select("alert_key")
          .eq("user_id", user.id);
        if (error) throw error;
        if (!active) return;
        setDismissedKeys(
          ((data ?? []) as { alert_key: string }[])
            .map((row) => row.alert_key)
            .filter((key): key is string => typeof key === "string"),
        );
      } catch (loadError) {
        console.error("[notifications] dismissed load failed", loadError);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function persistDismissals(keys: string[], previous: string[]) {
    if (!userId || keys.length === 0) return;
    const { error } = await supabase
      .from("dismissed_notifications")
      .upsert(
        keys.map((alert_key) => ({ user_id: userId, alert_key })),
        { onConflict: "user_id,alert_key" },
      );
    if (error) {
      console.error("[notifications] dismissal save failed", error);
      // Roll back only the keys added by this failed write.
      setDismissedKeys((current) =>
        current.filter(
          (key) => !keys.includes(key) || previous.includes(key),
        ),
      );
    }
  }

  function dismissAlert(item: AlertItem) {
    const key = alertKey(item);
    if (dismissedKeys.includes(key)) return;
    const previous = dismissedKeys;
    setDismissedKeys((current) =>
      current.includes(key) ? current : [...current, key],
    );
    void persistDismissals([key], previous);
  }

  function markAllRead() {
    const keys = [...overdue, ...approaching]
      .map((item) => alertKey(item))
      .filter((key) => !dismissedKeys.includes(key));
    if (keys.length === 0) return;
    const previous = dismissedKeys;
    setDismissedKeys((current) => [
      ...current,
      ...keys.filter((key) => !current.includes(key)),
    ]);
    void persistDismissals(keys, previous);
  }

  async function refresh() {
    const today = isoDay(new Date());
    const horizon = shiftDays(today, 3);

    try {
      const [taskResult, invoiceResult, eventResult] = await Promise.all([
        supabase
          .from("tasks")
          .select("id,title,due_date,is_completed"),
        supabase
          .from("invoices")
          .select("id,number,due_date,status,amount"),
        supabase
          .from("calendar_events")
          .select("id,title,event_date,start_time"),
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
  }, []);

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

  const activeOverdue = overdue.filter(
    (item) => !dismissedKeys.includes(alertKey(item)),
  );
  const activeApproaching = approaching.filter(
    (item) => !dismissedKeys.includes(alertKey(item)),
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
        className="relative flex h-8 w-8 items-center justify-center rounded-full bg-mauve-surface text-mauve-muted transition-colors duration-200 hover:bg-mauve-accent-soft hover:text-mauve-accent-text"
      >
        <BellIcon />
        {count > 0 && (
          <span className="lm-numeric absolute -top-1 -end-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-mauve-accent px-1 font-mono text-[10px] font-bold text-mauve-accent-fg">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>

      {open && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label={t("notifications")}
          className="lm-card fixed left-4 top-14 z-[70] max-h-[75vh] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto border border-mauve-hairline bg-mauve-surface p-4 sm:left-60"
        >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-mauve-ink">
                {t("notifications")}
              </p>
              {count > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="rounded-control px-2 py-1 text-[10px] font-semibold text-mauve-accent-text transition-colors duration-200 hover:bg-mauve-accent-soft"
                >
                  {t("mark_all_read")}
                </button>
              )}
            </div>

            {count === 0 ? (
              <p className="mt-2 text-xs leading-relaxed text-mauve-muted">
                {t("no_alerts")}
              </p>
            ) : (
              <div className="mt-2 flex max-h-80 flex-col gap-3 overflow-y-auto">
                {groups.map((group) =>
                  group.items.length === 0 ? null : (
                    <section key={group.key}>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-mauve-muted">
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
                              className="flex min-w-0 flex-1 items-center gap-2 rounded-control px-2 py-1.5 transition-colors duration-200 hover:bg-mauve-accent-soft"
                            >
                              <span className="min-w-0 flex-1 truncate text-xs text-mauve-ink">
                                {item.title}
                              </span>
                              <span className="lm-numeric shrink-0 font-mono text-[10px] text-mauve-muted">
                                {item.date.slice(5)}
                              </span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => dismissAlert(item)}
                              aria-label={t("dismiss")}
                              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-control text-mauve-muted transition-colors duration-200 hover:bg-mauve-accent-soft hover:text-mauve-accent-text"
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

function MenuIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

function MobileThemeToggle() {
  const t = useTranslations();
  const [dark, setDark] = useState(true);

  useEffect(() => {
    setDark(resolveDark(getStoredTheme()));
  }, []);

  function choose(mode: "light" | "dark") {
    setDark(mode === "dark");
    setTheme(mode);
  }

  const active = "rounded-full bg-mauve-accent text-mauve-accent-fg shadow-sm";
  const idle = "rounded-full text-mauve-ink hover:bg-mauve-surface";

  return (
    <div
      role="group"
      aria-label={dark ? t("light") : t("dark")}
      className="flex h-11 shrink-0 items-center gap-1 rounded-full border border-mauve-hairline bg-mauve-raised p-1"
    >
      <button
        type="button"
        onClick={() => choose("light")}
        aria-pressed={!dark}
        aria-label={t("light")}
        className={`flex h-9 w-9 items-center justify-center transition-colors duration-150 ${
          dark ? idle : active
        }`}
      >
        <SunIcon />
      </button>
      <button
        type="button"
        onClick={() => choose("dark")}
        aria-pressed={dark}
        aria-label={t("dark")}
        className={`flex h-9 w-9 items-center justify-center transition-colors duration-150 ${
          dark ? active : idle
        }`}
      >
        <MoonIcon />
      </button>
    </div>
  );
}

function SidebarNavLinks({
  onNavigate,
  narrow = false,
}: {
  onNavigate?: () => void;
  narrow?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations();
  const timer = useTimer();
  const { planCanonical } = useProfile();
  const activePlanName = planCanonical
    ? PLAN_TIERS.find((plan) => plan.slug === planCanonical)?.name
    : null;
  const footerBadge = narrow
    ? (activePlanName ?? t("sidebar_plan_free"))
    : t("public_beta_free");

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  function handleGoToDocs() {
    onNavigate?.();
    router.push("/docs");
  }

  return (
    <>
      <nav className="mt-4 flex flex-1 flex-col gap-4">
        {NAV_GROUPS.map((group, index) => (
          <div key={group.labelKey} className="flex flex-col gap-1">
            <p
              className={`px-3 pb-1 text-[11px] font-semibold text-mauve-muted ${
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
                    onClick={() => onNavigate?.()}
                    className={`flex min-h-11 items-center gap-3 rounded-control px-3 py-2 text-sm transition-colors duration-200 lg:min-h-10 ${
                      active
                        ? "bg-mauve-accent-soft font-semibold text-mauve-accent-text"
                        : "font-medium text-mauve-muted hover:bg-mauve-accent-soft hover:text-mauve-ink"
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

      {timer.running && (
        <Link
          href="/dashboard/timer"
          onClick={() => onNavigate?.()}
          data-tooltip={t("time.sidebarHint")}
          className="lm-tooltip relative mt-4 flex items-center justify-between gap-2 rounded-control bg-mauve-accent-soft px-3 py-2 text-xs font-semibold text-mauve-accent-text [--lm-tooltip-max:100%]"
        >
          <span className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-mauve-accent" aria-hidden="true" />
            {t("time.title")}
          </span>
          <span
            role="timer"
            className="lm-numeric font-mono tabular-nums"
          >
            {timer.formatted}
          </span>
        </Link>
      )}

      <p className="mt-4 inline-flex w-fit max-w-full items-center whitespace-nowrap rounded-full bg-mauve-raised px-2.5 py-1 text-[11px] font-semibold text-mauve-muted">
        {footerBadge}
      </p>

      <div className="mt-3">
        <button
          type="button"
          onClick={handleLogout}
          className="min-h-11 w-full whitespace-nowrap rounded-control px-3 py-2 text-sm font-semibold text-mauve-ink transition-colors duration-200 hover:bg-mauve-accent-soft lg:min-h-10"
        >
          {t("logout")}
        </button>
      </div>

      {isDesktop && (
        <div className="mt-2">
          <button
            type="button"
            onClick={handleGoToDocs}
            className="min-h-11 w-full whitespace-nowrap rounded-control px-3 py-2 text-sm font-semibold text-mauve-ink transition-colors duration-200 hover:bg-mauve-accent-soft lg:min-h-10"
          >
            {t("go_to_docs")}
          </button>
        </div>
      )}
    </>
  );
}

function Sidebar({
  width,
  collapsed,
  resizing,
  onCollapse,
  onResizeStart,
}: {
  width: number;
  collapsed: boolean;
  resizing: boolean;
  onCollapse: () => void;
  onResizeStart: (event: React.PointerEvent<HTMLDivElement>) => void;
}) {
  const t = useTranslations();
  const tight = width < 260;

  return (
    <aside
      style={{ width: collapsed ? 0 : `${width}px` }}
      className={`relative sticky top-0 hidden h-screen shrink-0 overflow-hidden bg-mauve-raised lg:flex ${
        resizing && !collapsed ? "" : "transition-all duration-200"
      } ${
        collapsed
          ? "w-0 overflow-hidden border-r-0 opacity-0 pointer-events-none"
          : "border-r border-mauve-hairline opacity-100"
      }`}
    >
      <div
        className={`flex h-full min-w-0 flex-1 flex-col overflow-y-auto overflow-x-hidden ${
          tight ? "p-3" : "px-4 py-5"
        }`}
      >
        <div
          className={`flex items-center gap-2 pt-2 pb-3 ${
            isDesktop ? "justify-center" : "justify-between"
          }`}
        >
          {!isDesktop && (
            <Link
              href="/"
              className={`flex shrink-0 items-center ${tight ? "gap-1.5" : "gap-2.5"}`}
            >
              <LancerMentsLogoMark
                alt=""
                className={`shrink-0 rounded-md object-contain ${
                  tight ? "h-5 w-5" : "h-6 w-6"
                }`}
              />
              <span
                className={`whitespace-nowrap font-semibold tracking-tight text-mauve-ink ${
                  tight ? "text-base" : "text-xl"
                }`}
              >
                LancerMents
              </span>
            </Link>
          )}
          <div className="flex shrink-0 items-center gap-1">
            <NotificationsBell />
            <button
              type="button"
              onClick={onCollapse}
              aria-label={t("collapse_sidebar")}
              title={t("collapse_sidebar")}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-mauve-muted transition-colors duration-200 hover:bg-mauve-accent-soft hover:text-mauve-ink"
            >
              <PanelLeftClose size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-4">
          <WorkspaceSwitcher />
        </div>

        <SidebarNavLinks narrow={width < 250} />
      </div>

      <div
        role="separator"
        aria-orientation="vertical"
        onPointerDown={onResizeStart}
        className="absolute right-0 top-0 z-20 h-full w-1.5 cursor-col-resize touch-none transition-colors hover:bg-mauve-accent/40"
      />
    </aside>
  );
}

function MobileDrawer({
  onClose,
  children,
}: {
  onClose: () => void;
  children: React.ReactNode;
}) {
  const t = useTranslations();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 lg:hidden" onClick={onClose}>
      <div
        className={`absolute inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity duration-200 ${
          shown ? "opacity-100" : "opacity-0"
        }`}
      />
      <aside
        className={`absolute inset-y-0 start-0 flex w-72 max-w-[85vw] flex-col overflow-y-auto border-e border-mauve-hairline bg-mauve-raised p-5 transition-transform duration-200 ease-out motion-reduce:transition-none ${
          shown ? "translate-x-0" : "-translate-x-full"
        }`}
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className={`flex items-center gap-2 ${
            isDesktop ? "justify-end" : "justify-between"
          }`}
        >
          {!isDesktop && (
            <p className="truncate text-sm font-semibold tracking-tight text-mauve-ink">
              LancerMents
            </p>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-mauve-muted transition-colors duration-200 hover:bg-mauve-accent-soft hover:text-mauve-ink"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
        {children}
      </aside>
    </div>
  );
}

function DashboardMfaGate({ children }: { children: React.ReactNode }) {
  const t = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();
        if (!active) return;
        if (userError || !user) {
          router.replace("/login");
          return;
        }

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("mfa_method")
          .eq("id", user.id)
          .maybeSingle();
        if (!active) return;
        if (profileError) throw profileError;

        const mfaMethod = (profile as { mfa_method?: string | null } | null)
          ?.mfa_method;
        if (mfaMethod === "email") {
          const verifiedFor = readTwoFactorVerifiedFor();
          if (verifiedFor !== user.id) {
            setAllowed(false);
            router.replace("/verify-2fa");
            return;
          }
        }

        const { data: dateOfBirth, error: dobError } = await supabase.rpc(
          "get_my_date_of_birth",
        );
        if (!active) return;
        if (dobError) throw dobError;
        if (!dateOfBirth) {
          setAllowed(false);
          router.replace("/complete-profile");
          return;
        }

        setAllowed(true);
      } catch (gateError) {
        console.error("[dashboard] 2FA gate check failed", gateError);
        if (active) setAllowed(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [router, pathname]);

  if (!allowed) {
    return (
      <div
        className="flex min-h-[50vh] items-center justify-center"
        aria-busy="true"
        aria-live="polite"
      >
        <span
          aria-hidden="true"
          className="h-6 w-6 animate-spin rounded-full border-2 border-mauve-accent/30 border-t-mauve-accent"
        />
        <span className="sr-only">{t("loading")}</span>
      </div>
    );
  }
  return <>{children}</>;
}

const NAV_SHORTCUTS: { code: string; href: string }[] = [
  { code: "Digit0", href: "/dashboard" },
  { code: "Digit1", href: "/dashboard/tasks" },
  { code: "Digit2", href: "/dashboard/timer" },
  { code: "Digit3", href: "/dashboard/clients" },
  { code: "Digit4", href: "/dashboard/invoices" },
  { code: "Digit5", href: "/dashboard/notes" },
  { code: "Digit6", href: "/dashboard/calendar" },
  { code: "Digit7", href: "/dashboard/hub" },
];

function isEditableElement(element: Element | null): boolean {
  if (!element) return false;
  if (element.closest("input, textarea, select")) return true;
  const editable = element.closest("[contenteditable]");
  if (!editable) return false;
  const value = editable.getAttribute("contenteditable");
  return value === "" || value === "true" || value === "plaintext-only";
}

function isEditableTarget(target: EventTarget | null): boolean {
  const targetElement = target instanceof Element ? target : null;
  const activeElement =
    typeof document !== "undefined" ? document.activeElement : null;
  return isEditableElement(targetElement) || isEditableElement(activeElement);
}

function WorkspaceShortcuts() {
  const router = useRouter();
  const { toggle, hydrated } = useTimer();

  useEffect(() => {
    if (!isDesktop) return;

    function onKeyDown(event: KeyboardEvent) {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }
      if (event.defaultPrevented || event.repeat || event.isComposing) return;
      if (isEditableTarget(event.target)) return;

      if (event.code === "KeyT") {
        event.preventDefault();
        if (hydrated) toggle();
        return;
      }

      const match = NAV_SHORTCUTS.find((item) => item.code === event.code);
      if (!match) return;
      event.preventDefault();
      router.push(match.href);
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router, toggle, hydrated]);

  return null;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const t = useTranslations();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(SIDEBAR_DEFAULT_WIDTH);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const lastSidebarWidthRef = useRef(SIDEBAR_DEFAULT_WIDTH);
  const resizeStateRef = useRef<{
    startX: number;
    startWidth: number;
    latestWidth: number;
    collapsed: boolean;
  } | null>(null);
  const resizeCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    try {
      const savedWidthRaw = window.localStorage.getItem(SIDEBAR_WIDTH_KEY);
      const parsedWidth =
        savedWidthRaw !== null && savedWidthRaw !== ""
          ? Number(savedWidthRaw)
          : NaN;
      let restoredWidth = SIDEBAR_DEFAULT_WIDTH;
      if (Number.isFinite(parsedWidth) && parsedWidth >= SIDEBAR_MIN_WIDTH) {
        restoredWidth = Math.min(SIDEBAR_MAX_WIDTH, parsedWidth);
      }
      const restoreWidth = Math.max(
        SIDEBAR_RESTORE_MIN_WIDTH,
        restoredWidth,
      );
      lastSidebarWidthRef.current = restoreWidth;

      const collapsedSaved =
        window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true";
      const legacyNarrowRail =
        Number.isFinite(parsedWidth) &&
        parsedWidth > 0 &&
        parsedWidth < SIDEBAR_COLLAPSE_THRESHOLD;

      if (collapsedSaved || legacyNarrowRail) {
        setSidebarWidth(0);
        setIsSidebarCollapsed(true);
      } else {
        setSidebarWidth(restoredWidth);
        setIsSidebarCollapsed(false);
      }
    } catch {
      /* default to open */
    }
  }, []);

  useEffect(() => {
    return () => {
      resizeCleanupRef.current?.();
      resizeCleanupRef.current = null;
    };
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  function persistSidebar(width: number, collapsed: boolean) {
    try {
      const storedWidth = collapsed
        ? Math.max(SIDEBAR_RESTORE_MIN_WIDTH, lastSidebarWidthRef.current)
        : width;
      window.localStorage.setItem(SIDEBAR_WIDTH_KEY, String(storedWidth));
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(collapsed));
    } catch {
      /* ignore storage errors */
    }
  }

  function collapseSidebar() {
    if (sidebarWidth >= SIDEBAR_MIN_WIDTH) {
      lastSidebarWidthRef.current = Math.max(
        SIDEBAR_RESTORE_MIN_WIDTH,
        sidebarWidth,
      );
    }
    setSidebarWidth(0);
    setIsSidebarCollapsed(true);
    persistSidebar(0, true);
  }

  function expandSidebar() {
    const restored = Math.max(
      SIDEBAR_RESTORE_MIN_WIDTH,
      Math.min(
        SIDEBAR_MAX_WIDTH,
        lastSidebarWidthRef.current || SIDEBAR_DEFAULT_WIDTH,
      ),
    );
    lastSidebarWidthRef.current = restored;
    setSidebarWidth(restored);
    setIsSidebarCollapsed(false);
    persistSidebar(restored, false);
  }

  function beginResize(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();

    const startX = event.clientX;
    const startWidth = sidebarWidth;
    resizeStateRef.current = {
      startX,
      startWidth,
      latestWidth: startWidth,
      collapsed: false,
    };
    setIsResizing(true);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const onMove = (moveEvent: PointerEvent) => {
      const current = resizeStateRef.current;
      if (!current) return;
      const raw = current.startWidth + (moveEvent.clientX - current.startX);
      if (raw < SIDEBAR_COLLAPSE_THRESHOLD) {
        current.collapsed = true;
        setSidebarWidth(0);
        setIsSidebarCollapsed(true);
        return;
      }
      current.collapsed = false;
      const clamped = Math.max(
        SIDEBAR_MIN_WIDTH,
        Math.min(SIDEBAR_MAX_WIDTH, Math.round(raw)),
      );
      current.latestWidth = clamped;
      lastSidebarWidthRef.current = Math.max(SIDEBAR_RESTORE_MIN_WIDTH, clamped);
      setSidebarWidth(clamped);
      setIsSidebarCollapsed(false);
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      resizeStateRef.current = null;
      resizeCleanupRef.current = null;
    };

    function finish() {
      const current = resizeStateRef.current;
      if (current) {
        if (current.collapsed) {
          setSidebarWidth(0);
          setIsSidebarCollapsed(true);
          persistSidebar(0, true);
        } else {
          const finalWidth = Math.max(
            SIDEBAR_MIN_WIDTH,
            Math.min(SIDEBAR_MAX_WIDTH, current.latestWidth),
          );
          lastSidebarWidthRef.current = Math.max(
            SIDEBAR_RESTORE_MIN_WIDTH,
            finalWidth,
          );
          setSidebarWidth(finalWidth);
          setIsSidebarCollapsed(false);
          persistSidebar(finalWidth, false);
        }
      }
      setIsResizing(false);
      cleanup();
    }

    resizeCleanupRef.current = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
  }

  return (
    <WorkspaceProvider>
      <TimerProvider>
        <CollabDockProvider>
          {isDesktop && <WorkspaceShortcuts />}
          <div className="lm-mauve min-h-screen transition-colors duration-300">
          <header
            className={`sticky top-0 z-40 flex h-14 items-center border-b border-mauve-hairline bg-mauve-surface/95 px-4 backdrop-blur-md lg:hidden ${
              isDesktop ? "justify-center" : "justify-between"
            }`}
          >
            <div
              className={`flex items-center ${
                isDesktop ? "gap-1" : "min-w-0 gap-2"
              }`}
            >
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label={t("menu")}
                aria-expanded={drawerOpen}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-mauve-ink transition-colors duration-200 hover:bg-mauve-accent-soft"
              >
                <MenuIcon />
              </button>
              {isDesktop ? (
                <NotificationsBell />
              ) : (
                <Link href="/" className="flex min-w-0 items-center gap-2">
                  <LancerMentsLogoMark alt="" className="h-6 w-6 shrink-0 rounded-md object-contain" />
                  <span className="truncate text-base font-semibold tracking-tight text-mauve-ink">
                    LancerMents
                  </span>
                </Link>
              )}
            </div>
            {isDesktop ? (
              <div className="absolute end-4 flex items-center">
                <MobileThemeToggle />
              </div>
            ) : (
              <div className="flex shrink-0 items-center gap-1">
                <NotificationsBell />
                <MobileThemeToggle />
              </div>
            )}
          </header>

          <div className="flex min-h-screen flex-col lg:flex-row">
            <Sidebar
              width={sidebarWidth}
              collapsed={isSidebarCollapsed}
              resizing={isResizing}
              onCollapse={collapseSidebar}
              onResizeStart={beginResize}
            />
            <div className="flex min-w-0 flex-1 flex-col">
              {isSidebarCollapsed && (
                <div
                  className={`sticky top-0 z-30 hidden items-center border-b border-mauve-hairline bg-mauve-canvas/95 px-4 py-2 backdrop-blur lg:flex ${
                    isDesktop ? "justify-center" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={expandSidebar}
                    aria-label={t("expand_sidebar")}
                    title={t("expand_sidebar")}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control text-mauve-muted transition-colors duration-200 hover:bg-mauve-accent-soft hover:text-mauve-ink"
                  >
                    <PanelLeftOpen size={18} aria-hidden="true" />
                  </button>
                </div>
              )}
              <main
                className={`min-w-0 flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-12 md:pt-8 ${
                  isSidebarCollapsed ? "w-full max-w-none" : ""
                }`}
              >
                <div className="mx-auto w-full max-w-[1440px]">
                  <DashboardMfaGate>{children}</DashboardMfaGate>
                </div>
              </main>
            </div>
          </div>

          {drawerOpen && (
            <MobileDrawer onClose={() => setDrawerOpen(false)}>
              <div className="mt-4">
                <WorkspaceSwitcher />
              </div>
              <SidebarNavLinks onNavigate={() => setDrawerOpen(false)} />
            </MobileDrawer>
          )}

          <CornerDock />
          </div>
        </CollabDockProvider>
      </TimerProvider>
    </WorkspaceProvider>
  );
}
