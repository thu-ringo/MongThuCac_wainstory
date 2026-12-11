#!/bin/sh
set -eu
# Executed only for a brand-new PostgreSQL volume by the official image.
: "${APP_DB_PASSWORD:?}"
psql --username postgres --dbname postgres --set ON_ERROR_STOP=1 <<'SQL'
\getenv app_password APP_DB_PASSWORD
CREATE ROLE wainstory LOGIN PASSWORD :'app_password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
ALTER DATABASE wainstory OWNER TO wainstory;
\connect wainstory
ALTER SCHEMA public OWNER TO wainstory;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT ALL ON SCHEMA public TO wainstory;
SQL
