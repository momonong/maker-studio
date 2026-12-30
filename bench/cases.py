"""Shared CSG fixtures and independently calculated physical expectations."""
from math import cos, pi, radians, sin

CASES = {
    "phone": [{"width": 72}, {"width": 86}],
    "enclosure": [{"width": 92, "hole": 3.2}, {"width": 108, "hole": 4}],
    "watch": [{"angle": 12}, {"angle": 32}],
}


def fixture(kind, p):
    if kind == "enclosure":
        w, h = p["width"], p["hole"]
        if w < 60 or not 0 < h < 9:
            raise ValueError("invalid width or screw hole")
        tree = ["cut", ["box", w, 60, 28], ["move", [2, 2, 2], ["box", w-4, 56, 28]]]
        for x in (9, w-9):
            for y in (9, 51):
                tree = ["add", tree, ["move", [x, y, 1], ["cyl", 4.5, 12]]]
                tree = ["cut", tree, ["move", [x, y, 2], ["cyl", h/2, 12]]]
        tree = ["cut", tree, ["move", [w/2-9, -1, 8], ["box", 18, 4, 10]]]
        volume = w*60*28 - (w-4)*56*26 + 4*pi*(4.5**2-(h/2)**2)*11 - 18*2*10
        return tree, [w, 60, 28], volume
    phone = kind == "phone"
    w, a, d = (p["width"], 18, 85) if phone else (60, p["angle"], 95)
    if w < 50 or not 5 <= a <= 35:
        raise ValueError("invalid stand dimensions")
    rad = radians(a)
    t, b, length = 5, 3, 78
    plate = ["box", w, t, length]
    volume = w*d*7 + w*t*(length - (b + t*sin(rad)/2)/cos(rad))
    if not phone:
        hole = ["move", [w/2, -1, 54], ["rx", -90, ["cyl", 15, t+2]]]
        plate = ["cut", plate, hole]
        volume -= pi*15**2*t
    plate = ["move", [0, 24, 7-b], ["rx", -a, plate]]
    tree = ["add", ["box", w, d, 7], plate]
    if phone:
        tree = ["add", tree, ["box", w, 6, 16]]
        tree = ["cut", tree, ["move", [w/2-8, -1, -1], ["box", 16, 19, 19]]]
        volume += (w-16)*6*9 - 16*18*7
    return tree, [w, d, 7-b + length*cos(rad)], volume
