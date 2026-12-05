# Freebuff Project Takeover Report

**Repository:** `https://github.com/Acebuggin/HIGH-TIMES-JOURNAL.git`  
**Previously verified remote checkpoint (`origin/main`):** `1d4c993b555b724021ada269bf624923b7d83287`  
**Local HEAD at takeover:** `95929b820c967f0f803be0a40566f49471432528` (`main`, 2 commits ahead of `origin/main`: `8a29b5a` Queue-07 VDS prep, `95929b8` Windows launcher & docs)  
**Recoverable baseline tag:** `freebuff-takeover-baseline` -> `95929b820c967f0f803be0a40566f49471432528`

---

## 1. Preserved Uncommitted Work at Takeover

At takeover, the working tree contained valid, in-progress **portable ZIP archive export** work and matching documentation updates:
- `apps/web/lib/zip.ts` — dependency-free streaming ZIP32 writer (`zipEntries`, `zipStream`, `crc32`, path-traversal guards).
- `apps/web/lib/services/export.ts` — `buildDataExportArchive(userId)` streaming `manifest.json` (`formatVersion: 2`), `README.txt`, and owner-scoped private screenshots under `screenshots/<tradeId>/<imageId>.<ext>` with SHA-256 hashes (no signed/public URLs or `storageKey`).
- `apps/web/app/api/export/route.ts` — `GET /api/export?format=archive` returning `application/zip` (`Cache-Control: no-store`, `X-Content-Type-Options: nosniff`).
- `apps/web/app/(app)/settings/page.tsx` — primary export button updated to `?format=archive`.
- `tests/zip.ts`, `tests/export.test.ts`, `tests/export-archive-route.test.ts` — 4 new tests covering archive integrity and cross-tenant isolation.
- `CHANGELOG.md`, `docs/DEVELOPMENT_PROGRESS.md`, `docs/OVERNIGHT_PROGRESS.md`, `docs/REQUIREMENTS.md`, `docs/VDS_RUNBOOK.md` — updated to record the archive export and 147 Vitest count.

All of this work was preserved intact and verified against `npm run typecheck`, `npm test` (147/147 passed), and `npm run build`.

---

## 2. Codebase Audit Summary (14 Areas)

### Verified & Functioning Core
1. **Frontend & Design System (`apps/web/app/globals.css`, `components/`):** Next.js 15.5.4, React 19, Tailwind CSS v4, `@fontsource-variable/geist` & `geist-mono`, OBSIDIAN dark-only tokens (`#09090B`–`#242C3A`), `TerminalShell` (52px icon rail + 232px `inert`-when-collapsed sidebar + focus-trapped mobile drawer), `Recharts` charts. Note: `motion`, `@radix-ui/*`, `@tanstack/react-table`, `@tanstack/react-virtual`, `class-variance-authority`, `react-hook-form` are already installed in `apps/web/package.json` and ready for use.
2. **Marketing & Interactive Demo (`apps/web/app/(marketing)/`, `components/marketing/`):** Home, features, 7 market pages, pricing ($5/mo, $35/yr, 14-day cardless trial), about, help, FAQ, contact, changelog, status, legal drafts, and isolated `noindex` client-only `/demo` (`demo-terminal.tsx`).
3. **Trading Journal (`apps/web/app/(app)/`):** Command Center (`/dashboard`), Trading Calendar (`/calendar`), Trade Ledger (`/ledger`, `/ledger/[id]`), Manual Trade Entry (`trade-form.tsx`), Strategy Playbook (`/playbook`), Account Center & Prop Firm tracking (`/accounts`), Review Room (`/review`), Backtesting Journal (`/backtest`), Notebook (`/notebook`), Performance Lab (`/analytics`), Trade Vault (`/vault`).
4. **Financial Engine (`packages/engine/`, `packages/analytics/`):** Multi-asset (`future`, `forex`, `cfd`, `equity`, `option`, `crypto-spot`, `crypto-perp`, `custom`), 30 seeded instruments, `CALCULATOR_VERSION = '2.0.0'`, signed `financing`/`swap`/`funding`, `fxRate`, `rMultiple`, `reconcilePnl`, timezone/session-boundary `tradingDayInTz`, equity/drawdown/breakdown/heatmap analytics.
5. **CSV Import & Export (`packages/import/`, `apps/web/lib/services/imports.ts`, `export.ts`):** Header-based detection, FIFO `matchExecutions`, saved `import_mapping_templates`, deterministic `dedupeKey` conflict handling, `import_batches` reversal, `/import/legacy` (27-col desktop CSV), CSV formula-injection neutralization (`csvCell`), JSON export, and ZIP archive export.
6. **PostgreSQL & Multi-Tenancy (`packages/db/`):** Drizzle ORM over `pg.Pool` (production) or `@electric-sql/pglite` (`.data/pg` locally), 18 tables, 6 migrations (`0001_core`–`0006_support_replies_and_import_templates`), `userId` FK cascades + app-layer `userId` filtering.
7. **Authentication & Security (`apps/web/lib/auth/`, `http-security.ts`, `rate-limit.ts`):** `scrypt` password hashing, 256-bit hashed `sessions` (30d TTL, per-device revocation), RFC 6238 TOTP MFA (optional customer, mandatory admin via `requireAdmin()`), DB-backed `rate_limits`, `isSameOriginRequest`, `safeRedirectPath`, security headers in `next.config.ts`.
8. **Stripe Subscriptions (`apps/web/lib/billing/`):** Dependency-free Stripe REST client, server-controlled `$5/mo` & `$35/yr` plans, 14-day cardless trial + hourly reminder cron, idempotent `billing_events` webhook handler, `fixtureBillingAllowed()` hard-disabled in production, `requireWriteAccess()` read-only gating after expiry.
9. **Owner Admin & Support Inbox (`apps/web/app/admin/`):** Mandatory MFA + `admin` role gate, overview metrics (MRR/ARR/subscribers/storage without customer trade content), customer list/suspend/feature-flag, ops/maintenance mode, `/admin/support` inbox with email reply & status toggle.
10. **Screenshot Storage (`apps/web/lib/storage/`, `api/uploads/`, `api/files/`):** Magic-byte validation (`detectImageType`), local disk or SigV4 S3/R2, 2 GiB allowance, HMAC-signed `/api/files/[...key]` with owner session check, fullscreen lightbox, freehand WebP annotations, Vault caption editing & within-trade reordering.
11. **Automated Tests & CI (`tests/`, `.github/workflows/ci.yml`):** 17 Vitest files (147 tests), Playwright acceptance suite (`tests/e2e/acceptance.spec.ts`, 28 tests), GitHub Actions `verify` + `e2e` jobs.
12. **VDS Infrastructure (`infrastructure/`, `scripts/`, `docs/VDS_RUNBOOK.md`):** Multi-stage Dockerfile + `migrate` stage, Docker Compose (`db`, `migrate`, `app`), nginx TLS/rate-limit config, `htt-web.service`, `age`-encrypted `backup.sh`, `restore-drill.sh`, `vds-preflight.mjs`, `smoke-check.mjs`, `load-test.mjs`.

---

## 3. Identified Gaps & Improvement Backlog (For Upcoming Assignments)

### Security & Database Hardening
- `resetPassword()` and `changePassword()` in `apps/web/lib/auth/account.ts` do not revoke existing active `sessions`.
- `requestPasswordReset()` does not check `emailVerifiedAt` (contrary to `docs/SECURITY.md`).
- `beginMfaEnrolment()` overwrites active `mfaSecret` and sets `mfaEnabled: false` before confirmation if MFA is already enabled.
- `verifyMfaAction()` in `apps/web/app/(auth)/actions.ts` hardcodes `actorRole: 'customer'` in `audit()`, even for admin MFA logins.
- `withTenant()` in `packages/db/src/client.ts` is unused by `apps/web` services, and `0002_row_level_security` creates `htt_app` without `GRANT` statements.
- `users.mfa_secret` is stored unencrypted in DB; `DATABASE_SSL=require` sets `rejectUnauthorized: false`; no `Content-Security-Policy` header yet.

### Visual Evolution (GLACIER & MIDNIGHT Glass Workspace)
- `apps/web/app/globals.css` is dark-only OBSIDIAN (`html { color-scheme: dark }`), and `ui.tsx`, `charts.tsx`, `terminal-preview.tsx` hardcode dark hexes and `text-white`.
- Introduce semantic dual-theme tokens for **GLACIER** (light frosted glass) and **MIDNIGHT** (dark frosted glass), theme switcher, floating application dock, optional movable/resizable workspace windows (preserving conventional full-page module views), and `motion` / `@radix-ui/*` / `@tanstack/react-table` upgrades.
- Split the 1,127-line `demo-terminal.tsx` and align `/demo` + `TerminalPreview` with the new glass themes.

### Functional & UX Depth
- **Prop firms (`/accounts`):** `dailyLossLimit` and `consistencyPct` are stored but not calculated or displayed in `accountStats`.
- **Analytics (`/analytics`):** Expose UI filters for account, instrument, and strategy (`applyFilters()` already supports them); fix `ASSET_CLASS_LABELS` for `crypto-spot` / `crypto-perp`; pass `user.currency` into `charts.tsx`.
- **Playbook (`/playbook`):** Render `notes` field in `StrategyForm`.
- **Vault & Attachments:** Generate real smaller thumbnails (`thumbKey`), unify caption/reordering/annotation/zoom capabilities across `AttachmentPanel` and `Gallery`, and add pagination beyond the 300-item Vault cap.
- **Billing & Admin:** Route `resumeSubscriptionAction` through Stripe Billing Portal for `provider === 'stripe'`; surface `mfa=required` banner on `/settings`; expand admin feature-flag controls beyond a single `"Enable beta"` button; refine `adminOverview` `trialing` count to check `periodValid`.
- **Execution CSV Import:** Support `accountIdsByName` and `account` column mapping in the `executions` branch of `packages/import/src/csv.ts`.

### Blocked on External Credentials / Infrastructure (Queue 07 & Live Providers)
- Live VDS provisioning, SSH, DNS/TLS, `AUTH_SECRET`, `FILE_SIGNING_SECRET`, Docker/Compose migration, `backup.sh`, `restore-drill.sh`, `smoke-check.mjs` on server.
- Live Stripe keys/price IDs/webhook secret; Resend API key & verified domain; S3/R2 bucket & credentials.
