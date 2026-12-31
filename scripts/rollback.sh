#!/bin/bash
set -euo pipefail
source /opt/orderops/scripts/common.sh
exec "$bin/activate.sh" rollback
