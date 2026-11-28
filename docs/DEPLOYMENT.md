# Deployment runbook

Nothing in this document has been executed against a real server. Treat it as a checked
plan, not as evidence of a deployment.

## 0. Before you start

Collect, in a password manager — never in Git:

- VDS IP, SSH user, OS and RAM/CPU/disk.
- Domain and DNS control.
- `AUTH_SECRET` and `FILE_SIGNING_SECRET` (`openssl rand -base64 48`).
- Stripe live secret key, monthly price ID, annual price ID, webhook secret.
- Resend API key and a verified sending domain.
- S3/R2 bucket, endpoint, region, access key, secret (or decide to use local disk).
- A backup target outside the VDS (S3 bucket or another host) and an encryption key.

Confirm what else runs on the server before touching nginx or ports.

## 1. Server baseline (Ubuntu 24.04 LTS assumed)

```bash
# as root, once
adduser --system --group --home /srv/htt htt
apt update && apt upgrade -y
apt install -y docker.io docker-compose-v2 nginx certbot python3-certbot-nginx ufw
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
```

Do not expose 3000, 5432 or 6379. PostgreSQL and the app bind to loopback or the Docker
network only.

## 2. Layout on the server

```
/srv/htt/
├── app/                 # docker compose project (this repo's infrastructure/)
├── .env                 # secrets, chmod 600, owned by htt
├── backups/             # local staging for dumps before off-server copy
└── uploads/             # only if using local disk storage
```

## 3. Database

`docker-compose.yml` runs PostgreSQL 16 with a named volume. Create the role and
database once:

```bash
docker compose exec db psql -U postgres -c "CREATE ROLE htt LOGIN PASSWORD '...';"
docker compose exec db psql -U postgres -c "CREATE DATABASE htt OWNER htt;"
docker compose exec db psql -U postgres -c "ALTER DATABASE htt SET timezone TO 'UTC';"
```

For row-level security to be enforced, the app must connect as a non-owner role. Create
`htt_app` with `NOSUPERUSER NOBYPASSRLS`, grant table and sequence privileges, and point
`DATABASE_URL` at it. (Locally the embedded database runs as owner, so RLS is a second
layer there; application scoping is the primary control.)

## 4. Build and start

```bash
cd /srv/htt/app
cp .env.example .env && chmod 600 .env    # then fill it in
docker compose build
docker compose run --rm app node scripts/migrate.js   # or: npm run db:migrate on the host
docker compose up -d
curl -fsS http://127.0.0.1:3100/api/health
```

`/api/health` returns database connectivity, latency, uptime, version and memory. A 200
is required before nginx is pointed at the app.

## 5. nginx and TLS

```bash
cp infrastructure/proxy/nginx.conf /etc/nginx/sites-available/htt
ln -s /etc/nginx/sites-available/htt /etc/nginx/sites-enabled/htt
nginx -t && systemctl reload nginx
certbot --nginx -d hightimestradings.com -d www.hightimestradings.com
```

Replace the domain in the config first. Certbot installs the renewal timer. Keep HSTS
disabled until every subdomain is HTTPS.

## 6. Stripe

1. Create the product with two recurring prices: **$5 / month** and **$35 / year**.
2. Put the price IDs in `STRIPE_PRICE_MONTHLY` and `STRIPE_PRICE_ANNUAL`.
3. Add the webhook endpoint `https://<domain>/api/billing/webhook` with events:
   `checkout.session.completed`, `customer.subscription.created|updated|deleted`,
   `invoice.paid`, `invoice.payment_failed`, `charge.refunded`.
4. Put the signing secret in `STRIPE_WEBHOOK_SECRET`.
5. Test with Stripe test keys and a test clock before switching to live keys.
6. Fixture billing is disabled automatically in production; use Stripe test keys for staging.

Verify: checkout → webhook receipt in `/admin/ops` → subscription active → portal →
cancel → access remains until period end → read-only afterwards.

## 7. Email

Set `RESEND_API_KEY`, `EMAIL_FROM` and `APP_ORIGIN` (the exact public origin), then
verify the sending domain in Resend. Without a key, mail is appended to
`.data/outbox/emails.log`, which is fine locally and unacceptable in production.

### Trial reminders

Every new account gets a 14-day trial with no card. The reminder is sent in the final
24 hours. Schedule the endpoint hourly and set `CRON_SECRET` to a random value:

```cron
0 * * * * curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/cron/trial-reminders
```

The endpoint is idempotent: the reminder timestamp is written only after delivery, so
retries never email the same customer twice.

## 8. Attachments

Either keep private local disk at `/srv/htt/uploads` mounted into the container, or set
the `S3_*` variables for an S3-compatible bucket with no public access. Back up whichever
you choose — database rows reference the object keys.

## 9. Backups

`infrastructure/backups/backup.sh` dumps PostgreSQL, archives uploads, encrypts the
result and prunes old copies. Schedule it:

```cron
15 3 * * * /srv/htt/app/infrastructure/backups/backup.sh >> /var/log/htt-backup.log 2>&1
```

Then copy off-server (`restic`, `rclone`, or object storage lifecycle). **Test a restore
quarterly**, including the attachment archive, into a scratch database:

```bash
gunzip -c htt-db-YYYYMMDD.sql.gz | docker compose exec -T db psql -U postgres -d htt_restore
tar -tzf htt-uploads-YYYYMMDD.tar.gz | head
```

A backup that has never been restored is not a backup.

## 10. Release and rollback

- Deploy only through the `deploy.yml` workflow, which builds, runs migrations against a
  pre-migration dump and waits for the health check.
- Take a database dump immediately before every migration.
- Rollback = previous image tag + `docker compose up -d` + restore the pre-migration dump
  only if the migration was destructive. Migrations in this project are additive.
- Never edit the database by hand in production without recording the statement in the
  audit trail.

## 11. What is intentionally not automated

DNS changes, certificate issuance for new domains, Stripe product creation and any
action on unrelated services on the VDS. Those need the owner.
