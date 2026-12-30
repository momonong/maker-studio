"""HP gateway to the single private Core node. Never forward HTTP credentials."""
from contextlib import contextmanager
import hmac
import re
import secrets
import socket
import ssl
import subprocess
from threading import BoundedSemaphore


class Relay:
    def __init__(self, credentials, address, *, user):
        self.user = user
        self.address = address
        self.credentials = credentials
        self.slots = BoundedSemaphore(2)
        self.secret = secrets.token_bytes(32)
        self.ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
        self.ctx.minimum_version = ssl.TLSVersion.TLSv1_3
        self.ctx.load_verify_locations(cafile=credentials / 'node.crt')
        self.ctx.load_cert_chain(credentials / 'gateway.crt', credentials / 'gateway.key')

    @contextmanager
    def channel(self):
        # CJScope forces this identity to a single local socket. No shell, port
        # forwarding, agent, shared SSH configuration or host-key enrollment.
        cmd = ['/usr/bin/ssh','-4','-F','/dev/null','-T','-o','BatchMode=yes',
               '-o','ConnectTimeout=5','-o','IdentitiesOnly=yes','-o','IdentityAgent=none',
               '-o','ClearAllForwardings=yes','-o','StrictHostKeyChecking=yes',
               '-o','GlobalKnownHostsFile=/dev/null','-o','UpdateHostKeys=no',
               '-o','UserKnownHostsFile='+str(self.credentials/'known_hosts'),
               '-i',str(self.credentials/'identity'),'-l',self.user,self.address,'maker-studio-compute']
        local, remote = socket.socketpair()
        with local, remote:
            local.settimeout(9)
            with subprocess.Popen(cmd,stdin=remote,stdout=remote,stderr=subprocess.DEVNULL) as proc:
                remote.close()
                try:
                    yield local
                finally:
                    local.close()
                    try:
                        proc.wait(timeout=.4)
                    except subprocess.TimeoutExpired:
                        proc.kill()

    def exchange(self, auth, method, key, body):
        if not self.slots.acquire(False):
            return 503, {'error': '轉送忙碌，請稍後再試'}
        try:
            tag = hmac.digest(self.secret,auth,'sha256').hex()
            header = f'{tag} {method} {key} {len(body)}\n'.encode('ascii')
            with self.channel() as raw:
                with self.ctx.wrap_socket(raw,server_hostname=self.address) as sock:
                    sock.sendall(header + body)
                    with sock.makefile('rb') as stream:
                        frame = re.fullmatch(rb'(200|202|404|413|422|429|503|504) ([0-9]{1,8})\n',stream.readline(24))
                        if frame:
                            code,n = map(int,frame.groups())
                            if 0 < n <= 12 << 20:
                                data = stream.read(n)
                                if len(data) == n:
                                    return code,data
        except OSError:
            return 503, {'error':'無法連線至 CJScope，請稍後重試或切回本機'}
        finally:
            self.slots.release()
        return 502, {'error':'CJScope 回應不完整'}
