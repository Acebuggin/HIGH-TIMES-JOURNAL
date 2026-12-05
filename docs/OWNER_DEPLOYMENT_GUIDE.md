# HIGH TIMES TRADINGS — Owner VDS Deployment & Private Staging Guide

This guide covers everything required to take **HIGH TIMES TRADINGS** from the verified repository (`https://github.com/Acebuggin/HIGH-TIMES-JOURNAL.git`) to a private staging environment and live cloud deployment on your Virtual Dedicated Server (VDS). **Never commit secrets to Git** or run live payments without explicit owner authorization.

---

## 1. Required VDS OS & Resources
- **OS:** Ubuntu 24.04 LTS (or Debian 12 Bookworm) x86_64.
- **Minimum Specs (Initial Launch):** 2 vCPU, 4 GB RAM, 40 GB NVMe SSD (with swap or 4+ GB RAM for Next.js standalone + PostgreSQL 16).
- **Software:** Docker Engine + Docker Compose v2, `nginx` (with `certbot`), `age`, `rclone`, `ufw`, `systemd`.

## 2. Network, Domain, DNS & Canonical Host Layout
- **Ports (UFW):** Allow `22/tcp` (SSH key-only), `80/tcp` (HTTP -> HTTPS redirect + ACME), `443/tcp` (HTTPS). Keep `3100` (`127.0.0.1:3100`) and `5432` (`internal` Docker bridge) bound to localhost/internal only.
- **DNS:**
  - **Production:** Point `A` / `AAAA` records (`hightimestradings.com`, `www.hightimestradings.com`) to the VDS public IPv4/IPv6.
  - **Private Staging:** Point your staging subdomain (for example `staging.hightimestradings.com`) to the staging VDS (or restrict access at the proxy/firewall layer to owner/VPN IPs).
- **Canonical Host Paths:**
  - `/srv/htt/app` — Git checkout and server-only `.env` (`chmod 600`, owned by `htt`).
  - `/srv/htt/backups` — Encrypted local backup staging before off-server `rclone` sync.

## 3. Private Staging & HTTPS (nginx + Let's Encrypt)
- **Private Staging Stack:**
  - Compose file: `infrastructure/staging/docker-compose.staging.yml`
  - Env template: `infrastructure/staging/.env.staging.example` -> copy to `/srv/htt/app/.env` on the staging host
  - Proxy config: `infrastructure/staging/nginx.staging.conf` (enforces private access controls and `X-Robots-Tag: noindex, nofollow`)
- **Production Proxy:**
  - Use `infrastructure/proxy/nginx.conf` as the site template (replace `hightimestradings.com` with your domain).
- **TLS:** Issue certificates via Certbot (`certbot --nginx -d hightimestradings.com -d www.hightimestradings.com`, or your staging domain) and verify `nginx -t && systemctl reload nginx`.

## 4. Required Owner Inputs & Secret Generation
Collect all owner-supplied values in a password manager or host secret store. **Never commit `.env`, API keys, passwords, or private `age` identities to Git.**

| Input | Purpose | Notes |
| --- | --- | --- |
| VDS IP/hostname & SSH key | Server access | Ubuntu 24.04 LTS; confirm no port 80/443 conflicts |
| Domain & DNS control | nginx / TLS | Apex + `www` for prod; private subdomain for staging |
| `POSTGRES_PASSWORD` | `htt` schema-owner role | `openssl rand -hex 24`; used only by `migrate` |
| `POSTGRES_SYSTEM_PASSWORD` | `htt_system` system role | `openssl rand -hex 24`; used via `DATABASE_SYSTEM_URL` |
| `POSTGRES_APP_PASSWORD` | `htt_runtime` tenant role | `openssl rand -hex 24`; used via `DATABASE_URL` |
| `AUTH_SECRET`, `FILE_SIGNING_SECRET` | Sessions & signed URLs | `openssl rand -hex 32` (distinct values) |
| `CRON_SECRET` | Trial reminder endpoint | `openssl rand -hex 24` |
| Stripe keys, price IDs, webhook secret | Billing | Test-mode (`sk_test_...`) on staging; live (`sk_live_...`) on prod |
| Resend API key & verified domain | Transactional email | Required for `EMAIL_FROM` delivery (`no-reply@hightimestradings.com`) |
| S3/R2 bucket & credentials (optional) | Private attachments | Omit `S3_BUCKET` to use private local disk (`UPLOAD_DIR`) |
| `age` public recipient + offline key | Encrypted backups | Only the `age1...` public recipient goes on the VDS |
| `rclone` remote & credentials | Off-server backup | Separate provider/account from the VDS |
| `ADMIN_EMAIL` | Initial owner account | Enrol TOTP 2FA immediately after first sign-in |

Generate the cryptographic secrets directly on the VDS:
```bash
openssl rand -hex 32   # AUTH_SECRET
openssl rand -hex 32   # FILE_SIGNING_SECRET
openssl rand -hex 24   # POSTGRES_PASSWORD (htt schema owner / migrate)
openssl rand -hex 24   # POSTGRES_SYSTEM_PASSWORD (htt_system narrow system role)
openssl rand -hex 24   # POSTGRES_APP_PASSWORD (htt_runtime RLS-enforced tenant role)
openssl rand -hex 24   # CRON_SECRET
```
Populate `/srv/htt/app/.env` from `.env.example` (production) or `infrastructure/staging/.env.staging.example` (staging) with `NODE_ENV=production` and `APP_ORIGIN=https://<your-domain>`.

## 5. Three-Role PostgreSQL 16 Security Architecture & Migrations
HIGH TIMES TRADINGS uses a 3-role PostgreSQL 16 privilege separation model:
1. **`htt` (Schema Owner / Migration Role):** Owns tables, indexes, and RLS policies. Reserved exclusively for `migrate` (`docker compose ... run --rm migrate` / `npm run db:migrate`). The running web container must **not** connect as `htt`.
2. **`htt_system` (Narrow System Runtime Role via `DATABASE_SYSTEM_URL`):** Non-superuser role granted only the minimum privileges needed for global pre-auth, session lookup, Stripe webhook idempotency, admin metadata, and cron operations that span tenants.
3. **`htt_runtime` (RLS-Enforced Tenant Role via `DATABASE_URL`):** Restricted role (`NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`, member of `htt_app`). All customer journal services run inside `withTenant(userId, ...)` enforcing PostgreSQL Row-Level Security.

### First Install & Migrations
1. Start PostgreSQL and run migrations explicitly as `htt` before starting `app`:
   ```bash
   cd /srv/htt/app
   # Staging: use -f infrastructure/staging/docker-compose.staging.yml
   docker compose --env-file .env -f infrastructure/docker/docker-compose.yml up -d db
   docker compose --env-file .env -f infrastructure/docker/docker-compose.yml --profile tools run --rm migrate
   ```
2. Set the passwords for `htt_runtime` and `htt_system`:
   ```bash
   docker compose --env-file .env -f infrastructure/docker/docker-compose.yml exec db \
     psql -U htt -d htt -c "ALTER ROLE htt_runtime WITH PASSWORD '<POSTGRES_APP_PASSWORD>';"
   docker compose --env-file .env -f infrastructure/docker/docker-compose.yml exec db \
     psql -U htt -d htt -c "ALTER ROLE htt_system WITH PASSWORD '<POSTGRES_SYSTEM_PASSWORD>';"
   ```
3. Verify `htt_migrations` records `0001_core` through `0008_restricted_runtime_role` (plus any subsequent role migration), then start `app`.

### Updates
1. Take an encrypted pre-deploy backup (`infrastructure/backups/backup.sh`).
2. `git fetch --all --tags && git checkout --force <release-tag-or-sha>`.
3. Rebuild `app` and `migrate`, run `--profile tools run --rm migrate`, then `up -d app`.

## 6. Private Storage (S3 / Cloudflare R2 or Local Disk)
- Create a **private** bucket (no public read ACLs, Block Public Access enabled).
- **Automatic S3 activation:** `s3Config()` automatically enables S3-compatible storage whenever `S3_BUCKET` is set (do **not** set `STORAGE_DRIVER=s3`).
- Set `S3_BUCKET`, `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (and `S3_FORCE_PATH_STYLE=1` if required by your provider). Leave `S3_BUCKET` unset to use private local disk (`UPLOAD_DIR`).
- Files are served exclusively through short-lived HMAC-signed `/api/files/[...key]` URLs after owner session verification.

## 7. Stripe Test-Mode & Live Activation Checklist
- **Plans (unchanged):** `$5/month` (`STRIPE_PRICE_MONTHLY`) and `$35/year` (`STRIPE_PRICE_ANNUAL`), 14-day cardless trial (`TRIAL_DAYS=14`).
- **Private Staging (Test-Mode):**
  1. Create the Monthly ($5/mo) and Annual ($35/yr) recurring prices in Stripe Test Mode.
  2. Set `STRIPE_SECRET_KEY=sk_test_...`, `STRIPE_PRICE_MONTHLY=price_...`, `STRIPE_PRICE_ANNUAL=price_...`.
  3. Register webhook endpoint `https://<staging-domain>/api/billing/webhook` for `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded` and set `STRIPE_WEBHOOK_SECRET=whsec_...`.
- **Production Live Activation Checklist:**
  - Switch `STRIPE_SECRET_KEY` (`sk_live_...`), live `price_...` IDs, and live `STRIPE_WEBHOOK_SECRET` pointing at `https://hightimestradings.com/api/billing/webhook`.
  - Confirm `NODE_ENV=production` (which hard-disables fixture billing).
  - Run one real $5 checkout + Billing Portal cancellation + refund test and verify `billing_events` idempotency.

## 8. Transactional Email (Resend) & Scheduled Timers
- Verify your sending domain (SPF, DKIM, DMARC) in Resend.
- Set `RESEND_API_KEY=re_...`, `EMAIL_FROM="HIGH TIMES TRADINGS <no-reply@hightimestradings.com>"`, and `SUPPORT_EMAIL`.
- Install and enable the systemd timers from `infrastructure/deployment/`:
  - `htt-trial-reminders.timer` — triggers hourly `POST https://<domain>/api/cron/trial-reminders` with `Authorization: Bearer $CRON_SECRET`.
  - `htt-backup.timer` — triggers daily encrypted backup execution via `infrastructure/backups/backup.sh`.

## 9. Initial Administrator Creation
- Set `ADMIN_EMAIL` in `/srv/htt/app/.env` before registering the owner account, then register via `/register` with `ADMIN_EMAIL`.
- Sign in and immediately enrol TOTP two-factor authentication at `/settings?section=security` (mandatory before `/admin` access is granted).

## 10. Health Checks, Encrypted Backups, Restore Drill & Rollback
- **Health & Smoke Checks:** Poll `http://127.0.0.1:3100/api/health` (`{"status":"ok",...}`) and run `SMOKE_BASE_URL=https://<domain> node scripts/smoke-check.mjs` after every deploy.
- **Encrypted Off-Server Backups:** Configure `/etc/htt/backup.env` (`BACKUP_DIR=/srv/htt/backups`, `BACKUP_AGE_RECIPIENT=age1...`, `BACKUP_REMOTE=<rclone-remote>`, `BACKUP_REQUIRE_OFFSITE=1`) and enable `htt-backup.timer`. Never store the `age` private identity on the VDS.
- **Restore Drill:** On staging, run `RESTORE_TARGET=staging infrastructure/backups/restore-drill.sh --backup /srv/htt/backups/htt-db-<stamp>.dump.age --execute` against a scratch DB (`htt_restore_*`, never production) to verify `pg_restore`, migrations, row counts, and attachment archives.
- **Rollback:** `.github/workflows/deploy.yml` automatically rolls back application code to `PREVIOUS_SHA` on health/smoke failure; for manual code rollback, check out `<previous-sha>`, rebuild `app`, and `up -d app`. For DB schema rollbacks, restore from the pre-deploy `age`-encrypted `pg_dump` backup after owner approval.
