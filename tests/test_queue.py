import json
import threading
import time
from unittest import TestCase, mock

from compute import node


class Engine:
    def __init__(self):
        self.began = threading.Event()
        self.release = threading.Event()
        self.order = []

    def idle(self):
        pass

    def run(self, body, cancel):
        self.order.append(json.loads(body)['commands'][0])
        self.began.set()
        self.release.wait(4)
        return 200,b'{}'

    def stop(self):
        self.release.set()


class QueueTests(TestCase):
    def setUp(self):
        self.allow = mock.patch.object(node,'admissible',return_value=True)
        self.guard = self.allow.start()
        self.addCleanup(self.allow.stop)
        self.engine = Engine()
        self.jobs = node.Jobs(self.engine)
        self.addCleanup(self.jobs.close)
        self.addCleanup(self.engine.stop)

    def add(self,i):
        code, data = self.jobs.submit('me',node.encode(dict(model=None,commands=[i])))
        self.assertEqual(code,202)
        return json.loads(data)['id']

    def test_fifo_and_expiry(self):
        first = self.add(1)
        self.assertTrue(self.engine.began.wait(1))
        skipped = self.add(2)
        last = self.add(3)
        with self.jobs.cv:
            self.jobs.jobs[skipped].expires = 0
        self.assertEqual(self.jobs.poll('me',skipped)[0],404)
        self.assertEqual(self.jobs.poll('other',first,True)[0],404)
        self.engine.release.set()
        for _ in range(100):
            if self.jobs.poll('me',last)[0]==200:
                break
            time.sleep(.01)
        else:
            self.fail('did not finish')
        self.assertEqual(self.engine.order,[1,3])
        self.assertEqual(self.jobs.poll('me',last)[0],404)
        with self.jobs.cv:
            self.jobs.jobs[first].expires = 0
        self.assertEqual(self.jobs.poll('me',first)[0],404)

    def test_bad_jobs_and_load_shed(self):
        body = node.encode(dict(model=None,commands=[{}]))
        for data in (b'{}',body+b'\n'+body,b'{"model":null,"commands":[NaN]}',b'\xff'):
            self.assertEqual(self.jobs.submit('me',data)[0],422)
        self.assertEqual(self.jobs.submit('me',b'a'*65537)[0],413)
        self.guard.return_value = False
        self.assertEqual(self.jobs.submit('me',body)[0],503)
        self.assertFalse(self.engine.began.is_set())
