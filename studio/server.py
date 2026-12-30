"""Local-only editor. No filesystem paths or code are accepted over HTTP."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from threading import Lock

from .assets import STATIC, MIME, policy
from .showcases import catalog as showcase_catalog, presentations

LOCK = Lock()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # No request contents or user file names in the console.

    def send(self, code, data, mime="application/json", *, csp=None):
        if not isinstance(data, bytes):
            data = json.dumps(data, allow_nan=False, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", csp or policy(self.path))
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        self.wfile.write(data)

    def local(self):
        host = self.headers.get("Host")
        return (host == f"127.0.0.1:{self.server.server_port}" and
                self.headers.get("Origin", "http://"+host) == "http://"+host)

    def do_GET(self):
        if not self.local():
            return self.send(403, {"error": "只允許本機存取"})
        if self.path == "/showcases.json":
            return self.send(200, showcase_catalog(self.server.shows))
        route = self.path.partition("?")[0]
        if route in self.server.shows:
            page, csp = self.server.shows[route]
            return self.send(200, page, "text/html; charset=utf-8", csp=csp)
        if self.path == "/catalog":
            return self.send(200, json.loads(STATIC["/maker_core/contract.json"].read_bytes())["catalog"])
        path = STATIC.get(self.path)
        if not path or not path.is_file():
            return self.send(404, {"error": "找不到檔案"})
        self.send(200, path.read_bytes(), MIME[path.suffix])

    def do_POST(self):
        if not self.local() or self.path != "/commands":
            return self.send(403, {"error": "無法存取此位置"})
        if self.headers.get_content_type() != "application/json":
            return self.send(415, {"error": "需要 JSON"})
        try:
            length = int(self.headers.get("Content-Length", 0))
            if not 0 < length <= 65536:
                return self.send(413, {"error": "指令須在 64 KiB 內"})
            request = json.loads(self.rfile.read(length))
            with LOCK:
                from maker_core import execute
                result = execute(request, preview=True)
        except (ValueError, TypeError, RecursionError, OverflowError) as exc:
            return self.send(422, {"error": str(exc)})
        except Exception as exc:
            return self.send(500, {"error": f"幾何運算失敗 ({type(exc).__name__})，請檢查尺寸與交集"})
        self.send(200, result)


def server(port):
    for path in STATIC.values():
        if not path.is_file():
            raise FileNotFoundError(f"Missing {path.name}. Run npm ci first.")
    http = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    http.shows = presentations()
    return http
