"""End-to-end framing over loopback with disposable leaf certificates."""
from pathlib import Path
from contextlib import closing
import socket
import ssl
import subprocess
import tempfile
import threading
from unittest import TestCase, mock

from compute import node
from studio.relay import Relay


class TransportTests(TestCase):
    def test_pinned_client_and_server(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        path=Path(tmp.name)
        for name, role in [('gateway','clientAuth'),('node','serverAuth'),('other','clientAuth')]:
            subprocess.run(['openssl','req','-x509','-newkey','ec','-pkeyopt','ec_paramgen_curve:prime256v1',
                            '-noenc','-days','1','-keyout',name+'.key','-out',name+'.crt',
                            '-subj','/CN=maker-'+name,'-addext','basicConstraints=critical,CA:FALSE',
                            '-addext','keyUsage=critical,digitalSignature','-addext','extendedKeyUsage='+role,
                            '-addext','subjectAltName=IP:127.0.0.1'],cwd=path,check=True,stderr=subprocess.DEVNULL)
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ctx.minimum_version = ssl.TLSVersion.TLSv1_3
        ctx.verify_mode = ssl.CERT_REQUIRED
        ctx.load_cert_chain(path/'node.crt',path/'node.key')
        ctx.load_verify_locations(cafile=path/'gateway.crt')
        q = mock.Mock()
        q.submit.return_value = 202,b'{"state":"queued"}'
        q.poll.return_value = 200,b'{"ok":true}'
        with node.Server(('127.0.0.1',0),'127.0.0.1',ctx,q) as server:
            t=threading.Thread(target=server.serve_forever,daemon=True)
            t.start()
            try:
                def private(self):
                    return closing(socket.create_connection(server.server_address,timeout=5))
                with mock.patch.object(Relay,'channel',private), mock.patch.object(server,'handle_error'):
                    relay=Relay(path,'127.0.0.1',user='fixture')
                    key='a'*32
                    body=b'{}'
                    self.assertEqual(relay.exchange(b'fixture','POST','-',body),q.submit.return_value)
                    owner=q.submit.call_args.args[0]
                    self.assertRegex(owner,'^[a-f0-9]{64}$')
                    self.assertEqual(relay.exchange(b'fixture','GET',key,b'')[0],200)
                    q.poll.assert_called_once_with(owner,key,False)
                    self.assertEqual(relay.exchange(b'other','DELETE',key,b'')[0],200)
                    self.assertNotEqual(owner,q.poll.call_args.args[0])
                    self.assertTrue(q.poll.call_args.args[-1])
                    # Client with no cert, client with unrelated cert, untrusted server.
                    for mode in ('missing','wrong','untrusted'):
                        relay.ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
                        if mode!='untrusted':
                            relay.ctx.load_verify_locations(cafile=path/'node.crt')
                        if mode!='missing':
                            relay.ctx.load_cert_chain(path/'other.crt',path/'other.key')
                        self.assertIn(relay.exchange(b'fixture','POST','-',body)[0],(502,503))
                    self.assertEqual(q.submit.call_count,1)
            finally:
                server.shutdown()
                t.join(3)
