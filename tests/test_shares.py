from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from studio.hosted import HOST, ORIGIN, application
from studio.shares import CHUNK, DRAFT_TTL, MAX_BYTES, ShareStore

API = '/api/shares'
MESH = '/showcase/mesh/'
BINARY = 'application/octet-stream'


class ShareTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name)
        self.store = ShareStore(self.folder)
        self.app = application(sha256(b'fixture').digest(), shares=self.store)

    def call(self, path=API, method='GET', body=b'', auth=False, **extra):
        meta = []
        env = dict(REQUEST_METHOD=method, PATH_INFO=path, HTTP_HOST=HOST, HTTP_ORIGIN=ORIGIN,
                   HTTP_AUTHORIZATION='fixture' if auth else '', HTTP_X_MAKER_SHARE='1',
                   CONTENT_TYPE='application/json', CONTENT_LENGTH=str(len(body)))
        env['wsgi.input'] = BytesIO(body)
        env.update(extra)
        data = b''.join(self.app(env, lambda status, h: meta.extend([int(status[:3]), dict(h)])))
        return (*meta, data)

    def create(self, size=18, **extra):
        data = json.dumps(dict(size=size, color='#1a2Bc3', **extra)).encode()
        code, _, info = self.call(API, 'POST', data, True)
        return code, json.loads(info).get('id')

    def chunk(self, key, data, offset=0):
        return self.call(API+'/'+key, 'POST', data, True, CONTENT_TYPE=BINARY, HTTP_X_OFFSET=str(offset))

    def test_management_private(self):
        key = 'a'*32
        for path in [API, API+'/'+key, '/share.js', '/showcase/model/src/app.js',
                     '/showcase/model/index.html', MESH, MESH+key+'/', MESH+key.upper()]:
            self.assertEqual(self.call(path)[0], 401)
        for method in ['POST', 'DELETE']:
            for path in [API, API+'/'+key, MESH+key]:
                self.assertEqual(self.call(path, method)[0], 401)
            for origin in (None, 'null', 'https://example.org'):
                self.assertEqual(self.call(API+'/'+key, method, auth=True, HTTP_ORIGIN=origin)[0], 403)
            self.assertEqual(self.call(API+'/'+key, method, auth=True, HTTP_X_MAKER_SHARE='')[0], 403)
        status, headers, page = self.call('/showcase/model/')
        self.assertEqual(status, 200)
        self.assertIn(b'data-showcase="model"', page)
        self.assertIn("connect-src 'self'", headers['Content-Security-Policy'])
        self.assertEqual(self.call(MESH+key, HTTP_HOST='example.org')[0], 403)

    def test_immutable_snapshot(self):
        data = bytes(range(216))*340
        code, key = self.create(len(data))
        self.assertEqual(code, 201)
        self.assertRegex(key, '^[a-f0-9]{32}$')
        self.assertEqual(self.chunk(key, data)[0], 413)
        self.assertEqual(self.chunk(key, data[:CHUNK], 1)[0], 409)
        self.assertEqual(json.loads(self.chunk(key, data[:CHUNK])[2]), {'ready':False,'offset':CHUNK})
        self.assertEqual(self.call(MESH+key)[0], 404)
        self.assertEqual(json.loads(self.call(auth=True)[2]), {'shares': []})
        self.assertEqual(self.chunk(key, data[:CHUNK])[0], 409)
        self.assertEqual(json.loads(self.chunk(key, data[CHUNK:], CHUNK)[2]), {'ready':True,'offset':len(data)})
        self.assertEqual(self.chunk(key, b'x', len(data))[0], 409)
        status, headers, result = self.call(MESH+key, HTTP_ORIGIN=None)
        self.assertEqual((status, result), (200, data))
        self.assertEqual(headers['X-Maker-Color'], '#1a2bc3')
        self.assertIn('no-store',headers['Cache-Control'])
        self.assertEqual(self.call(MESH+key,'HEAD'), (200, headers, b''))
        self.assertEqual(ShareStore(self.folder).published(key), ('#1a2bc3', data))
        row, = json.loads(self.call(auth=True)[2])['shares']
        self.assertEqual(row.keys(), {'id','size','created','color'})
        self.assertEqual(row['id'], key)
        self.assertEqual(self.call(API+'/'+key, 'DELETE', auth=True)[0], 200)
        self.assertEqual(self.call(MESH+key)[0], 404)
        self.assertEqual(self.chunk(key, data[:CHUNK])[0], 404)

    def test_limits(self):
        for n in [0, -18, 19, 18.0, '18', MAX_BYTES+18]:
            self.assertEqual(self.create(n)[0], 400)
        self.assertEqual(self.create(title='private')[0], 400)
        self.assertEqual(self.call(API,'POST',b'{}',True,CONTENT_TYPE='text/plain')[0],415)
        self.assertEqual(self.call(API,'POST',b'{}',True,CONTENT_LENGTH='20')[0],400)
        with patch('studio.shares.MAX_TOTAL', 18):
            with patch('studio.shares.time.time', return_value=1000):
                code, key = self.create()
                self.assertEqual(code, 201)
                self.assertEqual(self.create()[0], 429)
            with patch('studio.shares.time.time', return_value=1000+DRAFT_TTL):
                self.assertEqual(self.chunk(key,bytes(18))[0], 404)
                self.assertEqual(self.create()[0], 201)

    def test_dynamic_user_private_state(self):
        link = self.folder / 'maker-studio-shares'
        target = self.folder / 'private' / link.name
        target.mkdir(parents=True, mode=0o700)
        link.symlink_to('private/' + link.name)
        self.assertEqual(ShareStore.from_state(link).path.parent, target)
        target.chmod(0o750)
        with self.assertRaises(ValueError):
            ShareStore.from_state(link)
        link.unlink()
        link.symlink_to(self.folder)
        with self.assertRaises(ValueError):
            ShareStore.from_state(link)
        link.unlink()
        link.mkdir(mode=0o700)
        self.assertEqual(ShareStore.from_state(link).path.parent, link)
