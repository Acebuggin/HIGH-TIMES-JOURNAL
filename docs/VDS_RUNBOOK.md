# VDS deployment and verification runbook — Queue 22 (release freeze & private staging)

**Execution status: not executed on a live VDS.** This runbook was updated for Queue 22
release freeze and private staging preparation without VDS access, DNS authority, provider
credentials, or an approved deployment window. Do not present this document, its scripts,
or local syntax checks as live server deployment evidence.

This is the detailed execution procedure for private staging and production VDS
deployments. If `docs/OWNER_DEPLOYMENT_GUIDE.md` and this file disagree on a command
sequence, this runbook wins for an execution run.

## 1. Scope and non-goals

In scope:

- One Ubuntu 24.04 VDS running the Docker Compose stack (PostgreSQL 16, Next.js
  standalone, local private uploads or S3-compatible storage).
- An explicit, logged migration step before the new application container starts.
- An encrypted database + uploads backup, an off-server copy, and a restore drill into a
  scratch database.
- Read-only deployment smoke checks and a staging customer journey.
- A rollback and evidence record.

Owner-only and outside this runbook:

- Buying or rebuilding the VDS, changing DNS, issuing TLS certificates.
- Creating Stripe products/prices/webhooks, verifying Resend, creating an S3/R2 bucket.
- Deploying to production or restoring production data. Both require explicit owner
  authorization and the production environment approval in GitHub.
- Rotating `AUTH_SECRET` (this signs sessions and would invalidate every session).

Never do any of the following during a deployment:

- Run `npm run db:seed` or fixture billing on a public host.
- Run `docker compose down -v`; it deletes the database and uploads volumes.
- Point `DATABASE_URL` at a PostgreSQL port exposed to the internet.
- Restore a dump into the live `htt` database to "test" it.
- Set `RATE_LIMIT_DISABLED=1` in production.
- Copy the age private identity onto the VDS. The server needs only the public recipient.

## 2. Prepared artifacts

| Artifact | Purpose | State |
| --- | --- | --- |
| `infrastructure/docker/docker-compose.yml` | production db, one-off `migrate`, app | Prepared; `migrate` uses the `tools` profile |
| `infrastructure/staging/docker-compose.staging.yml` | private staging db, `migrate`, app | Prepared for private staging |
| `infrastructure/staging/.env.staging.example` | private staging environment template | Copy to `/srv/htt/app/.env` on staging (never commit) |
| `infrastructure/staging/nginx.staging.conf` | private staging TLS proxy & access gate | Prepared; replace staging domain and allowlist |
| `infrastructure/docker/Dockerfile` | runtime plus `migrate` stage | Prepared; migration stage built on host |
| `infrastructure/proxy/nginx.conf` | production TLS reverse proxy and rate limits | Prepared; domain must be replaced |
| `infrastructure/deployment/htt-web.service` | systemd fallback | Prepared; Docker Compose is the preferred path |
| `infrastructure/deployment/htt-backup.timer` | daily encrypted backup systemd timer | Schedules `infrastructure/backups/backup.sh` |
| `infrastructure/deployment/htt-trial-reminders.timer` | hourly trial-reminder systemd timer | Calls `/api/cron/trial-reminders` with `CRON_SECRET` |
| `.github/workflows/deploy.yml` | approved deploy with backup, migration, health, smoke, code rollback | Prepared; never executed |
| `infrastructure/backups/backup.sh` | encrypted DB + local uploads, checksums, manifest, off-server copy | Prepared; never run against a real target |
| `infrastructure/backups/restore-drill.sh` | restore into a scratch DB and verify migrations, counts, uploads | Prepared; never run against a real target |
| `scripts/vds-preflight.mjs` | local artifact/env check; no server access | Prepared; run locally |
| `scripts/smoke-check.mjs` | read-only public/auth-gate smoke checks | Prepared; exercised only against local dev |
| `docs/VDS_RUNBOOK.md` | this procedure and evidence template | Prepared |

The host used to prepare these files has no Docker, `age` or `rclone`, so the shell
scripts were syntax-checked and dry-run only. Their first real test must be on staging.

## 3. Required owner inputs

Collect these in the owner's password manager or the hosting provider's secret store.
Do not put values in Git, this runbook, a ticket or chat.

| Input | Used by | Notes |
| --- | --- | --- |
| VDS IP/hostname, SSH user/key, OS and disk/RAM | server access | Confirm what else runs on the host before touching nginx or ports |
| Domain + DNS control | nginx/TLS | `A`/`AAAA` records for the apex and `www` |
| `POSTGRES_PASSWORD` | Compose interpolation, `htt` schema-owner / `migrate` role | `openssl rand -hex 24`; hex keeps the password URL-safe |
| `POSTGRES_SYSTEM_PASSWORD` | `htt_system` narrow system runtime role (`DATABASE_SYSTEM_URL`) | `openssl rand -hex 24`; distinct from `POSTGRES_PASSWORD` |
| `POSTGRES_APP_PASSWORD` | `htt_runtime` RLS-enforced tenant role (`DATABASE_URL`) | `openssl rand -hex 24`; distinct from `POSTGRES_PASSWORD` |
| `AUTH_SECRET`, `FILE_SIGNING_SECRET` | app | ≥32 random bytes, distinct values |
| `APP_ORIGIN`, `APP_VERSION` | app | exact public `https://` origin; version tag |
| Stripe secret, webhook secret, monthly/annual price IDs | billing | test mode (`sk_test_...`) on staging first; never mix test and live |
| Resend API key, `EMAIL_FROM`, verified domain | email | `HIGH TIMES TRADINGS <no-reply@hightimestradings.com>`; without key, mail goes to local outbox |
| `S3_BUCKET` + S3/R2 keys, or decision to use local disk | uploads | `s3Config()` enables S3 automatically when `S3_BUCKET` is set (no `STORAGE_DRIVER` var) |
| `ADMIN_EMAIL` | initial owner account | Enrol TOTP 2FA immediately at `/settings?section=security` |
| age public recipient + private identity | backups | private identity stays offline; recipient goes in `/etc/htt/backup.env` |
| rclone remote/credentials | off-server backup | separate provider/account from the VDS |
| Backup retention and monitoring owner | operations | who checks the daily receipt and restores quarterly |
| Approval for a staging window, then production | change control | record the approver and time |

## 4. Phase 0 — local preflight

Run from a clean checkout of the exact commit/tag to deploy. Do not build from an
uncommitted tree.

```bash
git status --short
git fetch --all --tags
git rev-parse --verify <ref>^{commit}

npm ci
npm run typecheck
npm test
npm run build
npm run db:migrate
```

`npm run db:migrate` here uses the embedded PGlite engine. It proves the migration
sequence, not a server PostgreSQL deployment; the staging migration below is the real
check.

Run the artifact preflight:

```bash
node scripts/vds-preflight.mjs \
  --ref <ref> \
  --require-clean \
  --require-pushed \
  --env-file <path-to-production-env-file> \
  --production
```

This checks the compose/Dockerfile migration wiring, deploy workflow, backup scripts,
migration IDs, Git state and required env names/lengths. It prints only key names, never
values. It does not contact the VDS and does not deploy anything.

Run the read-only smoke check against local dev before trusting it:

```bash
SMOKE_BASE_URL=http://127.0.0.1:3100 npm run smoke
```

The smoke script only issues GETs, follows no redirects, never signs in and never writes.
It checks the minimal health body, homepage/build asset, pricing/trial copy, login,
status page, security headers, unauthenticated redirects and the export gate. A failure
here is a code/build problem, not a server problem.

## 5. Phase 1 — server baseline (owner)

Ubuntu 24.04 LTS assumed. Run as root only for the baseline steps.

```bash
adduser --system --group --home /srv/htt htt
apt update && apt upgrade -y
apt install -y docker.io docker-compose-v2 nginx certbot python3-certbot-nginx \
  ufw age rclone curl git
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
```

Do not expose 3000, 5432 or 6379. PostgreSQL and the app bind to loopback or the Docker
network only.

Layout:

```text
/srv/htt/
├── app/                 # this repository
├── .env                 # app secrets, chmod 600, owner htt
├── backups/             # encrypted local backup staging
└── uploads/             # only if not using the Docker named volume
```

If another service already uses nginx, ports 80/443 or Docker, stop and coordinate with
the owner before changing anything.

## 6. Phase 2 — configuration, without starting the app

```bash
cd /srv/htt/app
# For private staging:
cp infrastructure/staging/.env.staging.example .env
# For production:
# cp .env.example .env
chmod 600 .env
```

Fill `.env` with the owner-supplied values. Never commit `.env` to Git. At minimum:

```dotenv
NODE_ENV=production
POSTGRES_PASSWORD=<random-24-bytes-hex>
POSTGRES_SYSTEM_PASSWORD=<different-random-24-bytes-hex>
POSTGRES_APP_PASSWORD=<different-random-24-bytes-hex>
AUTH_SECRET=<32+ random bytes>
FILE_SIGNING_SECRET=<different 32+ random bytes>
APP_ORIGIN=https://<staging-or-prod-domain>
APP_VERSION=<release-version>
STRIPE_SECRET_KEY=<sk_test_... on staging; sk_live_... on prod>
STRIPE_WEBHOOK_SECRET=<matching whsec_...>
STRIPE_PRICE_MONTHLY=<price_...>
STRIPE_PRICE_ANNUAL=<price_...>
RESEND_API_KEY=<re_...>
EMAIL_FROM=HIGH TIMES TRADINGS <no-reply@hightimestradings.com>
CRON_SECRET=<24+ random bytes>
ADMIN_EMAIL=<owner-email>
```

To enable S3/R2 storage, set `S3_BUCKET` along with `S3_REGION`, `S3_ENDPOINT`,
`S3_ACCESS_KEY_ID`, and `S3_SECRET_ACCESS_KEY` (`s3Config()` enables S3 automatically
whenever `S3_BUCKET` is set; do **not** set `STORAGE_DRIVER=s3`). Leave `S3_BUCKET` unset
to use private local disk under `UPLOAD_DIR`. Keep `RATE_LIMIT_DISABLED` unset. Do not add
development seed credentials to a public host.

Create the backup environment file separately, owned by root and mode 600:

```bash
install -m 600 /dev/null /etc/htt/backup.env
```

```dotenv
BACKUP_DIR=/srv/htt/backups
BACKUP_AGE_RECIPIENT=age1...
BACKUP_REMOTE=<rclone-remote>:<bucket>/<path>
BACKUP_REQUIRE_OFFSITE=1
BACKUP_RETENTION_DAYS=30
```

Generate the age identity on a trusted offline machine, keep the private file in the
password manager/offline storage, and put only the public recipient on the VDS. For a
staging restore drill, use a temporary copy of the identity, then remove it.

### Three-role PostgreSQL 16 security architecture

1. **`htt` (Migration / Schema-Owner Role):** Owns all tables and RLS policies. Reserved
   exclusively for `migrate` (`docker compose ... --profile tools run --rm migrate` or
   `npm run db:migrate`). Never used by the running `app` container.
2. **`htt_system` (Narrow System Runtime Role via `DATABASE_SYSTEM_URL`):** Non-owner,
   least-privilege role used only for global/pre-auth/session/webhook/admin/cron lookups
   that cannot execute inside a single-tenant RLS context.
3. **`htt_runtime` (RLS-Enforced Tenant Role via `DATABASE_URL`):** Restricted role
   (`NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`, member of `htt_app`). All customer
   journal services run inside `withTenant(userId, ...)` enforcing PostgreSQL RLS.

## 7. Phase 3 — build and migrate on staging

Use one shell so the Compose environment is consistent:

```bash
cd /srv/htt/app
# Private staging:
export COMPOSE_FILE="$PWD/infrastructure/staging/docker-compose.staging.yml"
# Production:
# export COMPOSE_FILE="$PWD/infrastructure/docker/docker-compose.yml"
export COMPOSE_ENV_FILE="$PWD/.env"
compose() { docker compose --env-file "$COMPOSE_ENV_FILE" -f "$COMPOSE_FILE" "$@"; }
# Keep this shell for the rest of the run, or define compose() again in a new one.

git fetch --all --tags
git checkout --force <ref>
compose --profile tools build app migrate
compose up -d db
compose ps
```

`POSTGRES_PASSWORD` is required by Compose interpolation. The `--env-file` flag is
deliberate: the Compose file lives in `infrastructure/docker/`, so without it Compose
would look for a `.env` beside the compose file rather than the repository root.

### Backup before the migration

```bash
set -a
. /etc/htt/backup.env
set +a
infrastructure/backups/backup.sh
```

Record the printed timestamp, the dump and uploads filenames, the manifest, the
checksums and the off-server copy. Do not continue if the backup, checksum or off-server
copy fails. `BACKUP_DRY_RUN=1 infrastructure/backups/backup.sh` prints the plan without
reading data and is the only safe local test.

### Apply migrations explicitly

```bash
compose --profile tools run --rm migrate
```

Expected:

- `Engine: PostgreSQL`
- `Schema ready in … ms.`
- rows `0001_core` through `0008_restricted_runtime_role` (plus any subsequent role
  migration) on a fresh database.

On **first install**, set the passwords for `htt_runtime` and `htt_system` so the `app`
container can authenticate over `DATABASE_URL` and `DATABASE_SYSTEM_URL`:

```bash
compose exec -T db psql -U htt -d htt -c \
  "ALTER ROLE htt_runtime WITH PASSWORD '<POSTGRES_APP_PASSWORD>';"
compose exec -T db psql -U htt -d htt -c \
  "ALTER ROLE htt_system WITH PASSWORD '<POSTGRES_SYSTEM_PASSWORD>';"
```

Run `migrate` a second time; it must be a no-op and must not duplicate rows:

```bash
compose --profile tools run --rm migrate
compose exec -T db psql -U htt -d htt -c \
  'SELECT id, applied_at FROM htt_migrations ORDER BY id;'
```

Do not start the new app if the migration container fails. The old app can keep serving
while you investigate; migrations are additive. Capture the first error and the
migration output. If a statement partially applied, the runner records the migration
only after every statement succeeds, and all statements are written to be re-runnable;
still verify the schema before retrying.

The app also calls `ensureSchema()` lazily on first request. After the explicit
migration, that call should find every migration already recorded and do nothing. The
explicit step exists so a deploy does not depend on the first customer request to run
schema changes.

## 8. Phase 4 — start and verify health

```bash
compose up -d
compose ps
compose logs --tail=100 app
curl -fsS http://127.0.0.1:3100/api/health
```

Expected health body, exactly the minimal readiness probe:

```json
{"status":"ok","timestamp":"2026-12-02T12:00:00.000Z"}
```

It must not expose version, database driver, latency, uptime or raw errors. A `503` or
`status: degraded` means the database readiness query failed; do not point DNS at the
app.

## 9. Phase 5 — nginx, TLS and public origin

Owner step. Replace `<domain>` with the real domain before enabling the site.

```bash
# Private staging:
cp infrastructure/staging/nginx.staging.conf /etc/nginx/sites-available/htt
# Production:
# cp infrastructure/proxy/nginx.conf /etc/nginx/sites-available/htt
# Edit server_name, certificate paths, and (for staging) IP allowlist / basic auth
ln -s /etc/nginx/sites-available/htt /etc/nginx/sites-enabled/htt
nginx -t && systemctl reload nginx
certbot --nginx -d <domain>
```

Keep HSTS disabled until every subdomain is HTTPS. Verify from a machine outside the
VDS, not only with `curl` on the host:

```bash
curl -fsSI https://<domain>/
curl -fsS  https://<domain>/api/health
```

Check the certificate chain, redirect from HTTP, and the security headers.

## 10. Phase 6 — verification

### Read-only smoke check

Against the public origin:

```bash
SMOKE_BASE_URL=https://<staging-domain> \
SMOKE_EXPECT_VERSION=<release-version> \
node scripts/smoke-check.mjs
```

Or from inside the runtime image (app origin only; it does not test nginx/TLS):

```bash
compose exec -T app node scripts/smoke-check.mjs
```

The script checks, using GET only:

- `/api/health` is 200, `status=ok`, minimal body, `no-store`;
- `/` is 200 with the product title and a compiled `/_next/static/...` asset;
- the compiled asset is 200;
- `/pricing` contains `$5`, `$35` and the 14-day trial copy;
- `/login` is 200; `/status` is 200 and shows the database component;
- security headers are present and `x-powered-by` is absent;
- `/dashboard` and `/admin` redirect to `/login` without a session;
- `/api/export` returns 401 without a session and is not cacheable.

It never writes, signs in or creates an account, so it is safe on production.

### Staging customer journey (owner-approved test data only)

Run this on staging, never with real customer data:

1. Register a test account, verify the email (Resend or the staging outbox), sign in.
2. Create an account and a trade; create a second account/trade to confirm isolation.
3. Upload a screenshot, open the private viewer, edit a caption and reorder two
   screenshots within a trade; reload and confirm both persisted.
4. Open the calendar, Performance Lab, export CSV and JSON, and download an attachment
   through its signed URL.
5. With test Stripe keys, complete checkout and confirm the webhook activates access;
   cancel and confirm access remains until period end, then read-only after expiry.
6. Sign in as the owner: password → TOTP → admin console; confirm the support inbox and
   customer suspension work. Do not read customer trade content.
7. Confirm the read-only account cannot mutate trades, captions or reorder screenshots.

Record each outcome in the evidence table. A login redirect alone is not a sign-in test.

### Load probe (optional, staging only)

```bash
BASE_URL=https://<staging-domain> REQUESTS=200 CONCURRENCY=10 npm run load
```

This is a read-only regression probe, not a capacity claim.

## 11. Phase 7 — backup and restore drill

### Daily backup & trial-reminder timers

Install and enable the systemd timers from `infrastructure/deployment/`:

```bash
cp infrastructure/deployment/htt-backup.* /etc/systemd/system/
cp infrastructure/deployment/htt-trial-reminders.* /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now htt-backup.timer htt-trial-reminders.timer
systemctl list-timers --all | grep htt-
```

`htt-backup.timer` runs `/srv/htt/app/infrastructure/backups/backup.sh` daily using
`/etc/htt/backup.env`. `htt-trial-reminders.timer` calls
`POST https://<domain>/api/cron/trial-reminders` hourly with `Authorization: Bearer $CRON_SECRET`.

The script:

- dumps PostgreSQL in custom format;
- archives `/app/.data/uploads` when local storage is in use (S3 storage is reported as
  not included and must be backed up by bucket versioning/replication separately);
- encrypts each artifact with `age`;
- writes SHA-256 sidecars and a manifest containing the commit and migration IDs;
- copies the encrypted set to `BACKUP_REMOTE` with `rclone`, then verifies it is
  listable;
- prunes only old local backup sets, not the off-server copy.

Check the log and the off-server listing after the first run. A local dump without the
off-server copy is not a production backup.

### Restore drill (staging only)

The drill refuses to run on `RESTORE_TARGET=production` and does nothing without
`--execute`. It creates `htt_restore_<stamp>` in the staging PostgreSQL service, restores
there, checks migrations/table counts/uploads, and drops the scratch database.

```bash
export COMPOSE_FILE="$PWD/infrastructure/docker/docker-compose.yml"
export COMPOSE_ENV_FILE="$PWD/.env"
export RESTORE_TARGET=staging
export AGE_IDENTITY=/root/htt-age-identity.txt   # temporary copy; remove afterwards

infrastructure/backups/restore-drill.sh \
  --backup /srv/htt/backups/htt-db-<stamp>.dump.age \
  --execute
```

Or print the plan first:

```bash
infrastructure/backups/restore-drill.sh \
  --backup /srv/htt/backups/htt-db-<stamp>.dump.age \
  --dry-run
```

The drill verifies:

- the backup's SHA-256 sidecar;
- the migration list is present (or is an older prefix; it warns and tells you to migrate
  before accepting a pre-migration backup);
- the core tables restore and their row counts are readable;
- the uploads archive contains no absolute or `..` paths and has at least as many files
  as `trade_images` rows (a warning, not an automatic pass, if fewer).

If the drill fails, the backup is not accepted. Keep the scratch database with `--keep`
only while investigating, then drop it. Never point the restore script at production.

### Production restore is separate

This script is a drill, not an incident tool. A production restore requires the owner's
explicit approval, a fresh incident backup, a new database or a documented maintenance
window, and a second operator. Do not overwrite the live database because an application
health check failed.

## 12. Phase 8 — production cutover and rollback

Only after staging passes and the owner approves:

1. Confirm the production `.env`, DNS, certificate, Stripe live keys and Resend domain.
2. Run the same backup and migration sequence on production.
3. Start the app and run the internal health check.
4. Run the public smoke check and a short owner-approved production journey.
5. Keep the previous application SHA and the pre-migration backup receipt.

The manual GitHub workflow is prepared to take an encrypted backup, build the app and
migration images, run `migrate`, start the app, wait for health, run the smoke check and
roll the application code back to the previous SHA on failure. It has never run; do not
rely on it until it has passed on staging. The workflow does **not** auto-restore the
database.

Code rollback:

```bash
cd /srv/htt/app
git checkout --force <previous-sha>
compose --profile tools build app
compose up -d app
compose logs --tail=80 app
curl -fsS http://127.0.0.1:3100/api/health
```

Migrations are additive, so the previous app normally tolerates the newer schema. If it
does not, stop and escalate; do not restore over live data without the production
restore procedure above.

Abort the deploy if any of these occurs:

- migration container exits non-zero or the schema check is ambiguous;
- `/api/health` is not 200 after 2 minutes;
- smoke check fails on the public origin;
- unauthenticated `/api/export` returns anything other than 401;
- a cross-tenant or private-attachment check fails;
- the pre-deploy backup, checksum or off-server copy fails;
- nginx reports a certificate or configuration error.

## 13. Evidence record

Copy this table into the change ticket and fill it during the run. A checked box without
a command/output reference is not evidence.

| Field | Value |
| --- | --- |
| Date/time (UTC) | |
| Operator / approver | |
| Target | staging / production |
| Git SHA/tag | |
| `node scripts/vds-preflight.mjs` result | |
| `npm run typecheck` | |
| `npm test` | |
| `npm run build` | |
| Migration container output | |
| `htt_migrations` rows (expected 0001–0008+) | |
| `htt_runtime` & `htt_system` roles verified | |
| Pre-migration backup stamp + manifest | |
| Backup SHA-256 checks | |
| Off-server copy verified | |
| Restore drill scratch DB + result | |
| Restored table counts | |
| Attachments archive count vs `trade_images` | |
| `/api/health` body | |
| Smoke check result | |
| Public TLS/headers check | |
| Staging customer journey result | |
| Rollback SHA prepared | |
| Open issues / follow-ups | |

## 14. Known blockers and handoff

Private staging and production cutover remain blocked until the owner supplies:

1. VDS host, SSH access, and a confirmed maintenance window.
2. Domain/DNS authority and TLS issuance approval.
3. Server-only secrets and provider credentials (`POSTGRES_PASSWORD`, `POSTGRES_SYSTEM_PASSWORD`,
   `POSTGRES_APP_PASSWORD`, `AUTH_SECRET`, `FILE_SIGNING_SECRET`, `CRON_SECRET`, Stripe test/live
   keys, Resend API key, `S3_BUCKET` + keys or local-disk decision, `ADMIN_EMAIL`) — never committed to Git.
4. An `age` public recipient + offline private identity, and an off-server `rclone` target.
5. Explicit authorization to deploy to private staging first, and later to production.

The scripts have been syntax-checked and dry-run locally, but the preparation host has
no Docker, `age` or `rclone`. The first real execution must be staging. The local
`npm run db:migrate` and the 147 unit/integration and 28 browser acceptance tests cover
the application code; they do not prove the VDS, Docker image, nginx, TLS, backup target
or restore path.

The next action is a staging window with the owner. Do not start with production.
