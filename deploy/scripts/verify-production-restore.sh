#!/usr/bin/env bash
set -euo pipefail

if [[ "${PRODUCTION_ENV_FILE:-}" != /* || ! -f "$PRODUCTION_ENV_FILE" ]]; then
  echo "PRODUCTION_ENV_FILE must be an existing absolute path." >&2
  exit 1
fi

if [[ "${BACKUP_DIR:-}" != /* || ! -d "$BACKUP_DIR" ]]; then
  echo "BACKUP_DIR must be an existing absolute directory." >&2
  exit 1
fi

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
backup_dir="$(cd "$BACKUP_DIR" && pwd -P)"
shopt -s nullglob
backup_files=("$backup_dir"/otelpanel-*.dump)
if (( ${#backup_files[@]} == 0 )); then
  echo "No production backup was found." >&2
  exit 1
fi

backup_file="${backup_files[0]}"
for candidate in "${backup_files[@]}"; do
  if [[ "$candidate" > "$backup_file" ]]; then
    backup_file="$candidate"
  fi
done

checksum_file="$backup_file.sha256"
if [[ ! -f "$checksum_file" ]]; then
  echo "The latest backup has no checksum file." >&2
  exit 1
fi
(cd "$backup_dir" && sha256sum --check -- "$(basename "$checksum_file")") > /dev/null

compose=(docker compose --env-file "$PRODUCTION_ENV_FILE" -f "$repo_root/compose.production.yml")
restore_database="otelpanel_restore_verify_$(date -u +%Y%m%d%H%M%S)_$$"
restore_created=false

# A restore duplicates the live database on the same volume; refuse the test
# unless there is substantial free space for the temporary copy and its indexes.
database_bytes="$(APP_ENV_FILE="$PRODUCTION_ENV_FILE" "${compose[@]}" exec -T postgres sh -c \
  'exec psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atv ON_ERROR_STOP=1 -c "select pg_database_size(current_database());"')"
free_kib="$(APP_ENV_FILE="$PRODUCTION_ENV_FILE" "${compose[@]}" exec -T postgres sh -c \
  'df -Pk /var/lib/postgresql/data | awk "NR == 2 { print \$4 }"')"
if [[ ! "$database_bytes" =~ ^[0-9]+$ || ! "$free_kib" =~ ^[0-9]+$ ]]; then
  echo "Could not determine database size and free disk space." >&2
  exit 1
fi
if (( free_kib * 1024 < database_bytes * 2 )); then
  echo "Restore verification needs at least twice the live database size in free disk space." >&2
  exit 1
fi

cleanup() {
  if [[ "$restore_created" == true ]]; then
    # The name is generated here, so cleanup can never target the live database.
    APP_ENV_FILE="$PRODUCTION_ENV_FILE" "${compose[@]}" exec -T postgres sh -c \
      'exec dropdb -U "$POSTGRES_USER" --force "$1"' sh "$restore_database" \
      || { echo "Temporary restore database cleanup failed: $restore_database" >&2; return 1; }
  fi
}
trap cleanup EXIT

APP_ENV_FILE="$PRODUCTION_ENV_FILE" "${compose[@]}" exec -T postgres sh -c \
  'exec createdb -U "$POSTGRES_USER" "$1"' sh "$restore_database"
restore_created=true

APP_ENV_FILE="$PRODUCTION_ENV_FILE" "${compose[@]}" exec -T postgres sh -c \
  'exec pg_restore --exit-on-error --no-owner --no-acl -U "$POSTGRES_USER" -d "$1"' \
  sh "$restore_database" < "$backup_file"

APP_ENV_FILE="$PRODUCTION_ENV_FILE" "${compose[@]}" exec -T postgres sh -c \
  'exec psql -U "$POSTGRES_USER" -d "$1" -Atv ON_ERROR_STOP=1 -c "select count(*) from drizzle.__drizzle_migrations;"' \
  sh "$restore_database" > /dev/null
APP_ENV_FILE="$PRODUCTION_ENV_FILE" "${compose[@]}" exec -T postgres sh -c \
  'exec psql -U "$POSTGRES_USER" -d "$1" -Atv ON_ERROR_STOP=1 -c "select count(*) from public.properties;"' \
  sh "$restore_database" > /dev/null

echo "Latest local backup restored and verified in a disposable database: $(basename "$backup_file")"
