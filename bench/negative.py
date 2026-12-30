"""Bypass fixture input filters to expose backend differences on invalid parts."""
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from bench.run import BACKENDS, audit_stl

BOX = ["box", 10, 10, 10]
TREES = {
    "disconnect": ["add", BOX, ["move", [30, 0, 0], BOX]],
    "empty": ["cut", BOX, ["move", [-1, -1, -1], ["box", 12, 12, 12]]],
}


def run(name):
    prefix = ["node", "bench/wasm.mjs"] if name == "wasm" else [
        sys.executable, "-m", "bench.worker", name]
    with TemporaryDirectory() as folder:
        result = subprocess.run([*prefix, folder], input=json.dumps(list(TREES.values())),
                                text=True, capture_output=True, timeout=35, check=True)
        # Empty manifold bounding boxes can contain -Infinity. Preserve the
        # exceptional token as a string rather than emitting invalid JSON.
        records = json.loads(result.stdout.strip().splitlines()[-1], parse_constant=str)["rows"]
        for i, row in enumerate(records):
            stl = Path(folder, f"{i}.stl")
            if stl.exists():
                try:
                    row["stl"] = audit_stl(stl)
                except Exception as error:
                    row["stl_error"] = repr(error)
            row["accepted"] = bool(row.get("raw", {}).get("valid") and
                                   row.get("stl", {}).get("valid") and
                                   row.get("step", {}).get("valid", name=="mesh"))
        return dict(zip(TREES, records, strict=True))


if __name__ == "__main__":
    data = {name: run(name) for name in BACKENDS}
    print(json.dumps(data, indent=2, allow_nan=False))
    assert not any(row["accepted"] for backend in data.values() for row in backend.values())
