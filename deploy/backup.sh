#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${PGHOST:?}" "${PGUSER:?}" "${PGDATABASE:?}" "${PGPASSWORD:?}" "${BACKUP_AGE_RECIPIENT:?}"
backup_once() (
  set -euo pipefail
  work=$(mktemp -d /backups/.staging.XXXXXX)
  stamp=$(date -u +%Y%m%dT%H%M%SZ)
  archive="/backups/wain-${stamp}-$(cat /proc/sys/kernel/random/uuid).tar.age"
  trap 'case "$work" in /backups/.staging.*) rm -rf -- "$work" ;; esac; if [[ -f "$archive.partial" ]]; then rm -f -- "$archive.partial"; fi' EXIT
  pg_dump --format=custom --no-owner --no-privileges --file="$work/database.dump"
  tar -czf "$work/media.tar.gz" -C /media .
  printf 'format=wain-backup-v1\ncreated_utc=%s\n' "$stamp" > "$work/manifest.txt"
  pg_dump --version >> "$work/manifest.txt"
  (cd "$work" && sha256sum database.dump media.tar.gz manifest.txt > SHA256SUMS)
  tar -cf - -C "$work" database.dump media.tar.gz manifest.txt SHA256SUMS | age -r "$BACKUP_AGE_RECIPIENT" -o "$archive.partial"
  mv -- "$archive.partial" "$archive"
  date -u +%s > /backup-status/last-success.tmp
  mv /backup-status/last-success.tmp /backup-status/last-success
  # Only delete the generated staging directory, never archives or application data.
  case "$work" in /backups/.staging.*) rm -rf -- "$work" ;; *) exit 9 ;; esac
  printf 'Encrypted backup completed: %s\n' "$(basename "$archive")"
)
if [[ "${1:-loop}" == "once" ]]; then backup_once; exit; fi
while true; do
  if ! /usr/local/bin/wain-backup once; then printf 'Backup failed; no success timestamp recorded.\n' >&2; fi
  sleep "${BACKUP_INTERVAL_SECONDS:-86400}"
done
