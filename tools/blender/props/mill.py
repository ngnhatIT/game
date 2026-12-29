"""Đồi Cối Xay: cối xay gió và cánh rời để quay, đụn rơm, bù nhìn, xe bò, tường đá xếp, chuồng cháy, thớt cối, bao lúa."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _bien import *

DRY = ((0.4, 0.29, 0.12), (0.27, 0.185, 0.075))
STONE = surf('stone', (0.36, 0.32, 0.27), (0.21, 0.185, 0.165), 0.9, scale=5, strength=0.8, edge=(0.52, 0.47, 0.4), cracks=1.0, top=((0.2, 0.19, 0.09), (0.13, 0.13, 0.065), 0.78))
CLAD = surf('clad', (0.27, 0.215, 0.165), (0.135, 0.1, 0.08), 0.9, scale=10, strength=1.0, edge=(0.46, 0.39, 0.31), bevel=0.012, dirt=0.3)
BEAM = surf('beam', (0.2, 0.15, 0.11), (0.095, 0.07, 0.055), 0.9, scale=11, strength=1.0, edge=(0.42, 0.35, 0.27), bevel=0.012, dirt=0.3)
SPAR = surf('spar', (0.3, 0.24, 0.18), (0.16, 0.12, 0.09), 0.9, scale=11, strength=1.0, edge=(0.5, 0.43, 0.34), bevel=0.01, dirt=0, ao=0.5)
CANVAS = surf('canvas', (0.56, 0.47, 0.36), (0.36, 0.28, 0.2), 0.95, bump='weave', scale=26, strength=0.7, dirt=0, ao=0.45)
THATCH = surf('thatch', (0.33, 0.25, 0.13), (0.17, 0.125, 0.07), 0.95, scale=34, strength=1.0, edge=(0.5, 0.39, 0.2), dirt=0.2)
HAY = surf('hay', *DRY, 0.95, scale=36, strength=1.0, edge=(0.56, 0.42, 0.18), dirt=0.45)
STALK = surf('stalk', (0.5, 0.37, 0.16), (0.34, 0.24, 0.1), 0.9, bump='grain', scale=20, strength=0.5, dirt=0.4)
SACK = surf('sack', (0.4, 0.31, 0.2), (0.25, 0.185, 0.12), 0.95, bump='weave', scale=26, strength=0.7, dirt=0.4)
RAG = surf('rag', (0.17, 0.15, 0.17), (0.085, 0.075, 0.09), 0.95, bump='weave', scale=24, strength=0.7, dirt=0.5)
RED = surf('red', (0.3, 0.085, 0.06), (0.16, 0.05, 0.04), 0.95, bump='weave', scale=24, strength=0.7, dirt=0.4)
CHAR = surf('char', (0.055, 0.048, 0.046), (0.022, 0.02, 0.02), 0.8, scale=9, strength=1.0, edge=(0.2, 0.18, 0.17), bevel=0.012, dirt=0.2, glow=((0.5, 0.11, 0.015), 0.66, 5))
IRON = surf('iron', (0.15, 0.085, 0.055), (0.075, 0.06, 0.055), 0.7, 0.45, bump='grain', scale=16, strength=0.7, edge=(0.36, 0.26, 0.19), bevel=0.012)
VOID = surf('void', (0.012, 0.01, 0.012), (0.006, 0.005, 0.007), 0.4, strength=0.0, dirt=0)
SOIL = surf('soil', (0.17, 0.125, 0.075), (0.09, 0.068, 0.045), 0.95, scale=8, strength=0.8, dirt=0.3)


def stalks(rng, n, rx, ry, h=(0.18, 0.4), c=(0, 0, 0), lean=0.3):
    """Chân rạ, cọng rơm tua ra."""
    out = []
    for _ in range(n):
        a, k = rng.uniform(0, TAU), math.sqrt(rng.uniform(0.5, 1))
        p, t = V(c) + V((math.cos(a) * rx * k, math.sin(a) * ry * k, -0.02)), rng.uniform(*h)
        out.append(pole(p, p + V((math.cos(a) * lean * t + rng.uniform(-0.1, 0.1), math.sin(a) * lean * t + rng.uniform(-0.1, 0.1), t)), 0.016, 0.004, STALK, seg=3, n=1))
    return out


def shaggy(rng, prof, mat, seg=26, c=(0, 0, 0), amp=0.09, rings=16):
    """Khối rơm tròn xoay, mặt gồ ghề, từng lớp rơm rủ xuống."""
    s, c = rng.uniform(0, 30), V(c)

    def fn(u, v):
        t = v * (len(prof) - 1)
        k = min(len(prof) - 2, int(t))
        r, z = (prof[k][i] + (prof[k + 1][i] - prof[k][i]) * (t - k) for i in (0, 1))
        a = u * TAU
        d = V((math.cos(a), math.sin(a), 0))
        n = noise.noise(V((d.x * 3, d.y * 3, z * 1.4 + s))) + 0.6 * noise.noise(V((d.x * 9, d.y * 9, z * 1.2 + s)))
        return c + d * r * (1 + amp * n * 2) + V((0, 0, z + amp * 0.4 * n))
    return grid(seg, rings, fn, mat, 'r', closed=True)


def bristle(rng, prof, n, c=(0, 0, 0)):
    """Cọng rơm tua trên mặt đụn, rủ theo dốc."""
    out = []
    for _ in range(n):
        t, a = rng.uniform(0.6, len(prof) - 1.2), rng.uniform(0, TAU)
        k = int(t)
        r, z = (prof[k][i] + (prof[k + 1][i] - prof[k][i]) * (t - k) for i in (0, 1))
        l = rng.uniform(0.14, 0.3)
        p = V(c) + polar(a, r * 0.99, z)
        out.append(pole(p, p + polar(a + rng.uniform(-0.6, 0.6), l * 0.45, -l), 0.013, 0.004, STALK, seg=3, n=1))
    return out


def tower(rng):
    """Cối xay gió tám cạnh: đế đá, thân ốp ván thuôn, sàn đi quanh, mũ rơm; trục thò ra trước, cánh là đạo cụ rời."""
    rad = lambda z: 1.42 - 0.155 * (z - 1.0)
    edge = lambda i, z, k=1.0: polar(TAU * (i + 0.5) / 8, rad(z) * k, z)
    out = []
    for row in range(4):  # đế đá xếp hàng
        n = 13
        for i in range(n):
            a = TAU * (i + 0.5 * (row % 2)) / n
            if row < 3 and abs((a + math.pi / 2 + math.pi) % TAU - math.pi) < 0.3:
                continue
            out.append(block(rng, polar(a, 1.5 - row * 0.035, 0.14 + row * 0.27), (0.42, 0.75 + rng.uniform(-0.06, 0.06), 0.265), STONE, Rz(a), chip=0.14))
    out.append(lathe([(1.36, 0), (1.3, 1.1), (0.2, 1.12)], VOID, seg=16))
    rows = 13
    for i in range(8):  # ván ốp từng mặt, vài tấm rơi
        for j in range(rows):
            z0, z1 = 1.08 + j * 0.215, 1.08 + (j + 1.12) * 0.215
            if rng.random() < 0.07 and i != 5:
                continue
            a, b, c, d = edge(i, z0, 1.03), edge(i + 1, z0, 1.03), edge(i + 1, z1), edge(i, z1)
            f = lambda u, v, a=a, b=b, c=c, d=d, t=rng.uniform(-0.02, 0.02): a.lerp(b, u).lerp(d.lerp(c, u), v) + V((0, 0, t * (u - 0.5)))
            face = grid(1, 1, f, CLAD, 'r')
            low = [a, b, a * 0.96, b * 0.96]
            for k in (2, 3):
                low[k].z = z0
            out += [face, Part(low, [(0, 2, 3, 1)], CLAD, 'r')]
        out.append(pole(edge(i, 1.05, 1.02), edge(i, 3.92, 1.02), 0.065, 0.055, BEAM, seg=5, n=1))
    out.append(lathe([(1.22, 1.1), (0.86, 3.85)], VOID, seg=8, turn=Rz(math.pi / 8)))
    for i in range(18):  # sàn quanh thân
        a = TAU * i / 18
        if i != 4:
            out.append(block(rng, polar(a, 1.62, 1.18), (0.62, 0.52, 0.05), BEAM, Rz(a) @ rot3(0, rng.uniform(-0.03, 0.05), 0), chip=0.15))
        if i % 2:
            out.append(pole(polar(a, 1.4, 0.75), polar(a, 1.84, 1.16), 0.035, 0.03, BEAM, seg=4, n=1))
        if i not in (3, 4, 5):
            out += [pole(polar(a, 1.86, 1.18), polar(a, 1.88, 1.56), 0.025, 0.02, BEAM, seg=4, n=1), pole(polar(a, 1.88, 1.52), polar(a + TAU / 18, 1.88, 1.52 + rng.uniform(-0.03, 0.03)), 0.02, 0.02, BEAM, seg=4, n=1)]
    front = lambda x, z, w, h, m, d: block(rng, (x, -rad(z) * 0.93 - d * 0.4, z), (w, d, h), m, rot3(-0.15, 0, 0), chip=0.05)
    out += [block(rng, (0, -1.46, 0.5), (0.74, 0.3, 1.0), BEAM, chip=0.05), block(rng, (0, -1.53, 0.46), (0.56, 0.24, 0.86), VOID, chip=0), block(rng, (0.33, -1.72, 0.45), (0.05, 0.52, 0.84), CLAD, rot3(0, 0, 0.25), chip=0.08), block(rng, (0, -1.8, 0.05), (0.9, 0.5, 0.14), STONE, chip=0.15)]
    out += [front(-0.1, 2.35, 0.5, 0.62, BEAM, 0.12), front(-0.1, 2.35, 0.36, 0.48, VOID, 0.18), front(-0.1, 2.35, 0.035, 0.5, BEAM, 0.22), front(-0.1, 2.35, 0.38, 0.035, BEAM, 0.22)]
    # Mũ rơm hình thuyền, xà đầu hồi.
    cap = shaggy(rng, [(0.99, 0), (1.13, 0.1), (1.02, 0.42), (0.74, 0.84), (0.34, 1.12), (0.02, 1.2)], THATCH, c=(0, 0, 0), amp=0.045)
    for v in cap.verts:
        v.y *= 1.12
        v.z += 3.86 + 0.08 * abs(v.y)
    out += [cap, lathe([(0.98, 3.84), (1.02, 3.9)], BEAM, seg=16), block(rng, (0, -1.0, 4.28), (0.6, 0.35, 0.62), BEAM, rot3(0.1, 0, 0), chip=0.06), pole((0, -0.4, 4.3), (0, -1.5, 4.36), 0.13, 0.11, BEAM, seg=8, n=1), pole((0, 1.0, 4.15), (0, 2.0, 2.4), 0.05, 0.04, BEAM, seg=5, n=1), pole((-0.5, 0.95, 4.0), (0, 1.9, 2.55), 0.035, 0.03, BEAM, seg=5, n=1), pole((0.5, 0.95, 4.0), (0, 1.9, 2.55), 0.035, 0.03, BEAM, seg=5, n=1)]
    out += [pole((-0.02 + s * 0.02, 0.15 * i - 0.5, 5.02 - 0.1 * abs(i - 3)), (s * 0.42, 0.15 * i - 0.5, 4.82 - 0.1 * abs(i - 3)), 0.02, 0.02, BEAM, seg=4, n=1) for i in range(0, 7, 2) for s in (-1, 1)]
    return out + stalks(rng, 34, 1.9, 1.9, (0.2, 0.5))


def sails(rng, high):
    """Bốn cánh chữ thập có giàn mắt cáo, vải rách mỗi cánh một kiểu; tâm ở cao `high`."""
    o, out = V((0, 0, high)), [lathe([(0.2, -0.16), (0.24, 0), (0.16, 0.2), (0.02, 0.26)], IRON, seg=12, c=(0, 0, high), turn=rot3(math.pi / 2, 0, 0))]
    L = high - 0.1
    for arm in range(4):
        a = arm * math.pi / 2 + math.pi / 4
        d, w = V((math.cos(a), 0, math.sin(a))), V((-math.sin(a), 0, math.cos(a)))
        end = L * (0.72 if arm == 2 else 1)  # một cánh gãy ngọn
        P = lambda r, s, y=0.0: o + d * r + w * s + V((0, y - 0.1 * s, 0))
        out += [pole(P(0, 0), P(end, 0), 0.075, 0.035, SPAR, seg=6, n=2), pole(P(0.55, 0.72), P(end * 0.97, 0.66), 0.022, 0.018, SPAR, seg=4, n=2), pole(P(0.55, 0.37), P(end * 0.97, 0.34), 0.016, 0.014, SPAR, seg=4, n=2)]
        n = 10
        for i in range(n):
            r = 0.55 + (L - 0.6) * i / (n - 1)
            if r < end and rng.random() > 0.12:
                out.append(pole(P(r, -0.1), P(r + rng.uniform(-0.04, 0.04), 0.74), 0.017, 0.013, SPAR, seg=4, n=1))
        spans = {0: ((0.6, L * 0.95),), 1: ((0.6, L * 0.5),), 2: ((0.6, L * 0.42),), 3: ((0.62, L * 0.36), (L * 0.6, L * 0.93))}[arm]
        for r0, r1 in spans:
            s = rng.uniform(0, 9)
            tear = lambda u: 1 - (0.12 + 0.38 * rng_hash(s, u)) * (0.35 + 0.65 * abs(math.sin(u * 6 + s)))
            out.append(grid(12, 3, lambda u, v: P(r0 + (r1 - r0) * u, 0.03 + 0.68 * v * tear(u), -0.045 - 0.06 * math.sin(v * math.pi) * math.sin(u * math.pi)), CANVAS, 'r'))
    return out


def rng_hash(s, u):
    x = math.sin(u * 91.7 + s * 37.1) * 43758.5
    return x - math.floor(x)


def stack(rng, kind):
    """Đụn rơm quanh cọc, một cái bị khoét lộ chỗ người nằm."""
    if kind:
        out = [shaggy(rng, [(0.78, 0), (0.86, 0.3), (0.72, 0.72), (0.4, 1.06), (0.04, 1.22)], HAY, amp=0.08), pole((0, 0, 0.9), (0.05, 0.02, 1.55), 0.035, 0.028, BEAM, seg=5, n=1)]
        return out + stalks(rng, 40, 0.95, 0.95, (0.1, 0.34), lean=0.9) + bristle(rng, [(0.9, 0), (0.98, 0.3), (0.84, 0.72), (0.48, 1.06), (0.05, 1.22)], 70)
    out = [shaggy(rng, [(1.45, 0), (1.62, 0.42), (1.5, 0.95), (1.05, 1.55), (0.45, 2.0), (0.05, 2.12)], HAY, seg=34, amp=0.07, rings=20), pole((0, 0, 1.7), (0.05, 0.02, 2.4), 0.05, 0.04, BEAM, seg=6, n=1)]
    out += [pole((1.15, -1.15, 0.0), (0.62, -0.62, 2.1), 0.028, 0.022, BEAM, seg=5, n=1), pole((1.05, -1.35, 0.0), (0.4, -0.86, 2.0), 0.028, 0.022, BEAM, seg=5, n=1)]  # thang dựa
    out += [pole(V((1.15, -1.15, 0)).lerp(V((0.62, -0.62, 2.1)), t), V((1.05, -1.35, 0)).lerp(V((0.4, -0.86, 2.0)), t), 0.018, 0.018, BEAM, seg=4, n=1) for t in (0.18, 0.36, 0.54, 0.72, 0.9)]
    out += [tube([polar(a, 1.6 - 0.25 * z, 0.75 + z * 0.4) for a in [TAU * i / 12 for i in range(13)]], [0.025, 0.025], STALK, 'r', seg=4, n=16) for z in (0, 1)]
    return out + stalks(rng, 70, 1.72, 1.72, (0.14, 0.42), lean=0.8) + bristle(rng, [(1.6, 0), (1.76, 0.42), (1.64, 0.95), (1.16, 1.55), (0.5, 2.0), (0.08, 2.12)], 150)


def scarecrow(rng, kind):
    """Bù nhìn dang tay chỉ đường: đầu bao tải nghiêng, hoặc bó rơm đội nồi thủng."""
    coat = RED if kind else RAG
    out = [pole((0, 0, -0.1), (0.04, 0, 2.05), 0.06, 0.05, BEAM, n=4, bow=0.04, rng=rng), pole((-0.92, 0, 1.52), (0.98, 0, 1.66), 0.04, 0.032, BEAM, n=4, bow=0.03, rng=rng)]
    body = lathe([(0.42, 0.52), (0.36, 0.9), (0.24, 1.2), (0.28, 1.45), (0.22, 1.68), (0.09, 1.8)], coat, seg=20, fold=0.14, folds=5, squash=0.7)
    for v in body.verts:
        if v.z < 0.6:
            v.z += 0.24 * math.sin(math.atan2(v.y, v.x) * 7 + kind * 2)
    out.append(body)
    for s in (-1, 1):
        z = 1.58 + s * 0.05
        out.append(tube([(s * 0.1, 0, 1.64), (s * 0.45, 0, z), (s * 0.78, 0, z)], [0.14, 0.12, 0.15], coat, 'r', seg=8, n=4, flat=0.8))
        out += moss_strips(rng, [(s * 0.35, 0, 1.5), (s * 0.62, 0, 1.5)], coat, 2, (0.25, 0.5))
        for _ in range(9):
            out.append(pole((s * 0.74, 0, z), (s * rng.uniform(0.95, 1.12), rng.uniform(-0.13, 0.13), z + rng.uniform(-0.16, 0.12)), 0.014, 0.004, STALK, seg=3, n=1))
    head = V((0.1, -0.04, 1.98))
    if kind:
        out += [ellipsoid(head, (0.18, 0.18, 0.2), HAY, 'r', seg=12, rings=8), lathe([(0.23, 0), (0.24, 0.16), (0.2, 0.2), (0.02, 0.22)], IRON, seg=14, c=head + V((0, 0, 0.05)), turn=rot3(0.05, 0.22, 0))]
        out += [pole(head, head + V((rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3), rng.uniform(-0.32, -0.08))), 0.014, 0.004, STALK, seg=3, n=1) for _ in range(12)]
    else:
        out += [ellipsoid(head, (0.17, 0.17, 0.22), SACK, 'r', seg=12, rings=8, rot=rot3(0, 0.3, 0)), lathe([(0.42, 0), (0.38, 0.03), (0.19, 0.06), (0.14, 0.27), (0.02, 0.36)], THATCH, seg=16, fold=0.05, folds=3, c=head + V((0.03, 0, 0.12)), turn=rot3(0.08, 0.3, 0))]
    out += [ellipsoid(head + V((s * 0.07, -0.16, 0.02)), (0.035, 0.03, 0.045), VOID, 'r', seg=6, rings=4) for s in (-1, 1)] + [block(rng, head + V((0, -0.17, -0.09)), (0.15, 0.03, 0.025), VOID, chip=0)]
    return out + stalks(rng, 16, 0.4, 0.4, (0.15, 0.4))


def cart(rng):
    """Xe bò sụm càng, rơm còn chất trên thùng."""
    t = rot3(0.1, 0.13, 0.04)
    P = lambda x, y, z: t @ V((x, y, z)) + V((-0.1, 0, 0.02))
    out = [block(rng, P(0, -0.42 + i * 0.21, 0.6), (2.2, 0.2, 0.06), CLAD, t, chip=0.15) for i in range(5)]
    for s in (-1, 1):
        out += [pole(P(-1.08 + i * 0.36, s * 0.53, 0.6), P(-1.1 + i * 0.37, s * 0.66, 1.08), 0.028, 0.022, BEAM, seg=4, n=1) for i in range(7)] + [pole(P(-1.15, s * 0.66, 1.06), P(1.15, s * 0.66, 1.06), 0.03, 0.028, BEAM, seg=5, n=1)]
        out.append(pole(P(1.0, s * 0.34, 0.58), (2.1, s * 0.3, 0.08), 0.05, 0.035, BEAM, seg=6, n=2))
    out += wheel(rng, 0.55, BEAM, IRON, t @ rot3(math.pi / 2, 0, 0), P(-0.25, -0.74, 0.52)) + wheel(rng, 0.55, BEAM, IRON, t @ rot3(math.pi / 2, 0, 0), P(-0.25, 0.74, 0.52), gone=(1,))
    load = shaggy(rng, [(0.62, 0), (0.7, 0.16), (0.55, 0.42), (0.24, 0.6), (0.03, 0.64)], HAY, seg=24, amp=0.1, rings=12)
    for v in load.verts:
        v.x *= 1.55
    return out + put([load], P(-0.15, 0, 0.62), t) + [pole(P(0.3, -0.2, 0.9), P(0.75, -0.45, 1.75), 0.024, 0.02, BEAM, seg=5, n=1)] + stalks(rng, 46, 1.6, 0.95, (0.1, 0.3), lean=1.2)


def drystone(rng, kind):
    """Tường đá xếp khan hai ô, một kiểu sụt giữa."""
    out = []
    for row in range(5):
        x = -1.98 + rng.uniform(0, 0.12)
        while x < 1.85:
            w = min(rng.uniform(0.34, 0.66), 2.0 - x)
            m = x + w / 2
            if not (kind and row > 1 + abs(m - 0.2) * 2.2) and not (row == 4 and rng.random() < 0.15):
                k = 0.5 - row * 0.055
                out.append(block(rng, (m, rng.uniform(-0.03, 0.03), 0.12 + row * 0.225), (w * 0.98, k + rng.uniform(-0.04, 0.06), 0.225), STONE, rot3(rng.uniform(-0.04, 0.04), rng.uniform(-0.05, 0.05), rng.uniform(-0.08, 0.08)), chip=0.2, b=0.2))
            x += w
    if kind:
        out += [block(rng, (rng.uniform(-0.6, 0.9), s * rng.uniform(0.42, 0.75), 0.1), (rng.uniform(0.3, 0.46), 0.3, 0.2), STONE, rot3(rng.uniform(-0.2, 0.2), 0.1, rng.uniform(0, 3)), chip=0.2, b=0.2) for s in (-1, -1, 1)]
    return out + stalks(rng, 34, 1.95, 0.42, (0.2, 0.5), lean=0.15)


def barn(rng):
    """Chuồng cháy: khung cột cháy đen, một mái còn ván, xà gãy gác xuống nền, than còn đỏ trong thớ."""
    out = []
    H = {(-1, -1): 1.15, (1, -1): 0.75, (-1, 1): 1.75, (1, 1): 1.6, (0, 1): 1.7, (0, -1): 0.5}
    for (x, y), h in H.items():
        out.append(block(rng, (x * 1.55, y * 1.45, h / 2), (0.17, 0.17, h), CHAR, rot3(rng.uniform(-0.05, 0.05), rng.uniform(-0.05, 0.05), 0.1), chip=0.3))
    out += [pole((-1.65, 1.45, 1.72), (1.65, 1.45, 1.6), 0.08, 0.07, CHAR, seg=5, n=2), pole((-1.55, 1.45, 1.75), (-1.55, -1.45, 1.12), 0.075, 0.07, CHAR, seg=5, n=2), pole((1.5, 1.4, 1.6), (0.35, -1.5, 0.05), 0.08, 0.06, CHAR, seg=5, n=2), pole((0, 1.45, 1.68), (0.9, -0.5, 0.06), 0.06, 0.05, CHAR, seg=5, n=2)]
    for i in range(9):  # vách sau, ván cháy dở
        h = rng.uniform(0.7, 1.6)
        out.append(block(rng, (-1.38 + i * 0.35, 1.5, h / 2), (0.3, 0.05, h), CHAR if i % 3 else BEAM, rot3(0, rng.uniform(-0.05, 0.05), 0), chip=0.35))
    for i in range(6):
        h = rng.uniform(0.45, 1.15)
        out.append(block(rng, (-1.6, 1.15 - i * 0.42, h / 2), (0.05, 0.33, h), CHAR, rot3(rng.uniform(-0.05, 0.05), 0, 0), chip=0.35))
    for i in range(5):  # mái còn sót
        out.append(block(rng, (-0.95 + i * 0.02, 1.2 - i * 0.24, 1.86 - i * 0.12), (1.35 - i * 0.16, 0.24, 0.05), CHAR, rot3(0.44, rng.uniform(-0.04, 0.04), rng.uniform(-0.04, 0.04)), chip=0.3))
    out += [block(rng, (rng.uniform(-1.0, 1.2), rng.uniform(-1.1, 0.8), 0.08 + 0.03 * i), (rng.uniform(0.7, 1.3), 0.16, 0.07), CHAR, rot3(rng.uniform(-0.1, 0.1), rng.uniform(-0.12, 0.12), rng.uniform(0, 3)), chip=0.3) for i in range(9)]
    out += [tube([(0.55 + math.cos(a) * 0.3, -0.3 + math.sin(a) * 0.12, 0.42 + 0.02 * a) for a in (0.3, 1.3, 2.4, 3.4)], [0.03, 0.02], IRON, 'r', seg=4, n=6)]
    return out + [mound(rng, 1.7, 1.6, 0.16, CHAR)]


def fence(rng):
    """Rào chuồng cháy dở: hai cọc, ba thanh, một thanh rơi."""
    out = [block(rng, (x, 0, h / 2), (0.14, 0.14, h), CHAR, rot3(rng.uniform(-0.08, 0.08), rng.uniform(-0.1, 0.1), 0), chip=0.3) for x, h in ((-1.6, 1.15), (0.05, 1.0), (1.65, 1.2))]
    out += [pole((-1.8, -0.09, 0.9), (0.25, -0.09, 0.78), 0.045, 0.035, CHAR, seg=5, n=2, bow=0.04, rng=rng), pole((-1.8, -0.09, 0.48), (1.85, -0.09, 0.5), 0.045, 0.04, CHAR, seg=5, n=3, bow=0.05, rng=rng), pole((0.0, -0.09, 0.86), (1.45, -0.5, 0.05), 0.045, 0.03, CHAR, seg=5, n=2)]
    return out + stalks(rng, 20, 1.8, 0.3, (0.12, 0.3), lean=0.2)


def stones(rng):
    """Hai thớt cối: một nằm, một dựa vào, rãnh chẻ hoa."""
    def disc(turn, at):
        d = [lathe([(0.0, 0), (0.62, 0), (0.66, 0.04), (0.66, 0.2), (0.62, 0.24), (0.13, 0.24), (0.12, 0.1)], STONE, seg=24)]
        d += [block(rng, polar(TAU * i / 12, 0.38, 0.235), (0.46, 0.035, 0.03), VOID, Rz(TAU * i / 12 + 0.35), chip=0) for i in range(12)]
        return put(d, at, turn)
    return disc(rot3(0.02, 0.03, 0), (-0.1, 0.12, 0.02)) + disc(rot3(1.12, 0.1, 0.25), (0.22, -0.42, 0.52)) + stalks(rng, 20, 0.85, 0.85, (0.15, 0.36))


def sacks(rng):
    out = []
    for x, y, z, a, s in ((-0.4, 0.2, 0, 0.2, 1), (0.35, 0.25, 0, 1.2, 0.95), (0.0, -0.42, 0, 0.6, 0.9), (-0.02, 0.1, 0.52, 2.0, 0.85)):
        out += put([lathe([(0.02, 0), (0.33, 0.05), (0.38, 0.28), (0.33, 0.46), (0.2, 0.6), (0.07, 0.66), (0.1, 0.72), (0.12, 0.78), (0.01, 0.79)], SACK, seg=14, fold=0.09, folds=5)], (x, y, z), rot3(rng.uniform(-0.12, 0.12), rng.uniform(-0.12, 0.12), a), s)
    return out + [mound(rng, 0.6, 0.45, 0.12, HAY, (0.5, -0.6, 0), 14)] + stalks(rng, 14, 0.8, 0.8, (0.08, 0.2), lean=1.2)


def shock(rng):
    """Bó lúa dựng chụm đầu, buộc dây rơm."""
    out = []
    for i in range(46):
        a, r = i * 2.4, 0.42 * math.sqrt((i + 0.5) / 46)
        top = polar(a, 0.18 + r * 0.9, 1.12 + rng.uniform(-0.14, 0.14))
        out.append(tube([polar(a, r * 1.05), polar(a, r * 0.42, 0.68), top], [0.024, 0.016, 0.03], STALK, 'r', seg=3, n=3))
    return out + [shaggy(rng, [(0.42, 0), (0.24, 0.45), (0.19, 0.68), (0.3, 0.98), (0.1, 1.06)], HAY, seg=14, amp=0.06, rings=8), tube([polar(TAU * i / 10, 0.215, 0.68) for i in range(11)], [0.03, 0.03], BEAM, 'r', seg=4, n=12)]


finish({
    'mill_tower0': tower(R(14)), 'mill_sail0': sails(R(6), 2.75), 'mill_hay0': stack(R(2), 0), 'mill_hay1': stack(R(5), 1),
    'mill_scare0': scarecrow(R(3), 0), 'mill_scare1': scarecrow(R(8), 1), 'mill_cart0': cart(R(11)), 'mill_wall0': drystone(R(4), 0), 'mill_wall1': drystone(R(9), 1),
    'mill_barn0': barn(R(7)), 'mill_fence0': fence(R(12)), 'mill_stone0': stones(R(1)), 'mill_sack0': sacks(R(10)), 'mill_shock0': shock(R(13)),
    **pebbles('mill', STONE),
})
