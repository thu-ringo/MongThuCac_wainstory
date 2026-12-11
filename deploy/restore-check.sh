#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${PGHOST:?}" "${PGUSER:?}" "${PGPASSWORD:?}" "${RESTORE_DB:?}" "${RESTORE_ARCHIVE:?}"
[[ "$RESTORE_DB" =~ ^wain_restore_[a-z0-9_]+$ ]] || { echo 'Restore target must start wain_restore_'; exit 2; }
[[ "$RESTORE_ARCHIVE" =~ ^wain-[a-zA-Z0-9-]+\.tar\.age$ ]] || { echo 'Invalid backup filename'; exit 2; }
[[ -f /run/secrets/restore-age-key ]] || { echo 'Provide the offline restore key as a read-only file'; exit 2; }
[[ -z "$(psql -d postgres -Atc "SELECT 1 FROM pg_database WHERE datname='$RESTORE_DB'")" ]] || { echo 'Target database already exists; refusing overwrite'; exit 2; }
work=$(mktemp -d /restore-check/check.XXXXXX)
created=0
cleanup() {
 if [[ "$created" == 1 && "${RESTORE_KEEP_DB:-false}" != true ]]; then dropdb "$RESTORE_DB"; fi
 case "$work" in /restore-check/check.*) rm -rf -- "$work" ;; esac
}
trap cleanup EXIT
age -d -i /run/secrets/restore-age-key -o "$work/backup.tar" "/backups/$RESTORE_ARCHIVE"
while IFS= read -r entry; do
 case "$entry" in database.dump|media.tar.gz|manifest.txt|SHA256SUMS) ;; *) echo 'Unexpected archive entry'; exit 3 ;; esac
done < <(tar -tf "$work/backup.tar")
tar -xf "$work/backup.tar" -C "$work" --no-same-owner --no-same-permissions
(cd "$work" && sha256sum -c SHA256SUMS)
createdb "$RESTORE_DB"
created=1
pg_restore --no-owner --no-privileges --exit-on-error --dbname="$RESTORE_DB" "$work/database.dump"
mkdir "$work/media"
while IFS= read -r entry; do
 case "$entry" in /*|../*|*/../*) echo 'Unsafe media path'; exit 3 ;; esac
done < <(tar -tzf "$work/media.tar.gz")
tar -xzf "$work/media.tar.gz" -C "$work/media" --no-same-owner --no-same-permissions
[[ "$(psql -d "$RESTORE_DB" -Atc 'SELECT COUNT(*) FROM flyway_schema_history WHERE NOT success')" == 0 ]]
[[ "$(psql -d "$RESTORE_DB" -Atc 'SELECT COUNT(*) FROM (SELECT transaction_id FROM ledger_entries GROUP BY transaction_id HAVING SUM(signed_amount)<>0) broken')" == 0 ]]
[[ "$(psql -d "$RESTORE_DB" -Atc 'SELECT COUNT(*) FROM (SELECT transaction_id FROM earning_ledger_entries GROUP BY transaction_id HAVING SUM(signed_amount_vnd)<>0) broken')" == 0 ]]
while IFS= read -r filename; do
 [[ "$filename" != */* && "$filename" != .. && -f "$work/media/$filename" ]] || { echo 'A database cover asset is missing from media backup'; exit 4; }
done < <(psql -d "$RESTORE_DB" -Atc 'SELECT file_name FROM cover_assets')
psql -d "$RESTORE_DB" -Atc "SELECT 'restore_verified|migrations='||COUNT(*) FROM flyway_schema_history WHERE success"
printf 'Restore check passed in isolated database %s. Live database and media were not modified.\n' "$RESTORE_DB"
