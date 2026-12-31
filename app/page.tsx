import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import PricingGrid from "./components/PricingGrid";
import TrustStrip from "./components/TrustStrip";
import SiteFooter from "./components/SiteFooter";
import {
  CollabChatMockup,
  DemoChatProvider,
  InvoiceMockup,
  TasksTabMockup,
} from "./components/LandingMockups";
import { BORDER, BUTTON_PILL } from "./components/landingStyles";
import FounderCta from "./components/FounderCta";
import LandingHeroCta from "./components/LandingHeroCta";

const RULE = `border-t ${BORDER}`;
const SECTION = "py-20 md:py-28";
const HERO = "pb-20 pt-16 md:pb-28 md:pt-24";
const HEADING =
  "max-w-2xl break-words text-3xl font-light leading-[1.2] tracking-[var(--tracking-display)] sm:text-4xl";
const BODY_BASE =
  "max-w-[40rem] text-pretty text-base leading-[1.6] text-muted-text sm:text-lg";
const BODY = `mt-5 ${BODY_BASE}`;

const TRUST_POINTS = [
  { title: "trust_links_title", body: "trust_links_body" },
  { title: "trust_signoff_title", body: "trust_signoff_body" },
  { title: "trust_guest_title", body: "trust_guest_body" },
] as const;

export default async function Home() {
  const isDesktop = process.env.NEXT_PUBLIC_APP_TARGET === "desktop";
  if (isDesktop) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    redirect(user ? "/dashboard" : "/login");
  }

  const t = await getTranslations();
  return (
    <div className="min-h-screen overflow-x-hidden bg-canvas text-primary-text transition-colors duration-300">
      <main className="mx-auto max-w-6xl px-6 md:px-8">
        <DemoChatProvider>
        <section className={HERO}>
          <div className="flex flex-col gap-12">
            <div className="max-w-2xl">
              <h1 className="max-w-2xl break-words text-4xl font-light leading-[1.1] tracking-[var(--tracking-display)] sm:text-5xl lg:text-6xl">
                <span className="block text-primary-text">
                  {t("hero_line1")}
                </span>
                <span className="block text-accent-text">
                  {t("hero_line2")}
                </span>
              </h1>
              <p className="mt-4 text-base leading-relaxed text-muted-text sm:text-lg">
                {t("hero_sub")}
              </p>
              <LandingHeroCta />
            </div>
            <div className="w-full">
              <TasksTabMockup />
            </div>
          </div>
        </section>

        <section id="product" className={`${SECTION} ${RULE}`}>
          <div className="max-w-2xl md:ml-auto md:text-right">
            <h2 className={HEADING}>{t("feature_invoicing_title")}</h2>
            <p className={`${BODY} md:ms-auto`}>{t("feature_invoicing_body")}</p>
          </div>
          <div className="mt-12 w-full">
            <InvoiceMockup />
          </div>
        </section>

        <section className={`${SECTION} ${RULE}`}>
          <h2 className={HEADING}>{t("feature_tasks_title")}</h2>
          <p className={BODY}>{t("feature_tasks_body")}</p>
          <div className="mt-12 w-full">
            <CollabChatMockup />
          </div>
          <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-3">
            {TRUST_POINTS.map((point) => (
              <div
                key={point.title}
                className="lm-card bg-accent-soft p-5"
              >
                <p className="text-sm font-semibold text-primary-text">
                  {t(point.title)}
                </p>
                <p className="mt-1 text-xs leading-[1.6] text-muted-text">
                  {t(point.body)}
                </p>
              </div>
            ))}
          </div>
        </section>
        </DemoChatProvider>

        <TrustStrip />

        <PricingGrid />

        <section id="downloads" className={`${SECTION} ${RULE}`}>
          <div className="flex flex-col gap-7 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <h2 className={HEADING}>{t("downloads_section_title")}</h2>
              <p className={BODY}>{t("downloads_section_body")}</p>
            </div>
            <div className="flex w-full sm:w-auto sm:shrink-0 sm:justify-end">
              <Link
                href="/docs/releases-verification/releases"
                className={`${BUTTON_PILL} w-full sm:w-auto`}
              >
                {t("downloads_section_cta")}
              </Link>
            </div>
          </div>
        </section>

        <section className={`${SECTION} ${RULE}`}>
          <FounderCta />
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
