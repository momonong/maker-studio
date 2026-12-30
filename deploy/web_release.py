"""Build an allow-listed, authenticated hybrid release after preparing sources.py."""
import gzip
import hashlib
import json
from pathlib import Path
import shutil
import tarfile

from studio.assets import ROOT, STATIC
from studio.showcases import routes, presentations
from deploy.sources import ARCHIVES, OUT

def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()


MODULES = ('__init__.py','assets.py','showcases.py','shares.py','hosted.py','account.py','enroll.py','relay.py')


def build(out):
    out.mkdir(exist_ok=True, parents=True)
    public = out / 'studio/public'
    public.mkdir(parents=True,exist_ok=True)
    files = {url[1:] or 'index.html': file for url,file in STATIC.items()}
    files.update({url[1:]+'index.html': src for url, src in routes().items()})
    files['notices.txt'] = OUT / 'notices.txt'
    for name, file in files.items():
        dest = public / name
        dest.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(file,dest)
    presentations(public)  # Fail before packaging an invalid or missing bundle.
    index = public / 'index.html'
    index.write_text(index.read_text().replace('</head>', '<link rel="license" href="/notices.txt"></head>')
        .replace('<dt>運算位置</dt>', '<dt><a href="/notices.txt" target="_blank" rel="noopener" title="Open CASCADE Technology 授權與原始碼">OCCT 授權</a></dt><dd>8.0.1</dd>\n      <dt>運算位置</dt>'))
    wasm = next(public / name for name in files if name.endswith('.wasm'))
    with wasm.open('rb') as src, gzip.open(wasm.with_suffix('.wasm.gz'),'wb',compresslevel=6) as dest:
        shutil.copyfileobj(src,dest)
    sources = public / 'sources'
    sources.mkdir(exist_ok=True)
    names = ['replicad-opencascadejs-1.2.1.tar.gz', *(row[0] for row in ARCHIVES)]
    for name in names:
        path = OUT / name
        if f'/sources/{name}\nSHA-256 {digest(path)}' not in (public/'notices.txt').read_text():
            raise ValueError(f'Source drift: {name}')
        shutil.copyfile(path,sources/name)
    with tarfile.open(sources/'frontend.tar','w') as tar:
        for name in sorted(files):
            tar.add(public/name,arcname=name)
    names.append('frontend.tar')
    (public/'sources.json').write_text(json.dumps(names))
    for name in MODULES:
        shutil.copyfile(ROOT/'studio'/name, out/'studio'/name)
    package = out/'web.tar'
    with tarfile.open(package,'w') as tar:
        for name in MODULES:
            tar.add(out/'studio'/name,arcname='studio/'+name)
        for name in sorted([*files,'sources.json',str(wasm.relative_to(public))+'.gz',
                            *('sources/'+n for n in names)]):
            tar.add(public/name,arcname='studio/public/'+name)
    print('hybrid',digest(package), package.stat().st_size,'gzip',wasm.with_suffix('.wasm.gz').stat().st_size)


if __name__=='__main__':
    build(Path('.local/remote/hp'))
