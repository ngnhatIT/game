"""Kẻ Chết Đuối: thủy thủ trương nước, áo dầu vàng bạc màu hở bụng, nón đi biển vành rộng, râu rong, mỏ neo vác vai. Chạy: npm run models -- drowned

Xích là một ống liền, trọng số chạy dần từ bàn tay sang mỏ neo: neo bay tới đâu xích tự giãn tới đó.
"""
import functools
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(__file__))
import skeleton

shape = {'hips': ((0, 0, 0.88), (0, 0, 1.0)), 'spine': ((0, 0, 1.0), (0, 0.0, 1.22)), 'chest': ((0, 0.0, 1.22), (0, -0.04, 1.54)), 'neck': ((0, 0.03, 1.5), (0, 0.13, 1.58)), 'head': ((0, 0.13, 1.58), (0, 0.17, 1.84)),
         'weapon': ((0.788, 0.058, 0.875), (0.788, 0.058, 1.175))}
for s, k in (('R', 1), ('L', -1)):
    shape |= {f'clav_{s}': ((0.08 * k, -0.02, 1.46), (0.33 * k, -0.02, 1.47)), f'arm_{s}': ((0.33 * k, -0.02, 1.47), (0.54 * k, -0.03, 1.19)),
              f'fore_{s}': ((0.54 * k, -0.03, 1.19), (0.74 * k, 0.05, 0.92)), f'hand_{s}': ((0.74 * k, 0.05, 0.92), (0.82 * k, 0.065, 0.84)),
              f'thigh_{s}': ((0.17 * k, 0, 0.86), (0.21 * k, 0.05, 0.47)), f'shin_{s}': ((0.21 * k, 0.05, 0.47), (0.22 * k, -0.02, 0.12)), f'foot_{s}': ((0.22 * k, -0.02, 0.12), (0.25 * k, 0.17, 0.03))}
skeleton.reshape(shape)

import skelet_body
from skelet_body import *
from drowned_clips import make_clips
kit.O = C(shape['weapon'][0])
kit.sharpen = lambda o: lib.sharpen(o, 55)
rnd = random.Random(9)

FLESH = material('flesh', (0.27, 0.4, 0.36), (0.17, 0.29, 0.29), 0.38, bump='hammer', scale=22, strength=0.35, edge=(0.46, 0.56, 0.48), edge_amt=0.5, rough2=0.55)
OIL = material('oilskin', (0.36, 0.195, 0.032), (0.2, 0.1, 0.024), 0.42, bump='crack', scale=9, strength=0.5, edge=(0.5, 0.33, 0.12), edge_amt=0.6, rough2=0.62)
BOOT = material('boot', (0.055, 0.06, 0.065), (0.03, 0.034, 0.04), 0.4, bump='hammer', scale=30, strength=0.4, edge=(0.2, 0.22, 0.22), edge_amt=0.5)
WEED = material('weed', (0.05, 0.17, 0.075), (0.025, 0.085, 0.05), 0.35, bump='crack', scale=24, strength=0.5, edge=(0.16, 0.34, 0.12), edge_amt=0.7)
SHELL = material('shell', (0.6, 0.58, 0.5), (0.42, 0.39, 0.34), 0.8, bump='crack', scale=30, strength=0.6, edge=(0.8, 0.78, 0.7), edge_amt=0.5)
ANCHOR = material('anchor', (0.2, 0.085, 0.045), (0.085, 0.07, 0.068), 0.7, 0.45, bump='hammer', scale=26, strength=0.6, edge=(0.5, 0.34, 0.24), edge_amt=0.7)
EYE = material('drown_eye', (0.4, 0.85, 0.75), (0.4, 0.85, 0.75), 0.4, strength=0.0, glow=0.95)
skelet_body.IVORY = kit.BONE = FLESH

# ---------- thân trương nước ----------
W_TOP = seg_weights(arm, SEGS, ['hips', 'spine', 'chest'], 5)
trunk_ = blob([ball((0, 0.1, 1.08), (0.31, 0.3, 0.27), FLESH, 'spine'), ball((0, 0.01, 1.36), (0.33, 0.22, 0.22), FLESH, 'chest'), ball((0, 0, 0.9), (0.27, 0.22, 0.17), FLESH, 'hips'),
               ball((0.14, 0.17, 1.38), (0.14, 0.1, 0.1), FLESH, 'chest'), ball((-0.14, 0.17, 1.38), (0.14, 0.1, 0.1), FLESH, 'chest'), curve([(0, -0.02, 1.48), (0, 0.13, 1.64)], [0.13, 0.11], FLESH, 'neck')],
              FLESH, W_TOP, voxel=0.026, smooth=5, tris=620)
body = [trunk_]
W_FORE = seg_weights(arm, SEGS, ['arm_R', 'fore_R', 'hand_R'], 6)
body += both([blob([curve([(0.52, -0.03, 1.22), (0.63, 0.01, 1.07), (0.74, 0.05, 0.92)], [0.085, 0.108, 0.075], FLESH, 'fore_R'), ball((0.775, 0.058, 0.88), (0.085, 0.09, 0.085), FLESH, 'hand_R')], FLESH, W_FORE, voxel=0.018, smooth=4, tris=300)])
# Ngón tay phù quặp quanh cán.
g_ = V((0.795, 0.058, 0.86))
body += both([solid(curve([g_ + V((0.03, (i - 1.5) * 0.045, 0.02)), g_ + V((0.045, (i - 1.5) * 0.047, -0.05)), g_ + V((-0.02, (i - 1.5) * 0.045, -0.075))], [0.03, 0.028, 0.02], FLESH, 'hand_R', seg=5, n=2)) for i in range(4)])

# ---------- đầu: sọ sưng dưới nón, râu rong ----------
face = skull((0, 0.17, 1.69), 0.165, 'head', eyes=EYE, tris=380)
body += [face[0]] + [solid(p) for p in face[1:]]
body += both([solid(ball((0.036, 0.275, 1.695), (0.03, 0.02, 0.028), EYE, 'head', seg=6, rings=4))])
for i in range(9):
    a = -1.25 + i * 0.31
    x, f, l = math.sin(a) * 0.12, 0.17 + math.cos(a) * 0.1, 0.3 + 0.1 * (i % 3) + 0.08 * math.cos(a)
    body.append(solid(curve([(x, f, 1.6), (x * 1.25, f + 0.06, 1.6 - l * 0.4), (x * 1.1 + 0.03 * (-1) ** i, f + 0.05, 1.6 - l)], [0.032, 0.03, 0.004], WEED, lambda u, v, p: {'head': 1 - 0.6 * v, 'chest': 0.6 * v + 1e-4}, seg=5, n=4, flat=0.6)))


def hat(u, v):
    """Nón dầu: chóp tròn, vành loe, sau gáy dài gấp đôi."""
    a = u * 2 * math.pi
    r, z = [(0.0, 1.985), (0.1, 1.965), (0.165, 1.89), (0.185, 1.795), (0.28, 1.755), (0.35, 1.715)][round(v * 5)]
    back = max(0, -math.cos(a)) * max(0, v - 0.6) / 0.4
    return C((math.sin(a) * r * (1 - 0.1 * back), 0.13 + math.cos(a) * r - 0.2 * back, z - 0.16 * back + 0.03 * math.cos(2 * a) * v * v + 0.012 * math.sin(a * 7) * v ** 3 + 0.05 * (0.13 + math.cos(a) * r) * v))


armor = [solid(grid(18, 5, hat, OIL, 'head', closed=True)), solid(ring(0.188, 0.188, 1.8, 0.016, BOOT, 'head', seg=4, n=14, wob=0)).moved(Matrix.Translation(C((0, 0.13, 0))))]


# ---------- áo dầu: hở bụng, gấu rách, cổ dựng ----------
def coat_w(u, v, p):
    if p.z > 0.95:
        return W_TOP(p)
    k, side = min(1, (0.95 - p.z) * 2.2) * 0.62, 0.5 - 0.5 * max(-1, min(1, p.x / 0.16))
    return {'hips': 1 - k, 'thigh_R': k * side + 1e-4, 'thigh_L': k * (1 - side) + 1e-4}


COAT_P = [(1.58, 0.17, 0.16, 0.0, 0.75), (1.51, 0.35, 0.22, -0.02, 0.5), (1.34, 0.375, 0.275, -0.01, 0.5), (1.12, 0.36, 0.335, 0.03, 0.72), (0.94, 0.355, 0.32, 0.02, 0.62), (0.7, 0.39, 0.33, 0.0, 0.45), (0.44, 0.43, 0.37, -0.02, 0.4)]


def oilskin(u, v):
    z, rx, ry, f, gap = COAT_P[round(v * 6)]
    a = gap + u * (2 * math.pi - 2 * gap)
    fold = 1 + 0.045 * math.sin(a * 6 + 1) * v
    rag = (0.1 * (round(u * 22) % 2) + 0.07 * (round(u * 22) % 5 == 0)) * (v == 1)
    return C((math.sin(a) * rx * fold, math.cos(a) * ry * fold + f, z + rag))


armor += [grid(22, 6, oilskin, OIL, coat_w)]
# Mép áo dày lên thành viền để thấy rõ chỗ hở.
for e in (0.0, 1.0):
    armor.append(solid(tube([V(oilskin(e, j / 6)) for j in range(6)], [0.022, 0.022], OIL, 'spine', seg=4, n=8)))
    q = armor[-1]
    q.weights = [coat_w(0, 0, p) for p in q.verts]
sleeve = [(0.24, -0.02, 1.49), (0.4, -0.025, 1.39), (0.53, -0.03, 1.22), (0.6, 0.0, 1.12)]
armor += both([solid(curve(sleeve, [0.14, 0.15, 0.125, 0.15], OIL, lambda u, v, p: {'clav_R': 1.0} if v < 0.2 else {'arm_R': 1.0} if p.z > 1.24 else {'arm_R': 0.4, 'fore_R': 0.6} if p.z > 1.17 else {'fore_R': 1.0}, seg=9, n=5))])

# ---------- chân, ủng cao su ----------
armor += both([solid(curve([(0.18, 0.02, 0.72), (0.21, 0.045, 0.47), (0.22, 0.0, 0.28), (0.22, -0.02, 0.09)], [0.125, 0.115, 0.12, 0.1], BOOT, lambda u, v, p: {'thigh_R': 1.0} if p.z > 0.48 else {'shin_R': 1.0}, seg=8, n=4)),
               solid(ring(0.135, 0.135, 0.4, 0.026, BOOT, 'shin_R', seg=5, n=10)).moved(Matrix.Translation(C((0.215, 0.02, 0)))), solid(bevel_box(C((0.24, 0.075, 0.06)), (0.18, 0.36, 0.13), BOOT, 'foot_R', b=0.3))])


# ---------- xích quấn thân, rong, hà bám ----------
def links(path, r, mat, w, n):
    """Xích giả: ống phồng xẹp theo từng mắt, mắt nọ xoay vuông góc mắt kia."""
    pts = lib.bezier([C(p) for p in path], n)
    out = []
    for i in range(n):
        a, b = pts[i], pts[i + 1]
        d = (b - a).normalized()
        out.append(solid(tube([a - d * r * 0.5, a.lerp(b, 0.5), b + d * r * 0.5], [r * 0.75, r * 1.25, r * 0.75], mat, w if isinstance(w, str) else w(a.lerp(b, 0.5)), seg=5, n=2, flat=0.42, up=(0, 0, 1) if i % 2 else (1, 0, 0.3))))
    return out


armor += links([(0.3, -0.06, 1.56), (0.18, 0.2, 1.42), (0.0, 0.39, 1.22), (-0.24, 0.32, 1.0), (-0.38, 0.0, 0.94), (-0.2, -0.32, 1.1), (0.12, -0.3, 1.4), (0.28, -0.12, 1.55)], 0.04, ANCHOR, W_TOP, 24)
hang = lambda x, f, z, l, w, sway=0.05: solid(curve([(x, f, z), (x + sway, f * 1.12, z - l * 0.5), (x - sway * 0.4, f * 1.1, z - l)], [0.035, 0.05, 0.004], WEED, w, seg=4, n=4, flat=0.25))
armor += [hang(x, f, z, l, w, s) for x, f, z, l, w, s in ((-0.3, 0.13, 1.56, 0.5, 'chest', 0.04), (-0.4, 0.02, 1.52, 0.62, 'clav_L', -0.05), (-0.36, -0.14, 1.55, 0.7, 'chest', -0.04), (-0.18, -0.24, 1.58, 0.8, 'chest', 0.05), (0.05, -0.27, 1.56, 0.62, 'chest', -0.05), (0.42, -0.1, 1.5, 0.45, 'clav_R', 0.04), (-0.1, -0.2, 1.72, 0.55, 'head', 0.03), (0.12, -0.16, 1.73, 0.4, 'head', -0.03), (-0.56, -0.02, 1.26, 0.42, 'arm_L', -0.03))]
armor += [solid(ball((-0.31, -0.02, 1.56), (0.17, 0.17, 0.07), WEED, 'clav_L', seg=8, rings=4))]


def barnacle(p, d, r, w):
    a, n = V(p), V(d).normalized()
    return solid(curve([a - n * r * 0.4, a + n * r * 1.1], [r, r * 0.52], SHELL, w, seg=6, n=1))


for x, f, z, dx, df, dz, r, w in ((-0.36, 0.06, 1.62, -0.4, 0.3, 1, 0.055, 'clav_L'), (-0.42, -0.03, 1.6, -0.6, 0, 1, 0.045, 'clav_L'), (-0.3, -0.1, 1.63, -0.2, -0.4, 1, 0.05, 'clav_L'), (-0.27, 0.03, 1.64, 0, 0.2, 1, 0.038, 'clav_L'),
                                  (-0.2, -0.3, 1.36, -0.4, -1, 0.3, 0.06, 'chest'), (-0.1, -0.31, 1.28, 0, -1, 0.1, 0.045, 'chest'), (-0.27, -0.26, 1.26, -0.6, -1, 0, 0.045, 'chest'), (0.12, 0.17, 1.95, 0.4, 0.2, 1, 0.045, 'head'), (0.07, 0.07, 1.99, 0.1, 0, 1, 0.035, 'head'),
                                  (0.24, 0.26, 1.16, 0.5, 1, 0.1, 0.04, 'spine'), (0.18, 0.31, 1.06, 0.4, 1, 0, 0.032, 'spine'), (0.58, 0.02, 1.2, 0.5, 0.6, 0.5, 0.04, 'fore_R')):
    armor.append(barnacle((x, f, z), (dx, df, dz), r, w))

# ---------- mỏ neo: thân dài, hai càng cong ngược, thanh ngang gỗ ----------
weapon = [solid(shaft([(0, 0, -0.3), (0, 0, 0.4), (0, 0, 1.02)], [0.042, 0.046, 0.066], ANCHOR, seg=7, n=3)),
          solid(tube([wp((math.sin(a) * 0.085, 0, -0.36 + math.cos(a) * 0.085)) for a in [i / 10 * 6.283 for i in range(11)]], [0.022, 0.022], ANCHOR, 'weapon', seg=5, n=10)),
          solid(shaft([(0, -0.34, -0.16), (0, 0, -0.17), (0, 0.34, -0.16)], [0.034, 0.05, 0.034], WOOD, seg=6, n=4))]
for k in (1, -1):
    weapon.append(solid(shaft([(0, 0, 1.03), (0.2 * k, 0, 1.0), (0.38 * k, 0, 0.83), (0.45 * k, 0, 0.62)], [0.07, 0.066, 0.05, 0.02], ANCHOR, seg=7, n=7)))
    palm = [(0.47 * k, 0, 0.52), (0.43 * k, 0.13, 0.76), (0.39 * k, 0.09, 0.86), (0.39 * k, -0.09, 0.86), (0.43 * k, -0.13, 0.76)]
    back = [(x - 0.045 * k, f * 0.8, z - 0.02) for x, f, z in palm]
    weapon.append(solid(Part([wp(p) for p in palm + back], [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5)] + [(i, (i + 1) % 5, 5 + (i + 1) % 5, 5 + i) for i in range(5)], ANCHOR, 'weapon')))
weapon += [solid(curve([V(shape['weapon'][0]) + V(a), V(shape['weapon'][0]) + V(b), V(shape['weapon'][0]) + V(c)], [0.03, 0.045, 0.004], WEED, 'weapon', seg=4, n=3, flat=0.3)) for a, b, c in (((0.03, 0.04, 0.98), (0.09, 0.08, 0.76), (0.06, 0.07, 0.52)), ((-0.25, 0.04, 0.97), (-0.27, 0.08, 0.76), (-0.22, 0.07, 0.58)))]
# Xích: đầu trong nắm tay, đầu kia ở vòng neo. Trọng số chạy theo chiều dài nên neo bay là xích căng.
hand, eye_ = V(shape['weapon'][0]) + V((0, 0, -0.04)), V(shape['weapon'][0]) + V((0, 0, -0.44))
LINKS = 26
for i in range(LINKS):
    k0, k1 = i / LINKS, (i + 1) / LINKS
    a, b = C(hand.lerp(eye_, k0)), C(hand.lerp(eye_, k1))
    r = 0.034
    flat = i % 2
    vs, ws = [], []
    for c, k, q in ((a, k0, 0.55), (a.lerp(b, 0.5), (k0 + k1) / 2, 1.0), (b, k1, 0.55)):
        for x, y in ((-1, 0), (0, -1), (1, 0), (0, 1)):
            vs.append(c + V((x * r * q * (0.35 if flat else 1), y * r * q * (1 if flat else 0.35), 0)))
            ws.append({'weapon': k + 1e-4, 'hand_R': 1 - k + 1e-4})
    fs = [(3, 2, 1, 0), (8, 9, 10, 11)] + [(j * 4 + n, j * 4 + (n + 1) % 4, j * 4 + 4 + (n + 1) % 4, j * 4 + 4 + n) for j in range(2) for n in range(4)]
    weapon.append(solid(Part(vs, fs, ANCHOR, ws)))

finish({'body': body, 'armor0': armor, 'weapon0': weapon}, make_clips)
