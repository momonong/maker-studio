"""Opt in to Maker Studio's CJScope worker without loading a local CAD engine."""
import argparse
import base64
from contextlib import closing, suppress
import getpass
import http.client
import json
import os
from pathlib import Path
import re
import stat
import sys
import time
import warnings


HOST = "maker.momonong.me"
JOBS = "/api/jobs"
MAX_REQUEST = 65536
MAX_RESPONSE = 12 * 1024 * 1024


class AgentError(Exception):
    """A public diagnostic without request bodies, response bodies or credentials."""


def _load(data, limit):
    if len(data) > limit:
        raise AgentError(f"JSON 超過 {limit} bytes")
    try:
        obj = json.loads(data.decode("utf-8"))
        if isinstance(obj, dict):
            return obj
    except (ValueError, RecursionError):
        pass
    raise AgentError("需要 UTF-8 JSON 物件")


def _credentials(path):
    if path is None:
        if not sys.stdin.isatty():
            raise AgentError("需要互動終端或 --credentials-file")
        with warnings.catch_warnings():
            warnings.simplefilter("error", getpass.GetPassWarning)
            print("Maker username: ", end="", file=sys.stderr, flush=True)
            return sys.stdin.readline().rstrip("\r\n"), getpass.getpass("Maker password: ")
    if os.name != "posix" or not hasattr(os, "O_NOFOLLOW"):
        raise AgentError("此平台無法檢查 0600 權限，請使用互動終端")
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as stream:
        info = os.fstat(stream.fileno())
        if (not stat.S_ISREG(info.st_mode) or info.st_uid != os.geteuid()
                or stat.S_IMODE(info.st_mode) != 0o600):
            raise AgentError("憑證須為本人擁有的 0600 一般檔案")
        obj = _load(stream.read(4097), 4096)
    return obj.get("username"), obj.get("password")


def _exchange(method, path, headers, timeout, body=None):
    # HTTPSConnection uses direct TLS, ignoring proxy settings and Location headers.
    with closing(http.client.HTTPSConnection(HOST, timeout=timeout)) as conn:
        conn.request(method, path, body=body, headers=headers)
        with conn.getresponse() as response:
            if method == "DELETE":
                return
            if response.status not in (200, 202):
                raise AgentError(f"CJScope HTTP {response.status}")
            return response.status, _load(response.read(MAX_RESPONSE + 1), MAX_RESPONSE)


def execute_cjscope(request, *, username, password, timeout=180):
    """Submit once and return the Core result dict. Credentials stay in memory."""
    if not all(isinstance(v, str) and v for v in (username, password)) or ":" in username:
        raise AgentError("無效的 Maker 登入資料")
    if (not isinstance(request, dict) or set(request) != {"model", "commands"}
            or not isinstance(request["commands"], list)):
        raise AgentError("請求須包含 model 與 commands 陣列")
    body = json.dumps(request, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode()
    if len(body) > MAX_REQUEST:
        raise AgentError("請求超過 64 KiB")
    auth = base64.b64encode(f"{username}:{password}".encode()).decode("ascii")
    headers = {"User-Agent": "MakerStudio-Agent/1", "Authorization": "Basic " + auth, "Origin": "https://" + HOST,
               "X-Maker-Compute": "cjscope", "Content-Type": "application/json"}
    deadline = time.monotonic() + timeout

    def remaining():
        seconds = deadline - time.monotonic()
        if seconds <= 0:
            raise TimeoutError("CJScope 逾時")
        return seconds

    path = None
    try:
        status, job = _exchange("POST", JOBS, headers, remaining(), body)
        job_id = job.get("id")
        if status != 202 or not isinstance(job_id, str) or not re.fullmatch("[a-fA-F0-9]{32}", job_id):
            raise AgentError("無效的 CJScope 工作編號")
        path = f"{JOBS}/{job_id}"
        while status == 202:
            if job.get("id") != job_id or job.get("state") not in ("queued", "running"):
                raise AgentError("無效的 CJScope 工作狀態")
            time.sleep(min(0.5, remaining()))
            status, job = _exchange("GET", path, headers, remaining())
        path = None  # A 200 response consumes the result.
        if (not isinstance(job.get("model"), dict) or not isinstance(job.get("events"), list)
                or not isinstance(job.get("files"), dict)):
            raise AgentError("無效的 CJScope 工作結果")
        return job
    finally:
        if path:
            with suppress(OSError, http.client.HTTPException):
                _exchange("DELETE", path, headers, 3)


def _dump(data):
    return json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False) + "\n"


def _save(result, output):
    files = {}
    for fmt, value in result["files"].items():
        if fmt not in ("step", "stl") or not isinstance(value, str) or not value:
            raise AgentError("無效的匯出格式")
        files[f"part.{fmt}"] = base64.b64decode(value, validate=True)
    receipt = _dump({"model": result["model"], "events": result["events"], "exports": list(files)})
    output.mkdir(mode=0o700, parents=True, exist_ok=False)
    for name, data in files.items():
        (output / name).write_bytes(data)
    (output / "part.maker.json").write_text(_dump(result["model"]), encoding="utf-8")
    (output / "receipt.json").write_text(receipt, encoding="utf-8")
    return receipt


def main(argv=None):
    parser = argparse.ArgumentParser(prog="python3 -m studio.agent", allow_abbrev=False)
    parser.add_argument("--cjscope", action="store_true", required=True)
    parser.add_argument("request", type=Path)
    parser.add_argument("output", type=Path, help="A NEW directory")
    parser.add_argument("--credentials-file", type=Path)
    args = parser.parse_args(argv)
    try:
        if args.output.exists() or args.output.is_symlink():
            raise AgentError("目標目錄已存在")
        with args.request.open("rb") as stream:
            request = _load(stream.read(MAX_REQUEST + 1), MAX_REQUEST)
        username, password = _credentials(args.credentials_file)
        result = execute_cjscope(request, username=username, password=password)
        sys.stdout.write(_save(result, args.output))
        return 0
    except KeyboardInterrupt:
        return 130
    except AgentError as exc:
        message = str(exc)
    except TimeoutError:
        message = "CJScope 逾時"
    except (OSError, EOFError, ValueError, RecursionError, http.client.HTTPException,
            getpass.GetPassWarning) as exc:
        message = type(exc).__name__
    print(json.dumps({"error": message}, ensure_ascii=False), file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(main())
