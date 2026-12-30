import io
import json
import subprocess
import tempfile
import unittest
from contextlib import ExitStack, redirect_stdout
from pathlib import Path
from unittest.mock import patch

import recover_wireguard as wg


class RecoveryTest(unittest.TestCase):
    def setUp(self):
        stack = ExitStack()
        self.addCleanup(stack.close)
        root = Path(stack.enter_context(tempfile.TemporaryDirectory()))
        stack.enter_context(redirect_stdout(io.StringIO()))
        stack.enter_context(patch.object(wg, "CONFIG", root / "wg.conf"))
        stack.enter_context(patch.object(wg, "STATE", root / "state"))
        wg.CONFIG.write_text("[Interface]\nAddress=10.250.0.2/24\n")
        self.clock = stack.enter_context(patch.object(wg.time, "monotonic", return_value=1000))
        stack.enter_context(patch.object(wg.time, "time", return_value=2000))
        self.handshake = "peer\t0"
        self.route = wg.INTERFACE
        self.keepalive = "peer\t25"
        self.rotations = 0
        stack.enter_context(patch.object(wg, "output", side_effect=self.output))
        self.run = stack.enter_context(patch.object(wg.subprocess, "run"))
        self.run.return_value.returncode = 1

    def output(self, *args):
        if args == ("wg", "show", wg.INTERFACE, "latest-handshakes"):
            return self.handshake
        if args == ("wg", "show", wg.INTERFACE, "persistent-keepalive"):
            return self.keepalive
        if args == ("ip", "-j", "link", "show", "dev", wg.INTERFACE):
            return '[{"flags":["UP"]}]'
        if args == ("ip", "-j", "route", "get", wg.GATEWAY):
            return json.dumps([{"dev": self.route}])
        if args == ("wg", "set", wg.INTERFACE, "listen-port", "0"):
            self.rotations += 1
            return ""
        self.fail(f"Unexpected operation: {args}")

    def test_recent_handshake_does_not_probe_or_rotate(self):
        self.handshake = "peer\t1800"
        wg.recover()
        self.run.assert_not_called()
        self.assertEqual(self.rotations, 0)

    def test_reply_clears_miss_even_when_handshake_is_old(self):
        self.handshake = "peer\t1500"
        wg.recover()
        self.clock.return_value += 60
        self.run.return_value.returncode = 0
        wg.recover()
        self.assertFalse(wg.STATE.exists())
        self.assertEqual(self.rotations, 0)

    def test_probe_refreshing_handshake_prevents_rotation(self):
        wg.recover()
        self.clock.return_value += 60
        def refresh(*args, **kwargs):
            self.handshake = "peer\t1999"
            return subprocess.CompletedProcess(args, 1)
        self.run.side_effect = refresh
        wg.recover()
        self.assertEqual(self.rotations, 0)

    def test_two_checks_rotate_once_and_confirm_recovery(self):
        wg.recover()
        self.assertEqual(self.rotations, 0)
        self.clock.return_value += 60
        self.run.side_effect = [subprocess.CompletedProcess([], code) for code in (1, 0)]
        self.assertIsNone(wg.recover())
        self.assertEqual(self.rotations, 1)

    def test_persistent_outage_cools_down_and_retries(self):
        for now in (1000, 1010, 1200):
            self.clock.return_value = now
            wg.recover()
            self.assertEqual(self.rotations, 0)
        self.clock.return_value = 1260
        self.assertEqual(wg.recover(), 1)
        for now in (1320, 1559, 1560):
            self.clock.return_value = now
            wg.recover()
            self.assertEqual(self.rotations, 1)
        self.clock.return_value = 1620
        self.assertEqual(wg.recover(), 1)
        self.assertEqual(self.rotations, 2)

    def test_fixed_port_multiple_peers_and_wrong_route_are_rejected(self):
        wg.CONFIG.write_text("[Interface]\n  ListenPort = 51820\n")
        with self.assertRaises(ValueError):
            wg.recover()
        wg.CONFIG.write_text("[Interface]\n")
        for self.keepalive in ("", "peer\t0", "peer\t25\nother\t25"):
            with self.assertRaises(ValueError):
                wg.recover()
        self.keepalive = "peer\t25"
        self.route = "eth0"
        with self.assertRaises(ValueError):
            wg.recover()
        self.assertEqual(self.rotations, 0)

    def test_probe_tool_error_does_not_rotate(self):
        self.run.return_value.returncode = 2
        with self.assertRaises(ValueError):
            wg.recover()
        self.assertEqual(self.rotations, 0)
