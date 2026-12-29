"""Hầm phụ ngập nước: Nhà Thờ Chìm (sunken), Xác Tàu Hi Vọng (wreck), Bến Đò Vong (ferry)."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _halls import *

# ---------- Nhà Thờ Chìm ----------
NAVE = material('nave', (0.25, 0.29, 0.24), (0.15, 0.19, 0.16), edge=(0.5, 0.54, 0.44), wear=0.6, moss=0.3, crack=0.6, bump=0.026)
SLIME = material('slime', (0.13, 0.18, 0.13), (0.07, 0.11, 0.085), edge=(0.3, 0.36, 0.26), wear=0.5, moss=0.42, crack=0.4, bump=0.03)
ROOT = material('root', (0.17, 0.125, 0.085), (0.08, 0.06, 0.045), 'log', 0.88, edge=(0.36, 0.29, 0.2), wear=0.5, bump=0.02, moss=0.45)
PEW = material('pew', (0.16, 0.12, 0.08), (0.07, 0.055, 0.04), 'wood', 0.7, edge=(0.34, 0.27, 0.18), wear=0.5, bump=0.014, moss=0.35)
GLASS = material('teal', (0.05, 0.5, 0.36), (0.5, 0.4, 0.1), 'glass', 0.3, scale=1.0, grime=0, wear=0)
WAX = material('wax', (0.55, 0.46, 0.3), (0.4, 0.31, 0.18), 'flat', 0.45, wear=0.3, bump=0.006, vary=0.2, grime=0, glow=(0.4, 0.18, 0.04))
LEAF = material('lily', (0.1, 0.2, 0.08), (0.055, 0.12, 0.05), 'cloth', 0.6, edge=(0.25, 0.34, 0.14), wear=0.4, bump=0.006, vary=0.6, grime=0)
PETAL = material('petal', (0.75, 0.72, 0.6), (0.6, 0.55, 0.45), 'flat', 0.6, wear=0, bump=0.003, grime=0, glow=(0.1, 0.12, 0.08))


def nave_wall(k):
    out = back(SLIME) + [box((0, 0.24, 0.24), (2.0, 0.48, 0.22), SLIME, j=0.015, b=0.05, skip='z'), box((0, 3.2, 0.2), (2.0, 0.14, 0.18), NAVE, j=0.01, b=0.03, skip='z')]
    # Cột chùm mảnh ở mép mảnh, vòm mù ở giữa
    for dx, r in ((-1.0, 0.13), (-0.84, 0.07)):
        out.append(tube([(dx, 0.45, 0.24), (dx, 1.8, 0.24), (dx, 3.15, 0.24)], [r, r * 0.92, r], NAVE, seg=8, n=3))
    out += [box((-0.95, 2.35, 0.26), (0.46, 0.14, 0.3), NAVE, j=0.01, b=0.03, skip='z')]
    out += [arch_line(0.62, 0.5, 1.9, 2.95, 0.2, 0.09, NAVE), arch_line(0.42, 0.5, 1.75, 2.6, 0.17, 0.05, SLIME)]
    out += courses(NAVE, h=3.1, row=0.4, z=0.12, w=(0.35, 0.6), deep=(0.04, 0.08), keep=lambda x, y: abs(x) > 0.66 or y > 2.9)
    if k == 1:  # rễ xuyên tường
        out += [root([(0.35, 3.4, 0.2), (0.15, 2.4, 0.34), (0.45, 1.3, 0.3), (0.2, 0.0, 0.45)], 0.15, ROOT), root([(0.2, 2.5, 0.32), (-0.25, 1.8, 0.3), (-0.45, 0.9, 0.36), (-0.6, 0, 0.55)], 0.09, ROOT), root([(0.35, 1.5, 0.3), (0.7, 1.1, 0.3), (0.8, 0.5, 0.36), (1.0, 0, 0.5)], 0.075, ROOT)]
    return out


def nave_window():
    """Cửa kính ghép còn hắt sáng dưới nước."""
    out = back(SLIME) + [box((0, 0.35, 0.26), (2.0, 0.7, 0.26), SLIME, j=0.015, b=0.05, skip='z'), box((0, 0.76, 0.3), (1.6, 0.12, 0.36), NAVE, j=0.01, b=0.03, skip='z')]
    out += [plate(0.62, 0.8, 1.9, 3.0, 0.19, GLASS), arch_line(0.7, 0.8, 1.9, 3.12, 0.24, 0.12, NAVE, seg=8)]
    out += [tube([(0, 0.8, 0.22), (0, 1.5, 0.22), (0, 2.3, 0.22)], [0.035] * 3, NAVE, seg=5, n=3), arch_line(0.3, 0.8, 1.7, 2.25, 0.215, 0.028, NAVE, seg=5)]
    out[-1].move(lambda v: V((v.x - 0.31, v.y, v.z)))
    out += many([out[-1]], (0.62, 0, 0)) + [lathe([(0.2, -0.03), (0.24, 0), (0.2, 0.03), (0.16, 0), (0.2, -0.03)], NAVE, (0, 2.55, 0.22), 12, (HALF, 0, 0), caps=(False, False))]
    out += courses(NAVE, h=3.4, row=0.4, z=0.12, w=(0.3, 0.5), deep=(0.05, 0.09), keep=lambda x, y: abs(x) > 0.78 and y > 0.7)
    return out


def nave_saint():
    """Tượng nữ tu chìm nửa trong hốc, trên đầu còn nến."""
    out = back(SLIME) + [plate(0.6, 0.5, 1.9, 2.95, 0.17, VOID), arch_line(0.68, 0.4, 1.9, 3.05, 0.24, 0.12, NAVE, seg=8), box((0, 0.3, 0.34), (1.5, 0.6, 0.42), NAVE, j=0.015, b=0.05, skip='z')]
    fold = lambda a, h: 1 + (0.1 * math.sin(a * 6) + 0.04 * math.sin(a * 11 + 2)) * max(0, 1 - h / 1.2)
    y = 0.6
    b = [lathe([(0.36, y), (0.33, y + 0.15), (0.24, y + 0.75), (0.25, y + 1.15), (0.27, y + 1.32), (0.12, y + 1.46)], NAVE, (0, 0, 0.36), 30, shape=lambda a, q: fold(a, q - y), squash=0.6, caps=(True, True)), ball((0, y + 1.58, 0.4), (0.15, 0.19, 0.16), NAVE), ball((0, y + 1.42, 0.34), (0.25, 0.16, 0.14), NAVE)]
    for s in (-1, 1):
        b += [tube([(s * 0.25, y + 1.28, 0.36), (s * 0.29, y + 0.98, 0.42), (s * 0.03, y + 1.12, 0.56)], [0.085, 0.08, 0.05], NAVE, seg=8, n=6), tube([(s * 0.13, y + 1.72, 0.36), (s * 0.22, y + 1.4, 0.36), (s * 0.3, y + 0.7, 0.32)], [0.05, 0.07, 0.05], NAVE, seg=6, n=5)]
    out.append(sculpt(b, NAVE, voxel=0.028, smooth=1, tris=800, cut=[ball((0, y + 1.54, 0.56), (0.09, 0.13, 0.1), NAVE)]))
    for x, h in ((-0.55, 0.22), (-0.4, 0.14), (0.42, 0.26), (0.58, 0.16)):
        out.append(lathe([(0.075, 0), (0.05, 0.03), (0.045, h)], WAX, (x, 0.6, 0.44), 7))
    out += courses(NAVE, h=3.4, row=0.4, z=0.12, w=(0.3, 0.5), deep=(0.05, 0.09), keep=lambda x, y: abs(x) > 0.78 and y > 0.6)
    return out + [root([(0.75, 3.4, 0.2), (0.62, 2.5, 0.4), (0.3, 1.8, 0.56), (0.42, 0.7, 0.6)], 0.075, ROOT)]


def nave_low():
    return back(SLIME, 1.0) + courses(NAVE, h=1.0, row=0.36, w=(0.45, 0.8))


def nave_cap(k):
    out = [box((0, 0, 0), (1.04, 0.26, 1.04), NAVE, j=0.02, b=0.05, skip='y')]
    if k == 1:
        out += [root([(-0.55, 0.12, 0.1), (-0.15, 0.2, -0.12), (0.2, 0.16, 0.15), (0.56, 0.1, 0.05)], 0.08, ROOT, seg=5, n=7), root([(0, 0.15, -0.55), (0.1, 0.17, -0.1), (-0.1, 0.15, 0.2), (0.05, 0.1, 0.56)], 0.055, ROOT, seg=5, n=7)]
    if k == 2:
        out = [box((-0.27, -0.01, 0), (0.5, 0.26, 1.04), NAVE, j=0.025, b=0.05, skip='y'), box((0.27, -0.05, 0.02), (0.5, 0.24, 1.02), SLIME, (0, 0.03, 0.03), j=0.025, b=0.05, skip='y'), rock((0.25, 0.12, 0.2), 0.13, NAVE)]
    return out


def nave_pillar(k):
    """Cột chùm nhà thờ, chân ngập rêu; bản hai bị rễ siết gãy ngang."""
    out = [lathe([(0.86, 0), (0.86, 0.22), (0.78, 0.3), (0.72, 0.46), (0.6, 0.54)], SLIME, seg=8, turn=PI / 8, caps=(False, False))]
    h = 3.3 if k == 0 else 1.9
    out.append(lathe([(0.4, 0.5), (0.39, h)], NAVE, seg=12, caps=(False, True)))
    for i in range(8):
        a, t = i * PI / 4, h if k == 0 else h + 0.35 * math.sin(i * 1.7)
        out.append(tube([(math.cos(a) * 0.42, 0.5, math.sin(a) * 0.42), (math.cos(a) * 0.41, t / 2, math.sin(a) * 0.41), (math.cos(a) * 0.42, t, math.sin(a) * 0.42)], [0.13, 0.12, 0.13], NAVE, seg=7, n=3))
    if k == 0:
        out += [lathe([(0.56, 1.7), (0.62, 1.75), (0.56, 1.82)], NAVE, seg=16, caps=(False, False)), lathe([(0.55, 3.2), (0.66, 3.28), (0.62, 3.36), (0.8, 3.62), (0.84, 3.66), (0.84, 3.74)], NAVE, seg=8, turn=PI / 8)] + [box((math.cos(a) * q, 3.8 + 0.1 * (i % 3), math.sin(a) * q), (0.5, 0.26, 0.44), NAVE, (0.08 * (i % 2), a, 0.1), j=0.05, b=0.05) for i, (a, q) in enumerate(((0.3, 0.42), (1.7, 0.45), (3.0, 0.4), (4.2, 0.46), (5.3, 0.4)))] + [ball((0, 3.74, 0), (0.6, 0.1, 0.6), SLIME, seg=10, rings=5, j=0.05), root([(0.5, 3.8, 0.4), (0.75, 2.4, 0.15), (0.3, 1.3, 0.62), (0.75, 0, 0.55)], 0.1, ROOT)]
        for i in range(8):
            a = i * PI / 4 + PI / 8
            out.append(tube([(math.cos(a) * 0.58, 3.26, math.sin(a) * 0.58), (math.cos(a) * 0.72, 3.46, math.sin(a) * 0.72), (math.cos(a) * 0.86, 3.6, math.sin(a) * 0.86), (math.cos(a) * 0.74, 3.62, math.sin(a) * 0.74)], [0.07, 0.07, 0.05, 0.02], NAVE, seg=5, n=5))
    else:
        for i in range(5):
            a = i * 1.257 + 0.4
            q = lambda r, y, da=0: (math.cos(a + da) * r, y, math.sin(a + da) * r)
            out.append(root([q(0.3, 2.3), q(0.62, 1.5, 0.4), q(0.6, 0.7, 0.9), q(0.98, 0.0, 1.0)], 0.13, ROOT))
        out.append(sculpt([ball((0, 2.1, 0), (0.42, 0.3, 0.42), ROOT), ball((0.2, 2.3, 0.1), (0.24, 0.22, 0.24), ROOT)], ROOT, voxel=0.05, tris=160))
    return out


def pews(k):
    """Hai hàng ghế dài; một người vẫn ngồi."""
    out = []
    for z, tilt in ((-0.42, 0), (0.45, 0 if k == 0 else 0.22)):
        g = [box((0, 0.44, 0.05), (1.8, 0.07, 0.42), PEW, j=0.01, b=0.015), box((0, 0.76, -0.2), (1.8, 0.62, 0.06), PEW, (-0.12, 0, 0), j=0.01, b=0.015), box((0, 1.1, -0.24), (1.84, 0.08, 0.12), PEW, j=0.01, b=0.02)]
        for s in (-1, 1):
            g += [box((s * 0.88, 0.5, 0), (0.08, 1.0, 0.56), PEW, j=0.01, b=0.02), ball((s * 0.88, 1.08, -0.2), (0.075, 0.11, 0.1), PEW, seg=8, rings=5)]
        out += at(g, (0, 0, z), rot=R(0, tilt, tilt * 0.6))
    if k == 0:  # người cúi đầu, khăn trùm mục
        x, z = 0.35, -0.36
        b = [lathe([(0.3, 0.45), (0.24, 0.7), (0.22, 1.0), (0.12, 1.12)], ROOT, (x, 0, z), 16, squash=0.8, caps=(True, True)), ball((x, 1.24, z + 0.1), (0.14, 0.17, 0.15), ROOT), ball((x, 0.5, z + 0.26), (0.26, 0.12, 0.24), ROOT)]
        out += [sculpt(b, SLIME, voxel=0.035, tris=380)] + skull_piece((x, 1.2, z + 0.18), 0.1, 0.1, pitch=0.5, tris=110)
    return out


def font(k=0):
    """Chậu rửa tội cắm đầy nến, lửa ở tâm cao 1,42."""
    out = [lathe([(0.5, 0), (0.5, 0.14), (0.4, 0.2), (0.24, 0.32), (0.2, 0.7), (0.3, 0.82), (0.56, 0.94), (0.6, 1.02), (0.6, 1.1), (0.5, 1.1), (0.46, 1.04)], NAVE, seg=8, turn=PI / 8, caps=(False, True))]
    for i in range(11):
        a, r = i * 2.4, 0.13 * math.sqrt(i)
        h = 0.4 - r * 0.45 + ri(-0.04, 0.04)
        out.append(lathe([(0.075, 0), (0.055, 0.04), (0.05, h * 0.6), (0.042, h)], WAX, (math.cos(a) * r, 1.02, math.sin(a) * r), 7))
    out += [tube([(math.cos(a) * 0.56, 1.06, math.sin(a) * 0.56), (math.cos(a) * 0.62, 0.9, math.sin(a) * 0.62), (math.cos(a) * 0.58, 0.72 - i * 0.05, math.sin(a) * 0.58)], [0.05, 0.045, 0.012], WAX, seg=5, n=4) for i, a in enumerate((0.3, 1.1, 2.6, 4.0, 5.2))]
    return out


def sconce():
    """Giá nến tường: chân đỡ đá hình bàn tay, gốc ở ngọn lửa."""
    out = [box((0, -0.35, -0.17), (0.3, 0.5, 0.14), NAVE, j=0.01, b=0.03), lathe([(0.05, -0.42), (0.13, -0.3), (0.2, -0.24), (0.21, -0.19)], NAVE, (0, 0, 0.02), 9, caps=(True, True))]
    for x, z, h in ((0, 0.04, 0.2), (-0.11, -0.02, 0.13), (0.11, 0.0, 0.1), (0.03, 0.14, 0.08)):
        out.append(lathe([(0.055, 0), (0.042, 0.03), (0.036, h)], WAX, (x, -0.2, z), 7))
    return out + [tube([(0.15, -0.2, 0.08), (0.18, -0.36, 0.09), (0.17, -0.5, 0.08)], [0.035, 0.025, 0.006], WAX, seg=5, n=3)]


def hymnal():
    out = []
    for x, z, a in ((-0.2, 0, 0.4), (0.28, 0.2, 2.0)):
        for s in (-1, 1):
            out += at([box((s * 0.13, 0.27, 0), (0.25, 0.035, 0.34), PEW, (0, 0, s * 0.16), j=0.005), box((s * 0.12, 0.3, 0), (0.22, 0.04, 0.3), PETAL, (0, 0, s * 0.16), j=0.008)], (x, 0, z), a)
    return out


def lily():
    out = []
    for i in range(6):
        a, r, s = i * 2.4, 0.22 * math.sqrt(i) + 0.05, ri(0.13, 0.24)
        x, z, t = math.cos(a) * r * 1.3, math.sin(a) * r * 1.3, ri(0, 6)
        out.append(Piece([(x, 0.262, z)] + [(x + math.cos(t + j * 0.62) * s, 0.27, z + math.sin(t + j * 0.62) * s) for j in range(10)], [(0, j + 1, j) for j in range(1, 10)], LEAF))
        out[-1].f = [tuple(f) if _up(out[-1].v, f) else tuple(reversed(f)) for f in out[-1].f]
    for c in ((0.12, 0.3, 0.05), (-0.34, 0.29, 0.2)):
        for i in range(7):
            a = i * PI * 2 / 7
            out.append(tube([V(c), V(c) + V((math.cos(a) * 0.06, 0.05, math.sin(a) * 0.06)), V(c) + V((math.cos(a) * 0.1, 0.11, math.sin(a) * 0.1))], [0.02, 0.035, 0.006], PETAL, seg=4, n=3, flat=0.5))
    return out


def _up(vs, f):
    return (vs[f[1]] - vs[f[0]]).cross(vs[f[2]] - vs[f[0]]).y > 0


def rose():
    """Cửa sổ hoa hồng khổng lồ còn đứng trên vách, rễ cây ôm quanh, hai thiên thần quỳ."""
    y, rad = 6.1, 2.35
    out = [box((0, 2.4, -0.2), (7.4, 4.8, 0.7), SLIME, skip='yzY')]
    out += [many([lathe([(rad + 0.42, -0.36), (rad + 0.5, 0), (rad + 0.4, 0.36), (rad + 0.04, 0.3), (rad, 0), (rad + 0.04, -0.3), (rad + 0.42, -0.36)], NAVE, seg=36, caps=(False, False))], (0, y, 0), rot=R(HALF, 0, 0))[0]]
    out.append(Piece([(math.cos(i / 32 * 2 * PI) * rad, y + math.sin(i / 32 * 2 * PI) * rad, 0) for i in range(32)], [tuple(range(32))], GLASS))
    for i in range(12):
        a = i * PI / 6
        d, e = V((math.cos(a), math.sin(a), 0)), V((math.cos(a + PI / 12), math.sin(a + PI / 12), 0))
        c = V((0, y, 0.08))
        out.append(tube([c + d * 0.5, c + d * 1.2, c + d * rad], [0.075, 0.06, 0.09], NAVE, seg=6, n=3))
        out.append(tube([c + d * 1.55, c + e * 2.15, c + V((math.cos(a + PI / 6), math.sin(a + PI / 6), 0)) * 1.55], [0.05, 0.055, 0.05], NAVE, seg=5, n=6))
    out += many([lathe([(0.5, -0.12), (0.58, 0), (0.5, 0.12), (0.4, 0), (0.5, -0.12)], NAVE, seg=16, caps=(False, False))], (0, y, 0.08), rot=R(HALF, 0, 0))
    # Vách quanh cửa, đỉnh nhọn sứt
    for s in (-1, 1):
        for i in range(9):
            h = 0.5
            w = 0.95 + 0.2 * math.sin(i * 2.1 + s)
            out.append(box((s * (3.0 + w / 2 - max(0, i - 4) * 0.12 - 0.05), 4.6 + i * h - 0.2, -0.05), (w, h * 0.96, 0.75), NAVE if i % 2 else SLIME, j=0.03, b=0.05) if i < 7 - (s > 0) * 2 else rock((s * 3.1, 4.6 + i * 0.35, 0), 0.25, NAVE))
        out += [tube([(s * 2.95, 3.0, 0.3), (s * 2.95, 5, 0.3), (s * 2.95, 7.0 - (s > 0) * 0.8, 0.3)], [0.24, 0.21, 0.2], NAVE, seg=8, n=4)]
        # Thiên thần quỳ
        b = [ball((s * 2.1, 4.0, 0.75), (0.42, 0.5, 0.42), NAVE), ball((s * 2.05, 4.62, 0.72), (0.27, 0.36, 0.24), NAVE), ball((s * 1.95, 5.08, 0.82), (0.16, 0.19, 0.17), NAVE), tube([(s * 1.95, 4.75, 0.8), (s * 1.6, 4.55, 1.05), (s * 1.62, 4.95, 1.1)], [0.1, 0.09, 0.05], NAVE, seg=7, n=5)]
        for i in range(5):
            b.append(tube([(s * 2.2, 4.75, 0.55), (s * (2.6 + i * 0.12), 5.4 - i * 0.22, 0.45), (s * (2.75 + i * 0.12), 4.9 - i * 0.3, 0.42)], [0.09, 0.12, 0.03], NAVE, seg=6, n=5))
        out.append(sculpt(b, NAVE, voxel=0.05, smooth=1, tris=700))
    out += [root([(-3.4, 8.2, 0.1), (-2.9, 6.6, 0.55), (-3.3, 5, 0.6), (-2.4, 3, 0.9)], 0.3, ROOT, seg=8, n=14), root([(-3.0, 7.2, 0.5), (-1.4, 8.4, 0.45), (0.8, 8.65, 0.45), (2.3, 7.7, 0.4)], 0.2, ROOT, seg=7, n=12), root([(-2.95, 6.4, 0.5), (-2.0, 5.0, 0.4), (-1.0, 4.2, 0.6), (0.4, 3.4, 0.7)], 0.16, ROOT, seg=7, n=12), root([(1.2, 8.6, 0.4), (1.7, 9.4, 0.3), (2.4, 9.7, 0.2), (3, 10.2, 0.1)], 0.13, ROOT), root([(-3.3, 8, 0.1), (-3.7, 8.9, 0), (-3.4, 9.7, 0), (-3.9, 10.4, 0)], 0.2, ROOT)]
    for i in range(16):
        x = ri(-1.7, 1.7)
        out.append(lathe([(0.1, 0), (0.07, 0.05), (0.06, 0.4)], WAX, (x, 3.45 + ri(0, 0.08), 0.95 + ri(-0.12, 0.25)), 7))
    return out + [box((0, 3.4, 0.9), (4.6, 0.16, 0.9), NAVE, j=0.02, b=0.04)]


# ---------- Xác Tàu Hi Vọng ----------
HULL = material('hull', (0.22, 0.135, 0.075), (0.09, 0.055, 0.034), 'wood', 0.75, edge=(0.42, 0.3, 0.18), wear=0.55, bump=0.016, vary=0.75)
TAR = material('tar', (0.055, 0.042, 0.034), (0.03, 0.024, 0.02), 'wood', 0.6, edge=(0.2, 0.15, 0.1), wear=0.5, bump=0.014)
SAIL = material('sail', (0.42, 0.38, 0.29), (0.27, 0.24, 0.18), 'cloth', 0.95, edge=(0.55, 0.5, 0.4), wear=0.3, bump=0.01, vary=0.3)
BRASS = material('brass', (0.36, 0.24, 0.08), (0.17, 0.13, 0.06), 'metal', 0.4, 0.6, edge=(0.75, 0.56, 0.26), wear=0.7, bump=0.005, radius=0.012)
SEA = material('porthole', (0.03, 0.3, 0.3), (0.06, 0.45, 0.42), 'flat', 0.3, wear=0, bump=0.002, grime=0, glow=(0.06, 0.4, 0.4))
FLAME = material('oil', (0.6, 0.4, 0.15), (0.7, 0.45, 0.15), 'flat', 0.5, wear=0, bump=0.002, grime=0, glow=(1.0, 0.56, 0.16))


def strakes(h, z=0.12, gone=()):
    """Ván vỏ tàu chạy ngang."""
    out, y, i = [], 0.0, 0
    while y < h - 0.02:
        t = min(0.34 * ri(0.92, 1.08), h - y)
        if i not in gone:
            out.append(box((0, y + t / 2, z + 0.05), (2.0, t * 0.94, 0.1), HULL, (0, 0, ri(-0.006, 0.006)), j=0.008, b=0.015, skip='z'))
        y, i = y + t, i + 1
    return out


def rib_frame(x, h=TALL, lean=0.42):
    """Sườn tàu cong: chân đâm vào phòng, ngọn ngả về tường."""
    pts = [(x, 0, 0.62), (x, h * 0.3, 0.5), (x, h * 0.65, 0.3), (x, h + 0.15, 0.22)]
    out = Piece([], [], TAR)
    sec, vs, f = [(-0.13, -0.14), (0.13, -0.14), (0.13, 0.14), (-0.13, 0.14)], [], []
    n = 7
    for i in range(n + 1):
        t = i / n
        z = 0.24 + lean * (1 - t) ** 2.2
        y = t * (h + 0.12)
        for a, b in sec:
            vs.append((x + a, y, z + b))
    for i in range(n):
        for k in range(4):
            a, b = i * 4 + k, i * 4 + (k + 1) % 4
            f.append((a, b, b + 4, a + 4))
    f += [tuple(n * 4 + k for k in range(4))]
    out = Piece(vs, f, HULL, [(v[1], v[0], v[2]) for v in vs])
    bolts = [ball((x, h * t, 0.24 + lean * (1 - t) ** 2.2 + 0.14), (0.04, 0.04, 0.025), IRON, seg=6, rings=4) for t in (0.2, 0.45, 0.7, 0.9)]
    return [rough(out, 0.02)] + bolts


def ship_wall(k):
    out = back(TAR) + strakes(TALL, gone=() if k == 0 else (5,)) + rib_frame(-1.0)
    out.append(box((0, 2.75, 0.3), (2.0, 0.2, 0.2), HULL, j=0.012, b=0.03, skip='z'))
    if k == 1:
        out += [box((0.3, 1.88, 0.24), (1.3, 0.28, 0.06), HULL, (0, 0, -0.16), j=0.01, b=0.01), lathe([(0.1, -0.02), (0.14, 0), (0.1, 0.02), (0.07, 0), (0.1, -0.02)], IRON, (0.5, 2.5, 0.34), 10, (HALF, 0, 0), caps=(False, False))]
        out.append(tube([(0.5, 2.42, 0.36), (0.45, 1.7, 0.4), (0.56, 1.0, 0.36)], [0.035, 0.035, 0.03], ROPE, seg=5, n=6))
    return out


def porthole():
    out = back(TAR) + strakes(TALL) + rib_frame(-1.0)
    c = (0.1, 1.95, 0.2)
    ring = [lathe([(0.42, -0.07), (0.5, 0), (0.42, 0.07), (0.34, 0.03), (0.42, -0.07)], BRASS, seg=18, caps=(False, False))]
    out += many(ring, c, rot=R(HALF, 0, 0)) + [Piece([(c[0] + math.cos(i / 16 * 2 * PI) * 0.38, c[1] + math.sin(i / 16 * 2 * PI) * 0.38, 0.215) for i in range(16)], [tuple(range(16))], SEA)]
    out += [box((c[0], c[1], 0.235), (0.05, 0.78, 0.03), BRASS), box((c[0], c[1], 0.235), (0.78, 0.05, 0.03), BRASS)]
    out += [ball((c[0] + math.cos(a) * 0.44, c[1] + math.sin(a) * 0.44, 0.27), 0.035, IRON, seg=6, rings=4) for a in [i * PI / 4 for i in range(8)]]
    # Nước rỉ thành vệt rong
    return out + [tube([(c[0] + x, 1.5, 0.23), (c[0] + x * 1.1, 0.9, 0.24), (c[0] + x, 0.3, 0.24)], [0.03, 0.04, 0.01], SLIME, seg=5, n=4, flat=0.4) for x in (-0.2, 0.02, 0.24)]


def bunks():
    """Giường tầng hành khách, chăn còn xô, một bàn tay thò ra."""
    out = back(TAR) + strakes(TALL)
    for x in (-0.95, 0.95):
        out.append(box((x, 1.35, 0.62), (0.1, 2.7, 0.1), HULL, j=0.01, b=0.015))
    for y in (0.42, 1.5):
        out += [box((0, y, 0.4), (1.9, 0.1, 0.56), HULL, j=0.01, b=0.015), box((0, y + 0.14, 0.66), (1.9, 0.16, 0.05), HULL, j=0.01, b=0.01)]
        s = ri(0, 5)
        out.append(sheet(9, 4, lambda u, v: ((u - 0.5) * 1.75, y + 0.16 + 0.11 * math.sin(v * PI) * (0.6 + 0.4 * math.sin(u * 7 + s)) + 0.02 * math.sin(u * 23), 0.16 + v * 0.5), SAIL, 0.02))
        out.append(ball((-0.7, y + 0.24, 0.38), (0.17, 0.08, 0.2), SAIL, seg=8, rings=5))
    out.append(sheet(4, 5, lambda u, v: (0.2 + u * 0.55, 1.64 - v * (0.55 + 0.12 * math.sin(u * 9)), 0.7 + 0.03 * math.sin(u * 8 + v * 4)), SAIL, 0.02))
    out += [tube([(-0.25, 0.62, 0.5), (-0.2, 0.6, 0.74), (-0.18, 0.36, 0.78)], [0.03, 0.026, 0.02], BONE, seg=5, n=4), ball((-0.18, 0.31, 0.78), (0.035, 0.06, 0.02), BONE, seg=6, rings=4)]
    return out


def ship_low():
    return back(TAR, 1.0) + strakes(1.0) + [box((-1.0, 0.5, 0.3), (0.24, 1.0, 0.26), HULL, j=0.015, b=0.03, skip='zy')]


def ship_cap(k):
    out = [box((0, -0.05, 0), (1.03, 0.2, 1.03), TAR, skip='y')]
    for i in range(3):
        w = 0.34
        if k == 2 and i == 1:
            continue
        out.append(box(((i - 1) * w, 0.06 + ri(-0.02, 0.03), ri(-0.04, 0.04)), (w * 0.93, 0.12, 1.06), HULL, (0, ri(-0.03, 0.03), ri(-0.04, 0.04)), j=0.012, b=0.015))
    if k == 1:
        out += [box((0, 0.17, 0), (0.24, 0.16, 1.08), TAR, j=0.015, b=0.03)]
    return out


def mast(k):
    """Cột chống sàn quấn thừng, treo đèn bão."""
    out = [lathe([(0.34, 0), (0.33, 1.6), (0.3, 3.5 if k == 0 else 2.3)], HULL, seg=12, shape=lambda a, y: 1 + 0.03 * math.sin(a * 5 + y * 3), caps=(False, True)), box((0, 0.1, 0), (1.1, 0.2, 1.1), TAR, j=0.02, b=0.04, skip='y')]
    for y in (0.5, 2.1):
        out.append(lathe([(0.35, y - 0.06), (0.38, y), (0.35, y + 0.06)], IRON, seg=12, caps=(False, False)))
    for i in range(7):
        out.append(many([lathe([(0.36, -0.035), (0.4, 0), (0.36, 0.035)], ROPE, seg=12, caps=(False, False))], (0, 1.0 + i * 0.072, 0), rot=R(0.05, i, 0.05))[0])
    if k == 0:
        for a in (0, HALF):
            out.append(box((0, 3.4, 0), (1.9, 0.24, 0.26), TAR, (0, a, 0), j=0.015, b=0.03))
        for s in range(4):
            a = s * HALF
            out += at([box((0.42, 2.95, 0), (0.14, 0.95, 0.16), HULL, (0, 0, -0.75), j=0.01, b=0.02)], yaw=a)
        out += [tube([(0.62, 3.3, 0.62), (0.6, 2.9, 0.6), (0.6, 2.75, 0.6)], [0.018] * 3, ROPE, seg=4, n=3), box((0.45, 3.4, 0.45), (1.3, 0.1, 0.1), TAR, (0, -PI / 4, 0))] + lantern((0.6, 2.45, 0.6), 1.0, IRON, FLAME)
    else:
        for v in out[0].v:
            if v.y > 2:
                v.y += 0.5 * math.sin(math.atan2(v.z, v.x) * 3) + 0.3 * math.sin(math.atan2(v.z, v.x))
        out += [box((0.55, 0.25, 0.5), (0.2, 0.2, 1.3), HULL, (0.1, 0.6, 0), j=0.02, b=0.03)]
    return out


def trunks(k):
    """Rương hành khách chất đống, chằng thừng."""
    def trunk(w, h, d, mat=HULL):
        g = [box((0, h * 0.38, 0), (w, h * 0.76, d), mat, j=0.01, b=0.02)]
        g.append(Piece([(x, h * 0.76 + math.sin(t) * h * 0.26, math.cos(t) * d / 2) for x in (-w / 2, w / 2) for t in [i * PI / 5 for i in range(6)]], [(i, i + 1, i + 7, i + 6) for i in range(5)] + [tuple(range(6))[::-1], tuple(range(6, 12))], mat))
        for x in (-w * 0.34, w * 0.34):
            g += [box((x, h * 0.4, 0), (0.07, h * 0.8, d + 0.04), IRON, b=0.008), tube([(x, h * 0.76 + math.sin(t) * (h * 0.26 + 0.015), math.cos(t) * (d / 2 + 0.015)) for t in [i * PI / 4 for i in range(5)]], [0.03] * 5, IRON, seg=4, n=6)]
        return g + [box((0, h * 0.72, d / 2 + 0.02), (0.14, 0.18, 0.05), BRASS, b=0.01)]
    if k == 0:
        return at(trunk(1.35, 0.72, 0.8), (-0.18, 0, -0.35)) + at(trunk(1.0, 0.6, 0.62, TAR), (0.35, 0, 0.5), 0.35) + at(trunk(0.85, 0.5, 0.55), (-0.25, 0.93, -0.32), 0.2) + [tube([(-0.7, 0.95, 0.1), (-0.72, 0.4, 0.12), (-0.55, 0.05, 0.35), (-0.1, 0.03, 0.75)], [0.03] * 4, ROPE, seg=5, n=8)]
    out = []
    for x, z, y, r in ((-0.42, -0.35, 0, 0), (0.45, -0.3, 0, 0), (0.0, 0.42, 0, 0)):  # thùng rượu
        out.append(lathe([(0.3, 0), (0.4, 0.3), (0.42, 0.5), (0.4, 0.7), (0.3, 1.0)], HULL, (x, y, z), 14, caps=(False, False)))
        out += [lathe([(q, h - 0.035), (q + 0.02, h), (q, h + 0.035)], IRON, (x, 0, z), 14, caps=(False, False)) for q, h in ((0.345, 0.14), (0.42, 0.38), (0.42, 0.62), (0.345, 0.87))]
        out.append(cyl((x, 0.95, z), 0.31, 0.04, TAR, 14))
    return out + [rough(ball((0.05, 1.12, -0.3), (0.5, 0.17, 0.33), SAIL, seg=12, rings=7), 0.05)]


def barrel_light():
    """Thùng cụt đỡ đèn bão, lửa ở 1,27."""
    out = [lathe([(0.36, 0), (0.46, 0.3), (0.46, 0.48), (0.38, 0.78)], HULL, seg=14, caps=(False, False)), cyl((0, 0.76, 0), 0.37, 0.05, TAR, 14)]
    out += [lathe([(q, h - 0.04), (q + 0.02, h), (q, h + 0.04)], IRON, seg=14, caps=(False, False)) for q, h in ((0.41, 0.14), (0.47, 0.4), (0.415, 0.66))]
    return out + lantern((0, 1.18, 0), 1.25, IRON, FLAME) + [tube([(0.24, 1.5, 0), (0.2, 1.78, 0), (-0.2, 1.78, 0), (-0.24, 1.5, 0)], [0.018] * 4, IRON, seg=4, n=8)]


def ship_torch():
    out = [box((0, 0.2, -0.17), (0.14, 0.8, 0.1), IRON, b=0.015), tube([(0, 0.52, -0.16), (0, 0.6, 0.0), (0, 0.42, 0.1)], [0.028, 0.025, 0.02], IRON, seg=5, n=5)]
    return out + lantern((0, 0.05, 0.1), 1.0, IRON, FLAME)


def coil():
    out = []
    for i in range(5):
        r = 0.42 - (i % 3) * 0.05
        out += many([lathe([(r, -0.04), (r + 0.05, 0), (r, 0.04), (r - 0.05, 0), (r, -0.04)], ROPE, seg=16, caps=(False, False))], (ri(-0.02, 0.02), 0.05 + i * 0.07, ri(-0.02, 0.02)))
    return out + [tube([(0.4, 0.05, 0.1), (0.65, 0.04, 0.35), (0.5, 0.04, 0.7), (0.8, 0.04, 0.8)], [0.04] * 4, ROPE, seg=5, n=9)]


def staves():
    out = []
    for i in range(6):
        a = i * 0.8 + ri(-0.3, 0.3)
        out += at([tube([(-0.45, 0.04, 0), (0, 0.12, 0), (0.45, 0.04, 0)], [0.09, 0.1, 0.09], HULL, seg=4, n=4, flat=0.25)], (math.cos(i * 2.4) * 0.3, 0.02 * i, math.sin(i * 2.4) * 0.3), a)
    return out + many([lathe([(0.4, -0.03), (0.42, 0), (0.4, 0.03), (0.39, 0), (0.4, -0.03)], IRON, seg=16, caps=(False, False))], (0.1, 0.1, 0), rot=R(0.12, 0, 0.1))


def luggage():
    """Vali vải, chiếc giày, búp bê gỗ."""
    out = [box((-0.2, 0.17, 0), (0.7, 0.34, 0.42), PEW, (0, 0.3, 0), j=0.02, b=0.04), box((-0.2, 0.18, 0), (0.08, 0.36, 0.45), TAR, (0, 0.3, 0), b=0.01), tube([(-0.32, 0.34, 0.03), (-0.2, 0.42, 0), (-0.08, 0.34, -0.03)], [0.02] * 3, TAR, seg=4, n=4)]
    out += [sculpt([ball((0.45, 0.07, 0.25), (0.08, 0.06, 0.16), TAR), ball((0.45, 0.13, 0.16), (0.07, 0.11, 0.07), TAR)], TAR, voxel=0.025, tris=90)]
    return out + [cyl((0.3, 0.05, -0.3), 0.05, 0.24, HULL, 8, (HALF, 0, 0.6)), ball((0.42, 0.06, -0.4), 0.06, HULL, seg=7, rings=5), sheet(4, 3, lambda u, v: (-0.5 + u * 0.7, 0.02 + 0.03 * math.sin(u * 9 + v * 5), 0.25 + v * 0.4), SAIL, 0.015)]


def stern():
    """Đuôi tàu: ba cửa sổ lớn, lan can chạm, bánh lái khổng lồ, hai đèn đuôi."""
    out = [box((0, 2.2, -0.35), (8.0, 4.4, 0.5), TAR, skip='yz')]
    for i in range(14):  # ván nghiêng theo thân tàu
        w = 7.6 + min(i, 8) * 0.12 - max(0, i - 10) * 0.9
        out.append(box((0.1 * math.sin(i * 3), 3.3 + i * 0.36, -0.1 + i * 0.03), (w, 0.34, 0.14), HULL, (0, 0, ri(-0.008, 0.008)), j=0.015, b=0.02))
    for x in (-2.5, 0, 2.5):
        h = 0.35 if x == 0 else 0
        out += many([plate(0.85, 4.3, 5.7, 6.7, 0.16, SEA)], (x, h, 0.3)) + many([arch_line(0.92, 4.3, 5.7, 6.85, 0.24, 0.13, BRASS, seg=6)], (x, h, 0.3))
        for k in (-0.3, 0.3):
            out.append(box((x + k, 5.3 + h, 0.5), (0.06, 2.2, 0.05), HULL))
        for y in (4.9, 5.5, 6.05):
            out.append(box((x, y + h, 0.5), (1.6, 0.06, 0.05), HULL))
    for x in (-3.75, -1.25, 1.25, 3.75):
        out += [tube([(x, 3.3, 0.45), (x, 5.2, 0.55), (x, 7.4, 0.6)], [0.17, 0.13, 0.17], HULL, seg=8, n=4), sculpt([ball((x, 7.45, 0.68), (0.2, 0.26, 0.2), HULL), ball((x, 7.0, 0.66), (0.24, 0.34, 0.18), HULL)], BRASS, voxel=0.05, tris=160)]
    out += [box((0, 4.05, 0.6), (8.1, 0.24, 0.5), HULL, j=0.02, b=0.05), box((0, 7.55, 0.6), (8.3, 0.26, 0.5), HULL, (0, 0, 0.015), j=0.02, b=0.05), box((0, 3.45, 0.55), (7.9, 0.18, 0.4), BRASS, j=0.02, b=0.04)]
    # Bánh lái
    c = V((0, 4.35, 1.5))
    w = [lathe([(0.95, -0.07), (1.07, 0), (0.95, 0.07), (0.86, 0), (0.95, -0.07)], HULL, seg=24, caps=(False, False)), lathe([(0.24, -0.14), (0.26, 0.14)], BRASS, seg=10, caps=(True, True))]
    for i in range(8):
        a = i * PI / 4 + 0.2
        d = V((math.cos(a), 0, math.sin(a)))
        w += [tube([d * 0.2, d * 0.6, d * 0.95], [0.05, 0.07, 0.05], HULL, seg=6, n=5), tube([d * 1.05, d * 1.25, d * 1.45], [0.04, 0.065, 0.045], BRASS, seg=6, n=4)]
    out += many(w, c, rot=R(HALF, 0, 0)) + [box((0, 3.4, 1.3), (0.5, 2.0, 0.4), TAR, j=0.02, b=0.04)]
    for s in (-1, 1):
        out += [tube([(s * 3.9, 7.6, 0.6), (s * 4.0, 8.3, 0.7), (s * 4.0, 8.5, 0.8)], [0.07, 0.06, 0.05], IRON, seg=6, n=4)] + lantern((s * 4.0, 9.1, 0.8), 2.0, BRASS, FLAME)
    # Buồm rách vắt qua lan can
    return out + [sheet(12, 7, lambda u, v: (0.9 + u * 2.9, 7.75 - v * (1.5 + 0.7 * math.sin(u * 8) + 0.5 * u), 0.95 + 0.14 * math.sin(u * 9 + v * 3)), SAIL, 0.03)]


# ---------- Bến Đò Vong ----------
BASALT = material('basalt', (0.085, 0.085, 0.105), (0.045, 0.045, 0.058), edge=(0.24, 0.245, 0.28), wear=0.6, moss=0, crack=0.5, bump=0.03, grime=0.3)
JET = material('jet', (0.05, 0.05, 0.065), (0.028, 0.028, 0.036), 'slate', 0.45, edge=(0.2, 0.2, 0.24), wear=0.6, crack=0.3, bump=0.02, grime=0.2)
DRIFT = material('drift', (0.19, 0.165, 0.14), (0.09, 0.078, 0.07), 'wood', 0.85, edge=(0.4, 0.36, 0.3), wear=0.55, bump=0.016, vary=0.6)
PAPER = material('paper', (0.75, 0.52, 0.28), (0.8, 0.58, 0.32), 'cloth', 0.8, wear=0, bump=0.004, grime=0, vary=0.1, glow=(0.95, 0.5, 0.17))
REED = material('reed', (0.2, 0.19, 0.17), (0.1, 0.095, 0.09), 'cloth', 0.9, edge=(0.34, 0.33, 0.3), wear=0.3, bump=0.004, vary=0.8, grime=0.3)


def paper(c, k=1.0):
    """Đèn giấy tròn có gân tre."""
    out = [lathe([(0.1 * k, -0.27 * k), (0.21 * k, -0.18 * k), (0.255 * k, 0), (0.21 * k, 0.18 * k), (0.1 * k, 0.27 * k)], PAPER, c, 12, caps=(True, True))]
    for y, r in ((-0.27, 0.115), (0.27, 0.115)):
        out.append(cyl((c[0], c[1] + y * k, c[2]), r * k, 0.05 * k, DRIFT, 10))
    for y, r in ((-0.12, 0.238), (0, 0.262), (0.12, 0.238)):
        out.append(lathe([(r * k, (y - 0.012) * k), ((r + 0.012) * k, y * k), (r * k, (y + 0.012) * k)], DRIFT, c, 12, caps=(False, False)))
    return out


def bank(k):
    """Mép bờ đá đen cao 1: phiến dựng lởm chởm."""
    out = [box((0, 0.42, 0.06), (2.0, 0.84, 0.12), JET, skip='zyY')]
    x = -1.0
    while x < 0.95:
        w = ri(0.28, 0.5)
        h = ri(0.55, 0.98)
        out.append(box((x + w / 2, h / 2 - 0.05, 0.16 + ri(0, 0.08)), (w * 1.06, h, ri(0.24, 0.4)), BASALT if ri(0, 1) < 0.6 else JET, (ri(-0.09, 0.03), ri(-0.14, 0.14), ri(-0.05, 0.05)), j=0.04, b=0.05))
        x += w
    return out + [rock((ri(-0.8, 0.8), 0.08, 0.42), ri(0.1, 0.18), BASALT) for _ in range(3)]


def bank_cap(k):
    out = [box((0, -0.05, 0), (1.05, 0.22, 1.05), JET, (ri(-0.05, 0.05), 0, ri(-0.05, 0.05)), j=0.05, b=0.06, skip='y')]
    if k == 1:
        out += [box((-0.12, 0.08, 0.1), (0.7, 0.2, 0.62), BASALT, (0.06, 0.5, -0.05), j=0.05, b=0.05), rock((0.33, 0.12, -0.3), 0.16, JET)]
    if k == 2:
        out += [rock((-0.1, 0.12, 0), (0.42, 0.3, 0.36), BASALT), rock((0.3, 0.08, 0.32), 0.15, JET)]
    return out


def mooring(k):
    """Cọc neo ba thân, đèn giấy treo ngang ngực."""
    out = []
    for i in range(3):
        a, h = i * 2.094 + 0.5, (2.9, 2.3, 1.9)[i] - k * 0.5
        out.append(lathe([(0.3, -0.05), (0.29, h * 0.6), (0.25, h), (0.12, h + 0.1)], DRIFT, (math.cos(a) * 0.3, 0, math.sin(a) * 0.3), 10, (math.sin(a) * -0.05, 0, math.cos(a) * 0.05), shape=lambda t, y: 1 + 0.05 * math.sin(t * 4 + y * 2)))
    for i in range(6):
        out += many([lathe([(0.62, -0.05), (0.68, 0), (0.62, 0.05)], ROPE, seg=14, caps=(False, False))], (0, 1.05 + i * 0.1, 0), rot=R(0.06, i, 0.06))
    out += [rock((math.cos(a) * 0.78, 0.1, math.sin(a) * 0.78), 0.24, BASALT) for a in (0.2, 1.5, 2.9, 4.2, 5.4)]
    if k == 0:
        out += [tube([(0.1, 2.75, 0.1), (0.45, 2.9, 0.45), (0.68, 2.72, 0.68)], [0.045, 0.04, 0.03], DRIFT, seg=5, n=5), tube([(0.68, 2.72, 0.68), (0.68, 2.5, 0.68), (0.68, 2.36, 0.68)], [0.012] * 3, ROPE, seg=4, n=2)] + paper((0.68, 2.02, 0.68), 1.25)
    return out


def skiff(k):
    """Xuồng úp hoặc xuồng cạn nước chở nắm xương."""
    def side(u, v):  # u dọc thân, v từ mạn này qua đáy sang mạn kia
        x, w = (u - 0.5) * 1.9, 0.52 * max(0.0, math.sin(min(1, max(0, u)) * PI)) ** 0.55
        a = (v - 0.5) * PI
        return (x, 0.5 - math.cos(a) * 0.44 * (0.75 + 0.25 * math.sin(u * PI)) + 0.22 * abs(u - 0.5) ** 2 * 4, math.sin(a) * w)
    hull = [sheet(12, 8, side, DRIFT, 0.05, loc=lambda u, v: (u * 1.9, v, 0))]
    if k == 0:
        for p in hull:
            p.move(lambda v: V((v.x, 0.62 - v.y, v.z)))
            p.f = [tuple(reversed(f)) for f in p.f]
        return hull + [box((0, 0.62, 0), (1.5, 0.1, 0.07), DRIFT, b=0.01), tube([(-0.9, 0.06, 0.75), (0, 0.08, 0.7), (0.9, 0.06, 0.55)], [0.035, 0.032, 0.03], DRIFT, seg=5, n=4), box((1.0, 0.07, 0.53), (0.42, 0.04, 0.16), DRIFT, (0, 0.13, 0), b=0.01)] + [rock((x, 0.08, z), 0.16, BASALT) for x, z in ((-0.7, -0.6), (0.6, -0.62))]
    out = hull + [box((x, 0.42, 0), (0.2, 0.05, 0.86), DRIFT, b=0.01) for x in (-0.4, 0.4)] + skull_piece((0.05, 0.3, 0.05), 0.13, 0.8, tris=130) + paper((-0.72, 0.72, 0), 0.75)
    return out + [rock((x, 0.05, z), 0.17, BASALT) for x, z in ((-0.4, 0.5), (0.5, -0.48))]


def toro():
    """Đèn đá đựng ngọn đèn giấy; lửa ở 1,3."""
    out = [lathe([(0.52, 0), (0.5, 0.14), (0.34, 0.2)], BASALT, seg=6), lathe([(0.2, 0.18), (0.16, 0.5), (0.2, 0.86)], BASALT, seg=6, caps=(False, False)), lathe([(0.2, 0.84), (0.46, 0.96), (0.46, 1.04)], JET, seg=6)]
    out.append(lathe([(0.25, 1.04), (0.25, 1.5)], PAPER, seg=6, caps=(False, False)))
    for i in range(6):
        a = i * PI / 3
        out.append(box((math.cos(a) * 0.29, 1.27, math.sin(a) * 0.29), (0.09, 0.48, 0.09), BASALT, (0, -a, 0), b=0.01))
    return out + [lathe([(0.66, 1.5), (0.62, 1.58), (0.24, 1.8), (0.1, 1.86)], JET, seg=6), ball((0, 1.93, 0), (0.1, 0.12, 0.1), BASALT, seg=8, rings=5)]


def crook():
    """Sào cắm mép nước treo đèn giấy; gốc ở ngọn lửa cao 2,1, chân sào xuống tận đất."""
    out = [tube([(0, -2.1, -0.42), (0.03, -0.8, -0.44), (0, 0.45, -0.4), (0, 0.72, -0.14), (0, 0.6, 0.08)], [0.06, 0.055, 0.045, 0.035, 0.025], DRIFT, seg=6, n=12), tube([(0, 0.6, 0.08), (0, 0.4, 0.08), (0, 0.32, 0.08)], [0.01] * 3, ROPE, seg=4, n=2)]
    return out + paper((0, 0.0, 0.08), 1.15) + [rock((x, -2.0, z), 0.2, BASALT) for x, z in ((-0.18, -0.3), (0.2, -0.32), (0, -0.62))]


def floater():
    """Đèn thả sông: khay gỗ, hộp giấy vuông."""
    out = [box((0, 0.0, 0), (0.62, 0.08, 0.62), DRIFT, j=0.01, b=0.02), lathe([(0.27, 0.04), (0.31, 0.5)], PAPER, seg=4, turn=PI / 4, caps=(False, False))]
    return out + [box((math.cos(a) * 0.29, 0.28, math.sin(a) * 0.29), (0.04, 0.5, 0.04), DRIFT) for a in [PI / 4 + i * HALF for i in range(4)]]


def pebbles():
    return [rock((math.cos(i * 2.4) * 0.17 * math.sqrt(i), 0.05, math.sin(i * 2.4) * 0.17 * math.sqrt(i)), ri(0.06, 0.17), JET if i % 3 else BASALT) for i in range(11)]


def reeds():
    out = []
    for i in range(16):
        a, r, h = ri(0, 6.28), ri(0, 0.3), ri(0.4, 0.95)
        c, d = V((math.cos(a) * r, 0, math.sin(a) * r)), V((math.cos(a), 0, math.sin(a))) * ri(0.05, 0.3)
        w = V((-math.sin(a + 0.6), 0, math.cos(a + 0.6))) * ri(0.012, 0.022)
        vs = [c - w, c + w, c + d * 0.4 + V((0, h * 0.62, 0)) + w * 0.7, c + d * 0.4 + V((0, h * 0.62, 0)) - w * 0.7, c + d + V((0, h, 0))]
        out.append(Piece(vs, [(0, 1, 2, 3), (3, 2, 4), (3, 2, 1, 0), (4, 2, 3)], REED))
    return out


def prow():
    """Mũi con đò khổng lồ cong vút, đầu người đưa đò trùm khăn, chùm đèn giấy, mái chèo dựng, chỗ ngồi trống."""
    def side(s):
        def fn(u, v):
            w = 3.4 * (1 - v ** 2.2) * (0.35 + 0.65 * u)
            return (s * w, -1.0 + u * (2.6 + 2.2 * v ** 2), -1.6 + v * 3.2 - (1 - u) * 0.5)
        p = sheet(5, 9, fn, DRIFT, 0.12, loc=lambda u, v: (v * 4, u * 3, 0))
        if s < 0:
            p.f = [tuple(reversed(f)) for f in p.f]
        return p
    out = [side(1), side(-1), box((0, 1.0, -1.0), (5.6, 0.14, 2.2), DRIFT, j=0.02, b=0.02)]
    out.append(tube([(0, -1, 1.1), (0, 1.6, 1.55), (0, 3.4, 1.75), (0, 5.2, 1.3), (0, 6.3, 0.4)], [0.34, 0.3, 0.27, 0.24, 0.2], DRIFT, seg=8, n=16))
    # Đầu trùm khăn ở ngọn mũi
    b = [ball((0, 6.6, 0.35), (0.42, 0.55, 0.5), JET), ball((0, 6.1, 0.4), (0.55, 0.45, 0.42), JET), tube([(0, 7.0, 0.1), (0, 7.1, -0.4), (0, 6.6, -0.9)], [0.28, 0.2, 0.05], JET, seg=8, n=6)]
    out += [sculpt(b, DRIFT, voxel=0.055, smooth=2, tris=650, cut=[ball((0, 6.55, 0.85), (0.24, 0.34, 0.3), JET)]), ball((0, 6.55, 0.62), (0.22, 0.3, 0.1), VOID, seg=8, rings=6)]
    # Chỗ ngồi trống
    out += [box((0, 1.65, -0.9), (1.9, 0.12, 0.75), DRIFT, j=0.015, b=0.02), box((0, 2.35, -1.3), (1.9, 1.3, 0.12), DRIFT, (0.12, 0, 0), j=0.02, b=0.03)] + [box((s * 0.85, 1.35, -0.9), (0.12, 0.6, 0.65), DRIFT, b=0.02) for s in (-1, 1)]
    out += [arch_line(0.95, 1.7, 2.9, 3.7, -1.3, 0.09, DRIFT, seg=6)]
    for s, h in ((-1, 5.4), (1, 4.6)):
        out += [tube([(s * 2.3, 0.6, -0.5), (s * 2.5, h * 0.6, -0.4), (s * 2.35, h, -0.2), (s * 1.75, h + 0.5, 0.2)], [0.13, 0.1, 0.08, 0.05], DRIFT, seg=6, n=9)]
        out += [tube([(s * 1.75, h + 0.5, 0.2), (s * 1.75, h + 0.2, 0.2), (s * 1.75, h, 0.2)], [0.02] * 3, ROPE, seg=4, n=2)] + paper((s * 1.75, h - 0.55, 0.2), 2.1) + paper((s * 1.75, h - 1.75, 0.2), 1.4)
    out += [tube([(2.9, -0.8, 0.6), (3.2, 2.5, 0.2), (3.5, 6.2, -0.3)], [0.09, 0.08, 0.075], DRIFT, seg=6, n=5), box((3.62, 6.9, -0.42), (0.5, 1.6, 0.1), DRIFT, (-0.12, 0, -0.08), j=0.02, b=0.03)]
    for s in (-1, 1):  # thừng dọc mạn
        out.append(tube([(s * 0.3, 2.3, 1.5), (s * 1.6, 1.4, 0.9), (s * 2.6, 1.6, 0), (s * 3.2, 1.5, -1.2)], [0.06] * 4, ROPE, seg=5, n=10))
    return out


for k in range(2):
    add('hall_sunken_wall%d' % k, nave_wall(k), 0.9)
    add('hall_sunken_pillar%d' % k, nave_pillar(k), 0.8)
    add('hall_sunken_sarcophagus%d' % k, pews(k), 0.9)
    add('hall_wreck_wall%d' % k, ship_wall(k), 0.85)
    add('hall_wreck_pillar%d' % k, mast(k), 0.9)
    add('hall_wreck_sarcophagus%d' % k, trunks(k), 0.9)
    add('hall_ferry_low%d' % k, bank(k), 0.8)
    add('hall_ferry_pillar%d' % k, mooring(k), 0.9)
    add('hall_ferry_sarcophagus%d' % k, skiff(k), 0.9)
for k in range(3):
    add('hall_sunken_cap%d' % k, nave_cap(k), 0.9)
    add('hall_wreck_cap%d' % k, ship_cap(k), 0.9)
    add('hall_ferry_cap%d' % k, bank_cap(k), 0.9)
add('hall_sunken_art0', nave_window(), 1.0)
add('hall_sunken_art1', nave_saint(), 0.9)
add('hall_sunken_low', nave_low(), 0.6)
add('hall_sunken_brazier', font(), 1.0)
add('hall_sunken_torch', sconce(), 1.1)
add('hall_sunken_hymnal', hymnal(), 1.0)
add('hall_sunken_lily', lily(), 1.0)
add('hall_sunken_mark', rose(), 0.45)
add('hall_wreck_art0', porthole(), 0.9)
add('hall_wreck_art1', bunks(), 0.9)
add('hall_wreck_low', ship_low(), 0.6)
add('hall_wreck_brazier', barrel_light(), 1.0)
add('hall_wreck_torch', ship_torch(), 1.1)
add('hall_wreck_rope', coil(), 0.9)
add('hall_wreck_staves', staves(), 0.9)
add('hall_wreck_luggage', luggage(), 1.0)
add('hall_wreck_mark', stern(), 0.4)
add('hall_ferry_brazier', toro(), 0.9)
add('hall_ferry_torch', crook(), 0.9)
add('hall_ferry_float', floater(), 0.9)
add('hall_ferry_pebbles', pebbles(), 0.8)
add('hall_ferry_reeds', reeds(), 0.8)
add('hall_ferry_mark', prow(), 0.45)
done()
