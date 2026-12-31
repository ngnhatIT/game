"""Nữ Tu Băng Giá: khăn trùm trắng xanh, vòng hào quang băng sau đầu, tinh thể mọc ở vai và gấu áo, hái pha lê."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _a import *

VEIL = fade(material('veil', (0.125, 0.195, 0.32), (0.07, 0.12, 0.235), 0.85, bump='weave', scale=55, strength=0.25, edge=(0.38, 0.52, 0.7), edge_amt=0.5), 'Z', 0.42, 0.1, (0.2, 0.55, 0.85), 0.14)
LINEN = material('linen', (0.4, 0.42, 0.44), (0.27, 0.3, 0.34), 0.88, bump='weave', scale=60, strength=0.25, edge=(0.8, 0.84, 0.88), edge_amt=0.5)
creased(VEIL, 14, (0.022, 0.05, 0.15), 1.3)
creased(VEIL, 9, (0.035, 0.07, 0.18), 1.98, 0.85)  # nếp khăn từ đỉnh đầu
patches(VEIL, 7, 0.56, 0.7, (0.24, 0.34, 0.46))  # sương muối bám loang
muddy(patches(LINEN, 9, 0.52, 0.7, (0.2, 0.23, 0.28)), 0.42, (0.13, 0.17, 0.24), 0.35)
_hoa = [[(0, 0.5), (0, 1.12)], [(-0.09, 0.86), (0.09, 0.86)]] + [[(0, 0.86), (0.12 * s, 0.86 + 0.12 * t)] for s in (1, -1) for t in (1, -1)] + [[(0.035, z + 0.035), (0, z), (-0.035, z + 0.035)] for z in (0.58, 0.66, 0.74, 0.98, 1.05)]
stitched(VEIL, _hoa, 0.0065, (0.5, 0.62, 0.74), (-0.2, 0.2), (0.45, 1.2))  # thánh giá hoa băng thêu trên lưng
for z, k, n, h in ((0.44, 0.008, 28, 0.035), (0.385, 0.005, 0, 0), (1.47, 0.007, 22, 0.03), (1.425, 0.0045, 0, 0), (1.83, 0.006, 16, 0.025)):  # chỉ thêu hoa băng ở gấu, vai và trán
    braid(VEIL, z, k, (0.5, 0.62, 0.74), n, h)
HABIT = fade(material('habit', (0.022, 0.042, 0.1), (0.014, 0.026, 0.065), 0.9, bump='weave', scale=45, strength=0.35, edge=(0.1, 0.18, 0.34), edge_amt=0.7), 'Z', 0.34, 0.08, (0.3, 0.6, 0.85), 0.12)
ICE = material('ice', (0.16, 0.46, 0.74), (0.06, 0.25, 0.55), 0.2, bump='crack', scale=13, strength=0.35, edge=(0.65, 0.9, 1.0), edge_amt=0.4, glow=0.09)
RIM = material('rim', (0.3, 0.75, 1.0), (0.3, 0.75, 1.0), 0.3, strength=0.0, glow=0.7)
SILVER = material('silver', (0.6, 0.65, 0.72), (0.4, 0.46, 0.55), 0.42, 1.0, bump='hammer', scale=50, strength=0.2, edge=(0.95, 0.98, 1.0), edge_amt=0.7)

# ---------- đầu: khăn lót ôm mặt, khăn trùm ngoài ----------
veil_prof = [(0.01, 1.955, -0.02), (0.085, 1.94, -0.015), (0.14, 1.885, -0.01), (0.162, 1.8, -0.01), (0.165, 1.71, -0.015), (0.172, 1.62, -0.02), (0.215, 1.53, -0.02), (0.262, 1.44, -0.02), (0.29, 1.33, -0.02)]
opening = [8, 24, 38, 44, 45, 42, 36, 32, 30]


def veil(u, v, grow=0.0):
    x = v * (len(veil_prof) - 1)
    i, k = min(int(x), len(veil_prof) - 2), x - min(int(x), len(veil_prof) - 2)
    r, z, f = (a + (b - a) * k for a, b in zip(veil_prof[i], veil_prof[i + 1]))
    half = opening[i] + (opening[i + 1] - opening[i]) * k
    deg = half + (360 - 2 * half) * u
    a, low = math.radians(deg), max(0, v - 0.6)
    r += grow - 0.085 * low * math.cos(a * 14) + 0.02 * max(0, math.cos(a)) * (v < 0.6)
    r += 0.016 * math.cos(a * 9) * min(1, v * 3) * max(0, 0.35 - math.cos(a)) * (v < 0.75)  # nếp gom sau gáy
    z += 0.03 * math.sin(u * 31) * max(0, v - 0.8) * 3 - 0.13 * low * max(0, -math.cos(a))
    return C((math.sin(a) * r, math.cos(a) * r * (1.06 if v < 0.6 else 0.9) + f + 0.012, z))


def w_veil(u, v, p):
    k = max(0, min(1, (p.z - 1.56) / 0.12))
    return {'head': k, 'neck': 1 - k} if p.z > 1.56 else {a: b for a, b in W_YOKE(p).items()}


W_YOKE = seg_weights(arm, SEGS, ['neck', 'chest', 'clav_R', 'clav_L'], 3)
armor = [torso(HABIT), grid(44, 16, veil, VEIL, w_veil)]
armor += [tube([veil(e, j / 14) for j in range(15)], [0.011, 0.011], SILVER, w_veil, seg=5, n=20) for e in (0.0, 1.0)]


def wimple(u, v):  # khăn lót: vòng ôm quanh mặt, phủ xuống cổ và ngực
    a = u * 2 * math.pi
    s, c = math.sin(a), math.cos(a)
    inner = V((s * 0.09, 0.112 - 0.03 * abs(s), 1.735 + c * 0.118))
    outer = V((s * 0.142, 0.045, 1.735 + c * 0.17))
    return C(inner.lerp(outer, v))


armor += outward(grid(20, 2, wimple, LINEN, 'head', closed=True))
armor += [grid(24, 5, lambda u, v: C((math.sin(u * 6.2832) * (0.095 + 0.135 * v ** 1.3), math.cos(u * 6.2832) * (0.1 + 0.075 * v) + 0.005, 1.625 - 0.21 * v ** 1.3 - 0.06 * v * max(0, math.cos(u * 6.2832)))), LINEN, w_veil, closed=True)]
armor += [tube([C((math.sin(a) * 0.165, math.cos(a) * 0.172 + 0.0, 1.865 - 0.02 * abs(math.sin(a)))) for a in [math.radians(x) for x in range(-100, 101, 20)]], [0.012, 0.012], SILVER, 'head', seg=5, n=16)]
armor += [crystal((x, 0.17 - abs(x) * 0.4, 1.86), (x * 1.7, 0.185 - abs(x) * 0.4, 1.86 + h), r, ICE, 'head', seg=5, waist=0.4) for x, h, r in ((0, 0.14, 0.022), (0.05, 0.095, 0.017), (-0.05, 0.095, 0.017))]

# ---------- hào quang: vòng băng và tia tinh thể ----------
HALO = dict(p=(0, -0.17, 1.9), pitch=14)
halo = at(**HALO)
for r, w, mat in ((0.235, 0.017, SILVER), (0.262, 0.009, RIM)):
    armor.append(tube([halo((math.sin(a) * r, 0, math.cos(a) * r)) for a in [i / 24 * 6.2832 for i in range(25)]], [w, w], mat, 'head', seg=5, n=36))
for i in range(15):
    a = math.radians(-126 + i * 18)
    l = (0.21 if i % 2 else 0.1) * (0.75 + 0.35 * math.cos(a))
    p, q = (halo((math.sin(a) * k, 0, math.cos(a) * k)) for k in (0.255, 0.27 + l))
    armor.append(crystal(tuple(pt(p)), tuple(pt(q)), 0.027 if i % 2 else 0.02, ICE, 'head', seg=5, waist=0.35))
armor += [tube([halo((math.sin(a) * k, 0, math.cos(a) * k)) for k in (0.13, 0.235)], [0.007, 0.007], SILVER, 'head', seg=4, n=1) for a in [math.radians(x) for x in (-90, -45, 0, 45, 90)]]

# ---------- áo dài ----------
armor += coat(HABIT, 0, 360, 0.05, 0.04, 0.018, folds=12, nu=44, nv=10)
armor += pleat(coat(VEIL, 46, 178, 0.07, 0.12, 0.042, folds=10, nu=26, nv=10, trim=SILVER) + coat(VEIL, 182, 314, 0.07, 0.12, 0.042, folds=10, nu=26, nv=10, trim=SILVER), 14, 0.02, 1.0)
armor += coat(LINEN, -19, 19, 0.17, 0.05, 0.045, nu=8, nv=9, trim=SILVER)
armor += [grid(8, 5, lambda u, v: C(((u - 0.5) * (0.15 + 0.03 * v), 0.165 - 0.018 * v - 0.12 * abs(u - 0.5) ** 2, 1.4 - 0.32 * v)), LINEN, lambda u, v, p: W_TORSO(p))]
tail = pleat(cape(VEIL, 0.1, 0.12, 0.95, nu=26, trim=SILVER), 14, 0.032, 1.35, 0.1)
for p in tail[:1]:  # lật mặt ra sau lưng, nếu không bóng khe nướng đen cả tà
    p.faces = [tuple(reversed(f)) for f in p.faces]
armor += tail
armor += [*belt(SILVER, SILVER, 0.022)]
for z, k in ((0.86, 1.0),):  # thánh giá băng trên vạt trước, tràng hạt vắt qua thắt lưng
    o = C(coat_point(0, z, 0.05))
    armor += [crystal(tuple(pt(o + C(a))), tuple(pt(o + C(b))), 0.022, ICE, pinned(0, z), seg=4, waist=0.55) for a, b in (((0, 0, 0), (0, 0.0, 0.1)), ((0, 0, 0), (0, 0.02, -0.17)), ((0, 0, 0), (0.075, 0, 0)), ((0, 0, 0), (-0.075, 0, 0)))]
beads = lib.bezier([C(p) for p in ((-0.17, 0.05, 1.04), (-0.13, 0.2, 0.92), (0, 0.235, 0.955), (0.13, 0.2, 0.92), (0.17, 0.05, 1.04))], 18)
armor += outward(*[ellipsoid(p, (0.012, 0.012, 0.012), SILVER, 'hips', seg=6, rings=4) for p in beads])

# ---------- tay ----------
def bell(u, v):  # ống tay loe rộng, miệng hở
    a, b = V((0.36, -0.018, 1.305)), V((0.55, 0.004, 1.12))
    d = (b - a).normalized()
    s = d.cross(V((0, 1, 0))).normalized()
    q, t = d.cross(s), u * 2 * math.pi
    r = 0.08 + 0.085 * v ** 2
    drop = V((0, 0, -0.1 * v ** 2 * (0.5 - 0.5 * math.cos(t - 0.6))))
    return C(a.lerp(b, v) + (s * math.cos(t) + q * math.sin(t)) * r * (1 + 0.06 * math.sin(t * 5) * v) + drop)


side = sleeve(VEIL, 0.01, HABIT) + outward(grid(16, 6, bell, VEIL, W_ARM, closed=True))
side += [tube([bell(i / 16, 1) for i in range(17)], [0.009, 0.009], SILVER, W_ARM, seg=5, n=22)]
armor += both(side)

# ---------- tinh thể: vai phải mọc dày, vai trái thưa ----------
for s, w, grow in ((1, 'clav_R', 1.0), (-1, 'clav_L', 0.72)):
    for r, f, dr, df, dz, k in ((0.2, -0.04, 0.12, -0.07, 0.4, 0.05), (0.25, -0.01, 0.23, -0.02, 0.3, 0.046), (0.27, -0.08, 0.27, -0.13, 0.17, 0.038), (0.24, 0.06, 0.16, 0.09, 0.19, 0.036), (0.17, -0.1, 0.05, -0.2, 0.27, 0.036), (0.29, 0.03, 0.24, 0.05, 0.08, 0.03), (0.17, 0.05, 0.05, 0.06, 0.16, 0.026)):
        armor.append(crystal((r * s, f, 1.465), ((r + dr * grow) * s, f + df * grow, 1.465 + dz * grow), k * (0.6 + 0.4 * grow), ICE, w, waist=0.55))
for i, a in enumerate(range(52, 312, 13)):  # băng bám gấu áo, chìa ra ngoài và hất lên
    l = 0.09 + 0.1 * abs(math.sin(i * 1.9))
    p, q = coat_point(a, 0.13, 0.02), coat_point(a + 5 * math.sin(i * 3), 0.16 + l * 0.9, 0.045 + l * 0.55)
    armor.append(crystal(p, q, 0.026 + l * 0.1, ICE, pinned(a, 0.16), seg=5, waist=0.45))

# ---------- hái pha lê ----------
weapon = pole(SILVER, HABIT, 0.02, 1.08)
weapon += cleaver([(0, -0.1, 1.12), (0, 0.32, 1.4), (0, 0.84, 1.36), (0, 1.26, 0.86)], [(0, 0.03, 0.95), (0, 0.36, 1.13), (0, 0.78, 1.08), (0, 1.25, 0.84)], 0.07, ICE, RIM, n=11, jag=0.2, ends=(1, 0.35))
for f, u, df, du, r in ((0.0, 1.2, -0.06, 0.32, 0.04), (0.17, 1.3, 0.0, 0.22, 0.033), (0.36, 1.38, 0.05, 0.16, 0.028), (0.56, 1.4, 0.09, 0.13, 0.024), (0.78, 1.36, 0.12, 0.09, 0.02), (-0.06, 1.12, -0.32, 0.14, 0.04), (-0.05, 1.05, -0.2, -0.06, 0.03)):
    weapon.append(crystal((0, f, u - 0.03), (0, f + df, u + du), r, ICE, 'weapon', seg=5, waist=0.4, o=O))
weapon += [crystal((0.0, 0, 1.0), (x, f, u), 0.03, ICE, 'weapon', seg=5, waist=0.5, o=O) for x, f, u in ((0.09, 0.03, 1.22), (-0.09, 0.02, 1.2), (0.07, -0.04, 0.84), (-0.07, 0.04, 0.82))]
weapon += [shaft([(0, 0, z), (0, 0, z + 0.03)], [0.034, 0.034], SILVER, seg=8, n=1) for z in (0.7, 0.85)] + [crystal((0, 0, -0.95), (0, 0, -1.13), 0.036, ICE, 'weapon', seg=6, waist=0.3, o=O)]
finish_outfit(armor, weapon, 82)
