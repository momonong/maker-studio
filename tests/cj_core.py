"""Run inside the bounded CJScope candidate only. No listener or host credentials."""
import base64
import json
import os
from pathlib import Path
import resource
from time import perf_counter
import threading
from zipfile import ZipFile


def temperature():
    sensors = [p.parent for p in Path('/sys/class/hwmon').glob('*/name') if p.read_text().strip()=='coretemp']
    return max(int(t.read_text()) for s in sensors for t in s.glob('temp*_input'))/1000


samples = [temperature()]
done = threading.Event()
def monitor():
    while not done.wait(.25):
        try:
            samples.append(temperature())
            if samples[-1]>=78:
                os._exit(85)
        except Exception:
            os._exit(78)


def test():
    start = perf_counter()
    from maker_core import execute
    from maker_core.kernel import inspect, read_step
    from tempfile import TemporaryDirectory
    report = dict(load_s=round(perf_counter()-start,3),rows=[])
    validate = {'op':'validate'}
    exports = [dict(op='export',format=f) for f in ('step','stl')]
    reqs = [json.loads(Path('examples/controller.json').read_bytes())]
    for kind, params in [('phone',dict(angle=32,gap=21)),('watch',dict(angle=5)),
                         ('box',dict(radius=5)),('cylinder',dict(bore=10)),('enclosure',dict(width=142,vents=0))]:
        reqs.append(dict(model=None,commands=[dict(op='create',kind=kind),dict(op='set',params=params),validate,*exports]))
    with ZipFile('results.zip','x') as z, TemporaryDirectory() as tmp:
        for i,request in enumerate(reqs):
            t=perf_counter()
            result=execute(request)
            dur=round(1000*(perf_counter()-t),2)
            info=result['events'][-1]
            doc=result['model']
            again=execute(dict(model=doc,commands=[validate]),preview=True)
            assert again['files']['stl'] and abs(again['events'][0]['volume']-info['volume'])<1e-6
            for fmt in ('step','stl'):
                raw=base64.b64decode(result['files'][fmt],validate=True)
                z.writestr(f'{i}.{fmt}',raw)
                if fmt=='step':
                    path=Path(tmp)/'part.step'
                    path.write_bytes(raw)
                    step=inspect(read_step(path))
                    assert step['valid'] and abs(step['volume']/info['volume']-1)<1e-6
            report['rows'].append(dict(kind=doc['kind'],model=doc,event=info,ms=dur))
        box=dict(op='create',kind='box')
        add=dict(op='add',shape='box',at=[0,0,19],size=[10,10,6])
        cut=dict(op='cut',shape='cylinder',at=[0,0,-1],size=[10,22])
        r=execute(dict(model=None,commands=[box,dict(op='feature',feature=add),
                   dict(op='replace',feature=cut,index=0),dict(op='remove',index=0),validate]))
        assert abs(r['events'][-1]['volume']-80000)<1e-6 and not r['model']['features']
        bad=[[box,dict(op='set',params={'radius':32})],[box,dict(op='feature',feature={**add,'at':[250,0,0]})],
             [dict(op='eval')],[box,dict(op='remove',index=-1)],[box,dict(op='export',format='../x')],[box]*25]
        for commands in bad:
            try: execute(dict(model=None,commands=commands))
            except ValueError: continue
            raise AssertionError('invalid transaction accepted')
        report.update(rejected=len(bad),rss_kib=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
                      first_c=samples[0],peak_c=max(samples),elapsed_s=round(perf_counter()-start,2))
        z.writestr('summary.json',json.dumps(report))
        print('Core verified:',len(reqs),'transactions + reopen, replace/remove, negatives',len(bad),report['elapsed_s'],max(samples))
if __name__=='__main__':
    cg=Path('/sys/fs/cgroup')/Path('/proc/self/cgroup').read_text().strip().split('::/')[1]
    assert [(cg/p).read_text().strip() for p in ['cpu.max','memory.max','memory.swap.max','pids.max']]==['70000 100000','891289600','0','24']
    assert samples[0]<65 and os.getloadavg()[0]<4
    thread=threading.Thread(target=monitor)
    thread.start()
    try: test()
    finally:
        done.set()
        thread.join()
