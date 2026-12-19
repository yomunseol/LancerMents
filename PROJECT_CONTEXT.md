# LancerMents — Project Context

> High-density reference for future sessions. Verified against the live repo (`main`, HEAD `92151e9`).

## 1. Stack & Commands

- **Framework:** Next.js `^16.3.8` App Router (`next/font/google`: `Plus_Jakarta_Sans`, `JetBrains_Mono`), React `^18.3.1`, TypeScript `^5`.
- **Styling:** Tailwind CSS `^4.3.3` via `@tailwindcss/postcss` — no `tailwind.config.js`; config lives in `app/globals.css` (`@import "tailwindcss"`, `@custom-variant dark (&:where(.dark, .dark *))`, `@theme`).
- **Backend:** Supabase (`@supabase/supabase-js` `^2.117.2`, `@supabase/ssr` `^0.12.7`), Auth + Postgres + RLS. Project ref hardcoded in `lib/supabase.ts` (`createBrowserClient`, not `createClient` — sessions must stay in cookies for `middleware.ts`).
- **Env quirk:** `.npmrc` sets `include=dev` because this machine's npm builtin config has `omit=dev`.
- **Libraries:** `next-intl` `^4.14.9`, `lucide-react`, `react-markdown` + `remark-gfm` + `gray-matter` (no MDX runtime), `@hello-pangea/dnd`, `recharts` `^3.10.1`, `leaflet` + `react-leaflet` `^4.2.1` (keep at v4; v5 requires React 19), `jspdf`.
- **i18n:** 15-locale no-URL-prefix `next-intl` driven by the `lm_locale` cookie (`i18n/request.ts`, default `en`). Locales in `lib/i18n/vocab.ts` (`LOCALE_ORDER`): `en, zh, es, fr, ar, pt, ru, de, ja, ko, sw, it, he, af, ga`. RTL (`RTL_LOCALES`): `ar`, `he` (`<html lang={locale} dir={dir}>` in `app/layout.tsx`). All 15 `messages/*.json` files currently have **653 keys** each.
- **Commands:**
  - `pnpm dev` / `pnpm build` (repo lockfile is `package-lock.json`, scripts live in `package.json`: `dev`, `build`, `start`, `lint`, `i18n:check`)
  - `npm run i18n:check` — runs `scripts/i18n-check.mjs` against `app/**/*.{ts,tsx}` using `i18n-whitelist.json`
  - `supabase db push --remote` — pushes migrations from `supabase/migrations/` (latest: `20261218120203_fix_profiles_mfa_trigger.sql`)

## 2. Design System & UI Conventions

- **Palette tokens (`app/globals.css` `@theme`):** `--color-background: #151115`, `--color-surface: #221c21`, `--color-primary-text: #f8f4f7`, `--color-accent-mauve: #d8a8d3`, `--color-deep-border: #4a2e46`.
- **Core hex tokens:**
  - `#120D11` — deep plum dark canvas / dark ink on accent buttons
  - `#85587D` — light-mode primary CTA fill (pair with `text-white` — e.g. `GlobalNav`, `PlanCard`, `PricingGrid`, `VerificationCodeCard`, `security/page.tsx` confirm button)
  - `#E2B4CC` — dusty-mauve accent / hairlines / dark-mode highlights (paired with `#1E161E` / `#120D12` surfaces across chat, dock, invoices, login/signup)
  - Light base: canvas `#F8F4F7`, surface `#FFFFFF`, text `#151115`, border `#E2D8E0`. Dark base: canvas `#151115` / `#120D11`, surface `#221C21` / `#1E161E`, text `#F8F4F7`, border `#4A2E46`.
  - Never use `#603F5C` for text; `#4A2E46` is borders-only. Autofill overrides live in `app/globals.css`.
- **Collapsible desktop sidebar (`app/dashboard/layout.tsx`):**
  - Persists `lm_sidebar_width` and `lm_sidebar_collapsed` in `localStorage` **inside `useEffect` only** (default state `240` / `false`) to avoid SSR hydration mismatches.
  - Two states only (no cramped icon rail): open `210px–340px` (default `240px`, restore min `220px`) or collapsed `0px` (drag below `185px` snaps straight to collapsed; `<main>` expands to full width).
  - Mobile `< lg`: sticky top header (`h-14`) + slide-over `MobileDrawer` auto-closing on route change.
- **Typography & copy rules:**
  - Headings: `font-light tracking-[-0.025em]` (`--tracking-display` resets to `0em` for `ar/he/ja/ko/zh`); numbers/codes/dates: `font-mono tabular-nums`.
  - Clean, minimal, plain-human copy: no uppercase eyebrow slop, no corporate buzzwords (never "deliverable"), no dead buttons, respect `prefers-reduced-motion`, print sheets reset to `#FFFFFF` via `@media print` in `app/globals.css`.
  - Global brand mark: `app/components/LancerMentsLogoMark.tsx` (real asset, never inline-SVG monogram). `GlobalNav` returns `null` on `/dashboard`, `/i/`, and `/c/`.
  - Mutations: wrap in `try/catch`, surface `FeedbackBanner` with localized label + raw backend error message (`rawReason()`).

## 3. Architecture & File Map

- **Auth & MFA:**
  - `middleware.ts` — server-side cookie check via `createServerClient`; protects `/dashboard/:path*` and `/onboarding/:path*` (redirects unauthenticated requests to `/login`).
  - `app/login/page.tsx` — password sign-in, queries `profiles.mfa_method`, sets `sessionStorage` (`lm_2fa_verified_for` / `lm_2fa_pending`), routes straight to `/verify-2fa` when `'email'` or `/dashboard` otherwise.
  - `app/signup/page.tsx` — credentials + `PasswordStrengthBar` + 8-digit signup OTP (`VerificationCodeCard`) → `/onboarding`.
  - `app/verify-2fa/page.tsx` — sends & verifies **8-digit** email OTP (`signInWithOtp({ shouldCreateUser: false })`, `verifyOtp({ type: "email" })`) via shared `VerificationCodeCard`; redirects non-email users straight to `/dashboard`.
  - `app/auth/callback/route.ts` — PKCE code exchange (`exchangeCodeForSession`), redirects to `/verify-2fa` if `mfa_method === 'email'`, `/onboarding` if no `business_type`, else `/dashboard`.
  - `app/components/useAuthState.ts` — auth session/profile/initials hook + `markTwoFactorVerified()`.
- **Dashboard Shell & Navigation:**
  - `app/dashboard/layout.tsx` — mounts `WorkspaceProvider`, `CollabDockProvider`, `Sidebar` (resizable/collapsible), `MobileDrawer`, `NotificationsBell` (dismissals in Supabase `dismissed_notifications`), `DashboardMfaGate`, and `CornerDock`.
  - `app/dashboard/nav-config.ts` — single source of truth (`NAV_GROUPS`, `isNavLocked`).
  - `app/dashboard/ProfileContext.tsx` — exposes `profile`, `planType`, `planCanonical`, `refreshProfile()`; refetches on route change.
  - `app/dashboard/WorkspaceContext.tsx` — exposes `workspaces`, `activeWorkspace`, `switchWorkspace`, `ready`; auto-provisions `"My Workspace"` if none exist; self-heals stale IDs. Keys: `lm_active_ws` (active override) and `lancermonts.defaultWorkspaceId` (saved default).
- **Security:**
  - `app/dashboard/security/page.tsx` — password change + **Email-only 2FA** (`"none" | "email"`). Reads and writes `profiles.mfa_method` (re-authenticates with password, updates with `.select("id, mfa_method").single()`, immediately re-fetches to verify persistence), and mirrors non-blockingly to `session_2fa`. Runs session heartbeat (`lib/sessions.ts`: `trackSession`, `touchSession`, `isSessionRevoked`).
- **Profile Persistence:**
  - `lib/profile.ts` — `CANONICAL_PLANS` (`engine | pipeline | studio | business`), `canonicalPlan()`, `planLocked()`, and `saveProfile(id, patch)` (validates `plan_type` & `mfa_method` as `'email' | 'none'`, upserts `onConflict: "id"`, re-selects and asserts every written field).
- **Landing & Public Routes:**
  - `app/page.tsx` — server component landing (`LandingHeroCta`, `DailyGridMockup`, `InvoiceMockup`, collab preview, `TrustStrip`, `PricingGrid`, `FounderCta`, `SiteFooter`).
  - `app/components/FounderCta.tsx` — auth-aware founder note (`useAuthSession()`; links to `/dashboard` if signed in, else `/signup`).
  - Other public routes: `/trust` (`/privacy` and `/terms` 301-redirect here via `next.config.mjs`), `/credits`, `/i/[token]` (shared invoice), `/c/[code]` (guest chat).
- **Docs Engine (`app/docs/` & `content/docs/`):**
  - `app/docs/layout.tsx`, `app/docs/page.tsx`, `app/docs/[...slug]/page.tsx`, `app/docs/DocsSidebar.tsx`, `app/docs/docs-nav.ts`, `app/docs/lib/loader.ts`, `app/docs/lib/headings.ts`, `app/docs/mdx-components.tsx`, `app/docs/feedback.tsx`.
  - `app/docs/localized-docs.tsx` — renders localized bodies from `messages/*.json` (`LOCALIZED_BODIES`); `app/docs/lib/loader.ts` maps frontmatter titles/descriptions via `LOCALIZED_DOC_KEYS`.
  - Content files (10 `.mdx` across 5 categories): `getting-started/` (`quickstart`, `profile-security`), `daily-work/` (`tasks`, `notes`, `calendar`), `clients-pipeline/` (`clients`), `money-data/` (`invoices`, `organizer`, `analytics`), `help-beta/` (`beta-support`).
- **Core Dashboard Pages:** `app/dashboard/` (`page`, `tasks`, `notes`, `calendar`, `clients`, `clients/[id]`, `crm`, `invoices`, `analytics`, `organizer`, `spreadsheet`, `hub`, `time`, `profile`, `security`, `settings`) + `TasksBoard.tsx`, `WorkspaceSwitcher.tsx`, `CollabDockContext.tsx`.

## 4. Invariants & Do-Not-Break Rules

- **Theme storage key:** Keep theme persistence untouched — `lib/theme.ts` stores `lancermonts.theme` (also never introduce/break a `lancerments_theme` key rename without explicit migration). Default is dark; `<html suppressHydrationWarning className="dark ...">`.
- **Hydration safety:** **Never** read `localStorage`, `sessionStorage`, or `window` inside `useState(...)` initializers or render bodies — initialize deterministically and sync inside `useEffect`.
- **15-locale parity:** Every UI key must exist in all 15 `messages/*.json` files (currently 653 keys each). Run `npm run i18n:check` after any UI/copy change — zero untranslated literals allowed outside `i18n-whitelist.json`. Delete dead keys when removing UI.
- **2FA is strictly email-only:** `profiles.mfa_method` accepts only `'email' | 'none'` (enforced in `lib/profile.ts`, `security/page.tsx`, `login/page.tsx`, `verify-2fa/page.tsx`, `auth/callback/route.ts`, `DashboardMfaGate`). Codes are **8 digits**, never truncate to 6. No TOTP/Authenticator UI.
- **Workspace & profile integrity:** Always pass cookie-backed `supabase` from `lib/supabase.ts`; never bypass `saveProfile()` validation/verification for profile writes; keep `lm_active_ws` / `lancermonts.defaultWorkspaceId` self-healing intact; keep `react-leaflet` on v4 for React 18 compatibility.
- **Deploy/billing constraints:** Polar.sh only (never Stripe / Lemon Squeezy). Do not upgrade `react-leaflet` to v5 without React 19.

## 5. Current Milestone & Next Scope

- **Done (live on `main`):** v1.0 web polish, collapsible/resizable desktop sidebar (`lm_sidebar_width` / `lm_sidebar_collapsed`), Email-only 8-digit 2FA (`profiles.mfa_method` + `/verify-2fa` + `DashboardMfaGate` + RLS/trigger migrations), auth-aware CTAs (`FounderCta.tsx`, `GlobalNav`), and 15-locale parity for core app UI + first 2 docs guides (`getting-started/quickstart`, `getting-started/profile-security`).
- **Remaining pre-v1.0 milestone:** Complete the remaining **8 handwritten `/docs` pages** across all 15 locales (wire into `LOCALIZED_DOC_KEYS` in `app/docs/lib/loader.ts` and `LOCALIZED_BODIES` in `app/docs/localized-docs.tsx`, keeping `messages/*.json` parity and `npm run i18n:check` green):
  - `daily-work/tasks`, `daily-work/notes`, `daily-work/calendar`
  - `clients-pipeline/clients`
  - `money-data/invoices`, `money-data/organizer`, `money-data/analytics`
  - `help-beta/beta-support`
- **Verify:** `npx tsc --noEmit`, `npm run i18n:check`, and `pnpm build` (or `npm run build`) must stay green before shipping.

## 6. Verified Database Schemas (PostgREST column oracle)

- `workspaces(id, name, slug, owner_id, created_at)` | `subscriptions(id, user_id, tier, status, updated_at, current_period_end)`
- `tasks(id, workspace_id, title, due_date, created_at, is_completed)` — no `description`, no `sort_order`
- `notes(id, workspace_id, title, content, pinned, updated_at)` — **no `body`, `tags`, `is_pinned`, `created_at`**
- `clients(id, workspace_id, name, email, status, address, address_lat, address_lng, created_at)`
- `crm_pipelines`, `crm_deals(id, workspace_id, client_id, title, value, stage, created_at)`
- `invoices(id, workspace_id, client_id, amount, status, due_date, created_at)`
- `metrics(id, workspace_id, metric_type, value, created_at)` — **`created_at`, not `recorded_on`**
- `spreadsheets(id, workspace_id, name, data, updated_at)` | `profiles(id, email, display_name, business_type, plan_type, locale, mfa_method)`
- Other tables: `session_ledger`, `session_2fa`, `auth_otp_codes`, `docs_feedback`, `dismissed_notifications`. `note_tags` **does not exist** (`PGRST205`).
- **Probe gotcha:** missing column returns HTTP 400 code **`42703`**, not `PGRST204` (checking the wrong code falsely reports "column exists"). Always run a bogus-column negative control.
- **Canonical plans:** `engine | pipeline | studio | business` (via `lib/profile.ts` `canonicalPlan()`; `null`/`''`/`free_beta` → `null`). Basic cap = **5 tasks**.

## 7. Operational Gotchas

- **No parallel `edit_file` calls on the same file** — they race and can revert edits (re-read/verify after batching; same for parallel `replace_all`).
- **`.npmrc` sets `include=dev`** — required because this machine's npm builtin config has `omit=dev`.
- **Check `git status` before every commit** — avoid `git add -A` sweeping unrelated dirt (previously pulled a stray logo PNG into `0c7c595`).
- **Grep escaping artifacts:** React splits `Step {n} of 2`, Tailwind escapes `.`/`:`, `.commandcode` contains `//` — use fixed strings when auditing.
- **Vercel deploy status is unverifiable here** (no token/dashboard) — probe prod with `curl` and state plainly rather than implying deploy succeeded.
- **Gate `router.push` after a write on a verified write**, not just a resolved promise (`saveProfile()` re-selects and asserts every written field).
