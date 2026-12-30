"""Capture installed distribution metadata. Does not infer source-code rights."""
from importlib.metadata import distributions
import json
from pathlib import Path

PY_NOTES = {
    "ocpsvg": "Apache-2.0 (wheel LICENSE)",
    "ptyprocess": "ISC (wheel LICENSE)",
    "lib3mf": "BSD-2-Clause (upstream LICENSE)",
    "trimesh": "MIT", "scipy": "BSD-3-Clause and bundled components",
    "traitlets": "BSD-3-Clause", "manifold3d": "Apache-2.0",
}
results = []
for dist in sorted(distributions(), key=lambda d:d.name.lower()):
    name, md = dist.name, dist.metadata
    label = PY_NOTES.get(name, md.get("License-Expression") or md.get("License"))
    if not label:
        label = ", ".join(i.split("::")[-1].strip() for i in md.get_all("Classifier", [])
                          if i.startswith("License"))
    notices = [str(p) for p in dist.files if "dist-info" in str(p) and
               any(k in str(p).lower() for k in ("license", "copying", "notice"))]
    group = "bench" if name in ("manifold3d", "trimesh") else "runtime"
    results.append(dict(package=name, version=dist.version, license=label, group=group,
                        url=f"https://pypi.org/project/{name}/{dist.version}/", files=notices))
for folder, spec in json.loads(Path("package-lock.json").read_text())["packages"].items():
    if not folder:
        continue
    name = folder.removeprefix("node_modules/")
    notices = [str(p) for p in Path(folder).iterdir()
               if p.name.lower().startswith(("license","notice","copying"))]
    results.append(dict(package=name, version=spec["version"], license=spec["license"],
                        group="tool" if spec.get("dev") else "runtime",
                        url=f'https://www.npmjs.com/package/{name}/v/{spec["version"]}', files=notices))
print(json.dumps(results, indent=2, ensure_ascii=False))
