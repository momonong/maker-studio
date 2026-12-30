"""HP authenticates requests and streams the packaged web editor, without CAD."""
from hashlib import sha256
from http import HTTPStatus
from json import dumps, loads
import os
import re
from pathlib import Path
from secrets import compare_digest
from wsgiref.util import FileWrapper

from .assets import CSP, MIME, STATIC, policy
from .shares import MANAGE, MESH, ShareStore
from .showcases import catalog as showcase_catalog, presentations

HOST = 'maker.momonong.me'
ORIGIN = 'https://' + HOST
SECURITY = [
    ('Cache-Control', 'private, no-store'),
    ('Referrer-Policy', 'no-referrer'),
    ('X-Content-Type-Options', 'nosniff'),
    ('Cross-Origin-Resource-Policy', 'same-origin'),
]


def application(verifier, public=None, *, accounts=None, relay=None, shares=None):
    """Static builds can still run with only a high-entropy bootstrap verifier."""
    if len(verifier) != 32:
        raise ValueError('Missing verifier')
    shows = presentations(public)
    files = STATIC.copy()
    if public:
        files = {k: public / (k[1:] or 'index.html') for k in STATIC}
        files['/notices.txt'] = public / 'notices.txt'
        for name in loads((public / 'sources.json').read_bytes()):
            if Path(name).name != name or Path(name).suffix not in ('.gz', '.zip', '.tar'):
                raise ValueError('Invalid source name')
            files['/sources/' + name] = public / 'sources' / name
        if not all(p.is_file() for p in files.values()):
            raise FileNotFoundError('Incomplete release')
    catalog = loads(files['/maker_core/contract.json'].read_bytes())['catalog']
    index = files['/'].read_bytes()
    if relay:
        index = index.replace(b'<html lang="zh-Hant">',b'<html lang="zh-Hant" data-remote>')

    def handle(env, start):
        method = env['REQUEST_METHOD']
        path = env['PATH_INFO']
        origin = env.get('HTTP_ORIGIN')

        def send(code, data, extra=()):
            body = data if isinstance(data, bytes) else dumps(data, allow_nan=False, ensure_ascii=False).encode()
            start(f'{code} {HTTPStatus(code).phrase}', [
                ('Content-Type', 'application/json'), ('Content-Length', str(len(body))), ('Content-Security-Policy', CSP), *SECURITY, *extra])
            return [b'' if method == 'HEAD' else body]

        if (env.get('HTTP_HOST') != HOST or origin not in (None, ORIGIN)
                or (method in ('POST','DELETE') and origin != ORIGIN)):
            return send(403, {'error': '來源不符'})
        # Only GET/HEAD of an exact presentation URL may skip workspace auth.
        if method in ('GET', 'HEAD') and path in shows:
            html, csp = shows[path]
            start('200 OK', [('Content-Type', 'text/html; charset=utf-8'),
                             ('Content-Length', str(len(html))), ('Content-Security-Policy', csp),
                             ('Cross-Origin-Opener-Policy', 'same-origin'), *SECURITY])
            return [b'' if method == 'HEAD' else html]
        mesh = MESH.fullmatch(path)
        if shares and mesh and method in ('GET', 'HEAD'):
            preview = shares.published(mesh.group(1))
            if not preview:
                return send(404, {'error': 'unavailable'})
            color, body = preview
            start('200 OK', [('Content-Type', 'application/octet-stream'),
                             ('Content-Length', str(len(body))), ('X-Maker-Color', color),
                             ('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'"),
                             *SECURITY])
            return [b'' if method == 'HEAD' else body]
        auth = env.get('HTTP_AUTHORIZATION', '').encode('latin-1')
        if not (accounts.authenticate(auth) if accounts else compare_digest(sha256(auth).digest(), verifier)):
            return send(401, {'error': '需要登入'},
                        [('WWW-Authenticate', 'Basic realm="Maker Studio", charset="UTF-8"')])
        share = MANAGE.fullmatch(path)
        if shares and share:
            return send(*shares.manage(share.group(1), method, env.get('HTTP_X_MAKER_SHARE'),
                        env.get('CONTENT_TYPE', ''), env.get('CONTENT_LENGTH') or '',
                        env.get('HTTP_X_OFFSET', ''), env['wsgi.input']))
        job = re.fullmatch(r'/api/jobs(?:/([a-f0-9]{32}))?',path)
        if job and relay:
            if env.get('HTTP_X_MAKER_COMPUTE') != 'cjscope':
                return send(403, {'error':'請先選擇 CJScope'})
            key = job.group(1)
            if not key and method=='POST':
                if env.get('CONTENT_TYPE','').split(';')[0].strip().lower()!='application/json':
                    return send(415, {'error':'只接受 JSON'})
                length = env.get('CONTENT_LENGTH') or ''
                if not re.fullmatch('[0-9]{1,5}',length) or not 1 <= int(length) <= 65536:
                    return send(413, {'error':'指令須在 64 KiB 內'})
                data = env['wsgi.input'].read(int(length))
                if len(data)!=int(length):
                    return send(400, {'error':'請求不完整'})
                return send(*relay.exchange(auth,method,'-',data))
            if key and method in ('GET','DELETE'):
                return send(*relay.exchange(auth,method,key,b''))
            return send(405, {'error':'不支援此操作'})
        if method not in ('GET', 'HEAD'):
            return send(405, {'error': 'HP 不執行建模'}, [('Allow','GET, HEAD')])
        if path == '/health':
            return send(200, {'ready': True, 'mode': 'hybrid' if relay else 'static'})
        if path == '/showcases.json':
            return send(200, showcase_catalog(shows))
        if path == '/catalog':
            return send(200, catalog)
        file = files.get(path)
        if not file:
            return send(404, {'error': '找不到檔案'})
        headers = [('Content-Type', MIME[file.suffix]), ('Content-Security-Policy', policy(path)), *SECURITY]
        if public and file.suffix == '.wasm':
            headers.append(('Vary', 'Accept-Encoding'))
            if 'gzip' in (s.strip() for s in env.get('HTTP_ACCEPT_ENCODING', '').split(',')):
                file = file.with_suffix('.wasm.gz')
                headers.append(('Content-Encoding','gzip'))
        headers.append(('Content-Length',str(len(index) if path=='/' else file.stat().st_size)))
        start('200 OK', headers)
        if method == 'HEAD':
            return []
        if path=='/':
            return [index]
        return env.get('wsgi.file_wrapper', FileWrapper)(file.open('rb'), 65536)

    return handle


if __name__ == '__main__':
    from pwd import getpwuid
    from waitress import serve
    from .account import Accounts
    from .relay import Relay
    credentials = Path(os.environ['CREDENTIALS_DIRECTORY'])
    verifier = (credentials / 'verifier').read_bytes()
    # This installation uses the enrollment operator's login for bootstrap and node SSH.
    operator_uid = 1000
    operator = getpwuid(operator_uid).pw_name
    state = {p.name: p for p in map(Path, os.environ['STATE_DIRECTORY'].split(':'))}
    accounts = Accounts(verifier, state['maker-studio-login'], bootstrap_user=operator.encode())
    shares = ShareStore.from_state(state['maker-studio-shares'])
    node = os.environ.get('MAKER_NODE')
    relay = Relay(credentials, node, user=operator) if node else None
    accounts.start_enrollment(Path(os.environ['RUNTIME_DIRECTORY'])/'enroll.sock', operator_uid)
    serve(application(verifier, Path(__file__).with_name('public'), accounts=accounts, relay=relay, shares=shares),
          host='127.0.0.1', port=18651,
          threads=3, connection_limit=24, channel_timeout=30, max_request_header_size=16384,
          max_request_body_size=65537, expose_tracebacks=False, ident='Maker')
