# Deployment runbook

Nothing in this document has been executed against a real server. Treat it as a checked
plan, not as evidence of a deployment. The detailed queue-07 execution procedure,
backup/restore drill, smoke checks and evidence template are in
[`docs/VDS_RUNBOOK.md`](VDS_RUNBOOK.md).

## 0. Before you start

Collect, in a password manager — never in Git:

- VDS IP, SSH user, OS and RAM/CPU/disk.
- Domain and DNS control.
- `POSTGRES_PASSWORD` for the Compose database (`openssl rand -hex 32`; hex avoids URL-encoding problems in `DATABASE_URL`).
- `AUTH_SECRET` and `FILE_SIGNING_SECRET` (`openssl rand -base64 48`), distinct values.
- Stripe live secret key, monthly price ID, annual price ID, webhook secret.
- Resend API key and a verified sending domain.
- S3/R2 bucket, endpoint, region, access key, secret (or decide to use local disk).
- A backup target outside the VDS (S3 bucket or another host), an rclone remote and an
  age recipient; keep the age private identity offline.

Confirm what else runs on the server before touching nginx or ports.

## 1. Server baseline (Ubuntu 24.04 LTS assumed)

```bash
# as root, once
adduser --system --group --home /srv/htt htt
apt update && apt upgrade -y
apt install -y docker.io docker-compose-v2 nginx certbot python3-certbot-nginx ufw age rclone curl git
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

`docker-compose.yml` runs PostgreSQL 16 with a named volume. The image creates the
`htt` role and `htt` database from `POSTGRES_PASSWORD` and `POSTGRES_DB` on first start:

```bash
docker compose -f infrastructure/docker/docker-compose.yml --env-file .env up -d db
docker compose -f infrastructure/docker/docker-compose.yml --env-file .env \
  exec db psql -U htt -d htt -c 'SELECT current_user, current_database();'
```

The app currently connects as the `htt` owner. Application `user_id` scoping is enforced
and tested; row-level security is **not** a second enforced layer in this topology.
Splitting the app to a non-owner `htt_app` role with `NOSUPERUSER NOBYPASSRLS` and
granting only table/sequence privileges is a pre-public-launch hardening item. Do not
claim RLS enforcement until that split is deployed and tested.

## 4. Build and start

```bash
cd /srv/htt/app
cp .env.example .env && chmod 600 .env    # fill in POSTGRES_PASSWORD and the app secrets
export COMPOSE_FILE="$PWD/infrastructure/docker/docker-compose.yml"
export COMPOSE_ENV_FILE="$PWD/.env"
docker compose --env-file "$COMPOSE_ENV_FILE" -f "$COMPOSE_FILE" \
  --profile tools build app migrate
docker compose --env-file "$COMPOSE_ENV_FILE" -f "$COMPOSE_FILE" \
  --profile tools run --rm migrate
docker compose --env-file "$COMPOSE_ENV_FILE" -f "$COMPOSE_FILE" up -d
curl -fsS http://127.0.0.1:3100/api/health
```

The explicit `migrate` container applies the checked-in migrations and exits; the app
then finds them already recorded. The health endpoint returns only
`{"status":"ok","timestamp":"..."}` (or a 503 with `status: degraded`). It deliberately
does not expose version, latency, uptime or database details. A 200 is required before
nginx is pointed at the app.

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

Docker Compose keeps private local uploads in the `uploads` named volume mounted at
`/app/.data/uploads`; the systemd fallback uses `/srv/htt/uploads`. Alternatively set the
`S3_*` variables for an S3-compatible bucket with no public access. Back up whichever
you choose — database rows reference the object keys. The backup script includes the
local volume when local storage is active and reports when S3 storage needs its own
versioned bucket backup.

## 9. Backups

`infrastructure/backups/backup.sh` dumps PostgreSQL in custom format, archives the local
uploads volume when local storage is in use, encrypts both with `age`, writes SHA-256
sidecars and a manifest, copies the set to `BACKUP_REMOTE` with `rclone`, verifies the
remote listing and prunes old local sets. It refuses to run in production without an
age recipient and an off-server remote.

```bash
# /etc/htt/backup.env is root-owned, mode 600, and sets BACKUP_AGE_RECIPIENT and BACKUP_REMOTE
set -a; . /etc/htt/backup.env; set +a
/srv/htt/app/infrastructure/backups/backup.sh
```

```cron
15 3 * * * set -a; . /etc/htt/backup.env; set +a; /srv/htt/app/infrastructure/backups/backup.sh >> /var/log/htt-backup.log 2>&1
```

**Test a restore quarterly**, including the attachment archive, into a scratch database
with `infrastructure/backups/restore-drill.sh`. The script refuses
`RESTORE_TARGET=production`, does nothing without `--execute`, verifies checksums,
restores into `htt_restore_<stamp>`, compares migrations and table counts, checks the
uploads archive, and drops the scratch database. See `docs/VDS_RUNBOOK.md` for the exact
commands. A backup that has never been restored is not a backup.

## 10. Release and rollback

- Deploy only through the `deploy.yml` workflow after it passes on staging. It takes an
  encrypted pre-deploy backup, builds the app and migrate images, applies migrations,
  waits for health, runs the read-only smoke check and rolls the application code back to
  the previous SHA on failure. It does not automatically restore the database.
- Take an encrypted database + uploads backup immediately before every migration, and
  verify the off-server copy and restore drill.
- Rollback = previous application SHA (or image tag) + rebuild + `docker compose up -d`
  + restore the pre-migration dump only if the migration was destructive. Migrations in
  this project are additive; the workflow rolls back code but never the database.
- Never edit the database by hand in production without recording the statement in the
  audit trail.

## 11. What is intentionally not automated

DNS changes, certificate issuance for new domains, Stripe product creation and any
action on unrelated services on the VDS. Those need the owner.
