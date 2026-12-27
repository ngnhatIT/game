"""HắcLong99, Man Tộc: ngực trần xăm chiến văn, áo lông thú, sọ thú che mắt, rìu hai lưỡi. Chạy như necromancer.py"""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(__file__))
from mathutils import Matrix, Vector as V
from mathutils.bvhtree import BVHTree
import bpy
import skeleton

# Dời nguyên chuỗi tay ra ngoài: vai rộng gấp rưỡi mà chiều dài xương tay giữ nguyên cho bộ giải IK.
WIDE = 0.095
skeleton.reshape({n: tuple((p[0] + (-WIDE if n.endswith('_L') else WIDE), p[1], p[2]) for p in skeleton.JOINTS[n][1:])
                  for n in [f'{b}_{s}' for b in ('clav', 'arm', 'fore', 'hand') for s in 'RL'] + ['weapon']})
import kit
from kit import *
from barbarian_clips import make_clips
kit.O = O = C(skeleton.JOINTS['weapon'][1])

SKIN = material('skin', (0.25, 0.115, 0.06), (0.17, 0.07, 0.038), 0.58, bump='grain', scale=70, strength=0.18, edge=(0.4, 0.21, 0.12), edge_amt=0.5)
HAIR = material('hair', (0.42, 0.05, 0.01), (0.24, 0.022, 0.006), 0.6, bump='crack', scale=45, strength=0.6, edge=(0.8, 0.2, 0.04), edge_amt=0.8)
BRAID = material('braid', (0.4, 0.036, 0.008), (0.22, 0.017, 0.005), 0.65, bump='crack', scale=45, strength=0.6, edge=(0.58, 0.085, 0.018), edge_amt=0.6)
# Game không có ảnh môi trường nên kim loại thuần thành mảng đen: hạ độ kim loại, nâng màu nền.
IRON = material('axe_iron', (0.27, 0.265, 0.28), (0.15, 0.14, 0.145), 0.5, 0.45, bump='hammer', scale=42, strength=0.3, edge=(0.48, 0.47, 0.46), edge_amt=0.8, rough2=0.36)
STEEL = material('axe_steel', (0.6, 0.61, 0.64), (0.42, 0.42, 0.45), 0.32, 0.55, bump='crack', scale=22, strength=0.12, rough2=0.42)
FUR = material('fur', (0.125, 0.088, 0.062), (0.065, 0.045, 0.034), 0.95, bump='crack', scale=50, strength=0.7, edge=(0.3, 0.22, 0.15), edge_amt=0.9)
FUR_L = material('fur_light', (0.22, 0.165, 0.115), (0.12, 0.085, 0.06), 0.95, bump='crack', scale=50, strength=0.7, edge=(0.45, 0.36, 0.26), edge_amt=0.8)
HORN = material('horn', (0.07, 0.05, 0.04), (0.16, 0.12, 0.085), 0.42, bump='crack', scale=30, strength=0.5, edge=(0.45, 0.36, 0.25), edge_amt=0.7)
RED = material('war_cloth', (0.16, 0.022, 0.014), (0.08, 0.01, 0.008), 0.9, bump='weave', scale=45, strength=0.4, edge=(0.32, 0.1, 0.06), edge_amt=0.6)
rnd = random.Random(7)
R = lambda a, b: rnd.uniform(a, b)


# ---------- công cụ riêng ----------
def tuft(p, d, n, w, l, mat, ws):
    """Một chỏm lông: ba mặt đẽo quanh một sống gồ, đáy hở vì luôn úp lên da. p, d, n theo hệ Blender."""
    d = d.normalized()
    s = d.cross(n).normalized()
    n = s.cross(d)
    return Part([p - s * w, p + s * w, p + d * l * 0.38 + n * w * 0.75, p + d * l], [(0, 1, 2), (1, 3, 2), (3, 0, 2)], mat, ws)


def near(part):
    """Trọng số của đỉnh gần nhất trên một mảnh có sẵn."""
    return lambda p: part.weights[min(range(len(part.verts)), key=lambda i: (part.verts[i] - p).length_squared)]


def lerp_poly(pts, x):
    x = max(0, min(1, x)) * (len(pts) - 1)
    k = min(int(x), len(pts) - 2)
    return tuple(a + (b - a) * (x - k) for a, b in zip(pts[k], pts[k + 1]))


def braid(pts, r, n, w, tip=True):
    """Bím: các nút tết so le, thắt vòng vàng, chỏm cuối."""
    path = lib.bezier([C(p) for p in pts], n)
    out = []
    for i in range(n):
        t = (path[i + 1] - path[i]).normalized()
        side = t.cross(V((0, 1, 0))).normalized()
        k = r * (1 - 0.35 * i / n)
        m = Matrix((side, t.cross(side), t)).transposed()
        c = path[i].lerp(path[i + 1], 0.5)
        h = (path[i + 1] - path[i]).length
        out.append(ellipsoid(c + side * k * 0.22 * (1 if i % 2 else -1), (k, k * 0.85, h * 0.85), BRAID, w(c), seg=6, rings=4, rot=m))
    if tip:
        e, d = path[-1], path[-1] - path[-2]
        d.normalize()
        out += [tube([e - d * 0.018, e + d * 0.018], [r * 0.85, r * 0.85], GOLD, w(e), seg=7, n=1),
                tube([e, e + d * 0.04, e + d * 0.1], [r * 0.6, r * 0.7, 0.002], HAIR, w(e), seg=5, n=3)]
    return out


# ---------- da thịt ----------
_skin_w = seg_weights(arm, SEGS, ['hips', 'spine', 'chest', 'neck', 'clav_R', 'arm_R', 'fore_R', 'clav_L', 'arm_L', 'fore_L'], 5)


def W_SKIN(p):
    """Sườn và lưng xô theo lồng ngực, không theo cánh tay: giơ tay thì sườn không phình ra."""
    k = max(0, min(1, (abs(p.x) - 0.21) / 0.11))
    k = k * k * (3 - 2 * k)
    w = {n: x * (k if n[:3] in ('arm', 'for') else 1) for n, x in _skin_w(p).items()}
    w['chest'] = w.get('chest', 0) + 1 - sum(w.values())
    return dict(sorted(w.items(), key=lambda kv: -kv[1])[:4])


W_SKIN.by_point = True
half = [
    ball((0.092, 0.098, 1.375), (0.108, 0.062, 0.078), SKIN, 'hips'), ball((0.165, -0.04, 1.3), (0.075, 0.1, 0.16), SKIN, 'hips'),
    curve([(0.02, -0.03, 1.62), (0.12, -0.035, 1.555), (0.27, -0.02, 1.5)], [0.055, 0.065, 0.06], SKIN, 'hips'),
    ball((0.3, -0.01, 1.462), (0.092, 0.098, 0.1), SKIN, 'hips'),
    curve([(0.3, -0.01, 1.455), (0.4, -0.015, 1.36), (0.495, -0.02, 1.27)], [0.075, 0.08, 0.056], SKIN, 'hips', seg=12),
    ball((0.4, 0.03, 1.375), (0.062, 0.052, 0.062), SKIN, 'hips'), ball((0.385, -0.065, 1.36), (0.058, 0.045, 0.07), SKIN, 'hips'),
    curve([(0.48, -0.02, 1.285), (0.55, -0.01, 1.215), (0.69, 0.01, 1.075)], [0.054, 0.068, 0.038], SKIN, 'hips', seg=12),
] + [ball((0.04, 0.112 - i * 0.004, 1.245 - i * 0.068), (0.037, 0.026, 0.031), SKIN, 'hips') for i in range(3)]
skin = blob(both(half) + [
    ball((0, 0, 1.08), (0.158, 0.118, 0.16), SKIN, 'hips'), ball((0, -0.01, 1.32), (0.205, 0.142, 0.19), SKIN, 'hips'),
    curve([(0, -0.02, 1.48), (0, 0.01, 1.66)], [0.085, 0.075], SKIN, 'hips', seg=12),
], SKIN, W_SKIN, voxel=0.0135, smooth=3, tris=2300)
bvh = BVHTree.FromPolygons(skin.verts, skin.faces)


def on_skin(o, d):
    p, n, _, _ = bvh.ray_cast(o, d.normalized())
    return p + n * 0.006 if n.dot(d) < 0 else p - n * 0.006


def ink(rays, m):
    """Dải xăm bám da: rays(i, bên) -> (gốc tia, hướng tia)."""
    v = [on_skin(*rays(i / m, s)) for i in range(m + 1) for s in (-1, 1)]
    return Part(v, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(m)], GLOW, [W_SKIN(p) for p in v])


def chest_ink(pts, w, m=9):
    pts3 = lib.bezier([V((x, 0, z)) for x, z in pts], 40)

    def rays(t, s):
        i = round(t * 40)
        d = (pts3[min(40, i + 1)] - pts3[max(0, i - 1)]).normalized()
        k = w * (0.15 + math.sin(min(1, t * 1.6 + 0.1) * math.pi) if t < 0.3 else 1.02 * (1 - t) ** 0.8 * 1.3)
        q = pts3[i] + V((-d.z, 0, d.x)) * s * k * 0.5
        return C((q.x, 0.5, q.z)), C((0, -1, 0))
    return ink(rays, m)


def arm_ink(t0, amp, w):
    a, b = SEGS['arm_R']
    ax = (b - a).normalized()
    s = ax.cross(V((0, 1, 0))).normalized()
    q = ax.cross(s)

    def rays(t, k):
        th = t * 2 * math.pi
        c = a.lerp(b, t0) + ax * (amp * math.cos(th * 3) + k * w * 0.5)
        d = s * math.cos(th) + q * math.sin(th)
        return c + d * 0.16, -d
    return ink(rays, 24)


marks = both([chest_ink([(0.022, 1.285), (0.085, 1.292), (0.15, 1.33), (0.195, 1.41)], 0.026), chest_ink([(0.03, 1.345), (0.08, 1.362), (0.125, 1.41), (0.14, 1.45)], 0.022),
              chest_ink([(0.022, 1.235), (0.07, 1.225), (0.14, 1.25), (0.18, 1.3)], 0.021), chest_ink([(0.022, 1.18), (0.06, 1.165), (0.12, 1.18)], 0.017),
              arm_ink(0.5, 0.016, 0.014), arm_ink(0.66, 0.016, 0.009)]) + [chest_ink([(0, 1.44), (0, 1.3), (0, 1.13)], 0.024)]

hands = arms()
hands = [p for p in hands[:len(hands) // 2] if p.mat is LEATHER]  # chỉ lấy bàn tay, cánh tay đã có da riêng
grow = Matrix.Translation(O) @ Matrix.Scale(1.18, 4) @ Matrix.Translation(-O)
for p in hands:
    p.mat = SKIN
hands = [blob([p.moved(grow) for p in hands], SKIN, 'hand_R', voxel=0.0045, smooth=0, tris=440)]

trousers = blob([ball((0, 0, 0.98), (0.158, 0.118, 0.12), LEATHER, 'hips')] + both([
    curve([(0.09, 0, 0.97), (0.112, 0.022, 0.74), (0.115, 0.035, 0.52)], [0.1, 0.098, 0.068], LEATHER, 'hips', seg=12),
    curve([(0.115, 0.035, 0.54), (0.12, -0.012, 0.34), (0.125, -0.01, 0.12)], [0.068, 0.074, 0.05], LEATHER, 'hips', seg=12)]),
    LEATHER, W_LEG, voxel=0.02, smooth=4, tris=800)
boot = blob([curve([(0.12, 0, 0.4), (0.122, -0.015, 0.25), (0.125, -0.015, 0.08)], [0.088, 0.08, 0.066], FUR, 'hips', seg=12),
             ball((0.13, 0.05, 0.055), (0.06, 0.12, 0.054), FUR, 'hips'), ball((0.133, 0.135, 0.042), (0.054, 0.075, 0.04), FUR, 'hips')], LEATHER, W_FOOT, voxel=0.016, smooth=3, tris=400)
feet = [boot]
for row, (z, l, m) in enumerate([(0.43, 0.13, FUR_L), (0.33, 0.12, FUR)]):  # cổ ủng lông
    for i in range(11):
        a = (i + row * 0.5) / 11 * 2 * math.pi
        o = C((math.sin(a), math.cos(a), 0))
        feet.append(tuft(C((0.12, 0.005, z)) + o * 0.076, V((0, 0, -1)) + o * 0.4, o, 0.031, l * R(0.85, 1.2), m, 'shin_R'))
for i in range(3):  # dây quấn cổ chân
    z = 0.2 - i * 0.045
    feet.append(tube([C((0.123 + math.sin(k / 8 * 6.283) * 0.078, -0.012 + math.cos(k / 8 * 6.283) * 0.08, z + 0.012 * math.sin(k / 8 * 6.283 + i * 2))) for k in range(9)], [0.011, 0.011], WRAP, W_FOOT, seg=4, n=10))

head = [ball((0, 0.025, 1.72), (0.088, 0.1, 0.11), SKIN, 'head', seg=10, rings=7), ball((0, 0.125, 1.695), (0.018, 0.022, 0.028), SKIN, 'head', seg=6, rings=5)]


def w_hair(p):
    """Râu tóc: gốc theo đầu, ngọn theo ngực."""
    k = max(0, min(0.75, (1.62 - p.z) / 0.25))
    return {'head': 1 - k, 'chest': k} if k else {'head': 1.0}


w_hair.by_point = True
beard = blob([ball((0, 0.075, 1.645), (0.092, 0.07, 0.062), HAIR, 'head'), curve([(0, 0.115, 1.64), (0, 0.165, 1.57), (0, 0.18, 1.49)], [0.07, 0.056, 0.026], HAIR, 'head')]
             + both([curve([(0.0, 0.135, 1.672), (0.05, 0.14, 1.65), (0.075, 0.15, 1.57)], [0.024, 0.026, 0.008], HAIR, 'head'), curve([(0.045, 0.12, 1.62), (0.058, 0.165, 1.56), (0.048, 0.17, 1.5)], [0.04, 0.032, 0.008], HAIR, 'head'),
                     ball((0.085, 0.02, 1.7), (0.025, 0.05, 0.08), HAIR, 'head')]), HAIR, w_hair, voxel=0.013, smooth=2, tris=520)
for row, (z, y, n) in enumerate([(1.655, 0.135, 5), (1.61, 0.165, 5), (1.565, 0.18, 4)]):  # râu rẽ lọn
    for i in range(n):
        x = (i / (n - 1) - 0.5) * (0.15 - row * 0.025)
        p = C((x, y - abs(x) * 0.75, z))
        head.append(tuft(p, C((x * 1.6, 0.25, -1)), C((x * 5, 1, 0.2)), 0.024, 0.115 * R(0.85, 1.2), HAIR, w_hair(p)))
head += [beard] + braid([(0, 0.18, 1.5), (0, 0.195, 1.44), (0, 0.185, 1.39)], 0.028, 3, w_hair)
head += both(braid([(0.09, 0.0, 1.73), (0.165, 0.08, 1.635), (0.2, 0.17, 1.54), (0.215, 0.18, 1.42)], 0.036, 7, w_hair))
for row, (z, y, l) in enumerate([(1.8, -0.1, 0.2), (1.72, -0.12, 0.24), (1.64, -0.13, 0.26)]):  # bờm sau gáy
    for i in range(6 + row):
        x = (i / (5 + row) - 0.5) * (0.19 + row * 0.05)
        head.append(tuft(C((x, y + abs(x) * 0.3, z)), C((x * 1.3, -0.45, -1)), C((x * 2, -1, 0.3)), 0.034, l * R(0.85, 1.15), HAIR, w_hair(V((0, 0, z - 0.06)))))

# ---------- mặt nạ sọ thú ----------
mask = [blob([ball((0, 0.015, 1.812), (0.118, 0.135, 0.092), BONE, 'head'), curve([(0, 0.09, 1.79), (0, 0.19, 1.765), (0, 0.29, 1.722)], [0.075, 0.056, 0.042], BONE, 'head'), ball((0, 0.1, 1.855), (0.022, 0.13, 0.03), BONE, 'head')]
             + both([ball((0.062, 0.118, 1.828), (0.052, 0.045, 0.03), BONE, 'head'), ball((0.088, 0.06, 1.752), (0.032, 0.085, 0.04), BONE, 'head'), ball((0.03, 0.28, 1.712), (0.026, 0.035, 0.028), BONE, 'head')]),
             BONE, 'head', voxel=0.0095, smooth=3, tris=850,
             cut=both([ball((0.076, 0.155, 1.788), (0.036, 0.055, 0.026), BONE, 'head', rot=rot('Y', 18)), ball((0.018, 0.325, 1.742), (0.013, 0.05, 0.016), BONE, 'head')]))]
eye = ball((0.068, 0.118, 1.787), (0.028, 0.022, 0.02), GLOW, 'head', seg=8, rings=6)
teeth = [spike((0.034, 0.295, 1.702), (0.036, 0.305, 1.61), 0.014, BONE, 'head', bend=(0.004, 0.012, 0), seg=5, n=3)] + [spike((0.052 + i * 0.008, 0.24 - i * 0.045, 1.71), (0.054 + i * 0.008, 0.24 - i * 0.045, 1.672), 0.009, BONE, 'head', seg=4, n=2) for i in range(3)]
horn = [curve([(0.085, -0.005, 1.845), (0.2, -0.03, 1.885), (0.315, 0.02, 1.955), (0.345, 0.13, 2.1)], [0.05, 0.047, 0.032, 0.002], HORN, 'head', seg=8, n=11)]
for k, r in ((0.12, 0.055), (0.155, 0.053)):
    horn.append(curve([(k - 0.012, -0.012 - (k - 0.1) * 0.2, 1.856 + (k - 0.12) * 0.35), (k + 0.012, -0.015 - (k - 0.1) * 0.2, 1.864 + (k - 0.12) * 0.35)], [r, r], IRON, 'head', seg=9, n=1))
mask += both([eye] + teeth + horn)

body = [skin, trousers] + marks + head + both(hands + feet)

# ---------- áo lông vai ----------
W_FUR = lambda p: W_SKIN(bvh.find_nearest(p)[0])  # bám đúng da bên dưới nên giơ tay vai không chọc thủng
SIDE = [(0.1, 1.64), (0.18, 1.615), (0.28, 1.605), (0.385, 1.56), (0.44, 1.45)]
FRONT = [(0.09, 1.6), (0.11, 1.585), (0.125, 1.565), (0.14, 1.545), (0.15, 1.525)]
BACK = [(0.1, 1.64), (0.165, 1.59), (0.195, 1.52), (0.205, 1.44), (0.21, 1.34)]


def mantle_pt(u, v):
    a = u * 2 * math.pi
    s, c = math.sin(a), math.cos(a)
    big = 1.07 if s < 0 else 1.0  # vai trái dày hơn: dáng lệch
    k = abs(s) ** 1.5
    r0, z0 = lerp_poly(SIDE, v)
    r1, z1 = lerp_poly(FRONT if c > 0 else BACK, v)
    r, z = r1 + (r0 * big - r1) * k, z1 + (z0 - z1) * k
    return C((s * r, c * (r1 if abs(s) < 0.99 else r0) - 0.01, z))


mantle = grid(24, 5, mantle_pt, FUR, lambda u, v, p: W_FUR(p), closed=True)
fur = [mantle]
for row, (v, n, l) in enumerate([(0.12, 14, 0.12), (0.32, 20, 0.14), (0.54, 26, 0.155), (0.76, 30, 0.165), (0.97, 32, 0.175)]):
    for i in range(n):
        u = (i + 0.5 * (row % 2) + R(-0.2, 0.2)) / n
        front = max(0, math.cos(u * 2 * math.pi)) ** 3
        if front > 0.4 and row > 1:
            continue  # chừa ngực trần cho hình xăm
        p = mantle_pt(u, v)
        d = mantle_pt(u, min(1, v + 0.06)) - mantle_pt(u, v - 0.06)
        n_ = d.cross(mantle_pt(u + 0.01, v) - mantle_pt(u - 0.01, v)).normalized()
        if n_.dot(p - V((0, 0, 1.4))) < 0:
            n_ = -n_
        d = d.normalized() + n_ * 0.42 + V((R(-0.2, 0.2), R(-0.2, 0.2), -0.15))
        fur.append(tuft(p - n_ * 0.012, d, n_, 0.036, l * R(0.8, 1.25) * (1 - 0.6 * front), FUR_L if rnd.random() < 0.35 + 0.1 * (row == 4) else FUR, W_FUR(p)))
pelt = cape(FUR, 0.62, 0.1, 1.3, nu=10, nv=8)[0]
w_pelt = near(pelt)
fur.append(pelt)
for row in range(5):
    for i in range(7):
        j, k = row * 2 - (row > 3), i + (row % 2) * 0.5
        x = min(1, max(0, (k + 0.25) / 7))
        a, b = pelt.verts[(j + 1) * 11 + int(x * 10)], pelt.verts[(j + 1) * 11 + min(10, int(x * 10) + 1)]
        p = a.lerp(b, x * 10 % 1)
        fur.append(tuft(p, C(((x - 0.5) * 0.3, -0.22, -1)), C((0, -1, 0.2)), 0.042, 0.17 * R(0.85, 1.25), FUR_L if rnd.random() < 0.3 else FUR, w_pelt(p)))
# Hai khuy sắt và dây da giữ áo lông ngang ngực.
fur += [curve([(-0.17, 0.135, 1.5), (-0.08, 0.172, 1.468), (0, 0.178, 1.46), (0.08, 0.172, 1.468), (0.17, 0.135, 1.5)], [0.017, 0.017], LEATHER, 'chest', seg=5, n=10, flat=0.6)]
fur += both([ball((0.165, 0.15, 1.5), (0.034, 0.018, 0.034), IRON, 'chest', seg=8, rings=5)])

# ---------- đai, khố, bao tay ----------
gear = [grid(24, 3, lambda u, v: C((math.sin(u * 6.2832) * (0.15 + 0.028 * v + 0.012 * math.sin(v * math.pi)), math.cos(u * 6.2832) * (0.11 + 0.032 * v + 0.012 * math.sin(v * math.pi)), 1.115 - v * 0.115)), LEATHER, 'hips', closed=True)]
gear += [tube([C((math.sin(a) * rx, math.cos(a) * ry, z)) for a in [i / 12 * 6.2832 for i in range(13)]], [0.01, 0.01], GOLD, 'hips', seg=4, n=20) for z, rx, ry in ((1.112, 0.156, 0.117), (1.004, 0.184, 0.148))]
gear += [ball((0, 0.158, 1.058), (0.068, 0.026, 0.068), IRON, 'hips', seg=10, rings=6)] + skull((0, 0.185, 1.06), 0.042, 'hips', tris=240, jaw=False)
gear += coat(LEATHER, 24, 150, 0.6, 0.05, 0.02, nu=9, nv=5, top=1.05) + coat(LEATHER, 210, 336, 0.6, 0.05, 0.02, nu=9, nv=5, top=1.05)
gear += coat(RED, -21, 21, 0.4, 0.07, 0.034, nu=6, nv=8, top=1.05, trim=GOLD) + coat(RED, 157, 203, 0.4, 0.09, 0.03, nu=6, nv=8, top=1.05)
for row, (z, l) in enumerate([(0.98, 0.2), (0.84, 0.21)]):  # khố lông hai bên hông
    for i in range(16):
        deg = 34 + (i % 8 + row * 0.4) * 16 + (180 if i > 7 else 0)
        o = C((math.sin(math.radians(deg)), math.cos(math.radians(deg)), 0))
        gear.append(tuft(C(coat_point(deg, z, 0.03)), V((0, 0, -1)) + o * 0.3, o, 0.045, l * R(0.85, 1.2), FUR if (i + row) % 3 else FUR_L, coat_weights(deg, z - 0.07)))

f0, f1 = SEGS['fore_R']
fd = (f1 - f0).normalized()
on = lambda t: f0.lerp(f1, t)
bracer = [tube([on(0.3), on(0.62), on(0.97)], [0.076, 0.07, 0.05], LEATHER, 'fore_R', seg=10, n=4)]
bracer += [tube([on(t - 0.035), on(t + 0.035)], [r, r * 0.97], IRON, 'fore_R', seg=10, n=1) for t, r in ((0.4, 0.081), (0.66, 0.075), (0.92, 0.06))]
for i in range(8):
    a = i / 8 * 2 * math.pi
    s = fd.cross(V((0, 1, 0))).normalized()
    o = s * math.cos(a) + fd.cross(s) * math.sin(a)
    bracer.append(tuft(on(0.36) + o * 0.064, -fd + o * 0.55, o, 0.03, 0.09 * R(0.85, 1.2), FUR_L if i % 3 == 0 else FUR, 'fore_R'))
a0, a1 = SEGS['arm_R']
bracer += [tube([a0.lerp(a1, 0.8), a0.lerp(a1, 0.9)], [0.08, 0.075], GOLD, 'arm_R', seg=10, n=1)]
armor0 = mask + fur + gear + both(bracer)

# ---------- rìu hai lưỡi ----------
KS = [(0.0, 0.07, 0.07, 0.0), (0.11, 0.058, 0.056, 0.0), (0.22, 0.13, 0.042, 0.035), (0.33, 0.27, 0.032, 0.09), (0.4, 0.36, 0.0, 0.14)]  # (ra trước, nửa cao, dày, cong)
HEAD_U = 0.76


def axe_pt(k, s, side, k0=1):
    f, h, t, c = lerp_poly(KS, k)
    return wp((side * t * 0.5, k0 * (f - c * s * s), HEAD_U + s * h))


def axe_blade(k0, n=8, IRON=IRON, STEEL=STEEL):
    m = len(KS)
    loop = [(i / (m - 1), 1) for i in range(m)] + [(i / (m - 1), -1) for i in range(m - 2, -1, -1)]
    chip = [0 if i in (0, n) else R(0, 0.035) for i in range(n + 1)]  # mép sứt mẻ
    verts = [axe_pt(k - (chip[i] if k == 1 else 0), i / n * 2 - 1, s, k0) for i in range(n + 1) for k, s in loop]
    q, core, edge = len(loop), [], []
    for i in range(n):
        for j in range(q - 1):
            (edge if j in (m - 2, m - 1) else core).append((i * q + j, i * q + j + 1, (i + 1) * q + j + 1, (i + 1) * q + j))
    for i in (0, n):
        for j in range(m - 1):
            f = (i * q + j, i * q + j + 1, i * q + q - 2 - j, i * q + q - 1 - j)
            (edge if j == m - 2 else core).append(tuple(dict.fromkeys(f)))
    if k0 > 0:
        core, edge = [[tuple(reversed(f)) for f in x] for x in (core, edge)]
    out = [Part(verts, core, IRON, 'weapon'), Part(verts, edge, STEEL, 'weapon')]
    for side in (1, -1):
        for lo, hi, a, b in ((0.56, 0.62, -0.78, 0.78), (0.26, 0.5, -0.12, 0.12)):
            e = [axe_pt(k, a + (b - a) * i / 8, side, k0) + C((side * 0.004, 0, 0)) for i in range(9) for k in ((lo + hi) / 2 - (hi - lo) / 2 * math.sin(i / 8 * math.pi), (lo + hi) / 2 + (hi - lo) / 2 * math.sin(i / 8 * math.pi))]
            out.append(Part(e, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(8)], GLOW, 'weapon'))
    return out


weapon0 = [shaft([(0, 0, -0.72), (0, 0, 0.1), (0, 0, 0.95)], [0.023, 0.025, 0.028], WOOD, seg=8, n=6)]
weapon0 += axe_blade(1) + axe_blade(-1)
weapon0 += [bevel_box(wp((0, 0, HEAD_U)), (0.088, 0.1, 0.2), IRON, 'weapon'), shaft([(0, 0, 0.93), (0, 0, 1.0), (0, 0, 1.2)], [0.036, 0.034, 0.002], IRON, seg=6, n=3)]
weapon0 += [shaft([(0, 0, z - 0.02), (0, 0, z + 0.02)], [0.036, 0.036], GOLD, seg=8, n=1) for z in (0.52, -0.62)]
weapon0 += [shaft([(math.sin(k) * 0.027, math.cos(k) * 0.027, z + 0.034 * k / 6.283) for k in [x / 6 * 6.283 for x in range(7)]], [0.008, 0.008], LEATHER, seg=4, n=7) for z in [-0.52 + i * 0.034 for i in range(4)] + [0.36 + i * 0.034 for i in range(4)]]
weapon0 += [shaft([(0, 0, -0.7), (0, 0, -0.76), (0, 0, -0.9)], [0.034, 0.03, 0.002], BONE, seg=6, n=3)]
weapon0 += [tuft(wp((math.sin(a) * 0.03, math.cos(a) * 0.03, 0.5)), V((0, 0, -1)) + C((math.sin(a), math.cos(a), 0)) * 0.35, C((math.sin(a), math.cos(a), 0)), 0.024, 0.13, HAIR, 'weapon') for a in [i / 5 * 6.283 for i in range(5)]]



# ========== bậc quý: Chiến Vương Bắc Địa ==========
SNOW = material('fur_snow', (0.46, 0.43, 0.39), (0.27, 0.245, 0.22), 0.95, bump='crack', scale=50, strength=0.7, edge=(0.78, 0.74, 0.68), edge_amt=0.8)
SNOW_D = material('fur_ash', (0.24, 0.22, 0.2), (0.13, 0.115, 0.105), 0.95, bump='crack', scale=50, strength=0.7, edge=(0.55, 0.5, 0.45), edge_amt=0.8)
BLACK = material('black_iron', (0.105, 0.1, 0.115), (0.05, 0.048, 0.056), 0.42, 0.5, bump='hammer', scale=40, strength=0.35, edge=(0.5, 0.47, 0.45), edge_amt=0.9, rough2=0.3)
BRASS = material('war_gold', (0.66, 0.38, 0.11), (0.4, 0.2, 0.055), 0.36, 0.6, bump='hammer', scale=50, strength=0.25, edge=(1, 0.78, 0.4), edge_amt=0.8)
TUSK = material('tusk', (0.5, 0.4, 0.26), (0.2, 0.14, 0.09), 0.45, bump='crack', scale=26, strength=0.45, edge=(0.85, 0.76, 0.58), edge_amt=0.8)


def beast(c, s, w, yaw=0, pitch=0, tris=760):
    """Sọ thú nanh kiếm: mõm dài, hốc mắt khoét thật, hai nanh lớn, hàng răng. s là cỡ, mõm hướng trước rồi xoay yaw sang phải."""
    m = rot('Z', -yaw) @ rot('X', pitch)
    at = lambda p: C(c) + m @ (C(p) * s)
    e = lambda p, r, mat=BONE, **k: ellipsoid(at(p), tuple(x * s for x in r), mat, w, rot=m, **k)
    lump = [e((0, -0.1, 0.12), (0.6, 0.72, 0.5)), e((0, 0.55, -0.06), (0.36, 0.55, 0.3)), e((0, 0.95, -0.12), (0.3, 0.24, 0.24)), e((0, 0.2, 0.42), (0.12, 0.6, 0.2))]
    for k in (1, -1):
        lump += [e((k * 0.36, 0.42, 0.24), (0.24, 0.26, 0.15)), e((k * 0.5, 0.16, -0.2), (0.17, 0.45, 0.17))]
    cut = [e((k * 0.4, 0.62, 0.06), (0.17, 0.26, 0.15)) for k in (1, -1)] + [e((k * 0.1, 1.18, 0.06), (0.075, 0.2, 0.09)) for k in (1, -1)]
    out = [blob(lump, BONE, w, voxel=0.06 * s, smooth=3, tris=tris, cut=cut)]
    for k in (1, -1):
        out.append(e((k * 0.36, 0.46, 0.06), (0.13, 0.1, 0.1), GLOW, seg=7, rings=5))
        out.append(tube([at((k * 0.22, 0.98, -0.2)), at((k * 0.27, 1.1, -0.68)), at((k * 0.25, 0.9, -1.12))], [0.12 * s, 0.09 * s, 0.004], TUSK, w, seg=6, n=5))
        out += [tube([at((k * (0.28 + i * 0.035), 0.78 - i * 0.17, -0.2)), at((k * (0.29 + i * 0.035), 0.78 - i * 0.17, -0.46))], [0.055 * s, 0.004], BONE, w, seg=4, n=2) for i in range(4)]
    return out


# ---------- mũ sắt sừng cừu ----------
helm = [blob([ball((0, 0.012, 1.812), (0.122, 0.142, 0.108), BLACK, 'head'), ball((0, 0.13, 1.838), (0.104, 0.05, 0.03), BLACK, 'head')]
             + both([ball((0.098, 0.05, 1.735), (0.028, 0.082, 0.075), BLACK, 'head'), curve([(0.02, 0.158, 1.835), (0.012, 0.172, 1.775), (0.008, 0.168, 1.715)], [0.024, 0.02, 0.012], BLACK, 'head')]),
             BLACK, 'head', voxel=0.01, smooth=2, tris=620, cut=both([ball((0.056, 0.16, 1.787), (0.034, 0.06, 0.021), BLACK, 'head', rot=rot('Y', 14))]))]
helm += [tube([C((math.sin(a) * 0.128, 0.012 + math.cos(a) * 0.15, 1.822 + 0.018 * math.cos(a))) for a in [i / 14 * 6.2832 for i in range(15)]], [0.013, 0.013], BRASS, 'head', seg=5, n=20)]
helm += [curve([(0, 0.172, 1.84), (0, 0.13, 1.905), (0, 0.02, 1.935), (0, -0.1, 1.89), (0, -0.14, 1.8)], [0.016, 0.02, 0.022, 0.02, 0.014], BRASS, 'head', seg=5, n=10)]
helm += both([ball((0.055, 0.12, 1.787), (0.03, 0.02, 0.018), GLOW, 'head', seg=8, rings=6)])
ram = [(0.1, -0.005, 1.86), (0.21, -0.05, 1.96), (0.335, -0.07, 1.955), (0.4, -0.01, 1.85), (0.385, 0.095, 1.765), (0.33, 0.185, 1.8), (0.325, 0.215, 1.89)]
rib = lambda th: 1 + 0.07 * math.cos(th * 3)
side = [curve(ram, [0.062, 0.068, 0.062, 0.052, 0.038, 0.022, 0.003], HORN, 'head', seg=9, n=26, section=rib)]
path = lib.bezier([C(p) for p in ram], 26)
for i, r in ((2, 0.076), (6, 0.081), (11, 0.074), (16, 0.057)):  # khoen vàng dọc sừng
    side.append(tube([path[i].lerp(path[i + 1], 0.1), path[i].lerp(path[i + 1], 0.75)], [r, r * 0.98], BRASS, 'head', seg=9, n=1))
helm += both(side)
for i in range(9):  # mào lông đỏ dựng dọc sống mũ
    t = i / 8
    b = C((0, 0.1 - t * 0.25, 1.92 + 0.03 * math.sin(t * math.pi) - 0.09 * t * t))
    for k in (-1, 1):
        helm.append(tuft(b, C((k * 0.12, -0.75 - t * 0.5, 1 - t * 0.9)), C((k, -0.2, 0.2)), 0.032, 0.2 * R(0.9, 1.2), HAIR, 'head'))

# ---------- áo lông trắng, áo choàng đỏ ----------
royal = [Part(mantle.verts, mantle.faces, SNOW_D, mantle.weights)]
for row, (v, n, l) in enumerate([(0.2, 15, 0.13), (0.55, 22, 0.16), (0.92, 27, 0.18)]):
    for i in range(n):
        u = (i + 0.5 * (row % 2) + R(-0.2, 0.2)) / n
        front = max(0, math.cos(u * 2 * math.pi)) ** 3
        if front > 0.4 and row:
            continue
        p = mantle_pt(u, v)
        d = mantle_pt(u, min(1, v + 0.06)) - mantle_pt(u, v - 0.06)
        n_ = d.cross(mantle_pt(u + 0.01, v) - mantle_pt(u - 0.01, v)).normalized()
        n_ = n_ if n_.dot(p - V((0, 0, 1.4))) > 0 else -n_
        d = d.normalized() + n_ * 0.45 + V((R(-0.2, 0.2), R(-0.2, 0.2), -0.12))
        royal.append(tuft(p - n_ * 0.012, d, n_, 0.046, l * R(0.85, 1.25) * (1 - 0.55 * front), SNOW if rnd.random() < 0.7 else SNOW_D, W_FUR(p)))
drape = cape(RED, 0.16, 0.2, 1.35, nu=12, nv=9, trim=BRASS)
royal += drape
for i in range(9):  # viền lông dưới gấu áo choàng
    a, b = drape[0].verts[9 * 13 + i], drape[0].verts[9 * 13 + i + 1]
    p = a.lerp(b, 0.5)
    royal.append(tuft(p + V((0, 0, 0.03)), C((0, -0.25, -1)), C((0, -1, 0.2)), 0.05, 0.13 * R(0.9, 1.2), SNOW, near(drape[0])(p)))

# ---------- vai sọ nanh kiếm trên giáp phiến ----------
pad = []
for i in range(3):
    c, tilt, k = V((0.29 + i * 0.05, -0.015, 1.5 - i * 0.062)), math.radians(20 + i * 24), 1.12 - i * 0.07

    def dome(u, v, c=c, tilt=tilt, k=k):
        a, b = u * 2 * math.pi, v * 1.25
        x, y, z = math.sin(b) * math.cos(a) * 0.125 * k, math.sin(b) * math.sin(a) * 0.15 * k, math.cos(b) * 0.1 * k
        return C((c.x + x * math.cos(tilt) + z * math.sin(tilt), c.y + y, c.z + z * math.cos(tilt) - x * math.sin(tilt)))
    bone_of = 'clav_R' if i == 0 else 'arm_R'
    pad += [grid(14, 4, dome, BLACK, bone_of, closed=True), tube([dome(x / 14, 1.0) for x in range(15)], [0.011, 0.011], BRASS, bone_of, seg=4, n=16)]
pad += beast((0.335, 0.045, 1.6), 0.172, 'clav_R', yaw=42, pitch=6)
for b, t, r in (((0.3, -0.06, 1.64), (0.36, -0.17, 1.93), 0.034), ((0.37, -0.05, 1.62), (0.52, -0.13, 1.84), 0.032), ((0.41, -0.03, 1.56), (0.62, -0.06, 1.68), 0.028)):
    pad.append(spike(b, t, r, TUSK, 'clav_R', bend=(0.05, 0, -0.02), seg=6, n=5))

# ---------- ngực để trần, vòng vuốt thú, đai vô địch ----------
trunk = both([curve([(0.2, 0.125, 1.49), (0.12, 0.172, 1.4), (0.045, 0.172, 1.31)], [0.02, 0.018], LEATHER, 'chest', seg=5, n=6, flat=0.6)])
trunk += [ball((0, 0.172, 1.285), (0.062, 0.022, 0.062), BRASS, 'chest', seg=10, rings=6), ball((0, 0.186, 1.285), (0.034, 0.02, 0.034), GLOW, 'chest', seg=8, rings=5)]
for i in range(9):  # vòng cổ vuốt thú
    a = math.radians(-64 + i * 16)
    x, y = math.sin(a) * 0.17, 0.02 + math.cos(a) * 0.145
    trunk.append(spike((x, y, 1.515 - 0.045 * math.cos(a)), (x * 1.05, y + 0.03, 1.43 - 0.055 * math.cos(a)), 0.013, TUSK, 'chest', seg=5, n=2))
trunk += [grid(24, 3, lambda u, v: C((math.sin(u * 6.2832) * (0.158 + 0.03 * v + 0.016 * math.sin(v * math.pi)), math.cos(u * 6.2832) * (0.118 + 0.034 * v + 0.016 * math.sin(v * math.pi)), 1.135 - v * 0.145)), BLACK, 'hips', closed=True)]
trunk += [tube([C((math.sin(a) * rx, math.cos(a) * ry, z)) for a in [i / 12 * 6.2832 for i in range(13)]], [0.014, 0.014], BRASS, 'hips', seg=5, n=20) for z, rx, ry in ((1.132, 0.164, 0.124), (0.994, 0.194, 0.157))]
trunk += beast((0, 0.165, 1.075), 0.088, 'hips', pitch=10, tris=420)
trunk += coat(RED, -20, 20, 0.26, 0.08, 0.036, nu=6, nv=9, top=1.03, trim=BRASS) + coat(LEATHER, 24, 156, 0.6, 0.05, 0.02, nu=9, nv=5, top=1.05) + coat(LEATHER, 204, 336, 0.6, 0.05, 0.02, nu=9, nv=5, top=1.05)
for deg0, hem in ((38, 0.62), (74, 0.58), (110, 0.62)):  # phiến giáp hông viền vàng
    for s in (1, -1):
        d0, d1 = sorted((s * (deg0 - 15), s * (deg0 + 15)))
        trunk += coat(BLACK, d0 % 360, d1 % 360, hem, 0.0, 0.05, nu=3, nv=4, top=1.02, trim=BRASS)
arm_gear = [tube([on(0.22), on(0.5), on(0.97)], [0.088, 0.082, 0.058], BLACK, 'fore_R', seg=10, n=4)]
arm_gear += [tube([on(t - 0.03), on(t + 0.03)], [r, r * 0.97], BRASS, 'fore_R', seg=10, n=1) for t, r in ((0.24, 0.096), (0.94, 0.066))]
for i in range(3):
    b = on(0.34 + i * 0.2)
    arm_gear.append(tube([b + V((0, 0.05, 0.03)), b + V((-0.02, 0.1, 0.085)), b + V((-0.045, 0.11, 0.15))], [0.022, 0.015, 0.002], TUSK, 'fore_R', seg=5, n=3))
arm_gear += [tube([a0.lerp(a1, 0.76), a0.lerp(a1, 0.92)], [0.084, 0.078], BRASS, 'arm_R', seg=10, n=1)]
shin = [grid(8, 5, lambda u, v: C((0.12 + math.sin((u - 0.5) * 2.8) * (0.1 - v * 0.012), 0.012 + math.cos((u - 0.5) * 2.8) * (0.108 - v * 0.02), 0.49 - v * 0.33 - abs(u - 0.5) * 0.1 * (1 - v))), BLACK, 'shin_R')]
shin += [curve([(0.045, 0.06, 0.45), (0.12, 0.13, 0.5), (0.195, 0.06, 0.45)], [0.013, 0.015, 0.013], BRASS, 'shin_R', seg=5, n=8), spike((0.12, 0.115, 0.47), (0.12, 0.215, 0.56), 0.03, TUSK, 'shin_R', bend=(0, 0.02, -0.01), seg=6, n=4)]
armor3 = helm + royal + both(pad) + trunk + both(arm_gear + shin)

# ---------- Đại phủ: hai lưỡi trăng khuyết quanh sọ thú ----------
KS, HEAD_U = [(0.0, 0.085, 0.09, 0.0), (0.13, 0.072, 0.07, 0.0), (0.26, 0.21, 0.052, 0.05), (0.4, 0.4, 0.04, 0.15), (0.5, 0.52, 0.0, 0.26)], 0.88
weapon3 = [shaft([(0, 0, -0.78), (0, 0, 0.1), (0, 0, 1.1)], [0.027, 0.029, 0.033], WOOD, seg=8, n=6)]
weapon3 += axe_blade(1, 12, BLACK, STEEL) + axe_blade(-1, 12, BLACK, STEEL)
for k0 in (1, -1):  # rãnh lửa chạy sát mép lưỡi
    for sd in (1, -1):
        e = [axe_pt(k, i / 12 * 1.8 - 0.9, sd, k0) + C((sd * 0.004, 0, 0)) for i in range(13) for k in (0.79, 0.86)]
        weapon3.append(Part(e, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(12)], GLOW, 'weapon'))
weapon3 += [bevel_box(wp((0, 0, HEAD_U)), (0.105, 0.13, 0.25), BRASS, 'weapon'), shaft([(0, 0, 1.08), (0, 0, 1.18), (0, 0, 1.5)], [0.05, 0.046, 0.002], BLACK, seg=6, n=3)]
for s in (1, -1):  # sọ nhìn ra hai mặt bên của lưỡi
    k = beast((0, 0, 0), 0.115, 'weapon', tris=420)
    turn = rot('Z', 90 * s) @ rot('X', -90)
    weapon3 += [p.moved(Matrix.Translation(wp((0, 0, HEAD_U - 0.02)) + C((s * 0.05, 0, 0))) @ turn.to_4x4()) for p in k]
weapon3 += [shaft([(0, 0, z - 0.022), (0, 0, z + 0.022)], [0.042, 0.042], BRASS, seg=8, n=1) for z in (0.42, 0.14, -0.66)]
weapon3 += [shaft([(math.sin(k) * 0.031, math.cos(k) * 0.031, z + 0.04 * k / 6.283) for k in [x / 6 * 6.283 for x in range(7)]], [0.009, 0.009], LEATHER, seg=4, n=7) for z in [-0.56 + i * 0.04 for i in range(4)] + [0.2 + i * 0.04 for i in range(4)]]
weapon3 += [shaft([(0, 0, -0.76), (0, 0, -0.84), (0, 0, -1.05)], [0.042, 0.038, 0.002], TUSK, seg=6, n=3)]
weapon3 += [tuft(wp((math.sin(a) * 0.036, math.cos(a) * 0.036, 0.4)), V((0, 0, -1)) + C((math.sin(a), math.cos(a), 0)) * 0.4, C((math.sin(a), math.cos(a), 0)), 0.03, 0.18, HAIR, 'weapon') for a in [i / 7 * 6.283 for i in range(7)]]



def export(path):
    """Như lib.export nhưng bỏ kênh hoạt ảnh đứng yên (xương vải, tỉ lệ), ảnh nhám/kim loại còn nửa cỡ, nén mạnh hơn."""
    orm = bpy.data.images.get('orm')
    if orm:
        orm.scale(orm.size[0] // 2, orm.size[1] // 2)
        orm.pack()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_animation_mode='ACTIONS', export_frame_range=False,
        export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=False,
        export_image_format='JPEG', export_image_quality=76)


def outward(part):
    """Lật mảnh có mặt quay vào trong (ellipsoid của lib bị vậy), nếu không AO nướng ra đen."""
    c = sum(part.verts, V()) / len(part.verts)
    vol = sum((part.verts[f[0]] - c).dot((part.verts[f[i]] - c).cross(part.verts[f[i + 1]] - c)) for f in part.faces for i in range(1, len(f) - 1))
    if vol < 0:
        part.faces = [tuple(reversed(f)) for f in part.faces]
        FLIPS[part.mat.name] = FLIPS.get(part.mat.name, 0) + 1


FLIPS = {}
for p in body + armor0 + weapon0 + armor3 + weapon3:
    if p is not pelt and p not in drape:
        outward(p)
pelt.faces = [tuple(reversed(f)) for f in pelt.faces]  # tấm phẳng không có thể tích: mặt lông phải quay ra sau
print('TRIS lật mặt', FLIPS)

lib.export = export
finish({'body': body, 'armor0': armor0, 'armor3': armor3, 'weapon0': weapon0, 'weapon3': weapon3}, make_clips)
