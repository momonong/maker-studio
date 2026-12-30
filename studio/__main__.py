"""python -m studio [serve | catalog | run request.json output-directory]"""
import argparse
import base64
import json
from pathlib import Path
import sys

from .server import server


def dump(data):
    return json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False) + "\n"


def main():
    parser = argparse.ArgumentParser(prog="studio")
    subs = parser.add_subparsers(dest="action")
    serve = subs.add_parser("serve")
    serve.add_argument("--port", type=int, default=8787)
    subs.add_parser("catalog")
    run = subs.add_parser("run")
    run.add_argument("request", help="JSON file or - for stdin")
    run.add_argument("output", type=Path, help="A NEW directory")
    args = parser.parse_args()
    if args.action == "catalog":
        from maker_core import CATALOG
        sys.stdout.write(dump(CATALOG))
    elif args.action == "run":
        from maker_core import execute
        data = sys.stdin.read() if args.request == "-" else Path(args.request).read_bytes()
        result = execute(json.loads(data))
        files = result.pop("files")
        args.output.mkdir(parents=True, exist_ok=False)
        for fmt, encoded in files.items():
            (args.output / f"part.{fmt}").write_bytes(base64.b64decode(encoded))
        (args.output / "part.maker.json").write_text(dump(result["model"]), encoding="utf8")
        result["exports"] = [f"part.{k}" for k in files]
        (args.output / "receipt.json").write_text(dump(result), encoding="utf8")
        sys.stdout.write(dump(result))
    else:
        with server(getattr(args, "port", 8787)) as http:
            print(f"Maker Studio  http://127.0.0.1:{http.server_port}/", flush=True)
            http.serve_forever()


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
    except Exception as exc:
        print(json.dumps({"error": str(exc), "type": type(exc).__name__}, ensure_ascii=False),
              file=sys.stderr)
        sys.exit(1)
