# Queues 00–09 — Baseline & Takeover Reconciliation

## Queue 00 — Project Takeover & Policy
- **Original Requirements:** Preserve Freebuff's cloud SaaS (`Next.js 15 / React 19 / TypeScript / Tailwind v4 / PostgreSQL + Drizzle`), create `AGENTS.md`, audit 14 areas via parallel subagents, protect `.data/`, `.env`, `.reference/`, `.cloud-attachments/`, `.freebuff/`.
- **Completed:** `AGENTS.md`, `docs/FREEBUFF_TAKEOVER.md`, `docs/AGENT_ORCHESTRATION.md`, `docs/SKILL_INVENTORY.md`, baseline tag `freebuff-takeover-baseline` (`95929b8`).

## Queue 01 — Repository Integration & Windows Launcher
- **Original Requirements:** Verify `https://github.com/Acebuggin/HIGH-TIMES-JOURNAL.git`, track `Launch High Times Tradings.bat`, organize workspace cleanly.
- **Completed:** `95929b8` & `a3c7af4` tracked and improved `Launch High Times Tradings.bat` with health probing and stale-server cleanup.
- **Partial:** Physical move into a nested `HIGH-TIMES-JOURNAL/` subfolder deferred so active workspace and PGlite relative paths remain intact.

## Queue 02 — Design System & Terminal Shell
- **Original Requirements:** Evolve OBSIDIAN into GLACIER (light glass) and MIDNIGHT (dark glass), frosted glass surfaces, floating application dock, optional movable/resizable windows, preserve full-page views and accessibility.
- **Completed:** `apps/web/app/globals.css`, `theme-provider.tsx`, `terminal/shell.tsx` (Floating Dock + `inert` collapsed sidebar + focus-trapped mobile drawer), `terminal/workspace-windows.tsx`.

## Queue 03 — Public Commercial Website & Interactive Demo
- **Original Requirements:** Public marketing pages, $5/mo & $35/yr pricing, 14-day cardless trial, isolated synthetic `/demo` with immersive fullscreen mode, no fabricated claims.
- **Completed:** All marketing routes updated to GLACIER/MIDNIGHT tokens, `DemoTerminal` fullscreen toggle (`Maximize2`/`Minimize2` + Escape).

## Queue 04 — Trading Journal, Calendar, Ledger, Imports & Media
- **Original Requirements:** Calendar, Ledger (search/filters/sort/columns/bulk), manual entry with signed financing/swap/funding, CSV import + saved templates + FIFO + legacy 27-col migration, private screenshots + captions + reordering + annotations + fullscreen viewer + ZIP/JSON/CSV export.
- **Completed:** All core features implemented and covered by Vitest + Playwright; `AttachmentPanel` and `Gallery` fullscreen dialogs portaled to `document.body` to prevent `backdrop-filter` clipping.
- **Remaining:** Real thumbnail generation (`thumbKey`) for Vault grid.

## Queue 05 — Analytics, Prop Firms, Playbook & Reviews
- **Original Requirements:** Multi-asset analytics, prop firm rule tracking, playbook, review room, backtesting journal, notebook.
- **Completed:** Fixed `crypto-spot` / `crypto-perp` labels, added `/analytics` Account/Instrument/Strategy filters & `user.currency`, wired `dailyLossLimit` & `consistencyPct` in `/accounts`, added `notes` to `StrategyForm`.

## Queue 06 — Commercial Flows, Auth & Security
- **Original Requirements:** Stripe checkout/portal/idempotent webhooks, 14-day trial + reminder cron, mandatory admin MFA, optional customer MFA, password recovery, session revocation, tenant isolation, CSP.
- **Completed:** All core flows + Priority 4 fixes (`resetPassword`/`changePassword` session revocation preserving caller session on change, `requestPasswordReset` verified-email gate, `beginMfaEnrolment` active-MFA guard, `verifyMfaAction` role audit, `0007_htt_app_grants`, environment-aware CSP).

## Queue 07 — VDS Infrastructure, Storage & Backups
- **Original Requirements:** Docker Compose, PostgreSQL, nginx TLS, `age`-encrypted backups, restore drill, health checks, rollback.
- **Completed (Local):** `npm run vds:preflight` (29/29 pass), `infrastructure/` scripts & `docs/VDS_RUNBOOK.md`.
- **Blocked:** Live VDS, DNS/TLS, Stripe live keys, Resend domain, S3/R2 bucket credentials.

## Queue 08 — Visual QA & Regression
- **Original Requirements:** Multi-viewport visual inspection against glass workspace reference, capture updated screenshots, 28/28 Playwright acceptance.
- **Completed:** Browser subagent `a9ae2cef` inspected GLACIER/MIDNIGHT across 6 routes; `MetricRing` contrast & `WorkspaceWindows` clamping fixed; 28/28 Playwright suite running.

## Queue 09 — Independent Audit & CI Synchronization
- **Original Requirements:** Fix CI failures, maintain green `.github/workflows/ci.yml`, keep docs synchronized.
- **In Progress:** Restoring 28/28 Playwright + green GitHub Actions after CSP dev-mode fix and `createPortal` modal fix.
