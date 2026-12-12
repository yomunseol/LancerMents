"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { getStoredTheme, resolveDark, setTheme, type ThemeMode } from "@/lib/theme";
import { NAV_GROUPS, isNavLocked, type NavIcon } from "./nav-config";
import { useProfile } from "./ProfileContext";
import { WorkspaceProvider, useWorkspace } from "./WorkspaceContext";
import WorkspaceSwitcher from "./WorkspaceSwitcher";

const ICON_PATHS: Record<NavIcon, string> = {
  dashboard: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  tasks: "M4 7l2 2 4-4M14 8h6M4 17l2 2 4-4M14 18h6",
  notes: "M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7",
  calendar: "M4 6h16v15H4zM4 10h16M9 3v4M15 3v4",
  clients: "M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M5 20a7 7 0 0 1 14 0",
  crm: "M3 7h18v13H3zM8 7V4h8v3M3 13h18",
  invoices: "M6 3h12v18H6zM9 8h6M9 12h6M9 16h4",
  analytics: "M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3",
  spreadsheet: "M3 5h18v14H3zM3 10h18M3 15h18M9 5v14M15 5v14",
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

function SunIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations();
  const { planCanonical } = useProfile();
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(resolveDark(getStoredTheme()));
  }, []);

  function chooseTheme(mode: ThemeMode) {
    setDark(mode === "dark");
    setTheme(mode);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  const themeToggle = (
    <div
      role="group"
      aria-label={dark ? t("daylight") : t("late_night")}
      className="flex h-9 items-center gap-0.5 rounded-md border border-[#1E131B]/50 p-0.5 dark:border-[#DF9EC0]/50"
    >
      <button
        type="button"
        onClick={() => chooseTheme("light")}
        aria-pressed={!dark}
        aria-label={t("daylight")}
        className={`flex h-8 w-8 items-center justify-center rounded-md transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E131B] dark:focus-visible:ring-[#120D11] ${
          dark
            ? "text-[#1E131B]/80 hover:text-[#1E131B] dark:text-[#DF9EC0]/80 dark:hover:text-[#F6EFF4]"
            : "bg-[#1E131B]/15 text-[#1E131B] dark:bg-[#DF9EC0]/20 dark:text-[#F6EFF4]"
        }`}
      >
        <SunIcon />
      </button>
      <button
        type="button"
        onClick={() => chooseTheme("dark")}
        aria-pressed={dark}
        aria-label={t("late_night")}
        className={`flex h-8 w-8 items-center justify-center rounded-md transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E131B] dark:focus-visible:ring-[#120D11] ${
          dark
            ? "bg-[#1E131B]/15 text-[#1E131B] dark:bg-[#DF9EC0]/20 dark:text-[#F6EFF4]"
            : "text-[#1E131B]/80 hover:text-[#1E131B] dark:text-[#DF9EC0]/80 dark:hover:text-[#F6EFF4]"
        }`}
      >
        <MoonIcon />
      </button>
    </div>
  );

  return (
    <aside className="sticky top-0 flex h-screen w-full shrink-0 flex-col overflow-y-auto border-b border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] p-6 md:w-64 md:border-b-0 md:border-e dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720]">
      <Link href="/" className="flex items-center gap-2.5 pt-5 pb-3">
        <Image
          src="/icon.png"
          alt=""
          aria-hidden
          width={24}
          height={24}
          className="h-6 w-6 shrink-0 object-contain"
        />
        <span className="text-xl font-extrabold tracking-tight text-[#1E131B] dark:text-[#F6EFF4]">
          LancerMents
        </span>
      </Link>

      <div className="mt-6">
        <WorkspaceSwitcher />
      </div>

      <nav className="mt-6 flex flex-1 flex-col gap-5">
        {NAV_GROUPS.map((group, index) => (
          <div key={group.labelKey} className="flex flex-col gap-1">
            <p
              className={`px-3 pb-1 text-[11px] tracking-normal text-[#1E131B]/80 dark:text-[#DF9EC0]/80 ${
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
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all duration-200 ${
                    active
                      ? "bg-[#1E131B]/10 font-semibold text-[#1E131B] dark:bg-[#DF9EC0]/10 dark:text-[#F6EFF4]"
                      : "font-medium text-[#1E131B]/80 hover:bg-[#1E131B]/10 dark:text-[#DF9EC0]/80 dark:hover:bg-[#171016]/10"
                  }`}
                >
                  <NavIconSvg icon={item.icon} />
                  <span className="flex-1 truncate">{t(`nav.${item.key}`)}</span>
                  {locked && <LockIcon />}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <p className="mt-4 px-1 text-xs text-[#1E131B]/80 dark:text-[#DF9EC0]/80">
        Public beta · Free
      </p>

      <div className="mt-3 flex items-center justify-between gap-2">
        {themeToggle}
        <button
          type="button"
          onClick={handleLogout}
          className="flex-1 rounded-lg border border-[rgba(138,67,104,0.28)] px-3 py-2 text-sm font-semibold text-[#1E131B] transition-all duration-200 hover:shadow-lg dark:border-[rgba(223,158,192,0.24)] dark:text-[#F6EFF4]"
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
      <div className="flex min-h-screen flex-col bg-[#F3E7EE] text-[#1E131B] transition-colors duration-300 md:flex-row dark:bg-[#171016] dark:text-[#F6EFF4]">
        <Sidebar />
        <main className="min-w-0 flex-1 px-4 pt-8 pb-12 md:px-10">{children}</main>
      </div>
    </WorkspaceProvider>
  );
}
