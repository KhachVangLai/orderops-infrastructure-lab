"""Fixed, read-only probes. Publish only allowlisted fields, never raw journal text."""
import json
import os
from pathlib import Path
import re
import ssl
import subprocess
import tempfile
import time
import urllib.request

ROOT = Path("/var/backups/orderops")
OUT = Path("/var/www/orderops-ops")
UNITS = ["nginx", "orderops", "postgresql"]
JOBS = ["watch", "backup", "report"]
TAGS = ["orderops-health", "orderops-health-check.sh", "orderops-backup.sh",
        "orderops-restore.sh", "orderops-disk-monitor.sh", "orderops-cert-check.sh",
        "orderops-activate.sh", "orderops-deploy.sh"]


def command(*args):
    return subprocess.check_output(args, text=True, timeout=6, stderr=subprocess.DEVNULL).strip()


def probe(fn):
    try:
        return fn()
    except (OSError, ValueError, KeyError, IndexError, subprocess.SubprocessError) as exc:
        print(fn.__name__, type(exc).__name__, flush=True)
        return None


def cpu():
    def counters():
        parts = list(map(int, Path("/proc/stat").read_text().splitlines()[0].split()[1:9]))
        return sum(parts), parts[3] + parts[4]
    a, idle = counters()
    time.sleep(1)
    b, idle2 = counters()
    return round(100 * (1 - (idle2 - idle) / max(b - a, 1)), 1)


def resources():
    mem = {r.split(':')[0]: int(r.split()[1]) for r in Path('/proc/meminfo').read_text().splitlines()}
    disk = os.statvfs('/var/lib/pgsql')
    return dict(cpu=cpu(), load=os.getloadavg()[0], cores=os.cpu_count(),
                memory=mem["MemTotal"], available=mem["MemAvailable"],
                swap=mem["SwapTotal"], freeSwap=mem["SwapFree"],
                disk=disk.f_blocks * disk.f_frsize, free=disk.f_bavail * disk.f_frsize,
                inodes=disk.f_files, freeInodes=disk.f_favail)


def database():
    result = command("runuser", "-u", "postgres", "--", "psql", "-XAt", "-v", "ON_ERROR_STOP=1",
                     "orderops", "-c", """select pg_database_size(current_database()), count(*),
                     count(*) filter (where state='active') from pg_stat_activity
                     where datname=current_database() and pid<>pg_backend_pid()""")
    size, connections, active = map(int, result.split('|'))
    return dict(size=size, connections=connections, active=active)


def health():
    with urllib.request.urlopen("https://orderops.lab/actuator/health",
            context=ssl.create_default_context(cafile="/etc/orderops/ca.crt"), timeout=4) as r:
        return r.status == 200 and json.load(r)["status"] == "UP"


def certificate():
    # Inspect the served leaf even if the trust check fails in health().
    pem = ssl.get_server_certificate(("orderops.lab", 443), timeout=4)
    line = subprocess.check_output(["openssl", "x509", "-noout", "-enddate"],
                                   text=True, input=pem, timeout=3)
    return int(ssl.cert_time_to_seconds(line.strip().split("=", 1)[1]))


def backup():
    stamp = int((ROOT / "last").read_text())
    directory = max(p for p in ROOT.iterdir() if re.fullmatch(r"\d{8}T\d{6}Z", p.name))
    raw = (directory / "metrics").read_text()
    ms = int(raw.split()[0].split("=")[1])
    return dict(id=directory.name, verified=stamp, ms=ms)


def jobs():
    timers = json.loads(command("systemctl", "list-timers", "--all", "orderops-*.timer", "-o", "json"))
    entries = {t["unit"]: t for t in timers}
    result = []
    for name in JOBS:
        unit = "orderops-" + name
        t = entries.get(unit + ".timer", {})
        props = command("systemctl", "show", unit + ".service", "-p", "Result",
                        "-p", "ExecMainExitTimestamp", "-p", "ActiveState")
        props = dict(line.split("=", 1) for line in props.splitlines())
        end = props["ExecMainExitTimestamp"]
        last = int(command("date", "-d", end, "+%s")) if end else None
        status = props["Result"] if last or props["Result"] != "success" else "unknown"
        if props["ActiveState"] == "activating":
            status = "running"
        if command("systemctl", "show", unit + ".timer", "-p", "ActiveState", "--value") != "active":
            status = "stopped"
        result.append(dict(name=name, result=status, last=last, next=(t.get("next") or 0)//1000000))
    return result


def alerts():
    labels = {
        "failed: systemctl is-active orderops": "Spring Boot",
        "failed: systemctl is-active nginx": "Nginx",
        "failed: systemctl is-active postgresql": "PostgreSQL",
        "failed: probe http://127.0.0.1:8080/actuator/health": "Actuator local",
        "failed: probe https://orderops.lab/actuator/health": "HTTPS",
        "failed: fresh": "Backup > 24h",
        "health degraded": "Health check",
    }
    args = [arg for tag in TAGS for arg in ("-t", tag)]
    rows = command("journalctl", "-b", "-p", "err", "-n", "5", "--no-pager", "-o", "json",
                   "--output-fields=SYSLOG_IDENTIFIER,MESSAGE", *args)
    records = [json.loads(line) for line in rows.splitlines()]
    return [dict(source=labels.get(str(r.get("MESSAGE")), r["SYSLOG_IDENTIFIER"]),
                 at=int(r["__REALTIME_TIMESTAMP"])//1000000)
            for r in reversed(records) if r["SYSLOG_IDENTIFIER"] in TAGS]


def main():
    data = {fn.__name__: probe(fn) for fn in (resources, database, certificate, health, backup, jobs, alerts)}
    data["services"] = {s: probe(lambda: command("systemctl", "show", s, "-p", "ActiveState", "--value"))
                        for s in UNITS}
    data["at"] = int(time.time())
    with tempfile.NamedTemporaryFile(mode="w", dir=OUT, delete=False) as f:
        json.dump(data, f)
    os.chmod(f.name, 0o640)
    os.replace(f.name, OUT / "snapshot.json")


if __name__ == "__main__":
    main()
