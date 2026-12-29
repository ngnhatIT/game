"""Đồ nghề của ba vùng ven biển: vỏ tàu ghép ván, gò muối cát, bánh xe, dây chão, mỏ neo. Tọa độ như _ngoai.py."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _ngoai import *

polar = lambda a, r, z=0: V((math.cos(a) * r, math.sin(a) * r, z))
R = random.Random


def turned(parts, turn, at=(0, 0, 0)):
    return put(parts, at, turn)


def mound(rng, rx, ry, h, mat, c=(0, 0, 0), n=18, sharp=1.6):
    """Cát hay muối đùn quanh chân vật, mép lẩn vào đất."""
    s = rng.uniform(0, 20)

    def fn(u, v):
        a, k = u * TAU, 1 - v
        w = 1 + 0.18 * noise.noise(V((math.cos(a) * 1.3 + s, math.sin(a) * 1.3, 0)))
        return V(c) + V((math.cos(a) * rx * k * w, math.sin(a) * ry * k * w, h * (1 - k * k) ** sharp * (1 + 0.3 * noise.noise(V((math.cos(a) * k * 2, math.sin(a) * k * 2, s)))) - 0.03 * k))
    return grid(n, 6, fn, mat, 'r', closed=True)


def hull_point(L, B, D, u, v, side, inset=0.0):
    """Điểm trên vỏ tàu: u dọc thân -1..1 (mũi ở +1), v từ sống tàu 0 lên mạn 1."""
    b = (B - inset) * max(0.0, 1 - abs(u) ** (2.4 if u > 0 else 5)) ** 0.75 + 0.02
    f = v * math.pi / 2
    return V((L * (u + 0.1 * v * max(0, u) ** 3), side * b * math.sin(f) ** 0.8, D * (0.45 * abs(u) ** 5 + (1 - math.cos(f)) * (1 + 0.3 * u * u)) + inset * 0.6))


def hull(rng, L, B, D, wood, frame, strakes=7, ribs=9, gone=0.14, keep=None, n=12, r=0.05, sides=(1, -1)):
    """Vỏ tàu dựng đứng, sống tàu nằm ở z = 0: ván ghép từng dải, thủng chỗ này chỗ kia lộ sườn."""
    keep, out = keep or (lambda u, v, side: True), []
    for side in sides:
        for s in range(strakes):
            v0, v1, run = s / strakes, (s + 0.95) / strakes, []
            for i in range(n + 1):
                u = -0.98 + 1.96 * (i + 0.5) / n
                if i < n and keep(u, v0, side) and rng.random() > gone:
                    run.append(i)
                elif run:
                    a, b = -0.98 + 1.96 * run[0] / n, -0.98 + 1.96 * (run[-1] + 1) / n
                    a, b, lap = a + rng.uniform(-0.03, 0.03), b + rng.uniform(-0.03, 0.03), 0.02 * B
                    def fn(p, q):
                        w = hull_point(L, B, D, max(-1, min(1, a + (b - a) * p)), v0 + (v1 - v0) * q, side)
                        return w + V((0, side * lap * (1 - q), 0))
                    face = grid(max(2, len(run)), 1, fn, wood, 'r')
                    if side < 0:
                        face.faces = [tuple(reversed(f)) for f in face.faces]
                    out.append(face)
                    run = []
        for i in range(ribs):
            u = -0.86 + 1.72 * i / max(1, ribs - 1)
            top = rng.uniform(0.86, 1.12)
            out.append(tube([hull_point(L, B, D, u, top * k / 5, side, r * 1.1) for k in range(6)], [r * 1.2, r * 0.9], frame, 'r', seg=5, n=7))
    keel = [hull_point(L, 0.0, D, u, 0, 1) - V((0, 0, r)) for u in (-1, -0.5, 0, 0.5, 0.85, 1)]
    stem = [hull_point(L, 0.0, D, 1, v, 1) for v in (0, 0.4, 0.8, 1.15)]
    return out + [tube(keel, [r * 1.6] * 2, frame, 'r', seg=6, n=10), tube(stem, [r * 1.6, r * 1.2], frame, 'r', seg=6, n=5)]


def rope(pts, r, mat, seg=5, n=10):
    return tube(pts, [r, r], mat, 'r', seg=seg, n=n)


def coil(c, radius, r, mat, loops=3):
    n = loops * 9
    return tube([V(c) + polar(TAU * i / 9, radius * (1 - 0.05 * (i % 3)), r * 1.7 * i / 9) for i in range(n)], [r, r], mat, 'r', seg=5, n=n * 2)


def wheel(rng, r, wood, iron, turn, at, spokes=8, gone=()):
    rim = tube([polar(TAU * i / 14, r) for i in range(15)], [0.055, 0.055], wood, 'r', seg=6, n=28)
    out = [rim, lathe([(0.11, -0.1), (0.13, 0), (0.11, 0.1)], iron, seg=10)]
    out += [pole(polar(TAU * i / spokes, 0.08), polar(TAU * i / spokes, r), 0.032, 0.026, wood, seg=5, n=1) for i in range(spokes) if i not in gone]
    return put(out, at, turn)


def anchor(rng, h, iron, wood):
    """Mỏ neo đứng thẳng, vòng treo ở trên, hai mấu cong."""
    r = h * 0.035
    out = [pole((0, 0, 0), (0, 0, h), r * 1.4, r, iron, seg=8, n=2), pole((-h * 0.26, 0, h * 0.86), (h * 0.26, 0, h * 0.86), r * 1.5, r * 1.5, wood, seg=7, n=2)]
    out.append(tube([V((math.sin(a) * h * 0.36, 0, h * 0.36 - math.cos(a) * h * 0.36)) for a in (-1.35, -0.8, -0.3, 0.3, 0.8, 1.35)], [r * 0.7, r * 1.5, r * 1.7, r * 1.5, r * 0.7], iron, 'r', seg=7, n=14))
    for s in (-1, 1):
        out.append(block(rng, (s * h * 0.315, 0, h * 0.24), (h * 0.03, h * 0.12, h * 0.14), iron, rot3(0, s * -0.5, 0), chip=0.05))
    out.append(tube([V((math.cos(a) * h * 0.075, 0, h * 1.07 + math.sin(a) * h * 0.075)) for a in (0, 1.05, 2.1, 3.14, 4.2, 5.24, 6.28)], [r * 0.5, r * 0.5], iron, 'r', seg=5, n=12))
    return out


def sail(p, q, drop, mat, rng, nu=9, nv=7, belly=0.25, torn=0.5):
    """Vải buồm rách treo từ sào p tới q, phồng về phía trước mặt."""
    p, q, s = V(p), V(q), rng.uniform(0, 9)
    front = V((q - p).cross(V((0, 0, 1)))).normalized()
    return grid(nu, nv, lambda u, v: p.lerp(q, u) - V((0, 0, v * drop * (1 - torn * abs(math.sin(u * 7 + s)) ** 2 * (0.4 + 0.6 * math.sin(u * 23 + s) ** 2)))) + front * belly * math.sin(math.pi * min(1, v * 1.1)) * math.sin(math.pi * u) ** 0.5, mat, 'r')
