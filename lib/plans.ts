import type { CanonicalPlan } from "@/lib/profile";

export type PlanDef = {
  slug: CanonicalPlan;
  /** Proper noun — never translated. */
  name: string;
  monthly: number;
  annual: number;
  /** i18n key for the positioning line. */
  positionKey: string;
  /** i18n feature keys, rendered as check bullets. */
  features: string[];
  popular?: boolean;
  comingSoon?: boolean;
  /** Plain-text locked rows (proper-noun exception). */
  lockedFeatures?: string[];
};

export const PLAN_TIERS: PlanDef[] = [
  {
    slug: "engine",
    name: "Starter",
    monthly: 9,
    annual: 99,
    positionKey: "pos_starter",
    features: ["feat_task_grid", "feat_calendar", "feat_clients", "feat_workspace"],
  },
  {
    slug: "pipeline",
    name: "Pro",
    monthly: 19,
    annual: 199,
    positionKey: "pos_pro",
    features: [
      "price_includes_starter",
      "feat_deals",
      "feat_invoices",
      "feat_time_tracking",
    ],
    popular: true,
  },
  {
    slug: "studio",
    name: "Expert",
    monthly: 49,
    annual: 499,
    positionKey: "pos_expert",
    features: [
      "price_includes_pro",
      "feat_analytics",
      "feat_spreadsheet",
      "feat_priority_support",
    ],
  },
  {
    slug: "business",
    name: "Business",
    monthly: 99,
    annual: 999,
    positionKey: "pos_business",
    features: [
      "price_includes_expert",
      "feat_multiseat",
      "feat_roles",
      "feat_white_label",
    ],
    comingSoon: true,
    lockedFeatures: ["Multi-seat", "White-label"],
  },
];
