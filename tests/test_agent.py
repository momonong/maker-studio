"""Synthetic protocol fixtures. No service, credentials or local CAD engine needed."""
import base64
from contextlib import redirect_stderr, redirect_stdout
import io
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import MagicMock, patch

from studio import agent


REQUEST = {"model": None, "commands": [{"op": "create", "kind": "box"},
                                      {"op": "export", "format": "step"}]}
JOB = {"id": "ab" * 16, "state": "queued", "position": 1}
RESULT = {"model": {"kind": "box"}, "events": [], "files": {"step": "Q0FE"}}


def response(status, obj):
    reply = MagicMock(status=status)
    reply.__enter__.return_value = reply
    reply.read.return_value = json.dumps(obj).encode()
    return reply


class AgentTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.output = self.root / "new"
        self.request = self.root / "input.json"
        self.request.write_text(json.dumps(REQUEST))
        self.secret = self.root / "fixture"
        self.login = {"username": "測試", "password": "fixture-only"}
        self.secret.write_text(json.dumps(self.login))
        self.secret.chmod(0o600)
        tls = patch.object(agent.http.client, "HTTPSConnection")
        self.tls = tls.start()
        self.addCleanup(tls.stop)
        self.conn = self.tls.return_value
        sleep = patch.object(agent.time, "sleep")
        self.sleep = sleep.start()
        self.addCleanup(sleep.stop)

    def cli(self):
        stdout, stderr = io.StringIO(), io.StringIO()
        with redirect_stdout(stdout), redirect_stderr(stderr):
            rc = agent.main(["--cjscope", str(self.request), str(self.output),
                             "--credentials-file", str(self.secret)])
        self.assertNotIn(self.login["password"], stdout.getvalue() + stderr.getvalue())
        return rc, stdout.getvalue(), stderr.getvalue()

    @unittest.skipUnless(os.name == "posix", "POSIX file mode")
    def test_submit_once_poll_and_export(self):
        self.conn.getresponse.side_effect = [response(202, JOB), response(202, dict(JOB, state="running")),
                                             response(200, RESULT)]
        rc, out, err = self.cli()
        self.assertEqual((rc, err), (0, ""))
        self.assertEqual((self.output / "receipt.json").read_text(), out)
        self.assertEqual(json.loads(out), {"model": RESULT["model"], "events": [], "exports": ["part.step"]})
        self.assertEqual((self.output / "part.step").read_bytes(), b"CAD")
        self.assertEqual(json.loads((self.output / "part.maker.json").read_text()), RESULT["model"])
        calls = self.conn.request.call_args_list
        path = "/api/jobs/" + JOB["id"]
        self.assertEqual([call.args for call in calls], [("POST", "/api/jobs"), ("GET", path), ("GET", path)])
        self.assertEqual(json.loads(calls[0].kwargs["body"]), REQUEST)
        for call in self.tls.call_args_list:
            self.assertEqual(call.args, ("maker.momonong.me",))
        for call in calls:
            headers = call.kwargs["headers"]
            self.assertEqual(headers["Origin"], "https://maker.momonong.me")
            self.assertEqual(headers["X-Maker-Compute"], "cjscope")
            self.assertEqual(headers["Content-Type"], "application/json")
            self.assertEqual(headers["Authorization"], "Basic " + base64.b64encode(
                f'{self.login["username"]}:{self.login["password"]}'.encode()).decode())

    @unittest.skipUnless(os.name == "posix", "POSIX file mode")
    def test_preflight(self):
        self.secret.chmod(0o640)
        self.assertEqual(self.cli()[0], 1)
        self.secret.chmod(0o600)
        self.secret = self.root / "link"
        self.secret.symlink_to(self.root / "fixture")
        self.assertEqual(self.cli()[0], 1)
        self.secret = self.root / "fixture"
        self.request.write_bytes(b" " * 65536 + json.dumps(REQUEST).encode())
        self.assertEqual(self.cli()[0], 1)
        self.request.write_text(json.dumps(REQUEST))
        self.output.mkdir()
        self.assertEqual(self.cli()[0], 1)
        self.tls.assert_not_called()

    def test_no_retry_redirect_or_untrusted_id(self):
        for reply in (response(307, {"error": self.login["password"]}),
                      response(503, {"error": self.login["password"]}),
                      response(202, dict(JOB, id="../../other"))):
            self.conn.getresponse.return_value = reply
            self.conn.request.reset_mock()
            with self.assertRaises(agent.AgentError) as raised:
                agent.execute_cjscope(REQUEST, **self.login)
            self.assertNotIn(self.login["password"], str(raised.exception))
            self.conn.request.assert_called_once()

    def test_cancel_on_interrupt_and_timeout_even_if_delete_fails(self):
        for failure in (KeyboardInterrupt, TimeoutError):
            self.conn.request.reset_mock()
            self.conn.getresponse.side_effect = [response(202, JOB), OSError()]
            self.sleep.side_effect = failure
            with self.assertRaises(failure):
                agent.execute_cjscope(REQUEST, **self.login)
            self.assertEqual([call.args for call in self.conn.request.call_args_list],
                             [("POST", "/api/jobs"), ("DELETE", "/api/jobs/" + JOB["id"])])

    def test_response_cap_and_untrusted_files(self):
        self.conn.getresponse.return_value = response(202, JOB)
        with patch.object(agent, "MAX_RESPONSE", 10), self.assertRaises(agent.AgentError):
            agent.execute_cjscope(REQUEST, **self.login)
        self.conn.getresponse.return_value.read.assert_called_once_with(11)
        for files in ({"step": "@@@"}, {"../../out": "Q0FE"}):
            with self.assertRaises((ValueError, agent.AgentError)):
                agent._save(dict(RESULT, files=files), self.output)
            self.assertFalse(self.output.exists())
