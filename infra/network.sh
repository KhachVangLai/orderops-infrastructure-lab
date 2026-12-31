#!/bin/bash
set -euo pipefail
echo "Restricting public zone and enabling TLS proxy"
setsebool -P httpd_can_network_connect 1
install -m644 "$(dirname "$0")/nginx/orderops.conf" /etc/nginx/conf.d/
bash "$(dirname "$0")/renew.sh"
firewall-cmd --permanent --remove-service={cockpit,dhcpv6-client}
firewall-cmd --permanent --add-service={http,https}
firewall-cmd --reload
firewall-cmd --list-services
