"""Khổng Lồ Tro: vượn đá chống nắm đấm, đầu sừng ngẩng khỏi vai, sống lưng một hàng gai bazan, lõi nung trong lồng ngực. Chạy: npm run models -- colossus

armor0 là lớp giáp than vỡ được: ẩn đi thì thân dung nham và lõi lộ ra.
"""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(__file__))
import giant

SHAPE = {'hips': ((0, -0.02, 0.58), (0, -0.02, 0.74)), 'spine': ((0, -0.02, 0.74), (0, 0, 0.93)), 'chest': ((0, 0, 0.93), (0, 0.05, 1.42)),
         'neck': ((0, 0.12, 1.36), (0, 0.27, 1.53)), 'head': ((0, 0.27, 1.53), (0, 0.55, 1.58)), 'weapon': ((0.73, 0.08, 0.4), (0.74, 0.12, 0.14))}
EXTRA = {'core': ('chest', (0, 0.17, 1.12), (0, 0.3, 1.12)), 'jaw': ('head', (0, 0.34, 1.47), (0, 0.55, 1.4))}
for s, k in (('R', 1), ('L', -1)):
    SHAPE |= {f'clav_{s}': ((0.16 * k, 0.02, 1.34), (0.46 * k, 0.02, 1.38)), f'arm_{s}': ((0.46 * k, 0.02, 1.38), (0.68 * k, -0.06, 0.94)),
              f'fore_{s}': ((0.68 * k, -0.06, 0.94), (0.73 * k, 0.08, 0.42)), f'hand_{s}': ((0.73 * k, 0.08, 0.42), (0.74 * k, 0.12, 0.16)),
              f'thigh_{s}': ((0.2 * k, 0, 0.58), (0.27 * k, 0.09, 0.35)), f'shin_{s}': ((0.27 * k, 0.09, 0.35), (0.27 * k, -0.02, 0.12)), f'foot_{s}': ((0.27 * k, -0.02, 0.12), (0.29 * k, 0.18, 0.05))}
giant.body(SHAPE, EXTRA)

import colossus_clips
from kit import *

ROCK = material('rock', (0.085, 0.08, 0.085), (0.04, 0.038, 0.043), 0.9, bump='crack', scale=8, strength=0.7, edge=(0.27, 0.25, 0.25), edge_amt=0.75)
BASALT = material('basalt', (0.055, 0.052, 0.062), (0.028, 0.026, 0.032), 0.78, bump='crack', scale=14, strength=0.45, edge=(0.22, 0.2, 0.21), edge_amt=0.85)
CRUST = material('crust', (0.12, 0.11, 0.108), (0.06, 0.055, 0.056), 0.95, bump='hammer', scale=11, strength=0.55, edge=(0.34, 0.31, 0.29), edge_amt=0.8)
MAGMA = material('magma', (0.075, 0.03, 0.02), (0.035, 0.016, 0.013), 0.7, bump='crack', scale=9, strength=0.7, glow=0.2)
HOT = material('hot', (0.4, 0.12, 0.02), (0.28, 0.06, 0.01), 0.5, strength=0.0, glow=0.5)
CORE = material('core', (0.6, 0.28, 0.06), (0.5, 0.18, 0.03), 0.4, strength=0.0, glow=1.0)


def veins(m, lo, hi, scale):
    """Mạch dung nham: phát sáng theo đường nứt của noise chứ không sáng đều."""
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    tc, no = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeTexNoise')
    no.inputs['Scale'].default_value, no.inputs['Detail'].default_value, no.inputs['Distortion'].default_value = scale, 3, 0.8
    L.new(tc.outputs['Object'], no.inputs['Vector'])
    sub, ab = N.new('ShaderNodeMath'), N.new('ShaderNodeMath')
    sub.operation, ab.operation = 'SUBTRACT', 'ABSOLUTE'
    sub.inputs[1].default_value = 0.5
    L.new(no.outputs[0], sub.inputs[0])
    L.new(sub.outputs[0], ab.inputs[0])
    mr = N.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = 0.0, 0.07
    mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = hi, lo
    L.new(ab.outputs[0], mr.inputs['Value'])
    lib.PASSES[m.name]['glow'] = mr.outputs['Result']


veins(MAGMA, 0.05, 0.75, 5)
veins(CRUST, 0.0, 0.16, 3.2)

rnd = random.Random(3)


def boulder(c, r, w, mat=ROCK, seg=8, rings=5, turn=0, rough=0.16):
    """Tảng đá: ellipsoid bị đẽo lệch, cạnh gắt."""
    r = r if isinstance(r, tuple) else (r, r, r)
    p = ellipsoid(C(c), r, mat, w, seg=seg, rings=rings, rot=rot('Z', turn) @ rot('X', rnd.uniform(-12, 12)))
    mid, seen = C(c), {}
    for i, v in enumerate(p.verts):
        key = tuple(round(x, 4) for x in v)
        k = seen.setdefault(key, 1 + rnd.uniform(-rough, rough))
        p.verts[i] = mid + (v - mid) * k
    return p


def column(base, tip, r, w, mat=BASALT, cap=None):
    """Trụ bazan lục giác, mặt cắt nghiêng."""
    a, b = V(base), V(tip)
    out = [curve([a, a.lerp(b, 0.5), b], [r * 1.06, r, r * 0.94], mat, w, seg=6, n=2)]
    if cap:
        d = (b - a).normalized()
        out.append(curve([b, b + d * 0.008], [r * 0.6, r * 0.55], cap, w, seg=6, n=1))
    return out


W_BODY = seg_weights(arm, SEGS, ['hips', 'spine', 'chest', 'neck'], 6)
# ---------- thân dung nham ----------
torso = [curve([(0, -0.02, 0.6), (0, -0.02, 0.78), (0, 0, 1.0), (0, 0.02, 1.24), (0, 0.04, 1.38)], [0.24, 0.2, 0.31, 0.38, 0.24], MAGMA, 'hips', seg=16, n=10),
         curve([(0, 0.0, 1.3), (0, 0.13, 1.42), (0, 0.29, 1.54)], [0.24, 0.17, 0.13], MAGMA, 'neck', seg=12, n=4), ball((0, -0.03, 0.62), (0.27, 0.2, 0.16), MAGMA, 'hips')]
torso += both([ball((0.3, 0.02, 1.33), (0.22, 0.2, 0.17), MAGMA, 'chest')])
body = [blob(torso, MAGMA, W_BODY, voxel=0.025, smooth=4, tris=2200, cut=[ball((0, 0.4, 1.12), (0.17, 0.24, 0.19), MAGMA, 'chest')])]
body += [ball((0, 0.2, 1.12), (0.15, 0.12, 0.17), CORE, 'core', seg=14, rings=9)]
for i in range(7):  # lưỡi lửa quanh lõi
    a = i / 7 * 2 * math.pi
    x, y = math.cos(a), math.sin(a)
    body.append(curve([(x * 0.1, 0.26, 1.12 + y * 0.11), (x * 0.2, 0.33, 1.12 + y * 0.22), (x * 0.17, 0.4, 1.12 + y * 0.2)], [0.035, 0.03, 0.003], HOT, 'core', seg=5, n=4))
body += both([curve([(0.19 - 0.02 * (i % 3), 0.35, 1.31 - i * 0.12), (0.26, 0.34, 1.3 - i * 0.12), (0.36, 0.2, 1.31 - i * 0.12), (0.33, 0.0, 1.34 - i * 0.12)], [0.012, 0.04, 0.05, 0.03], ROCK, 'chest', seg=5, n=6) for i in range(4)])

# Lưng: hai bả vai đá ôm lấy sống lưng nứt đỏ, một hàng gai chạy từ gáy xuống hông. Nhìn từ sau thấy rõ vai, eo, sống lưng.
def plate(c, size, w, yaw=0, pitch=0, roll=0, mat=ROCK):
    """Mảng cơ đá: khối dẹt cạnh tròn, mặt đẽo."""
    p = ellipsoid(C(c), size, mat, w, seg=12, rings=7, rot=rot('Z', -yaw) @ rot('X', pitch) @ rot('Y', -roll))
    mid = C(c)
    for i, v in enumerate(p.verts):
        d = v - mid
        n = math.sin(v.x * 23 + v.z * 9) * math.sin(v.y * 19 + v.z * 27)
        p.verts[i] = mid + d * (1 + 0.1 * n)
    return p


body += both([plate((0.2, -0.17, 1.26), (0.2, 0.13, 0.2), 'chest', yaw=-14, pitch=-12), plate((0.17, -0.2, 1.0), (0.15, 0.1, 0.16), 'chest', yaw=-10), plate((0.33, -0.08, 1.06), (0.12, 0.14, 0.2), 'chest', roll=-10),
              plate((0.12, -0.19, 0.8), (0.11, 0.08, 0.11), 'spine', yaw=-8)])
for i, (y, z, h, r) in enumerate(((-0.02, 1.42, 0.3, 0.075), (-0.15, 1.36, 0.42, 0.09), (-0.24, 1.22, 0.4, 0.085), (-0.27, 1.06, 0.32, 0.075), (-0.25, 0.9, 0.24, 0.065), (-0.22, 0.75, 0.17, 0.055))):
    body += column((0, y + 0.06, z - 0.04), (0, y - h * 0.62, z + h * 0.72), r, 'chest' if z > 1 else 'spine' if z > 0.78 else 'hips', cap=HOT if i in (1, 3) else None)
for i in range(9):  # hông
    a = i / 9 * 2 * math.pi
    body.append(boulder((math.sin(a) * 0.24, math.cos(a) * 0.17 - 0.02, 0.6 + 0.04 * (i % 2)), (0.1, 0.075, 0.11), 'hips', turn=math.degrees(a)))

# ---------- đầu: ngẩng hẳn khỏi vai, hai sừng cong, hàm như lò ----------
H = lambda x, y, z: (x * 1.5, 0.3 + (y - 0.3) * 1.45, 1.58 + (z - 1.39) * 1.5)
K = lambda *r: tuple(v * 1.48 for v in r)
skull_core = [ball(H(0, 0.33, 1.4), K(0.13, 0.14, 0.11), ROCK, 'head'), ball(H(0, 0.44, 1.43), K(0.125, 0.07, 0.04), ROCK, 'head'), ball(H(0, 0.44, 1.35), K(0.085, 0.08, 0.05), ROCK, 'head')]
skull_core += both([ball(H(0.1, 0.37, 1.36), K(0.045, 0.08, 0.06), ROCK, 'head')])
body.append(blob(skull_core, ROCK, 'head', voxel=0.02, smooth=2, tris=760, cut=[ball(H(k * 0.055, 0.51, 1.395), K(0.036, 0.05, 0.019), ROCK, 'head') for k in (1, -1)]))
body += both([ball(H(0.055, 0.47, 1.395), K(0.032, 0.02, 0.016), CORE, 'head', seg=7, rings=5)])
body += [boulder(H(0, 0.42, 1.27), K(0.12, 0.13, 0.055), 'jaw', rough=0.1), ball(H(0, 0.42, 1.315), K(0.085, 0.1, 0.02), HOT, 'jaw', seg=9, rings=5)]
body += both([spike(H(0.03 + i * 0.032, 0.53 - i * 0.03, 1.29), H(0.032 + i * 0.034, 0.545 - i * 0.03, 1.355), 0.024, CRUST, 'jaw', seg=4, n=2) for i in range(2)])
# Sừng vươn ngang rồi cong lên, đầu sừng còn đỏ: nhìn từ hướng nào cũng biết đâu là đầu.
body += both([curve([H(0.09, 0.32, 1.45), H(0.2, 0.28, 1.5), H(0.29, 0.29, 1.62), H(0.27, 0.36, 1.75)], [0.085, 0.07, 0.048, 0.012], BASALT, 'head', seg=7, n=9), curve([H(0.285, 0.31, 1.68), H(0.268, 0.365, 1.765)], [0.03, 0.006], HOT, 'head', seg=6, n=2)])
body += [curve([H(0, 0.36, 1.52), H(0.012, 0.28, 1.51), H(-0.01, 0.2, 1.44)], [0.012, 0.024, 0.01], HOT, 'head', seg=5, n=5)]  # vết nứt đỏ chạy qua đỉnh sọ


def limbs():
    out = []
    pts = {n: V((-SEGS[n][0].x, -SEGS[n][0].y, SEGS[n][0].z)) for n in ('arm_R', 'fore_R', 'hand_R', 'thigh_R', 'shin_R', 'foot_R')}
    sh, el, wr, hip, knee, ankle = pts.values()
    seg = lambda a, b, ra, rb, w: curve([a, a.lerp(b, 0.5), b], [ra, (ra + rb) / 2 * 1.05, rb], MAGMA, w, seg=9, n=4)
    out += [seg(sh, el, 0.15, 0.1, 'arm_R'), seg(el, wr, 0.11, 0.15, 'fore_R'), seg(hip, knee, 0.15, 0.11, 'thigh_R'), seg(knee, ankle, 0.11, 0.1, 'shin_R')]
    # Đá bám rời quanh các đoạn, khe giữa chúng lộ dung nham.
    def crust(a, b, r, n, size, w, k0=0.12, k1=0.9):
        d = (b - a).normalized()
        x = (V((0, 1, 0)) - d * d.y).normalized()
        y = d.cross(x)
        for i in range(n):
            th, k = i * 2.4, k0 + (k1 - k0) * (i + 0.5) / n
            c = a.lerp(b, k) + (x * math.cos(th) + y * math.sin(th)) * r
            out.append(boulder(tuple(c), tuple(size * rnd.uniform(0.8, 1.2) for _ in range(3)), w, turn=rnd.uniform(0, 90), seg=7))
    crust(sh, el, 0.115, 9, 0.085, 'arm_R')
    crust(el, wr, 0.13, 10, 0.085, 'fore_R')
    crust(hip, knee, 0.11, 7, 0.08, 'thigh_R')
    crust(knee, ankle, 0.085, 6, 0.075, 'shin_R')
    out += [boulder(tuple(el + V((0.03, -0.07, 0))), (0.1, 0.11, 0.1), 'fore_R', BASALT), boulder(tuple(knee + V((0, 0.07, 0.01))), (0.1, 0.075, 0.1), 'shin_R', BASALT)]
    # Nắm đấm khổng lồ, luôn còn kể cả khi vỡ giáp.
    out.append(boulder((0.74, 0.11, 0.28), (0.18, 0.21, 0.17), 'hand_R', seg=11, rings=7, rough=0.07))
    out.append(ball(tuple(wr), 0.135, MAGMA, 'hand_R', seg=9, rings=6))
    for i in range(4):
        y = 0.11 + (i - 1.5) * 0.1
        out.append(boulder((0.85, y, 0.23), (0.075, 0.056, 0.1), 'hand_R', BASALT, rough=0.1))
        out.append(boulder((0.79, y, 0.13), (0.085, 0.052, 0.07), 'hand_R', rough=0.1))
    out.append(boulder((0.65, 0.29, 0.25), (0.07, 0.1, 0.07), 'hand_R', turn=30))
    # Bàn chân ba khối.
    out.append(boulder((0.275, 0.03, 0.085), (0.12, 0.16, 0.08), 'foot_R', rough=0.08))
    for i in range(3):
        out.append(boulder((0.19 + i * 0.09, 0.19 - abs(i - 1) * 0.03, 0.055), (0.05, 0.075, 0.05), 'foot_R', BASALT, rough=0.1))
    return out


body += limbs() + [p.mirrored() for p in limbs()]

# ---------- giáp than: vỡ ra khi đâm vào cột ----------


def slab(c, size, w, yaw=0, pitch=0, roll=0, mat=CRUST):
    """Tấm giáp dày, mép vát, mặt hơi méo."""
    p = bevel_box(C(c), size, mat, w, rot=rot('Z', -yaw) @ rot('X', pitch) @ rot('Y', -roll), b=0.22)
    mid = C(c)
    for i, v in enumerate(p.verts):
        n = math.sin(v.x * 31 + v.z * 17) * math.sin(v.y * 23 + v.z * 29)
        p.verts[i] = mid + (v - mid) * (1 + 0.09 * n)
    return p


armor0 = [slab((0, 0.47, 1.04), (0.3, 0.1, 0.26), 'chest', pitch=-14), slab((0, 0.45, 1.24), (0.26, 0.1, 0.16), 'chest', pitch=14)]
half = [slab((0.24, 0.41, 1.15), (0.27, 0.12, 0.38), 'chest', yaw=30), slab((0.4, 0.23, 1.12), (0.24, 0.12, 0.34), 'chest', yaw=66), slab((0.17, 0.3, 0.87), (0.26, 0.11, 0.17), 'spine', yaw=24, pitch=-16),
        slab((0.24, 0.31, 1.38), (0.2, 0.12, 0.16), 'chest', yaw=30, pitch=20), slab((0.13, 0.2, 0.68), (0.2, 0.1, 0.22), 'hips', yaw=18)]
# Vai: tảng tròn lớn tách hẳn khỏi đầu, ba gai ngắn mọc ra ngoài.
half += [boulder((0.57, 0.0, 1.43), (0.25, 0.27, 0.2), 'clav_R', CRUST, seg=13, rings=8, rough=0.06), slab((0.69, 0.05, 1.29), (0.13, 0.36, 0.26), 'clav_R', roll=-24)]
for x, y, h, r in ((0.66, -0.12, 0.26, 0.075), (0.72, 0.04, 0.22, 0.07), (0.6, -0.2, 0.18, 0.06)):
    half += column((x, y, 1.47), (x + h * 0.75, y * 1.25 - 0.02, 1.5 + h * 0.8), r, 'clav_R', cap=HOT if h > 0.25 else None)
# Bao tay và giáp chân.
for i, th in enumerate((-70, -15, 40, 95, 150)):
    a = math.radians(th)
    half.append(slab((0.71 + math.cos(a) * 0.19, 0.03 + math.sin(a) * 0.2, 0.66), (0.075, 0.17, 0.36), 'fore_R', yaw=-th, pitch=0))
half += [spike((0.82, -0.08, 0.86), (0.98, -0.2, 1.06), 0.07, BASALT, 'fore_R', seg=6, n=3), slab((0.29, 0.17, 0.5), (0.2, 0.08, 0.2), 'thigh_R', yaw=14, pitch=-20), slab((0.29, 0.14, 0.24), (0.17, 0.08, 0.2), 'shin_R', yaw=8)]
armor0 += both(half)
for i in range(5):  # gờ trán che đầu
    x = (i - 2) * 0.075
    armor0.append(slab(H(x, 0.43 - abs(x) * 0.4, 1.49 - abs(x) * 0.3), K(0.085, 0.17, 0.05), 'head', pitch=-12, yaw=x * 140, mat=BASALT))
# Than còn đỏ lọt qua khe giáp ngực: chỗ yếu luôn đoán được.
armor0 += [curve([(0.0, 0.525, 1.16 + 0.1), (0.02, 0.535, 1.16), (-0.015, 0.53, 1.02)], [0.012, 0.02, 0.008], HOT, 'chest', seg=5, n=5)]


def outward(p):
    c = sum(p.verts, V()) / len(p.verts)
    if sum((p.verts[f[0]] - c).dot((p.verts[f[i]] - c).cross(p.verts[f[i + 1]] - c)) for f in p.faces for i in range(1, len(f) - 1)) < 0:
        p.faces = [tuple(reversed(f)) for f in p.faces]
    return p


bpy.context.scene.render.fps = 20
finish({n: [outward(p) for p in ps] for n, ps in (('body', body), ('armor0', armor0))}, colossus_clips.make_clips)
