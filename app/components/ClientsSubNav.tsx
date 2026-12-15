"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

const TABS: { id: string; key: string; href: string }[] = [
  { id: "all", key: "all", href: "/dashboard/clients" },
  { id: "active", key: "active", href: "/dashboard/clients?status=active" },
  { id: "partners", key: "partners", href: "/dashboard/clients?type=partners" },
  { id: "blocked", key: "blocked", href: "/dashboard/clients?status=blocked" },
];

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 transition-transform duration-200 ${open ? "rotate-90" : ""}`}
    >
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

// Collapsible client quick-filter links under Clients in the sidebar.
export default function ClientsSubNav() {
  const t = useTranslations();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const inClients = pathname === "/dashboard/clients";
  const tab = searchParams.get("tab");
  const typeParam = searchParams.get("type");
  const statusParam = searchParams.get("status");
  let activeId = "";
  if (inClients) {
    if (statusParam === "blocked" || tab === "blocked") activeId = "blocked";
    else if (typeParam === "partners" || typeParam === "partner" || tab === "partners") activeId = "partners";
    else if (statusParam === "active" || tab === "active") activeId = "active";
    else activeId = "all";
  }

  const [open, setOpen] = useState(inClients);

  useEffect(() => {
    if (inClients) setOpen(true);
  }, [inClients]);

  const activeTab = TABS.find((item) => item.id === activeId) ?? TABS[0];

  return (
    <div className="ms-3 flex flex-col gap-1 border-l border-[#E2D8E0] ps-2 dark:border-[#E2B4CC]/20">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-label={t("clients")}
        className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-[11px] font-semibold tracking-normal text-[#7E4E68] transition-colors duration-200 hover:bg-[#E2B4CC]/10 dark:text-[#C4B0BC] dark:opacity-100 dark:hover:bg-[#1E161E]"
      >
        <span className="truncate">{t(activeTab.key)}</span>
        <ChevronIcon open={open} />
      </button>

      {open && (
        <div className="flex flex-col gap-0.5">
          {TABS.map((item) => {
            const active = item.id === activeId;
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors duration-200 ${
                  active
                    ? "bg-[#85587D] text-white dark:bg-[#E2B4CC] dark:text-[#120D12]"
                    : "text-[#151115]/80 hover:bg-[#E2B4CC]/10 dark:text-[#C4B0BC] dark:opacity-100 dark:hover:bg-[#1E161E]"
                }`}
              >
                {t(item.key)}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
