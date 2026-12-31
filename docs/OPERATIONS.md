# Operations dashboard

Open the [operations dashboard](https://orderops.lab/ops/) from the application header on the Windows lab host. The dashboard and order workspace use English labels and Vietnam time (ICT, UTC+7). Prices are in VND. The verified backup folder name uses UTC.

[Healthy desktop](evidence/operations-1440.png) · [Mobile viewport](evidence/operations-390.png) · [Application outage](evidence/operations-outage.png)

## Deployment

On the prepared VM from the project root, configure the dashboard allowlist outside Git. Loopback is enabled by default. Replace the example address below with the Windows client IPv4 address. Do not allow the whole subnet. Install the collector before switching Nginx.

```bash
sudo install -d -m755 /etc/nginx/orderops-clients
echo "allow 192.0.2.20;" | sudo tee /etc/nginx/orderops-clients/operator.conf
sudo bash infra/dashboard.sh
sudo install -m644 infra/nginx/orderops.conf /etc/nginx/conf.d/orderops.conf
sudo nginx -t && sudo systemctl reload nginx
sudo systemctl start orderops-snapshot.service
curl -fsS --cacert /etc/orderops/ca.crt https://orderops.lab/ops/snapshot.json
```

The [collector](../scripts/snapshot.py) is a root-owned systemd oneshot with fixed commands. It reads OS statistics, service metadata and selected journal fields. The database query runs as postgres over a local socket. No browser input reaches a shell or SQL. It replaces a root:nginx file with mode 0640 atomically. Nginx serves the static page separately from Java, with GET/HEAD only and a source address restriction. This is a network restriction, not user authentication. If DHCP changes, check both the allowlist and Windows hosts. A stopped Nginx or broken TLS path also prevents dashboard access. Use SSH in that case.

## Interpretation

- The sampler and browser refresh independently every 30 seconds. Reload reads the latest published sample. If the sample differs from the browser clock by over 90 seconds, check the clock, timer and service before trusting any values.
- CPU is measured over one second. Memory uses MemAvailable. The disk and inode gauges refer to the filesystem containing PostgreSQL. Load is a one-minute average. The database panel shows database size and connection counts. The counts exclude the monitoring session.
- TLS expiration comes from the leaf served on port 443. The HTTPS health probe verifies hostname and CA. The backup duration covers database creation and restoration. Backup age refers to the verified VM copy only.
- Job results use systemd service exit metadata since boot. Future triggers come from systemd timers. A job with no recorded exit since boot is marked as pending unless systemd reports a failure or an active run. The alert list is historical for the current boot, limited to five error-level events from selected OrderOps tags. Only preset labels or allowlisted tags and timestamps reach the browser.

## English screenshots and verification | 1 January 2027

The Windows browser connected through an SSH tunnel to a separate Nginx instance on the lab VM. The test JVM used a restored database. A temporary copy of the sampler targeted those services, the test database and the test HTTPS endpoint. Host resources, PostgreSQL service status, scheduled jobs, backups and journal events came from the shared VM. Samples were triggered manually for these captures.

Stopping only the test JVM caused Spring Boot and HTTPS to fail while the main application still returned UP. The scheduled health check monitors the main instance, so its success and an empty alert history are consistent with this outage. During startup the JVM became active before Actuator was ready. After Actuator returned UP, a fresh sample showed four healthy indicators and three successful jobs.

Chromium verified refresh and page width at 320, 390, 768, 1024 and 1440 px. The 390 and 1440 px recovery views passed the automated axe checks described below.

## Verification · 31 December 2026

1. Ran the report, backup, watch and sampler. For backup `20261231T111311Z`, database creation and restore took 948 ms. GET from loopback and the Windows host succeeded. A request sourced from 127.0.0.2 and a POST from loopback both received HTTP 403.
2. Repeated the existing INC-001 drill. At 18:13:35 the watch detected the stopped JVM. Nginx and PostgreSQL stayed active. The dashboard remained accessible and reported two failing indicators.
3. Restarted the JVM, waited for Actuator UP and reran watch and snapshot. Verified four healthy indicators and three successful jobs. Recent errors remained visible as historical events.
4. Tested the deployed page in headless Chromium through a Node HTTPS adapter verifying the lab CA. Tested reload and document width at 320, 390, 768, 1024 and 1440 px. Automated axe checks with wcag2a, wcag2aa and wcag21aa tags reported no violations on the 390 and 1440 px views. This does not constitute full accessibility certification.
