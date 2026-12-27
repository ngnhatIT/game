"""Nữ Tu Viện Trưởng Isolde: áo dòng kết băng lơ lửng, mặt nạ khóc vỡ một góc, vòng hào quang băng, tám cánh tay. Chạy: npm run models -- abbess"""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(__file__))
import giant
from abbess_clips import HEMS

SHAPE = {'weapon': ((0.56, 0.31, 1.02), (0.56, 0.31, 1.32))}
EXTRA = {'halo': ('chest', (0, -0.2, 1.84), (0, -0.2, 2.1)), 'censer': ('hand_L', (-0.56, 0.31, 1.0), (-0.56, 0.31, 0.62)),
         'veil0': ('chest', (0, -0.16, 1.5), (0, -0.3, 1.05)), 'veil1': ('veil0', (0, -0.3, 1.05), (0, -0.42, 0.55))}
# Ba đôi tay phụ: A giơ cao và B dang ngang cầm nến, C chắp trước ngực.
SPARE = {'A': ((0.1, -0.1, 1.44), (0.4, -0.16, 1.66), (0.52, -0.02, 1.96)), 'B': ((0.13, -0.1, 1.4), (0.52, -0.14, 1.38), (0.78, 0.0, 1.62)), 'C': ((0.15, 0.03, 1.38), (0.29, 0.24, 1.2), (0.05, 0.36, 1.36))}
for s, k in (('R', 1), ('L', -1)):
    SHAPE |= {f'arm_{s}': ((0.19 * k, -0.01, 1.47), (0.42 * k, 0.0, 1.22)), f'fore_{s}': ((0.42 * k, 0.0, 1.22), (0.52 * k, 0.24, 1.06)), f'hand_{s}': ((0.52 * k, 0.24, 1.06), (0.56 * k, 0.32, 1.01))}
    m = lambda p: (p[0] * k, p[1], p[2])
    for n, (a, b, c) in SPARE.items():
        EXTRA |= {f'up{n}_{s}': ('chest', m(a), m(b)), f'low{n}_{s}': (f'up{n}_{s}', m(b), m(c))}
for i, a in enumerate(HEMS):
    x, y = math.sin(math.radians(a)), math.cos(math.radians(a))
    EXTRA[f'hem{i}'] = ('hips', (0.15 * x, 0.13 * y, 0.98), (0.46 * x, 0.46 * y, 0.25))
giant.body(SHAPE, EXTRA)

import abbess_clips
from kit import *

HABIT = material('habit', (0.018, 0.026, 0.055), (0.032, 0.045, 0.09), 0.86, bump='weave', scale=48, strength=0.35, edge=(0.12, 0.19, 0.3), edge_amt=0.4)
FROST = material('frost', (0.4, 0.5, 0.6), (0.26, 0.35, 0.47), 0.8, bump='weave', scale=40, strength=0.35, edge=(0.8, 0.9, 1.0), edge_amt=0.7)
PORCELAIN = material('porcelain', (0.74, 0.72, 0.68), (0.6, 0.6, 0.6), 0.3, bump='crack', scale=8, strength=0.35, edge=(0.95, 0.95, 0.95), edge_amt=0.5)
SILVER = material('silver', (0.5, 0.55, 0.62), (0.28, 0.32, 0.4), 0.28, 1.0, bump='hammer', scale=50, strength=0.25, edge=(0.9, 0.95, 1.0), edge_amt=0.8)
ICE = material('ice', (0.16, 0.38, 0.56), (0.07, 0.2, 0.37), 0.14, bump='crack', scale=9, strength=0.4, edge=(0.42, 0.72, 0.92), edge_amt=0.6, glow=0.06, rough2=0.08)
CORE = material('core', (0.45, 0.75, 0.95), (0.3, 0.6, 0.85), 0.2, strength=0.1, glow=0.34)
FLAME = material('flame', (0.8, 0.95, 1.0), (0.7, 0.9, 1.0), 0.4, strength=0.0, glow=1.0)
FLESH = material('dead_flesh', (0.3, 0.37, 0.43), (0.17, 0.23, 0.3), 0.6, bump='crack', scale=18, strength=0.5, edge=(0.46, 0.55, 0.62), edge_amt=0.5)
CRACK = material('crack', (0.01, 0.012, 0.02), (0.01, 0.012, 0.02), 1.0, strength=0.0)

rnd = random.Random(11)
W_UP = seg_weights(arm, SEGS, ['hips', 'spine', 'chest', 'neck', 'clav_R', 'clav_L'], 5)
smooth = lambda x: (lambda k: k * k * (3 - 2 * k))(max(0, min(1, x)))


def crystal(base, tip, r, w, mat=ICE, seg=5, waist=0.35):
    """Tinh thể: phình ở một phần ba thân rồi vuốt nhọn."""
    a, b = V(base), V(tip)
    return curve([tuple(a), tuple(a.lerp(b, waist)), tuple(b)], [r * 0.75, r, r * 0.55, 0.002], mat, w, seg=seg, n=3)


# ---------- áo dòng ----------
PROF = [(1.55, 0.062, 0.06), (1.5, 0.11, 0.085), (1.46, 0.185, 0.115), (1.36, 0.19, 0.135), (1.24, 0.155, 0.122), (1.08, 0.128, 0.108), (0.96, 0.165, 0.145), (0.76, 0.25, 0.235), (0.52, 0.35, 0.345), (0.3, 0.44, 0.45), (0.16, 0.5, 0.52)]


def hem_weights(deg, z):
    if z > 0.98:
        return None
    (d0, i0), (d1, i1) = sorted((abs((a - deg + 180) % 360 - 180), i) for i, a in enumerate(HEMS))[:2]
    k, side = smooth((0.98 - z) / 0.42), d1 / max(1e-6, d0 + d1)
    return {f'hem{i0}': k * side, f'hem{i1}': k * (1 - side) + 1e-4, 'hips': 1 - k + 1e-4}


def robe_at(deg, v, grow=0.0):
    x = v * (len(PROF) - 1)
    i = min(int(x), len(PROF) - 2)
    z, rx, ry = (a + (b - a) * (x - i) for a, b in zip(PROF[i], PROF[i + 1]))
    a, low = math.radians(deg), smooth((1.0 - z) / 0.7)
    fold = low * (0.035 * math.sin(a * 11 + 0.6 * math.sin(a * 3)) + 0.018 * math.sin(a * 23 + 1))
    back = low * max(0, -math.cos(a)) ** 1.5  # đuôi áo kéo dài ra sau
    ragged = max(0, v - 0.86) * (0.35 * math.sin(a * 17) + 0.3 * math.sin(a * 31 + 2))
    return (math.sin(a) * (rx + fold + grow), math.cos(a) * (ry + fold + grow + 0.24 * back), z + 0.1 * ragged - 0.07 * back)


def robe(nu, nv, mat, a0=0, a1=360, v0=0.0, v1=1.0, grow=0.0):
    deg = lambda u: a0 + (a1 - a0) * u
    return grid(nu, nv, lambda u, v: C(robe_at(deg(u), v0 + (v1 - v0) * v, grow)), mat, lambda u, v, p: hem_weights(deg(u), p.z) or W_UP(p), closed=a1 - a0 == 360)


body = [robe(52, 18, HABIT)]
# Dải yếm trắng dài trước và sau, viền bạc.
for mid in (0, 180):
    body.append(robe(6, 16, FROST, mid - 17, mid + 17, 0.26, 0.97, 0.024))
    for e in (-17, 17):
        body.append(curve([robe_at(mid + e, v, 0.028) for v in (0.27, 0.4, 0.52, 0.64, 0.76, 0.88, 0.97)], [0.009, 0.012], SILVER, lambda u, v, p: hem_weights(math.degrees(math.atan2(-p.x, -p.y)), p.z) or W_UP(p), seg=4, n=14))
for z in (0.62, 0.78):  # dấu mặt trời gãy trên yếm
    p = V(robe_at(0, z, 0.035))
    body.append(ball(tuple(p), (0.032, 0.012, 0.032), CORE, hem_weights(0, p.z), seg=8, rings=5))
    for i in range(8):
        a = i * math.pi / 4 + 0.39
        q = p + V((math.sin(a) * 0.075, 0.0, math.cos(a) * 0.075))
        body.append(curve([tuple(p.lerp(q, 0.55)), tuple(q)], [0.008, 0.003], SILVER, hem_weights(0, p.z), seg=4, n=1))

# Gấu áo đóng băng: lớp trong rủ nhọn xuống, lớp ngoài hất ra như sóng đông cứng.
for i in range(30):
    deg = i / 30 * 360 + rnd.uniform(-3, 3)
    x, y, z = robe_at(deg, 0.95, -0.01)
    a, l, w = math.radians(deg), rnd.uniform(0.13, 0.26), hem_weights(deg, 0.2)
    body.append(crystal((x, y, z + 0.08), (x + math.sin(a) * 0.03, y + math.cos(a) * 0.03, max(0.02, z - l)), rnd.uniform(0.024, 0.04), w))
for i in range(30):
    deg = i / 30 * 360 + rnd.uniform(-4, 4)
    if abs((deg + 180) % 360 - 180) < 16:
        continue
    back = max(0, -math.cos(math.radians(deg)))
    x, y, z = robe_at(deg, rnd.uniform(0.84, 0.95), -0.02)
    a, l = math.radians(deg + rnd.uniform(-10, 10)), rnd.uniform(0.2, 0.34) + 0.16 * back
    body.append(crystal((x, y, z), (x + math.sin(a) * l, y + math.cos(a) * l, max(0.04, z - rnd.uniform(0.0, 0.16))), rnd.uniform(0.035, 0.06), hem_weights(deg, z), mat=CORE if i % 6 == 0 else ICE))
for i in range(12):  # băng bám thành mảng leo lên váy
    deg, v = rnd.uniform(20, 340), rnd.uniform(0.7, 0.9)
    x, y, z = robe_at(deg, v)
    body.append(crystal((x, y, z - 0.06), (x * 1.12, y * 1.12, z + rnd.uniform(0.06, 0.14)), rnd.uniform(0.018, 0.034), hem_weights(deg, z)))

# Chuỗi hạt băng từ cổ xuống eo.
beads = lib.bezier([V(p) for p in ((0.1, 0.09, 1.47), (0.115, 0.16, 1.34), (0.06, 0.17, 1.16), (0.0, 0.165, 1.02))], 9)
body += both([ball(tuple(p), 0.0165, SILVER if i % 3 else CORE, W_UP(C(p)), seg=6, rings=4) for i, p in enumerate(beads[:-1])])
body += [crystal((0, 0.17, 1.03), (0, 0.19, 0.82), 0.024, 'hips', CORE), curve([(-0.05, 0.18, 0.97), (0.05, 0.18, 0.97)], [0.009, 0.009], SILVER, 'hips', seg=5, n=1)]
body.append(curve([(math.sin(a) * 0.137, math.cos(a) * 0.117, 1.07) for a in (i / 12 * 6.283 for i in range(13))], [0.02, 0.02], SILVER, 'hips', seg=6, n=20))

# ---------- đầu ----------
HEAD = V((0, 0.045, 1.725))
at = lambda p: tuple(HEAD + V(p))
body.append(ball(at((0, -0.01, 0.0)), (0.115, 0.115, 0.15), SHADOW, 'head', seg=12, rings=8))
face = [ball(at((0, 0.03, 0.03)), (0.115, 0.1, 0.13), PORCELAIN, 'head', seg=16, rings=12), ball(at((0, 0.04, -0.07)), (0.08, 0.085, 0.11), PORCELAIN, 'head', seg=14, rings=10), ball(at((0, 0.135, -0.02)), (0.016, 0.022, 0.05), PORCELAIN, 'head'), ball(at((0, 0.11, 0.055)), (0.085, 0.03, 0.02), PORCELAIN, 'head')]
holes = [ball(at((k * 0.05, 0.14, 0.018)), (0.031, 0.05, 0.02), PORCELAIN, 'head', rot=rot('Y', -k * 14)) for k in (1, -1)]
holes += [ball(at((0, 0.14, -0.105)), (0.024, 0.04, 0.012), PORCELAIN, 'head'), ball(at((-0.085, 0.1, 0.11)), (0.066, 0.09, 0.062), PORCELAIN, 'head', seg=6, rings=4)]  # góc trán trái đã vỡ mất
body.append(blob(face, PORCELAIN, 'head', voxel=0.0095, smooth=3, tris=1200, cut=holes))
skin = lambda x, z: 0.04 + 0.094 * math.sqrt(max(0.05, 1 - (x / 0.118) ** 2 - ((z - 0.01) / 0.2) ** 2))  # mặt trước của mặt nạ
for k in (1, -1):  # hốc mắt đen xếch xuống, chỉ còn một đốm lạnh
    body += [ball(at((k * 0.05, skin(0.05, 0.02) - 0.004, 0.02)), (0.034, 0.012, 0.021), CRACK, 'head', seg=10, rings=6, rot=rot('Y', -k * 20)), ball(at((k * 0.048, skin(0.05, 0.02) + 0.008, 0.017)), 0.0075, FLAME, 'head', seg=6, rings=4)]
body.append(ball(at((0, skin(0, -0.1) + 0.004, -0.1)), (0.026, 0.012, 0.013), CRACK, 'head', seg=8, rings=5))
line = lambda pts, r, mat: curve([at((x, skin(x, z), z)) for x, z in pts], [r, r, r * 0.4], mat, 'head', seg=4, n=len(pts) * 2)
for k in (1, -1):  # lệ băng chảy dài khỏi cằm
    body.append(line([(k * 0.05, -0.005), (k * 0.055, -0.045), (k * 0.05, -0.09), (k * 0.043, -0.135)], 0.0085, CORE))
    body.append(crystal(at((k * 0.043, 0.085, -0.13)), at((k * 0.045, 0.1, -0.22)), 0.011, 'head', CORE))
for pts in ([(-0.05, 0.085), (-0.015, 0.06), (0.012, 0.072), (0.04, 0.105)], [(-0.085, 0.04), (-0.09, 0.0), (-0.074, -0.045), (-0.08, -0.08)], [(-0.015, 0.06), (0.012, 0.025), (0.004, -0.02)], [(-0.074, -0.045), (-0.045, -0.07), (-0.05, -0.1)]):
    body.append(line(pts, 0.0036, CRACK))

# Khăn trùm: vành trắng ôm mặt, áo choàng sẫm phủ ngoài, chóp băng như vương miện gai.
wimple = hood(FROST, peak=0.1)
body += wimple + [cowl(FROST, spread=0.25, drop=1.35, tatter=0.03, nu=34)]


def veil(u, v):
    x = u * 2 - 1
    s = smooth(v * 1.15)
    w = 0.13 + 0.25 * s
    z = 1.93 - 1.42 * v + 0.03 * math.sin(x * 9) * v - 0.05 * x * x * (1 - v) * 2
    back = -0.02 - 0.2 * smooth(v * 3.2) - 0.22 * v + (0.16 - 0.05 * v) * x * x + 0.024 * math.sin(x * 12) * v
    return C((x * w, back, z + 0.05 * v * math.sin(u * 29)))


def veil_w(u, v, p):
    z = p.z
    if z > 1.62:
        return {'head': 1.0}
    if z > 1.4:
        k = smooth((z - 1.4) / 0.22)
        return {'head': k, 'chest': 1 - k}
    if z > 1.05:
        k = smooth((z - 1.05) / 0.35)
        return {'chest': k, 'veil0': 1 - k}
    k = smooth((z - 0.6) / 0.45)
    return {'veil0': k, 'veil1': 1 - k}


body.append(grid(18, 15, veil, FROST, veil_w))
for i in range(13):  # mép khăn đóng băng
    u = i / 12
    p = veil(u, 1.0)
    q = (-p.x, -p.y, p.z)
    body.append(crystal((q[0], q[1], q[2] + 0.06), (q[0] * 1.08, q[1] - 0.05, q[2] - rnd.uniform(0.14, 0.27)), rnd.uniform(0.022, 0.034), 'veil1'))
for i in range(9):
    a = math.radians(-76 + 19 * i)
    c = math.cos(a)
    body.append(crystal(at((math.sin(a) * 0.13, 0.07 * c, 0.17 * c + 0.03)), at((math.sin(a) * 0.25, 0.09 * c, 0.2 * c + (0.21 if i % 2 == 0 else 0.13) * (0.45 + 0.55 * c) + 0.03)), 0.021, 'head', CORE if i == 4 else ICE))

# ---------- hào quang: dựng thẳng đứng, động tác tự ngả ra sau ----------
HC = V((0, -0.2, 1.84))
on = lambda a, r, y=0.0: tuple(HC + V((math.sin(a) * r, y, math.cos(a) * r)))
circle = lambda r, t, mat, seg=6, n=40, flat=1.0: curve([on(i / 24 * 2 * math.pi, r) for i in range(25)], [t, t], mat, 'halo', seg=seg, n=n, flat=flat)
body += [circle(0.4, 0.024, ICE, seg=7), circle(0.355, 0.011, CORE, seg=5), circle(0.27, 0.009, SILVER, seg=4, n=36)]
for i in range(24):
    a = i / 24 * 2 * math.pi
    l = (0.68, 0.49, 0.57, 0.49)[i % 4]
    body.append(crystal(on(a, 0.39), on(a, l), 0.03 if i % 4 == 0 else 0.021, 'halo', CORE if i % 4 == 2 else ICE))
    if i % 2 == 0:
        body.append(curve([on(a, 0.27), on(a + 0.13, 0.32), on(a + 0.262, 0.36)], [0.007, 0.005], SILVER, 'halo', seg=4, n=3))
        body.append(curve([on(a, 0.27), on(a - 0.13, 0.32), on(a - 0.262, 0.36)], [0.007, 0.005], SILVER, 'halo', seg=4, n=3))
    if i % 4 == 0:
        body.append(ball(on(a, 0.4, 0.02), 0.032, FLAME, 'halo', seg=7, rings=5))


# ---------- tay ----------
def fingers(wrist, d, n, w, curl=0.0, spread=1.0, l=0.13):
    """Bàn tay gầy: d là hướng ngón, n là hướng lòng bàn tay."""
    c, d, n = V(wrist), V(d).normalized(), V(n).normalized()
    s = d.cross(n).normalized()
    P = lambda a, b, h: tuple(c + d * a + s * b + n * h)
    out = [ball(P(0.035, 0, 0), (0.026, 0.026, 0.036), FLESH, w, seg=8, rings=5)]
    for i in range(4):
        b, k = (i - 1.5) * 0.017, (0.88, 1, 0.97, 0.8)[i] * l
        out.append(curve([P(0.05, b, 0), P(0.05 + k * 0.5, b * spread * 1.5, curl * 0.35 * k), P(0.05 + k * (1 - curl * 0.55), b * spread * 1.8, curl * 0.95 * k)], [0.0105, 0.0095, 0.004], FLESH, w, seg=5, n=4))
    out.append(curve([P(0.02, -0.025, 0.005), P(0.055, -0.05, 0.025), P(0.09, -0.045, 0.045)], [0.011, 0.009, 0.004], FLESH, w, seg=5, n=3))
    return out


def sleeve(a, b, r0, r1, w, mat=HABIT, drop=0.12):
    """Tay áo loe, miệng rủ xuống và đóng băng."""
    a, b = V(a), V(b)
    d = (b - a).normalized()
    s = d.cross(V((0, 0, 1))).normalized()
    t = s.cross(d)

    def fn(u, v):
        q, r = u * 2 * math.pi, r0 + (r1 - r0) * v ** 1.6
        c, k = math.cos(q), math.sin(q)
        hang = drop * v ** 2 * max(0, -k)
        return C(tuple(a.lerp(b, v) + s * c * r + t * k * r - V((0, 0, hang)) - d * hang * 0.3))
    out = [grid(12, 6, fn, mat, w, closed=True)]
    for i in range(5):
        q = V(fn(0.75 + (i - 2) * 0.075, 1.0))
        p = V((-q.x, -q.y, q.z))
        out.append(crystal(tuple(p + V((0, 0, 0.03))), tuple(p - V((0, 0, rnd.uniform(0.07, 0.15)))), 0.013, w if isinstance(w, str) else 'fore_R'))
    return out


def candle(p, w):
    x, y, z = p
    return [curve([(x, y, z - 0.03), (x, y, z + 0.13)], [0.026, 0.021], ICE, w, seg=7, n=2), curve([(x, y, z + 0.125), (x + 0.006, y, z + 0.17), (x, y, z + 0.25)], [0.012, 0.024, 0.002], FLAME, w, seg=6, n=5),
            ball((x, y, z - 0.03), (0.045, 0.045, 0.012), SILVER, w, seg=9, rings=4), crystal((x + 0.02, y, z + 0.1), (x + 0.03, y, z - 0.05), 0.008, w)]


def side():
    out = []
    # Tay chính: tay áo dòng rộng.
    sh, el, wr = (0.19, -0.01, 1.47), (0.42, 0.0, 1.22), (0.52, 0.24, 1.06)
    w = seg_weights(arm, SEGS, ['chest', 'clav_R', 'arm_R', 'fore_R'], 6)
    out.append(curve([(0.14, -0.01, 1.46), sh, (0.32, 0, 1.34), el, (0.45, 0.08, 1.165)], [0.085, 0.082, 0.07, 0.068, 0.07], HABIT, w, seg=11, n=9))
    out += sleeve((0.43, 0.02, 1.21), (0.5, 0.19, 1.095), 0.068, 0.1, 'fore_R', drop=0.2)
    out.append(curve([el, wr], [0.034, 0.024], FLESH, 'fore_R', seg=7, n=3))
    # Vai áo: phiến băng chồng.
    for i in range(4):
        out.append(crystal((0.17 + i * 0.03, -0.03 + 0.03 * (i % 2), 1.49 - i * 0.02), (0.3 + i * 0.045, -0.1 + 0.05 * i, 1.66 - i * 0.07), 0.034, 'clav_R'))
    # Hai đôi cầm nến.
    for n in 'AB':
        a, b, c = SPARE[n]
        w2 = seg_weights(arm, SEGS, ['chest', f'up{n}_R', f'low{n}_R'], 7)
        out.append(curve([a, tuple((V(a) + V(b)) / 2 + V((0, -0.01, 0.015))), b], [0.05, 0.036, 0.03], FLESH, w2, seg=7, n=5))
        out.append(curve([b, tuple(V(b).lerp(V(c), 0.4) + V((0.012, -0.012, 0))), c], [0.031, 0.034, 0.02], FLESH, f'low{n}_R', seg=7, n=5))
        out += sleeve(a, tuple(V(a).lerp(V(b), 0.86)), 0.055, 0.078, w2, drop=0.1)
        d = (V(c) - V(b)).normalized()
        out += fingers(c, tuple(d + V((0.1, 0.5, 0))), (0, 0.3, 1), f'low{n}_R', curl=0.7, spread=1.5)
        out += candle(tuple(V(c) + V((0.012, 0.05, 0.1))), f'low{n}_R')
    # Đôi chắp tay.
    a, b, c = SPARE['C']
    w3 = seg_weights(arm, SEGS, ['chest', 'upC_R', 'lowC_R'], 7)
    out.append(curve([a, b], [0.05, 0.042], HABIT, w3, seg=8, n=4))
    out += sleeve(b, tuple(V(b).lerp(V(c), 0.72)), 0.043, 0.056, 'lowC_R', FROST, drop=0.08)
    out.append(curve([b, c], [0.028, 0.02], FLESH, 'lowC_R', seg=6, n=3))
    out += fingers((0.028, 0.365, 1.37), (-0.02, 0.12, 1), (-1, 0, 0), 'lowC_R', spread=1.0, l=0.2)
    return out


half = side()
body += half + [p.mirrored() for p in half]


def fist(k, w, mats=FLESH):
    """Tay nắm quanh trục thẳng đứng ngay tại xương vũ khí hoặc dây lư."""
    c, wrist = V((0.56 * k, 0.31, 1.02)), V((0.52 * k, 0.24, 1.06))
    out = [ball(tuple(c.lerp(wrist, 0.45)), (0.032, 0.036, 0.042), mats, w, seg=8, rings=6)]
    for i in range(4):
        z = 1.055 - i * 0.022
        out.append(curve([(c.x + math.sin(q) * 0.036 * k, c.y + math.cos(q) * 0.036, z) for q in (-2.3, -1.2, 0.0, 1.2, 2.2)], [0.0125, 0.0125, 0.011, 0.008], mats, w, seg=5, n=6))
    return out


body += fist(1, 'hand_R') + fist(-1, 'hand_L')

# ---------- gậy mục tử ----------
X, Y = 0.56, 0.31
st = lambda pts, r, mat, **k: curve([(X + p[0], Y + p[1], p[2]) for p in pts], r, mat, 'weapon', **k)
body.append(st([(0, 0, 0.1), (0, 0, 0.7), (0, 0, 1.3), (0, 0, 1.62)], [0.015, 0.02, 0.019, 0.024], SILVER, seg=7, n=8))
crook = [(0, 0, 1.6)] + [(0, 0.15 - math.cos(a) * r, 1.72 + math.sin(a) * r) for a, r in ((i * 0.52, 0.15 - 0.0105 * i) for i in range(12))]
body.append(st(crook, [0.026, 0.036, 0.034, 0.028, 0.018, 0.007], ICE, seg=7, n=26))
body.append(st([(0, 0.13, 1.72), (0, 0.135, 1.721)], [0.036, 0.036], FLAME, seg=8, n=1))
for i in range(9):  # gai băng dọc lưng móc, nhũ băng rủ dưới bụng móc
    a = 0.1 + i * 0.36
    y, z = 0.15 - math.cos(a) * 0.15, 1.72 + math.sin(a) * 0.15
    body.append(st([(0, y, z), (0, y - math.cos(a) * 0.07, z + math.sin(a) * 0.07), (0, y - math.cos(a) * 0.15, z + math.sin(a) * 0.12)], [0.017, 0.012, 0.002], ICE, seg=5, n=2))
for z in (0.92, 1.2, 1.56):
    body.append(ball((X, Y, z), (0.034, 0.034, 0.024), SILVER, 'weapon', seg=8, rings=5))
body.append(crystal((X, Y, 0.16), (X, Y, 0.0), 0.034, 'weapon'))
for i in range(6):
    a = i * 1.047
    body.append(crystal((X + math.sin(a) * 0.02, Y + math.cos(a) * 0.02, 1.52), (X + math.sin(a) * 0.09, Y + math.cos(a) * 0.09, 1.66), 0.014, 'weapon'))

# ---------- lư hương ----------
CX, CY, CZ = -0.56, 0.31, 0.6
for i in range(3):
    a = i * 2.094
    body.append(curve([(CX, CY, 1.0), (CX + math.sin(a) * 0.035, CY + math.cos(a) * 0.035, 0.85), (CX + math.sin(a) * 0.082, CY + math.cos(a) * 0.082, CZ + 0.05)], [0.006, 0.006], SILVER, 'censer', seg=4, n=6))
body += [ball((CX, CY, CZ), (0.07, 0.07, 0.075), FLAME, 'censer', seg=9, rings=7), ball((CX, CY, CZ - 0.055), (0.095, 0.095, 0.05), SILVER, 'censer', seg=12, rings=6), curve([(CX, CY, CZ + 0.06), (CX, CY, CZ + 0.1), (CX, CY, CZ + 0.2)], [0.085, 0.05, 0.004], SILVER, 'censer', seg=8, n=5), crystal((CX, CY, CZ - 0.08), (CX, CY, CZ - 0.24), 0.034, 'censer')]
for i in range(6):
    a = i * 1.047
    body.append(curve([(CX + math.sin(a) * 0.09, CY + math.cos(a) * 0.09, CZ - 0.05), (CX + math.sin(a) * 0.1, CY + math.cos(a) * 0.1, CZ + 0.01), (CX + math.sin(a) * 0.078, CY + math.cos(a) * 0.078, CZ + 0.07)], [0.012, 0.01], SILVER, 'censer', seg=4, n=3))
    body.append(crystal((CX + math.sin(a) * 0.08, CY + math.cos(a) * 0.08, CZ - 0.07), (CX + math.sin(a) * 0.12, CY + math.cos(a) * 0.12, CZ - 0.17), 0.014, 'censer'))


def outward(p):
    """Mảnh đơn có mặt quay vào trong thì lật lại kẻo AO nướng ra đen. Vải bọc quanh người thì so với trục thân."""
    c = sum(p.verts, V()) / len(p.verts)
    if p.mat in (FROST, HABIT) and len(p.verts) > 110:
        c.x = c.y = 0
    if sum((p.verts[f[0]] - c).dot((p.verts[f[i]] - c).cross(p.verts[f[i + 1]] - c)) for f in p.faces for i in range(1, len(f) - 1)) < 0:
        p.faces = [tuple(reversed(f)) for f in p.faces]
    return p


bpy.context.scene.render.fps = 20  # game tự chỉnh nhịp clip; ít khung thì nhẹ file
finish({'body': [outward(p) for p in body]}, abbess_clips.make_clips)
