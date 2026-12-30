"""The same finite, declarative command language drives GUI and CLI."""
import base64
from copy import deepcopy
import json
import math
from pathlib import Path
from tempfile import TemporaryDirectory

from .parts import BUILDERS, BASE, bd
from .kernel import inspect, write_step, write_stl


CONTRACT = json.loads(Path(__file__).with_name("contract.json").read_text(encoding="utf8"))
CATALOG = CONTRACT["catalog"]


def integer(value):
    return type(value) is int or type(value) is float and value.is_integer()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def keys(obj, *names):
    require(type(obj) is dict and set(obj) == set(names), f"欄位須為 {', '.join(names)}")


def number(x, lo, hi, name):
    require(type(x) in (int, float) and lo <= x <= hi and math.isfinite(x),
            f"{name} 須介於 {lo} 和 {hi} 之間")


def spec_for(kind):
    require(isinstance(kind, str) and kind in CATALOG, "未知的零件類型")
    return CATALOG[kind]


def tool(feature):
    keys(feature, "op", "shape", "at", "size")
    op, shape, at, size = (feature[k] for k in ("op", "shape", "at", "size"))
    require(op in ("add", "cut") and shape in ("box", "cylinder"), "特徵類型無效")
    require(type(at) is list and len(at) == 3 and type(size) is list
            and len(size) == (3 if shape == "box" else 2), "位置或尺寸欄位數量錯誤")
    for v in at:
        number(v, *CONTRACT["position"], "位置")
    for v in size:
        number(v, *CONTRACT["toolSize"], "工具尺寸")
    solid = (bd.Box(*size, align=BASE) if shape == "box"
             else bd.Cylinder(size[0]/2, size[1], align=BASE))
    return bd.Pos(*at) * solid


def rebuild(model):
    keys(model, "version", "unit", "kind", "params", "features")
    require(integer(model["version"]) and model["version"] == CONTRACT["version"]
            and model["unit"] == CONTRACT["unit"],
            "只接受第 1 版毫米專案")
    kind, p = model["kind"], model["params"]
    fields = spec_for(kind)["fields"]
    keys(p, *fields)
    for name, field in fields.items():
        number(p[name], field["min"], field["max"], field["label"])
        if field["unit"] == "個":
            require(integer(p[name]), "槽數須為整數")
    features = model["features"]
    require(type(features) is list and len(features) <= CONTRACT["maxFeatures"], "每份設計最多八個附加特徵")
    values = {k: int(v) if fields[k]["unit"] == "個" else v for k, v in p.items()}
    body = BUILDERS[kind](**values)
    info = inspect(body.wrapped)
    for f in features:
        cutter = tool(f)
        adding = f["op"] == "add"
        body = body + cutter if adding else body - cutter
        updated = inspect(body.wrapped)
        delta = (updated["volume"] - info["volume"]) * (1 if adding else -1)
        require(delta > 1e-6, "特徵沒有改變實體，請檢查位置及尺寸")
        info = updated
    return body.wrapped, info


def operation(cmd):
    require(type(cmd) is dict, "指令須為物件")
    op = cmd.get("op")
    require(type(op) is str and op in CONTRACT["operations"], "未知指令")
    keys(cmd, "op", *CONTRACT["operations"][op])
    return op


def change(model, cmd):
    op = operation(cmd)
    if op == "create":
        fields = spec_for(cmd["kind"])["fields"]
        return dict(version=CONTRACT["version"], unit=CONTRACT["unit"], kind=cmd["kind"], features=[],
                    params={k: v["default"] for k, v in fields.items()})
    require(model is not None, "請先建立零件")
    if op == "set":
        require(type(cmd["params"]) is dict and cmd["params"], "缺少參數")
        model["params"].update(cmd["params"])
    elif op == "feature":
        model["features"].append(cmd["feature"])
    elif op in ("remove", "replace"):
        i = cmd["index"]
        require(integer(i) and 0 <= i < len(model["features"]), "特徵索引無效")
        i = int(i)
        if op == "replace":
            model["features"][i] = cmd["feature"]
        else:
            model["features"].pop(i)
    else:
        raise ValueError("未知指令")
    return model


def export(shape, fmt):
    with TemporaryDirectory() as directory:
        path = Path(directory, "part." + fmt)
        {"step": write_step, "stl": write_stl}[fmt](shape, path)
        return path.read_bytes()


def execute(request, preview=False):
    keys(request, "model", "commands")
    require(len(json.dumps(request, separators=(",", ":"), ensure_ascii=False, allow_nan=False)
                .encode("utf8")) <= CONTRACT["maxBytes"], "指令須在 64 KiB 內")
    model = deepcopy(request["model"])
    commands = request["commands"]
    require(type(commands) is list and 1 <= len(commands) <= CONTRACT["maxCommands"], "須提供 1 至 24 條指令")
    events, files = [], {}
    if model is not None:
        shape, info = rebuild(model)
    for cmd in commands:
        op = operation(cmd)
        if op == "validate":
            require(model is not None, "尚無零件")
        elif op == "export":
            fmt = cmd["format"]
            require(model is not None and fmt in CONTRACT["formats"] and fmt not in files,
                    "請指定有效且不重複的匯出格式")
            files[fmt] = export(shape, fmt)
        else:
            require(not files, "匯出後不能再修改，請分批執行")
            model = change(model, cmd)
            shape, info = rebuild(model)
        events.append(dict(op=op, **info))
    if preview and not files:
        files["stl"] = export(shape, "stl")
    return dict(model=model, events=events, files={
        k: base64.b64encode(v).decode("ascii") for k, v in files.items()
    })
