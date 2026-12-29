"""Hầm phụ xương và đất: Hầm Cốt Nữ Tu (ossuary), Hang Quỷ Đói (den)."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _halls import *

IVORY = material('ivory', (0.6, 0.53, 0.41), (0.44, 0.36, 0.26), 'bone', 0.6, edge=(0.8, 0.74, 0.6), wear=0.5, bump=0.008, radius=0.01, vary=0.4, grime=0.5)
LIME = material('limestone', (0.4, 0.385, 0.355), (0.27, 0.255, 0.24), edge=(0.62, 0.59, 0.54), wear=0.6, moss=0.0, crack=0.5, bump=0.024)
CRYPT = material('mortar', (0.12, 0.1, 0.085), (0.075, 0.062, 0.054), wear=0.1, bump=0.03, grime=0.6)
LINEN = material('linen', (0.5, 0.48, 0.44), (0.34, 0.32, 0.3), 'cloth', 0.95, edge=(0.62, 0.6, 0.55), wear=0.3, bump=0.01, vary=0.2)
WAX = material('wax', (0.68, 0.64, 0.55), (0.52, 0.48, 0.4), 'flat', 0.45, wear=0.3, bump=0.006, vary=0.15, grime=0, glow=(0.34, 0.27, 0.17))

BIG = skull_piece((0, 0, 0), 0.5, tris=420, mat=IVORY)


def tiny():
    """Sọ xếp tường: chỉ mặt trước, chừng 45 tam giác, hốc mắt là mảng tối. Nửa bề cao 0,5."""
    dome = ball((0, 0.1, 0), (0.33, 0.36, 0.38), IVORY, seg=7, rings=5)
    dome.f = [f for f in dome.f if any(dome.v[i].z > -0.02 or dome.v[i].y > 0.3 for i in f)]
    jaw = box((0, -0.27, 0.13), (0.3, 0.3, 0.32), IVORY, skip='z')
    hole = lambda x, y, r, z: Piece([(x + math.cos(i * 1.257 + 0.3) * r, y + math.sin(i * 1.257 + 0.3) * r, z - abs(x) * 0.25) for i in range(5)], [(0, 1, 2, 3, 4)], VOID)
    return [dome, jaw, hole(-0.15, 0.02, 0.105, 0.42), hole(0.15, 0.02, 0.105, 0.42), hole(0, -0.16, 0.05, 0.31)]


def skull(c, s, yaw=0.0, pitch=0.0, src=None):
    return many(src or tiny(), c, rot=R(0, yaw, 0) @ R(pitch, 0, 0), k=s * 2)


def knob(c, r=0.05):
    """Đầu xương ống nhìn thẳng: nắp vồng hai múi, tám tam giác."""
    a, c = ri(0, 3), V(c)
    rim = [c + V((math.cos(t) * k, math.sin(t) * k, -r * 0.2)) for t in [i * PI / 4 for i in range(8)] for k in (r * (1.0 + 0.35 * math.cos(2 * (t - a))),)]
    return [Piece(rim + [c + V((0, 0, r * 0.4))], [(i, (i + 1) % 8, 8) for i in range(8)], IVORY)]


def femur(a, b, r=0.035):
    a, b = V(a), V(b)
    d = (b - a).normalized()
    side = d.cross(V((0.01, 0.1, 1))).normalized() * r * 0.9
    out = [tube([a, a.lerp(b, 0.5), b], [r * 1.15, r * 0.75, r * 1.15], IVORY, seg=5, n=2)]
    for p in (a, b):
        out += [ball(p + side * k, r * 1.5, IVORY, seg=5, rings=3) for k in (1, -1)]
    return out


def skull_row(y, s=0.17, z=0.2, x0=-1.0, x1=1.0, skip=None):
    out, n = [], round((x1 - x0) / (s * 1.55))
    for i in range(n):
        x = x0 + (x1 - x0) * (i + 0.5) / n
        if not skip or not skip(x, y):
            out += skull((x, y + ri(-0.01, 0.01), z), s * ri(0.94, 1.04), ri(-0.18, 0.18), ri(-0.08, 0.12))
    return out


def knob_rows(y0, y1, z=0.2, x0=-1.0, x1=1.0, skip=None, p=0.15):
    out, rows = [], max(1, round((y1 - y0) / (p * 0.88)))
    for j in range(rows):
        y = y0 + (y1 - y0) * (j + 0.5) / rows
        n = round((x1 - x0) / p)
        for i in range(n):
            x = x0 + (x1 - x0) * (i + 0.5 * (j % 2) + 0.25) / n
            if not skip or not skip(x, y):
                out += knob((x, y, z), p * 0.47)
    return out


def bone_wall(k):
    """Tường xếp sọ xen đầu xương ống, chân và gờ bằng đá vôi."""
    out = back(CRYPT, d=0.18) + [box((0, 0.2, 0.22), (2.0, 0.4, 0.26), LIME, j=0.012, b=0.04, skip='z'), box((0, 3.27, 0.24), (2.0, 0.26, 0.3), LIME, j=0.012, b=0.04, skip='z')]
    if k == 0:
        for y in (0.6, 1.62, 2.64):
            out += skull_row(y)
        out += knob_rows(0.8, 1.42) + knob_rows(1.83, 2.45) + skull_row(2.96, 0.15)
    else:  # thập tự bằng sọ trên nền đầu xương
        cross = lambda x, y: abs(x) < 0.19 and 0.75 < y < 2.95 or abs(x) < 0.68 and 2.05 < y < 2.42
        out += knob_rows(0.42, 3.12, skip=cross)
        out += [s for i in range(7) for s in skull((0, 0.9 + i * 0.31, 0.24), 0.165, ri(-0.15, 0.15))] + [s for x in (-0.54, -0.27, 0.27, 0.54) for s in skull((x, 2.24, 0.24), 0.16, ri(-0.2, 0.2))]
    return out


def loculus(k):
    """Ngăn vòm: một nữ tu khô khoác khăn trắng; ngăn kia để trống, chỉ có nến."""
    inside = lambda x, y: abs(x) < 0.7 * (1 if y < 1.75 else max(0, 1 - ((y - 1.75) / 1.2) ** 1.6)) + 0.1
    out = back(CRYPT, d=0.18) + [box((0, 0.24, 0.3), (2.0, 0.48, 0.4), LIME, j=0.012, b=0.04, skip='z'), box((0, 3.27, 0.24), (2.0, 0.26, 0.3), LIME, j=0.012, b=0.04, skip='z'), plate(0.6, 0.48, 1.8, 2.75, 0.19, VOID), arch_line(0.68, 0.48, 1.8, 2.88, 0.27, 0.1, LIME, seg=8)]
    out += knob_rows(0.5, 3.12, skip=inside) + skull((0, 2.98, 0.4), 0.17)
    if k == 0:
        y = 0.48
        b = [lathe([(0.36, y), (0.3, y + 0.3), (0.22, y + 0.8), (0.27, y + 1.2), (0.14, y + 1.4)], LINEN, (0, 0, 0.38), 24, shape=lambda a, q: 1 + 0.09 * math.sin(a * 6) + 0.04 * math.sin(a * 11), squash=0.62, caps=(True, True))]
        for s in (-1, 1):
            b += [tube([(s * 0.24, y + 1.2, 0.38), (s * 0.3, y + 0.9, 0.44), (s * 0.05, y + 0.85, 0.58)], [0.09, 0.085, 0.05], LINEN, seg=8, n=6), tube([(s * 0.12, y + 1.75, 0.36), (s * 0.23, y + 1.4, 0.37), (s * 0.3, y + 0.8, 0.34)], [0.05, 0.07, 0.04], LINEN, seg=6, n=5)]
        out += [sculpt(b + [ball((0, y + 1.6, 0.32), (0.19, 0.24, 0.13), LINEN)], LINEN, voxel=0.03, smooth=1, tris=800)] + skull((0, y + 1.55, 0.46), 0.15, 0.1, 0.3) + femur((-0.08, y + 0.9, 0.62), (0.12, y + 0.78, 0.62), 0.02)
    for x, h in ((-0.5, 0.26), (-0.36, 0.16), (0.4, 0.2), (0.53, 0.3)) + (((-0.1, 0.34), (0.08, 0.24)) if k else ()):
        out.append(lathe([(0.07, 0), (0.048, 0.03), (0.042, h)], WAX, (x, 0.48, 0.44), 7))
    return out


def bone_low():
    return back(CRYPT, 1.0) + [box((0, 0.1, 0.2), (2.0, 0.2, 0.2), LIME, b=0.03, skip='z')] + skull_row(0.42, 0.17) + knob_rows(0.6, 0.98)


def bone_cap(k):
    out = [box((0, -0.04, 0), (1.03, 0.2, 1.03), LIME, j=0.012, b=0.035, skip='y')]
    if k == 1:
        for x in (-0.25, 0.25):
            out += skull((x, 0.18, 0.22), 0.16, ri(-0.5, 0.5)) + skull((x + ri(-0.04, 0.04), 0.18, -0.24), 0.155, ri(-0.5, 0.5))
    if k == 2:
        out += femur((-0.42, 0.1, -0.2), (0.4, 0.1, -0.1), 0.045) + femur((-0.38, 0.1, 0.18), (0.44, 0.1, 0.1), 0.045) + femur((-0.3, 0.17, -0.3), (0.2, 0.18, 0.36), 0.04)
    return out


def bone_pillar(k):
    """Trụ đá bọc các vành sọ và bó xương đùi dựng đứng."""
    h = 3.5 if k == 0 else 1.75
    out = [lathe([(0.86, 0), (0.86, 0.2), (0.76, 0.28), (0.62, 0.36)], LIME, seg=8, turn=PI / 8, caps=(False, False)), lathe([(0.46, 0.3), (0.46, h)], CRYPT, seg=12)]
    y = 0.52
    while y < h - 0.15:
        for i in range(9):
            a = i * 2 * PI / 9 + y
            out += skull((math.cos(a) * 0.5, y, math.sin(a) * 0.5), 0.155, HALF - a, ri(-0.05, 0.1))
        if y + 0.95 < h:
            for i in range(11):
                a = i * 2 * PI / 11
                out += femur((math.cos(a) * 0.5, y + 0.22, math.sin(a) * 0.5), (math.cos(a) * 0.5, y + 0.76, math.sin(a) * 0.5), 0.052)
        y += 1.0
    if k == 0:
        out += [lathe([(0.55, 3.45), (0.72, 3.6), (0.88, 3.68), (0.88, 3.82)], LIME, seg=8, turn=PI / 8)]
        out += [s for a in [PI / 4 + i * HALF for i in range(4)] for s in skull((math.cos(a) * 0.72, 3.4, math.sin(a) * 0.72), 0.17, HALF - a, 0.3)]
    else:
        for i in range(9):
            a, r = i * 2.4, 0.15 * math.sqrt(i)
            out += skull((math.cos(a) * r, h + 0.12 - r * 0.2, math.sin(a) * r), 0.15, ri(0, 6), ri(-0.4, 0.4))
        out += [s for a in (0.4, 2.2, 4.4) for s in skull((math.cos(a) * 0.86, 0.12, math.sin(a) * 0.86), 0.15, ri(0, 6))]
    return out


def tomb(k):
    """Bệ đá: thi thể quấn vải trắng; bản hai là hòm kính xương thánh."""
    out = [box((0, 0.1, 0), (1.94, 0.2, 1.16), LIME, j=0.015, b=0.04, skip='y'), box((0, 0.42, 0), (1.66, 0.46, 0.84), LIME, skip='yY'), box((0, 0.7, 0), (1.86, 0.12, 1.06), LIME, j=0.012, b=0.035)]
    out += [s for x in (-0.6, -0.3, 0, 0.3, 0.6) for z in (-1, 1) for s in skull((x, 0.42, z * 0.42), 0.13, 0 if z > 0 else PI)]
    if k == 0:
        b = [ball((-0.62, 0.92, 0), (0.15, 0.14, 0.13), LINEN), ball((-0.25, 0.88, 0), (0.32, 0.15, 0.22), LINEN), ball((0.2, 0.85, 0), (0.36, 0.12, 0.17), LINEN), ball((0.68, 0.88, 0), (0.12, 0.14, 0.12), LINEN)]
        s_ = sculpt(b, LINEN, voxel=0.03, tris=420)
        out += [s_] + [lathe([(q, -0.03), (q + 0.012, 0), (q, 0.03)], ROPE, (x, 0.86, 0), 12, (0, 0, HALF), caps=(False, False)) for x, q in ((-0.42, 0.18), (-0.05, 0.19), (0.38, 0.145))]
        out.append(sheet(8, 4, lambda u, v: (-0.5 + u * 1.1, 0.8 - v * (0.42 + 0.08 * math.sin(u * 11)), 0.16 + 0.4 * min(1, v * 3) + 0.03 * math.sin(u * 14)), LINEN, 0.015))
    else:
        for i in range(13):
            a, r = i * 2.4, 0.13 * math.sqrt(i)
            out += skull((math.cos(a) * r * 1.5, 0.9 + 0.22 * (1 - r * 1.9), math.sin(a) * r * 0.8), 0.14, ri(-1, 1), ri(-0.2, 0.2))
        out += femur((-0.8, 0.81, 0.36), (0.1, 0.81, 0.42), 0.04) + femur((0.75, 0.81, 0.35), (0.0, 0.84, 0.4), 0.04)
    return out


def spine():
    """Chân nến bằng cột sống, đĩa sọ, chùm nến trắng; ngọn lửa ở 1,38."""
    out = [lathe([(0.52, 0), (0.5, 0.12), (0.3, 0.18)], LIME, seg=8)]
    for i in range(9):
        y = 0.22 + i * 0.075
        out += [ball((0, y, 0), (0.11, 0.045, 0.11), IVORY, seg=8, rings=4)] + [ball((math.cos(a) * 0.14, y, math.sin(a) * 0.14), (0.06, 0.03, 0.03), IVORY, seg=5, rings=3) for a in (i * 0.5, i * 0.5 + PI)]
    out += [s for i in range(5) for s in skull((math.cos(i * 1.257) * 0.3, 0.98, math.sin(i * 1.257) * 0.3), 0.15, HALF - i * 1.257, 0.15)] + [lathe([(0.2, 0.88), (0.42, 1.08), (0.44, 1.12)], LIME, seg=12)]
    for i in range(9):
        a, r = i * 2.4, 0.13 * math.sqrt(i)
        out.append(lathe([(0.07, 0), (0.052, 0.04), (0.044, 0.28 - r * 0.35 + ri(-0.03, 0.03))], WAX, (math.cos(a) * r, 1.11, math.sin(a) * r), 7))
    return out + [tube([(math.cos(a) * 0.4, 1.12, math.sin(a) * 0.4), (math.cos(a) * 0.46, 1.0, math.sin(a) * 0.46), (math.cos(a) * 0.45, 0.82, math.sin(a) * 0.45)], [0.045, 0.04, 0.01], WAX, seg=5, n=3) for a in (0.6, 1.9, 3.1, 4.4, 5.6)]


def bone_sconce():
    """Cẳng tay xương chìa khỏi tường, bàn tay đỡ nến."""
    out = [lathe([(0.17, -0.06), (0.15, 0.05)], LIME, (0, -0.5, -0.18), 8, (HALF, 0, 0))] + femur((0, -0.5, -0.12), (0, -0.26, 0.04), 0.035) + [lathe([(0.05, -0.25), (0.12, -0.2), (0.14, -0.17)], IVORY, (0, 0, 0.05), 9)]
    for i in range(5):
        a = i * 1.257 + 0.3
        out.append(tube([(math.cos(a) * 0.05, -0.27, 0.05 + math.sin(a) * 0.05), (math.cos(a) * 0.15, -0.2, 0.05 + math.sin(a) * 0.15), (math.cos(a) * 0.14, -0.06, 0.05 + math.sin(a) * 0.14)], [0.022, 0.02, 0.01], IVORY, seg=4, n=4))
    return out + [lathe([(0.06, 0), (0.045, 0.03), (0.038, h)], WAX, (x, -0.18, 0.05 + z), 7) for x, z, h in ((0, 0, 0.18), (-0.07, 0.03, 0.11), (0.07, 0.04, 0.08))]


def skulls():
    return [s for i in range(6) for s in skull((math.cos(i * 2.4) * 0.2 * math.sqrt(i), 0.13 + (0.2 if i == 0 else 0), math.sin(i * 2.4) * 0.2 * math.sqrt(i)), 0.15, ri(0, 6), ri(-0.3, 0.3))] + femur((-0.5, 0.05, 0.2), (0.05, 0.05, 0.5), 0.035) + femur((0.2, 0.05, -0.5), (0.55, 0.05, 0.0), 0.035)


def mother():
    """Mẹ Bề Trên bằng xương: khung xương trùm khăn dang tay, hào quang ghép sọ và xương đùi, bầy sọ dưới chân."""
    out = [box((0, 1.7, -0.3), (6.4, 3.4, 1.2), CRYPT, skip='y'), box((0, 3.45, 0.1), (6.6, 0.26, 1.9), LIME, j=0.02, b=0.05)]
    y = 3.55
    b = [lathe([(1.15, y), (1.0, y + 0.6), (0.68, y + 1.7), (0.62, y + 2.5), (0.72, y + 2.95), (0.34, y + 3.3)], LINEN, (0, 0, 0.2), 36, shape=lambda a, q: 1 + (0.1 * math.sin(a * 7) + 0.05 * math.sin(a * 12 + 1)) * max(0.15, 1 - (q - y) / 2.6), squash=0.66, caps=(True, True)), ball((0, y + 3.72, 0.05), (0.5, 0.62, 0.36), LINEN)]
    for s in (-1, 1):
        b += [tube([(s * 0.6, y + 2.95, 0.2), (s * 1.3, y + 2.6, 0.35), (s * 1.95, y + 3.0, 0.5)], [0.3, 0.27, 0.34], LINEN, seg=9, n=8), tube([(s * 1.9, y + 2.95, 0.5), (s * 1.8, y + 2.2, 0.45), (s * 1.65, y + 1.5, 0.4)], [0.3, 0.22, 0.04], LINEN, seg=8, n=6), tube([(s * 0.36, y + 3.95, 0.1), (s * 0.62, y + 3.1, 0.25), (s * 0.75, y + 1.8, 0.35)], [0.14, 0.2, 0.08], LINEN, seg=7, n=6)]
    out.append(sculpt(b, LINEN, voxel=0.07, smooth=1, tris=1700, cut=[ball((0, y + 3.7, 0.5), (0.32, 0.46, 0.36), LINEN)]))
    out += skull((0, y + 3.66, 0.36), 0.44, 0, 0.18, BIG)
    for s in (-1, 1):  # tay xương xòe
        c = V((s * 2.0, y + 3.05, 0.55))
        out += femur(c, c + V((s * 0.4, 0.4, 0.1)), 0.07)
        for i in range(5):
            a = 0.35 + i * 0.32
            d = V((s * math.cos(a), math.sin(a), 0.15 * (i % 2)))
            p = c + V((s * 0.45, 0.45, 0.1))
            out.append(tube([p, p + d * 0.28, p + d * 0.55], [0.045, 0.04, 0.016], IVORY, seg=5, n=4))
        for i in range(3):  # nến trên cổ tay áo
            out.append(lathe([(0.09, 0), (0.06, 0.05), (0.055, 0.4)], WAX, (s * (1.3 + i * 0.3), y + 2.98 + i * 0.06, 0.45), 7))
    # Hào quang
    for i in range(22):
        a = i / 22 * 2 * PI
        c, d = V((0, y + 3.6, -0.35)), V((math.cos(a), math.sin(a), 0))
        out += skull(c + d * 1.45, 0.185, math.cos(a) * 0.3, 0) if d.y > -0.75 else []
        if d.y > -0.5:
            out += femur(c + d * 1.68, c + d * (2.55 if i % 2 else 2.2), 0.06)
            if i % 2:
                out += skull(c + d * 2.72, 0.16, 0, 0)
    # Bầy sọ dưới chân, nến
    for i in range(46):
        x = ri(-3.1, 3.1)
        out += skull((x, y + 0.13 + ri(0, 0.42) * (1 - abs(x) / 3.6), 0.85 + ri(-0.25, 0.2)), ri(0.15, 0.19), ri(-0.7, 0.7), ri(-0.2, 0.2))
    out += [lathe([(0.11, 0), (0.075, 0.05), (0.065, ri(0.35, 0.7))], WAX, (x, y + 0.2, 0.95), 7) for x in (-2.9, -2.5, -2.05, -1.5, 1.45, 1.9, 2.4, 2.8, 3.0)]
    return out


# ---------- Hang Quỷ Đói ----------
EARTH = material('earth', (0.185, 0.125, 0.078), (0.105, 0.072, 0.048), 'stone', 0.95, edge=(0.3, 0.22, 0.15), wear=0.35, moss=0.0, crack=0.12, bump=0.045)
CLAY = material('clay', (0.14, 0.09, 0.056), (0.075, 0.05, 0.034), 'stone', 0.95, edge=(0.25, 0.18, 0.12), wear=0.25, crack=0.1, bump=0.05)
COBBLE = material('denrock', (0.22, 0.2, 0.18), (0.13, 0.12, 0.112), edge=(0.42, 0.39, 0.35), wear=0.6, moss=0.12, crack=0.4, bump=0.03)
ROOT = material('root', (0.2, 0.145, 0.095), (0.095, 0.068, 0.048), 'log', 0.88, edge=(0.4, 0.31, 0.21), wear=0.5, bump=0.02)


def lump(h, amp, seed):
    """Mặt đất lồi lõm dày từ 0,15 trở lên, mép hai bên khớp nhau vì nhiễu tắt dần ở mép."""
    def fn(u, v):
        x, y = (u - 0.5) * 2.0, v * h
        edge = min(1, min(u, 1 - u) * 5)
        n = noise.noise(V((x * 1.1 + seed, y * 1.0, seed))) + 0.45 * noise.noise(V((x * 2.7, y * 2.7 + seed, seed)))
        belly = 0.16 * math.sin(v * PI) + 0.2 * (1 - v) ** 3
        return (x, y, 0.2 + belly + amp * n * (0.25 + 0.75 * edge))
    return sheet(14, max(4, int(h * 5)), fn, EARTH, loc=lambda u, v: (u * 2, v * h, 0))


def den_wall(k):
    out = back(CLAY) + [lump(TALL, 0.24, 3.1 + k * 7)]
    for _ in range(7):
        s = ri(0.12, 0.3)
        out.append(rock((ri(-0.85, 0.85), ri(0.15, 3.0), 0.32), (s, s * 0.8, s * 0.7), COBBLE))
    if k == 0:
        out += [root([(-0.5, 3.45, 0.3), (-0.35, 2.6, 0.52), (-0.6, 1.8, 0.5), (-0.4, 1.1, 0.55)], 0.08, ROOT), root([(-0.36, 2.6, 0.5), (0.05, 2.1, 0.55), (0.1, 1.5, 0.5), (0.35, 1.2, 0.55)], 0.05, ROOT)]
    if k == 1:  # vết cào năm ngón
        for i in range(4):
            x = -0.25 + i * 0.17
            out.append(tube([(x, 2.25 - i * 0.05, 0.56), (x - 0.04, 1.8, 0.62), (x - 0.12, 1.3 + i * 0.06, 0.6)], [0.012, 0.035, 0.008], VOID, seg=4, n=5))
        out += [root([(0.7, 3.45, 0.3), (0.6, 2.7, 0.55), (0.8, 2.0, 0.5), (0.7, 1.7, 0.55)], 0.06, ROOT)]
    if k == 2:
        out += [ball((0.1, 1.35, 0.42), (0.42, 0.4, 0.2), VOID, seg=12, rings=8)] + [rock((0.1 + math.cos(a) * 0.45, 1.35 + math.sin(a) * 0.42, 0.5), 0.15, EARTH) for a in [i * 0.78 for i in range(8)]] + skull_piece((0.12, 1.25, 0.56), 0.13, 0.2, tris=130)
    return out


def den_low():
    return back(CLAY, 1.0) + [lump(1.0, 0.14, 5.5)] + [rock((ri(-0.8, 0.8), ri(0.1, 0.8), 0.3), ri(0.12, 0.2), COBBLE) for _ in range(3)]


def den_cap(k):
    p = ball((0, -0.02, 0), (0.72, 0.2, 0.72), EARTH, seg=14, rings=7, j=0.09)
    out = [box((0, -0.08, 0), (1.06, 0.16, 1.06), CLAY, j=0.02, skip='y'), p]
    if k == 1:
        out += [rock((0.2, 0.14, 0.12), 0.2, COBBLE), rock((-0.26, 0.1, -0.22), 0.14, COBBLE)]
    if k == 2:
        out += [root([(-0.55, 0.12, 0.2), (-0.1, 0.24, 0.0), (0.2, 0.2, -0.2), (0.55, 0.08, -0.1)], 0.055, ROOT, n=7)]
    return out


def den_pillar(k):
    """Cột đất chống trần: đất nện quanh rễ cái, đá kê chân."""
    h = 3.7 if k == 0 else 2.0
    prof = [(0.86, -0.05), (0.7, 0.35), (0.5, 1.1), (0.44, 1.9), (0.56, 2.8), (0.86, 3.7)] if k == 0 else [(0.84, -0.05), (0.7, 0.4), (0.52, 1.0), (0.36, 1.6), (0.06, 2.05)]
    out = [rough(lathe(prof, EARTH, seg=18, shape=lambda a, y: 1 + 0.1 * math.sin(a * 3 + y * 1.4) + 0.06 * math.sin(a * 7 - y * 2)), 0.14, 1.7)]
    out += [rock((math.cos(a) * 0.74, 0.12, math.sin(a) * 0.74), ri(0.2, 0.3), COBBLE) for a in (0.2, 1.3, 2.5, 3.7, 4.9)]
    if k == 0:
        for i in range(4):
            a = i * 1.6 + 0.5
            q = lambda r, y, t=0: (math.cos(a + t) * r, y, math.sin(a + t) * r)
            out.append(root([q(0.8, 3.7), q(0.56, 2.6, 0.3), q(0.55, 1.5, 0.8), q(0.86, 0, 1.0)], 0.1, ROOT))
    else:
        out += [s for a in (0.9, 2.2, 5.6) for s in skull_piece((math.cos(a) * 0.55, 0.85, math.sin(a) * 0.55), 0.13, HALF - a, tris=110)]
    return out


for k in range(2):
    add('hall_ossuary_wall%d' % k, bone_wall(k), 0.9)
    add('hall_ossuary_art%d' % k, loculus(k), 1.0)
    add('hall_ossuary_pillar%d' % k, bone_pillar(k), 0.85)
    add('hall_ossuary_sarcophagus%d' % k, tomb(k), 0.9)
    add('hall_den_pillar%d' % k, den_pillar(k), 0.85)
for k in range(3):
    add('hall_ossuary_cap%d' % k, bone_cap(k), 0.9)
    add('hall_den_wall%d' % k, den_wall(k), 0.85)
    add('hall_den_cap%d' % k, den_cap(k), 0.8)
add('hall_ossuary_low', bone_low(), 0.6)
add('hall_ossuary_brazier', spine(), 1.0)
add('hall_ossuary_torch', bone_sconce(), 1.1)
add('hall_ossuary_skulls', skulls(), 0.9)
add('hall_ossuary_mark', mother(), 0.42)
add('hall_den_low', den_low(), 0.6)
done()
