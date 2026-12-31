"""Thầy Thuốc Dịch Hạch: mỏ quạ, mũ rộng vành, áo da dài, bình thuốc sáng và lư hương."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _a import *

HIDE = material('hide', (0.062, 0.036, 0.02), (0.032, 0.019, 0.012), 0.5, bump='hammer', scale=48, strength=0.3, edge=(0.3, 0.18, 0.09), edge_amt=0.75)
PATCH = material('patch', (0.15, 0.09, 0.045), (0.09, 0.055, 0.03), 0.75, bump='weave', scale=50, strength=0.45, edge=(0.36, 0.24, 0.12), edge_amt=0.7)
muddy(braid(patches(creased(HIDE, 13, (0.011, 0.006, 0.004), 0.98), 5, 0.56, 0.7, (0.1, 0.062, 0.03)), 0.4, 0.006, (0.34, 0.21, 0.08), 34, 0.016), 0.36, (0.115, 0.09, 0.055), 0.26)  # da sờn từng mảng, chỉ khâu, gấu khô bùn
BLACK = material('blackhide', (0.02, 0.016, 0.014), (0.011, 0.009, 0.009), 0.45, bump='hammer', scale=60, strength=0.25, edge=(0.17, 0.12, 0.08), edge_amt=0.8)
BEAK = material('beak', (0.4, 0.29, 0.17), (0.22, 0.14, 0.08), 0.55, bump='hammer', scale=55, strength=0.3, edge=(0.62, 0.45, 0.26), edge_amt=0.8)
OCHRE = material('ochre', (0.3, 0.165, 0.025), (0.17, 0.085, 0.015), 0.92, bump='weave', scale=55, strength=0.4, edge=(0.5, 0.32, 0.1), edge_amt=0.5)
BRASS = material('brass', (0.52, 0.33, 0.1), (0.24, 0.17, 0.07), 0.4, 1.0, bump='hammer', scale=50, strength=0.25, edge=(0.95, 0.75, 0.4), edge_amt=0.7)
scuffed(BRASS, (0.8, 0.6, 0.3), (0.075, 0.085, 0.05), 0.8)
scuffed(BEAK, (0.55, 0.42, 0.26), (0.13, 0.085, 0.05), 0.7)
SERUM = material('serum', (0.5, 0.19, 0.012), (0.3, 0.09, 0.006), 0.12, bump='crack', scale=20, strength=0.1, glow=0.24)
GLASS = material('glass', (0.09, 0.06, 0.03), (0.05, 0.035, 0.02), 0.1, bump='crack', scale=20, strength=0.1, edge=(0.6, 0.45, 0.25), edge_amt=0.8)
LENS = material('lens', (1.0, 0.6, 0.12), (1.0, 0.6, 0.12), 0.2, strength=0.0, glow=1.0)


def ring(c, r, t, mat, w, axis='Z', n=16):
    m = {'Z': lambda a: (math.cos(a), math.sin(a), 0), 'Y': lambda a: (math.cos(a), 0, math.sin(a)), 'X': lambda a: (0, math.cos(a), math.sin(a))}[axis]
    return curve([tuple(x + r * k for x, k in zip(c, m(i / 12 * 2 * math.pi))) for i in range(13)], [t, t], mat, w, seg=5, n=n)


def vial(c, s, w, lie=0):
    """Bình thuốc: thân thủy tinh sáng, nút và đai đồng."""
    d = V((math.sin(math.radians(lie)), 0, math.cos(math.radians(lie))))
    at = lambda k: tuple(V(c) + d * k * s)
    return [curve([at(-0.06), at(-0.05), at(-0.01), at(0.012)], [0.028 * s, 0.036 * s, 0.036 * s, 0.036 * s], SERUM, w, seg=10, n=4),
            curve([at(0.012), at(0.026), at(0.045), at(0.06)], [0.036 * s, 0.034 * s, 0.018 * s, 0.015 * s], GLASS, w, seg=10, n=4),
            curve([at(0.055), at(0.085)], [0.021 * s, 0.018 * s], BRASS, w, seg=8, n=1)] + [curve([at(k), at(k + 0.012)], [0.039 * s, 0.039 * s], BRASS, w, seg=10, n=1) for k in (-0.066, 0.008)]


def chain(pts, w, n, r=0.012):
    path = lib.bezier([V(p) for p in pts], n)
    out = []
    for i, p in enumerate(path):
        out.append(ring(tuple(p), r, r * 0.28, BRASS, w(p) if callable(w) else w, 'X' if i % 2 else 'Y', n=7))
        return out


armor = [torso(HIDE)]
# Tay áo da dồn nếp ở bắp và khuỷu, hai đai siết, một miếng lót khuỷu.
_arm = [V(p) for p in ((0.17, -0.01, 1.47), (0.28, -0.015, 1.385), (0.4, -0.02, 1.27))]
sleeve = curve([tuple(p) for p in _arm], [0.1, 0.092, 0.102, 0.084, 0.097, 0.08, 0.095, 0.077, 0.09, 0.08], HIDE, W_ARM, seg=12, n=20)
straps = [curve([tuple(_arm[0].lerp(_arm[1], a)), tuple(_arm[0].lerp(_arm[1], a + 0.16))], [r, r], BLACK, W_ARM, seg=12, n=1) for a, r in ((0.62, 0.097),)] + [curve([(0.335, -0.018, 1.332), (0.352, -0.018, 1.316)], [0.094, 0.093], BLACK, W_ARM, seg=12, n=1),
          ball((0.29, 0.085, 1.405), (0.014, 0.012, 0.018), BRASS, 'arm_R', seg=6, rings=4), ball((0.39, -0.085, 1.27), (0.046, 0.03, 0.05), PATCH, 'arm_R', seg=8, rings=5)]
glove = [curve([(0.395, -0.022, 1.275), (0.41, -0.02, 1.26), (0.49, 0, 1.18), (0.575, 0.01, 1.095)], [0.098, 0.096, 0.062, 0.052], BLACK, 'fore_R', seg=12, n=7),
         curve([(0.445, -0.012, 1.225), (0.455, -0.01, 1.215)], [0.086, 0.084], BRASS, 'fore_R', seg=12, n=1), curve([(0.53, 0.005, 1.14), (0.54, 0.006, 1.13)], [0.064, 0.062], BRASS, 'fore_R', seg=10, n=1)]
armor += both([sleeve] + straps + glove)

# Áo da dài sát gót, hở giữa, khuy đồng chạy hai hàng; lót vàng đất ló ra trong vạt.
armor += pleat(coat(HIDE, 16, 178, 0.1, 0.07, 0.028, folds=9, nu=34, trim=BLACK) + coat(HIDE, 182, 344, 0.1, 0.07, 0.028, folds=9, nu=34, trim=BLACK), 13, 0.02, 0.98, 0.06)
for a, z, q, t in ((82, 0.5, (0.17, 0.2), 9), (118, 0.33, (0.13, 0.12), -14), (262, 0.44, (0.18, 0.17), -8), (222, 0.62, (0.12, 0.15), 12), (150, 0.62, (0.12, 0.13), 6)):
    armor += patch(a, z, q, 0.028, PATCH, BRASS, t, 13, 0.02, 0.98)
armor += coat(OCHRE, 20, 340, 0.2, 0.05, 0.006, folds=7, nu=36, nv=8)
for i in range(4):
    for k in (1, -1):
        armor.append(ball((k * (0.055 + i * 0.012), 0.137 + 0.004 * i, 1.16 + i * 0.075), (0.013, 0.009, 0.013), BRASS, 'chest' if i > 1 else 'spine', seg=8, rings=5))
armor += belt(BLACK, BRASS, 0.03)


# Áo choàng vai hai tầng ngắn, mép cứng: bè vai ra như con quạ xù lông.
def mantle(spread, drop, cut, mat, lift=0.0):
    def fn(u, v):
        a = u * 2 * math.pi
        z = 1.6 + lift - (1.6 + lift - drop) * v ** 1.35 - cut * v ** 2 * abs(math.sin(u * math.pi * 9))
        return C((math.sin(a) * (0.09 + (spread - 0.09) * v ** 0.7), math.cos(a) * (0.095 + (spread * 0.72 - 0.095) * v ** 0.8) - 0.012, z))
    w = seg_weights(arm, SEGS, ['neck', 'chest', 'clav_R', 'clav_L'], 3)
    return grid(54, 7, fn, mat, lambda u, v, p: w(p), closed=True)


armor += [mantle(0.36, 1.27, 0.08, BLACK), mantle(0.29, 1.4, 0.06, HIDE, 0.012)]
# Khăn vàng đất quấn cổ, đuôi khăn rủ sau lưng.
armor += [curve([(math.sin(a) * 0.118, math.cos(a) * 0.112 - 0.004, 1.585 + 0.012 * math.sin(a * 3)) for a in [i / 12 * 2 * math.pi for i in range(13)]], [0.042, 0.042], OCHRE, 'neck', seg=8, n=24, flat=0.8)]

# ---------- mặt nạ và mũ ----------
H = 'head'
armor += [ball((0, 0.04, 1.735), (0.098, 0.106, 0.118), BLACK, H, seg=16, rings=10)]
armor += [curve([(0, 0.09, 1.705), (0, 0.19, 1.705), (0, 0.31, 1.665), (0, 0.41, 1.585), (0, 0.455, 1.51)], [0.08, 0.07, 0.05, 0.026, 0.003], BEAK, H, seg=12, n=14)]
armor += [curve([(0, 0.135, 1.773), (0, 0.23, 1.76), (0, 0.33, 1.705), (0, 0.42, 1.605)], [0.012, 0.012, 0.01, 0.004], BRASS, H, seg=5, n=10)]
for x, r in ((0.165, 0.074), (0.245, 0.06)):  # đai đồng ôm mỏ
    armor += [curve([(math.cos(a) * r, x, 1.7 - (x - 0.16) * 0.12 + math.sin(a) * r) for a in [i / 12 * 2 * math.pi for i in range(13)]], [0.008, 0.008], BRASS, H, seg=5, n=16)]
for k in (1, -1):
    eye = lambda d, z=0.0: (k * (0.05 + d * 0.5), 0.118 + d, 1.755 + z)
    armor += [curve([eye(0.0), eye(0.036)], [0.042, 0.038], BRASS, H, seg=12, n=1), curve([eye(0.032), eye(0.042)], [0.031, 0.026], LENS, H, seg=10, n=1)]
    armor += [curve([(k * 0.075, 0.12, 1.75), (k * 0.108, 0.04, 1.75), (k * 0.07, -0.07, 1.75)], [0.012, 0.012], BRASS, H, seg=5, n=6, flat=0.6)]


hat = len(armor)


def brim(u, v):  # vành rộng, vểnh nhẹ hai bên
    a = u * 2 * math.pi
    s, c = math.sin(a), math.cos(a)
    r = 0.105 + (0.25 - 0.09 * max(0, c) ** 2) * v
    return C((s * r, 0.02 + c * r * 1.04, 1.838 + v ** 2 * (0.06 * s * s - 0.03 * c * c) + 0.008 * math.sin(a * 5 + 1) * v))


armor += [grid(36, 5, brim, BLACK, H, closed=True), grid(36, 5, lambda u, v: brim(u, v) + V((0, 0, -0.012)), HIDE, H, closed=True)]
armor += [tube([brim(i / 24, 1.0) + V((0, 0, -0.006)) for i in range(25)], [0.011, 0.011], HIDE, H, seg=6, n=36)]
crown = [(0.112, 1.832), (0.112, 1.87), (0.105, 1.94), (0.098, 2.0), (0.085, 2.025), (0.004, 2.012)]


def top(u, v):
    r, z = crown[round(v * 5)]
    a = u * 2 * math.pi
    return C((math.sin(a) * r, 0.015 + math.cos(a) * r * 1.08 - (z - 1.83) * 0.25, z + 0.012 * math.cos(a * 2) * v))


armor += [grid(20, 5, top, BLACK, H, closed=True)]
armor += [curve([(math.sin(a) * 0.116, 0.004 + math.cos(a) * 0.124, 1.873) for a in [i / 12 * 2 * math.pi for i in range(13)]], [0.021, 0.021], OCHRE, H, seg=6, n=20, flat=0.45)]
armor += [bevel_box(C((0, 0.135, 1.873)), (0.05, 0.016, 0.05), BRASS, H)]
for i in range(3):  # lông quạ cài mũ
    armor += [curve([(0.108, -0.01 - i * 0.02, 1.87), (0.15 + i * 0.012, -0.1 - i * 0.03, 1.99 - i * 0.02), (0.17 + i * 0.03, -0.27 - i * 0.03, 2.07 - i * 0.065)], [0.01, 0.034, 0.003], BLACK if i % 2 else HIDE, H, seg=6, n=7, flat=0.25)]

# Mũ ngửa ra sau, vành trước ngắn: camera trên cao vẫn thấy mặt nạ.
tilt = Matrix.Translation(C((0, -0.02, 1.865))) @ rot('X', -17).to_4x4() @ Matrix.Translation(-C((0, 0.02, 1.84)))
armor[hat:] = [p.moved(tilt) for p in armor[hat:]]

# ---------- bình thuốc: gùi sau lưng, đai chéo, thắt lưng ----------
B = 'chest'
armor += [bevel_box(C((0, -0.225, 1.33)), (0.3, 0.09, 0.05), BLACK, B), bevel_box(C((0, -0.225, 1.07)), (0.32, 0.12, 0.05), BLACK, B)]
armor += [curve([(k * 0.145, -0.215, 1.06), (k * 0.15, -0.21, 1.3), (k * 0.14, -0.2, 1.52)], [0.013, 0.013], BRASS, B, seg=6, n=6) for k in (1, -1)]
for k, s, z in ((-1, 2.1, 1.22), (0, 2.6, 1.26), (1, 2.1, 1.22)):
    armor += vial((k * 0.105, -0.245 - (0.03 if k == 0 else 0), z), s, B)
armor += [curve([(0.105, -0.245, 1.4), (0.11, -0.25, 1.53), (0.2, -0.17, 1.58), (0.24, -0.02, 1.5)], [0.011, 0.011], BRASS, B, seg=6, n=10)]
band = [(0.15, 0.1, 1.45), (0.07, 0.16, 1.35), (-0.04, 0.165, 1.24), (-0.14, 0.12, 1.12)]
armor += [curve(band, [0.026, 0.026], BLACK, lambda u, v, p: W_TORSO(p), seg=6, n=12, flat=0.4)]
for i, p in enumerate(lib.bezier([V(p) for p in band], 6)[1:6]):
    armor += vial((p.x, p.y + 0.028, p.z), 0.62, 'chest' if p.z > 1.25 else 'spine', 24)
for a in (62, 96, 128, 250):
    p = coat_point(a, 0.93, 0.055)
    armor += vial(p, 1.15, coat_weights(a, 0.86))
armor += [pouch(-0.2, 0.09, 0.95, 1.25)]

# Lư hương đung đưa theo vạt áo bên trái.
HX = 292
top_, low = coat_point(HX, 1.0, 0.03), coat_point(HX, 0.62, 0.11)
W = coat_weights(HX, 0.62)
armor += chain([top_, coat_point(HX, 0.85, 0.07), (low[0], low[1], low[2] + 0.075)], lambda p: coat_weights(HX, p.z), 10, 0.014)
armor += [ball(low, (0.062, 0.062, 0.058), LENS, W, seg=10, rings=6)]
armor += [ring((low[0], low[1], low[2] + z), r, 0.011, BRASS, W) for z, r in ((-0.04, 0.052), (0, 0.071), (0.04, 0.052))]
armor += [curve([(low[0] + math.cos(a) * 0.012, low[1] + math.sin(a) * 0.012, low[2] + 0.085), (low[0] + math.cos(a) * 0.07, low[1] + math.sin(a) * 0.07, low[2]), (low[0] + math.cos(a) * 0.012, low[1] + math.sin(a) * 0.012, low[2] - 0.085)], [0.009, 0.009], BRASS, W, seg=5, n=7) for a in [i * math.pi / 3 for i in range(6)]]
armor += [ball((low[0], low[1], low[2] - 0.09), 0.016, BRASS, W, seg=6, rings=4)]

# ---------- gậy liềm phẫu thuật ----------
weapon = [shaft([(0, -0.02, -1.0), (0, 0.01, -0.45), (0, -0.01, 0.1), (0, 0, 1.2)], [0.02, 0.022, 0.021, 0.024], WOOD, seg=8, n=14)]
weapon += [shaft([(0, 0, z), (0, 0, z + 0.035)], [0.036, 0.036], BRASS, seg=8, n=1) for z in (0.2, 0.72, 1.0)]
# Lưỡi dao mổ: sống thẳng gập góc, mũi móc; răng cưa xương ở lưỡi sau.
weapon += blade([(0, -0.06, 1.25), (0, 0.45, 1.36), (0, 0.92, 1.2), (0, 1.16, 0.76)], [(0, 0.0, 1.12), (0, 0.42, 1.21), (0, 0.8, 1.07), (0, 1.16, 0.75)], 0.034, STEEL, n=18, edge=LENS)
weapon += blade([(0, 0.02, 1.3), (0, -0.22, 1.3), (0, -0.44, 1.2)], [(0, 0.0, 1.16), (0, -0.22, 1.13), (0, -0.44, 1.1)], 0.03, STEEL, n=12, jag=0.0)
weapon += [Part([wp((0.007, -0.05 - i * 0.05, 1.152)), wp((-0.007, -0.05 - i * 0.05, 1.152)), wp((-0.007, -0.1 - i * 0.05, 1.148)), wp((0.007, -0.1 - i * 0.05, 1.148)), wp((0, -0.085 - i * 0.05, 1.09))], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], STEEL, 'weapon') for i in range(7)]
weapon += [bevel_box(wp((0, -0.01, 1.22)), (0.07, 0.13, 0.17), BRASS, 'weapon')]
weapon += [shaft([(0, 0, 1.3), (0, 0, 1.4), (0, 0, 1.47)], [0.026, 0.02, 0.003], BRASS, seg=8, n=4)]
# Bình lớn kẹp ở cổ gậy, ống dẫn thuốc ra lưỡi.
weapon += vial((0.625, 0.015 + 0.085, 1.045 + 0.9), 1.75, 'weapon')
weapon += [shaft([(0, 0.085, 1.04), (0, 0.13, 1.1), (0, 0.24, 1.17), (0, 0.42, 1.27)], [0.011, 0.01], BRASS, seg=6, n=10)]
weapon += [shaft([(0, 0.085 + math.cos(a) * 0.066, 0.86 + math.sin(a) * 0.0), (0, 0.0, 0.86)], [0.01, 0.01], BRASS, seg=5, n=1) for a in (0, math.pi)]
weapon += [shaft([(0, -0.02, -0.98), (0, -0.02, -1.08), (0, -0.02, -1.2)], [0.03, 0.026, 0.004], BRASS, seg=8, n=3)]
finish_outfit(armor, weapon, 82)
