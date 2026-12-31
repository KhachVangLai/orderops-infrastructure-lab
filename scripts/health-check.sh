#!/bin/bash
set -euo pipefail
source /opt/orderops/scripts/common.sh
bad=0
check() { if ! "$@"; then logger -p user.err -t orderops-health -- "failed: $*"; bad=1; fi; }
for unit in nginx orderops postgresql; do check systemctl is-active "$unit"; done
check runuser -u postgres -- psql -XAt orderops -c 'select 1'
probe() { [[ $(curl --max-time 10 -fsS --cacert /etc/orderops/ca.crt "$1") == '{"status":"UP"}' ]]; }
check probe http://127.0.0.1:8080/actuator/health
check probe https://orderops.lab/actuator/health
fresh() { [[ -s "$root/last" ]] && (( $(date +%s) - $(cat "$root/last") < 86400 )); }
check fresh
check "$bin/disk-monitor.sh" / /var/lib/pgsql /var/backups
check "$bin/cert-check.sh"
for timer in orderops-{report,backup,watch}.timer; do check systemctl is-active "$timer"; done
for job in orderops-{report,backup}.service; do
  if systemctl is-failed --quiet "$job"; then bad=1; logger -p user.err -t orderops-health "$job failed"; fi
done
((bad==0)) || fail "health degraded"
log healthy
