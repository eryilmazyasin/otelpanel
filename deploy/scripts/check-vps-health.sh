#!/usr/bin/env bash
set -euo pipefail

if [[ "${BACKUP_DIR:-}" != /* || ! -d "$BACKUP_DIR" ]]; then
  echo "BACKUP_DIR must be an existing absolute directory." >&2
  exit 1
fi

health_url="${MONITOR_HEALTH_URL:-http://127.0.0.1/health/ready}"
if [[ "$health_url" != http://127.0.0.1/* ]]; then
  echo "MONITOR_HEALTH_URL must use local HTTP on 127.0.0.1." >&2
  exit 1
fi

failures=()
if ! curl --fail --silent --show-error --max-time 10 "$health_url" > /dev/null; then
  failures+=("API readiness check failed")
fi

for path in / "$BACKUP_DIR"; do
  usage="$(df -P "$path" | awk 'NR == 2 { gsub(/%/, "", $5); print $5 }')"
  if [[ ! "$usage" =~ ^[0-9]+$ ]]; then
    failures+=("Could not read disk usage for $path")
  elif (( usage >= 85 )); then
    failures+=("Disk usage for $path is ${usage}% (limit: 85%)")
  fi
done

shopt -s nullglob
backups=("$BACKUP_DIR"/otelpanel-*.dump)
if (( ${#backups[@]} == 0 )); then
  failures+=("No local PostgreSQL backup exists")
else
  latest="${backups[0]}"
  for candidate in "${backups[@]}"; do
    if [[ "$candidate" > "$latest" ]]; then
      latest="$candidate"
    fi
  done

  if [[ ! -f "$latest.sha256" ]]; then
    failures+=("The latest PostgreSQL backup has no checksum file")
  fi

  backup_age_seconds="$(( $(date +%s) - $(stat -c %Y "$latest") ))"
  if (( backup_age_seconds > 36 * 60 * 60 )); then
    failures+=("The latest PostgreSQL backup is older than 36 hours")
  fi
fi

if (( ${#failures[@]} > 0 )); then
  printf 'OtelPanel VPS check failed: %s\n' "${failures[@]}" >&2
  exit 1
fi

echo "OtelPanel VPS check passed."
