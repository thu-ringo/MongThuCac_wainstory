FROM postgres:17-alpine
RUN apk add --no-cache age bash && mkdir -p /backups /backup-status /restore-check && chown -R 10001:10001 /backups /backup-status /restore-check
COPY deploy/backup.sh /usr/local/bin/wain-backup
COPY deploy/restore-check.sh /usr/local/bin/wain-restore-check
RUN chmod 755 /usr/local/bin/wain-backup /usr/local/bin/wain-restore-check
USER 10001:10001
ENTRYPOINT ["/usr/local/bin/wain-backup"]
