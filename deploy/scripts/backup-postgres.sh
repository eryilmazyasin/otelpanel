#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${DATABASE_ADMIN_URL:-}" ]]; then
  echo "DATABASE_ADMIN_URL is required." >&2
  exit 1
fi

if [[ -z "${BACKUP_DIR:-}" ]]; then
  echo "BACKUP_DIR must be an explicit writable directory." >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"
backup_timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
backup_file="$BACKUP_DIR/otelpanel-$backup_timestamp.dump"
checksum_file="$backup_file.sha256"

pg_dump --format=custom --compress=9 --no-owner --no-acl --file="$backup_file" "$DATABASE_ADMIN_URL"
pg_restore --list "$backup_file" >/dev/null

if command -v sha256sum >/dev/null 2>&1; then
  (cd "$BACKUP_DIR" && sha256sum "$(basename "$backup_file")" > "$(basename "$checksum_file")")
else
  (cd "$BACKUP_DIR" && shasum -a 256 "$(basename "$backup_file")" > "$(basename "$checksum_file")")
fi

chmod 600 "$backup_file" "$checksum_file"
echo "Backup created and archive-verified: $backup_file"
