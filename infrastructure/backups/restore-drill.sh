#!/usr/bin/env bash
#
# Restore drill for a backup produced by backup.sh.
#
# This is NOT a production restore tool. It creates a scratch database on the
# configured PostgreSQL service, restores the encrypted dump into it, checks the
# migration list and important table counts, checks the uploads archive, and then
# drops the scratch database.
#
# It refuses to run without RESTORE_TARGET=local|staging, refuses a production
# target, and does nothing unless --execute is supplied. A dry-run is the default.
#
# Example:
#   RESTORE_TARGET=staging \
#   AGE_IDENTITY=/root/htt-age-identity.txt \
#   infrastructure/backups/restore-drill.sh \
#     --backup /srv/htt/backups/htt-db-20261202T031500Z.dump.age \
#     --execute
#
# Optional:
#   --uploads <file>    uploads .age file (inferred from the database filename)
#   --scratch-db <name> scratch database name (default htt_restore_<stamp>)
#   --skip-uploads      use when attachments live in S3 and are verified separately
#   --keep              keep the scratch database for inspection
#   --recreate          drop an existing scratch database before restoring
#   --dry-run           print the plan; never decrypt, create or restore
#   COMPOSE_FILE, COMPOSE_ENV_FILE, POSTGRES_USER

set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
COMPOSE_FILE="${COMPOSE_FILE:-$ROOT/infrastructure/docker/docker-compose.yml}"
ENV_FILE="${COMPOSE_ENV_FILE:-$ROOT/.env}"
PGUSER="${POSTGRES_USER:-htt}"

DB_BACKUP=""
UPLOADS_BACKUP=""
IDENTITY="${AGE_IDENTITY:-}"
SCRATCH_DB="${RESTORE_DB:-}"
TARGET="${RESTORE_TARGET:-}"
EXECUTE=0
KEEP=0
SKIP_UPLOADS=0
RECREATE=0
DRY_RUN=0
CREATED=0
TMP=""

usage() {
  sed -n '2,29p' "$0" | sed 's/^# \{0,1\}//'
}

log() {
  printf '[restore-drill] %s\n' "$*"
}

warn() {
  printf '[restore-drill] WARNING: %s\n' "$*" >&2
}

die() {
  printf '[restore-drill] ERROR: %s\n' "$*" >&2
  exit 1
}

compose() {
  if [ -f "$ENV_FILE" ]; then
    docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" "$@"
  else
    docker compose -f "$COMPOSE_FILE" "$@"
  fi
}

cleanup() {
  if [ -n "$TMP" ]; then
    rm -rf -- "$TMP"
  fi
  if [ "$CREATED" = "1" ] && [ "$KEEP" = "0" ]; then
    compose exec -T db dropdb -U "$PGUSER" --if-exists "$SCRATCH_DB" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

while [ "$#" -gt 0 ]; do
  case "$1" in
    --backup)
      DB_BACKUP="${2:-}"
      shift 2
      ;;
    --uploads)
      UPLOADS_BACKUP="${2:-}"
      shift 2
      ;;
    --identity)
      IDENTITY="${2:-}"
      shift 2
      ;;
    --scratch-db)
      SCRATCH_DB="${2:-}"
      shift 2
      ;;
    --skip-uploads)
      SKIP_UPLOADS=1
      shift
      ;;
    --keep)
      KEEP=1
      shift
      ;;
    --recreate)
      RECREATE=1
      shift
      ;;
    --execute)
      EXECUTE=1
      shift
      ;;
    --dry-run)
      DRY_RUN=1
      shift
      ;;
    -h | --help)
      usage
      exit 0
      ;;
    *)
      die "unknown argument: $1 (use --help)"
      ;;
  esac
done

[ -n "$DB_BACKUP" ] || die "--backup is required"
[ -f "$COMPOSE_FILE" ] || die "compose file not found: $COMPOSE_FILE"

BASE_NAME="$(basename "$DB_BACKUP")"
if [[ "$BASE_NAME" =~ ^htt-db-(.+)\.dump\.age$ ]]; then
  STAMP="${BASH_REMATCH[1]}"
else
  die "backup filename must look like htt-db-<stamp>.dump.age"
fi

if [ -z "$SCRATCH_DB" ]; then
  SCRATCH_DB="htt_restore_$(printf '%s' "$STAMP" | tr '[:upper:]' '[:lower:]' | tr -c 'a-z0-9_' '_')"
fi
SCRATCH_DB="${SCRATCH_DB:0:63}"
[[ "$SCRATCH_DB" =~ ^htt_restore_[a-z0-9_]+$ ]] ||
  die "scratch database must match ^htt_restore_[a-z0-9_]+$ (got '$SCRATCH_DB')"
case "$SCRATCH_DB" in
  htt | postgres | template0 | template1) die "refusing to use a system database name" ;;
esac

BACKUP_ROOT="$(dirname "$DB_BACKUP")"
if [ -d "$BACKUP_ROOT" ]; then
  BACKUP_ROOT="$(cd "$BACKUP_ROOT" && pwd)"
fi
if [ -z "$UPLOADS_BACKUP" ] && [ "$SKIP_UPLOADS" = "0" ]; then
  UPLOADS_BACKUP="$BACKUP_ROOT/htt-uploads-$STAMP.tar.gz.age"
fi

log "backup: $DB_BACKUP"
log "scratch database: $SCRATCH_DB"
log "target: ${TARGET:-<not set>}"
log "uploads: $([ "$SKIP_UPLOADS" = "1" ] && printf 'skipped' || printf '%s' "$UPLOADS_BACKUP")"

if [ "$DRY_RUN" = "1" ]; then
  log "DRY RUN — no checksum, decrypt, createdb, pg_restore or dropdb will run."
  log "would verify $(basename "$DB_BACKUP").sha256"
  if [ "$SKIP_UPLOADS" = "0" ]; then
    log "would verify $(basename "$UPLOADS_BACKUP").sha256"
  fi
  log "would decrypt with the age identity, create $SCRATCH_DB, restore, verify and drop it."
  exit 0
fi

if [ "$EXECUTE" != "1" ]; then
  log "plan only — no changes made. Re-run with --execute after reviewing the plan."
  exit 0
fi

case "$TARGET" in
  local | staging) ;;
  production) die "refusing to run a restore drill with RESTORE_TARGET=production" ;;
  *) die "set RESTORE_TARGET=local or RESTORE_TARGET=staging" ;;
esac

[ -n "$IDENTITY" ] || die "set AGE_IDENTITY or pass --identity"
[ -r "$IDENTITY" ] || die "age identity is not readable"
[ -r "$DB_BACKUP" ] || die "database backup is not readable"
[ -r "$DB_BACKUP.sha256" ] || die "missing checksum sidecar: $DB_BACKUP.sha256"
if [ "$SKIP_UPLOADS" = "0" ]; then
  [ -r "$UPLOADS_BACKUP" ] || die "uploads backup is not readable: $UPLOADS_BACKUP"
  [ -r "$UPLOADS_BACKUP.sha256" ] || die "missing checksum sidecar: $UPLOADS_BACKUP.sha256"
fi

command -v docker >/dev/null 2>&1 || die "docker is not installed"
command -v age >/dev/null 2>&1 || die "age is not installed"
command -v sha256sum >/dev/null 2>&1 || die "sha256sum is not available"

verify_sidecar() {
  local file="$1"
  local directory
  directory="$(dirname "$file")"
  (cd "$directory" && sha256sum -c "$(basename "$file").sha256") >/dev/null ||
    die "checksum verification failed for $(basename "$file")"
  log "checksum ok: $(basename "$file")"
}

verify_sidecar "$DB_BACKUP"
if [ "$SKIP_UPLOADS" = "0" ]; then
  verify_sidecar "$UPLOADS_BACKUP"
fi

running="$(compose ps --status running --services 2>/dev/null || true)"
if ! printf '%s\n' "$running" | grep -qx 'db'; then
  die "the db service is not running; start it before the drill"
fi

exists="$(compose exec -T db psql -U "$PGUSER" -d postgres -Atc \
  "SELECT 1 FROM pg_database WHERE datname = '$SCRATCH_DB'" | tr -d '\r')"
if [ "$exists" = "1" ]; then
  if [ "$RECREATE" != "1" ]; then
    die "scratch database $SCRATCH_DB already exists; use --recreate or another name"
  fi
  log "dropping existing scratch database $SCRATCH_DB"
  compose exec -T db dropdb -U "$PGUSER" --if-exists "$SCRATCH_DB"
fi

TMP="$(mktemp -d)"
chmod 700 "$TMP"

log "creating scratch database"
compose exec -T db createdb -U "$PGUSER" "$SCRATCH_DB"
CREATED=1

log "decrypting database dump"
age --decrypt --identity "$IDENTITY" --output "$TMP/db.dump" "$DB_BACKUP"

log "restoring database dump"
compose exec -T db pg_restore \
  -U "$PGUSER" \
  -d "$SCRATCH_DB" \
  --no-owner \
  --no-privileges <"$TMP/db.dump"

q() {
  compose exec -T db psql -U "$PGUSER" -d "$SCRATCH_DB" -Atc "$1" | tr -d '\r'
}

EXPECTED_MIGRATIONS="$(grep -o "id: '[^']*'" "$ROOT/packages/db/src/migrations.ts" |
  sed "s/id: '//;s/'$//" | paste -sd, -)"
ACTUAL_MIGRATIONS="$(q "SELECT string_agg(id, ',' ORDER BY id) FROM htt_migrations")"

if [ "$ACTUAL_MIGRATIONS" = "$EXPECTED_MIGRATIONS" ]; then
  log "migrations: all $ACTUAL_MIGRATIONS present"
elif [ -n "$ACTUAL_MIGRATIONS" ] && [[ "$EXPECTED_MIGRATIONS" == "$ACTUAL_MIGRATIONS,"* ]]; then
  warn "backup is older than this checkout; missing migrations: ${EXPECTED_MIGRATIONS#"$ACTUAL_MIGRATIONS,"}"
  warn "this is expected for a pre-migration backup; run the migration before accepting it"
else
  die "migration mismatch: expected [$EXPECTED_MIGRATIONS], restored [$ACTUAL_MIGRATIONS]"
fi

TABLES=(
  users
  sessions
  subscriptions
  trading_accounts
  trades
  trade_images
  reviews
  notebook_entries
  import_batches
  import_mapping_templates
  support_messages
  audit_logs
  security_events
)
for table in "${TABLES[@]}"; do
  present="$(q "SELECT to_regclass('public.$table') IS NOT NULL")"
  if [ "$present" != "t" ]; then
    warn "table $table is absent (older backup)"
    continue
  fi
  count="$(q "SELECT count(*) FROM $table")"
  log "table $table: $count rows"
done

if [ "$SKIP_UPLOADS" = "0" ]; then
  log "decrypting uploads archive"
  age --decrypt --identity "$IDENTITY" --output "$TMP/uploads.tar.gz" "$UPLOADS_BACKUP"
  if tar -tzf "$TMP/uploads.tar.gz" | grep -Eq '(^/|(^|/)\.\.(/|$))'; then
    die "uploads archive contains an absolute path or '..'"
  fi
  files="$(tar -tzf "$TMP/uploads.tar.gz" | awk '!/\/$/' | wc -l | tr -d ' ')"
  image_rows="$(q "SELECT count(*) FROM trade_images")"
  log "attachments: $files files; trade_images rows: $image_rows"
  if [ "$files" -lt "$image_rows" ]; then
    warn "fewer attachment files than trade_images rows; inspect before accepting"
  fi
else
  warn "uploads archive was skipped; verify S3 bucket versioning/backup separately"
fi

if [ "$KEEP" = "1" ]; then
  log "keeping scratch database $SCRATCH_DB for inspection"
  log "drop it manually with: docker compose -f $COMPOSE_FILE exec -T db dropdb -U $PGUSER --if-exists $SCRATCH_DB"
fi

log "RESTORE DRILL PASSED — scratch database restored and checks completed"
