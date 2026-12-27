"""Tu Viện Đổ Nát: hồi lang và tường gãy, cột vòm, tượng thiên thần mất đầu, chuông rơi, ghế nguyện, hậu cung, bàn thờ."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _ngoai import *

MOSS = ((0.085, 0.125, 0.06), (0.13, 0.17, 0.085))
STONE = surf('stone', (0.36, 0.37, 0.39), (0.23, 0.24, 0.265), scale=8, edge=(0.6, 0.6, 0.6), top=(*MOSS, 0.98), cracks=1.8)
PALE = surf('pale', (0.47, 0.475, 0.49), (0.32, 0.33, 0.355), scale=9, strength=0.5, edge=(0.7, 0.7, 0.68), top=(*MOSS, 1.18), cracks=2.6, bevel=0.018)
DARK = surf('darkstone', (0.2, 0.21, 0.23), (0.125, 0.13, 0.15), scale=8, edge=(0.42, 0.42, 0.43), top=(*MOSS, 0.85), cracks=1.6)
WOOD = surf('oak', (0.17, 0.11, 0.07), (0.085, 0.055, 0.04), 0.7, scale=11, strength=0.8, edge=(0.36, 0.26, 0.17), top=((0.24, 0.23, 0.22), (0.17, 0.165, 0.16), 1.12), bevel=0.014)
BRONZE = surf('bronze', (0.12, 0.27, 0.22), (0.2, 0.17, 0.09), 0.5, 0.55, bump='hammer', scale=9, strength=0.35, edge=(0.5, 0.42, 0.22), top=((0.17, 0.36, 0.29), (0.12, 0.28, 0.23), 1.0), bevel=0.02)
IRON = surf('iron', (0.06, 0.06, 0.068), (0.1, 0.075, 0.06), 0.6, 0.6, bump='grain', scale=18, strength=0.5, edge=(0.34, 0.32, 0.3), bevel=0.01)
GOLD = surf('gilt', (0.35, 0.24, 0.09), (0.2, 0.13, 0.055), 0.45, 0.7, bump='hammer', scale=20, strength=0.3, edge=(0.7, 0.55, 0.28), bevel=0.012)
VOID = surf('void', (0.01, 0.011, 0.015), (0.005, 0.006, 0.008), 1.0, strength=0.0, dirt=0)
GLASS = [surf(f'glass{i}', c, tuple(x * 0.5 for x in c), 0.25, bump='grain', scale=14, strength=0.2, dirt=0, ao=0.2, glow=(tuple(x * 0.5 for x in c), 0.35, 7)) for i, c in enumerate(((0.06, 0.16, 0.5), (0.08, 0.3, 0.42), (0.36, 0.23, 0.06)))]
polar = lambda a, r, z=0: V((math.cos(a) * r, math.sin(a) * r, z))


def lancet(rng, x, z, w, spring, t, mat, ribs=5, depth=1.6, y=0.0):
    """Khung vòm nhọn trong mặt đứng; `ribs` số viên cuốn còn lại ở nửa phải, đủ là 5."""
    out = []
    for s in (-1, 1):
        n = max(1, round(spring / 0.42))
        for i in range(n):
            out.append(block(rng, (x + s * (w + t) / 2, y, z + (i + 0.5) * spring / n), (t, t * depth, spring / n * 0.985), mat, chip=0.06))
        for i in range(5 if s < 0 else ribs):
            a, r = (i + 0.5) / 5 * math.pi / 3, w + t / 2
            out.append(block(rng, (x + s * (math.cos(a) * r - w / 2), y, z + spring + math.sin(a) * r), (t, t * depth, r * math.pi / 15 * 1.02), mat, rot3(0, -s * a, 0), chip=0.08))
    return out


def shards(rng, x, z, w, h, n, y=0.0):
    out = []
    for i in range(n):  # mảnh kính bám khung
        a = TAU * i / n
        c = V((x + math.cos(a) * w * 0.4, y, z + math.sin(a) * h * 0.42))
        k = rng.uniform(0.1, 0.2)
        out.append(Part([c + V((math.cos(b) * k * rng.uniform(0.5, 1.2), 0.004 * j, math.sin(b) * k * rng.uniform(0.6, 1.4))) for j, b in enumerate((0.2, 1.7, 3.1, 4.6))], [(0, 1, 2, 3)], GLASS[i % 3], 'r'))
    return out


def rubble(rng, n, box, k=(0.2, 0.42), mat=None):
    return [block(rng, (rng.uniform(box[0], box[1]), rng.uniform(box[2], box[3]), 0.07), (rng.uniform(*k), rng.uniform(*k) * 0.8, rng.uniform(0.12, 0.22)), mat or STONE, rot3(rng.uniform(-0.35, 0.35), rng.uniform(-0.35, 0.35), rng.uniform(0, 3)), chip=0.3) for _ in range(n)]


def base(x, y, z, r, h, mat=PALE, seg=10):
    """Cột con có đế và đầu cột."""
    return lathe([(r * 1.7, z), (r * 1.7, z + 0.05), (r * 1.2, z + 0.1), (r, z + 0.15), (r, z + h - 0.16), (r * 1.25, z + h - 0.12), (r * 1.8, z + h - 0.03), (r * 1.8, z + h)], mat, seg=seg, c=(x, y, 0))


def arcade(rng, broken):
    out = [block(rng, (-1.9 + i * 0.95, 0, 0.19), (0.935, 0.95, 0.42), STONE, chip=0.1) for i in range(5)] + [block(rng, (x, 0, 0.41), (1.38, 0.74, 0.07), PALE, chip=0.08) for x in (-2.0, -0.62, 0.76, 2.1)]
    for i in range(4):
        x = -2.4 + i * 1.6
        if i == broken + 1 and broken == 1:
            out += [base(x, 0.17, 0.44, 0.075, 0.5)]
            continue
        out += [base(x, s * 0.18, 0.44, 0.075, 0.82) for s in (-1, 1)] + [block(rng, (x, 0, 1.31), (0.46, 0.68, 0.12), PALE, chip=0.05)]
    for i in range(3):
        for s in (-1, 1):
            keep = 5 if i != broken else (3 if s < 0 else 0)
            if broken == 1 and (i, s) == (2, -1):
                keep = 0
            for k in range(keep):
                a, r = (k + 0.5) / 5 * math.pi / 3, 1.27
                out.append(block(rng, (-1.6 + i * 1.6 + s * (math.cos(a) * r - 0.6), 0, 1.36 + math.sin(a) * r * 0.86), (0.2, 0.44, 0.27), STONE if k % 2 else PALE, rot3(0, -s * a, 0), chip=0.08))
    return out + rubble(rng, 7, (-2 + broken * 1.6, -1.2 + broken * 1.6, -0.85, -0.55)) + rubble(rng, 3, (-2.4, 2.4, 0.55, 0.85))


def wall(rng, s):
    out = []
    top = lambda x: min(2.35, 1.7 + s * x * 0.32 + 0.3 * math.sin(x * 3 + s))
    for row in range(6):
        for i in range(8):
            x, z = (i - 3.5) * 0.7 + (0.12 if row % 2 else -0.12), 0.2 + row * 0.4
            if z + 0.2 > top(x) or (abs(x - s * 1.4) < 0.56 and 0.7 < z < 1.9) or abs(x) > 2.72:
                continue
            out.append(block(rng, (x, rng.uniform(-0.025, 0.025), z), (0.69, 0.6, 0.395), STONE if rng.random() < 0.75 else DARK, rot3(0, rng.uniform(-0.01, 0.01), 0), chip=0.12))
    out += lancet(rng, s * 1.4, 0.62, 0.78, 0.72, 0.13, PALE, 3, depth=4.9)
    out += shards(rng, s * 1.4, 1.25, 0.72, 1.1, 6)
    out += [block(rng, (-s * 0.35, -0.42, z), (0.62 - z * 0.12, 0.5 - z * 0.16, 0.42), DARK, chip=0.1) for z in (0.2, 0.62, 1.03)]
    return out + rubble(rng, 8, (-2.4, 2.4, -0.88, -0.5)) + rubble(rng, 3, (-2.4, 2.4, 0.5, 0.85))


def column(rng, h, lean=0.0):
    flute = lambda a: 1 - 0.07 * abs(math.sin(a * 6)) ** 0.6
    out = [block(rng, (0, 0, 0.13), (1.3, 1.3, 0.28), DARK, chip=0.15), block(rng, (0, 0, 0.34), (0.98, 0.98, 0.16), STONE, chip=0.1), lathe([(0.5, 0.42), (0.52, 0.48), (0.42, 0.55), (0.37, 0.6)], PALE, seg=16)]
    z = 0.6
    while z < h:
        l = min(rng.uniform(0.42, 0.6), h - z + 0.12)
        o = V((rng.uniform(-0.025, 0.025), rng.uniform(-0.025, 0.025), 0))
        out.append(tube([o + V((0, 0, z)), o + V((0, 0, z + l * 0.985))], [0.35, 0.35], PALE if rng.random() < 0.6 else STONE, 'r', seg=24, n=1, section=flute))
        z += l
    out.append(rock(rng, (0, 0, z), (0.32, 0.31, 0.2), STONE, tris=110, planes=9))
    return out + rubble(rng, 4, (-0.9, 0.9, -0.95, -0.72))


def fallen(rng):
    flute, out, x = lambda a: 1 - 0.07 * abs(math.sin(a * 6)) ** 0.6, [], -2.1
    out.append(lathe([(0.4, 0), (0.46, 0.08), (0.62, 0.3), (0.62, 0.42), (0.001, 0.43)], PALE, seg=8, c=(-2.15, 0, 0.44), turn=rot3(0, -1.45, 0.1)))
    for i in range(5):
        l, y, d = rng.uniform(0.72, 0.95), rng.uniform(-0.2, 0.2), rng.uniform(-0.09, 0.09)
        a, b = V((x, y - d, 0.38)), V((x + l * 0.97, y + d, 0.38 - (0.08 if i == 4 else 0)))
        out.append(tube([a, b], [0.4, 0.4], PALE if i % 2 else STONE, 'r', seg=24, n=1, section=flute))
        x += l + rng.uniform(0.02, 0.1)
    return out + rubble(rng, 9, (-2.3, 2.5, -0.85, -0.45)) + rubble(rng, 4, (-2.3, 2.5, 0.45, 0.85))


def angel(rng, kind):
    out = [block(rng, (0, 0, 0.12), (1.5, 1.5, 0.26), DARK, chip=0.12), block(rng, (0, 0, 0.45), (1.08, 1.08, 0.46), STONE, chip=0.07), block(rng, (0, 0, 0.71), (1.24, 1.24, 0.11), PALE, chip=0.08)]
    f, z = Rz(0.35 if kind != 1 else 0), 0.76
    at = lambda x, y, h: f @ V((x, y, 0)) + V((0, 0, z + h))
    robe = lathe([(0.46, 0), (0.42, 0.14), (0.3, 0.55), (0.23, 0.82), (0.27, 1.05), (0.24, 1.2), (0.09, 1.3)], PALE, seg=28, fold=0.16, folds=7, c=(0, 0, z), turn=f, squash=0.78)
    limbs = []
    if kind == 0:  # chắp tay cầu nguyện
        for s in (-1, 1):
            limbs += [tube([at(s * 0.23, 0, 1.16), at(s * 0.31, -0.13, 0.92), at(s * 0.05, -0.33, 1.02)], [0.095, 0.085, 0.05], PALE, 'r', seg=8, n=6)]
    elif kind == 1:  # một tay gãy, một tay chống kiếm
        limbs += [tube([at(-0.23, 0, 1.16), at(-0.38, -0.08, 0.98)], [0.095, 0.08], PALE, 'r', seg=8, n=3), tube([at(0.23, 0, 1.16), at(0.36, -0.14, 0.92), at(0.12, -0.36, 0.86)], [0.095, 0.08, 0.05], PALE, 'r', seg=8, n=6)]
        out += [block(rng, at(0.08, -0.4, 0.42), (0.1, 0.035, 0.84), IRON, f, chip=0.02), block(rng, at(0.08, -0.4, 0.86), (0.34, 0.06, 0.055), IRON, f, chip=0.02), pole(at(0.08, -0.4, 0.86), at(0.08, -0.4, 1.06), 0.022, 0.026, IRON, seg=6, n=1)]
    else:  # ôm bình
        for s in (-1, 1):
            limbs += [tube([at(s * 0.23, 0, 1.16), at(s * 0.33, -0.1, 0.86), at(s * 0.1, -0.33, 0.78)], [0.095, 0.085, 0.05], PALE, 'r', seg=8, n=6)]
        out.append(lathe([(0.05, 0), (0.13, 0.1), (0.13, 0.2), (0.06, 0.3), (0.09, 0.35), (0.001, 0.34)], GOLD, seg=10, c=at(0, -0.36, 0.7)))
    neck = tube([at(0, 0, 1.2), at(0.01, -0.02, 1.37)], [0.1, 0.075], PALE, 'r', seg=8, n=2)  # cổ gãy, đầu nằm dưới bệ
    out += [robe, blob(limbs + [neck, ellipsoid(at(0, 0, 1.12), (0.29, 0.17, 0.15), PALE, 'r')], PALE, 'r', voxel=0.028, smooth=2, tris=620)]
    for s in (-1, 1):  # cánh: ba lớp lông chồng nhau
        for row, (n, l) in enumerate(((7, 0.98), (6, 0.62), (4, 0.34))):
            for i in range(n):
                if kind == 1 and s < 0 and i + row > 4:
                    continue
                t = i / (n - 1)
                root = at(s * (0.1 + 0.34 * t), 0.19 + 0.02 * row * -1, 1.16 + 0.3 * math.sin(t * 2.2))
                d = f @ V((s * (0.05 + 0.5 * t), 0.08 + 0.05 * t, 0)) + V((0, 0, -1))
                q = d.normalized().to_track_quat('-Z', 'Y').to_matrix()
                ln = l * (1 - 0.35 * t)
                out.append(Part([root + q @ V(p) for p in ((-0.05, 0, 0.04), (0.05, 0, 0.04), (0.075, -0.012, -ln * 0.7), (0.0, 0, -ln), (-0.075, -0.012, -ln * 0.7), (0, -0.035, -ln * 0.4))], [(0, 1, 5), (1, 2, 5), (2, 3, 5), (3, 4, 5), (4, 0, 5), (4, 3, 2, 1, 0)], PALE, 'r'))
        out.append(tube([at(s * 0.08, 0.14, 1.1), at(s * 0.28, 0.2, 1.46), at(s * 0.47, 0.2, 1.38)] if not (kind == 1 and s < 0) else [at(s * 0.08, 0.14, 1.1), at(s * 0.2, 0.2, 1.36)], [0.065, 0.06, 0.03], PALE, 'r', seg=6, n=5))
    out.append(ellipsoid((0.62, -0.78, 0.13), (0.13, 0.16, 0.14), PALE, 'r', seg=10, rings=7))
    return out + rubble(rng, 3, (-0.9, 0.5, -0.92, -0.8), (0.12, 0.22), PALE)


def pew(rng, wreck):
    out = []
    for n, y in enumerate((0.5, -0.52)):
        l, x, t = rng.uniform(2.7, 3.3), rng.uniform(-0.12, 0.12), rot3(0, 0.1 if wreck and n else 0, rng.uniform(-0.1, 0.1))
        at = lambda a, b, c: V((x, y, 0.05 if wreck and n else 0)) + t @ V((a, b, c))
        for i in range(3):
            out.append(block(rng, at(0, -0.13 + i * 0.13, 0.46), (l, 0.125, 0.05), WOOD, t, chip=0.2))
        for i, z in enumerate((0.66, 0.83, 1.0)):
            if wreck and n and i == 1:
                out.append(block(rng, at(-l * 0.28, 0.25, z), (l * 0.4, 0.04, 0.155), WOOD, t @ rot3(0, 0.08, 0), chip=0.35))
                continue
            out.append(block(rng, at(0, 0.25, z), (l, 0.04, 0.16), WOOD, t @ rot3(-0.12, 0, 0), chip=0.15))
        for s in (-1, 0, 1):
            if s:
                out += [block(rng, at(s * l / 2, 0.03, 0.42), (0.08, 0.52, 0.84), WOOD, t, chip=0.1), lathe([(0.001, 0), (0.09, 0.03), (0.1, 0.09), (0.05, 0.15), (0.07, 0.19), (0.001, 0.25)], WOOD, seg=8, c=at(s * l / 2, 0.22, 0.88))]
            else:
                out.append(block(rng, at(0, 0.03, 0.22), (0.07, 0.4, 0.44), WOOD, t))
    if wreck:
        out += [block(rng, (0.6, -0.86, 0.05), (1.1, 0.13, 0.05), WOOD, rot3(0.1, 0.03, 0.2), chip=0.35)]
    return out


def bell(rng):
    out = [block(rng, ((i - 1) * 1.2, (j - 1) * 1.2, 0.08 + rng.uniform(-0.02, 0.02)), (1.17, 1.17, 0.2), DARK, rot3(rng.uniform(-0.03, 0.03), rng.uniform(-0.03, 0.03), 0), chip=0.15) for i in range(3) for j in range(3)]
    t = rot3(1.36, 0, 0.62)
    c = V((0.32, -0.72, 1.12))
    prof = [(1.1, 0.0), (1.12, 0.05), (1.03, 0.16), (0.9, 0.42), (0.8, 0.44), (0.78, 0.5), (0.72, 0.9), (0.66, 1.2), (0.69, 1.23), (0.69, 1.28), (0.6, 1.4), (0.36, 1.58), (0.001, 1.63)]
    out.append(lathe([(r * 0.95, -z) for r, z in prof], BRONZE, seg=30, c=c, turn=t @ rot3(math.pi, 0, 0)))
    out.append(lathe([(1.0, 0.0), (0.8, 0.42), (0.6, 1.1), (0.001, 1.4)], VOID, seg=20, c=c, turn=t))
    q = lambda p: c + t @ V(p)
    out += [tube([q((0, 0, 1.3)), q((0.05, -0.2, 0.6)), q((0.08, -0.36, 0.1))], [0.035, 0.04, 0.05], IRON, 'r', seg=6, n=4), ellipsoid(q((0.09, -0.4, 0.02)), (0.17, 0.17, 0.17), IRON, 'r', seg=10, rings=7)]
    for a in (0, 1.57):
        out.append(tube([q((math.cos(a) * -0.16, math.sin(a) * -0.16, 1.58)), q((0, 0, 1.88)), q((math.cos(a) * 0.16, math.sin(a) * 0.16, 1.58))], [0.05, 0.05], BRONZE, 'r', seg=6, n=6))
    out += [block(rng, (-1.2, -0.75, 0.4), (0.25, 2.1, 0.25), WOOD, rot3(0.1, 0.12, 0.35), chip=0.15), block(rng, (-1.2, -0.75, 0.4), (0.29, 0.1, 0.29), IRON, rot3(0.1, 0.12, 0.35))]
    for x, y, h in ((-1.48, 1.48, 5), (1.48, 1.48, 3), (1.5, -1.5, 1)):
        out += [block(rng, (x, y, 0.38 + i * 0.38), (0.72, 0.72, 0.375), STONE if i % 2 else DARK, Rz(rng.uniform(-0.05, 0.05)), chip=0.13) for i in range(h)]
    return out + rubble(rng, 6, (-0.6, 1.3, 0.9, 1.7)) + rubble(rng, 4, (0.6, 1.6, -1.75, -1.2))


def apse(rng):
    out = [block(rng, ((i - 1) * 1.26, (j - 1) * 1.26, 0.06), (1.24, 1.24, 0.15), DARK, chip=0.12) for i in range(3) for j in range(3)]
    turn = Matrix.Rotation(math.pi / 2, 4, 'Z')
    for k in (0, 1):
        body = []
        for row in range(6):
            for i in range(5):
                u, z = (i - 2) * 0.68 + (0.08 if row % 2 else -0.08), 0.33 + row * 0.4
                if z + 0.2 > 2.46 - max(0, (u if k == 0 else -u) - 0.3) * 0.75 or (abs(u) < 0.66 and z > 0.7):
                    continue
                body.append(block(rng, (u, 0, z), (0.675, 0.54, 0.395), STONE if rng.random() < 0.7 else DARK, chip=0.1))
        body += lancet(rng, 0, 0.7, 0.88, 0.75, 0.15, PALE, 5 if k else 4, depth=2.4) + [pole((0, 0, 0.7), (0, 0, 2.1), 0.035, 0.03, PALE, seg=6, n=1)]
        body += shards(rng, 0, 1.42, 0.82, 1.35, 9)
        m = Matrix.Translation((0.15, 1.5, 0)) if k == 0 else Matrix.Translation((-1.5, -0.1, 0)) @ turn
        out += [p.moved(m) for p in body]
    out += [base(-1.42, 1.42, 0.14, 0.2, 2.2, STONE, 12)]
    return out + rubble(rng, 7, (0.2, 1.6, -1.6, 0.6)) + rubble(rng, 3, (-1.0, 0.4, -1.7, -1.2))


def altar(rng):
    out = []
    for i in range(3):
        w, d = 3.8 - i * 0.62, 3.6 - i * 0.62
        for j in range(3):
            out.append(block(rng, ((j - 1) * w / 3, i * 0.15, 0.1 + i * 0.19), (w / 3 * 0.99, d, 0.2), (DARK, STONE, STONE)[i], chip=0.1))
    out += [block(rng, (s * 0.44, 0.2, 0.9), (0.86, 0.72, 0.66), STONE, chip=0.05) for s in (-1, 1)]
    out += [block(rng, (s * 0.54, 0.2, 1.3), (1.05, 1.0, 0.13), PALE, rot3(0, s * 0.055, 0), chip=0.14) for s in (-1, 1)]
    for x in (-0.72, -0.24, 0.24, 0.72):
        out.append(base(x, -0.17, 0.58, 0.05, 0.62))
    for x, w, h in ((-0.86, 0.5, 0.62), (0, 0.64, 0.7), (0.86, 0.5, 0.62)):
        out += lancet(rng, x, 0.58, w, h + 0.35, 0.09, GOLD, 5 if x < 0.5 else 2, depth=1.8, y=1.02) + shards(rng, x, 1.3, w * 0.95, 1.1, 8, y=1.02)
    out.append(grid(8, 4, lambda u, v: V((-0.3 + 0.6 * u + 0.03 * math.sin(v * 9), -0.32 - 0.03 * math.sin(u * 14), 1.39 - v * (0.62 + 0.1 * math.sin(u * 19)))), GLASS[0], 'r'))
    return out + rubble(rng, 5, (-1.6, 1.6, -1.65, -1.3), (0.15, 0.3))


R = random.Random
finish({
    **{f'abbey_arcade{k}': arcade(R(30 + k), k) for k in range(2)}, 'abbey_wall0': wall(R(2), 1), 'abbey_wall1': wall(R(3), -1),
    'abbey_column0': column(R(4), 1.5), 'abbey_column1': column(R(5), 2.3), 'abbey_column2': column(R(6), 1.0),
    'abbey_fallen0': fallen(R(7)), 'abbey_fallen1': fallen(R(8)),
    **{f'abbey_angel{k}': angel(R(40 + k), k) for k in range(3)},
    'abbey_pew0': pew(R(9), False), 'abbey_pew1': pew(R(10), True),
    'abbey_bell0': bell(R(11)), 'abbey_apse0': apse(R(12)), 'abbey_altar0': altar(R(13)),
    **pebbles('abbey', STONE),
})
