# HIGH TIMES TRADINGS — Final Owner Handoff

**Release Candidate Tag:** `rc-v2.0.0-queue22` (updated through Queue 23 acceptance & handoff)
**Repository:** `https://github.com/Acebuggin/HIGH-TIMES-JOURNAL.git` (`main`)
**Baseline Verified Green CI:** Run `47535856716` (`5b6c90e`) / Queue 23 final CI link recorded in [QUEUE_STATUS.md](./QUEUE_STATUS.md) after final push.

---

## 1. Verified Application Features

### Public Website & Interactive Demo
- **Pages:** `/` (homepage), `/features` (`<h1>` accessibility fixed in Queue 23), `/pricing` ($5/month & $35/year plans, 14-day cardless trial), `/demo` (interactive synthetic futures/multi-asset terminal with account & range filters, equity curve, calendar, and trade inspector), `/about`, `/changelog`, `/contact`, `/faq`, `/markets`, `/markets/[slug]`, `/legal/privacy`, `/legal/terms`, `/legal/subscription-policy`, `/status`.

### Authenticated Trading Journal
- **Visual Directions:** `GLACIER` (light silver glass) and `MIDNIGHT` (dark obsidian glass) themes, plus `Standard` and draggable/resizable `Glass Windows` workspace mode with persistent layout (`16px` grid snap) and centered bottom Application Dock.
- **Core Modules:**
  - `/dashboard`: Equity Pulse, Today's Session, Recent Trades (`imageCount` populated in `listTrades`/`pageTrades`), and Workspace Windows.
  - `/accounts`: Standard & Prop Firm accounts (evaluation/funded/personal, starting balance, profit target, max loss, daily loss limit, consistency %).
  - `/playbook`: Trading strategies (`London Breakout`, entry/exit rules, checklists, instrument filters).
  - `/import`: CSV import wizard with saved column-mapping templates (`import_mapping_templates`), duplicate detection, atomic batch undo, and `/import/legacy` guided migration.
  - `/ledger` & `/ledger/[id]`: Trade ledger, manual trade entry (with separate fees, commission, financing, swap, funding), trade detail review, multi-screenshot upload, and canvas screenshot annotation saved as new WebP images.
  - `/calendar`: Monthly P&L calendar, session boundary grouping, daily review & attached screenshot counts.
  - `/analytics`: Multi-asset performance lab (Expectancy, Max drawdown, Average R, Asset class breakdown, Cross-asset, Streaks, Long vs short, Risk adherence, Weekday × hour heatmap).
  - `/notebook`, `/review`, `/backtest`, `/vault`, `/help` (searchable help center).
- **Security, Auth, Billing & Export:**
  - Registration, login, email verification (`/verify-email`), password reset (`/forgot-password`, `/reset-password`), mandatory admin TOTP MFA & optional customer TOTP MFA (`/login/mfa`, `/settings?section=security`), active session management (`/sessions`), and rate limiting.
  - Complete customer data export (`/api/export?format=json` and `/api/export?format=archive` ZIP with screenshots).
  - Cardless 14-day trial + Stripe billing (`/billing`, `/api/billing/webhook`, `/api/cron/trial-reminders`).
  - Owner Administration (`/admin`, `/admin/customers`, `/admin/ops`, `/admin/support`).

---

## 2. Local Launcher & Synthetic Acceptance Access

- **Windows Launcher:** Double-click `Launch High Times Tradings.bat` (or run `cmd /c "Launch High Times Tradings.bat"`).
  - Preserves your existing `.data/pg` embedded PGlite database without resetting or overwriting it.
  - Applies only unapplied migrations (`npm run db:migrate`) and starts the app at **`http://127.0.0.1:3100`**.
- **Synthetic Test Accounts** (created with `npm run db:seed -- --demo` while the dev server is stopped; refuses `NODE_ENV=production` and preserves existing user records):
  - **Synthetic Customer:** `demo@hightimestradings.local` / `DemoPass1234` (18 synthetic trades, 2 accounts, 2 playbooks, MFA disabled for enrolment testing).
  - **Queue 23 E2E Synthetic Customer (local `.data/pg`):** `q23-cust-mxamta01@example.test` / `SyntheticPass123!` (contains `Apex 50K Q23`, `London Breakout Q23`, 4 imported CSV trades, 1 manual trade, and 3 screenshots including 1 annotated WebP).
  - **Owner Admin:** `owner@hightimestradings.local` / `OwnerPass1234` with development TOTP secret `JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP`.

---

## 3. Acceptance Screenshots & Test Counts

- **Queue 23 Acceptance Screenshots** (stored locally in the Antigravity conversation artifact directory; never committed to Git per `AGENTS.md`):
  - `GLACIER` Standard & Glass Windows: `browser_evidence/44387ce7-0736-43fb-8c8c-178846ef04da/` (`step_96.png`, `step_100.png`, `step_100_shot_1.png`)
  - `MIDNIGHT` Glass Windows (persisted across reload): `step_108.png`
  - Public, `/demo`, and mobile (`390x844`): `browser_evidence/6bc700b8-175a-48e1-aebe-4d50c3d8815f/`
  - Owner `/admin` MFA gate & admin views: `browser_evidence/f5dc452e-7062-444a-87f3-adf9fe777e7c/`
- **Automated Test Counts (Observed):**
  - `npm run typecheck`: exit 0
  - `npm test` (Vitest): **17 test files passed (152 tests)**, 1 file skipped locally (`tests/pg-rls-staging.test.ts`, 7 PostgreSQL 16 tests run in CI)
  - `npm run build` (`next build`): exit 0
  - `npm run smoke` (against `http://127.0.0.1:3100`): **10 passed, 0 failed**
  - `npm run vds:preflight -- --require-clean`: **33 passed, 0 warned, 0 failed**
  - Remote GitHub Actions CI (`verify` + `e2e` 28 Playwright tests + `postgres-staging` PG16 `htt_runtime`/`htt_system` RLS & privilege tests + 1k/10k/50k perf benchmark + full DB/attachment DR drill + production `next start` CSP check + Compose `config -q`): **all 3 jobs green**.

---

## 4. Database Security Architecture (Independently Verified)

1. **`htt` (Schema Owner / Migration Role):** Runs only in `migrate` (`docker compose --profile tools run --rm migrate` / `npm run db:migrate`). Never provided to the web `app` container.
2. **`htt_system` (Narrow System Runtime Role, `0009_system_runtime_role`):** `LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE BYPASSRLS`, no `CREATE` on `public`, no ownership, least-privilege grants only on auth/session/billing/support/admin/audit/rate-limit tables, zero access to `notebook_entries`, `strategies`, `instruments`, `import_batches`, `reviews`, and `import_mapping_templates`. Passed via `DATABASE_SYSTEM_URL`.
3. **`htt_runtime` (Restricted Tenant Role, `0008_restricted_runtime_role`):** `LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`, member of `htt_app`, enforced by PostgreSQL RLS via transaction-scoped `withTenant(userId, ...)` on `DATABASE_URL`.

---

## 5. VDS & Private Staging Deployment Checklists

### VDS Prerequisites
- Ubuntu 24.04 LTS (or Debian 12+), Docker Engine + Compose v2, Nginx + Certbot (`80`/`443`), `age` + `rclone` (encrypted off-server backups), and outbound HTTPS to Stripe, Resend, and S3/R2.

### Private Staging Deployment (`infrastructure/staging/`)
1. Clone repository to `/srv/htt/app` and copy `infrastructure/staging/.env.staging.example` to `/srv/htt/app/infrastructure/staging/.env.staging` (never commit `.env*` files).
2. Populate distinct strong passwords for `POSTGRES_PASSWORD`, `POSTGRES_APP_PASSWORD`, and `POSTGRES_SYSTEM_PASSWORD`, plus `AUTH_SECRET`, `FILE_SIGNING_SECRET`, `CRON_SECRET`, and `APP_ORIGIN`.
3. Start `db`, apply migrations (`docker compose -f infrastructure/staging/docker-compose.staging.yml --profile tools run --rm migrate`), and set `htt_runtime` / `htt_system` passwords via `ALTER ROLE`.
4. Start `app` (bound to `127.0.0.1:3101:3100`), configure `infrastructure/staging/nginx.staging.conf` with Certbot TLS, `X-Robots-Tag "noindex, nofollow"`, and uncomment either IP allowlist (Option A) or `auth_basic` (Option B + `auth_basic off;` on `/api/billing/webhook`).

### Stripe Test-Mode Checklist (External Credentials Required)
- Set `STRIPE_SECRET_KEY=sk_test_...`, `STRIPE_WEBHOOK_SECRET=whsec_...`, `STRIPE_PRICE_MONTHLY=price_...`, `STRIPE_PRICE_ANNUAL=price_...` in `.env.staging`.
- Point Stripe test webhook endpoint to `https://<staging-domain>/api/billing/webhook` (kept un-throttled and accessible in `nginx.staging.conf`).
- Keep live Stripe keys disabled until owner authorizes production launch.

### Resend Email Checklist (External Credentials Required)
- Verify sending domain (`hightimestradings.com`) in Resend (SPF/DKIM/DMARC).
- Set `RESEND_API_KEY` and `EMAIL_FROM=HIGH TIMES TRADINGS <no-reply@hightimestradings.com>`.

### Private Storage & Off-Server Encrypted Backups
- **Storage:** Set `S3_BUCKET`, `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (automatically enables S3/R2 in `apps/web/lib/env.ts`; otherwise local volume `uploads` / `uploads_staging` is used).
- **Backups & Cron:** Install `/etc/htt/backup.env` (`BACKUP_AGE_RECIPIENT`, `BACKUP_REMOTE`), copy `infrastructure/deployment/htt-backup.{service,timer}` and `htt-trial-reminders.{service,timer}` to `/etc/systemd/system/`, and enable both timers. Run `infrastructure/backups/restore-drill.sh --execute` with `RESTORE_TARGET=staging` to verify restore integrity.

---

## 6. Independently Verified vs External-Credential Blockers

- **Independently Verified:** Application build, 152 unit/integration tests, 28 Playwright E2E tests, real PostgreSQL 16 `htt_runtime` + `htt_system` RLS & privilege isolation, 1k/10k/50k performance benchmark, full DB + attachment DR drill, production `next start` CSP/smoke check, Docker Compose config validation, and live synthetic customer acceptance on `http://127.0.0.1:3100`.
- **Remaining Owner Actions (External Credentials & Infrastructure):**
  1. Provision VDS + DNS records + TLS certificates (`certbot --nginx`).
  2. Supply Stripe test-mode (and later live-mode) keys & webhook secret.
  3. Supply Resend API key & verify sending domain.
  4. Supply S3/R2 bucket credentials & `age` public key + `rclone` backup remote.
  5. Authorize private staging deploy and final production cutover.
