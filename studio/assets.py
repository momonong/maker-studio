"""Allow-listed editor assets. No native CAD imports."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
NODE = ROOT / "node_modules"
STATIC = {"/": WEB / "index.html"}
for name in ("app.js", "share.js", "i18n.js", "view.js", "style.css", "icons.svg"):
    STATIC["/"+name] = WEB / name
for name in ("three.module.js", "three.core.js"):
    STATIC["/"+name] = NODE / "three/build" / name
for name in ("controls/OrbitControls.js", "loaders/STLLoader.js", "utils/BufferGeometryUtils.js"):
    STATIC["/"+Path(name).name] = NODE / "three/examples/jsm" / name
for face, weights in (("sans", [400, 500, 600]), ("mono", [400])):
    for weight in weights:
        STATIC[f"/{face}{weight}.woff2"] = (NODE / f"@fontsource/ibm-plex-{face}/files"
                                           / f"ibm-plex-{face}-latin-{weight}-normal.woff2")
MIME = {".html": "text/html", ".js": "text/javascript", ".css": "text/css",
        ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json",
        ".wasm": "application/wasm", ".txt": "text/plain; charset=utf-8",
        ".tar": "application/x-tar", ".gz": "application/gzip", ".zip": "application/zip"}
for name in ("client.js", "remote.js", "worker.js", "wasm.js", "geometry.js", "contract.json"):
    STATIC["/maker_core/" + name] = ROOT / "maker_core" / name
for package, names in (("replicad", ("replicad.js", "casting-vXEZqO1R.js")),
                       ("replicad-opencascadejs", ("replicad_single.js", "replicad_single.wasm"))):
    for name in names:
        file = NODE / package / "dist" / name
        STATIC["/" + file.relative_to(ROOT).as_posix()] = file

CSP = ("default-src 'self'; img-src 'self' data:; script-src 'self' "
       "'sha256-p9ruqrrvUoHk8B1W8x6/urtDxl5eLM2f53RCknrG03c='; worker-src 'self'; style-src 'self' 'unsafe-inline'; "
       "frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'")


def policy(path):
    # Emscripten embind synthesizes JS wrappers. Scope that permission to its
    # dedicated worker. Neither the document nor commands can evaluate code.
    if path == '/maker_core/worker.js':
        return ("default-src 'none'; script-src 'self' 'unsafe-eval'; connect-src 'self'; "
                "worker-src 'none'; frame-ancestors 'none'; base-uri 'none'")
    return CSP
