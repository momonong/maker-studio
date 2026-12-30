from math import radians
from nanocct.BRepAlgoAPI import BRepAlgoAPI_Cut, BRepAlgoAPI_Fuse
from nanocct.BRepBuilderAPI import BRepBuilderAPI_Transform
from nanocct.BRepPrimAPI import BRepPrimAPI_MakeBox, BRepPrimAPI_MakeCylinder
from nanocct.gp import gp_Ax1, gp_Dir, gp_Pnt, gp_Trsf, gp_Vec


def build(tree):
    op, *args = tree
    if op == "box":
        return BRepPrimAPI_MakeBox(*args).Shape()
    if op == "cyl":
        return BRepPrimAPI_MakeCylinder(*args).Shape()
    a, b = args
    if op in ("move", "rx"):
        tr = gp_Trsf()
        if op == "move":
            tr.SetTranslation(gp_Vec(*a))
        else:
            tr.SetRotation(gp_Ax1(gp_Pnt(), gp_Dir(1, 0, 0)), radians(a))
        return BRepBuilderAPI_Transform(build(b), tr).Shape()
    action = {"cut": BRepAlgoAPI_Cut, "add": BRepAlgoAPI_Fuse}[op]
    result = action(build(a), build(b))
    if not result.IsDone() or result.HasErrors():
        raise ValueError(f"{op} failed")
    result.SimplifyResult()
    return result.Shape()
