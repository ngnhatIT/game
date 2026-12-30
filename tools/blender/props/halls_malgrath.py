"""Hầm Mộ tầng 3 (crypt3): cung điện xương của Malgrath. Đá đen cao trơn, sườn khổng lồ trồi khỏi vách, cột là đốt sống, khe sáng tím, ngai sọ sừng.

Khác Hầm Cốt Nữ Tu (sọ người xếp hàng): ở đây xương là của một con vật to hơn cả căn phòng.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _halls import *

TITAN = material('titanbone', (0.56, 0.49, 0.37), (0.34, 0.27, 0.19), 'bone', 0.6, edge=(0.8, 0.73, 0.58), wear=0.6, crack=0.45, bump=0.016, radius=0.03, vary=0.45, grime=0.5)
NOIR = material('noir', (0.085, 0.078, 0.1), (0.045, 0.041, 0.056), rough=0.42, edge=(0.26, 0.24, 0.3), wear=0.6, moss=0.0, crack=0.4, bump=0.014)
SLIT = material('slitglow', (0.72, 0.3, 1.0), (0.42, 0.1, 0.8), 'flat', 0.4, wear=0, bump=0.002, vary=0.2, grime=0, glow=(0.85, 0.3, 1.4))
SHROUD = material('shroudred', (0.2, 0.025, 0.045), (0.09, 0.012, 0.025), 'cloth', 0.95, edge=(0.34, 0.08, 0.1), wear=0.3, bump=0.012, vary=0.2)


def rib(pts, r, seg=8, n=14, mat=None):
    """Xương sườn: dẹt, phình ở gốc, vuốt nhọn dần."""
    k = len(pts)
    return tube(pts, [r * (1.15 - 0.95 * (i / (k - 1)) ** 1.6) for i in range(k)], mat or TITAN, seg=seg, n=n, flat=0.68)


def vertebra(c, r, h, yaw=0.0, wings=True):
    """Đốt sống: thân thắt eo, hai mấu ngang, một mấu gai."""
    out = [lathe([(r * 0.94, 0), (r, h * 0.12), (r * 0.74, h * 0.5), (r, h * 0.86), (r * 0.94, h)], TITAN, (0, 0, 0), 12, caps=(True, True))]
    if wings:
        for a, l in ((0, 1.0), (PI, 1.0), (HALF, 1.25)):
            d = V((math.cos(a), 0, math.sin(a)))
            out.append(tube([d * r * 0.6 + V((0, h * 0.6, 0)), d * r * 1.15 + V((0, h * 0.72, 0)), d * r * (1.0 + 0.62 * l) + V((0, h * 0.42, 0))], [r * 0.34, r * 0.26, r * 0.12], TITAN, seg=6, n=5, flat=0.7))
    return many(out, c, yaw)


def horned(c, k, pitch=0.0, yaw=0.0, glow=True, jaw=True, horns=True):
    """Sọ thú có sừng, rộng chừng 2k; hốc mắt cháy tím."""
    b = [ball((0, 0.35, -0.1), (0.62, 0.56, 0.62), TITAN, 14, 10), ball((0, -0.02, 0.42), (0.36, 0.4, 0.42), TITAN, 12, 8), ball((0, -0.32, 0.6), (0.29, 0.26, 0.3), TITAN)]
    b += [tube([(s * 0.12, 0.42, 0.5), (s * 0.4, 0.44, 0.42), (s * 0.6, 0.2, 0.12)], [0.13, 0.15, 0.1], TITAN, seg=8, n=6) for s in (-1, 1)] + [tube([(s * 0.58, 0.12, 0.05), (s * 0.5, -0.1, 0.3), (s * 0.26, -0.2, 0.55)], [0.09, 0.1, 0.07], TITAN, seg=8, n=6) for s in (-1, 1)]
    cut = [ball((s * 0.31, 0.17, 0.6), (0.17, 0.15, 0.3), VOID, rot=R(0, 0, s * 0.35)) for s in (-1, 1)] + [ball((s * 0.09, -0.18, 0.92), (0.065, 0.13, 0.16), VOID) for s in (-1, 1)]
    out = [sculpt(b, TITAN, voxel=0.045, smooth=2, tris=900, cut=cut)]
    out += [ball((s * 0.3, 0.17, 0.42), (0.13, 0.11, 0.08), SLIT if glow else VOID, seg=8, rings=5) for s in (-1, 1)]
    out += [lathe([(0.052, 0), (0.03, 0.12), (0.006, 0.2)], TITAN, (math.sin(a) * 0.29, -0.42, 0.55 + math.cos(a) * 0.3), 5, (PI, 0, 0)) for a in (-1.3, -0.85, -0.45, 0, 0.45, 0.85, 1.3)]
    if jaw:
        out += [tube([(-0.5, -0.12, 0.0), (-0.36, -0.62, 0.35), (0, -0.78, 0.76), (0.36, -0.62, 0.35), (0.5, -0.12, 0.0)], [0.09, 0.11, 0.13, 0.11, 0.09], TITAN, seg=7, n=12)]
        out += [lathe([(0.05, 0), (0.028, 0.11), (0.006, 0.18)], TITAN, (math.sin(a) * 0.25, -0.66, 0.42 + math.cos(a) * 0.3), 5) for a in (-1.0, -0.5, 0, 0.5, 1.0)]
    if horns:
        out += [tube([(s * 0.42, 0.62, -0.1), (s * 0.95, 0.85, -0.15), (s * 1.35, 0.6, 0.0), (s * 1.38, 0.1, 0.3), (s * 1.08, -0.1, 0.55)], [0.2, 0.18, 0.14, 0.09, 0.015], TITAN, seg=8, n=14, j=0.012) for s in (-1, 1)]
    return many(out, c, rot=R(0, yaw, 0) @ R(pitch, 0, 0), k=k)


def slab_wall(h=TALL, keep=None):
    """Phiến đá đen cao hết vách, khe dọc sâu."""
    out, x = back(NOIR, h, 0.12), -1.0
    for w in (0.5, 0.72, 0.42, 0.36):
        if not keep or keep(x + w / 2):
            k = ri(0.08, 0.16)
            out.append(box((x + w / 2, h / 2, 0.12 + k / 2), (w * 0.97, h, k), NOIR, j=0.01, b=0.035, skip='zyY'))
        x += w
    return out


def lancet(x, w, y0, y1, z=0.3):
    """Khe sáng hẹp viền đá vát."""
    pts = lambda k, q: [(x - w * k, y0 - q), (x + w * k, y0 - q), (x + w * k, y1 - 0.3), (x, y1 + q), (x - w * k, y1 - 0.3)]
    out = [Piece([(a, b, z - 0.05) for a, b in pts(1, 0)], [(0, 1, 2, 3, 4)], SLIT)]
    inner, outer = pts(1.0, 0), pts(1.0, 0.14)
    outer = [(x + (a - x) * 1.0 + math.copysign(0.13, a - x) * (a != x), b) for a, b in outer]
    vs = [(a, b, z - 0.1) for a, b in inner] + [(a, b, z + 0.07) for a, b in outer]
    return out + [Piece(vs, [(i, (i + 1) % 5, (i + 1) % 5 + 5, i + 5) for i in range(5)], NOIR)]


def palace_wall(k):
    if k == 0:  # hai sườn lớn trồi khỏi chân vách, cong ngược lên
        out = slab_wall()
        for x, d in ((-0.5, 0.1), (0.5, -0.06)):
            out += [rib([(x, 3.45, 0.2), (x + d * 0.3, 2.75, 0.5), (x + d, 1.7, 0.66), (x + d * 0.7, 0.8, 0.52), (x + d * 0.2, 0.05, 0.3)][::-1], 0.17), ball((x + d * 0.2, 0.1, 0.32), (0.26, 0.2, 0.24), TITAN, 9, 6)]
        return out
    if k == 1:  # khe sáng giữa hai cột đốt sống
        out = slab_wall(keep=lambda x: abs(x) > 0.28) + [box((0, 1.7, 0.16), (0.6, TALL, 0.1), NOIR, skip='zyY')] + lancet(0, 0.13, 0.55, 2.95)
        for s in (-1, 1):
            for i in range(8):
                out += many([lathe([(0.15, 0), (0.17, 0.05), (0.115, 0.2), (0.17, 0.35), (0.15, 0.4)], TITAN, seg=9, caps=(False, False)), tube([(0, 0.25, 0.1), (0, 0.24, 0.24), (0, 0.12, 0.34)], [0.06, 0.05, 0.015], TITAN, seg=5, n=3)], (s * 0.62, 0.05 + i * 0.42, 0.3))
        return out
    out = slab_wall()  # lồng ngực ốp ngang vách
    out += [tube([(0, 0.3, 0.26), (0.02, 1.8, 0.34), (0, 3.4, 0.24)], [0.13, 0.12, 0.13], TITAN, seg=8, n=8)]
    for i in range(5):
        y, w = 0.75 + i * 0.55, 0.92 - abs(i - 1.6) * 0.08
        out += [rib([(0, y + 0.12, 0.3), (s * w * 0.55, y + 0.24, 0.52), (s * w, y - 0.02, 0.42), (s * w * 0.98, y - 0.3, 0.2)], 0.085, 6, 9) for s in (-1, 1)]
    return out


def palace_art(k):
    if k == 0:  # sọ sừng to bằng nửa vách
        return slab_wall() + horned((0, 1.75, 0.34), 0.82, 0.12) + [rib([(s * 0.8, 0, 0.3), (s * 0.9, 0.5, 0.5), (s * 0.55, 1.0, 0.45)], 0.1, 6, 8) for s in (-1, 1)]
    out = slab_wall() + [cyl((0, 1.85, 0.27), 0.95, 0.08, NOIR, 20, (HALF, 0, 0))]  # cửa hồng nan xương
    out += [lathe([(0.86, -0.05), (0.98, 0.02), (1.0, 0.12), (0.86, 0.14)], TITAN, (0, 1.85, 0.24), 24, (HALF, 0, 0), caps=(False, False)), ball((0, 1.85, 0.36), (0.17, 0.17, 0.12), TITAN, 10, 6)]
    for i in range(10):
        a = i * PI / 5 + 0.1
        p, q, m = V((math.cos(a), math.sin(a), 0)), a + PI / 10, 0.3
        out.append(tube([V((0, 1.85, 0.32)) + p * 0.14, V((0, 1.85, 0.38)) + p * 0.5, V((0, 1.85, 0.32)) + p * 0.9], [0.055, 0.035, 0.06], TITAN, seg=6, n=4))
        w = [V((math.cos(q + t) * r, 1.85 + math.sin(q + t) * r, 0.325)) for t, r in ((-0.1, 0.32), (0.1, 0.32), (0.2, 0.7), (0, 0.8), (-0.2, 0.7))]
        out.append(Piece([tuple(v) for v in w], [(4, 3, 2, 1, 0)], SLIT))
    return out + [rib([(s * 0.9, 0.05, 0.3), (s * 1.0, 0.6, 0.4), (s * 0.72, 1.15, 0.4)], 0.09, 6, 7) for s in (-1, 1)]


def palace_low():
    out = back(NOIR, 0.8) + [box((0, 0.84, 0.1), (2.0, 0.16, 0.34), NOIR, j=0.008, b=0.03, skip='z')]
    for i in range(4):
        x = -0.75 + i * 0.5
        out.append(rib([(x, 0.02, 0.22), (x + 0.03, 0.5, 0.4), (x, 0.98, 0.2)], 0.1, 6, 6))
    return out


def palace_cap(k):
    out = [box((0, -0.05, 0), (1.03, 0.2, 1.03), NOIR, j=0.01, b=0.04, skip='y')]
    if k == 1:  # mấu gai của con vật nằm trong tường
        out += [tube([(0, 0.0, 0.15), (0.03, 0.4, 0.0), (0.0, 0.72, -0.24)], [0.2, 0.13, 0.03], TITAN, seg=7, n=7, flat=0.6), ball((0, 0.06, 0.1), (0.3, 0.14, 0.3), TITAN, 9, 5)]
    if k == 2:
        out += [tube([(x, 0, z), (x * 1.1, h * 0.6, z), (x * 0.9, h, z * 1.2)], [0.08, 0.05, 0.008], NOIR, seg=5, n=4) for x, z, h in ((-0.3, 0.2, 0.4), (0.08, -0.15, 0.55), (0.32, 0.24, 0.3))]
    return out


def palace_pillar(k):
    """Cột đốt sống loe thành nan sườn ở đỉnh; bản gãy là bàn tay khổng lồ thò lên."""
    if k == 0:
        out = [lathe([(0.9, 0), (0.86, 0.16), (0.7, 0.24)], NOIR, seg=6, caps=(False, True))]
        for i in range(5):
            out += vertebra((0, 0.2 + i * 0.64, 0), 0.52 - i * 0.012, 0.6, i * 0.35 + 0.4)
        out.append(lathe([(0.45, 3.38), (0.62, 3.5), (0.4, 3.62)], TITAN, seg=12))
        for i in range(6):
            a = i * PI / 3 + 0.2
            d = V((math.cos(a), 0, math.sin(a)))
            out.append(rib([d * 0.3 + V((0, 3.2, 0)), d * 0.72 + V((0, 3.5, 0)), d * 0.95 + V((0, 4.0, 0)), d * 0.74 + V((0, 4.5, 0))], 0.13, 6, 9))
        return out
    out = [rock((math.cos(a) * 0.62, 0.1, math.sin(a) * 0.62), (0.3, 0.24, 0.26), NOIR) for a in (0.3, 1.5, 2.7, 3.9, 5.2)]
    out += [tube([(0.06, -0.1, -0.1), (0.0, 0.5, -0.06), (0, 0.95, 0)], [0.24, 0.17, 0.24], TITAN, seg=9, n=6), ball((0, 1.05, 0), (0.42, 0.24, 0.26), TITAN, 10, 7)]
    for i, (x, h, c) in enumerate(((-0.36, 0.95, 0.35), (-0.13, 1.2, 0.45), (0.13, 1.15, 0.42), (0.35, 0.9, 0.32))):
        a, b = V((x, 1.1, 0.02)), V((x * 1.35, 1.1 + h * 0.5, 0.1))
        e, f = V((x * 1.4, 1.1 + h * 0.85, 0.32)), V((x * 1.2, 1.1 + h * 0.8, 0.32 + c * 0.55))
        for p, q, r in ((a, b, 0.1), (b, e, 0.085), (e, f, 0.07)):
            out += [tube([p, p.lerp(q, 0.5), q], [r * 1.25, r * 0.8, r * 1.15], TITAN, seg=6, n=3), ball(q, r * 1.3, TITAN, 6, 4)]
        out.append(tube([f, f + V((0, -0.12, 0.1))], [0.06, 0.006], NOIR, seg=5, n=2))
    p, q, r = V((-0.36, 0.98, 0.05)), V((-0.72, 1.25, 0.3)), V((-0.62, 1.5, 0.55))
    return out + [tube([p, q], [0.12, 0.1], TITAN, seg=6, n=2), ball(q, 0.12, TITAN, 6, 4), tube([q, r], [0.1, 0.07], TITAN, seg=6, n=2)]


def palace_tomb(k):
    if k == 0:  # quan tài là lồng ngực khép trên bệ đen, hồn sáng bên trong
        out = [box((0, 0.13, 0), (1.94, 0.26, 1.1), NOIR, j=0.01, b=0.04, skip='y'), box((0, 0.33, 0), (1.6, 0.16, 0.74), NOIR, j=0.01, b=0.03), ball((0, 0.5, 0), (0.66, 0.1, 0.2), SLIT, 10, 5)]
        out += [tube([(-0.9, 0.98, 0), (0, 1.1, 0), (0.9, 0.96, 0)], [0.08, 0.09, 0.06], TITAN, seg=7, n=8)]
        for i in range(7):
            x = -0.72 + i * 0.24
            out += [rib([(x, 1.04, 0), (x, 1.02, s * 0.3), (x, 0.72, s * 0.48), (x + 0.02, 0.36, s * 0.4)], 0.068, 6, 8) for s in (-1, 1)]
        return out
    # Sọ khổng lồ nằm nghiêng, dùng làm hòm
    return [box((0, 0.1, 0), (1.94, 0.2, 1.1), NOIR, j=0.01, b=0.04, skip='y')] + horned((0.1, 0.62, -0.1), 0.72, -0.1, 0.5, horns=False) + [rib([(-0.85, 0.15, 0.3), (-0.95, 0.7, 0.35), (-0.55, 1.05, 0.1)], 0.09, 6, 8), rib([(0.85, 0.15, 0.35), (0.98, 0.55, 0.3), (0.75, 0.95, 0.1)], 0.08, 6, 8)]


def palace_claw():
    """Lò than là vuốt năm ngón đỡ lòng than; lửa ở 1,2."""
    out = [lathe([(0.55, 0), (0.5, 0.12), (0.24, 0.2)], NOIR, seg=6), tube([(0, 0.1, 0), (0.02, 0.4, 0), (0, 0.66, 0)], [0.17, 0.1, 0.17], TITAN, seg=8, n=5), lathe([(0.12, 0.72), (0.36, 0.86), (0.42, 1.02), (0.36, 1.03)], NOIR, seg=12)]
    for i in range(5):
        a = i * 2 * PI / 5 + 0.3
        d = V((math.cos(a), 0, math.sin(a)))
        out += [tube([d * 0.08 + V((0, 0.68, 0)), d * 0.44 + V((0, 0.8, 0)), d * 0.56 + V((0, 1.14, 0)), d * 0.42 + V((0, 1.42, 0))], [0.09, 0.075, 0.06, 0.01], TITAN, seg=6, n=8), ball(d * 0.5 + V((0, 0.9, 0)), 0.085, TITAN, 6, 4)]
    return out + [rock((math.cos(i * 2.4) * 0.1 * math.sqrt(i), 1.0, math.sin(i * 2.4) * 0.1 * math.sqrt(i)), 0.11, COAL) for i in range(8)]


def palace_torch():
    """Cẳng tay xương chìa khỏi vách nắm ngọn lửa; gốc ở lửa."""
    out = [box((0, -0.55, -0.2), (0.3, 0.36, 0.06), NOIR, b=0.02), tube([(0, -0.58, -0.18), (0, -0.52, 0.0), (0, -0.28, 0.07)], [0.07, 0.05, 0.075], TITAN, seg=7, n=5), ball((0, -0.24, 0.07), (0.11, 0.08, 0.09), TITAN, 7, 5)]
    for i in range(5):
        a = i * 2 * PI / 5
        d = V((math.cos(a), 0, math.sin(a)))
        c = V((0, 0, 0.07))
        out.append(tube([c + d * 0.05 + V((0, -0.24, 0)), c + d * 0.15 + V((0, -0.12, 0)), c + d * 0.15 + V((0, 0.02, 0)), c + d * 0.09 + V((0, 0.1, 0))], [0.032, 0.03, 0.022, 0.005], TITAN, seg=5, n=6))
    return out


def jaws():
    """Miệng cổng: hàm trên và nanh, lòng thoáng hơn 1,9."""
    out = []
    for s in (-1, 1):
        out += [rib([(s * 2.3, -0.1, 0.1), (s * 2.62, 1.4, 0.0), (s * 2.45, 3.0, 0.0), (s * 1.5, 4.35, 0.0), (s * 0.2, 4.75, 0.1)], 0.34, 9, 18), rib([(s * 2.6, -0.1, 0.5), (s * 2.95, 0.9, 0.5), (s * 2.75, 2.1, 0.3)], 0.17, 6, 9), box((s * 2.35, 0.14, 0.1), (0.9, 0.3, 0.95), NOIR, j=0.02, b=0.05, skip='y')]
        out += [lathe([(0.12, 0), (0.08, 0.22), (0.01, 0.46)], TITAN, (math.cos(a) * 2.05 * s, 2.45 + math.sin(a) * 2.0, 0.12), 6, (0, 0, s * (HALF + a) if s > 0 else -(HALF + a))) for a in (0.45, 0.8, 1.15)]
    return out + horned((0, 4.75, 0.25), 0.62, 0.25)


def shards():
    out = [tube([(math.cos(a) * 0.12, 0, math.sin(a) * 0.12), (math.cos(a) * 0.2, h * 0.6, math.sin(a) * 0.2), (math.cos(a) * 0.3, h, math.sin(a) * 0.3)], [0.09, 0.06, 0.006], NOIR, seg=5, n=3) for a, h in ((0.4, 0.42), (2.2, 0.3), (3.9, 0.5), (5.3, 0.24))]
    return out + [ball((0, 0.02, 0), (0.12, 0.03, 0.12), SLIT, 7, 4)]


def ribfall():
    return [rib([(-0.55, 0.06, 0.1), (-0.2, 0.12, -0.18), (0.25, 0.1, -0.16), (0.58, 0.03, 0.12)], 0.09, 6, 8), rib([(-0.3, 0.05, 0.36), (0.1, 0.1, 0.2), (0.45, 0.04, 0.4)], 0.07, 6, 6)] + many(vertebra((0, 0, 0), 0.15, 0.17), (-0.32, 0.02, -0.3), 0.7)


def throne():
    """Ngai Malgrath: bậc đá đen, ghế giữa hai bàn tay, quạt sườn dựng cao, sọ sừng trên lưng ngai, mắt cháy."""
    out = [box((0, 2.3, 0.08), (5.9, 4.6, 0.26), NOIR, skip='zy')]
    out += [box((0, 0.16, 1.05), (5.0, 0.32, 2.1), NOIR, j=0.015, b=0.05, skip='yz'), box((0, 0.46, 0.85), (3.9, 0.3, 1.6), NOIR, j=0.015, b=0.05, skip='yz'), box((0, 0.76, 0.7), (2.9, 0.3, 1.25), NOIR, j=0.012, b=0.05, skip='yz')]
    out += [box((0, 1.25, 0.72), (1.5, 0.75, 1.0), NOIR, j=0.012, b=0.05), box((0, 2.6, 0.36), (1.5, 2.4, 0.3), NOIR, (-0.05, 0, 0), j=0.012, b=0.06)]
    out += [sheet(7, 9, lambda u, v: ((u - 0.5) * (0.9 + 0.35 * v), [1.68, 1.67, 1.66, 1.3, 0.95, 0.94, 0.62, 0.62, 0.34, 0.33][min(9, int(v * 9))], 0.5 + 0.85 * v + (0.03 * math.sin(u * 15))), SHROUD, 0.015)]
    for s in (-1, 1):  # tay ngai là bàn tay xương nắm sọ
        out += [tube([(s * 0.95, 0.9, 0.3), (s * 1.0, 1.6, 0.5), (s * 0.95, 1.85, 1.15)], [0.18, 0.13, 0.15], TITAN, seg=8, n=8)]
        out += [tube([(s * 0.95 + o, 1.86, 1.15), (s * 0.95 + o * 1.7, 1.95, 1.36), (s * 0.95 + o * 1.5, 1.66, 1.5)], [0.06, 0.055, 0.012], TITAN, seg=5, n=5) for o in (-0.13, -0.04, 0.05, 0.14)]
    # Quạt sườn hai bên lưng ngai
    for i, a in enumerate((0.32, 0.62, 0.94, 1.28)):
        l = 3.6 - i * 0.42
        for s in (-1, 1):
            d = V((s * math.sin(a), math.cos(a), 0))
            o = V((s * 0.55, 1.75 - i * 0.12, 0.32))
            out.append(rib([o, o + d * l * 0.4 + V((0, 0, 0.3)), o + d * l * 0.78 + V((s * 0.12, 0.12, 0.42)), o + d * l + V((-s * 0.14, 0.4, 0.2))], 0.2 - i * 0.018, 7, 14))
    for i in range(5):
        out += vertebra((0, 3.55 + i * 0.3 - 0.9, 0.42), 0.2, 0.28, -HALF, True)
    out += horned((0, 4.45, 0.62), 1.02, 0.22)
    # Hai khe sáng cao ở vách sau, đống sọ dưới chân
    for s in (-1, 1):
        out += lancet(s * 2.5, 0.17, 0.9, 3.9, 0.3)
    for i in range(16):
        s = -1 if i % 2 else 1
        out.append(ball((s * ri(1.6, 2.6), 0.42 + ri(0, 0.12), ri(0.6, 1.9)), (0.17, 0.19, 0.2), TITAN, 8, 6))
    return out


for k in range(3):
    add('hall_crypt3_wall%d' % k, palace_wall(k), 0.9, yaw=0)
    add('hall_crypt3_cap%d' % k, palace_cap(k), 0.8)
for k in range(2):
    add('hall_crypt3_art%d' % k, palace_art(k), 1.0, yaw=0)
    add('hall_crypt3_pillar%d' % k, palace_pillar(k), 0.95)
    add('hall_crypt3_sarcophagus%d' % k, palace_tomb(k), 1.0)
add('hall_crypt3_low', palace_low(), 0.6)
add('hall_crypt3_brazier', palace_claw(), 1.0)
add('hall_crypt3_torch', palace_torch(), 1.1)
add('hall_crypt3_arch', jaws(), 0.75)
add('hall_crypt3_shards', shards(), 1.0)
add('hall_crypt3_ribfall', ribfall(), 0.9)
add('hall_crypt3_mark', throne(), 0.7, yaw=0)
done()
