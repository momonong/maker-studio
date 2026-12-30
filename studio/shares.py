"""Single workspace, immutable previews. No project metadata or executable formats."""
from contextlib import closing
import json
from pathlib import Path
import re
import secrets
import sqlite3
import time

MANAGE = re.compile(r'/api/shares(?:/([a-f0-9]{32}))?')
MESH = re.compile(r'/showcase/mesh/([a-f0-9]{32})')
MAX_BYTES = 12 * 1024 * 1024
MAX_TOTAL = 256 * 1024 * 1024
MAX_SHARES = 128
CHUNK = 60 * 1024
DRAFT_TTL = 1800


class ShareStore:
    @classmethod
    def from_state(cls, folder: Path):
        """DynamicUser exposes the state through a link into the private subtree."""
        resolved = folder.resolve(strict=True)
        if folder.name != 'maker-studio-shares' or resolved not in (
                folder, folder.parent / 'private' / folder.name):
            raise ValueError("Unexpected share state directory")
        return cls(resolved)

    def __init__(self, folder: Path):
        folder.mkdir(mode=0o700, parents=True, exist_ok=True)
        if folder.is_symlink() or folder.stat().st_mode & 0o077:
            raise ValueError("Share storage must be private")
        self.path = folder / "previews.sqlite3"
        with closing(sqlite3.connect(self.path)) as db:
            db.execute("""CREATE TABLE IF NOT EXISTS previews (
                id TEXT NOT NULL UNIQUE, created INTEGER NOT NULL, color TEXT NOT NULL,
                size INTEGER NOT NULL, received INTEGER NOT NULL DEFAULT 0,
                mesh BLOB NOT NULL, CHECK(received BETWEEN 0 AND size AND length(mesh)=size)
            )""")

    def published(self, key):
        with closing(sqlite3.connect(self.path)) as db:
            return db.execute("SELECT color,mesh FROM previews WHERE id=? AND size=received",
                              (key,)).fetchone()

    def manage(self, key, method, marker, mime, length, offset, stream):
        if method == 'GET' and key is None:
            with closing(sqlite3.connect(self.path)) as db:
                db.row_factory = sqlite3.Row
                rows = db.execute("""SELECT id,created,color,size FROM previews
                    WHERE size=received ORDER BY rowid DESC""")
                return 200, {'shares': [dict(row) for row in rows]}
        if method != 'POST' and not (method == 'DELETE' and key):
            return 405, {'error': 'method'}
        if marker != '1':
            return 403, {'error': 'confirmation'}
        if method == 'DELETE':
            with closing(sqlite3.connect(self.path)) as db, db:
                if db.execute("DELETE FROM previews WHERE id=?", (key,)).rowcount:
                    return 200, {'removed': True}
                return 404, {'error': 'missing'}
        expected = 'application/octet-stream' if key else 'application/json'
        if mime.split(';')[0].strip().lower() != expected:
            return 415, {'error': 'format'}
        if not re.fullmatch(r'[0-9]{1,5}', length) or not 1 <= int(length) <= (CHUNK if key else 256):
            return 413, {'error': 'length'}
        data = stream.read(int(length))
        if len(data) != int(length):
            return 400, {'error': 'incomplete'}
        if key:
            if not re.fullmatch(r'[0-9]{1,8}', offset):
                return 400, {'error': 'offset'}
            return self._append(key, int(offset), data)
        try:
            spec = json.loads(data)
        except (ValueError, RecursionError):
            return 400, {'error': 'json'}
        if (not isinstance(spec, dict) or spec.keys() != {'color', 'size'}
                or not isinstance(spec['color'], str) or not re.fullmatch('#[a-fA-F0-9]{6}', spec['color'])
                or type(spec['size']) is not int or not 0 < spec['size'] <= MAX_BYTES or spec['size'] % 18):
            return 400, {'error': 'preview'}
        return self._create(spec['size'], spec['color'].lower())

    def _create(self, size, color):
        key = secrets.token_hex(16)
        now = int(time.time())
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute('BEGIN IMMEDIATE')
            db.execute("DELETE FROM previews WHERE received<size AND created<=?", (now - DRAFT_TTL,))
            count, total = db.execute("SELECT count(*),coalesce(sum(size),0) FROM previews").fetchone()
            if count >= MAX_SHARES or total + size > MAX_TOTAL:
                return 429, {'error': 'capacity'}
            db.execute("""INSERT INTO previews(id,created,color,size,mesh)
                VALUES(?,?,?,?,zeroblob(?))""", (key, now, color, size, size))
        return 201, {'id': key}

    def _append(self, key, offset, data):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute('BEGIN IMMEDIATE')
            row = db.execute("""SELECT rowid,received,size FROM previews
                WHERE id=? AND (received=size OR created>?)""",
                (key, int(time.time()) - DRAFT_TTL)).fetchone()
            if not row:
                return 404, {'error': 'missing'}
            rowid, received, size = row
            end = offset + len(data)
            if offset != received or end > size:
                return 409, {'error': 'offset'}
            with db.blobopen('previews', 'mesh', rowid) as blob:
                blob.seek(offset)
                blob.write(data)
            db.execute("UPDATE previews SET received=? WHERE rowid=?", (end, rowid))
        return 200, {'offset': end, 'ready': end == size}
