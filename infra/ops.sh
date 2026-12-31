#!/bin/bash
set -euo pipefail
echo "Installing monitoring and recovery jobs"
operator=${SUDO_USER:?Run via sudo as the lab operator}
[[ $operator != root && $(id -gn "$operator") == "$operator" ]] || { echo "Expected a private primary group" >&2; exit 1; }
install -d -o postgres -g "$operator" -m2750 /var/backups/orderops
install -d /opt/orderops/scripts
install -m755 scripts/*.sh /opt/orderops/scripts/
install -m644 scripts/*.sql /opt/orderops/scripts/
install -m644 infra/systemd/* /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now orderops-{report,backup,watch}.timer
