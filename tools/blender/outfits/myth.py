"""Da Của Thần Đã Chết: da đá đen nứt sáng tím, quang luân gãy, sáu cánh tay xương xòe sau vai, hái hai lưỡi."""
import os
import random
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _a import *

VOID = material('void', (0.085, 0.05, 0.155), (0.05, 0.028, 0.1), 0.8, bump='weave', scale=45, strength=0.35, edge=(0.26, 0.15, 0.4), edge_amt=0.8)
creased(VOID, 13, (0.012, 0.005, 0.024), 1.35)
cracks(VOID, 3.2, 0.012, (0.55, 0.2, 0.95), 0.55, 0.2, 0.5)
for z, k in ((0.42, 0.009), (0.35, 0.005)):  # hai đường kim tuyến trên gấu
    braid(VOID, z, k, (0.6, 0.42, 0.22), 24, 0.028)
muddy(VOID, 0.26, (0.01, 0.006, 0.018), 0.2)
LILAC = material('lilac', (0.17, 0.018, 0.34), (0.085, 0.008, 0.19), 0.78, bump='weave', scale=50, strength=0.3, edge=(0.4, 0.12, 0.62), edge_amt=0.5)
SKIN = material('godskin', (0.035, 0.022, 0.055), (0.014, 0.009, 0.026), 0.28, 0.35, bump='crack', scale=12, strength=0.6, edge=(0.36, 0.25, 0.5), edge_amt=0.8)
IVORY = material('ivory', (0.25, 0.19, 0.31), (0.11, 0.07, 0.165), 0.5, bump='crack', scale=16, strength=0.5, edge=(0.62, 0.5, 0.72), edge_amt=0.9)
AURUM = material('aurum', (0.85, 0.62, 0.34), (0.52, 0.33, 0.16), 0.28, 1.0, bump='hammer', scale=50, strength=0.2, edge=(1, 0.9, 0.65), edge_amt=0.8)
DARKSTEEL = material('darksteel', (0.13, 0.08, 0.2), (0.06, 0.035, 0.11), 0.26, 1.0, bump='crack', scale=20, strength=0.25, edge=(0.6, 0.45, 0.8), edge_amt=0.8, rough2=0.4)
scuffed(DARKSTEEL, (0.42, 0.32, 0.55), (0.02, 0.012, 0.03), 0.8)
scuffed(AURUM, (0.95, 0.78, 0.48), (0.16, 0.1, 0.06), 0.6)
RIFT = material('rift', (0.75, 0.35, 1.0), (0.75, 0.35, 1.0), 0.4, strength=0.0, glow=1.0)
EMBER = material('ember', (0.3, 0.08, 0.5), (0.16, 0.03, 0.3), 0.5, bump='crack', scale=16, strength=0.5, glow=0.3)
R = random.Random(4)
B = 'chest'


def shard(c, s, mat, w, tilt=0):
    """Mảnh vỡ lơ lửng: thoi tám mặt."""
    m = rot('Y', tilt)
    v = [C(c) + m @ V(p) * s for p in ((0.4, 0, 0), (0, 0.28, 0), (-0.4, 0, 0), (0, -0.28, 0), (0.06, 0, 1), (0, 0, -0.75))]
    return Part(v, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (1, 0, 5), (2, 1, 5), (3, 2, 5), (0, 3, 5)], mat, w)


armor = [torso(SKIN)]
arm_ = [curve([(0.17, -0.01, 1.47), (0.28, -0.015, 1.385), (0.4, -0.02, 1.27)], [0.096, 0.083, 0.078], VOID, W_ARM, seg=12, n=7)]


# ---------- ngực đá nứt ----------
def cuirass(u, v, grow=0.0):
    a = (u * 2 - 1) * 1.75
    z = 1.485 - 0.4 * v
    pec = 0.026 * math.exp(-((v - 0.3) / 0.17) ** 2) * math.exp(-((abs(u * 2 - 1) - 0.27) / 0.2) ** 2)
    k = 0.2 - 0.05 * math.sin(v * 2.5) + 0.006 * v
    return C((math.sin(a) * (k + grow), math.cos(a) * (0.158 + pec + grow), z))


armor += [grid(22, 11, cuirass, SKIN, lambda u, v, p: W_TORSO(p))]
# Vết nứt tỏa từ lỗ tim, rẽ nhánh; bờ vết nứt viền vàng như gốm vá.
heart = (0.44, 0.34)
for i in range(9):
    ang = i / 9 * 2 * math.pi + R.uniform(-0.25, 0.25)
    p, line = V(heart), [V(heart)]
    for j in range(R.choice((4, 5, 6))):
        ang += R.uniform(-0.75, 0.75)
        p = p + V((math.cos(ang) * 0.062, math.sin(ang) * 0.1))
        if not (0.05 < p.x < 0.95 and 0.03 < p.y < 0.97):
            break
        line.append(p)
    if len(line) > 2:
        armor.append(tube([cuirass(*q, 0.002) for q in line], [0.013, 0.009, 0.003], RIFT, W_TORSO, seg=4, n=len(line) * 2, flat=0.7))
hc = cuirass(*heart, 0.0)
armor += [ellipsoid(hc, (0.036, 0.018, 0.042), RIFT, B, seg=10, rings=6)]
armor += [tube([hc + V((math.cos(a) * 0.046, -0.012, math.sin(a) * 0.053)) for a in [i / 10 * 2 * math.pi for i in range(11)]], [0.009, 0.009], AURUM, B, seg=5, n=18)]
armor += [tube([cuirass(i / 14, v, 0.004) for i in range(15)], [0.012, 0.012], AURUM, W_TORSO, seg=5, n=20) for v in (0.0, 1.0)]
armor += belt(AURUM, AURUM, 0.03)
armor += skull((0, 0.175, 1.05), 0.062, 'hips', eyes=RIFT, tris=380, horns=True)

# ---------- áo ----------
armor += coat(VOID, 27, 177, 0.08, 0.17, 0.028, trim=AURUM) + coat(VOID, 183, 333, 0.08, 0.17, 0.028, trim=AURUM)
armor += coat(LILAC, -20, 20, 0.2, 0.1, 0.014, nu=8, nv=8, trim=AURUM)
for a0 in (48, 76, 284, 312):  # nứt chạy dọc vạt áo
    pts, a = [], a0
    for j in range(7):
        pts.append((a, 0.93 - j * 0.1))
        a += R.uniform(-9, 9)
    q = [C(coat_point(a, z, 0.034 + 0.018 * math.sin(math.radians(a) * 9) * max(0, 1.02 - z) * 2.4)) for a, z in pts]
    t = tube(q, [0.009, 0.007, 0.002], RIFT, 'hips', seg=4, n=12)
    t.weights = [coat_weights(a0, v.z) for v in t.verts]
    armor.append(t)
nu, nv = 30, 12
cl = cape(VOID, 0.03, 0.0, 1.75, nu=nu, nv=nv)[0]
for k, p in enumerate(cl.verts):  # mép rách dài ngắn thất thường, hai cánh ôm về trước
    u, v = (k % (nu + 1)) / nu, (k // (nu + 1)) / nv
    p.z += v ** 4 * 0.34 * abs(math.cos(u * 6 * math.pi + math.sin(u * 2 * math.pi) * 1.5)) ** 1.6
    p.y -= 0.12 * abs(u * 2 - 1) ** 3 * v
pleat([cl], 13, 0.036, 1.35)
cl.faces = [tuple(reversed(f)) for f in cl.faces]  # mặt ngoài phải nhìn ra sau, để ngược thì bóng khe nướng đen cả tà
inner = Part([v + V((0, -0.012, 0)) for v in cl.verts], [tuple(reversed(f)) for f in cl.faces], LILAC, cl.weights)
armor += [cl, inner]
for e in (0, nu):
    ids = [j * (nu + 1) + e for j in range(nv + 1)]
    t = tube([cl.verts[i] for i in ids], [0.012, 0.012], AURUM, B, seg=5, n=nv)
    t.weights = [cl.weights[ids[min(nv, i // 5)]] for i in range(len(t.verts))]
    armor.append(t)
armor += [cowl(VOID, 0.24, 1.42, 0.05)]

# ---------- vai, bao tay ----------
for i in range(3):
    c, tilt, k = V((0.21 + i * 0.036, -0.012, 1.49 - i * 0.05)), math.radians(14 + i * 24), 1 - i * 0.07

    def dome(u, v, c=c, tilt=tilt, k=k):
        a, b = u * 2 * math.pi, v * 1.3
        x, y, z = math.sin(b) * math.cos(a) * 0.12 * k, math.sin(b) * math.sin(a) * 0.145 * k, math.cos(b) * 0.09 * k
        return C((c.x + x * math.cos(tilt) + z * math.sin(tilt), c.y + y, c.z + z * math.cos(tilt) - x * math.sin(tilt)))
    w = 'clav_R' if i == 0 else 'arm_R'
    arm_ += [grid(14, 4, dome, SKIN, w, closed=True), tube([dome(x / 14, 1.0) for x in range(15)], [0.0095, 0.0095], AURUM, w, seg=5, n=18)]
arm_ += [spike((0.2 + j * 0.045, 0.03, 1.565 - j * 0.02), (0.25 + j * 0.085, 0.1, 1.74 - j * 0.045), 0.026, SKIN, 'clav_R', seg=4, n=2) for j in range(3)]
arm_ += [curve([(0.395, -0.022, 1.275), (0.48, 0, 1.19), (0.57, 0.01, 1.1)], [0.086, 0.068, 0.053], SKIN, 'fore_R', seg=10, n=5)]
arm_ += [curve([a, b], [r, r], AURUM, 'fore_R', seg=10, n=1) for a, b, r in (((0.392, -0.022, 1.278), (0.406, -0.021, 1.264), 0.091), ((0.565, 0.01, 1.105), (0.578, 0.01, 1.092), 0.058))]
arm_ += [curve([(0.41, 0.06, 1.27), (0.46, 0.075, 1.22), (0.5, 0.052, 1.19), (0.55, 0.062, 1.13)], [0.004, 0.008, 0.007, 0.003], RIFT, 'fore_R', seg=4, n=7)]
arm_ += [spike((0.43, -0.07, 1.26), (0.46, -0.25, 1.38), 0.028, SKIN, 'fore_R', seg=4, n=3)]


# ---------- cánh tay xương ----------
def limb(root, elbow, wrist, reach, spread, s=1.0):
    """Một tay xương: xương cánh, hai xương cẳng, bàn tay năm ngón xòe theo hướng `reach`."""
    out = [curve([root, tuple((V(root) + V(elbow)) / 2 + V((0, -0.02, 0.02))), elbow], [0.03 * s, 0.022 * s, 0.034 * s], IVORY, B, seg=7, n=6)]
    e, w, d = V(elbow), V(wrist), V(reach).normalized()
    fore = (w - e).normalized()
    side = fore.cross(V((0, 1, 0))).normalized()
    for k in (1, -1):
        out.append(curve([tuple(e + side * k * 0.016), tuple((e + w) / 2 + side * k * 0.03), tuple(w + side * k * 0.012)], [0.018 * s, 0.013 * s, 0.018 * s], IVORY, B, seg=6, n=5))
    out += [ball(elbow, 0.036 * s, RIFT, B, seg=8, rings=6), curve([tuple(w - fore * 0.05), tuple(w - fore * 0.022)], [0.042 * s, 0.042 * s], AURUM, B, seg=9, n=1),
            curve([tuple(e + fore * 0.055), tuple(e + fore * 0.08)], [0.042 * s, 0.042 * s], AURUM, B, seg=9, n=1)]
    fan = d.cross(V((0, 1, 0))).normalized()
    out.append(ball(tuple(w + d * 0.045 * s), 0.036 * s, IVORY, B, seg=8, rings=5))
    for i in range(5):
        a = (i - 2) * spread
        f = (d * math.cos(a) + fan * math.sin(a)).normalized()
        L = (0.15 if i in (0, 4) else 0.2) * s
        p0 = w + d * 0.05 * s + fan * (i - 2) * 0.014 * s
        curl = V((0, 1, 0))
        out.append(curve([tuple(p0), tuple(p0 + f * L * 0.5), tuple(p0 + f * L * 0.85 + curl * 0.03), tuple(p0 + f * L * 1.1 + curl * 0.085)], [0.013 * s, 0.014 * s, 0.011 * s, 0.002], IVORY, B, seg=5, n=6))
    return out


arm_ += limb((0.05, -0.15, 1.47), (0.36, -0.33, 1.72), (0.52, -0.27, 2.08), (0.45, 0.1, 1), 0.36, 1.12)
arm_ += limb((0.06, -0.16, 1.4), (0.5, -0.36, 1.5), (0.86, -0.28, 1.68), (1, 0.12, 0.38), 0.36, 1.12)
arm_ += limb((0.05, -0.16, 1.32), (0.43, -0.4, 1.29), (0.75, -0.48, 1.3), (1, 0, -0.08), 0.36, 1.0)
armor += both(arm_)

# ---------- đầu: mặt đá, vương miện, khăn liệm ----------
H = 'head'


def face(u, v, grow=0.0):
    a = (u * 2 - 1) * 1.5
    w = lib.lerp_list([0.09, 0.11, 0.11, 0.096, 0.066, 0.034], v) + grow
    ridge = 0.022 * max(0, 1 - abs(u * 2 - 1) * 4) * math.sin(min(1, v * 1.3) * math.pi)
    return C((math.sin(a) * w, 0.05 + math.cos(a) * (0.082 + w * 0.38 + 0.012 * math.exp(-((v - 0.36) / 0.1) ** 2) + grow) + ridge, 1.875 - 0.315 * v))


armor += [grid(20, 11, face, SKIN, H)]
for k in (1, -1):
    armor.append(tube([face(0.5 + k * x, y, 0.004) for x, y in ((0.09, 0.47), (0.2, 0.43), (0.3, 0.38))], [0.007, 0.016, 0.004], RIFT, H, seg=6, n=7))
armor.append(tube([face(x, y, 0.002) for x, y in ((0.5, 0.05), (0.52, 0.2), (0.49, 0.3))], [0.011, 0.013, 0.004], RIFT, H, seg=5, n=7))
armor.append(tube([face(x, y, 0.002) for x, y in ((0.68, 0.5), (0.65, 0.63), (0.7, 0.74), (0.67, 0.86))], [0.008, 0.007, 0.006, 0.002], RIFT, H, seg=4, n=8))


# Mũ trùm: vành ôm mặt đá, gáy phồng tròn, chóp dài rủ xuống lưng.
#        trước  ngang  lên    xuống  tâm
VEIL = [(0.045, 0.112, 0.13, 0.15, 1.735), (0.1, 0.13, 0.165, 0.19, 1.735), (0.105, 0.147, 0.18, 0.2, 1.735), (0.05, 0.162, 0.204, 0.21, 1.738), (-0.03, 0.172, 0.215, 0.21, 1.74), (-0.11, 0.163, 0.2, 0.2, 1.738),
        (-0.18, 0.136, 0.165, 0.175, 1.73), (-0.235, 0.104, 0.125, 0.14, 1.705), (-0.275, 0.074, 0.088, 0.1, 1.665), (-0.3, 0.047, 0.054, 0.066, 1.61), (-0.315, 0.024, 0.026, 0.036, 1.55), (-0.32, 0.003, 0.003, 0.003, 1.49)]


def veil(u, v):
    i = round(v * (len(VEIL) - 1))
    f, rx, ru, rd, c = VEIL[i]
    a = u * 2 * math.pi
    s, k = math.sin(a), math.cos(a)
    fold = 0.012 * math.sin(a * 7 + i * 0.6 + math.sin(a * 2)) * min(1, i / 4) * min(1, rx / 0.1)
    return C((s * (rx + fold), f - 0.05 * abs(s) ** 1.5 * (i < 3), c + (ru * max(0, k) - rd * max(0, -k)) + fold * k + 0.02 * max(0, k) ** 6))


_hood = grid(26, len(VEIL) - 1, veil, VOID, H, closed=True)
armor += outward(_hood)
armor += [tube([veil(i / 24, 1 / (len(VEIL) - 1)) for i in range(25)], [0.011, 0.011], AURUM, H, seg=5, n=30)]
armor += [tube([veil(0.0, i / (len(VEIL) - 1)) + C((0, 0, 0.004)) for i in range(2, len(VEIL))], [0.012, 0.01, 0.004], AURUM, H, seg=5, n=16, flat=0.6)]  # sống mũ chạy tới chóp
rim = lambda a: (math.sin(a) * 0.15, -0.02 + math.cos(a) * 0.155, 1.87)
armor += [curve([rim(i / 16 * 2 * math.pi) for i in range(17)], [0.018, 0.018], AURUM, H, seg=6, n=28, flat=0.8)]
for i in range(11):
    a = math.radians(-125 + i * 25)
    b = rim(a)
    tall = 0.13 + 0.2 * max(0, math.cos(a)) ** 1.5 if i % 2 else 0.11
    armor.append(curve([b, (b[0] * 1.22, b[1] * 1.2, b[2] + tall * 0.5), (b[0] * 1.12, b[1] * 1.05 - 0.01, b[2] + tall)], [0.023, 0.019, 0.002], AURUM if i % 2 else SKIN, H, seg=4, n=5, flat=0.6))
armor += [shard((0, 0.172, 1.9), 0.032, RIFT, H)]

# Quang luân gãy: vành vàng ôm vành sáng, khuyết một đoạn, mảnh rời trôi ra xa.
hub = lambda a, r, o=0.0: (math.sin(a) * r, -0.27 + o - 0.16 * math.cos(a) * r, 1.98 + math.cos(a) * r)
for a0, a1, dr in ((68, 196, 0), (204, 386, 0), (34, 60, 0.05)):
    arc = [math.radians(a0 + (a1 - a0) * i / 14) for i in range(15)]
    n = max(6, (a1 - a0) // 7)
    armor += [curve([hub(a, 0.405 + dr) for a in arc], [0.02, 0.028, 0.02], AURUM, B, seg=6, n=n, flat=0.6), curve([hub(a, 0.36 + dr) for a in arc], [0.006, 0.013, 0.006], RIFT, B, seg=5, n=n)]
for i in range(18):
    a = math.radians(i * 20 + 10)
    if i * 20 + 10 in (30, 50, 70):
        continue
    L = 0.19 if i % 3 == 0 else 0.085
    armor.append(curve([hub(a, 0.42), hub(a, 0.42 + L * 0.4), hub(a, 0.42 + L)], [0.018, 0.017, 0.002], AURUM if i % 3 else SKIN, B, seg=4, n=2, flat=0.6))
for c, s, t in (((0.33, -0.3, 2.42), 0.06, 40), ((0.42, -0.26, 2.3), 0.035, 70), ((0.24, -0.3, 2.53), 0.03, 10)):
    armor.append(shard(c, s, RIFT, B, t))

# ---------- hái hai lưỡi ----------
weapon = [shaft([(0, -0.02, -1.0), (0, 0.03, -0.45), (0, -0.01, 0.1), (0, -0.04, 0.6), (0, 0.0, 1.15)], [0.019, 0.022, 0.021, 0.026, 0.034], SKIN, seg=8, n=18)]
weapon += [shaft([(math.sin(k * 0.8 + p) * 0.027, math.cos(k * 0.8 + p) * 0.027 - 0.035 * math.sin((0.18 + k * 0.04) / 1.1 * 3.14), 0.18 + k * 0.04) for k in range(22)], [0.007, 0.007], m, seg=4, n=44) for p, m in ((0, AURUM), (math.pi, RIFT))]
weapon += [shaft([(0, y, z), (0, y, z + 0.035)], [0.036, 0.036], AURUM, seg=8, n=1) for y, z in ((-0.02, 0.14), (0.02, -0.62), (-0.01, -0.92))]
big = [(0, -0.2, 1.16), (0, 0.42, 1.52), (0, 1.08, 1.34), (0, 1.5, 0.62)], [(0, 0.0, 0.94), (0, 0.42, 1.2), (0, 0.94, 1.05), (0, 1.5, 0.6)]
low = [(0, -0.06, 0.84), (0, 0.3, 0.98), (0, 0.7, 0.86), (0, 0.98, 0.42)], [(0, 0.0, 0.68), (0, 0.3, 0.79), (0, 0.6, 0.69), (0, 0.98, 0.41)]
weapon += blade(*big, 0.07, DARKSTEEL, n=22, edge=RIFT, jag=0.03) + blade(*low, 0.055, DARKSTEEL, n=16, edge=RIFT, jag=0.02)
weapon += blade([(0, 0.02, 1.24), (0, -0.3, 1.42), (0, -0.6, 1.3)], [(0, -0.02, 1.04), (0, -0.28, 1.22), (0, -0.6, 1.29)], 0.05, DARKSTEEL, n=10, edge=RIFT)
for (o, q), n, t in ((big, 22, 0.07), (low, 16, 0.055)):  # gờ vàng dọc sống lưỡi
    a, b = lib.bezier([V(p) for p in o], n), lib.bezier([V(p) for p in q], n)
    weapon += [shaft([tuple(a[i].lerp(b[i], 0.24) + V((s * t * (1 - i / n * 0.7) * 0.5, 0, 0))) for i in range(1, n - 1)], [0.01, 0.009, 0.003], AURUM, seg=4, n=n) for s in (1, -1)]
# Mắt thần giữa vành gãy ở cổ hái.
eye = (0, -0.02, 1.13)
weapon += [ellipsoid(wp(eye), (0.062, 0.062, 0.062), RIFT, 'weapon', seg=12, rings=8)]
weapon += [shaft([(s * 0.05, eye[1] + math.cos(a) * 0.085, eye[2] + math.sin(a) * 0.085) for a in [math.radians(x) for x in range(20, 331, 31)]], [0.008, 0.017, 0.008], AURUM, seg=5, n=18) for s in (1, -1)]
weapon += [shaft([(0, -0.05 + i * 0.2, 1.27 + 0.1 * math.sin(i * 1.2)), (0, -0.14 + i * 0.2, 1.42 + 0.09 * math.sin(i * 1.2))], [0.026, 0.002], AURUM, seg=4, n=2) for i in range(4)]
weapon += [shaft([(0, -0.02, -0.98), (0, 0.0, -1.1), (0, -0.02, -1.32)], [0.034, 0.03, 0.002], AURUM, seg=4, n=4)]
finish_outfit(armor, weapon, 82)
