#!/bin/bash
set -euo pipefail
source /opt/orderops/scripts/common.sh
cd /opt/orderops
exec 9>.deploy.lock
flock -n 9 || fail busy
if [[ $1 == rollback ]]; then
  target=$(readlink -e previous.jar)
else
  target="/opt/orderops/releases/$(date +%s%N).jar"
  install -m644 "$1" "$target"
fi
[[ -f "$target" && "$target" == /opt/orderops/releases/* ]] || fail "invalid release"
if [[ $1 != rollback && -e current.jar ]]; then
  ln -sfn "$(readlink -e current.jar)" previous.jar
fi
ln -sfn "$target" next.jar
mv -Tf next.jar current.jar
log "activating $target"
systemctl restart orderops
for i in {1..25}; do
  if curl -fs --max-time 3 --cacert /etc/orderops/ca.crt https://orderops.lab/actuator/health | grep -q '"UP"'; then
    log "ready $target"
    exit 0
  fi
  sleep 1
done
fail "release unhealthy, run rollback.sh"
