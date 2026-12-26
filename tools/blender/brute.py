"""Đồ Tể: khối thịt khâu vá khoác tạp dề da, mặt nạ sắt, móc treo cắm trên lưng, dao phay to bằng nửa người. Chạy: npm run models -- brute"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
import skeleton

shape = {'hips': ((0, 0, 0.88), (0, 0, 1.0)), 'spine': ((0, 0, 1.0), (0, 0.01, 1.22)), 'chest': ((0, 0.01, 1.22), (0, -0.02, 1.54)), 'neck': ((0, 0.04, 1.52), (0, 0.13, 1.6)), 'head': ((0, 0.13, 1.6), (0, 0.17, 1.86)),
         'weapon': ((0.788, 0.058, 0.875), (0.788, 0.058, 1.175))}
for s, k in (('R', 1), ('L', -1)):
    shape |= {f'clav_{s}': ((0.08 * k, -0.02, 1.46), (0.32 * k, -0.02, 1.46)), f'arm_{s}': ((0.32 * k, -0.02, 1.46), (0.53 * k, -0.03, 1.18)),
              f'fore_{s}': ((0.53 * k, -0.03, 1.18), (0.74 * k, 0.05, 0.92)), f'hand_{s}': ((0.74 * k, 0.05, 0.92), (0.82 * k, 0.065, 0.84)),
              f'thigh_{s}': ((0.17 * k, 0, 0.86), (0.21 * k, 0.05, 0.47)), f'shin_{s}': ((0.21 * k, 0.05, 0.47), (0.22 * k, -0.02, 0.12)), f'foot_{s}': ((0.22 * k, -0.02, 0.12), (0.25 * k, 0.17, 0.03))}
skeleton.reshape(shape)

import skelet_body
from skelet_body import *
from brute_clips import make_clips
kit.O = C(shape['weapon'][0])
kit.sharpen = lambda o: lib.sharpen(o, 50)

FAT = material('fat', (0.3, 0.215, 0.18), (0.17, 0.13, 0.135), 0.6, bump='crack', scale=11, strength=0.4, edge=(0.46, 0.34, 0.28), edge_amt=0.5, rough2=0.42)
GORE = material('gore', (0.2, 0.016, 0.014), (0.07, 0.008, 0.01), 0.35, bump='crack', scale=24, strength=0.6)
APRON = material('apron', (0.13, 0.07, 0.042), (0.12, 0.018, 0.014), 0.55, bump='hammer', scale=30, strength=0.4, edge=(0.34, 0.2, 0.12), edge_amt=0.7)
DULL = material('dull_iron', (0.15, 0.145, 0.15), (0.13, 0.065, 0.04), 0.5, 0.85, bump='hammer', scale=34, strength=0.4, edge=(0.5, 0.47, 0.44), edge_amt=0.8)
BLADE = material('cleaver', (0.3, 0.29, 0.29), (0.2, 0.06, 0.045), 0.4, 0.85, bump='crack', scale=14, strength=0.35, edge=(0.7, 0.66, 0.62), edge_amt=0.7)
HOT = material('hot', (0.5, 0.28, 0.06), (0.5, 0.28, 0.06), 0.5, strength=0.0, glow=0.9)
HOT_S = material('hot_soft', (0.3, 0.12, 0.05), (0.2, 0.06, 0.03), 0.5, strength=0.2, glow=0.4)
SACK = material('sack', (0.075, 0.06, 0.05), (0.04, 0.032, 0.03), 0.95, bump='weave', scale=40, strength=0.6, edge=(0.2, 0.16, 0.12), edge_amt=0.6)
THREAD = material('thread', (0.03, 0.022, 0.02), (0.02, 0.016, 0.014), 0.9, strength=0.2)

# ---------- thân thịt ----------
W_BODY = seg_weights(arm, SEGS, [n for n in shape if n not in ('weapon', 'head', 'hand_R', 'hand_L')], 5)
flesh = [ball((0, 0.13, 1.1), (0.31, 0.29, 0.25), FAT, 'hips'), ball((0, 0.02, 0.96), (0.27, 0.22, 0.16), FAT, 'hips'), ball((0, 0.0, 1.34), (0.33, 0.215, 0.23), FAT, 'hips'), ball((0, -0.1, 1.44), (0.27, 0.16, 0.18), FAT, 'hips'), ball((0, 0.06, 1.55), (0.15, 0.13, 0.11), FAT, 'hips')]
flesh += both([ball((0.15, 0.15, 1.36), (0.14, 0.1, 0.11), FAT, 'hips'), ball((0.32, -0.02, 1.47), (0.15, 0.15, 0.14), FAT, 'hips'),
               curve([(0.3, -0.02, 1.47), (0.43, -0.03, 1.32), (0.53, -0.03, 1.18)], [0.13, 0.128, 0.09], FAT, 'hips', seg=12), curve([(0.53, -0.03, 1.19), (0.63, 0.01, 1.06), (0.74, 0.05, 0.92)], [0.092, 0.108, 0.062], FAT, 'hips', seg=12),
               curve([(0.15, 0.01, 0.92), (0.19, 0.03, 0.7), (0.21, 0.05, 0.48)], [0.16, 0.138, 0.088], FAT, 'hips', seg=12), curve([(0.21, 0.045, 0.48), (0.215, -0.005, 0.3), (0.22, -0.02, 0.1)], [0.088, 0.096, 0.066], FAT, 'hips', seg=12),
               ball((0.23, 0.05, 0.055), (0.085, 0.15, 0.055), FAT, 'hips'), ball((0.245, 0.15, 0.045), (0.08, 0.075, 0.042), FAT, 'hips')])
skin = blob(flesh, FAT, W_BODY, voxel=0.021, smooth=4, tris=3000)


def cut_out(part, c, r, mat):
    """Mảng da rách để lộ thịt."""
    c = C(c)
    hit = [sum(((sum((part.verts[i] for i in f), V()) / len(f) - c)[k] / r[k]) ** 2 for k in range(3)) < 1 for f in part.faces]
    return [Part(part.verts, [f for f, h in zip(part.faces, hit) if h is w], m, part.weights) for w, m in ((False, part.mat), (True, mat))]


body = cut_out(skin, (-0.24, 0.05, 1.42), (0.13, 0.2, 0.13), GORE)
low = [0.3 < sum(body[0].verts[i].z for i in f) / len(f) < 0.93 for f in body[0].faces]  # quần vải thô xắn dưới gối
body = [Part(body[0].verts, [f for f, h in zip(body[0].faces, low) if h is w], m, body[0].weights) for w, m in ((False, FAT), (True, SACK))] + body[1:]

# Đường khâu: chỉ to vắt ngang sẹo trên bụng, vai và lưng.
from mathutils.bvhtree import BVHTree
tree = BVHTree.FromPolygons(skin.verts, skin.faces)


def on_skin(p, lift=0.0):
    loc, n, *_ = tree.find_nearest(C(p))
    out = (loc - C((p[0] * 0.3, 0.0, p[2]))).normalized()
    n = n if n.dot(out) > 0 else -n
    return loc + n * lift


def stitch(pts, n):
    path = lib.bezier([V(p) for p in pts], n * 2)
    out = [solid(tube([on_skin(p, 0.003) for p in path], [0.012, 0.012], GORE, lambda u, v, p: W_BODY(p), seg=4, n=n))]
    for i in range(1, n * 2, 2):
        d = (path[i + 1] - path[i - 1]).normalized()
        s = V((d.z, 0, -d.x)) if abs(d.y) < 0.8 else V((0, 0, 1))
        a, b = path[i] + s * 0.05, path[i] - s * 0.05
        out.append(solid(tube([on_skin(a, -0.004), on_skin(path[i], 0.018), on_skin(b, -0.004)], [0.0085, 0.0085], THREAD, lambda u, v, p: W_BODY(p), seg=4, n=2)))
    return out


body += stitch([(0.33, 0.12, 1.3), (0.2, 0.25, 1.4), (0.05, 0.25, 1.42)], 5) + stitch([(-0.1, -0.26, 1.5), (0.02, -0.24, 1.3), (0.12, -0.2, 1.1)], 6)
body += stitch([(0.45, 0.08, 1.4), (0.42, -0.02, 1.46), (0.4, -0.13, 1.4)], 4)

# ---------- nắm tay ----------
W0, Y = SEGS['hand_R'][0], (SEGS['hand_R'][1] - SEGS['hand_R'][0]).normalized()
FWD = C((0, 1, 0))
BACK = Y.cross(FWD).normalized()
BACK = BACK if BACK.z > 0 else -BACK
g = W0 + Y * 0.06
hand = [solid(ellipsoid(W0 + Y * 0.035 + BACK * 0.02, (0.06, 0.075, 0.07), FAT, 'hand_R', seg=9, rings=6))]
hand += [solid(tube([g + FWD * (i - 1.5) * 0.042 + (Y * math.cos(a) + BACK * math.sin(a)) * 0.055 for a in (2.2, 0.75, -0.75, -2.2)], [0.027, 0.028, 0.021], FAT, 'hand_R', seg=6, n=4)) for i in range(4)]
hand += [solid(tube([W0 + Y * 0.02 + FWD * 0.06, g + FWD * 0.09 - BACK * 0.03, g + FWD * 0.04 - BACK * 0.065], [0.028, 0.026, 0.019], FAT, 'hand_R', seg=6, n=3))]
body += both(hand)

# ---------- đầu lọt thỏm giữa hai vai, mặt nạ sắt khoan lỗ ----------
H = lambda r, f, u: (r * (1.12 - u * 0.5), 0.175 + f, 1.68 + u * 0.92)
body += [blob([ball(H(0, 0, 0.02), (0.115, 0.125, 0.13), FAT, 'head'), ball(H(0, -0.03, -0.09), (0.12, 0.11, 0.08), FAT, 'head')], FAT, 'head', voxel=0.014, smooth=3, tris=320)]


def mask(u, v):
    a = (u - 0.5) * 3.5
    z = 0.12 - v * 0.27
    k = 1 + 0.12 * math.sin(v * math.pi)
    return C(H(math.sin(a) * 0.125 * k, math.cos(a) * 0.135 * k + 0.012 + 0.03 * max(0, v - 0.5), z - 0.045 * abs(a) * (v > 0.8)))


armor = [solid(grid(12, 5, mask, DULL, 'head'))]
armor += both([solid(ball(H(0.05, 0.146, 0.035), (0.024, 0.016, 0.017), HOT, 'head', seg=6, rings=4))])
armor += [solid(ball(H(x, 0.158 - abs(x) * 0.3, -0.05 - y * 0.035), (0.0095, 0.008, 0.0095), THREAD, 'head', seg=5, rings=3)) for y in range(3) for x in (-0.045, 0, 0.045)]
armor += [solid(curve([H(math.sin(a) * 0.13, math.cos(a) * 0.142, 0.095) for a in [i / 10 * 2 * math.pi for i in range(11)]], [0.017, 0.017], LEATHER, 'head', seg=5, n=10, flat=0.6))]
armor += [solid(curve([H(0, 0.15, 0.1), H(0, 0.05, 0.17), H(0, -0.1, 0.13), H(0, -0.15, 0.03)], [0.02, 0.02], LEATHER, 'head', seg=5, n=6, flat=0.6))]

# ---------- tạp dề ----------
W_AP = seg_weights(arm, SEGS, ['chest', 'spine', 'hips'], 5)


def apron(u, v):
    a = (u - 0.5) * (1.5 + 0.9 * min(1, v * 1.8))
    z = 1.4 - v * (0.98 - 0.09 * math.sin(u * 11 + 2) - 0.07 * (round(u * 12) % 2) * (v > 0.95))
    r = [0.2, 0.25, 0.33, 0.35, 0.33, 0.31, 0.29, 0.29, 0.3][round(v * 8)]
    y = [0.22, 0.31, 0.415, 0.44, 0.4, 0.34, 0.3, 0.29, 0.3][round(v * 8)]
    p = C((math.sin(a) * r, math.cos(a) * y + 0.018 * math.sin(a * 6) * v, z))
    loc, *_ = tree.find_nearest(p)
    out = (loc - C((0, 0, z))).normalized()
    return loc + out * 0.02 if (p - loc).dot(out) < 0.02 and z > 0.75 else p  # ôm ngoài bụng, không chìm vào thịt


def apron_w(u, v, p):
    if p.z > 0.92:
        return W_AP(p)
    k, side = min(1, (0.92 - p.z) * 3) * 0.8, 0.5 - 0.5 * max(-1, min(1, p.x / 0.14))
    return {'hips': 1 - k, 'thigh_R': k * side + 1e-4, 'thigh_L': k * (1 - side) + 1e-4}


armor += [grid(12, 8, apron, APRON, apron_w)]
armor += both([solid(tube([on_skin(p, 0.012) for p in ((0.12, 0.2, 1.42), (0.15, 0.08, 1.58), (0.14, -0.14, 1.56), (0.02, -0.25, 1.3))], [0.024, 0.024], LEATHER, lambda u, v, p: W_BODY(p), seg=5, n=9, flat=0.5))])
armor += [solid(tube([on_skin((math.sin(a) * 0.33, math.cos(a) * 0.4, 1.0), 0.022) for a in [i / 18 * 2 * math.pi for i in range(19)]], [0.036, 0.036], LEATHER, lambda u, v, p: W_BODY(p), seg=5, n=18, flat=0.6))]
armor += [strip(180, 100, 0.99, 0.5, lambda u, v, p: apron_w(u, v, p), 0.27, 0.22, 0.05, nu=6, nv=4, mat=APRON, rag=0.1)]
# Sọ và khúc xương lủng lẳng ở thắt lưng.
skelet_body.kit.BONE = IVORY
armor += [solid(p) for p in skull((0.3, 0.2, 0.86), 0.1, 'hips', eyes=THREAD, tris=200, yaw=40)[:1]]

# ---------- móc treo thịt cắm lưng: đọc được ngay từ trên cao ----------
for x, f, z, w, s in ((0.2, -0.17, 1.5, 'chest', 1.1), (-0.05, -0.24, 1.47, 'chest', 1.25), (-0.26, -0.13, 1.5, 'chest', 0.95)):
    base = V((x, f, z - 0.04))
    pts = [base, base + V((x * 0.15, -0.09, 0.15)) * s, base + V((x * 0.35, -0.12, 0.34)) * s, base + V((x * 0.5, 0.0, 0.45)) * s, base + V((x * 0.55, 0.12, 0.38)) * s, base + V((x * 0.5, 0.14, 0.27)) * s]
    armor += [solid(curve(pts, [0.028, 0.027, 0.025, 0.023, 0.018, 0.002], DULL, w, seg=6, n=10)), solid(ball(tuple(base), (0.05, 0.05, 0.04), GORE, w, seg=7, rings=4))]
# Vai trái bọc sắt đóng đinh, cổ tay phải xích quấn.
def pauldron(k):
    def fn(u, v):
        a, b = u * 2 * math.pi, 1.75 * v
        return C((-0.345 - k * 0.045, -0.02, 1.475 - k * 0.055)) + rot('Y', 24 + k * 16) @ V((0.185 * math.sin(b) * math.cos(a), 0.185 * math.sin(b) * math.sin(a), 0.165 * math.cos(b)))
    return solid(grid(12, 4, fn, DULL, 'clav_L' if k == 0 else 'arm_L', closed=True))


armor += [pauldron(0), pauldron(1)]
armor += [solid(spike((-0.36 - i * 0.055, -0.02 + (i - 1) * 0.08, 1.62 - i * 0.03), (-0.43 - i * 0.09, -0.03 + (i - 1) * 0.13, 1.79 - i * 0.06), 0.03, DULL, 'clav_L', seg=5, n=2)) for i in range(3)]
a, b = V(shape['fore_R'][0]), V(shape['fore_R'][1])
for i in range(4):
    c = a.lerp(b, 0.42 + i * 0.13)
    d = (b - a).normalized()
    s = d.cross(V((0, 1, 0))).normalized()
    q = d.cross(s)
    r = 0.116 - i * 0.011
    armor += [solid(curve([c + (s * math.cos(t) + q * math.sin(t)) * r + d * 0.02 * math.sin(t + i) for t in [x / 9 * 2 * math.pi for x in range(10)]], [0.021, 0.015] * 4 + [0.021], DULL, 'fore_R', seg=4, n=9))]

armor += both([solid(curve([(0.214 + math.sin(t) * 0.098, 0.0 + math.cos(t) * 0.1, 0.27 + i * 0.045 + 0.012 * math.sin(t + i * 2)) for t in [x / 8 * 2 * math.pi for x in range(9)]], [0.024, 0.024], WRAP, 'shin_R', seg=4, n=8)) for i in range(-2, 2)])

# ---------- dao phay ----------
#          trước  cao   nửa bề dày
OUT_LINE = [(-0.05, 0.17, 0.022), (-0.075, 0.6, 0.026), (-0.06, 1.03, 0.024), (0.1, 1.13, 0.02), (0.38, 1.06, 0.007), (0.41, 0.9, 0.004), (0.355, 0.85, 0.008), (0.41, 0.77, 0.004), (0.415, 0.55, 0.004), (0.365, 0.5, 0.008), (0.41, 0.43, 0.004), (0.38, 0.26, 0.005), (0.3, 0.17, 0.015)]
n = len(OUT_LINE)
vs = [wp((x * t, f, u)) for x in (1, -1) for f, u, t in OUT_LINE]
weapon = [solid(Part(vs, [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(k, k + n, (k + 1) % n + n, (k + 1) % n) for k in range(n)], BLADE, 'weapon'))]
for x in (1, -1):  # mép nung đỏ hai mặt, sáng rực lúc lấy đà
    rim = [(0.375, 1.0), (0.375, 0.9), (0.325, 0.85), (0.375, 0.76), (0.38, 0.56), (0.335, 0.5), (0.375, 0.42), (0.35, 0.3)]
    weapon += [solid(tube([wp((x * 0.0115, f, u)) for f, u in rim], [0.013, 0.013], HOT_S, 'weapon', seg=4, n=14, flat=1.0))]
    weapon += [solid(shaft([(x * 0.022, 0.03, 0.25), (x * 0.026, 0.02, 0.6), (x * 0.024, 0.04, 0.98)], [0.02, 0.016, 0.014], DULL, seg=5, n=3))]
weapon += [solid(shaft([(0, 0, -0.42), (0, 0.01, -0.15), (0, 0, 0.2)], [0.028, 0.034, 0.038], WOOD, seg=7, n=4)), solid(shaft([(0, 0, 0.13), (0, 0, 0.21)], [0.052, 0.052], DULL, seg=7, n=1)), solid(shaft([(0, 0, -0.47), (0, 0, -0.42), (0, 0, -0.37)], [0.03, 0.052, 0.03], DULL, seg=7, n=2))]
weapon += [solid(shaft([(0, 0, z), (0, 0, z + 0.045)], [0.043, 0.043], LEATHER, seg=6, n=1)) for z in (-0.3, -0.12, 0.05)]

finish({'body': body, 'armor0': armor, 'weapon0': weapon}, make_clips)
