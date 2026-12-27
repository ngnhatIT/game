"""Đầm Lầy Sương Độc: đước rễ chằng, cây chết đuối, thuyền mục, cầu ván, nấm phát sáng, lồng treo, chòi cọc, gốc cổ thụ rỗng."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _ngoai import *

MOSS = ((0.07, 0.12, 0.025), (0.13, 0.17, 0.04))
BARK = surf('bark', (0.15, 0.14, 0.1), (0.075, 0.072, 0.055), scale=9, strength=1.0, edge=(0.3, 0.28, 0.2), wear=0.6, top=(*MOSS, 0.85))
PALE = surf('pale', (0.24, 0.23, 0.19), (0.13, 0.125, 0.1), scale=10, strength=1.0, edge=(0.4, 0.38, 0.3), wear=0.6, top=(*MOSS, 1.05))
WOOD = surf('plank', (0.18, 0.145, 0.1), (0.09, 0.075, 0.055), scale=10, strength=1.0, edge=(0.34, 0.29, 0.21), top=(*MOSS, 1.12), bevel=0.012)
HEART = surf('heart', (0.3, 0.22, 0.13), (0.17, 0.12, 0.07), scale=12, strength=0.6, dirt=0)
HANG = surf('hang', (0.13, 0.155, 0.06), (0.07, 0.09, 0.035), 0.95, bump='weave', scale=30, strength=0.5, dirt=0, ao=0.4)
MUD = surf('mudstone', (0.17, 0.175, 0.15), (0.095, 0.1, 0.085), edge=(0.34, 0.34, 0.29), top=(*MOSS, 0.7), cracks=1.6)
IRON = surf('rust', (0.13, 0.075, 0.045), (0.2, 0.09, 0.04), 0.75, 0.4, bump='grain', scale=18, strength=0.6, edge=(0.36, 0.25, 0.18), bevel=0.01)
ROPE = surf('rope', (0.27, 0.22, 0.13), (0.16, 0.13, 0.08), 0.95, bump='weave', scale=40, strength=0.7, dirt=0.3)
BONE = surf('bonew', (0.52, 0.48, 0.34), (0.32, 0.3, 0.18), 0.6, scale=14, strength=0.5, edge=(0.75, 0.72, 0.56))
THATCH = surf('thatch', (0.25, 0.21, 0.1), (0.12, 0.105, 0.05), 0.95, bump='weave', scale=22, strength=1.0, top=(*MOSS, 1.0), dirt=0)
CAP = surf('cap', (0.13, 0.075, 0.085), (0.055, 0.04, 0.06), 0.5, bump='hammer', scale=9, strength=0.5, edge=(0.27, 0.2, 0.19), dirt=0, ao=0.5, glow=((0.02, 0.26, 0.2), 0.66, 8))
GILL = surf('gill', (0.05, 0.3, 0.24), (0.04, 0.2, 0.17), 0.6, bump='grain', scale=20, strength=0.3, dirt=0, ao=0.3, glow=((0.02, 0.3, 0.23), 0.0))
STEM = surf('stem', (0.42, 0.4, 0.3), (0.26, 0.25, 0.19), 0.7, scale=9, strength=0.5, dirt=0.6)
VOID = surf('void', (0.008, 0.01, 0.01), (0.004, 0.006, 0.005), 1.0, strength=0.0, dirt=0)
ROTGLOW = surf('rotglow', (0.14, 0.2, 0.06), (0.09, 0.13, 0.05), 0.7, bump='hammer', scale=10, strength=0.4, dirt=0, glow=((0.13, 0.32, 0.05), 0.0))
kit.BONE = BONE
skull = lambda c, s, yaw=0, pitch=0: kit.skull((-c[0], -c[1], c[2]), s, 'r', eyes=VOID, tris=240, jaw=False, yaw=yaw, pitch=pitch)
polar = lambda a, r, z=0: V((math.cos(a) * r, math.sin(a) * r, z))


def mangrove(seed, k):
    rng = random.Random(seed)
    base, legs = 1.25 * k, []
    for i in range(9):  # rễ cà kheo: vồng từ thân ra rồi cắm xuống bùn
        a = TAU * i / 9 + rng.uniform(-0.25, 0.25)
        R = rng.uniform(0.62, 0.96)
        legs.append(tube([polar(a, 0.06, base * rng.uniform(0.95, 1.3)), polar(a, R * 0.55, base * rng.uniform(0.72, 0.9)), polar(a + 0.15, R * 0.9, 0.35 * k), polar(a + 0.2, R, -0.15)], [0.1 * k, 0.085 * k, 0.07 * k, 0.05], BARK, 'r', seg=7, n=8))
        if i % 2:
            legs.append(tube([polar(a, R * 0.5, base * 0.75), polar(a + 0.5, R * 0.62, 0.4), polar(a + 0.6, R * 0.7, -0.1)], [0.055, 0.045, 0.03], BARK, 'r', seg=6, n=5))
    path = [V((0, 0, base * 0.75)), V((rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2), base + 0.8 * k)), V((rng.uniform(-0.4, 0.4), rng.uniform(-0.4, 0.4), base + 1.6 * k)), V((rng.uniform(-0.5, 0.5), rng.uniform(-0.5, 0.5), base + 2.3 * k))]
    body = blob(legs + [tube(path, [0.24 * k, 0.25 * k, 0.2 * k, 0.12 * k], BARK, 'r', seg=16, n=12, section=ridged(4, 0.12))], BARK, 'r', voxel=0.04, smooth=2, tris=1000)
    out, tips = [body], []
    for i in range(6):
        t = 0.35 + 0.65 * i / 5
        j = min(2, int(t * 3))
        p = path[j].lerp(path[j + 1], t * 3 - j)
        a = i * 2.4 + rng.uniform(-0.3, 0.3)
        out += bough(rng, p, (math.cos(a), math.sin(a), 0.55), rng.uniform(0.85, 1.1) * k, 0.12 * k * (1.3 - t * 0.5), BARK, 2, droop=0.22, bend=0.7, tips=tips)
    return out + moss_strips(rng, tips, HANG, 3, (0.5, 1.15))


def drowned(seed, k):
    rng = random.Random(seed)
    body, path = trunk(rng, 4.3 * k, 0.24, PALE, lean=0.3, roots=8, reach=0.9, arch=0.75, tris=760, flare=2.0)
    out, tips = [body], []
    for i in range(8):
        t = 0.4 + 0.075 * i
        j = min(4, int(t * 5))
        p = path[j].lerp(path[j + 1], t * 5 - j)
        a = i * 2.4
        out += bough(rng, p, (math.cos(a), math.sin(a), 0.35), rng.uniform(0.4, 0.85) * k, 0.075, PALE, 1, droop=0.1, tips=tips)
    top = path[-1]
    for i in range(4):  # ngọn gãy tưa
        a = i * 1.6
        out.append(pole(top + polar(a, 0.05, -0.2), top + polar(a, 0.1, rng.uniform(0.1, 0.4)), 0.07, 0.008, HEART, seg=4, n=2))
    return out + moss_strips(rng, tips[::2], HANG, 2, (0.4, 0.9))


def knees(rng):
    cones = []
    for i in range(11):
        a, r, h = i * 2.4, 0.25 * math.sqrt(i), rng.uniform(0.35, 0.92)
        p = polar(a, r)
        cones.append(tube([p + V((0, 0, -0.1)), p + V((rng.uniform(-0.06, 0.06), rng.uniform(-0.06, 0.06), h * 0.5)), p + V((rng.uniform(-0.1, 0.1), rng.uniform(-0.1, 0.1), h))], [0.17, 0.1, 0.045], BARK, 'r', seg=9, n=6, section=ridged(3, 0.12, i)))
    return [blob(cones, BARK, 'r', voxel=0.035, smooth=2, tris=760)]


def pier(rng, gap):
    out = []
    for s in (-1, 1):
        for x in (-1.65, -0.15, 1.55):
            h = rng.uniform(0.62, 0.9)
            out += [pole((x, s * 0.62, -0.1), (x + rng.uniform(-0.1, 0.1), s * 0.64, h), 0.105, 0.085, PALE, seg=9, n=3, sect=ridged(4, 0.08)), pole((x, s * 0.62, h - 0.02), (x + 0.02, s * 0.63, h + 0.05), 0.08, 0.02, HEART, seg=7, n=1)]
            out.append(tube([V((x, s * 0.62, 0.44)) + polar(a, 0.115, 0.03 * math.sin(a)) for a in [TAU * i / 8 for i in range(9)]], [0.03, 0.03], ROPE, 'r', seg=4, n=9))
        out.append(block(rng, (-0.05, s * 0.48, 0.28), (3.4, 0.1, 0.11), WOOD))
    for i in range(12):
        x = -1.68 + i * 0.3
        if i in (gap, gap + 1):
            continue
        out.append(block(rng, (x, rng.uniform(-0.06, 0.06), 0.38), (0.275, rng.uniform(1.2, 1.5), 0.06), WOOD, rot3(rng.uniform(-0.04, 0.04), rng.uniform(-0.05, 0.05), rng.uniform(-0.09, 0.09)), chip=0.2))
    out.append(block(rng, (-1.68 + gap * 0.3, -0.2, 0.14), (0.26, 1.2, 0.055), WOOD, rot3(0.45, 0.25, 0.4), chip=0.25))
    out.append(tube([(-1.6, -0.64, 0.72), (-0.9, -0.66, 0.5), (-0.15, -0.64, 0.7)], [0.022, 0.022], ROPE, 'r', seg=4, n=8))
    return out


def boat(rng, broken):
    wide = lambda t: 0.66 * max(0, 1 - abs(t) ** 2.5) ** 0.55
    lift = lambda t: 0.4 + t * 0.2 + 0.16 * t * t
    out, tilt = [], rot3(0.16, 0, 0)

    def at(t, a, off=0.0):
        w = wide(t) + off
        return tilt @ V((t * 1.72, -math.cos(a) * w, lift(t) - math.sin(a) * (0.42 + off) * (1 - 0.25 * t * t)))
    for row in range(6):  # ván lợp chồng mép, vỡ thủng vài chỗ
        a0, a1 = math.pi * row / 6 - 0.03, math.pi * (row + 1) / 6 + 0.05
        for lo, hi in (((-1, 1),) if row not in broken else ((-1, rng.uniform(-0.35, -0.1)), (rng.uniform(0.25, 0.5), 1))):
            n = max(3, int((hi - lo) * 6))
            for off, flip in ((0.02 * (row % 2), 0), (-0.03, 1)):
                g = grid(n, 1, lambda u, v: at(lo + (hi - lo) * u, a0 + (a1 - a0) * v, off), WOOD if not flip else HEART, 'r')
                if flip:
                    g.faces = [tuple(reversed(f)) for f in g.faces]
                out.append(g)
    for a in (0, math.pi):
        out.append(tube([at(-1 + 0.2 * i, a, 0.02) + V((0, 0, 0.02)) for i in range(11)], [0.045, 0.045], PALE, 'r', seg=5, n=12))
    for i in range(6):  # sườn thuyền
        t = -0.75 + i * 0.3
        out.append(tube([at(t, math.pi * j / 6, -0.05) for j in range(7)], [0.035, 0.035], PALE, 'r', seg=4, n=7))
    for t in (-0.42, 0.4):
        out.append(block(rng, tilt @ V((t * 1.72, 0, lift(t) - 0.07)), (0.28, wide(t) * 1.9, 0.05), WOOD, tilt, chip=0.2))
    out += [pole((-0.6, 0.1, 0.32), (1.0, -0.72, 0.78), 0.032, 0.028, PALE, seg=5, n=2), block(rng, (1.2, -0.84, 0.84), (0.5, 0.18, 0.035), WOOD, rot3(0.2, -0.28, -0.46), chip=0.2)]
    return out


def shroom(rng, x, y, h, r):
    lean = V((rng.uniform(-0.16, 0.16), rng.uniform(-0.16, 0.16), 0))
    top, tilt = V((x, y, h - r * 0.62)) + lean, rot3(-lean.y * 0.9, lean.x * 0.9, 0)
    prof = [(0.98, -0.1), (1.04, -0.02), (0.97, 0.13), (0.78, 0.36), (0.5, 0.53), (0.22, 0.6), (0.001, 0.62)]
    small = r < 0.15
    seg = 7 if small else int(12 + r * 8)
    cap = lathe([(a * r, b * r) for a, b in prof], CAP, seg=seg, c=top, turn=tilt)
    for v in cap.verts:
        v.z += r * 0.09 * fbm(v, 2.2 / max(r, 0.3))
    under = lathe([(0.12 * r, 0.1 * r), (0.55 * r, 0.02 * r), (0.98 * r, -0.1 * r)], GILL, seg=seg, c=top, turn=tilt)
    n = 0 if small else int(8 + r * 9)
    ribs = [Part([top + tilt @ V(p) for p in (polar(a, 0.2 * r, 0.06 * r), polar(a, 0.95 * r, -0.1 * r), polar(a, 0.9 * r, -0.2 * r), polar(a, 0.2 * r, -0.12 * r))], [(0, 1, 2, 3)], GILL, 'r') for a in [TAU * i / n for i in range(n)]]
    stem = tube([(x, y, -0.06), V((x, y, h * 0.4)) + lean * 0.3, top + V((0, 0, 0.08 * r))], [r * 0.3, r * 0.19, r * 0.24], STEM, 'r', seg=5 if small else 8, n=2 if small else 5, section=ridged(4, 0.07))
    ring = lathe([(r * 0.2, 0.0), (r * 0.42, -0.12 * r), (r * 0.36, -0.2 * r)], STEM, seg=10, c=V((x, y, h * 0.55)) + lean * 0.5, fold=0.12, folds=5)
    return [stem, cap, under, *ribs] + ([ring] if r > 0.35 else [])


def patch(rng, spec, mud=0.0):
    out = [rock(rng, (0, 0.1, -0.05), (mud, mud * 0.92, 0.42), BARK, tris=300, planes=11, rough=0.12)] if mud else []
    for s in spec:
        out += shroom(rng, *s)
    for i in range(6):
        a, r = i * 2.4 + 1, 0.4 + (mud or 0.5) * 0.12 * i
        out += shroom(rng, *polar(a, min(r, mud + 0.1 if mud else 0.85))[:2], rng.uniform(0.16, 0.34) + (0.12 if mud else 0), rng.uniform(0.07, 0.12))
    return out


def cage(rng, tall):
    out = [pole((-0.5, 0, -0.1), (-0.42, 0, 2.5), 0.11, 0.08, PALE, seg=9, n=5, bow=0.05, rng=rng, sect=ridged(4, 0.08)), tube([(-0.44, 0, 2.38), (-0.1, 0, 2.6), (0.36, 0, 2.66)], [0.075, 0.06, 0.045], PALE, 'r', seg=7, n=5), pole((-0.45, 0, 1.95), (-0.05, 0, 2.52), 0.04, 0.035, WOOD, seg=5, n=1)]
    x, top, low = 0.3, 2.02, 0.92 if tall else 1.12
    for i in range(6):  # xích
        out.append(tube([V((x, 0, 2.62 - i * 0.1)) + (V((math.cos(a) * 0.03, 0, math.sin(a) * 0.06)) if i % 2 else V((0, math.cos(a) * 0.03, math.sin(a) * 0.06))) for a in [TAU * j / 6 for j in range(7)]], [0.012, 0.012], IRON, 'r', seg=3, n=6))
    for i in range(9):
        a = TAU * i / 9
        out.append(tube([V((x, 0, low)) + polar(a, 0.3), V((x, 0, (low + top) / 2 - 0.05)) + polar(a, 0.36), V((x, 0, top - 0.22)) + polar(a, 0.24), V((x, 0, top))], [0.017, 0.017], IRON, 'r', seg=4, n=5))
    for z, r in ((low, 0.31), ((low + top) / 2 - 0.05, 0.37), (top - 0.22, 0.25)):
        out.append(tube([V((x, 0, z)) + polar(TAU * i / 12, r) for i in range(13)], [0.022, 0.022], IRON, 'r', seg=4, n=13))
    out.append(lathe([(0.3, 0), (0.001, 0.01)], WOOD, seg=9, c=(x, 0, low)))
    out += skull((x + 0.05, -0.08, low + 0.14), 0.13, yaw=25, pitch=-15)
    out += [pole((x - 0.2, 0.05, low + 0.04), (x + 0.1, 0.16, low + 0.42), 0.022, 0.018, BONE, seg=5, n=1), pole((x + 0.15, 0.1, low + 0.03), (x + 0.22, -0.32, low - 0.18), 0.02, 0.016, BONE, seg=5, n=1)]
    return out + moss_strips(rng, [(0.1, 0, 2.58), (-0.2, 0, 2.5), (x, 0.2, low)], HANG, 2, (0.3, 0.6))


def hut(rng):
    out = []
    for x in (-1.35, 0, 1.35):
        for y in (-1.35, 1.35):
            out.append(pole((x * 1.07, y * 1.07, -0.1), (x, y, 0.72), 0.12, 0.1, PALE, seg=8, n=2, sect=ridged(4, 0.08)))
    for i in range(11):
        out.append(block(rng, (-1.6 + i * 0.32, rng.uniform(-0.05, 0.05), 0.7), (0.3, 3.4 + rng.uniform(-0.2, 0.15), 0.07), WOOD, rot3(0, 0, rng.uniform(-0.02, 0.02)), chip=0.2))
    for i in range(8):
        x = -1.12 + i * 0.32
        if i not in (4, 5):
            out.append(block(rng, (x, -0.66, 1.2), (0.3, 0.06, rng.uniform(0.92, 1.04)), WOOD, rot3(0, rng.uniform(-0.04, 0.04), 0), chip=0.15))
        out.append(block(rng, (x, 1.3, 1.2), (0.3, 0.06, 0.98), WOOD, chip=0.1))
    for i in range(6):
        for s in (-1, 1):
            out.append(block(rng, (s * 1.27, -0.5 + i * 0.33, 1.2), (0.06, 0.31, rng.uniform(0.9, 1.02)), WOOD, rot3(rng.uniform(-0.03, 0.03), 0, 0), chip=0.15))
    out += [block(rng, (0.32, -0.6, 1.16), (0.64, 0.03, 0.95), VOID, chip=0), block(rng, (0.32, -0.72, 1.66), (0.86, 0.12, 0.12), PALE)]
    for s in (-1, 1):  # mái rơm từng lớp
        for row in range(4):
            for i in range(9):
                if rng.random() < 0.08:
                    continue
                c = (s * (1.5 - row * 0.41), -1.38 + i * 0.36, 1.6 + row * 0.205)
                out.append(block(rng, c, (0.62, 0.38, 0.075), THATCH, rot3(rng.uniform(-0.05, 0.05), s * 0.46, rng.uniform(-0.09, 0.09)), chip=0.4, b=0.3))
    out.append(tube([(0, -1.62, 2.31), (0.02, 0, 2.3), (0, 1.58, 2.33)], [0.09, 0.1, 0.09], THATCH, 'r', seg=6, n=5))
    for x in (0.08, 0.56):
        out.append(pole((x, -1.95, 0), (x, -1.62, 0.76), 0.045, 0.04, PALE, seg=5, n=1))
    for z in (0.2, 0.42, 0.62):
        out.append(pole((0.02, -1.95 + z * 0.43, z), (0.62, -1.95 + z * 0.43, z), 0.03, 0.03, PALE, seg=5, n=1))
    out += skull((-1.2, -1.45, 0.86), 0.14, yaw=-20)
    return out + moss_strips(rng, [(s * 1.72, y, 1.5) for s in (-1, 1) for y in (-1.2, -0.4, 0.5, 1.1)], HANG, 2, (0.25, 0.6))


def shelves(rng, n, r, z0, z1, a0=0.0, a1=TAU):
    out = []
    for i in range(n):
        a, z, w = a0 + (a1 - a0) * (i * 0.618 % 1), z0 + (z1 - z0) * i / n, rng.uniform(0.1, 0.2)
        out.append(lathe([(0.001, -0.02), (w, 0.0), (w * 0.8, 0.045), (0.001, 0.06)], ROTGLOW, seg=8, c=polar(a, r(z), z), turn=rot3(0, 0.12, a)))
    return out


def hollow(rng):
    ribs = []
    for i in range(17):  # vành gỗ lởm chởm, hở mặt trước
        a = -math.pi / 2 + 0.55 + i * (TAU - 1.1) / 16
        h = rng.uniform(1.2, 2.15) * (0.62 if i in (0, 16) else 1)
        ribs.append(tube([polar(a, 1.42, -0.1), polar(a + 0.05, 1.12, h * 0.45), polar(a, 1.02, h)], [0.34, 0.25, 0.09], BARK, 'r', seg=8, n=6))
        if i % 2 == 0:
            ribs.append(tube([polar(a, 1.2, 0.7), polar(a + 0.15, 1.55, 0.3), polar(a + 0.25, 1.92, -0.1)], [0.2, 0.17, 0.08], BARK, 'r', seg=7, n=6))
    out = [blob(ribs, BARK, 'r', voxel=0.05, smooth=2, tris=1500), lathe([(1.0, 0.03), (0.001, 0.08)], VOID, seg=14)]
    out += shelves(rng, 14, lambda z: 1.34 - z * 0.16, 0.25, 1.6, -math.pi / 2 + 0.6, 1.5 * math.pi - 0.6)
    for s in ((0.35, 0.25, 0.75, 0.24), (-0.3, 0.3, 0.95, 0.3), (-0.05, -0.3, 0.5, 0.17)):
        out += shroom(rng, *s)
    return out + skull((0.45, -0.95, 0.16), 0.16, yaw=15, pitch=-10)


def rotten(rng):
    ribs = []
    for i in range(9):
        a = TAU * i / 9
        ribs.append(tube([polar(a, 0.5, -0.1), polar(a, 0.36, 0.5), polar(a, 0.3, rng.uniform(0.75, 1.5))], [0.2, 0.15, 0.05], PALE, 'r', seg=7, n=5))
        if i % 2:
            ribs.append(tube([polar(a, 0.35, 0.45), polar(a + 0.2, 0.65, 0.16), polar(a + 0.3, 0.95, -0.1)], [0.11, 0.09, 0.04], PALE, 'r', seg=6, n=5))
    return [blob(ribs, PALE, 'r', voxel=0.04, smooth=2, tris=700)] + shelves(rng, 11, lambda z: 0.5 - z * 0.1, 0.2, 1.25)


R = random.Random
finish({
    'swamp_mangrove0': mangrove(5, 1.0), 'swamp_mangrove1': mangrove(17, 1.1), 'swamp_mangrove2': mangrove(31, 0.92),
    'swamp_drowned0': drowned(3, 1.0), 'swamp_drowned1': drowned(23, 0.88),
    'swamp_knees0': knees(R(4)), 'swamp_pier0': pier(R(6), 4), 'swamp_pier1': pier(R(16), 8),
    'swamp_boat0': boat(R(7), (1, 4)), 'swamp_boat1': boat(R(18), (0, 2, 3)),
    'swamp_shroom0': patch(R(8), [(0, 0.1, 1.2, 0.5), (0.5, -0.4, 0.65, 0.26)]), 'swamp_shroom1': patch(R(19), [(-0.25, 0.2, 0.95, 0.42), (0.35, 0.05, 1.25, 0.36), (0.1, -0.55, 0.5, 0.22)]),
    'swamp_shroom2': patch(R(20), [(-0.05, 0.15, 1.85, 0.72), (0.5, -0.4, 0.95, 0.36), (-0.55, -0.45, 0.65, 0.26)]),
    'swamp_colony0': patch(R(9), [(-0.4, 0.5, 2.3, 1.1), (0.95, 0.4, 1.65, 0.68), (0.35, -0.9, 1.15, 0.5), (-1.1, -0.85, 0.9, 0.4)], 1.65),
    'swamp_cage0': cage(R(10), True), 'swamp_cage1': cage(R(11), False),
    'swamp_hut0': hut(R(12)), 'swamp_hollow0': hollow(R(13)), 'swamp_rotten0': rotten(R(14)),
    **pebbles('swamp', MUD),
})
