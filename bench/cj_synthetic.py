"""Standalone public build123d benchmark. Synthetic dimensions, no application imports."""
import time
start = time.perf_counter()
import base64, json, resource, os, math, struct, sys, tempfile, threading
from pathlib import Path

def read_temp():
    paths = [p for p in Path('/sys/class/hwmon').glob('*/name') if p.read_text().strip() == 'coretemp']
    return max(int(f.read_text()) for p in paths for f in p.parent.glob('temp*_input')) / 1000

temp = [read_temp()]
assert temp[0] < 65 and os.getloadavg()[0] < 4
cg = Path('/sys/fs/cgroup') / Path('/proc/self/cgroup').read_text().strip().split('::/')[1]
limits = {k:(cg/k).read_text().strip() for k in ['memory.max','memory.swap.max','cpu.max','pids.max']}
assert limits == {'cpu.max':'70000 100000','memory.swap.max':'0','memory.max':'891289600','pids.max':'24'}
finished=threading.Event()
def watch():
    while not finished.wait(.25):
        try:
            temp.append(read_temp())
            if temp[-1] >= 78: os._exit(85)
        except Exception: os._exit(78)
monitor=threading.Thread(target=watch,daemon=True)
monitor.start()
from nanocct.OSD import OSD_ThreadPool
OSD_ThreadPool.DefaultPool_s(1).SetNbDefaultThreadsToLaunch(1)
import build123d as bd
report = dict(limits=limits,load_ms=round(1000*(time.perf_counter()-start),2),rows=[])

def columns():
    if '--stream' in sys.argv:
        print(json.dumps(dict(ready=True,load_ms=report['load_ms'])),flush=True)
        for _ in range(4):
            arg = json.loads(sys.stdin.readline(100))
            assert set(arg)=={'holes'} and arg['holes'] in (4,16,32)
            yield arg['holes']//4
    else:
        yield from [1,4,8] + [8]*11


with tempfile.TemporaryDirectory() as tmp:
    stl, step = Path(tmp)/'plate.stl',Path(tmp)/'plate.step'
    for count in columns():
        t = time.perf_counter()
        w = count*13+12
        part = bd.Box(w,60,7)
        punches = [bd.Pos(13*(i-(count-1)/2),y,0)*bd.Cylinder(3,12)
                   for y in (-18,-6,6,18) for i in range(count)]
        part = part.cut(*punches)
        exact = w*60*7 - len(punches)*math.pi*9*7
        assert part.is_valid and len(part.solids())==1 and abs(part.volume-exact)<1e-5
        built = time.perf_counter()
        assert bd.export_step(part,step) and bd.export_stl(part,stl,0.03,0.12)
        exported = time.perf_counter()
        check = bd.import_step(step)
        assert check.is_valid and abs(check.volume-exact)<1e-5
        data = stl.read_bytes()
        triangles, = struct.unpack_from('<I',data,80)
        assert len(data) == 84+triangles*50 and triangles>0
        done = time.perf_counter()
        report['rows'].append(dict(holes=len(punches),build_ms=round(1000*(built-t),2),
              export_ms=round(1000*(exported-built),2),read_ms=round(1000*(done-exported),2),
              total_ms=round(1000*(done-t),2),step_bytes=step.stat().st_size,stl_bytes=len(data),
              rss_kib=int(Path("/proc/self/status").read_text().split("VmRSS:")[1].split()[0]),step_volume_error=abs(check.volume-exact),triangles=triangles))
        if '--stream' in sys.argv:
            print(json.dumps(dict(holes=len(punches), volume=exact, duration_ms=round(1000*(done-t),2),
                  size=[w,60,7],peak_c=max(temp),files={'stl':base64.b64encode(data).decode(),
                  'step':base64.b64encode(step.read_bytes()).decode()})),flush=True)
        del check, part, punches, data
finished.set()
monitor.join()
report.update(seconds=round(time.perf_counter()-start,3),peak_kib=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
              memory_peak=int((cg/'memory.peak').read_text()),initial_c=temp[0],peak_c=max(temp),end_c=read_temp(),
              samples=len(temp),events=(cg/'memory.events').read_text().splitlines())
if '--stream' not in sys.argv:
    print(json.dumps(report))
