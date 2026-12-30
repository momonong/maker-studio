"""Serial Linux JSONL timings including preview serialization and a local pipe."""
import json
from pathlib import Path
import platform
import subprocess
import sys
from time import perf_counter


def measure(cmd):
    start = perf_counter()
    p = subprocess.Popen([*cmd,'--preview'],stdin=subprocess.PIPE,stdout=subprocess.PIPE)
    rows = []
    try:
        doc = None
        for i in range(13):
            command = {'op':'create','kind':'enclosure'} if i==0 else {'op':'set','params':{'width':108+i}}
            data = json.dumps({'model':doc,'commands':[command]}).encode()+b'\n'
            t = perf_counter() if i else start
            p.stdin.write(data)
            p.stdin.flush()
            reply = p.stdout.readline()
            elapsed = perf_counter()-t
            result = json.loads(reply)
            doc = result['model']
            assert doc['params']['width']==108+i and result['events'][0]['valid'] and result['files']['stl']
            status = Path(f'/proc/{p.pid}/status').read_text()
            rss = int(status.split('VmRSS:')[1].split()[0])
            peak = int(status.split('VmHWM:')[1].split()[0])
            rows.append(dict(width=108+i,ms=round(elapsed*1000,2),rss_kib=rss,peak_kib=peak))
        p.stdin.close()
        assert p.wait(timeout=20)==0
        return rows
    finally:
        if p.poll() is None:
            p.terminate()
            p.wait()


if __name__=='__main__':
    runs = dict(python=platform.python_version(),node=subprocess.check_output(['node','-v'],text=True).strip(),
                native=measure([sys.executable,'-m','maker_core']),wasm=measure(['node','maker_core/cli.mjs']))
    print(json.dumps(runs,indent=2))
