from hashlib import sha256
from io import BytesIO
import json
import subprocess
import sys
import unittest

from studio.hosted import HOST, ORIGIN, application


class HostedTests(unittest.TestCase):
    def setUp(self):
        self.app = application(sha256(b'fixture').digest())
        self.env = dict(HTTP_AUTHORIZATION='fixture', HTTP_HOST=HOST, HTTP_ORIGIN=ORIGIN)

    def call(self, path='/', method='GET', **overrides):
        meta = []
        env = dict(self.env, REQUEST_METHOD=method, PATH_INFO=path, CONTENT_TYPE='application/json',
                   CONTENT_LENGTH='2')
        env['wsgi.input'] = BytesIO(b'{}')
        env.update(overrides)
        response = self.app(env, lambda s, h: meta.extend((int(s[:3]), dict(h))))
        try:
            result = b''.join(response)
            self.assertEqual(env['wsgi.input'].tell(),0)
            return (*meta, result)
        finally:
            if hasattr(response,'close'):
                response.close()

    def test_scope(self):
        for path in ['/', '/catalog', '/health', '/app.js', '/commands', '/maker_core/worker.js',
                     '/sources/frontend.tar', '/node_modules/replicad-opencascadejs/dist/replicad_single.wasm']:
            status, headers, _ = self.call(path, HTTP_AUTHORIZATION='')
            self.assertEqual(status, 401)
            self.assertIn('Basic', headers['WWW-Authenticate'])
        self.assertEqual(self.call('/commands','POST',HTTP_AUTHORIZATION='invalid')[0],401)
        for value in ('null', 'https://momonong.me', ORIGIN + '.example', None):
            self.assertEqual(self.call('/commands','POST',HTTP_ORIGIN=value)[0],403)
        self.assertEqual(self.call(HTTP_HOST='127.0.0.1')[0],403)
        for path in ['/../studio/hosted.py','/maker_core/model.py','/commands','/sources/../etc/passwd']:
            self.assertEqual(self.call(path)[0],404)

    def test_no_compute(self):
        for verb in ['POST','PUT','PATCH','DELETE']:
            status, headers, _ = self.call('/commands',verb)
            self.assertEqual(status,405)
            self.assertEqual(headers['Allow'],'GET, HEAD')
        subprocess.run([sys.executable,'-S','-c',
            'import studio.hosted,sys; assert not {"maker_core","build123d","nanocct"} & sys.modules.keys()'],check=True)

    def test_assets(self):
        status, headers, body = self.call('/', 'HEAD', HTTP_ORIGIN=None)
        self.assertEqual((status,body),(200,b''))
        self.assertIn('no-store',headers['Cache-Control'])
        self.assertIn("'unsafe-eval'",self.call('/maker_core/worker.js','HEAD')[1]['Content-Security-Policy'])
        self.assertNotIn("'unsafe-eval'",headers['Content-Security-Policy'])
        self.assertEqual(self.call('/node_modules/replicad-opencascadejs/dist/replicad_single.wasm','HEAD')[1]['Content-Type'],'application/wasm')
        self.assertEqual(json.loads(self.call('/catalog')[2]),json.loads(self.call('/maker_core/contract.json')[2])['catalog'])
        self.assertEqual(json.loads(self.call('/health')[2])['mode'],'static')

    def test_guest_presentation_only(self):
        url = '/showcase/leafclick/'
        guest = dict(HTTP_ORIGIN=None, HTTP_AUTHORIZATION='')
        status, headers, html = self.call(url, **guest)
        self.assertEqual(status, 200, 'Run npm run build:showcase first')
        self.assertIn(b'<html data-showcase="leafclick"', html)
        self.assertNotIn(b'data-account=', html)
        self.assertNotIn('WWW-Authenticate', headers)
        self.assertNotIn('Set-Cookie', headers)
        self.assertIn("connect-src 'none'", headers['Content-Security-Policy'])
        self.assertIn("script-src 'sha256-", headers['Content-Security-Policy'])
        self.assertEqual(self.call(url, 'HEAD', **guest), (200, headers, b''))
        self.assertEqual(self.call(url)[2], html)
        for path in ['/showcases.json', '/api/jobs', '/catalog', '/', '/commands',
                     '/sources/frontend.tar', '/maker_core/contract.json',
                     url+'../', url+'index.html', url+'src/app.js', url+'server/accounts.mjs',
                     url+'.maker-data/accounts.json', '/showcase/unknown/']:
            self.assertEqual(self.call(path, **guest)[0], 401, path)
        for method in ('POST', 'DELETE', 'PUT'):
            self.assertEqual(self.call(url, method, HTTP_AUTHORIZATION='')[0], 401)
        self.assertEqual(self.call(url, HTTP_ORIGIN='https://example.org')[0], 403)
        self.assertEqual(self.call(url, HTTP_HOST='example.org')[0], 403)
        self.assertEqual(json.loads(self.call('/showcases.json')[2])['projects'][0]['path'], url)
