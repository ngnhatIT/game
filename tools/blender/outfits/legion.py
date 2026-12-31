"""Quân Đoàn Câm: giáp tấm vuông nặng, mũ trụ kín mặt có mào dọc, cờ hiệu rách cắm sau lưng, đại đao cán dài."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _a import *

PLATE = material('plate', (0.17, 0.22, 0.29), (0.09, 0.12, 0.17), 0.42, 0.85, bump='hammer', scale=34, strength=0.22, edge=(0.62, 0.72, 0.8), edge_amt=0.9, rough2=0.3)
JADE = material('jade', (0.05, 0.36, 0.36), (0.03, 0.22, 0.24), 0.5, 0.6, bump='hammer', scale=50, strength=0.2, edge=(0.22, 0.6, 0.57), edge_amt=0.8)
NAVY = material('navy', (0.012, 0.075, 0.1), (0.008, 0.045, 0.065), 0.9, bump='weave', scale=45, strength=0.4, edge=(0.08, 0.24, 0.28), edge_amt=0.6)
PLUME = material('plume', (0.02, 0.2, 0.22), (0.01, 0.1, 0.13), 0.9, scale=60, strength=0.8, edge=(0.12, 0.5, 0.5), edge_amt=0.7)
MAIL = material('mail', (0.09, 0.1, 0.12), (0.05, 0.055, 0.07), 0.5, 0.8, bump='hammer', scale=95, strength=0.9)
GLYPH = material('glyph', (0.4, 0.9, 0.88), (0.4, 0.9, 0.88), 0.4, strength=0.0, glow=1.0)
BLADE = material('dao', (0.5, 0.56, 0.62), (0.3, 0.35, 0.42), 0.28, 1.0, bump='crack', scale=20, strength=0.12, rough2=0.4)

scuffed(PLATE, (0.5, 0.58, 0.66), (0.035, 0.038, 0.042))
for _z, _n in ((1.815, 0), (1.665, 9), (1.365, 11), (1.2, 11), (0.88, 14), (0.3, 5)):  # đường ghép tấm ở mũ, ngực, váy, ống chân
    plated(PLATE, _z, (0.012, 0.016, 0.022), (0.42, 0.5, 0.56), _n)
scuffed(BLADE, (0.75, 0.8, 0.85), (0.1, 0.11, 0.12), 0.8)
patches(JADE, 9, 0.5, 0.62, (0.02, 0.1, 0.1))  # đồng gỉ sẫm từng mảng

muddy(creased(NAVY, 14, (0.003, 0.02, 0.03), 1.0, 0.8), 0.62, (0.05, 0.045, 0.035), 0.3)
_huy = [[(0, 2.1), (0, 1.5)], [(-0.12, 2.0), (-0.12, 1.82), (0, 1.62), (0.12, 1.82), (0.12, 2.0)], [(-0.07, 1.92), (0.07, 1.92)], [(-0.2, 2.13), (0.2, 2.13)], [(-0.2, 1.4), (-0.1, 1.33), (0, 1.4), (0.1, 1.33), (0.2, 1.4)]]
stitched(NAVY, [[(x - 0.2, z) for x, z in q] for q in _huy], 0.012, (0.16, 0.5, 0.48), (-0.45, 0.05), (1.25, 2.2), 0.1)  # huy hiệu thêu vào cờ


def line(pts, r, w, mat=GLYPH):
    return tube([C(p) for p in pts], [r, r], mat, w, seg=5, n=max(1, 2 * (len(pts) - 1)))


# Mũ trụ kín mặt, sống mũi nhô, khe mắt sáng
helm_prof = [(0.004, 1.955), (0.075, 1.945), (0.125, 1.9), (0.148, 1.83), (0.152, 1.75), (0.15, 1.66), (0.142, 1.585), (0.165, 1.565)]


def helm(u, v):
    i, a = round(v * (len(helm_prof) - 1)), u * 2 * math.pi
    r, z = helm_prof[i]
    s, c = math.sin(a), math.cos(a)
    keel = 0.035 * max(0, c) ** 8 * min(1, i / 3)
    sq = lambda x: math.copysign(abs(x) ** 0.8, x)
    return C((sq(s) * r, sq(c) * r * 1.12 + keel + 0.025, z - 0.03 * max(0, c) ** 6 * (i >= 6)))


armor = outward(grid(24, len(helm_prof) - 1, helm, PLATE, 'head', closed=True))


def slit(lo, hi, out, mat):  # dải ôm mặt mũ: góc 6 tới 40 độ, xếch lên phía thái dương
    def fn(u, v):
        a = 6 + 34 * u
        z = 1.725 + 0.022 * u + lo + (hi - lo) * v
        p = V(helm(a / 360, 4 / 7)).lerp(V(helm(a / 360, 5 / 7)), max(0, (1.75 - z) / 0.09))
        d = V((p.x, p.y + 0.025, 0)).normalized()
        return V((p.x, p.y, z)) + d * out
    return grid(6, 1, fn, mat, 'head')


armor += both([slit(-0.02, 0.03, 0.004, SHADOW), slit(-0.004, 0.014, 0.008, GLYPH)])
armor += slab([(-0.012, -0.12), (0.012, -0.12), (0.018, 0.0), (0.03, 0.2), (-0.03, 0.2), (-0.018, 0.0)], 0.026, JADE, 'head', (0, 0.226, 1.72), bevel=0.005, pitch=3)
armor += both([ball((0.04 + 0.022 * i, 0.208 - 0.016 * i, 1.675 - 0.024 * j), 0.0065, SHADOW, 'head', seg=5, rings=3) for i in range(3) for j in range(3)])
armor += [tube([helm(i / 16, 1) for i in range(17)], [0.012, 0.012], JADE, 'head', seg=5, n=24)]


def crest(u, v):  # mào lông cứng chạy dọc từ trán ra gáy
    a = math.radians(38 + 118 * u)  # dừng ở đỉnh gáy, không thò qua cờ
    k = [0, 0.55, 1, 1, 0.55, 0][round(v * 6) % 6]
    wide = [0.024, 0.036, 0.022, -0.022, -0.036, -0.024][round(v * 6) % 6]
    tall = (0.13 + 0.12 * math.sin(math.pi * min(1, u * 1.15 + 0.12)) + 0.018 * (round(u * 26) % 2)) * k
    r = 0.15 + tall
    return C((wide, 0.02 + math.cos(a) * r * 1.1, 1.8 + math.sin(a) * r))


armor += outward(grid(6, 26, lambda u, v: crest(v, u), PLUME, 'head', closed=True))
armor += [tube([C((0, 0.02 + math.cos(a) * 0.172, 1.8 + math.sin(a) * 0.158)) for a in [math.radians(34 + 13 * i) for i in range(11)]], [0.034, 0.034], JADE, 'head', seg=6, n=18, flat=0.6)]

# Thân giáp hộp
chest_prof = [(0.165, 1.1), (0.175, 1.17), (0.205, 1.24), (0.225, 1.34), (0.215, 1.43), (0.16, 1.5), (0.12, 1.53)]
W_BODY = lambda u, v, p: W_TORSO(p)


def cuirass(u, v):
    i, a = round(v * (len(chest_prof) - 1)), u * 2 * math.pi
    r, z = chest_prof[i]
    s, c = math.sin(a), math.cos(a)
    sq = lambda x: math.copysign(abs(x) ** 0.72, x)
    return C((sq(s) * r, sq(c) * r * 0.8 + 0.03 * max(0, c) ** 6, z))


armor += [torso(MAIL)] + outward(grid(24, len(chest_prof) - 1, cuirass, PLATE, W_BODY, closed=True))
armor += [tube([cuirass(i / 24, 0) for i in range(25)], [0.014, 0.014], JADE, W_BODY, seg=5, n=30)]
armor += [lathe([(r, z), (r + 0.012, z - 0.05)], PLATE, W_BODY, seg=20, square=0.8, sy=0.82) for r, z in ((0.172, 1.125), (0.18, 1.085))]
armor += [lathe([(0.17, 1.47), (0.15, 1.53), (0.165, 1.6)], PLATE, 'chest', seg=18, sy=0.95), tube([C((math.sin(a) * 0.165, math.cos(a) * 0.157, 1.6)) for a in [i / 14 * 6.2832 for i in range(15)]], [0.011, 0.011], JADE, 'chest', seg=5, n=20)]
# Dấu quân đoàn trên ngực: khiên câm, một vạch bịt miệng
armor += [line([(0, 0.223, 1.43), (0, 0.232, 1.24)], 0.008, 'chest')] + both([line([(0.0, 0.232, 1.25), (0.075, 0.208, 1.33), (0.075, 0.2, 1.42)], 0.008, 'chest')])

arm_kit = sleeve(MAIL, 0.012, MAIL)
arm_kit += [curve([(0.43, -0.017, 1.24), (0.5, 0.0, 1.17), (0.575, 0.008, 1.095)], [0.095, 0.084, 0.075], PLATE, 'fore_R', seg=8, n=4), curve([(0.55, 0.005, 1.12), (0.578, 0.008, 1.092)], [0.088, 0.09], JADE, 'fore_R', seg=8, n=1)]
arm_kit += outward(ball((0.4, -0.035, 1.27), (0.082, 0.085, 0.08), PLATE, 'fore_R', seg=10, rings=6)) + [crystal((0.42, -0.08, 1.27), (0.5, -0.2, 1.33), 0.04, PLATE, 'fore_R', seg=4, waist=0.2)]
# Vai: ba lá vuông xếp lớp, lá trên có gờ chắn cổ
arm_kit += dome((0.265, -0.01, 1.47), (0.165, 0.19, 0.12), 14, PLATE, 'clav_R', JADE, square=0.6, rim=0.012)
arm_kit += dome((0.315, -0.012, 1.4), (0.145, 0.172, 0.11), 30, PLATE, 'arm_R', JADE, square=0.6, rim=0.01)
arm_kit += dome((0.355, -0.015, 1.335), (0.125, 0.15, 0.1), 40, PLATE, 'arm_R', JADE, square=0.6, rim=0.01)
arm_kit += slab([(-0.15, 0), (0.14, 0), (0.17, 0.13), (0.1, 0.17), (-0.12, 0.19), (-0.18, 0.12)], 0.026, PLATE, 'clav_R', (0.215, -0.01, 1.53), face=JADE, yaw=82, pitch=-14, bevel=0.01)
arm_kit += outward(*[ball((0.3 + 0.03 * j, f, 1.568 - 0.012 * j), 0.017, JADE, 'clav_R', seg=6, rings=4) for f in (-0.12, 0.1) for j in range(2)])
# Ống chân
arm_kit += [curve([(0.117, 0.03, 0.5), (0.122, -0.01, 0.3), (0.126, -0.015, 0.1)], [0.092, 0.088, 0.076], PLATE, 'shin_R', seg=8, n=4), curve([(0.125, -0.015, 0.13), (0.126, -0.015, 0.09)], [0.088, 0.088], JADE, 'shin_R', seg=8, n=1)]
arm_kit += outward(ball((0.118, 0.085, 0.53), (0.082, 0.075, 0.09), PLATE, 'shin_R', seg=8, rings=5)) + outward(bevel_box(C((0.133, 0.06, 0.05)), (0.125, 0.29, 0.09), PLATE, 'foot_R', b=0.35))
armor += both(arm_kit)

# Hông: váy ngắn, sáu phiến vuông hai tầng
armor += coat(NAVY, 0, 360, 0.36, 0.1, 0.012, folds=12, nu=36, nv=6)
armor += [*belt(PLATE, JADE, 0.03)]
for a0, a1 in ((14, 60), (64, 112), (118, 176), (184, 242), (248, 296), (300, 346)):
    armor += tasset(a0 + 3, a1 - 3, 0.8, 0.52, 0.03, PLATE, JADE) + tasset(a0, a1, 1.04, 0.76, 0.045, PLATE, JADE)
armor += tasset(-12, 12, 1.02, 0.4, 0.05, NAVY, JADE, point=0.08)
armor += [Part([C(coat_point(k * 5, z, 0.08)) for k, z in ((-1, 0.72), (0, 0.8), (1, 0.72), (0, 0.6))], [(0, 1, 2, 3)], GLYPH, pinned(0, 0.71))]

# Cờ hiệu sau lưng, lệch trái cho tay phải vung
FX, FT, FY = -0.2, 2.2, -0.45  # cán ngả ra sau, cờ treo hẳn sau mào mũ
armor += [curve([(FX, -0.2, 1.08), (FX, -0.34, 1.7), (FX, FY - 0.02, 2.34)], [0.02, 0.018, 0.016], JADE, 'chest', seg=7, n=4), curve([(FX - 0.27, FY, FT), (FX + 0.27, FY, FT)], [0.015, 0.015], JADE, 'chest', seg=6, n=2)]
armor += [crystal((FX, FY - 0.02, 2.32), (FX, FY - 0.05, 2.52), 0.04, PLATE, 'chest', seg=4, waist=0.3)] + [bevel_box(C((FX, y, z)), (0.09, 0.05, 0.05), PLATE, 'chest') for y, z in ((-0.2, 1.16), (-0.25, 1.4))]


def flag(u, v):
    x = u * 2 - 1
    torn = 0.3 * (0.5 + 0.5 * math.sin(u * 23 + math.sin(u * 9) * 4)) * (0.35 + 0.65 * abs(x))
    z = FT - v * (FT - 0.72 - torn)
    k = max(0, (1.7 - z) / 1.0)
    return C((FX + x * 0.235 * (1 - 0.06 * v), FY - 0.012 - 0.02 * k ** 0.8 + 0.03 * math.sin(x * 6 + v * 5) * min(1, v * 3), z))


armor += [grid(12, 16, flag, NAVY, cape_weights)]
armor += [grid(1, 16, lambda u, v, e=e: flag(abs(e - u * 0.08), v) + C((0, -0.007, 0)), JADE, cape_weights) for e in (0.0, 1.0)]

weapon = pole(PLATE, NAVY, 0.024, 1.0)
weapon += [shaft([(0, 0, 0.74), (0, 0, 0.8), (0, 0, 0.92), (0, 0, 0.98)], [0.026, 0.045, 0.036, 0.05], JADE, seg=8, n=6), bevel_box(wp((0, 0.02, 0.98)), (0.075, 0.2, 0.06), JADE, 'weapon')]
weapon += cleaver([(0, -0.055, 0.98), (0, -0.075, 1.18), (0, -0.05, 1.36), (0, 0.06, 1.51)], [(0, 0.12, 0.96), (0, 0.24, 1.12), (0, 0.27, 1.32), (0, 0.07, 1.525)], 0.05, BLADE, GLYPH, n=14, ends=(1, 0.45))
weapon += cleaver([(0, -0.07, 1.06), (0, -0.075, 1.12), (0, -0.07, 1.2)], [(0, -0.24, 1.2), (0, -0.2, 1.24), (0, -0.09, 1.26)], 0.035, BLADE, BLADE, n=6)
weapon += [shaft([(0.02 * k, 0.02, 1.04), (0.021 * k, 0.0, 1.2), (0.017 * k, 0.03, 1.36)], [0.009, 0.007], GLYPH, seg=4, n=6) for k in (1, -1)]
for i in range(4):  # tua vải dưới lưỡi
    a = i * 1.6 + 0.5
    weapon.append(grid(2, 4, lambda u, v, a=a, i=i: wp((math.cos(a) * (0.035 + 0.05 * v) + (u - 0.5) * 0.045 * math.sin(a), math.sin(a) * (0.035 + 0.05 * v) - (u - 0.5) * 0.045 * math.cos(a), 0.78 - (0.22 + 0.04 * i) * v)), NAVY, 'weapon'))
weapon += [crystal(tuple(p), tuple(q), 0.034, PLATE, 'weapon', seg=6, waist=0.25, o=O) for p, q in (((0, 0, -0.97), (0, 0, -1.12)),)]
finish_outfit(armor, weapon, 82)
