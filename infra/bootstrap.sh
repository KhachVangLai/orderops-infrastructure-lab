#!/bin/bash
set -euo pipefail
echo "Configuring lab database and runtime"
id orderops >/dev/null 2>&1 || useradd -r -M -s /sbin/nologin orderops
install -d -m 755 /opt/orderops /opt/orderops/releases /etc/orderops
cd /var/lib/pgsql/data
sed -i -E '/^host/s/ident/scram-sha-256/g' pg_hba.conf
systemctl reload postgresql
if [[ ! -f /etc/orderops/app.env ]]; then
  umask 077
  pw=$(openssl rand -hex 32)
  runuser -u postgres -- psql -v ON_ERROR_STOP=1 <<SQL
SET password_encryption='scram-sha-256';
CREATE ROLE orderops LOGIN PASSWORD '$pw';
CREATE DATABASE orderops OWNER orderops;
SQL
  echo "SPRING_DATASOURCE_PASSWORD=$pw" >/etc/orderops/app.env
fi
grep -q 'orderops.lab' /etc/hosts || echo '127.0.0.1 orderops.lab' >>/etc/hosts
