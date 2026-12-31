#!/bin/bash
set -euo pipefail
echo "Installing read-only operations view"
install -d -m2750 -o root -g nginx /var/www/orderops-ops
install -o root -g nginx -m640 infra/dashboard/* /var/www/orderops-ops/
restorecon -RF /var/www/orderops-ops
install -d /opt/orderops/scripts
install -m644 scripts/snapshot.py /opt/orderops/scripts/
install -m644 infra/systemd/orderops-snapshot.* /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now orderops-snapshot.timer
systemctl start orderops-snapshot.service
