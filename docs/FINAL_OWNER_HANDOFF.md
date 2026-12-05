# HIGH TIMES TRADINGS — Final Owner Handoff (Queue 24)

**Release Candidate Tag:** `rc-v2.0.0-queue24` (supersedes `rc-v2.0.0-queue22`, incorporating Queue 23 acceptance fixes, Spatial Glass Workspace v2 on `edb7c97`, and Queue 24 release packaging & deployment hardening)
**Repository:** `https://github.com/Acebuggin/HIGH-TIMES-JOURNAL.git` (`main`)
**Verified Baseline:** `edb7c97` (GitHub Actions CI Run `47546460227`, all jobs green)
**Final Queue 24 Commit / CI Run:** _Pending final Queue 24 commit push — record final commit SHA and GitHub Actions CI run ID in [QUEUE_STATUS.md](./QUEUE_STATUS.md) after push._

---

## 1. Local Website, Launcher & Post-Close Windows Folder Organization

### Local Website & Launcher
- **Local URL:** `http://127.0.0.1:3100`
- **Windows Launcher:** Double-click `Launch High Times Tradings.bat` (or run `cmd /c "Launch High Times Tradings.bat"`).
  - Preserves your existing `.data/pg` embedded PGlite database without resetting or overwriting it.
  - Applies only unapplied migrations (`npm run db:migrate`) and starts the app at `http://127.0.0.1:3100`.
  - Automatically detects both the flat workspace root and the organized `HIGH-TIMES-JOURNAL/` subfolder.

### Post-Close Windows Folder Reorganization
Once you have **closed Antigravity** and **stopped any running server on port 3100**, run the workspace organizer from `HIGH TIMES TRADINGS JOURNAL` to place the repository cleanly into `HIGH-TIMES-JOURNAL/` while keeping `Launch High Times Tradings.bat` at the top level:

```powershell
# Optional dry-run preview first:
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/organize-workspace.ps1

# Execute reorganization (after closing Antigravity and stopping port 3100):
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/organize-workspace.ps1 -Execute
```

Resulting layout:
- `HIGH TIMES TRADINGS JOURNAL/Launch High Times Tradings.bat` (top-level launcher)
- `HIGH TIMES TRADINGS JOURNAL/HIGH-TIMES-JOURNAL/` (complete Git repository & project root)

### Synthetic Acceptance Accounts (Local `.data/pg` Only)
Created with `npm run db:seed -- --demo` while the dev server is stopped (`NODE_ENV=production` is refused; existing records are preserved):
- **Synthetic Customer:** `demo@hightimestradings.local` / `DemoPass1234` (18 synthetic trades, 2 accounts, 2 playbooks, MFA disabled for enrolment testing)
- **Queue 23 E2E Synthetic Customer:** `q23-cust-mxamta01@example.test` / `SyntheticPass123!` (`Apex 50K Q23`, `London Breakout Q23`, 4 imported CSV trades, 1 manual trade, 3 screenshots including 1 annotated WebP)
- **Owner Admin:** `owner@hightimestradings.local` / `OwnerPass1234` (development TOTP secret `JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP`)

---

## 2. Clean Deployment Package (`git archive`)

Build a clean, untracked-file-free release tarball from `HEAD` (excludes `.data/`, `.env*`, `node_modules/`, `.next/`, and local artifacts):

```bash
npm run release:package
```

- **Output:** `dist/high-times-tradings-release.tar.gz` (generated via `git archive`).
- Transfer `dist/high-times-tradings-release.tar.gz` to the VDS (e.g., `/srv/htt/app`) or pull `main` / tag `rc-v2.0.0-queue24` directly via Git.

---

## 3. VDS, Domain & External Provider Checklists

### VDS & Domain / HTTPS Prerequisites
- **Host OS:** Ubuntu 24.04 LTS (or Debian 12+) with Docker Engine + Docker Compose v2, Nginx, Certbot (`80`/`443`), `apache2-utils` (`htpasswd`), `age`, and `rclone`.
- **Network:** Inbound `80/tcp` and `443/tcp` open; outbound HTTPS (`443/tcp`) to Stripe, Resend, and S3/R2; PostgreSQL and app ports bound strictly to `127.0.0.1` (`127.0.0.1:3101:3100` in staging).
- **DNS & TLS:** Point A/AAAA records (e.g., `staging.hightimestradings.com`, `hightimestradings.com`) to the VDS IP and provision Let's Encrypt certificates with:
  ```bash
  sudo certbot --nginx -d staging.hightimestradings.com
  ```

### Stripe Test-Mode Checklist (External Credentials Required)
- Preserve the **14-day cardless trial** policy and identical feature set across **$5/month** and **$35/year** plans.
- Create/verify test-mode recurring prices in Stripe Dashboard and set in `.env.staging`:
  - `STRIPE_SECRET_KEY=sk_test_...`
  - `STRIPE_WEBHOOK_SECRET=whsec_...`
  - `STRIPE_PRICE_MONTHLY=price_...` ($5/month)
  - `STRIPE_PRICE_ANNUAL=price_...` ($35/year)
- Register Stripe test webhook endpoint: `https://<staging-domain>/api/billing/webhook` (kept un-throttled and exempt from `auth_basic` in `infrastructure/staging/nginx.staging.conf`).
- Enable and configure the **Stripe Customer Billing Portal** in Stripe Dashboard (allow plan switching between monthly/annual, payment method updates, and cancellation).
- Keep live Stripe keys (`sk_live_...`) disabled until owner authorizes production cutover.

### Resend Transactional Email Checklist (External Credentials Required)
- Add and verify `hightimestradings.com` in Resend (SPF, DKIM, and DMARC DNS records).
- Set in `.env.staging`:
  - `RESEND_API_KEY=re_...`
  - `EMAIL_FROM=HIGH TIMES TRADINGS <no-reply@hightimestradings.com>`

### Private Screenshot Storage Checklist (External Credentials Required)
- Provision a private S3 or Cloudflare R2 bucket (public access blocked).
- Set in `.env.staging` (automatically activates S3/R2 storage in `apps/web/lib/env.ts`; otherwise local Docker volume `uploads_staging` / `uploads` is used):
  - `S3_BUCKET`
  - `S3_ENDPOINT`
  - `S3_REGION`
  - `S3_ACCESS_KEY_ID`
  - `S3_SECRET_ACCESS_KEY`

### Encrypted Off-Server Backups Checklist (`age` + `rclone`)
- Generate/provide an `age` public key (`BACKUP_AGE_RECIPIENT`) and configure an `rclone` remote (`BACKUP_REMOTE`) targeting off-server storage.
- Create `/etc/htt/backup.env` (`chmod 600`) with `BACKUP_AGE_RECIPIENT`, `BACKUP_REMOTE`, and staging/production DB & volume paths.
- Install and enable systemd units from `infrastructure/deployment/`:
  - `htt-backup.service` + `htt-backup.timer`
  - `htt-trial-reminders.service` + `htt-trial-reminders.timer`
- Verify restore integrity with `infrastructure/backups/restore-drill.sh --execute` (using `RESTORE_TARGET=staging`).

---

## 4. Exact Staging / Production Deployment Sequence

1. **Unpack or Clone Code:**
   - Extract `dist/high-times-tradings-release.tar.gz` (or clone `main` / `rc-v2.0.0-queue24`) into `/srv/htt/app`.
2. **Configure Environment:**
   - Copy `infrastructure/staging/.env.staging.example` to `/srv/htt/app/infrastructure/staging/.env.staging` (`chmod 600`, never commit).
   - Generate distinct strong secrets for `POSTGRES_PASSWORD`, `POSTGRES_APP_PASSWORD`, `POSTGRES_SYSTEM_PASSWORD`, `AUTH_SECRET`, `FILE_SIGNING_SECRET`, and `CRON_SECRET`.
   - Set `APP_ORIGIN=https://<staging-domain>` and populate Stripe, Resend, and S3/R2 variables.
3. **Start Database & Run Migrations (First Install):**
   ```bash
   docker compose -f infrastructure/staging/docker-compose.staging.yml up -d db
   docker compose -f infrastructure/staging/docker-compose.staging.yml --profile tools run --rm migrate
   ```
4. **Set Least-Privilege PostgreSQL Role Passwords:**
   - Set passwords for `htt_runtime` (restricted tenant RLS role, `DATABASE_URL`) and `htt_system` (narrow system role, `DATABASE_SYSTEM_URL`) inside PostgreSQL via `ALTER ROLE htt_runtime WITH PASSWORD '...';` and `ALTER ROLE htt_system WITH PASSWORD '...';` matching `POSTGRES_APP_PASSWORD` and `POSTGRES_SYSTEM_PASSWORD` in `.env.staging`.
   - Verify `htt` (schema owner) is never supplied to the `app` container.
5. **Start Application & Configure Nginx + `htpasswd`:**
   ```bash
   docker compose -f infrastructure/staging/docker-compose.staging.yml up -d app
   ```
   - Create staging HTTP Basic Auth credentials for `infrastructure/staging/nginx.staging.conf`:
     ```bash
     sudo htpasswd -c /etc/nginx/.htpasswd-htt-staging reviewer
     ```
   - Enable Option B (`auth_basic` / `auth_basic_user_file /etc/nginx/.htpasswd-htt-staging`) or Option A (IP allowlist) in `infrastructure/staging/nginx.staging.conf`, run `sudo nginx -t && sudo systemctl reload nginx`, and obtain TLS via `sudo certbot --nginx -d <staging-domain>`.
6. **Enable Backup & Trial Reminder Timers:**
   - Install `/etc/htt/backup.env`, copy `infrastructure/deployment/*.{service,timer}` to `/etc/systemd/system/`, run `sudo systemctl daemon-reload`, and enable `htt-backup.timer` and `htt-trial-reminders.timer`.

---

## 5. Security Acceptance Gates, Backup/Rollback & Private Beta Checklist

### Security Acceptance Gates
- `htt_runtime` enforces PostgreSQL RLS (`NOBYPASSRLS`) via transaction-scoped `withTenant(userId, ...)`.
- `htt_system` (`BYPASSRLS`) has least-privilege grants restricted to auth/session/billing/support/admin/audit/rate-limit tables and zero access to `notebook_entries`, `strategies`, `instruments`, `import_batches`, `reviews`, and `import_mapping_templates`.
- Owner `/admin` routes require TOTP MFA; staging sets `X-Robots-Tag "noindex, nofollow"` and Nginx privacy gate (`auth_basic` or IP allowlist) while keeping `/api/billing/webhook` reachable by Stripe.
- `npm run vds:preflight -- --require-clean` passes with 0 failures before cutover.

### Backup & Rollback Instructions
- **Pre-deploy snapshot:** Trigger a manual backup (`sudo systemctl start htt-backup.service`) before applying migrations or switching tags.
- **Database & Attachment DR Drill:** Run `infrastructure/backups/restore-drill.sh --execute` against `RESTORE_TARGET=staging` to verify encrypted `age` + `rclone` restore integrity.
- **Application Rollback:** Check out or unpack the previous release tag (e.g., `rc-v2.0.0-queue22`), rebuild/restart `app` (`docker compose ... up -d --build app`), and if a migration must be reverted, restore from the pre-deploy encrypted snapshot.

### Private Beta Launch Checklist
- [ ] Staging live over HTTPS (`certbot --nginx`) with `auth_basic` or IP allowlist active.
- [ ] `https://<staging-domain>/api/health` returns `200 {"status":"ok"}`.
- [ ] Stripe test-mode checkout ($5/mo & $35/yr), 14-day cardless trial, webhook delivery, and billing portal tested end-to-end.
- [ ] Resend verification & password-reset emails delivered from `no-reply@hightimestradings.com`.
- [ ] Private S3/R2 screenshot upload, signed retrieval, and ZIP archive export (`/api/export?format=archive`) verified.
- [ ] `htt-backup.timer` active and `restore-drill.sh --execute` passed on staging.
- [ ] Owner admin MFA login (`/admin`) verified.

---

## 6. Independently Verified vs. Owner-Controlled External Requirements

### Independently Verified Engineering (No External Secrets Required)
- **Public & Authenticated App:** Public marketing pages, `/demo`, `GLACIER` / `MIDNIGHT` themes, `Standard` & Spatial `Glass Windows` v2 workspace, `/dashboard`, `/accounts`, `/playbook`, `/import` (+ `/import/legacy`), `/ledger` & `/ledger/[id]` (with WebP annotation), `/calendar`, `/analytics`, `/notebook`, `/review`, `/backtest`, `/vault`, `/help`, `/settings`, `/sessions`, `/billing`, `/admin`.
- **Database Security & Isolation:** `htt` / `htt_runtime` / `htt_system` three-role architecture verified against real PostgreSQL 16 in CI (`tests/pg-rls-staging.test.ts`).
- **Automated Verification on Baseline `edb7c97` (CI Run `47546460227`):** `npm run typecheck`, `npm test` (Vitest 152 tests), `npm run build`, 28 Playwright E2E tests, 1k/10k/50k performance benchmark, full DB + attachment DR drill, production `next start` CSP/smoke check, Docker Compose validation, and `npm run vds:preflight -- --require-clean` (33 passed, 0 failed).
- **Local Acceptance:** Live synthetic customer & owner admin flows verified on `http://127.0.0.1:3100` (`Launch High Times Tradings.bat`).

### Owner-Controlled External Requirements (Outside Repository Control)
1. Provision VDS, DNS records, and TLS certificates (`certbot --nginx`).
2. Supply Stripe test-mode (and later live-mode) API keys, price IDs, webhook secret, and billing portal configuration.
3. Supply Resend API key and verify `hightimestradings.com` DNS (SPF/DKIM/DMARC).
4. Supply private S3/R2 bucket credentials (`S3_*`).
5. Supply `age` public key + `rclone` remote in `/etc/htt/backup.env` and enable systemd timers.
6. Authorize private staging deploy and final production cutover.
