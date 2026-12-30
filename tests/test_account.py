from base64 import b64encode
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import os
from pathlib import Path
from secrets import token_urlsafe
import socket
from tempfile import TemporaryDirectory
from unittest import TestCase, mock

from studio import account, enroll


def basic(login):
    return b'Basic ' + b64encode(login)


class AccountTests(TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.state = self.root / 'state'
        self.state.mkdir(mode=0o700)
        self.old = b'bootstrap:' + token_urlsafe(24).encode()
        self.new = 'maker:測試:'.encode() + token_urlsafe(24).encode()
        self.verifier = sha256(basic(self.old)).digest()
        self.accounts = account.Accounts(self.verifier, self.state, bootstrap_user=b'bootstrap')

    def test_once_only_over_local_socket(self):
        self.assertTrue(self.accounts.authenticate(basic(self.old)))
        self.assertFalse(self.accounts.authenticate(basic(self.new)))
        path = self.root / 'enroll.sock'
        worker = self.accounts.start_enrollment(path, os.getuid())
        with socket.socket(socket.AF_UNIX, socket.SOCK_SEQPACKET) as client:
            client.settimeout(10)
            client.connect(str(path))
            self.assertTrue(client.recv(32) == b'READY')
            client.sendall(self.new)
            self.assertTrue(client.recv(32) == b'OK')
        worker.join(3)
        self.assertFalse(worker.is_alive())
        self.assertFalse(path.exists())
        self.assertFalse(self.accounts.authenticate(basic(self.old)))
        self.assertTrue(self.accounts.authenticate(basic(self.new)))
        saved = self.state / 'enrolled' / 'login'
        self.assertEqual(saved.stat().st_mode & 0o777, 0o600)
        self.assertFalse(self.new.split(b':', 1)[1] in saved.read_bytes())
        restarted = account.Accounts(self.verifier, self.state, bootstrap_user=b'bootstrap')
        self.assertIsNone(restarted.start_enrollment(path, os.getuid()))
        self.assertFalse(path.exists())
        self.assertEqual(restarted._enroll(self.new + b'x'), b'CLOSED')
        self.assertFalse(restarted.authenticate(basic(self.old)))
        self.assertTrue(restarted.authenticate(basic(self.new)))
        saved.unlink()
        self.assertFalse(restarted.authenticate(basic(self.new)))
        self.assertFalse(restarted.authenticate(basic(self.old)))
        with self.assertRaises(OSError):
            account.Accounts(self.verifier, self.state, bootstrap_user=b'bootstrap')

    def test_wrong_peer_and_invalid_input(self):
        server, client = socket.socketpair(socket.AF_UNIX, socket.SOCK_SEQPACKET)
        with server, client:
            client.settimeout(3)
            self.accounts._handle(server, os.getuid() + 1)
            self.assertTrue(client.recv(32) == b'DENIED')
        for invalid in (b'', b'x:a', b'bad name:' + self.new, b'x:' + b' ' * 40,
                        self.new + b'\x00', self.new + b'\xff', self.new * 50):
            self.assertEqual(self.accounts._enroll(invalid), b'INVALID')
        self.assertEqual(self.accounts._enroll(self.old), b'REUSED')
        self.assertEqual(self.accounts._enroll(b'x:' + self.old.split(b':')[1]), b'REUSED')
        self.assertTrue(self.accounts.authenticate(basic(self.old)))

    def test_failure_during_publish_disables_bootstrap(self):
        with mock.patch.object(account.os, 'link', side_effect=OSError):
            with self.assertRaises(OSError):
                self.accounts._enroll(self.new)
        self.assertFalse(self.accounts.authenticate(basic(self.old)))
        self.assertFalse(self.accounts.authenticate(basic(self.new)))
        with self.assertRaises(OSError):
            account.Accounts(self.verifier, self.state, bootstrap_user=b'bootstrap')

    def test_concurrent_requests_cache_and_failure_limit(self):
        # Stub only this test's KDF to check call counts without expensive repeated work.
        def derive(login, salt):
            return sha256(salt + login).digest()

        with mock.patch.object(account, '_derive', side_effect=derive) as kdf, \
             mock.patch.object(account, 'monotonic', return_value=1000) as now:
            self.assertEqual(self.accounts._enroll(self.new), b'OK')
            auth = self.accounts.authenticate
            with ThreadPoolExecutor(max_workers=3) as pool:
                self.assertTrue(all(pool.map(auth, [basic(self.new)] * 10)))
            self.assertEqual(kdf.call_count, 2)
            for bad in (b'', b'Basic !', b'Bearer nope', b'Basic ' + b'x' * 2000):
                self.assertFalse(auth(bad))
            for i in range(8):
                self.assertFalse(auth(basic(self.new + bytes([i]))))
            self.assertEqual(kdf.call_count, 7)
            self.assertTrue(auth(basic(self.new)))
            self.assertEqual(kdf.call_count, 7)
            now.return_value += 301
            self.assertTrue(auth(basic(self.new)))
            self.assertEqual(kdf.call_count, 8)

    def test_no_stdin_password_fallback(self):
        with mock.patch.object(enroll.sys, 'stdin') as stream, \
             mock.patch.object(enroll.getpass, 'getpass') as prompt:
            stream.isatty.return_value = False
            with self.assertRaises(SystemExit):
                enroll.main()
            prompt.assert_not_called()

    def test_interactive_client_no_echo(self):
        import pty
        import select
        import subprocess
        import sys
        import termios
        path = self.root/'enroll.sock'
        worker = self.accounts.start_enrollment(path,os.getuid())
        master, slave = pty.openpty()
        self.addCleanup(os.close,master)
        self.addCleanup(os.close,slave)
        code = 'import sys; from studio import enroll; enroll.SOCKET=enroll.Path(sys.argv[1]); enroll.main()'
        new = token_urlsafe(32).encode()
        with subprocess.Popen([sys.executable,'-B','-c',code,str(path)],stdin=slave,stdout=slave,
                              stderr=slave,start_new_session=True) as child:
            try:
                seen = b''
                for i,answer in enumerate([b'',new,new],1):
                    while seen.count('▶'.encode()) < i:
                        self.assertTrue(select.select([master],[],[],5)[0])
                        seen += os.read(master,4096)
                    if i>1:
                        self.assertFalse(termios.tcgetattr(slave)[3] & termios.ECHO)
                    os.write(master,answer+b'\n')
                self.assertEqual(child.wait(10),0)
                while select.select([master],[],[],.05)[0]:
                    seen += os.read(master,4096)
                self.assertTrue(new not in seen and '設定完成'.encode() in seen)
            finally:
                if child.poll() is None:
                    child.kill()
        worker.join(2)
        self.assertTrue(self.accounts.authenticate(basic(enroll.getpwuid(os.getuid()).pw_name.encode() + b':' + new)))
