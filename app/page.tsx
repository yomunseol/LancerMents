import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import PricingGrid from "./components/PricingGrid";
import TrustStrip from "./components/TrustStrip";
import SiteFooter from "./components/SiteFooter";
import { DailyGridMockup, InvoiceMockup } from "./components/LandingMockups";
import { BORDER, BUTTON_PILL } from "./components/landingStyles";
import FounderCta from "./components/FounderCta";
import LandingHeroCta from "./components/LandingHeroCta";

const RULE = `border-t ${BORDER}`;
const SECTION = "py-16 md:py-24";
const HERO = "pb-16 pt-10 md:pb-24 md:pt-14";
const HEADING =
  "max-w-2xl break-words text-3xl font-light leading-[1.2] tracking-[-0.025em] sm:text-4xl";
const BODY =
  "mt-5 max-w-2xl text-pretty text-base leading-[1.6] sm:text-lg text-[#151115]/80 dark:text-white/75";

const TRUST_POINTS = [
  { title: "trust_links_title", body: "trust_links_body" },
  { title: "trust_signoff_title", body: "trust_signoff_body" },
  { title: "trust_guest_title", body: "trust_guest_body" },
] as const;

const COLLAB_MOCKUP = {
  chatTitle: "Temp Chat · fc20481592",
  room: "Project kickoff",
  code: "fc20481592",
  lineRp: "RP: Here is my invoice – add your comments.",
  lineYou: "You: All set and approved for Friday.",
  invoiceTitle: "Attached Invoice · LM-2048",
  invoiceNumber: "LM-2048",
  amount: "$480.00",
  status: "Draft",
  approve: "Approve",
  pdf: "PDF",
} as const;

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
    <div className="min-h-screen overflow-x-hidden bg-[#F8F4F7] text-[#151115] transition-colors duration-300 dark:bg-[#151115] dark:text-[#F8F4F7]">
      <main className="mx-auto max-w-5xl px-6">
        <section className={HERO}>
          <div className="flex flex-col gap-12">
            <div className="max-w-2xl">
              <h1 className="max-w-2xl break-words text-4xl font-light leading-[1.15] tracking-[-0.025em] sm:text-5xl">
                <span className="block text-[#151115] dark:text-[#F8F4F7]">
                  {t("hero_line1")}
                </span>
                <span className="block text-[#85587D] dark:text-[#D8A8D3]">
                  {t("hero_line2")}
                </span>
              </h1>
              <p className="mt-4 text-base leading-relaxed opacity-80 sm:text-lg">
                {t("hero_sub")}
              </p>
              <LandingHeroCta />
            </div>
            <div className="w-full">
              <DailyGridMockup />
            </div>
          </div>
        </section>

        <section id="product" className={`${SECTION} ${RULE}`}>
          <div className="max-w-2xl md:ml-auto md:text-right">
            <h2 className={HEADING}>{t("feature_invoicing_title")}</h2>
            <p className={BODY}>{t("feature_invoicing_body")}</p>
          </div>
          <div className="mt-12 w-full">
            <InvoiceMockup />
          </div>
        </section>

        <section className={`${SECTION} ${RULE}`}>
          <h2 className={HEADING}>{t("feature_tasks_title")}</h2>
          <p className={BODY}>{t("feature_tasks_body")}</p>
          <div className="mt-12 grid grid-cols-1 items-stretch gap-4 md:grid-cols-2">
            <div className="flex flex-col rounded-2xl border border-[#E2B4CC]/20 bg-[#1E161E] p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-[#F8F4F7]">
                  {COLLAB_MOCKUP.chatTitle}
                </p>
                <span className="rounded-full border border-[#E2B4CC]/40 px-2.5 py-1 font-mono text-[11px] tabular-nums text-[#E2B4CC]">
                  {COLLAB_MOCKUP.code}
                </span>
              </div>
              <p className="mt-4 text-sm font-semibold text-[#F8F4F7]">
                {COLLAB_MOCKUP.room}
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <p className="text-sm leading-6 text-[#F8F4F7]/80">
                  {COLLAB_MOCKUP.lineRp}
                </p>
                <p className="text-sm leading-6 text-[#F8F4F7]/80">
                  {COLLAB_MOCKUP.lineYou}
                </p>
              </div>
            </div>
            <div className="flex flex-col justify-between rounded-2xl border border-[#E2B4CC]/20 bg-[#1E161E] p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-[#F8F4F7]">
                  {COLLAB_MOCKUP.invoiceTitle}
                </p>
                <span className="rounded-full border border-[#E2B4CC]/40 px-2.5 py-1 text-[11px] font-semibold text-[#E2B4CC]">
                  {COLLAB_MOCKUP.status}
                </span>
              </div>
              <div className="mt-6">
                <p className="font-mono text-xs tabular-nums text-[#E2B4CC]">
                  {COLLAB_MOCKUP.invoiceNumber}
                </p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-[#F8F4F7]">
                  {COLLAB_MOCKUP.amount}
                </p>
              </div>
              <div className="mt-6 flex items-center gap-2">
                <span className="rounded-full bg-[#D8A8D3] px-4 py-1.5 text-xs font-semibold text-[#120D11]">
                  {COLLAB_MOCKUP.approve}
                </span>
                <span className="rounded-full border border-[#E2B4CC]/40 px-4 py-1.5 text-xs font-semibold text-[#F8F4F7]">
                  {COLLAB_MOCKUP.pdf}
                </span>
              </div>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-3">
            {TRUST_POINTS.map((point) => (
              <div
                key={point.title}
                className="rounded-xl border border-[#E2B4CC]/20 bg-[#1E161E]/80 p-4"
              >
                <p className="text-sm font-semibold text-[#F8F4F7]">
                  {t(point.title)}
                </p>
                <p className="mt-1 text-xs leading-[1.6] text-[#F8F4F7]/75">
                  {t(point.body)}
                </p>
              </div>
            ))}
          </div>
        </section>

        <TrustStrip />

        <PricingGrid />

        <section id="downloads" className={`${SECTION} ${RULE}`}>
          <div className="max-w-2xl">
            <h2 className={HEADING}>{t("downloads_section_title")}</h2>
            <p className={BODY}>{t("downloads_section_body")}</p>
            <Link href="/docs/releases-verification/releases" className={`mt-7 ${BUTTON_PILL}`}>
              {t("downloads_section_cta")}
            </Link>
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
