"""Run both real JSONL entry points. Reopen the WASM exports with independent readers."""
from base64 import b64decode
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

from tests.test_studio import create, verify_files

VALIDATE = {'op':'validate'}
STEP = {'op':'export','format':'step'}
STL = {'op':'export','format':'stl'}
BOX = dict(op='create', kind='box')
ADD = dict(op='add', shape='box', at=[0,0,19], size=[10,10,6])
CUT = dict(op='cut', shape='cylinder', at=[0,0,-1], size=[10,22])


def batch(*commands, model=None):
    return dict(model=model, commands=list(commands))


def transact(requests):
    data = b''.join(json.dumps(r).encode()+b'\n' for r in requests)
    outputs = []
    for worker in [[sys.executable,'-m','maker_core'], ['node','maker_core/cli.mjs']]:
        proc = subprocess.run([*worker,'--preview'], input=data, stdout=subprocess.PIPE,
                              check=True,timeout=95)
        outputs.append([json.loads(line) for line in proc.stdout.splitlines()])
    return zip(requests,*outputs,strict=True)


class ContractTests(unittest.TestCase):
    def test_cross_engine(self):
        requests = [json.loads(Path('examples/controller.json').read_bytes())]
        for kind, changes in [('phone', dict(angle=32,gap=21)),('watch',dict(angle=5)),
                              ('box',dict(radius=5)),('cylinder',dict(bore=10)),
                              ('enclosure',dict(width=142,vents=0))]:
            requests.append(batch(dict(op='create',kind=kind),dict(op='set',params=changes),VALIDATE,STEP,STL))
        requests.extend([
            batch(BOX,dict(op='feature',feature=ADD),dict(op='replace',index=0,feature=CUT),
                  dict(op='remove',index=0),VALIDATE),
            batch(VALIDATE,STEP,STL,model=json.loads(Path('evidence/agent/part.maker.json').read_bytes())),
        ])
        report = []
        for request, native, wasm in transact(requests):
            self.assertNotIn('error',native)
            self.assertNotIn('error',wasm)
            self.assertEqual(native['model'],wasm['model'])
            self.assertEqual(native['files'].keys(),wasm['files'].keys())
            for a,b in zip(native['events'],wasm['events'],strict=True):
                self.assertEqual(a['op'],b['op'])
                self.assertTrue(a['valid'] and b['valid'])
                self.assertAlmostEqual(a['volume']/b['volume'],1,places=8)
                for x,y in zip(a['size'],b['size'],strict=True):
                    self.assertAlmostEqual(x,y,places=6)
            row = dict(kind=native['model']['kind'], events=[c['op'] for c in request['commands']],
                       native=a, wasm=b)
            with TemporaryDirectory() as folder:
                for fmt,encoded in wasm['files'].items():
                    Path(folder,'part.'+fmt).write_bytes(b64decode(encoded,validate=True))
                if 'step' in wasm['files']:
                    row.update(verify_files(Path(folder),a))
                else:
                    self.assertGreater(Path(folder,'part.stl').stat().st_size,84)
            report.append(row)
        Path('.local/core').mkdir(parents=True,exist_ok=True)
        Path('.local/core/parity.json').write_text(json.dumps(report,indent=2)+'\n')

    def test_error_parity_and_recovery(self):
        box = create('box')
        bad = [batch(), batch(VALIDATE), batch(BOX,STEP,STEP), batch(BOX,STL,BOX),
               batch(BOX,dict(op='set',params={'__proto__':1})),
               batch(dict(op='create',kind='__proto__')), batch(dict(op='eval')),
               batch(VALIDATE,model={**box,'version':True}), batch(VALIDATE,model={**box,'unit':'in'}),
               batch(*([VALIDATE]*25),model=box), batch(BOX,dict(op='remove',index=True)),
               batch(dict(op='set',params={'width':True}),model=box),
               batch(BOX,dict(op='feature',feature={**ADD,'at':[150,0,0]})),
               batch(BOX,dict(op='feature',feature={**CUT,'at':[150,0,0]})),
               batch(BOX,dict(op='feature',feature={**ADD,'op':'cut','size':[5,100,50],'at':[0,0,-1]})),
               batch(BOX,dict(op='feature',feature={**ADD,'op':'cut','size':[100,100,50],'at':[0,0,-1]})),
               batch(BOX,dict(op='feature',feature={**CUT,'size':[0,2]})),
               batch(VALIDATE,model={**box,'features':[CUT]*9}),
               batch(dict(op='create',kind='enclosure'),dict(op='set',params={'vents':1.2})),
               batch(dict(op='x'*65537))]
        rows = list(transact([*bad,batch(BOX,VALIDATE)]))
        for i,(_,n,w) in enumerate(rows[:-1]):
            self.assertEqual(set(n),{'error'},i)
            self.assertEqual(set(w),{'error'},i)
        for response in rows[-1][1:]:
            self.assertEqual(response['model'],box)


if __name__=='__main__':
    unittest.main()
