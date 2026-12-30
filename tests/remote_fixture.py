"""Loopback UI fixture with the real FIFO and native subprocess, no production network."""
from base64 import b64encode
from hashlib import sha256
import secrets
from pathlib import Path
from tempfile import TemporaryDirectory
from wsgiref.simple_server import WSGIRequestHandler, make_server

from compute import node
from studio import hosted


class Quiet(WSGIRequestHandler):
    def log_message(self,*args):
        pass


class LocalRelay:
    def exchange(self,auth,method,key,data):
        if method=='POST':
            return queue.submit('fixture',data)
        return queue.poll('fixture',key,method=='DELETE')


if __name__=='__main__':
    secret = secrets.token_urlsafe(24)
    verifier = sha256(b'Basic '+b64encode(b'fixture:'+secret.encode())).digest()
    with TemporaryDirectory() as tmp, make_server('127.0.0.1',0,None,handler_class=Quiet) as server:
        hosted.HOST = '127.0.0.1:'+str(server.server_port)
        hosted.ORIGIN = 'http://'+hosted.HOST
        # Host temperature policy for this fixture is enforced externally by playbook-heavy.
        node.temperature = lambda: 40
        node.admissible = lambda: True
        queue = node.Jobs(node.Native())
        server.set_app(hosted.application(verifier, relay=LocalRelay(), shares=hosted.ShareStore(Path(tmp))))
        import os
        os.write(3,(hosted.ORIGIN+' '+secret+'\n').encode())
        try:
            server.serve_forever()
        finally:
            queue.close()
