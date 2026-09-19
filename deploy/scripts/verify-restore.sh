#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${BACKUP_FILE:-}" || ! -f "$BACKUP_FILE" ]]; then
  echo "BACKUP_FILE must point to an existing pg_dump custom archive." >&2
  exit 1
fi

if [[ -z "${RESTORE_DATABASE_URL:-}" ]]; then
  echo "RESTORE_DATABASE_URL must point to a disposable empty verification database." >&2
  exit 1
fi

restore_database_name="${RESTORE_DATABASE_URL%%\?*}"
restore_database_name="${restore_database_name##*/}"
if [[ "$restore_database_name" != otelpanel_restore_verify_* ]]; then
  echo "Refusing restore: database name must start with otelpanel_restore_verify_." >&2
  exit 1
fi

checksum_file="$BACKUP_FILE.sha256"
if [[ -f "$checksum_file" ]]; then
  if command -v sha256sum >/dev/null 2>&1; then
    (cd "$(dirname "$BACKUP_FILE")" && sha256sum --check "$(basename "$checksum_file")")
  else
    (cd "$(dirname "$BACKUP_FILE")" && shasum -a 256 --check "$(basename "$checksum_file")")
  fi
fi

existing_table_count="$(psql "$RESTORE_DATABASE_URL" -Atv ON_ERROR_STOP=1 -c "select count(*) from pg_tables where schemaname not in ('pg_catalog', 'information_schema');")"
if [[ "$existing_table_count" != "0" ]]; then
  echo "Refusing restore: verification database must be empty." >&2
  exit 1
fi

pg_restore --exit-on-error --no-owner --no-acl --dbname="$RESTORE_DATABASE_URL" "$BACKUP_FILE"
psql "$RESTORE_DATABASE_URL" -v ON_ERROR_STOP=1 -c "select count(*) as migration_count from drizzle.__drizzle_migrations;" >/dev/null
psql "$RESTORE_DATABASE_URL" -v ON_ERROR_STOP=1 -c "select count(*) as property_count from public.properties;" >/dev/null

echo "Restore verified in disposable database: $restore_database_name"
