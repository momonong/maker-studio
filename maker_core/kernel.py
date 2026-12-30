"""Thin adapter to Open CASCADE. Millimetres, Z up, rotations in degrees."""
from math import isfinite

from nanocct.Bnd import Bnd_Box
from nanocct.BRepBndLib import BRepBndLib
from nanocct.BRepCheck import BRepCheck_Analyzer
from nanocct.BRepGProp import BRepGProp
from nanocct.BRepMesh import BRepMesh_IncrementalMesh
from nanocct.GProp import GProp_GProps
from nanocct.IFSelect import IFSelect_RetDone
from nanocct.Message import Message, Message_Warning
from nanocct.STEPControl import STEPControl_AsIs, STEPControl_Reader, STEPControl_Writer
from nanocct.StlAPI import StlAPI_Writer
from nanocct.TopAbs import TopAbs_COMPOUND, TopAbs_COMPSOLID, TopAbs_SOLID
from nanocct.TopoDS import TopoDS_Iterator


def inspect(shape):
    if shape.IsNull() or not BRepCheck_Analyzer(shape).IsValid():
        raise ValueError("無效的邊界表示實體")
    # A single nested solid is fine. Do not silently count stray faces as part of it.
    while shape.ShapeType() in (TopAbs_COMPOUND, TopAbs_COMPSOLID):
        parts = TopoDS_Iterator(shape)
        if not parts.More():
            raise ValueError("空的幾何集合")
        shape = parts.Value()
        parts.Next()
        if parts.More():
            raise ValueError("結果含多個實體或游離幾何，請檢查交集")
    if shape.ShapeType() != TopAbs_SOLID:
        raise ValueError("結果不是實體")
    mass = GProp_GProps()
    BRepGProp.VolumeProperties_s(shape, mass, True)
    box = Bnd_Box()
    BRepBndLib.AddOptimal_s(shape, box, False, False)
    b = box.Get()
    dims = [b.Xmax - b.Xmin, b.Ymax - b.Ymin, b.Zmax - b.Zmin]
    volume = mass.Mass()
    if not all(isfinite(x) and x > 0 for x in [volume, *dims]):
        raise ValueError("實體尺寸或體積無效")
    return {"volume": volume, "size": dims, "valid": True}


def write_step(shape, path):
    for printer in Message.DefaultMessenger_s().Printers():
        printer.SetTraceLevel(Message_Warning)
    writer = STEPControl_Writer()
    if (writer.Transfer(shape, STEPControl_AsIs) != IFSelect_RetDone
            or writer.Write(str(path)) != IFSelect_RetDone):
        raise ValueError("STEP export failed")


def read_step(path):
    reader = STEPControl_Reader()
    if reader.ReadFile(str(path)) != IFSelect_RetDone or not reader.TransferRoots():
        raise ValueError("STEP import failed")
    return reader.OneShape()


def write_stl(shape, path):
    mesh = BRepMesh_IncrementalMesh(shape, 0.03, False, 0.12, False)
    writer = StlAPI_Writer()
    writer.SetASCIIMode(False)
    if not mesh.IsDone() or not writer.Write(shape, str(path)):
        raise ValueError("STL export failed")
