#!/usr/bin/env bash
#
# Encrypted, off-server backup for the single-VDS Docker deployment.
#
# - Dumps the PostgreSQL database in custom format.
# - Archives the private local uploads volume unless S3 storage is configured.
# - Encrypts every artifact with age to an offline private key.
# - Writes SHA-256 sidecars and a small manifest.
# - Copies the encrypted set to an rclone remote and verifies it is listable.
# - Deletes only old local backup sets; off-server retention belongs to the
#   remote's lifecycle policy.
#
# Required for a production run:
#   BACKUP_AGE_RECIPIENT=age1...       public recipient; private key stays offline
#   BACKUP_REMOTE=rclone-remote:path   off-server target
#
# Optional:
#   BACKUP_DIR=/srv/htt/backups
#   BACKUP_REQUIRE_OFFSITE=1           default 1; refuses to run without a remote
#   BACKUP_RETENTION_DAYS=30
#   BACKUP_DRY_RUN=1                   print the plan, read and write nothing
#   COMPOSE_FILE=/srv/htt/app/infrastructure/docker/docker-compose.yml
#   COMPOSE_ENV_FILE=/srv/htt/app/.env
#
# Never run this with the age private key on the VDS. The server only needs the
# public recipient; restore drills decrypt on a separate trusted machine or use
# a temporary copy of the identity that is removed afterwards.

set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
COMPOSE_FILE="${COMPOSE_FILE:-$ROOT/infrastructure/docker/docker-compose.yml}"
ENV_FILE="${COMPOSE_ENV_FILE:-$ROOT/.env}"
BACKUP_DIR="${BACKUP_DIR:-/srv/htt/backups}"
AGE_RECIPIENT="${BACKUP_AGE_RECIPIENT:-}"
REMOTE="${BACKUP_REMOTE:-}"
REQUIRE_OFFSITE="${BACKUP_REQUIRE_OFFSITE:-1}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
DRY_RUN="${BACKUP_DRY_RUN:-0}"
PGUSER="${POSTGRES_USER:-htt}"
PGDATABASE="${POSTGRES_DB:-htt}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"

DB_PLAIN="$BACKUP_DIR/htt-db-$STAMP.dump"
UPLOADS_PLAIN="$BACKUP_DIR/htt-uploads-$STAMP.tar.gz"
DB_ENC="$DB_PLAIN.age"
UPLOADS_ENC="$UPLOADS_PLAIN.age"
MANIFEST="$BACKUP_DIR/htt-backup-$STAMP.manifest"

log() {
  printf '[backup] %s\n' "$*"
}

warn() {
  printf '[backup] WARNING: %s\n' "$*" >&2
}

die() {
  printf '[backup] ERROR: %s\n' "$*" >&2
  exit 1
}

compose() {
  if [ -f "$ENV_FILE" ]; then
    docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" "$@"
  else
    docker compose -f "$COMPOSE_FILE" "$@"
  fi
}

cleanup_plaintext() {
  rm -f -- "$DB_PLAIN"
  if [ -n "$UPLOADS_PLAIN" ]; then
    rm -f -- "$UPLOADS_PLAIN"
  fi
}
trap cleanup_plaintext EXIT

[ -f "$COMPOSE_FILE" ] || die "compose file not found: $COMPOSE_FILE"

if [ "$DRY_RUN" = "1" ]; then
  log "DRY RUN — no database, volume or remote will be read or written."
  log "compose file: $COMPOSE_FILE"
  log "backup directory: $BACKUP_DIR"
  log "stamp: $STAMP"
  log "database: custom-format pg_dump -U $PGUSER -d $PGDATABASE"
  log "uploads: tar of /app/.data/uploads (skipped when S3_BUCKET is configured)"
  log "encryption recipient: ${AGE_RECIPIENT:-<not set>}"
  log "off-server remote: ${REMOTE:-<not set>}"
  log "required off-server: $REQUIRE_OFFSITE"
  log "retention: $RETENTION_DAYS days (local only)"
  if [ -z "$AGE_RECIPIENT" ]; then
    warn "BACKUP_AGE_RECIPIENT is not set; a real run will refuse to start."
  fi
  if [ "$REQUIRE_OFFSITE" = "1" ] && [ -z "$REMOTE" ]; then
    warn "BACKUP_REMOTE is not set; a real run will refuse to start."
  fi
  exit 0
fi

[ -n "$AGE_RECIPIENT" ] || die "BACKUP_AGE_RECIPIENT is required (age public recipient)"
if [ "$REQUIRE_OFFSITE" = "1" ] && [ -z "$REMOTE" ]; then
  die "BACKUP_REMOTE is required while BACKUP_REQUIRE_OFFSITE=1"
fi

command -v docker >/dev/null 2>&1 || die "docker is not installed"
command -v age >/dev/null 2>&1 || die "age is not installed (apt install age)"
command -v sha256sum >/dev/null 2>&1 || die "sha256sum is not available"
if [ -n "$REMOTE" ]; then
  command -v rclone >/dev/null 2>&1 || die "rclone is not installed but BACKUP_REMOTE is set"
fi

mkdir -p -- "$BACKUP_DIR"
chmod 700 -- "$BACKUP_DIR"
umask 077

running="$(compose ps --status running --services 2>/dev/null || true)"
if ! printf '%s\n' "$running" | grep -qx 'db'; then
  die "the db service is not running; start it before taking a backup"
fi

log "starting encrypted backup $STAMP"
log "database dump: $(basename "$DB_ENC")"
compose exec -T db pg_dump \
  -U "$PGUSER" \
  -d "$PGDATABASE" \
  --format=custom \
  --no-owner \
  --no-privileges >"$DB_PLAIN"
[ -s "$DB_PLAIN" ] || die "database dump is empty"

app_printenv() {
  if printf '%s\n' "$running" | grep -qx 'app'; then
    compose exec -T app printenv "$1" 2>/dev/null | tr -d '\r' || true
  else
    # The app image exists after the build step even when the old container is
    # stopped (for example on a first deploy). This starts a one-off container
    # only to read the environment, then removes it.
    compose run --rm --no-deps -T app printenv "$1" 2>/dev/null | tr -d '\r' || true
  fi
}

S3_BUCKET_VALUE="$(app_printenv S3_BUCKET)"

if [ -n "$S3_BUCKET_VALUE" ]; then
  warn "S3-compatible storage is configured. Uploads are not in the local volume."
  warn "The database backup is complete, but the bucket needs its own versioned backup."
  ATTACHMENTS="s3"
  UPLOADS_PLAIN=""
  UPLOADS_ENC=""
else
  ATTACHMENTS="local"
  log "uploads archive: $(basename "$UPLOADS_ENC")"
  if printf '%s\n' "$running" | grep -qx 'app'; then
    compose exec -T app tar -czf - -C /app/.data/uploads . >"$UPLOADS_PLAIN"
  else
    compose run --rm --no-deps -T app tar -czf - -C /app/.data/uploads . >"$UPLOADS_PLAIN"
  fi
  [ -s "$UPLOADS_PLAIN" ] || die "uploads archive is empty"
fi

MIGRATIONS="$(compose exec -T db psql -U "$PGUSER" -d "$PGDATABASE" -Atc \
  "SELECT string_agg(id, ',' ORDER BY id) FROM htt_migrations" 2>/dev/null | tr -d '\r' || true)"
MIGRATIONS="${MIGRATIONS:-none}"
COMMIT="$(git -C "$ROOT" rev-parse HEAD 2>/dev/null || printf 'unknown')"
DB_BYTES="$(wc -c <"$DB_PLAIN" | tr -d ' ')"
UPLOADS_BYTES=""
if [ -n "$UPLOADS_PLAIN" ]; then
  UPLOADS_BYTES="$(wc -c <"$UPLOADS_PLAIN" | tr -d ' ')"
fi

age --encrypt --recipient "$AGE_RECIPIENT" --output "$DB_ENC" "$DB_PLAIN"
if [ -n "$UPLOADS_PLAIN" ]; then
  age --encrypt --recipient "$AGE_RECIPIENT" --output "$UPLOADS_ENC" "$UPLOADS_PLAIN"
fi

cleanup_plaintext
trap - EXIT

write_checksum() {
  local file="$1"
  (cd "$BACKUP_DIR" && sha256sum "$(basename "$file")" >"$(basename "$file").sha256")
  chmod 600 "$(dirname "$file")/$(basename "$file").sha256"
}

write_checksum "$DB_ENC"
if [ -n "$UPLOADS_ENC" ]; then
  write_checksum "$UPLOADS_ENC"
fi

{
  printf 'format=1\n'
  printf 'created_at=%s\n' "$STAMP"
  printf 'commit=%s\n' "$COMMIT"
  printf 'migrations=%s\n' "$MIGRATIONS"
  printf 'attachments=%s\n' "$ATTACHMENTS"
  printf 'database_file=%s\n' "$(basename "$DB_ENC")"
  printf 'database_bytes=%s\n' "$DB_BYTES"
  if [ -n "$UPLOADS_ENC" ]; then
    printf 'uploads_file=%s\n' "$(basename "$UPLOADS_ENC")"
    printf 'uploads_bytes=%s\n' "$UPLOADS_BYTES"
  fi
  printf 'database_sha256=%s\n' "$(sha256sum "$DB_ENC" | awk '{print $1}')"
  if [ -n "$UPLOADS_ENC" ]; then
    printf 'uploads_sha256=%s\n' "$(sha256sum "$UPLOADS_ENC" | awk '{print $1}')"
  fi
  printf 'encryption=age\n'
} >"$MANIFEST"
chmod 600 -- "$MANIFEST"

copy_offsite() {
  local file="$1"
  local destination="${REMOTE%/}/$(basename "$file")"
  rclone copyto "$file" "$destination" --immutable
  rclone lsf "$destination" >/dev/null
  log "off-server: $(basename "$file")"
}

if [ -n "$REMOTE" ]; then
  log "copying the encrypted set to the off-server target"
  copy_offsite "$DB_ENC"
  copy_offsite "$DB_ENC.sha256"
  if [ -n "$UPLOADS_ENC" ]; then
    copy_offsite "$UPLOADS_ENC"
    copy_offsite "$UPLOADS_ENC.sha256"
  fi
  copy_offsite "$MANIFEST"
else
  warn "backup was not copied off-server; this does not meet the production backup requirement"
fi

find "$BACKUP_DIR" -maxdepth 1 -type f \
  \( -name 'htt-db-*.dump.age' -o -name 'htt-uploads-*.tar.gz.age' \
  -o -name '*.age.sha256' -o -name 'htt-backup-*.manifest' \) \
  -mtime +"$RETENTION_DAYS" -delete

log "backup complete: $STAMP"
log "database: $(basename "$DB_ENC") ($DB_BYTES bytes before encryption)"
if [ -n "$UPLOADS_ENC" ]; then
  log "uploads: $(basename "$UPLOADS_ENC") ($UPLOADS_BYTES bytes before encryption)"
else
  log "uploads: not included (S3-compatible storage)"
fi
log "manifest: $(basename "$MANIFEST")"
log "verify with: cd $BACKUP_DIR && sha256sum -c $(basename "$DB_ENC").sha256"
