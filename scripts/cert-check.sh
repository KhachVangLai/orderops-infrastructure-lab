#!/bin/bash
set -euo pipefail
source /opt/orderops/scripts/common.sh
timeout 10 openssl s_client -connect orderops.lab:443 -servername orderops.lab -verify_hostname orderops.lab -verify_return_error -CAfile /etc/orderops/ca.crt </dev/null |
  openssl x509 -noout -enddate -checkend 1209600 || fail "invalid certificate or expiry within 14 days"
