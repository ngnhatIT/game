"""Gói arms: vũ khí năm lớp. Mỗi loại một hàm nhận bậc 0..2, bậc cao đổi hẳn lưỡi, đầu, chắn tay chứ không chỉ đổi màu; tên riêng thì hàm riêng.

Cán dựng thẳng theo Y, lưỡi nằm trong mặt XY; roll lúc chụp mới đặt chéo khung.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _items import *

ICE = M('ice', (0.25, 0.6, 1.0), (0.1, 0.3, 0.85), rough=0.08, wear=0.9, edge=(0.85, 0.97, 1), glow=(0.05, 0.22, 0.6), vary=0.3)
FROST = M('frost', (0.3, 0.44, 0.58), (0.13, 0.22, 0.34), rough=0.25, wear=0.9, edge=(0.9, 0.98, 1), bump=0.014, vary=0.2)
FIRE = M('fire', (1.0, 0.36, 0.05), (0.9, 0.12, 0.01), rough=0.4, wear=0, glow=(1.0, 0.25, 0.02))
FLARE = M('flare', (1.0, 0.62, 0.12), (0.95, 0.4, 0.04), rough=0.35, wear=0.5, edge=(1, 0.92, 0.6), glow=(0.62, 0.3, 0.03))
BOLT = M('bolt', (0.38, 0.32, 1.0), (0.22, 0.12, 0.85), rough=0.15, wear=0.7, edge=(0.9, 0.9, 1), glow=(0.22, 0.16, 0.7), vary=0.2)
MOON = M('moon', (0.72, 0.8, 0.95), (0.45, 0.54, 0.78), rough=0.3, wear=0.8, edge=(1, 1, 1), bump=0.012, glow=(0.12, 0.16, 0.28), vary=0.1)
CHAR = M('char', (0.05, 0.043, 0.042), (0.02, 0.017, 0.018), 'wood', rough=0.7, edge=(0.34, 0.27, 0.24), wear=0.8, bump=0.03)
PALE = M('pale', (0.56, 0.4, 0.23), (0.34, 0.21, 0.11), 'wood', rough=0.6, edge=(0.8, 0.64, 0.43), wear=0.5, bump=0.01)
COPPER = M('copper', (0.62, 0.27, 0.13), (0.36, 0.13, 0.06), rough=0.3, metal=1.0, edge=(1, 0.65, 0.42), wear=0.8, bump=0.005, radius=0.012)
WHITE = M('white', (0.6, 0.6, 0.6), (0.42, 0.42, 0.44), rough=0.3, metal=0.35, edge=(1, 0.98, 0.9), wear=0.7, bump=0.004, radius=0.012)
ROCK = M('rock', (0.38, 0.35, 0.31), (0.21, 0.19, 0.17), 'stone', rough=0.85, edge=(0.68, 0.63, 0.54), wear=0.9, bump=0.02)
TOOTH = M('tooth', (0.52, 0.48, 0.4), (0.29, 0.26, 0.21), 'stone', rough=0.6, edge=(0.92, 0.87, 0.72), wear=0.8, bump=0.014)
BLUE = M('blue', (0.07, 0.17, 0.5), (0.03, 0.07, 0.27), 'cloth', rough=0.75, edge=(0.4, 0.55, 0.95), wear=0.6, bump=0.008)
FUR = M('fur', (0.32, 0.23, 0.15), (0.15, 0.1, 0.065), 'straw', rough=0.95, edge=(0.6, 0.48, 0.34), wear=0.5, bump=0.03)
LEAF = M('leaf', (0.2, 0.4, 0.1), (0.08, 0.2, 0.05), 'plain', rough=0.6, edge=(0.5, 0.72, 0.28), wear=0.6, bump=0.008, vary=0.5)
SKY = M('sky', (0.12, 0.36, 0.62), (0.06, 0.16, 0.38), rough=0.25, metal=0.6, edge=(0.7, 0.9, 1), wear=0.9, bump=0.004)
STRING = M('string', (0.72, 0.66, 0.54), (0.55, 0.48, 0.38), rough=0.7, wear=0, bump=0.002)
CURSE = M('curse', (0.7, 0.02, 0.03), (0.35, 0.0, 0.01), rough=0.15, wear=0.8, edge=(1, 0.45, 0.35), glow=(0.3, 0.005, 0.01))


# ---------- lưỡi, cán ----------

def line(pts, n, smooth=True):
    """n + 1 điểm trên đường qua pts [(x, y)]; smooth=False giữ góc gãy (n nên là bội số đoạn)."""
    p = [V((*q, 0)) for q in pts]
    if smooth:
        return lib.bezier(p, n)
    out = []
    for i in range(n + 1):
        x = i / n * (len(p) - 1)
        k = min(int(x + 1e-6), len(p) - 2)
        out.append(p[k].lerp(p[k + 1], x - k))
    return out


def plate(a, b, t, mat, edge=SILVER, cut=0.7, two=False, flare=1.0, nv=5, z=0.0):
    """Lưỡi thép: từ sống a tới mép sắc b (hai dãy điểm cùng số lượng), dày nửa t; phần ngoài cut vát mỏng dần bằng vật liệu edge. two: hai mép đều sắc. flare > 1: eo thon rồi xòe ra mép."""
    def strip(v0, v1, h0, h1, m, nv):
        vs, faces = [], []
        for p, q in zip(a, b):
            h = min(t, (q - p).length * 0.4)
            for s in (1, -1):
                for j in range(nv + 1):
                    v = v0 + (v1 - v0) * j / nv
                    vs.append(V((p.x + (q.x - p.x) * v, p.y + (q.y - p.y) * v ** flare, z + s * h * (h0 + (h1 - h0) * j / nv))))
        w = nv + 1
        for i in range(len(a) - 1):
            o, n = i * 2 * w, (i + 1) * 2 * w
            for j in range(nv):
                faces += [(o + j, n + j, n + j + 1, o + j + 1), (o + w + j, o + w + j + 1, n + w + j + 1, n + w + j)]
            faces += [(o, o + w, n + w, n), (o + nv, n + nv, n + w + nv, o + w + nv)]
        for o in (0, (len(a) - 1) * 2 * w):
            faces.append(tuple(o + j for j in range(w)) + tuple(o + w + j for j in reversed(range(w))))
        return Piece(vs, faces, m, [(i * 0.03, k % w * 0.1, 0) for i in range(len(a)) for k in range(2 * w)])
    if two:
        c = (1 - cut) / 1
        return [strip(0, c, 0.05, 1, edge, 1), strip(c, 1 - c, 1, 1, mat, nv), strip(1 - c, 1, 1, 0.05, edge, 1)]
    return [strip(0, cut, 0.8, 1, mat, nv), strip(cut, 1, 1, 0.05, edge, 2)]


def curve(pts, ws, t, mat, edge=SILVER, n=26, saw=None, **k):
    """Lưỡi cong: pts là sống lưỡi, mép sắc nằm bên phải chiều đi, rộng ws; saw=(số răng, sâu) thì mép thành răng cưa."""
    a = line(pts, n)
    b = []
    for i, p in enumerate(a):
        d = (a[min(i + 1, n)] - a[max(i - 1, 0)]).normalized()
        w = lib.lerp_list(ws, i / n)
        if saw:
            w *= 1 + saw[1] * (1 - i * saw[0] / n % 1)
        b.append(p + V((d.y, -d.x, 0)) * w)
    return plate(a, b, t, mat, edge, **k)


def axe(s, y, h, pts, t, mat, edge=SILVER, flare=2.0, n=24, smooth=True, x0=0.0, **k):
    """Lưỡi rìu mọc từ cán về phía s: chân cao h mỗi bên quanh y, pts là mép sắc từ trên xuống."""
    return plate(line([(s * x0, y + h), (s * x0, y - h)], n), line([(s * x, q) for x, q in pts], n, smooth), t, mat, edge, flare=flare, **k)


def blade(ys, ws, t, mat, edge=SILVER, n=24, smooth=True, **k):
    """Lưỡi kiếm thẳng đứng hai mép: ys, ws (nửa rộng) từ chân lên mũi."""
    return plate(line([(-w, y) for y, w in zip(ys, ws)], n, smooth), line([(w, y) for y, w in zip(ys, ws)], n, smooth), t, mat, edge, two=True, **{'cut': 0.7, 'nv': 2, **k})


def haft(y0, y1, r, mat=WOODI, bend=0.015, seg=10, j=0.006):
    return [tube([(0, y0, 0), (bend, y0 * 0.66 + y1 * 0.34, 0), (-bend, y0 * 0.33 + y1 * 0.67, 0), (0, y1, 0)], [r * 0.94, r * 1.06, r, r * 1.08], mat, seg=seg, n=18, j=j)]


def rings(ys, r, t, mat, **k):
    return [ring((0, y, 0), r, t, mat, seg=20, n=8, **k) for y in ys]


def grip(y0, y1, r, mat=LEATHER, t=0.024):
    return wrap((0, y0, 0), (0, y1, 0), r, mat, max(3, round((y1 - y0) / 0.045)), t)


def cone(y0, y1, r, mat, seg=8):
    """Mũi nhọn ở chuôi hay đỉnh: từ đáy y0 tới mũi y1."""
    d = y1 - y0
    return [lathe([(r * 0.7, y0), (r, y0 + d * 0.15), (r * 0.8, y0 + d * 0.4), (0.002, y1)], mat, seg=seg, caps=(True, False))]


def tilt(pieces, z, c=(0, 0, 0)):
    """Xoay các khối quanh c trong mặt ảnh."""
    c, m = V(c), R(0, 0, z)
    for p in pieces:
        p.move(lambda q: m @ (q - c) + c)
    return pieces


def horn(s, pts, r, mat=BONEI, n=18, seg=9):
    k = len(pts) - 1
    return tube([(s * x, y, z) for x, y, z in pts], [r * (1 - 0.95 * (i / k) ** 1.6) for i in range(k + 1)], mat, seg=seg, n=n)


def flame(c, s, tongues=5, lean=0.0):
    """Ngọn lửa: lưỡi cam bao ngoài, lõi vàng."""
    x, y, z = c
    o = [ball((x, y + 0.1 * s, z), (0.24 * s, 0.26 * s, 0.22 * s), FIRE, 14, 9)]
    for i in range(tongues):
        a = i / tongues * 2 * PI + 0.5
        dx, dz, h = math.cos(a) * 0.17 * s, math.sin(a) * 0.15 * s, s * ri(0.55, 0.85)
        o.append(tube([(x + dx, y, z + dz), (x + dx * 1.7, y + h * 0.4, z + dz * 1.4), (x + dx * 0.9 + lean * 0.5, y + h * 0.75, z + dz), (x + dx * 1.5 + lean, y + h * 1.1, z + dz)], [0.12 * s, 0.13 * s, 0.07 * s, 0.004], FIRE, seg=8, n=12))
    o.append(tube([(x, y, z), (x + 0.04 * s, y + 0.45 * s, z), (x - 0.03 * s + lean * 0.6, y + 0.85 * s, z), (x + 0.05 * s + lean, y + 1.25 * s, z)], [0.16 * s, 0.17 * s, 0.09 * s, 0.004], FIRE, seg=9, n=14))
    return o + [tube([(x, y - 0.05 * s, z + 0.17 * s), (x, y + 0.25 * s, z + 0.22 * s), (x + lean * 0.4, y + 0.62 * s, z + 0.12 * s)], [0.1 * s, 0.11 * s, 0.004], FLARE, seg=8, n=9)]


def spine(y0, y1, n, r, mat=BONEI, prong=0.0):
    """Cán bằng đốt sống; prong > 0 thì mỗi đốt chìa gai hai bên."""
    o = [tube([(0, y0, 0), (0, (y0 + y1) / 2, 0), (0, y1, 0)], [r * 0.6] * 3, mat, seg=8, n=6)]
    for i in range(n):
        y = y0 + (y1 - y0) * (i + 0.5) / n
        o.append(lathe([(r * 0.7, y - 0.42 * (y1 - y0) / n), (r * 1.1, y - 0.2 * (y1 - y0) / n), (r * 0.8, y), (r * 1.1, y + 0.2 * (y1 - y0) / n), (r * 0.7, y + 0.42 * (y1 - y0) / n)], mat, seg=12, caps=(True, True)))
        if prong:
            o += both(lambda s: [spike((s * r * 0.5, y, 0), (s * (r + prong * 0.6), y + 0.02, 0), (s * (r + prong), y + prong * 0.55, 0), r * 0.5, mat, 6)])
    return o


def wing(s, c, spans, mat, a0, a1, w=0.075, z=0.0):
    """Cánh: các lông vũ dẹt xòe quạt từ c, góc a0 tới a1 so với trục ngang."""
    o = []
    for i, n in enumerate(spans):
        a = a0 + (a1 - a0) * i / (len(spans) - 1)
        d, up = V((s * math.cos(a), math.sin(a), 0)), V((-s * math.sin(a), math.cos(a), 0))
        c_ = V((s * c[0], c[1], z - i * 0.012))
        o.append(tube([c_, c_ + d * n * 0.5 - up * n * 0.05, c_ + d * n + up * n * 0.08], [w * 0.8, w, 0.006], mat, seg=8, n=9, flat=0.35))
    return o


def ribbon(pts, w, mat):
    """Dải vải bay trong mặt ảnh."""
    p = lib.bezier([V(q) for q in pts], 20)
    return [sheet(20, 2, lambda u, v: p[round(u * 20)] + V((0, (v - 0.5) * w * (1 - 0.35 * u), 0.03 * math.sin(u * 9))), mat, thick=0.03, loc=lambda u, v: (u, v, 0))]


def trio(base, build, rolls, view=(0, 0.3, 0), tris=380):
    """Ba bậc của một loại, mỗi bậc một góc nghiêng."""
    for t, tail in enumerate(TIERS):
        item(f'{base} {tail}', lambda: build(t), view=view, roll=rolls[t], tris=tris)


# ---------- Tử Linh Sư: lưỡi hái, liềm, trượng sọ, đại hái ----------

def peg(y, s=-1, mat=WOODI):
    """Tay nắm phụ trên cán lưỡi hái."""
    return [tube([(0, y, 0), (s * 0.12, y + 0.03, 0.02), (s * 0.24, y + 0.04, 0.02)], [0.045, 0.04, 0.05], mat, seg=8, n=6), ring((0, y, 0), 0.075, 0.025, LEATHER, seg=16, n=6)]


def scythe(t):
    if t == 0:  # lưỡi cùn mẻ, cán gỗ cong, buộc thừng
        o = [tube([(0.12, -1.1, 0), (-0.05, -0.6, 0), (0.05, 0.1, 0), (-0.02, 0.92, 0)], [0.06, 0.068, 0.062, 0.075], WOODI, seg=10, n=22, j=0.012)] + peg(-0.25)
        return o + curve([(-0.1, 0.78), (0.35, 0.95), (0.75, 0.82), (1.0, 0.45)], [0.2, 0.27, 0.22, 0.02], 0.045, RUST, IRONI, saw=(4, 0.16)) + grip(0.66, 0.92, 0.085, CORD)
    if t == 1:  # lưỡi dài vút, gai lưng, sọ khóa ở cổ
        o = haft(-1.05, 0.95, 0.062, WOODI, 0.05) + peg(-0.1) + grip(-0.62, -0.32, 0.072) + rings((-0.98, 0.45, 0.62), 0.075, 0.026, SILVER) + cone(-1.0, -1.25, 0.075, IRONI)
        o += curve([(-0.12, 0.85), (0.35, 1.12), (0.95, 0.9), (1.22, 0.1)], [0.2, 0.31, 0.27, 0.01], 0.05, IRONI)
        return o + curve([(-0.02, 0.98), (-0.25, 1.02), (-0.5, 1.22)], [0.16, 0.12, 0.01], 0.045, IRONI, n=10) + skull((0, 0.84, 0.12), 0.19)
    # cán đốt sống, lưỡi rộng mọc ba gai lưng, móc ngược phía sau
    o = spine(-0.95, 0.75, 12, 0.082) + grip(-0.55, -0.2, 0.095) + rings((-0.6, -0.15), 0.1, 0.03, GOLDI) + cone(-0.95, -1.35, 0.11, GOLDI)
    o += curve([(-0.15, 0.82), (0.3, 1.18), (0.95, 1.05), (1.32, 0.05)], [0.24, 0.4, 0.33, 0.01], 0.055, IRONI)
    o += [spike((x, y, 0), (x + 0.1, y + 0.2, 0), (x + 0.02, y + 0.42, 0), 0.07, GOLDI) for x, y in ((0.25, 1.05), (0.6, 1.1), (0.92, 0.98))]
    o += curve([(-0.02, 0.72), (-0.45, 0.85), (-0.7, 0.45)], [-0.02, -0.2, -0.01], 0.05, IRONI, n=14)
    return o + at(bigskull(0.26), (0, 0.86, 0.1)) + both(lambda s: [horn(s, ((0.12, 1.0, 0.1), (0.25, 1.2, 0.12), (0.2, 1.45, 0.1)), 0.06)])


def sickle(t):
    if t == 0:  # liềm nhỏ, chuôi là một khúc xương
        return bone((0, -0.95, 0), (0, -0.1, 0), 0.085) + grip(-0.6, -0.35, 0.085, CORD) + curve([(-0.02, -0.2), (-0.32, 0.15), (-0.22, 0.62), (0.25, 0.8), (0.62, 0.55)], [0.05, 0.2, 0.24, 0.18, 0.01], 0.05, BONEI, BONEI)
    if t == 1:  # lưỡi gần khép vòng, răng mọc phía trong
        o = haft(-1.05, -0.15, 0.075, BLACK, 0.0) + grip(-0.9, -0.4, 0.085) + rings((-0.97, -0.33), 0.095, 0.03, SILVER) + [ball((0, -1.1, 0), 0.115, BONEI, 12, 8)]
        o += curve([(0.02, -0.25), (-0.5, 0.05), (-0.58, 0.65), (-0.05, 1.05), (0.5, 0.8), (0.55, 0.38)], [0.06, 0.2, 0.25, 0.25, 0.18, 0.01], 0.055, BONEI, BONEI)
        o += [spike((x, y, 0), (x + dx * 0.5, y + dy * 0.5, 0), (x + dx, y + dy, 0), 0.05, BONEI) for x, y, dx, dy in ((-0.3, 0.12, 0.25, 0.1), (-0.34, 0.4, 0.27, 0), (-0.25, 0.66, 0.22, -0.13), (-0.02, 0.8, 0.07, -0.24), (0.22, 0.74, -0.04, -0.23))]
        return o + skull((0, -0.18, 0.09), 0.17)
    # vuốt ba xương sườn xòe từ một bàn tay sọ
    o = spine(-1.1, -0.2, 6, 0.09) + grip(-0.85, -0.5, 0.105) + rings((-0.92, -0.43), 0.115, 0.03, GOLDI) + cone(-1.08, -1.35, 0.1, GOLDI)
    for z, k, a in ((0.0, 1.15, 0.12), (0.05, 0.95, -0.5), (0.1, 0.78, -1.1)):
        o += tilt(at(curve([(0, 0), (-0.42, 0.3), (-0.38, 0.85), (0.15, 1.12), (0.62, 0.85)], [0.08, 0.19, 0.22, 0.17, 0.01], 0.055, BONEI, BONEI), (0, -0.2, z), scale=k), a, (0, -0.2, 0))
    return o + at(bigskull(0.24), (0.02, -0.18, 0.18)) + [ball((0.02 + s * 0.056, -0.175, 0.29), 0.022, SOUL, 8, 6) for s in (1, -1)]


def skullstaff(t):
    if t == 0:  # sọ cắm trên khúc xương dài
        return bone((0, -1.1, 0), (0, 0.2, 0), 0.075) + grip(-0.15, 0.12, 0.08, CORD) + at(bigskull(0.4, jaw=False), (0, 0.5, 0)) + [tube([(0.05, 0.05, 0.08), (0.16, -0.12, 0.1), (0.12, -0.34, 0.09)], [0.03, 0.028, 0.012], CORD, seg=6)]
    if t == 1:  # sừng dê vươn lên, cổ vàng
        o = haft(-1.15, 0.3, 0.068, BLACK, 0.0) + grip(-0.55, -0.2, 0.078) + rings((-0.6, -0.15), 0.09, 0.028, GOLDI) + cone(-1.1, -1.38, 0.08, GOLDI)
        o += at(bigskull(0.4), (0, 0.62, 0)) + [ball((s * 0.094, 0.632, 0.17), 0.034, SOUL, 8, 6) for s in (1, -1)] + [lathe([(0.07, 0.05), (0.2, 0.2), (0.16, 0.28)], GOLDI, seg=8)]
        return o + both(lambda s: [horn(s, ((0.17, 0.85, 0), (0.42, 1.02, 0), (0.42, 1.35, 0), (0.24, 1.6, 0)), 0.095, IRONI)])
    # sừng cừu xoắn, lửa hồn trên đỉnh, cánh sườn dưới cằm
    o = spine(-1.05, 0.25, 9, 0.08) + grip(-0.6, -0.25, 0.095) + rings((-0.66, -0.19), 0.105, 0.03, GOLDI) + cone(-1.03, -1.3, 0.1, GOLDI)
    o += at(bigskull(0.42), (0, 0.62, 0)) + [ball((s * 0.099, 0.632, 0.18), 0.037, SOUL, 8, 6) for s in (1, -1)]
    o += both(lambda s: [horn(s, ((0.2, 0.85, 0), (0.55, 1.02, 0), (0.82, 0.75, 0.02), (0.72, 0.4, 0.06), (0.48, 0.42, 0.1), (0.52, 0.62, 0.12)), 0.125, IRONI, 26)])
    o += both(lambda s: [spike((s * 0.05, 0.12 - k * 0.12, 0), (s * (0.3 - k * 0.05), 0.12 - k * 0.14, 0), (s * (0.42 - k * 0.08), 0.32 - k * 0.14, 0), 0.05, BONEI) for k in range(2)])
    return o + [gem((x, 1.05 + h * 0.6, 0), 0.085, h, SOUL, 5, (0, 0, -x * 1.4)) for x, h in ((0, 0.36), (0.14, 0.24), (-0.14, 0.24))]


def greatscythe(t):
    if t == 0:  # bản lưỡi to như cánh cửa, cán ngắn
        o = haft(-1.05, 0.8, 0.08, WOODI, 0.02) + grip(-0.35, 0.0, 0.09, CORD)
        return o + curve([(-0.3, 0.55), (0.1, 0.98), (0.8, 0.95), (1.15, 0.3)], [0.3, 0.52, 0.5, 0.02], 0.055, RUST, IRONI, saw=(5, 0.1)) + rings((0.42, 0.56, 0.7), 0.1, 0.035, IRONI)
    if t == 1:  # lưỡi móc sâu, quả tạ xích phía sau
        o = haft(-1.1, 0.9, 0.078, BLACK, 0.0) + grip(-0.6, -0.15, 0.088) + rings((-0.66, -0.09, 0.4), 0.1, 0.03, SILVER) + cone(-1.05, -1.3, 0.09, IRONI)
        o += curve([(-0.2, 0.62), (0.05, 1.2), (0.75, 1.32), (1.3, 0.75), (1.2, -0.05)], [0.3, 0.46, 0.5, 0.36, 0.01], 0.06, IRONI)
        o += [box((-0.2, 0.75, 0), (0.34, 0.3, 0.24), IRONI, b=0.04)] + [ring((-0.4, 0.6 - i * 0.12, 0), 0.05, 0.022, SILVER, (PI / 2 if i % 2 else 0, 0, PI / 2), 12, 6) for i in range(4)]
        return o + [ball((-0.4, 0.02, 0), 0.15, IRONI, 14, 9)] + round_(6, lambda c, s, i: spike((-0.4 + c * 0.12, 0.02 + s * 0.12, 0), (-0.4 + c * 0.2, 0.02 + s * 0.2, 0), (-0.4 + c * 0.27, 0.02 + s * 0.27, 0), 0.045, SILVER))
    # hai lưỡi xếp tầng, bốn gai xương dựng trên sống
    o = haft(-1.15, 0.95, 0.085, BLACK, 0.0) + grip(-0.7, -0.25, 0.095) + rings((-0.76, -0.19, 0.2), 0.11, 0.032, GOLDI) + cone(-1.1, -1.45, 0.11, GOLDI)
    o += curve([(-0.25, 0.75), (0.15, 1.2), (0.95, 1.15), (1.45, 0.35)], [0.26, 0.4, 0.36, 0.01], 0.06, IRONI)
    o += curve([(-0.1, 0.25), (0.25, 0.56), (0.7, 0.5), (1.0, -0.05)], [0.18, 0.28, 0.24, 0.01], 0.055, IRONI)
    o += [spike((x, y, 0), (x - 0.02, y + 0.22, 0), (x - 0.16, y + 0.42, 0), 0.07, BONEI) for x, y in ((0.02, 1.02), (0.32, 1.16), (0.65, 1.18), (0.98, 1.05))]
    o += [horn(-1, ((0.05, 0.85, 0), (0.4, 0.95, 0), (0.62, 0.7, 0), (0.6, 0.35, 0)), 0.1)]
    return o + at(bigskull(0.27), (0, 0.72, 0.1)) + [gem((0, 0.2, 0.1), 0.07, 0.12, RUBY)]


def malgrath():
    """Lưỡi răng cưa đỏ như máu, sống lưng gai, sọ mắt cháy."""
    o = [tube([(0.15, -1.2, 0), (-0.06, -0.6, 0), (0.08, 0.1, 0), (0, 0.95, 0)], [0.06, 0.085, 0.075, 0.09], NIGHT, seg=9, n=24)] + grip(-0.5, -0.12, 0.1) + rings((0.3, 0.42), 0.1, 0.03, GOLDI)
    o += [spike((x, y, 0), (x - 0.12, y + 0.04, 0), (x - 0.24, y + 0.18, 0), 0.045, NIGHT) for x, y in ((0.02, -0.85), (0.05, 0.12), (0.03, 0.42))]
    o += curve([(-0.2, 0.75), (0.15, 1.25), (0.9, 1.3), (1.45, 0.55), (1.4, -0.1)], [0.25, 0.36, 0.38, 0.3, 0.01], 0.06, NIGHT, CURSE, n=54, saw=(9, 0.55), cut=0.72)
    o += [spike((x, y, 0), (x + dx, y + 0.18, 0), (x + dx * 3, y + 0.38, 0), 0.075, NIGHT) for x, y, dx in ((0.05, 1.08, -0.06), (0.38, 1.24, -0.02), (0.74, 1.27, 0.04), (1.08, 1.08, 0.09))]
    return o + at(bigskull(0.3), (0, 0.82, 0.12)) + [ball((s * 0.071, 0.83, 0.26), 0.028, IRIS, 8, 6) for s in (1, -1)] + both(lambda s: [horn(s, ((0.14, 1.0, 0.12), (0.34, 1.1, 0.12), (0.4, 1.4, 0.1)), 0.07, NIGHT)])


def waning():
    """Trăng khuyết gần tròn làm lưỡi, sao nhỏ treo giữa."""
    o = haft(-1.35, 0.35, 0.065, NIGHT, 0.0) + grip(-0.75, -0.35, 0.075, BLUE) + rings((-0.8, -0.3, 0.05, 0.16), 0.085, 0.028, SILVER) + cone(-1.3, -1.6, 0.085, SILVER)
    a0, a1, c = -2.55, -7.1, V((0.38, 0.82, 0))
    arc = [(c.x + 0.8 * math.cos(a0 + (a1 - a0) * i / 12), c.y + 0.8 * math.sin(a0 + (a1 - a0) * i / 12)) for i in range(13)]
    o += curve(arc, [0.01, 0.22, 0.34, 0.38, 0.34, 0.2, 0.01], 0.07, MOON, SILVER, n=40)
    o += [spike((-0.2, 0.32, 0), (-0.05, 0.3, 0), (0.08, 0.2, 0), 0.05, SILVER), ring((0, 0.3, 0), 0.1, 0.045, SILVER, seg=20, n=8)]
    return o + [tube([(0.52, 1.25, 0), (0.5, 1.1, 0), (0.5, 0.95, 0)], [0.022] * 3, SILVER, seg=6), gem((0.5, 0.78, 0), 0.12, 0.22, MOON, 4), gem((0.5, 0.78, 0), 0.1, 0.17, MOON, 4, (0, 0, PI / 2))]


def eclipse():
    """Hai lưỡi quay ngược nhau quanh cán, đĩa nhật thực rực viền ở giữa."""
    o = haft(-0.95, 0.95, 0.085, NIGHT, 0.0) + grip(-0.62, -0.38, 0.095) + grip(0.38, 0.62, 0.095) + rings((-0.7, -0.32, 0.32, 0.7), 0.11, 0.03, GOLDI)

    def side(s):
        p = curve([(-0.2, 0.8), (0.2, 1.22), (0.85, 1.12), (1.2, 0.2)], [0.24, 0.4, 0.36, 0.01], 0.065, NIGHT, FIRE, cut=0.8)
        p += [spike((x, y, 0), (x - 0.02, y + 0.18, 0), (x - 0.12, y + 0.36, 0), 0.065, GOLDI) for x, y in ((0.08, 1.02), (0.4, 1.13))] + [ball((0, 0.92, 0), 0.15, GOLDI, 12, 8), gem((0, 0.92, 0.12), 0.07, 0.1, CURSE)]
        return p if s > 0 else tilt(p, PI)
    o += both(side) + [ball((0, 0, 0.02), (0.29, 0.29, 0.14), VOID, 26, 14), ring((0, 0, 0.05), 0.3, 0.05, FLARE, (PI / 2, 0, 0), 40, 10)]
    return o + [spike((math.cos(a) * 0.3, math.sin(a) * 0.3, 0), (math.cos(a) * 0.4, math.sin(a) * 0.4, 0), (math.cos(a + 0.15) * (0.52 + 0.1 * (i % 2)), math.sin(a + 0.15) * (0.52 + 0.1 * (i % 2)), 0), 0.055, FIRE) for i in range(12) for a in [i / 12 * 2 * PI + 0.2]]


trio('Lưỡi Hái', scythe, (0.35, 0.5, 0.62))
trio('Liềm Xương', sickle, (-0.45, -0.7, -0.35))
trio('Quyền Trượng Sọ', skullstaff, (-0.7, -0.6, -0.45), view=(0.05, 0.35, 0), tris=480)
trio('Đại Hái', greatscythe, (0.8, 0.95, 0.7))
item('Lời Nguyền Của Malgrath', malgrath, view=(0, 0.25, 0), roll=0.45, tris=600)
item('Vầng Trăng Tàn', waning, view=(0, 0.25, 0), roll=-0.55, tris=460)
item('Nguyệt Thực, Lưỡi Hái Đầu Tiên', eclipse, view=(0, 0.2, 0), roll=-0.75, tris=620)


# ---------- Man Tộc: rìu, rìu hai lưỡi, búa, đại phủ ----------

def fur(y, r, n=9, h=0.2):
    """Vòng lông thú quanh cổ cán."""
    return round_(n, lambda c, s, i: tube([(c * r, y + 0.06, s * r), (c * r * 1.5, y - h * 0.4, s * r * 1.5), (c * r * 1.35, y - h * ri(0.9, 1.2), s * r * 1.35)], [0.045, 0.055, 0.006], FUR, seg=6, n=6))


def waraxe(t):
    if t == 0:  # rìu đốn củi một lưỡi nhỏ
        return haft(-1.0, 0.72, 0.075, WOODI, 0.05, j=0.012) + axe(1, 0.45, 0.15, [(0.5, 0.78), (0.62, 0.45), (0.52, 0.08)], 0.07, RUST, IRONI, flare=1.6) + [box((-0.02, 0.45, 0), (0.24, 0.32, 0.2), RUST, b=0.03)] + grip(-0.82, -0.5, 0.085, CORD)
    if t == 1:  # rìu râu: mép dưới kéo dài, mỏ nhọn sau gáy
        o = haft(-1.05, 0.88, 0.075) + grip(-0.85, -0.35, 0.085) + rings((-0.92, -0.28), 0.095, 0.03, GOLDI) + [ball((0, -1.1, 0), 0.115, GOLDI, 12, 8)]
        o += axe(1, 0.5, 0.18, [(0.5, 1.0), (0.8, 0.62), (0.72, 0.05), (0.42, -0.35)], 0.075, IRONI, flare=2.2) + [box((0, 0.5, 0), (0.24, 0.42, 0.21), IRONI, b=0.04)]
        return o + [spike((-0.08, 0.52, 0), (-0.35, 0.56, 0), (-0.58, 0.42, 0), 0.1, IRONI, 5)] + rings((0.24, 0.76), 0.1, 0.03, GOLDI)
    # lưỡi trăng hai ngạnh, ba gai gáy, mũi giáo, sọ và lông thú
    o = haft(-1.1, 0.95, 0.08, WOODI, 0.0) + grip(-0.9, -0.4, 0.09) + rings((-0.96, -0.33), 0.1, 0.032, GOLDI) + cone(-1.05, -1.32, 0.11, GOLDI) + fur(0.1, 0.08)
    o += axe(1, 0.5, 0.2, [(0.3, 1.28), (0.82, 1.0), (1.0, 0.48), (0.8, -0.05), (0.3, -0.3)], 0.08, IRONI, flare=2.6) + [box((0, 0.5, 0), (0.28, 0.5, 0.24), IRONI, b=0.05)]
    o += [spike((-0.08, 0.5 + k * 0.2, 0), (-0.32, 0.52 + k * 0.25, 0), (-0.55 + abs(k) * 0.08, 0.6 + k * 0.4, 0), 0.085, GOLDI, 6) for k in (-1, 0, 1)]
    return o + cone(0.92, 1.45, 0.1, IRONI, 4) + skull((0.02, 0.5, 0.17), 0.2)


def twinaxe(t):
    if t == 0:  # hai lưỡi hình thang thẳng, đóng nêm
        return haft(-1.05, 0.8, 0.075, WOODI, 0.03, j=0.012) + both(lambda s: axe(s, 0.45, 0.13, [(0.46, 0.8), (0.5, 0.45), (0.46, 0.1)], 0.07, RUST, IRONI, flare=1.0)) + grip(0.24, 0.32, 0.09, CORD) + grip(0.6, 0.7, 0.09, CORD) + grip(-0.75, -0.45, 0.085, CORD)
    if t == 1:  # hai lưỡi trăng cân đối
        o = haft(-1.1, 0.95, 0.075) + grip(-0.8, -0.3, 0.085) + rings((-0.87, -0.23, 0.1, 0.86), 0.098, 0.03, SILVER) + [ball((0, -1.12, 0), 0.12, SILVER, 12, 8)]
        return o + both(lambda s: axe(s, 0.5, 0.17, [(0.42, 1.02), (0.68, 0.78), (0.75, 0.48), (0.66, 0.16), (0.38, -0.08)], 0.08, IRONI, flare=2.4)) + [ball((0, 0.5, 0), (0.17, 0.22, 0.15), IRONI, 14, 9), ball((0, 0.5, 0.13), 0.07, SILVER, 10, 7)]
    # cánh bướm: sừng trên vươn cao, ngạnh dưới móc vào, giáo nhọn giữa
    o = haft(-1.15, 0.9, 0.082, BLACK, 0.0) + grip(-0.9, -0.42, 0.092) + rings((-0.97, -0.35, 0.02), 0.108, 0.032, GOLDI) + cone(-1.1, -1.4, 0.1, GOLDI) + fur(-0.02, 0.09)
    o += both(lambda s: axe(s, 0.5, 0.2, [(0.52, 1.5), (0.82, 1.05), (0.88, 0.55), (0.7, 0.1), (0.24, -0.22)], 0.085, IRONI, flare=2.8) + [spike((s * 0.3, 0.52, 0.06), (s * 0.44, 0.56, 0.1), (s * 0.52, 0.7, 0.06), 0.045, GOLDI)])
    return o + cone(0.8, 1.32, 0.1, GOLDI, 4) + [ball((0, 0.5, 0), (0.2, 0.26, 0.17), GOLDI, 14, 9), gem((0, 0.5, 0.17), 0.1, 0.14, RUBY)]


def gatehammer(t):
    if t == 0:  # khúc gỗ phá cổng đai sắt
        o = haft(-1.05, 0.6, 0.085, WOODI, 0.02, j=0.012) + grip(-0.85, -0.5, 0.095, CORD)
        return o + [lathe([(0.24, -0.52), (0.28, -0.48), (0.27, 0), (0.28, 0.48), (0.24, 0.52)], WOODI, (0, 0.55, 0), 12, (0, 0, PI / 2), caps=(True, True))] + [ring((x, 0.55, 0), 0.285, 0.038, RUST, (0, 0, PI / 2), 20, 6, 2.0) for x in (-0.36, 0.36)]
    if t == 1:  # khối sắt vuông, mặt búa đóng gai tháp
        o = haft(-1.1, 0.8, 0.085, WOODI, 0.0) + grip(-0.8, -0.35, 0.095) + rings((-0.87, -0.28), 0.108, 0.032, SILVER) + [box((0, -1.12, 0), (0.2, 0.16, 0.2), IRONI, b=0.04)]
        o += [box((0, 0.55, 0), (0.8, 0.5, 0.46), IRONI, b=0.06)] + [box((s * 0.46, 0.55, 0), (0.2, 0.64, 0.58), IRONI, b=0.05) for s in (1, -1)] + [box((0, 0.55, 0), (0.18, 0.58, 0.54), SILVER, b=0.04)]
        return o + [lathe([(0.1, 0), (0.002, 0.16)], SILVER, (s * 0.55, 0.55 + y, z), 4, (0, 0, -s * PI / 2), turn=PI / 4, caps=(True, False)) for s in (1, -1) for y in (-0.18, 0.18) for z in (-0.15, 0.15)]
    # đầu cừu đực bằng sắt húc về trước, sừng xoắn vàng
    o = haft(-1.2, 0.8, 0.088, BLACK, 0.0) + grip(-0.9, -0.4, 0.098) + rings((-0.97, -0.33, 0.12), 0.115, 0.034, GOLDI) + cone(-1.15, -1.42, 0.12, GOLDI)
    head = [ball((0.12, 0.66, 0), (0.46, 0.36, 0.28), IRONI, 18, 12), tube([(0.35, 0.68, 0), (0.75, 0.52, 0), (1.02, 0.24, 0)], [0.27, 0.21, 0.16], IRONI, seg=12, n=8), ball((1.03, 0.22, 0), (0.15, 0.17, 0.18), IRONI, 12, 8), tube([(0.35, 0.45, 0), (0.65, 0.28, 0), (0.9, 0.08, 0)], [0.18, 0.12, 0.09], IRONI, seg=10, n=8)]
    o += [sculpt(head, IRONI, voxel=0.03, smooth=2, tris=1800), box((-0.36, 0.62, 0), (0.2, 0.56, 0.5), GOLDI, b=0.05), box((-0.52, 0.62, 0), (0.2, 0.68, 0.6), IRONI, b=0.06)]
    horns = [(0.28, 0.92, 0.2), (0.12, 1.2, 0.28), (-0.22, 1.16, 0.36), (-0.36, 0.84, 0.4), (-0.16, 0.56, 0.42), (0.12, 0.62, 0.44), (0.1, 0.84, 0.46)]
    o += [tube([(x, y, z * k) for x, y, z in horns], [0.12, 0.125, 0.115, 0.1, 0.075, 0.05, 0.01], GOLDI, seg=9, n=30) for k in (1, -1)]
    return o + [ball((0.56, 0.7, 0.2), 0.065, IRIS, 10, 7), ball((1.1, 0.27, 0.13), 0.035, VOID, 8, 6), tube([(0.44, 0.84, 0.17), (0.57, 0.8, 0.24), (0.7, 0.68, 0.19)], [0.03, 0.05, 0.02], IRONI, seg=7, n=8), tube([(0.6, 0.36, 0.13), (0.8, 0.24, 0.15), (0.98, 0.09, 0.13)], [0.016, 0.03, 0.02], VOID, seg=6, n=8)]


def greataxe(t):
    if t == 0:  # lưỡi dài dọc cán như đao phủ
        return haft(-1.15, 1.0, 0.08, WOODI, 0.02, j=0.012) + axe(1, 0.42, 0.42, [(0.06, 1.42), (0.42, 1.1), (0.55, 0.45), (0.42, -0.1), (0.2, -0.3)], 0.065, RUST, IRONI, flare=1.3) + rings((0.08, 0.76), 0.1, 0.04, IRONI) + grip(-0.8, -0.4, 0.09, CORD)
    if t == 1:  # bản rìu vuông vai, búa đối trọng sau gáy
        o = haft(-1.2, 0.95, 0.085) + grip(-0.85, -0.3, 0.095) + rings((-0.92, -0.23), 0.11, 0.032, GOLDI) + cone(-1.15, -1.4, 0.1, IRONI)
        o += axe(1, 0.5, 0.36, [(0.72, 1.05), (0.98, 0.95), (1.05, 0.5), (0.98, 0.05), (0.72, -0.05)], 0.085, IRONI, flare=1.0, cut=0.78) + [box((0.0, 0.5, 0), (0.3, 0.86, 0.26), IRONI, b=0.05), box((-0.32, 0.5, 0), (0.4, 0.34, 0.3), IRONI, b=0.05), box((-0.5, 0.5, 0), (0.14, 0.46, 0.4), SILVER, b=0.04)]
        return o + [ring((0.45, 0.5, 0.08), 0.15, 0.035, GOLDI, (PI / 2, 0, 0), 24, 7), ball((0.45, 0.5, 0.06), (0.14, 0.14, 0.05), VOID, 16, 8)] +[ball((0, 0.5 + y, 0.13), 0.045, GOLDI, 8, 6) for y in (-0.28, 0, 0.28)]
    # một bên lưỡi khổng lồ nuốt cả đỉnh, bên kia hai vuốt sắt
    o = haft(-1.25, 0.95, 0.09, BLACK, 0.0) + grip(-0.95, -0.42, 0.1) + rings((-1.02, -0.35), 0.118, 0.034, GOLDI) + cone(-1.2, -1.55, 0.125, IRONI)
    o += axe(1, 0.45, 0.28, [(-0.25, 1.55), (0.6, 1.4), (1.15, 0.75), (1.1, 0.0), (0.6, -0.55)], 0.09, IRONI, flare=2.0, cut=0.76)
    o += curve([(-0.05, 0.6), (-0.4, 0.78), (-0.78, 0.55)], [-0.24, -0.2, -0.01], 0.07, IRONI, n=14) + curve([(-0.05, 0.2), (-0.35, 0.34), (-0.62, 0.12)], [-0.2, -0.16, -0.01], 0.07, IRONI, n=14)
    return o + at(bigskull(0.3), (0.02, 0.42, 0.12)) + [ball((s * 0.071 + 0.02, 0.43, 0.26), 0.026, IRIS, 8, 6) for s in (1, -1)] + both(lambda s: [horn(s, ((0.14, 0.58, 0.12), (0.34, 0.64, 0.14), (0.38, 0.88, 0.12)), 0.07)])


def molar():
    """Chiếc răng hàm bằng đá: mặt nhai bốn múi nện về trước, chân răng chĩa sau."""
    e = lambda p, r: ball(p, r, TOOTH, 12, 9)
    core = [e((0.12, 0.62, 0), (0.42, 0.42, 0.36))] + [e((0.45, 0.62 + y, z), (0.2, 0.22, 0.2)) for y in (-0.25, 0.25) for z in (-0.17, 0.17)] + [e((0.42, 0.62, 0), (0.12, 0.3, 0.25))]
    core += [tube([(-0.05, 0.62 + y, 0), (-0.45, 0.62 + y * 1.35, 0), (-0.85, 0.62 + y * 0.9, 0)], [0.2, 0.16, 0.04], TOOTH, seg=9, n=9) for y in (-0.27, 0.27)]
    o = haft(-1.2, 0.45, 0.095, WOODI, 0.02, j=0.015) + grip(-0.85, -0.4, 0.105) + cone(-1.15, -1.4, 0.12, ROCK, 5) + fur(0.12, 0.1, 9, 0.24)
    o += [sculpt(core, TOOTH, voxel=0.035, smooth=3, tris=2200)] + [ring((-0.02, 0.62, 0), 0.42, 0.055, GOLDI, (0, 0, PI / 2), 30, 8, 1.8, 0.9), box((-0.02, 0.2, 0), (0.26, 0.2, 0.3), GOLDI, b=0.04), gem((-0.02, 0.62, 0.4), 0.1, 0.15, FLARE, 4)]
    o += [tube([(x, y, z) for x, y, z in q], [0.03, 0.028, 0.006], FIRE, seg=5, n=9) for q in (((0.1, 0.64, 0.36), (0.24, 0.72, 0.34), (0.42, 0.66, 0.32)), ((0.1, 0.56, 0.355), (0.22, 0.46, 0.33), (0.34, 0.3, 0.27)), ((-0.14, 0.72, 0.32), (-0.3, 0.86, 0.18), (-0.5, 0.96, 0.13)))]
    return o +[rock((-0.02 + x, 1.06 + y, 0.05), 0.12, ROCK) for x, y in ((0, 0), (0.16, -0.05))]


def widow():
    """Rìu một lưỡi sứt ba miếng, phủ băng, khăn tang đen bay ở cổ."""
    o = haft(-1.2, 0.95, 0.075, PALE, 0.03) + grip(-0.85, -0.35, 0.085, BLACK) + rings((-0.92, -0.28), 0.098, 0.03, SILVER) + cone(-1.15, -1.45, 0.09, ICE, 6)
    edge = [(0.25, 1.35), (0.64, 1.18), (0.6, 0.96), (0.88, 0.9), (1.0, 0.66), (0.62, 0.54), (0.66, 0.4), (1.0, 0.32), (0.9, 0.04), (0.6, 0.06), (0.7, -0.14), (0.4, -0.36)]
    o += axe(1, 0.5, 0.2, edge, 0.08, FROST, ICE, flare=2.2, n=33, smooth=False, cut=0.86) + [box((0, 0.5, 0), (0.26, 0.5, 0.22), SILVER, b=0.05)]
    o += [spike((-0.08, 0.6 - k * 0.18, 0), (-0.22, 0.6 - k * 0.2, 0), (-0.42 + k * 0.08, 0.72 - k * 0.24, 0), 0.075, ICE, 5) for k in range(2)]
    o += [spike((0.14 + i * 0.11, 0.24 - i * 0.05, 0.03), (0.14 + i * 0.11, 0.08 - i * 0.05, 0.03), (0.14 + i * 0.11, -0.12 - i * 0.02, 0.03), 0.04, ICE, 5) for i in range(3)]
    return o + ribbon([(0, 0.12, 0.05), (-0.3, 0.0, 0.05), (-0.45, -0.3, 0.03), (-0.8, -0.35, 0)], 0.26, BLACK) + ribbon([(0, 0.08, 0.0), (-0.2, -0.2, 0), (-0.22, -0.5, 0.02), (-0.5, -0.75, 0)], 0.2, BLACK) + grip(0.04, 0.16, 0.1, BLACK)


def firstcrack():
    """Hai lưỡi đá đen, mỗi lưỡi nứt làm đôi, khe nứt là dung nham."""
    o = haft(-1.25, 1.0, 0.092, NIGHT, 0.0) + grip(-0.95, -0.4, 0.102) + rings((-1.02, -0.33, -0.05), 0.12, 0.036, GOLDI) + cone(-1.2, -1.55, 0.13, GOLDI)

    def side(s):
        p = axe(s, 0.7, 0.17, [(0.4, 1.62), (0.86, 1.32), (1.08, 0.9), (1.02, 0.72), (0.78, 0.62)], 0.095, NIGHT, FIRE, flare=1.8, cut=0.92)
        p += axe(s, 0.34, 0.15, [(0.84, 0.42), (1.08, 0.42), (1.0, 0.05), (0.72, -0.32), (0.3, -0.55)], 0.095, NIGHT, FIRE, flare=1.8, cut=0.92)
        p += [tube([(s * x, y, 0) for x, y in ((0.0, 0.52), (0.25, 0.56), (0.42, 0.48), (0.66, 0.56), (0.92, 0.54))], [0.1, 0.075, 0.085, 0.07, 0.03], FIRE, seg=6, n=16)]
        return p + [tube([(s * x, y, 0.1) for x, y in q], [0.032, 0.03, 0.006], FIRE, seg=5, n=8) for q in (((0.25, 0.6), (0.42, 0.82), (0.56, 1.12)), ((0.45, 0.45), (0.56, 0.25), (0.5, -0.02)), ((0.42, 0.84), (0.62, 0.86), (0.78, 0.98)))]
    o += both(side) + [rock((0, 0.52, 0), (0.24, 0.36, 0.22), NIGHT), gem((0, 0.52, 0.2), 0.12, 0.2, FLARE)]
    return o + [spike((0, 0.95, 0), (0, 1.25, 0), (0, 1.62, 0), 0.12, NIGHT, 5), spike((0, 0.98, 0.09), (0, 1.15, 0.09), (0, 1.35, 0.05), 0.035, FIRE, 5)]


trio('Rìu Chiến', waraxe, (0.35, 0.5, 0.6))
trio('Rìu Hai Lưỡi', twinaxe, (-0.55, -0.7, -0.45))
trio('Búa Phá Cổng', gatehammer, (0.5, 0.7, 0.42), view=(0.1, 0.3, 0), tris=460)
trio('Đại Phủ', greataxe, (0.75, 0.85, 0.7), tris=420)
item('Răng Hàm Của Núi', molar, view=(0.08, 0.4, 0), roll=0.6, tris=520)
item('Góa Phụ Phương Bắc', widow, view=(0, 0.25, 0), roll=0.55, tris=560)
item('Vết Nứt Đầu Tiên, Rìu Chẻ Trời', firstcrack, view=(0, 0.25, 0), roll=-0.6, tris=600)


# ---------- Phù Thủy: trượng và gậy ----------

def crystal(t):
    if t == 0:  # ba mẩu pha lê buộc thừng vào cành gỗ
        o = [tube([(0.08, -1.1, 0), (-0.04, -0.5, 0), (0.05, 0.05, 0), (0, 0.52, 0)], [0.055, 0.07, 0.065, 0.085], WOODI, seg=9, n=20, j=0.018)] + grip(0.3, 0.52, 0.09, CORD)
        return o + [spike((0.02, -0.1, 0), (0.16, 0.05, 0), (0.24, 0.24, 0), 0.05, WOODI)] + [gem((x, y, 0.05 * abs(x)), r, h, ICE, 6, (0, 0.3, -x * 3)) for x, y, r, h in ((0, 0.86, 0.14, 0.4), (0.17, 0.7, 0.1, 0.27), (-0.17, 0.67, 0.1, 0.24))]
    if t == 1:  # mẫu đã duyệt: bốn móng vàng ôm khối pha lê
        o = [tube([(0, -0.78, 0), (0.03, -0.45, 0), (-0.02, 0, 0), (0.01, 0.55, 0)], [0.055, 0.066, 0.06, 0.075], WOODI, seg=10, n=20, j=0.01)] + wrap((0.01, -0.32, 0), (-0.015, 0.02, 0), 0.068, LEATHER, 8, 0.024)
        o += [ring((0, y, 0), r, 0.03, GOLDI) for y, r in ((-0.38, 0.085), (0.08, 0.085), (0.5, 0.1), (0.58, 0.115))] + [lathe([(0.002, -1.08), (0.075, -0.86), (0.09, -0.77), (0.06, -0.7)], GOLDI, seg=8), gem((0, 0.98, 0), 0.21, 0.42, ICE, 6, (0, 0.4, 0))]
        return o + round_(4, lambda c, s, i: [tube([(c * 0.06, 0.56, s * 0.06), (c * 0.32, 0.68, s * 0.32), (c * 0.38, 0.98, s * 0.38), (c * 0.2, 1.3, s * 0.2), (c * 0.26, 1.45, s * 0.26)], [0.055, 0.058, 0.046, 0.03, 0.005], GOLDI, seg=8, n=16), spike((c * 0.35, 0.8, s * 0.35), (c * 0.47, 0.86, s * 0.47), (c * 0.54, 1.02, s * 0.54), 0.036, GOLDI), gem((c * 0.1, 0.66, s * 0.1), 0.04, 0.11, ICE)], PI / 4)
    # vầng vàng tròn, pha lê lớn xuyên giữa, bảy tia pha lê tỏa ra
    o = haft(-1.2, 0.2, 0.07, SILVER, 0.0) + grip(-0.6, -0.2, 0.08, BLUE) + rings((-0.66, -0.14, 0.14), 0.095, 0.03, GOLDI) + cone(-1.15, -1.5, 0.09, GOLDI)
    c = V((0, 0.8, 0))
    o += [ring(c, 0.44, 0.05, GOLDI, (PI / 2, 0, 0), 44, 8), gem(c, 0.2, 0.52, ICE, 6, (0, 0.3, 0)), spike((0, 0.15, 0), (0.05, 0.27, 0), (0, 0.4, 0), 0.1, GOLDI)]
    for a in (-1.95, -1.3, -0.65, 0, 0.65, 1.3, 1.95):
        d = V((math.sin(a), math.cos(a), 0))
        o += [gem(c + d * 0.62, 0.09, 0.3 if a else 0.4, ICE, 5, (0, 0, -a)), ball(c + d * 0.45, 0.075, GOLDI, 10, 7)]
    return o + both(lambda s: [horn(s, ((0.05, 0.22, 0), (0.3, 0.12, 0), (0.5, 0.25, 0)), 0.06, GOLDI)])


def ashstaff(t):
    if t == 0:  # cành cháy sém chẻ ba, đầu cành còn đỏ
        o = [tube([(-0.05, -1.15, 0), (0.06, -0.5, 0), (-0.05, 0.05, 0), (0.02, 0.4, 0)], [0.05, 0.07, 0.07, 0.09], CHAR, seg=8, n=20, j=0.03)] + grip(-0.45, -0.2, 0.085, CORD)
        for p, r in ((((0, 0.35), (-0.22, 0.62), (-0.2, 0.95), (-0.42, 1.25)), 0.075), (((0.02, 0.35), (0.2, 0.65), (0.14, 0.95), (0.24, 1.15)), 0.07), (((-0.2, 0.72), (-0.42, 0.78), (-0.58, 0.95)), 0.045)):
            o += [tube([(x, y, 0) for x, y in p], [r, r * 0.8, r * 0.6, r * 0.5][:len(p)], CHAR, seg=8, n=14, j=0.02), ball((*p[-1], 0), r * 0.95, FIRE, 8, 6)]
        return o
    if t == 1:  # giỏ sắt đựng than hồng
        o = haft(-1.2, 0.3, 0.068, CHAR, 0.02, j=0.015) + grip(-0.5, -0.12, 0.08) + rings((-0.56, -0.06, 0.24), 0.095, 0.03, IRONI) + cone(-1.15, -1.4, 0.08, IRONI)
        o += [lathe([(0.08, 0.26), (0.26, 0.4), (0.34, 0.56), (0.28, 0.58)], IRONI, seg=8), ring((0, 0.98, 0), 0.3, 0.035, IRONI, seg=24), ring((0, 0.58, 0), 0.345, 0.04, IRONI, seg=24)]
        o += round_(6, lambda c, s, i: tube([(c * 0.34, 0.56, s * 0.34), (c * 0.4, 0.78, s * 0.4), (c * 0.3, 0.98, s * 0.3), (c * 0.36, 1.18, s * 0.36)], [0.035, 0.035, 0.032, 0.008], IRONI, seg=6, n=10))
        return o + [ball((x, 0.62 + y, z), 0.14, CHAR, 8, 6) for x, y, z in ((0.14, 0, 0.12), (-0.15, 0, 0.1), (0, 0.02, -0.12))] + [ball((x, 0.66, z), 0.12, FIRE, 8, 6) for x, z in ((0, 0.16), (0.17, -0.05), (-0.16, -0.05))] + flame((0, 0.68, 0), 0.42)
    # bàn tay cháy đen nâng trái tim tro
    o = [tube([(0.06, -1.25, 0), (-0.06, -0.6, 0), (0.06, -0.05, 0), (0, 0.35, 0)], [0.05, 0.085, 0.08, 0.14], CHAR, seg=9, n=22, j=0.03)] + grip(-0.55, -0.15, 0.1) + rings((-0.62, -0.08), 0.115, 0.03, COPPER)
    for pts, r in ((((-0.06, 0.3), (-0.45, 0.45), (-0.62, 0.85), (-0.42, 1.3)), 0.09), (((0.06, 0.3), (0.42, 0.42), (0.6, 0.78), (0.48, 1.2)), 0.09), (((0.02, 0.25), (0.4, 0.2), (0.72, 0.3), (0.88, 0.55)), 0.07)):
        o.append(tube([(x, y, 0.02) for x, y in pts], [r, r * 0.95, r * 0.7, 0.008], CHAR, seg=8, n=16, j=0.02))
    o += [tube([(x * 0.3, 0.3, z * 0.4), (x, 0.55, z), (x * 0.9, 0.95, z * 0.8)], [0.08, 0.07, 0.008], CHAR, seg=8, n=12, j=0.02) for x, z in ((0.16, 0.3), (-0.2, 0.3))]
    return o + [ball((0, 0.72, 0), 0.25, FIRE, 16, 11), ball((0.03, 0.75, 0.17), 0.12, FLARE, 10, 7)] + flame((0, 0.9, 0), 0.55, 4)


def stormrod(t):
    if t == 0:  # que đồng cuộn dây, quả cầu thu lôi
        o = haft(-0.95, 0.35, 0.075, WOODI, 0.0) + grip(-0.55, -0.2, 0.085, CORD) + rings((-0.9, 0.0), 0.09, 0.03, COPPER)
        return o + [ring((0, 0.2 + i * 0.13, 0), 0.26 - i * 0.04, 0.05, COPPER, (0.08, 0, 0.06), 26, 8) for i in range(4)] + [cyl((0, 0.45, 0), 0.08, 0.6, COPPER), ball((0, 0.86, 0), 0.17, COPPER, 16, 11)]

    def bolt(c, k, s=1, a=0.0, mat=FLARE):
        """Tia chớp chữ Z."""
        p, q = ([(x * k * s, y * k) for x, y in side] for side in (((0.18, 1.0), (-0.24, 0.42), (0.02, 0.42), (-0.14, 0.0)), ((0.2, 1.0), (0.02, 0.6), (0.3, 0.6), (-0.14, -0.02))))
        return tilt(at(plate(line(p, 9, False), line(q, 9, False), 0.07 * k, mat, mat, cut=0.6), c), a, c)
    if t == 1:  # một tia chớp vàng khổng lồ cắm trên cán ngắn
        o = haft(-0.95, 0.25, 0.08, BLUE, 0.0) + grip(-0.55, -0.2, 0.09) + rings((-0.9, -0.62, -0.13), 0.1, 0.032, GOLDI) + cone(-0.9, -1.15, 0.1, GOLDI)
        o += [lathe([(0.08, 0.1), (0.24, 0.24), (0.17, 0.34)], GOLDI, seg=10)] + bolt((0.05, 0.25, 0), 1.25)
        return o + both(lambda s: [horn(s, ((0.1, 0.22, 0), (0.36, 0.3, 0), (0.4, 0.62, 0)), 0.065, GOLDI)])
    # quả cầu bão giữa hai cánh, ba tia sét phóng lên
    o = haft(-1.1, 0.25, 0.08, SILVER, 0.0) + grip(-0.62, -0.22, 0.09, BLUE) + rings((-0.7, -0.14, 0.14), 0.105, 0.032, GOLDI) + cone(-1.05, -1.4, 0.11, GOLDI)
    o += [ball((0, 0.58, 0), 0.29, BOLT, 20, 14), ring((0, 0.58, 0), 0.32, 0.035, GOLDI, (0.3, 0, 0.45), 32, 8), ring((0, 0.58, 0), 0.32, 0.035, GOLDI, (0.3, 0, -0.45), 32, 8)]
    o += both(lambda s: wing(s, (0.18, 0.38), (0.95, 0.88, 0.74, 0.55), GOLDI, 0.75, -0.25, 0.085))
    return o + bolt((0, 0.82, 0), 0.75, 1, 0.05, BOLT) + bolt((0.22, 0.76, 0), 0.5, 1, -0.45, BOLT) + bolt((-0.22, 0.76, 0), 0.5, -1, 0.45, BOLT)


def seerstaff(t):
    if t == 0:  # gậy chăn cừu đầu móc
        o = [tube([(0, -1.2, 0), (0.03, -0.4, 0), (-0.02, 0.35, 0), (-0.05, 0.8, 0), (0.16, 1.15, 0), (0.5, 1.08, 0), (0.55, 0.75, 0), (0.36, 0.62, 0)], [0.06, 0.07, 0.066, 0.068, 0.07, 0.068, 0.062, 0.05], PALE, seg=9, n=40, j=0.012)]
        return o + grip(-0.35, 0.0, 0.08, CORD) + grip(0.55, 0.68, 0.08, CORD)
    if t == 1:  # đầu cuộn ốc, đèn soi treo dưới móc
        spiral = [(0.32 + math.cos(a) * r, 0.88 + math.sin(a) * r, 0) for i in range(12) for a, r in [(PI - i * 0.62, 0.42 - i * 0.028)]]
        o = [tube([(0.05, -1.25, 0), (-0.05, -0.5, 0), (0.0, 0.1, 0), (-0.09, 0.55, 0)] + spiral, [0.06, 0.075, 0.075, 0.075] + [0.078 - i * 0.004 for i in range(12)], WOODI, seg=9, n=60, j=0.012)]
        o += grip(-0.45, -0.05, 0.085) + rings((-0.52, 0.02), 0.1, 0.03, GOLDI) + cone(-1.2, -1.42, 0.08, GOLDI)
        o += [ball((0.3, 0.9, 0), (0.15, 0.15, 0.12), VIOLET, 14, 10)]
        return o + [tube([(0.6, 0.84, 0), (0.72, 0.64, 0), (0.68, 0.42, 0)], [0.028] * 3, GOLDI, seg=6), ring((0.6, 0.88, 0), 0.085, 0.024, GOLDI, seg=16, n=6), cone(0.32, 0.46, 0.13, GOLDI)[0].move(lambda v: v + V((0.68, 0, 0))), ball((0.68, 0.2, 0), (0.12, 0.15, 0.12), VIOLET, 12, 9), lathe([(0.04, 0.0), (0.13, 0.05), (0.12, 0.09)], GOLDI, (0.68, 0, 0), 10)] + [tube([(0.68 + c * 0.11, 0.07, s * 0.11), (0.68 + c * 0.14, 0.2, s * 0.14), (0.68 + c * 0.11, 0.34, s * 0.11)], [0.018] * 3, GOLDI, seg=5, n=6) for c, s in ((1, 0), (-1, 0), (0, 1), (0, -1))]
    # con mắt trong khung tam giác, hai chuỗi hạt rủ
    o = haft(-1.25, 0.3, 0.078, NIGHT, 0.0) + grip(-0.65, -0.25, 0.088) + rings((-0.72, -0.18, 0.1), 0.105, 0.032, GOLDI) + cone(-1.2, -1.5, 0.1, GOLDI)
    tri = [V((0, 1.42, 0)), V((-0.66, 0.3, 0)), V((0.66, 0.3, 0))]
    o += [tube([a, a.lerp(b, 0.5), b], [0.07] * 3, GOLDI, seg=6, n=4) for a, b in zip(tri, tri[1:] + tri[:1])] + [ball(p, 0.11, GOLDI, 10, 7) for p in tri]
    o += [ball((0, 0.66, 0), (0.33, 0.21, 0.17), EYE, 24, 14), ball((0, 0.66, 0.1), (0.15, 0.15, 0.1), VIOLET, 18, 12), ball((0, 0.66, 0.17), (0.035, 0.11, 0.05), VOID, 10, 8), gem((0, 1.05, 0), 0.09, 0.17, VIOLET, 4)]
    o += [spike((math.sin(a) * 0.3, 0.68 + math.cos(a) * 0.19, 0), (math.sin(a) * 0.36, 0.68 + math.cos(a) * 0.26, 0), (math.sin(a) * 0.45, 0.68 + math.cos(a) * 0.35, 0), 0.035, GOLDI) for a in (-1.2, -0.8, 0.8, 1.2)]
    return o + both(lambda s: [ball((s * 0.66, 0.16 - i * 0.13, 0), 0.062, VIOLET if i % 2 else GOLDI, 8, 6) for i in range(4)] + [gem((s * 0.66, -0.42, 0), 0.07, 0.15, VIOLET, 5)])


def winter():
    """Trượng băng, thân khắc từng khấc đếm, đầu là bông tuyết sáu cánh."""
    o = [lathe([(r, y) for i in range(12) for y, r in ((-1.15 + i * 0.115, 0.08), (-1.08 + i * 0.115, 0.08), (-1.06 + i * 0.115, 0.05), (-1.05 + i * 0.115, 0.05))], FROST, seg=8)] + cone(-1.12, -1.5, 0.095, ICE, 6) + rings((0.22,), 0.11, 0.045, SILVER)
    c = V((0, 0.85, 0))
    for i in range(6):
        a = i * PI / 3
        d, e = V((math.sin(a), math.cos(a), 0)), V((math.cos(a), -math.sin(a), 0))
        o += [tube([c, c + d * 0.35, c + d * 0.72], [0.075, 0.06, 0.05], ICE, seg=6, n=5), gem(c + d * 0.74, 0.085, 0.16, ICE, 6, (0, 0, -a))]
        o += [tube([c + d * q, c + d * (q + n * 0.35) + e * s * n * 0.5, c + d * (q + n * 0.75) + e * s * n], [0.05, 0.042, 0.012], FROST, seg=6, n=5) for q, n in ((0.24, 0.17), (0.46, 0.2)) for s in (1, -1)]
    o += [gem(c + V((0, 0, 0.04)), 0.17, 0.2, ICE, 6, (PI / 2, 0, 0)), ring(c, 0.2, 0.035, SILVER, (PI / 2, 0, 0), 30, 8)]
    return o + both(lambda s: [spike((s * 0.05, 0.12, 0), (s * 0.2, 0.05, 0), (s * 0.28, -0.18, 0), 0.055, ICE, 5)])


def match():
    """Que diêm khổng lồ: thân gỗ vuông, cổ cháy đen, đầu bùng lửa."""
    o = [tube([(0.03, -1.35, 0), (-0.02, -0.6, 0), (0.02, 0.1, 0)], [0.115, 0.115, 0.115], PALE, seg=4, n=14, j=0.008), tube([(0.02, 0.05, 0), (0.0, 0.3, 0), (0.05, 0.55, 0)], [0.12, 0.105, 0.09], CHAR, seg=5, n=10, j=0.025)]
    o += [ball((0.05, 0.68, 0), (0.2, 0.25, 0.2), CHAR, 12, 9, j=0.03), ball((0.05, 0.66, 0.06), (0.17, 0.19, 0.17), WOUND, 12, 9)] + flame((0.05, 0.74, 0), 1.2, 7, 0.14)
    return o + grip(-0.75, -0.45, 0.115, CORD, 0.03) + [ball((x, y, 0.1), 0.03, FIRE, 6, 5) for x, y in ((0.03, 0.2), (-0.03, 0.34), (0.06, 0.42))]


def threewords():
    """Ba nhánh vàng nâng ba quả cầu: lửa, băng, sét."""
    o = haft(-1.3, 0.15, 0.082, WHITE, 0.0) + grip(-0.7, -0.28, 0.092, BLUE) + rings((-0.78, -0.2, 0.05), 0.112, 0.034, GOLDI) + cone(-1.25, -1.6, 0.115, GOLDI)
    spots = [((-0.62, 0.62, 0), FIRE), ((0.62, 0.62, 0), ICE), ((0, 1.12, 0), BOLT)]
    for (x, y, z), m in spots:
        o += [tube([(0, 0.05, 0), (x * 0.75, 0.12, 0), (x * 1.05 if x else 0.0, y - 0.3, 0)], [0.09, 0.075, 0.06], GOLDI, seg=8, n=12), lathe([(0.05, -0.32), (0.2, -0.22), (0.24, -0.1), (0.2, -0.1)], GOLDI, (x, y, z), 14), ball((x, y, z), 0.225, m, 18, 12)]
    o += [tube([(-0.62 + x, 0.7, 0), (-0.62 + x * 1.7, 0.92, 0), (-0.62 + x * 0.6, 1.15 + h, 0)], [0.1, 0.09, 0.004], FIRE, seg=7, n=9) for x, h in ((-0.12, 0), (0.1, 0.06), (0.0, 0.18))]
    o += [gem((0.62 + math.sin(a) * 0.27, 0.62 + math.cos(a) * 0.27, 0), 0.07, 0.2, ICE, 5, (0, 0, -a)) for a in (-0.7, 0, 0.7, 1.4, 2.1)]
    o += [tube([(x0, y0, 0), (x1, y1, 0), (x2, y2, 0), (x3, y3, 0)], [0.05, 0.045, 0.035, 0.006], BOLT, seg=5, n=3) for x0, y0, x1, y1, x2, y2, x3, y3 in ((0.1, 1.3, 0.22, 1.42, 0.16, 1.5, 0.32, 1.68), (-0.1, 1.3, -0.22, 1.42, -0.16, 1.5, -0.32, 1.68), (0, 1.3, 0.05, 1.48, -0.04, 1.58, 0.02, 1.8))]
    return o + [ring((0, 0.56, 0), 0.2, 0.045, GOLDI, (PI / 2, 0, 0), 26, 8), gem((0, 0.56, 0), 0.12, 0.17, FLARE, 4)] + [tube([(0, 0.7, 0), (0, 0.78, 0), (0, 0.86, 0)], [0.055] * 3, GOLDI, seg=7)]


trio('Trượng Pha Lê', crystal, (-0.5, -0.72, -0.62), view=(0.1, 0.5, 0))
trio('Trượng Tro', ashstaff, (-0.3, -0.8, -0.55), view=(0.05, 0.3, 0), tris=440)
trio('Quyền Trượng Bão', stormrod, (-0.6, -0.4, -0.7), view=(0.08, 0.25, 0), tris=420)
trio('Gậy Tiên Tri', seerstaff, (0.45, 0.3, -0.45), view=(0.05, 0.25, 0), tris=440)
item('Kẻ Đếm Mùa Đông', winter, view=(0, 0.25, 0), roll=-0.68, tris=640)
item('Que Diêm Cuối Cùng', match, view=(0, 0.4, 0), roll=-0.5, tris=420)
item('Ba Lời Đầu Tiên', threewords, view=(0, 0.2, 0), roll=-0.4, tris=620)


# ---------- Thánh Kỵ Sĩ: kiếm, chùy, búa ----------

def longsword(t):
    if t == 0:  # kiếm lính: lưỡi mẻ, chắn thẳng
        o = blade([-0.2, 0.2, 0.55, 0.62, 0.69, 1.05, 1.3, 1.5], [0.125, 0.125, 0.12, 0.085, 0.12, 0.11, 0.085, 0.005], 0.05, RUST, IRONI, n=28, smooth=False)
        return o + [box((0, -0.24, 0), (0.74, 0.12, 0.14), RUST, b=0.03), cyl((0, -0.5, 0), 0.06, 0.45, WOODI)] + grip(-0.68, -0.34, 0.066) + [ball((0, -0.8, 0), (0.12, 0.12, 0.1), RUST, 12, 8)]
    if t == 1:  # lưỡi lá rộng, chắn cong lên, rãnh vàng
        o = blade([-0.25, 0.1, 0.5, 0.95, 1.3, 1.62], [0.15, 0.13, 0.17, 0.19, 0.13, 0.005], 0.06, SILVER, SILVER)
        o += [tube([(0, -0.2, 0.055), (0, 0.4, 0.06), (0, 1.0, 0.055)], [0.04, 0.035, 0.01], GOLDI, seg=6, n=10, flat=0.5)]
        o += both(lambda s: [horn(s, ((0, -0.3, 0), (0.28, -0.32, 0), (0.46, -0.14, 0), (0.44, 0.08, 0)), 0.095, GOLDI)]) + [ball((0, -0.3, 0), (0.15, 0.12, 0.13), GOLDI, 14, 9)]
        return o + [cyl((0, -0.6, 0), 0.062, 0.5, WOODI)] + grip(-0.82, -0.44, 0.07, BLUE) + [cyl((0, -0.98, 0), 0.16, 0.1, GOLDI, 20, (PI / 2, 0, 0)), ball((0, -0.98, 0.06), 0.07, SKY, 10, 7)]
    # đại kiếm lưỡi lượn sóng, ngạnh phụ, chắn hình cánh
    ys = [-0.2 + i * 0.09 for i in range(27)]
    o = blade(ys, [(0.17 + 0.045 * math.sin(i * 1.25)) * (1 if i < 20 else 1 - ((i - 19) / 7) ** 1.5 * 0.97) for i in range(27)], 0.065, SILVER, WHITE, n=52)
    o += both(lambda s: [spike((s * 0.1, 0.12, 0), (s * 0.3, 0.16, 0), (s * 0.42, 0.36, 0), 0.075, GOLDI, 5)] + wing(s, (0.08, -0.28), (0.72, 0.62, 0.5), GOLDI, 0.42, -0.4, 0.085))
    o += [ball((0, -0.27, 0), (0.18, 0.17, 0.15), GOLDI, 14, 9), gem((0, -0.27, 0.14), 0.09, 0.13, RUBY)] + [cyl((0, -0.68, 0), 0.066, 0.7, WOODI)] + grip(-0.98, -0.46, 0.075) + rings((-0.7,), 0.095, 0.03, GOLDI)
    return o + [ball((0, -1.14, 0), 0.13, GOLDI, 12, 9)] + cone(-1.2, -1.42, 0.08, GOLDI) + both(lambda s: [spike((s * 0.08, -1.14, 0), (s * 0.18, -1.12, 0), (s * 0.26, -1.0, 0), 0.05, GOLDI)])


def ritesword(t):
    if t == 0:  # kiếm hành quyết: bản rộng, đầu bằng
        o = blade([-0.2, 0.3, 0.9, 1.05, 1.1], [0.19, 0.19, 0.2, 0.2, 0.17], 0.05, IRONI, SILVER, smooth=False)
        o += [cyl((0, 0.86, 0), 0.06, 0.12, VOID, 12, (PI / 2, 0, 0)), tube([(0, -0.1, 0.05), (0, 0.25, 0.05), (0, 0.6, 0.045)], [0.035] * 3, RUST, seg=6, flat=0.5)]
        return o + [box((0, -0.26, 0), (0.62, 0.14, 0.17), COPPER, b=0.04), cyl((0, -0.55, 0), 0.066, 0.5, WOODI)] + grip(-0.76, -0.38, 0.072) + [ring((0, -0.93, 0), 0.12, 0.045, COPPER, (PI / 2, 0, 0), 22, 8)]
    if t == 1:  # lưỡi hẹp, chữ thập Celtic làm chắn, dải lụa lễ
        o = blade([-0.1, 0.4, 1.0, 1.45, 1.75], [0.105, 0.1, 0.095, 0.075, 0.004], 0.055, SILVER, WHITE)
        o += [ring((0, -0.25, 0), 0.24, 0.05, GOLDI, (PI / 2, 0, 0), 30, 8)] + both(lambda s: [box((s * 0.3, -0.25, 0), (0.42, 0.13, 0.13), GOLDI, b=0.03), box((s * 0.52, -0.25, 0), (0.1, 0.25, 0.15), GOLDI, b=0.03)]) + [box((0, -0.25, 0), (0.15, 0.6, 0.15), GOLDI, b=0.03), gem((0, -0.25, 0.08), 0.08, 0.1, SKY, 4)]
        o += [cyl((0, -0.72, 0), 0.058, 0.4, WHITE)] + rings((-0.55, -0.65, -0.75, -0.85), 0.066, 0.022, GOLDI) + [ball((0, -0.98, 0), 0.115, GOLDI, 12, 9)]
        return o + ribbon([(0.04, -0.92, 0.03), (0.28, -1.02, 0.04), (0.5, -0.86, 0.02), (0.78, -0.98, 0)], 0.17, BLUE)
    # lưỡi tam giác trắng khảm vàng, quạt mặt trời làm chắn
    o = blade([-0.25, 0.0, 0.5, 1.0, 1.5], [0.36, 0.34, 0.24, 0.13, 0.004], 0.07, WHITE, SILVER, cut=0.78)
    o += [tube([(0, -0.2, 0.07), (0, 0.4, 0.072), (0, 1.15, 0.06)], [0.05, 0.042, 0.01], GOLDI, seg=6, n=10, flat=0.5)] + both(lambda s: [tube([(s * 0.03, 0.2, 0.07), (s * 0.13, 0.28, 0.07), (s * 0.16, 0.42, 0.065)], [0.03, 0.028, 0.008], GOLDI, seg=6, n=6, flat=0.6), tube([(s * 0.16, -0.18, 0.07), (s * 0.15, 0.1, 0.07), (s * 0.12, 0.6, 0.06)], [0.03, 0.026, 0.008], GOLDI, seg=6, n=8, flat=0.6)])
    o += [tube([(math.sin(a) * 0.1, -0.34 + math.cos(a) * 0.08, 0), (math.sin(a) * 0.36, -0.34 + math.cos(a) * 0.32, 0), (math.sin(a) * n, -0.34 + math.cos(a) * n, 0)], [0.07, 0.08, 0.008], GOLDI, seg=7, n=8, flat=0.6) for a, n in ((1.05, 0.62), (1.5, 0.74), (1.95, 0.6), (-1.05, 0.62), (-1.5, 0.74), (-1.95, 0.6))]
    o += [ball((0, -0.34, 0), (0.24, 0.17, 0.15), GOLDI, 16, 10), ball((0, -0.34, 0.12), 0.09, FLARE, 12, 9), cyl((0, -0.72, 0), 0.066, 0.55, WHITE)] + rings((-0.6, -0.7, -0.8, -0.9), 0.076, 0.026, GOLDI)
    return o + [box((0, -1.12, 0), (0.34, 0.1, 0.1), GOLDI, b=0.03), box((0, -1.12, 0), (0.1, 0.34, 0.1), GOLDI, b=0.03), gem((0, -1.12, 0.05), 0.06, 0.08, RUBY)]


def holymace(t):
    if t == 0:  # quả cầu sắt đai chéo, cán gỗ
        o = haft(-1.0, 0.4, 0.075, WOODI, 0.0) + grip(-0.85, -0.45, 0.085) + rings((-0.38, 0.18), 0.095, 0.03, RUST) + [ball((0, -1.02, 0), 0.105, RUST, 12, 8), ball((0, 0.58, 0), 0.31, RUST, 18, 12)]
        return o + [ring((0, 0.58, 0), 0.315, 0.035, IRONI, seg=28, sq=1.5), ring((0, 0.58, 0), 0.315, 0.035, IRONI, (PI / 2, 0, 0), 28, 8, 1.5)] + [ball((0, 0.9, 0), 0.075, IRONI, 8, 6)] + round_(4, lambda c, s, i: ball((c * 0.32, 0.58, s * 0.32), 0.07, IRONI, 8, 6))
    if t == 1:  # sáu cánh thép dựng quanh lõi
        o = haft(-1.1, 1.0, 0.07, IRONI, 0.0) + grip(-0.9, -0.42, 0.082, BLUE) + rings((-0.96, -0.35, 0.12, 0.98), 0.1, 0.032, GOLDI) + [ball((0, -1.1, 0), 0.12, GOLDI, 12, 8)] + cone(0.98, 1.3, 0.09, GOLDI)
        fin = lambda: axe(1, 0.55, 0.38, [(0.2, 1.0), (0.42, 0.78), (0.3, 0.56), (0.42, 0.34), (0.18, 0.14)], 0.05, SILVER, WHITE, flare=1.0, n=16, smooth=False)
        return o + [p for i in range(6) for p in at(fin(), yaw=i * PI / 3 + 0.2)]
    # lồng vàng giữ khối sáng, gai vành ngang, thánh giá trên đỉnh
    o = haft(-1.2, 0.15, 0.075, WHITE, 0.0) + grip(-0.85, -0.4, 0.085, BLUE) + rings((-0.92, -0.33, 0.05), 0.105, 0.034, GOLDI) + cone(-1.15, -1.45, 0.12, GOLDI)
    o += [ball((0, 0.56, 0), 0.27, FLARE, 18, 12), ring((0, 0.56, 0), 0.39, 0.045, GOLDI, seg=32), lathe([(0.08, 0.06), (0.2, 0.14), (0.14, 0.22)], GOLDI, seg=12)]
    o += round_(8, lambda c, s, i: [tube([(c * 0.12, 0.15, s * 0.12), (c * 0.36, 0.32, s * 0.36), (c * 0.38, 0.72, s * 0.38), (c * 0.1, 0.98, s * 0.1)], [0.045] * 4, GOLDI, seg=7, n=14), spike((c * 0.38, 0.56, s * 0.38), (c * 0.5, 0.56, s * 0.5), (c * 0.66, 0.6, s * 0.66), 0.07, SILVER, 6)], PI / 8)
    return o + [box((0, 1.24, 0), (0.12, 0.56, 0.1), GOLDI, b=0.03), box((0, 1.32, 0), (0.42, 0.12, 0.1), GOLDI, b=0.03), gem((0, 1.32, 0.05), 0.06, 0.08, RUBY)] + both(lambda s: wing(s, (0.08, 0.06), (0.5, 0.42, 0.34), WHITE, 0.15, -0.6, 0.065))


def judgehammer(t):
    if t == 0:  # vồ của quan tòa: đầu gỗ tiện
        o = haft(-0.95, 0.45, 0.07, WOODI, 0.0) + [ball((0, -0.98, 0), 0.1, WOODI, 12, 8)] + grip(-0.75, -0.4, 0.08)
        return o + [lathe([(0.24, -0.46), (0.3, -0.42), (0.3, -0.3), (0.22, -0.24), (0.27, 0), (0.22, 0.24), (0.3, 0.3), (0.3, 0.42), (0.24, 0.46)], PALE, (0, 0.52, 0), 22, (0, 0, PI / 2), caps=(True, True))] + [ring((x, 0.52, 0), 0.235, 0.035, COPPER, (0, 0, PI / 2), 22, 6) for x in (-0.24, 0.24)]
    if t == 1:  # búa chiến: một mặt nện, một mỏ quạ
        o = haft(-1.2, 0.85, 0.07, IRONI, 0.0) + grip(-0.95, -0.4, 0.082, BLUE) + rings((-1.02, -0.33), 0.1, 0.032, GOLDI) + cone(-1.15, -1.35, 0.09, GOLDI)
        o += [box((0, 0.6, 0), (0.3, 0.32, 0.28), GOLDI, b=0.05), box((0.28, 0.6, 0), (0.36, 0.24, 0.24), SILVER, b=0.03), box((0.52, 0.6, 0), (0.2, 0.42, 0.4), SILVER, b=0.05)]
        return o + [tube([(-0.1, 0.62, 0), (-0.42, 0.66, 0), (-0.78, 0.42, 0)], [0.14, 0.11, 0.006], SILVER, seg=4, n=10)] + cone(0.8, 1.3, 0.09, SILVER, 4) + [box((0, 0.6, 0.15), (0.06, 0.24, 0.04), WHITE), box((0, 0.63, 0.15), (0.18, 0.06, 0.04), WHITE)]
    # búa đôi bát giác vàng trắng, đôi cánh dang phía trên
    o = haft(-1.3, 0.8, 0.082, WHITE, 0.0) + grip(-1.0, -0.45, 0.092, BLUE) + rings((-1.07, -0.38, 0.0), 0.115, 0.034, GOLDI) + [ball((0, -1.36, 0), 0.14, GOLDI, 12, 9)]
    o += both(lambda s: [lathe([(0.2, 0.08), (0.24, 0.2), (0.24, 0.42), (0.34, 0.5), (0.34, 0.72), (0.28, 0.76)], WHITE if s else GOLDI, (0, 0.5, 0), 8, (0, 0, -s * PI / 2), turn=PI / 8, caps=(True, True)), ring((s * 0.46, 0.5, 0), 0.3, 0.05, GOLDI, (0, 0, PI / 2), 8, 6), ring((s * 0.7, 0.5, 0), 0.335, 0.04, GOLDI, (0, 0, PI / 2), 8, 6)])
    o += [box((0, 0.5, 0), (0.36, 0.62, 0.46), GOLDI, b=0.07), gem((0, 0.5, 0.23), 0.13, 0.2, FLARE, 4)] + both(lambda s: wing(s, (0.06, 0.78), (0.85, 0.74, 0.58), GOLDI, 1.15, 0.45, 0.085))
    return o + cone(0.76, 1.3, 0.1, GOLDI, 6)


def aldric():
    """Chùy đầu quả lê tám múi đội vương miện, dải lời thề xanh buộc ở cổ."""
    o = haft(-1.2, 0.2, 0.078, SILVER, 0.0) + grip(-0.95, -0.45, 0.09, LEATHER) + rings((-1.02, -0.38, -0.02), 0.11, 0.034, GOLDI) + [ball((0, -1.25, 0), 0.14, GOLDI, 14, 9), gem((0, -1.25, 0.12), 0.06, 0.08, SKY)]
    o += [lathe([(0.09, 0.02), (0.16, 0.12), (0.34, 0.42), (0.38, 0.66), (0.3, 0.86), (0.12, 0.96)], SILVER, seg=64, shape=lambda a, y: 1 + 0.13 * abs(math.cos(a * 4)) - 0.06), ring((0, 0.16, 0), 0.2, 0.045, GOLDI, seg=24), ring((0, 0.9, 0), 0.25, 0.05, GOLDI, seg=28)]
    o += round_(8, lambda c, s, i: [tube([(c * 0.24, 0.9, s * 0.24), (c * 0.33, 1.06, s * 0.33), (c * 0.35, 1.28, s * 0.35)], [0.06, 0.055, 0.008], GOLDI, seg=6, n=6), ball((c * 0.41, 0.64, s * 0.41), 0.06, GOLDI, 8, 6)])
    o += [box((0, 1.18, 0), (0.11, 0.6, 0.1), WHITE, b=0.03), box((0, 1.28, 0), (0.36, 0.11, 0.1), WHITE, b=0.03)]
    return o + ribbon([(0.03, 0.04, 0.09), (0.35, -0.12, 0.06), (0.5, -0.45, 0.04), (0.85, -0.5, 0)], 0.27, BLUE) + ribbon([(0.03, 0.0, 0.09), (0.18, -0.3, 0.08), (0.26, -0.62, 0.05), (0.5, -0.85, 0)], 0.21, BLUE) + grip(-0.02, 0.1, 0.12, BLUE, 0.03)


def dawnbell():
    """Quả chuông đồng nằm ngang làm đầu búa, miệng chuông nện về trước."""
    o = haft(-1.2, 0.85, 0.078, WOODI, 0.0) + grip(-0.95, -0.45, 0.09, LEATHER) + rings((-1.02, -0.38, 0.1), 0.108, 0.034, GOLDI) + cone(-1.15, -1.45, 0.11, GOLDI)
    bell = [(0.5, -0.72), (0.58, -0.7), (0.5, -0.56), (0.42, -0.36), (0.39, -0.1), (0.37, 0.08), (0.28, 0.2), (0.1, 0.26)]
    o += [lathe([(r * 0.86, y + 0.02) for r, y in bell[:5]], VOID, (0, 0.6, 0), 28, (0, 0, PI / 2), caps=(False, True)), lathe(bell, GOLDI, (0, 0.6, 0), 30, (0, 0, PI / 2), caps=(False, True))]
    o += [ring((x, 0.6, 0), r, 0.03, COPPER, (0, 0, PI / 2), 30, 7) for x, r in ((0.3, 0.42), (0.52, 0.49))]
    o += [tube([(0.4, 0.6, 0), (0.7, 0.58, 0), (0.88, 0.56, 0)], [0.04, 0.045, 0.05], IRONI, seg=8), ball((0.92, 0.56, 0), 0.14, IRONI, 14, 9)]
    o += [box((-0.3, 0.6, 0), (0.24, 0.26, 0.26), COPPER, b=0.05), lathe([(0.12, 0), (0.2, 0.12), (0.2, 0.24), (0.15, 0.28)], GOLDI, (-0.38, 0.6, 0), 12, (0, 0, PI / 2), caps=(True, True))]
    return o + cone(0.95, 1.3, 0.09, GOLDI) + [box((0.06, 0.6, 0.38), (0.08, 0.34, 0.06), WHITE, b=0.01), box((0.06, 0.65, 0.38), (0.26, 0.08, 0.06), WHITE, b=0.01)]


def daybreak():
    """Mặt trời làm đầu chùy: khối sáng, tám tia lớn uốn sóng, tám tia nhỏ."""
    o = haft(-1.4, 0.2, 0.085, WHITE, 0.0) + grip(-1.05, -0.5, 0.095, LEATHER) + rings((-1.12, -0.43, -0.05), 0.118, 0.036, GOLDI) + cone(-1.35, -1.7, 0.13, GOLDI)
    c = V((0, 0.72, 0))
    o += [ball(c, 0.36, FLARE, 24, 16), ring(c, 0.4, 0.06, GOLDI, (PI / 2, 0, 0), 40, 10)]
    for i in range(16):
        a, big = i * PI / 8, i % 2 == 0
        d, e, n = V((math.sin(a), math.cos(a), 0)), V((math.cos(a), -math.sin(a), 0)), 0.88 if big else 0.62
        o.append(tube([c + d * 0.36, c + d * (0.36 + (n - 0.36) * 0.45) + e * 0.05, c + d * n - e * 0.02], [0.105 if big else 0.07, 0.085 if big else 0.05, 0.006], GOLDI if big else FIRE, seg=7, n=10, flat=0.6))
    return o + both(lambda s: wing(s, (0.07, -0.02), (0.62, 0.52, 0.42), WHITE, 0.1, -0.7, 0.08))


trio('Trường Kiếm', longsword, (-0.7, -0.8, -0.62))
trio('Chùy Thánh', holymace, (0.55, 0.7, 0.4), tris=440)
trio('Kiếm Hành Lễ', ritesword, (0.6, 0.75, 0.5))
trio('Búa Phán Quyết', judgehammer, (-0.5, -0.75, -0.4), view=(0.1, 0.35, 0), tris=420)
item('Lời Thề Của Aldric', aldric, view=(0.08, 0.25, 0), roll=0.65, tris=560)
item('Chuông Sớm', dawnbell, view=(0.06, -0.35, 0), roll=0.55, tris=520)
item('Bình Minh, Cây Chùy Đầu Tiên', daybreak, view=(0, 0.2, 0), roll=-0.6, tris=640)


# ---------- Nữ Chiến Binh: cung ----------

def limbs(pts, radii, mat, flat=0.8, nock=None, r=0.02, cord=STRING, n=26, j=0.0):
    """Hai cánh cung đối xứng từ tay nắm tới đầu và sợi dây; pts [(x, y)], nock là chỗ buộc dây (mặc định đầu cung)."""
    x, y = nock or pts[-1]
    return both(lambda k: [tube([(a, b * k, 0) for a, b in pts], radii, mat, seg=9, n=n, flat=flat, j=j), ring((x, y * k, 0), radii[-1] + 0.03, 0.022, cord, seg=12, n=6)]) + [tube([(x, y, 0), (x, 0, 0), (x, -y, 0)], [r] * 3, cord, seg=6, n=8)]


def huntbow(t):
    if t == 0:  # cành gỗ uốn cong một nhịp
        return limbs([(-0.02, 0), (0.0, 0.35), (0.16, 0.75), (0.5, 1.08)], [0.08, 0.078, 0.062, 0.035], WOODI, 0.9, j=0.012) + wrap((-0.02, -0.16, 0), (-0.02, 0.16, 0), 0.085, CORD, 7, 0.026)
    if t == 1:  # đầu cong ngược, nẹp sừng, chùm lông vũ
        o = limbs([(0.06, 0), (-0.1, 0.34), (0.02, 0.72), (0.34, 0.95), (0.3, 1.22)], [0.085, 0.095, 0.08, 0.06, 0.03], WOODI, nock=(0.35, 0.95))
        o += wrap((0.05, -0.15, 0), (0.05, 0.15, 0), 0.095, LEATHER, 7, 0.026) + both(lambda k: wrap((-0.05, 0.42 * k, 0), (0.0, 0.62 * k, 0), 0.095, HIDE, 4, 0.024))
        return o + [tube([(0.32, 0.92, 0), (0.42 + i * 0.1, 0.72, 0.02 * i), (0.4 + i * 0.16, 0.5 - i * 0.04, 0.02)], [0.03, 0.06, 0.006], m, seg=7, n=8, flat=0.3) for i, m in enumerate((CREAM, RUBY))]
    # cánh cung là cặp gạc hươu
    o = limbs([(0.1, 0), (-0.14, 0.3), (-0.12, 0.7), (0.2, 1.0), (0.5, 1.12)], [0.1, 0.11, 0.095, 0.07, 0.035], WOODI, j=0.012)
    o += both(lambda k: [tube([(x, y * k, 0), ((x + x2) / 2 - 0.03, (y + y2) / 2 * k, 0), (x2, y2 * k, 0)], [0.07, 0.055, 0.006], BONEI, seg=8, n=9) for x, y, x2, y2 in ((-0.16, 0.36, -0.52, 0.52), (-0.14, 0.62, -0.5, 0.92), (0.02, 0.86, -0.22, 1.26))])
    return o + wrap((0.08, -0.16, 0), (0.08, 0.16, 0), 0.11, FUR, 6, 0.04) + both(lambda k: [ring((-0.12, 0.28 * k, 0), 0.115, 0.03, GOLDI, (0, 0, 0.2 * k), 18, 7)]) + skull((-0.0, 0, 0.11), 0.14)


def bonebow(t):
    if t == 0:  # hai khúc xương sườn buộc chụm
        o = limbs([(0.02, -0.12), (-0.08, 0.25), (0.06, 0.7), (0.44, 0.98)], [0.075, 0.085, 0.065, 0.04], BONEI, 0.7)
        return o + wrap((0.0, -0.2, 0), (0.0, 0.2, 0), 0.105, CORD, 8, 0.03) + both(lambda k: [ball((0.44, 0.98 * k, 0), 0.075, BONEI, 10, 7)])
    if t == 1:  # mẫu đã duyệt: sống gai, sọ ở tay nắm
        o = limbs([(0.0, 0.0), (-0.16, 0.34), (-0.02, 0.72), (0.34, 0.98), (0.34, 1.16), (0.2, 1.22)], [0.088, 0.105, 0.086, 0.064, 0.044, 0.01], BONEI, nock=(0.36, 1.05), j=0.008)
        for i, (x, y) in enumerate(((-0.18, 0.26), (-0.19, 0.39), (-0.16, 0.52), (-0.09, 0.66), (0.02, 0.79), (0.15, 0.9))):
            s = 1 - i * 0.09
            o += both(lambda k: [spike((x + 0.02, y * k, 0), (x - 0.13 * s, (y + 0.04) * k, 0), (x - 0.24 * s, (y + 0.17) * k, 0), 0.05 * s, BONEI), ring((x + 0.05, y * k, 0), 0.09 * s, 0.016, LEATHER, (0, 0, k * (0.12 - i * 0.13)), 14, 6)])
        o += wrap((0.0, -0.13, 0), (0, 0.13, 0), 0.092, LEATHER, 7, 0.024) + rings((-0.17, 0.17), 0.115, 0.028, GOLDI)
        return o + at(skull_piece((0, 0, 0), 0.2, tris=700, mat=BONEI), (-0.17, 0, 0.08), yaw=-0.55)
    # đôi cánh xương xòe từ sọ rồng, đầu cung là vuốt
    o = limbs([(0.05, 0), (-0.2, 0.28), (-0.05, 0.62), (0.32, 0.78), (0.62, 1.05)], [0.1, 0.115, 0.1, 0.075, 0.03], BONEI, nock=(0.5, 0.92))
    o += both(lambda k: [tube([(x, y * k, 0), (x - 0.18, (y + 0.2) * k, 0), (x - 0.12 + dx, (y + n) * k, 0)], [0.06, 0.055, 0.006], BONEI, seg=7, n=10) for x, y, dx, n in ((-0.2, 0.3, -0.22, 0.55), (-0.1, 0.52, -0.02, 0.62), (0.12, 0.7, 0.14, 0.58))] + [ring((-0.18, 0.25 * k, 0), 0.125, 0.032, GOLDI, (0, 0, 0.3 * k), 18, 7), spike((0.55, 0.95 * k, 0), (0.75, 0.98 * k, 0), (0.8, 0.8 * k, 0), 0.045, GOLDI)])
    return o + at(bigskull(0.3), (-0.06, 0, 0.06), yaw=-0.4) + [ball((-0.06 + x, 0.01, z), 0.03, SOUL, 8, 6) for x, z in ((0.01, 0.23), (-0.12, 0.18))]


def longbow(t):
    if t == 0:  # cung cao bằng người, cong nhẹ
        return limbs([(0, 0), (0.0, 0.5), (0.08, 0.95), (0.27, 1.35)], [0.075, 0.07, 0.056, 0.03], PALE, 0.9, j=0.008) + wrap((0, -0.14, 0), (0, 0.14, 0), 0.08, LEATHER, 6, 0.026) + both(lambda k: [ball((0.27, 1.35 * k, 0), 0.055, BONEI, 8, 6)])
    if t == 1:  # hai nhịp cong chữ S, nẹp bạc
        o = limbs([(0.1, 0), (-0.06, 0.35), (-0.04, 0.8), (0.2, 1.15), (0.24, 1.45), (0.06, 1.55)], [0.075, 0.085, 0.075, 0.058, 0.045, 0.01], WOODI, nock=(0.25, 1.32))
        o += wrap((0.09, -0.14, 0), (0.09, 0.14, 0), 0.085, BLUE, 6, 0.026) + both(lambda k: [ring((x, y * k, 0), r, 0.03, SILVER, (0, 0, a * k), 16, 7) for x, y, r, a in ((-0.02, 0.24, 0.092, 0.35), (-0.07, 0.62, 0.09, 0), (0.08, 0.98, 0.075, -0.6))])
        return o + both(lambda k: [horn(1, ((-0.06, 0.6 * k, 0), (-0.24, 0.72 * k, 0), (-0.26, 0.95 * k, 0)), 0.05, SILVER)])
    # cánh cung hóa lưỡi đao, đôi cánh vàng ở tay nắm
    o = limbs([(0.12, 0), (-0.1, 0.3), (-0.02, 0.85), (0.3, 1.25), (0.52, 1.42)], [0.09, 0.09, 0.075, 0.055, 0.02], BLACK, nock=(0.38, 1.3))
    for k in (1, -1):
        a = line([(-0.1, 0.42 * k), (-0.06, 0.85 * k), (0.24, 1.28 * k), (0.56, 1.5 * k)], 22)
        b = line([(-0.16, 0.42 * k), (-0.3, 0.9 * k), (-0.02, 1.42 * k), (0.56, 1.52 * k)], 22)
        o += plate(a, b, 0.05, SILVER, WHITE)
        o += [ring((-0.08, 0.3 * k, 0), 0.11, 0.034, GOLDI, (0, 0, 0.3 * k), 18, 7)] + [p.move(lambda v: V((v.x, v.y * k, v.z))) for p in wing(-1, (0.0, 0.1), (0.62, 0.5, 0.38), GOLDI, 0.75, 0.1, 0.07)]
    return o + wrap((0.11, -0.15, 0), (0.11, 0.15, 0), 0.1, LEATHER, 6, 0.03) + [gem((0.02, 0, 0.1), 0.09, 0.13, SKY)]


def warbow(t):
    if t == 0:  # cung ghép góc cạnh, bó da thô
        o = limbs([(0.04, 0), (0.02, 0.2), (-0.12, 0.42), (0.24, 0.86), (0.52, 0.9)], [0.1, 0.1, 0.105, 0.075, 0.04], WOODI, 0.7, n=20, nock=(0.46, 0.9))
        return o + wrap((0.03, -0.14, 0), (0.03, 0.14, 0), 0.105, LEATHER, 5, 0.034) + both(lambda k: wrap((-0.12, 0.4 * k, 0), (-0.02, 0.54 * k, 0), 0.1, RUST, 3, 0.03))
    if t == 1:  # cánh bọc giáp tấm, đinh tán, gai chắn tay
        o = limbs([(0.05, 0), (-0.02, 0.22), (-0.06, 0.55), (0.24, 0.92), (0.6, 0.98), (0.68, 0.84)], [0.095, 0.1, 0.09, 0.075, 0.06, 0.04], IRONI, 0.8, nock=(0.62, 0.95))
        o += both(lambda k: [box((x, y * k, 0), (0.2, 0.26, 0.2), IRONI, (0, 0, a * k), b=0.04) for x, y, a in ((-0.05, 0.36, 0.0), (-0.02, 0.62, -0.42), (0.17, 0.83, -0.85))] + [ball((x, y * k, 0.11), 0.035, GOLDI, 8, 6) for x, y in ((-0.05, 0.36), (-0.02, 0.62), (0.17, 0.83))])
        o += both(lambda k: [spike((-0.12, 0.38 * k, 0), (-0.32, 0.42 * k, 0), (-0.5, 0.58 * k, 0), 0.075, SILVER, 5)])
        return o + wrap((0.05, -0.16, 0), (0.05, 0.16, 0), 0.1, LEATHER, 6, 0.03) + rings((-0.22, 0.22), 0.12, 0.034, GOLDI)
    # bốn cánh kép giằng nhau, mũi giáo ngang tay nắm
    o = limbs([(0.1, 0), (-0.05, 0.25), (0.02, 0.65), (0.36, 0.95), (0.72, 1.0)], [0.095, 0.1, 0.085, 0.065, 0.035], BLACK, nock=(0.62, 0.99))
    o += both(lambda k: [tube([(-0.05, 0.12 * k, 0), (-0.34, 0.45 * k, 0), (-0.22, 0.95 * k, 0), (0.12, 1.3 * k, 0), (0.5, 1.32 * k, 0)], [0.07, 0.085, 0.07, 0.055, 0.008], IRONI, seg=8, n=22, flat=0.7), tube([(0.0, 0.62 * k, 0), (-0.14, 0.68 * k, 0), (-0.3, 0.72 * k, 0)], [0.05] * 3, GOLDI, seg=7), tube([(0.32, 0.92 * k, 0), (0.22, 1.1 * k, 0), (0.12, 1.28 * k, 0)], [0.045] * 3, GOLDI, seg=7)])
    o += both(lambda k: [spike((-0.3, (0.5 + i * 0.22) * k, 0), (-0.44 + i * 0.06, (0.56 + i * 0.24) * k, 0), (-0.54 + i * 0.12, (0.72 + i * 0.26) * k, 0), 0.055, IRONI, 5) for i in range(3)])
    return o + [spike((0.0, 0, 0), (-0.4, 0, 0), (-0.78, 0, 0), 0.11, GOLDI, 5)] + wrap((0.09, -0.16, 0), (0.09, 0.16, 0), 0.105, LEATHER, 6, 0.03) + [gem((-0.04, 0, 0.1), 0.1, 0.15, RUBY)]


def forestcry():
    """Cành cây sống uốn thành cung, lá và chồi còn xanh, giọt nhựa treo dưới cành."""
    o = limbs([(0.08, 0), (-0.12, 0.3), (0.0, 0.7), (0.32, 0.95), (0.42, 1.3)], [0.1, 0.1, 0.085, 0.065, 0.03], WOODI, nock=(0.36, 1.05), cord=LEAF, r=0.022, j=0.035)
    o += [tube([(-0.02 + math.cos(a) * 0.12 - 0.05 * math.sin(i / 14 * PI), -0.75 + i * 0.107, math.sin(a) * 0.12) for i in range(15) for a in [i * 0.95]], [0.034] * 15, LEAF, seg=6, n=60)]
    twigs = [((-0.1, 0.35), (-0.38, 0.52), (-0.42, 0.82)), ((0.05, 0.75), (-0.12, 1.02), (-0.02, 1.3)), ((-0.1, -0.4), (-0.4, -0.45), (-0.62, -0.28)), ((0.1, -0.8), (-0.08, -1.05), (-0.3, -1.1)), ((0.38, 1.1), (0.56, 1.22), (0.6, 1.42))]
    o += [tube([(x, y, 0) for x, y in q], [0.055, 0.042, 0.02], WOODI, seg=7, n=9, j=0.015) for q in twigs]

    def leaf(x, y, a, n=0.26):
        d = V((math.cos(a), math.sin(a), 0))
        return tube([V((x, y, 0.03)), V((x, y, 0.06)) + d * n * 0.5, V((x, y, 0.03)) + d * n], [0.02, 0.105, 0.006], LEAF, seg=7, n=8, flat=0.3)
    o += [leaf(x, y, a) for (_, (x1, y1), (x2, y2)) in twigs for x, y, a in ((x2, y2, math.atan2(y2 - y1, x2 - x1)), (x2, y2, math.atan2(y2 - y1, x2 - x1) + 1.1), (x1, y1, math.atan2(y2 - y1, x2 - x1) - 1.0))]
    return o + [lathe([(0.002, 0.17), (0.035, 0.05), (0.065, -0.03), (0.045, -0.09), (0.002, -0.11)], SOUL, (x, y, 0.05), 10, caps=(False, False)) for x, y in ((-0.36, 0.3), (-0.42, -0.66), (0.0, 0.0))] + wrap((0.06, -0.14, 0), (0.06, 0.14, 0), 0.11, LEATHER, 5, 0.03)


def horizon():
    """Trường cung mảnh dài, tay nắm là mặt trời lặn nửa vành trên đường chân trời."""
    o = limbs([(0.06, 0), (0.0, 0.45), (0.05, 0.95), (0.24, 1.4), (0.5, 1.7)], [0.075, 0.07, 0.06, 0.045, 0.012], SKY, nock=(0.38, 1.57), cord=SILVER)
    o += [ball((-0.0, 0, 0), (0.24, 0.24, 0.1), FLARE, 22, 14), ring((0, 0, 0), 0.26, 0.04, GOLDI, (PI / 2, 0, 0), 32, 8), tube([(-0.36, 0, 0.08), (0, 0, 0.13), (0.3, 0, 0.08)], [0.02, 0.06, 0.03], SKY, seg=7, n=10)]
    o += [spike((math.cos(a) * 0.27, math.sin(a) * 0.27, 0), (math.cos(a) * 0.36, math.sin(a) * 0.36, 0), (math.cos(a) * 0.5, math.sin(a) * 0.5, 0), 0.05, GOLDI) for a in (PI - 1.0, PI - 0.5, PI + 0.5, PI + 1.0)]
    return o + both(lambda k: [ring((x, y * k, 0), 0.082, 0.026, SILVER, (0, 0, a * k), 16, 6) for x, y, a in ((0.0, 0.5, 0), (0.03, 0.85, -0.15), (0.12, 1.15, -0.4))])


def genesis():
    """Cung đêm khảm sao: hai cánh trăng, sao lớn ở tay nắm, dây là ánh sáng."""
    o = limbs([(0.12, 0), (-0.24, 0.28), (-0.22, 0.78), (0.22, 1.15), (0.66, 1.1), (0.78, 0.82)], [0.11, 0.135, 0.125, 0.1, 0.075, 0.02], NIGHT, nock=(0.62, 1.12), cord=MOON, r=0.026)

    def star(x, y, r, m, z=0.0):
        """Sao bốn cánh dẹt."""
        return [gem((x, y, z), r * 0.42, r, m, 4), gem((x, y, z), r * 0.42, r, m, 4, (0, 0, PI / 2)), gem((x, y, z), r * 0.36, r * 0.62, m, 4, (0, 0, PI / 4)), gem((x, y, z), r * 0.36, r * 0.62, m, 4, (0, 0, -PI / 4))]
    o += both(lambda k: [p for x, y, r in ((-0.27, 0.42, 0.13), (-0.2, 0.74, 0.12), (0.05, 1.03, 0.13), (0.4, 1.17, 0.11)) for p in star(x, y * k, r, MOON, 0.12)])
    o += both(lambda k: [tube([(-0.28, 0.2 * k, 0), (-0.56, 0.42 * k, 0), (-0.58, 0.85 * k, 0), (-0.3, 1.2 * k, 0)], [0.05, 0.085, 0.07, 0.006], GOLDI, seg=8, n=16, flat=0.5), tube([(0.1, 1.12 * k, 0), (0.1, 1.35 * k, 0), (0.32, 1.52 * k, 0)], [0.07, 0.055, 0.006], GOLDI, seg=7, n=10)] + star(0.78, 0.76 * k, 0.15, FLARE))
    return o + star(-0.12, 0, 0.42, FLARE, 0.06) + [ring((-0.12, 0, 0.02), 0.25, 0.045, GOLDI, (PI / 2, 0, 0), 32, 8)] + both(lambda k: [ring((-0.05, 0.2 * k, 0), 0.13, 0.036, GOLDI, (0, 0, 0.9 * k), 18, 7)])


trio('Cung Săn', huntbow, (-0.35, -0.6, -0.5), view=(0, 0.2, 0))
trio('Cung Xương', bonebow, (-0.75, -0.35, -0.6), view=(0, 0.25, 0), tris=440)
trio('Trường Cung', longbow, (-0.55, -0.85, -0.7), view=(0, 0.2, 0))
trio('Cung Trận', warbow, (-0.25, -0.45, -0.75), view=(0, 0.2, 0), tris=440)
item('Tiếng Khóc Của Rừng', forestcry, view=(0, 0.2, 0), roll=-0.5, tris=640)
item('Đường Chân Trời', horizon, view=(0, 0.2, 0), roll=-0.7, tris=440)
item('Khởi Nguyên, Cây Cung Bắn Rơi Vì Sao', genesis, view=(0, 0.15, 0), roll=-0.4, tris=660)

finish_items()
