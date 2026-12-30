"""One isolated Python process per backend and fixture."""
import json
from pathlib import Path
import re
import sys
from time import perf_counter

name, directory = sys.argv[1:]
start = perf_counter()
if name == "native":
    from bench.native import build
    from studio.kernel import inspect, read_step, write_step, write_stl
elif name == "builder":
    import build123d as bd
    from studio.kernel import inspect as check_brep

    def build(tree):
        op, *args = tree
        if op == "box":
            return bd.Box(*args, align=bd.Align.MIN)
        if op == "cyl":
            return bd.Cylinder(*args, align=(bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN))
        a, b = args
        if op == "rx":
            return bd.Rot(X=a) * build(b)
        if op == "move":
            return bd.Pos(*a) * build(b)
        return build(a) + build(b) if op == "add" else build(a) - build(b)

    def inspect(s):
        return check_brep(s.wrapped)

    def write_stl(s, path):
        if not bd.export_stl(s, path, tolerance=0.001, angular_tolerance=0.12):
            raise ValueError("STL failed")

    def write_step(s, path):
        if not bd.export_step(s, path):
            raise ValueError("STEP failed")

    read_step = bd.import_step
else:
    import manifold3d as mf
    import trimesh

    def build(tree):
        op, *args = tree
        if op == "box":
            return mf.Manifold.cube(args)
        if op == "cyl":
            return mf.Manifold.cylinder(args[1], args[0], quality=128)
        a, b = args
        if op == "rx":
            return build(b).rotate([a, 0, 0])
        if op == "move":
            return build(b).translate(a)
        return build(a) + build(b) if op == "add" else build(a) - build(b)

    def inspect(s):
        box = s.bounding_box()
        return dict(volume=s.volume(), size=[box[i+3]-box[i] for i in range(3)],
                    valid=s.status() == mf.Error.NoError and len(s.decompose()) == 1)

    def write_stl(s, path):
        m = s.to_mesh()
        trimesh.Trimesh(m.vert_properties[:, :3], m.tri_verts, process=False).export(path)


def elapsed():
    return round((perf_counter()-start)*1000, 3)


init = elapsed()
rows = []
for i, tree in enumerate(json.load(sys.stdin)):
    path = Path(directory, str(i))
    row = {}
    rows.append(row)
    try:
        start = perf_counter()
        shape = build(tree)
        row["raw"] = inspect(shape)
        row["build_ms"] = elapsed()
        start = perf_counter()
        write_stl(shape, path.with_suffix(".stl"))
        row["stl_ms"] = elapsed()
        if name != "mesh":
            step = path.with_suffix(".step")
            start = perf_counter()
            write_step(shape, step)
            row["step_ms"] = elapsed()
            start = perf_counter()
            row["step"] = inspect(read_step(step))
            row["read_ms"] = elapsed()
    except Exception as exc:
        row["error"] = repr(exc)
print(json.dumps(dict(init_ms=init, peak_kib=int(re.search(r"VmHWM:\s+(\d+)", Path("/proc/self/status").read_text())[1]),
                      rows=rows)))
