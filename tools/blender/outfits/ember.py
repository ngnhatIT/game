"""Vua Lò Nung: đá bazan nứt lộ dung nham, sừng bò tót, hai vai là lò có ống khói, búa-rìu nung đỏ."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _a import *

HOT = (1.0, 0.36, 0.06)
ROCK = material('rock', (0.05, 0.045, 0.046), (0.024, 0.022, 0.025), 0.9, bump='crack', scale=14, strength=0.8, edge=(0.2, 0.17, 0.165), edge_amt=0.7)
VEIN = cracks(material('vein', (0.046, 0.041, 0.042), (0.022, 0.02, 0.023), 0.9, bump='crack', scale=14, strength=0.7, edge=(0.18, 0.15, 0.145), edge_amt=0.6), 7.5, 0.045, HOT, 0.95, bare=0.47)
SOOT = material('soot', (0.13, 0.12, 0.12), (0.07, 0.06, 0.06), 0.5, 0.85, bump='hammer', scale=38, strength=0.35, edge=(0.55, 0.47, 0.4), edge_amt=0.9)
COPPER = material('copper', (0.5, 0.2, 0.08), (0.28, 0.1, 0.045), 0.42, 0.9, bump='hammer', scale=45, strength=0.3, edge=(0.95, 0.55, 0.28), edge_amt=0.8)
scuffed(SOOT, (0.42, 0.36, 0.3), (0.03, 0.026, 0.026))
scuffed(COPPER, (0.8, 0.42, 0.2), (0.07, 0.09, 0.075), 0.8)  # đồng lò: xước sáng, ten xanh xám
CHAR = fade(material('char', (0.055, 0.032, 0.026), (0.028, 0.018, 0.017), 0.95, bump='weave', scale=42, strength=0.5, edge=(0.25, 0.13, 0.08), edge_amt=0.6), 'Z', 0.36, 0.1, (0.8, 0.2, 0.03), 0.42)
HORN = fade(material('horn', (0.12, 0.09, 0.075), (0.06, 0.045, 0.04), 0.5, bump='crack', scale=20, strength=0.6, edge=(0.4, 0.3, 0.22), edge_amt=0.7), 'Z', 2.08, 2.34, HOT, 0.85)
MOLTEN = cracks(material('molten', (1.0, 0.3, 0.04), (0.9, 0.2, 0.02), 0.6, strength=0.1, glow=0.9), 11, 0.12, (0.12, 0.03, 0.02), 0.12)
EDGE = fade(material('edge', (0.3, 0.2, 0.17), (0.16, 0.12, 0.11), 0.4, 0.8, bump='hammer', scale=40, strength=0.3), 'Y', -0.27, -0.42, HOT, 0.8)

W_BODY = lambda u, v, p: W_TORSO(p)


def rock(c, r, w, mat=ROCK, turn=0, j=0.16):
    return lump(c, r, mat, w, seg=8, rings=5, turn=turn, jitter=j)


# ---------- đầu: chỏm đá che sọ, gờ mày, sừng ----------
cap = [(0.004, 1.96), (0.07, 1.95), (0.12, 1.905), (0.142, 1.845), (0.146, 1.79)]


def skullcap(u, v):
    i, a = round(v * (len(cap) - 1)), u * 2 * math.pi
    r, z = cap[i]
    back = max(0, -math.cos(a))
    return C((math.sin(a) * r, math.cos(a) * r * 1.1 + 0.02, z - (0.13 * back ** 0.7 if i == 4 else 0.03 * back if i == 3 else 0) + 0.012 * math.sin(a * 5 + i * 2)))


armor = outward(grid(16, 4, skullcap, VEIN, 'head', closed=True))
armor += [rock((0, 0.16, 1.835), (0.062, 0.035, 0.032), 'head')] + both([rock((0.072, 0.142, 1.822), (0.06, 0.036, 0.028), 'head', turn=30), rock((0.12, 0.075, 1.71), (0.034, 0.06, 0.07), 'head'), rock((0.095, 0.115, 1.635), (0.034, 0.045, 0.045), 'head')])
horn = [curve([(0.1, 0.02, 1.88), (0.24, 0.0, 1.9), (0.36, 0.03, 2.0), (0.4, 0.1, 2.18), (0.33, 0.17, 2.36)], [0.062, 0.058, 0.047, 0.03, 0.003], HORN, 'head', seg=9, n=14)]
horn += [curve([(0.13, 0.017, 1.885), (0.165, 0.012, 1.89)], [0.074, 0.074], COPPER, 'head', seg=9, n=1), curve([(0.235, 0.0, 1.9), (0.255, 0.0, 1.91)], [0.066, 0.065], COPPER, 'head', seg=9, n=1)]
armor += both(horn)
armor += [crystal((0.0, 0.1 - 0.075 * i, 1.93 + 0.012 * min(i, 1)), (0.0, 0.1 - 0.125 * i, 2.06 - 0.03 * i), 0.034, VEIN, 'head', seg=5, waist=0.3) for i in range(4)]

# ---------- thân: tảng đá, cửa lò giữa ngực ----------
body = [(0.17, 1.08), (0.18, 1.16), (0.212, 1.25), (0.236, 1.35), (0.225, 1.44), (0.165, 1.52), (0.12, 1.58)]


def trunk(u, v):
    i, a = round(v * (len(body) - 1)), u * 2 * math.pi
    r, z = body[i]
    k = 1 + 0.05 * math.sin(a * 5 + i * 2.3)
    return C((math.sin(a) * r * k, math.cos(a) * r * k * 0.84 - 0.01, z))


armor += [torso(LEATHER)] + outward(grid(18, len(body) - 1, trunk, VEIN, W_BODY, closed=True))
armor += both([rock((0.115, 0.15, 1.44), (0.11, 0.055, 0.065), 'chest', turn=22), rock((0.165, 0.1, 1.3), (0.06, 0.06, 0.085), 'chest', turn=40), rock((0.11, 0.125, 1.15), (0.07, 0.045, 0.055), 'spine', turn=25)])
door = dict(p=(0, 0.215, 1.3), pitch=-86)
armor += [lathe([(0.004, 0.0), (0.082, 0.0)], MOLTEN, 'chest', seg=12, **door), lathe([(0.076, -0.05), (0.106, -0.05), (0.106, 0.03), (0.08, 0.035), (0.076, 0.0)], COPPER, 'chest', seg=12, **door)]
armor += [curve([(x, 0.237, 1.3 - h), (x, 0.247, 1.3), (x, 0.237, 1.3 + h)], [0.009, 0.009], SOOT, 'chest', seg=5, n=2) for x, h in ((-0.045, 0.06), (0, 0.08), (0.045, 0.06))]
armor += [curve([(-0.08, 0.243, 1.3), (0.08, 0.243, 1.3)], [0.008, 0.008], SOOT, 'chest', seg=5, n=1)]
for i in range(5):  # gai đá dọc sống lưng
    z = 1.56 - i * 0.105
    armor.append(crystal((0.012 * (-1) ** i, -0.16 - 0.018 * math.sin(i), z), (0.03 * (-1) ** i, -0.33 + 0.022 * i, z + 0.12 - 0.012 * i), 0.052, VEIN, 'chest' if i < 3 else 'spine', seg=5, waist=0.35))

# ---------- vai: lò nung có miệng than, đai đồng, hai ống khói ----------
R = 'clav_R'
kiln = dict(p=(0.295, -0.03, 1.455), roll=17)
put = at(**kiln)
pad = [lathe([(0.05, -0.07), (0.125, -0.045), (0.158, 0.035), (0.152, 0.115), (0.122, 0.165), (0.118, 0.19), (0.142, 0.2), (0.142, 0.222), (0.112, 0.222), (0.104, 0.17)], ROCK, R, seg=14, wobble=0.022, sy=1.06, **kiln)]
pad += [lathe([(0.004, 0.19), (0.06, 0.186), (0.112, 0.172)], MOLTEN, R, seg=10, sy=1.06, **kiln)]
pad += [lathe([(0.158, z - 0.016), (0.171, z - 0.012), (0.171, z + 0.012), (0.158, z + 0.016)], COPPER, R, seg=14, sy=1.06, **kiln) for z in (0.05,)]
for a in (0.5, 1.35, 2.2, -0.35):  # khe gió quanh bụng lò
    q = lambda s, z, a=a: put((math.sin(a + s) * 0.16, math.cos(a + s) * 0.17, z))
    pad.append(Part([q(-0.13, 0.078), q(0.13, 0.078), q(0.1, 0.118), q(-0.1, 0.118)], [(0, 1, 2, 3)], MOLTEN, R))
for (x, y, h, r) in ((0.0, -0.165, 0.5, 0.042), (0.105, -0.135, 0.36, 0.034)):
    path = [put((x * 0.8, y * 0.8, 0.0)), put((x, y * 1.15, 0.16)), put((x, y * 1.2, h))]
    pad += [tube(path, [r, r], SOOT, R, seg=8, n=6), tube([put((x, y * 1.2, h - 0.03)), put((x, y * 1.2, h + 0.012))], [r + 0.013, r + 0.016], COPPER, R, seg=8, n=1)]
    pad += [tube([put((x, y * 1.2, h + 0.013)), put((x, y * 1.2, h + 0.017))], [r + 0.003, r + 0.003], MOLTEN, R, seg=8, n=1)]
pad += [rock((0.33, -0.01, 1.35), (0.082, 0.1, 0.075), 'arm_R', VEIN, turn=10), rock((0.375, -0.02, 1.29), (0.07, 0.085, 0.06), 'arm_R')]
# ---------- tay chân đá ----------
pad += sleeve(CHAR, 0.012, LEATHER)
pad += [curve([(0.405, -0.018, 1.265), (0.45, -0.008, 1.22), (0.52, 0.0, 1.15), (0.575, 0.008, 1.095)], [0.08, 0.108, 0.1, 0.074], VEIN, 'fore_R', seg=7, n=4), curve([(0.553, 0.005, 1.117), (0.58, 0.008, 1.09)], [0.09, 0.088], COPPER, 'fore_R', seg=9, n=1)]
pad += [crystal((0.43 + 0.055 * i, -0.075, 1.25 - 0.055 * i), (0.475 + 0.055 * i, -0.19 + 0.02 * i, 1.29 - 0.055 * i), 0.036, ROCK, 'fore_R', seg=5, waist=0.3) for i in range(3)]
pad += [curve([(0.117, 0.035, 0.52), (0.122, 0.0, 0.32), (0.126, -0.01, 0.08)], [0.084, 0.09, 0.08], VEIN, 'shin_R', seg=7, n=4), rock((0.118, 0.095, 0.53), (0.075, 0.066, 0.08), 'shin_R'), rock((0.133, 0.07, 0.055), (0.077, 0.155, 0.062), 'foot_R', j=0.1)]
armor += both(pad)

# ---------- hông: da cháy sém, phiến đá phủ ngoài ----------
armor += coat(CHAR, 18, 342, 0.17, 0.2, 0.036, folds=8, nu=40, nv=9) + coat(LEATHER, -26, 26, 0.36, 0.12, 0.012, nu=8, nv=6)
armor += [*belt(COPPER, COPPER, 0.045), lathe([(0.19, 1.0), (0.2, 1.03), (0.19, 1.09)], SOOT, 'hips', seg=18, sy=0.84)]
for i, (a, z, r) in enumerate(((36, 0.9, 1), (72, 0.88, 1.1), (112, 0.9, 1.05), (150, 0.88, 1), (210, 0.88, 1), (248, 0.9, 1.05), (288, 0.88, 1.1), (324, 0.9, 1))):
    for dz, k, mat in ((0, 1, ROCK), (-0.17, 0.82, VEIN)):
        c = coat_point(a, z + dz, 0.045)
        x, h, t = 0.088 * r * k, 0.115 * k, 0.012 * math.sin(i * 5)
        armor += slab([(-x, h * 0.8), (-x * 0.5, h), (x * 0.7, h * 0.95), (x, h * 0.5 + t), (x * 0.85, -h * 0.6), (x * 0.25 + t, -h * 1.15), (-x * 0.6, -h * 0.85), (-x * 1.05, -h * 0.1)], 0.045, mat, pinned(a, z + dz), c, bevel=0.018, yaw=-a, pitch=12)
armor += tasset(-13, 13, 1.02, 0.52, 0.06, SOOT, COPPER, point=0.1)
armor += [Part([C(coat_point(k * 6, z, 0.095)) for k, z in ((0, 0.86), (1, 0.76), (0, 0.6), (-1, 0.76))], [(0, 1, 2, 3)], MOLTEN, pinned(0, 0.77))]

# ---------- búa-rìu ----------
weapon = pole(SOOT, LEATHER, 0.026, 1.36)
weapon += [shaft([(0, 0, z), (0, 0, z + 0.03)], [0.04, 0.04], COPPER, seg=8, n=1) for z in (0.6, 0.78, 1.36)]
weapon += outward(bevel_box(wp((0, 0.0, 1.12)), (0.15, 0.17, 0.26), SOOT, 'weapon', b=0.15))
weapon += outward(bevel_box(wp((0, -0.2, 1.12)), (0.2, 0.2, 0.29), VEIN, 'weapon', b=0.16)) + outward(bevel_box(wp((0, -0.31, 1.12)), (0.225, 0.045, 0.315), COPPER, 'weapon', b=0.25)) + outward(bevel_box(wp((0, -0.338, 1.12)), (0.17, 0.02, 0.25), MOLTEN, 'weapon', b=0.2))
weapon += cleaver([(0, 0.07, 1.0), (0, 0.09, 1.12), (0, 0.07, 1.24)], [(0, 0.3, 0.72), (0, 0.46, 1.1), (0, 0.32, 1.5)], 0.085, EDGE, MOLTEN, n=12, jag=0.05, ends=(0.8, 0.8))
weapon += [crystal((0, 0, 1.37), (0, 0, 1.54), 0.036, HORN, 'weapon', seg=5, waist=0.3, o=O), crystal((0, 0, -0.97), (0, 0, -1.12), 0.04, SOOT, 'weapon', seg=6, waist=0.25, o=O)]
finish_outfit(armor, weapon)
