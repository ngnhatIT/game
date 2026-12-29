"""Người Lái Đò: rất cao và gầy, áo choàng sẫm không mặt, nón lá rách, áo tơi, sào dài treo đèn giấy. Chạy: npm run models -- ferryman"""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(__file__))
import giant
from ferryman_clips import HEMS

GX, GY, GZ = 0.5, 0.3, 1.2  # chỗ tay phải nắm sào
TOP = GZ + 2.05
SHAPE = {'hips': ((0, 0, 1.2), (0, 0, 1.36)), 'spine': ((0, 0, 1.36), (0, 0.0, 1.6)), 'chest': ((0, 0.0, 1.6), (0, 0.03, 1.92)), 'neck': ((0, 0.04, 1.92), (0, 0.1, 2.02)), 'head': ((0, 0.1, 2.02), (0, 0.13, 2.3)),
         'weapon': ((GX, GY, GZ), (GX, GY, GZ + 0.3))}
EXTRA = {'lamp': ('weapon', (GX, GY + 0.3, TOP + 0.02), (GX, GY + 0.3, TOP - 0.4))}
for s, k in (('R', 1), ('L', -1)):
    SHAPE |= {f'clav_{s}': ((0.04 * k, 0.02, 1.86), (0.19 * k, 0.02, 1.87)), f'arm_{s}': ((0.19 * k, 0.02, 1.87), (0.36 * k, 0.0, 1.47)), f'fore_{s}': ((0.36 * k, 0.0, 1.47), (0.47 * k, 0.24, 1.25)), f'hand_{s}': ((0.47 * k, 0.24, 1.25), (GX * k, GY, GZ)),
              f'thigh_{s}': ((0.09 * k, 0, 1.18), (0.1 * k, 0.03, 0.66)), f'shin_{s}': ((0.1 * k, 0.03, 0.66), (0.1 * k, -0.02, 0.12)), f'foot_{s}': ((0.1 * k, -0.02, 0.12), (0.11 * k, 0.13, 0.04))}
    EXTRA[f'slv_{s}'] = (f'fore_{s}', (0.45 * k, 0.2, 1.29), (0.45 * k, 0.2, 0.92))
for i, a in enumerate(HEMS):
    x, y = math.sin(math.radians(a)), math.cos(math.radians(a))
    EXTRA[f'hem{i}'] = ('hips', (0.14 * x, 0.12 * y, 1.2), (0.25 * x, 0.23 * y, 0.68))
    EXTRA[f'low{i}'] = (f'hem{i}', (0.25 * x, 0.23 * y, 0.68), (0.4 * x, 0.4 * y, 0.12))
giant.body(SHAPE, EXTRA)

import ferryman_clips
from kit import *

ROBE = material('robe', (0.044, 0.052, 0.064), (0.090, 0.104, 0.112), 0.8, bump='weave', scale=40, strength=0.5, edge=(0.15, 0.18, 0.18), edge_amt=0.5, rough2=0.5)
UNDER = material('under', (0.200, 0.200, 0.170), (0.110, 0.124, 0.116), 0.85, bump='weave', scale=44, strength=0.4, edge=(0.24, 0.25, 0.21), edge_amt=0.4)
STRAW = material('straw', (0.3, 0.225, 0.11), (0.15, 0.115, 0.06), 0.9, bump='grain', scale=60, strength=0.6, edge=(0.55, 0.43, 0.23), edge_amt=0.6)
WETSTRAW = material('wet_straw', (0.13, 0.105, 0.06), (0.07, 0.062, 0.042), 0.7, bump='grain', scale=60, strength=0.6, edge=(0.3, 0.25, 0.15), edge_amt=0.5)
PALM = material('palm_leaf', (0.42, 0.35, 0.21), (0.26, 0.22, 0.13), 0.75, bump='weave', scale=34, strength=0.5, edge=(0.62, 0.54, 0.35), edge_amt=0.6)
FLESH = material('pale_flesh', (0.36, 0.4, 0.39), (0.22, 0.27, 0.28), 0.55, bump='crack', scale=20, strength=0.4, edge=(0.54, 0.58, 0.55), edge_amt=0.5)
BAMBOO = material('bamboo', (0.17, 0.15, 0.07), (0.09, 0.085, 0.045), 0.5, bump='grain', scale=26, strength=0.35, edge=(0.4, 0.35, 0.19), edge_amt=0.6)
COINS = material('coins', (0.42, 0.29, 0.12), (0.16, 0.22, 0.15), 0.45, 0.8, bump='hammer', scale=50, strength=0.3, edge=(0.85, 0.66, 0.35), edge_amt=0.8)
PAPER = material('paper', (0.95, 0.62, 0.3), (0.85, 0.5, 0.2), 0.7, strength=0.0, glow=0.62)
CANDLE = material('candle', (1.0, 0.85, 0.6), (1.0, 0.85, 0.6), 0.5, strength=0.0, glow=1.0)

rnd = random.Random(25)
TAU = 2 * math.pi
smooth = lambda x: (lambda k: k * k * (3 - 2 * k))(max(0, min(1, x)))
W_UP = seg_weights(arm, SEGS, ['hips', 'spine', 'chest', 'neck', 'clav_R', 'clav_L'], 5)
W_CAPE = seg_weights(arm, SEGS, ['spine', 'chest', 'clav_R', 'clav_L', 'arm_R', 'arm_L'], 4)


def outward(p):
    """Mảnh có mặt quay vào trong thì lật lại kẻo AO nướng ra đen. Vải bọc quanh người so với trục thân."""
    c = sum(p.verts, V()) / len(p.verts)
    if p.mat in (ROBE, UNDER, PALM) and len(p.verts) > 90 and abs(c.x) < 0.15:
        c.x = c.y = 0
    if sum((p.verts[f[0]] - c).dot((p.verts[f[i]] - c).cross(p.verts[f[i + 1]] - c)) for f in p.faces for i in range(1, len(f) - 1)) < 0:
        p.faces = [tuple(reversed(f)) for f in p.faces]
    return p


# ---------- áo choàng: ống hẹp và dài, gấu tả tơi ----------
PROF = [(1.98, 0.07, 0.07, 0.07), (1.92, 0.12, 0.1, 0.045), (1.87, 0.19, 0.115, 0.02), (1.74, 0.175, 0.125, 0.015), (1.56, 0.135, 0.108, 0.0), (1.38, 0.122, 0.1, 0.0), (1.2, 0.15, 0.13, 0.0), (0.95, 0.205, 0.19, 0.0), (0.66, 0.27, 0.255, 0.0), (0.38, 0.34, 0.335, 0.0), (0.12, 0.41, 0.42, 0.0)]


def hem_w(deg, z):
    if z > 1.2:
        return None
    (d0, i0), (d1, i1) = sorted((abs((a - deg + 180) % 360 - 180), i) for i, a in enumerate(HEMS))[:2]
    k, low, s = smooth((1.2 - z) / 0.32), smooth((0.78 - z) / 0.22), d1 / max(1e-6, d0 + d1)
    out = {'hips': 1 - k + 1e-4}
    for i, w in ((i0, s), (i1, 1 - s)):
        out[f'hem{i}'] = k * w * (1 - low) + 1e-4
        out[f'low{i}'] = k * w * low + 1e-4
    return dict(sorted(out.items(), key=lambda kv: -kv[1])[:4])


def robe_at(deg, v, grow=0.0):
    x = v * (len(PROF) - 1)
    i = min(int(x), len(PROF) - 2)
    z, rx, ry, f = (a + (b - a) * (x - i) for a, b in zip(PROF[i], PROF[i + 1]))
    a, low = math.radians(deg), smooth((1.15 - z) / 0.8)
    fold = low * (0.036 * math.sin(a * 9 + 0.8 * math.sin(a * 2)) + 0.016 * math.sin(a * 21 + 1))
    rag = max(0, v - 0.84) * (0.6 * math.sin(a * 19) + 0.45 * math.sin(a * 34 + 2))
    return (math.sin(a) * (rx + fold + grow), math.cos(a) * (ry + fold + grow) + f, z + 0.35 * max(0, rag) - 0.02)


def robe(nu, nv, mat, a0=0, a1=360, v0=0.0, v1=1.0, grow=0.0):
    deg = lambda u: a0 + (a1 - a0) * u
    return grid(nu, nv, lambda u, v: C(robe_at(deg(u), v0 + (v1 - v0) * v, grow)), mat, lambda u, v, p: hem_w(deg(u), p.z) or W_UP(p), closed=a1 - a0 == 360)


body = [robe(48, 22, UNDER, v0=0.5, v1=0.97, grow=-0.03), robe(46, 22, ROBE, 14, 346, 0.0, 1.0)]  # áo ngoài xẻ trước, lộ lớp trong
for i in range(34):  # gấu tưa thành sợi, đọng nước
    deg = 18 + rnd.random() * 324
    x, y, z = robe_at(deg, rnd.uniform(0.86, 0.97), 0.004)
    a = math.radians(deg)
    l = rnd.uniform(0.1, 0.24)
    body.append(curve([(x, y, z), (x + math.sin(a) * 0.015, y + math.cos(a) * 0.015, z - l * 0.5), (x + math.sin(a) * 0.03, y + math.cos(a) * 0.03, max(0.01, z - l))], [0.022, 0.017, 0.003], ROBE, hem_w(deg, z - 0.05), seg=4, n=3, flat=0.4))

# Dây lưng thừng có nút đếm, xâu tiền xu lỗ vuông.
for z, r in ((1.27, 0.014), (1.245, 0.014)):
    body.append(curve([(math.sin(i / 14 * TAU) * 0.152, math.cos(i / 14 * TAU) * 0.13, z + 0.006 * math.sin(i)) for i in range(15)], [r, r], STRAW, 'hips', seg=5, n=24))
rope = [(0.07, 0.125, 1.25), (0.085, 0.17, 1.05), (0.09, 0.2, 0.82), (0.1, 0.235, 0.6)]
W_ROPE = lambda u, v, p: hem_w(25, p.z) or {'hips': 1.0}
body.append(curve(rope, [0.011, 0.01], STRAW, W_ROPE, seg=5, n=10))
knots = lib.bezier([V(p) for p in rope], 9)
body += [ball(tuple(p), (0.021, 0.021, 0.018), STRAW, hem_w(25, p.z) or 'hips', seg=6, rings=4) for p in knots[1:]]
for i in range(11):
    z = 1.2 - i * 0.034
    y = 0.15 + (1.2 - z) * 0.12
    w = hem_w(340, z) or 'hips'
    m = rot('Z', 35 + 50 * math.sin(i * 1.9)) @ rot('X', 90 + 12 * math.sin(i))
    c = C((-0.075, y, z))
    ring = [c + m @ V((math.cos(t) * 0.026, math.sin(t) * 0.026, 0)) for t in (j / 8 * TAU for j in range(9))]
    body.append(tube(ring, [0.0115, 0.0115], COINS, w, seg=4, n=8))
body.append(curve([(-0.07, 0.14, 1.26), (-0.075, 0.2, 0.82)], [0.006, 0.006], STRAW, lambda u, v, p: hem_w(340, p.z) or {'hips': 1.0}, seg=4, n=5))

# ---------- áo tơi: ba tầng rơm phủ vai ----------
TIERS = [(1.97, 0.1, 1.7, 0.33, 34), (1.9, 0.17, 1.55, 0.325, 36), (1.78, 0.2, 1.4, 0.29, 34)]


def cloak(z0, r0, z1, r1, nu, grow=0.0):
    def fn(u, v):
        a = u * TAU
        r = r0 + (r1 - r0) * v ** 0.75 + grow
        z = z0 + (z1 - z0) * v ** 1.35
        return C((math.sin(a) * r * 1.02, math.cos(a) * r * 0.66 + 0.03, z + 0.05 * v * math.cos(a) + 0.03 * v * math.sin(u * nu * 2.6)))
    return fn


for z0, r0, z1, r1, n in TIERS:
    fn = cloak(z0, r0, z1, r1, n)
    body.append(grid(n, 4, fn, WETSTRAW, lambda u, v, p: W_CAPE(p), closed=True))
    for i in range(n + 8):
        u = (i + rnd.uniform(-0.4, 0.4)) / (n + 8)
        p, m, q = (V(fn(u, v)) for v in (rnd.uniform(0.1, 0.45), 0.75, 1.0))
        o = (q * V((1, 1, 0))).normalized()
        q = q + o * rnd.uniform(0.0, 0.03) + V((0, 0, -rnd.uniform(0.04, 0.15)))
        body.append(tube([p + o * 0.01, m + o * 0.018, q], [0.013, 0.017, 0.004], STRAW if i % 3 else WETSTRAW, lambda a, b, c: W_CAPE(c), seg=4, n=3, flat=0.45))
body.append(curve([(math.sin(i / 14 * TAU) * 0.11, math.cos(i / 14 * TAU) * 0.085 + 0.06, 1.975 - 0.03 * math.cos(i / 14 * TAU)) for i in range(15)], [0.026, 0.026], STRAW, 'chest', seg=5, n=22))

# ---------- đầu: mũ trùm rỗng, chỉ có bóng tối ----------
UP = Matrix.Translation(C((0, 0.105, 0.395)))
h = [p.moved(UP) for p in hood(ROBE, peak=0.02)]
body += h
body.append(ball((0, 0.1, 2.13), (0.12, 0.115, 0.16), SHADOW, 'head', seg=12, rings=8))
body.append(curve([(0, 0.05, 1.9), (0, 0.09, 2.0), (0, 0.1, 2.08)], [0.075, 0.07, 0.09], SHADOW, 'neck', seg=8, n=3))

# Nón lá: chóp nhọn, vành sờn, mất một miếng bên trái.
TIP, RIM = V((0, 0.115, 2.5)), 0.375


def cone(u, v, inset=0.0):
    deg = u * 360
    a = math.radians(deg)
    bite = max(0, 1 - abs((deg - 292 + 180) % 360 - 180) / 20) * 0.32
    r = RIM * v * (1 - bite * max(0, v - 0.55) / 0.45) - inset
    fray = 0.014 * math.sin(a * 23) * (v > 0.99)
    return C((math.sin(a) * (r + fray), TIP.y + math.cos(a) * (r + fray), TIP.z - inset - 0.262 * v ** 0.93 - 0.02 * v * v))


body += [grid(36, 7, cone, PALM, 'head', closed=True), grid(36, 4, lambda u, v: cone(u, v, 0.012), WETSTRAW, 'head', closed=True)]
for v in (0.24, 0.42, 0.6, 0.78, 0.99):  # nan vòng
    body.append(curve([tuple(C(tuple(V(cone(i / 32, v)) + V((0, 0, 0.004))))) for i in range(33)], [0.0065 if v < 0.9 else 0.012] * 2, BAMBOO, 'head', seg=4, n=44))
for i in range(12):  # gân lá
    body.append(curve([tuple(C(tuple(V(cone(i / 12 + 0.02, v)) + V((0, 0, 0.004))))) for v in (0.05, 0.5, 0.96)], [0.005, 0.005], STRAW, 'head', seg=4, n=4))
body += [ball((TIP.x, TIP.y, TIP.z + 0.005), (0.018, 0.018, 0.022), STRAW, 'head', seg=7, rings=5)]
for k in (1, -1):
    body.append(curve([(0.2 * k, 0.12, 2.35), (0.155 * k, 0.17, 2.16), (0.03 * k, 0.21, 1.98)], [0.006, 0.006], UNDER, 'head', seg=4, n=6))


# ---------- tay ----------
def fist(k, w, open_=0.0):
    c, wrist = V((GX * k, GY, GZ)), V((0.47 * k, 0.24, 1.25))
    out = [ball(tuple(c.lerp(wrist, 0.5)), (0.03, 0.036, 0.046), FLESH, w, seg=8, rings=6)]
    for i in range(4):
        z, r = GZ + 0.045 - i * 0.027, 0.036 + open_ * (0.01 + 0.006 * i)
        out.append(curve([(c.x + math.sin(q) * r * k, c.y + math.cos(q) * r, z - open_ * 0.02 * j) for j, q in enumerate((-2.3, -1.2, 0.0, 1.2, 2.3 - open_ * 0.8))], [0.0125, 0.0125, 0.0105, 0.0065], FLESH, w, seg=5, n=6))
    out.append(curve([(wrist.x - 0.02 * k, wrist.y + 0.02, GZ + 0.05), (c.x - 0.045 * k, c.y + 0.005, GZ + 0.07), (c.x - 0.03 * k, c.y + 0.05, GZ + 0.06)], [0.013, 0.0115, 0.006], FLESH, w, seg=5, n=3))
    return out


def side():
    sh, el, wr = (0.19, 0.02, 1.87), (0.36, 0.0, 1.47), (0.47, 0.24, 1.25)
    w = seg_weights(arm, SEGS, ['chest', 'clav_R', 'arm_R', 'fore_R'], 6)
    out = [curve([(0.13, 0.02, 1.87), sh, (0.28, 0.01, 1.67), el, (0.4, 0.07, 1.41)], [0.08, 0.08, 0.062, 0.058, 0.06], ROBE, w, seg=10, n=9), curve([el, wr], [0.03, 0.021], FLESH, 'fore_R', seg=7, n=3)]
    a, b = V(el), V(wr)
    d = (b - a).normalized()
    s = d.cross(V((0, 0, 1))).normalized()
    t = s.cross(d)

    def fn(u, v):  # ống tay rộng, miệng rủ gần tới đầu gối
        q, r = u * TAU, 0.058 + 0.05 * v ** 1.4
        c, k = math.cos(q), math.sin(q)
        hang = 0.42 * smooth(v) ** 1.6 * max(0, -k) ** 1.5
        p = a.lerp(b, 0.08 + 0.8 * v) + s * c * r * (1 - 0.4 * (hang > 0.1)) + t * k * r
        return C((p.x, p.y, p.z - hang + 0.03 * math.sin(u * 40) * v * (hang > 0.05)))

    def wt(u, v, p):
        k = smooth((1.33 - p.z) / 0.2)
        return {'fore_R': 1 - k + 1e-4, 'slv_R': k + 1e-4}
    out.append(grid(18, 9, fn, ROBE, wt, closed=True))
    out.append(grid(18, 5, lambda u, v: V(fn(u, 0.45 + 0.53 * v)) * 1 + V((0, 0, 0.006)), UNDER, wt, closed=True))
    return out


half = side()
body += half + [p.mirrored() for p in half] + fist(1, 'hand_R') + fist(-1, 'hand_L', 1.0)

# ---------- sào tre và đèn giấy ----------
st = lambda pts, r, mat, w='weapon', **k: curve([(GX + p[0], GY + p[1], GZ + p[2]) for p in pts], r, mat, w, **k)
body.append(st([(0, 0, -1.18), (0, 0, -0.4), (0, 0.0, 0.6), (0, -0.01, 1.5), (0, 0.03, 1.9), (0, 0.14, 2.06), (0, 0.3, 2.08)], [0.027, 0.026, 0.024, 0.022, 0.018, 0.014, 0.009], BAMBOO, seg=8, n=20))
for z in (-0.85, -0.42, 0.34, 0.74, 1.12, 1.48, 1.78):  # mắt tre
    body.append(st([(0, 0, z - 0.012), (0, 0, z), (0, 0, z + 0.012)], [0.025, 0.033, 0.025], BAMBOO, seg=8, n=2))
body += [st([(0, 0, -1.2), (0, 0, -1.02)], [0.036, 0.034], COINS, seg=8, n=1), st([(0, 0, -1.12), (0, 0.075, -1.16), (0, 0.1, -1.08)], [0.016, 0.014, 0.004], COINS, seg=6, n=5)]  # đầu sào bịt đồng có móc
for i in range(5):  # dải giấy cúng buộc dưới ngọn sào
    a = i * 1.3
    x, y = math.sin(a) * 0.03, math.cos(a) * 0.03
    body.append(st([(x, y, 1.72), (x * 2.6, y * 2.6, 1.58), (x * 2.2, y * 2.4, 1.38 - 0.04 * i)], [0.02, 0.024, 0.012], PALM, seg=4, n=4, flat=0.15))
LY, LT = 0.3, 2.06
lp = lambda pts, r, mat, **k: st([(p[0], LY + p[1], LT + p[2]) for p in pts], r, mat, 'lamp', **k)
body.append(lp([(0, 0, 0.02), (0, 0, -0.16)], [0.007, 0.007], STRAW, seg=4, n=1))


def paper(u, v):
    a, r = u * TAU, 0.075 + 0.075 * math.sin(math.pi * min(1, max(0, 0.06 + 0.88 * v))) ** 0.6
    r += 0.006 * math.cos(v * math.pi * 14)  # nan tre hằn dưới giấy
    return C((GX + math.sin(a) * r, GY + LY + math.cos(a) * r, GZ + LT - 0.18 - 0.4 * v))


body.append(grid(14, 14, paper, PAPER, 'lamp', closed=True))
body += [lp([(0, 0, z), (0, 0, z - 0.03)], [0.082, 0.086], BAMBOO, seg=12, n=1) for z in (-0.155, -0.575)]
body.append(ball((GX, GY + LY, GZ + LT - 0.4), (0.03, 0.03, 0.06), CANDLE, 'lamp', seg=6, rings=5))
for i in range(6):
    body.append(lp([(0.018 * math.sin(i), 0.018 * math.cos(i), -0.59), (0.03 * math.sin(i), 0.03 * math.cos(i), -0.78)], [0.007, 0.003], STRAW, seg=4, n=2))

bpy.context.scene.render.fps = 20  # game tự chỉnh nhịp clip; ít khung thì nhẹ file
finish({'body': [outward(p) for p in body]}, ferryman_clips.make_clips)
