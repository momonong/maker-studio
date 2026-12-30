"""One local account. The bootstrap verifier is valid only in an empty state directory."""
from base64 import b64decode, b64encode
from collections import deque
from hashlib import scrypt, sha256
import hmac
import os
from pathlib import Path
import re
from secrets import compare_digest, token_bytes
import socket
import struct
from tempfile import NamedTemporaryFile
from threading import Lock, Thread
from time import monotonic

_MAGIC = b'MS1'
_PEER = struct.Struct('3i')
_MAX = 64 + 1 + 512


def _derive(login, salt):
    # Version 1 binds the complete UTF-8 user:password pair to the same verifier.
    return scrypt(login, salt=salt, n=2**17, r=8, p=1, maxmem=160 << 20, dklen=32)


def _sync_dir(directory):
    fd = os.open(directory, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


class Accounts:
    def __init__(self, bootstrap_verifier: bytes, state: Path, *, bootstrap_user: bytes):
        if len(bootstrap_verifier) != 32 or state.stat().st_mode & 0o077:
            raise ValueError('Invalid bootstrap verifier or non-private state directory')
        self._bootstrap_user = bootstrap_user
        self._state = state
        self._file = state / 'enrolled' / 'login'
        self._bootstrap = bootstrap_verifier if not any(state.iterdir()) else None
        if self._bootstrap is None:
            self._read()  # Incomplete or damaged state must never re-enable bootstrap.
        self._lock = Lock()
        self._key = token_bytes(32)
        self._cached = b''
        self._expiry = 0.0
        self._failures = deque()

    def _read(self):
        with self._file.open('rb') as stream:
            record = stream.read(52)
        if len(record) != 51 or not record.startswith(_MAGIC):
            raise ValueError('Invalid Maker Studio account record')
        return record

    def authenticate(self, raw_auth_header: bytes) -> bool:
        if not raw_auth_header or len(raw_auth_header) > 1024:
            return False
        # One process, multiple Waitress threads. Serialize cold misses and publication.
        with self._lock:
            try:
                if self._bootstrap is not None:
                    if not any(self._state.iterdir()):
                        return compare_digest(sha256(raw_auth_header).digest(), self._bootstrap)
                    self._bootstrap = None
                scheme, _, payload = raw_auth_header.partition(b' ')
                if scheme.lower() != b'basic':
                    return False
                login = b64decode(payload, validate=True)
                if len(login) > _MAX or b':' not in login:
                    return False
                record = self._read()
                tag = hmac.digest(self._key, record + login, 'sha256')
                now = monotonic()
                if now < self._expiry and compare_digest(tag, self._cached):
                    return True
                while self._failures and self._failures[0] <= now - 30:
                    self._failures.popleft()
                if len(self._failures) >= 5:
                    return False
                if not compare_digest(_derive(login, record[3:19]), record[19:]):
                    self._failures.append(now)
                    return False
                self._cached, self._expiry = tag, monotonic() + 300
                return True
            except (OSError, ValueError):
                return False

    def _enroll(self, login):
        name, _, secret = login.partition(b':')
        if not re.fullmatch(rb'[A-Za-z0-9_@.+-]{1,64}', name) or len(secret) > 512:
            return b'INVALID'
        try:
            password = secret.decode('utf-8')
        except UnicodeDecodeError:
            return b'INVALID'
        if len(password) < 15 or not password.strip() or not password.isprintable():
            return b'INVALID'
        with self._lock:
            if self._bootstrap is None or any(self._state.iterdir()):
                return b'CLOSED'
            for user in {name, self._bootstrap_user}:
                previous = b'Basic ' + b64encode(user + b':' + secret)
                if compare_digest(sha256(previous).digest(), self._bootstrap):
                    return b'REUSED'
            salt = token_bytes(16)
            record = _MAGIC + salt + _derive(login, salt)
            # The durable directory retires the old key even if publication is interrupted.
            self._bootstrap = None
            self._file.parent.mkdir(mode=0o700)
            _sync_dir(self._state)
            with NamedTemporaryFile(dir=self._file.parent) as temp:
                temp.write(record)
                temp.flush()
                os.fsync(temp.fileno())
                os.link(temp.name, self._file)  # atomic, no replacement
            _sync_dir(self._file.parent)
            return b'OK'

    def start_enrollment(self, socket_path: Path, uid: int):
        if self._bootstrap is None:
            return
        listener = socket.socket(socket.AF_UNIX, socket.SOCK_SEQPACKET)
        listener.bind(str(socket_path))
        socket_path.chmod(0o666)  # The runtime directory is 0755. Gate peers by kernel UID.
        listener.listen(4)

        def serve():
            try:
                with listener:
                    while self._bootstrap is not None:
                        conn, _ = listener.accept()
                        with conn:
                            try:
                                self._handle(conn, uid)
                            except OSError:
                                # A client may leave before receiving its reply.
                                continue
            finally:
                socket_path.unlink(missing_ok=True)

        worker = Thread(target=serve, name='maker-enrollment', daemon=True)
        worker.start()
        return worker

    def _handle(self, conn, uid):
        conn.settimeout(3)
        info = conn.getsockopt(socket.SOL_SOCKET, socket.SO_PEERCRED, _PEER.size)
        if _PEER.unpack(info)[1] != uid:
            conn.sendall(b'DENIED')
            return
        conn.sendall(b'READY')
        packet = conn.recv(_MAX + 1)
        if packet:
            try:
                status = self._enroll(packet)
            except (ValueError, OSError):
                # No request bytes, secrets, or exception data in the service log.
                status = b'ERROR'
            conn.sendall(status)
