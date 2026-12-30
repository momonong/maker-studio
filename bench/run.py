"""Run from the repository root. Only the Linux workers are measured."""
import json
import platform
from pathlib import Path
from statistics import median
import subprocess
import sys
from tempfile import TemporaryDirectory
from time import perf_counter

import trimesh

from bench.cases import CASES, fixture

BACKENDS = ("native", "builder", "wasm", "mesh")


def audit_stl(path):
    t = perf_counter()
    m = trimesh.load_mesh(path)
    return dict(volume=float(m.volume), size=m.extents.tolist(), triangles=len(m.faces),
                valid=bool(m.is_volume and m.body_count == 1),
                ms=round((perf_counter()-t)*1000, 3))


def check(data, size, volume, mesh):
    data["delta_mm"] = max(abs(a-b) for a, b in zip(data["size"], size, strict=True))
    data["rel_error"] = abs(data["volume"]/volume - 1)
    return (data["valid"] and data["delta_mm"] <= (0.05 if mesh else 0.01)
            and data["rel_error"] <= (1e-3 if mesh else 1e-6))


def trial(name, case, count, out):
    prefix = ["node", "bench/wasm.mjs"] if name == "wasm" else [
        sys.executable, "-m", "bench.worker", name]
    items = [fixture(case, p) for p in CASES[case]] * count
    r = subprocess.run([*prefix, out], text=True, capture_output=True, timeout=45,
                       input=json.dumps([x[0] for x in items]))
    if r.returncode:
        return dict(exit=r.returncode, error=(r.stderr or r.stdout)[-1000:])
    data = json.loads(r.stdout.strip().splitlines()[-1])
    for i, (row, (_, size, volume)) in enumerate(zip(data["rows"], items, strict=True)):
        row["variant"] = i % 2
        row["target"] = dict(size=size, volume=volume)
        path = Path(out, str(i))
        stl, step = path.with_suffix(".stl"), path.with_suffix(".step")
        if stl.exists():
            try:
                row["stl"] = audit_stl(stl)
                row["stl"]["bytes"] = stl.stat().st_size
            except Exception as exc:
                row["stl_error"] = repr(exc)
        if step.exists() and "step" in row:
            row["step"]["bytes"] = step.stat().st_size
            row["step"]["cylinder"] = "CYLINDRICAL_SURFACE" in step.read_text()
        fields = ["raw", "stl"] if name == "mesh" else ["raw", "stl", "step"]
        if name == "wasm" and step.exists():
            from studio.kernel import inspect, read_step
            try:
                row["native_step"] = inspect(read_step(step))
            except Exception as exc:
                row["native_read_error"] = repr(exc)
            fields.append("native_step")
        row["checks"] = {k: k in row and check(row[k], size, volume, k == "stl" or name == "mesh")
                         for k in fields}
        if name != "mesh" and case != "phone":
            row["checks"]["cylinder"] = row.get("step", {}).get("cylinder", False)
        row["ok"] = all(row["checks"].values())
    return data


def summary(trials):
    rows = [row for item in trials.values() for row in item.get("rows", [])]
    result = dict(passed=sum(row["ok"] for row in rows), n=len(rows))
    if not rows:
        return result
    result["peak_mib"] = round(max(i.get("peak_kib", 0) for i in trials.values())/1024, 2)
    result["init_ms"] = median(i["init_ms"] for i in trials.values() if "init_ms" in i)
    for key in ["build_ms", "stl_ms", "step_ms", "read_ms"]:
        values = [row[key] for row in rows if key in row]
        if values:
            result[key] = round(median(values), 3)
    return result


if __name__ == "__main__":
    smoke = "--smoke" in sys.argv
    results = {"python": platform.python_version(), "os": platform.platform(),
               "node": subprocess.check_output(["node", "-v"], text=True).strip(),
               "inputs": CASES, "trials": {}, "summary": {}}
    good = True
    for name in BACKENDS:
        trials = results["trials"][name] = {}
        for case in (["enclosure"] if smoke else CASES):
            with TemporaryDirectory() as temp:
                data = trials[case] = trial(name, case, 1 if smoke else 3, temp)
            issues = [r for r in data.get("rows", []) if not r["ok"]]
            if "error" in data or issues:
                good = False
                print(name, case, str(data.get("error") or issues[0])[:1100])
        results["summary"][name] = summary(trials)
        print(name, results["summary"][name], flush=True)
    output = Path(sys.argv[1])
    with output.open("x") as f:
        json.dump(results, f, indent=2, allow_nan=False)
        f.write("\n")
    sys.exit(0 if good else 1)
