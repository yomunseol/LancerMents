import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import SiteFooter from "@/app/components/SiteFooter";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return {
    title: `${t("trust_title")} | LancerMents`,
    description: t("trust_s1_p"),
    openGraph: { title: t("trust_title"), description: t("trust_s1_p") },
  };
}

const TRUST_LINKS = [
  { title: "trust_links_title", body: "trust_links_body" },
  { title: "trust_signoff_title", body: "trust_signoff_body" },
  { title: "trust_guest_title", body: "trust_guest_body" },
] as const;

const SECTIONS: { heading: string; paragraphs: string[] }[] = [
  { heading: "trust_s1_h", paragraphs: ["trust_s1_p"] },
  {
    heading: "trust_s2_h",
    paragraphs: ["trust_s2_p1", "trust_s2_p2", "trust_s2_p3"],
  },
  { heading: "trust_s3_h", paragraphs: ["trust_s3_p1", "trust_s3_p2"] },
  {
    heading: "trust_s4_h",
    paragraphs: ["trust_s4_p1", "trust_s4_p2", "trust_s4_p3"],
  },
];

export default async function TrustPage() {
  const t = await getTranslations();
  return (
    <div className="min-h-screen bg-[#F8F4F7] text-[#151115] transition-colors duration-300 dark:bg-[#151115] dark:text-[#F8F4F7]">
      <main className="mx-auto max-w-3xl px-6 py-16 md:py-24">
        <h1 className="text-4xl font-bold tracking-tight text-[#1A1318] dark:text-[#F8F2F6]">
          {t("trust_title")}
        </h1>
        <p className="mt-2 text-xs font-semibold tracking-widest text-[#5E4D57] dark:text-[#C4B0BC] dark:opacity-100">
          {t("trust_updated")}
        </p>

        {SECTIONS.map((section) => (
          <section key={section.heading} className="mt-10">
            <h2 className="text-2xl font-bold tracking-tight text-[#1A1318] dark:text-[#F8F2F6]">
              {t(section.heading)}
            </h2>
            {section.paragraphs.map((paragraph) => (
              <p
                key={paragraph}
                className="mt-4 leading-7 text-[#5E4D57] dark:text-[#C4B0BC] dark:opacity-100"
              >
                {t(paragraph)}
              </p>
            ))}
          </section>
        ))}

        <section className="mt-10">
          <h2 className="text-2xl font-bold tracking-tight text-[#1A1318] dark:text-[#F8F2F6]">
            {t("trust_links_h")}
          </h2>
          {TRUST_LINKS.map((point) => (
            <div key={point.title} className="mt-4">
              <h3 className="text-lg font-semibold text-[#1A1318] dark:text-[#F8F2F6]">
                {t(point.title)}
              </h3>
              <p className="mt-2 leading-7 text-[#5E4D57] dark:text-[#C4B0BC] dark:opacity-100">
                {t(point.body)}
              </p>
            </div>
          ))}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
