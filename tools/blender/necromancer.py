"""Tử Linh Sư: thân, hai bộ giáp, hai lưỡi hái. Chạy: npm run models"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
from necromancer_clips import make_clips

body = legs() + arms() + skull((0, 0.045, 1.725), 0.128, 'head', tris=900)


# ---------- giáp Thường: Áo Choàng Tang ----------
armor0 = [torso(LEATHER), cowl(CLOTH), *hood(CLOTH), *belt(LEATHER, IRON, 0.02), pouch(0.16, 0.06, 0.97), pouch(-0.17, 0.02, 0.98, 0.8)]
armor0 += coat(CLOTH, 30, 176, 0.24, 0.16, 0.022) + coat(CLOTH, 184, 330, 0.24, 0.16, 0.022)
armor0 += coat(LEATHER, -21, 21, 0.5, 0.05, 0.012, nu=8, nv=7)
armor0 += [curve([(0.13, 0.1, 1.44), (0, 0.158, 1.27), (-0.14, 0.09, 1.1)], [0.016, 0.016], LEATHER, lambda u, v, p: W_TORSO(p), seg=6, n=10, flat=0.5)]
armor0 += skull((-0.02, 0.15, 1.3), 0.042, 'chest', tris=260, jaw=False)
# Một vai mang sọ dê, vai kia để trần: dáng lệch dễ nhận ra.
SH = 'clav_R'
armor0 += [ball((0.225, -0.01, 1.5), (0.085, 0.1, 0.06), LEATHER, SH, seg=12, rings=7)]
armor0 += skull((0.235, 0.035, 1.55), 0.075, SH, tris=500, yaw=25, jaw=False, horns=True)
armor0 += [spike((0.12 + i * 0.05, -0.1, 1.5), (0.13 + i * 0.09, -0.2, 1.68 - i * 0.05), 0.016, BONE, SH) for i in range(3)]


# ---------- giáp Huyền Thoại: Tấm Liệm Vua Chết ----------
armor3 = [torso(CLOTH_K), cowl(CLOTH_K, 0.25, 1.36), *hood(CLOTH_K, peak=0.05), *belt(GOLD, GOLD, 0.024)]
armor3 += coat(CLOTH_K, 26, 176, 0.12, 0.2, 0.026, trim=GOLD) + coat(CLOTH_K, 184, 334, 0.12, 0.2, 0.026, trim=GOLD)
armor3 += coat(LINING, -20, 20, 0.34, 0.06, 0.014, nu=8, nv=8, trim=GOLD)
armor3 += cape(LINING, 0.1, 0.24, 1.25, trim=GOLD)
armor3 += rib_cage(BONE, 'chest', grow=0.012)
armor3 += [ball((0, 0.135, 1.34), (0.05, 0.04, 0.07), GLOW, 'chest', seg=10, rings=8)]
armor3 += skull((0, 0.16, 1.055), 0.062, 'hips', tris=420, horns=True)
# Vương miện xương quanh mũ trùm.
for i in range(9):
    a = math.radians(-104 + i * 26)
    h = 0.15 + 0.12 * math.cos(a) ** 2 + (0.04 if i % 2 == 0 else 0)
    b = (math.sin(a) * 0.15, math.cos(a) * 0.13 + 0.0, 1.87 - 0.03 * abs(math.sin(a)))
    armor3.append(spike(b, (b[0] * 1.35, b[1] * 1.35 - 0.02, b[2] + h), 0.02, GOLD if i % 2 else BONE, 'head', bend=(b[0] * 0.18, b[1] * 0.18, 0)))
armor3 += [tube([C((math.sin(a) * 0.158, math.cos(a) * 0.14, 1.868 - 0.03 * abs(math.sin(a)))) for a in [math.radians(x) for x in range(-112, 113, 28)]], [0.016, 0.016], GOLD, 'head', seg=6, n=16, flat=0.7)]
pad = []
for i in range(3):  # ba phiến úp chồng nhau quanh vai
    c, tilt, k = V((0.215 + i * 0.034, -0.012, 1.475 - i * 0.05)), math.radians(18 + i * 24), 1 - i * 0.06

    def dome(u, v, c=c, tilt=tilt, k=k):
        a, b = u * 2 * math.pi, v * 1.25
        x, y, z = math.sin(b) * math.cos(a) * 0.115 * k, math.sin(b) * math.sin(a) * 0.14 * k, math.cos(b) * 0.1 * k
        return C((c.x + x * math.cos(tilt) + z * math.sin(tilt), c.y + y, c.z + z * math.cos(tilt) - x * math.sin(tilt)))
    pad.append(grid(14, 5, dome, IRON, 'clav_R' if i == 0 else 'arm_R', closed=True))
    pad.append(tube([dome(x / 14, 1.0) for x in range(15)], [0.0085, 0.0085], GOLD, 'clav_R' if i == 0 else 'arm_R', seg=5, n=20))
pad += skull((0.29, 0.13, 1.5), 0.075, 'clav_R', tris=520, yaw=30, jaw=True)
for i, (b, t, r) in enumerate([((0.2, -0.03, 1.58), (0.27, -0.1, 1.98), 0.034), ((0.27, -0.03, 1.56), (0.43, -0.1, 1.9), 0.032), ((0.32, -0.02, 1.52), (0.56, -0.08, 1.74), 0.028), ((0.22, -0.1, 1.55), (0.3, -0.3, 1.78), 0.026)]):
    pad.append(spike(b, t, r, BONE, 'clav_R', bend=(0.05, 0.0, -0.02), seg=7, n=7))
pad += [curve([(0.4, -0.05, 1.3), (0.48, -0.03, 1.22), (0.565, -0.01, 1.12)], [0.062, 0.066, 0.05], IRON, 'fore_R', seg=9, n=5)]
pad += [spike((0.44 + i * 0.05, -0.06, 1.28 - i * 0.06), (0.52 + i * 0.05, -0.17, 1.33 - i * 0.06), 0.018, BONE, 'fore_R') for i in range(3)]
armor3 += both(pad)
for i in range(4):  # rune chạy dọc thắt lưng xuống hai vạt áo
    for k in (1, -1):
        a = 37 if k > 0 else 323
        z = 0.88 - i * 0.15
        p = C(coat_point(a, z, 0.03))
        armor3.append(Part([p + C((k * dx, 0.0, dz)) for dx, dz in ((0, 0.045), (0.02, 0), (0, -0.045), (-0.02, 0))], [(0, 1, 2, 3)], GLOW, coat_weights(a, z)))


def common_shaft(mat, wrap):
    out = [shaft([(0, -0.02, -1.0), (0, 0.035, -0.45), (0, -0.01, 0.1), (0, -0.05, 0.6), (0, 0.0, 1.08)], [0.019, 0.022, 0.021, 0.023, 0.028], mat, seg=8, n=18)]
    for z0 in (-0.5, 0.0):
        for i in range(6):
            z = z0 - 0.07 + i * 0.028
            y = 0.035 * math.exp(-((z + 0.45) / 0.3) ** 2) - 0.012 * max(0, 1 - abs(z) / 0.3)
            out.append(shaft([(math.sin(k) * 0.024, y + math.cos(k) * 0.024, z + 0.004 * k / 6.28) for k in [x / 6 * 6.283 for x in range(7)]], [0.008, 0.008], wrap, seg=4, n=8))
    return out


weapon0 = common_shaft(WOOD, LEATHER)
weapon0 += blade([(0, -0.1, 1.1), (0, 0.35, 1.25), (0, 0.8, 1.12), (0, 1.12, 0.72)], [(0, 0.02, 0.96), (0, 0.36, 1.09), (0, 0.74, 0.98), (0, 1.12, 0.71)], 0.045, STEEL)
weapon0 += [bevel_box(wp((0, 0, 1.05)), (0.06, 0.1, 0.15), IRON, 'weapon'), shaft([(0, -0.02, -0.96), (0, -0.02, -1.12)], [0.026, 0.004], IRON, seg=6, n=2)]
weapon0 += [shaft([(0, -0.06, 1.08), (0, -0.16, 1.1), (0, -0.27, 1.03)], [0.03, 0.022, 0.003], IRON, seg=6, n=5)]

weapon3 = common_shaft(BONE, GOLD)
for i in range(9):  # cán ghép từ đốt sống
    z = 0.2 + i * 0.095
    y = -0.05 * math.sin(max(0, z) / 1.08 * math.pi)
    weapon3 += [ellipsoid(wp((0, y, z)), (0.036, 0.036, 0.032), BONE, 'weapon', seg=8, rings=5),
                shaft([(0, y - 0.02, z), (0, y - 0.06, z - 0.01), (0, y - 0.095, z - 0.045)], [0.016, 0.012, 0.002], BONE, seg=5, n=3)]
weapon3 += blade([(0, -0.16, 1.14), (0, 0.4, 1.42), (0, 1.0, 1.24), (0, 1.38, 0.62)], [(0, 0.0, 0.94), (0, 0.4, 1.14), (0, 0.88, 1.0), (0, 1.38, 0.6)], 0.06, STEEL, n=20, edge=GLOW, jag=0.035)
weapon3 += blade([(0, 0.02, 1.2), (0, -0.3, 1.36), (0, -0.62, 1.2)], [(0, -0.02, 1.02), (0, -0.28, 1.2), (0, -0.62, 1.19)], 0.045, STEEL, n=10, edge=GLOW)
weapon3 += skull((0.625, 0.055, 2.12), 0.1, 'weapon', tris=600, horns=True)
weapon3 += [spike((0.625, 0.12 + i * 0.2, 2.33 + 0.07 * math.sin(i * 1.1)), (0.625, 0.02 + i * 0.2, 2.5 + 0.05 * math.sin(i * 1.1)), 0.024, BONE, 'weapon') for i in range(4)]
weapon3 += [shaft([(0, -0.02, -0.98), (0, 0.0, -1.1), (0, -0.02, -1.3)], [0.034, 0.03, 0.003], GOLD, seg=6, n=4)]

finish({'body': body, 'armor0': armor0, 'armor3': armor3, 'weapon0': weapon0, 'weapon3': weapon3}, make_clips)
