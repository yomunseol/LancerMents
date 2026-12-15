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
    features: [
      "feat_task_folders",
      "feat_calendar_bell",
      "feat_clients_partners",
      "feat_workspace",
    ],
  },
  {
    slug: "pipeline",
    name: "Pro",
    monthly: 19,
    annual: 199,
    positionKey: "pos_pro",
    features: [
      "price_includes_starter",
      "feat_pdf_invoices",
      "feat_organizer_billing",
      "feat_hub_collab",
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
      "feat_revenue_analytics",
      "feat_multi_workspaces",
      "feat_priority_email",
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
      "feat_multiseat_team",
      "feat_member_roles",
      "feat_shared_threads",
    ],
    comingSoon: true,
  },
];
