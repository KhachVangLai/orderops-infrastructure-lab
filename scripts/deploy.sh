#!/bin/bash
set -euo pipefail
source /opt/orderops/scripts/common.sh
[[ $EUID != 0 ]] || fail "Build as lab operator"
cd "${1:-app}"
export MAVEN_OPTS="${MAVEN_OPTS:--Xmx320m -XX:ActiveProcessorCount=1}"
bash mvnw -q clean package
sudo /opt/orderops/scripts/activate.sh "$PWD/target/orderops-1.0.jar"
