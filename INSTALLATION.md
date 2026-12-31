# Install and operate OrderOps

[Architecture](README.md) · [Dashboard configuration](docs/OPERATIONS.md) · [Incident register](docs/incidents/README.md)

## 1. Prepare the lab

The reference environment uses a Windows host and a bridged VirtualBox VM running Rocky Linux 10.3 with 2 vCPUs, 4 GB of RAM and a 30 GB disk. Use a trusted network. The sales API accepts writes without authentication.

Use a dedicated, empty VM. The following steps initialize PostgreSQL, modify SSH and firewall rules, and create a local certificate authority. Skip initialization and seeding on an existing installation.

- Check out the repository on both machines. Run commands from the repository root unless indicated otherwise. Keep LF line endings for shell scripts.
- On the VM, use a non-root operator with sudo access and a private primary group matching the login name. Verify SSH key access in a second session before applying the key requirement.
- Set the VM time zone to `Asia/Ho_Chi_Minh`. Keep SELinux enforcing and firewalld active.

## 2. Install the VM services

```bash
sudo dnf install -y nginx postgresql-server sysstat java-21-openjdk-devel git tar unzip openssl python3
sudo postgresql-setup --initdb
sudo systemctl enable --now postgresql nginx sysstat
sudo bash infra/bootstrap.sh
sudo bash infra/ssh-key.sh
sudo bash infra/network.sh
sudo bash infra/ops.sh
sudo systemctl enable orderops
```

[Bootstrap](infra/bootstrap.sh) creates a non-login service account, the application database and its role. The generated password stays in `/etc/orderops/app.env`, owned by root with mode 0600. Keep that file and all private keys off Git. The network script configures Nginx, the SELinux network permission and the public firewall zone for this VM.

## 3. Deploy and verify

Run the build as the operator. The deployment script invokes sudo for release activation. The first start applies the Flyway migration. Only run the seed command against an empty lab database.

```bash
/opt/orderops/scripts/deploy.sh app
sudo -u postgres psql orderops < scripts/seed.sql
sudo systemctl start orderops-backup
sudo systemctl start orderops-watch orderops-report
curl -fsS --cacert /etc/orderops/ca.crt https://orderops.lab/actuator/health
systemctl list-timers 'orderops*'
```

Expect Actuator to report `UP`. The monitoring job needs a verified backup before its freshness check can pass. Follow the [dashboard installation steps](docs/OPERATIONS.md) to enable the separate snapshot timer and allow the Windows client to read the dashboard.

## 4. Configure the Windows client

Create `orderops.local.json` in the checkout root. Replace the example values with the operator login and the **VM** IPv4 address. Git ignores this file.

```json
{"operator":"labadmin","server":"192.0.2.10"}
```

Map `orderops.lab` to the VM address in the Windows hosts file. Use a dedicated browser profile that trusts only the public lab CA for this lab setup. The public certificate is available at `/etc/orderops/ca.crt` on the VM. Verify its fingerprint over SSH before importing it. If DHCP changes either address, review the hosts entry, local JSON and dashboard client allowlist.

```powershell
. ./scripts/lab-config.ps1
./scripts/health.ps1
./scripts/pull.ps1
ssh "$vm"
```

To reproduce the scheduled copy, create a Windows Task Scheduler task named `OrderOps-Pull` for the signed-in operator. Run `powershell.exe` with `-NoProfile -NonInteractive -WindowStyle Hidden -File "<absolute path to scripts\pull.ps1>"` at 00:25 and 12:25 local Vietnam time. Enable missed-start recovery and three retries at ten-minute intervals. The task uses the operator's SSH key.

Check `Get-ScheduledTaskInfo OrderOps-Pull` and the newest UTC folder under `backups/`. A successful copy can still contain an older recovery point if the latest VM backup failed.

## 5. Exercise the application

Open the [order workspace](https://orderops.lab/) or [Swagger UI](https://orderops.lab/swagger-ui/index.html) from the configured client. The [smoke test](scripts/smoke.py) runs on the VM and leaves a completed order for inspection.

| Action | Request |
| --- | --- |
| Manage customers or materials | GET and POST on `/customers` or `/materials`, PUT and DELETE on the corresponding `/{id}` path |
| Find orders | `GET /orders` accepts `q`, `status` and zero-based `page`. The response includes `count` and up to 12 entries in `rows`. |
| Create a draft | `POST /orders` with `{"customerId":1,"items":[{"materialId":1,"quantity":2}]}` |
| Inspect an order | `GET /orders/{id}` returns items, total and status history. |
| Change status | `PATCH /orders/{id}/status?status=CONFIRMED` |

The normal sequence is DRAFT → CONFIRMED → DELIVERED → COMPLETED. Only draft and confirmed orders can be cancelled. Confirmation requires at least one item.

## 6. Verify recovery and maintain releases

The daily report runs at 00:05 ICT and covers orders completed on the previous calendar day. Check the report, backup and monitoring results in the journal. To repeat the isolated restore, select a verified timestamped folder and confirm it contains a manifest and metrics before running the script.

```bash
sudo journalctl -u orderops-report -n 10 --no-pager
sudo journalctl -p err -b --no-pager
(
  cd /var/backups/orderops || exit 1
  id=$(ls -1 | grep -E '^[0-9]{8}T[0-9]{6}Z$' | tail -1)
  test -n "$id" && test -f "$id/metrics" || exit 1
  cat "$id/metrics"
  sudo -u postgres /opt/orderops/scripts/restore.sh "$PWD/$id"
)
```

The script checks the manifest, creates a temporary database and drops it on exit. Compare the output with the recorded metrics. Restore time varies with system load.

- **Certificate renewal.** Run `sudo bash infra/renew.sh` to issue a new 90-day leaf certificate and reload Nginx. Verify the served hostname, expiry date and HTTPS health.
- **Release rollback.** Check schema compatibility and the previous JAR target before running `sudo /opt/orderops/scripts/rollback.sh`. Rollback changes the application artifact only. Confirm the active target and public health endpoint afterward.
