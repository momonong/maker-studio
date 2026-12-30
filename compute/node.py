"""CJScope only. A bounded FIFO and a single supervised native Core child."""
from collections import deque
from dataclasses import dataclass, field
import json
import os
from pathlib import Path
import re
import secrets
import select
import socketserver
import ssl
import subprocess
import sys
import tempfile
import threading
from time import monotonic

LIMIT = 65536
OUTPUT = 12 << 20
CAPACITY = 5
QUEUE_TTL = 110
RESULT_TTL = 60
JOB_LIMIT = 25


def encode(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(',', ':')).encode()


def error(code, message):
    return code, encode({'error': message})


def temperature():
    sensors = [p.parent for p in Path('/sys/class/hwmon').glob('*/name')
               if p.read_text().strip() == 'coretemp']
    value = max(int(f.read_text()) for s in sensors for f in s.glob('temp*_input')) / 1000
    if value < 1:
        raise ValueError('Invalid temperature')
    return value


def admissible():
    try:
        return temperature() < 65 and os.getloadavg()[0] < 4
    except (ValueError, OSError):
        return False


def check_limits():
    cg = Path('/sys/fs/cgroup') / Path('/proc/self/cgroup').read_text().strip().split('::/')[1]
    expected = {'cpu.max':'70000 100000', 'memory.max':'891289600', 'memory.swap.max':'0', 'pids.max':'24'}
    if any((cg / k).read_text().strip() != v for k,v in expected.items()):
        raise RuntimeError('Unexpected compute limits')
    temperature()


class Native:
    """Only this parent touches the pipes. No eval, shells or arbitrary arguments."""
    def __init__(self):
        self.child = self.scratch = None
        self.runs = self.last = 0

    def stop(self):
        if self.child:
            self.child.kill()
            self.child.wait()
            self.child.stdin.close()
            self.child.stdout.close()
            self.child = None
        if self.scratch:
            self.scratch.cleanup()
            self.scratch = None

    def idle(self):
        if self.child and monotonic() - self.last >= 120:
            self.stop()

    def run(self, body, cancel, limit=JOB_LIMIT):
        try:
            if self.child is None or self.runs >= 32 or self.child.poll() is not None:
                self.stop()
                self.scratch = tempfile.TemporaryDirectory()
                self.child = subprocess.Popen([sys.executable, '-B', '-P', '-m', 'maker_core', '--preview'],
                    stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, bufsize=0,
                    env={**os.environ, 'TMPDIR':self.scratch.name})
                self.runs = 0
            self.runs += 1
            self.last = monotonic()
            data = memoryview(body + b'\n')
            out = bytearray()
            stdin, stdout = self.child.stdin, self.child.stdout
            next_check = 0
            while True:
                now = monotonic()
                if cancel.is_set():
                    self.stop()
                    return error(410,'工作已取消')
                if now - self.last >= limit:
                    self.stop()
                    return error(504,'CJScope 建模逾時，請簡化零件')
                if now >= next_check:
                    if temperature() >= 78:
                        self.stop()
                        return error(503,'CJScope 正在降溫，請稍後再試')
                    next_check = now + .25
                reading, writing, _ = select.select([stdout], [stdin] if data else [], [], .1)
                if writing:
                    data = data[os.write(stdin.fileno(),data[:4096]):]
                if reading:
                    part = os.read(stdout.fileno(),65536)
                    if not part:
                        raise EOFError()
                    out.extend(part)
                    if len(out) > OUTPUT:
                        self.stop()
                        return error(413,'運算結果超過限制')
                    if out.endswith(b'\n'):
                        break
            result = json.loads(out)
            if 'error' in result:
                return error(422, str(result['error'])[:240])
            if set(result) != {'model','events','files'}:
                raise ValueError()
            return 200, bytes(out[:-1])
        except (OSError, ValueError, EOFError, subprocess.SubprocessError):
            self.stop()
            return error(503,'CJScope 工作程序中止，請稍後再試')


@dataclass
class Job:
    owner: str
    body: bytes
    id: str = field(default_factory=lambda:secrets.token_hex(16))
    cancel: threading.Event = field(default_factory=threading.Event)
    expires: float = field(default_factory=lambda:monotonic()+QUEUE_TTL)
    result: tuple | None = None


class Jobs:
    def __init__(self, engine):
        self.engine = engine
        self.cv = threading.Condition()
        self.jobs = {}
        self.waiting = deque()
        self.running = None
        self.closed = False
        self.thread = threading.Thread(target=self.consume, daemon=True)
        self.thread.start()

    def purge(self):
        now = monotonic()
        for job in list(self.jobs.values()):
            if job is not self.running and job.expires <= now:
                self.remove(job)

    def remove(self, job):
        job.cancel.set()
        self.jobs.pop(job.id, None)
        if job in self.waiting:
            self.waiting.remove(job)
        job.body = b''
        job.result = None

    def pending(self, job):
        ahead = 0 if job is self.running else self.waiting.index(job) + int(self.running is not None)
        return 202, encode(dict(id=job.id, state='running' if job is self.running else 'queued', position=ahead))

    def submit(self, owner, body):
        if len(body)>LIMIT:
            return error(413,'指令須在 64 KiB 內')
        try:
            request = json.loads(body.decode('utf8'))
            if (type(request) is not dict or set(request) != {'model','commands'} or
                type(request['commands']) is not list or not 1 <= len(request['commands']) <= 24):
                raise ValueError()
            body = encode(request)
        except (ValueError, RecursionError, OverflowError):
            return error(422,'無效的建模請求')
        if len(body)>LIMIT:
            return error(413,'指令須在 64 KiB 內')
        with self.cv:
            self.purge()
            if self.closed or not self.thread.is_alive() or not admissible():
                return error(503,'CJScope 暫時無法運算，請稍後再試')
            if len(self.waiting) + int(self.running is not None) >= CAPACITY or len(self.jobs) >= 10:
                return error(429,'CJScope 佇列已滿，請稍後再試')
            job = Job(owner,body)
            self.jobs[job.id] = job
            self.waiting.append(job)
            self.cv.notify()
            return self.pending(job)

    def poll(self, owner, key, cancel=False):
        with self.cv:
            self.purge()
            job = self.jobs.get(key)
            if not job or job.owner != owner:
                return error(404,'工作不存在、已過期或已取回')
            if cancel:
                self.remove(job)
                return 200, encode({'cancelled':True})
            if job.result is None:
                return self.pending(job)
            reply = job.result
            self.remove(job)
            return reply

    def consume(self):
        while True:
            with self.cv:
                self.purge()
                if self.closed:
                    return
                if not self.waiting:
                    self.engine.idle()
                    self.cv.wait(1)
                    continue
                self.running = job = self.waiting.popleft()
            try:
                if not admissible():
                    reply = error(503,'CJScope 負載或溫度超限，工作已停止')
                else:
                    reply = self.engine.run(job.body,job.cancel)
            except Exception:
                self.engine.stop()
                reply = error(503,'運算中止')
            with self.cv:
                job.body = b''
                if not job.cancel.is_set():
                    job.result = reply
                    job.expires = monotonic()+RESULT_TTL
                self.running = None
            del reply,job

    def close(self):
        with self.cv:
            self.closed = True
            for job in list(self.jobs.values()):
                self.remove(job)
            self.cv.notify_all()
        self.thread.join(3)
        self.engine.stop()


# One small authenticated request per TLS connection. Only HP can initiate.
class Handler(socketserver.BaseRequestHandler):
    def handle(self):
        self.request.settimeout(4)
        with self.server.context.wrap_socket(self.request,server_side=True) as s:
            with s.makefile('rb') as stream:
                header = stream.readline(160)
                match = re.fullmatch(rb'([a-f0-9]{64}) (POST|GET|DELETE) (-|[a-f0-9]{32}) ([0-9]{1,5})\n',header)
                if not match:
                    return
                owner, method, key, length = (v.decode('ascii') for v in match.groups())
                n = int(length)
                if method == 'POST' and key=='-' and 0<n<=LIMIT:
                    body = stream.read(n)
                    if len(body)!=n:
                        return
                    status, result = self.server.jobs.submit(owner,body)
                elif method in ('GET','DELETE') and key!='-' and n==0:
                    status, result = self.server.jobs.poll(owner,key,method=='DELETE')
                else:
                    return
                s.sendall(f'{status} {len(result)}\n'.encode()+result)


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True
    def __init__(self, address, peer, context, jobs):
        self.peer, self.context, self.jobs = peer, context, jobs
        self.slots = threading.BoundedSemaphore(6)
        super().__init__(address,Handler)

    def verify_request(self, request, client_address):
        return client_address[0] == self.peer and self.slots.acquire(False)

    def process_request_thread(self, *args):
        try:
            super().process_request_thread(*args)
        finally:
            self.slots.release()

    def handle_error(self, request, client_address):
        # No request payloads, identities, IDs or tracebacks in the journal.
        print('Rejected or interrupted compute connection',file=sys.stderr)


def serve():
    check_limits()
    certs = Path(os.environ['MAKER_TLS'])
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.minimum_version = ssl.TLSVersion.TLSv1_3
    ctx.verify_mode = ssl.CERT_REQUIRED
    ctx.load_cert_chain(certs/'node.crt',certs/'node.key')
    ctx.load_verify_locations(cafile=certs/'gateway.crt')
    jobs = Jobs(Native())
    try:
        with Server((os.environ['MAKER_BIND'],18652),os.environ['MAKER_PEER'],ctx,jobs) as service:
            service.serve_forever()
    finally:
        jobs.close()


if __name__=='__main__':
    serve()
