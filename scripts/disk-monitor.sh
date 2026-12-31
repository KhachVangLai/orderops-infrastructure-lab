#!/bin/bash
set -euo pipefail
source /opt/orderops/scripts/common.sh
for field in pcent ipcent; do
  usage=$(df --output="$field",target "${@:-/}")
  echo "$usage"
  awk 'NR>1 && $1+0>80 {exit 1}' <<<"$usage" || fail "$field exceeds 80%: $usage"
done
