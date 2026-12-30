"""Run with compute/ and the release on PYTHONPATH under the real CJScope limits."""
import json
from pathlib import Path
import threading
import time
import node

node.check_limits()
assert node.admissible()
body = Path('examples/controller.json').read_bytes()
engine = node.Native()
q = node.Jobs(engine)
start = time.monotonic()
def put():
    code, result = q.submit('one', body)
    assert code == 202, code
    return json.loads(result)
def fetch(key):
    while time.monotonic() - start < 75:
        status, data = q.poll('one',key)
        if status == 202:
            time.sleep(.1)
            continue
        assert status == 200, status
        result = json.loads(data)
        assert set(result['files']) == {'stl','step'} and result['events'][-1]['valid']
        assert q.poll('one',key)[0] == 404
        return
    raise TimeoutError()
try:
    pending = [put() for _ in range(5)]
    assert [p['position'] for p in pending] == list(range(5))
    assert q.submit('one',body)[0] == 429
    keys = [p['id'] for p in pending]
    assert q.poll('other',keys[0],True)[0] == 404
    assert q.poll('one',keys[-1],True)[0] == 200
    assert q.poll('one',keys[-1])[0] == 404
    for key in keys[:-1]:
        fetch(key)
    assert engine.run(node.encode(json.loads(body)), threading.Event(),limit=.01)[0] == 504
    assert engine.child is None
    key = put()['id']
    for _ in range(100):
        if json.loads(q.poll('one',key)[1]).get('state')=='running':
            break
        time.sleep(.01)
    else:
        raise AssertionError('did not reach running')
    assert q.poll('one',key,True)[0]==200
    fetch(put()['id'])
    print(json.dumps(dict(capacity=5, ahead=[p['position'] for p in pending], overflow=429,
              other_owner=404, cancelled=['queued','running'], consumed=404,timeout=504,
              recovered=True,elapsed_s=round(time.monotonic()-start,2),end_c=node.temperature())))
finally:
    q.close()
