# LancerMents — UI & UX Preferences

Design, layout, and interaction defaults for every UI pass across web and desktop (`deployedApp` / Tauri). Keep these consistent and never duplicate them across unrelated docs.

## 1. Hybrid Color Palette (70/30) & Theme Tokens
- **Default theme:** Dark mode (`darkMode: 'class'`), with a crisp mauve-tinted light mode.
- **70 / 30 Hybrid Split:**
  - **70% Signature Mauve:** Canvas, elevated card surfaces, hairlines, inset panels, and everyday workspace chrome.
  - **30% Burgundy-Mauve:** Primary CTAs, active navigation/selection states, unread indicators, and focused highlights.
- **No beige or cream in light mode:** Use mauve-tinted alabaster (`#F8F2F6` canvas, `#FDF9FC` cards, `#F1E6EE` inset) with deep plum ink and plum-tinted hairlines.
- **Dark mode surfaces:** Deep plum-charcoal (`#120D11` / `#131012` canvas, `#1A1318` / `#181417` cards, `#221920` inset) with mauve hairlines (`border-white/[0.08]`) and dusty-mauve accents (`#E2B4CC` / `#D8B4C6`).
- **Contrast floor:** Keep all readable text, muted secondary labels (`#DFD8DD` / `text-white/75`, `text-white/60` minimum with `dark:opacity-100`), and filled button labels at **`>= 4.3:1`** contrast (never low-contrast white-on-light or dim unreadable text).
- **Browser autofill:** Keep `input:-webkit-autofill` overridden globally in `globals.css` per theme so Chrome/Safari never paint harsh browser-colored blocks.
- **Rule:** Never silently revert the entire palette back to flat mauve or all-burgundy during unrelated edits.

## 2. Typography, Copy & Tone
- **Fonts:** `Plus Jakarta Sans` for headings (`text-2xl font-light tracking-[-0.025em]` + `mt-1` subtitle) and body; `JetBrains Mono` with `tabular-nums` for numbers, timers, dates, invoice numbers, and amounts.
- **Time format:** **24-hour clock everywhere** (e.g., `09:37`, `14:05`)—no AM/PM. Use SSR-safe formatting (`hour12: false`) to avoid hydration mismatches.
- **Casing:** English Title Case for public headings and card titles; calm sentence case for body copy and micro-labels. **No** ALL-CAPS / monospace uppercase micro-labels.
- **Plain human language:**
  - Never use the word `"deliverable"` (or localized equivalents) anywhere in UI copy, labels, or previews.
  - Never expose raw route paths (e.g., `/i/[token]`) in user-facing copy—use human names like `"invoice share link"`.
  - Keep internal version prefixes (`v1`, `v2`) out of invoice PDFs, share links, and status rows (they belong only inside the Approvals history modal).
  - Render free-plan pricing as localized `"Free"`, never `$0/mo` or `$0/yr`.
- **Brand ownership:** Render the real `LancerMentsLogoMark` (`public/apple-touch-icon.png`, edge-to-edge `object-cover`) in one place only—the global navbar. Never invent inline SVG logos or `"LM"` monograms. Do not repeat the logo in the dashboard sidebar or auth cards.
- **No duplicate glyphs:** Don't write `"+ + Quick pin"` when an icon already renders the `+`.

## 3. Layout & Anti-Slop Surface Rules
- **Neutral, flat surfaces:** Elevated cards use neutral surfaces with crisp `1px` hairline borders—no nested box-inside-box-inside-box, no glowing neon gradients, no 3D blobs. Scope decorative glows strictly to `dark:`.
- **One affordance per action:** One primary create button per surface, no duplicate row/menu actions (e.g., delete lives on the row icon, not also in `⋯`).
- **Progressive disclosure:** Keep creation bars compact with essentials visible; tuck secondary fields into a collapsible `"More details"` drawer.
- **Lists & responsiveness:** Render full tables on desktop (`hidden md:block`) and stacked cards on mobile (`md:hidden`). Keep segmented filter pills on one non-wrapping row (`shrink-0 whitespace-nowrap`).
- **Zero truncation in previews/mockups:** Widen containers rather than letting client names, emails, or badges clip with ellipses.
- **Mobile (`<768px`):** Hide fixed desktop sidebar (`hidden md:flex`), use sticky top header + slide-over drawer, keep floating corner panels `calc(100vw-2rem)`, and enforce `>= 44px` (`min-h-11`) tap targets.

## 4. Controls, Popovers & UI States
- **Custom in-LancerMents pickers everywhere:** Do **not** use native `<select>`, `<input type="time">`, or raw OS number spinners that break the mauve/burgundy theme. Build hairline-bordered triggers (`justify-between`, chevron `shrink-0`) opening custom popovers (`bottom-full mb-2` when near viewport bottom).
- **Overlays & popovers:** Escape and outside-click close; triggers call `event.stopPropagation()`; render popovers at viewport level (`fixed z-[70]`) and modals in full-viewport portals (`fixed inset-0 z-50`, panel `max-h-[90vh] overflow-y-auto`).
- **Buttons & focus:** Compact primary actions (`w-fit px-6 py-2.5`, crisp `rounded-md` with `1px` hairlines), burgundy-mauve keyboard focus rings, and respect `prefers-reduced-motion`.
- **Destructive confirms:** Inline `"Sure?"` confirmation for row actions; 2-step modal requiring typed `DELETE` for account deletion.
- **Timer UX:** No separate back button or Play/Resume button on `/dashboard/timer`—clicking the timer readout toggles play/pause. Keep native `title` hover tooltips for clear action hints.
- **Exactly one view state:** Render loading skeleton (`animate-pulse`), error (with verbatim `error.message` + Retry button), empty state, or data—never two simultaneously.
- **Clipboard feedback:** Route copy buttons through `lib/clipboard.ts` with localized `copy_failed` error feedback.

## 5. Print / PDF & Share Links
- **Printed invoices:** Pure `#FFFFFF` sheet with carbon ink; inside `@media print`, hide app shell via `display: none !important` (never `visibility: hidden`) and strip outer card `border-radius` (no squircle box), borders, shadows, and tinted backgrounds so invoices flow edge-to-edge.
- **Print brand mark:** Inline the real `public/apple-touch-icon.png` as a base64 data URI with `printColorAdjust: "exact"`—no external `<img>` fetches racing `window.print()`.
- **Privacy:** Never leak internal workspace/attached notes (`public.notes`) into printed invoices or share links. Only print the invoice's own `notes` field, labeled `"Additional Information"`.
- **Defensive parsing:** Parse `line_items` safely (array / JSON string / nullish) and only show a fallback row when genuinely empty.
- **Mobile share links:** Verify `/i/[token]` and `/c/[code]` stay clean and touch-friendly at mobile widths.

## 6. Deferred Direction (`v1.2.0`) & Git Rule
- **Reserved for `v1.2.0`:** Liquid glass styling, stronger hero art direction, interactive guided onboarding, and monetization—do not rush these into `v1.1.0`.
- **Git safety:** Stay on `main`, never force-push, and wait for explicit user confirmation before committing or pushing.