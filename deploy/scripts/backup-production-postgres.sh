#!/usr/bin/env bash
set -euo pipefail

if [[ "${PRODUCTION_ENV_FILE:-}" != /* || ! -f "$PRODUCTION_ENV_FILE" ]]; then
  echo "PRODUCTION_ENV_FILE must be an existing absolute path." >&2
  exit 1
fi

if [[ "${BACKUP_DIR:-}" != /* || "$BACKUP_DIR" == "/" ]]; then
  echo "BACKUP_DIR must be an explicit absolute directory outside the repository." >&2
  exit 1
fi

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
mkdir -p -- "$BACKUP_DIR"
backup_dir="$(cd "$BACKUP_DIR" && pwd -P)"
if [[ "$backup_dir" == "$repo_root" || "$backup_dir" == "$repo_root/"* ]]; then
  echo "BACKUP_DIR must be outside the repository." >&2
  exit 1
fi

umask 077
chmod 700 -- "$backup_dir"
backup_timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
backup_file="$backup_dir/otelpanel-$backup_timestamp.dump"
partial_file="$backup_file.partial"
checksum_file="$backup_file.sha256"
partial_checksum="$checksum_file.partial"
compose=(docker compose --env-file "$PRODUCTION_ENV_FILE" -f "$repo_root/compose.production.yml")

if [[ -e "$backup_file" || -e "$partial_file" || -e "$checksum_file" || -e "$partial_checksum" ]]; then
  echo "A backup with this timestamp already exists." >&2
  exit 1
fi

cleanup() {
  rm -f -- "$partial_file" "$partial_checksum"
}
trap cleanup EXIT

# Disable the TTY so Compose sends the binary pg_dump archive to stdout unchanged.
APP_ENV_FILE="$PRODUCTION_ENV_FILE" "${compose[@]}" exec -T postgres sh -c \
  'exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --compress=9 --no-owner --no-acl' \
  > "$partial_file"

if [[ ! -s "$partial_file" ]]; then
  echo "PostgreSQL backup is empty." >&2
  exit 1
fi

APP_ENV_FILE="$PRODUCTION_ENV_FILE" "${compose[@]}" exec -T postgres pg_restore --list \
  < "$partial_file" > /dev/null

read -r digest _ < <(sha256sum "$partial_file")
printf '%s  %s\n' "$digest" "$(basename "$backup_file")" > "$partial_checksum"
mv -- "$partial_file" "$backup_file"
mv -- "$partial_checksum" "$checksum_file"

echo "Local production backup created and archive-verified: $backup_file"
