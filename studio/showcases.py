"""Publish only named, standalone presentations. No filesystem lookup from a URL."""
from base64 import b64encode
from hashlib import sha256
from pathlib import Path

from .assets import ROOT

# A new presentation needs an explicit entry and a self-contained build.
PROJECTS = {
    'leafclick': ('LeafClick', '雙鍵藍牙翻頁器', 'Two-key Bluetooth page turner'),
}


def routes():
    return {f'/showcase/{key}/': ROOT / 'showcase' / key / 'dist' / 'showcase' / key / 'index.html'
            for key in (*PROJECTS, 'model')}


def catalog(available):
    return {'projects': [
        {'id': key, 'name': name, 'path': f'/showcase/{key}/',
         'description': {'zh-Hant': zh, 'en': en}}
        for key, (name, zh, en) in PROJECTS.items() if f"/showcase/{key}/" in available
    ]}


def presentations(public: Path | None = None):
    """Pin the one bundled script to its content. Never serve the bundle directory."""
    pages = {}
    for url, source in routes().items():
        path = public / url[1:] / 'index.html' if public else source
        if public is None and not path.is_file():
            continue  # Local editor can run without optional showcase dependencies.
        html = path.read_bytes()
        slug = url.strip('/').split('/')[-1]
        if (f'<html data-showcase="{slug}"'.encode() not in html
                or html.count(b'<script>') != 1 or html.count(b'</script>') != 1):
            raise ValueError(f'Invalid public showcase: {slug}')
        script = html.split(b'<script>', 1)[1].split(b'</script>', 1)[0].replace(b'\r\n', b'\n')
        digest = b64encode(sha256(script).digest()).decode()
        policy = ("default-src 'none'; script-src 'sha256-" + digest + "'; "
                  "style-src 'unsafe-inline'; img-src data: blob:; font-src data:; "
                  "connect-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        if slug == "model":
            policy = policy.replace("connect-src 'none'", "connect-src 'self'")
        pages[url] = (html, policy)
    return pages
