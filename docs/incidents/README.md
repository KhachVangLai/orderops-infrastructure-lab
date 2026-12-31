# Incident register · OrderOps lab

Six controlled exercises on 31 December 2026. Impact, priority and support ownership below are a retrospective training model. No customer ticket, real escalation, staffed service desk or production SLA is implied.

| Ticket | Severity | Priority | First observed | Recovery evidence | Proposed L2 owner |
|---|---|---|---|---|---|
| [INC-001 · Order API unavailable](INC-001.md) | S1 | P1 | 17:30:06 | 17:30:12 | Application operations |
| [INC-002 · Order creation failed](INC-002.md) | S1 | P1 | 17:36:23 | 17:36:26 | Database operations |
| [INC-003 · TLS hostname mismatch](INC-003.md) | S1 | P1 | 17:30:45 | 17:30:47 | Infrastructure / PKI |
| [INC-004 · Scheduled backup failed](INC-004.md) | S2 | P2 | 17:30:32 | 17:30:36 | Database / storage operations |
| [INC-005 · Isolated test volume full](INC-005.md) | S3 | P3 | 17:36:35 | 17:36:35 | Linux / storage operations |
| [INC-006 · Unhealthy application release](INC-006.md) | S1 | P1 | 17:35:39 | 17:35:59 | Release / application operations |

All six drills were resolved. Times are ICT (UTC+7) from the first run. The first observation uses the first recorded failing probe or journal event. Recovery uses the successful check timestamp. Some curl times mark the start of a successful request. Do not derive an SLA, outage duration or MTTR from these samples. Five console images show repeat exercises. INC-004 displays a redacted replay of the first transcript. Shell traces may omit redirections and should not be executed as scripts.

## Triage policy

Severity describes observed scope. S1 blocks a core workflow, S2 removes a protection or substantially degrades service, S3 is isolated impact, S4 is informational. Priority describes urgency. P1 warrants immediate escalation for a blocked workflow without a safe workaround or an unavailable required restore. P2 calls for prompt attention before the next recovery point is missed. P3 allows controlled remediation within an isolated scope. P4 covers planned follow-up.

1. **L1** records time, affected task, extent, last known success, symptom and safe read-only checks. Check service readiness and recent changes. Keep credentials, customer payloads and raw sensitive logs out of the ticket.
2. **L2** confirms the failing dependency, evaluates risk and carries out the authorized fix. Stop changes if data integrity or rollback safety is uncertain.
3. **Handoff** includes ticket ID, priority, impact, observation time, failed check, redacted evidence, actions already taken and the requested decision. Assign the technical owner and agree on the next update with the business contact.
4. **Closure** requires a successful check at the failing layer, evidence, restored temporary settings and a prevention action. In production also obtain functional confirmation from the affected team.

[Isolated JVM outage (INC-001 scenario)](../evidence/operations-outage.png) · [Recovered service](../evidence/operations-1440.png) · [All console captures](../evidence/README.md)

## Post-drill verification

[Live console, 18:16:17–20 ICT](../evidence/closure.png). The post-deployment checks read both recovery orders, verified TLS and application readiness, restored backup 20261231T111311Z in 1,043 ms with no orphan records, checked host storage and identified the current release. This is a later service check. See [INC-006](INC-006.md) for the original rollback and [INC-005](INC-005.md) for loopback cleanup.
