"""Đèo Băng Khóc: thông trĩu tuyết, cột băng, bia đóng băng, tháp canh sập, thác băng, xe trượt gãy, nữ tu đá khóc."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _ngoai import *

SNOW = ((0.62, 0.68, 0.78), (0.5, 0.57, 0.7))
STONE = surf('stone', (0.22, 0.25, 0.31), (0.13, 0.15, 0.2), edge=(0.46, 0.5, 0.58), top=(*SNOW, 0.5), cracks=1.6)
SLAB = surf('slab', (0.3, 0.335, 0.4), (0.19, 0.215, 0.27), scale=9, edge=(0.55, 0.6, 0.68), top=(*SNOW, 0.62), cracks=2.2, bevel=0.02)
BARK = surf('bark', (0.11, 0.095, 0.09), (0.055, 0.048, 0.05), scale=10, strength=1.1, edge=(0.28, 0.27, 0.28), wear=0.6, top=(*SNOW, 0.62))
NEEDLE = surf('needle', (0.035, 0.07, 0.065), (0.02, 0.042, 0.045), 0.9, bump='weave', scale=30, strength=0.9, top=(*SNOW, 0.42), dirt=0, bevel=0.01)
HEAP = surf('snow', SNOW[0], SNOW[1], 0.95, bump='grain', scale=6, strength=0.4, dirt=0, ao=0.6)
ICE = surf('ice', (0.14, 0.36, 0.52), (0.055, 0.18, 0.34), 0.22, scale=3, strength=0.35, edge=(0.6, 0.8, 0.9), wear=1.0, cracks=1.9, dirt=0, ao=0.5, top=(*SNOW, 1.0), glow=((0.008, 0.045, 0.075), 0.3, 2))
WOOD = surf('plank', (0.19, 0.15, 0.125), (0.1, 0.08, 0.07), scale=10, strength=0.9, edge=(0.38, 0.34, 0.31), top=(*SNOW, 0.72), bevel=0.012)
IRON = surf('iron', (0.09, 0.1, 0.125), (0.14, 0.11, 0.1), 0.55, 0.7, bump='grain', scale=18, strength=0.5, edge=(0.5, 0.55, 0.62), top=(*SNOW, 0.85), bevel=0.01)
CLOTH = surf('cloth', (0.055, 0.085, 0.17), (0.03, 0.05, 0.11), 0.9, bump='weave', scale=26, strength=0.6, top=(*SNOW, 0.8), dirt=0)
VOID = surf('void', (0.008, 0.011, 0.018), (0.004, 0.006, 0.01), 1.0, strength=0.0, dirt=0)
polar = lambda a, r, z=0: V((math.cos(a) * r, math.sin(a) * r, z))


def heap(rng, rx, ry, h, c=(0, 0, 0), n=16):
    """Tuyết đùn quanh chân vật."""
    s = rng.uniform(0, 20)

    def fn(u, v):
        a, k = u * TAU, 1 - v
        w = 1 + 0.16 * noise.noise(V((math.cos(a) * 1.3 + s, math.sin(a) * 1.3, 0)))
        return V(c) + V((math.cos(a) * rx * k * w, math.sin(a) * ry * k * w, h * (1 - k * k) ** 1.6 * (1 + 0.25 * noise.noise(V((math.cos(a) * k * 2, math.sin(a) * k * 2, s)))) - 0.03 * k))
    return grid(n, 5, fn, HEAP, 'r', closed=True)


def spikes(rng, tops, long, n=1, r=0.035):
    """Nhũ băng rủ từ các điểm."""
    return [lathe([(r * rng.uniform(0.7, 1.2), 0.02), (r * 0.55, -0.5 * l), (0.001, -l)], ICE, seg=5, c=V(p) + V((rng.uniform(-0.05, 0.05), rng.uniform(-0.03, 0.03), 0))) for p in tops for _ in range(n) for l in (rng.uniform(*long),)]


def pine(seed, h, r):
    rng = random.Random(seed)
    lean = V((rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2), 0))
    out = [tube([(0, 0, -0.1), lean * 0.4 + V((0, 0, h * 0.5)), lean + V((0, 0, h))], [r, r * 0.62, 0.02], BARK, 'r', seg=9, n=7, section=ridged(4, 0.08))]
    tiers = 9
    for t in range(tiers):
        u = 0.2 + 0.76 * t / (tiers - 1)
        R, n = (1.42 * (1 - u) ** 0.75 + 0.16) * (h / 5), 7 if t < 3 else 6 if t < 6 else 4
        for i in range(n):
            if t < 6 and rng.random() < 0.14:
                continue
            a, l, w = t * 0.7 + TAU * i / n + rng.uniform(-0.2, 0.2), R * rng.uniform(0.72, 1.05), R * 0.3
            base, sag = lean * u + V((0, 0, h * u)), rng.uniform(0.32, 0.5)

            def fn(p, q):  # tàu thông: bản dày cong xuống, mép răng cưa
                x, k = q * l, (p - 0.5) * 2
                wide = w * math.sin(math.pi * min(1, q * 0.86 + 0.14)) ** 0.8 * (1 if int(round(q * 6)) % 2 else 0.72)
                z = -sag * l * q ** 1.5 - 0.3 * abs(k) ** 1.6 * wide + 0.02
                return base + V((math.cos(a) * x - math.sin(a) * k * wide, math.sin(a) * x + math.cos(a) * k * wide, z))
            top = grid(4, 6, fn, NEEDLE, 'r')
            under = grid(2, 6, lambda p, q: fn(p, q) - V((0, 0, 0.1 * (h / 5) * math.sin(math.pi * min(1, q + 0.1)))), NEEDLE, 'r')
            under.faces = [tuple(reversed(f)) for f in under.faces]
            out += [top, under]
    for i in range(5):  # cành gãy trụi phía dưới
        a = i * 2.4
        out.append(pole((0, 0, h * (0.1 + 0.025 * i)), polar(a, 0.42, h * (0.1 + 0.025 * i) - 0.06), 0.032, 0.008, BARK, seg=4, n=1))
    return out + [heap(rng, 0.9, 0.85, 0.3)]


def ice(rng, n, high):
    out = [rock(rng, (0, 0.05, 0.0), (0.72, 0.66, 0.4), STONE, tris=170, planes=11)]
    for i in range(n):
        a, k = i * 2.4 + rng.uniform(-0.3, 0.3), math.sqrt(i / max(1, n - 1))
        h, w = high * (1 - 0.6 * k) * rng.uniform(0.82, 1), 0.27 * (1 - 0.4 * k) * rng.uniform(0.85, 1.15)
        lean = rot3(-math.sin(a) * -k * 0.36, math.cos(a) * k * 0.36, rng.uniform(0, 1))
        shape = lathe([(w * 0.92, -0.1), (w, h * 0.3), (w * 0.86, h * 0.74), (w * 0.4, h * 0.93), (0.001, h)], ICE, seg=6, c=polar(a, 0.42 * k), turn=lean)
        for v in shape.verts:
            v += V((noise.noise(v * 1.7), noise.noise(v * 1.7 + V((9, 0, 0))), 0)) * w * 0.35
        out.append(shape)
    return out + [heap(rng, 1.0, 0.95, 0.2)]


def log(rng):
    path = [(-1.78, 0.1, 0.34), (-0.6, -0.05, 0.4), (0.6, 0.05, 0.38), (1.7, -0.06, 0.33)]
    out = [tube(path, [0.31, 0.32, 0.27, 0.2], BARK, 'r', seg=14, n=10, section=ridged(5, 0.08))]
    for i in range(7):
        x, s = -1.3 + i * 0.42, 1 if i % 2 else -1
        out.append(pole((x, s * 0.1, 0.5), (x + 0.15, s * rng.uniform(0.35, 0.65), rng.uniform(0.72, 1.12)), 0.05, 0.014, BARK, seg=5, n=2, bow=0.04, rng=rng))
    return out + spikes(rng, [(-1.4 + i * 0.24, -0.3, 0.34) for i in range(11)], (0.12, 0.3)) + [heap(rng, 1.95, 0.95, 0.3), rock(rng, (1.2, 0.5, 0.05), (0.3, 0.25, 0.25), STONE, tris=70, planes=9)]


def boulder(rng, k):
    out = [rock(rng, (0, 0, 0.36 * k), (0.84 * k, 0.76 * k, 0.88 * k), STONE, tris=380, planes=16)]
    out += [rock(rng, polar(a, 0.78 * k, 0.06), (0.26, 0.22, 0.2), STONE, tris=60, planes=8) for a in (0.7, 2.5, 4.4)]
    for i in range(4):
        out.append(lathe([(0.1, -0.1), (0.1, 0.22), (0.001, rng.uniform(0.4, 0.72))], ICE, seg=5, c=polar(-0.9 + i * 0.35, 0.82 * k), turn=rot3(0.2, 0.18 - i * 0.05, i)))
    return out + [heap(rng, 1.25, 1.2, 0.26)]


def nun(rng):
    """Nữ tu đá cúi đầu ôm mặt, lệ đóng thành băng."""
    out = [block(rng, (0, 0, 0.12), (1.4, 1.4, 0.26), STONE, chip=0.12), block(rng, (0, 0, 0.36), (1.06, 1.06, 0.26), SLAB, chip=0.08)]
    f, z = Rz(0.78), 0.48
    at = lambda x, y, h: f @ V((x, y, 0)) + V((0, 0, z + h))
    out.append(lathe([(0.47, 0), (0.42, 0.16), (0.32, 0.62), (0.24, 0.95), (0.28, 1.2), (0.25, 1.36), (0.1, 1.45)], SLAB, seg=26, fold=0.17, folds=7, c=(0, 0, z), turn=f, squash=0.8))
    parts = [ellipsoid(at(0, 0, 1.28), (0.3, 0.2, 0.16), SLAB, 'r'), ellipsoid(at(0, -0.13, 1.56), (0.13, 0.15, 0.17), SLAB, 'r')]
    for s in (-1, 1):
        parts += [tube([at(s * 0.25, 0, 1.3), at(s * 0.33, -0.24, 1.08), at(s * 0.09, -0.3, 1.46)], [0.1, 0.105, 0.055], SLAB, 'r', seg=9, n=7)]
    out.append(blob(parts, SLAB, 'r', voxel=0.028, smooth=2, tris=640))
    veil = grid(16, 6, lambda u, v: at(math.sin((u - 0.5) * 4.4) * (0.17 + 0.16 * v), 0.02 + math.cos((u - 0.5) * 4.4) * (0.17 + 0.11 * v) - 0.11 * (1 - v), 1.76 - v ** 1.4 * 1.0 + 0.02 * math.sin(u * 25)), CLOTH, 'r')
    cap = lathe([(0.175, 0), (0.15, 0.09), (0.08, 0.14), (0.001, 0.155)], CLOTH, seg=12, c=at(0, -0.09, 1.66), turn=f @ rot3(0.3, 0, 0))
    out += [veil, cap]
    out += spikes(rng, [at(s * 0.33, -0.24, 1.0) for s in (-1, 1)], (0.25, 0.5), 3, 0.04) + spikes(rng, [at(s * 0.06, -0.38, 1.4) for s in (-1, 1)], (0.55, 0.85), 1, 0.03)
    out += [lathe([(0.11, -0.1), (0.1, 0.25), (0.001, rng.uniform(0.45, 0.8))], ICE, seg=5, c=polar(a, 0.55, 0.12), turn=rot3(-math.sin(a) * -0.2, math.cos(a) * 0.2, a)) for a in (-1.6, -0.9, 0.1, 2.5, 3.6)]
    return out + [heap(rng, 1.05, 1.0, 0.16)]


def grave(rng, kind):
    """Bia mộ nằm trong khối băng trong, chỉ ló phần đỉnh."""
    lean = rot3(rng.uniform(-0.1, 0.02), rng.uniform(-0.12, 0.12), 0.3)
    B = V((0, 0.1, 0.05))
    if kind == 0:
        out = [block(rng, B + lean @ V((0, 0, 0.55)), (0.72, 0.2, 1.1), SLAB, lean, chip=0.16), block(rng, B + lean @ V((0, 0, 1.13)), (0.84, 0.28, 0.14), STONE, lean, chip=0.1)]
        out += [block(rng, B + lean @ V((0, -0.11, z)), (w, 0.02, 0.045), VOID, lean, chip=0) for z, w in ((0.92, 0.42), (0.78, 0.5))]
    elif kind == 1:
        out = [block(rng, B + lean @ V((0, 0, 0.7)), (0.22, 0.2, 1.5), SLAB, lean, chip=0.12), block(rng, B + lean @ V((0, 0, 1.08)), (0.86, 0.19, 0.21), SLAB, lean, chip=0.14)]
    else:  # kiếm cắm, mũ trận treo trên chuôi
        out = [block(rng, B + lean @ V((0, 0, 0.75)), (0.12, 0.035, 1.1), IRON, lean, chip=0.02), block(rng, B + lean @ V((0, 0, 1.25)), (0.46, 0.08, 0.07), IRON, lean, chip=0.02), pole(B + lean @ V((0, 0, 1.25)), B + lean @ V((0, 0, 1.5)), 0.03, 0.035, WOOD, seg=6, n=1)]
        out.append(lathe([(0.2, 0), (0.2, 0.12), (0.17, 0.24), (0.09, 0.33), (0.001, 0.36)], IRON, seg=12, c=B + lean @ V((0.02, 0, 1.36)), turn=lean @ rot3(0.25, 0.1, 0)))
        out += [rock(rng, polar(i * 2.4, 0.18 * math.sqrt(i), 0.22 - 0.03 * i), (0.24, 0.2, 0.18), STONE, tris=60, planes=9) for i in range(7)]
    for i in range(9):  # gai băng dâng quanh chân bia
        a = i * 0.7 - 2.2
        h = rng.uniform(0.35, 0.85)
        out.append(lathe([(0.15, -0.1), (0.14, h * 0.45), (0.07, h * 0.8), (0.001, h)], ICE, seg=6, c=polar(a, rng.uniform(0.35, 0.5)) + V((0, 0.05, 0)), turn=rot3(math.sin(a) * -0.16, math.cos(a) * 0.16, a)))
    return out + spikes(rng, [B + lean @ V((x, -0.1, 1.04)) for x in (-0.32, -0.12, 0.1, 0.3)] if kind < 2 else [], (0.15, 0.35)) + [heap(rng, 0.98, 0.95, 0.22)]


def sled(rng):
    out = []
    for s in (-1, 1):
        out.append(tube([(-1.5, s * 0.5, 0.16), (0.4, s * 0.5, 0.14), (1.1, s * 0.5, 0.18), (1.55, s * 0.48, 0.5), (1.4, s * 0.47, 0.78)][:5 if s > 0 else 3], [0.055, 0.055], WOOD, 'r', seg=6, n=12))
        for x in (-1.15, -0.35, 0.45):
            out.append(pole((x, s * 0.5, 0.14), (x + 0.03, s * 0.44, 0.46), 0.04, 0.035, WOOD, seg=5, n=1))
    for i in range(8):
        out.append(block(rng, (-1.32 + i * 0.29, rng.uniform(-0.04, 0.04), 0.5 - 0.012 * i), (0.26, 1.18, 0.055), WOOD, rot3(rng.uniform(-0.03, 0.03), -0.05, rng.uniform(-0.05, 0.05)), chip=0.2))
    for x, y, z, k, a in ((-0.9, 0.12, 0.78, 0.5, 0.1), (-0.3, -0.18, 0.72, 0.4, 0.4), (1.1, -0.55, 0.2, 0.42, 0.9)):
        t = rot3(0.1 if x > 1 else 0, 0.12 if x > 1 else 0, a)
        out += [block(rng, (x, y, z), (k, k, k * 0.9), WOOD, t, chip=0.1)] + [block(rng, V((x, y, z)) + t @ V((0, 0, o * k)), (k * 1.05, k * 1.05, 0.05), IRON, t, chip=0.02) for o in (-0.3, 0.3)]
    out += [ellipsoid((-0.25, 0.28, 0.66), (0.36, 0.2, 0.17), CLOTH, 'r', seg=10, rings=7), pole((1.0, -0.86, 0.06), (1.85, -0.5, 0.1), 0.05, 0.045, WOOD, seg=5, n=2)]
    return out + spikes(rng, [(-1.3 + i * 0.25, -0.58, 0.47) for i in range(9)], (0.12, 0.3)) + [heap(rng, 1.95, 0.98, 0.2), heap(rng, 0.7, 0.5, 0.34, (-1.2, 0.45, 0), 10)]


def fall(rng):
    out = [rock(rng, c, s, STONE, tris=320, planes=16) for c, s in (((-0.85, 0.95, 0.75), (0.95, 0.85, 1.45)), ((0.5, 1.05, 0.8), (1.05, 0.8, 1.5)), ((-1.25, -0.25, 0.5), (0.65, 0.7, 1.0)), ((1.45, 0.3, 0.35), (0.5, 0.6, 0.75)))]
    ribs = []
    for i in range(12):  # thác: các dòng băng chảy qua gờ đá rồi rủ xuống
        t = i / 11
        x, h = -0.85 + t * 1.95, 1.95 - abs(t - 0.55) * 0.9
        ribs.append(tube([(x * 0.9, 0.75, h + 0.05), (x, 0.3, h), (x + rng.uniform(-0.05, 0.05), 0.05, h * 0.55), (x * 1.08, -0.08 - rng.uniform(0, 0.2), -0.1)], [0.1, 0.16, 0.13, 0.2], ICE, 'r', seg=8, n=8))
    for i in range(5):
        ribs.append(ellipsoid((-0.9 + i * 0.45, -0.35 - rng.uniform(0, 0.3), 0.04), (0.42, 0.36, 0.2), ICE, 'r', seg=9, rings=6))
    out.append(blob(ribs, ICE, 'r', voxel=0.045, smooth=2, tris=1500))
    out += spikes(rng, [(-0.8 + i * 0.16, 0.12, 1.75 - abs(i / 11 - 0.5) * 0.7) for i in range(12)], (0.4, 0.95), 1, 0.07)
    return out + [heap(rng, 1.9, 1.85, 0.22), heap(rng, 0.8, 0.6, 0.4, (-1.1, -0.9, 0), 10)]


def tower(rng):
    """Tháp canh sập: chân đá tròn vỡ, sàn gỗ gãy, mái chóp rơi nằm nghiêng."""
    out = []
    for row in range(6):
        n = 13
        for i in range(n):
            a = TAU * (i + (row % 2) * 0.5) / n
            z = 0.2 + row * 0.37
            far = 0.5 + 0.5 * math.sin(a - math.pi / 4 + 0.35)  # phía xa máy quay còn cao
            if z > 0.55 + far * 1.75 + rng.uniform(-0.15, 0.15) or (abs(a - 5.0) < 0.3 and row < 4):
                continue
            out.append(block(rng, polar(a, 1.42, z), (0.38, 0.68, 0.365), STONE if rng.random() < 0.65 else SLAB, Rz(a), chip=0.14))
    out += [block(rng, (0.0 + i * 0.28, 0.35 - i * 0.05, 1.35 - i * 0.16), (0.25, 1.7 - i * 0.12, 0.07), WOOD, rot3(0.05, 0.5, 0.1), chip=0.25) for i in range(4)]
    out += [pole((-0.9, 0.9, 0.2), (-0.6, 0.75, 2.38), 0.1, 0.07, WOOD, seg=7, n=2), pole((0.7, 1.0, 0.3), (0.5, 0.2, 1.75), 0.08, 0.06, WOOD, seg=7, n=2), pole((-1.1, 0.9, 1.9), (0.5, 1.15, 2.2), 0.06, 0.05, WOOD, seg=6, n=2)]
    t = rot3(1.05, -0.35, 0.3)
    c = V((0.85, -1.05, 0.42))
    for i in range(9):  # mái lợp ván
        a0, a1 = TAU * i / 9 - 0.34, TAU * i / 9 + 0.34
        if i == 3:
            continue
        P = lambda a, r, z: c + t @ polar(a, r, z)
        out.append(Part([P(a0, 0.95, 0), P(a1, 0.95, 0), P(a1, 0.08, 1.25), P(a0, 0.08, 1.25), P(a0, 0.88, 0), P(a1, 0.88, 0), P(a1, 0.02, 1.15), P(a0, 0.02, 1.15)], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (3, 7, 4, 0)], WOOD, 'r'))
    flag = grid(6, 5, lambda u, v: V((-0.6 + u * 0.75, 0.72 - 0.06 * math.sin(u * 7), 2.3 - v * (0.62 + 0.16 * math.sin(u * 15)) - u * 0.12)), CLOTH, 'r')
    out += [flag] + [block(rng, (rng.uniform(-1.6, 0.2), rng.uniform(-1.75, -1.0), 0.1), (0.42, 0.32, 0.26), STONE, rot3(rng.uniform(-0.4, 0.4), 0.2, rng.uniform(0, 3)), chip=0.25) for _ in range(6)]
    return out + spikes(rng, [(-0.6 + i * 0.2, 1.05, 2.0) for i in range(5)], (0.2, 0.45)) + [heap(rng, 1.95, 1.9, 0.24), heap(rng, 0.8, 0.7, 0.55, (-0.3, 0.1, 0), 10)]


R = random.Random
finish({
    'frost_pine0': pine(3, 5.3, 0.19), 'frost_pine1': pine(9, 4.7, 0.2), 'frost_pine2': pine(21, 5.8, 0.17),
    'frost_ice0': ice(R(4), 8, 3.0), 'frost_ice1': ice(R(6), 6, 2.4), 'frost_log0': log(R(5)),
    'frost_rock0': boulder(R(2), 1.0), 'frost_rock1': boulder(R(12), 0.9), 'frost_nun0': nun(R(7)),
    **{f'frost_grave{k}': grave(R(50 + k), k) for k in range(3)},
    'frost_sled0': sled(R(8)), 'frost_fall0': fall(R(10)), 'frost_tower0': tower(R(11)),
    **pebbles('frost', STONE),
})
