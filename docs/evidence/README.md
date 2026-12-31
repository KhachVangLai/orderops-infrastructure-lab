# Operational evidence

The console captures and closure check date from 31 December 2026. The English browser screenshots date from 1 January 2027. Times use ICT (UTC+7) unless marked UTC.

## Console captures

VirtualBox captured the Rocky Linux console on tty3. Five images show repeat drills. INC-004 shows a replay of the first transcript with the operator group redacted. The shell helpers `health` and `post` use the lab CA to call `GET /actuator/health` and `POST /orders` over HTTPS.

| Report | Console image | What to check |
| --- | --- | --- |
| [INC-001](../incidents/INC-001.md) | [17:52:30–17:52:39](INC-001.png) | Upstream connection refusal, then HTTP 200 |
| [INC-002](../incidents/INC-002.md) | [17:51:18–17:51:24](INC-002.png) | Failed database connection, then order 10003 |
| [INC-003](../incidents/INC-003.md) | [17:51:26–17:51:28](INC-003.png) | Wrong DNS SAN replaced by the expected hostname |
| [INC-004](../incidents/INC-004.md) | [17:30:29–17:30:36 · replay](INC-004.png) | Permission failure followed by a verified 258 ms restore |
| [INC-005](../incidents/INC-005.md) | [17:51:40–17:51:41](INC-005.png) | Loopback usage fell from 100% to 1% while root stayed at 11% |
| [INC-006](../incidents/INC-006.md) | [17:51:43–17:52:19](INC-006.png) | Healthy listener on the wrong port and restoration of the previous JAR |

[Incident register and triage policy](../incidents/README.md) · [Post-deployment checks at 18:16](closure.png)

## Order workspace

[Desktop, light](ui-1440.png) · [Desktop, dark](ui-1280.png) · [Phone viewport](ui-390.png)

![Order 10004 with its two line items and status history](ui-1440.png)

Playwright ran headless Chromium on Windows. A Node HTTPS adapter verified the lab CA and forwarded requests to an isolated Nginx instance over an SSH tunnel. The workspace used a restored PostgreSQL database. Screenshots show the list before the write tests.

- Tested pagination, search, filtering, adding and removing items, and creating, editing and deleting temporary customer and material records. Created order #10005 for VND 200, confirmed it, marked it delivered and completed it. Reloaded the page to check persistence.
- Checked widths of 320, 390, 768, 1024, 1280 and 1440 pixels. No horizontal overflow appeared on the order list.
- Automated axe-core checks with the `wcag2a`, `wcag2aa` and `wcag21aa` tags found no violations in the three captured list views. These checks did not cover every dialog or assistive technology.

The filterable list design draws on [Vantra on Awwwards](https://www.awwwards.com/sites/vantra-featured-template).

## Operations dashboard

[Recovered services](operations-1440.png) · [Phone viewport](operations-390.png) · [JVM outage](operations-outage.png) · [Test conditions](../OPERATIONS.md)
