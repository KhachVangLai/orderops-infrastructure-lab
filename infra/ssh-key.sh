#!/bin/bash
set -euo pipefail
echo "Require public key for the verified lab operator"
operator=${SUDO_USER:?Run via sudo as the lab operator}
[[ $operator != root && $operator =~ ^[a-z_][a-z0-9_-]*$ ]]
home=$(getent passwd "$operator" | cut -d: -f6)
test -s "$home/.ssh/authorized_keys"
file=/etc/ssh/sshd_config.d/05-orderops.conf
printf 'Match User %s\n    AuthenticationMethods publickey\nMatch all\n' "$operator" > "$file"
restorecon "$file"
sshd -t
systemctl reload sshd
