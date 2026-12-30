"""Black-box interchange checks plus exact solid probes for functional features."""
from copy import deepcopy
import json
from math import cos, pi, radians, sin, tan
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from studio.model import execute, change, rebuild
from studio.parts import bd, phone, watch, enclosure
from studio.kernel import inspect, read_step, write_step, write_stl
from bench.cases import fixture
from bench.run import audit_stl, check


def create(kind):
    return change(None, dict(op="create", kind=kind))


def request(doc, *commands):
    return execute(dict(model=doc, commands=list(commands)))


def verify_files(directory, info):
    step = inspect(read_step(directory/"part.step"))
    stl = audit_stl(directory/"part.stl")
    for key, data in (("step", step), ("stl", stl)):
        if not check(data, info["size"], info["volume"], key == "stl"):
            raise AssertionError((key, data, info))
    return dict(step=step, stl=stl)


class ProductTests(unittest.TestCase):
    def test_designs_roundtrip(self):
        edits = dict(enclosure=dict(width=142, vents=0), watch=dict(angle=35),
                     phone=dict(gap=24, width=103), box=dict(radius=4, depth=62),
                     cylinder=dict(bore=12, diameter=56))
        for kind, params in edits.items():
            with self.subTest(kind=kind), TemporaryDirectory() as folder:
                base = create(kind)
                volume = None
                for p in ({}, params):
                    base["params"].update(p)
                    restored = json.loads(json.dumps(base))
                    shape, info = rebuild(restored)
                    self.assertNotEqual(volume, info["volume"])
                    volume = info["volume"]
                    write_step(shape, Path(folder, "part.step"))
                    write_stl(shape, Path(folder, "part.stl"))
                    verify_files(Path(folder), info)

    def test_phone_gap_at_plate(self):
        # Probe just above the deck and on both sides of the intended contact plane.
        for gap, angle in [(9, 32), (15, 18), (24, 8)]:
            s = phone(78, 92, angle, gap, 18)
            boundary = -37 + gap + 0.01*tan(radians(angle))
            self.assertTrue(s.is_inside((22, -37.01, 7.01)))
            self.assertFalse(s.is_inside((22, -36.99, 7.01)))
            self.assertFalse(s.is_inside((22, boundary-0.01, 7.01)))
            self.assertTrue(s.is_inside((22, boundary+0.01, 7.01)))
            self.assertFalse(s.is_inside((0, -37+gap/2, 3)))

    def test_watch_seat_and_cable(self):
        for angle in (5, 32):
            a = radians(angle)
            s = watch(64, angle, 30, 0.3, 4)
            def probe(x, depth):
                y = -4.5+depth
                return s.is_inside((x, -16+y*cos(a)+56*sin(a), 4-y*sin(a)+56*cos(a)))
            self.assertFalse(probe(0, 8))
            self.assertFalse(probe(15.29, 3.99))
            self.assertTrue(probe(15.31, 3.99))
            self.assertTrue(probe(15.29, 4.01))

    def test_enclosure_boss_port_and_vents(self):
        s = enclosure(108, 72, 32, 2.4, 8, 3.2, 22, 7)
        for x in (-43, 43):
            for y in (-25, 25):
                self.assertFalse(s.is_inside((x+1.59, y, 7)))
                self.assertTrue(s.is_inside((x+1.61, y, 7)))
                self.assertTrue(s.is_inside((x, y, 2)))
        self.assertFalse(s.is_inside((10.99,-35,16)))
        self.assertTrue(s.is_inside((11.01,-35,16)))
        self.assertTrue(s.is_inside((0,35,16)))
        for x in (-53,53):
            for i in range(-3,4):
                self.assertFalse(s.is_inside((x,4.5*i,16)))
                self.assertTrue(s.is_inside((x,4.5*i+2,16)))

    def test_boolean_edit_and_remove(self):
        doc = create("box")
        add = dict(op="add", shape="box", at=[0,0,19], size=[10,10,6])
        cut = dict(op="cut", shape="cylinder", at=[0,0,-1], size=[10,22])
        result = request(doc, dict(op="feature", feature=add),
                         dict(op="replace", index=0, feature=cut), dict(op="remove", index=0))
        for event, volume in zip(result["events"], [80500,80000-500*pi,80000], strict=True):
            self.assertAlmostEqual(event["volume"], volume)
        self.assertEqual(result["model"], doc)

    def test_invalid_documents_and_commands(self):
        box = create("box")
        for doc in [{**box, "unit":"in"}, {**box, "version":True}, {**box, "extra":0},
                    {**box, "features":[{}]*9}, {**box, "params":{}}]:
            with self.assertRaises(ValueError):
                request(doc, {"op":"validate"})
        for p in [{"height":float("nan")}, {"width":True}, {"depth":1e30}, {"radius":1e-10},
                  {"width":5, "radius":2.5}, {"unknown":12}]:
            with self.assertRaises(ValueError):
                request(box, dict(op="set",params=p))
        for cmd in ({"op":"eval"}, {"op":"export","format":"../part"},
                    {"op":"remove","index":-1}, {"op":"validate","path":"/tmp/part"}):
            with self.assertRaises(ValueError):
                request(box, cmd)
        self.assertEqual(box, create("box"))

    def test_disconnected_or_ineffective_feature(self):
        doc = create("box")
        before = deepcopy(doc)
        for op in ("add","cut"):
            f = dict(op=op, shape="cylinder", at=[150,0,0], size=[5,5])
            with self.assertRaises(ValueError):
                request(doc, {"op":"feature","feature":f})
        self.assertEqual(doc,before)

    def test_stray_geometry(self):
        mixed = bd.Compound(children=[bd.Box(5,5,5),bd.Pos(50,0,0)*bd.Rectangle(3,3)])
        with self.assertRaises(ValueError):
            inspect(mixed.wrapped)

    def test_fixture_limits(self):
        for kind, p in (("phone",dict(width=-10)),("watch",dict(angle=75)),
                        ("enclosure",dict(width=100,hole=10))):
            with self.assertRaises(ValueError):
                fixture(kind,p)

    def test_agent_receipt(self):
        d = Path("evidence/agent")
        doc = json.loads((d/"part.maker.json").read_text())
        receipt = json.loads((d/"receipt.json").read_text())
        self.assertEqual(receipt["model"], doc)
        self.assertEqual([e["op"] for e in receipt["events"]],
                         ["create","set","feature","validate","export","export"])
        shape, info = rebuild(doc)
        self.assertEqual(info["size"], [120,72,36])
        self.assertAlmostEqual(receipt["events"][1]["volume"] - info["volume"], pi*36*2.4)
        self.assertAlmostEqual(receipt["events"][-1]["volume"],info["volume"])
        with TemporaryDirectory() as exports:
            folder = Path(exports)
            write_step(shape, folder / "part.step")
            write_stl(shape, folder / "part.stl")
            verify_files(folder, info)


if __name__ == "__main__":
    unittest.main()
