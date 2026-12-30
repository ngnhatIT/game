"""Hai hầm phụ thông nhau ngoài bờ biển: Mỏ Muối Số Bốn (mine), Nhà May Khăn Cưới (bridal)."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _halls import *

_sheet = sheet


def sheet(nu, nv, fn, mat, thick=0.0, loc=None):
    """Tấm một mặt ở đây luôn ngửa lên trời hoặc quay ra phòng; để kit tự đoán thì có tấm nướng nhầm mặt trong, đen kịt hoặc vỡ thành ô vuông."""
    p = _sheet(nu, nv, fn, mat, thick, loc)
    if not thick:
        n = sum(((p.v[f[1]] - p.v[f[0]]).cross(p.v[f[2]] - p.v[f[0]]) for f in p.f), V())
        if max(n, key=abs) < 0:
            p.f = [tuple(reversed(f)) for f in p.f]
        p.open = True
    return p


# ---------- Mỏ Muối Số Bốn ----------
SALT = material('salt', (0.5, 0.33, 0.285), (0.6, 0.46, 0.41), edge=(0.86, 0.75, 0.7), wear=0.8, crack=0.3, bump=0.022, vary=0.22, grime=0.35)
PALE = material('pale', (0.68, 0.59, 0.55), (0.56, 0.45, 0.41), edge=(0.92, 0.86, 0.82), wear=0.7, crack=0.2, bump=0.02, vary=0.2, grime=0.3)
ROSE = material('rose', (0.35, 0.155, 0.12), (0.45, 0.23, 0.19), edge=(0.72, 0.5, 0.44), wear=0.7, crack=0.4, bump=0.024, vary=0.25, grime=0.4)
CRUST = material('crust', (0.29, 0.19, 0.17), (0.4, 0.285, 0.255), edge=(0.52, 0.4, 0.36), wear=0.4, crack=0.3, bump=0.024, vary=0.1, grime=0.35)
CUBE = material('cube', (0.72, 0.56, 0.52), (0.6, 0.4, 0.36), 'flat', 0.22, edge=(0.95, 0.88, 0.85), wear=0.8, bump=0.004, vary=0.35, grime=0.25, radius=0.012, glow=(0.09, 0.03, 0.02))
EMBER = material('saltlamp', (0.9, 0.42, 0.2), (0.8, 0.3, 0.12), 'stone', 0.4, wear=0, bump=0.02, vary=0.2, grime=0, glow=(1.0, 0.4, 0.14))
PROP = material('prop', (0.25, 0.165, 0.1), (0.12, 0.078, 0.05), 'log', 0.85, edge=(0.46, 0.35, 0.24), wear=0.55, bump=0.02, vary=0.5)
RAIL = material('rail', (0.13, 0.095, 0.08), (0.075, 0.055, 0.05), 'metal', 0.42, 0.55, edge=(0.62, 0.56, 0.52), wear=0.85, bump=0.006, radius=0.012, grime=0.3)
LAMP = material('carbide', (0.8, 0.6, 0.3), (0.8, 0.55, 0.25), 'flat', 0.4, wear=0, bump=0.002, grime=0, glow=(1.0, 0.66, 0.26))
SACK = material('sack', (0.36, 0.29, 0.2), (0.24, 0.19, 0.13), 'cloth', 0.95, edge=(0.5, 0.42, 0.3), wear=0.3, bump=0.012, vary=0.3)


def seam(k, x):
    """Mép các vỉa muối: cong nhẹ, trùng nhau ở hai đầu mảnh để vỉa chạy liền cả vách."""
    return math.cos(x * PI) * 0.05 + math.sin(x * PI) * 0.07 * math.sin(k * 2.1)


def hewn(h=TALL, z=0.17, seed=0, deep=0.17):
    """Vách muối đẽo tay: từng vỉa hồng, đỏ, trắng xếp nằm, mặt vỡ thành miếng theo nhát cuốc."""
    out, levels = [box((0, h / 2, 0.07), (2.0, h, 0.14), ROSE, skip='zyY')], [(0, ROSE), (0.52, SALT), (1.18, PALE), (1.42, SALT), (2.2, ROSE), (2.46, PALE), (2.92, SALT), (TALL, None)]
    if h < TALL:
        levels = [(0, ROSE), (0.38, SALT), (0.72, PALE), (h, None)]
    for i, (y0, mat) in enumerate(levels[:-1]):
        y1, n = levels[i + 1][0], max(2, round((levels[i + 1][0] - y0) / 0.26) + 1)
        a = 0 if i == 0 else 1
        b = 0 if i == len(levels) - 2 else 1
        out_i = 0.05 * math.sin(i * 1.9)

        def fn(u, v, y0=y0, y1=y1, a=a, b=b, i=i, out_i=out_i, n=n):
            x = u * 2 - 1
            lo, up = y0 + a * seam(i, x), y1 + b * seam(i + 1, x)
            rim = min(1, (1 - abs(x)) * 6)
            fold = (v == 0 and a) or (v == 1 and b)  # hai vỉa chung một đường mép, lõm vào thành rãnh
            hit = 0.5 + 0.5 * noise.cell(V((round(u * 7) * 3.7 + seed * 9.1, (i + v) * 11.9 if fold else round(v * n) * 5.3 + i * 17.7, seed * 3.3)))
            return (x + rim * (hit - 0.5) * 0.1, lo + (up - lo) * v, z - 0.02 + rim * hit * deep * 0.4 if fold else z + out_i * 0.6 + rim * hit * deep)
        out.append(sheet(7, n, fn, mat, loc=lambda u, v: (u * 2, v, 0)))
    return out


def cubes(c, n, r, s=0.12, mat=None):
    """Tinh thể muối mỏ: khối vuông mọc chen nhau."""
    out = []
    for i in range(n):
        a, q = i * 2.4, r * math.sqrt((i + 0.3) / n)
        k = s * ri(0.6, 1.4) * (1.35 - q / max(r, 0.01) * 0.6)
        out.append(box((c[0] + math.cos(a) * q, c[1] + k * 0.55, c[2] + math.sin(a) * q), (k * 1.5, k * 1.5, k * 1.5), mat or CUBE, (ri(-0.5, 0.5), ri(0, 1.5), ri(-0.5, 0.5)), b=k * 0.08))
    return out


def frame(x=-1.0):
    """Khung chống lò: cột tròn, xà ngang, nêm gỗ."""
    out = [tube([(x, 0, 0.42), (x + 0.03, 1.5, 0.4), (x, 3.0, 0.42)], [0.15, 0.14, 0.13], PROP, seg=8, n=5, j=0.015), box((x, 0.05, 0.42), (0.5, 0.1, 0.42), PROP, j=0.01, b=0.02)]
    return out + [box((x, 3.04, 0.42), (0.62, 0.09, 0.36), PROP, (0, 0, 0.03), j=0.01, b=0.015)]


def mine_wall(k):
    out = hewn(seed=k)
    if k == 1:
        out += cubes((0.45, 0.0, 0.34), 9, 0.3, 0.13) + many(cubes((0, 0, 0), 7, 0.24, 0.1), (-0.35, 2.35, 0.34), rot=R(HALF, 0, 0))
    if k == 2:
        out += frame() + [tube([(-1.0, 3.18, 0.42), (0, 3.2, 0.4), (1.0, 3.18, 0.42)], [0.13, 0.14, 0.13], PROP, seg=8, n=5)]
        out += [tube([(-0.95, 2.6, 0.5), (-0.7, 2.86, 0.46), (-0.45, 3.12, 0.42)], [0.07, 0.07, 0.07], PROP, seg=6, n=3), tube([(-1, 2.72, 0.56), (0, 2.5, 0.56), (1, 2.72, 0.56)], [0.022] * 3, RAIL, seg=4, n=8)]
    return out


def lamp_board():
    """Bảng treo đèn điểm danh: mười hai móc, còn đúng ba ngọn chưa ai lấy."""
    out = hewn(seed=5, deep=0.08) + [box((0, 1.75, 0.36), (1.7, 1.9, 0.1), PROP, j=0.015, b=0.02)]
    out += [box((0, y, 0.42), (1.8, 0.14, 0.09), PROP, (0, 0, ri(-0.01, 0.01)), j=0.01, b=0.02) for y in (0.86, 1.5, 2.12, 2.72)]
    for i in range(12):
        x, y = -0.63 + (i % 4) * 0.42, 1.42 + (i // 4) * 0.62
        out += [tube([(x, y + 0.02, 0.46), (x, y - 0.02, 0.54), (x, y + 0.05, 0.57)], [0.014] * 3, IRON, seg=4, n=4), box((x, y + 0.13, 0.475), (0.16, 0.1, 0.02), GOLD, b=0.005)]
        if i in (1, 6, 11):
            out += lantern((x, y - 0.23, 0.58), 0.55, IRON, LAMP)
    for i in range(9):  # vạch phấn đếm ngày
        out.append(box((-0.6 + (i % 5) * 0.09 + (i > 4) * 0.55, 2.94, 0.47), (0.022, 0.19, 0.012), PALE, (0, 0, 0.1 if i % 5 < 4 else 1.1)))
    return out


def buried():
    """Thợ mỏ ngồi trong vách, muối mọc trùm tới ngực, đèn trên trán còn đỏ."""
    keep = lambda v: abs(v.x) > 0.62 or not 0.35 < v.y < 2.6
    out = []
    for p in hewn(seed=8)[1:]:
        ok = {i for i, v in enumerate(p.v) if keep(v)}
        for i, v in enumerate(p.v):
            if i not in ok:
                p.v[i] = V((v.x, v.y, 0.03))
        out.append(p)
    b = [ball((0, 0.95, 0.26), (0.34, 0.4, 0.22), SALT), ball((0, 1.45, 0.25), (0.28, 0.32, 0.2), SALT), ball((0, 1.95, 0.32), (0.16, 0.2, 0.18), SALT), ball((-0.22, 0.75, 0.52), (0.15, 0.15, 0.32), SALT), ball((0.24, 0.72, 0.5), (0.15, 0.14, 0.3), SALT)]
    for s in (-1, 1):
        b.append(tube([(s * 0.3, 1.6, 0.26), (s * 0.4, 1.15, 0.38), (s * 0.1, 0.95, 0.6)], [0.11, 0.095, 0.07], SALT, seg=8, n=7))
    out += [box((0, TALL / 2, 0.015), (2.0, TALL, 0.03), ROSE, skip='zyY')]
    out.append(sculpt(b, PALE, voxel=0.035, smooth=2, tris=800, cut=[ball((s * 0.065, 1.96, 0.5), (0.04, 0.035, 0.07), SALT) for s in (-1, 1)]))
    out += [lathe([(0.23, 2.03), (0.21, 2.07), (0.17, 2.12), (0.14, 2.24), (0.03, 2.29)], IRON, (0, 0, 0.32), 12, rot=(0.08, 0, 0)), ball((0, 2.2, 0.5), 0.085, LAMP, seg=8, rings=6)]
    out += [tube([(-0.5, 0.42, 0.72), (0.1, 0.98, 0.68), (0.55, 1.42, 0.6)], [0.035, 0.03, 0.03], PROP, seg=6, n=4), tube([(0.34, 1.62, 0.6), (0.57, 1.44, 0.62), (0.7, 1.14, 0.6)], [0.015, 0.05, 0.015], RAIL, seg=6, n=6)]
    return out + cubes((-0.3, 0.3, 0.5), 11, 0.36, 0.15) + cubes((0.4, 0.32, 0.46), 8, 0.26, 0.13) + many(cubes((0, 0, 0), 7, 0.2, 0.09), (0.18, 1.5, 0.42), rot=R(1.2, 0, 0))


def mine_low():
    return hewn(1.0, deep=0.12)


def mine_cap(k):
    """Nóc vách: mặt muối vỡ liền tấm, mép phẳng để ô kề khớp nhau, lác đác chùm tinh thể."""
    def fn(u, v):
        rim = min(1, min(u, 1 - u, v, 1 - v) * 5)
        return ((u - 0.5) * 1.04, 0.07 + rim * (0.13 * noise.noise(V((u * 2.6, v * 2.6, k * 7.3))) + 0.05 * noise.cell(V((round(u * 7) * 3.1, round(v * 7) * 2.7, k * 5.1)))), (0.5 - v) * 1.04)
    out = [box((0, -0.08, 0), (1.04, 0.28, 1.04), ROSE, skip='yY'), sheet(7, 7, fn, CRUST)]
    if k == 1:
        out += cubes((0.12, 0.08, -0.05), 7, 0.28, 0.11)
    if k == 2:
        out += [rough(ball((0.12, 0.06, 0.1), (0.36, 0.17, 0.26), PALE, seg=9, rings=6), 0.07), rock((-0.3, 0.12, -0.25), 0.11, ROSE)]
    return out


def salt_pillar():
    """Trụ muối chừa lại chống trần: thắt eo, vỉa vòng quanh, chân kè gỗ."""
    out, rows, seg = [], [(0, 0.86, ROSE), (0.5, 0.74, SALT), (1.0, 0.6, SALT), (1.3, 0.54, PALE), (1.6, 0.52, PALE), (2.1, 0.58, SALT), (2.6, 0.7, ROSE), (2.85, 0.8, SALT), (3.5, 1.0, None)], 11
    pt = lambda j, i: (lambda y, r, a: (math.cos(a) * r, y + 0.05 * math.sin(a * 2 + j), math.sin(a) * r))(rows[j][0], rows[j][1] * (0.9 + 0.2 * noise.cell(V((i % seg * 3.1, j * 7.7, 4)))), i / seg * 2 * PI + (j % 2) * 0.15)
    for j in range(len(rows) - 1):
        vs = [pt(j + q, i) for q in (0, 1) for i in range(seg)]
        out.append(Piece(vs, [(i, i + seg, (i + 1) % seg + seg, (i + 1) % seg) for i in range(seg)], rows[j][2]))
    out.append(Piece([pt(len(rows) - 1, i) for i in range(seg)], [tuple(reversed(range(seg)))], SALT))
    for s in range(4):  # thanh kè quanh chân
        a = s * HALF + 0.35
        out.append(tube([(math.cos(a) * 0.95 - math.sin(a) * 0.62, 0.12, math.sin(a) * 0.95 + math.cos(a) * 0.62), (math.cos(a) * 0.96, 0.13, math.sin(a) * 0.96), (math.cos(a) * 0.95 + math.sin(a) * 0.62, 0.12, math.sin(a) * 0.95 - math.cos(a) * 0.62)], [0.1] * 3, PROP, seg=7, n=2))
    out += [lathe([(0.6, 1.36), (0.63, 1.4), (0.6, 1.44)], IRON, seg=14, caps=(False, False)), tube([(0.5, 1.42, 0.38), (0.56, 1.5, 0.46), (0.56, 1.38, 0.5)], [0.02] * 3, IRON, seg=4, n=4)] + lantern((0.57, 1.08, 0.5), 0.85, IRON, LAMP)
    return out + cubes((-0.6, 0, 0.62), 6, 0.2, 0.13)


def crib():
    """Cũi chống trần: gỗ tròn xếp chữ thập, nhồi muối vụn bên trong."""
    out = [box((0, 1.25, 0), (0.95, 2.5, 0.95), ROSE, j=0.05, b=0.08)]
    for i in range(12):
        y = 0.13 + i * 0.235
        for s in (-1, 1):
            a, b, w = (-0.78 - ri(0, 0.1), 0, 0), (0.78 + ri(0, 0.1), 0, 0), s * 0.54
            pts = [(a[0], y, w), (0, y, w), (b[0], y, w)] if i % 2 else [(w, y, a[0]), (w, y, 0), (w, y, b[0])]
            out.append(tube(pts, [0.125, 0.12, 0.125], PROP, seg=7, n=2, j=0.01))
    return out + [rock((ri(-0.2, 0.2), 2.95 + i * 0.12, ri(-0.2, 0.2)), 0.42 - i * 0.1, PALE if i % 2 else SALT) for i in range(3)] + cubes((0.1, 2.9, 0.3), 6, 0.25, 0.12)


def tub(load=True):
    """Goòng: thùng tôn tán đinh, bốn bánh, dọc theo trục X."""
    lo, up = (0.62, 0.36), (0.82, 0.5)
    ring = lambda w, d, y: [(-w, y, -d), (w, y, -d), (w, y, d), (-w, y, d)]
    out = [Piece(ring(*lo, 0.42) + ring(*up, 1.06), [(0, 1, 2, 3), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], RAIL), Piece(ring(lo[0] - 0.04, lo[1] - 0.04, 0.5) + ring(up[0] - 0.05, up[1] - 0.05, 1.05), [(1, 5, 4, 0), (2, 6, 5, 1), (3, 7, 6, 2), (0, 4, 7, 3)], RAIL)]
    r = ring(*up, 1.06)
    out += [tube([r[i], [(a + b) / 2 for a, b in zip(r[i], r[(i + 1) % 4])], r[(i + 1) % 4]], [0.045] * 3, IRON, seg=6, n=2) for i in range(4)]
    for x in (-0.36, 0.0, 0.36):
        out += [tube([(x, 0.42, 0.38), (x, 0.74, 0.445), (x, 1.02, 0.51)], [0.03] * 3, IRON, seg=4, n=2)]
        out += [ball((x + 0.18, y, 0.375 + (y - 0.42) * 0.22), 0.025, IRON, seg=6, rings=4) for y in (0.55, 0.92)]
    for x in (-0.4, 0.4):
        out.append(cyl((x, 0.23, 0), 0.04, 1.0, IRON, 7, (HALF, 0, 0)))
        for z in (-0.45, 0.45):
            out += many([lathe([(0.06, -0.05), (0.2, -0.045), (0.21, 0.0), (0.26, 0.012), (0.26, 0.05), (0.06, 0.05)], RAIL, seg=14)], (x, 0.23, z), rot=R(HALF if z < 0 else -HALF, 0, 0))
    out += [box((0, 0.38, z), (1.4, 0.1, 0.1), PROP, j=0.008, b=0.015) for z in (-0.28, 0.28)] + [tube([(0.82, 0.38, 0), (0.95, 0.36, 0), (1.0, 0.44, 0)], [0.03] * 3, IRON, seg=5, n=4)]
    if load:
        out += [sheet(9, 6, lambda u, v: ((u - 0.5) * 1.5, 1.0 + 0.36 * math.sin(u * PI) ** 0.7 * math.sin(v * PI) ** 0.7 + 0.05 * noise.cell(V((round(u * 9) * 3.3, round(v * 6) * 2.9, 1))), (0.5 - v) * 0.86), PALE)]
        out += [rock((ri(-0.5, 0.5), 1.28, ri(-0.2, 0.2)), ri(0.1, 0.17), SALT if i % 2 else PALE) for i in range(6)] + cubes((0.2, 1.3, 0.1), 4, 0.16, 0.1)
    return out


def tipped():
    """Goòng lật nghiêng, muối tràn ra sàn."""
    out = at(tub(False), (-0.2, 0.42, -0.35), rot=R(1.25, 0.2, 0))
    out.append(sheet(10, 7, lambda u, v: ((u - 0.5) * 1.75, max(0.01, 0.42 * math.sin(u * PI) * (1 - v) ** 1.3 + 0.05 * noise.cell(V((round(u * 10) * 3.1, round(v * 7) * 2.3, 7))) * (0 < u < 1) * (v < 1)), -0.05 + v * 0.95), PALE))
    return out + [rock((ri(-0.75, 0.75), 0.08, ri(0.3, 0.9)), ri(0.07, 0.16), SALT if i % 2 else ROSE) for i in range(9)] + cubes((0.5, 0.05, 0.5), 5, 0.2, 0.1)


def saltlamp():
    """Tảng muối đỏ rỗng ruột thắp lửa bên trong, đặt trên giá sắt; sáng ở 1,1."""
    out = [tube([(math.cos(a) * 0.5, 0, math.sin(a) * 0.5), (math.cos(a) * 0.3, 0.4, math.sin(a) * 0.3), (math.cos(a) * 0.4, 0.78, math.sin(a) * 0.4)], [0.045, 0.035, 0.03], IRON, seg=6, n=5) for a in [i * PI / 2 + 0.4 for i in range(4)]]
    out += [lathe([(0.4, 0.66), (0.44, 0.7), (0.4, 0.74)], IRON, seg=14, caps=(False, False)), lathe([(0.33, 0.36), (0.36, 0.4), (0.33, 0.43)], IRON, seg=12, caps=(False, False))]
    p = lathe([(0.2, 0.62), (0.4, 0.8), (0.42, 1.02), (0.31, 1.3), (0.17, 1.5), (0.05, 1.62)], EMBER, seg=8, shape=lambda a, y: 0.9 + 0.22 * noise.cell(V((round(a * 1.3) * 3.7, round(y * 5) * 2.1, 2))))
    return out + [p] + [rock((math.cos(a) * 0.4, 0.86, math.sin(a) * 0.4), 0.13, EMBER) for a in (0.5, 1.9, 3.3, 4.9)] + cubes((0.5, 0, 0.42), 4, 0.14, 0.1)


def pit_lamp():
    """Đèn thợ treo trên cọc gỗ đóng vào vách; gốc ở ngọn lửa."""
    out = [tube([(0, 0.42, -0.24), (0, 0.5, 0.0), (0, 0.46, 0.16)], [0.06, 0.05, 0.045], PROP, seg=7, n=4), tube([(0, 0.44, 0.1), (0.02, 0.36, 0.1), (0, 0.28, 0.1)], [0.016] * 3, IRON, seg=4, n=3)]
    return out + lantern((0, 0.02, 0.1), 1.05, GOLD, LAMP)


def picks():
    """Cuốc chim và xẻng bỏ lại."""
    out = [tube([(-0.62, 0.05, 0.1), (0, 0.07, 0.02), (0.55, 0.1, -0.1)], [0.04, 0.035, 0.035], PROP, seg=6, n=3), tube([(0.42, 0.06, 0.32), (0.55, 0.13, -0.1), (0.38, 0.06, -0.5)], [0.012, 0.055, 0.012], RAIL, seg=6, n=7)]
    out += [tube([(-0.5, 0.04, -0.45), (-0.1, 0.05, -0.2), (0.25, 0.05, 0.3)], [0.03] * 3, PROP, seg=6, n=3), sheet(3, 3, lambda u, v: (0.22 + v * 0.26 + (u - 0.5) * 0.2, 0.05 + 0.06 * (2 * u - 1) ** 2, 0.27 + v * 0.36 - (u - 0.5) * 0.17), RAIL, 0.015)]
    return out


def sacks():
    out = [rough(ball((-0.2, 0.2, 0), (0.42, 0.22, 0.28), SACK, seg=12, rings=8, rot=(0, 0.4, 0)), 0.05), rough(ball((0.35, 0.17, 0.3), (0.36, 0.19, 0.26), SACK, seg=12, rings=8, rot=(0, -0.7, 0)), 0.05)]
    out += [lathe([(0.05, 0), (0.09, 0.06), (0.13, 0.1)], SACK, (-0.6, 0.24, 0.17), 8, rot=(0, 0, 1.3), caps=(True, True)), lathe([(0.06, 0), (0.05, 0.03), (0.06, 0.05)], ROPE, (-0.57, 0.23, 0.16), 8, rot=(0, 0, 1.3), caps=(False, False))]
    return out + [rock((0.75, 0.05, 0.4), 0.09, PALE), rock((0.66, 0.04, 0.55), 0.06, PALE)] + cubes((0.8, 0, 0.2), 4, 0.12, 0.07)


def rails():
    """Một ô đường ray dọc trục Z: hai tà vẹt, hai thanh ray."""
    out = [box((ri(-0.03, 0.03), 0.045, z), (1.4, 0.09, 0.26), PROP, (0, ri(-0.05, 0.05), 0), j=0.012, b=0.02, skip='y') for z in (-0.66, 0.0, 0.66)]
    for x in (-0.45, 0.45):
        out += [box((x, 0.14, 0), (0.05, 0.12, 2.0), RAIL, skip='yzZ'), box((x, 0.195, 0), (0.085, 0.035, 2.0), RAIL, b=0.008, skip='yzZ')]
        out += [box((x + s * 0.06, 0.1, z), (0.05, 0.05, 0.07), IRON) for z in (-0.66, 0.66) for s in (-1, 1)]
    return out


def bend(section, seg=6):
    """Góc cua nối cạnh +X với cạnh +Z: quét mặt cắt [(lệch khỏi tim, cao)...] theo cung bán kính 1 quanh góc ô."""
    n = len(section)
    vs = [(1 - math.cos(t) * (1 + o), y, 1 - math.sin(t) * (1 + o)) for t in [i / seg * HALF for i in range(seg + 1)] for o, y in section]
    return vs, [(i * n + k, i * n + k + 1, (i + 1) * n + k + 1, (i + 1) * n + k) for i in range(seg) for k in range(n - 1)]


def rail_bend():
    out = []
    for i in range(3):
        t = (i + 0.5) * HALF / 3
        out.append(box((1 - math.cos(t), 0.045, 1 - math.sin(t)), (1.4, 0.09, 0.24), PROP, (0, -t, 0), j=0.012, b=0.02, skip='y'))
    for o in (-0.45, 0.45):
        out += [Piece(*bend([(o - 0.025, 0.08), (o - 0.043, 0.18), (o - 0.043, 0.212), (o + 0.043, 0.212), (o + 0.043, 0.18), (o + 0.025, 0.08)]), RAIL)]
    return out


def hoist():
    """Chuồng trục số bốn: bánh ròng rọc lớn trên giá gỗ, lồng sắt treo lưng chừng, bốn ngọn đèn còn sáng."""
    out = []
    for i in range(5):  # vách muối đẽo thành vòm quanh giếng
        for s in (-1, 1):
            w, h = 1.5, 6.3 + 0.7 * math.sin(i * 1.7 + s) - i * 0.5
            out.append(rough(box((s * (2.35 + i * 0.42), 3.0 + h / 2 - 0.4, -0.35 + 0.05 * i), (w, h, 0.7), [SALT, ROSE, PALE, SALT, ROSE][i], (0, s * 0.1 * i, s * -0.05), j=0.12, b=0.12), 0.08, 1.4))
    out += [box((0, 5.2, -0.55), (4.6, 5.2, 0.3), VOID, skip='z')]
    out += [rough(box((x, 8.9 - abs(x) * 0.18, -0.3), (1.3, 1.0, 0.75), SALT if i % 2 else PALE, (0, 0, -x * 0.12), j=0.1, b=0.12), 0.08, 1.4) for i, x in enumerate((-2.3, -1.15, 0.0, 1.15, 2.3))]
    # Giá chữ A
    for s in (-1, 1):
        out += [tube([(s * 2.55, 2.6, 1.0), (s * 1.75, 5.4, 0.75), (s * 0.95, 8.6, 0.5)], [0.23, 0.2, 0.18], PROP, seg=9, n=6, j=0.02), tube([(s * 1.75, 2.6, 0.1), (s * 1.5, 5.4, 0.2), (s * 0.95, 8.4, 0.3)], [0.17, 0.16, 0.15], PROP, seg=8, n=5)]
        out += [tube([(s * 2.2, 3.9, 0.95), (0, 5.2, 0.75), (-s * 1.45, 6.4, 0.62)], [0.08, 0.075, 0.07], PROP, seg=6, n=4)]
        out += [lathe([(0.25, -0.08), (0.27, 0), (0.25, 0.08)], IRON, (s * 1.72, 5.5, 0.74), 9, rot=(0.1, 0, s * 0.27), caps=(False, False))]
    out += [box((0, y, 0.7), (w, 0.26, 0.3), PROP, j=0.02, b=0.04) for y, w in ((6.35, 3.3), (8.45, 2.5))]
    # Bánh ròng rọc
    c, rad = V((0, 7.55, 1.05)), 1.35
    w = [lathe([(rad - 0.12, -0.1), (rad + 0.12, -0.13), (rad + 0.02, 0), (rad + 0.12, 0.13), (rad - 0.12, 0.1), (rad - 0.12, -0.1)], RAIL, seg=30, caps=(False, False)), lathe([(0.24, -0.2), (0.28, -0.1), (0.28, 0.1), (0.24, 0.2)], IRON, seg=12, caps=(True, True))]
    for i in range(8):
        a = i * PI / 4 + 0.15
        d = V((math.cos(a), 0, math.sin(a)))
        w.append(tube([d * 0.22, d * 0.7, d * (rad - 0.1)], [0.075, 0.05, 0.065], RAIL, seg=6, n=3))
    out += many(w, c, rot=R(HALF, 0, 0))
    # Cáp và lồng
    out += [tube([(0.02, 6.2, 1.2), (0, 6.0, 1.2), (0, 5.72, 1.2)], [0.035] * 3, IRON, seg=5, n=2), tube([(-rad - 0.02, 7.5, 1.05), (-1.9, 5.4, 1.2), (-2.5, 3.1, 1.6)], [0.03] * 3, IRON, seg=5, n=5)]
    x, z, y0, y1 = 0.92, 0.55, 3.75, 5.5
    out += [box((0, y0, 1.15), (x * 2 + 0.16, 0.14, z * 2 + 0.16), PROP, j=0.01, b=0.02), prism((0, y1, 1.15), (x * 2 + 0.3, 0.5, z * 2 + 0.24), RAIL)]
    for i in range(6):
        for zz in (z, -z):
            out.append(box((-x + i * x * 0.4, (y0 + y1) / 2, 1.15 + zz), (0.055, y1 - y0, 0.055), RAIL))
    out += [box((0, y, 1.15 + zz), (x * 2 + 0.1, 0.08, 0.07), IRON, b=0.01) for y in (4.35, 4.95, 5.48) for zz in (z, -z)]
    for i, lx in enumerate((-0.66, -0.24, 0.2, 0.64)):  # bốn thợ hóa muối vẫn đứng đợi, tay xách đèn
        h = 1.32 + 0.09 * math.sin(i * 2.3)
        b = [ball((lx, y0 + h * 0.35, 1.12), (0.17, h * 0.36, 0.17), SALT), ball((lx, y0 + h * 0.72, 1.12), (0.2, 0.22, 0.15), SALT), ball((lx, y0 + h, 1.16), (0.11, 0.14, 0.12), SALT)]
        out += [sculpt(b, PALE, voxel=0.05, smooth=2, tris=240), lathe([(0.15, 0), (0.12, 0.05), (0.1, 0.12), (0.02, 0.15)], IRON, (lx, y0 + h + 0.05, 1.15), 9)]
        out += [ball((lx, y0 + h + 0.12, 1.28), 0.055, LAMP, seg=7, rings=5)]
    out += lantern((-1.95, 5.1, 1.35), 1.7, GOLD, LAMP) + lantern((1.95, 5.1, 1.35), 1.7, GOLD, LAMP)
    out += [tube([(s * 1.75, 5.9, 0.9), (s * 1.95, 6.0, 1.25), (s * 1.95, 5.6, 1.35)], [0.035] * 3, IRON, seg=5, n=5) for s in (-1, 1)]
    # Biển số bốn vạch, chuông gọi
    out += [box((0, 9.0, 0.45), (1.7, 0.78, 0.12), PROP, (0.06, 0, -0.03), j=0.02, b=0.03)] + [box((-0.42 + i * 0.27, 9.0, 0.54), (0.09, 0.5, 0.04), GOLD, (0.06, 0, 0.05), b=0.01) for i in range(4)]
    out += [lathe([(0.24, 0), (0.21, 0.06), (0.15, 0.22), (0.08, 0.32), (0.02, 0.36)], GOLD, (2.45, 6.6, 0.95), 12), ball((2.45, 6.58, 0.95), 0.05, IRON, seg=6, rings=4)]
    for s in (-1, 1):
        out += cubes((s * 3.1, 3.2, 0.7), 14, 0.75, 0.36) + cubes((s * 3.55, 4.4, 0.4), 8, 0.5, 0.3)
    return out


# ---------- Nhà May Khăn Cưới ----------
NACRE = material('nacre', (0.36, 0.31, 0.35), (0.25, 0.27, 0.31), 'flat', 0.35, edge=(0.66, 0.58, 0.6), wear=0.7, bump=0.01, vary=0.6, grime=0.6, radius=0.012)
DADO = material('dado', (0.12, 0.155, 0.16), (0.065, 0.088, 0.1), 'wood', 0.7, edge=(0.36, 0.38, 0.36), wear=0.6, bump=0.013, vary=0.4)
TRIM = material('trim', (0.46, 0.38, 0.3), (0.32, 0.25, 0.2), 'wood', 0.6, edge=(0.68, 0.6, 0.5), wear=0.5, bump=0.008, vary=0.2)
CORAL = material('coralred', (0.42, 0.085, 0.09), (0.27, 0.045, 0.06), 'stone', 0.7, edge=(0.78, 0.36, 0.32), wear=0.8, bump=0.014, vary=0.35, grime=0.3, scale=2.4, glow=(0.05, 0.004, 0.006))
SILK = material('silk', (0.46, 0.395, 0.375), (0.34, 0.285, 0.28), 'cloth', 0.62, edge=(0.8, 0.76, 0.72), wear=0.3, bump=0.004, vary=0.14, grime=0.3, glow=(0.02, 0.016, 0.018))
VEIL = material('veilcloth', (0.62, 0.56, 0.56), (0.5, 0.45, 0.47), 'cloth', 0.55, edge=(0.9, 0.86, 0.86), wear=0.3, bump=0.003, vary=0.1, grime=0.3, glow=(0.05, 0.034, 0.038))
THREAD = material('thread', (0.45, 0.02, 0.045), (0.3, 0.012, 0.03), 'straw', 0.7, edge=(0.7, 0.1, 0.12), wear=0.3, bump=0.008, vary=0.25, grime=0.2)
PEARL = material('pearl', (0.9, 0.78, 0.7), (0.85, 0.7, 0.66), 'flat', 0.25, wear=0, bump=0.002, grime=0, vary=0.1, glow=(0.62, 0.42, 0.32))
GLASSY = material('mirror', (0.1, 0.2, 0.22), (0.16, 0.28, 0.3), 'flat', 0.12, wear=0, bump=0.002, grime=0.5, glow=(0.012, 0.035, 0.04))
LANE = material('lane', (0.4, 0.31, 0.29), (0.34, 0.255, 0.245), 'flat', 0.7, edge=(0.6, 0.5, 0.46), wear=0.3, bump=0.004, vary=0.05, grime=0.5)


def sprig(p, d, length, r, depth=2, spread=0.6):
    """San hô sừng hươu chẻ đôi nhiều lần, chót nhánh tù."""
    p, d = V(p), V(d).normalized()
    q = p + (d + V((ri(-0.15, 0.15), ri(-0.15, 0.15), ri(-0.1, 0.1)))).normalized() * length
    out = [tube([p, p.lerp(q, 0.5) + V((ri(-1, 1), ri(-1, 1), 0)) * r * 0.5, q], [r, r * 0.85, r * 0.72 if depth else r * 0.45], CORAL, seg=6 if depth > 1 else 5, n=2)]
    if depth:
        a = ri(0, 6)
        for i in range(2 + (depth > 1 and rng.random() < 0.4)):
            t = a + i * 2.4
            out += sprig(p.lerp(q, 0.96), d + V((math.cos(t), math.sin(t) * 0.8, 0.25 * math.sin(t))) * spread, length * ri(0.7, 0.92), r * 0.7, depth - 1, spread)
    return out


def scales(y0, y1, z=0.16, keep=None):
    """Vảy sò xếp ngói, hàng trên đè hàng dưới."""
    out, y, i, w = [], y0, 0, 2.0 / 6
    while y < y1 - 0.02:
        for k in range(7 if i % 2 else 6):
            x = -1 + (k + (0 if i % 2 else 0.5)) * w
            if keep and not keep(x, y):
                continue
            ring = [(math.cos(a) * w * 0.52, math.sin(a) * 0.25) for a in [PI + j * PI / 6 for j in range(7)]]
            pts = [(max(-1, min(1, x + dx)), y + 0.12 + dy, z + 0.055 + dy * 0.09) for dx, dy in ring] + [(min(1, x + w * 0.5), min(y1, y + 0.3), z + 0.01), (max(-1, x - w * 0.5), min(y1, y + 0.3), z + 0.01)]
            p = Piece(pts + [(max(-1, min(1, x)), y + 0.08, z + 0.1)], [(j, (j + 1) % 9, 9) for j in range(9)], NACRE)
            out.append(p)
        y, i = y + 0.21, i + 1
    return out


def bridal_wall(k):
    out = back(DADO) + [box((0, 0.12, 0.23), (2.0, 0.24, 0.16), DADO, j=0.006, b=0.02, skip='zyxX'), box((0, 1.18, 0.23), (2.0, 0.12, 0.2), TRIM, j=0.006, b=0.025, skip='zxX'), box((0, 3.27, 0.23), (2.0, 0.2, 0.18), TRIM, j=0.006, b=0.03, skip='zxX')]
    out += [box((x, 0.68, 0.18), (0.56, 0.72, 0.07), DADO, j=0.004, b=0.03, skip='z') for x in (-0.66, 0, 0.66)] + scales(1.24, 3.2)
    out += [box((-1.0, 1.7, 0.26), (0.16, 3.4, 0.2), TRIM, j=0.006, b=0.025, skip='zyY')]
    if k == 1:  # san hô mọc xuyên ván
        out += sprig((0.35, 0.0, 0.3), (-0.12, 1, 0.12), 0.75, 0.12, 3, 0.55) + sprig((0.6, 0.0, 0.32), (0.5, 1, 0.2), 0.42, 0.075, 2) + sprig((0.05, 0, 0.36), (-0.7, 1, 0.3), 0.32, 0.06, 1)
    if k == 2:  # khăn vắt hai móc
        f = lambda u, v: ((u - 0.5) * 1.55, 2.95 - math.sin(u * PI) * (0.42 + v * 0.55) - v * 0.18 - 0.55 * v * (abs(u - 0.5) * 2) ** 6, 0.3 + 0.05 * math.sin(v * 13 + u * 3) + 0.1 * math.sin(u * PI))
        out += [sheet(12, 7, f, SILK, 0.015)] + [ball((x, 2.96, 0.33), 0.06, GOLD, seg=8, rings=5) for x in (-0.77, 0.77)]
        out += [sheet(3, 6, lambda u, v, s=s: (s * (0.7 + u * 0.17), 2.94 - v * 1.15 - 0.08 * u, 0.32 + 0.035 * math.sin(u * 9 + v * 2)), SILK, 0.012) for s in (-1, 1)]
    return out


def bolts():
    """Kệ vải: súc vải trắng ngà xếp chồng, ống chỉ đỏ, một ngăn để trống."""
    out = back(DADO) + [box((x, 1.65, 0.4), (0.1, 3.3, 0.5), TRIM, j=0.006, b=0.015) for x in (-0.95, 0.95)] + [box((0, y, 0.4), (1.86, 0.08, 0.5), TRIM, j=0.006, b=0.012) for y in (0.12, 0.85, 1.55, 2.25, 3.24)]
    mats = [SILK, VEIL, SILK, NACRE, SILK]
    for row, y in enumerate((0.16, 0.89, 1.59)):
        x, i = -0.82, 0
        while x < 0.78:
            r = ri(0.1, 0.15)
            if not (row == 1 and 0.0 < x < 0.42):
                for j in range(2):
                    out.append(cyl((x + r * (1 + (j * 0.2)), y + r + j * r * 1.75, 0.42), r, 0.44 + ri(0, 0.08), mats[(i + j + row) % 5], 9, (HALF, 0, 0), caps=(False, True)))
                    out.append(cyl((x + r * (1 + (j * 0.2)), y + r + j * r * 1.75, 0.65), r * 0.3, 0.06, DADO, 6, (HALF, 0, 0)))
            x, i = x + r * 2.08, i + 1
    for i in range(6):
        out += at(bobbin(0.1, 0.27), (-0.7 + i * 0.28, 2.29, 0.42))
    out.append(sheet(5, 7, lambda u, v: (0.05 + u * 0.4, 0.93 - v * 0.85, 0.67 + 0.03 * math.sin(u * 8 + v * 3)), VEIL, 0.012))
    return out + sprig((0.93, 0.1, 0.62), (-0.05, 1, 0.1), 0.45, 0.06, 2)


def bobbin(r, h, mat=None):
    """Ống chỉ: hai mâm gỗ, chỉ quấn phồng ở giữa."""
    n = 6
    return [lathe([(r, 0), (r, h * 0.09), (r * 0.5, h * 0.11)], TRIM, seg=12), lathe([(r * 0.5, h * 0.89), (r, h * 0.91), (r, h)], TRIM, seg=12, caps=(True, True)), lathe([(r * (0.72 + 0.12 * math.sin((i + 0.5) / n * PI) + (0.03 if i % 2 else 0)), h * (0.1 + 0.8 * i / n)) for i in range(n + 1)], mat or THREAD, seg=12, caps=(False, False))]


def glass():
    """Gương đứng khung san hô, khăn phủ nửa mặt gương."""
    out = bridal_wall(0)
    c = V((0.1, 1.72, 0.42))
    ring = [(c.x + math.cos(a) * 0.62, c.y + math.sin(a) * 1.12, c.z) for a in [i / 24 * 2 * PI for i in range(24)]]
    out += [Piece([(x, y, z - 0.03) for x, y, z in ring], [tuple(range(24))], GLASSY), tube([V(ring[i % 24]) for i in range(0, 26, 2)], [0.075] * 13, CORAL, seg=7, n=24, j=0.03)]
    for i in range(9):
        a = 0.35 + i * 0.7
        out += sprig((c.x + math.cos(a) * 0.62, c.y + math.sin(a) * 1.12, c.z), (math.cos(a), math.sin(a), 0.25), 0.16, 0.045, 1)
    out += [tube([(c.x + s * 0.4, 0.75, 0.42), (c.x + s * 0.5, 0.35, 0.5), (c.x + s * 0.62, 0, 0.72)], [0.07, 0.065, 0.075], CORAL, seg=7, n=5, j=0.02) for s in (-1, 1)]
    f = lambda u, v: (c.x + 0.62 - u * 1.02, c.y + 1.2 - (u * 0.7) ** 2 * 0.9 - v * (2.0 - u * 1.1), 0.55 + 0.045 * math.sin(u * 17 + v * 2) + v * 0.05)
    return out + [sheet(12, 8, f, VEIL, 0.012)]


def form(h=1.75, veil=True, k=0):
    """Ma nơ canh mặc váy cưới, đầu là nhánh san hô; quay mặt +Z."""
    s = h / 1.75
    fold = lambda a, y: 1 + max(0, 1 - y / (0.95 * s)) * (0.09 * math.sin(a * 9 + k) + 0.05 * math.sin(a * 5 + 2 + k))
    out = [lathe([(0.56 * s, 0.01), (0.5 * s, 0.2 * s), (0.38 * s, 0.55 * s), (0.2 * s, 0.93 * s), (0.17 * s, 1.0 * s), (0.2 * s, 1.12 * s), (0.235 * s, 1.26 * s), (0.2 * s, 1.36 * s), (0.08 * s, 1.43 * s), (0.065 * s, 1.52 * s)], SILK, seg=26, shape=fold, squash=0.86)]
    out += [lathe([(0.19 * s, 0.94 * s), (0.2 * s, 0.98 * s), (0.18 * s, 1.03 * s)], THREAD, seg=16, squash=0.86, caps=(False, False))]
    out += [ball((0, 1.62 * s, 0.01), (0.1 * s, 0.13 * s, 0.11 * s), NACRE, seg=10, rings=7)]
    if veil:
        def f(u, v):
            a = -HALF + (u - 0.5) * 3.5
            r = (0.13 + 0.55 * v ** 1.4) * s * (1 + 0.07 * v * math.sin(u * 25 + k))
            return (math.cos(a) * r, (1.78 - 1.66 * v ** 1.15) * s, math.sin(a) * r * 0.95 - 0.02)
        out.append(sheet(18, 9, f, VEIL, 0.012))
        out += [lathe([(0.1 * s, 1.7 * s), (0.125 * s, 1.73 * s), (0.1 * s, 1.76 * s)], CORAL, seg=12, caps=(False, False))] + [ball((math.cos(a) * 0.12 * s, 1.76 * s, math.sin(a) * 0.12 * s), 0.028 * s, PEARL, seg=6, rings=4) for a in (0.5, 1.1, 1.6, 2.1, 2.7)]
    return out


def bridal_low():
    return back(DADO, 1.0) + [box((0, 0.12, 0.23), (2.0, 0.24, 0.16), DADO, j=0.006, b=0.02, skip='zyxX'), box((0, 0.92, 0.23), (2.0, 0.12, 0.18), TRIM, j=0.006, b=0.02, skip='zxX')] + [box((x, 0.55, 0.18), (0.56, 0.5, 0.07), DADO, j=0.004, b=0.03, skip='z') for x in (-0.66, 0, 0.66)]


def bridal_cap(k):
    out = [box((0, -0.03, 0), (1.03, 0.24, 1.03), DADO, j=0.01, b=0.03, skip='y')]
    out += [rough(ball((x, 0.06, z), (r, 0.13, r * 0.9), NACRE, seg=8, rings=5), 0.06) for x, z, r in ((-0.24, 0.2, 0.3), (0.26, -0.1, 0.27), (-0.1, -0.32, 0.22))]
    if k:
        for i in range(3 + k):
            a = i * 2.4 + k
            out += sprig((math.cos(a) * 0.24, 0.08, math.sin(a) * 0.24), (math.cos(a) * 0.5, 1, math.sin(a) * 0.5), 0.13 + 0.05 * k, 0.045, 1, 0.8)
    return out


def coral_pillar():
    """Ba thân san hô bện nhau đỡ trần, dải lụa quấn quanh, ngọc treo."""
    out = [lathe([(0.8, 0), (0.78, 0.16), (0.66, 0.24), (0.55, 0.3)], NACRE, seg=14, shape=lambda a, y: 1 + 0.06 * math.sin(a * 7), caps=(False, True))]
    for i in range(3):
        a = i * 2 * PI / 3
        out.append(tube([(math.cos(a + t * 3.2) * (0.3 + 0.16 * abs(t * 2 - 1) ** 2), 0.2 + t * 3.3, math.sin(a + t * 3.2) * (0.3 + 0.16 * abs(t * 2 - 1) ** 2)) for t in [j / 7 for j in range(8)]], [0.23, 0.2, 0.18, 0.165, 0.16, 0.165, 0.18, 0.2], CORAL, seg=8, n=14, j=0.05))
        b = a + 3.2
        for j in range(2):
            out += sprig((math.cos(b) * 0.45, 3.3, math.sin(b) * 0.45), (math.cos(b + j * 0.9 - 0.45), 0.7, math.sin(b + j * 0.9 - 0.45)), 0.36, 0.095, 2, 0.6)
        out += sprig((math.cos(a + 1.3) * 0.36, 1.3 + i * 0.35, math.sin(a + 1.3) * 0.36), (math.cos(a + 1.3), 0.5, math.sin(a + 1.3)), 0.22, 0.06, 1)
    f = lambda u, v: (lambda a, r, y: (math.cos(a) * r, y, math.sin(a) * r))(u * 9.5 + 0.4, 0.53 + 0.03 * math.sin(u * 40), 0.55 + u * 2.2 + (v - 0.5) * 0.24)
    return out + [sheet(44, 1, f, VEIL, 0.012), sheet(3, 6, lambda u, v: (0.4 + u * 0.22, 0.6 - v * 0.5, 0.42 + u * 0.1 + v * 0.18), VEIL, 0.012)] + [tube([(math.cos(a) * 0.5, 2.9, math.sin(a) * 0.5), (math.cos(a) * 0.62, 2.7, math.sin(a) * 0.62), (math.cos(a) * 0.62, 2.45, math.sin(a) * 0.62)], [0.012] * 3, THREAD, seg=4, n=4) for a in (0.3, 1.3)] + [ball((math.cos(a) * 0.62, 2.36, math.sin(a) * 0.62), 0.1, PEARL, seg=9, rings=7) for a in (0.3, 1.3)]


def reel():
    """Cuộn chỉ khổng lồ, kim cắm chéo, sợi chỉ xổ ra sàn."""
    out = bobbin(0.82, 2.3) + [lathe([(0.2, 2.3), (0.2, 2.42)], DADO, seg=12, caps=(False, True))]
    for i in range(9):  # vòng chỉ nổi
        r = 0.6 + 0.1 * math.sin((i + 0.5) / 9 * PI)
        out += many([lathe([(r + 0.02, -0.05), (r + 0.075, 0), (r + 0.02, 0.05)], THREAD, seg=16, caps=(False, False))], (0, 0.42 + i * 0.185, 0), rot=R(ri(-0.05, 0.05), i, ri(-0.05, 0.05)))
    out += [tube([(-0.55, 1.05, 0.72), (0.15, 1.85, 0.8), (0.72, 2.55, 0.78)], [0.012, 0.04, 0.045], STEEL, seg=6, n=3)]
    return out + [tube([(0.55, 0.5, 0.45), (0.85, 0.12, 0.55), (0.6, 0.04, 0.95), (0.05, 0.04, 0.9), (-0.35, 0.04, 1.0)], [0.035] * 5, THREAD, seg=5, n=12)]


def machine():
    """Bàn máy khâu đạp chân, tấm khăn đang may dở trùm xuống đất."""
    out = [box((0, 0.86, 0), (1.7, 0.09, 0.74), TRIM, j=0.008, b=0.02)]
    for s in (-1, 1):  # chân gang uốn
        for z in (-0.28, 0.28):
            out.append(tube([(s * 0.7, 0.82, z), (s * 0.55, 0.5, z * 0.6), (s * 0.72, 0.2, z), (s * 0.78, 0.02, z * 1.2)], [0.04, 0.035, 0.035, 0.045], IRON, seg=6, n=7))
        out.append(tube([(s * 0.6, 0.45, -0.2), (s * 0.6, 0.4, 0), (s * 0.6, 0.45, 0.2)], [0.025] * 3, IRON, seg=5, n=4))
    out += [box((0, 0.14, 0.05), (0.62, 0.04, 0.34), IRON, (0.12, 0, 0), b=0.01)] + many([lathe([(0.24, -0.02), (0.27, 0), (0.24, 0.02), (0.22, 0), (0.24, -0.02)], IRON, seg=18, caps=(False, False))], (0.5, 0.42, -0.08), rot=R(0, 0, HALF))
    body = [box((0.05, 0.95, -0.08), (0.95, 0.08, 0.3), RAIL, b=0.02), tube([(0.42, 0.95, -0.08), (0.42, 1.3, -0.08), (0.3, 1.42, -0.08), (-0.1, 1.42, -0.08), (-0.33, 1.38, -0.08)], [0.12, 0.1, 0.1, 0.09, 0.08], RAIL, seg=8, n=10), box((-0.34, 1.2, -0.08), (0.12, 0.42, 0.12), RAIL, b=0.02), cyl((-0.34, 0.99, -0.08), 0.014, 0.16, STEEL, 5)]
    body += many([lathe([(0.12, -0.03), (0.17, 0), (0.12, 0.03), (0.09, 0), (0.12, -0.03)], GOLD, seg=14, caps=(False, False))], (0.57, 1.28, -0.08), rot=R(0, 0, HALF)) + at(bobbin(0.055, 0.16), (0.1, 1.5, -0.08))
    out += body
    f = lambda u, v: (-0.78 + u * 0.95 + 0.06 * math.sin(v * 5), 0.94 - max(0, v - 0.3) ** 0.85 * 1.32, -0.3 + min(v, 0.42) * 1.72 + 0.05 * math.sin(u * 15) * min(1, v * 2) + max(0, v - 0.75) * 0.9)
    return out + [sheet(12, 10, f, VEIL, 0.012), tube([(0.1, 1.66, -0.08), (-0.2, 1.62, 0.0), (-0.34, 1.05, 0.0)], [0.008] * 3, THREAD, seg=4, n=5)]


def brides():
    """Hai hình nộm cô dâu đứng cạnh nhau trên bục, một cô chưa có khăn."""
    return [lathe([(0.9, 0), (0.9, 0.1), (0.84, 0.14)], TRIM, seg=16, squash=0.7)] + at(form(1.7, True, 0), (-0.38, 0.12, -0.05), 0.35) + at(form(1.5, False, 2), (0.45, 0.12, 0.05), -0.3) + sprig((0.45, 1.5, 0.05), (0.1, 1, 0), 0.16, 0.04, 2)


def clam():
    """Con trai khổng lồ há miệng ôm viên ngọc sáng trên chân san hô; sáng ở 1,15."""
    out = []
    for i in range(5):
        a = i * 1.257
        out.append(tube([(math.cos(a) * 0.5, 0, math.sin(a) * 0.5), (math.cos(a + 0.5) * 0.2, 0.4, math.sin(a + 0.5) * 0.2), (math.cos(a + 0.9) * 0.34, 0.82, math.sin(a + 0.9) * 0.34)], [0.09, 0.075, 0.06], CORAL, seg=6, n=6, j=0.02))
    def shell():
        def f(u, v):
            a, r = -2.75 + u * 5.5 + HALF, 0.05 + v * 0.62
            rib = 1 + 0.07 * v * math.cos(u * 40)
            return (math.cos(a) * r * rib, 0.2 * v ** 2 + 0.03 * v * math.cos(u * 40), math.sin(a) * r * rib)
        return sheet(26, 4, f, NACRE, 0.03)
    out += at([shell()], (0, 0.82, 0)) + at([shell()], (0, 1.02, -0.46), rot=R(-1.15, 0, 0))
    return out + [ball((0, 1.12, 0.02), 0.24, PEARL, seg=16, rings=11)] + sprig((0.45, 0, 0.35), (0.6, 1, 0.4), 0.25, 0.06, 2)


def shell_light():
    """Vỏ sò gắn vách ôm viên ngọc; gốc ở tâm sáng."""
    f = lambda u, v: (lambda a, r: (math.cos(a) * r, math.sin(a) * r * 1.05 - 0.08, -0.16 + 0.2 * v ** 2 + 0.02 * math.cos(u * 30) * v))(0.25 + u * 2.64, 0.05 + v * 0.36)
    return [sheet(18, 4, f, NACRE, 0.025), ball((0, 0.02, 0.08), 0.13, PEARL, seg=12, rings=9)] + sprig((0, -0.1, -0.12), (0.1, -1, 0.2), 0.2, 0.05, 1) + sprig((0, -0.1, -0.12), (-0.7, -0.6, 0.2), 0.16, 0.04, 1)


def spools():
    out = at(bobbin(0.13, 0.32), (-0.25, 0, 0.1)) + at(bobbin(0.11, 0.28, VEIL), (0.2, 0.11, -0.2), rot=R(HALF, 0.6, 0))
    return out + [tube([(0.2, 0.05, -0.1), (0.45, 0.03, 0.15), (0.1, 0.03, 0.4), (-0.3, 0.03, 0.35), (-0.6, 0.03, 0.55)], [0.018] * 5, THREAD, seg=4, n=12)] + many([tube([(-0.12, 0.03, 0), (0, 0.05, 0), (0.1, 0.03, 0)], [0.006, 0.014, 0.016], STEEL, seg=5, n=3)], (0.55, 0, 0.3), 0.7)


def scraps():
    out = [sheet(8, 6, lambda u, v: ((u - 0.5) * 1.0 + 0.1 * math.sin(v * 6), 0.02 + 0.07 * abs(math.sin(u * 7 + v * 3)) * math.sin(u * PI), (v - 0.5) * 0.7 + 0.08 * math.sin(u * 5)), SILK, 0.012), sheet(5, 4, lambda u, v: (0.4 + u * 0.4, 0.05 + 0.05 * math.sin(u * 8), 0.2 + v * 0.35), THREAD, 0.012)]
    for s in (-1, 1):  # kéo cắt vải
        out += [tube([(-0.35 + s * 0.02, 0.1, 0.1), (-0.52 + s * 0.05, 0.1, -0.1), (-0.68 + s * 0.02, 0.1, -0.32)], [0.03, 0.028, 0.005], STEEL, seg=5, n=3, flat=0.5)] + many([lathe([(0.075, -0.012), (0.09, 0), (0.075, 0.012), (0.06, 0), (0.075, -0.012)], STEEL, seg=10, caps=(False, False))], (-0.3 + s * 0.085, 0.1, 0.22))
    return out


def slippers():
    """Đôi giày cưới và bó hoa vỏ ốc."""
    out = []
    for x, z, a in ((-0.3, 0, 0.3), (-0.05, 0.14, 0.7)):
        out += at([sculpt([ball((0, 0.09, 0.12), (0.085, 0.06, 0.15), SILK), ball((0, 0.13, -0.1), (0.07, 0.09, 0.09), SILK)], SILK, voxel=0.022, tris=120, cut=[ball((0, 0.19, -0.02), (0.05, 0.08, 0.12), SILK)]), box((0, 0.05, -0.15), (0.05, 0.1, 0.05), TRIM)], (x, 0, z), a)
    for i in range(8):
        a = i * 2.4
        out.append(rough(ball((0.42 + math.cos(a) * 0.05 * math.sqrt(i), 0.12 + 0.02 * (i % 3), -0.2 + math.sin(a) * 0.05 * math.sqrt(i)), 0.07, [NACRE, CORAL, VEIL][i % 3], seg=7, rings=5), 0.02))
    return out + [tube([(0.45, 0.1, -0.15), (0.55, 0.05, 0.05), (0.62, 0.03, 0.25)], [0.05, 0.03, 0.045], VEIL, seg=6, n=4)]


def runner():
    """Một ô dải thảm lụa dọc trục Z, mép viền chỉ đỏ, giữa thêu chuỗi hình thoi; gợn khớp nhau ở đầu ô."""
    y = lambda x, z: 0.034 + 0.012 * math.sin(z * PI * 2 + x * 3) + 0.01 * math.cos(z * PI)
    out = [sheet(6, 8, lambda u, v: ((u - 0.5) * 1.3, y((u - 0.5) * 1.3, 1 - v * 2), 1 - v * 2), LANE)]
    strip = lambda x, w, n=8, d=0.02: sheet(1, n, lambda u, v: (x(v) + (u - 0.5) * w, y(x(v), 1 - v * 2) + d, 1 - v * 2), THREAD)
    for s in (-1, 1):
        out += [strip(lambda v: s * 0.56, 0.075), strip(lambda v: s * 0.46, 0.022), strip(lambda v: s * 0.24 * abs((v * 4) % 2 - 1), 0.04, 16)]
    return out


def runner_bend():
    flat = lambda a, b, y, n=6: sheet(n, 10, lambda u, v: (lambda t, o: (1 - math.cos(t) * (1 + o), y, 1 - math.sin(t) * (1 + o)))(v * HALF, a + (b - a) * u), LANE if n > 1 else THREAD, loc=lambda u, v: (u * 1.3, v * 1.6, 0))
    return [flat(-0.65, 0.65, 0.036)] + [flat(o - w, o + w, 0.05, 1) for o, w in ((-0.56, 0.038), (0.56, 0.038), (-0.46, 0.011), (0.46, 0.011))]


def gown():
    """Chiếc váy cưới khổng lồ may cho một người không tới: khăn phủ từ vòm san hô xuống, chỉ đỏ căng ra bốn phía."""
    out, y0 = [], 3.1
    out += [box((0, 5.6, -0.55), (7.4, 5.2, 0.3), DADO, skip='z')]
    # Vòm san hô
    for s in (-1, 1):
        out += [root([(s * 3.5, 2.8, 0.2), (s * 3.6, 5.2, 0.1), (s * 3.0, 7.6, 0.1), (s * 1.3, 9.35, 0.1), (0, 9.7, 0.1)], 0.5, CORAL, seg=10, n=16, j=0.12), root([(s * 2.9, 2.8, 0.5), (s * 3.25, 4.6, 0.55), (s * 2.7, 6.9, 0.4), (s * 1.9, 8.4, 0.3)], 0.3, CORAL, seg=8, n=12, j=0.08)]
        for i, (x, y, dx, dy) in enumerate(((3.6, 4.6, 1, 0.5), (3.55, 6.0, 1, 0.8), (3.0, 7.7, 0.8, 1), (1.9, 8.9, 0.4, 1), (0.8, 9.6, 0.15, 1), (3.3, 3.3, 1, 0.6))):
            out += sprig((s * x, y, 0.25), (s * dx, dy, 0.3), 0.62, 0.15, 3 if i in (1, 2, 3) else 2, 0.6)
    # Váy
    c = (0, 0, 0.95)
    fold = lambda a, y: 1 + max(0, 1 - (y - y0) / 2.9) * (0.08 * math.sin(a * 11) + 0.05 * math.sin(a * 5 + 1))
    out.append(lathe([(1.95, y0), (1.85, y0 + 0.4), (1.45, y0 + 1.4), (0.85, y0 + 2.45), (0.42, y0 + 3.0), (0.4, y0 + 3.15), (0.52, y0 + 3.5), (0.6, y0 + 3.9), (0.5, y0 + 4.2), (0.2, y0 + 4.38), (0.17, y0 + 4.65)], SILK, c, 52, shape=fold, squash=0.62))
    out += [lathe([(0.45, y0 + 2.96), (0.48, y0 + 3.07), (0.44, y0 + 3.2)], THREAD, c, 24, squash=0.62, caps=(False, False))]
    for i in range(3):  # bèo viền
        yy, rr = y0 + 0.45 + i * 0.72, 1.86 - i * 0.36
        out.append(lathe([(rr + 0.13, yy - 0.16), (rr + 0.09, yy), (rr - 0.12, yy + 0.12)], VEIL, c, 52, shape=lambda a, y: 1 + 0.035 * math.sin(a * 26) + 0.05 * math.sin(a * 11), squash=0.62, caps=(False, False)))
    head = sculpt([ball((0, y0 + 5.0, 1.0), (0.27, 0.36, 0.3), NACRE), ball((0, y0 + 4.86, 1.14), (0.19, 0.22, 0.19), NACRE), tube([(0, y0 + 4.4, 0.95), (0, y0 + 4.7, 0.97), (0, y0 + 4.9, 1.0)], [0.15, 0.13, 0.15], NACRE, seg=8, n=4)], NACRE, voxel=0.05, smooth=3, tris=420)
    out.append(head)
    for s in (-1, 1):  # tay chắp ôm bó hoa san hô
        out.append(tube([(s * 0.58, y0 + 4.05, 0.95), (s * 0.8, y0 + 3.35, 1.15), (s * 0.12, y0 + 3.05, 1.55)], [0.17, 0.14, 0.09], SILK, seg=9, n=9))
    for i in range(6):
        out += sprig((0.04 * (i - 2.5), y0 + 3.05, 1.6), (math.sin(i * 1.1) * 0.7, 0.7, 0.5 + 0.3 * math.cos(i * 2)), 0.26, 0.06, 2)
    # Khăn: từ vương miện tỏa lên vòm rồi đổ xuống hai bên
    out += [lathe([(0.27, 0), (0.34, 0.08), (0.27, 0.16)], CORAL, (0, y0 + 5.2, 0.98), 16, caps=(False, False))] + [ball((math.cos(a) * 0.32, y0 + 5.4, 0.98 + math.sin(a) * 0.3), 0.075, PEARL, seg=8, rings=6) for a in [0.1 + i * 0.42 for i in range(8)]]
    for s in (-1, 1):
        def f(u, v, s=s):
            top, far = V((s * 0.2, y0 + 5.42 - v * 0.55, 0.85 - v * 0.25)), V((s * (2.6 + 0.25 * v), 8.05 - v * 5.0, 0.62 + 0.55 * v))
            p = top.lerp(far, u)
            p.y -= math.sin(u * PI) * (0.75 + 0.35 * v)
            p.z += 0.09 * math.sin(v * 20 + u * 5) * (0.3 + u)
            return p
        out.append(sheet(14, 16, f, VEIL, 0.02))
        out += [sheet(7, 12, lambda u, v: (s * (2.15 + u * 0.95 + 0.12 * math.sin(v * 4)), 8.0 - v * 5.05 - 0.25 * u, 0.85 + 0.1 * math.sin(u * 14 + v * 2) + v * 0.3), VEIL, 0.02)]
    # Đuôi váy trải ra trước
    out.append(sheet(16, 8, lambda u, v: ((u - 0.5) * (2.7 + v * 1.9), y0 + 0.32 + 0.06 * math.sin(u * 22) * (1 - v * 0.4) - v * 0.02, 1.7 + v * 1.7 * (0.6 + 0.4 * math.sin(u * PI))), SILK, 0.03))
    for i, (x, y) in enumerate(((-3.2, 5.6), (-3.0, 7.2), (3.2, 5.9), (2.9, 7.4), (-1.6, 9.0), (1.6, 9.0))):  # chỉ căng, móc sắt
        a, b = V((0.35 * (1 if x > 0 else -1), y0 + 3.1 + 0.18 * (i % 3), 1.25)), V((x, y, 0.75))
        out += [tube([a, a.lerp(b, 0.5) - V((0, 0.12, 0)), b], [0.026] * 3, THREAD, seg=4, n=6), ball(b, 0.09, GOLD, seg=7, rings=5)]
    return out + [tube([(s * 2.35, 7.7, 0.9), (s * 2.35, 7.2, 1.2), (s * 2.35, 6.9, 1.25)], [0.02] * 3, THREAD, seg=4, n=4) for s in (-1, 1)] + [ball((s * 2.35, 6.68, 1.25), 0.24, PEARL, seg=14, rings=10) for s in (-1, 1)]


for k in range(3):
    add('hall_mine_wall%d' % k, mine_wall(k), 0.85)
    add('hall_mine_cap%d' % k, mine_cap(k), 0.9)
    add('hall_bridal_wall%d' % k, bridal_wall(k), 0.85)
    add('hall_bridal_cap%d' % k, bridal_cap(k), 0.9)
add('hall_mine_art0', lamp_board(), 0.9)
add('hall_mine_art1', buried(), 0.95)
add('hall_mine_low', mine_low(), 0.6)
add('hall_mine_pillar0', salt_pillar(), 0.9)
add('hall_mine_pillar1', crib(), 0.85)
add('hall_mine_sarcophagus0', tub(), 1.0)
add('hall_mine_sarcophagus1', tipped(), 0.9)
add('hall_mine_brazier', saltlamp(), 1.0)
add('hall_mine_torch', pit_lamp(), 1.1)
add('hall_mine_picks', picks(), 1.0)
add('hall_mine_sacks', sacks(), 0.9)
add('hall_mine_cubes', cubes((0, 0, 0), 13, 0.42, 0.13) + cubes((0.55, 0, 0.3), 5, 0.14, 0.07), 0.9)
add('hall_mine_line', rails(), 0.9)
add('hall_mine_bend', rail_bend(), 0.9)
add('hall_mine_mark', hoist(), 0.45)
add('hall_bridal_art0', bolts(), 0.9)
add('hall_bridal_art1', glass(), 0.9)
add('hall_bridal_low', bridal_low(), 0.6)
add('hall_bridal_pillar0', coral_pillar(), 0.9)
add('hall_bridal_pillar1', reel(), 0.8)
add('hall_bridal_sarcophagus0', machine(), 1.0)
add('hall_bridal_sarcophagus1', brides(), 0.9)
add('hall_bridal_brazier', clam(), 0.9)
add('hall_bridal_torch', shell_light(), 1.0)
add('hall_bridal_spools', spools(), 1.0)
add('hall_bridal_scraps', scraps(), 0.9)
add('hall_bridal_slippers', slippers(), 1.0)
add('hall_bridal_line', runner(), 0.8)
add('hall_bridal_bend', runner_bend(), 0.8)
add('hall_bridal_mark', gown(), 0.45)
done()
