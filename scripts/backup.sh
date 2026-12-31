#!/bin/bash
set -euo pipefail
source /opt/orderops/scripts/common.sh
umask 027
cd "$root"
exec 9>.backup.lock
flock -n 9 || fail busy
stamp=$(date -u +%Y%m%dT%H%M%SZ)
mkdir ".$stamp"
cd ".$stamp"
psql -XqAt -v ON_ERROR_STOP=1 orderops <<'SQL'
begin isolation level repeatable read read only;
select pg_export_snapshot() as snapshot \gset
\setenv SNAPSHOT :snapshot
\o expected
\i /opt/orderops/scripts/stats.sql
\o
\! pg_dump -Fc --snapshot="$SNAPSHOT" -f orders.dump orderops
\if :SHELL_ERROR
  rollback;
  \quit
\endif
commit;
\! touch complete
SQL
test -f complete || fail "dump failed"
chmod 640 orders.dump
sha256sum orders.dump expected > SHA256SUMS
"$bin/restore.sh" "$PWD" > metrics
cd ..
mv ".$stamp" "$stamp"
date +%s > last.tmp
mv last.tmp last
find . -maxdepth 1 -type d -regextype posix-extended -regex './[.]?[0-9]{8}T[0-9]{6}Z' -mmin +10080 -exec rm -rf -- {} +
log "verified $stamp $(cat "$stamp/metrics")"
