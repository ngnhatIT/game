"""Đạo cụ Hầm Mộ và hang. Số đo khớp props.js: chỗ cháy lửa, chỗ đặt nến phải giữ đúng.

Vật treo tường (relief, niche, cage, bonepile, candelabra) có gốc ở chân tường, mặt tường là z = 0.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _kit import *

GRAVE = material('grave', (0.33, 0.315, 0.3), (0.215, 0.205, 0.205), edge=(0.58, 0.55, 0.5), wear=0.7, moss=0.3, crack=0.7, bump=0.026)
BRICK = material('cryptbrick', (0.23, 0.15, 0.115), (0.14, 0.095, 0.08), 'stone', moss=0.35, crack=0.3, bump=0.03, vary=0.75, edge=(0.42, 0.32, 0.25))
WAX = material('wax', (0.5, 0.4, 0.25), (0.38, 0.28, 0.16), 'flat', 0.45, wear=0.3, bump=0.006, vary=0.2, grime=0, glow=(0.34, 0.13, 0.025))
CLOTH = material('rag', (0.16, 0.11, 0.075), (0.08, 0.055, 0.04), 'cloth', 0.95, edge=(0.3, 0.23, 0.16), wear=0.4, bump=0.015, vary=0.3)
GRASS = material('grass', (0.19, 0.19, 0.075), (0.09, 0.1, 0.04), 'cloth', 0.9, edge=(0.34, 0.32, 0.15), wear=0.3, bump=0.004, vary=0.8, grime=0.4)
WOOD = material('torchwood', (0.17, 0.1, 0.055), (0.07, 0.04, 0.025), 'wood', 0.8, edge=(0.34, 0.22, 0.13), wear=0.4, bump=0.012)
HALF = PI / 2


def flutes(n, deep):
    return lambda a, y: 1 - deep * abs(math.sin(a * n / 2)) ** 0.6


def plinth():
    return [box((0, 0.12, 0), (1.76, 0.24, 1.76), DARK, j=0.02, b=0.06, skip='y'), box((0, 0.33, 0), (1.46, 0.2, 1.46), GRAVE, j=0.02, b=0.05, skip='y'),
            lathe([(0.74, 0.42), (0.78, 0.5), (0.72, 0.58), (0.62, 0.62), (0.67, 0.7), (0.6, 0.76)], GRAVE, seg=16, caps=(False, False))]


def pillar():
    """Cột chùm tám sống, đai giữa khắc sọ, đầu cột nở ra bốn góc."""
    out = plinth()
    out.append(lathe([(0.56, 0.74), (0.55, 1.5), (0.54, 2.0)], GRAVE, seg=32, shape=flutes(8, 0.17), caps=(False, False)))
    out.append(lathe([(0.54, 2.0), (0.53, 2.6), (0.55, 3.14)], GRAVE, seg=32, shape=flutes(8, 0.17), caps=(False, False)))
    out += [lathe([(0.55, 1.86), (0.63, 1.92), (0.63, 2.06), (0.55, 2.12)], DARK, seg=16, caps=(False, False)), lathe([(0.53, 3.04), (0.64, 3.1), (0.6, 3.18), (0.72, 3.42), (0.86, 3.6)], GRAVE, seg=16, caps=(False, False))]
    out += [box((0, 3.68, 0), (1.42, 0.16, 1.42), DARK, j=0.015, b=0.04), box((0, 3.81, 0), (1.56, 0.14, 1.56), GRAVE, j=0.03, b=0.04)]
    for i in range(4):
        a = i * HALF
        out += at(skull_piece((0, 3.36, 0.7), 0.15, tris=190, mat=GRAVE, pitch=0.35), yaw=a)
        # Lá cuộn đỡ góc đầu cột
        out += at([tube([(0, 3.12, 0.56), (0, 3.34, 0.74), (0, 3.56, 0.98), (0, 3.6, 0.86)], [0.13, 0.12, 0.09, 0.04], GRAVE, seg=6, n=6, flat=0.6)], yaw=a + PI / 4)
        out += at(skull_piece((0, 1.99, 0.63), 0.095, tris=120, mat=GRAVE), yaw=a)
    return out


def pillar_broken():
    out = plinth()
    shaft = lathe([(0.56, 0.74), (0.55, 1.3), (0.54, 1.8), (0.53, 2.2)], GRAVE, seg=32, shape=flutes(8, 0.17), caps=(False, True))
    for v in shaft.v:
        if v.y > 2:
            v.y += 0.42 * math.sin(math.atan2(v.z, v.x) + 0.6) + 0.13 * math.sin(math.atan2(v.z, v.x) * 5) - 0.1
    out += [shaft, rock((0.08, 2.18, -0.06), (0.36, 0.3, 0.34), GRAVE), lathe([(0.55, 1.36), (0.62, 1.42), (0.62, 1.54), (0.55, 1.6)], DARK, seg=16, caps=(False, False))]
    # Khúc thân gãy nằm cạnh
    out.append(lathe([(0.3, -0.3), (0.31, 0), (0.24, 0.34)], GRAVE, (0.78, 0.26, 0.62), 16, (HALF, 0, 0.7), shape=flutes(8, 0.17), caps=(True, True)))
    for i in range(7):
        a, r, s = ri(0, 6.28), ri(0.8, 1.12), ri(0.08, 0.2)
        out.append(rock((math.cos(a) * r, s * 0.5, math.sin(a) * r), s, GRAVE))
    return out


def effigy(knight=True):
    """Tượng nằm: đầu ở -X, hai tay ôm kiếm."""
    b = [ball((-0.62, 0.1, 0), (0.12, 0.11, 0.1), GRAVE), ball((-0.62, 0.03, 0), (0.2, 0.07, 0.17), GRAVE), ball((-0.3, 0.06, 0), (0.26, 0.12, 0.2), GRAVE), ball((0.05, 0.05, 0), (0.26, 0.1, 0.17), GRAVE)]
    for s in (-1, 1):
        b += [tube([(0.1, 0.05, s * 0.08), (0.4, 0.06, s * 0.09), (0.68, 0.05, s * 0.08)], [0.09, 0.08, 0.06], GRAVE), ball((0.72, 0.1, s * 0.08), (0.05, 0.1, 0.05), GRAVE), tube([(-0.42, 0.08, s * 0.2), (-0.2, 0.07, s * 0.24), (-0.08, 0.16, s * 0.06)], [0.07, 0.06, 0.05], GRAVE), ball((-0.44, 0.09, s * 0.19), (0.1, 0.09, 0.08), GRAVE)]
    return [sculpt(b, GRAVE, voxel=0.022, smooth=2, tris=750), box((0.22, 0.185, 0), (0.86, 0.035, 0.06), DARK, (0, 0, -0.05), b=0.01), box((-0.17, 0.2, 0), (0.045, 0.04, 0.26), DARK, b=0.01), ball((-0.36, 0.215, 0), 0.035, DARK, seg=6, rings=4)]


def lid():
    top = [(0.94, 0.0), (0.94, 0.1), (0.86, 0.16), (0.84, 0.24)]
    ring = lambda x, y, z: [(-x, y, -z), (x, y, -z), (x, y, z), (-x, y, z)]
    vs = [p for x, y in top for p in ring(x, y, x - 0.39)]
    f = [(i * 4 + j, i * 4 + 4 + j, i * 4 + 4 + (j + 1) % 4, i * 4 + (j + 1) % 4) for i in range(3) for j in range(4)] + [(0, 1, 2, 3), (15, 14, 13, 12)]
    return [Piece(vs, f, GRAVE)] + at(effigy(), (0, 0.24, 0)) + [box((-0.66, 0.26, 0), (0.26, 0.07, 0.36), DARK, j=0.01, b=0.02)]


def coffer():
    out = [box((0, 0.08, 0), (1.96, 0.16, 1.3), DARK, j=0.02, b=0.05, skip='y'), box((0, 0.5, 0), (1.66, 0.7, 0.9), GRAVE, skip='yY'), box((0, 0.21, 0), (1.8, 0.1, 1.04), GRAVE, j=0.01, b=0.03), box((0, 0.82, 0), (1.8, 0.09, 1.04), GRAVE, j=0.01, b=0.03)]
    for s in (-1, 1):
        for i in range(5):
            out.append(lathe([(0.06, 0.26), (0.045, 0.32), (0.045, 0.68), (0.065, 0.77)], DARK, ((i - 2) * 0.4, 0, s * 0.46), 6, caps=(False, False)))
        for i in range(4):
            x = (i - 1.5) * 0.4
            # Ô vòm có người đưa tang trùm khăn
            out.append(sculpt([ball((x, 0.62, s * 0.455), (0.045, 0.055, 0.04), GRAVE), ball((x, 0.5, s * 0.45), (0.085, 0.1, 0.05), GRAVE), ball((x, 0.36, s * 0.45), (0.1, 0.13, 0.055), GRAVE)], GRAVE, voxel=0.016, smooth=2, tris=70))
        out += at(skull_piece((0, 0.53, 0.86), 0.13, tris=170, mat=GRAVE) + [box((0, 0.53, 0.85), (0.6, 0.05, 0.05), DARK, (0, 0, k), b=0.01) for k in (0.6, -0.6)], yaw=s * HALF)
    return out


def sarc():
    return coffer() + at(lid(), (0, 0.87, 0))


def sarc_open():
    out = coffer() + at(lid(), (0.05, 0.89, 0.36), 0.13)
    out += [box((0, 0.868, -0.05), (1.5, 0.01, 0.7), VOID)]
    # Tay xương thò qua mép
    out += [tube([(-0.35, 0.84, -0.3), (-0.42, 0.95, -0.42), (-0.4, 0.86, -0.54)], [0.03, 0.024, 0.026], BONE, seg=5, n=4)] + [tube([(-0.4, 0.87, -0.54), (-0.44 + i * 0.03, 0.83, -0.58), (-0.45 + i * 0.035, 0.74, -0.57)], [0.012, 0.011, 0.006], BONE, seg=4, n=3) for i in range(4)]
    return out


def brazier():
    out = [lathe([(0.66, 0), (0.62, 0.1), (0.5, 0.15)], DARK, seg=8, caps=(False, True))]
    for i in range(3):
        a = i * 2.094 + 0.4
        q = lambda r, y: (math.cos(a) * r, y, math.sin(a) * r)
        out += [tube([q(0.5, 0.12), q(0.3, 0.36), q(0.2, 0.55), q(0.42, 0.82), q(0.66, 1.02), q(0.72, 1.22), q(0.64, 1.25)], [0.055, 0.045, 0.045, 0.045, 0.04, 0.025, 0.012], IRON, seg=6, n=12), ball(q(0.5, 0.14), (0.08, 0.05, 0.08), IRON, seg=6, rings=4)]
        out += at(skull_piece((0, 0.84, 0.6), 0.1, tris=110, mat=IRON), yaw=HALF - a - 1.047)
    out += [lathe([(0.12, 0.62), (0.36, 0.7), (0.56, 0.86), (0.64, 1.02), (0.68, 1.03), (0.68, 1.1), (0.6, 1.1), (0.56, 1.0)], IRON, seg=16, caps=(True, False)), lathe([(0.25, 0.5), (0.28, 0.54), (0.25, 0.58), (0.22, 0.54), (0.25, 0.5)], IRON, seg=12, caps=(False, False))]
    out.append(ball((0, 1.0, 0), (0.58, 0.12, 0.58), COAL, seg=12, rings=5, j=0.03))
    out += [rock((math.cos(i * 2.4) * 0.14 * math.sqrt(i), 1.1 - i * 0.006, math.sin(i * 2.4) * 0.14 * math.sqrt(i)), 0.13, COAL) for i in range(12)]
    return out


def torch():
    """Gốc ở ngọn lửa; tường cách 0,25 về phía sau."""
    out = [box((0, -0.42, -0.215), (0.2, 0.6, 0.05), IRON, j=0.006, b=0.015), lathe([(0.1, -0.02), (0.06, 0.04)], IRON, (0, -0.62, -0.2), 6, (HALF, 0, 0)), lathe([(0.1, -0.02), (0.06, 0.04)], IRON, (0, -0.22, -0.2), 6, (HALF, 0, 0))]
    out += [tube([(0, -0.62, -0.2), (0, -0.68, -0.05), (0, -0.56, 0.05), (0, -0.44, 0.03)], [0.028, 0.026, 0.024, 0.022], IRON, seg=5, n=6), lathe([(0.06, -0.44), (0.07, -0.41), (0.06, -0.38)], IRON, (0, 0, 0.025), 8, caps=(False, False))]
    out.append(tube([(0, -0.82, -0.04), (0, -0.4, 0.025), (0, -0.05, 0.06)], [0.03, 0.042, 0.055], WOOD, seg=7, n=3))
    for i in range(6):
        a = i * PI / 3
        out.append(tube([(math.cos(a) * 0.055, -0.22, 0.045 + math.sin(a) * 0.055), (math.cos(a) * 0.12, -0.08, 0.06 + math.sin(a) * 0.12), (math.cos(a) * 0.13, 0.05, 0.06 + math.sin(a) * 0.13), (math.cos(a) * 0.17, 0.15, 0.06 + math.sin(a) * 0.17)], [0.014, 0.014, 0.013, 0.004], IRON, seg=4, n=4))
    out += [lathe([(0.135, -0.03), (0.148, 0), (0.135, 0.03)], IRON, (0, 0, 0.06), 12, caps=(False, False)), ball((0, -0.02, 0.06), (0.1, 0.12, 0.1), COAL, seg=8, rings=6, j=0.02)]
    return out


def torchpost():
    out = [box((0, 0.2, -0.42), (0.66, 0.4, 0.5), DARK, j=0.015, b=0.04, skip='y')]
    y = 0.4
    while y < 2.1:
        h = ri(0.36, 0.44)
        out.append(box((ri(-0.01, 0.01), y + h / 2, -0.42), (0.48 + ri(0, 0.04), h * 0.97, 0.36), GRAVE, (0, ri(-0.03, 0.03), 0), j=0.012, b=0.03))
        y += h
    out += [box((0, y + 0.06, -0.42), (0.62, 0.12, 0.48), DARK, j=0.012, b=0.03), lathe([(0.32, y + 0.12), (0.02, y + 0.42)], GRAVE, (0, 0, -0.42), 4, turn=PI / 4, squash=0.75, caps=(False, False))]
    return out


def arch():
    """Vòm gạch ôm miệng cổng, lòng rộng 1,66: chân đá, cuốn sứt một quãng, sọ ở đỉnh."""
    rad, spring, out = 1.86, 2.25, []
    for s in (-1, 1):
        out += [box((s * rad, 0.12, 0), (0.7, 0.24, 0.84), DARK, j=0.02, b=0.05, skip='y'), box((s * rad, 0.3, 0), (0.56, 0.14, 0.68), GRAVE, j=0.015, b=0.03)]
        y = 0.38
        while y < spring - 0.05:
            h = ri(0.2, 0.25)
            for z in ((-0.13, 0.13) if rng.random() < 0.6 else (0,)):
                out.append(box((s * rad + ri(-0.015, 0.015), y + h / 2, z), (0.42 + ri(0, 0.04), h * 0.96, 0.25 if z else 0.51), BRICK, (0, ri(-0.03, 0.03), 0), j=0.012))
            y += h
        out += [box((s * rad, spring + 0.05, 0), (0.62, 0.16, 0.72), GRAVE, j=0.015, b=0.04), box((s * rad, spring - 0.08, 0), (0.52, 0.1, 0.6), DARK, j=0.01, b=0.02)]
        out += at(skull_piece((0, 1.2, 0.3), 0.13, tris=150, mat=GRAVE), (s * rad, 0, 0))
    n = 21
    for i in range(n):
        a = (i + 0.5) / n * PI
        k = ri(0.08, 0.22) if 4 < i < 8 else 0
        if i == 6:
            continue
        r = rad + 0.06 + k
        out.append(box((math.cos(a) * r, spring + 0.13 + math.sin(a) * r, 0), (0.46 + ri(0, 0.05), PI * rad / n * 0.97, 0.54), BRICK, (k * 1.5, k, a), j=0.015))
        if i % 2 and not k:
            out.append(box((math.cos(a) * (rad + 0.36), spring + 0.13 + math.sin(a) * (rad + 0.36), 0), (0.14, PI * rad / n * 2.3, 0.66), GRAVE, (0, 0, a), j=0.012, b=0.02))
    top = spring + rad + 0.24
    out += [box((0, top, 0), (0.56, 0.74, 0.72), GRAVE, j=0.02, b=0.05)] + skull_piece((0, top + 0.02, 0.38), 0.25, tris=420)
    out += [rock((ri(1.5, 2.5) * s, 0.08, ri(-0.7, 0.8)), 0.15, BRICK) for s in (-1, 1) for _ in range(3)]
    out += [box((s * ri(1.7, 2.45), 0.09, ri(0.45, 0.8)), (0.38, 0.18, 0.24), BRICK, (ri(-0.2, 0.2), ri(0, 3), ri(-0.2, 0.2)), j=0.02) for s in (-1, 1)]
    return out


def rubble(k):
    out = []
    for i in range(9 if k else 7):
        s, r, a = ri(0.07, 0.25) if i else 0.3, ri(0.1, 0.72), ri(0, 6.28)
        c = (math.cos(a) * r, s * 0.42, math.sin(a) * r)
        out.append(box(c, (s * 1.7, s * 0.9, s * 1.2), BRICK if k else GRAVE, (ri(-0.3, 0.3), a, ri(-0.3, 0.3)), j=s * 0.12, b=s * 0.12) if i % 3 == 0 else rock(c, s, GRAVE))
    return out


def bone(a, b, r=0.026):
    a, b = V(a), V(b)
    d = (b - a).normalized()
    side = d.cross(V((0, 1, 0.01))).normalized() * r * 0.9
    out = [tube([a, a.lerp(b, 0.5) + V((0, r * 0.4, 0)), b], [r * 1.2, r * 0.8, r * 1.15], BONE, seg=6, n=4)]
    for p in (a, b):
        out += [ball(p + side, r * 1.55, BONE, seg=6, rings=4), ball(p - side, r * 1.45, BONE, seg=6, rings=4)]
    return out


def bones(k):
    out = skull_piece((0.12 if k else -0.2, 0.15, 0.05), 0.17, 0.5, pitch=-0.15) if k == 0 else []
    for i in range(4 + k * 3):
        a, x, z, l = ri(0, 6.28), ri(-0.45, 0.45), ri(-0.45, 0.45), ri(0.14, 0.27)
        d = V((math.cos(a) * l, 0, math.sin(a) * l))
        out += bone(V((x, 0.04 + 0.03 * (i % 3), z)) - d, V((x, 0.04 + 0.05 * (i % 2), z)) + d)
    for i in range(3):
        out.append(rib(V((ri(-0.35, 0.35), 0.03, ri(-0.35, 0.35))), 0.15, ri(0, 6)))
    return out


def rib(c, r, yaw, flat=0.8, lift=0.0):
    pts = [(math.cos(t) * r * flat, 0.012 + lift + math.sin(t) * r * 0.75, 0) for t in (0.05, 0.7, 1.5, 2.3, 3.0)]
    return at([tube(pts, [0.008, 0.014, 0.017, 0.015, 0.012], BONE, seg=4, n=7)], c, yaw)[0]


def skeleton():
    """Nằm ngửa, đầu về -Z, một tay ôm ngực, vải mục còn dính."""
    out = skull_piece((0.02, 0.13, -0.66), 0.165, 0.5, pitch=-1.1, tris=300)
    out.append(tube([(0, 0.07, -0.5), (0.02, 0.06, -0.2), (-0.01, 0.06, 0.1), (0, 0.07, 0.36)], [0.032, 0.036, 0.036, 0.045], BONE, seg=6, n=9))
    for i in range(6):
        out.append(rib(V((0.0, 0.02, -0.38 + i * 0.085)), 0.2 - abs(i - 2) * 0.014, ri(-0.1, 0.1), 0.95))
    out += [ball((s * 0.09, 0.08, 0.42), (0.1, 0.055, 0.075), BONE, seg=8, rings=5, rot=(0, s * 0.5, s * 0.4)) for s in (-1, 1)]
    for s in (-1, 1):
        out += bone((s * 0.14, 0.06, 0.48), (s * 0.24, 0.05, 0.86), 0.032) + bone((s * 0.25, 0.05, 0.9), (s * 0.18 + 0.05, 0.05, 1.24), 0.026) + bone((s * 0.22, 0.05, -0.42), (s * 0.36, 0.04, -0.14), 0.027)
        out.append(ball((s * 0.18 + 0.06, 0.05, 1.32), (0.045, 0.04, 0.1), BONE, seg=6, rings=4))
        out.append(tube([(0.02 * s, 0.1, -0.42), (s * 0.12, 0.11, -0.44), (s * 0.22, 0.08, -0.43)], [0.014, 0.014, 0.018], BONE, seg=5, n=3))
    out += bone((0.36, 0.05, -0.12), (0.14, 0.17, -0.08), 0.022) + bone((-0.38, 0.04, -0.1), (-0.52, 0.03, 0.16), 0.022)
    out.append(sheet(6, 5, lambda u, v: ((u - 0.5) * 0.62, 0.05 + 0.1 * math.cos((u - 0.5) * 2.6) + 0.03 * math.sin(u * 14 + v * 6), 0.16 + v * 0.46 + 0.05 * math.sin(u * 17)), CLOTH, thick=0.02))
    out += [box((0.62, 0.035, 0.2), (0.05, 0.03, 0.8), IRON, (0, 0.15, 0), b=0.01), box((0.58, 0.04, -0.15), (0.26, 0.035, 0.05), IRON, (0, 0.15, 0), b=0.01)]
    return out


def skull_low():
    return skull_piece((0, 0.135, 0), 0.17, pitch=-0.12, tris=320)


def candle():
    """Cao 0,3; code kéo dài thu ngắn theo trục đứng."""
    out = [lathe([(0.1, 0), (0.085, 0.018), (0.062, 0.035), (0.052, 0.1), (0.05, 0.28), (0.044, 0.3), (0.02, 0.285)], WAX, seg=9, shape=lambda a, y: 1 + 0.12 * math.sin(a * 3) * (y < 0.05) + 0.05 * math.sin(a * 5), caps=(False, True))]
    for i in range(3):
        a = i * 2.2
        out.append(tube([(math.cos(a) * 0.05, 0.29, math.sin(a) * 0.05), (math.cos(a) * 0.057, 0.22, math.sin(a) * 0.057), (math.cos(a) * 0.055, 0.13 + i * 0.03, math.sin(a) * 0.055)], [0.009, 0.012, 0.015], WAX, seg=4, n=2))
    return out


def tuft():
    out = []
    for i in range(15):
        a, r, h = ri(0, 6.28), ri(0, 0.28), ri(0.16, 0.42)
        c, d = V((math.cos(a) * r, 0, math.sin(a) * r)), V((math.cos(a), 0, math.sin(a))) * ri(0.05, 0.22)
        w = V((-math.sin(a + 0.6), 0, math.cos(a + 0.6))) * ri(0.012, 0.024)
        vs = [c - w, c + w, c + d * 0.4 + V((0, h * 0.62, 0)) + w * 0.7, c + d * 0.4 + V((0, h * 0.62, 0)) - w * 0.7, c + d + V((0, h, 0))]
        out.append(Piece(vs, [(0, 1, 2, 3), (3, 2, 4), (3, 2, 1, 0), (4, 2, 3)], GRASS, [(0, 0, 0), (0, 0.05, 0), (0.3, 0.05, 0), (0.3, 0, 0), (0.5, 0.02, 0)]))
    return out


WICKS = ((0, 1.62, 0), (0.34, 1.44, 0), (-0.34, 1.44, 0), (0, 1.44, 0.3))  # khớp WICKS trong props.js


def candelabra():
    out = [tube([(0, 0.1, 0), (0, 0.7, 0), (0, 1.36, 0)], [0.035, 0.028, 0.026], IRON, seg=7, n=3)] + [lathe([(0.03, y - 0.05), (0.065, y), (0.03, y + 0.05)], IRON, seg=8, caps=(False, False)) for y in (0.35, 0.78, 1.16)]
    for i in range(3):
        a = i * 2.094 + HALF
        q = lambda r, y: (math.cos(a) * r, y, math.sin(a) * r)
        out.append(tube([q(0.02, 0.2), q(0.14, 0.18), q(0.26, 0.03), q(0.34, 0.05)], [0.028, 0.026, 0.024, 0.03], IRON, seg=5, n=6))
    for x, y, z in WICKS:
        h = 0.2 if x or z else 0.3
        if x or z:
            out.append(tube([(0, 1.06, 0), (x * 0.6, 0.98, z * 0.6), (x, 1.08, z), (x, y - h - 0.02, z)], [0.022, 0.02, 0.018, 0.018], IRON, seg=5, n=7))
        out += [lathe([(0.02, 0), (0.09, 0.03), (0.095, 0.05), (0.04, 0.04)], IRON, (x, y - h - 0.05, z), 9, caps=(True, True)), lathe([(0.05, 0), (0.042, h * 0.6), (0.036, h)], WAX, (x, y - h, z), 8), tube([(x + 0.045, y - h + 0.02, z), (x + 0.075, y - h - 0.05, z), (x + 0.08, y - h - 0.13, z)], [0.018, 0.014, 0.004], WAX, seg=4, n=3)]
    out.append(lathe([(0.16, 0.0), (0.12, 0.02)], WAX, (0.05, 0, 0.08), 9))
    return at(out, (0, 0, 0.45))


def frame(w, h, y0, d=0.24):
    """Khung vòm nhọn áp tường."""
    out, spring = [], h - w * 0.75
    for s in (-1, 1):
        n = 5
        for i in range(n):
            out.append(box((s * w / 2, y0 + (i + 0.5) * spring / n, d / 2), (0.2, spring / n * 0.97, d), DARK if i % 2 else GRAVE, j=0.01, b=0.02, skip='z'))
        ang = math.atan2(w * 0.75, w / 2)
        for i in range(4):
            t0, t1 = i / 4, (i + 1) / 4
            c = lambda t: V((s * w / 2 * (1 - t) ** 0.72, y0 + spring + w * 0.75 * t ** 0.8, 0))
            a, b = c(t0), c(t1)
            dlt = b - a
            m = (a + b) / 2
            out.append(box((m.x, m.y, d / 2), (dlt.length * 1.04, 0.2, d), GRAVE if i % 2 else DARK, (0, 0, math.atan2(dlt.y, dlt.x) if s < 0 else math.atan2(-dlt.y, -dlt.x)), j=0.008, skip='z'))
    out += [box((0, y0 - 0.08, d / 2 + 0.05), (w + 0.5, 0.16, d + 0.1), GRAVE, j=0.012, b=0.03, skip='z'), box((0, y0 - 0.24, d / 2), (w + 0.2, 0.16, d - 0.04), DARK, j=0.01, b=0.02, skip='z'), box((0, y0 + h + 0.03, d / 2), (0.28, 0.34, d + 0.05), GRAVE, j=0.012, b=0.03, skip='z')]
    return out


def relief():
    """Phù điêu: Tử Thần giang tay trên hàng người quỳ."""
    out = [box((0, 1.72, 0.06), (1.42, 1.95, 0.12), GRAVE, skip='z')] + frame(1.4, 2.15, 0.72)
    b = [ball((0, 2.02, 0.17), (0.17, 0.2, 0.1), GRAVE), ball((0, 1.66, 0.13), (0.24, 0.3, 0.1), GRAVE), ball((0, 1.3, 0.12), (0.2, 0.36, 0.08), GRAVE)]
    for s in (-1, 1):
        b.append(tube([(s * 0.16, 1.78, 0.14), (s * 0.4, 1.9, 0.15), (s * 0.52, 2.08, 0.16)], [0.09, 0.075, 0.05], GRAVE, seg=7, n=4))
        for i in range(4):  # nếp áo và cánh
            b.append(tube([(s * 0.2, 1.8 - i * 0.06, 0.1), (s * (0.44 - i * 0.03), 1.66 - i * 0.14, 0.12), (s * (0.56 - i * 0.06), 1.5 - i * 0.14, 0.11)], [0.04, 0.055, 0.02], GRAVE, seg=6, n=4))
        for i, x in enumerate((0.2, 0.44)):
            b += [ball((s * x, 1.06 - i * 0.03, 0.17), (0.065, 0.075, 0.07), GRAVE), ball((s * x, 0.9 - i * 0.03, 0.15), (0.1, 0.13, 0.08), GRAVE), tube([(s * x, 0.96, 0.18), (s * (x - 0.07), 1.06, 0.22)], [0.035, 0.025], GRAVE, seg=5, n=2)]
    out.append(sculpt(b, GRAVE, voxel=0.024, smooth=1, tris=1100, cut=[ball((0, 2.0, 0.27), (0.1, 0.13, 0.09), GRAVE)]))
    out += skull_piece((0, 2.02, 0.17), 0.1, tris=160, mat=GRAVE)
    out.append(tube([(0.52, 1.1, 0.18), (0.53, 1.7, 0.19), (0.5, 2.3, 0.18)], [0.018, 0.02, 0.018], GRAVE, seg=5, n=3))
    out.append(tube([(0.5, 2.28, 0.18), (0.3, 2.42, 0.18), (0.06, 2.4, 0.17)], [0.035, 0.03, 0.004], GRAVE, seg=5, n=5, flat=0.5))
    return out


def niche():
    """Hốc tường có tượng nữ tu trùm khăn, đầu cúi, bưng sọ."""
    out = [box((0, 1.6, 0.02), (1.26, 2.2, 0.05), VOID, skip='z')] + frame(1.3, 2.35, 0.56, 0.3)
    fold = lambda a, h: 1 + (0.1 * math.sin(a * 6) + 0.04 * math.sin(a * 11 + 2)) * max(0, 1 - h / 1.2)
    y = 0.58
    b = [lathe([(0.36, y), (0.33, y + 0.15), (0.24, y + 0.75), (0.25, y + 1.15), (0.27, y + 1.32), (0.12, y + 1.46)], GRAVE, (0, 0, 0.2), 36, shape=lambda a, q: fold(a, q - y), squash=0.62), ball((0, y + 1.6, 0.24), (0.15, 0.19, 0.16), GRAVE), ball((0, y + 1.42, 0.17), (0.25, 0.16, 0.14), GRAVE)]
    for s in (-1, 1):
        b += [tube([(s * 0.25, y + 1.28, 0.2), (s * 0.29, y + 0.98, 0.25), (s * 0.08, y + 0.92, 0.38)], [0.085, 0.08, 0.05], GRAVE, seg=8, n=6), tube([(s * 0.13, y + 1.72, 0.2), (s * 0.22, y + 1.4, 0.2), (s * 0.3, y + 0.7, 0.16)], [0.05, 0.07, 0.05], GRAVE, seg=6, n=5)]
    out.append(sculpt(b, GRAVE, voxel=0.024, smooth=1, tris=1000, cut=[ball((0, y + 1.56, 0.4), (0.09, 0.13, 0.1), GRAVE)]))
    return out + [ball((0, y + 1.57, 0.33), (0.075, 0.11, 0.03), GRAVE, seg=8, rings=6)] + skull_piece((0, y + 1.02, 0.42), 0.1, tris=150)


def cage():
    """Lồng sắt treo trên tay đòn, bộ xương ngồi gục bên trong."""
    x, z, y = 0.0, 0.62, 1.55
    out = [box((0, 3.05, 0.05), (0.26, 0.5, 0.1), IRON, b=0.02), box((0, 3.16, 0.4), (0.08, 0.1, 0.78), IRON, b=0.015), tube([(0, 2.86, 0.08), (0, 2.95, 0.34), (0, 3.12, 0.5)], [0.03, 0.03, 0.025], IRON, seg=5, n=4)]
    for i in range(4):
        out.append(lathe([(0.026, -0.008), (0.038, 0), (0.026, 0.008), (0.018, 0), (0.026, -0.008)], IRON, (x, 3.08 - i * 0.05, z), 6, (HALF, i % 2 * HALF, 0), caps=(False, False)))
    for q, r in ((y, 0.33), (y + 0.55, 0.36), (y + 0.98, 0.3)):
        out.append(lathe([(r - 0.02, q - 0.025), (r + 0.015, q - 0.025), (r + 0.015, q + 0.025), (r - 0.02, q + 0.025), (r - 0.02, q - 0.025)], IRON, (x, 0, z), 12, caps=(False, False)))
    for i in range(9):
        a = i * 2 * PI / 9
        out.append(tube([(x + math.cos(a) * r, q, z + math.sin(a) * r) for r, q in ((0.33, y), (0.37, y + 0.5), (0.3, y + 0.98), (0.02, y + 1.36))], [0.016] * 4, IRON, seg=4, n=6))
    out += [cyl((x, y, z), 0.32, 0.03, IRON, 12), lathe([(0.05, y + 1.3), (0.06, y + 1.36), (0.02, y + 1.44)], IRON, (x, 0, z), 7)]
    s = [tube([(0, 0.1, -0.1), (0, 0.4, -0.13), (0, 0.62, -0.04)], [0.035, 0.03, 0.025], BONE, seg=5, n=4)] + skull_piece((0.02, 0.7, 0.04), 0.125, 0.3, pitch=0.7, tris=200)
    s += [at([tube([(-0.02 * k, 0.32 + i * 0.07, -0.12), (0.13 * k, 0.32 + i * 0.07, -0.04), (0.06 * k, 0.29 + i * 0.07, 0.08)], [0.012, 0.013, 0.01], BONE, seg=4, n=4)])[0] for i in range(4) for k in (-1, 1)]
    for k in (-1, 1):
        s += bone((k * 0.07, 0.08, -0.06), (k * 0.17, 0.36, 0.12), 0.022) + bone((k * 0.17, 0.35, 0.14), (k * 0.1, 0.04, 0.2), 0.018) + bone((k * 0.15, 0.55, -0.06), (k * 0.2, 0.3, 0.02), 0.016)
    out += at(s, (x, y + 0.02, z))
    # Một tay thò qua song
    return out + bone((0.2, y + 0.32, z + 0.05), (0.42, y + 0.1, z + 0.2), 0.016) + [ball((0.44, y + 0.06, z + 0.22), (0.03, 0.05, 0.02), BONE, seg=5, rings=4)]


def bonepile():
    out = [ball((0, 0.0, 0.32), (0.86, 0.36, 0.44), BONE, seg=12, rings=6, j=0.1)]
    for i in range(12):
        a, k = ri(0, PI), ri(0.15, 0.85)
        x = math.cos(a) * 0.8 * k
        out += skull_piece((x, 0.12 + 0.34 * (1 - k * k) + ri(-0.02, 0.03), 0.24 + math.sin(a) * 0.4 * k), ri(0.13, 0.155), ri(-0.9, 0.9), tris=120, pitch=ri(-0.3, 0.3))
    for i in range(12):
        a, l = ri(0, 6.28), ri(0.14, 0.24)
        x, z = ri(-0.75, 0.75), ri(0.16, 0.66)
        y = 0.08 + 0.3 * max(0, 1 - (x / 0.8) ** 2 - ((z - 0.32) / 0.5) ** 2)
        out += bone((x - math.cos(a) * l, y + ri(0, 0.1), max(0.06, z - math.sin(a) * l)), (x + math.cos(a) * l, y + ri(0, 0.12), max(0.06, z + math.sin(a) * l)), 0.024)
    return out


add('pillar', pillar(), 1.0)
add('pillar_broken', pillar_broken(), 1.0)
add('sarc', sarc(), 1.0)
add('sarc_open', sarc_open(), 1.0)
add('brazier', brazier(), 1.1)
add('torch', torch(), 1.5)
add('torchpost', torchpost(), 1.0)
add('arch', arch(), 0.9)
for i in range(2):
    add('rubble_%d' % i, rubble(i), 1.1)
    add('bones_%d' % i, bones(i), 1.2)
add('skeleton', skeleton(), 1.2)
add('skull', skull_low(), 1.6)
add('candle', candle(), 1.4)
add('tuft', tuft(), 1.0)
add('candelabra', candelabra(), 1.2)
add('relief', relief(), 1.2, yaw=0)
add('niche', niche(), 1.2, yaw=0)
add('cage', cage(), 1.1, yaw=0)
add('bonepile', bonepile(), 1.1, yaw=0)

finish()
