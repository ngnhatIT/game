"""Hầm Mộ Malgrath, tầng 1 và 2. Tầng 1 (crypt1): nhà nguyện gạch, vòm nhọn, hốc hòm, nến. Tầng 2 (crypt2): cống ngập, đá khối thô, song sắt, xiềng, lồng treo, rễ.

Số đo theo _halls.py; vật mốc dựng đúng cỡ thật, chân y = 0. Chỗ cháy của nến phải khớp bảng `wicks` trong halls.js.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from mathutils import Matrix
from _halls import *

# ---------- Tầng 1: nhà nguyện ----------
CLAY = material('chapelbrick', (0.34, 0.165, 0.1), (0.2, 0.105, 0.075), 'brick', edge=(0.5, 0.3, 0.2), wear=0.45, moss=0.0, crack=0.25, bump=0.03, brick=(0.5, 0.17))
LOAF = material('loosebrick', (0.36, 0.17, 0.105), (0.2, 0.1, 0.07), edge=(0.55, 0.34, 0.24), wear=0.55, moss=0.0, crack=0.2, bump=0.02, vary=0.8)
ASHLAR = material('chapelstone', (0.42, 0.385, 0.33), (0.28, 0.255, 0.22), edge=(0.64, 0.6, 0.52), wear=0.6, moss=0.0, crack=0.4, bump=0.022)
DEAL = material('deal', (0.27, 0.165, 0.09), (0.13, 0.075, 0.045), 'wood', 0.75, edge=(0.5, 0.35, 0.21), wear=0.6, bump=0.014, vary=0.5)
WAX = material('chapelwax', (0.72, 0.62, 0.42), (0.55, 0.44, 0.27), 'flat', 0.45, wear=0.3, bump=0.006, vary=0.15, grime=0, glow=(0.36, 0.2, 0.06))
STUB = material('coldwax', (0.36, 0.32, 0.25), (0.24, 0.2, 0.15), 'flat', 0.6, wear=0.3, bump=0.006, vary=0.2)  # nến tắt trên mũ tường: không tự sáng
WOOL = material('pall', (0.2, 0.17, 0.16), (0.12, 0.1, 0.1), 'cloth', 0.95, edge=(0.4, 0.36, 0.32), wear=0.4, bump=0.012, vary=0.2)
PANE = material('chapelpane', (0.95, 0.5, 0.14), (0.7, 0.22, 0.06), 'glass', 0.3, scale=0.9)


UP = Matrix(((0, 0, 1), (-1, 0, 0), (0, 1, 0)))  # dựng đứng cái hòm đang nằm, nắp quay ra phòng


def tiny(mat):
    """Sọ nhỏ: chừng 45 tam giác, nửa bề cao 0,5."""
    dome, jaw = ball((0, 0.1, 0), (0.33, 0.36, 0.38), mat, seg=7, rings=5), box((0, -0.27, 0.13), (0.3, 0.3, 0.32), mat, skip='z')
    hole = lambda x, y, r, z: Piece([(x + math.cos(i * 1.257 + 0.3) * r, y + math.sin(i * 1.257 + 0.3) * r, z - abs(x) * 0.25) for i in range(5)], [(0, 1, 2, 3, 4)], VOID)
    return [dome, jaw, hole(-0.15, 0.02, 0.105, 0.42), hole(0.15, 0.02, 0.105, 0.42), hole(0, -0.16, 0.05, 0.31)]


def skull(c, s, yaw=0.0, pitch=0.0, mat=BONE):
    return many(tiny(mat), c, rot=R(0, yaw, 0) @ R(pitch, 0, 0), k=s * 2)


def limb(a, b, r=0.03, mat=BONE):
    """Xương ống: hai đầu phình."""
    a, b = V(a), V(b)
    side = (b - a).normalized().cross(V((0.01, 0.1, 1))).normalized() * r * 0.9
    out = [tube([a, a.lerp(b, 0.5), b], [r * 1.2, r * 0.75, r * 1.2], mat, seg=5, n=2)]
    return out + [ball(p + side * k, r * 1.5, mat, seg=5, rings=3) for p in (a, b) for k in (1, -1)]


def candle(c, h, r=0.05, mat=None):
    return [lathe([(r * 1.7, 0), (r * 1.15, 0.03), (r, h)], mat or WAX, c, 7)]


def coffin(L=1.7, W=0.62, H=0.42, lid=True, mat=None, turned=0.0, slide=0.0):
    """Hòm sáu cạnh nằm dọc trục X, đầu ở -X; đáy y = 0."""
    mat = mat or DEAL
    ring = [(-L / 2, W * 0.34), (-L * 0.24, W / 2), (L / 2, W * 0.27), (L / 2, -W * 0.27), (-L * 0.24, -W / 2), (-L / 2, -W * 0.34)]

    def slab(y0, y1, k, dx=0, dz=0, rot=0.0):
        cs, sn = math.cos(rot), math.sin(rot)
        pts = [(x * k * cs - z * k * sn + dx, x * k * sn + z * k * cs + dz) for x, z in ring]
        vs = [(x, y0, z) for x, z in pts] + [(x, y1, z) for x, z in pts]
        n = 6
        return Piece(vs, [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], mat, [(x, y, z) for x, y, z in vs])
    out = [slab(0, H, 0.96)]
    for x, w in ((-L * 0.24, W * 0.5), (L * 0.32, W * 0.35)):
        out += [box((x, H / 2, s * w), (0.05, H, 0.035), IRON, b=0.008) for s in (-1, 1)]
    if lid:
        out += [slab(H, H + 0.045, 1.04, 0, slide, turned), slab(H + 0.045, H + 0.085, 0.88, 0, slide, turned)]
        out += [box((-0.1 * L, H + 0.1, slide), (L * 0.62, 0.035, 0.07), IRON, (0, -turned, 0), b=0.01), box((-0.22 * L, H + 0.1, slide), (0.07, 0.035, W * 0.62), IRON, (0, -turned, 0), b=0.01)]
    else:
        out += [Piece([(x * 0.86, H + 0.004, z * 0.84) for x, z in ring], [tuple(reversed(range(6)))], VOID)]
    return out


def headon(x, y, z, w, h, mat=None):
    """Đầu hòm nhìn thẳng, thò ra khỏi hốc."""
    mat = mat or DEAL
    pts = [(-w / 2, 0), (w / 2, 0), (w / 2, h * 0.72), (w * 0.3, h), (-w * 0.3, h), (-w / 2, h * 0.72)]
    vs = [(x + a, y + b, z) for a, b in pts] + [(x + a, y + b, z - 0.18) for a, b in pts]
    out = [Piece(vs, [tuple(range(6))] + [(i + 1 if i < 5 else 0, i, i + 6, (i + 1) % 6 + 6) for i in range(6)], mat)]
    return out + [box((x, y + h * 0.45, z + 0.012), (0.045, h * 0.62, 0.03), IRON), box((x, y + h * 0.56, z + 0.012), (w * 0.4, 0.045, 0.03), IRON)]


def coping(y=3.27):
    return [box((0, y, 0.2), (2.0, 0.26, 0.36), ASHLAR, j=0.012, b=0.04, skip='z'), box((0, 0.17, 0.2), (2.0, 0.34, 0.34), ASHLAR, j=0.012, b=0.04, skip='z')]


def pointed(x, w, y0, spring, top, z=0.2, r=0.085):
    """Vòm nhọn mù: lòng tối, gờ đá, hàng gạch đứng bao ngoài."""
    m = lambda p: many(p, (x, 0, 0))
    out = m([plate(w, y0, spring, top, z - 0.02, VOID), arch_line(w + 0.02, y0, spring, top + 0.04, z + 0.03, r, ASHLAR, seg=6, n=14)])
    return out + [box((x, y0 - 0.05, z + 0.08), (w * 2 + 0.36, 0.12, 0.3), ASHLAR, j=0.01, b=0.03, skip='z')]


def chapel_wall(k):
    out = back(CLAY, d=0.2) + coping()
    if k == 0:  # đôi vòm nhọn mù
        for x in (-0.5, 0.5):
            out += pointed(x, 0.3, 0.75, 1.95, 2.75)
        out += [tube([(0, 0.75, 0.28), (0, 1.4, 0.3), (0, 1.95, 0.28)], [0.09, 0.06, 0.1], ASHLAR, seg=8, n=3), box((0, 3.0, 0.24), (0.34, 0.34, 0.1), ASHLAR, (0, 0, PI / 4), b=0.03, skip='z')]
    elif k == 1:  # ba tầng hốc xếp hòm
        for i, y in enumerate((0.5, 1.42, 2.34)):
            for x in (-0.5, 0.5):
                out += many([plate(0.38, 0, 0.42, 0.68, 0.205, VOID), arch_line(0.4, 0, 0.42, 0.72, 0.22, 0.045, LOAF, seg=5, n=10)], (x, y, 0))
                if (i, x) != (1, 0.5):
                    out += headon(x + ri(-0.03, 0.03), y + 0.02, 0.27 + ri(0, 0.12), 0.5, 0.46)
            out.append(box((0, y - 0.03, 0.23), (1.96, 0.08, 0.2), ASHLAR, j=0.008, b=0.02, skip='z'))
        out += skull((0.42, 1.55, 0.3), 0.13, 0.4) + limb((0.3, 1.46, 0.28), (0.72, 1.47, 0.32), 0.026)
    else:  # trụ ốp gạch bậc thang
        out += [box((0, 1.75, 0.24), (0.62, 2.9, 0.26), CLAY, skip='zyY'), box((0, 3.0, 0.32), (0.86, 0.22, 0.4), LOAF, j=0.01, b=0.03, skip='z'), box((0, 2.8, 0.28), (0.74, 0.2, 0.34), LOAF, j=0.01, b=0.03, skip='z'), box((0, 0.5, 0.3), (0.84, 0.36, 0.42), ASHLAR, j=0.012, b=0.04, skip='z')]
        for x in (-0.68, 0.68):
            out += pointed(x, 0.17, 1.0, 2.0, 2.45, r=0.055)
    return out


def chapel_art(k):
    out = back(CLAY, d=0.2) + coping()
    if k == 0:  # am thờ: thánh trùm khăn, núi nến
        out += [plate(0.72, 0.8, 2.0, 2.95, 0.205, VOID), arch_line(0.76, 0.8, 2.0, 3.05, 0.27, 0.13, ASHLAR, seg=7), box((0, 0.68, 0.36), (1.9, 0.22, 0.6), ASHLAR, j=0.01, b=0.04, skip='z'), box((0, 0.42, 0.3), (1.7, 0.34, 0.42), CLAY, skip='z')]
        b = [lathe([(0.3, 0.78), (0.24, 1.3), (0.22, 1.75), (0.1, 1.98)], ASHLAR, (0, 0, 0.36), 16, shape=lambda a, y: 1 + 0.09 * math.sin(a * 7), squash=0.7), ball((0, 2.1, 0.4), (0.13, 0.17, 0.14), ASHLAR), ball((0, 2.16, 0.33), (0.19, 0.22, 0.16), ASHLAR)]
        b += [tube([(s * 0.2, 1.78, 0.36), (s * 0.28, 1.45, 0.46), (s * 0.04, 1.55, 0.6)], [0.08, 0.075, 0.05], ASHLAR, seg=7, n=5) for s in (-1, 1)]
        out += [sculpt(b, ASHLAR, voxel=0.035, smooth=2, tris=620), lathe([(0.3, 0), (0.34, 0.03), (0.3, 0.06)], GOLD, (0, 2.2, 0.27), 16, (HALF, 0, 0), caps=(False, False))]
        for x, h in ((-0.78, 0.42), (-0.6, 0.26), (-0.45, 0.34), (0.46, 0.3), (0.62, 0.46), (0.8, 0.22)):  # khớp wicks
            out += candle((x, 0.79, 0.5), h, 0.055)
        out += [tube([(x, 0.8, 0.62), (x + 0.02, 0.7, 0.68), (x, 0.4, 0.67)], [0.05, 0.045, 0.012], WAX, seg=5, n=3) for x in (-0.72, -0.5, 0.55, 0.7)]
    elif k == 1:  # hòm dựng tựa tường, một chiếc hé nắp
        for x, a, lid in ((-0.52, 0.07, True), (0.5, -0.05, False)):
            out += many(coffin(1.95, 0.72, 0.34, lid), (x, 1.34, 0.26), rot=R(-0.08, 0, a) @ UP)
        out += skull((0.5, 1.98, 0.66), 0.13, -0.1, 0.15) + [s for i in range(4) for s in limb((0.34, 1.68 - i * 0.12, 0.62), (0.66, 1.68 - i * 0.12, 0.62), 0.018)] + limb((0.42, 1.2, 0.64), (0.4, 0.62, 0.62), 0.028) + limb((0.58, 1.2, 0.64), (0.6, 0.62, 0.62), 0.028)
        for x, h in ((-0.05, 0.3), (0.06, 0.18), (0.95, 0.24)):  # khớp wicks
            out += candle((x, 0.34, 0.55), h)
    return out


def chapel_low():
    return back(CLAY, 0.86) + [box((0, 0.9, 0.12), (2.0, 0.2, 0.36), ASHLAR, j=0.012, b=0.04, skip='z'), box((0, 0.13, 0.18), (2.0, 0.26, 0.26), ASHLAR, j=0.01, b=0.035, skip='z')] + [box((x, 0.5, 0.18), (0.3, 0.5, 0.06), VOID, skip='z') for x in (-0.6, 0, 0.6)]


def chapel_cap(k):
    """Mũ tường xây gạch nằm nghiêng."""
    out = [box((0, -0.09, 0), (1.03, 0.14, 1.03), CLAY, skip='y')]
    n = 6
    for i in range(n):
        for s in (-1, 1):
            if k == 2 and (i, s) in ((1, 1), (2, 1), (4, -1)):
                continue
            out.append(box((-0.5 + (i + 0.5) / n, 0.04 + ri(-0.012, 0.012), s * 0.25), (0.15, 0.16, 0.48), LOAF, (ri(-0.03, 0.03), ri(-0.05, 0.05), ri(-0.03, 0.03)), b=0.018, skip='y'))
    if k == 1:
        out += [p for x, z, h in ((-0.2, 0.1, 0.24), (0.02, -0.08, 0.34), (0.2, 0.12, 0.17)) for p in candle((x, 0.12, z), h, 0.05, STUB)]
    return out


def chapel_pillar(k):
    """Trụ gạch vuông bốn góc vát, đầu cột xây lấn dần; bản gãy phủ sáp nến."""
    h = 3.0 if k == 0 else 1.45
    out = [box((0, 0.13, 0), (1.66, 0.26, 1.66), ASHLAR, j=0.02, b=0.06, skip='y'), box((0, 0.34, 0), (1.4, 0.18, 1.4), ASHLAR, j=0.015, b=0.05, skip='y'), box((0, 0.4 + h / 2, 0), (0.94, h, 0.94), CLAY, b=0.0, skip='yY')]
    out += [box((sx * 0.45, 0.4 + h / 2, sz * 0.45), (0.2, h, 0.2), ASHLAR, j=0.008, b=0.05, skip='yY') for sx in (-1, 1) for sz in (-1, 1)]
    if k == 0:
        for i, w in enumerate((1.12, 1.3, 1.48)):
            out.append(box((0, 3.2 + i * 0.17, 0), (w, 0.17, w), LOAF if i % 2 == 0 else ASHLAR, j=0.012, b=0.03))
        out.append(box((0, 3.74, 0), (1.62, 0.16, 1.62), ASHLAR, j=0.02, b=0.05))
        for i in range(4):  # mỗi mặt một hốc nhọn
            out += many([plate(0.22, 0.9, 1.7, 2.15, 0.475, VOID), arch_line(0.25, 0.9, 1.7, 2.22, 0.49, 0.05, ASHLAR, seg=5, n=10), box((0, 0.86, 0.54), (0.62, 0.08, 0.2), ASHLAR, b=0.02)] + candle((-0.1, 0.9, 0.55), 0.2, 0.045) + candle((0.07, 0.9, 0.54), 0.13, 0.04), (0, 0, 0), i * HALF)
    else:
        for i in range(9):
            out.append(box((ri(-0.32, 0.32), 1.9 + ri(0, 0.22), ri(-0.32, 0.32)), (0.42, 0.17, 0.2), LOAF, (ri(-0.2, 0.2), ri(0, 3), ri(-0.2, 0.2)), b=0.02))
        for x, z, t in ((0.12, 0.2, 0.42), (-0.16, 0.1, 0.3), (0.3, -0.08, 0.24), (-0.02, -0.2, 0.36), (0.34, 0.3, 0.16)):  # khớp wicks
            out += candle((x, 2.05, z), t, 0.06)
        out += [tube([(math.cos(a) * 0.3, 2.06, math.sin(a) * 0.3), (math.cos(a) * 0.62, 1.9, math.sin(a) * 0.62), (math.cos(a) * 0.62, 1.35, math.sin(a) * 0.62)], [0.08, 0.075, 0.015], WAX, seg=5, n=5) for a in (0.7, 1.1, 0.2, 5.6)]
        out += [box((math.cos(a) * 0.95, 0.09, math.sin(a) * 0.95), (0.42, 0.17, 0.2), LOAF, (0.1, a * 2, 0.1), b=0.02) for a in (0.4, 1.3, 2.6, 4.0, 5.2)]
    return out


def chapel_coffin(k):
    """Hòm trên ngựa gỗ; bản hai chồng hai chiếc, nắp trên trượt ra."""
    horse = lambda x: [box((x, 0.36, 0), (0.12, 0.1, 0.94), DEAL, b=0.015)] + [box((x, 0.17, z), (0.09, 0.4, 0.09), DEAL, (z * -0.35, 0, 0), b=0.01) for z in (-0.38, 0.38)]
    out = horse(-0.55) + horse(0.55)
    if k == 0:
        out += many(coffin(1.86, 0.78, 0.44), (0, 0.41, 0))
        out.append(sheet(6, 8, lambda u, v: (0.18 + u * 0.42 + 0.02 * math.sin(v * 9), 0.95 - max(0, abs(v - 0.5) * 1.5 - 0.4) * 1.45, (v - 0.5) * 0.96 + 0.02 * math.sin(u * 8)), WOOL, 0.012))
    else:
        out += many(coffin(1.9, 0.8, 0.4), (0, 0.41, 0)) + many(coffin(1.72, 0.7, 0.36, True, turned=0.2, slide=0.13), (0.03, 0.9, -0.02), 0.07)
        out += skull((-0.62, 1.32, -0.24), 0.12, 0.6)
    return out


def chapel_rack():
    """Giá nến tròn ba tầng bằng sắt, sáp chảy thành nhũ."""
    out = [lathe([(0.56, 0), (0.54, 0.1), (0.36, 0.16)], ASHLAR, seg=8), lathe([(0.06, 0.12), (0.05, 0.8), (0.07, 1.6)], IRON, seg=8)]
    for i in range(4):
        a = i * HALF + PI / 4
        out.append(tube([(0, 0.6, 0), (math.cos(a) * 0.3, 0.3, math.sin(a) * 0.3), (math.cos(a) * 0.42, 0.14, math.sin(a) * 0.42)], [0.035, 0.03, 0.04], IRON, seg=5, n=5))
    for r, y, n in ((0.55, 0.85, 9), (0.36, 1.22, 6), (0.12, 1.55, 3)):
        out.append(lathe([(r - 0.09, y - 0.03), (r + 0.08, y - 0.03), (r + 0.09, y + 0.03), (r - 0.09, y + 0.03)], IRON, seg=14, caps=(False, False)))
        for i in range(n):
            a = i * 2 * PI / n + y
            out += candle((math.cos(a) * r, y + 0.03, math.sin(a) * r), 0.14 + 0.16 * ((i * 7) % 5) / 5, 0.045)
            if i % 2:
                out.append(tube([(math.cos(a) * (r + 0.07), y + 0.03, math.sin(a) * (r + 0.07)), (math.cos(a) * (r + 0.1), y - 0.06, math.sin(a) * (r + 0.1)), (math.cos(a) * (r + 0.09), y - 0.26, math.sin(a) * (r + 0.09))], [0.035, 0.03, 0.006], WAX, seg=4, n=3))
    return out


def chapel_torch():
    """Giá sắt hình thánh giá, ba cây nến; ngọn giữa ở gốc tọa độ."""
    out = [box((0, -0.45, -0.2), (0.12, 0.9, 0.05), IRON, b=0.01), box((0, -0.32, -0.19), (0.52, 0.1, 0.05), IRON, b=0.01), tube([(0, -0.6, -0.18), (0, -0.62, 0.0), (0, -0.44, 0.08)], [0.03, 0.03, 0.03], IRON, seg=5, n=5), box((0, -0.42, 0.06), (0.6, 0.04, 0.2), IRON, b=0.01)]
    return out + candle((0, -0.4, 0.07), 0.38, 0.06) + candle((-0.2, -0.4, 0.07), 0.24, 0.05) + candle((0.2, -0.4, 0.07), 0.2, 0.05) + [tube([(x, -0.4, 0.15), (x, -0.5, 0.17), (x, -0.68, 0.16)], [0.03, 0.025, 0.005], WAX, seg=4, n=3) for x in (-0.12, 0.1, 0.24)]


def coffin_lid():
    return many(coffin(1.6, 0.62, 0.02), (0, 0.0, 0), rot=R(0.05, 0.4, 0.04)) + [box((x, 0.03, z), (0.34, 0.05, 0.12), DEAL, (0, a, 0.05), b=0.01) for x, z, a in ((0.5, 0.55, 0.6), (-0.6, -0.5, -0.9))]


def altar():
    """Bàn thờ gạch ba vòm: cửa kính đỏ cam, thánh giá đóng đinh sắt, hòm dựng hai bên, dải nến."""
    out = [box((0, 2.3, 0.1), (5.9, 4.6, 0.3), CLAY, skip='zy')]
    out += [box((s * 2.86, 2.4, 0.3), (0.5, 4.8, 0.55), CLAY, skip='zy') for s in (-1, 1)] + [box((s * 1.0, 1.9, 0.32), (0.34, 3.8, 0.42), CLAY, skip='zy') for s in (-1, 1)]
    out += [prism((0, 4.55, 0.1), (3.2, 1.35, 0.34), CLAY), box((0, 4.55, 0.3), (6.1, 0.2, 0.7), ASHLAR, j=0.015, b=0.05, skip='z')]
    out += [box((s * 0.82, 5.2, 0.2), (1.95, 0.16, 0.5), ASHLAR, (0, 0, -s * 0.7), j=0.01, b=0.04) for s in (-1, 1)]
    out += [plate(0.78, 1.1, 2.9, 4.2, 0.262, PANE), arch_line(0.82, 1.1, 2.9, 4.3, 0.34, 0.13, ASHLAR, seg=7)] + [box((x, 2.4, 0.3), (0.06, 2.7, 0.06), IRON) for x in (-0.3, 0.3)] + [box((0, y, 0.3), (1.5, 0.05, 0.06), IRON) for y in (1.7, 2.4, 3.1)]
    for s in (-1, 1):
        out += many([plate(0.68, 0.9, 2.6, 3.6, 0.262, VOID), arch_line(0.72, 0.9, 2.6, 3.7, 0.33, 0.11, ASHLAR, seg=6)], (s * 1.93, 0, 0))
        out += many(coffin(2.2, 0.84, 0.36, s < 0), (s * 1.93, 2.05, 0.3), rot=R(-0.05, 0, s * 0.04) @ UP)
    out += skull((1.93, 2.85, 0.68), 0.15, -0.3, 0.2) + [q for i in range(4) for q in limb((1.72, 2.5 - i * 0.14, 0.66), (2.14, 2.5 - i * 0.14, 0.66), 0.02)]
    # Thánh giá trước cửa kính
    out += [box((0, 2.75, 0.62), (0.24, 3.0, 0.16), DEAL, j=0.01, b=0.02), box((0, 3.35, 0.64), (1.5, 0.24, 0.16), DEAL, (0, 0, 0.02), j=0.01, b=0.02)] + [cyl((x, y, 0.76), 0.05, 0.16, IRON, 6, (HALF, 0, 0)) for x, y in ((-0.6, 3.35), (0.6, 3.36), (0, 1.8))]
    out.append(sheet(10, 6, lambda u, v: ((u - 0.5) * 1.5, 3.5 - 0.5 * math.sin(u * PI) * (0.4 + v) - v * (0.45 + 0.35 * abs(u - 0.5) * 2), 0.78 + 0.05 * math.sin(u * 13)), WOOL, 0.015))
    # Bậc và bàn
    out += [box((0, 0.14, 0.62), (4.9, 0.28, 1.1), ASHLAR, j=0.015, b=0.05, skip='y'), box((0, 0.66, 0.5), (2.5, 0.8, 0.7), CLAY, skip='y'), box((0, 1.1, 0.52), (2.8, 0.14, 0.9), ASHLAR, j=0.012, b=0.04)]
    for x, y, h in ALTAR:
        out += candle((x, y, 0.82), h, 0.07)
    return out


ALTAR = [(-1.25, 1.17, 0.42), (-1.0, 1.17, 0.26), (-0.72, 1.17, 0.5), (0.7, 1.17, 0.34), (0.98, 1.17, 0.5), (1.24, 1.17, 0.24), (-2.2, 0.28, 0.5), (-1.9, 0.28, 0.32), (-1.6, 0.28, 0.6), (1.6, 0.28, 0.4), (1.9, 0.28, 0.62), (2.2, 0.28, 0.3)]

# ---------- Tầng 2: cống ngập ----------
BLOCK = material('sluiceblock', (0.23, 0.245, 0.235), (0.125, 0.14, 0.135), edge=(0.42, 0.44, 0.41), wear=0.5, moss=0.2, crack=0.45, bump=0.04)
RUST = material('chainrust', (0.17, 0.1, 0.06), (0.085, 0.055, 0.04), 'metal', 0.6, 0.4, edge=(0.42, 0.29, 0.19), wear=0.7, bump=0.01, radius=0.012, grime=0.3)
ROOT = material('sluiceroot', (0.25, 0.2, 0.14), (0.12, 0.092, 0.065), 'log', 0.85, edge=(0.46, 0.39, 0.29), wear=0.5, bump=0.02)
SODDEN = material('sodden', (0.14, 0.11, 0.075), (0.07, 0.055, 0.04), 'wood', 0.7, edge=(0.3, 0.26, 0.18), wear=0.5, moss=0.3, bump=0.018)
FOAM = material('spill', (0.32, 0.48, 0.47), (0.16, 0.3, 0.31), 'straw', 0.2, wear=0, bump=0.01, grime=0, vary=0.1, glow=(0.03, 0.1, 0.1))
PALE = material('drownbone', (0.42, 0.42, 0.33), (0.27, 0.28, 0.21), 'bone', 0.65, edge=(0.62, 0.62, 0.5), wear=0.5, bump=0.008, radius=0.01, vary=0.35, grime=0.4)


def blocks(keep=None, h=TALL):
    """Đá khối to thô, mỗi hàng cao hơn nửa thân người."""
    return back(BLOCK, h, 0.12) + courses(BLOCK, h, 0.82, 0.1, (0.8, 1.25), (0.1, 0.26), b=0.07, j=0.035, keep=keep)


def bars(x0, x1, y0, y1, z, n, r=0.038, mat=None):
    mat = mat or RUST
    out = [tube([(x, y0, z), (x + ri(-0.02, 0.02), (y0 + y1) / 2, z + ri(-0.02, 0.02)), (x, y1, z)], [r] * 3, mat, seg=6, n=2) for x in [x0 + (x1 - x0) * (i + 0.5) / n for i in range(n)]]
    return out + [box(((x0 + x1) / 2, y0 + (y1 - y0) * t, z), (x1 - x0, 0.07, 0.05), mat, b=0.01) for t in (0.22, 0.78)]


def bones_sitting(c, yaw=0.0, k=1.0):
    """Bộ xương ngồi bó gối."""
    p = skull((0, 0.78, 0.1), 0.14, 0.15, 0.35, PALE) + [tube([(0, 0.05, -0.12), (0, 0.4, -0.16), (0, 0.66, 0)], [0.05, 0.045, 0.035], PALE, seg=6, n=4)]
    for i in range(4):
        r, y = 0.17 - abs(i - 1.5) * 0.015, 0.3 + i * 0.09
        p.append(tube([(-r * 0.2, y, -0.16), (-r, y - 0.02, -0.04), (-r * 0.5, y - 0.05, 0.1), (r * 0.5, y - 0.05, 0.1), (r, y - 0.02, -0.04), (r * 0.2, y, -0.16)], [0.02] * 6, PALE, seg=4, n=9))
    for s in (-1, 1):
        p += limb((s * 0.1, 0.08, -0.05), (s * 0.16, 0.42, 0.26), 0.032, PALE) + limb((s * 0.16, 0.42, 0.26), (s * 0.13, 0.03, 0.32), 0.027, PALE) + limb((s * 0.18, 0.62, -0.08), (s * 0.26, 0.4, 0.12), 0.024, PALE) + limb((s * 0.26, 0.4, 0.12), (s * 0.04, 0.36, 0.33), 0.02, PALE)
    return many(p, c, yaw, k)


def birdcage(c, r=0.42, h=1.15, n=9, who=True):
    """Lồng sắt vòm, đáy ở c."""
    x, y, z = c
    out = [lathe([(r * 0.3, 0), (r, 0), (r * 1.04, 0.05), (r, 0.08)], RUST, c, 14, caps=(False, False)), cyl((x, y + 0.03, z), r * 0.97, 0.04, SODDEN, 12)]
    out += [lathe([(r, q - 0.025), (r * 1.05, q), (r, q + 0.025)], RUST, c, 14, caps=(False, False)) for q in (h * 0.42, h * 0.78)]
    for i in range(n):
        a = i * 2 * PI / n
        q = lambda k, t: (x + math.cos(a) * r * k, y + h * t, z + math.sin(a) * r * k)
        out.append(tube([q(1, 0), q(1.02, 0.5), q(1, 0.78), q(0.72, 0.95), q(0.08, 1.08)], [0.022] * 5, RUST, seg=4, n=6))
    out.append(lathe([(0.05, -0.01), (0.075, 0.03), (0.05, 0.07)], RUST, (x, y + h * 1.1, z), 8, (HALF, 0, 0), caps=(False, False)))
    return out + (bones_sitting((x, y + 0.05, z - 0.02), 0.5, 0.92) if who else [])


def sluice_wall(k):
    if k == 0:
        return blocks()
    if k == 1:  # ngục: chấn song, người tù còn ngồi trong
        inside = lambda x, y: abs(x) < 0.86 and 0.35 < y < 2.5
        out = blocks(lambda x, y: not inside(x, y))
        out += [box((0, 1.42, 0.13), (1.6, 2.1, 0.02), VOID, skip='z'), box((0, 2.62, 0.26), (2.0, 0.4, 0.4), BLOCK, j=0.03, b=0.07, skip='z'), box((0, 0.24, 0.26), (1.9, 0.34, 0.42), BLOCK, j=0.03, b=0.07, skip='z')]
        return out + [box((s * 0.87, 1.4, 0.24), (0.24, 2.1, 0.34), BLOCK, j=0.03, b=0.06, skip='z') for s in (-1, 1)] + bars(-0.76, 0.76, 0.4, 2.45, 0.34, 6) + many(bones_sitting((0, 0, 0)), (0.16, 0.4, 0.2), -0.3, 1.05)
    out = blocks()  # rễ phá vách đổ xuống
    for x, d, r in ((-0.72, 0.14, 0.12), (-0.2, -0.22, 0.17), (0.34, 0.2, 0.14), (0.8, -0.1, 0.09)):
        y = ri(0.0, 0.5)
        out.append(tube([(x, 3.55, 0.12), (x + d, 2.8, 0.46), (x - d * 0.6, 1.9, 0.44), (x + d * 1.3, 1.0, 0.5), (x + d * 0.4, y, 0.62)], [r, r * 0.95, r * 0.7, r * 0.5, r * 0.18], ROOT, seg=7, n=12, j=0.03))
        for t in (2.5, 1.5):
            out.append(tube([(x + d * 0.3, t, 0.44), (x + d * 0.3 + 0.28, t - 0.25, 0.5), (x + d * 0.3 + 0.22, t - 0.7, 0.42)], [r * 0.42, r * 0.3, 0.012], ROOT, seg=5, n=6))
    return out


def sluice_art(k):
    if k == 0:  # miệng cống tròn, nước đổ
        out = blocks(lambda x, y: math.hypot(x, y - 1.75) > 1.02)
        out += [cyl((0, 1.75, 0.13), 0.82, 0.02, VOID, 20, (HALF, 0, 0))]
        for i in range(14):
            a = i * 2 * PI / 14
            out.append(box((math.cos(a) * 0.95, 1.75 + math.sin(a) * 0.95, 0.27), (0.4, 0.32, 0.46), BLOCK, (0, 0, a + HALF), j=0.02, b=0.05, skip='z'))
        out += [tube([(x, 1.75 - math.sqrt(0.7 - x * x), 0.34), (x, 1.75, 0.35), (x, 1.75 + math.sqrt(0.7 - x * x), 0.34)], [0.045] * 3, RUST, seg=6, n=2) for x in (-0.55, -0.18, 0.18, 0.55)]
        out.append(sheet(8, 9, lambda u, v: ((u - 0.5) * (0.95 + 0.3 * v) + 0.03 * math.sin(v * 11 + u * 5), 1.05 - 1.02 * v ** 1.5, 0.42 + 0.34 * math.sin(min(1, v * 1.4) * HALF) + 0.05 * math.sin(u * 17)), FOAM, 0.0, loc=lambda u, v: (v * 1.2, u * 1.0, 0)))
        return out + [ball((x, 0.12, 0.82), (0.24, 0.1, 0.16), FOAM, seg=8, rings=5) for x in (-0.42, 0, 0.4)]
    if k == 1:  # người bị xích hai tay lên vách
        out = blocks()
        p = skull((0.05, 1.72, 0.2), 0.15, 0.25, 0.5, PALE) + [tube([(0, 0.88, 0.1), (0.01, 1.2, 0.08), (0, 1.55, 0.12)], [0.055, 0.045, 0.04], PALE, seg=6, n=4)]
        for i in range(5):
            r, y = 0.2 - abs(i - 1.8) * 0.018, 1.1 + i * 0.09
            p.append(tube([(-r * 0.2, y, 0.05), (-r, y - 0.03, 0.14), (-r * 0.45, y - 0.07, 0.27), (r * 0.45, y - 0.07, 0.27), (r, y - 0.03, 0.14), (r * 0.2, y, 0.05)], [0.022] * 6, PALE, seg=4, n=9))
        for s in (-1, 1):
            p += limb((s * 0.2, 1.5, 0.1), (s * 0.48, 1.68, 0.14), 0.028, PALE) + limb((s * 0.48, 1.68, 0.14), (s * 0.6, 2.1, 0.1), 0.024, PALE) + limb((s * 0.11, 0.88, 0.12), (s * 0.16, 0.45, 0.2), 0.036, PALE) + limb((s * 0.16, 0.45, 0.2), (s * 0.12, 0.05, 0.1), 0.03, PALE)
            p += [lathe([(0.06, -0.04), (0.08, 0), (0.06, 0.04)], RUST, (s * 0.6, 2.08, 0.1), 8, caps=(False, False))] + chain((s * 0.6, 2.14, 0.1), (s * 0.72, 2.85, 0.02), RUST, 0.055)
        return out + many(p, (0, 0, 0.3)) + [ball((s * 0.72, 2.92, 0.34), (0.11, 0.11, 0.08), RUST, seg=8, rings=5) for s in (-1, 1)]
    out = blocks()  # lồng treo trên tay sắt chìa ra
    out += [box((0, 3.0, 0.5), (0.13, 0.13, 0.74), SODDEN, b=0.02), tube([(0, 2.4, 0.26), (0, 2.6, 0.55), (0, 2.94, 0.72)], [0.04, 0.035, 0.03], RUST, seg=5, n=5)]
    return out + chain((0, 2.92, 0.66), (0, 2.42, 0.66), RUST, 0.05) + birdcage((0, 1.18, 0.62), 0.38, 1.08)


def sluice_low():
    out = blocks(None, 0.98)
    for i in range(3):
        x = -0.92 + i * 0.62
        out += chain((x, 0.72, 0.36), (x + 0.6, 0.72, 0.36), RUST, 0.06, 0.24)
    return out + [ball((x, 0.74, 0.34), 0.08, RUST, seg=7, rings=4) for x in (-0.92, -0.3, 0.32, 0.94)]


def sluice_cap(k):
    out = [box((0, -0.06, 0), (1.05, 0.26, 1.05), BLOCK, (ri(-0.03, 0.03), 0, ri(-0.03, 0.03)), j=0.05, b=0.09, skip='y')]
    if k == 1:
        out += [tube([(-0.55, 0.05, 0.3), (-0.15, 0.2, 0.08), (0.2, 0.15, -0.05), (0.56, 0.06, -0.3)], [0.1, 0.12, 0.1, 0.07], ROOT, seg=6, n=8), tube([(-0.1, 0.17, 0.08), (0.05, 0.14, 0.35), (0.2, 0.04, 0.55)], [0.07, 0.055, 0.03], ROOT, seg=5, n=5)]
    if k == 2:
        out += [rock((0.16, 0.14, 0.1), (0.36, 0.16, 0.3), BLOCK), rock((-0.3, 0.1, -0.24), 0.14, BLOCK)]
    return out


def sluice_pillar(k):
    """Trụ tròn béo quấn xích; bản hai là cột treo lồng."""
    if k == 1:
        out = [box((0, 0.16, 0), (1.5, 0.34, 1.5), BLOCK, j=0.04, b=0.1, skip='y'), box((-0.42, 1.75, -0.42), (0.26, 3.1, 0.26), SODDEN, (0.02, 0.1, -0.02), j=0.015, b=0.03), box((-0.06, 3.24, -0.06), (0.2, 0.22, 1.3), SODDEN, (0, PI / 4, 0), j=0.01, b=0.03)]
        out += [tube([(-0.4, 2.45, -0.4), (-0.2, 2.8, -0.2), (0.04, 3.14, 0.04)], [0.08, 0.075, 0.07], SODDEN, seg=6, n=4)]
        return out + chain((0.2, 3.12, 0.2), (0.2, 2.3, 0.2), RUST, 0.06) + birdcage((0.2, 0.85, 0.2), 0.5, 1.35, 10) + chain((-0.42, 1.5, -0.28), (-0.3, 0.36, 0.1), RUST, 0.055, 0.1)
    out = [box((0, 0.14, 0), (1.72, 0.3, 1.72), BLOCK, j=0.04, b=0.1, skip='y')]
    y = 0.28
    for i in range(6):
        h = 0.54
        r = 0.74 + ri(-0.03, 0.03)
        out.append(lathe([(r * 0.95, y), (r, y + 0.06), (r, y + h - 0.06), (r * 0.95, y + h)], BLOCK, (ri(-0.03, 0.03), 0, ri(-0.03, 0.03)), 14, shape=lambda a, q, s=i: 1 + 0.035 * math.sin(a * 5 + s * 2), caps=(False, i == 5), turn=i * 0.7))
        y += h
    out += [box((0, 3.62, 0), (1.66, 0.28, 1.66), BLOCK, j=0.04, b=0.09)] + [lathe([(0.77, q - 0.06), (0.8, q), (0.77, q + 0.06)], RUST, seg=16, caps=(False, False)) for q in (0.8, 2.95)]
    pts = [(math.cos(i * 0.55) * 0.83, 1.15 + i * 0.075, math.sin(i * 0.55) * 0.83) for i in range(20)]
    for a, b in zip(pts, pts[1:]):
        out += chain(a, b, RUST, 0.075)[:3]
    return out + [q for a in (0.5, 1.1) for q in chain((math.cos(a) * 0.82, 2.4, math.sin(a) * 0.82), (math.cos(a) * 0.86, 0.5, math.sin(a) * 0.86), RUST, 0.06)]


def sluice_box(k):
    """Cũi sắt nằm có người; bản hai là giàn kéo tay chân."""
    if k == 0:
        L, W, H = 0.9, 0.46, 0.92
        out = [box((0, 0.09, 0), (1.9, 0.18, 1.06), SODDEN, j=0.02, b=0.03, skip='y')]
        for y in (0.2, H * 0.6, H + 0.06):
            out += [box((0, y, s * W), (2 * L, 0.06, 0.05), RUST, b=0.01) for s in (-1, 1)] + [box((s * L, y, 0), (0.05, 0.06, 2 * W), RUST, b=0.01) for s in (-1, 1)]
        for x in [-L + i * 0.225 for i in range(9)]:
            out += [box((x, 0.58, s * W), (0.035, 0.84, 0.035), RUST) for s in (-1, 1)] + [box((x, H + 0.06, 0), (0.035, 0.035, 2 * W), RUST)]
        out += [box((s * L, 0.58, z), (0.035, 0.84, 0.035), RUST) for s in (-1, 1) for z in (-0.23, 0, 0.23)]
        return out + bones_sitting((-0.45, 0.18, -0.05), 1.2, 0.86) + [box((0.35, H + 0.12, 0.44), (0.2, 0.24, 0.12), RUST, b=0.02)] + skull((0.5, 0.28, 0.1), 0.12, 2, 0, PALE)
    out = [box((0, 0.62, s * 0.4), (1.8, 0.12, 0.14), SODDEN, j=0.01, b=0.02) for s in (-1, 1)] + [box((x, 0.32, z), (0.14, 0.66, 0.14), SODDEN, j=0.01, b=0.02, skip='y') for x in (-0.76, 0.76) for z in (-0.4, 0.4)]
    out += [box((x, 0.66, 0), (0.16, 0.05, 0.84), SODDEN, j=0.008, b=0.01) for x in (-0.5, -0.24, 0.02, 0.28, 0.54)]
    out += [cyl((s * 0.8, 0.8, 0), 0.11, 1.0, SODDEN, 9, (HALF, 0, 0)) for s in (-1, 1)] + [tube([(0.8 - math.cos(a) * 0.42, 0.8 - math.sin(a) * 0.42, 0.54), (0.8, 0.8, 0.55), (0.8 + math.cos(a) * 0.42, 0.8 + math.sin(a) * 0.42, 0.54)], [0.03, 0.04, 0.03], RUST, seg=5, n=2) for a in (0.5, 1.55, 2.6)]
    for z in (-0.22, 0.22):
        out += chain((-0.78, 0.88, z), (-0.46, 0.74, z * 0.7), RUST, 0.045) + chain((0.78, 0.88, z), (0.42, 0.74, z * 0.7), RUST, 0.045)
    out += skull((-0.3, 0.84, 0), 0.13, -HALF, -0.3, PALE) + [tube([(-0.18, 0.76, 0), (0.05, 0.75, 0), (0.2, 0.75, 0)], [0.04] * 3, PALE, seg=5, n=2)] + [q for s in (-1, 1) for q in limb((0.2, 0.75, s * 0.07), (0.62, 0.75, s * 0.15), 0.028, PALE)]
    return out + [tube([(-0.12 + i * 0.07, 0.72, -0.14), (-0.12 + i * 0.07, 0.86, 0), (-0.12 + i * 0.07, 0.72, 0.14)], [0.018] * 3, PALE, seg=4, n=5) for i in range(4)]


def sluice_basket():
    """Giỏ lửa treo xích dưới ba chân sắt; lửa ở 1,05."""
    out = [box((math.cos(a) * 0.55, 0.05, math.sin(a) * 0.55), (0.26, 0.12, 0.26), BLOCK, (0, a, 0), j=0.02, b=0.03, skip='y') for a in [0.5 + i * 2.094 for i in range(3)]]
    for i in range(3):
        a = 0.5 + i * 2.094
        out.append(tube([(math.cos(a) * 0.55, 0.06, math.sin(a) * 0.55), (math.cos(a) * 0.5, 0.75, math.sin(a) * 0.5), (math.cos(a) * 0.54, 1.25, math.sin(a) * 0.54)], [0.045, 0.04, 0.05], RUST, seg=6, n=4))
        out += chain((math.cos(a) * 0.52, 1.22, math.sin(a) * 0.52), (math.cos(a) * 0.34, 0.98, math.sin(a) * 0.34), RUST, 0.045)
    out += [lathe([(r - 0.02, y - 0.03), (r + 0.03, y), (r - 0.02, y + 0.03)], RUST, seg=12, caps=(False, False)) for r, y in ((0.36, 0.98), (0.31, 0.78), (0.2, 0.6))]
    out += [tube([(math.cos(a) * 0.36, 1.06, math.sin(a) * 0.36), (math.cos(a) * 0.32, 0.78, math.sin(a) * 0.32), (math.cos(a) * 0.05, 0.55, math.sin(a) * 0.05)], [0.02] * 3, RUST, seg=4, n=5) for a in [i * PI / 5 for i in range(10)]]
    return out + [rock((math.cos(i * 2.4) * 0.08 * math.sqrt(i), 0.84 + 0.02 * (i % 3), math.sin(i * 2.4) * 0.08 * math.sqrt(i)), 0.12, COAL) for i in range(9)]


def sluice_torch():
    out = [box((0, -0.5, -0.2), (0.26, 0.4, 0.06), RUST, b=0.015), tube([(0, -0.6, -0.18), (0, -0.6, 0.02), (0, -0.34, 0.08)], [0.04, 0.035, 0.03], RUST, seg=6, n=5)]
    out += [lathe([(r - 0.015, y - 0.02), (r + 0.02, y), (r - 0.015, y + 0.02)], RUST, (0, 0, 0.08), 9, caps=(False, False)) for r, y in ((0.15, -0.04), (0.12, -0.2))]
    out += [tube([(math.cos(a) * 0.16, 0.04, 0.08 + math.sin(a) * 0.16), (math.cos(a) * 0.12, -0.2, 0.08 + math.sin(a) * 0.12), (0, -0.33, 0.08)], [0.014] * 3, RUST, seg=4, n=4) for a in [i * PI / 3.5 for i in range(7)]]
    return out + [rock((0, -0.12, 0.08), 0.11, COAL)] + chain((0, -0.62, -0.05), (0.02, -1.1, -0.1), RUST, 0.045)


def culvert():
    """Miệng cổng tầng 2: vòng cống đá tròn, xích và rễ rủ; lòng thoáng hơn 1,9."""
    out = []
    for i in range(18):
        a = i * 2 * PI / 18 - HALF
        x, y = math.cos(a) * 2.22, 2.18 + math.sin(a) * 2.22
        if y < 0.2:
            continue
        out.append(box((x, y, 0), (0.74, 0.44, 0.78 + ri(-0.08, 0.08)), BLOCK, (0, 0, a + HALF), j=0.03, b=0.07))
    out += [box((s * 1.75, 0.18, 0), (1.0, 0.4, 0.95), BLOCK, j=0.03, b=0.08, skip='y') for s in (-1, 1)]
    out += [q for s, y in ((-1, 3.4), (1, 3.3)) for q in chain((s * 1.75, y + 0.45, 0.45), (s * 2.1, 1.5, 0.5), RUST, 0.085, 0.1)] + [ball((s * 1.75, 3.86, 0.42), 0.14, RUST, seg=8, rings=5) for s in (-1, 1)]
    for s, r in ((-1, 0.12), (1, 0.09)):
        out.append(tube([(s * 0.4, 4.72, 0.1), (s * 1.3, 4.5, 0.44), (s * 2.0, 3.7, 0.42), (s * 2.55, 2.4, 0.4), (s * 2.35, 0.9, 0.5), (s * 2.6, 0, 0.6)], [r, r * 1.1, r, r * 0.8, r * 0.6, 0.02], ROOT, seg=6, n=14, j=0.03))
    return out


def shackles():
    out = [lathe([(0.17, -0.03), (0.2, 0), (0.17, 0.03)], RUST, (0.35, 0.05, 0.1), 12, (0.1, 0, 0.1), caps=(False, False)), lathe([(0.17, -0.03), (0.2, 0), (0.17, 0.03)], RUST, (-0.4, 0.05, -0.15), 12, (-0.1, 0, 0.1), caps=(False, False)), ball((-0.05, 0.17, 0.4), 0.17, RUST, seg=10, rings=7)]
    pts = [(0.2, 0.05, 0.1), (0.05, 0.05, -0.12), (-0.15, 0.05, 0.05), (-0.25, 0.05, -0.1)]
    for a, b in list(zip(pts, pts[1:])) + [((-0.05, 0.06, 0.25), (0.1, 0.05, -0.02))]:
        out += chain(a, b, RUST, 0.05)
    return out


def rootmat():
    out = []
    for i in range(6):
        a = i * 1.05 + ri(-0.2, 0.2)
        d, w = V((math.cos(a), 0, math.sin(a))), V((-math.sin(a), 0, math.cos(a))) * ri(-0.3, 0.3)
        out.append(tube([d * 0.05 + V((0, 0.08, 0)), d * 0.4 + w + V((0, 0.1, 0)), d * 0.75 + V((0, 0.05, 0)), d * 1.0 + w + V((0, -0.02, 0))], [0.09, 0.065, 0.045, 0.012], ROOT, seg=5, n=7, j=0.02))
    return out


def sluicegate():
    """Van cống tròn cao gấp ba người: vành đá, cánh sắt đinh tán, tay quay, xích kéo và nước phun qua kẽ."""
    c = V((0, 2.5, 0))
    out = [box((0, 2.4, 0.1), (6.0, 4.8, 0.3), BLOCK, skip='zy')]
    for i in range(20):
        a = i * 2 * PI / 20
        x, y = math.cos(a) * 2.2, 2.5 + math.sin(a) * 2.2
        if y > 0.15:
            out.append(box((x, y, 0.42), (0.76, 0.56, 0.6), BLOCK, (0, 0, a + HALF), j=0.03, b=0.08, skip='z'))
    out += [box((s * 2.72, 0.9 + i * 1.15, 0.4), (0.7, 1.08, 0.5), BLOCK, j=0.04, b=0.09, skip='z') for s in (-1, 1) for i in range(4)] + [box((0, 5.0, 0.4), (4.4, 0.5, 0.6), BLOCK, j=0.03, b=0.09, skip='z')]
    disk = [lathe([(1.94, 0), (1.94, 0.12), (1.7, 0.2), (0, 0.24)], RUST, seg=28, caps=(False, False)), lathe([(1.72, 0.14), (1.78, 0.28), (1.62, 0.3), (1.58, 0.18)], IRON, seg=28, caps=(False, False)), lathe([(0.5, 0.2), (0.52, 0.42), (0.34, 0.52), (0.1, 0.56)], IRON, seg=16)]
    disk += [box((math.cos(a) * 1.05, 0.3, math.sin(a) * 1.05), (1.15, 0.16, 0.24), IRON, (0, -a, 0), b=0.03) for a in [i * PI / 4 for i in range(8)]]
    disk += [ball((math.cos(a) * 1.68, 0.32, math.sin(a) * 1.68), 0.07, IRON, seg=6, rings=4) for a in [i * PI / 12 for i in range(24)]]
    disk += [lathe([(0.98, 0.6), (1.06, 0.66), (0.98, 0.72), (0.92, 0.66)], RUST, seg=24, caps=(False, False))] + [tube([(0, 0.62, 0), (math.cos(a) * 0.5, 0.68, math.sin(a) * 0.5), (math.cos(a) * 1.0, 0.66, math.sin(a) * 1.0)], [0.07, 0.055, 0.06], RUST, seg=6, n=3) for a in [0.3 + i * PI / 2.5 for i in range(5)]]
    out += many(disk, c + V((0, 0, 0.24)), rot=R(HALF, 0, 0))
    for s in (-1, 1):
        out += chain((s * 2.35, 5.1, 0.78), (s * 1.7, 3.4, 0.62), RUST, 0.13, -0.05) + chain((s * 2.6, 4.9, 0.75), (s * 2.55, 0.8, 0.82), RUST, 0.12)
    for x, w in ((-1.15, 0.34), (0.1, 0.5), (1.2, 0.28)):  # nước xì qua mép dưới
        y0 = 2.5 - math.sqrt(1.9 ** 2 - x * x) + 0.1
        out.append(sheet(5, 7, lambda u, v, x=x, w=w, y0=y0: (x + (u - 0.5) * w * (1 + v * 0.9), y0 * (1 - v ** 1.4) + 0.02, 0.55 + 0.62 * math.sin(min(1, v * 1.25) * HALF) + 0.04 * math.sin(u * 14)), FOAM, 0.0, loc=lambda u, v: (v * 1.3, u, 0)))
        out.append(ball((x, 0.1, 1.2), (w * 1.1, 0.1, 0.22), FOAM, seg=8, rings=5))
    for x, d in ((-2.2, 0.3), (2.0, -0.35), (0.5, 0.2)):
        out.append(tube([(x, 5.4, 0.3), (x + d, 4.7, 0.85), (x + d * 1.6, 3.9, 0.7), (x + d * 1.2, 3.1, 0.75)], [0.15, 0.13, 0.08, 0.02], ROOT, seg=6, n=9, j=0.03))
    return out


for k in range(3):
    add('hall_crypt1_wall%d' % k, chapel_wall(k), 0.9, yaw=0)
    add('hall_crypt1_cap%d' % k, chapel_cap(k), 0.8)
    add('hall_crypt2_wall%d' % k, sluice_wall(k), 0.9, yaw=0)
    add('hall_crypt2_cap%d' % k, sluice_cap(k), 0.8)
    add('hall_crypt2_art%d' % k, sluice_art(k), 0.9, yaw=0)
for k in range(2):
    add('hall_crypt1_art%d' % k, chapel_art(k), 0.95, yaw=0)
    add('hall_crypt1_pillar%d' % k, chapel_pillar(k), 0.85)
    add('hall_crypt1_sarcophagus%d' % k, chapel_coffin(k), 0.95)
    add('hall_crypt2_pillar%d' % k, sluice_pillar(k), 0.85)
    add('hall_crypt2_sarcophagus%d' % k, sluice_box(k), 0.9)
add('hall_crypt1_low', chapel_low(), 0.6)
add('hall_crypt1_brazier', chapel_rack(), 1.0)
add('hall_crypt1_torch', chapel_torch(), 1.1)
add('hall_crypt1_lid', coffin_lid(), 0.9)
add('hall_crypt1_mark', altar(), 0.6, yaw=0)
add('hall_crypt2_low', sluice_low(), 0.6)
add('hall_crypt2_brazier', sluice_basket(), 1.0)
add('hall_crypt2_torch', sluice_torch(), 1.1)
add('hall_crypt2_arch', culvert(), 0.7)
add('hall_crypt2_shackles', shackles(), 1.0)
add('hall_crypt2_root', rootmat(), 0.9)
add('hall_crypt2_mark', sluicegate(), 0.6, yaw=0)
done()
