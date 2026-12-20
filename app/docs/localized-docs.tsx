import type { DocHeading } from "./lib/headings";
import { slugifyHeading } from "./lib/headings";
import { mdxComponents } from "./mdx-components";

type Translator = (key: string) => string;

type Block =
  | { kind: "h2"; key: string }
  | { kind: "h3"; key: string }
  | { kind: "p"; key: string }
  | { kind: "pjoin"; keys: string[] }
  | { kind: "list"; keys: string[] }
  | { kind: "bullets"; items: { label: string; text: string }[] }
  | { kind: "code"; value: string }
  | { kind: "link"; key: string; href: string };

export const LOCALIZED_BODIES: Record<string, Block[]> = {
  "getting-started/quickstart": [
    { kind: "h2", key: "qs_intro_h" },
    { kind: "p", key: "qs_intro_p" },
    { kind: "h2", key: "qs_create_h" },
    { kind: "p", key: "qs_create_p1" },
    { kind: "p", key: "qs_create_p2" },
    { kind: "h2", key: "qs_ws_h" },
    { kind: "p", key: "qs_ws_p" },
    { kind: "h2", key: "qs_side_h" },
    { kind: "p", key: "qs_side_p" },
    { kind: "h2", key: "qs_dock_h" },
    { kind: "p", key: "qs_dock_p" },
    { kind: "h2", key: "qs_explore_h" },
    { kind: "p", key: "qs_explore_p" },
    {
      kind: "bullets",
      items: [
        { label: "qs_b1_l", text: "qs_b1_p" },
        { label: "qs_b2_l", text: "qs_b2_p" },
        { label: "qs_b3_l", text: "qs_b3_p" },
      ],
    },
  ],
  "getting-started/profile-security": [
    { kind: "p", key: "ps_intro1" },
    { kind: "p", key: "ps_intro2" },
    { kind: "p", key: "ps_intro3" },
    { kind: "h2", key: "ps_profile_h" },
    {
      kind: "list",
      keys: [
        "ps_profile_1",
        "ps_profile_2",
        "ps_profile_3",
        "ps_profile_4",
        "ps_profile_5",
      ],
    },
    { kind: "h2", key: "ps_pw_h" },
    { kind: "p", key: "ps_pw_p" },
    { kind: "list", keys: ["ps_pw_1", "ps_pw_2"] },
    { kind: "h2", key: "ps_2fa_h" },
    { kind: "p", key: "ps_2fa_p" },
    {
      kind: "list",
      keys: ["ps_2fa_1", "ps_2fa_2", "ps_2fa_3", "ps_2fa_4", "ps_2fa_5"],
    },
    { kind: "h2", key: "ps_area_h" },
    { kind: "p", key: "ps_area_p" },
    { kind: "list", keys: ["ps_area_1", "ps_area_2"] },
    { kind: "list", keys: ["ps_area_3", "ps_area_4"] },
  ],
  "daily-work/tasks": [
    { kind: "h2", key: "tkg_add_h" },
    { kind: "p", key: "tkg_add_p" },
    { kind: "h2", key: "tkg_work_h" },
    { kind: "p", key: "tkg_work_1" },
    { kind: "p", key: "tkg_work_2" },
    { kind: "p", key: "tkg_work_3" },
  ],
  "daily-work/notes": [
    { kind: "h2", key: "ntg_use_h" },
    { kind: "p", key: "ntg_use_p" },
    { kind: "p", key: "ntg_use_1" },
    { kind: "h2", key: "ntg_attach_h" },
    { kind: "p", key: "ntg_use_2" },
    { kind: "h2", key: "ntg_dock_h" },
    { kind: "p", key: "ntg_dock_p" },
  ],
  "daily-work/calendar": [
    { kind: "h2", key: "calg_views_h" },
    { kind: "p", key: "calg_views_p" },
    { kind: "h2", key: "calg_appear_h" },
    { kind: "p", key: "calg_appear_1" },
    { kind: "p", key: "calg_appear_2" },
    { kind: "h2", key: "calg_events_h" },
    { kind: "p", key: "calg_events_p" },
  ],
  "clients-pipeline/clients": [
    { kind: "h2", key: "clg_add_h" },
    { kind: "p", key: "clg_add_p" },
    { kind: "h2", key: "clg_status_h" },
    { kind: "p", key: "clg_status_p" },
    { kind: "pjoin", keys: ["clg_status_1", "clg_status_3"] },
    { kind: "h2", key: "clg_chat_h" },
    { kind: "p", key: "clg_chat_p" },
    { kind: "h2", key: "clg_guest_h" },
    { kind: "p", key: "clg_guest_p" },
    { kind: "p", key: "clg_guest_1" },
    { kind: "p", key: "clg_guest_2" },
    { kind: "pjoin", keys: ["clg_guest_3", "clg_guest_4"] },
  ],
  "money-data/invoices": [
    { kind: "h2", key: "ivg_create_h" },
    { kind: "p", key: "ivg_create_p" },
    { kind: "p", key: "ivg_create_1" },
    { kind: "p", key: "ivg_create_2" },
    { kind: "h2", key: "ivg_pdf_h" },
    { kind: "p", key: "ivg_pdf_p" },
    { kind: "h2", key: "ivg_share_h" },
    { kind: "p", key: "ivg_share_p" },
    { kind: "pjoin", keys: ["ivg_share_1", "ivg_share_2"] },
    { kind: "p", key: "ivg_share_3" },
    { kind: "h2", key: "ivg_appr_h" },
    { kind: "p", key: "ivg_appr_p" },
    { kind: "p", key: "ivg_appr_1" },
    { kind: "p", key: "ivg_appr_2" },
    { kind: "p", key: "ivg_appr_3" },
  ],
  "money-data/organizer": [
    { kind: "h2", key: "orgg_grid_h" },
    { kind: "p", key: "orgg_grid_p" },
    { kind: "h2", key: "orgg_add_h" },
    { kind: "p", key: "orgg_add_p" },
    { kind: "p", key: "orgg_add_1" },
    { kind: "h2", key: "orgg_send_h" },
    { kind: "pjoin", keys: ["orgg_send_1", "orgg_send_2"] },
    { kind: "p", key: "orgg_send_3" },
  ],
  "money-data/analytics": [
    { kind: "h2", key: "ang_cards_h" },
    { kind: "p", key: "ang_cards_p" },
    { kind: "p", key: "ang_cards_1" },
    { kind: "p", key: "ang_cards_2" },
    { kind: "h2", key: "ang_time_h" },
    { kind: "p", key: "ang_time_1" },
    { kind: "p", key: "ang_time_2" },
    { kind: "h2", key: "ang_reading_h" },
    { kind: "p", key: "ang_reading_p" },
  ],
  "releases-verification/releases": [
    { kind: "p", key: "rel_intro" },
    {
      kind: "link",
      key: "rel_button",
      href: "https://github.com/yomunseol/lancerments/releases",
    },
    { kind: "h2", key: "rel_downloads_h" },
    { kind: "p", key: "rel_downloads_p" },
    { kind: "h3", key: "rel_mac_h" },
    { kind: "p", key: "rel_mac_p1" },
    { kind: "p", key: "rel_mac_p2" },
    { kind: "h3", key: "rel_linux_h" },
    { kind: "p", key: "rel_linux_p" },
    {
      kind: "code",
      value: "chmod +x LancerMents-*.AppImage\n./LancerMents-*.AppImage",
    },
    { kind: "h3", key: "rel_verify_h" },
    { kind: "p", key: "rel_verify_p" },
    { kind: "p", key: "rel_verify_mac" },
    { kind: "code", value: "shasum -a 256 LancerMents-*.dmg" },
    { kind: "p", key: "rel_verify_linux" },
    { kind: "code", value: "sha256sum LancerMents-*.AppImage" },
    { kind: "p", key: "rel_verify_cmp" },
  ],
  "help-beta/beta-support": [
    { kind: "h2", key: "bsg_free_h" },
    { kind: "p", key: "bsg_free_p" },
    { kind: "h2", key: "bsg_billing_h" },
    { kind: "p", key: "bsg_billing_p" },
    { kind: "h2", key: "bsg_support_h" },
    { kind: "p", key: "bsg_support_1" },
    { kind: "p", key: "bsg_support_2" },
    { kind: "p", key: "bsg_support_3" },
  ],
};

export function hasLocalizedBody(slug: string): boolean {
  return slug in LOCALIZED_BODIES;
}

export function localizedHeadings(
  slug: string,
  t: Translator,
): DocHeading[] {
  const blocks = LOCALIZED_BODIES[slug] ?? [];
  return blocks.flatMap((block) => {
    if (block.kind !== "h2" && block.kind !== "h3") return [];
    const text = t(block.key);
    return [
      { depth: block.kind === "h2" ? 2 : 3, text, id: slugifyHeading(text) },
    ];
  });
}

export function localizedHeadingTexts(slug: string, t: Translator): string[] {
  return localizedHeadings(slug, t).map((heading) => heading.text);
}

export default function LocalizedDocBody({
  slug,
  t,
}: {
  slug: string;
  t: Translator;
}) {
  const blocks = LOCALIZED_BODIES[slug];
  if (!blocks) return null;

  const H2 = mdxComponents.h2;
  const H3 = mdxComponents.h3;
  const P = mdxComponents.p;
  const UL = mdxComponents.ul;
  const Strong = mdxComponents.strong;
  const Pre = mdxComponents.pre;
  const Code = mdxComponents.code;

  return (
    <div>
      {blocks.map((block, index) => {
        if (block.kind === "h2") return <H2 key={index}>{t(block.key)}</H2>;
        if (block.kind === "h3") return <H3 key={index}>{t(block.key)}</H3>;
        if (block.kind === "p") return <P key={index}>{t(block.key)}</P>;
        if (block.kind === "code") {
          return (
            <Pre key={index}>
              <Code>{block.value}</Code>
            </Pre>
          );
        }
        if (block.kind === "link") {
          return (
            <a
              key={index}
              href={block.href}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center justify-center gap-2 rounded-lg bg-[#85587D] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#85587D] dark:bg-[#D8A8D3] dark:text-[#151115] dark:focus-visible:ring-[#D8A8D3]"
            >
              {t(block.key)}
            </a>
          );
        }
        if (block.kind === "pjoin") {
          return (
            <P key={index}>{block.keys.map((key) => t(key)).join(" ")}</P>
          );
        }
        if (block.kind === "list") {
          return (
            <UL key={index}>
              {block.keys.map((key) => (
                <li key={key}>{t(key)}</li>
              ))}
            </UL>
          );
        }
        return (
          <UL key={index}>
            {block.items.map((item) => (
              <li key={item.label}>
                <Strong>{t(item.label)}</Strong>
                <br />
                {t(item.text)}
              </li>
            ))}
          </UL>
        );
      })}
    </div>
  );
}
