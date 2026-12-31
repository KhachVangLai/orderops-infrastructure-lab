#!/bin/bash
set -euo pipefail
source /opt/orderops/scripts/common.sh
cd "${1:?backup directory}"
sha256sum -c SHA256SUMS >&2
db="orderops_verify_$$"
start=$(date +%s%3N)
createdb -T template0 "$db"
trap 'dropdb "$db"' EXIT
pg_restore --exit-on-error --no-owner --no-privileges -d "$db" orders.dump
end=$(date +%s%3N)
actual=$(psql -XAt -v ON_ERROR_STOP=1 "$db" -f "$bin/stats.sql")
[[ "$actual" == "$(cat expected)" && "$actual" == *'|0' ]] || fail "integrity mismatch $actual"
echo "restore_ms=$((end-start)) counts_total_orphans=$actual"
