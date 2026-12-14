import type { DocHeading } from "./lib/headings";
import { slugifyHeading } from "./lib/headings";
import { mdxComponents } from "./mdx-components";

type Translator = (key: string) => string;

type Block =
  | { kind: "h2"; key: string }
  | { kind: "p"; key: string }
  | { kind: "list"; keys: string[] }
  | { kind: "bullets"; items: { label: string; text: string }[] };

export const LOCALIZED_BODIES: Record<string, Block[]> = {
  "getting-started/quickstart": [
    { kind: "h2", key: "qs_intro_h" },
    { kind: "p", key: "qs_intro_p" },
    { kind: "h2", key: "qs_create_h" },
    { kind: "p", key: "qs_create_p1" },
    { kind: "p", key: "qs_create_p2" },
    { kind: "h2", key: "qs_ws_h" },
    { kind: "p", key: "qs_ws_p" },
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
    if (block.kind !== "h2") return [];
    const text = t(block.key);
    return [{ depth: 2, text, id: slugifyHeading(text) }];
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
  const P = mdxComponents.p;
  const UL = mdxComponents.ul;
  const Strong = mdxComponents.strong;

  return (
    <div>
      {blocks.map((block, index) => {
        if (block.kind === "h2") return <H2 key={index}>{t(block.key)}</H2>;
        if (block.kind === "p") return <P key={index}>{t(block.key)}</P>;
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
