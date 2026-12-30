"""Mốc Đèo Băng Khóc (người đàn bà băng) và bờ sông Bến Đò Vong: mép cầu gỗ, bờ đá thấp, cọc nước, bóng con đò.

Mép cầu rộng 2, gốc ở mép sàn y = 0, quay ra sông (+Z). Mặt sông ở y = -0,55.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _halls import *

RIME = material('rimeice', (0.17, 0.31, 0.43), (0.06, 0.14, 0.25), 'stone', 0.3, edge=(0.82, 0.93, 1.0), wear=0.55, moss=0.0, crack=0.0, bump=0.012, vary=0.4, grime=0.5, glow=(0.004, 0.016, 0.028))
FALL = material('tearfall', (0.3, 0.5, 0.64), (0.09, 0.23, 0.37), 'straw', 0.2, edge=(0.9, 0.98, 1), wear=0.5, bump=0.02, vary=0.3, grime=0.3, glow=(0.006, 0.03, 0.05))
LAKE = material('tearlake', (0.13, 0.27, 0.38), (0.05, 0.14, 0.24), 'stone', 0.22, edge=(0.5, 0.7, 0.82), wear=0.4, crack=0.8, bump=0.012, vary=0.4, grime=0.2, glow=(0.003, 0.014, 0.024))
TEAR = material('tearglow', (0.55, 0.95, 1.0), (0.25, 0.7, 0.95), 'flat', 0.2, wear=0, bump=0.002, vary=0.1, grime=0, glow=(0.16, 0.62, 0.9))
HABIT = material('frozenhabit', (0.12, 0.17, 0.24), (0.06, 0.09, 0.14), 'cloth', 0.6, edge=(0.6, 0.76, 0.88), wear=0.8, bump=0.014, vary=0.3)
SNOW = material('capsnow', (0.7, 0.78, 0.88), (0.58, 0.68, 0.82), 'flat', 0.8, wear=0.1, bump=0.03, vary=0.2, grime=0.2)
DRIFT = material('pierwood', (0.27, 0.225, 0.18), (0.13, 0.1, 0.08), 'wood', 0.8, edge=(0.46, 0.4, 0.33), wear=0.55, moss=0.12, bump=0.016, vary=0.7)
WET = material('wetpile', (0.12, 0.095, 0.075), (0.06, 0.05, 0.042), 'log', 0.5, edge=(0.3, 0.26, 0.2), wear=0.45, moss=0.3, bump=0.018)
BASALT = material('shorebasalt', (0.15, 0.15, 0.18), (0.08, 0.08, 0.1), edge=(0.34, 0.34, 0.4), wear=0.5, moss=0.15, crack=0.4, bump=0.03)
PAPER = material('shorepaper', (1.0, 0.68, 0.3), (0.85, 0.42, 0.14), 'cloth', 0.9, wear=0, bump=0.004, vary=0.2, grime=0.2, glow=(0.95, 0.5, 0.17))
SHADE = material('ferryshade', (0.035, 0.032, 0.045), (0.018, 0.017, 0.026), 'wood', 0.8, edge=(0.16, 0.15, 0.2), wear=0.4, bump=0.012)
KEEN = material('keencloth', (0.03, 0.028, 0.04), (0.015, 0.014, 0.022), 'cloth', 0.95, edge=(0.13, 0.12, 0.17), wear=0.3, bump=0.012)


def folds(a, y, n=9, k=0.07):
    return 1 + k * math.sin(a * n + y * 0.7) + k * 0.6 * math.sin(a * (n * 2 + 1) + y * 1.9)


def face():
    """Đầu người đàn bà, đơn vị nửa bề ngang: mày sầu, mắt nhắm, miệng hé."""
    b = [ball((0, 0.12, 0), (0.6, 0.78, 0.66), RIME, 18, 14), ball((0, -0.42, 0.2), (0.4, 0.42, 0.42), RIME, 14, 10), ball((0, -0.72, 0.42), (0.17, 0.13, 0.15), RIME)]
    b += [tube([(0, 0.26, 0.6), (0, 0.04, 0.72), (0, -0.15, 0.8), (0, -0.2, 0.66)], [0.045, 0.05, 0.068, 0.04], RIME, seg=8, n=8)]
    for s in (-1, 1):
        b += [tube([(s * 0.07, 0.36, 0.63), (s * 0.24, 0.31, 0.63), (s * 0.44, 0.12, 0.5)], [0.05, 0.075, 0.05], RIME, seg=8, n=6), ball((s * 0.36, -0.14, 0.42), (0.17, 0.15, 0.15), RIME)]
    b += [tube([(-0.17, -0.5, 0.56), (0, -0.4, 0.68), (0.17, -0.5, 0.56)], [0.03, 0.05, 0.03], RIME, seg=6, n=6), tube([(-0.17, -0.5, 0.56), (0, -0.6, 0.64), (0.17, -0.5, 0.56)], [0.03, 0.055, 0.03], RIME, seg=6, n=6)]
    cut = [ball((s * 0.24, 0.07, 0.74), (0.15, 0.1, 0.17), VOID, rot=R(0, 0, -s * 0.25)) for s in (-1, 1)] + [ball((0, -0.5, 0.66), (0.09, 0.05, 0.12), VOID)]
    out = [sculpt(b, RIME, voxel=0.028, smooth=2, tris=2400, cut=cut)]
    for s in (-1, 1):  # mi nhắm, khe mắt sáng, dòng nước mắt trên má
        out += [ball((s * 0.24, 0.08, 0.55), (0.135, 0.085, 0.07), RIME, 10, 7), tube([(s * 0.11, 0.07, 0.6), (s * 0.18, 0.02, 0.628), (s * 0.27, 0.0, 0.615), (s * 0.38, 0.04, 0.53)], [0.006, 0.014, 0.014, 0.005], TEAR, seg=5, n=7)]
        out += [tube([(s * 0.25, 0.0, 0.63), (s * 0.27, -0.16, 0.63), (s * 0.27, -0.36, 0.58), (s * 0.2, -0.6, 0.53), (s * 0.14, -0.84, 0.5)], [0.014, 0.024, 0.032, 0.036, 0.045], TEAR, seg=6, n=12)]
    return out


BIG, SUNK = 1.8, 5.1  # cỡ người đàn bà, và phần thân chìm dưới băng


def weeper():
    """Người đàn bà khổng lồ chìm tới vai trong hồ nước mắt đông cứng, ngửa mặt khóc, hai bàn tay hứng lệ; khăn trùm thành thác băng.

    Mặt chỉ cao gấp rưỡi đầu người chơi: từ máy quay trên cao, đứng ở đường mòn vẫn thấy trọn."""
    # Vai và cổ nhô khỏi mặt băng
    b = [lathe([(0.8, 2.4), (0.95, 3.0), (0.72, 3.45), (0.34, 3.7)], RIME, (0, 0, -0.35), 40, shape=lambda a, y: folds(a, y, 10, 0.02), caps=(True, True), squash=0.8), tube([(0, 3.2, -0.2), (0, 3.7, 0.0), (0, 4.0, 0.1)], [0.4, 0.33, 0.35], RIME, seg=12, n=5)]
    b += [ball((s * 0.86, 3.1, -0.2), (0.4, 0.36, 0.38), RIME, 14, 10) for s in (-1, 1)]
    out = [sculpt(b, RIME, voxel=0.06, smooth=2, tris=1500)]
    # Đầu và khăn trùm ngửa thêm về phía máy quay
    head = many(face(), (0, 4.42, 0.3), rot=R(-0.42, 0, 0), k=1.06)
    rim = [(-0.6, 3.5, 0.6), (-0.86, 4.1, 0.42), (-0.86, 4.75, 0.05), (-0.5, 5.3, -0.25), (0, 5.48, -0.35), (0.5, 5.3, -0.25), (0.86, 4.75, 0.05), (0.86, 4.1, 0.42), (0.6, 3.5, 0.6)]
    head += [tube(rim, [0.12, 0.17, 0.19, 0.18, 0.17, 0.18, 0.19, 0.17, 0.12], FALL, seg=9, n=30, j=0.015), sculpt([ball((0, 4.45, -0.42), (0.95, 1.12, 0.8), RIME, 16, 12), tube([(0, 5.2, -0.6), (0, 4.6, -1.15), (0, 3.4, -1.2)], [0.4, 0.55, 0.7], RIME, seg=12, n=8)], RIME, voxel=0.08, smooth=2, tris=500, cut=[ball((0, 4.4, 0.55), (0.78, 1.0, 0.95), VOID, 14, 10)])]
    neck, tilt = V((0, 3.75, 0)), R(-0.22, 0, 0)
    out = many(out + many(head, neck - tilt @ neck, rot=tilt), (0, -SUNK, 0), k=BIG)
    at = lambda x, y, z: tilt @ (V((x, y, z)) - neck) + neck  # điểm trên đầu, trước khi phóng to
    up = lambda v: V(v) * BIG - V((0, SUNK, 0))
    # Vạt khăn là thác băng: từng dải rủ từ vành khăn, loe ra tới mặt hồ
    for s in (-1, 1):
        for i in range(17):
            t = i / 16
            x, y, z = up(at(s * (0.8 + 0.12 * math.sin(t * PI)), 3.75 + 0.95 * math.sin(t * 1.9), 0.5 - 1.15 * t))
            fx, fz = s * (1.75 + 1.75 * math.sin(0.25 + t * 1.6)), 1.75 - 3.6 * t
            w = ri(0.13, 0.22)
            out.append(tube([(x, y, z), (x * 1.12, y * 0.7, z * 1.02), (x * 0.55 + fx * 0.6, y * 0.34, (z + fz) / 2), (fx, -0.05, fz)], [w * 0.7, w, w * 1.3, w * 1.8], FALL, seg=6, n=10, j=0.03))
    # Hồ nước mắt đông cứng, từng lớp tràn chồng nhau
    out += [lathe([(r, -0.1), (r * 0.98, h * 0.6), (r * 0.93, h)], LAKE, (x, 0, z), 24, shape=lambda a, y, q=r: 1 + 0.07 * math.sin(a * 5 + q * 7) + 0.04 * math.sin(a * 11), caps=(False, True)) for x, z, r, h in ((0, 0.9, 2.9, 0.07), (-0.5, 1.9, 2.0, 0.13), (0.75, 1.7, 1.5, 0.19))]
    # Hai bàn tay ngửa lên hứng lệ; nước mắt tràn qua kẽ ngón rồi bò ra phía đường mòn
    for s in (-1, 1):
        hand = [ball((s * 0.95, 0.2, 2.5), (0.56, 0.3, 0.52), RIME, 14, 10), tube([(s * 1.15, -0.2, 1.5), (s * 1.05, 0.15, 2.1)], [0.4, 0.36], RIME, seg=12, n=4)]
        for i in range(4):
            x, l = s * (0.52 + i * 0.29), (0.85, 1.0, 0.95, 0.75)[i]
            hand.append(tube([(x, 0.22, 2.75), (x * 1.04, 0.36, 2.75 + l * 0.5), (x * 1.06, 0.72, 2.75 + l * 0.86), (x * 1.04, 1.12, 2.75 + l * 0.9)], [0.16, 0.15, 0.13, 0.08], RIME, seg=9, n=9))
        hand.append(tube([(s * 1.4, 0.25, 2.3), (s * 1.75, 0.5, 2.5), (s * 1.78, 0.95, 2.7)], [0.18, 0.15, 0.08], RIME, seg=9, n=7))
        out.append(sculpt(hand, RIME, voxel=0.045, smooth=1, tris=1100))
        chin = up(at(*(R(-0.42, 0, 0) @ V((s * 0.14, -0.82, 0.5)) * 1.06 + V((0, 4.42, 0.3)))))
        out += [tube([chin, (s * 0.62, 1.0, 2.35), (s * 0.82, 0.48, 2.55)], [0.08, 0.1, 0.16], TEAR, seg=6, n=12, j=0.015), ball((s * 0.92, 0.43, 2.6), (0.36, 0.1, 0.34), TEAR, 10, 6)]
        out += [tube([(s * 0.95, 0.46, 2.8), (s * 0.97, 0.42, 3.2), (s * 0.97, 0.18, 3.55), (s * 1.2, 0.1, 3.95), (s * 0.95, 0.04, 4.35), (s * 1.4, 0.0, 4.8)], [0.1, 0.09, 0.12, 0.14, 0.09, 0.03], TEAR, seg=6, n=18, j=0.02)]
        for i in range(6):  # nhũ băng dưới cằm khăn
            x, y, z = up(at(s * (0.35 + i * 0.09), 3.62 + i * 0.03, 0.66 - i * 0.03))
            l = ri(0.5, 1.1)
            out.append(tube([(x, y, z), (x, y - l * 0.5, z + 0.03), (x, y - l, z + 0.02)], [0.09, 0.06, 0.008], FALL, seg=5, n=3))
    # Tuyết đọng trên vai và đỉnh khăn
    out += [ball(up(c), r, SNOW, 12, 7) for c, r in (((-0.95, 3.42, -0.2), (0.55, 0.16, 0.5)), ((0.95, 3.42, -0.2), (0.55, 0.16, 0.5)))] + [ball(up(at(0, 5.58, -0.5)), (0.8, 0.2, 0.55), SNOW, 12, 7)]
    # Sáu nữ tu quỳ quanh, đông cứng, mỗi người một ngọn nến xanh
    for x, z, h, yaw in ((-2.9, 2.2, 1.25, 0.95), (-2.05, 3.35, 1.1, 0.55), (2.95, 2.3, 1.2, -0.95), (2.3, 3.45, 1.05, -0.55), (-3.75, 0.9, 1.3, 1.3), (3.8, 1.0, 1.25, -1.3)):
        n = [lathe([(0.5, 0), (0.42, 0.2), (0.27, 0.62), (0.2, 0.8)], HABIT, (0, 0, 0), 16, shape=lambda a, y: folds(a, y, 6, 0.07), caps=(True, True)), ball((0, 1.0, 0.06), (0.18, 0.23, 0.2), HABIT, 10, 8), ball((0, 0.74, 0.0), (0.29, 0.2, 0.22), HABIT, 10, 7), tube([(0, 1.12, -0.06), (0, 0.8, -0.24), (0, 0.4, -0.34)], [0.16, 0.2, 0.16], HABIT, seg=8, n=5)]
        n += [tube([(s * 0.24, 0.76, 0.02), (s * 0.24, 0.5, 0.22), (0, 0.56, 0.38)], [0.09, 0.08, 0.06], HABIT, seg=7, n=6) for s in (-1, 1)]
        n = [sculpt(n, HABIT, voxel=0.035, smooth=2, tris=760), ball((0, 0.99, 0.23), (0.1, 0.13, 0.04), VOID, 7, 5), tube([(0, 0.5, 0.42), (0, 0.6, 0.42), (0, 0.72, 0.42)], [0.045, 0.042, 0.038], SNOW, seg=6, n=2), ball((0, 0.8, 0.42), (0.04, 0.095, 0.04), TEAR, 6, 5)]
        n += [lathe([(0.62, 0), (0.5, 0.1), (0.3, 0.16)], SNOW, (0, 0, 0), 9, shape=lambda a, y: 1 + 0.12 * math.sin(a * 4))]
        out += many(n, (x, 0, z), yaw + PI, h)
    return out


# ---------- bờ sông ----------

def pile(x, z, top, r=0.11, lean=0.0, mat=None):
    return [tube([(x, -1.7, z), (x + lean * 0.5, (top - 1.7) / 2, z), (x + lean, top, z)], [r * 1.05, r, r * 0.92], mat or WET, seg=8, n=4, j=0.01), lathe([(r * 0.92, 0), (r * 0.7, 0.05)], DRIFT, (x + lean, top - 0.01, z), 8)]


def pier(k):
    """Mép cầu: đầu ván thò ra, xà dọc, cọc xuống nước; bản hai có thừng buộc, bản ba treo đèn nhỏ sát nước."""
    out = [box((0, -0.2, -0.02), (2.0, 0.2, 0.16), DRIFT, j=0.01, b=0.02), box((0, -0.5, -0.1), (2.0, 0.14, 0.12), WET, b=0.02)]
    x = -1.0
    while x < 0.98:
        w = min(ri(0.17, 0.27), 1.0 - x)
        l = ri(0.12, 0.34)
        out.append(box((x + w / 2, -0.035 + ri(-0.01, 0.012), l / 2 - 0.06), (w * 0.93, 0.07, l + 0.12), DRIFT, (ri(-0.03, 0.05), ri(-0.02, 0.02), 0), j=0.006, b=0.012))
        x += w
    out += pile(-0.72, 0.14, [0.34, 0.62, 0.5][k], 0.12, 0.02) + pile(0.72, 0.12, [0.12, 0.62, 0.86][k], 0.11, -0.03)
    out += [tube([(-0.72, -0.25, 0.1), (0, -0.85, 0.06), (0.72, -1.3, 0.1)], [0.05] * 3, WET, seg=5, n=2)]
    if k == 1:
        out += [tube([(-0.71, 0.5, 0.14), (-0.3, 0.32, 0.2), (0.1, 0.27, 0.2), (0.7, 0.5, 0.12)], [0.035] * 4, ROPE, seg=5, n=9)] + [lathe([(0.135, q - 0.05), (0.155, q), (0.135, q + 0.05)], ROPE, (s * 0.71, 0, 0.13), 8, caps=(False, False)) for s in (-1, 1) for q in (0.44, 0.52)]
    if k == 2:
        out += [tube([(0.69, 0.8, 0.12), (0.62, 0.82, 0.34), (0.6, 0.6, 0.42)], [0.03, 0.026, 0.014], DRIFT, seg=5, n=4), lathe([(0.09, 0.22), (0.15, 0.32), (0.16, 0.44), (0.09, 0.54)], PAPER, (0.6, 0, 0.42), 9), lathe([(0.1, 0.52), (0.06, 0.6), (0.02, 0.62)], DRIFT, (0.6, 0, 0.42), 8)]
    return out


def shore(k):
    """Bờ đá thấp quanh đảo: tảng bazan thoải xuống nước, lau khô."""
    out = [box((0, -0.45, -0.16), (2.0, 0.8, 0.3), BASALT, j=0.02, b=0.04, skip='y')]
    for i in range(6):
        x = -0.85 + i * 0.34
        out.append(rock((x, ri(-0.14, 0.0), ri(0.0, 0.12)), (ri(0.2, 0.32), ri(0.13, 0.22), ri(0.2, 0.3)), BASALT))
    for i in range(5):
        out.append(rock((ri(-0.9, 0.9), -0.5, ri(0.4, 0.8)), (ri(0.16, 0.34), ri(0.1, 0.22), ri(0.16, 0.3)), BASALT))
    if k:
        out += [tube([(x, -0.6, z), (x + ri(-0.05, 0.05), 0.1, z), (x + ri(-0.25, 0.25), ri(0.35, 0.75), z + ri(-0.05, 0.15))], [0.018, 0.014, 0.004], DRIFT, seg=4, n=4) for x, z in [(0.4 + ri(-0.25, 0.25), 0.55 + ri(-0.12, 0.12)) for _ in range(12)]]
    return out


def posts():
    """Cụm cọc trơ giữa sông, dấu một cây cầu cũ."""
    out = []
    for x, z, h, l in ((-0.5, -0.2, 1.1, 0.12), (0.45, 0.1, 0.7, -0.08), (0.1, -0.6, 1.5, 0.05), (-0.2, 0.6, 0.35, 0.2)):
        out += pile(x, z, h, ri(0.1, 0.15), l)
    return out + [box((-0.05, 0.75, -0.42), (1.3, 0.09, 0.2), DRIFT, (0.1, 0.35, 0.22), j=0.01, b=0.02), tube([(0.13, 1.2, -0.55), (0.3, 0.6, -0.2), (0.4, 0.55, 0.1)], [0.03] * 3, ROPE, seg=5, n=5)]


def crossing():
    """Bóng con đò trên sông: thân dài cong hai đầu, người lái đứng chống sào, đèn đỏ hổ phách ở mũi, vài bóng người ngồi. Mặt nước y = 0, mũi về +X."""
    L = 3.1
    def hull(s):
        def fn(u, v):
            t = v * 2 - 1
            w = 0.62 * (1 - abs(t) ** 2.6) * (0.45 + 0.55 * u)
            return (t * L, -0.25 + u * (0.62 + 0.95 * abs(t) ** 3.2), s * w)
        p = sheet(5, 16, fn, SHADE, 0.06, loc=lambda u, v: (v * 6, u, 0))
        if s < 0:
            p.f = [tuple(reversed(f)) for f in p.f]
        return p
    out = [hull(1), hull(-1), box((0, 0.1, 0), (4.4, 0.06, 0.9), SHADE, b=0.01)] + [box((x, 0.3, 0), (0.24, 0.06, 1.06), SHADE, b=0.01) for x in (-1.5, -0.6, 0.3, 1.2)]
    out += [tube([(s * 2.85, 1.0, 0), (s * 3.3, 1.7, 0), (s * 3.2, 2.25, 0), (s * 2.85, 2.35, 0)], [0.13, 0.1, 0.075, 0.03], SHADE, seg=7, n=9) for s in (-1, 1)]
    out += [tube([(2.85, 2.33, 0), (2.8, 2.0, 0)], [0.012, 0.012], SHADE, seg=4, n=2), lathe([(0.12, 0), (0.21, 0.12), (0.22, 0.3), (0.12, 0.42)], PAPER, (2.8, 1.56, 0), 10), lathe([(0.15, 0), (0.05, 0.1), (0.02, 0.13)], SHADE, (2.8, 1.97, 0), 9)]
    # Người lái: nón rộng, áo dài, sào
    m = [lathe([(0.4, 0.1), (0.3, 0.7), (0.24, 1.25), (0.3, 1.55), (0.13, 1.8)], KEEN, (-2.0, 0, 0), 14, shape=lambda a, y: folds(a, y, 6, 0.08)), ball((-1.96, 1.92, 0), (0.17, 0.2, 0.17), KEEN), tube([(-1.95, 1.52, 0.24), (-1.65, 1.35, 0.42), (-1.45, 1.6, 0.4)], [0.12, 0.1, 0.06], KEEN, seg=7, n=6), tube([(-1.95, 1.52, -0.2), (-1.6, 1.15, 0.1), (-1.5, 1.15, 0.38)], [0.12, 0.1, 0.06], KEEN, seg=7, n=6)]
    out += [sculpt(m, KEEN, voxel=0.05, smooth=1, tris=620), lathe([(0.52, 1.98), (0.3, 2.12), (0.03, 2.3)], SHADE, (-1.95, 0, 0), 14, caps=(True, True)), tube([(-1.9, -0.7, 0.75), (-1.5, 1.3, 0.42), (-1.1, 3.4, 0.06)], [0.035, 0.035, 0.03], DRIFT, seg=5, n=3)]
    for x, z, t in ((-1.05, 0.2, 0.9), (-0.3, -0.2, 1.0), (0.45, 0.18, 0.86), (1.1, -0.1, 0.95)):
        out += [lathe([(0.26 * t, 0.28), (0.22 * t, 0.62), (0.25 * t, 0.85), (0.09, 1.02)], KEEN, (x, 0, z), 9, shape=lambda a, y: folds(a, y, 5, 0.08)), ball((x + 0.05, 1.08 * t + 0.05, z), (0.15, 0.18, 0.15), KEEN, 8, 6)]
    return out


add('frost_weeper', weeper(), 0.95)
for k in range(3):
    add('hall_ferry_pier%d' % k, pier(k), 0.9)
for k in range(2):
    add('hall_ferry_shore%d' % k, shore(k), 0.8)
add('hall_ferry_posts', posts(), 0.8)
add('hall_ferry_shade', crossing(), 0.9)
done()
