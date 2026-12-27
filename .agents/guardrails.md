# LancerMents — Engineering Guardrails

Non-negotiable rules for every coding pass. Follow these strictly before editing, building, or reporting results.

## 1. Branch & Repo Boundaries
- **Active branch:** Stay checked out on `main`. Make all edits and commits strictly on `main`.
- **Production desktop branch (`deployedApp`):** Do NOT check out, modify, merge into, or push to `deployedApp` during normal development passes. You may inspect it read-only (`git show origin/deployedApp:<path>`, `git diff main..origin/deployedApp -- <path>`). Only promote/merge `main` into `deployedApp` when the user explicitly requests a release promotion.
- **Protected files:** Do NOT modify, amend, or overwrite `PROJECT_CONTEXT.md` or `.env*` unless explicitly instructed.
- **Tauri / native code:** Do NOT touch `src-tauri/` unless the prompt explicitly scopes a desktop/native change.
 
## 2. Architecture & Data Invariants
- **Desktop target guards:** Preserve every `NEXT_PUBLIC_APP_TARGET === "desktop"` guard (`app/page.tsx`, `app/dashboard/layout.tsx`, `SiteFooter.tsx`, `GlobalNav.tsx`, and any desktop-only keyboard shortcuts).
- **Workspace scoping:** Gate all workspace-level Supabase queries on `ws?.id` and scope them with `.eq("workspace_id", ws.id)` (`useWorkspaceGate`).
- **Database changes:** Put all schema changes in timestamped migrations under `supabase/migrations/` with proper RLS and indexes. Never rely on undo cumented standalone SQL files.
- **Removed features:** Do NOT reintroduce `Organizer` routes, nav entries, imports, types, or locale keys.
- **Clipboard & shortcuts:** Route copy buttons through `lib/clipboard.ts`. Keep desktop keyboard shortcuts guarded against `input`, `textarea`, `select`, `contentEditable`, repeat/composing keys, and unintended modifier combos.

## 3. Internationalization (i18n)
- Maintain exact key parity across all **15** locale files: `messages/{en,zh,es,fr,ar,pt,ru,de,ja,ko,sw,it,he,af,ga}.json`.
- Whenever adding, renaming, or removing UI strings, tooltips, or error messages, update all 15 dictionaries in the same pass.

## 4. Required Verification
Before finishing any code change, run and confirm exit code `0`:
1. `npx tsc --noEmit`
2. `npm run i18n:check`
3. `npm run build`
4. `NEXT_PUBLIC_APP_TARGET=desktop npm run build` *(required whenever touching desktop guards, layout, navigation, clipboard, or shortcuts)*

If a tool or environment limit prevents a check (e.g., no `cargo`/`rustc` on Linux VM), explicitly report what could not be run.