"""Cao Nguyên Tro Tàn: cây cháy còn than trong thớ, cột bazan, xác xe, xương khổng lồ, giàn thiêu, giá treo."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _ngoai import *

ASH = ((0.36, 0.34, 0.33), (0.25, 0.235, 0.23))
COAL = (1.0, 0.2, 0.02)
CHAR = surf('char', (0.05, 0.045, 0.045), (0.024, 0.021, 0.023), 0.8, scale=9, strength=1.2, edge=(0.2, 0.185, 0.18), wear=0.7, top=(*ASH, 0.95), cracks=5)
HOT = surf('hot', (0.045, 0.036, 0.034), (0.022, 0.018, 0.019), 0.8, scale=9, strength=1.2, edge=(0.18, 0.15, 0.14), wear=0.6, top=(*ASH, 1.0), cracks=5, glow=(COAL, 0.63, 5))
GREY = surf('greywood', (0.27, 0.25, 0.24), (0.15, 0.14, 0.135), scale=11, strength=0.9, edge=(0.42, 0.4, 0.38), bevel=0.012)
BASALT = surf('basalt', (0.115, 0.12, 0.14), (0.06, 0.063, 0.078), 0.8, scale=7, strength=0.8, edge=(0.3, 0.31, 0.34), top=(*ASH, 0.92), cracks=1.5, bevel=0.035)
STONE = surf('stone', (0.16, 0.155, 0.16), (0.085, 0.083, 0.092), scale=7, edge=(0.33, 0.32, 0.32), top=(*ASH, 0.8), cracks=1.6)
IRON = surf('iron', (0.07, 0.062, 0.062), (0.12, 0.07, 0.045), 0.65, 0.6, bump='grain', scale=18, strength=0.5, edge=(0.33, 0.28, 0.25), bevel=0.01)
BONE = surf('bonew', (0.5, 0.44, 0.35), (0.27, 0.22, 0.17), 0.65, scale=6, strength=0.9, edge=(0.74, 0.69, 0.58), top=(*ASH, 1.1), cracks=2.5, dirt=0.75)
EMBER = surf('ember', (0.05, 0.03, 0.02), (0.03, 0.02, 0.018), 0.9, bump='hammer', scale=9, strength=1.0, dirt=0, glow=(COAL, 0.5, 6))
VOID = surf('void', (0.01, 0.008, 0.008), (0.005, 0.004, 0.004), 1.0, strength=0.0, dirt=0)
kit.BONE = BONE
skull = lambda c, s, yaw=0, pitch=0, tris=240, jaw=False: kit.skull((-c[0], -c[1], c[2]), s, 'r', eyes=VOID, tris=tris, jaw=jaw, yaw=yaw, pitch=pitch)
polar = lambda a, r, z=0: V((math.cos(a) * r, math.sin(a) * r, z))


def tree(seed, h, r):
    rng = random.Random(seed)
    body, path = trunk(rng, h, r, HOT, lean=0.5, roots=6, reach=0.93, arch=0.22, tris=760)
    out, top = [body], path[-1]
    for i in range(5):
        t = 0.5 + i * 0.11
        j = min(4, int(t * 5))
        a = i * 2.4 + rng.uniform(-0.4, 0.4)
        out += bough(rng, path[j].lerp(path[j + 1], t * 5 - j), (math.cos(a), math.sin(a), rng.uniform(0.3, 0.7)), h * rng.uniform(0.17, 0.27), r * 0.46, CHAR, 1, bend=0.85, tipmat=GREY)
    for i in range(5):  # ngọn gãy tưa sợi
        a = i * 1.26
        out.append(pole(top + polar(a, r * 0.22, -0.25), top + polar(a, r * 0.4, rng.uniform(0.15, 0.55)), r * 0.24, 0.01, CHAR if i % 2 else GREY, seg=4, n=2))
    return out


def snag(rng, h):
    ribs = []
    for i in range(9):
        a = TAU * i / 9
        ribs.append(tube([polar(a, 0.56, -0.1), polar(a, 0.42, 0.4), polar(a + 0.06, 0.36, h * rng.uniform(0.5, 1))], [0.2, 0.15, 0.035], CHAR, 'r', seg=7, n=5))
        if i % 2:
            ribs.append(tube([polar(a, 0.45, 0.35), polar(a + 0.2, 0.72, 0.14), polar(a + 0.3, 0.98, -0.1)], [0.13, 0.1, 0.05], CHAR, 'r', seg=6, n=5))
    return [blob(ribs, CHAR, 'r', voxel=0.04, smooth=2, tris=700), lathe([(0.4, 0.3), (0.2, 0.42), (0.001, 0.44)], EMBER, seg=10, fold=0.12)]


def log(rng):
    parts = [tube([(-1.8, 0.1, 0.3), (-0.9, -0.03, 0.34), (0.0, 0.0, 0.33)], [0.33, 0.35, 0.27], HOT, 'r', seg=16, n=10, section=ridged(6, 0.08)), tube([(0.32, -0.05, 0.28), (1.0, 0.02, 0.28), (1.75, -0.1, 0.24)], [0.24, 0.3, 0.24], HOT, 'r', seg=16, n=10, section=ridged(6, 0.08))]
    out = [blob(parts, HOT, 'r', voxel=0.045, smooth=1, tris=640), ellipsoid((0.02, 0, 0.32), (0.14, 0.24, 0.24), EMBER, 'r', seg=9, rings=6), ellipsoid((0.3, -0.05, 0.28), (0.1, 0.2, 0.2), EMBER, 'r', seg=9, rings=6)]
    for x, s in ((-1.2, 1), (-0.5, -1), (0.9, 1)):
        out += bough(rng, (x, s * 0.1, 0.5), (0.3, s * 0.55, 0.75), 0.42, 0.085, CHAR, 1, tipmat=GREY)
    for i in range(6):
        a = i * 1.05
        out.append(rock(rng, (rng.uniform(-1.5, 1.5), (1 if i % 2 else -1) * rng.uniform(0.45, 0.75), 0.03), (0.12, 0.1, 0.08), CHAR, tris=36, planes=7))
    return out


def boulder(rng, k):
    out = [rock(rng, (0, 0, 0.36 * k), (0.86 * k, 0.78 * k, 0.95 * k), STONE, tris=380, planes=14)]
    for i in range(4):
        a, s = i * 1.7 + rng.uniform(-0.4, 0.4), rng.uniform(0.16, 0.32) * k
        out.append(rock(rng, polar(a, 0.82 * k, s * 0.4), (s, s * 0.9, s * 0.8), STONE, tris=64, planes=8))
    return out


def columns(rng, R, high):
    """Cụm cột sáu cạnh cao thấp; phía gần camera thấp dần."""
    out, s = [], 0.3
    for j in range(-6, 7):
        for i in range(-6, 7):
            x, y = (i + (j & 1) / 2) * s * 1.74, j * s * 1.51
            d = math.hypot(x, y) / R
            if d > 1 or rng.random() < d * 0.3:
                continue
            h = max(0.14, high * (1 - 0.62 * d * d) * rng.uniform(0.7, 1) - (x - y) * 0.14)
            lean = rot3(rng.uniform(-0.04, 0.04) - y * 0.05, rng.uniform(-0.04, 0.04) + x * 0.05, math.pi / 6)
            cut = rng.uniform(-0.1, 0.1)
            col = lathe([(s, -0.12), (s * 0.99, h - 0.02), (s * 0.94, h + 0.03), (0.001, h + 0.04)], BASALT, seg=6, c=(x, y, 0), turn=lean)
            for v in col.verts:
                if v.z > h * 0.8:
                    v.z += (v.x - x) * cut + (v.y - y) * cut
            out.append(col)
    for i in range(4):
        a = rng.uniform(0, TAU)
        out.append(rock(rng, polar(a, R * 0.92, 0.05), (0.2, 0.17, 0.14), BASALT, tris=48, planes=8))
    return out


def ribs(rng):
    """Lồng sườn khổng lồ nửa chìm trong tro."""
    spine = lib.bezier([(-1.8, 0.15, 0.35), (-1.1, 0.12, 1.45), (0.0, 0.1, 2.0), (1.0, 0.0, 1.75), (1.75, -0.1, 0.9)], 13)
    out = []
    for i, p in enumerate(spine):
        d = (spine[min(i + 1, 13)] - spine[max(i - 1, 0)]).normalized()
        k = 0.65 + 0.35 * math.sin(math.pi * i / 13)
        q = d.to_track_quat('X', 'Z').to_matrix()
        out.append(blob([ellipsoid(p, (0.13 * k, 0.17 * k, 0.17 * k), BONE, 'r', rot=q), tube([p, p + q @ V((-0.06, 0, 0.36 * k))], [0.09 * k, 0.035], BONE, 'r', seg=6, n=3)] + [tube([p, p + q @ V((0, s * 0.27 * k, 0.05))], [0.075 * k, 0.04], BONE, 'r', seg=6, n=3) for s in (-1, 1)], BONE, 'r', voxel=0.04, smooth=2, tris=130))
        if 1 < i < 12:
            for s in (-1, 1):
                if (i, s) in ((5, -1), (9, 1)):  # hai chiếc gãy
                    out.append(tube([p, p + V((0, s * 0.7, 0.05)), p + V((0, s * 1.02, -0.3))], [0.09, 0.085, 0.05], BONE, 'r', seg=7, n=5, flat=0.75))
                    continue
                w = 1.25 * k + 0.1
                foot = V((p.x + 0.1 * (i - 6) * 0.35, p.y + s * w * 0.78, -0.12))
                out.append(tube([p, p + V((0, s * w * 0.75, 0.02)), V((p.x, p.y + s * w * 1.12, p.z * 0.5)), foot], [0.09 * k, 0.1 * k, 0.09 * k, 0.03], BONE, 'r', seg=7, n=9, flat=0.75))
    out += [rock(rng, (rng.uniform(-1.6, 1.6), rng.uniform(-1.5, 1.5), 0.02), (0.22, 0.2, 0.12), STONE, tris=44, planes=8) for _ in range(6)]
    return out


def giant_skull(rng):
    out = skull((0.05, 0.08, 0.72), 0.98, yaw=-32, pitch=14, tris=900)
    out += [rock(rng, polar(a, 0.82, 0.02), (0.2, 0.17, 0.13), STONE, tris=44, planes=8) for a in (0.4, 2.2, 3.6)]
    return out


def wheel(c, r, turn, miss=()):
    at = lambda a, k, y=0.0: V(c) + turn @ V((math.cos(a) * k, y, math.sin(a) * k))
    out = [tube([at(TAU * i / 18, r) for i in range(19)], [0.05, 0.05], CHAR, 'r', seg=5, n=20), tube([at(TAU * i / 18, r + 0.05) for i in range(19)], [0.018, 0.018], IRON, 'r', seg=4, n=18), pole(at(0, 0, -0.12), at(0, 0, 0.12), 0.09, 0.09, IRON, seg=8, n=1)]
    return out + [pole(at(TAU * i / 8, 0.06), at(TAU * i / 8, r), 0.03, 0.024, CHAR, seg=4, n=1) for i in range(8) if i not in miss]


def wagon(rng):
    out, t = [], rot3(0.2, 0.14, 0.05)
    at = lambda x, y, z: V((-0.15, 0.05, 0.42)) + t @ V((x, y, z))
    for i in range(6):
        out.append(block(rng, at(0, -0.48 + i * 0.19, 0), (2.5 - rng.uniform(0, 0.4), 0.17, 0.05), CHAR if i % 3 else GREY, t, chip=0.3))
    for s in (-1, 1):
        for z in (0.14, 0.33):
            if s < 0 and z > 0.3:
                out.append(block(rng, at(-0.55, s * 0.6, z), (1.2, 0.05, 0.16), CHAR, t @ rot3(0.1, 0.05, 0), chip=0.4))
            else:
                out.append(block(rng, at(0, s * 0.6, z), (2.45, 0.05, 0.17), CHAR, t, chip=0.3))
        for x in (-1.1, 0, 1.1):
            out.append(block(rng, at(x, s * 0.64, 0.2), (0.07, 0.05, 0.62), GREY if x else CHAR, t))
    for x in (-0.95, 0.15):  # khung mui cháy trơ
        out.append(tube([at(x, -0.6, 0.35), at(x + 0.05, -0.5, 0.66), at(x + 0.05, 0, 0.8), at(x, 0.5, 0.62), at(x, 0.6, 0.3)][:5 if x < 0 else 3], [0.028, 0.024], CHAR, 'r', seg=4, n=8))
    out += [pole(at(-0.8, -0.78, -0.12), at(-0.8, 0.78, -0.12), 0.045, 0.045, IRON, seg=6, n=1), pole(at(1.2, 0.1, -0.05), (1.92, -0.35, 0.06), 0.05, 0.04, CHAR, seg=6, n=3, bow=0.04, rng=rng)]
    out += wheel(at(-0.8, 0.8, -0.08), 0.46, t, (2,)) + wheel(at(-0.8, -0.78, -0.06), 0.44, t @ rot3(0.12, 0, 0), (5, 6)) + wheel((1.15, -0.62, 0.1), 0.42, rot3(1.42, 0, 0.3), (1,))
    out += [block(rng, at(0.45, 0.1, 0.22), (0.5, 0.42, 0.36), CHAR, t @ Rz(0.4), chip=0.2), block(rng, at(0.45, 0.1, 0.22), (0.53, 0.45, 0.05), IRON, t @ Rz(0.4))]
    return out


def fissure(rng):
    out = []
    g = grid(16, 2, lambda u, v: V((-1.75 + 3.5 * u, 0.16 * math.sin(u * 11) + (v - 0.5) * 0.62 * math.sin(math.pi * u) ** 0.5, 0.03)), EMBER, 'r')
    out.append(g)
    for i in range(16):
        s, x = (1 if i % 2 else -1), -1.6 + (i >> 1) * 0.46 + rng.uniform(-0.06, 0.06)
        mid = 0.16 * math.sin((x + 1.75) / 3.5 * 11)
        w = rng.uniform(0.4, 0.56)
        out.append(rock(rng, (x, mid + s * (0.2 + 0.24 * math.sin(math.pi * (x + 1.9) / 3.8)), 0.07), (w * 0.62, w * 0.55, rng.uniform(0.18, 0.4)), BASALT, tris=90, planes=9, turn=rng.uniform(0, 6)))
    return out


def pyre(rng):
    out = []
    for row in range(5):
        half = 1.68 - row * 0.17
        for i in range(5):
            o, z, e = (i / 4 - 0.5) * half * 1.72, 0.15 + row * 0.24, rng.uniform(-0.12, 0.12)
            p, q = ((o, -half + e, z), (o + e, half, z)) if row % 2 else ((-half + e, o, z), (half, o + e, z))
            out.append(pole(p, q, rng.uniform(0.11, 0.15), rng.uniform(0.09, 0.13), GREY if rng.random() < 0.2 else HOT, seg=7, n=3, bow=0.06, rng=rng, sect=ridged(3, 0.09, i)))
    out.append(rock(rng, (0, 0, 0.3), (1.05, 1.05, 0.95), EMBER, tris=260, planes=8, rough=0.16))
    out += [pole((0, 0, 0.8), (0.05, 0, 2.38), 0.13, 0.09, CHAR, seg=8, n=3, sect=ridged(4, 0.1)), pole((-0.55, 0.02, 1.92), (0.6, 0, 2.0), 0.07, 0.06, CHAR, seg=6, n=2)]
    for z in (1.45, 1.55, 1.75):
        out.append(tube([V((0.03, 0, z)) + polar(TAU * i / 8, 0.145, 0.03 * math.sin(i)) for i in range(9)], [0.02, 0.02], IRON, 'r', seg=4, n=9))
    return out + skull((0.03, -0.17, 1.82), 0.15, pitch=-18)


def gibbet(rng, kind):
    out = [pole((0, 0, -0.1), (0.05, 0, 2.7), 0.13, 0.09, CHAR, seg=9, n=5, bow=0.05, rng=rng, sect=ridged(4, 0.1))]
    if kind:
        out += [pole((0, 0, 2.5), (0.72, 0, 2.62), 0.07, 0.055, CHAR, seg=6, n=2), pole((0.03, 0, 2.05), (0.4, 0, 2.52), 0.04, 0.04, CHAR, seg=5, n=1)]
        x, low, top = 0.62, 1.2, 2.2
        for i in range(8):
            a = TAU * i / 8
            out.append(tube([V((x, 0, low)) + polar(a, 0.23), V((x, 0, 1.65)) + polar(a, 0.27), V((x, 0, 2.02)) + polar(a, 0.19), V((x, 0, top))], [0.016, 0.016], IRON, 'r', seg=4, n=4))
        for z, r in ((low, 0.24), (1.62, 0.28), (2.0, 0.2)):
            out.append(tube([V((x, 0, z)) + polar(TAU * i / 12, r) for i in range(13)], [0.02, 0.02], IRON, 'r', seg=4, n=12))
        out += [pole((x, 0, top), (x, 0, 2.6), 0.015, 0.015, IRON, seg=4, n=1), lathe([(0.23, 0), (0.001, 0.01)], IRON, seg=8, c=(x, 0, low))]
        out += skull((x, -0.04, low + 0.13), 0.12, yaw=20, pitch=-12)
    else:
        out.append(pole((-0.42, 0, 2.1), (0.5, 0.02, 2.2), 0.055, 0.05, CHAR, seg=6, n=2))
        for z in (0.75, 0.88, 1.5):
            out.append(tube([V((0.02, 0, z)) + polar(TAU * i / 10, 0.16, 0.04 * math.sin(i * 1.3)) for i in range(11)], [0.024, 0.024], IRON, 'r', seg=4, n=11))
        for i in range(9):  # củi chụm chân cọc
            a = TAU * i / 9
            out.append(pole(polar(a, 0.85, 0.02), polar(a + 0.2, 0.15, 0.6), 0.075, 0.05, GREY if i % 4 == 0 else HOT, seg=6, n=2, sect=ridged(3, 0.1)))
        out += skull((0.35, -0.72, 0.12), 0.13, yaw=25)
    return out


R = random.Random
finish({
    'ash_tree0': tree(4, 3.9, 0.35), 'ash_tree1': tree(13, 3.4, 0.41), 'ash_tree2': tree(27, 4.4, 0.31),
    'ash_snag0': snag(R(3), 1.3), 'ash_snag1': snag(R(5), 1.05), 'ash_log0': log(R(6)), 'ash_wagon0': wagon(R(7)),
    'ash_rock0': boulder(R(2), 1.0), 'ash_rock1': boulder(R(9), 0.92), 'ash_skull0': giant_skull(R(1)), 'ash_ribs0': ribs(R(8)),
    'ash_basalt0': columns(R(10), 0.9, 1.35), 'ash_basalt1': columns(R(11), 0.86, 1.2), 'ash_colon0': columns(R(12), 1.72, 2.2), 'ash_colon1': columns(R(15), 1.7, 2.0),
    'ash_fissure0': fissure(R(14)), 'ash_pyre0': pyre(R(16)), 'ash_gibbet0': gibbet(R(17), 0), 'ash_gibbet1': gibbet(R(18), 1),
    **pebbles('ash', BASALT),
})
