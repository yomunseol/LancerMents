import { planLocked, type CanonicalPlan } from "@/lib/profile";

export type NavIcon =
  | "tasks"
  | "timer"
  | "notes"
  | "calendar"
  | "clients"
  | "crm"
  | "invoices"
  | "analytics"
  | "hub"
  | "profile"
  | "security"
  | "settings";

export type NavTier = "starter" | "pro" | "expert";

export type NavItem = {
  key: NavIcon;
  href: string;
  icon: NavIcon;
  tier?: NavTier;
};

export type NavGroup = {
  labelKey: "nav_group_core" | "nav_group_tools" | "nav_group_account";
  items: NavItem[];
};

export const NAV_GROUPS: NavGroup[] = [
  {
    labelKey: "nav_group_core",
    items: [
      { key: "tasks", href: "/dashboard/tasks", icon: "tasks" },
      { key: "timer", href: "/dashboard/timer", icon: "timer" },
      { key: "clients", href: "/dashboard/clients", icon: "clients", tier: "starter" },
      { key: "invoices", href: "/dashboard/invoices", icon: "invoices", tier: "pro" },
      { key: "notes", href: "/dashboard/notes", icon: "notes" },
    ],
  },
  {
    labelKey: "nav_group_tools",
    items: [
      { key: "calendar", href: "/dashboard/calendar", icon: "calendar" },
      { key: "analytics", href: "/dashboard/analytics", icon: "analytics", tier: "pro" },
      { key: "hub", href: "/dashboard/hub", icon: "hub" },
    ],
  },
  {
    labelKey: "nav_group_account",
    items: [
      { key: "profile", href: "/dashboard/profile", icon: "profile" },
      { key: "security", href: "/dashboard/security", icon: "security" },
      { key: "settings", href: "/dashboard/settings", icon: "settings" },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((group) => group.items);

export function isNavLocked(item: NavItem, plan: CanonicalPlan | null): boolean {
  if (!item.tier) return false;
  return planLocked(plan, item.tier);
}
