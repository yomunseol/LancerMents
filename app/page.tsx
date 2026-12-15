import Link from "next/link";
import { getTranslations } from "next-intl/server";
import PricingGrid from "./components/PricingGrid";
import TrustStrip from "./components/TrustStrip";
import SiteFooter from "./components/SiteFooter";
import {
  DailyGridMockup,
  InvoiceMockup,
  CollabChatMockup,
} from "./components/LandingMockups";
import { BORDER, BUTTON_PILL, FOCUS_RING } from "./components/landingStyles";
import { FOUNDER_NOTE } from "@/lib/site-content";

const RULE = `border-t ${BORDER}`;
const SECTION = "py-16 md:py-24";
const HERO = "pb-16 pt-10 md:pb-24 md:pt-14";
const HEADING =
  "max-w-2xl break-words text-3xl font-light leading-[1.2] tracking-[-0.025em] sm:text-4xl";
const BODY =
  "mt-5 max-w-2xl text-pretty text-base leading-[1.6] sm:text-lg text-[#151115]/80 dark:text-white/75";

export default async function Home() {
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
              <Link href="/signup" className={`mt-7 ${BUTTON_PILL}`}>
                {t("hero_cta")}
              </Link>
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
          <div className="mt-12 w-full">
            <CollabChatMockup />
          </div>
        </section>

        <TrustStrip />

        <PricingGrid />

        <section className={`${SECTION} ${RULE}`}>
          <div className="rounded-2xl border border-[#E2D8E0] bg-white p-8 dark:border-white/[0.08] dark:bg-[#131115] sm:p-10">
            <h2 className="break-words text-2xl font-light leading-[1.2] tracking-[-0.025em] text-[#151115] sm:text-3xl dark:text-[#F8F4F7]">
              {FOUNDER_NOTE.heading}
            </h2>
            {FOUNDER_NOTE.paragraphs.map((paragraph) => (
              <p
                key={paragraph}
                className="mt-4 text-base leading-[1.6] text-[#151115]/80 dark:text-white/75"
              >
                {paragraph}
              </p>
            ))}
            <p className="mt-6 text-sm font-semibold text-[#85587D] dark:text-[#D8A8D3]">
              {FOUNDER_NOTE.signature}
            </p>
            <Link
              href="/signup"
              className={`mt-4 inline-flex items-center rounded-md text-sm font-semibold text-[#85587D] underline-offset-4 transition-colors duration-200 hover:underline dark:text-[#D8A8D3] ${FOCUS_RING}`}
            >
              {t("start_using")} →
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
