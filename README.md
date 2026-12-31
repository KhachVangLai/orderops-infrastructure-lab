# OrderOps · Linux infrastructure & application operations

A personal lab for running a sales order service on **Rocky Linux 10.3**. The workload gives each operational check a business outcome. Can a user submit an order, can an operator trace a failure, and can a restored database reproduce the original order totals?

[Incident evidence](docs/evidence/README.md) · [Operations guide](docs/OPERATIONS.md) · [Vietnamese setup and runbook](README.vi.md)

## Operations dashboard

[Read-only dashboard guide](docs/OPERATIONS.md) · [Application outage captured live](docs/evidence/operations-outage.png) · [Mobile view](docs/evidence/operations-390.png)

![Live system sample after application recovery](docs/evidence/operations-1440.png)

The dashboard remains accessible through Nginx during a Java outage. It displays current service checks alongside historical alerts, database connections, resource usage, scheduled jobs, certificate expiry and the latest verified restore.

## Recovery results

On 31 December 2026, backup `20261231T105736Z` restored into a new PostgreSQL database. A second restore after the VM restarted reproduced the same counts and total.

| Check | Observed result |
| --- | --- |
| Orders / line items / status events | 10,004 / 40,006 / 40,010 |
| Customer and material records | 1,000 customers and 500 materials |
| Total across all order states | VND 2,505,001,900 |
| Orphan references | 0 |
| Database creation and restore | 600 ms on the backup run, 2,241 ms on the repeat run |
| Off-VM copy | Windows Task Scheduler exit 0, both SHA-256 checks passed |
| Application tests | 7 passed, covering order rules, transaction rollback and filtered queries |

These measurements include database creation and `pg_restore` only. They exclude incident detection, infrastructure recovery, integrity checks and returning users to service.

## How it works

```mermaid
flowchart LR
  W[Windows client] -->|HTTPS 443| N[Nginx TLS]
  N -->|loopback 8080| A[Spring Boot / Java 21]
  A -->|loopback SCRAM| P[(PostgreSQL 16)]
  W -->|SSH public key| V[Rocky Linux VM]
  T[systemd timers] --> M[Health checks and daily report]
  M --> J[journald]
  T --> D[Read-only snapshot every 30 seconds]
  D -->|Allowlisted JSON| N
  T --> B[Backup job]
  P -->|Shared snapshot| B
  B --> C[Dump and SHA-256 manifest]
  C --> R[(Isolated restore)]
  R -->|Counts, value and references match| S[Verified backup]
  S -->|SCP pull| W
```

- **Host controls.** SELinux remains enforcing. Firewalld allows SSH, HTTP and HTTPS. Nginx redirects HTTP to HTTPS. Java runs as a non-login account.
- **Recovery.** At 00:10 and 12:10 Vietnam time, [backup.sh](scripts/backup.sh) exports a snapshot shared by the dump and [reference queries](scripts/stats.sql). [restore.sh](scripts/restore.sh) checks the manifest, restores into a disposable database and compares five table counts, order value and orphan references. Only a verified run advances the success marker. Local retention is seven days.
- **Monitoring.** [Health checks](scripts/health-check.sh) run every five minutes. They test local and proxied HTTP, database access, services, storage, certificate validity and backup freshness. Failed probes emit error-level journal entries.
- **Application.** The [order workspace](docs/evidence/ui-1440.png) supports customer and material management, status transitions and history. A daily job reports completed sales. The service locks the order during transitions and commits status and history together.

## Incident case studies

[L1/L2 register and escalation policy](docs/incidents/README.md) · [Live closure checks](docs/evidence/closure.png)

Each drill ran on the lab VM. Reports include timestamped transcripts and console evidence. Operator identifiers are redacted. INC-004 uses a console replay of the first transcript.

| Report | User impact | Decisive observation | Recovery |
| --- | --- | --- | --- |
| [INC-001](docs/incidents/INC-001.md) | API unavailable | Nginx logged a refused upstream connection | Restarted Java and waited for HTTPS 200 |
| [INC-002](docs/incidents/INC-002.md) | Order submission failed | PostgreSQL stopped responding while Java stayed active | Restored database access and submitted the same payload |
| [INC-003](docs/incidents/INC-003.md) | TLS clients rejected the site | Certificate SAN named another host | Restored the matching certificate and verified trust |
| [INC-004](docs/incidents/INC-004.md) | Scheduled recovery point missed | Backup account lacked write access | Repaired permissions and verified a fresh restore |
| [INC-005](docs/incidents/INC-005.md) | Test volume rejected writes | Loopback full, root filesystem at 11% | Freed test blocks and verified read-back |
| [INC-006](docs/incidents/INC-006.md) | Release returned 502 | Java was healthy on 8081 while Nginx used 8080 | Rolled back the JAR and checked HTTPS |

## Reproduce the checks

Use JDK 21 and the Maven wrapper for the local tests. The remaining commands assume the [prepared lab VM](README.vi.md) with its private CA and local hostname.

```bash
(cd app && ./mvnw test)
curl -fsS --cacert /etc/orderops/ca.crt https://orderops.lab/actuator/health
systemctl list-timers 'orderops*'
sudo journalctl -u orderops-backup -n 12 --no-pager
sudo journalctl -u orderops-watch -n 12 --no-pager
```

The [HTTPS smoke test](scripts/smoke.py) writes one completed lab order. The [deployment scripts](scripts/deploy.sh) switch versioned JARs and check the public health endpoint. [Rollback](scripts/rollback.sh) requires a compatible schema.

## Scope and limitations

The lab uses synthetic records on one VirtualBox VM with 2 vCPUs and 4 GB RAM. It contains no SAP installation or customer production data. AI tools assisted with implementation, testing and documentation.

The sales API permits writes without login. Keep the lab on a trusted network. The Windows copy depends on an interactive user session and shares the physical host with the VM. The lab does not provide independent disaster recovery, high availability or a production SLA.
