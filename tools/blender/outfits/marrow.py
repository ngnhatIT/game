"""Tủy Lạnh: cốt giáp trắng lạnh, sống lưng dựng gai, lồng sườn mở quanh vai, tủy sáng trong khe xương."""
import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from kit import *

PALE = material('pale', (0.31, 0.37, 0.44), (0.16, 0.215, 0.29), 0.5, bump='crack', scale=15, strength=0.5, edge=(0.72, 0.8, 0.88), edge_amt=0.9)
FLESH = material('flesh', (0.012, 0.022, 0.04), (0.006, 0.012, 0.024), 0.75, bump='crack', scale=24, strength=0.5, edge=(0.08, 0.14, 0.22), edge_amt=0.6)
SHROUD = material('shroud', (0.075, 0.13, 0.19), (0.035, 0.07, 0.12), 0.92, bump='weave', scale=45, strength=0.4, edge=(0.3, 0.42, 0.52), edge_amt=0.7)
MARROW = material('marrow', (0.12, 0.36, 0.62), (0.05, 0.2, 0.42), 0.4, bump='crack', scale=18, strength=0.4, glow=0.32)
LIT = material('lit', (0.16, 0.5, 0.9), (0.16, 0.5, 0.9), 0.4, strength=0.0, glow=1.0)

W_BODY = lambda u, v, p: W_TORSO(p)


def bone(pts, r, w, knob=1.5, n=6, seg=7):
    """Xương dài: thân thắt giữa, hai đầu phình."""
    return curve(pts, [r * knob, r, r * 0.85, r, r * knob], PALE, w, seg=seg, n=n)


armor = [torso(FLESH), ball((0, 0.004, 1.31), (0.184, 0.143, 0.15), MARROW, 'chest', seg=16, rings=9)]
armor += [curve([(0, 0.0, 1.5), (0, 0.01, 1.68)], [0.062, 0.055], FLESH, 'neck', seg=10, n=3)]
armor += rib_cage(PALE, 'chest', h=1.41, step=0.05, n=6, grow=0.022)
for k in (1, -1):  # xương đòn
    armor.append(bone([(k * 0.02, 0.13, 1.475), (k * 0.1, 0.12, 1.5), (k * 0.2, 0.03, 1.53)], 0.017, 'chest'))

# Sống lưng: đốt xương chồng lên nhau, khe tủy sáng, gai dài nhất ở ngang bả vai.
for i in range(10):
    z = 1.0 + i * 0.062
    y = -0.125 - 0.02 * math.sin(i / 9 * 3.14)
    w = W_TORSO(C((0, y, z)))
    armor += [ball((0, y, z), (0.042, 0.036, 0.024), PALE, w, seg=8, rings=5), ball((0, y - 0.004, z + 0.031), (0.027, 0.028, 0.012), LIT, w, seg=8, rings=4)]
    L = 0.1 + 0.3 * math.exp(-((i - 7) / 2.6) ** 2)
    armor.append(spike((0, y - 0.02, z), (0, y - 0.05 - L * 0.8, z + 0.03 + L * (0.35 + i * 0.09)), 0.03, PALE, w, bend=(0, -0.035, -0.045), seg=7, n=7))
    if i < 9:
        armor += [spike((k * 0.02, y, z), (k * (0.09 + 0.03 * math.sin(i)), y - 0.03, z + 0.02), 0.014, PALE, w, seg=5, n=3) for k in (1, -1)]

# Lồng sườn ngoài: ba cặp xương cong từ sống lưng vòng qua vai, mũi chĩa về trước.
for i, (z, out, up, fwd, r) in enumerate(((1.5, 0.33, 0.33, 0.12, 0.034), (1.4, 0.43, 0.2, 0.06, 0.032), (1.29, 0.42, 0.02, -0.06, 0.028))):
    arch = [curve([(0.03, -0.15, z), (out * 0.55, -0.3, z + up * 0.62), (out, -0.2, z + up), (out * 0.96, -0.02, z + up * 1.12), (out * 0.72, fwd, z + up * 1.02)], [r, r * 1.05, r * 0.85, r * 0.6, 0.002], PALE, 'chest', seg=7, n=11)]
    arch += [spike((out * 0.98, -0.2, z + up), (out * 1.22, -0.33, z + up + 0.13 - i * 0.05), r * 0.62, PALE, 'chest')]
    arch += [curve([(out * 0.3, -0.262, z + up * 0.36), (out * 0.62, -0.322, z + up * 0.72), (out * 0.9, -0.27, z + up * 0.96)], [0.006, 0.013, 0.005], LIT, 'chest', seg=5, n=8)]
    armor += both(arch)

# Vai: chỏm xương và hai phiến bả vai úp.
vai = [ball((0.2, -0.01, 1.51), (0.082, 0.1, 0.062), PALE, 'clav_R', seg=12, rings=7)]
vai += [spike((0.24, 0.0 + j * 0.07, 1.54), (0.34 + abs(j) * -0.02, 0.0 + j * 0.13, 1.62), 0.024, PALE, 'clav_R') for j in (-1, 0, 1)]
vai += [curve([(0.17, -0.01, 1.47), (0.28, -0.015, 1.385), (0.4, -0.02, 1.27)], [0.094, 0.08, 0.071], FLESH, W_ARM, seg=12, n=7)]
vai += [bone([(0.245, 0.06, 1.44), (0.31, 0.066, 1.37), (0.385, 0.052, 1.295)], 0.024, 'arm_R'), curve([(0.26, 0.082, 1.43), (0.37, 0.078, 1.32)], [0.006, 0.006], LIT, 'arm_R', seg=4, n=3)]
vai += [bone([(0.4, x, 1.27 + z), (0.49, x + 0.01, 1.185 + z), (0.575, x * 0.5 + 0.01, 1.1 + z * 0.5)], 0.021, 'fore_R') for x, z in ((0.05, 0.02), (-0.055, 0.015), (0.0, 0.055))]
vai += [curve([(0.39, -0.02, 1.28), (0.48, 0, 1.19), (0.575, 0.01, 1.097)], [0.064, 0.06, 0.047], MARROW, 'fore_R', seg=10, n=4)]
vai += [spike((0.42, -0.07, 1.27), (0.42 + 0.02 * i, -0.24 + i * 0.05, 1.42 - i * 0.12), 0.026 - i * 0.005, PALE, 'fore_R', bend=(0, -0.03, -0.01), seg=7, n=5) for i in range(2)]
# Chân: xương đùi, bánh chè, xương ống nằm ngoài lớp thịt tối.
vai += [curve([(0.09, 0, 0.98), (0.11, 0.02, 0.74), (0.115, 0.035, 0.52)], [0.112, 0.098, 0.074], FLESH, W_LEG, seg=12, n=6)]
vai += [bone([(0.105, 0.1, 0.9), (0.118, 0.112, 0.72), (0.118, 0.1, 0.56)], 0.03, 'thigh_R'), curve([(0.108, 0.13, 0.86), (0.12, 0.138, 0.72), (0.12, 0.128, 0.62)], [0.004, 0.009, 0.004], LIT, 'thigh_R', seg=5, n=4)]
vai += [ball((0.118, 0.105, 0.51), (0.06, 0.042, 0.062), PALE, 'shin_R', seg=10, rings=6), spike((0.118, 0.13, 0.52), (0.118, 0.24, 0.64), 0.026, PALE, 'shin_R')]
vai += [bone([(0.12, 0.108, 0.47), (0.123, 0.09, 0.3), (0.127, 0.066, 0.13)], 0.03, 'shin_R')]
vai += [bone([(0.12 + k * 0.066, 0.05, 0.46), (0.123 + k * 0.07, 0.03, 0.3), (0.127 + k * 0.058, 0.015, 0.14)], 0.019, 'shin_R') for k in (1, -1)]
armor += both(vai)

# Hông: chậu xương xòe, vải liệm rách thành từng dải để lộ chân.
armor += both([curve([(0.02, 0.15, 0.96), (0.13, 0.13, 1.0), (0.215, 0.02, 1.07), (0.15, -0.12, 1.05), (0.03, -0.15, 1.0)], [0.024, 0.04, 0.05, 0.038, 0.02], PALE, 'hips', seg=8, n=14, flat=0.55)])
armor += skull((0, 0.165, 1.03), 0.058, 'hips', eyes=LIT, tris=360, jaw=False)
for a, b, hem, t in ((36, 62, 0.42, 0.22), (74, 104, 0.24, 0.26), (120, 172, 0.12, 0.26), (186, 236, 0.16, 0.26), (254, 288, 0.26, 0.24), (300, 325, 0.44, 0.2)):
    armor += coat(SHROUD, a, b, hem, t, 0.02, folds=11, nu=10, nv=7, top=1.08)
armor += coat(SHROUD, -11, 11, 0.4, 0.2, 0.012, nu=6, nv=8, top=1.02)
armor += [cowl(SHROUD, 0.215, 1.4, 0.055)]

# ---------- mặt nạ sương cốt ----------
H = 'head'


def mask(u, v, grow=0.0):
    a = (u * 2 - 1) * 1.55
    w = lib.lerp_list([0.088, 0.112, 0.114, 0.1, 0.07, 0.03], v) + grow
    ridge = 0.03 * max(0, 1 - abs(u * 2 - 1) * 3.2)
    brow = 0.016 * math.exp(-((v - 0.36) / 0.09) ** 2)
    return C((math.sin(a) * w, 0.05 + math.cos(a) * (0.085 + w * 0.38 + brow + grow) + ridge * (0.5 + v), 1.875 - 0.34 * v))


armor += [grid(18, 10, mask, PALE, H), ball((0, 0.01, 1.745), (0.105, 0.112, 0.125), FLESH, H, seg=12, rings=8)]


def crown(u, v):
    """Chỏm sọ khép kín từ đỉnh xuống gáy; u đi ngược để mặt lưới quay ra ngoài."""
    a, k = (0.5 - u) * 3.6, math.sin(min(1, v * 1.7) * math.pi / 2)
    return C((math.sin(a) * 0.118 * k, 0.02 - math.cos(a) * 0.135 * k, 1.93 - 0.1 * (1 - math.cos(min(1, v * 1.7) * math.pi / 2)) - 0.2 * max(0, v - 0.45) - 0.03 * abs(math.sin(u * 9.42)) * max(0, v - 0.6) / 0.4))


armor += [grid(16, 8, crown, PALE, H)]
for k in (1, -1):  # khe mắt xếch, vệt tủy chảy dọc má
    q = [mask(0.5 + k * x, y, 0.004) for x, y in ((0.09, 0.485), (0.2, 0.44), (0.32, 0.37))]
    armor.append(tube(q, [0.008, 0.017, 0.004], LIT, H, seg=6, n=7))
    armor.append(tube([mask(0.5 + k * x, y, 0.001) for x, y in ((0.17, 0.52), (0.15, 0.66), (0.18, 0.8))], [0.006, 0.005, 0.002], LIT, H, seg=4, n=6))
    armor += [ball((k * 0.02 * (j + 0.5), 0.142, 1.555), (0.008, 0.01, 0.024), PALE, H, seg=5, rings=4) for j in range(3)]
# Mào gai vuốt ngược: dáng đầu dài về sau thay cho mũ trùm.
for j, (x, f, z, L, up) in enumerate(((0, 0.1, 1.87, 0.34, 0.24), (0.05, 0.08, 1.865, 0.36, 0.17), (0.088, 0.05, 1.835, 0.36, 0.08), (0.108, 0.03, 1.78, 0.3, -0.01))):
    row = [curve([(x, f, z), (x * 1.5, f - L * 0.42, z + up * 0.75), (x * 2.1, f - L, z + up)], [0.036, 0.029, 0.002], PALE, H, seg=7, n=8, flat=0.75)]
    armor += both(row) if x else row
armor += both([curve([(0.1, 0.05, 1.8), (0.21, 0.02, 1.83), (0.26, 0.07, 1.96), (0.2, 0.13, 2.1)], [0.034, 0.03, 0.02, 0.002], PALE, H, seg=8, n=10)])

# ---------- hái ghép từ đốt sống và nanh ----------
weapon = [shaft([(0, -0.02, -1.0), (0, 0.02, -0.45), (0, -0.01, 0.1), (0, -0.05, 0.6), (0, 0, 1.12)], [0.014, 0.02, 0.018, 0.016, 0.02], PALE, seg=8, n=18)]
for i in range(12):
    z = 0.17 + i * 0.081
    y = -0.05 * math.sin(z / 1.1 * math.pi)
    s = 0.8 + i * 0.02
    weapon += [ellipsoid(wp((0, y, z)), (0.036 * s, 0.038 * s, 0.027), PALE, 'weapon', seg=7, rings=5), ellipsoid(wp((0, y, z + 0.04)), (0.025, 0.025, 0.014), LIT, 'weapon', seg=6, rings=3)]
    weapon += [shaft([(0, y - 0.02, z), (0, y - 0.08 * s, z + 0.012), (0, y - 0.13 * s, z + 0.05)], [0.016, 0.012, 0.002], PALE, seg=5, n=3)]
for i in range(4):
    z = -0.98 + i * 0.055
    weapon += [ellipsoid(wp((0, -0.02, z)), (0.032, 0.032, 0.02), PALE, 'weapon', seg=8, rings=5)]
weapon += [shaft([(0, -0.02, -1.0), (0, 0.01, -1.14), (0, -0.03, -1.3)], [0.026, 0.02, 0.002], PALE, seg=6, n=5)]
OUT_, IN_ = [(0, -0.14, 1.14), (0, 0.36, 1.46), (0, 0.92, 1.3), (0, 1.3, 0.66)], [(0, 0.03, 0.96), (0, 0.38, 1.2), (0, 0.84, 1.05), (0, 1.3, 0.64)]
weapon += blade(OUT_, IN_, 0.075, PALE, n=20, jag=0.02)
a, b = lib.bezier([V(p) for p in OUT_], 20), lib.bezier([V(p) for p in IN_], 20)
for s in (1, -1):  # rãnh tủy giữa thân lưỡi
    weapon.append(shaft([tuple(a[i].lerp(b[i], 0.45) + V((s * 0.032 * (1 - i / 20 * 0.75), 0, 0))) for i in range(1, 19)], [0.006, 0.014, 0.012, 0.003], LIT, seg=5, n=20))
for i in range(2, 17, 2):  # nanh mọc dọc mép cắt
    p, d = b[i], (b[i] - a[i]).normalized()
    q = p + d * (0.13 - i * 0.004) + V((0, 0.03, 0))
    weapon.append(shaft([tuple(p - d * 0.04), tuple(p.lerp(q, 0.5) + V((0, 0.012, 0))), tuple(q)], [0.026, 0.019, 0.002], PALE, seg=6, n=4))
for i, (y, L) in enumerate(((0.0, 0.2), (0.24, 0.2), (0.5, 0.17))):
    k = 3 + i * 4
    weapon.append(shaft([tuple(a[k] + V((0, 0, -0.03))), tuple(a[k] + V((0, -0.05, L * 0.55))), tuple(a[k] + V((0, -0.16, L)))], [0.034, 0.025, 0.002], PALE, seg=7, n=5))
weapon += [shaft([(0, 0.0, 1.06), (0, -0.2, 1.16), (0, -0.4, 1.06), (0, -0.46, 0.9)], [0.05, 0.036, 0.02, 0.002], PALE, seg=8, n=9)]
weapon += skull((0.625, 0.06, 2.15), 0.085, 'weapon', eyes=LIT, tris=420, jaw=False)
finish_outfit(armor, weapon)
