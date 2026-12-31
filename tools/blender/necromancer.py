"""Tử Linh Sư: thân, hai bộ giáp, hai lưỡi hái. Chạy: npm run models"""
import math
import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'outfits'))
from _a import *
from necromancer_clips import make_clips


# ---------- thân riêng của lớp ----------
def bone_hand():
    """Tay xương nắm quanh trục hướng trước; cổ tay quấn băng nối liền cẳng tay với bàn tay nên không hở khi gập."""
    w0, w1 = SEGS['hand_R']
    y, ax = (w1 - w0).normalized(), C((0, 1, 0))
    side, grip = y.cross(ax).normalized(), w0 + y * 0.055
    back = (w0 - SEGS['fore_R'][0]).normalized()
    out = [tube([w0 - back * 0.075, w0 - back * 0.03, w0 + y * 0.004, w0 + y * 0.03], [0.041, 0.034, 0.03, 0.026], WRAP, lambda u, v, p: {'fore_R': max(0.0, 1 - v * 1.5) + 1e-6, 'hand_R': min(1.0, v * 1.5) + 1e-6}, seg=8, n=5)]
    out += outward(ellipsoid(w0 + y * 0.03 - side * 0.012, (0.024, 0.04, 0.026), BONE, 'hand_R', seg=8, rings=6))
    for i in range(4):  # đốt ngón phình ở khớp, thắt ở giữa
        f = grip + ax * ((i - 1.5) * 0.024)
        ring = [f + (y * math.cos(a) - side * math.sin(a)) * 0.034 for a in (2.6, 1.9, 1.2, 0.2, -1.0, -2.1)]
        out.append(tube(ring, [0.0095, 0.0085, 0.0145, 0.0088, 0.0138, 0.0085, 0.012, 0.007], BONE, 'hand_R', seg=5, n=10))
    out.append(tube([w0 + y * 0.015 + ax * 0.026, grip + ax * 0.055 + side * 0.012, grip + ax * 0.03 + side * 0.036 + y * 0.014], [0.012, 0.0085, 0.0145, 0.009, 0.008], BONE, 'hand_R', seg=5, n=6))
    return out


BREECH = material('breech', (0.05, 0.04, 0.05), (0.03, 0.024, 0.032), 0.94, bump='weave', scale=55, strength=0.45, edge=(0.16, 0.13, 0.16), edge_amt=0.6)


PUTTEE = material('puttee', (0.17, 0.135, 0.1), (0.1, 0.078, 0.058), 0.94, bump='weave', scale=60, strength=0.5, edge=(0.3, 0.25, 0.18), edge_amt=0.6)
for _i in range(7):  # xà cạp quấn sát chân: mép từng vòng vẽ vào vải, khỏi tốn lưới
    braid(PUTTEE, 0.17 + _i * 0.045, 0.006, (0.03, 0.022, 0.016), 2, 0.012)
fade(muddy(PUTTEE, 0.3, (0.05, 0.038, 0.026), 0.2), 'Z', 0.15, 0.135, (0.07, 0.04, 0.025), 0.0)


def shanks():
    """Chân dưới áo dài: quần vải dệt, ống chân quấn xà cạp, không đinh gối vì váy phủ ngang đó."""
    trousers, boot = legs()[:2]
    trousers.mat, boot.mat = BREECH, PUTTEE
    return [trousers] + both([boot])


body = shanks() + both(arms()[:7] + bone_hand()) + skull((0, 0.045, 1.725), 0.128, 'head', tris=900)
W_BODY = lambda u, v, p: W_TORSO(p)
TAU = 2 * math.pi


# ---------- áo choàng riêng của lớp ----------
def hood_at(u, i, peak=0.0):
    """Điểm trên mặt mũ trùm: u quanh mặt (0 là đỉnh), i là vành thứ mấy từ trong ra gáy."""
    f, rx, ru, rd, c, pk, lip = HOOD[i]
    pk += peak * {6: 0.3, 7: 0.6, 8: 0.5, 9: 0.3}.get(i, 0)
    a = u * TAU
    s, k = math.sin(a), math.cos(a)
    up, low = max(0, k), max(0, -k)
    f += lip * (0.052 * up ** 3 - 0.075 * abs(s) ** 1.5 * (1 - 0.6 * low) + 0.02 * low)
    fold = (0.0035 + 0.0085 * min(1, max(0, i - 4) / 3)) * math.sin(a * 7 + i * 0.55 + 0.8 * math.sin(a * 2))
    return C((s * (rx + fold) * (1 - 0.1 * low), f, c + (ru * up - rd * low) + pk * up ** 6 + fold * k))


#        trước  ngang  lên    xuống  tâm    nhọn   vành (1 = theo hết đường lượn)
HOOD = [(-0.02, 0.112, 0.128, 0.14, 1.735, 0.0, 0.0), (0.06, 0.116, 0.148, 0.165, 1.735, 0.03, 0.8), (0.112, 0.13, 0.166, 0.185, 1.735, 0.028, 1.0), (0.118, 0.142, 0.176, 0.195, 1.735, 0.03, 1.0),
        (0.075, 0.152, 0.186, 0.2, 1.737, 0.028, 0.8), (0.0, 0.163, 0.192, 0.195, 1.74, 0.024, 0.45), (-0.08, 0.16, 0.18, 0.185, 1.735, 0.02, 0.2), (-0.155, 0.136, 0.142, 0.17, 1.725, 0.02, 0.0),
        (-0.215, 0.095, 0.092, 0.15, 1.71, 0.025, 0.0), (-0.255, 0.048, 0.055, 0.1, 1.69, 0.01, 0.0), (-0.268, 0.006, 0.008, 0.02, 1.665, 0, 0.0)]


def drape(mat, lining=SHADOW, hem=None, peak=0.0, nu=32):
    """Mũ trùm có dáng nghiêng: chóp vành nhô qua trán, má lượn ra sau, gáy phồng rồi rủ xuống; hem là đường viền vành."""
    R = HOOD
    fn = lambda u, v: hood_at(u, round(v * (len(R) - 1)), peak)
    g = grid(nu, len(R) - 1, fn, mat, 'head', closed=True)
    inner = Part(g.verts, g.faces[:nu * 2], lining, g.weights)
    g.faces = g.faces[nu * 2:]
    out = [g, inner]
    if hem:
        out.append(tube([fn(i / 24, 2 / (len(R) - 1)) for i in range(25)], [0.0105, 0.0105], hem, 'head', seg=5, n=36))
    return out


def rags(at_edge, count, size, mat, w, seed=0.0, lean=0.0):
    """Sợi vải tước rủ từ mép áo: at_edge(k) với k 0..1 là điểm trên mép, dài ngắn và nghiêng khác nhau."""
    out = []
    for i in range(count):
        h = lambda n: (math.sin(i * 12.9 + n * 78.2 + seed) * 4375.5) % 1
        k = (i + 0.2 + 0.6 * h(1)) / count
        p, q = at_edge(k), at_edge(min(1, k + 0.004))
        side = (q - p).normalized() if (q - p).length > 1e-6 else V((1, 0, 0))
        wide, l = size * (0.1 + 0.12 * h(2)), size * (0.55 + 0.9 * h(3))
        sway = side * l * (h(4) - 0.5) * 0.5 + V((p.x, p.y, 0)).normalized() * lean * l
        rows = [p + V((0, 0, size * 0.18)) + side * (s * wide) for s in (-1, 1)] + [p + sway * 0.4 - V((0, 0, l * 0.55)) + side * (s * wide * 0.75) for s in (-1, 1)] + [p + sway - V((0, 0, l))]
        out.append(Part(rows, [(0, 1, 3, 2), (2, 3, 4)], mat, [w(0, 0, r) for r in rows]))
    return out


def bell(mat, end=0.62, r0=0.1, r1=0.098, torn=0.05, nu=18, nv=11):
    """Tay áo rộng: nhăn dồn ở khuỷu, miệng loe võng xuống và rách."""
    path = lib.bezier([C(p) for p in ((0.155, -0.01, 1.478), (0.285, -0.015, 1.385), (0.405, -0.02, 1.27), (0.5, 0.0, 1.17), (0.585, 0.01, 1.09))], 40)

    def fn(u, v):
        a = u * TAU
        low = max(0, -math.cos(a))
        t = v * end + (torn * (0.5 + 0.5 * math.sin(u * 47 + math.sin(u * 19) * 3)) if v > 0.98 else 0)
        i = min(39, int(t * 40))
        p, d = path[i].lerp(path[i + 1], t * 40 - i), (path[i + 1] - path[i]).normalized()
        side = d.cross(V((0, 0, 1))).normalized()
        up = side.cross(d)
        crease = 0.0095 * math.sin(v * 27 + 1.6 * math.sin(a * 2)) * math.exp(-((v - 0.66) / 0.26) ** 2) + 0.0065 * math.sin(a * 6 + v * 3) * min(1, v * 3)
        r = r0 + (0.084 - r0) * min(1, v * 1.8) + (r1 - 0.084) * max(0, v - 0.55) / 0.45 + crease
        return p + side * math.sin(a) * r + up * math.cos(a) * r - V((0, 0, 0.17 * low * max(0, v - 0.5) ** 1.3))
    return [grid(nu, nv, fn, mat, W_ARM, closed=True)]


def sash(mat, grow=0.0):
    """Đai vải quấn nhiều vòng, khép kín từ eo ra mặt váy nên không còn khe hở nào quanh hông."""
    prof = [(1.17, 0.142, 0.112), (1.158, 0.16, 0.128), (1.12, 0.176, 0.143), (1.095, 0.17, 0.137), (1.07, 0.187, 0.154), (1.045, 0.18, 0.147), (1.02, 0.196, 0.161), (1.0, 0.182, 0.148)]

    def fn(u, v):
        z, rx, ry = prof[round(v * (len(prof) - 1))]
        a, g = u * TAU, grow if v else 0
        return C((math.sin(a) * (rx + g), math.cos(a) * (ry + g), z + 0.012 * math.sin(a + 0.7) + 0.004 * math.sin(a * 5 + v * 9)))
    return grid(26, len(prof) - 1, fn, mat, 'hips', closed=True)


def rope(pts, r, mat, w, turns, n=30, seg=5):
    """Thừng hai tao xoắn."""
    path, out = lib.bezier([C(p) for p in pts], n), []
    for k in (0, math.pi):
        q = []
        for i, p in enumerate(path):
            d = (path[min(n, i + 1)] - path[max(0, i - 1)]).normalized()
            s = d.cross(V((0.13, 0.31, 0.94))).normalized()
            a = i / n * turns * TAU + k
            q.append(p + (s * math.cos(a) + d.cross(s) * math.sin(a)) * r * 0.55)
        out.append(tube(q, [r * 0.62, r * 0.62], mat, w, seg=seg, n=n))
    return out


def femur(a, b, r, w):
    """Xương ống: thân thắt giữa, hai đầu hai mấu."""
    a, b = V(a), V(b)
    s = (b - a).cross(V((0, 1, 0.2))).normalized() * r
    out = [curve([a, a.lerp(b, 0.5) + V((0, 0, r * 0.3)), b], [r * 0.95, r * 0.62, r * 0.95], BONE, w, seg=6, n=4)]
    return out + [ball(p + s * k, r * 1.25, BONE, w, seg=6, rings=4) for p in (a, b) for k in (0.8, -0.8)]


def charm(p, w, bones=3, size=0.05):
    """Bùa xương: dây, hạt, đốt ngón tay."""
    r, f, z = p
    out = [curve([(r, f, z + 0.05), (r, f + 0.004, z)], [0.005, 0.005], ROPE, w, seg=4, n=2), ball((r, f, z), 0.016, BONE, w, seg=6, rings=4)]
    for i in range(bones):
        x = (i - (bones - 1) / 2) * 0.024
        out.append(spike((r + x * 0.6, f + 0.004, z - 0.008), (r + x * 1.5, f + 0.01, z - size * (1.5 if i == bones // 2 else 1.1)), 0.0115, BONE, w, bend=(x * 0.3, 0.006, 0), seg=5, n=3))
    return out


# ---------- giáp Thường: Áo Choàng Tang ----------
# Vải xô gai không nhuộm, khăn tang trắng, thừng thắt lưng; bên ngoài là lớp vải tím sẫm đã tước gấu.
MOURN = material('mourn', (0.05, 0.033, 0.066), (0.085, 0.05, 0.1), 0.92, bump='weave', scale=45, strength=0.45, edge=(0.23, 0.18, 0.25), edge_amt=0.7)
DUSK = material('dusk', (0.024, 0.019, 0.034), (0.042, 0.03, 0.05), 0.95, bump='weave', scale=52, strength=0.4, edge=(0.13, 0.1, 0.15), edge_amt=0.6)
HEMP = material('hemp', (0.19, 0.15, 0.105), (0.11, 0.084, 0.06), 0.96, bump='weave', scale=70, strength=0.6, edge=(0.34, 0.28, 0.2), edge_amt=0.6)
SHROUD = material('shroud', (0.43, 0.39, 0.32), (0.3, 0.26, 0.2), 0.95, bump='weave', scale=80, strength=0.5, edge=(0.56, 0.52, 0.44), edge_amt=0.5)
ROPE = material('rope', (0.26, 0.19, 0.11), (0.15, 0.105, 0.06), 0.9, bump='weave', scale=90, strength=0.5)
CHAIN = material('chain', (0.17, 0.165, 0.175), (0.13, 0.08, 0.055), 0.5, 0.9, bump='hammer', scale=60, strength=0.3, edge=(0.5, 0.48, 0.47), edge_amt=0.8)
TOME = material('tome', (0.055, 0.018, 0.016), (0.03, 0.01, 0.01), 0.6, bump='hammer', scale=60, strength=0.45, edge=(0.2, 0.1, 0.07), edge_amt=0.6)
PAGES = material('pages', (0.5, 0.42, 0.28), (0.36, 0.28, 0.17), 0.95, bump='crack', scale=60, strength=0.4)

armor0 = [torso(DUSK), *drape(MOURN, hem=DUSK), sash(DUSK, 0.012)]
# Hai lớp khăn vai: gai lót dài hơn, vải tím phủ ngoài.
_cowl = seg_weights(arm, SEGS, ['neck', 'chest', 'clav_R', 'clav_L'], 3)
W_COWL = lambda u, v, p: _cowl(p)
armor0 += [cowl(HEMP, 0.292, 1.235, 0.05), cowl(MOURN, 0.29, 1.315, 0.06, nu=38)]
for mat, r, z, n, l in ((MOURN, 0.29, 1.32, 17, 0.1), (HEMP, 0.288, 1.24, 13, 0.085)):
    armor0 += rags(lambda k: C((math.sin(k * TAU) * r, math.cos(k * TAU) * 0.178 - 0.01, z)), n, l, mat, W_COWL, n)
# Cổ áo vạt chéo bằng gai
for k, z in ((1, 0.0), (-1, 0.006)):
    armor0.append(curve([(0.115 * k, 0.09, 1.5), (0.06 * k, 0.146 + z, 1.4), (-0.03 * k, 0.153 + z, 1.27), (-0.1 * k, 0.122 + z, 1.15)], [0.028, 0.03], HEMP, W_BODY, seg=6, n=10, flat=0.32, up=(0, 1, 0)))
# Váy bốn lớp: gai lót, vải sẫm, hai vạt tím, vạt phủ ngắn lệch hai bên.
armor0 += coat(HEMP, 14, 346, 0.13, 0.12, 0.0, folds=11, nu=34, nv=7)
armor0 += coat(MOURN, 27, 186, 0.22, 0.17, 0.022, folds=9, nu=30, nv=9) + coat(MOURN, 174, 333, 0.22, 0.17, 0.028, folds=9, nu=30, nv=9)
armor0 += coat(DUSK, 52, 150, 0.6, 0.16, 0.05, folds=7, nu=18, nv=6) + coat(DUSK, 196, 292, 0.5, 0.18, 0.052, folds=7, nu=18, nv=6)
armor0 += coat(DUSK, -19, 19, 0.36, 0.1, 0.016, nu=10, nv=7)
for mat, a0, a1, z, g, n in ((MOURN, 28, 332, 0.31, 0.024, 26), (DUSK, 55, 148, 0.68, 0.055, 8), (DUSK, 198, 290, 0.6, 0.057, 8)):
    armor0 += rags(lambda k: C(coat_point(a0 + (a1 - a0) * k, z, g)), n, 0.125, mat, hang, n, 0.1)
armor0 += [Part([C(coat_point(a, z, 0.026)) for a, z in q], [(0, 1, 2, 3)], SHROUD, coat_weights(0, 0.82)) for q in (((-6, 0.86), (6, 0.86), (5, 0.835), (-5, 0.835)), ((-2, 0.93), (2, 0.93), (2, 0.72), (-2, 0.72)))]
armor0 += both(bell(MOURN))
# Thừng quấn hông thắt nút lệch, hai đuôi rủ theo vạt áo
loop = [(math.sin(a) * 0.206, math.cos(a) * 0.173, 1.062 + 0.016 * math.sin(a + 0.6)) for a in [i / 14 * TAU for i in range(15)]]
armor0 += rope(loop, 0.017, ROPE, 'hips', 15, 34, 4) + rope([(x, y, z - 0.034) for x, y, z in loop], 0.015, ROPE, 'hips', 13, 30, 4)
KNOT = (0.085, 0.175, 1.05)
armor0 += [ball(KNOT, (0.033, 0.026, 0.036), ROPE, 'hips', seg=8, rings=6)]
for a, z in ((24, 0.62), (31, 0.74)):
    armor0 += rope([KNOT, coat_point(a, 0.92, 0.055), coat_point(a, z, 0.055)], 0.013, ROPE, hang, 6, 14, 4)
    armor0 += rags(lambda k: C(coat_point(a - 2 + 4 * k, z, 0.056)), 3, 0.08, ROPE, hang, a)
# Khăn tang trắng buộc trán dưới mũ, hai đuôi khăn thắt sau gáy thả dài
band = [C((math.sin(a) * 0.08, 0.03 + math.cos(a) * 0.1, 1.785 + 0.012 * math.cos(a))) for a in [i / 12 * TAU for i in range(13)]]
armor0 += [tube(band, [0.019, 0.019], SHROUD, 'head', seg=6, n=20, flat=0.35), ball((0.0, -0.27, 1.74), (0.032, 0.026, 0.03), SHROUD, 'head', seg=7, rings=5)]
for k, l in ((1, 0.62), (-1, 0.48)):
    def tail(u, v):
        notch = 0.05 * abs(2 * u - 1) if v > 0.98 else 0
        return C((k * (0.012 + 0.09 * v ** 0.7) + (u - 0.5) * (0.05 + 0.025 * v) + 0.012 * math.sin(v * 9 + k), -0.275 - 0.03 * math.sin(min(1, v * 1.7) * 1.57) - 0.02 * math.sin(v * 7 + k), 1.735 - v * l + notch))
    armor0.append(grid(4, 9, tail, SHROUD, lambda u, v, p: {'head': 1 - min(1, v * 2.5) + 1e-6, 'chest': min(1, v * 2.5) + 1e-6}))
# Vai phải sọ dê và xương sườn cong, vai trái chỉ có vải
SH = 'clav_R'
armor0 += outward(ball((0.225, -0.01, 1.5), (0.088, 0.102, 0.062), LEATHER, SH, seg=12, rings=7))
armor0 += skull((0.235, 0.035, 1.555), 0.078, SH, tris=380, yaw=25, jaw=False, horns=True)
armor0 += [curve([(0.1 + i * 0.052, -0.09, 1.5), (0.13 + i * 0.075, -0.19 - i * 0.01, 1.58), (0.16 + i * 0.1, -0.2, 1.7 - i * 0.05), (0.16 + i * 0.105, -0.12, 1.78 - i * 0.065)], [0.02, 0.019, 0.014, 0.002], BONE, SH, seg=6, n=8) for i in range(3)]
# Xích chéo ngực, chuỗi đốt ngón tay
armor0 += chain([(0.17, 0.1, 1.45), (0.075, 0.19, 1.34), (-0.05, 0.19, 1.2), (-0.16, 0.13, 1.08)], CHAIN, W_BODY, 0.03)
armor0 += chain([(0.17, -0.12, 1.43), (0.05, -0.2, 1.33), (-0.08, -0.19, 1.2), (-0.17, -0.1, 1.08)], CHAIN, W_BODY, 0.03)
for i in range(5):
    x = -0.085 + i * 0.04
    armor0 += charm((x, 0.2 - abs(x) * 0.25, 1.385 - 0.03 * math.cos((i - 2) * 0.8)), 'chest', 1 if i % 2 else 3, 0.042)
armor0.append(curve([(-0.15, 0.13, 1.47), (-0.07, 0.19, 1.41), (0.01, 0.202, 1.395), (0.09, 0.185, 1.42), (0.15, 0.13, 1.47)], [0.007, 0.007], ROPE, 'chest', seg=4, n=12))
# Hông trái: sách bìa da khóa sắt treo xích. Hông phải: sọ nhỏ, túi, bùa.
W_BOOK, BK = pinned(286, 0.82), dict(yaw=-76, pitch=5, roll=7)
put = at(coat_point(286, 0.83, 0.115), **BK)


def plank(c, size, mat):
    x, z = size[0] / 2, size[2] / 2
    return slab([(-x, -z), (x, -z), (x, z), (-x, z)], size[1], mat, W_BOOK, tuple(pt(put(c))), bevel=min(size) * 0.25, **BK)


armor0 += plank((0, 0.034, 0), (0.17, 0.014, 0.225), TOME) + plank((0, -0.034, 0), (0.17, 0.014, 0.225), TOME) + plank((0.004, 0, 0), (0.152, 0.054, 0.205), PAGES) + plank((-0.083, 0, 0), (0.014, 0.076, 0.225), TOME)
armor0 += [q for z in (-0.065, 0.065) for q in plank((0.055, 0, z), (0.07, 0.09, 0.02), CHAIN)]
armor0 += skull(tuple(pt(put((0, 0.047, 0)))), 0.034, W_BOOK, tris=160, yaw=-76, jaw=False)
armor0 += chain([(-0.19, 0.05, 1.05), coat_point(286, 0.99, 0.085), coat_point(286, 0.945, 0.115)], CHAIN, 'hips', 0.018)
armor0 += [pouch(0.17, 0.09, 0.985, 1.05), pouch(0.2, -0.02, 0.975, 0.85)]
armor0 += skull(coat_point(60, 0.86, 0.1), 0.05, pinned(62, 0.86), tris=180, yaw=60, jaw=False) + rope([(0.17, 0.1, 1.04), coat_point(60, 0.92, 0.09)], 0.009, ROPE, 'hips', 4, 6, 4)
for a, z in ((44, 0.78), (76, 0.8), (318, 0.86), (120, 0.84), (238, 0.82)):
    armor0 += charm(coat_point(a, z, 0.085), pinned(a, z), 3, 0.055)
# Bó xương ống giắt ngang lưng
for i, (z, t) in enumerate(((1.085, 0.02), (1.05, -0.03), (1.02, 0.045))):
    armor0 += femur((-0.24 + i * 0.03, -0.205 - 0.022 * (i % 2), z - t), (0.23 - i * 0.02, -0.205 - 0.022 * (i % 2), z + t), 0.021, 'hips')
for x in (-0.09, 0.1):
    armor0 += rope([(x, -0.17, 1.12), (x, -0.262, 1.055), (x, -0.17, 0.985)], 0.01, ROPE, 'hips', 4, 8, 4)


# ---------- giáp Huyền Thoại: Tấm Liệm Vua Chết ----------
# Vải tẩm liệm: nếp sâu, viền kim tuyến răng cưa, gấu ố bùn mộ.
muddy(braid(braid(creased(LINING, 13, (0.022, 0.004, 0.008), 1.35), 0.47, 0.009, (0.5, 0.33, 0.1), 26, 0.03), 0.4, 0.006, (0.5, 0.33, 0.1)), 0.34, (0.04, 0.028, 0.022), 0.22)
muddy(braid(creased(CLOTH_K, 15, (0.004, 0.022, 0.022), 0.95), 0.36, 0.008, (0.45, 0.32, 0.12), 30, 0.03), 0.3, (0.035, 0.03, 0.022), 0.2)
# Dấu vua chết giữa áo choàng: sọ đội mũ ba chấu trên sống lưng xương. Thêu thẳng vào màu vải nên theo trọn mọi nếp.
_ring = lambda cx, cz, rx, rz, n=14: [(cx + math.sin(i / n * TAU) * rx, cz + math.cos(i / n * TAU) * rz) for i in range(n + 1)]
stitched(LINING, [_ring(0, 0.98, 0.075, 0.085), [(-0.095, 1.09), (-0.085, 1.19), (-0.04, 1.11), (0, 1.23), (0.04, 1.11), (0.085, 1.19), (0.095, 1.09), (-0.095, 1.09)],
                  _ring(0.03, 0.99, 0.015, 0.02, 8), _ring(-0.03, 0.99, 0.015, 0.02, 8), [(0, 0.965), (0, 0.94)], [(-0.04, 0.88), (0.04, 0.88), (0.03, 0.85), (-0.03, 0.85), (-0.04, 0.88)], [(-0.013, 0.88), (-0.013, 0.85)], [(0.013, 0.88), (0.013, 0.85)],
                  [(0, 0.83), (0, 0.62)], *[[(0, z), (k * 0.05, z + 0.012), (k * 0.085, z + 0.05)] for z in (0.79, 0.73, 0.67) for k in (1, -1)]], 0.0075, (0.62, 0.41, 0.12))
armor3 = [torso(CLOTH_K), cowl(CLOTH_K, 0.25, 1.36), *drape(CLOTH_K, hem=GOLD, peak=0.05), sash(CLOTH_K, 0.016)]
armor3 += [curve([(math.sin(a) * 0.204, math.cos(a) * 0.171, z + 0.006 * math.sin(a * 2)) for a in [i / 14 * TAU for i in range(15)]], [0.013, 0.013], GOLD, 'hips', seg=5, n=16, flat=0.6) for z in (1.085, 1.025)]
armor3 += pleat(coat(CLOTH_K, 26, 176, 0.12, 0.2, 0.026, trim=GOLD) + coat(CLOTH_K, 184, 334, 0.12, 0.2, 0.026, trim=GOLD), 15, 0.018, 0.95)
armor3 += coat(LINING, -20, 20, 0.34, 0.06, 0.014, nu=8, nv=8, trim=GOLD)
_cape = pleat(cape(LINING, 0.1, 0.24, 1.25, nu=27, nv=9, trim=GOLD), 13, 0.034, 1.35)
armor3 += _cape + both([curve([(0.16, -0.01, 1.475), (0.28, -0.015, 1.385), (0.41, -0.02, 1.262)], [0.102, 0.088, 0.08], CLOTH_K, W_ARM, seg=10, n=4)])
armor3 += rib_cage(BONE, 'chest', grow=0.012)
armor3 += [ball((0, 0.135, 1.34), (0.05, 0.04, 0.07), GLOW, 'chest', seg=10, rings=8)]
armor3 += skull((0, 0.16, 1.055), 0.062, 'hips', tris=420, horns=True)
# Vương miện xương quanh mũ trùm.
for i in range(9):
    a = math.radians(-104 + i * 26)
    h = 0.15 + 0.12 * math.cos(a) ** 2 + (0.04 if i % 2 == 0 else 0)
    b = (math.sin(a) * 0.15, math.cos(a) * 0.13 + 0.0, 1.87 - 0.03 * abs(math.sin(a)))
    armor3.append(spike(b, (b[0] * 1.35, b[1] * 1.35 - 0.02, b[2] + h), 0.02, GOLD if i % 2 else BONE, 'head', bend=(b[0] * 0.18, b[1] * 0.18, 0)))
armor3 += [tube([C((math.sin(a) * 0.158, math.cos(a) * 0.14, 1.868 - 0.03 * abs(math.sin(a)))) for a in [math.radians(x) for x in range(-112, 113, 28)]], [0.016, 0.016], GOLD, 'head', seg=6, n=16, flat=0.7)]
pad = []
for i in range(3):  # ba phiến úp chồng nhau quanh vai
    c, tilt, k = V((0.215 + i * 0.034, -0.012, 1.475 - i * 0.05)), math.radians(18 + i * 24), 1 - i * 0.06

    def dome(u, v, c=c, tilt=tilt, k=k):
        a, b = u * 2 * math.pi, v * 1.25
        x, y, z = math.sin(b) * math.cos(a) * 0.115 * k, math.sin(b) * math.sin(a) * 0.14 * k, math.cos(b) * 0.1 * k
        return C((c.x + x * math.cos(tilt) + z * math.sin(tilt), c.y + y, c.z + z * math.cos(tilt) - x * math.sin(tilt)))
    pad.append(grid(14, 5, dome, IRON, 'clav_R' if i == 0 else 'arm_R', closed=True))
    pad.append(tube([dome(x / 14, 1.0) for x in range(15)], [0.0085, 0.0085], GOLD, 'clav_R' if i == 0 else 'arm_R', seg=5, n=20))
pad += skull((0.29, 0.13, 1.5), 0.075, 'clav_R', tris=520, yaw=30, jaw=True)
for i, (b, t, r) in enumerate([((0.2, -0.03, 1.58), (0.27, -0.1, 1.98), 0.034), ((0.27, -0.03, 1.56), (0.43, -0.1, 1.9), 0.032), ((0.32, -0.02, 1.52), (0.56, -0.08, 1.74), 0.028), ((0.22, -0.1, 1.55), (0.3, -0.3, 1.78), 0.026)]):
    pad.append(spike(b, t, r, BONE, 'clav_R', bend=(0.05, 0.0, -0.02), seg=7, n=7))
pad += [curve([(0.4, -0.05, 1.3), (0.48, -0.03, 1.22), (0.565, -0.01, 1.12)], [0.062, 0.066, 0.05], IRON, 'fore_R', seg=9, n=5)]
pad += [spike((0.44 + i * 0.05, -0.06, 1.28 - i * 0.06), (0.52 + i * 0.05, -0.17, 1.33 - i * 0.06), 0.018, BONE, 'fore_R') for i in range(3)]
armor3 += both(pad)
for i in range(4):  # rune chạy dọc thắt lưng xuống hai vạt áo
    for k in (1, -1):
        a = 37 if k > 0 else 323
        z = 0.88 - i * 0.15
        p = C(coat_point(a, z, 0.03))
        armor3.append(Part([p + C((k * dx, 0.0, dz)) for dx, dz in ((0, 0.045), (0.02, 0), (0, -0.045), (-0.02, 0))], [(0, 1, 2, 3)], GLOW, coat_weights(a, z)))


def common_shaft(mat, wrap):
    out = [shaft([(0, -0.02, -1.0), (0, 0.035, -0.45), (0, -0.01, 0.1), (0, -0.05, 0.6), (0, 0.0, 1.08)], [0.019, 0.022, 0.021, 0.023, 0.028], mat, seg=8, n=18)]
    for z0 in (-0.5, 0.0):
        for i in range(6):
            z = z0 - 0.07 + i * 0.028
            y = 0.035 * math.exp(-((z + 0.45) / 0.3) ** 2) - 0.012 * max(0, 1 - abs(z) / 0.3)
            out.append(shaft([(math.sin(k) * 0.024, y + math.cos(k) * 0.024, z + 0.004 * k / 6.28) for k in [x / 6 * 6.283 for x in range(7)]], [0.008, 0.008], wrap, seg=4, n=8))
    return out


DULL = material('dull', (0.2, 0.2, 0.225), (0.115, 0.1, 0.1), 0.62, 0.95, bump='crack', scale=26, strength=0.4, edge=(0.6, 0.6, 0.62), edge_amt=0.8, rough2=0.5)
WHET = material('whet', (0.34, 0.34, 0.37), (0.22, 0.2, 0.2), 0.72, 0.85, bump='hammer', scale=40, strength=0.25, edge=(0.6, 0.6, 0.62), edge_amt=0.5)
weapon0 = common_shaft(WOOD, ROPE)
weapon0 += cleaver([(0, -0.1, 1.12), (0, 0.35, 1.275), (0, 0.8, 1.14), (0, 1.12, 0.72)], [(0, 0.02, 0.95), (0, 0.36, 1.075), (0, 0.74, 0.97), (0, 1.12, 0.705)], 0.05, DULL, WHET, n=20, jag=0.1, ends=(1, 0.35))
weapon0 += [bevel_box(wp((0, 0, 1.05)), (0.066, 0.11, 0.17), IRON, 'weapon'), shaft([(0, -0.02, -0.96), (0, -0.02, -1.12)], [0.026, 0.004], IRON, seg=6, n=2)]
weapon0 += [shaft([(0, -0.06, 1.08), (0, -0.16, 1.1), (0, -0.27, 1.03)], [0.03, 0.022, 0.003], IRON, seg=6, n=5)]
# Khăn tang buộc cổ hái, bùa xương treo dưới lưỡi
weapon0 += [shaft([(math.sin(k) * 0.038, math.cos(k) * 0.038, 0.86 + i * 0.03 + 0.005 * k) for k in [x / 8 * TAU for x in range(9)]], [0.015, 0.015], SHROUD, seg=5, n=10) for i in range(3)]
for k, l in ((1, 0.34), (-1, 0.25)):
    weapon0.append(grid(2, 6, lambda u, v: wp((k * (0.03 + 0.03 * v) + 0.012 * math.sin(v * 7), -0.035 - 0.05 * v + (u - 0.5) * 0.05, 0.88 - l * v + (0.04 * abs(2 * u - 1) if v > 0.98 else 0))), SHROUD, 'weapon'))
weapon0 += [q for y, z in ((0.2, 1.01), (0.27, 1.03)) for q in charm((0.625, 0.015 + y, 1.005 + z), 'weapon', 3, 0.06)]

weapon3 = common_shaft(BONE, GOLD)
for i in range(9):  # cán ghép từ đốt sống
    z = 0.2 + i * 0.095
    y = -0.05 * math.sin(max(0, z) / 1.08 * math.pi)
    weapon3 += [ellipsoid(wp((0, y, z)), (0.036, 0.036, 0.032), BONE, 'weapon', seg=8, rings=5),
                shaft([(0, y - 0.02, z), (0, y - 0.06, z - 0.01), (0, y - 0.095, z - 0.045)], [0.016, 0.012, 0.002], BONE, seg=5, n=3)]
weapon3 += blade([(0, -0.16, 1.14), (0, 0.4, 1.42), (0, 1.0, 1.24), (0, 1.38, 0.62)], [(0, 0.0, 0.94), (0, 0.4, 1.14), (0, 0.88, 1.0), (0, 1.38, 0.6)], 0.06, STEEL, n=20, edge=GLOW, jag=0.035)
weapon3 += blade([(0, 0.02, 1.2), (0, -0.3, 1.36), (0, -0.62, 1.2)], [(0, -0.02, 1.02), (0, -0.28, 1.2), (0, -0.62, 1.19)], 0.045, STEEL, n=10, edge=GLOW)
weapon3 += skull((0.625, 0.055, 2.12), 0.1, 'weapon', tris=600, horns=True)
weapon3 += [spike((0.625, 0.12 + i * 0.2, 2.33 + 0.07 * math.sin(i * 1.1)), (0.625, 0.02 + i * 0.2, 2.5 + 0.05 * math.sin(i * 1.1)), 0.024, BONE, 'weapon') for i in range(4)]
weapon3 += [shaft([(0, -0.02, -0.98), (0, 0.0, -1.1), (0, -0.02, -1.3)], [0.034, 0.03, 0.003], GOLD, seg=6, n=4)]

finish({'body': body, 'armor0': armor0, 'armor3': armor3, 'weapon0': weapon0, 'weapon3': weapon3}, make_clips, 84)
