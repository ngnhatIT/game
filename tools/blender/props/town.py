"""Đạo cụ Thành Valdrak. Số đo khớp ô trong src/world/town.js; chỗ có lửa, khói khớp `lights`, `smoke` ở đó."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _kit import *

PLASTER = [material('plaster0', (0.42, 0.34, 0.24), (0.3, 0.235, 0.165), 'plaster', 0.92, edge=(0.5, 0.42, 0.32), wear=0.25, bump=0.02, vary=0.1),
           material('plaster1', (0.4, 0.28, 0.19), (0.27, 0.185, 0.125), 'plaster', 0.92, edge=(0.5, 0.4, 0.3), wear=0.25, bump=0.02, vary=0.1),
           material('plaster2', (0.36, 0.34, 0.29), (0.25, 0.235, 0.2), 'plaster', 0.92, edge=(0.5, 0.45, 0.38), wear=0.25, bump=0.02, vary=0.1)]
slate = lambda name, a, b, moss=0.55: material(name, a, b, 'slate', 0.72, edge=tuple(min(1, x * 2.3) for x in a), wear=0.45, moss=moss, bump=0.012, vary=0.75, grime=0.5)
SLATE = [slate('slate0', (0.125, 0.12, 0.15), (0.07, 0.068, 0.09)), slate('slate1', (0.235, 0.1, 0.06), (0.13, 0.055, 0.036)), slate('slate2', (0.115, 0.135, 0.135), (0.065, 0.078, 0.08))]
RUBBLE = material('rubble', (0.24, 0.215, 0.19), (0.15, 0.135, 0.125), 'brick', moss=0.45, bump=0.04, brick=(0.52, 0.27))
ASHLAR = material('ashlar', (0.3, 0.27, 0.235), (0.2, 0.18, 0.165), 'brick', moss=0.3, bump=0.035, brick=(0.95, 0.46), edge=(0.52, 0.48, 0.42), wear=0.6)
BRICK = material('brick', (0.24, 0.115, 0.07), (0.15, 0.075, 0.05), 'brick', moss=0.25, bump=0.03, brick=(0.36, 0.15))
PANE = material('pane', (1.0, 0.44, 0.1), (0.85, 0.26, 0.04), 'glass', 0.35, wear=0, grime=0, vary=0, bump=0.006, scale=1.5)
RED = material('redcloth', (0.27, 0.03, 0.022), (0.17, 0.018, 0.015), 'cloth', 0.95, edge=(0.42, 0.14, 0.09), wear=0.4, bump=0.01, vary=0.2)
CREAM = material('cream', (0.44, 0.36, 0.25), (0.32, 0.25, 0.17), 'cloth', 0.95, edge=(0.6, 0.52, 0.4), wear=0.3, bump=0.01, vary=0.2)
STRAW = material('straw', (0.46, 0.32, 0.12), (0.22, 0.14, 0.05), 'straw', 0.95, wear=0.1, bump=0.02, vary=0.5)
CUT = material('cut', (0.42, 0.29, 0.16), (0.3, 0.19, 0.1), 'wood', 0.85, wear=0.2, bump=0.01, vary=0.4)


def quoins(x, z, y0, y1, sx, sz, mat=CLEAN, w=0.62, h=0.32):
    """Đá góc nhà so le, thò ra khỏi tường."""
    out, y, i = [], y0, 0
    while y < y1 - 0.1:
        k = h * ri(0.85, 1.15)
        a, b = (w, w * 0.6) if i % 2 else (w * 0.6, w)
        out.append(box((x - sx * (a / 2 - 0.08), y + k / 2, z - sz * (b / 2 - 0.08)), (a, k * 0.95, b), mat, (0, ri(-0.03, 0.03), 0), j=0.012))
        y, i = y + k, i + 1
    return out


def beam(a, b, w, t, mat=OAK, j=0.014, skip=''):
    """Thanh gỗ từ a tới b trên mặt tường hướng +Z."""
    a, b = V(a), V(b)
    d = b - a
    return box((a + b) / 2, (d.length, w, t), mat, (0, 0, math.atan2(d.y, d.x)), j=j, skip=skip + 'z')


def arch_pts(w, h, n=5):
    """Nửa phải vòm nhọn: điểm từ chân tới đỉnh, gốc giữa ngưỡng."""
    spring = h - w * 0.866
    return [(w / 2, 0), (w / 2, spring)] + [(math.cos(a) * w - w / 2, spring + math.sin(a) * w) for a in [PI / 3 * i / n for i in range(1, n + 1)]]


def arch_fill(w, h, z, mat, grow=0.0):
    r = [(x + grow, y) for x, y in arch_pts(w, h)]
    ring = [V((x, y, z)) for x, y in r] + [V((-x, y, z)) for x, y in reversed(r[:-1])]
    n = len(ring) // 2
    f = [(0, 1, len(ring) - 2, len(ring) - 1)] + [(i, i + 1, len(ring) - 2 - i, len(ring) - 1 - i) for i in range(1, n - 1)] + [(n - 1, n, n + 1)]
    return Piece(ring, f, mat, [(p.y, p.x, 0) for p in ring])


def arch_stones(w, h, thick, deep, z, mat, y=0.0, jut=0.0):
    """Khung vòm nhọn xếp từng viên đá, đá khóa ở đỉnh."""
    out, spring = [], h - w * 0.866
    n = max(2, round(spring / 0.42))
    for s in (-1, 1):
        for i in range(n):
            k = thick * (1.12 if i % 2 else 0.94)
            out.append(box((s * (w / 2 + k / 2), y + (i + 0.5) * spring / n, z), (k, spring / n * 0.965, deep), mat, j=0.01, skip='z'))
        m = max(3, round(w * 1.05 / 0.4))
        for i in range(m):
            a, r = (i + 0.5) / m * PI / 3, w + thick / 2
            out.append(box((s * (math.cos(a) * r - w / 2), y + spring + math.sin(a) * r, z), (thick, r * PI / 3 / m * 0.965, deep), mat, (0, 0, s * a), j=0.01, skip='z'))
    out.append(box((0, y + h + thick * 0.55, z + 0.04 + jut), (thick * 0.9, thick * 1.5, deep + 0.06), mat, j=0.02, b=0.03))
    return out


def door(w, h, z=0.0, thick=0.26):
    out = arch_stones(w, h, thick, 0.34, z + 0.12, CLEAN)
    x, k = -w / 2, 0
    n = max(4, round(w / 0.24))
    leaf = arch_fill(w, h, z + 0.05, OAK)
    out.append(leaf)
    pts = arch_pts(w, h, 8)
    top = lambda q: next((y0 + (y1 - y0) * (x0 - abs(q)) / max(1e-6, x0 - x1) for (x0, y0), (x1, y1) in zip(pts, pts[1:]) if x1 <= abs(q) <= x0 and x0 != x1), h)
    for i in range(n):
        q = (i + 0.5) / n * w - w / 2
        out.append(box((q, top(abs(q) + w / n / 2) / 2, z + 0.08), (w / n * 0.93, top(abs(q) + w / n / 2) - 0.02, 0.07), PLANK, j=0.006, skip='zy'))
    for y in (0.42, h * 0.58):
        out.append(box((-0.06, y, z + 0.135), (w * 0.86, 0.09, 0.03), IRON, (0, 0, ri(-0.012, 0.012)), skip='z'))
        for i in range(4):
            out.append(ball((-0.4 * w + i * w * 0.23, y, z + 0.155), 0.03, IRON, seg=5, rings=3))
    out.append(ball((w * 0.3, h * 0.4, z + 0.16), (0.055, 0.055, 0.045), GOLD, seg=8, rings=5))
    out.append(box((0, 0.09, z + 0.36), (w + 0.55, 0.18, 0.62), CLEAN, j=0.02, b=0.03))
    return out


def window(x, y, w, h, shut=True):
    """Cửa sổ khung gỗ, kính ghép, bậu thò ra, cánh chớp xệ."""
    out = [box((x, y, 0.03), (w, h, 0.02), PANE, skip='zxXyY')]
    for s in (-1, 1):
        out.append(box((x + s * w / 2, y, 0.08), (0.12, h + 0.16, 0.18), OAK, j=0.01, skip='z'))
        out.append(box((x, y + s * h / 2, 0.09), (w + 0.3, 0.13, 0.2 if s > 0 else 0.3), OAK, (0, 0, ri(-0.02, 0.02)), j=0.01, skip='z'))
        if shut:
            a = s * ri(0.12, 0.5)
            for i in range(2):
                out.append(box((x + s * (w / 2 + 0.17 + i * 0.2), y + ri(-0.02, 0.02) - (0.03 if s > 0 else 0), 0.12 + (i + 0.5) * 0.2 * abs(math.sin(a))), (0.19, h * 0.98, 0.045), PLANK, (0, -a, s * 0.025), j=0.008))
            out.append(box((x + s * (w / 2 + 0.27), y + h * 0.28, 0.17 + 0.1 * abs(math.sin(a))), (0.38, 0.06, 0.03), IRON, (0, -a, s * 0.025)))
    out.append(box((x, y, 0.07), (0.05, h, 0.06), OAK, skip='z'))
    out.append(box((x, y + h * 0.08, 0.07), (w, 0.05, 0.06), OAK, skip='zxX'))
    return out


def tiles(half, top, pitch, depth, side, mat, over=0.4, row=0.44, wide=0.42, sag=0.1, holes=0.03):
    """Mái ngói xếp lớp: mỗi hàng là một dải răng cưa, viên lệch nhau; sống mái võng giữa."""
    run = (half + over) / math.cos(pitch)
    cs, sn = math.cos(pitch), math.sin(pitch)
    rows, cols = round(run / row), round(depth / wide)
    step, out = run / rows, []
    dip = lambda z: -sag * math.cos(z / depth * PI) ** 2
    pt = lambda d, off, z: V((side * (d * cs + off * sn), top - d * sn + off * cs + dip(z), z))
    vs, fs, loc = [], [], []
    for r in range(rows):
        shift = 0.5 if r % 2 else 0.0
        for c in range(cols + 1):
            z0, z1 = max(0, c - shift) / cols, min(cols, c + 1 - shift) / cols
            if z1 <= z0 + 0.1 / cols or rng.random() < holes:
                continue
            z0, z1 = (z0 - 0.5) * depth + 0.012, (z1 - 0.5) * depth - 0.012
            d0, d1 = r * step - 0.04, (r + 1) * step + ri(0.0, 0.07)
            o, tilt = 0.05 + ri(0, 0.035), ri(-0.02, 0.02)
            k = len(vs)
            q = [pt(d0, o - 0.03, z0), pt(d0, o - 0.03, z1), pt(d1, o + 0.045 + tilt, z0), pt(d1, o + 0.045 - tilt, z1), pt(d1 - 0.01, o - 0.05, z0), pt(d1 - 0.01, o - 0.05, z1)]
            vs += q
            jit = V((ri(-9, 9), ri(-9, 9), 0))
            loc += [V((d0, z0, 0)) + jit, V((d0, z1, 0)) + jit, V((d1, z0, 0)) + jit, V((d1, z1, 0)) + jit, V((d1, z0, 1)) + jit, V((d1, z1, 1)) + jit]
            f = [(k, k + 2, k + 3, k + 1), (k + 2, k + 4, k + 5, k + 3)]
            fs.append((f if side > 0 else [tuple(reversed(x)) for x in f], jit))
    # Mỗi viên một `seed` để màu chênh nhau: tách thành từng khối.
    for i, (f, _) in enumerate(fs):
        b = i * 6
        out.append(Piece(vs[b:b + 6], [tuple(x - b for x in q) for q in f], mat, loc[b:b + 6]))
    return out, dip


def roof(W, eave, pitch, D, side, mat, over=0.4, sag=0.1, trim=OAK):
    half, top = W / 2, eave + W / 2 * math.tan(pitch)
    out, dip = tiles(half, top, pitch, D, side, mat, over, sag=sag)
    run = half + over
    for s in (-1, 1):
        # Lớp ván dưới ngói; mái khuất chỉ cần tấm này để đổ bóng.
        lift = 0.04 if s != side else 0
        out.append(sheet(1, 4, lambda u, v: ((s * run * (u if s > 0 else 1 - u)), top - run * (u if s > 0 else 1 - u) * math.tan(pitch) + lift + dip((v - 0.5) * D), (v - 0.5) * D), mat if s != side else OAK, thick=0.12))
        # Diềm đầu hồi
        a, b = V((0, top + 0.06, D / 2 + 0.03)), V((s * (run + 0.06), top - run * math.tan(pitch) + 0.02, D / 2 + 0.03))
        d = b - a
        out.append(box((a + b) / 2, (d.length, 0.3, 0.1), trim, (0, 0, math.atan2(d.y, d.x) if s > 0 else math.atan2(-d.y, -d.x)), j=0.02))
    # Ngói nóc
    n = round(D / 0.42)
    for i in range(n):
        z = ((i + 0.5) / n - 0.5) * D
        out.append(lathe([(0.17 * ri(0.94, 1.08), -D / n * 0.56), (0.15, D / n * 0.56)], mat, (0, top + 0.03 + dip(z) + ri(0, 0.02), z), 6, (PI / 2, 0, 0), caps=(True, True)))
    out.append(lathe([(0.05, 0), (0.075, 0.12), (0.03, 0.2), (0.06, 0.32), (0.0, 0.62)], IRON, (0, top + 0.12, D / 2), 6, caps=(False, False)))
    return out, top, dip


def chimney(x, y0, y1, z, w, mat=RUBBLE):
    out = [lathe([(w * 0.78, y0), (w * 0.7, y1 - 0.25)], mat, (x, 0, z), 4, turn=PI / 4, caps=(False, True))]
    for k, y in ((0.86, y1 - 0.2), (0.96, y1 - 0.06)):
        out.append(box((x, y, z), (w * k * 1.35, 0.14, w * k * 1.35), CLEAN, j=0.02))
    for dx in (-0.17, 0.17):
        out.append(lathe([(0.12, 0), (0.1, 0.24), (0.125, 0.27), (0.125, 0.33), (0.06, 0.33)], BRICK, (x + dx * w / 0.8, y1, z + dx * 0.4), 8, caps=(False, True)))
    return out


def house(W, D, side, wall, tile, yaw, plain=False, lean=0.03):
    eave, pitch = 3.1, 0.9
    rise, tan = W / 2 * math.tan(pitch), math.tan(pitch)
    out = [box((0, 0.5, 0), (W + 0.18, 1.0, D + 0.18), RUBBLE, skip='y'), box((0, 2.05, 0), (W, 2.1, D), wall, skip='yY')]
    jut = 0.0 if plain else 0.3
    out.append(prism((0, eave, jut / 2), (W, rise, D + jut), wall))
    f = D / 2
    out += quoins(side * W / 2 + side * 0.09, f + 0.09, 0, 1.06, side, 1) + quoins(-side * W / 2 - side * 0.09, f + 0.09, 0, 1.06, -side, 1)
    # Mặt đầu hồi
    face = []
    n = max(2, round(W / 1.7))
    door_x = -W * 0.2 * side
    for i in range(n + 1):
        x = (i / n - 0.5) * (W - 0.16)
        if not plain and abs(x - door_x) < 0.85 and i not in (0, n):
            continue
        face.append(beam((x, 1.0, 0.05), (x + ri(-0.05, 0.05), eave, 0.05), 0.2, 0.16))
    face.append(beam((-W / 2 - 0.06, 1.1, 0.07), (door_x - 0.72, 1.07, 0.07), 0.2, 0.2) if not plain else beam((-W / 2, 1.1, 0.07), (W / 2, 1.07, 0.07), 0.2, 0.2))
    if not plain:
        face.append(beam((door_x + 0.72, 1.08, 0.07), (W / 2 + 0.06, 1.1, 0.07), 0.2, 0.2))
    gap = (W - 0.16) / n
    for s in (-1, 1):
        x = s * (W / 2 - 0.12)
        if not plain and abs(x - s * gap * 0.8 - door_x) < 0.95:
            continue
        face.append(beam((x, eave - 0.1, 0.05), (x - s * gap * 0.82, 1.2, 0.05), 0.15, 0.12))
    if not plain:
        face += door_at(door_x, 1.15, 2.35)
        face += window(-door_x * 1.1, 1.98, 0.98, 0.95)
    out += at(face, (0, 0, f))
    # Đầu hồi đua ra trên hàng đầu dầm
    g = [beam((-W / 2 - 0.12, eave + 0.02, 0.06), (W / 2 + 0.12, eave - 0.03, 0.06), 0.28, 0.24, j=0.025)]
    if jut:
        for i in range(n * 2 + 1):
            g.append(box(((i / n / 2 - 0.5) * (W - 0.2), eave - 0.18, -0.08), (0.17, 0.17, 0.46), OAK, j=0.015))
    hi = 0.42 if plain else 0.5
    g += [beam((-W / 2 * (1 - hi), eave + rise * hi, 0.05), (W / 2 * (1 - hi), eave + rise * hi + 0.03, 0.05), 0.2, 0.15), beam((0, eave + rise * hi, 0.05), (0, eave + rise * 0.93, 0.05), 0.18, 0.14)]
    for s in (-1, 1):
        g.append(beam((s * 0.62, eave, 0.05), (s * 0.55, eave + rise * hi, 0.05), 0.17, 0.14))
        a, b = (s * W * 0.33, eave + 0.05, 0.04), (s * 0.66, eave + rise * hi - 0.1, 0.04)
        g.append(beam(a, b, 0.14, 0.11) if s > 0 else beam(b, a, 0.14, 0.11))
    if not plain:
        g += window(0, eave + 0.86, 0.72, 0.86, shut=False)
    out += at(g, (0, 0, f + jut))
    # Mặt hiên dưới mái
    flank, m = [], max(2, round(D / 1.9))
    for i in range(m + 1):
        flank.append(beam(((i / m - 0.5) * (D - 0.16), 1.0, 0.05), ((i / m - 0.5) * (D - 0.16) + ri(-0.05, 0.05), eave, 0.05), 0.19, 0.16))
    flank += [beam((-D / 2, 1.1, 0.07), (D / 2, 1.06, 0.07), 0.2, 0.2), beam((-D / 2, eave - 0.12, 0.06), (D / 2, eave - 0.08, 0.06), 0.22, 0.18)]
    for s in (-1, 1):
        flank.append(beam((s * (D / 2 - 0.15), eave - 0.15, 0.05), (s * (D / 2 - D / m * 0.85), 1.2, 0.05), 0.14, 0.12))
    k = max(1, int(D / 3.6))
    for i in range(k):
        flank += window(((i + 0.5) / k - 0.5) * D + (0.95 if m % 2 == 0 and k == 1 else 0), 2.02, 0.9, 0.9)
    out += at(flank, (side * W / 2, 0, 0), side * PI / 2)
    tl, top, dip = roof(W, eave, pitch, D + jut + 0.8, side, tile)
    out += at(tl, (0, 0, jut / 2))
    if not plain:
        # Cửa sổ mái
        dz, dx = D * 0.16, W * 0.27
        y = top - dx * tan
        dorm = [box((0, 0.1, -0.55), (1.15, 1.3, 1.5), wall, skip='yz'), prism((0, 0.72, -0.5), (1.3, 0.62, 1.7), wall)]
        dorm += window(0, 0.2, 0.62, 0.7, shut=False)
        dorm = at(dorm, (0, 0, 0.35))
        cap, _, _ = roof(1.2, 0.72, 0.78, 2.2, 1, tile, over=0.16, sag=0.02)
        extra, _ = tiles(0.6, 0.72 + 0.6 * math.tan(0.78), 0.78, 2.2, -1, tile, 0.16, sag=0.02)
        dorm += at(cap + extra, (0, 0, -0.35))
        out += at(dorm, (side * dx, y + 0.3, dz), side * PI / 2)
        out += chimney(side * W * 0.24, top - 2.4, top + 1.02, -D * 0.28, 0.8)
    # Nghiêng ngả: càng lên cao càng xô, tường phình nhẹ.
    a, b = ri(-1, 1) * lean, (0.6 + ri(0, 0.4)) * lean * rng.choice((-1, 1))
    for p in out:
        p.move(lambda v: V((v.x + a * max(0, v.y - 1) + 0.05 * math.sin(v.z * 0.9 + W) * min(1, max(0, v.y - 0.8)), v.y + 0.02 * math.sin(v.x * 1.3 + D) * (v.y > 1), v.z + b * max(0, v.y - 1) * 0.6)))
    return out


def door_at(x, w, h):
    return at(door(w, h), (x, 0, 0))


def lantern():
    out = [box((0, 0.1, 0), (0.56, 0.2, 0.56), DARK, j=0.02, b=0.05), box((0, 0.29, 0), (0.4, 0.2, 0.4), STONE, j=0.015, b=0.05)]
    out.append(tube([(0, 0.35, 0), (0.03, 1.2, 0.01), (-0.02, 2.1, 0), (0, 3.05, 0)], [0.075, 0.06, 0.06, 0.05], OAK, seg=6, n=6))
    for y in (0.55, 1.6, 2.6):
        out.append(cyl((0.02 if y < 2 else 0, y, 0), 0.085, 0.07, IRON, 8))
    out.append(lathe([(0.075, 3.0), (0.09, 3.08), (0.04, 3.14), (0.0, 3.42)], IRON, (0, 0, 0), 6, caps=(False, False)))
    out.append(tube([(0, 2.72, 0), (0.16, 2.92, 0), (0.36, 2.98, 0), (0.5, 2.88, 0), (0.45, 2.78, 0)], [0.028, 0.028, 0.026, 0.022, 0.018], IRON, seg=5, n=10))
    out.append(tube([(0.02, 2.45, 0), (0.18, 2.6, 0), (0.24, 2.88, 0)], [0.022, 0.02, 0.018], IRON, seg=5, n=5))
    c = 0.45
    out += [lathe([(0.27, 2.5), (0.2, 2.57), (0.09, 2.64), (0.05, 2.72), (0.0, 2.78)], IRON, (c, 0, 0), 6, caps=(True, False)), lathe([(0.12, 2.04), (0.2, 2.1), (0.21, 2.15)], IRON, (c, 0, 0), 6, caps=(True, True))]
    out.append(lathe([(0.145, 2.15), (0.175, 2.5)], PANE, (c, 0, 0), 6, caps=(False, False)))
    for i in range(6):
        a = i * PI / 3
        out.append(box((c + math.cos(a) * 0.17, 2.32, math.sin(a) * 0.17), (0.03, 0.37, 0.03), IRON, (0, -a, 0)))
    return out


def barrel():
    prof = [(0.29, 0), (0.33, 0.02), (0.375, 0.28), (0.395, 0.52), (0.375, 0.76), (0.33, 1.02), (0.3, 1.04), (0.29, 0.98), (0.0, 0.98)]
    ridge = lambda a, y: 1 - 0.022 * (abs(math.sin(a * 7)) < 0.25)
    out = [lathe(prof, PLANK, seg=14, shape=ridge, caps=(False, False))]
    for y, r in ((0.12, 0.357), (0.32, 0.39), (0.7, 0.39), (0.9, 0.36)):
        out.append(lathe([(r, y), (r + 0.006, y + 0.035), (r, y + 0.07)], IRON, seg=14, caps=(False, False)))
    out.append(cyl((0.12, 1.0, 0.05), 0.04, 0.05, OAK, 6))
    return out


GLASS_B = material('glass_b', (0.12, 0.22, 1.0), (0.42, 0.12, 0.8), 'glass', 0.3, wear=0, grime=0, vary=0, bump=0.006)
GLASS_R = material('glass_r', (1.0, 0.16, 0.06), (1.0, 0.5, 0.1), 'glass', 0.3, wear=0, grime=0, vary=0, bump=0.006)
VIOLET = material('violet', (0.115, 0.042, 0.17), (0.06, 0.02, 0.1), 'cloth', 0.95, edge=(0.3, 0.17, 0.36), wear=0.5, bump=0.014, vary=0.25)
VIOLET2 = material('violet2', (0.05, 0.022, 0.08), (0.03, 0.012, 0.05), 'cloth', 0.95, edge=(0.2, 0.12, 0.25), wear=0.5, bump=0.014, vary=0.25)
GILT = material('gilt', (0.36, 0.215, 0.065), (0.2, 0.11, 0.035), 'cloth', 0.8, edge=(0.6, 0.42, 0.18), wear=0.5, bump=0.01, vary=0.2)
BLUE = material('bluecloth', (0.035, 0.1, 0.125), (0.022, 0.062, 0.08), 'cloth', 0.95, edge=(0.14, 0.24, 0.27), wear=0.4, bump=0.01, vary=0.2)
SACK = material('sack', (0.33, 0.25, 0.155), (0.21, 0.15, 0.09), 'cloth', 0.95, edge=(0.46, 0.37, 0.24), wear=0.4, bump=0.02, vary=0.35, scale=1.6)
LEATHER = material('leather', (0.17, 0.085, 0.045), (0.09, 0.045, 0.026), 'metal', 0.7, edge=(0.36, 0.22, 0.13), wear=0.5, bump=0.006)
WATER = material('water', (0.012, 0.03, 0.04), (0.008, 0.02, 0.028), 'flat', 0.08, wear=0, grime=0, vary=0, bump=0.004)
ORB = material('orb', (0.3, 0.16, 0.5), (0.3, 0.16, 0.5), 'flat', 0.1, wear=0, grime=0, vary=0, bump=0.001, glow=(0.42, 0.2, 1.0))
BREW = material('brew', (0.05, 0.2, 0.06), (0.05, 0.2, 0.06), 'flat', 0.2, wear=0, grime=0, vary=0, bump=0.02, glow=(0.06, 0.62, 0.14))
RUG = material('rug', (0.12, 0.05, 0.13), (0.08, 0.03, 0.1), 'cloth', 0.95, wear=0, bump=0.01, glow=(0.05, 0.018, 0.07), vary=0.1)
HOT = material('hot', (0.5, 0.15, 0.03), (0.5, 0.15, 0.03), 'flat', 0.6, wear=0, grime=0, vary=0, glow=(1.0, 0.3, 0.04))
WAX = material('wax', (0.5, 0.42, 0.28), (0.4, 0.32, 0.2), 'flat', 0.5, wear=0.3, bump=0.006, vary=0.2, grime=0.2)
EARTH = material('earth', (0.075, 0.048, 0.03), (0.04, 0.026, 0.018), 'stone', 0.98, wear=0, bump=0.05, vary=0.1, grime=0.2, scale=1.5)
LEAF = material('leaf', (0.12, 0.2, 0.06), (0.05, 0.1, 0.035), 'cloth', 0.75, edge=(0.3, 0.38, 0.16), wear=0.6, bump=0.008, vary=0.5, grime=0.3)
GOURD = material('gourd', (0.5, 0.19, 0.035), (0.33, 0.1, 0.025), 'bone', 0.55, edge=(0.7, 0.36, 0.1), wear=0.35, bump=0.006, vary=0.4, grime=0.4)
CLAY = material('clay', (0.3, 0.15, 0.085), (0.2, 0.095, 0.055), 'flat', 0.7, edge=(0.5, 0.32, 0.2), wear=0.4, bump=0.01, vary=0.6)
DYES = [material('dye%d' % i, c, c, 'flat', 0.15, wear=0, grime=0, vary=0.3, bump=0.001, glow=tuple(x * 0.55 for x in c)) for i, c in enumerate(((0.9, 0.04, 0.03), (0.06, 0.16, 0.95), (0.08, 0.7, 0.18), (0.55, 0.08, 0.75)))]
FRUIT = [material('fruit%d' % i, c, tuple(x * 0.55 for x in c), 'flat', 0.5, edge=tuple(min(1, x * 1.6) for x in c), wear=0.4, vary=0.5, bump=0.004) for i, c in enumerate(((0.42, 0.035, 0.02), (0.5, 0.2, 0.03), (0.13, 0.24, 0.05), (0.42, 0.26, 0.11)))]


def lancet(x, y, w, h, glass, stone=CLEAN):
    out = [arch_fill(w, h, 0.03, glass)] + arch_stones(w, h, 0.2, 0.34, 0.1, stone)
    out += [box((0, h * 0.46, 0.08), (0.07, h * 0.9, 0.1), stone, skip='zyY'), box((0, h * 0.4, 0.08), (w, 0.06, 0.08), IRON, skip='zxX'), box((0, -0.1, 0.16), (w + 0.6, 0.18, 0.42), stone, j=0.015, skip='z')]
    return at(out, (x, y, 0))


def spire(c, r, h, mat, seg=8, knobs=True):
    """Chóp nhọn hơi loe chân, gờ sống có mấu lá và chóp sắt."""
    x, y, z = c
    out = [lathe([(r * 1.12, y - 0.12), (r, y), (r * 0.62, y + h * 0.33), (r * 0.27, y + h * 0.7), (0.02, y + h)], mat, (x, 0, z), seg, turn=PI / seg, caps=(True, False))]
    if knobs:
        for i in range(seg):
            for k in (0.18, 0.42, 0.66):
                a = PI / seg + i * 2 * PI / seg
                q = r * (1 - k * 1.13 if k < 0.35 else 0.62 * (1 - (k - 0.33) * 1.5)) + 0.02
                out.append(ball((x + math.cos(a) * q, y + h * k, z + math.sin(a) * q), (0.055 + r * 0.03,) * 3, CLEAN, seg=5, rings=3))
    out += [ball((x, y + h, z), 0.05 + r * 0.035, GOLD, seg=6, rings=4), lathe([(0.03, y + h), (0.0, y + h + 0.3 + r * 0.22)], IRON, (x, 0, z), 5, caps=(False, False))]
    return out


def pinnacle(x, y, z, w, h):
    return [box((x, y + h * 0.2, z), (w, h * 0.4, w), CLEAN, j=0.01), box((x, y + h * 0.41, z), (w * 1.25, 0.09, w * 1.25), DARK, j=0.01),
            lathe([(w * 0.6, y + h * 0.43), (w * 0.2, y + h * 0.8), (0.0, y + h)], DARK, (x, 0, z), 4, turn=PI / 4, caps=(False, False))]


def buttress(x, z, yaw, h):
    out = [box((0, h * 0.24, 0.26), (0.66, h * 0.48, 0.72), ASHLAR, skip='yz'), box((0, h * 0.66, 0.16), (0.56, h * 0.42, 0.5), ASHLAR, skip='yz')]
    out += [box((0, h * 0.5, 0.33), (0.74, 0.1, 0.66), CLEAN, (0.62, 0, 0), j=0.01), box((0, h * 0.895, 0.2), (0.64, 0.1, 0.56), CLEAN, (0.62, 0, 0), j=0.01), box((0, 0.2, 0.34), (0.84, 0.4, 0.84), DARK, j=0.015, b=0.05, skip='y')]
    return at(out, (x, 0, z), yaw)


def chapel():
    cx, W, D, eave, pitch = 2.0, 7.4, 10.6, 4.4, 1.0
    rise, front = W / 2 * math.tan(pitch), D / 2 + 0.5
    out = [box((0.2, 0.18, 0), (11.5, 0.36, 11.85), DARK, j=0.0, b=0.1, skip='y')]
    out += [box((cx, eave / 2 + 0.1, 0.5), (W, eave - 0.2, D), ASHLAR, skip='yY'), prism((cx, eave, 0.5), (W, rise, D), ASHLAR)]
    rf, top, dip = roof(W, eave, pitch, D + 0.35, 1, SLATE[0], over=0.32, sag=0.16, trim=CLEAN)
    out += at(rf, (cx, 0, 0.5))
    f = [box((0, 0.42, 0.55), (3.7, 0.2, 1.1), CLEAN, j=0.02, b=0.04, skip='y'), box((0, 0.28, 0.8), (4.3, 0.18, 1.3), DARK, j=0.02, b=0.04, skip='y')]
    for i in range(3):
        f += at(arch_stones(1.9 + i * 0.44, 3.3 + i * 0.42, 0.24, 0.3, 0.1 + i * 0.13, (CLEAN, DARK, CLEAN)[i]), (0, 0.45, 0))
    f += at(door(1.9, 3.0, 0.0, 0.2), (0, 0.45, 0))
    # Gờ mái cửa nhọn
    for s in (-1, 1):
        a, b = V((s * 1.95, 3.15, 0.3)), V((0, 5.5, 0.3))
        d = b - a
        f.append(box((a + b) / 2, (d.length + 0.16, 0.2, 0.5), CLEAN, (0, 0, math.atan2(d.y, d.x) if s < 0 else math.atan2(-d.y, -d.x)), j=0.01))
        for k in (0.25, 0.5, 0.75):
            p = a.lerp(b, k)
            f.append(ball((p.x + s * 0.12, p.y + 0.12, 0.42), 0.11, CLEAN, seg=5, rings=4))
        f += lancet(s * 2.55, 1.35, 0.72, 2.3, GLASS_B)
        f += buttress(s * 3.62, 0, 0, 5.0) + pinnacle(s * 3.62, 5.0, 0.12, 0.5, 2.2)
    # Cửa hoa hồng
    y, r = eave + 2.05, 1.18
    f.append(cyl((0, y, 0.04), r, 0.05, GLASS_R, 20, (PI / 2, 0, 0), caps=(False, True)))
    for i in range(20):
        a = (i + 0.5) / 20 * 2 * PI
        f.append(box((math.cos(a) * (r + 0.13), y + math.sin(a) * (r + 0.13), 0.1), (0.3, 2 * PI * r / 20 * 1.08, 0.34), CLEAN if i % 2 else DARK, (0, 0, a), j=0.01, skip='z'))
    for i in range(8):
        a = i * PI / 4
        f.append(box((math.cos(a) * 0.7, y + math.sin(a) * 0.7, 0.09), (0.9, 0.075, 0.12), CLEAN, (0, 0, a), skip='zxX'))
        f.append(lathe([(0.24, -0.05), (0.28, 0.0), (0.24, 0.05)], CLEAN, (math.cos(a + PI / 8) * 0.8, y + math.sin(a + PI / 8) * 0.8, 0.09), 8, (PI / 2, 0, 0), caps=(False, False)))
    f.append(lathe([(0.2, -0.06), (0.27, 0.0), (0.2, 0.06)], CLEAN, (0, y, 0.1), 10, (PI / 2, 0, 0), caps=(False, False)))
    f += [box((0, eave + rise + 0.95, 0), (0.15, 1.5, 0.15), GOLD, b=0.03), box((0, eave + rise + 1.2, 0), (0.85, 0.15, 0.15), GOLD, b=0.03), box((0, eave - 0.04, 0.12), (W * 0.99, 0.2, 0.34), CLEAN, j=0.01, skip='z')]
    out += at(f, (cx, 0, front))
    s_ = []
    for i in range(4):
        x = (i - 1.5) * 2.6
        if i < 3:
            s_ += lancet(x + 1.3, 1.35, 0.95, 2.65, (GLASS_B, PANE, GLASS_R)[i])
        s_ += buttress(x, 0, 0, 4.3)
    s_.append(box((0, eave - 0.12, 0.16), (D, 0.24, 0.4), CLEAN, j=0.015, skip='z'))
    out += at(s_, (cx + W / 2, 0, 0.5), PI / 2)
    t = [box((0, 4.1, 0), (3.4, 7.8, 3.4), ASHLAR, skip='yY')]
    for y in (0.55, 4.35, 7.85):
        t.append(box((0, y, 0), (3.75, 0.28, 3.75), CLEAN, j=0.015, b=0.06))
    for x in (-1, 1):
        for z in (-1, 1):
            t += quoins(x * 1.74, z * 1.74, 0.7, 7.6, x, z, CLEAN, 0.7, 0.42) if x + z > -2 else []
            t += pinnacle(x * 1.6, 7.95, z * 1.6, 0.46, 2.1)
    t += spire((0, 8.0, 0), 1.75, 4.9, SLATE[0])
    for yaw in (0, PI / 2):
        t += at(lancet(0, 1.5, 0.85, 2.2, PANE) + lancet(0, 5.0, 1.15, 2.3, GLASS_R if yaw else PANE), (1.7 if yaw else 0, 0, 0 if yaw else 1.7), yaw)
    return out + at(t, (-3.7, 0, 3.4))


def gate():
    w, h = 4.0, 5.2
    spring, out = h - w * 0.866, []
    pts = arch_pts(w, h, 8)
    # Tường quanh vòm: hai mảng viền theo đúng đường cong vòm.
    for s in (-1, 1):
        ring = [(s * x, y) for x, y in pts] + [(0, 6.7), (s * 2.95, 6.7), (s * 2.95, 0)]
        vs = [V((x, y, z)) for z in (0.68, -0.9) for x, y in ring]
        n = len(ring)
        front = tuple(range(n))
        f = [front if s < 0 else tuple(reversed(front)), tuple(i + n for i in (reversed(front) if s < 0 else front))]
        f += [((i, i + n, i + n + 1, i + 1) if s < 0 else (i, i + 1, i + n + 1, i + n)) for i in range(len(pts) - 1)]
        out.append(Piece(vs, f, ASHLAR))
    out += arch_stones(w, h, 0.42, 0.42, 0.72, CLEAN) + at(arch_stones(w - 0.05, h - 0.04, 0.22, 0.3, 0.3, DARK), (0, 0, 0))
    out.append(arch_fill(w, h, -0.62, OAK))
    top = lambda q: next((y0 + (y1 - y0) * (x0 - abs(q)) / max(1e-6, x0 - x1) for (x0, y0), (x1, y1) in zip(pts, pts[1:]) if x1 <= abs(q) <= x0 and x0 != x1), h)
    for i in range(12):
        x = (i + 0.5) / 12 * w - w / 2
        out.append(box((x, top(abs(x) + 0.16) / 2, -0.55), (w / 12 * 0.95, top(abs(x) + 0.16), 0.12), PLANK, j=0.008, skip='yz'))
    for y in (0.55, 1.75, 2.95):
        for s in (-1, 1):
            out.append(box((s * 1.0, y, -0.46), (1.86, 0.17, 0.06), IRON, (0, 0, ri(-0.01, 0.01)), j=0.006, skip='z'))
            for i in range(5):
                out.append(lathe([(0.055, 0), (0.0, 0.07)], IRON, (s * (0.25 + i * 0.38), y, -0.43), 4, (PI / 2, 0, 0), caps=(False, False)))
    for s in (-1, 1):
        out.append(lathe([(0.14, -0.02), (0.17, 0.0), (0.14, 0.02), (0.11, 0.0), (0.14, -0.02)], GOLD, (s * 0.34, 1.32, -0.4), 10, (PI / 2, 0, 0), caps=(False, False)))
    # Song sắt kéo lên nửa chừng
    for i in range(-3, 4):
        x = i * 0.55
        out += [box((x, (2.65 + top(abs(x) + 0.05)) / 2, 0.1), (0.11, top(abs(x) + 0.05) - 2.65, 0.11), IRON), lathe([(0.0, 2.3), (0.1, 2.62), (0.08, 2.7)], IRON, (x, 0, 0.1), 4, turn=PI / 4, caps=(False, False))]
    for y in (2.95, 3.55, 4.15):
        k = min(1.85, next((x for x, q in reversed(pts) if q <= y), 1.9)) if y > spring else 1.9
        out.append(box((0, y, 0.12), (k * 1.96, 0.1, 0.09), IRON))
    for s in (-1, 1):
        x = s * 3.85
        t = [lathe([(1.28, 0), (1.22, 0.55), (1.05, 0.7), (1.0, 4.45)], ASHLAR, seg=8, turn=PI / 8, caps=(False, False)), lathe([(1.0, 4.4), (1.14, 4.5), (1.14, 4.72), (1.0, 4.82)], CLEAN, seg=8, turn=PI / 8, caps=(False, False)),
             lathe([(0.98, 4.8), (0.98, 7.2), (1.3, 7.5), (1.3, 7.95)], ASHLAR, seg=8, turn=PI / 8)]
        for i in range(8):
            a = i * PI / 4
            t.append(box((math.cos(a) * 1.17, 7.28, math.sin(a) * 1.17), (0.32, 0.3, 0.2), CLEAN, (0, -a, 0), j=0.01))
            t.append(box((math.cos(a) * 1.13, 8.16, math.sin(a) * 1.13), (0.28, 0.5, 0.52), CLEAN, (0, -a, 0), j=0.02))
        for y, yaw in ((5.6, 0), (5.6, PI / 2), (1.9, PI / 2)):
            t += at([box((0, 0, 0), (0.14, 0.95, 0.03), PANE, skip='z')] + [box((q * 0.14, 0, 0.04), (0.13, 1.1, 0.14), CLEAN, j=0.008, skip='z') for q in (-1, 1)], (0.93 * math.sin(yaw), y, 0.93 * math.cos(yaw)), yaw)
        t += spire((0, 8.35, 0), 1.18, 3.0, SLATE[0], knobs=False)
        t.append(tube([(-0.72, 4.36, 1.12), (0, 4.38, 1.13), (0.72, 4.36, 1.12)], [0.045, 0.045, 0.045], GOLD, seg=6, n=3))
        out += at(t, (x, 0, 0))
    out.append(box((0, 6.72, -0.1), (6.0, 0.3, 1.95), CLEAN, j=0.02, b=0.05))
    for i in range(-2, 3):
        out += [box((i * 1.22, 7.2, 0.6), (0.74, 0.72, 0.5), ASHLAR, j=0.03), box((i * 1.22, 7.6, 0.6), (0.86, 0.12, 0.62), CLEAN, j=0.02)]
    for i in range(9):
        out.append(box(((i - 4) * 0.64, 6.42, 0.76), (0.28, 0.3, 0.32), CLEAN, j=0.012, skip='z'))
    # Khiên huy hiệu: con mắt canh hầm mộ
    out += at([Piece([(x, y, z) for z in (-0.09, 0.09) for x, y in ((-0.56, 0.5), (0.56, 0.5), (0.52, -0.05), (0, -0.72), (-0.52, -0.05))], [(5, 9, 8, 7, 6)] + [(i, i + 5, (i + 1) % 5 + 5, (i + 1) % 5) for i in range(5)], RED),
               lathe([(0.2, 0), (0.24, 0.05), (0.18, 0.07)], GOLD, (0, 0.05, 0.09), 14, (PI / 2, 0, 0), caps=(False, False), squash=1), ball((0, 0.05, 0.12), (0.1, 0.1, 0.05), GOLD, seg=8, rings=5)]
              + [box((math.cos(a) * 0.36, 0.05 + math.sin(a) * 0.36, 0.1), (0.2, 0.035, 0.03), GOLD, (0, 0, a)) for a in [i * PI / 4 + PI / 8 for i in range(8)]], (0, 6.0, 1.02))
    return out


def sword(x, z, h, lean=0.0, tint=STEEL):
    m = R(-0.1, 0, lean)
    pcs = [Piece([(-0.055, 0.12, 0), (0, 0.12, 0.016), (0.055, 0.12, 0), (0, 0.12, -0.016), (-0.045, h * 0.8, 0), (0, h * 0.8, 0.014), (0.045, h * 0.8, 0), (0, h * 0.8, -0.014), (0, 0.0, 0)],
                 [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (8, 1, 0), (8, 2, 1), (8, 3, 2), (8, 0, 3)], tint),
           box((0, h * 0.81, 0), (0.32, 0.055, 0.07), GOLD, j=0.006), cyl((0, h * 0.9, 0), 0.026, h * 0.16, LEATHER, 6), ball((0, h * 0.995, 0), 0.045, GOLD, seg=6, rings=4)]
    return at(pcs, (x, 0.16, z), rot=m)


def anvil(c, s=1.0):
    y = V(c)
    prof = [(-0.42, 0.18), (-0.28, 0.2), (0.3, 0.2), (0.46, 0.13), (0.72, 0.02)]
    top = Piece([(x, q, z * k) for x, k in prof for q, z in ((0.9, -1), (1.05, -1), (1.05, 1), (0.9, 1))], [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(4) for j in range(4)] + [(3, 2, 1, 0), (16, 17, 18, 19)], STEEL)
    out = [lathe([(0.42, 0), (0.37, 0.12), (0.35, 0.55)], OAK, seg=10, shape=lambda a, q: 1 + 0.04 * math.sin(a * 3)), cyl((0, 0.45, 0), 0.375, 0.05, IRON, 10),
           lathe([(0.3, 0.55), (0.28, 0.62), (0.15, 0.72), (0.14, 0.8), (0.22, 0.9)], STEEL, seg=4, turn=PI / 4, squash=0.75), top]
    return at(out, y, scale=s)


def forge():
    out = []
    for i in range(8):
        for k in range(10):
            if rng.random() < 0.06:
                continue
            out.append(box((-2.6 + i * 0.74 + ri(-0.03, 0.03), 0.02 + ri(-0.015, 0.015), -3.55 + k * 0.79), (0.7, 0.1, 0.74), DARK, (0, ri(-0.03, 0.03), 0), j=0.03, skip='yxz'))
    # Lò
    out += [box((-1.9, 0.46, -1.5), (1.9, 0.92, 2.5), RUBBLE, skip='y')] + quoins(-0.95, -0.25, 0.05, 0.9, 1, 1, CLEAN, 0.5, 0.29) + quoins(-0.95, -2.75, 0.05, 0.9, 1, -1, CLEAN, 0.5, 0.29)
    for i in range(5):
        out.append(box((-0.98, 0.99, -2.55 + i * 0.52), (0.34, 0.16, 0.5), CLEAN, j=0.02, b=0.03))
        out.append(box((-2.72, 0.99, -2.55 + i * 0.52), (0.3, 0.16, 0.5), CLEAN, j=0.02))
    for i in range(4):
        out += [box((-2.5 + i * 0.46, 0.99, -0.36), (0.44, 0.16, 0.3), CLEAN, j=0.02, b=0.03), box((-2.5 + i * 0.46, 0.99, -2.66), (0.44, 0.16, 0.3), CLEAN, j=0.02)]
    bed = ball((-1.8, 0.93, -1.5), (0.78, 0.2, 1.0), COAL, seg=12, rings=6, j=0.05)
    out += [bed] + [rock((-1.8 + math.cos(i * 2.4) * 0.17 * math.sqrt(i), 1.08 - i * 0.006, -1.5 + math.sin(i * 2.4) * 0.2 * math.sqrt(i)), 0.13, COAL) for i in range(14)]
    for z in (-2.62, -0.38):
        out += [box((-2.52, 1.62, z), (0.5, 1.14, 0.42), CLEAN, j=0.02, b=0.04), box((-2.3, 2.26, z), (0.95, 0.2, 0.5), DARK, j=0.02, b=0.03)]
    out.append(box((-2.78, 1.7, -1.5), (0.2, 1.6, 2.3), BRICK, skip='x'))
    hood = Piece([(-2.85, 2.35, -2.8), (-1.35, 2.35, -2.8), (-1.35, 2.35, -0.2), (-2.85, 2.35, -0.2), (-2.75, 3.6, -1.95), (-1.85, 3.6, -1.95), (-1.85, 3.6, -1.05), (-2.75, 3.6, -1.05)],
                 [(0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0), (0, 1, 2, 3)], BRICK)
    out += [hood, box((-2.1, 2.36, -1.5), (1.65, 0.16, 2.75), OAK, j=0.02), box((-1.62, 3.0, -1.5), (0.07, 1.4, 0.09), IRON, (0, 0, 0.38))]
    out += chimney(-2.3, 3.45, 5.12, -1.5, 0.72, BRICK)
    # Ống bễ da
    for s, y in ((1, 0.86), (-1, 1.32)):
        out.append(box((-2.0, y, 0.5), (0.8, 0.06, 1.3), PLANK, (0.0 if s > 0 else 0.16, 0, 0), j=0.01, b=0.02))
    out.append(lathe([(0.52, 0.88), (0.58, 0.95), (0.5, 1.02), (0.57, 1.09), (0.49, 1.16), (0.54, 1.24), (0.46, 1.32)], LEATHER, (-2.0, 0, 0.5), 10, squash=1.35, caps=(False, False)))
    out += [box((-2.0, 0.42, 0.5), (0.75, 0.84, 0.9), OAK, j=0.02), tube([(-1.6, 1.4, 1.0), (-1.2, 1.55, 1.2), (-0.9, 1.35, 1.3)], [0.04, 0.035, 0.03], OAK, seg=6, n=4), tube([(-2, 1.05, -0.1), (-1.95, 1.0, -0.4)], [0.1, 0.06], IRON, seg=7, n=2)]
    # Mái che
    for z in (0.62, 3.65):
        out += [box((-0.9, 1.45, z), (0.22, 2.9, 0.22), OAK, (0, 0, ri(-0.02, 0.02)), j=0.02), box((-0.9, 0.1, z), (0.42, 0.22, 0.42), DARK, j=0.02, b=0.04)]
        out.append(beam((-0.9, 2.3, z), (-1.55, 2.95, z), 0.12, 0.12))
    out += [box((-0.9, 2.88, 2.15), (0.24, 0.24, 4.0), OAK, j=0.03)]
    cover, _ = tiles(1.95, 3.62, 0.3, 4.15, 1, SLATE[2], over=0.2, row=0.38, wide=0.36, sag=0.07, holes=0.06)
    out += at(cover, (-2.85, 0, 2.15)) + [box((-1.88, 3.3, 2.15), (2.2, 0.08, 4.1), OAK, (0, 0, -0.3))]
    out += anvil((0.35, 0, -0.6))
    out += [box((0.3, 1.075, -0.6), (0.74, 0.05, 0.09), HOT, (0, 0.25, 0)), tube([(0.62, 1.09, -0.5), (0.85, 1.12, -0.35), (1.1, 1.15, -0.1)], [0.022, 0.02, 0.018], IRON, seg=5, n=3)]
    out += at(barrel(), (-0.2, 0, 1.4), 0, 0.82) + [cyl((-0.2, 0.86, 1.4), 0.25, 0.02, WATER, 12)]
    # Giá vũ khí
    for x in (-0.55, 2.65):
        out += [box((x, 0.88, -3.5), (0.15, 1.76, 0.17), OAK, j=0.015), box((x, 0.07, -3.35), (0.16, 0.14, 0.9), OAK, j=0.015), beam((x - 0.01, 0.12, -3.0), (x + 0.01, 0.75, -3.42), 0.1, 0.1)]
    out += [box((1.05, 0.32, -3.4), (3.2, 0.14, 0.2), PLANK, j=0.012), box((1.05, 1.28, -3.42), (3.25, 0.12, 0.14), PLANK, j=0.012)]
    for i in range(4):
        out += sword(-0.2 + i * 0.42, -3.2, 1.35 + (i % 2) * 0.22, 0.05 * (1 if i % 2 else -1))
    for i, x in enumerate((1.62, 2.12)):
        out.append(tube([(x, 0.1, -3.18), (x + 0.02, 1.0, -3.22), (x, 1.98, -3.26)], [0.03, 0.03, 0.026], OAK, seg=6, n=3))
        blade = Piece([(0, -0.2, 0.02), (0.36, -0.3, 0), (0.42, 0.02, 0), (0.3, 0.3, 0), (0, 0.14, 0.02), (0, -0.2, -0.02), (0, 0.14, -0.02)], [(0, 1, 2, 3, 4), (6, 3, 2, 1, 5), (0, 5, 1), (4, 3, 6)], STEEL)
        out += at([blade], (x, 1.72, -3.24), 0 if i else PI)
    shield = at([lathe([(0.0, 0.12), (0.2, 0.1), (0.44, 0.03), (0.47, 0.0)][::-1], RED, seg=14, caps=(False, False)), lathe([(0.44, 0.02), (0.49, 0.05), (0.49, 0.0)], IRON, seg=14, caps=(False, False)), ball((0, 0.1, 0), (0.13, 0.09, 0.13), GOLD, seg=8, rings=5)], (2.82, 0.5, -3.05), rot=R(PI / 2 - 0.25, 0, 0))
    out += shield
    # Giá treo giáp
    x, z = 2.0, 2.7
    chest = lathe([(0.26, 0.92), (0.3, 1.0), (0.27, 1.14), (0.34, 1.36), (0.33, 1.5), (0.16, 1.62)], STEEL, (x, 0, z), 12, squash=0.72, caps=(False, True))
    out += [chest, box((x, 0.05, z), (0.8, 0.1, 0.14), OAK, j=0.01), box((x, 0.05, z), (0.14, 0.1, 0.8), OAK, j=0.01), cyl((x, 0.6, z), 0.05, 1.1, OAK, 6)]
    for i in range(3):
        out.append(lathe([(0.3 + i * 0.03, 0.94 - i * 0.11), (0.33 + i * 0.03, 0.82 - i * 0.11)], STEEL, (x, 0, z), 12, squash=0.75, caps=(False, False)))
    out += [lathe([(0.17, 1.66), (0.19, 1.8), (0.16, 1.98), (0.0, 2.08)], STEEL, (x, 0, z), 10, caps=(False, False)), box((x, 1.82, z + 0.17), (0.28, 0.045, 0.06), VOID), box((x, 1.76, z + 0.185), (0.04, 0.2, 0.05), GOLD)]
    for s in (-1, 1):
        for i in range(2):
            out.append(ball((x + s * (0.38 + i * 0.05), 1.5 - i * 0.12, z), (0.19 - i * 0.02, 0.13, 0.2), STEEL, seg=8, rings=5, rot=(0, 0, -s * 0.5)))
    # Đá mài, than, móng ngựa
    out += [cyl((2.1, 0.72, 0.9), 0.48, 0.16, CLEAN, 16, (PI / 2, 0, 0)), cyl((2.1, 0.72, 0.9), 0.045, 0.62, IRON, 6, (PI / 2, 0, 0)), tube([(2.1, 0.72, 1.2), (2.1, 0.9, 1.24), (2.1, 0.9, 1.4)], [0.025, 0.025, 0.03], IRON, seg=5, n=4)]
    for s in (-1, 1):
        for k in (-1, 1):
            out.append(beam((2.1 + k * 0.42, 0.02, 0.9 + s * 0.24), (2.1, 0.78, 0.9 + s * 0.24), 0.1, 0.09))
    out += [ball((-2.2, 0.02, 2.6), (0.7, 0.42, 0.8), DARK, seg=9, rings=6, j=0.12)] + [rock((-2.2 + math.cos(i * 2.4) * (0.35 + i * 0.05), 0.26 - i * 0.02, 2.6 + math.sin(i * 2.4) * (0.35 + i * 0.05)), 0.15, IRON) for i in range(9)]
    for i in range(4):
        out.append(tube([(-0.76, 2.55, 1.2 + i * 0.55 - 0.08), (-0.76, 2.42, 1.2 + i * 0.55 - 0.09), (-0.76, 2.35, 1.2 + i * 0.55), (-0.76, 2.42, 1.2 + i * 0.55 + 0.09), (-0.76, 2.55, 1.2 + i * 0.55 + 0.08)], [0.02, 0.022, 0.024, 0.022, 0.02], IRON, seg=5, n=6))
    return out


def stall(potions):
    dye = RED if potions else BLUE
    out = []
    for x in (-2.6, 2.6):
        out += [box((x, 1.5, -1.6), (0.17, 3.0, 0.17), OAK, (0, 0, ri(-0.03, 0.03)), j=0.02), box((x, 1.2, 0.5), (0.15, 2.4, 0.15), OAK, (0, 0, ri(-0.03, 0.03)), j=0.02), box((x, 2.35, -0.5), (0.1, 0.1, 2.3), OAK, (0.28, 0, 0), j=0.01)]
    out += [box((0, 2.33, 0.55), (5.5, 0.1, 0.1), OAK, j=0.02), box((0, 2.92, -1.62), (5.5, 0.12, 0.12), OAK, j=0.02)]
    # Bạt sọc võng giữa các thanh, vá hai chỗ.
    for i in range(12):
        def pt(u, v, i=i):
            q = (i + u) / 12
            sag = 0.15 * math.sin(v * PI) * (0.6 + 0.4 * math.sin(q * PI * 3) ** 2) + 0.05 * math.sin(q * PI * 6) ** 2
            return ((q - 0.5) * 5.7, 3.0 - v * 0.62 - sag, -1.78 + v * 2.52)
        out.append(sheet(1, 6, pt, CREAM if i % 2 else dye, thick=0.035))
    for x, v in ((-1.3, 0.55), (1.8, 0.7)):
        out.append(box((x, 3.0 - v * 0.62 - 0.1, -1.78 + v * 2.52), (0.42, 0.02, 0.36), SACK, (0.24, 0.2, 0), j=0.02))
    # Quầy
    out += [box((0, 0.93, 1.25), (5.65, 0.1, 0.4), PLANK, (0, 0, 0.004), j=0.012), box((0, 0.93, 0.83), (5.6, 0.1, 0.4), PLANK, j=0.012), box((0, 0.93, 1.66), (5.6, 0.1, 0.38), PLANK, j=0.012), box((0, 0.44, 1.1), (5.2, 0.88, 0.7), OAK, skip='yY')]
    for i in range(14):
        out.append(box((-2.52 + i * 0.388, 0.45, 1.5), (0.35, 0.86, 0.07), PLANK, (0, 0, ri(-0.012, 0.012)), j=0.012, skip='yz'))
    out += [box((0, 0.76, 1.56), (5.4, 0.1, 0.06), OAK, j=0.01), box((0, 0.14, 1.56), (5.4, 0.1, 0.06), OAK, j=0.01)]
    # Kệ sau
    out += [box((0, y, -1.55), (5.0, 0.07, 0.5), PLANK, j=0.012) for y in (0.75, 1.42)] + [box((0, 0.8, -1.8), (5.0, 1.6, 0.06), OAK)]
    for i in range(9):
        x, r = -2.2 + i * 0.55 + ri(-0.06, 0.06), ri(0.1, 0.15)
        out.append(lathe([(r * 0.7, 0), (r, 0.12), (r * 0.95, 0.24), (r * 0.5, 0.32), (r * 0.62, 0.36)], CLAY, (x, 1.46, -1.5), 9, squash=1))
    for x in (-1.9, 1.9):
        out += [cyl((x, 2.2, 0.62), 0.012, 0.3, ROPE, 4), lathe([(0.06, 1.72), (0.16, 1.8), (0.18, 1.92), (0.15, 2.04), (0.06, 2.1)], PANE, (x, 0, 0.62), 9, caps=(True, True)), cyl((x, 2.1, 0.62), 0.075, 0.03, OAK, 8), cyl((x, 1.71, 0.62), 0.07, 0.03, OAK, 8)]
    if potions:
        for i in range(13):
            x, z, r = -2.55 + i * 0.235, 0.92 + (i % 3) * 0.24, ri(0.085, 0.13)
            tall = i % 4 == 1
            out.append(lathe([(r * 0.8, 0), (r, r * 0.5), (r * (0.9 if tall else 0.85), r * (2.2 if tall else 1.2)), (0.032, r * (2.7 if tall else 1.9))], DYES[i % 4], (x, 0.985, z), 8, caps=(False, False)))
            y = 0.985 + r * (2.7 if tall else 1.9)
            out += [lathe([(0.032, 0), (0.03, 0.06), (0.045, 0.075)], CLAY, (x, y, z), 7), cyl((x, y + 0.09, z), 0.028, 0.05, ROPE, 6)]
        out += [box((1.08, 1.02, 1.28), (1.05, 0.08, 0.72), VIOLET, j=0.02, b=0.03)]
        for i in range(6):
            out.append(lathe([(0.05, -0.012), (0.066, 0), (0.05, 0.012), (0.04, 0), (0.05, -0.012)], GOLD, (0.74 + (i % 3) * 0.34, 1.1, 1.12 + (i // 3) * 0.32), 9, (PI / 2 - 0.35, 0.2, 0), caps=(False, False)))
        out += [box((2.1, 1.13, 1.2), (0.7, 0.32, 0.46), OAK, j=0.01, b=0.02), box((2.1, 1.44, 0.9), (0.72, 0.34, 0.1), OAK, (-0.35, 0, 0), j=0.01, b=0.02), ball((2.1, 1.28, 1.2), (0.3, 0.09, 0.18), GOLD, seg=9, rings=5, j=0.05)]
        out += [box((1.78 + i * 0.64, 1.13, 1.44), (0.06, 0.34, 0.02), IRON) for i in (0, 1)]
        out += [Piece([(0.05, 1.0, 0.85), (0.5, 1.0, 0.8), (0.52, 1.0, 1.1), (0.07, 1.0, 1.14), (0.08, 1.03, 0.92), (0.48, 1.03, 0.9)], [(3, 2, 1, 0)], CREAM)]
        out += [tube([(-0.2, 1.0, 1.5), (0.1, 1.02, 1.55), (0.35, 1.0, 1.48)], [0.05, 0.05, 0.05], CREAM, seg=7, n=2)]
    else:
        for k in range(4):
            x = -1.95 + k * 1.3
            out += [box((x, 1.02, 1.28), (1.06, 0.05, 0.84), OAK), box((x, 1.09, 1.68), (1.1, 0.16, 0.05), PLANK, j=0.008), box((x, 1.09, 0.88), (1.1, 0.16, 0.05), PLANK, j=0.008), box((x - 0.53, 1.09, 1.28), (0.05, 0.16, 0.8), PLANK, j=0.008), box((x + 0.53, 1.09, 1.28), (0.05, 0.16, 0.8), PLANK, j=0.008)]
            for i in range(17):
                r = 0.115
                out.append(ball((x - 0.37 + (i % 4) * 0.245 + ri(-0.02, 0.02) + (0.12 if i > 11 else 0), 1.13 + (0.13 if i > 11 else 0), 1.0 + (i // 4 % 3) * 0.26 + (0.12 if i > 11 else 0)), (r, r * 0.86, r * (1.7 if k == 3 else 1)), FRUIT[k], seg=6, rings=4, rot=(0, ri(0, 3), 0)))
        for i in range(3):
            out += at(sausage(), (-0.9 + i * 0.9, 2.3, 0.6))
    return out


def sausage():
    return [tube([(-0.12, 0, 0), (-0.08, -0.28, 0.02), (0.08, -0.28, 0.02), (0.12, 0, 0)], [0.035, 0.05, 0.05, 0.035], FRUIT[0], seg=6, n=7)]


def sack(s=1.0):
    return [lathe([(0.24, 0), (0.31, 0.08), (0.3, 0.3), (0.2, 0.46), (0.07, 0.52), (0.13, 0.6), (0.1, 0.63)], SACK, seg=11, shape=lambda a, y: 1 + 0.06 * math.sin(a * 5 + y * 9) + 0.05 * math.sin(a * 2)), lathe([(0.085, 0.49), (0.1, 0.515), (0.085, 0.54)], ROPE, seg=8, caps=(False, False))]


def tent():
    cr, Rr, open_ = -0.6, 2.25, 0.42
    fold = lambda a: 1 + 0.045 * math.sin(a * 9) + 0.02 * math.sin(a * 23)
    out = [cyl((cr, 0.05, 0), 2.62, 0.1, RUBBLE, 20, caps=(False, True)), cyl((cr, 0.11, 0), 1.9, 0.02, RUG, 18, caps=(False, True))]
    stripe = lambda i: GILT if i in (0, 35) else VIOLET if i % 6 < 4 else VIOLET2
    for i in range(36):
        def side(u, v, i=i):
            a = open_ + (i + u) / 36 * (2 * PI - open_ * 2)
            r = Rr * fold(a) * (1 + v * 0.07 - 0.05 * math.sin(v * PI))
            return (cr + math.cos(a) * r, 2.05 - v * 2.0, math.sin(a) * r)
        out.append(sheet(1, 4, side, stripe(i), thick=0.04))
    # Vạt cửa vén sang hai bên
    for s in (-1, 1):
        a = open_ * s
        p = V((cr + math.cos(a) * Rr, 0, math.sin(a) * Rr))
        out += [tube([(p.x, 2.0, p.z), (p.x + 0.1, 1.2, p.z + s * 0.12), (p.x - 0.02, 1.0, p.z + s * 0.2), (p.x + 0.12, 0.1, p.z + s * 0.3)], [0.16, 0.13, 0.07, 0.2], VIOLET, seg=8, n=7), tube([(p.x + 0.1, 1.05, p.z + s * 0.02), (p.x + 0.12, 1.02, p.z + s * 0.2), (p.x - 0.1, 1.05, p.z + s * 0.32)], [0.03, 0.03, 0.03], GILT, seg=5, n=3)]
    for i in range(36):
        def cone(u, v, i=i):
            a = (i + u) / 36 * 2 * PI
            hang = 0.13 * abs(math.sin(a * 9)) if v == 1 else 0
            r = 0.09 + (Rr + 0.36) * v * (1 + (fold(a) - 1) * (0.4 + v))
            return (cr + math.cos(a) * r, 4.1 - 2.05 * v ** 0.68 - 0.1 * math.sin(v * PI) - hang, math.sin(a) * r)
        out.append(sheet(1, 6, cone, VIOLET if i % 6 < 4 else VIOLET2, thick=0.04))
        def hem(u, v, i=i):
            p = V(cone(u, 1))
            return (p.x + math.cos((i + u) / 36 * 2 * PI) * 0.03, p.y - v * 0.24 + 0.05, p.z + math.sin((i + u) / 36 * 2 * PI) * 0.03)
        out.append(sheet(1, 1, hem, GILT, thick=0.03))
    out += [cyl((cr, 4.3, 0), 0.06, 0.7, OAK, 7), ball((cr, 4.7, 0), 0.15, GOLD, seg=9, rings=6)]
    # Trăng khuyết trên đỉnh
    out.append(tube([(cr - 0.12, 5.12, 0), (cr - 0.2, 4.98, 0), (cr, 4.85, 0), (cr + 0.2, 4.98, 0), (cr + 0.12, 5.12, 0)], [0.008, 0.035, 0.05, 0.035, 0.008], GOLD, seg=6, n=8))
    for i in range(6):  # dây chằng
        a = (i + 0.5) * PI / 3
        if abs(math.sin(a / 2)) < 0.3:
            continue
        q = V((math.cos(a), 0, math.sin(a)))
        out += [tube([V((cr, 2.0, 0)) + q * 2.5, V((cr, 1.0, 0)) + q * 2.78, V((cr, 0.05, 0)) + q * 2.95], [0.014, 0.014, 0.014], ROPE, seg=4, n=3)] if abs(q.x * 2.95 + cr) < 2.9 else []
    # Bàn cầu pha lê
    x, z = 1.9, 0.1
    out += [lathe([(0.62, 0.02), (0.56, 0.1), (0.5, 0.45), (0.58, 0.78), (0.6, 0.83)], VIOLET, (x, 0, z), 18, shape=lambda a, y: 1 + 0.06 * math.sin(a * 8) * (y < 0.7)), cyl((x, 0.85, z), 0.63, 0.05, GILT, 18), lathe([(0.17, 0.87), (0.1, 0.92), (0.15, 0.99)], GOLD, (x, 0, z), 9), ball((x, 1.13, z), 0.21, ORB, seg=14, rings=10)]
    for i in range(5):
        a = i * 0.42 + 0.6
        out.append(box((x + math.cos(a) * 0.42, 0.885, z + math.sin(a) * 0.42), (0.13, 0.008, 0.2), CREAM, (0, -a + PI / 2, 0)))
    # Vạc
    x, z = 2.1, 2.1
    out += [lathe([(0.12, 0.16), (0.4, 0.26), (0.54, 0.5), (0.5, 0.74), (0.42, 0.86), (0.5, 0.94), (0.52, 0.98), (0.45, 0.98), (0.4, 0.9)], IRON, (x, 0, z), 16, caps=(True, False)), cyl((x, 0.9, z), 0.42, 0.02, BREW, 14, caps=(False, True))]
    out += [ball((x + math.cos(i * 2.4) * 0.22, 0.91, z + math.sin(i * 2.4) * 0.22), (0.075, 0.05, 0.075), BREW, seg=6, rings=4) for i in range(5)]
    for i in range(3):
        a = i * 2.094 + 0.5
        out.append(tube([(x + math.cos(a) * 0.36, 0.34, z + math.sin(a) * 0.36), (x + math.cos(a) * 0.48, 0.14, z + math.sin(a) * 0.48), (x + math.cos(a) * 0.5, 0, z + math.sin(a) * 0.5)], [0.06, 0.045, 0.06], IRON, seg=5, n=3))
    for i in range(7):
        a = i * 0.9
        out.append(box((x + math.cos(a) * 0.3, 0.07, z + math.sin(a) * 0.3), (0.5, 0.09, 0.09), OAK, (0, -a, 0.15), j=0.015))
    for (x, z) in ((2.5, -2.5), (-0.2, 2.75)):
        out += [tube([(x, 0, z), (x + 0.05, 1.1, z), (x, 2.24, z)], [0.07, 0.055, 0.045], OAK, seg=6, n=4)] + skull_piece((x, 2.38, z), 0.17, 0.7)
        out += [lathe([(0.07, 2.02), (0.085, 2.06), (0.07, 2.1)], ROPE, (x, 0, z), 7, caps=(False, False)), tube([(x + 0.06, 2.05, z), (x + 0.2, 1.9, z + 0.08), (x + 0.18, 1.62, z + 0.1)], [0.012, 0.02, 0.004], RED, seg=4, n=4)]
    out.append(tube([(0.2, 2.1, -2.5), (1.35, 2.02, -2.5), (2.5, 2.16, -2.5)], [0.018, 0.018, 0.018], ROPE, seg=4, n=5))
    # Rương gỗ, sách
    out += [box((1.35, 0.2, -1.95), (0.7, 0.4, 0.45), OAK, (0, 0.3, 0), j=0.015, b=0.03), box((1.35, 0.44, -1.95), (0.5, 0.09, 0.34), LEATHER, (0, 0.6, 0), b=0.015), box((1.38, 0.53, -1.93), (0.44, 0.09, 0.3), RED, (0, 0.1, 0), b=0.015)]
    return out


def well():
    out = []
    for r in range(4):
        for i in range(11):
            a = (i + r * 0.5) / 11 * 2 * PI
            out.append(box((math.cos(a) * 0.82, 0.13 + r * 0.245, math.sin(a) * 0.82), (0.3 + ri(0, 0.05), 0.23, 0.45), STONE, (0, -a + ri(-0.04, 0.04), 0), j=0.022, skip='yY' if r < 3 else 'y'))
    for i in range(10):
        a = i / 10 * 2 * PI
        out.append(box((math.cos(a) * 0.82, 1.05, math.sin(a) * 0.82), (0.46, 0.13, 0.5), CLEAN, (0, -a, ri(-0.03, 0.03)), j=0.02, b=0.03))
    out += [cyl((0, 0.7, 0), 0.68, 0.02, WATER, 14, caps=(False, True)), lathe([(0.67, 0.3), (0.67, 1.0)], DARK, seg=14, caps=(False, False))]
    out[-1].f = [tuple(reversed(f)) for f in out[-1].f]
    for s in (-1, 1):
        out += [box((s * 0.9, 1.35, 0), (0.14, 2.3, 0.15), OAK, (0, 0, s * 0.02), j=0.015), box((s * 0.98, 0.3, 0), (0.2, 0.6, 0.26), OAK, j=0.02), beam((s * 0.88, 1.95, 0), (s * 0.55, 2.3, 0), 0.09, 0.09)]
    out += [cyl((0, 1.72, 0), 0.075, 2.05, PLANK, 8, (0, 0, PI / 2)), lathe([(0.1, -0.32), (0.14, -0.28), (0.14, 0.28), (0.1, 0.32)], ROPE, (0, 1.72, 0), 10, (0, 0, PI / 2)), tube([(1.03, 1.72, 0), (1.12, 1.72, 0), (1.14, 1.45, 0), (1.28, 1.43, 0)], [0.025, 0.025, 0.025, 0.03], IRON, seg=5, n=6)]
    out += [cyl((0.1, 1.42, 0.13), 0.014, 0.66, ROPE, 4), lathe([(0.12, 0.9), (0.15, 1.0), (0.17, 1.14), (0.14, 1.13), (0.12, 1.0)], PLANK, (0.1, 0, 0.13), 9, caps=(True, False)), lathe([(0.155, 0.98), (0.162, 1.01), (0.16, 1.04)], IRON, (0.1, 0, 0.13), 9, caps=(False, False)), tube([(-0.05, 1.12, 0.13), (0.1, 1.26, 0.13), (0.25, 1.12, 0.13)], [0.01, 0.01, 0.01], IRON, seg=4, n=5)]
    for s in (-1, 1):
        cover, _ = tiles(0.42, 2.76, 0.66, 2.3, s, SLATE[1], over=0.05, row=0.24, wide=0.27, sag=0.05, holes=0.05)
        out += at(cover, (0, 0, 0), PI / 2)
        out.append(at([box((s * 0.23, 2.575, 0), (0.6, 0.04, 2.25), OAK, (0, 0, -s * 0.66))], yaw=PI / 2)[0])
    out += [cyl((0, 2.77, 0), 0.07, 2.34, OAK, 6, (0, 0, PI / 2))]
    return out


def guardian():
    """Người gác cổng trùm mũ, hai tay tì kiếm, trên bệ khắc."""
    out = [box((0, 0.13, 0), (1.9, 0.26, 1.9), DARK, j=0.02, b=0.05, skip='y'), box((0, 0.36, 0), (1.55, 0.22, 1.55), STONE, j=0.015, b=0.04, skip='y'), lathe([(0.92, 0.46), (0.83, 0.56), (0.8, 1.2), (0.9, 1.3), (0.9, 1.42)], CLEAN, seg=4, turn=PI / 4)]
    out += [box((0, 0.88, 0.585), (0.72, 0.42, 0.05), GOLD, b=0.015), box((0, 0.98, 0.615), (0.5, 0.03, 0.02), IRON), box((0, 0.88, 0.615), (0.56, 0.03, 0.02), IRON), box((0, 0.78, 0.615), (0.4, 0.03, 0.02), IRON), ball((0.585, 0.88, 0), (0.06, 0.22, 0.22), CLEAN, seg=9, rings=6)]
    y = 1.42
    fold = lambda a, h: 1 + (0.09 * math.sin(a * 7) + 0.04 * math.sin(a * 13 + 1)) * max(0, 1 - h / 1.5)
    body = [lathe([(0.5, y), (0.47, y + 0.1), (0.36, y + 0.7), (0.33, y + 1.05), (0.4, y + 1.35), (0.3, y + 1.6), (0.12, y + 1.68)], CLEAN, seg=40, shape=lambda a, q: fold(a, q - y), squash=0.8),
            ball((0, y + 1.86, -0.01), (0.22, 0.27, 0.25), CLEAN), ball((0, y + 2.02, -0.09), (0.15, 0.2, 0.2), CLEAN), ball((0, y + 1.62, -0.02), (0.36, 0.14, 0.25), CLEAN)]
    cloak = sheet(12, 10, lambda u, v: (math.sin((u - 0.5) * 3.6) * (0.44 + 0.16 * v), y + 1.62 - v * 1.55, -math.cos((u - 0.5) * 3.6) * (0.3 + 0.18 * v) + 0.04 * math.sin(u * 28) * v), CLEAN, thick=0.09)
    body.append(cloak)
    for s in (-1, 1):
        body += [ball((s * 0.43, y + 1.52, 0), (0.2, 0.17, 0.22), CLEAN), tube([(s * 0.45, y + 1.45, 0.02), (s * 0.5, y + 1.15, 0.12), (s * 0.32, y + 1.02, 0.34), (s * 0.05, y + 1.08, 0.46)], [0.13, 0.12, 0.1, 0.08], CLEAN, seg=8, n=8)]
        out += [ball((s * 0.44, y + 1.56, 0), (0.22, 0.13, 0.24), DARK, seg=10, rings=6, rot=(0, 0, -s * 0.35)), ball((s * 0.47, y + 1.46, 0), (0.2, 0.09, 0.22), DARK, seg=10, rings=5, rot=(0, 0, -s * 0.35))]
    out.append(sculpt(body, CLEAN, voxel=0.028, smooth=2, tris=1500, cut=[ball((0, y + 1.84, 0.2), (0.14, 0.19, 0.16), CLEAN)]))
    out += [ball((0, y + 1.84, 0.1), (0.13, 0.17, 0.05), VOID, seg=8, rings=5)]
    b = [Piece([(-0.075, 0.12, 0), (0, 0.12, 0.03), (0.075, 0.12, 0), (0, 0.12, -0.03), (-0.085, 0.95, 0), (0, 0.95, 0.03), (0.085, 0.95, 0), (0, 0.95, -0.03), (0, 0, 0)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (8, 1, 0), (8, 2, 1), (8, 3, 2), (8, 0, 3)], STEEL),
         box((0, 0.97, 0), (0.54, 0.08, 0.11), GOLD, j=0.005, b=0.02), cyl((0, 1.14, 0), 0.036, 0.3, LEATHER, 7), ball((0, 1.31, 0), 0.07, GOLD, seg=8, rings=6)]
    return out + at(b, (0, y, 0.48))


def cart():
    out, tilt = [], R(0, 0, 0.06)
    deck = []
    for i in range(5):
        deck.append(box((-0.1 + ri(-0.05, 0.05), 0.72, (i - 2) * 0.245), (2.5, 0.07, 0.225), PLANK, j=0.012))
    for s in (-1, 1):
        for y in (0.9, 1.13):
            deck.append(box((-0.1 + ri(-0.03, 0.03), y, s * 0.62), (2.52, 0.18, 0.055), PLANK, (0, 0, ri(-0.015, 0.015)), j=0.014))
        for x in (-1.2, 0, 1.0):
            deck.append(box((x, 0.98, s * 0.67), (0.09, 0.66, 0.07), OAK, (s * 0.06, 0, 0), j=0.01))
        deck.append(tube([(0.9, 0.62, s * 0.5), (1.5, 0.52, s * 0.46), (2.0, 0.3, s * 0.42)], [0.05, 0.045, 0.035], OAK, seg=6, n=4))
    deck += [box((-1.36, 0.98, 0), (0.05, 0.5, 1.2), PLANK, j=0.012), box((-0.35, 0.6, 0), (0.14, 0.14, 1.7), OAK, j=0.01)]
    out += at(deck, rot=tilt)
    for s in (-1, 1):
        w = [lathe([(0.52, -0.05), (0.6, -0.05), (0.6, 0.05), (0.52, 0.05), (0.52, -0.05)], OAK, seg=16, caps=(False, False)), lathe([(0.602, -0.045), (0.615, 0), (0.602, 0.045)], IRON, seg=16, caps=(False, False)), lathe([(0.1, -0.1), (0.13, 0), (0.1, 0.12), (0.05, 0.16)], IRON, seg=8)]
        for i in range(8):
            a = i * PI / 4 + 0.2
            w.append(box((math.cos(a) * 0.32, 0, math.sin(a) * 0.32), (0.44, 0.05, 0.06), PLANK, (0, -a, 0), j=0.005))
        out += at(w, (-0.35, 0.6, s * 0.8), rot=R(s * PI / 2, 0, 0))
    for i, (x, z, a) in enumerate(((-1.0, -0.28, 0), (-0.95, 0.27, 1), (-0.42, -0.2, 2), (-0.35, 0.3, 4), (0.1, 0.28, 5), (-0.7, 0.02, 3))):
        out += at(sack(), (x, (0.78 if i < 5 else 1.12) + x * 0.06, z), a, rot=R(0.5 * (i % 2), a, 0.9 * (i % 3 == 0) + (1.3 if i == 5 else 0)) if i != 2 else R(0, a, 0))
    out += at(barrel(), (0.62, 0.8, -0.12), 0.4, 0.72)
    return out


def crate():
    out = [box((0, 0.5, 0), (0.9, 0.9, 0.9), OAK, skip='y')]
    for f in range(4):
        side = [box(((i - 1.5) * 0.225, 0.5, 0.46), (0.215, 0.9, 0.04), PLANK, j=0.008, skip='zyY') for i in range(4)] + [box((0, y, 0.49), (0.98, 0.13, 0.05), OAK, j=0.01, skip='z') for y in (0.08, 0.92)] + [beam((-0.42, 0.14, 0.485), (0.42, 0.86, 0.485), 0.12, 0.04)]
        side += [box((s * 0.45, 0.5, 0.49), (0.12, 0.98, 0.05), OAK, j=0.01, skip='z') for s in (-1, 1)]
        out += at(side, yaw=f * PI / 2)
    out += [box(((i - 1.5) * 0.24, 0.97, 0), (0.225, 0.05, 0.98), PLANK, (0, ri(-0.02, 0.02), 0), j=0.01, skip='y') for i in range(4)] + [box((0, 1.0, z), (0.96, 0.04, 0.12), OAK, j=0.01, skip='y') for z in (-0.34, 0.34)]
    return out


def hay():
    out = [rough(at([lathe([(0.3, -0.62), (0.52, -0.63), (0.57, -0.5), (0.58, 0), (0.57, 0.5), (0.52, 0.63), (0.3, 0.62)], STRAW, seg=16, shape=lambda a, y: 1 + 0.03 * math.sin(a * 5 + y * 6), caps=(True, True))], (-0.1, 0.56, -0.08), rot=R(0, 0.3, PI / 2))[0], 0.05, 4)]
    for y in (-0.32, 0.32):
        out += at([lathe([(0.59, y - 0.03), (0.615, y), (0.59, y + 0.03)], ROPE, seg=16, caps=(False, False))], (-0.1, 0.56, -0.08), rot=R(0, 0.3, PI / 2))
    for i in range(34):
        a, r = ri(0, 2 * PI), ri(0.55, 1.0)
        c = V((math.cos(a) * r, ri(0.02, 0.1), math.sin(a) * r * 0.95))
        d = V((math.cos(a * 3 + i), ri(-0.1, 0.5), math.sin(a * 3 + i))) * ri(0.12, 0.24)
        n = V((d.z, 0, -d.x)).normalized() * 0.016
        out.append(Piece([c - d - n, c - d + n, c + d + n, c + d - n], [(0, 1, 2, 3), (3, 2, 1, 0)], STRAW, [(0, 0, 0), (0, 0.1, 0), (1, 0.1, 0), (1, 0, 0)]))
    out.append(ball((0.35, 0.02, 0.55), (0.42, 0.2, 0.36), STRAW, seg=9, rings=5, j=0.12))
    return out


def logs():
    """Một đoạn đống củi dài 1,5 đơn vị; đầu cắt ở cả hai phía."""
    out = []
    for r in range(4):
        n = 5
        for i in range(n):
            if r == 3 and i in (0, 3):
                continue
            k = ri(0.125, 0.16)
            x, y, z = (i - (n - 1) / 2) * 0.3 + (0.15 if r % 2 else 0) - 0.07, 0.15 + r * 0.265, ri(-0.06, 0.06)
            out.append(lathe([(k * ri(0.95, 1.05), -0.7), (k, 0), (k * ri(0.9, 1.0), 0.7)], OAK, (x, y, z), 8, (PI / 2, 0, 0), shape=lambda a, q, i=i: 1 + 0.06 * math.sin(a * 3 + i), caps=(False, False), turn=ri(0, 1)))
            for s in (-1, 1):
                out.append(lathe([(k * 0.94, 0.0), (k * 0.9, 0.015)], CUT, (x, y, z + s * 0.695), 8, (s * PI / 2, 0, 0)))
    out += [box((s * 0.78, 0.56, 0.3), (0.07, 1.12, 0.09), OAK, (0, 0, s * -0.05), j=0.015) for s in (-1, 1)]
    return out


def campfire():
    out = [rock((math.cos(i * PI / 5.5) * 0.74, 0.1, math.sin(i * PI / 5.5) * 0.74), (0.22, 0.18, 0.18), STONE) for i in range(11)]
    out.append(ball((0, 0.0, 0), (0.62, 0.1, 0.62), COAL, seg=12, rings=5, j=0.03))
    for i in range(6):
        a = i * PI / 3 + 0.2
        out.append(tube([(math.cos(a) * 0.6, 0.06, math.sin(a) * 0.6), (math.cos(a) * 0.28, 0.32, math.sin(a) * 0.28), (math.cos(a) * 0.04, 0.6, math.sin(a) * 0.04)], [0.085, 0.075, 0.05], OAK if i % 2 else DARK, seg=6, n=2, j=0.02))
    # Kiềng ba chân treo nồi
    for i in range(3):
        a = i * 2.094 + 0.5
        out.append(tube([(math.cos(a) * 0.95, 0, math.sin(a) * 0.95), (0, 1.62, 0)], [0.028, 0.022], IRON, seg=5, n=1))
    return out


def bench():
    out = [lathe([(0.24, -0.87), (0.25, 0), (0.23, 0.87)], OAK, (0, 0.36, 0), 10, (0, 0, PI / 2), shape=lambda a, y: 1 + 0.05 * math.sin(a * 3 + y * 2), caps=(False, False))]
    out += [box((0, 0.585, 0), (1.74, 0.07, 0.38), PLANK, j=0.015, b=0.02)] + [lathe([(0.23, 0), (0.22, 0.02)], CUT, (s * 0.865, 0.36, 0), 10, (0, 0, -s * PI / 2)) for s in (-1, 1)]
    return out + [box((s * 0.55, 0.1, 0), (0.17, 0.22, 0.6), OAK, j=0.02) for s in (-1, 1)]


def grave(kind):
    out = [ball((0, 0.0, 0.66), (0.42, 0.13, 0.72), EARTH, seg=10, rings=5, j=0.05), box((0, 0.07, 0), (0.86, 0.16, 0.36), DARK, j=0.02, b=0.04)]
    if kind == 0:
        out += at([Piece([(x * 0.33, y, z) for z in (-0.09, 0.09) for x, y in ((-1, 0), (1, 0), (1.02, 0.55), (0.75, 0.8), (0, 0.93), (-0.75, 0.8), (-1.02, 0.55))], [(6, 5, 4, 3, 2, 1, 0), tuple(range(7, 14))] + [(i, (i + 1) % 7, (i + 1) % 7 + 7, i + 7) for i in range(7)], STONE),
                   box((0, 0.42, 0.1), (0.42, 0.03, 0.02), DARK), box((0, 0.34, 0.1), (0.34, 0.03, 0.02), DARK), box((0, 0.26, 0.1), (0.4, 0.03, 0.02), DARK)] + skull_piece((0, 0.62, 0.09), 0.09, tris=140, mat=CLEAN), (0, 0.08, 0), rot=R(-0.08, 0, 0.05))
    elif kind == 1:
        out += at([box((0, 0.55, 0), (0.2, 1.1, 0.16), STONE, j=0.01, b=0.03), box((0, 0.74, 0), (0.64, 0.19, 0.15), STONE, j=0.01, b=0.03), lathe([(0.2, -0.05), (0.25, 0), (0.2, 0.05), (0.17, 0), (0.2, -0.05)], STONE, (0, 0.74, 0), 12, (PI / 2, 0, 0), caps=(False, False))], (0, 0.1, 0), rot=R(-0.05, 0, -0.1))
    else:
        out += at([box((0, 0.3, 0), (0.7, 0.62, 0.2), STONE, j=0.03, b=0.04), box((0.14, 0.62, 0.02), (0.36, 0.2, 0.18), STONE, (0, 0, 0.5), j=0.03, b=0.03)], (0, 0.06, 0), rot=R(-0.12, 0, 0.06)) + [rock((0.5, 0.07, 0.3), 0.14, STONE), rock((-0.42, 0.05, 0.42), 0.1, STONE)]
    return out


def bed():
    out = []
    for s in (-1, 1):
        out += [box((-1.4, 0.15, s * 1.75), (2.8, 0.26, 0.12), PLANK, (0, 0, ri(-0.01, 0.01)), j=0.02), box((1.4, 0.15, s * 1.75), (2.8, 0.26, 0.12), PLANK, (0, 0, ri(-0.01, 0.01)), j=0.02), box((s * 2.78, 0.15, 0), (0.12, 0.26, 3.5), PLANK, j=0.02)]
        out += [box((s * 2.78, 0.22, k * 1.75), (0.17, 0.46, 0.17), OAK, j=0.015) for k in (-1, 1)]
    for r in range(3):
        out.append(sheet(16, 5, lambda u, v, r=r: ((u - 0.5) * 5.45, 0.02 + 0.17 * math.sin(v * PI) ** 0.7 + 0.03 * noise.noise(V((u * 14, v * 3, r * 7))), (r - 1) * 1.12 + (v - 0.5) * 1.1), EARTH))
    return out


def cabbage():
    out = [ball((0, 0.12, 0), (0.14, 0.13, 0.14), LEAF, seg=8, rings=6, j=0.02)]
    for k in range(2):
        for i in range(6):
            a = i * PI / 3 + k * 0.5
            r = 0.15 + k * 0.08
            out += at([sheet(2, 2, lambda u, v: (r * 0.55 + v * (0.12 + k * 0.06), 0.02 + (0.2 - k * 0.1) * math.sin(v * 1.9) + 0.02 * math.cos(u * 6.28), (u - 0.5) * (0.12 + 0.2 * math.sin(v * 2.4))), LEAF)], yaw=a)
            out[-1].f += [tuple(reversed(f)) for f in out[-1].f]
    return out


def pumpkin():
    out = [lathe([(0.05, 0.0), (0.19, 0.04), (0.25, 0.14), (0.2, 0.25), (0.05, 0.26)], GOURD, seg=16, shape=lambda a, y: 1 - 0.1 * abs(math.sin(a * 4)) ** 0.6 + 0.02, caps=(False, True)), tube([(0, 0.24, 0), (0.02, 0.32, 0), (0.07, 0.36, 0.01)], [0.035, 0.022, 0.024], LEAF, seg=5, n=3)]
    leaf = at([sheet(2, 2, lambda u, v: (0.2 + v * 0.22, 0.1 + 0.08 * math.sin(v * 2), (u - 0.5) * 0.3 * math.sin(v * 2.2 + 0.5)), LEAF)], yaw=1.2)
    leaf[0].f += [tuple(reversed(f)) for f in leaf[0].f]
    return out + leaf


def dummy():
    out = [box((0, 0.06, 0), (1.15, 0.12, 0.15), OAK, j=0.01), box((0, 0.07, 0), (0.15, 0.12, 1.15), OAK, j=0.01), cyl((0, 0.5, 0), 0.06, 0.9, OAK, 6)]
    body = rough(lathe([(0.2, 0.75), (0.27, 0.86), (0.25, 1.05), (0.31, 1.3), (0.26, 1.48), (0.1, 1.56)], SACK, seg=12, squash=0.8), 0.03)
    out += [body, tube([(-0.76, 1.36, 0), (-0.3, 1.4, 0), (0.3, 1.4, 0), (0.76, 1.33, 0)], [0.075, 0.095, 0.095, 0.07], SACK, seg=7, n=5), rough(ball((0, 1.76, 0.01), (0.18, 0.22, 0.19), SACK, seg=10, rings=7), 0.03), lathe([(0.11, 1.54), (0.135, 1.57), (0.11, 1.6)], ROPE, seg=8, caps=(False, False))]
    for y, r in ((0.9, 0.275), (1.2, 0.295)):
        out.append(lathe([(r, y - 0.025), (r + 0.025, y), (r, y + 0.025)], ROPE, seg=12, squash=0.8, caps=(False, False)))
    for s in (-1, 1):
        for i in range(7):
            out.append(tube([(s * 0.74, 1.34, 0), (s * (0.9 + ri(0, 0.06)), 1.34 + ri(-0.1, 0.1), ri(-0.09, 0.09))], [0.018, 0.004], STRAW, seg=3, n=1))
    disc = [cyl((0, 1.18, 0.245), r, 0.02 + i * 0.012, m, 14, (PI / 2, 0, 0), caps=(False, True)) for i, (r, m) in enumerate(((0.21, CREAM), (0.15, RED), (0.08, CREAM)))]
    out += disc + [tube([(0.07, 1.22, 0.28), (0.12, 1.3, 0.62)], [0.012, 0.012], PLANK, seg=4, n=1), lathe([(0.15, 1.9), (0.31, 1.93), (0.17, 1.97), (0.14, 2.08), (0.0, 2.1)], LEATHER, seg=12, caps=(False, False))]
    return out


def flagpole():
    return [lathe([(0.55, 0), (0.52, 0.18), (0.4, 0.24)], DARK, seg=8, caps=(False, True)), lathe([(0.36, 0.24), (0.32, 0.46), (0.16, 0.52)], STONE, seg=8), tube([(0, 0.5, 0), (0.02, 2.4, 0), (0, 4.78, 0)], [0.075, 0.065, 0.05], OAK, seg=7, n=4), lathe([(0.07, 4.76), (0.11, 4.84), (0.06, 4.94), (0.13, 5.02), (0.0, 5.34)], GOLD, seg=6, caps=(False, False)),
            tube([(-0.12, 4.55, 0), (0.5, 4.56, 0), (1.2, 4.55, 0)], [0.04, 0.036, 0.03], OAK, seg=6, n=3), ball((1.22, 4.55, 0), 0.06, GOLD, seg=6, rings=4), lathe([(0.08, 4.48), (0.1, 4.55), (0.08, 4.62)], IRON, seg=7, caps=(False, False)), tube([(0.05, 4.9, 0), (0.6, 4.7, 0), (1.15, 4.57, 0)], [0.01, 0.01, 0.01], ROPE, seg=4, n=2)]


def fence():
    """Hàng rào cọc xiêu dài 2 đơn vị dọc X."""
    out = []
    for i in range(7):
        x, h = -0.88 + i * 0.29 + ri(-0.03, 0.03), ri(0.68, 0.98)
        a = ri(-0.09, 0.09)
        w = ri(0.12, 0.17)
        p = Piece([(-w / 2, 0, -0.025), (w / 2, 0, -0.025), (w / 2, h * 0.86, -0.025), (0, h, -0.025), (-w / 2, h * 0.84, -0.025), (-w / 2, 0, 0.025), (w / 2, 0, 0.025), (w / 2, h * 0.86, 0.025), (0, h, 0.025), (-w / 2, h * 0.84, 0.025)], [(4, 3, 2, 1, 0), (5, 6, 7, 8, 9)] + [(j, (j + 1) % 5, (j + 1) % 5 + 5, j + 5) for j in range(1, 5)], PLANK)
        p.loc = [V((v.y, v.x, v.z)) + V((i * 3, i, 0)) for v in p.v]
        out += at([p], (x, 0, 0.045), rot=R(0, 0, a))
    out += [box((0, 0.3, 0), (2.02, 0.09, 0.05), OAK, (0, 0, 0.02), j=0.012), box((0, 0.64, 0), (2.02, 0.09, 0.05), OAK, (0, 0, -0.025), j=0.012), box((-0.98, 0.45, -0.02), (0.13, 0.95, 0.13), OAK, (0.04, 0, 0.03), j=0.015)]
    return out


def gatepier():
    out = [box((0, 0.3, 0), (1.35, 0.6, 2.3), DARK, j=0.02, b=0.06, skip='y'), box((0, 1.32, 0), (1.0, 1.6, 1.5), ASHLAR, skip='yY'), box((0, 2.2, 0), (1.3, 0.2, 1.75), CLEAN, j=0.015, b=0.05), box((0, 2.37, 0), (1.05, 0.14, 1.45), CLEAN, j=0.015, b=0.03)]
    for sx in (-1, 1):
        for sz in (-1, 1):
            out += quoins(sx * 0.53, sz * 0.78, 0.6, 2.1, sx, sz, CLEAN, 0.42, 0.3)
            out.append(box((sx * 0.17, 2.72, sz * 0.17), (0.035, 0.46, 0.035), IRON))
    out += [box((0, 2.48, 0), (0.44, 0.07, 0.44), IRON), lathe([(0.17, 2.52), (0.19, 2.9)], PANE, seg=4, turn=PI / 4, caps=(False, False)), lathe([(0.34, 2.92), (0.2, 3.04), (0.06, 3.16), (0.0, 3.32)], IRON, seg=4, turn=PI / 4, caps=(True, False))]
    return out


def irongate():
    out = []
    for i in range(7):
        x = 0.12 + i * 0.32
        h = 1.55 + 0.25 * math.sin(i / 6 * PI / 2)
        out += [cyl((x, h / 2 + 0.05, 0), 0.027, h, IRON, 5), lathe([(0.03, h), (0.065, h + 0.1), (0.0, h + 0.27)], IRON, (x, 0, 0), 4, caps=(False, False), squash=0.5)]
    out += [box((1.08, y, 0), (2.06, 0.07, 0.05), IRON) for y in (0.22, 0.95, 1.4)]
    for i in range(3):
        c = 0.6 + i * 0.64
        out.append(lathe([(0.13, -0.018), (0.15, 0), (0.13, 0.018), (0.115, 0), (0.13, -0.018)], IRON, (c - 0.16, 1.18, 0), 10, (PI / 2, 0, 0), caps=(False, False)))
    return out


HALF = PI / 2
add('house_a', house(7.5, 9.5, 1, PLASTER[0], SLATE[1], 0), yaw=0)
add('house_b', house(5.5, 11.5, 1, PLASTER[1], SLATE[0], 0, lean=0.04), yaw=0)
add('house_c', house(9.5, 7.5, -1, PLASTER[2], SLATE[1], HALF), yaw=HALF)
add('house_d', house(9.5, 9.5, -1, PLASTER[0], SLATE[2], HALF, plain=True), yaw=HALF)
add('chapel', chapel(), yaw=0)
add('gate', gate(), yaw=0)
add('forge', forge(), 1.25, yaw=0)
add('stall_potion', stall(True), 1.25, yaw=0)
add('stall_food', stall(False), 1.25, yaw=0)
add('tent', tent(), 1.15, yaw=0)
add('well', well(), 1.4, yaw=0)
add('guardian', guardian(), 1.5, yaw=0)
add('cart', cart(), 1.3, yaw=0)
add('crate', crate(), 1.4)
add('sack', sack(), 1.5)
add('hay', hay(), 1.2)
add('logs', logs(), 1.2)
add('campfire', campfire(), 1.4, yaw=0)
add('bench', bench(), 1.3)
for i in range(3):
    add('grave_%d' % i, grave(i), 1.5)
add('bed', bed(), 1.0, yaw=0)
add('cabbage', cabbage(), 1.5)
add('pumpkin', pumpkin(), 1.5)
add('dummy', dummy(), 1.5, yaw=0)
add('flagpole', flagpole(), 1.2, yaw=0)
add('fence', fence(), 1.3)
add('gatepier', gatepier(), 1.2, yaw=0)
add('irongate', irongate(), 1.2)
add('lantern', lantern(), 1.5)
add('barrel', barrel(), 1.5)

finish()
