import type { CanonicalPlan } from "@/lib/profile";

export type PlanDef = {
  slug: CanonicalPlan;
  /** Proper noun — never translated. */
  name: string;
  monthly: number;
  annual: number;
  workspaceLimit: number;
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
    monthly: 0,
    annual: 0,
    workspaceLimit: 1,
    positionKey: "pos_starter",
    features: [
      "feat_workspace",
      "feat_task_folders",
      "feat_clients_partners",
      "feat_calendar_bell",
    ],
  },
  {
    slug: "pipeline",
    name: "Pro",
    monthly: 12,
    annual: 120,
    workspaceLimit: 2,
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
    monthly: 24,
    annual: 240,
    workspaceLimit: 5,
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
    monthly: 48,
    annual: 480,
    workspaceLimit: 10,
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

export function workspaceLimitForPlan(
  plan: CanonicalPlan | null | undefined,
): number {
  return PLAN_TIERS.find((tier) => tier.slug === plan)?.workspaceLimit ?? 1;
}
