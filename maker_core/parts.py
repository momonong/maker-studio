"""Parametric designs. The origin is the centre of the footprint at Z=0."""
from math import cos, radians, tan

from nanocct.OSD import OSD_ThreadPool

# Keep OCCT's internal parallel calls within a single worker.
OSD_ThreadPool.DefaultPool_s(1).SetNbDefaultThreadsToLaunch(1)

import build123d as bd

BASE = (bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN)


def rounded(w, d, h, r=0):
    if r == 0:
        return bd.Box(w, d, h, align=BASE)
    if r < 0.1 or min(w, d)-2*r < 0.1:
        raise ValueError("圓角須為 0 或至少 0.1 mm，並保留至少 0.1 mm 直邊")
    return bd.extrude(bd.RectangleRounded(w, d, r), amount=h)


def enclosure(width, depth, height, wall, radius, hole, port, vents):
    if radius < wall + 0.5:
        raise ValueError("外圓角須比壁厚至少大 0.5 mm")
    if port > width - 40:
        raise ValueError("接頭開口寬度須比外寬至少小 40 mm")
    if vents and (vents-1)*4.5 + 3 > depth - 2*radius - 4:
        raise ValueError("散熱槽超出直壁，請減少槽數或增加深度")
    case = rounded(width, depth, height, radius)
    case -= bd.Pos(Z=wall) * rounded(width-2*wall, depth-2*wall, height, radius-wall)
    for x in (-width/2+11, width/2-11):
        for y in (-depth/2+11, depth/2-11):
            post = bd.Cylinder(4.8, 15, align=BASE) - bd.Cylinder(hole/2, 16, align=BASE)
            case += bd.Pos(x, y, wall) * post
    # Cut through the front wall only. A small circular opening accepts a status LED.
    front = bd.Pos(0, -depth/2+wall/2, height/2) * bd.Rot(X=90)
    case -= front * bd.Pos(Z=-wall) * rounded(port, 10, 2*wall, 2)
    case -= front * bd.Pos(port/2+7, 0, 0) * bd.Cylinder(2, 2*wall)
    if vents:
        tool = bd.Rot(Y=90) * bd.Pos(Z=-wall) * rounded(height-12, 2.8, 2*wall, 1.3)
        cutters = [bd.Pos(x, (i-(vents-1)/2)*4.5, height/2)*tool
                   for x in (-width/2+wall/2, width/2-wall/2) for i in range(vents)]
        case = case.cut(*cutters)
    return case


def phone(width, length, angle, gap, cable):
    base = rounded(width, 96, 7, 7)
    lip = bd.Pos(0, -40, 5) * rounded(width-8, 6, 13, 2)
    back = bd.Box(width-8, 5, length, align=BASE)
    top = back.edges().filter_by(bd.Axis.Y).sort_by(bd.Axis.Z)[-2:]
    back = bd.fillet(top, 6)
    # The lower opening is measured horizontally at z=7, not at the buried pivot.
    a = radians(angle)
    pivot = -37 + gap + 2.5/cos(a) - 3*tan(a)
    back = bd.Pos(0, pivot, 4) * bd.Rot(X=-angle) * back
    end = -37 + gap - 2.5
    notch = bd.Pos(0, (end-55)/2, -1) * rounded(cable, end+55, 22, 3)
    return base + lip + back - notch


def watch(width, angle, diameter, clearance, recess):
    r = diameter/2 + clearance
    if width < 2*r + 12:
        raise ValueError("底座太窄，充電盤兩側須保留支撐")
    base = rounded(width, 86, 8, 8)
    plate = bd.Box(width-6, 9, 84, align=BASE)
    plate = bd.fillet(plate.edges().filter_by(bd.Axis.Y).sort_by(bd.Axis.Z)[-2:], 10)
    center = bd.Pos(0, -5.5, 56) * bd.Rot(X=-90)
    plate -= center * bd.Cylinder(r, recess+1, align=BASE)
    plate -= center * bd.Cylinder(8, 13, align=BASE)
    return base + bd.Pos(0, -16, 4) * bd.Rot(X=-angle) * plate


def cylinder(diameter, height, bore):
    if (0 < bore < 0.1) or diameter-bore < 0.2:
        raise ValueError("中心孔須為 0 或至少 0.1 mm，並保留至少 0.1 mm 壁厚")
    body = bd.Cylinder(diameter/2, height, align=BASE)
    if bore:
        body -= bd.Pos(Z=-1)*bd.Cylinder(bore/2, height+2, align=BASE)
    return body


def box(width, depth, height, radius):
    return rounded(width, depth, height, radius)


BUILDERS = dict(enclosure=enclosure, phone=phone, watch=watch, box=box, cylinder=cylinder)
