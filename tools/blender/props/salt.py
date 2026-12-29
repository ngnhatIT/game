"""Đồng Muối Trắng: xác thuyền mắc cạn, xương cá voi, cột muối, gò muối cào, xe muối gãy bánh, mỏ neo, hải đăng tắt."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _bien import *

CRUST = ((0.5, 0.455, 0.45), (0.4, 0.35, 0.36))
SALT = surf('salt', CRUST[0], CRUST[1], 0.7, bump='grain', scale=9, strength=0.5, edge=(0.62, 0.58, 0.57), dirt=0.25, ao=0.75)
BAND = surf('band', (0.46, 0.37, 0.36), (0.34, 0.25, 0.26), 0.8, scale=6, strength=0.7, edge=(0.6, 0.55, 0.54), cracks=1.5, top=(*CRUST, 0.62))
GEM = surf('gem', (0.5, 0.42, 0.44), (0.34, 0.25, 0.3), 0.18, scale=3, strength=0.25, edge=(0.7, 0.65, 0.66), wear=1.0, dirt=0, ao=0.6, bevel=0.015, glow=((0.05, 0.022, 0.026), 0.35, 2))
HULL = surf('hull', (0.235, 0.18, 0.145), (0.105, 0.078, 0.065), scale=10, strength=1.0, edge=(0.42, 0.36, 0.31), top=(*CRUST, 0.72), bevel=0.012)
RIB = surf('rib', (0.15, 0.115, 0.095), (0.075, 0.056, 0.048), scale=11, strength=1.0, edge=(0.36, 0.31, 0.27), top=(*CRUST, 0.8), bevel=0.012)
IRON = surf('iron', (0.17, 0.085, 0.05), (0.08, 0.06, 0.055), 0.7, 0.45, bump='grain', scale=16, strength=0.7, edge=(0.4, 0.27, 0.19), top=(*CRUST, 0.88), bevel=0.012)
BONE = surf('bone', (0.46, 0.4, 0.34), (0.33, 0.27, 0.225), 0.75, scale=9, strength=0.6, edge=(0.6, 0.55, 0.49), top=(*CRUST, 0.9), dirt=0.6)
CLOTH = surf('cloth', (0.3, 0.255, 0.215), (0.19, 0.155, 0.135), 0.95, bump='weave', scale=26, strength=0.7, dirt=0.4)
WALL = surf('wall', (0.42, 0.375, 0.355), (0.28, 0.24, 0.235), 0.85, scale=5, strength=0.8, edge=(0.56, 0.52, 0.5), cracks=1.1)
STRIPE = surf('stripe', (0.13, 0.15, 0.19), (0.075, 0.085, 0.115), 0.85, scale=5, strength=0.8, edge=(0.38, 0.35, 0.34), cracks=1.1)
VOID = surf('void', (0.012, 0.01, 0.014), (0.006, 0.005, 0.008), 0.35, strength=0.0, dirt=0)


def hulk(rng):
    """Mũi thuyền buồm nằm nghiêng, bụng thủng lộ sườn."""
    body = hull(rng, 2.0, 0.95, 1.2, HULL, RIB, strakes=8, ribs=9, gone=0.2, keep=lambda u, v, s: u > -0.55 or (v < 0.45 and u > -0.85))
    body += [pole((0.1, 0, 0.15), (0.0, 0.1, 1.45), 0.1, 0.08, RIB, seg=8, n=2)]
    body += [block(rng, (0.2 + i * 0.32, 0, 1.02), (0.2, 1.5 - i * 0.18, 0.05), HULL, rot3(0, 0, rng.uniform(-0.1, 0.1)), chip=0.25) for i in range(4)]
    out = turned(body, Rz(0.18) @ rot3(0.72, -0.08, 0), (-0.05, 0.42, 0.12))
    out += [block(rng, (rng.uniform(-1.8, 1.2), rng.uniform(-1.6, -0.9), 0.05), (rng.uniform(0.5, 1.0), 0.17, 0.05), HULL, rot3(0.05, 0.05, rng.uniform(0, 3)), chip=0.3) for _ in range(4)]
    return out + [mound(rng, 2.0, 1.75, 0.36, SALT), mound(rng, 0.9, 0.7, 0.55, SALT, (-1.0, 0.7, 0), 12)]


def boat(rng, flip):
    body = hull(rng, 1.65, 0.62, 0.62, HULL, RIB, strakes=5, ribs=6, gone=0.16 if flip else 0.05, n=9, r=0.035)
    if flip:
        out = turned(body, Rz(0.12) @ rot3(math.pi - 0.22, 0, 0), (0, 0, 0.86))
    else:
        body += [block(rng, (x, 0, 0.44), (0.2, 1.02, 0.045), HULL, chip=0.1) for x in (-0.75, 0.1, 0.85)]
        out = turned(body, Rz(-0.1) @ rot3(-0.3, 0.05, 0), (0, 0, 0.0))
        out += [pole((-1.3, -0.72, 0.42), (0.9, 0.15, 0.62), 0.028, 0.024, RIB, seg=6, n=2), block(rng, (-1.42, -0.76, 0.41), (0.42, 0.15, 0.03), HULL, rot3(0.2, -0.05, 0.36), chip=0.1)]
    return out + [mound(rng, 1.95, 0.95, 0.24, SALT)]


def ribs(rng):
    """Dãy sườn tàu chọc lên khỏi mặt muối."""
    out = [tube([(-1.8, 0, 0.02), (0, 0.04, 0.1), (1.75, 0, 0.0)], [0.11, 0.1], RIB, 'r', seg=7, n=6)]
    for i in range(6):
        x, k = -1.5 + i * 0.6, 1 - abs(i - 2.5) * 0.12
        for s in (-1, 1):
            h = rng.uniform(1.5, 2.35) * k * (0.62 if s < 0 else 1)
            out.append(tube([(x, 0, 0), (x + 0.03, s * 0.62 * k, 0.16), (x + rng.uniform(-0.05, 0.05), s * 0.86 * k, h * 0.55), (x + rng.uniform(-0.08, 0.08), s * 0.72 * k, h)], [0.1, 0.085, 0.05], RIB, 'r', seg=6, n=7))
    out += [block(rng, (-0.3 + i * 0.5, 0.82, 0.55 + i * 0.25), (1.5, 0.05, 0.18), HULL, rot3(0.12, 0.06 * i - 0.05, 0.02), chip=0.3) for i in range(3)]
    return out + [mound(rng, 1.9, 0.95, 0.26, SALT)]


def whale(rng):
    out = [tube([(-1.75, 0.35, 0.24), (-0.6, 0.12, 0.42), (0.5, 0.1, 0.5), (1.1, 0.0, 0.42)], [0.07, 0.13, 0.13], BONE, 'r', seg=8, n=12)]
    for i in range(11):
        t = i / 10
        c = V((-1.7 + 2.7 * t, 0.34 - 0.26 * t, 0.27 + 0.25 * math.sin(t * 2.2)))
        out += [ellipsoid(c, (0.1, 0.14 + 0.05 * t, 0.13), BONE, 'r', seg=9, rings=6), pole(c, c + V((-0.05, 0, 0.3 + 0.14 * math.sin(t * 3))), 0.05, 0.02, BONE, seg=5, n=1)]
    for i in range(8):  # xương sườn khum như mái vòm
        x, k = -0.95 + i * 0.27, 0.72 + 0.28 * math.sin((i + 0.6) / 8 * math.pi)
        for s in (-1, 1):
            if s < 0 and i in (2, 5):
                continue
            out.append(tube([(x, 0.15, 0.45), (x - 0.06, 0.15 + s * 0.72 * k, 1.3 * k + 0.45), (x - 0.12, 0.15 + s * 1.2 * k, 1.15 * k), (x - 0.2, 0.15 + s * 1.12 * k, 0.1)], [0.07, 0.075, 0.06, 0.03], BONE, 'r', seg=6, n=10))
    head = [ellipsoid((1.45, -0.05, 0.38), (0.5, 0.42, 0.34), BONE, 'r'), tube([(1.4, 0.2, 0.42), (1.9, 0.22, 0.3), (2.1, 0.0, 0.12)], [0.2, 0.14, 0.06], BONE, 'r', seg=9, n=6), tube([(1.4, -0.3, 0.42), (1.9, -0.28, 0.3), (2.1, -0.06, 0.12)], [0.2, 0.14, 0.06], BONE, 'r', seg=9, n=6)]
    hole = [ellipsoid((1.42, s * 0.42 - 0.05, 0.42), (0.17, 0.16, 0.14), BONE, 'r') for s in (-1, 1)]
    out.append(blob(head, BONE, 'r', voxel=0.04, smooth=3, tris=620, cut=hole))
    out.append(tube([(1.0, -0.95, 0.06), (1.6, -1.2, 0.12), (2.05, -0.95, 0.06)], [0.1, 0.1, 0.05], BONE, 'r', seg=7, n=8))
    return out + [mound(rng, 2.05, 1.5, 0.24, SALT)]


def gems(rng, n, high):
    """Muối mỏ kết khối: lập phương mọc lấn vào nhau."""
    out = []
    for i in range(n):
        a, k = i * 2.4 + rng.uniform(-0.3, 0.3), math.sqrt(i / max(1, n - 1))
        s = high * (0.62 - 0.4 * k) * rng.uniform(0.8, 1.1)
        t = rot3(rng.uniform(-0.45, 0.45), rng.uniform(-0.45, 0.45), rng.uniform(0, 1.5))
        out.append(block(rng, polar(a, 0.62 * k, s * 0.42 + (high * 0.36 if i < 2 else 0) * (1 - 0.6 * i)), (s, s, s * rng.uniform(0.95, 1.35)), GEM, t, chip=0.06, b=0.05))
    return out + [mound(rng, 1.05, 1.0, 0.24, SALT)]


def pillar(rng, h, lean):
    """Cột muối gió gọt: chân thắt, đầu phình, vân từng lớp hồng trắng."""
    off = rng.uniform(0, 30)
    prof = [(0.62, 0), (0.5, 0.12), (0.34, 0.3), (0.3, 0.44), (0.42, 0.6), (0.52, 0.74), (0.46, 0.88), (0.24, 0.98), (0.01, 1.0)]

    def shape(lo, hi, mat):
        def fn(u, v):
            t = lo + (hi - lo) * v
            k = min(len(prof) - 2, max(j for j in range(len(prof) - 1) if prof[j][1] <= t + 1e-6))
            f = (t - prof[k][1]) / (prof[k + 1][1] - prof[k][1])
            r, a = prof[k][0] + (prof[k + 1][0] - prof[k][0]) * f, u * TAU
            d = V((math.cos(a), math.sin(a), t * h))
            r *= 1 + 0.3 * fbm(d + V((off, 0, 0)), 0.9) + 0.06 * math.sin(t * 60 + 2 * fbm(d, 1.5))
            return V((math.cos(a) * r + lean[0] * t * t, math.sin(a) * r + lean[1] * t * t, t * h))
        return grid(20, max(2, round((hi - lo) * 22)), fn, mat, 'r', closed=True)
    cuts = [0, 0.16, 0.34, 0.5, 0.66, 0.8, 1.0]
    out = [shape(a, b, BAND if i % 2 else SALT) for i, (a, b) in enumerate(zip(cuts, cuts[1:]))]
    return out + [rock(rng, polar(a, 0.8, 0.02), (0.22, 0.2, 0.16), SALT, tris=60, planes=8) for a in (0.4, 2.2, 4.0)] + [mound(rng, 1.0, 0.95, 0.2, SALT)]


def heaps(rng):
    """Muối cào thành ụ nhọn, cào gỗ cắm nghiêng, thúng đan."""
    out = [mound(rng, r, r, h, SALT, c, 20, 0.95) for r, h, c in ((0.72, 1.12, (-0.3, 0.28, 0)), (0.5, 0.7, (0.5, -0.3, 0)))]
    out += [pole((0.15, 0.7, 0.3), (0.55, 0.2, 1.75), 0.03, 0.026, RIB, seg=6, n=2, bow=0.03, rng=rng), block(rng, (0.56, 0.18, 1.78), (0.5, 0.05, 0.09), HULL, rot3(0, 0.25, 0.3), chip=0.1)]
    out += [lathe([(0.2, 0), (0.27, 0.12), (0.3, 0.28)], CLOTH, seg=14, c=(-0.55, -0.62, 0)), lathe([(0.29, 0.22), (0.16, 0.3), (0.01, 0.34)], SALT, seg=12, c=(-0.55, -0.62, 0))]
    return out


def cart(rng):
    """Xe chở muối sụm một bánh, bao còn trên thùng."""
    t = rot3(0.17, 0.04, 0.05)
    P = lambda x, y, z: t @ V((x, y, z)) + V((-0.1, 0, 0.02))
    out = [block(rng, P(0, -0.42 + i * 0.21, 0.62), (2.3, 0.2, 0.06), HULL, t, chip=0.15) for i in range(5)]
    out += [block(rng, P(0, s * 0.53, 0.82), (2.3, 0.05, 0.2), HULL, t, chip=0.2) for s in (-1, 1)] + [block(rng, P(s * 1.12, 0, 0.82), (0.05, 1.05, 0.22), HULL, t, chip=0.2) for s in (-1, 1)]
    out += [pole(P(1.1, s * 0.3, 0.6), P(1.95, s * 0.24, 0.22), 0.05, 0.04, RIB, seg=6, n=2) for s in (-1, 1)] + [pole(P(-0.2, -0.75, 0.52), P(-0.2, 0.75, 0.52), 0.05, 0.05, IRON, seg=6, n=1)]
    out += wheel(rng, 0.5, RIB, IRON, t @ rot3(math.pi / 2, 0, 0), P(-0.2, 0.72, 0.5)) + wheel(rng, 0.5, RIB, IRON, rot3(0.25, 0.05, 0.6), (0.35, -0.86, 0.12), gone=(2, 5))
    for x, y, a in ((-0.7, 0.1, 0.2), (-0.1, -0.12, 1.2), (0.5, 0.14, 0.5), (-0.35, 0.05, 0.9)):
        z = 0.84 if a != 0.9 else 1.08
        out.append(ellipsoid(P(x, y, z), (0.36, 0.23, 0.17), CLOTH, 'r', seg=11, rings=7, rot=t @ rot3(0.05, 0.08, a)))
    return out + [mound(rng, 1.9, 0.98, 0.2, SALT), mound(rng, 0.42, 0.4, 0.34, SALT, (1.15, -0.5, 0), 10)]


def moored(rng):
    t = rot3(0.32, 0.38, 0.5)
    out = turned(anchor(rng, 2.1, IRON, RIB), t @ rot3(0, 0, 0), (-0.25, 0.1, -0.1))
    top = t @ V((0, 0, 2.2)) + V((-0.25, 0.1, -0.1))
    links = [top.lerp(V((0.75, -0.7, 0.05)), k / 9) - V((0, 0, 0.5 * math.sin(k / 9 * math.pi))) for k in range(10)]
    for i, (a, b) in enumerate(zip(links, links[1:])):
        out.append(tube([a, a.lerp(b, 0.5) + V((0.05 if i % 2 else 0, 0 if i % 2 else 0.05, 0)), b], [0.035, 0.03, 0.035], IRON, 'r', seg=5, n=3))
    return out + [mound(rng, 1.05, 1.0, 0.3, SALT)]


def brazier(rng):
    """Rọ sắt đốt gỗ trôi, chân là ba mẩu sườn tàu."""
    out = [tube([polar(a, 0.62), polar(a, 0.34, 0.5), polar(a, 0.36, 0.98)], [0.07, 0.05], RIB, 'r', seg=6, n=5) for a in (0.5, 2.6, 4.7)]
    out += [lathe([(0.2, 0.56), (0.36, 0.66), (0.4, 0.9)], IRON, seg=12), lathe([(0.4, 0.86), (0.43, 0.9), (0.4, 0.94)], IRON, seg=12)]
    out += [pole(polar(a, 0.3, 0.72), polar(a + 2.6, 0.24, 1.12), 0.05, 0.035, HULL, seg=5, n=1) for a in (0.2, 1.7, 3.3, 4.9)]
    return out + [mound(rng, 0.8, 0.8, 0.14, SALT)]


def tower(rng):
    """Hải đăng, dựng nửa cỡ: thân thuôn sọc phai, buồng đèn vỡ kính, nhà người giữ đèn tựa bên."""
    out = [rock(rng, polar(a, r, z), s, BAND, tris=190, planes=13) for a, r, z, s in ((0.3, 1.0, 0.1, (0.75, 0.6, 0.4)), (1.7, 1.05, 0.12, (0.7, 0.65, 0.42)), (3.1, 1.1, 0.1, (0.8, 0.6, 0.38)), (4.4, 1.05, 0.08, (0.65, 0.6, 0.34)), (5.4, 1.15, 0.05, (0.6, 0.6, 0.3)))]
    rad = lambda z: 0.86 - 0.075 * z - 0.09 * math.sin(min(1, z / 4.1) * math.pi)
    cuts = [0.1, 0.95, 1.75, 2.5, 3.25, 4.0]
    for i, (a, b) in enumerate(zip(cuts, cuts[1:])):
        n = 7
        out.append(lathe([(rad(a + (b - a) * k / n) * (1 + (0.012 if k % 2 else 0)), a + (b - a) * k / n) for k in range(n + 1)], STRIPE if i % 2 else WALL, seg=26))
    out += [lathe([(0.62, 3.95), (0.86, 4.08), (0.9, 4.16), (0.86, 4.2), (0.3, 4.2)], WALL, seg=22)]
    for i in range(14):  # lan can
        a = TAU * i / 14
        out.append(pole(polar(a, 0.82, 4.18), polar(a, 0.84, 4.5), 0.02, 0.018, IRON, seg=4, n=1))
        if i not in (5, 6):
            out.append(pole(polar(a, 0.84, 4.49), polar(a + TAU / 14, 0.84, 4.49), 0.02, 0.02, IRON, seg=4, n=1))
    out.append(lathe([(0.48, 4.18), (0.48, 4.42), (0.44, 4.44)], STRIPE, seg=10))
    for i in range(10):
        a = TAU * i / 10
        out.append(pole(polar(a, 0.45, 4.42), polar(a, 0.45, 5.0), 0.024, 0.024, IRON, seg=4, n=1))
    out += [lathe([(0.12, 4.4), (0.16, 4.55), (0.2, 4.72), (0.16, 4.88), (0.1, 5.0)], VOID, seg=12), lathe([(0.54, 5.0), (0.56, 5.05), (0.36, 5.3), (0.1, 5.46), (0.05, 5.5), (0.09, 5.58), (0.04, 5.68), (0.012, 5.95)], STRIPE, seg=14)]
    face = lambda a, z, w, h, m, d=0.05: block(rng, polar(a, rad(z) + d * 0.3, z), (d, w, h), m, Rz(a), chip=0.05)
    cam = -math.pi / 2 + 0.1  # mặt quay về camera
    for z, a in ((1.55, cam + 0.5), (2.35, cam - 0.25), (3.1, cam + 0.35)):
        out += [face(a, z, 0.26, 0.42, WALL, 0.09), face(a, z, 0.16, 0.3, VOID, 0.13)]
    out += [face(cam, 0.62, 0.52, 0.95, WALL, 0.14), face(cam, 0.58, 0.36, 0.8, HULL, 0.2), block(rng, (0.1, -1.05, 0.1), (0.7, 0.5, 0.18), WALL, chip=0.1), block(rng, (0.12, -1.35, 0.03), (0.8, 0.4, 0.12), WALL, chip=0.1)]
    # Nhà nhỏ dựa vào thân, mái ván võng.
    out += [block(rng, (1.25, 0.1, 0.42), (0.95, 0.85, 0.8), WALL, chip=0.04), block(rng, (1.3, -0.33, 0.38), (0.26, 0.06, 0.52), HULL, chip=0.05), block(rng, (1.62, -0.33, 0.52), (0.18, 0.06, 0.18), VOID, chip=0)]
    for s in (-1, 1):
        out += [block(rng, (0.82 + i * 0.17, 0.1 + s * 0.26, 0.97 + 0.012 * math.sin(i)), (0.165, 0.66, 0.035), HULL, rot3(s * -0.62, 0, 0), chip=0.12) for i in range(6)]
    out += [Part([(1.72, -0.32, 0.8), (1.72, 0.52, 0.8), (1.72, 0.1, 1.12)], [(0, 1, 2)], WALL, 'r')]
    return out + [mound(rng, 2.0, 1.8, 0.16, SALT)]


finish({
    'salt_hulk0': hulk(R(4)), 'salt_boat0': boat(R(2), 0), 'salt_boat1': boat(R(9), 1), 'salt_ribs0': ribs(R(6)), 'salt_whale0': whale(R(3)),
    'salt_gem0': gems(R(5), 9, 1.25), 'salt_gem1': gems(R(8), 7, 0.95), 'salt_pillar0': pillar(R(1), 2.2, (0.2, -0.05)), 'salt_pillar1': pillar(R(7), 1.8, (-0.14, 0.1)),
    'salt_heap0': heaps(R(10)), 'salt_cart0': cart(R(11)), 'salt_anchor0': moored(R(12)), 'salt_fire0': brazier(R(13)), 'salt_tower0': tower(R(14)),
    **pebbles('salt', SALT),
})
