# Overnight progress — OBSIDIAN checkpoint

Last updated: 2026-12-02.

Starting commit: `8c95d455673ddc7a04d8fbcb4c388b5320ccc75b` (`main`, matching
`origin/main` when this phase started).

Code checkpoint: `4f20255a329725c3a019c0a22dca3aae444bc0cc`. The branch was pushed
without force and `origin/main` was verified at the same SHA. Documentation changes made
after that push are recorded in a follow-up documentation commit.

This checkpoint redesigns the existing cloud product rather than rebuilding it. The
proprietary reference recording, its timeline stills and the private design-analysis
folder remain outside Git. Only new HTT screenshots generated from synthetic demo data
are retained under `docs/media/obsidian/`.

## Queue status

| Queue | Phase | State |
| --- | --- | --- |
| 01 | Repository integration and folder/launcher | Partial: remote verified at the baseline; Windows launcher created and now tracked in the repository root; physical repo move deferred so the active workspace and local database bindings are not broken |
| 02 | Design system and terminal shell | Complete for this checkpoint: semantic OBSIDIAN tokens, 52px rail, 232px contextual sidebar, mobile drawer, accessible focus/reduced motion |
| 03 | Public website redesign | Complete: home, product, markets, pricing, resources, legal and a new isolated `/demo` |
| 04 | Journal, calendar, ledger and media | Complete visual pass; full functional gaps listed below |
| 05 | Analytics, accounts, playbook and reviews | Complete visual pass over the existing real metrics |
| 06 | Commercial flows and security | Visual pass complete; open redirect, host-header origin trust, mutating-route same-origin checks and public health disclosure hardened |
| 07 | VDS, storage and backups | Blocked: no VDS credentials, DNS authority or provider secrets. A migration target, encrypted backup/restore drill, read-only smoke check and runbook are prepared but not executed |
| 08 | Visual QA and regression | Desktop and mobile route captures generated and inspected; full suites run from this checkpoint |
| 09 | Independent audit and morning report | Complete for this checkpoint: independent audit run, its top gaps fixed, tests and build rerun, code pushed and remote SHA verified. Deployment remains blocked under queue 07 |

## Actual orchestration

- Six concurrent route agents (the runtime cap per call): journal, media, analytics,
  playbook/review, commercial/auth and admin.
- A second wave of three agents: primary marketing, resource/legal marketing and the
  synthetic demo.
- One security-hardening agent and one independent audit agent.
- Peak concurrency: 6. Total agents used: 11. No agent could spawn further agents.
- Shared tokens, shell, brand, marketing home/nav/footer, dashboard and final integration
  were owned by the lead agent to avoid overlapping edits.

## What changed

- New semantic palette and flat surfaces: canvas `#09090B`, rail `#0B0D12`, sidebar
  `#0E1118`, panel `#131722`, border `#242C3A`, accessible accent `#2563EB`, gain
  `#72C784`, loss `#F87171`.
- New original HTT monogram/wordmark, reusable across marketing, auth, terminal and admin.
- Two-level authenticated navigation with a narrow icon rail, contextual sidebar,
  breadcrumbs, route-aware active states, a real mobile drawer, focus handling and
  reduced-motion support.
- All major public pages and the customer terminal were moved from gradient card stacks
  to flat, data-first surfaces with denser tables and readable labels.
- The public homepage now previews the actual terminal structure with synthetic data.
- A read-only, client-only `/demo` was restored with no customer API access and
  `noindex`.
- Settings, billing, sessions, auth, admin and the media gallery received separate
  focused passes.
- The admin console now has its own compact OBSIDIAN rail and active-route state.
- Security: safe redirect paths, validated billing origins, same-origin checks on
  mutating APIs and a reduced public health response.

## Independent audit

The final audit found and this checkpoint fixed:

- CSV formula injection in exported free text, now neutralised with a dedicated test.
- One-click trade and account deletion, now a two-step confirmation; account deletion
  also removes local or S3 image objects and is tested against a real PostgreSQL engine.
- A collapsed contextual sidebar whose links remained keyboard-focusable, now `inert`;
  the mobile drawer traps focus, closes on Escape and restores focus to its trigger.
- Synthetic demo P&L that contradicted the displayed entry/exit/quantity, now derived
  from contract value and consistent throughout the demo metrics.
- Marketing copy that claimed unshipped ledger filters, caption editing, or deletion of
  retained records; the copy and Settings wording now match the shipped behaviour.

Accepted gaps for a later pass: splitting the large demo component, replacing remaining
hardcoded chart colours with semantic tokens, and page-level query reduction for very
large histories. These are documented as limitations rather than presented as complete.

## Evidence

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npx tsc --noEmit -p apps/web/tsconfig.json` | exit 0 |
| Unit/integration | `npx vitest run` | 143 passed |
| Browser acceptance | `PLAYWRIGHT_CHANNEL=chrome npx playwright test` | 28 passed |
| Production build | `npm run build` | exit 0 |
| Visual captures | `node scripts/capture-obsidian.mjs` | 27 desktop/mobile route captures |
| Owner console captures | `node scripts/capture-admin.mjs` | overview, customers, operations, support |
| Diff hygiene | `git diff --check` | clean |

The visual captures were inspected at 1440×900 and 390×844. The terminal rail, contextual
sidebar, calendar blank cells, import workspace, chart axes, mobile navigation and admin
tables were checked. Screenshots are in `docs/media/obsidian/`.

## Known limitations

- The physical project move into a nested `HIGH-TIMES-JOURNAL/` folder was deliberately
  deferred. Moving the active workspace would invalidate the current runtime and the
  relative local PGlite/attachment paths. `Launch High Times Tradings.bat` now lives in
  the repository root and still works when placed next to the folder.
- The real VDS, Stripe test-mode checkout, transactional email and S3-compatible storage
  remain unverified without owner-side credentials and authorization. Queue-07 runbook
  `docs/VDS_RUNBOOK.md`, the Docker `migrate` target, encrypted backup, restore drill and
  smoke scripts are prepared; none has been run on a server.
- No macOS/Windows installer work is in scope: the cloud directive supersedes the
  discontinued desktop application.
- The ledger now implements search, account/instrument/strategy/result/close-date
  filtering, sorting, column visibility, row selection, bulk review and filtered or
  selected CSV export. The private Vault gallery now supports caption editing and
  within-trade screenshot reordering for the owner, with read-only accounts able to view
  but not change them. The remaining ledger/vault depth item is real thumbnail generation.
  Account and trade deletion now
  require an explicit second confirmation, and account deletion removes stored image
  objects before the database cascade.
- The reference video and private stills must never be committed or used as marketing.

---

## Gemini Takeover Baseline (2026-12-04)

- **Takeover starting commit:** `95929b820c967f0f803be0a40566f49471432528` (`main`, tagged `freebuff-takeover-baseline`; `origin/main` at `1d4c993b555b724021ada269bf624923b7d83287`).
- **Preserved uncommitted work:** Portable ZIP archive export (`GET /api/export?format=archive`, `apps/web/lib/zip.ts`, `apps/web/lib/services/export.ts`, `apps/web/app/api/export/route.ts`, `apps/web/app/(app)/settings/page.tsx`, `tests/zip.ts`, `tests/export.test.ts`, `tests/export-archive-route.test.ts`).
- **Takeover governance & tracking created:** `AGENTS.md`, `docs/FREEBUFF_TAKEOVER.md`, `docs/AGENT_ORCHESTRATION.md`, `docs/SKILL_INVENTORY.md`.
- **Parallel audit wave:** 7 concurrent `research` subagents audited all 14 project areas (see `docs/AGENT_ORCHESTRATION.md`).
- **Observed verification:** `npm run typecheck` (exit 0), `npm test` (17 files, 147 tests passed), `npm run build` (exit 0).

---

## Priority 1–5 Completion Wave (2026-12-04)

- **Priority 2 (Functional depth):**
  - Analytics (`packages/analytics/src/analytics.ts`, `apps/web/app/(app)/analytics/page.tsx`, `apps/web/components/charts.tsx`): fixed `crypto-spot` / `crypto-perp` breakdown labels, added Account/Instrument/Strategy filter controls, and wired `user.currency` into `EquityChart` / `DrawdownChart`.
  - Prop firms & Playbook (`apps/web/app/(app)/accounts/page.tsx`, `apps/web/app/(app)/playbook/page.tsx`): computed and displayed `dailyLossLimit` and `consistencyPct` metrics in Account Center; added `notes` field to `StrategyForm`.
  - Execution CSV import (`packages/import/src/csv.ts`): added `account` column mapping and `accountIdsByName` routing to `executions` imports.
  - Vault & Attachments (`apps/web/lib/services/images.ts`, `apps/web/app/(app)/vault/page.tsx`, `gallery.tsx`, `attachment-panel.tsx`): added `/vault` pagination, 1x/2x zoom + two-step delete in `Gallery`, and inline caption editing + within-trade reordering in `AttachmentPanel`.
  - Billing & Admin (`apps/web/app/(app)/actions.ts`, `settings/page.tsx`, `admin/customers/page.tsx`, `lib/services/admin.ts`): routed Stripe `resumeSubscriptionAction` through Billing Portal, surfaced `mfa=required` notice on `/settings`, added `beta_features` on/off toggle, and filtered `adminOverview` `trialing` count by `periodValid`.
- **Priority 3 (GLACIER & MIDNIGHT Glass Workspace):**
  - Implemented dual-theme tokens in `apps/web/app/globals.css` (`glacier` light frosted glass default + `midnight` dark frosted glass) with `ThemeProvider` / `ThemeToggle` (`apps/web/components/theme-provider.tsx`) and `apps/web/app/not-found.tsx`.
  - Added centered Floating Application Dock (`apps/web/components/terminal/shell.tsx`), optional movable/resizable `WorkspaceWindows` mode on `/dashboard` (`apps/web/components/terminal/workspace-windows.tsx`), and Immersive Fullscreen toggle on `/demo` (`apps/web/components/marketing/demo-terminal.tsx`).
  - Visually inspected via `browser` subagent (`a9ae2cef`) across `/`, `/demo`, `/dashboard`, `/calendar`, `/ledger`, and `/analytics` in both GLACIER and MIDNIGHT with zero console errors; fixed `MetricRing` light-mode contrast and `WorkspaceWindows` narrow-viewport clamping.
- **Priority 4 (Security hardening):**
  - Revoked active `sessions` on `resetPassword()` and `changePassword()`, gated `requestPasswordReset()` on `emailVerifiedAt`, prevented `beginMfaEnrolment()` from overwriting active MFA, fixed `verifyMfaAction()` audit `actorRole`, added `0007_htt_app_grants` migration (`packages/db/src/migrations.ts`), and added `Content-Security-Policy` header (`apps/web/next.config.ts`).
- **Priority 5 & Verification:**
  - `npm run vds:preflight`: **29 passed, 1 warned (dirty working tree pre-commit), 0 failed**.
  - `npm run db:migrate`: **7 migrations applied** (`0001_core` through `0007_htt_app_grants`).
  - `npm run typecheck`: **exit 0**.
  - `npm test`: **17 test files, 150 tests passed**.
  - `npm run build`: **exit 0** (Next.js 15.5.29 production build).

---

## CI Regression Recovery & Queue Archive Wave (2026-12-05)

- **Root causes fixed:**
  - `apps/web/next.config.ts`: made `Content-Security-Policy` environment-aware so `'unsafe-eval'` and `ws: wss:` are included in development (`NODE_ENV !== 'production'`) for Webpack/HMR while production keeps strict `script-src 'self' 'unsafe-inline'`.
  - `apps/web/components/terminal/attachment-panel.tsx` & `gallery.tsx`: portaled fullscreen `Screenshot viewer` dialogs to `document.body` via `createPortal` so `.surface` `backdrop-filter: blur(20px)` does not create a containing block that clips `position: fixed` overlays.
  - `apps/web/lib/auth/session.ts`, `account.ts`, `(auth)/actions.ts`, `(app)/actions.ts`: preserved caller's `sessionId` on `changePassword`, wrapped `beginMfaAction` with error redirect, added `'Account'` label in `import-wizard.tsx`, and added `backdrop-blur-xl` to `ledger-table.tsx`'s Columns popover.
- **Queue documentation saved:** `docs/QUEUE_STATUS.md`, `docs/queue/README.md`, `docs/queue/queues-00-09-baseline.md`, `docs/queue/queues-10-14-continuation.md`.
- **Observed verification:**
  - `npx playwright test`: **28 passed (6.3m)** in one uninterrupted run (`task-367`).
  - `npm run typecheck`: **exit 0**.
  - `npm test`: **17 test files, 151 tests passed** (including new CSP regression test in `tests/http-security.test.ts`).
  - `npm run build`: **exit 0** (Next.js 15.5.29).
  - `npm run db:migrate`: **7 migrations applied**.
  - `npm run vds:preflight`: **29 passed, 0 failed**.

---

## Queue Continuation: Vault Thumbnails, Searchable Help, Window Snapping & Multi-Viewport QA (2026-12-05)

- **Remote CI verified green:** GitHub Actions run `47485090398` (`23f95935454005ea2e588884063d0ca395dc3f22`) completed with `conclusion: success` on both `Typecheck, test and build` and `Browser smoke (Playwright)`.
- **Vault real thumbnails (`thumbKey`):** `apps/web/components/terminal/attachment-panel.tsx` generates a 480px WebP thumbnail (`toThumbWebp`) for uploads and annotations; `apps/web/app/api/uploads/route.ts` and `apps/web/lib/services/images.ts` store and clean up distinct `thumbKey` objects (`tests/uploads-patch.test.ts` 8/8 passed).
- **Searchable Help Center & Window Snapping:** Created `apps/web/components/marketing/help-search.tsx` for `/help` (instant keyword + category filtering); added 16px grid snapping & clamping to `apps/web/components/terminal/workspace-windows.tsx`; fixed tablet/mobile `/dashboard` grid overflow via `min-w-0 overflow-x-hidden`.
- **Queue 00–14 Cross-Reference:** Added explicit cross-reference table in `docs/QUEUE_STATUS.md`.
- **Multi-viewport Visual QA (`scripts/capture-glass.mjs`):** **29 checks, 0 errors** across `1280x800`, `1440x900`, `1920x1080`, `1920x1200`, `2560x1440`, `768x1024`, and `390x844` in GLACIER and MIDNIGHT (`docs/media/glass/`).
- **Smoke & Load Verification:** `npm run smoke` (**10 passed, 0 failed**), `npm run load` (**200 requests, concurrency 10, 0 failures**).

---

## Queue 17 — Final Product Polish & Commercial Launch Prep (2026-12-05)

- **Accessibility & Visual Polish:** Added `@media (prefers-reduced-transparency: reduce)` to `apps/web/app/globals.css` alongside `prefers-reduced-motion: reduce`; added 3 synthetic GLACIER workspace preview captures under `apps/web/public/previews/` and showcased them on `apps/web/app/(marketing)/features/page.tsx`.
- **Workspace Organization & Launcher:** Created and isolated-tested `scripts/organize-workspace.ps1` (`-DryRun` & `-Execute`), updated `Launch High Times Tradings.bat` to support `HIGH-TIMES-JOURNAL\`, and created `docs/OWNER_DEPLOYMENT_GUIDE.md`.
- **Verification:**
  - Secret/private-data scan: `BAD_TRACKED_PATHS=0`, `SECRET_MATCHES=0`.
  - `npx playwright test`: **28 passed (2.7m)** in one uninterrupted local run (`task-500`).
  - `npm run typecheck`: **exit 0**.
  - `npm test` (Vitest): **17 test files, 152 tests passed**.
  - `npm run build` (Next.js 15.5.29): **exit 0**.
  - `npm run db:migrate`: **7 migrations applied**.
  - `npm run vds:preflight`: **29 passed, 0 failed**.

---

## Queues 18–20 — CI PostgreSQL 16 Staging, E2E Hardening & Reconciliation (2026-12-05)

- **Queue 18 (`postgres-staging` CI job):** Added `postgres-staging` (`postgres:16-alpine` service container) to `.github/workflows/ci.yml` to run `npm run db:migrate`, `tests/tenant-isolation.test.ts`, `tests/security.test.ts`, `tests/export.test.ts`, `scripts/perf-benchmark.mjs`, and an isolated `pg_dump` / `pg_restore` drill (required because `docker`, `psql`, and `wsl` are absent on the local Windows host).
- **Queue 19 (E2E Thumbnail/Viewer Hardening):** Updated `tests/e2e/acceptance.spec.ts` to assert distinct signed private URLs and 403 tamper protection for both the card thumbnail and the fullscreen annotated original.
- **Queue 20 (Queue 00–20 & Agent Accounting Reconciliation):** Reconciled `docs/QUEUE_STATUS.md`, `docs/AGENT_ORCHESTRATION.md`, and `docs/OVERNIGHT_PROGRESS.md` to cover Queues 00–20 with the required classification/verification matrix and corrected total subagent accounting (`14 research + 6 self + 3 browser = 23`, peak concurrency: `7`).

---

## Queue 21 — Final Production Security Closure (2026-12-05)

- **Restricted Runtime Role & Migration (`packages/db/src/migrations.ts`, `client.ts`, `apps/web/lib/db.ts`):**
  - Added migration `0008_restricted_runtime_role` creating `htt_runtime` (`LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`) as a member of `htt_app`.
  - Added `getSystemDb()` / `systemDb()` using `DATABASE_ADMIN_URL` (falling back to `getDb()`) for migrations and global pre-auth/session/webhook/admin operations.
  - Integrated `withTenant(userId, ...)` across all 9 customer journal services (`trades.ts`, `accounts.ts`, `strategies.ts`, `reviews.ts`, `notes.ts`, `images.ts`, `imports.ts`, `export.ts`, `instruments.ts`) while preserving explicit `userId` filters.
- **Docker & CI Staging (`infrastructure/docker/docker-compose.yml`, `.github/workflows/ci.yml`):**
  - Configured `app` to connect via `htt_runtime` (`DATABASE_URL`) while keeping `migrate` on `htt` (`DATABASE_ADMIN_URL`).
  - Added `tests/pg-rls-staging.test.ts` (asserts non-superuser/non-BYPASSRLS `htt_runtime` role, cross-tenant isolation across all 9 customer tables, missing-context rejection, pool reuse, and concurrent isolation) and `scripts/ci-full-dr-drill.mjs` (multi-tenant DB + original/thumbnail upload backup & restore drill verifying counts, `netPnl`, ownership, and SHA-256 checksums), plus production `next start` + `npm run smoke` + CSP check against `htt_runtime` in CI `postgres-staging`.
