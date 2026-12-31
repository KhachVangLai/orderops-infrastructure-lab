set -euo pipefail
root=/var/backups/orderops
bin=/opt/orderops/scripts
log() { echo "$*" >&2; logger -t "orderops-${0##*/}" -p user.info -- "$*"; }
fail() { logger -t "orderops-${0##*/}" -p user.err -- "$*"; echo "$*" >&2; exit 1; }
trap 'fail "failed at line $LINENO (rc=$?)"' ERR
log "start"
