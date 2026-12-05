# HIGH TIMES TRADINGS — Owner VDS Deployment Guide

This guide covers everything required to take **HIGH TIMES TRADINGS** from the verified repository (`https://github.com/Acebuggin/HIGH-TIMES-JOURNAL.git`) to a live cloud deployment on your Virtual Dedicated Server (VDS). Never commit secrets or run live payments without explicit authorization.

---

## 1. Required VDS OS & Resources
- **OS:** Ubuntu 24.04 LTS (or Debian 12 Bookworm) x86_64.
- **Minimum Specs (Initial Launch):** 2 vCPU, 4 GB RAM, 40 GB NVMe SSD (with swap or 4+ GB RAM for Next.js standalone + PostgreSQL 16).
- **Software:** Docker Engine + Docker Compose v2, `nginx` (with `certbot`), `age`, `rclone`, `ufw`.

## 2. Network, Domain & DNS
- **Ports (UFW):** Allow `22/tcp` (SSH key-only), `80/tcp` (HTTP -> HTTPS redirect + ACME), `443/tcp` (HTTPS). Keep `3100` (`127.0.0.1:3100`) and `5432` (`internal` Docker bridge) bound to localhost/internal only.
- **DNS:** Point your production `A` / `AAAA` records (`hightimestradings.com`, `www.hightimestradings.com`) to the VDS public IPv4/IPv6.

## 3. HTTPS (nginx + Let's Encrypt)
- Use `infrastructure/proxy/nginx.conf` as the site template (replace `hightimestradings.com` with your domain).
- Issue TLS certificates via Certbot (`certbot --nginx -d hightimestradings.com -d www.hightimestradings.com`) and verify `nginx -t && systemctl reload nginx`.

## 4. Secret Generation
Generate distinct, cryptographically random secrets on the VDS (never reuse dev values):
```bash
openssl rand -hex 32   # AUTH_SECRET
openssl rand -hex 32   # FILE_SIGNING_SECRET
openssl rand -hex 24   # POSTGRES_PASSWORD (schema owner / migrate / system role)
openssl rand -hex 24   # POSTGRES_APP_PASSWORD (restricted htt_runtime role)
openssl rand -hex 24   # CRON_SECRET
```
Populate `/opt/htt/.env` from `.env.example` with `NODE_ENV=production` and `APP_ORIGIN=https://hightimestradings.com`.

## 5. PostgreSQL Setup, Restricted Runtime Role & Migrations
- `infrastructure/docker/docker-compose.yml` provisions `postgres:16-alpine` on the private `internal` bridge (`pgdata` volume).
- Run migrations explicitly as the schema owner (`htt`) before starting `app`:
  ```bash
  docker compose -f infrastructure/docker/docker-compose.yml --profile tools run --rm migrate
  ```
- Set the password for the restricted runtime role `htt_runtime` (created by `0008_restricted_runtime_role` as `NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`, member of `htt_app`):
  ```bash
  docker compose -f infrastructure/docker/docker-compose.yml exec db \
    psql -U htt -d htt -c "ALTER ROLE htt_runtime WITH PASSWORD '<POSTGRES_APP_PASSWORD>';"
  ```
- `app` connects via `DATABASE_URL` as `htt_runtime` (all customer journal services run inside `withTenant(userId, ...)` enforcing PostgreSQL RLS), with `DATABASE_ADMIN_URL` (`htt`) reserved exclusively for migrations and global pre-auth/session/webhook/admin metadata lookups.
- Verify all 8 migrations (`0001_core` through `0008_restricted_runtime_role`) are recorded in `htt_migrations`.

## 6. Private Storage (S3 / Cloudflare R2)
- Create a **private** bucket (no public read ACLs, Block Public Access enabled).
- Set `STORAGE_DRIVER=s3`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.
- Files are served exclusively through short-lived HMAC-signed `/api/files/[...key]` URLs after owner session verification.

## 7. Stripe Test-Mode & Live Activation Checklist
- **Plans (unchanged):** `$5/month` (`STRIPE_PRICE_MONTHLY`) and `$35/year` (`STRIPE_PRICE_ANNUAL`), 14-day cardless trial (`TRIAL_DAYS=14`).
- **Test-mode setup:**
  1. Create the Monthly ($5/mo) and Annual ($35/yr) recurring prices in Stripe Test Mode.
  2. Set `STRIPE_SECRET_KEY=sk_test_...`, `STRIPE_PRICE_MONTHLY=price_...`, `STRIPE_PRICE_ANNUAL=price_...`.
  3. Register webhook endpoint `https://hightimestradings.com/api/billing/webhook` for `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded` and set `STRIPE_WEBHOOK_SECRET=whsec_...`.
- **Live activation checklist:**
  - Switch `STRIPE_SECRET_KEY` (`sk_live_...`), live `price_...` IDs, and live `STRIPE_WEBHOOK_SECRET`.
  - Confirm `NODE_ENV=production` (which hard-disables fixture billing).
  - Run one real $5 checkout + Billing Portal cancellation + refund test and verify `billing_events` idempotency.

## 8. Transactional Email (Resend)
- Verify your sending domain (SPF, DKIM, DMARC) in Resend.
- Set `RESEND_API_KEY=re_...`, `EMAIL_FROM="HIGH TIMES TRADINGS <noreply@hightimestradings.com>"`, and `SUPPORT_EMAIL`.
- Configure an hourly cron calling `POST https://hightimestradings.com/api/cron/trial-reminders` with `Authorization: Bearer $CRON_SECRET`.

## 9. Initial Administrator Creation
- Set `ADMIN_EMAIL` in `.env` before registering the owner account, or register via `/register` with `ADMIN_EMAIL`.
- Sign in and immediately enrol TOTP two-factor authentication at `/settings?section=security` (mandatory before `/admin` access is granted).

## 10. Encrypted Backups, Restore Drill, Monitoring & Rollback
- **Backups:** Configure `/etc/htt/backup.env` (`age` public recipient + `rclone` remote) and schedule `infrastructure/backups/backup.sh` via cron/systemd timer.
- **Restore drill:** Run `infrastructure/backups/restore-drill.sh --execute` against a scratch DB (`htt_restore_*`, never `production`) to verify `pg_restore` and attachment archives.
- **Monitoring:** Poll `/api/health` (`{"status":"ok"}`) and run `node scripts/smoke-check.mjs` after every deploy.
- **Rollback:** `.github/workflows/deploy.yml` automatically rolls back application code to `PREVIOUS_SHA` on health/smoke failure; for DB schema rollbacks, restore from the pre-deploy `age`-encrypted `pg_dump` backup.
