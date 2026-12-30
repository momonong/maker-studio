from hashlib import sha256
from io import BytesIO
from unittest import TestCase
from unittest.mock import Mock

from studio.hosted import HOST, ORIGIN, application


class RelayTests(TestCase):
    def setUp(self):
        self.relay = Mock()
        self.relay.exchange.return_value = 202, b'{"state":"queued"}'
        self.app = application(sha256(b'fixture').digest(),relay=self.relay)
        self.jobs = '/api/jobs'
        self.item = self.jobs + '/' + 'f'*32

    def call(self, path, method='POST', **opts):
        env = dict(HTTP_AUTHORIZATION='fixture', HTTP_HOST=HOST, HTTP_ORIGIN=ORIGIN,
                   HTTP_X_MAKER_COMPUTE='cjscope',PATH_INFO=path,REQUEST_METHOD=method,
                   CONTENT_LENGTH='2',CONTENT_TYPE='application/json')
        env['wsgi.input'] = BytesIO(b'{}')
        env.update(opts)
        headers = []
        response = self.app(env,lambda s,h:headers.append(int(s[:3])))
        return headers[0], b''.join(response)

    def test_opt_in(self):
        self.assertEqual(self.call(self.jobs),self.relay.exchange.return_value)
        self.relay.exchange.assert_called_once_with(b'fixture','POST','-',b'{}')
        self.assertEqual(self.call(self.item,'GET',HTTP_ORIGIN=None)[0],202)
        self.assertEqual(self.call(self.item,'DELETE')[0],202)
        self.relay.exchange.assert_called_with(b'fixture','DELETE','f'*32,b'')
        self.assertEqual(self.relay.exchange.call_count,3)

    def test_rejections(self):
        for field,value,code in [('HTTP_AUTHORIZATION','',401),('HTTP_ORIGIN',None,403),
                ('HTTP_ORIGIN','null',403),('CONTENT_LENGTH','65537',413),('CONTENT_LENGTH','3',400),
                ('HTTP_X_MAKER_COMPUTE','',403),('CONTENT_TYPE','text/plain',415)]:
            self.assertEqual(self.call(self.jobs,**{field:value})[0],code)
        self.assertEqual(self.call(self.item,'DELETE',HTTP_ORIGIN=None)[0],403)
        self.assertEqual(self.call(self.item,'GET',HTTP_X_MAKER_COMPUTE='')[0],403)
        self.assertEqual(self.call(self.item + 'a','GET')[0],404)
        self.assertEqual(self.call(self.item)[0],405)
        self.assertEqual(self.call('/commands')[0],405)
        self.relay.exchange.assert_not_called()
