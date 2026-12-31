#!/bin/bash
set -euo pipefail
umask 077
cd /etc/orderops
if [[ ! -f ca.key ]]; then
  openssl req -x509 -newkey rsa:3072 -nodes -keyout ca.key -out ca.crt -days 3650 -subj /CN=OrderOps-Lab-CA -addext basicConstraints=critical,CA:TRUE 2>/dev/null
  chmod 644 ca.crt
fi
key=/etc/pki/tls/private/orderops.key
cert=/etc/pki/tls/certs/orderops.crt
openssl req -new -newkey rsa:2048 -nodes -keyout "$key" -out server.csr -subj /CN=orderops.lab 2>/dev/null
openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial -out "$cert" -days 90 -extfile <(printf 'subjectAltName=DNS:orderops.lab\nextendedKeyUsage=serverAuth\nbasicConstraints=CA:FALSE\n')
restorecon "$key" "$cert"
openssl verify -CAfile ca.crt -verify_hostname orderops.lab "$cert"
openssl x509 -in "$cert" -noout -serial -enddate
nginx -t
systemctl reload nginx
