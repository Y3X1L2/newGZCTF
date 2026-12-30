"""Recover the outbound, single-peer wg-gzctf tunnel after a stale UDP mapping."""

import json
import re
import subprocess
import sys
import time
from pathlib import Path

INTERFACE = "wg-gzctf"
GATEWAY = "10.250.0.1"
CONFIG = Path("/etc/wireguard/wg-gzctf.conf")
STATE = Path("/run/gzctf-wg-recovery/state")
STALE_SECONDS = 210
COOLDOWN_SECONDS = 300


def output(*args):
    return subprocess.check_output(args, text=True, timeout=5).strip()


def peer_field(field):
    # Never request a config dump. Only the selected public field is needed.
    rows = output("wg", "show", INTERFACE, field).splitlines()
    if len(rows) != 1:
        raise ValueError("expected a single client peer")
    return rows[0].split("\t", 1)


def check_client():
    with CONFIG.open() as config:
        if any(re.match(r"^\s*ListenPort\s*=", line, re.I) for line in config):
            raise ValueError("fixed listen port")
    peer, keepalive = peer_field("persistent-keepalive")
    if not 0 < int(keepalive) <= 60:
        raise ValueError("expected an active client keepalive")
    link, = json.loads(output("ip", "-j", "link", "show", "dev", INTERFACE))
    if "UP" not in link["flags"]:
        raise ValueError("interface down")
    route, = json.loads(output("ip", "-j", "route", "get", GATEWAY))
    if route["dev"] != INTERFACE:
        raise ValueError("gateway route changed")
    return peer


def fresh(peer):
    current, timestamp = peer_field("latest-handshakes")
    if current != peer:
        raise ValueError("peer changed")
    return int(timestamp) > 0 and time.time() - int(timestamp) < STALE_SECONDS


def reachable(count):
    result = subprocess.run(
        ["ping", "-n", "-I", INTERFACE, "-c", str(count), "-W", "2", GATEWAY],
        stdout=subprocess.DEVNULL, timeout=count + 5,
    )
    if result.returncode not in (0, 1):
        raise ValueError("probe failed to run")
    return result.returncode == 0


def recover():
    peer = check_client()
    # Monotonic time in /run survives oneshot exits and resets on boot.
    now = time.monotonic()
    previous = json.loads(STATE.read_text()) if STATE.exists() else {}
    if fresh(peer) or reachable(3) or fresh(peer):
        if "missed" in previous:
            STATE.unlink()
        return
    if now - previous.get("rotated", -COOLDOWN_SECONDS) < COOLDOWN_SECONDS:
        return
    missed = previous.get("missed")
    if missed is None or now - missed > 150:
        STATE.write_text(json.dumps({"missed": now}))
        print("Stale handshake and no tunnel reply. Confirming on the next check.")
        return
    if now - missed < 45 or check_client() != peer or fresh(peer):
        return
    STATE.write_text(json.dumps({"rotated": now}))
    output("wg", "set", INTERFACE, "listen-port", "0")
    if reachable(10) or fresh(peer):
        print("Tunnel recovered after UDP source port rotation.")
    else:
        print("Tunnel still unavailable after rotation. Retry limited to once per five minutes.")
        return 1


if __name__ == "__main__":
    try:
        sys.exit(recover())
    except (OSError, ValueError, KeyError, subprocess.SubprocessError) as exc:
        print(f"WireGuard check failed ({type(exc).__name__}). Check client configuration and tools.", file=sys.stderr)
        sys.exit(1)
