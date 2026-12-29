"""Thuyền Trưởng Ysmay Vorr: áo khoác biển nặng nước, mũ tam giác, kiếm cong, đèn hiệu bên tay trái. Chạy: npm run models -- captain"""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(__file__))
import skeleton

# Đèn treo dưới nắm tay trái, có xương riêng để luôn rủ xuống và đung đưa trễ hơn tay.
GRIP = (-0.625, 0.015, 1.045)
skeleton.JOINTS['lantern'] = ('hand_L', GRIP, (GRIP[0], GRIP[1], GRIP[2] - 0.3))
skeleton.JOINTS['plume'] = ('head', (-0.1, -0.02, 1.93), (-0.2, -0.3, 1.95))
for n in ('lantern', 'plume'):
    skeleton.SEGS[n] = tuple(skeleton.C(p) for p in skeleton.JOINTS[n][1:])
import kit
from kit import *
from captain_clips import make_clips

RUST = (0.3, 0.36, 0.27)
COAT_M = material('sea_coat', (0.016, 0.062, 0.075), (0.028, 0.098, 0.108), 0.5, bump='weave', scale=36, strength=0.5, edge=(0.17, 0.29, 0.28), edge_amt=0.6, rough2=0.3)
FACING = material('facing', (0.26, 0.21, 0.125), (0.15, 0.13, 0.085), 0.7, bump='weave', scale=44, strength=0.4, edge=(0.46, 0.4, 0.26), edge_amt=0.5)
LINEN = material('linen', (0.4, 0.43, 0.38), (0.24, 0.29, 0.26), 0.75, bump='weave', scale=60, strength=0.4, edge=(0.6, 0.64, 0.56), edge_amt=0.4)
BRASS = material('brass', (0.6, 0.38, 0.13), (0.16, 0.3, 0.22), 0.4, 0.85, bump='hammer', scale=46, strength=0.35, edge=(0.95, 0.74, 0.36), edge_amt=0.8, rough2=0.55)  # đồng thau lên ten
BOOT = material('boot', (0.03, 0.024, 0.024), (0.055, 0.04, 0.034), 0.36, bump='hammer', scale=50, strength=0.35, edge=(0.2, 0.15, 0.11), edge_amt=0.6)
SKIN = material('drowned_skin', (0.42, 0.52, 0.5), (0.28, 0.39, 0.4), 0.42, bump='grain', scale=26, strength=0.25, edge=(0.6, 0.68, 0.62), edge_amt=0.3)
LIP = material('lip', (0.09, 0.12, 0.17), (0.07, 0.09, 0.13), 0.5)
HAIR = material('wet_hair', (0.018, 0.02, 0.022), (0.035, 0.045, 0.04), 0.26, bump='grain', scale=60, strength=0.5, edge=(0.12, 0.16, 0.14), edge_amt=0.4)
WEED = material('weed', (0.05, 0.1, 0.035), (0.09, 0.12, 0.03), 0.4, bump='crack', scale=20, strength=0.4, edge=(0.22, 0.26, 0.09), edge_amt=0.5)
SHELL = material('shell', (0.5, 0.48, 0.41), (0.3, 0.31, 0.28), 0.8, bump='crack', scale=30, strength=0.6, edge=(0.76, 0.73, 0.63), edge_amt=0.7)
FEATHER = material('feather', (0.48, 0.49, 0.44), (0.25, 0.29, 0.28), 0.85, bump='weave', scale=60, strength=0.6, edge=(0.72, 0.72, 0.64), edge_amt=0.5)
CUT = material('cutlass', (0.42, 0.47, 0.48), (0.2, 0.28, 0.27), 0.28, 1.0, bump='crack', scale=16, strength=0.3, edge=(0.85, 0.9, 0.88), edge_amt=0.7, rough2=0.5)
LAMP = material('lamp', (1.0, 0.82, 0.5), (1.0, 0.76, 0.42), 0.3, strength=0.0, glow=1.0)
GLASS = material('lamp_glass', (0.6, 0.45, 0.22), (0.5, 0.36, 0.17), 0.2, strength=0.0, glow=0.5)

rnd = random.Random(312)
smooth = lambda x: (lambda k: k * k * (3 - 2 * k))(max(0, min(1, x)))
TAU = 2 * math.pi


def outward(p):
    """Mảnh có mặt quay vào trong thì lật lại kẻo AO nướng ra đen. Vải bọc quanh người so với trục thân."""
    c = sum(p.verts, V()) / len(p.verts)
    if p.mat in (COAT_M, FACING, LINEN) and len(p.verts) > 40 and c.z < 1.6 and abs(c.x) < 0.12:
        c.x = c.y = 0
    if sum((p.verts[f[0]] - c).dot((p.verts[f[i]] - c).cross(p.verts[f[i + 1]] - c)) for f in p.faces for i in range(1, len(f) - 1)) < 0:
        p.faces = [tuple(reversed(f)) for f in p.faces]
    return p


def barnacles(c, n, spread, r, w, d=(0, 0, 1)):
    """Cụm hà bám: nón cụt có miệng, mọc theo hướng d."""
    c, d = V(c), V(d).normalized()
    s = d.cross(V((0, 0, 1)) if abs(d.z) < 0.9 else V((1, 0, 0))).normalized()
    t, out = d.cross(s), []
    for _ in range(n):
        a, k, q = rnd.random() * TAU, math.sqrt(rnd.random()) * spread, r * rnd.uniform(0.6, 1.25)
        b = c + s * math.cos(a) * k + t * math.sin(a) * k - d * 0.004
        e = b + (d + (s * math.cos(a) + t * math.sin(a)) * 0.35) * q * 1.3
        out.append(curve([tuple(C(b)), tuple(C(e))], [q, q * 0.5], SHELL, w, seg=6, n=1))
    return out


# ---------- thân: áo lót, gi lê, khăn cổ ----------
def shell(prof, mat, a0=0, a1=360, nu=22, nv=12, w=None):
    def fn(u, v):
        x = v * (len(prof) - 1)
        i = min(int(x), len(prof) - 2)
        z, rx, ry, f = (a + (b - a) * (x - i) for a, b in zip(prof[i], prof[i + 1]))
        a = math.radians(a0 + (a1 - a0) * u)
        return C((math.sin(a) * rx, math.cos(a) * ry + f, z))
    return grid(nu, nv, fn, mat, w or (lambda u, v, p: W_TORSO(p)), closed=a1 - a0 == 360), fn


vest, _ = shell([(1.0, 0.15, 0.118, 0), (1.12, 0.128, 0.104, 0), (1.22, 0.138, 0.118, 0.008), (1.33, 0.158, 0.148, 0.014), (1.42, 0.158, 0.125, 0.0), (1.49, 0.1, 0.085, 0), (1.56, 0.062, 0.062, 0)], FACING)
body = [vest]
OUTER = [(1.0, 0.176, 0.142, 0), (1.1, 0.158, 0.13, 0), (1.21, 0.16, 0.138, 0.006), (1.33, 0.18, 0.165, 0.008), (1.43, 0.184, 0.148, 0), (1.5, 0.128, 0.11, -0.01)]
jacket, at_j = shell(OUTER, COAT_M, 25, 335, 26, 11)
body.append(jacket)
for i in range(6):  # cúc gi lê
    z = 1.06 + i * 0.062
    body.append(ball((0, [0.112, 0.112, 0.125, 0.145, 0.162, 0.158][i], z), (0.012, 0.009, 0.012), BRASS, W_TORSO(C((0, 0, z))), seg=6, rings=4))
body.append(ball((0, 0.1, 1.5), (0.062, 0.05, 0.05), LINEN, 'chest', seg=10, rings=6))
for k, l in ((0.03, 0.17), (-0.028, 0.21), (0.0, 0.13)):  # khăn cổ sũng nước
    body.append(curve([(k * 0.5, 0.12, 1.5), (k, 0.165, 1.44), (k * 1.4, 0.176, 1.49 - l)], [0.026, 0.034, 0.02], LINEN, 'chest', seg=7, n=5, flat=0.35))


def lapel(k):
    def fn(u, v):
        z = 1.47 - 0.42 * v
        inner, wide = 0.055 + 0.02 * v, 0.1 * (1 - v) ** 0.6 + 0.018
        x = inner + wide * u
        q = V(at_j((math.degrees(math.asin(min(1, x / 0.182))) - 25) / 310, (z - 1.0) / 0.5))
        return C((k * x, -q.y + 0.016 + 0.012 * u, z + 0.035 * u * (1 - v)))
    return grid(3, 8, fn, FACING, lambda u, v, p: W_TORSO(p))



body += [lapel(1), lapel(-1)]
for k in (1, -1):
    for i in range(5):
        z = 1.41 - i * 0.075
        x = 0.1 + 0.055 * (1 - i / 5)
        body.append(ball((k * x, 0.165 - 0.004 * i - x * 0.18, z), (0.014, 0.012, 0.014), BRASS, W_TORSO(C((0, 0, z))), seg=7, rings=4))


def collar(u, v):
    a = math.radians(38 + 284 * u)
    r = 0.095 + 0.035 * v
    return C((math.sin(a) * r * 1.05, math.cos(a) * r - 0.012, 1.485 + 0.135 * v + 0.012 * math.cos(a)))


body += [grid(18, 3, collar, COAT_M, 'chest'), grid(18, 3, lambda u, v: V(collar(u, v)) * 1 + C((0, 0.0, 0.002)) - (V(collar(u, v)) * V((1, 1, 0))).normalized() * 0.008, FACING, 'chest')]
body.append(curve([tuple(C(tuple(collar(i / 14, 1.0)))) for i in range(15)], [0.008, 0.008], BRASS, 'chest', seg=4, n=22))

# ---------- vạt áo dài, nặng nước: game mô phỏng lò xo ----------
body += coat(COAT_M, 22, 338, 0.17, 0.12, grow=0.035, folds=9, nu=34, nv=11, top=1.12)
body += coat(FACING, 24, 336, 0.2, 0.1, grow=0.024, folds=9, nu=22, nv=8, top=1.1)  # mặt trong lộ ra khi vạt áo hất lên


def hem_edge(deg0, deg1, z0, z1, n, r, mat):
    pts = [coat_point(deg0 + (deg1 - deg0) * i / n, z0 + (z1 - z0) * i / n, 0.045) for i in range(n + 1)]
    return curve(pts, [r, r], mat, lambda u, v, p: coat_weights(math.degrees(math.atan2(-p.x, -p.y)) % 360, p.z), seg=4, n=n * 2)


body += [hem_edge(23, 23, 0.96, 0.26, 5, 0.011, BRASS), hem_edge(337, 337, 0.96, 0.26, 5, 0.011, BRASS)]
for deg in (62, 298):  # nắp túi và cúc
    x, y, z = coat_point(deg, 0.8, 0.05)
    w = coat_weights(deg, 0.8)
    body.append(bevel_box(C((x, y, z)), (0.13, 0.03, 0.06), COAT_M, w, rot=rot('Z', -deg), b=0.25))
    body += [ball((coat_point(deg + d, 0.775, 0.07)), 0.011, BRASS, w, seg=6, rings=4) for d in (-9, 0, 9)]
for i in range(22):  # rong biển và nước đọng thành sợi quanh gấu
    deg, z = rnd.uniform(26, 334), rnd.uniform(0.24, 0.62)
    l = rnd.uniform(0.12, 0.3)
    p, q = coat_point(deg, z, 0.048), coat_point(deg + rnd.uniform(-9, 9), max(0.05, z - l), 0.05)
    m = tuple((a + b) / 2 + rnd.uniform(-0.02, 0.02) for a, b in zip(p, q))
    body.append(curve([p, m, q], [0.012, 0.017, 0.003], WEED, coat_weights(deg, z), seg=4, n=4, flat=0.4))
for deg in (75, 150, 215, 300):
    z = rnd.uniform(0.26, 0.5)
    a = math.radians(deg)
    body += barnacles(C(coat_point(deg, z, 0.045)), 6, 0.055, 0.017, coat_weights(deg, z), C((math.sin(a), math.cos(a), 0.1)))

# ---------- thắt lưng, đai chéo, ống nhòm, cuộn thừng ----------
body += belt(BOOT, BRASS, 0.016)
body.append(curve([(0.13, 0.07, 1.47), (0.05, 0.176, 1.32), (-0.07, 0.17, 1.17), (-0.165, 0.08, 1.05)], [0.03, 0.03], BOOT, lambda u, v, p: W_TORSO(p), seg=6, n=10, flat=0.35))
body.append(curve([(0.13, -0.09, 1.47), (0.03, -0.165, 1.32), (-0.08, -0.155, 1.17), (-0.165, -0.06, 1.05)], [0.03, 0.03], BOOT, lambda u, v, p: W_TORSO(p), seg=6, n=10, flat=0.35))
body += [curve([(-0.21, 0.06, 1.04), (-0.225, 0.07, 0.9)], [0.026, 0.03], BRASS, 'hips', seg=8, n=1), curve([(-0.224, 0.07, 0.91), (-0.24, 0.08, 0.78)], [0.036, 0.04], BOOT, 'hips', seg=8, n=1), ball((-0.241, 0.08, 0.775), (0.044, 0.044, 0.012), BRASS, 'hips', seg=8, rings=4)]
for i in range(3):
    body.append(curve([(0.215 + 0.012 * i + math.sin(a) * 0.016, 0.03 + math.sin(a) * 0.075, 0.93 + math.cos(a) * 0.1) for a in (j / 10 * TAU for j in range(11))], [0.013, 0.013], WRAP, 'hips', seg=5, n=14))

# ---------- chân: ủng cao gập miệng ----------
trouser = curve([(0.1, 0, 0.98), (0.115, 0.02, 0.74), (0.117, 0.035, 0.48)], [0.105, 0.09, 0.068], LINEN, W_LEG, seg=10, n=6)
boot = blob([curve([(0.117, 0.03, 0.5), (0.12, -0.005, 0.34), (0.125, -0.012, 0.1)], [0.078, 0.076, 0.056], BOOT, 'hips'), ball((0.13, 0.05, 0.055), (0.05, 0.115, 0.05), BOOT, 'hips'), ball((0.133, 0.14, 0.04), (0.042, 0.075, 0.034), BOOT, 'hips')], BOOT, lambda *a: {'shin_R': 1.0} if a[-1].z > 0.16 else W_FOOT(a[-1]), voxel=0.014, smooth=3, tris=700)
cuffs = curve([(0.117, 0.034, 0.43), (0.117, 0.036, 0.5), (0.117, 0.038, 0.545)], [0.084, 0.1, 0.112], BOOT, 'shin_R', seg=11, n=3)
body += both([trouser, boot, cuffs, bevel_box(C((0.13, 0.095, 0.1)), (0.07, 0.02, 0.05), BRASS, 'foot_R')])

# ---------- tay: ống rộng, cổ tay lật to ----------
A = arms()
hand = A[7:13]
for p in hand:
    p.mat = SKIN
a, b = V(SEGS['fore_R'][0]), V(SEGS['fore_R'][1])
d = (b - a).normalized()
sleeve = curve([(0.155, -0.01, 1.465), (0.215, -0.012, 1.445), (0.31, -0.016, 1.355), (0.4, -0.02, 1.27), (0.47, -0.005, 1.2), (0.53, 0.0, 1.14)], [0.088, 0.098, 0.082, 0.074, 0.074, 0.078], COAT_M, W_ARM, seg=12, n=11)
cuff = [tube([a.lerp(b, 0.42), a.lerp(b, 0.6), a.lerp(b, 0.9), a.lerp(b, 0.9), a.lerp(b, 0.7)], [0.08, 0.09, 0.116, 0.1, 0.07], FACING, 'fore_R', seg=12, n=8)]
cuff += [tube([a.lerp(b, k), a.lerp(b, k + 0.05)], [r, r + 0.004], BRASS, 'fore_R', seg=12, n=1) for k, r in ((0.5, 0.086), (0.87, 0.118))]
cuff += [tube([a.lerp(b, 0.85), a.lerp(b, 0.99), a.lerp(b, 1.08)], [0.05, 0.066, 0.052], LINEN, 'fore_R', seg=9, n=4)]  # ren cổ tay
side = d.cross(V((0, 1, 0))).normalized()
cuff += [ellipsoid(a.lerp(b, 0.7) - side * 0.0 + V((0, -1, 0)) * 0.102 + side * (i - 1) * 0.045, (0.013, 0.012, 0.013), BRASS, 'fore_R', seg=6, rings=4) for i in range(3)]
# Cầu vai bện tua.
ep = [ball((0.235, -0.012, 1.525), (0.1, 0.088, 0.03), BRASS, 'clav_R', seg=12, rings=5, rot=rot('Y', 20))]
for i in range(13):
    t = math.radians(-20 + i * 220 / 12)
    x, y = 0.24 + math.sin(t) * 0.086, -0.012 + math.cos(t) * 0.086
    ep.append(curve([(x, y, 1.512 - 0.33 * max(0, x - 0.24)), (x + math.sin(t) * 0.022, y + math.cos(t) * 0.018, 1.47), (x + math.sin(t) * 0.02, y + math.cos(t) * 0.016, 1.405 + rnd.uniform(-0.02, 0.015))], [0.012, 0.012, 0.008], BRASS, {'clav_R': 0.55, 'arm_R': 0.45}, seg=4, n=3))
body += both([sleeve] + cuff + hand + ep)
body += barnacles(C((0.19, -0.05, 1.54)), 9, 0.075, 0.021, 'clav_R', C((0.3, -0.2, 1))) + barnacles(C((-0.3, 0.02, 1.48)), 6, 0.05, 0.018, {'clav_L': 0.5, 'arm_L': 0.5}, C((-1, 0.2, 0.7)))
# San hô mọc trên vai trái.
for i in range(7):
    t = i * 0.9
    x, y, l = -0.17 - 0.07 * (i % 3), -0.06 + 0.02 * (i % 4), rnd.uniform(0.09, 0.2)
    p, q = (x, y, 1.52), (x - 0.03 + 0.05 * math.sin(t), y - 0.03 + 0.04 * math.cos(t), 1.54 + l)
    body.append(curve([p, tuple((u + v) / 2 + 0.012 * math.sin(t * 3) for u, v in zip(p, q)), q], [0.018, 0.013, 0.008], FACING, 'clav_L', seg=5, n=3))
    m = tuple(u + (v - u) * 0.55 for u, v in zip(p, q))
    body.append(curve([m, (m[0] - 0.045 * math.cos(t), m[1] + 0.04 * math.sin(t), m[2] + 0.06)], [0.011, 0.006], FACING, 'clav_L', seg=4, n=2))

# ---------- đầu ----------
HEAD = V((0, 0.035, 1.725))
at = lambda p: tuple(HEAD + V(p))
face = [ball(at((0, -0.012, 0.03)), (0.092, 0.108, 0.11), SKIN, 'head', seg=16, rings=10), ball(at((0, 0.03, -0.045)), (0.066, 0.075, 0.092), SKIN, 'head', seg=14, rings=9), ball(at((0, 0.066, -0.113)), (0.03, 0.03, 0.022), SKIN, 'head'),
        ball(at((0, 0.105, -0.022)), (0.012, 0.018, 0.032), SKIN, 'head'), ball(at((0, 0.09, 0.045)), (0.062, 0.02, 0.014), SKIN, 'head')]
face += [ball(at((k * 0.05, 0.062, -0.03)), (0.024, 0.028, 0.018), SKIN, 'head') for k in (1, -1)]
body.append(blob(face, SKIN, 'head', voxel=0.009, smooth=3, tris=900, cut=[ball(at((k * 0.036, 0.116, 0.018)), (0.021, 0.028, 0.013), SKIN, 'head') for k in (1, -1)]))
for k in (1, -1):
    body += [ball(at((k * 0.036, 0.081, 0.018)), (0.021, 0.012, 0.013), SHADOW, 'head', seg=8, rings=5), ball(at((k * 0.036, 0.09, 0.018)), (0.0115, 0.008, 0.0085), LAMP, 'head', seg=6, rings=4)]
body += [ball(at((0, 0.099, -0.068)), (0.023, 0.009, 0.0075), LIP, 'head', seg=8, rings=4), curve([(0, 0.0, 1.45), (0, 0.012, 1.55), (0, 0.022, 1.64)], [0.056, 0.047, 0.05], SKIN, lambda u, v, p: W_TORSO(p) if p.z < 1.55 else {'neck': 1.0}, seg=9, n=4)]
body += barnacles(C(at((0.068, 0.045, -0.035))), 5, 0.025, 0.011, 'head', C((0.8, 0.6, 0)))


def hair_w(u, v, p):
    k = smooth((p.z - 1.42) / 0.2)
    return {'head': k + 1e-4, 'chest': 1 - k + 1e-4}


for i in range(27):  # tóc ướt bết thành lọn, đổ sau lưng và trước vai
    deg = 58 + i * 244 / 26
    t = math.radians(deg)
    s, c = math.sin(t), math.cos(t)
    l = 0.52 + 0.12 * math.sin(i * 2.4) + 0.1 * max(0, -c)
    out = 0.19 if c < 0.2 else 0.135
    body.append(curve([at((s * 0.088, c * 0.095 - 0.01, 0.09)), at((s * 0.112, c * 0.112 - 0.015, -0.03)), (s * (out - 0.01) * 0.95, c * 0.13 - 0.035, 1.55), (s * out, c * 0.175 - 0.03 * (c < 0), 1.44), (s * out * 1.02 + 0.012 * math.sin(i), c * 0.205 - 0.02 * (c < 0), 1.75 - l)],
                      [0.024, 0.029, 0.027, 0.024, 0.006], HAIR, hair_w, seg=5, n=9, flat=0.6))
body += [ball(at((0, -0.03, 0.05)), (0.108, 0.108, 0.108), HAIR, 'head', seg=12, rings=8)]

# ---------- mũ tam giác ----------
HZ, HF = 1.812, 0.018
HATS = (0, 122, 238)


def brim(u, v, grow=0.0):
    deg = u * 360
    near = min(abs((deg - h + 180) % 360 - 180) for h in HATS)
    corner = math.exp(-(near / 27) ** 2)
    r = 0.115 + v * (0.1 + 0.155 * corner) + grow
    lift = 0.17 * smooth(v) * (1 - corner) ** 1.3 + 0.045 * v * corner
    a = math.radians(deg)
    pinch = 1 - 0.1 * (1 - corner) * v
    return C((math.sin(a) * r * pinch, HF + math.cos(a) * r * 1.04 * pinch, HZ + lift + 0.006 * math.sin(a * 13) * v))


body.append(grid(42, 5, brim, COAT_M, 'head', closed=True))
body.append(grid(42, 5, lambda u, v: V(brim(u, v)) + V((0, 0, -0.012)) - (V(brim(u, v)) - C((0, HF, HZ))) * 0.02, BOOT, 'head', closed=True))
body.append(curve([tuple(C(tuple(brim(i / 42, 1.0)))) for i in range(43)], [0.0145, 0.0145], BRASS, 'head', seg=5, n=84))
body.append(grid(16, 5, lambda u, v: C((math.sin(u * TAU) * 0.121 * math.cos(v * 1.5) ** 0.55, HF + math.cos(u * TAU) * 0.13 * math.cos(v * 1.5) ** 0.55, HZ - 0.02 + 0.15 * math.sin(v * 1.571))), COAT_M, 'head', closed=True))
body.append(curve([(math.sin(i / 14 * TAU) * 0.126, HF + math.cos(i / 14 * TAU) * 0.135, HZ + 0.012) for i in range(15)], [0.016, 0.016], FACING, 'head', seg=5, n=22))
q = C(tuple(brim(300 / 360, 0.8)))
body += [ball((q.x - 0.004, q.y + 0.01, q.z), (0.034, 0.034, 0.034), BRASS, 'head', seg=9, rings=6)]
for i in range(9):  # lông chim đã gãy sống, rủ ra sau
    t = i / 8
    base = (q.x + 0.02 - 0.09 * t, q.y - 0.03 - 0.2 * t, q.z + 0.03 + 0.07 * math.sin(t * 3.1))
    for s in (1, -1):
        body.append(curve([base, (base[0] + s * 0.035 - 0.02, base[1] - 0.05, base[2] + 0.012), (base[0] + s * 0.055 - 0.02, base[1] - 0.115, base[2] - 0.03)], [0.012, 0.02, 0.003], FEATHER, 'plume', seg=4, n=3, flat=0.3))
body += barnacles(C((0.12, -0.1, HZ + 0.11)), 7, 0.05, 0.017, 'head', C((0.5, -0.6, 0.6)))
body += [curve([(x, -0.17, HZ + 0.08), (x * 1.2, -0.2, HZ - 0.06), (x * 1.3 + 0.02, -0.19, HZ - l)], [0.01, 0.016, 0.004], WEED, 'head', seg=4, n=5, flat=0.4) for x, l in ((-0.08, 0.24), (0.03, 0.31), (0.1, 0.2))]

# ---------- kiếm cong ----------
sw = lambda pts, r, mat, **k: curve([(0.625 + p[0], 0.015 + p[1], 1.045 + p[2]) for p in pts], r, mat, 'weapon', **k)
body += kit.blade([(0, -0.035, 0.1), (0, -0.045, 0.38), (0, -0.1, 0.72), (0, -0.215, 1.02), (0, -0.28, 1.14)], [(0, 0.035, 0.1), (0, 0.05, 0.38), (0, 0.035, 0.72), (0, -0.09, 1.0), (0, -0.275, 1.15)], 0.03, CUT, n=16)
body += [sw([(0, -0.012, -0.11), (0, 0, 0.0), (0, 0, 0.09)], [0.019, 0.021, 0.019], BOOT, seg=7, n=4), ball((0.625, 0.0, 0.925), (0.028, 0.028, 0.03), BRASS, 'weapon', seg=8, rings=5)]
body += [sw([(0, 0.03, 0.1), (0, 0.092, 0.05), (0, 0.085, -0.05), (0, 0.0, -0.115)], [0.02, 0.013, 0.012, 0.014], BRASS, seg=6, n=8, flat=0.6)]


def guard(u, v):
    a, k = math.pi * (u - 0.5) * 1.35, v
    r = 0.105 * k
    return kit.O + C((math.sin(a) * r, math.cos(a) * r + 0.01, 0.105 - 0.05 * k * k + 0.006 * math.sin(u * 40) * k))


body.append(grid(14, 4, guard, BRASS, 'weapon'))
body.append(grid(14, 4, lambda u, v: guard(u, v) + V((0, 0, -0.008)), BRASS, 'weapon'))
body += barnacles(kit.O + C((0.012, -0.01, 0.22)), 5, 0.03, 0.012, 'weapon', C((1, 0, 0.2)))

# ---------- đèn hiệu ----------
LX, LY, LZ = GRIP
lp = lambda pts, r, mat, **k: curve([(LX + p[0], LY + p[1], LZ + p[2]) for p in pts], r, mat, 'lantern', **k)
body.append(lp([(0, math.sin(a) * 0.055, -0.045 + math.cos(a) * 0.055) for a in (i / 10 * TAU for i in range(11))], [0.0085, 0.0085], BRASS, seg=5, n=16))
body.append(lp([(0, 0, -0.1), (0, 0, -0.13), (0, 0, -0.17), (0, 0, -0.215)], [0.018, 0.05, 0.075, 0.122], BRASS, seg=6, n=6))
body.append(lp([(0, 0, -0.215), (0, 0, -0.235)], [0.13, 0.13], BRASS, seg=6, n=1))
body.append(lp([(0, 0, -0.24), (0, 0, -0.345), (0, 0, -0.45)], [0.09, 0.098, 0.09], GLASS, seg=6, n=2))
body.append(ball((LX, LY, LZ - 0.345), (0.104, 0.104, 0.052), LAMP, 'lantern', seg=10, rings=6))  # thấu kính đèn biển
body.append(lp([(0, 0, -0.45), (0, 0, -0.475), (0, 0, -0.51)], [0.128, 0.13, 0.1], BRASS, seg=6, n=2))
for i in range(6):
    a = i / 6 * TAU
    x, y = math.sin(a) * 0.108, math.cos(a) * 0.108
    body.append(lp([(x, y, -0.23), (x, y, -0.455)], [0.0105, 0.0105], BRASS, seg=4, n=1))
for z in (-0.3, -0.39):
    body.append(lp([(math.sin(i / 12 * TAU) * 0.114, math.cos(i / 12 * TAU) * 0.114, z) for i in range(13)], [0.007, 0.007], BRASS, seg=4, n=18))
body += barnacles(C((LX + 0.05, LY + 0.09, LZ - 0.48)), 4, 0.03, 0.013, 'lantern', C((0.3, 1, 0)))

bpy.context.scene.render.fps = 20  # game tự chỉnh nhịp clip; ít khung thì nhẹ file
finish({'body': [outward(p) for p in body]}, make_clips)
