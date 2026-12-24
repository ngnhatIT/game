"""Malgrath, Chúa Tể Hài Cốt: vua xương vai rộng, đầu nhỏ, lồng ngực mở. Chạy: npm run models"""
import math
import os
import sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import skeleton

# Thân ngắn, vai rộng; xương đòn 0,15 và cánh tay 0,56 giữ nguyên vì bộ giải tư thế tính theo số đó.
BODY = {'hips': ((0, 0, 0.78), (0, 0, 0.9)), 'spine': ((0, -0.01, 0.9), (0, -0.02, 1.06)), 'chest': ((0, -0.02, 1.06), (0, 0, 1.36)),
        'neck': ((0, 0.02, 1.36), (0, 0.07, 1.42)), 'head': ((0, 0.07, 1.42), (0, 0.1, 1.64)), 'weapon': ((0.62, 0.0275, 0.795), (0.62, 0.0275, 1.095))}
for s, k in (('R', 1), ('L', -1)):
    BODY |= {f'clav_{s}': ((0.16 * k, 0, 1.3), (0.31 * k, 0, 1.31)), f'arm_{s}': ((0.31 * k, 0, 1.31), (0.47 * k, -0.03, 1.07)),
             f'fore_{s}': ((0.47 * k, -0.03, 1.07), (0.6 * k, 0.02, 0.84)), f'hand_{s}': ((0.6 * k, 0.02, 0.84), (0.64 * k, 0.035, 0.75)),
             f'thigh_{s}': ((0.13 * k, 0, 0.76), (0.17 * k, 0.04, 0.42)), f'shin_{s}': ((0.17 * k, 0.04, 0.42), (0.18 * k, -0.02, 0.1)),
             f'foot_{s}': ((0.18 * k, -0.02, 0.1), (0.2 * k, 0.16, 0.03))}


def hip_cloth(deg, z, grow=0.0):
    k, a = (0.8 - z) / 0.62, math.radians(deg)
    return (math.sin(a) * (0.2 + 0.15 * k + grow), math.cos(a) * (0.165 + 0.15 * k + grow), z)


COAT_U = [0.8 - i * 0.62 / 3 for i in range(4)]
CAPE_R, CAPE_U, CAPE_F = [-0.28, 0.0, 0.28], [1.34, 0.98, 0.62, 0.26], [-0.21, -0.31, -0.39, -0.45]
for i, a in enumerate(skeleton.COAT):
    BODY |= {f'coat{i}_{j}': (hip_cloth(a, COAT_U[j]), hip_cloth(a, COAT_U[j + 1])) for j in range(3)}
for i, r in enumerate(CAPE_R):
    BODY |= {f'cape{i}_{j}': ((r, CAPE_F[j], CAPE_U[j]), (r, CAPE_F[j + 1], CAPE_U[j + 1])) for j in range(3)}
skeleton.reshape(BODY)

import kit
from kit import *
from boss_clips import make_clips
from pack import pack
kit.O = SEGS['weapon'][0]
kit.sharpen = lambda o: sharpen(o, 62)  # gai và xương mịn cạnh, bớt đỉnh trùng; mép giáp vẫn gắt

# Ba bậc sáng để đọc được từ xa: sọ vua và sườn sáng nhất, sọ chiến lợi phẩm ngả nâu, gai sẫm.
OLD = material('old_bone', (0.4, 0.31, 0.19), (0.24, 0.17, 0.1), 0.62, bump='crack', scale=13, strength=0.6, edge=(0.62, 0.53, 0.37), edge_amt=0.85)
TROPHY = material('trophy', (0.2, 0.14, 0.08), (0.11, 0.07, 0.042), 0.66, bump='crack', scale=15, strength=0.6, edge=(0.44, 0.35, 0.22), edge_amt=0.85)
HORN = material('horn', (0.095, 0.062, 0.04), (0.045, 0.03, 0.022), 0.5, bump='crack', scale=12, strength=0.6, edge=(0.36, 0.27, 0.17), edge_amt=0.9)
CHAR = material('char', (0.035, 0.02, 0.018), (0.075, 0.03, 0.022), 0.8, bump='crack', scale=18, strength=0.7, edge=(0.2, 0.09, 0.06), edge_amt=0.5)
BLACK = material('black_iron', (0.075, 0.07, 0.08), (0.035, 0.032, 0.04), 0.5, 0.9, bump='hammer', scale=34, strength=0.4, edge=(0.5, 0.46, 0.44), edge_amt=0.9, rough2=0.34)
CROWN = material('crown', (0.5, 0.29, 0.1), (0.2, 0.1, 0.045), 0.42, 1.0, bump='hammer', scale=40, strength=0.35, edge=(0.95, 0.72, 0.36), edge_amt=0.8)
BLOOD = material('blood_cloth', (0.13, 0.014, 0.014), (0.045, 0.008, 0.012), 0.92, bump='weave', scale=36, strength=0.45, edge=(0.3, 0.09, 0.06), edge_amt=0.6)
# Phát sáng để dư chỗ: giai đoạn II nhân ba độ sáng mà lõi vẫn chưa cháy trắng ngay từ đầu.
SOUL = material('soul', (0.35, 0.1, 0.02), (0.25, 0.05, 0.01), 0.5, strength=0.0, glow=0.62)
FLAME = material('flame', (0.2, 0.045, 0.012), (0.12, 0.02, 0.008), 0.6, strength=0.1, glow=0.3)
EMBER = material('ember', (0.09, 0.03, 0.02), (0.05, 0.015, 0.012), 0.7, bump='crack', strength=0.4, glow=0.1)


def molten(m, scale, top):
    """Khe nứt cháy âm ỉ: giai đoạn I gần như tắt, giai đoạn II rực lên khắp người."""
    N, L = m.node_tree.nodes, m.node_tree.links
    tc, vo, mr = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeTexVoronoi'), N.new('ShaderNodeMapRange')
    vo.feature = 'DISTANCE_TO_EDGE'
    vo.inputs['Scale'].default_value = scale
    for k, x in (('From Min', 0.0), ('From Max', 0.07), ('To Min', top), ('To Max', 0.0)):
        mr.inputs[k].default_value = x
    L.new(tc.outputs['Object'], vo.inputs['Vector'])
    L.new(vo.outputs['Distance'], mr.inputs['Value'])
    lib.PASSES[m.name]['glow'] = mr.outputs['Result']


molten(CHAR, 11, 0.3)


def lathe(a, b, prof, mat, w, seg=12, tilt=0.0, flat=1.0):
    """Ống giáp quanh đoạn xương a-b: prof = [(vị trí 0..1, bán kính)]; tilt vát miệng về phía ngoài."""
    a, b = C(a), C(b)
    d = (b - a).normalized()
    out = V((-1, 0, 0))
    out = (out - d * out.dot(d)).normalized()
    fwd = d.cross(out)

    def fn(u, v):
        t, r = prof[round(v * (len(prof) - 1))]
        c, s = math.cos(u * 2 * math.pi), math.sin(u * 2 * math.pi)
        return a.lerp(b, t) + (out * c + fwd * s * flat) * r - d * tilt * c * (1 - v) * r
    return grid(seg, len(prof) - 1, fn, mat, w, closed=True)


# ---------- sọ ----------
_s = skull((0, 0, 0), 1.0, 'chest', tris=180)
LEAN = [_s[0]] + _s[3::2] + [ellipsoid(C((k * 0.215, 0.46, 0.02)), (0.1, 0.08, 0.09), FLAME, 'chest', seg=5, rings=3) for k in (1, -1)]


def trophy(c, s, w, yaw=0, pitch=0, roll=0, teeth=True):
    """Đầu lâu trang trí: một sọ gọn dựng sẵn, đặt lại nhiều nơi."""
    m = Matrix.Translation(C(c)) @ (rot('Z', -yaw) @ rot('X', pitch) @ rot('Y', -roll)).to_4x4() @ Matrix.Scale(s, 4)
    return [Part([m @ v for v in p.verts], p.faces, TROPHY if p.mat is BONE else p.mat, w) for p in LEAN if teeth or len(p.verts) != 10]


def king_skull(c, s):
    at = lambda p: C(c) + C(p) * s
    e = lambda p, r, m=None: ellipsoid(at(p), tuple(x * s for x in r), OLD, 'head', rot=m)
    core = [e((0, -0.14, 0.2), (0.6, 0.78, 0.6)), e((0, 0.34, -0.16), (0.45, 0.36, 0.46)), e((0, 0.52, -0.46), (0.3, 0.26, 0.2))]
    cut = [e((0, 0.86, -0.24), (0.09, 0.3, 0.17))]
    for k in (1, -1):
        core += [e((k * 0.27, 0.52, 0.22), (0.3, 0.2, 0.11), rot('Y', k * 24)), e((k * 0.42, 0.34, -0.16), (0.2, 0.26, 0.12), rot('Y', -k * 18)),
                 e((k * 0.36, 0.1, -0.62), (0.09, 0.2, 0.34)), e((k * 0.2, 0.42, -0.96), (0.2, 0.28, 0.12), rot('Y', k * 12))]
        cut.append(e((k * 0.23, 0.74, -0.02), (0.19, 0.42, 0.13), rot('Y', k * 24)))
    out = [blob(core, OLD, 'head', voxel=0.045 * s, smooth=3, tris=1000, cut=cut)]
    for k in (1, -1):
        out.append(ellipsoid(at((k * 0.23, 0.42, -0.02)), (0.12 * s, 0.1 * s, 0.075 * s), SOUL, 'head', seg=8, rings=6, rot=rot('Y', k * 24)))
        # Sừng cong ra ngoài rồi vút lên.
        out.append(tube([at(p) for p in ((k * 0.42, -0.05, 0.42), (k * 1.15, -0.2, 0.62), (k * 1.95, -0.1, 1.05), (k * 2.3, 0.1, 1.95), (k * 1.95, 0.25, 2.95))],
                        [0.27 * s, 0.25 * s, 0.19 * s, 0.11 * s, 0.008 * s], OLD, 'head', seg=7, n=11, section=lambda th: 1 + 0.12 * math.cos(th * 3)))
        out += [lathe_ring(at((k * x, y, z)), at((k * (x + 0.25), y - 0.02, z + 0.08)), r * s) for x, y, z, r in ((0.72, -0.12, 0.5, 0.29), (1.3, -0.19, 0.69, 0.255))]
    for i in range(8):  # răng trên và nanh
        x = (i - 3.5) * 0.085
        long = 0.24 if i in (1, 6) else 0.12
        out.append(tube([at((x, 0.74 - abs(x) * 0.5, -0.56)), at((x, 0.76 - abs(x) * 0.5, -0.58 - long))], [0.048 * s, 0.012 * s], OLD, 'head', seg=5, n=1))
    for i in range(6):
        x = (i - 2.5) * 0.085
        out.append(tube([at((x, 0.62 - abs(x) * 0.4, -0.9)), at((x, 0.66 - abs(x) * 0.4, -0.76))], [0.045 * s, 0.015 * s], OLD, 'head', seg=5, n=1))
    return out


def lathe_ring(a, b, r):
    return tube([a, b], [r, r], CROWN, 'head', seg=9, n=1)


HEAD = (0, 0.12, 1.5)
body = king_skull(HEAD, 0.135)

# ---------- thân ----------
body += [blob([ball((0, -0.08, 1.17), (0.2, 0.085, 0.2), CHAR, 'chest'), ball((0, -0.05, 1.31), (0.24, 0.11, 0.08), CHAR, 'chest'),
               curve([(0, -0.03, 0.8), (0, -0.05, 0.95), (0, -0.07, 1.1)], [0.1, 0.07, 0.12], CHAR, 'chest', seg=10),
               curve([(0, -0.02, 1.32), (0, 0.06, 1.43)], [0.095, 0.06], CHAR, 'chest', seg=10)], CHAR, kit.W_TORSO, voxel=0.02, smooth=4, tris=700)]
ribs = []
for i, k in enumerate((0.84, 1.0, 1.06, 1.02, 0.9, 0.74)):
    z = 1.345 - i * 0.062
    ribs.append(curve([(0.03, -0.15, z + 0.02), (0.17 * k, -0.17, z + 0.035), (0.262 * k, -0.03, z), (0.225 * k, 0.13, z - 0.05), (0.09 + 0.012 * i, 0.215 * (0.7 + 0.3 * k), z - 0.07)],
                      [0.02, 0.025, 0.026, 0.022, 0.005], OLD, 'chest', seg=6, n=7))
body += both(ribs)
body += both([curve([(0.03, 0.12, 1.345), (0.15, 0.14, 1.375), (0.3, 0.03, 1.36)], [0.024, 0.022, 0.03], OLD, 'chest', seg=6, n=6)])
# Lõi hồn: hạt sáng bọc bởi lưỡi lửa, có hốc đen sau lưng nên đọc rõ.
CORE = (0, 0.075, 1.185)
body += [ball(CORE, (0.08, 0.075, 0.092), SOUL, 'chest', seg=10, rings=8)]
for i in range(7):
    a = i / 7 * 2 * math.pi
    x, y = math.cos(a), math.sin(a)
    body.append(curve([(x * 0.045, CORE[1] + y * 0.04, 1.12), (x * 0.1, CORE[1] + y * 0.075, 1.2), (x * 0.055, CORE[1] + y * 0.045, 1.3 + 0.03 * (i % 3))], [0.02, 0.026, 0.002], FLAME, 'chest', seg=5, n=4))
# Sống lưng lộ: đốt sống, gai, than hồng ở khe.
for i in range(10):
    z = 0.84 + i * 0.058
    f = -0.12 - 0.085 * math.sin(min(1, i / 7) * math.pi / 2) + (0.05 if i == 9 else 0)
    w = 'hips' if i < 1 else 'spine' if i < 4 else 'chest'
    n = 0.05 + 0.13 * math.sin(min(1, i / 8) * math.pi / 2)
    body += [ball((0, f, z), (0.05, 0.045, 0.027), OLD, w, seg=6, rings=4), spike((0, f - 0.02, z), (0, f - n, z + n * 0.55), 0.026, OLD, w, bend=(0, -0.01, -0.02), seg=5, n=2),
             ball((0, f - 0.005, z + 0.029), (0.036, 0.036, 0.013), FLAME, w, seg=6, rings=3)]
body += [blob([ball((0, -0.04, 0.8), (0.07, 0.06, 0.09), OLD, 'hips')] + both([ball((0.1, 0, 0.82), (0.1, 0.075, 0.07), OLD, 'hips'), ball((0.13, 0, 0.75), (0.06, 0.06, 0.05), OLD, 'hips')]), OLD, 'hips', voxel=0.018, smooth=3, tris=380)]

# ---------- chân ----------
W_LEG = seg_weights(arm, SEGS, ['hips', 'thigh_R', 'shin_R'], 6)
leg = [blob([curve([(0.13, 0, 0.78), (0.155, 0.02, 0.6), (0.17, 0.04, 0.42)], [0.092, 0.085, 0.06], CHAR, 'hips', seg=10), curve([(0.17, 0.04, 0.42), (0.18, -0.02, 0.12)], [0.06, 0.05], CHAR, 'hips', seg=10)], CHAR, W_LEG, voxel=0.022, smooth=3, tris=300),
       lathe((0.17, 0.045, 0.45), (0.18, -0.02, 0.09), [(-0.06, 0.098), (0, 0.092), (0.35, 0.088), (0.75, 0.075), (0.9, 0.09), (1.02, 0.1)], BLACK, 'shin_R', seg=11, tilt=0.35),
       curve([(0.17, 0.135, 0.44), (0.178, 0.11, 0.28), (0.185, 0.085, 0.13)], [0.022, 0.028, 0.014], OLD, 'shin_R', seg=6, n=5),
       spike((0.25, 0.02, 0.36), (0.36, -0.01, 0.46), 0.024, HORN, 'shin_R'), spike((0.255, 0, 0.25), (0.34, -0.03, 0.33), 0.02, HORN, 'shin_R'),
       blob([ball((0.18, -0.03, 0.075), (0.075, 0.09, 0.065), BLACK, 'foot_R'), ball((0.195, 0.09, 0.055), (0.085, 0.12, 0.05), BLACK, 'foot_R')], BLACK, 'foot_R', voxel=0.02, smooth=2, tris=170)]
leg += trophy((0.172, 0.12, 0.485), 0.08, 'shin_R', yaw=8, pitch=-8, teeth=False)
for i in range(3):
    leg.append(spike((0.145 + i * 0.05, 0.18, 0.055), (0.13 + i * 0.068, 0.29 - abs(i - 1) * 0.02, 0.012), 0.027, OLD, 'foot_R', bend=(0, 0, 0.025), seg=5, n=3))
# Phiến đùi xếp lớp.
for i in range(2):
    def cuisse(u, v, i=i):
        a, z = -0.9 + u * 2.9, 0.76 - i * 0.1 - v * 0.15
        r = 0.112 + 0.022 * v - i * 0.004
        return C((0.14 + math.sin(a) * r, 0.02 + math.cos(a) * r, z - 0.03 * math.sin(u * math.pi) * v))
    leg.append(grid(7, 3, cuisse, BLACK, 'thigh_R'))

# ---------- tay ----------
W_ARM = seg_weights(arm, SEGS, ['clav_R', 'arm_R', 'fore_R'], 7)
limb = [curve([(0.29, 0, 1.33), (0.38, -0.012, 1.2), (0.47, -0.03, 1.07), (0.53, -0.005, 0.96)], [0.085, 0.066, 0.055, 0.05], CHAR, W_ARM, seg=9, n=9),
        curve([(0.36, 0.045, 1.26), (0.42, 0.045, 1.16), (0.47, 0.02, 1.075)], [0.034, 0.02, 0.034], OLD, 'arm_R', seg=6, n=5),
        curve([(0.4, -0.07, 1.27), (0.455, -0.08, 1.17), (0.49, -0.07, 1.08)], [0.03, 0.02, 0.03], OLD, 'arm_R', seg=6, n=5),
        lathe((0.47, -0.03, 1.07), (0.6, 0.02, 0.84), [(-0.02, 0.1), (0.08, 0.098), (0.3, 0.105), (0.6, 0.092), (0.85, 0.07), (0.92, 0.082), (1.0, 0.084)], BLACK, 'fore_R', seg=10, tilt=0.5),
        ball((0.47, -0.055, 1.075), (0.065, 0.06, 0.065), OLD, 'fore_R', seg=9, rings=6), spike((0.48, -0.09, 1.08), (0.53, -0.25, 1.16), 0.036, HORN, 'fore_R')]
for i in range(3):
    limb.append(spike((0.575 + i * 0.03, -0.02 + i * 0.012, 1.04 - i * 0.065), (0.71 + i * 0.012, -0.07 + i * 0.012, 1.1 - i * 0.075), 0.027, HORN, 'fore_R'))
for t in (0.22, 0.72):  # đai đồng quanh giáp tay
    limb.append(lathe((0.47, -0.03, 1.07), (0.6, 0.02, 0.84), [(t - 0.045, 0.1), (t - 0.03, 0.113 - t * 0.022), (t + 0.03, 0.111 - t * 0.022), (t + 0.045, 0.092)], CROWN, 'fore_R', seg=10))


def hand(s):
    """Phải nắm cán; trái là vuốt xòe nửa khép, vẫn ôm được cán. Ngón cái nằm về phía đầu vũ khí."""
    n = f'hand_{s}'
    w0 = SEGS[n][0]
    y = (SEGS[n][1] - w0).normalized()
    ax = C((0, 1, 0))
    back = y.cross(ax).normalized()
    thumb = ax if s == 'R' else -ax
    P = lambda a, b, c: w0 + y * a + back * b + ax * c
    out = [ellipsoid(P(0.03, 0.03, 0), (0.05, 0.06, 0.05), CHAR, n, seg=9, rings=6)]
    for i in range(4):
        c = (i - 1.5) * 0.036
        if s == 'R':
            path = [P(0.05 + math.cos(a) * 0.05, math.sin(a) * 0.05, c) for a in (1.9, 0.9, 0, -1.0, -2.2)]
            out.append(tube(path, [0.022, 0.023, 0.021, 0.018, 0.008], OLD, n, seg=5, n=5))
        else:
            path = [P(0.055, 0.045, c), P(0.115, 0.055, c * 1.3), P(0.165, 0.025, c * 1.65), P(0.185, -0.045, c * 1.75), P(0.165, -0.1, c * 1.6)]
            out.append(tube(path, [0.022, 0.023, 0.02, 0.016, 0.002], OLD, n, seg=5, n=6))
    t0 = w0 + y * 0.02 + thumb * 0.045
    out.append(tube([t0, t0 + y * 0.035 + thumb * 0.035 - back * 0.02, t0 + y * 0.075 + thumb * (0.03 if s == 'L' else 0.012) - back * 0.055], [0.024, 0.022, 0.004], OLD, n, seg=6, n=5))
    return out


body += both(leg + limb) + hand('R') + hand('L')

# ---------- giáp ----------
armor0 = []
for i in range(9):  # vương miện quanh sọ
    a = math.radians(-128 + i * 32)
    b = (math.sin(a) * 0.088, 0.1 + math.cos(a) * 0.105, 1.585)
    h = 0.17 if i == 4 else 0.13 if i % 2 == 0 else 0.085
    armor0.append(spike(b, (b[0] * 1.75, 0.1 + (b[1] - 0.1) * 1.6, b[2] + h), 0.021, CROWN, 'head', seg=5, n=3))
armor0 += [tube([C((math.sin(a) * 0.09, 0.1 + math.cos(a) * 0.108, 1.58)) for a in [i / 14 * 2 * math.pi for i in range(15)]], [0.02, 0.02], CROWN, 'head', seg=5, n=14)]

for i in range(5):  # lửa hồn bốc lên giữa vương miện, từ trên cao nhìn xuống vẫn thấy
    x, y = math.sin(i / 5 * 6.283) * 0.04, 0.1 + math.cos(i / 5 * 6.283) * 0.05
    armor0.append(curve([(x, y, 1.57), (x * 1.6, y, 1.615), (x * 0.6, y - 0.03, 1.67 + 0.03 * (i % 3))], [0.026, 0.028, 0.002], SOUL if i % 2 else FLAME, 'head', seg=5, n=4))


def gorget(u, v):  # cổ giáp hở trước ngực để không che lõi
    a = math.radians(42 + 276 * u)
    x, y = 0.15 + 0.15 * v, 0.13 + 0.09 * v
    return C((math.sin(a) * x, -0.02 + math.cos(a) * y, 1.47 - 0.11 * v + 0.05 * (1 - v) * max(0, -math.cos(a))))


armor0 += [grid(14, 2, gorget, BLACK, 'chest'), tube([gorget(i / 16, 0) for i in range(17)], [0.014, 0.014], CROWN, 'chest', seg=4, n=14)]

pad = []
for i in range(3):  # phiến vai xếp lớp
    c, tilt, k = V((0.34 + i * 0.045, -0.01, 1.35 - i * 0.07)), math.radians(14 + i * 24), 1 - i * 0.08

    def dome(u, v, c=c, tilt=tilt, k=k):
        a, b = u * 2 * math.pi, v * 1.35
        x, y, z = math.sin(b) * math.cos(a) * 0.16 * k, math.sin(b) * math.sin(a) * 0.2 * k, math.cos(b) * 0.12 * k
        return C((c.x + x * math.cos(tilt) + z * math.sin(tilt), c.y + y, c.z + z * math.cos(tilt) - x * math.sin(tilt)))
    w = 'clav_R' if i < 2 else 'arm_R'
    pad += [grid(12, 3, dome, BLACK, w, closed=True), tube([dome(x / 12, 1.0) for x in range(13)], [0.013, 0.013], CROWN, w, seg=4, n=12)]
SH = 'clav_R'
pad += trophy((0.41, 0.15, 1.43), 0.115, SH, yaw=28, pitch=6) + trophy((0.53, 0.0, 1.4), 0.1, SH, yaw=88, roll=-8) + trophy((0.41, -0.16, 1.43), 0.095, SH, yaw=150, teeth=False) + trophy((0.35, 0.0, 1.53), 0.09, SH, yaw=18, pitch=-6, teeth=False)
for b, t, r in (((0.3, -0.08, 1.45), (0.36, -0.2, 1.86), 0.04), ((0.42, -0.07, 1.46), (0.58, -0.19, 1.78), 0.038), ((0.5, -0.06, 1.4), (0.74, -0.14, 1.6), 0.034), ((0.52, 0.08, 1.35), (0.7, 0.12, 1.45), 0.028)):
    pad.append(spike(b, t, r, HORN, SH, bend=(0.05, -0.01, -0.03), seg=6, n=4))
armor0 += both(pad)

# Đai và váy rách.
ring = [C((math.sin(a) * 0.205, math.cos(a) * 0.17, 0.85)) for a in [i / 16 * 2 * math.pi for i in range(17)]]
armor0 += [tube(ring, [0.034, 0.034], BLACK, 'hips', seg=5, n=16)] + trophy((0, 0.185, 0.86), 0.1, 'hips')
wt = lambda deg, z: coat_weights(deg, 0.98 - (0.8 - z) / 0.62 * 0.78)


def rag(a0, a1, hem, tatter, mat, grow=0.0, nu=8, nv=7):
    def fn(u, v):
        deg = a0 + (a1 - a0) * u
        torn = tatter * (0.5 + 0.5 * math.sin(deg * 0.55 + math.sin(deg * 0.21) * 3))
        z = 0.87 - v * (0.87 - hem - torn)
        return C(hip_cloth(deg, z, grow + 0.016 * math.sin(deg * 0.24) * v))
    return grid(nu, nv, fn, mat, lambda u, v, p: wt(a0 + (a1 - a0) * u, p.z))


armor0 += [rag(-24, 24, 0.2, 0.14, BLOOD, 0.012, 9), rag(118, 242, 0.16, 0.2, BLOOD, 0.0, 14), rag(56, 112, 0.34, 0.16, BLOOD), rag(248, 304, 0.34, 0.16, BLOOD)]
# Xích treo sọ nhỏ hai bên hông.
for k in (1, -1):
    for j, z in enumerate((0.74, 0.62)):
        d = 38 * k
        armor0 += [Part(p.verts, p.faces, p.mat, wt(d % 360, z)) for p in trophy(hip_cloth(d, z, 0.03), 0.052 - j * 0.006, 'hips', yaw=d, teeth=False)]


def cape_wt(u, v, p):
    r, x = -p.x, max(0, min(2.999, (CAPE_U[0] - p.z) / 0.36))
    j, f = int(x), max(0, x - int(x) - 0.5)
    top = max(0, 1 - x * 2.5)
    (d0, i0), (d1, i1) = sorted((abs(c - r), i) for i, c in enumerate(CAPE_R))[:2]
    out = {'chest': top} if top else {}
    for i, w in ((i0, d1 / (d0 + d1)), (i1, d0 / (d0 + d1))):
        out[f'cape{i}_{j}'] = w * (1 - f) * (1 - top)
        if f and j < 2:
            out[f'cape{i}_{j + 1}'] = w * f * (1 - top)
    return dict(sorted(out.items(), key=lambda kv: -kv[1])[:4])


def drape(u, v):  # hai vạt choàng, chừa sống lưng ở giữa
    x = 0.065 + (0.31 + 0.13 * v) * u
    torn = 0.3 * (0.5 + 0.5 * math.sin(u * 21 + math.sin(u * 9) * 2.5)) * (0.35 + 0.65 * u)
    z = 1.39 - v * (1.39 - 0.07 - torn)
    return C((x, -0.215 - 0.25 * v ** 0.8 + 0.12 * u * u * (1 - v * 0.7) + 0.026 * math.sin(u * 15) * v, z))


armor0 += both([grid(15, 8, drape, BLOOD, cape_wt)])

# ---------- chùy ----------
MACE = 0.86
weapon0 = [shaft([(0, 0, -0.42), (0, 0, 0.0), (0, 0, 0.45), (0, 0, 0.8)], [0.03, 0.027, 0.03, 0.045], OLD, seg=8, n=8), shaft([(0, 0, -0.14), (0, 0, 0.14)], [0.034, 0.034], LEATHER, seg=8, n=4)]
for z in (-0.4, -0.17, 0.17, 0.42, 0.66):
    weapon0.append(shaft([(0, 0, z - 0.022), (0, 0, z), (0, 0, z + 0.022)], [0.037, 0.05, 0.037], BLACK, seg=8, n=2))
weapon0 += [shaft([(0, 0, -0.42), (0, 0, -0.56)], [0.045, 0.003], BLACK, seg=6, n=2)]
# Đầu chùy: sọ quỷ phía trước, khối sắt gai phía sau.
weapon0 += trophy((0.62, 0.1275, 0.795 + MACE), 0.23, 'weapon', pitch=0)
weapon0 += [lathe((0.62, 0.0, 0.795 + MACE + 0.03), (0.62, -0.235, 0.795 + MACE + 0.03), [(0, 0.12), (0.12, 0.15), (0.3, 0.13), (0.7, 0.14), (0.8, 0.17), (1.0, 0.165), (1.0, 0.0)], BLACK, 'weapon', seg=10),
            lathe((0.62, 0.03, 0.795 + MACE), (0.62, 0.03, 0.795 + MACE + 0.25), [(-1.0, 0.05), (-0.95, 0.1), (-0.75, 0.1), (-0.7, 0.06)], CROWN, 'weapon', seg=10)]
for i in range(5):
    a = i / 5 * 2 * math.pi
    weapon0.append(shaft([(math.cos(a) * 0.1, -0.24, MACE + 0.03 + math.sin(a) * 0.1), (math.cos(a) * 0.14, -0.4, MACE + 0.03 + math.sin(a) * 0.14)], [0.036, 0.003], OLD, seg=5, n=2))
for k in (1, -1):
    weapon0.append(shaft([(k * 0.12, 0.0, MACE + 0.1), (k * 0.28, -0.02, MACE + 0.12), (k * 0.36, 0.06, MACE + 0.27)], [0.055, 0.042, 0.004], HORN, seg=7, n=6))
weapon0 += [shaft([(0, 0.0, MACE + 0.15), (0, 0.02, MACE + 0.4)], [0.055, 0.004], BLACK, seg=6, n=3)]


def outward(p):
    """Lật mảnh có mặt quay vào trong, nếu không AO nướng ra đen (ellipsoid của lib bị vậy)."""
    c = sum(p.verts, V()) / len(p.verts)
    if p.mat is not BLOOD and sum((p.verts[f[0]] - c).dot((p.verts[f[i]] - c).cross(p.verts[f[i + 1]] - c)) for f in p.faces for i in range(1, len(f) - 1)) < 0:
        return Part(p.verts, [tuple(reversed(f)) for f in p.faces], p.mat, p.weights)
    return p


def export(path):
    """Như lib.export nhưng bỏ kênh hoạt ảnh đứng yên, ảnh nhám/kim loại và phát sáng còn nửa cỡ, nén mạnh hơn."""
    for k in ('orm', 'glow') if SIZE else ():
        bpy.data.images[k].scale(SIZE // 2, SIZE // 2)
        bpy.data.images[k].pack()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_animation_mode='ACTIONS', export_frame_range=False,
        export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=False,
        export_image_format='JPEG', export_image_quality=80)
    pack(path)


if __name__ == '__main__':
    lib.export = export
    finish({n: [outward(p) for p in ps] for n, ps in (('body', body), ('armor0', armor0), ('weapon0', weapon0))}, make_clips)
