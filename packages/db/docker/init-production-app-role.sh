#!/bin/sh
set -eu

: "${POSTGRES_APP_PASSWORD:?Set POSTGRES_APP_PASSWORD before initializing PostgreSQL}"
: "${POSTGRES_USER:?Set POSTGRES_USER before initializing PostgreSQL}"
: "${POSTGRES_DB:?Set POSTGRES_DB before initializing PostgreSQL}"

# A fixed-length hex password is safe in the SQL literal and needs no URL escaping.
case "$POSTGRES_APP_PASSWORD" in
  *[!0-9a-fA-F]*)
    echo 'POSTGRES_APP_PASSWORD must contain only hexadecimal characters' >&2
    exit 1
    ;;
esac

if [ "${#POSTGRES_APP_PASSWORD}" -ne 64 ]; then
  echo 'POSTGRES_APP_PASSWORD must be exactly 64 hexadecimal characters' >&2
  exit 1
fi

psql -v ON_ERROR_STOP=1 -v db_name="$POSTGRES_DB" -U "$POSTGRES_USER" -d "$POSTGRES_DB" <<SQL
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'otelpanel_app') THEN
    CREATE ROLE otelpanel_app LOGIN PASSWORD '${POSTGRES_APP_PASSWORD}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;
END
\$\$;

ALTER ROLE otelpanel_app PASSWORD '${POSTGRES_APP_PASSWORD}';
GRANT CONNECT ON DATABASE :"db_name" TO otelpanel_app;
SQL
