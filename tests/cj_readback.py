"""Check native CJScope artifacts against the existing cross-engine cases."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import json
from tests.test_studio import verify_files

with ZipFile('.local/remote/cj.zip') as z, TemporaryDirectory() as tmp:
    report=json.loads(z.read('summary.json'))
    base=json.loads(Path('evidence/core/parity.json').read_bytes())
    assert len(report['rows'])==6
    for i,row in enumerate(report['rows']):
        for fmt in ('stl','step'):
            Path(tmp,'part.'+fmt).write_bytes(z.read(f'{i}.{fmt}'))
        expected=base[i]['wasm']
        assert row['kind']==base[i]['kind']
        assert max(abs(x-y) for x,y in zip(row['event']['size'],expected['size'],strict=True)) < 1e-6
        assert abs(row['event']['volume']/expected['volume']-1)<1e-8
        row.update(verify_files(Path(tmp), expected))
        print(row['kind'],row['ms'],row['step']['valid'],row['stl']['valid'])
    Path('evidence/remote/cj-core.json').write_text(json.dumps(report,indent=2)+'\n')
