import Link from "next/link";
import { getTranslations } from "next-intl/server";
import PricingGrid from "./components/PricingGrid";
import TrustStrip from "./components/TrustStrip";
import SiteFooter from "./components/SiteFooter";
import {
  DailyGridMockup,
  InvoiceMockup,
  ClientCardMockup,
} from "./components/LandingMockups";
import { BORDER, BUTTON_PILL, FOCUS_RING } from "./components/landingStyles";
import { FOUNDER_NOTE } from "@/lib/site-content";

const RULE = `border-t ${BORDER}`;
const SECTION = "py-16 md:py-24";
const HERO = "pb-16 md:pb-24";
const HEADING =
  "max-w-2xl break-words text-3xl font-light leading-[1.2] tracking-[-0.025em] sm:text-4xl";
const BODY =
  "mt-5 max-w-2xl text-pretty text-base leading-[1.6] sm:text-lg text-[#1E131B]/80 dark:text-[#DF9EC0]/80";

export default async function Home() {
  const t = await getTranslations();
  return (
    <div className="min-h-screen bg-[#F3E7EE] text-[#1E131B] transition-colors duration-300 dark:bg-[#171016] dark:text-[#F6EFF4]">
      <main className="mx-auto max-w-5xl px-6">
        <section className={HERO}>
          <div className="flex flex-col gap-12">
            <div className="max-w-2xl">
              <h1 className="max-w-2xl break-words pt-10 text-4xl font-light leading-[1.15] tracking-[-0.025em] sm:text-5xl md:pt-14">
                <span className="block text-[#1E131B] dark:text-[#F6EFF4]">
                  {t("hero_line1")}
                </span>
                <span className="block text-[#8A4368] dark:text-[#DF9EC0]">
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
            <ClientCardMockup />
          </div>
        </section>

        <TrustStrip />

        <PricingGrid />

        <section className={`${SECTION} ${RULE}`}>
          <div className="rounded-2xl border border-[rgba(138,67,104,0.28)] bg-[#FCF7FA] p-8 dark:border-[rgba(223,158,192,0.24)] dark:bg-[#211720] sm:p-10">
            <h2 className="break-words text-2xl font-light leading-[1.2] tracking-[-0.025em] text-[#1E131B] sm:text-3xl dark:text-[#F6EFF4]">
              {FOUNDER_NOTE.heading}
            </h2>
            {FOUNDER_NOTE.paragraphs.map((paragraph) => (
              <p
                key={paragraph}
                className="mt-4 text-base leading-[1.6] text-[#1E131B]/80 dark:text-[#DF9EC0]/80"
              >
                {paragraph}
              </p>
            ))}
            <p className="mt-6 text-sm font-semibold text-[#1E131B] dark:text-[#F6EFF4]">
              {FOUNDER_NOTE.signature}
            </p>
            <Link
              href="/signup"
              className={`mt-4 inline-flex items-center rounded-md text-sm font-semibold text-[#1E131B] underline-offset-4 transition-colors duration-200 hover:underline dark:text-[#F6EFF4] ${FOCUS_RING}`}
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
