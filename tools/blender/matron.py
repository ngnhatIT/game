"""Mẹ Đầm Lầy: thân gầy mọc lên từ bọc trứng sưng phồng, sừng cành cây phủ rêu, miệng dọc trên bụng. Chạy: npm run models -- matron"""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(__file__))
import brute
from matron_clips import ROOTS

SHAPE = {'hips': ((0, -0.02, 0.55), (0, 0, 0.72)), 'spine': ((0, 0, 0.72), (0, 0.03, 0.95)), 'chest': ((0, 0.03, 0.95), (0, 0.05, 1.27)),
         'neck': ((0, 0.05, 1.27), (0, 0.16, 1.37)), 'head': ((0, 0.16, 1.37), (0, 0.36, 1.45)), 'weapon': ((0.7, 0.28, 0.5), (0.74, 0.4, 0.34))}
EXTRA = {'base': ('hips', (0, -0.12, 0.0), (0, -0.12, 0.17)), 'sac': ('hips', (0, -0.12, 0.5), (0, -0.5, 0.6)), 'jaw': ('head', (0, 0.2, 1.36), (0, 0.42, 1.3))}
for s, k in (('R', 1), ('L', -1)):
    SHAPE |= {f'clav_{s}': ((0.05 * k, 0.04, 1.2), (0.23 * k, 0.03, 1.23)), f'arm_{s}': ((0.23 * k, 0.03, 1.23), (0.54 * k, -0.04, 0.9)),
              f'fore_{s}': ((0.54 * k, -0.04, 0.9), (0.68 * k, 0.26, 0.5)), f'hand_{s}': ((0.68 * k, 0.26, 0.5), (0.74 * k, 0.4, 0.34)),
              f'thigh_{s}': ((0.12 * k, 0, 0.5), (0.12 * k, 0.05, 0.3)), f'shin_{s}': ((0.12 * k, 0.05, 0.3), (0.12 * k, 0, 0.1)), f'foot_{s}': ((0.12 * k, 0, 0.1), (0.12 * k, 0.1, 0.05))}
    EXTRA[f'maw_{s}'] = ('hips', (0.17 * k, 0.12, 0.55), (0.17 * k, 0.34, 0.55))
for i, a in enumerate(ROOTS):
    x, y = math.sin(math.radians(a)), math.cos(math.radians(a))
    EXTRA |= {f'root{i}_0': ('base', (0.34 * x, 0.34 * y - 0.12, 0.26), (0.68 * x, 0.68 * y - 0.12, 0.1)), f'root{i}_1': (f'root{i}_0', (0.68 * x, 0.68 * y - 0.12, 0.1), (1.05 * x, 1.05 * y - 0.12, 0.04))}
brute.body(SHAPE, EXTRA)

import matron_clips
from kit import *

SKIN = material('skin', (0.085, 0.08, 0.05), (0.045, 0.05, 0.03), 0.42, bump='crack', scale=9, strength=0.55, edge=(0.2, 0.18, 0.11), edge_amt=0.55, rough2=0.26)
BELLY = material('belly', (0.2, 0.165, 0.095), (0.12, 0.09, 0.05), 0.34, bump='hammer', scale=16, strength=0.45, edge=(0.34, 0.29, 0.17), edge_amt=0.5, rough2=0.22)
BARK = material('bark', (0.075, 0.052, 0.034), (0.035, 0.026, 0.018), 0.85, bump='crack', scale=17, strength=0.8, edge=(0.2, 0.15, 0.095), edge_amt=0.8)
MOSS = material('moss', (0.06, 0.1, 0.026), (0.03, 0.055, 0.016), 0.95, bump='weave', scale=36, strength=0.6, edge=(0.13, 0.19, 0.06), edge_amt=0.7)
MASK = material('mask', (0.42, 0.37, 0.27), (0.26, 0.21, 0.14), 0.5, bump='crack', scale=13, strength=0.5, edge=(0.62, 0.57, 0.44), edge_amt=0.8)
CLAW = material('claw', (0.05, 0.04, 0.032), (0.02, 0.018, 0.015), 0.32, bump='crack', scale=20, strength=0.3, edge=(0.3, 0.25, 0.17), edge_amt=0.9)
EGG = material('egg', (0.34, 0.26, 0.06), (0.24, 0.15, 0.03), 0.25, bump='grain', scale=12, strength=0.1, glow=0.24, rough2=0.16)
YOLK = material('yolk', (0.5, 0.42, 0.08), (0.4, 0.3, 0.05), 0.3, strength=0.0, glow=0.75)
GUT = material('gut', (0.2, 0.07, 0.03), (0.11, 0.03, 0.02), 0.25, bump='hammer', scale=18, strength=0.5, glow=0.16, rough2=0.15)

rnd = random.Random(5)
W_BODY = seg_weights(arm, SEGS, ['hips', 'spine', 'chest', 'neck', 'sac', 'base'], 5)
W_ARMS = seg_weights(arm, SEGS, ['chest', 'clav_R', 'arm_R', 'fore_R', 'hand_R'], 7)

# ---------- bọc trứng và thân ----------
SAC, SR = (0, -0.42, 0.56), (0.56, 0.56, 0.46)
on = lambda az, el, k=1.0: tuple(c + r * k * d for c, r, d in zip(SAC, SR, (math.cos(el) * math.sin(az), math.cos(el) * math.cos(az), math.sin(el))))  # az 0 = trước, el 0 = ngang
trunk = [ball(SAC, SR, SKIN, 'sac', seg=20, rings=14), ball((0, -0.06, 0.5), (0.37, 0.34, 0.36), SKIN, 'hips', seg=18, rings=12),
         curve([(0, 0, 0.66), (0, -0.01, 0.84), (0, 0.02, 1.02), (0, 0.03, 1.18)], [0.2, 0.125, 0.165, 0.15], SKIN, 'spine', seg=16, n=8),
         curve([(0, 0.02, 1.18), (0, 0.08, 1.3), (0, 0.17, 1.38)], [0.12, 0.07, 0.065], SKIN, 'neck', seg=12, n=5),
         ball((0, -0.12, 0.13), (0.62, 0.66, 0.16), SKIN, 'base', seg=18, rings=8)]
trunk += both([ball((0.15, 0.02, 1.19), (0.13, 0.1, 0.08), SKIN, 'chest'), ball((0.075, 0.13, 1.02), (0.075, 0.06, 0.1), SKIN, 'chest')])
for i in range(7):  # bướu trên bọc: chỗ trứng đang đẩy da lên
    trunk.append(ball(on(rnd.uniform(1.2, 5.1), rnd.uniform(-0.1, 0.8), 0.86), 0.17, SKIN, 'sac', seg=10, rings=7))
body = [blob(trunk, SKIN, W_BODY, voxel=0.024, smooth=5, tris=4600)]

# Trứng chín lộ qua da, viền da nhăn bọc quanh: thứ nhìn rõ nhất từ camera trên cao.
pods = [(math.pi, 1.2, 0.17), (2.35, 0.86, 0.15), (3.95, 0.82, 0.16), (3.1, 0.55, 0.15), (1.72, 0.5, 0.135), (4.6, 0.5, 0.13), (2.5, 0.3, 0.12), (3.8, 0.24, 0.125), (1.95, 0.02, 0.11), (4.3, -0.02, 0.115), (3.1, 0.02, 0.12), (2.9, 0.98, 0.09), (1.3, 0.88, 0.1), (5.0, 0.9, 0.1)]
for az, el, r in pods:
    c, up = V(on(az, el, 0.95)), (V(on(az, el, 1.2)) - V(on(az, el, 1.0))).normalized()
    body.append(ball(tuple(c), (r, r, r), EGG, 'sac', seg=9, rings=6))
    body.append(ball(tuple(c + up * r * 0.55), (r * 0.42,) * 3, YOLK, 'sac', seg=7, rings=5))
    side = up.cross(V((0, 0, 1)))
    side = side.normalized() if side.length > 0.05 else V((1, 0, 0))
    fwd = up.cross(side)
    lip = [tuple(c + up * r * 0.3 + (side * math.cos(q) + fwd * math.sin(q)) * r * (1.0 + 0.06 * math.sin(q * 5))) for q in (i / 10 * 2 * math.pi for i in range(11))]
    body.append(curve(lip, [r * 0.2, r * 0.2], BELLY, 'sac', seg=4, n=10))
for i in range(12):  # gân nổi chạy từ đỉnh bọc xuống
    az = 1.0 + i * 0.39
    body.append(curve([on(az + 0.25 * math.sin(i * 3 + j), 1.15 - j * 0.42, 1.015) for j in range(5)], [0.014, 0.024, 0.02, 0.026, 0.012], BELLY, 'sac', seg=4, n=7))

# Miệng dọc trên bụng: hai môi khép mở, răng cài, ruột sáng bên trong.
body.append(ball((0, 0.17, 0.53), (0.135, 0.16, 0.24), GUT, 'hips', seg=12, rings=9))
body.append(ball((0, 0.235, 0.52), (0.055, 0.1, 0.15), YOLK, 'hips', seg=8, rings=7))
lips = [curve([(0.0, 0.26, 0.83), (0.105, 0.31, 0.7), (0.145, 0.345, 0.53), (0.105, 0.33, 0.35), (0.0, 0.29, 0.24)], [0.03, 0.058, 0.068, 0.055, 0.03], BELLY, 'maw_R', seg=8, n=10)]
for i in range(7):
    k = i / 6
    a = 0.1 * math.sin(k * math.pi) + 0.03
    z = 0.74 - k * 0.42
    lips.append(spike((a, 0.365 - 0.02 * abs(k - 0.5), z), (a - 0.12 + 0.03 * (i % 2), 0.385, z - 0.02), 0.021, MASK, 'maw_R', bend=(0, 0.03, 0), seg=5, n=3))
body += both(lips)

# Sườn nhô trên thân gầy, xương sống gai.
body += both([curve([(0.02, 0.17, 1.13 - i * 0.05), (0.1, 0.155, 1.12 - i * 0.052), (0.155 - i * 0.008, 0.05, 1.14 - i * 0.05), (0.11, -0.09, 1.17 - i * 0.05)], [0.01, 0.018, 0.017, 0.008], BELLY, 'chest', seg=5, n=7) for i in range(5)])
for i in range(7):
    z = 0.84 + i * 0.068
    w = 'spine' if i < 2 else 'chest'
    body.append(spike((0, -0.12 - 0.02 * math.sin(i), z), (0, -0.27 - 0.03 * (i % 2), z + 0.09), 0.032, BARK, w, seg=5, n=3))

# ---------- đầu: mặt nạ sọ hươu, sáu mắt, sừng cành cây ----------
HEAD = V((0, 0.24, 1.42))
at = lambda p, s=1.0: tuple(HEAD + V(p) * s)
face = [ball(at((0, -0.03, 0.03)), (0.105, 0.13, 0.1), MASK, 'head'), ball(at((0, 0.14, -0.03)), (0.066, 0.15, 0.055), MASK, 'head', rot=rot('X', 14)), ball(at((0, 0.25, -0.07)), (0.05, 0.05, 0.036), MASK, 'head')]
face += both([ball(at((0.07, 0.04, 0.035)), (0.045, 0.08, 0.035), MASK, 'head')])
holes = [ball(at((k * 0.078, 0.095, 0.022)), (0.03, 0.045, 0.026), MASK, 'head') for k in (1, -1)] + [ball(at((k * 0.052, 0.165, 0.03)), (0.017, 0.03, 0.016), MASK, 'head') for k in (1, -1)]
body.append(blob(face, MASK, 'head', voxel=0.0125, smooth=3, tris=900, cut=holes))
body += both([ball(at((0.07, 0.085, 0.02)), 0.023, YOLK, 'head', seg=7, rings=5), ball(at((0.047, 0.158, 0.026)), 0.013, YOLK, 'head', seg=6, rings=4), ball(at((0.036, 0.055, 0.102)), 0.014, YOLK, 'head', seg=6, rings=4)])
body.append(blob([ball(at((0, 0.17, -0.105)), (0.042, 0.12, 0.022), MASK, 'jaw'), ball(at((0, 0.04, -0.075)), (0.07, 0.08, 0.03), MASK, 'jaw')], MASK, 'jaw', voxel=0.012, smooth=2, tris=260))
body += both([spike(at((0.035, 0.12 + i * 0.045, -0.055)), at((0.037, 0.125 + i * 0.045, -0.1 - 0.012 * (i % 2))), 0.009, MASK, 'head', seg=4, n=2) for i in range(4)])


def antler():
    out = [curve([at(p) for p in ((0.06, -0.05, 0.09), (0.2, -0.13, 0.2), (0.36, -0.12, 0.36), (0.42, -0.02, 0.56), (0.36, 0.06, 0.72))], [0.036, 0.034, 0.028, 0.019, 0.004], BARK, 'head', seg=7, n=12)]
    twigs = [((0.2, -0.13, 0.2), (0.3, 0.0, 0.24), (0.34, 0.1, 0.36), 0.022), ((0.29, -0.13, 0.28), (0.44, -0.22, 0.34), (0.56, -0.2, 0.48), 0.022), ((0.37, -0.11, 0.38), (0.5, -0.06, 0.46), (0.58, 0.04, 0.6), 0.019),
             ((0.41, -0.05, 0.5), (0.32, -0.14, 0.62), (0.3, -0.18, 0.74), 0.015), ((0.12, -0.09, 0.14), (0.13, -0.14, 0.3), (0.2, -0.17, 0.44), 0.018)]
    for a, b, c, r in twigs:
        out.append(curve([at(a), at(b), at(c)], [r, r * 0.8, 0.003], BARK, 'head', seg=5, n=6))
    for p, l in (((0.26, -0.13, 0.25), 0.3), ((0.38, -0.1, 0.4), 0.26), ((0.5, -0.21, 0.4), 0.28), ((0.46, -0.08, 0.44), 0.18), ((0.33, 0.07, 0.33), 0.16), ((0.16, -0.12, 0.17), 0.22)):  # rêu rủ
        a = V(at(p))
        w = rnd.uniform(0.022, 0.036)
        out.append(curve([tuple(a), tuple(a + V((0.012, -0.01, -l * 0.5))), tuple(a + V((-0.01, 0.0, -l)))], [w, w * 1.15, 0.004], MOSS, 'head', seg=5, n=5, flat=0.4))
    return out


body += antler() + [p.mirrored() for p in antler()]

# Tóc rêu: đổ từ đỉnh đầu qua vai và lưng, bám ngực nên không xuyên khi cúi.
hair_w = seg_weights(arm, SEGS, ['head', 'neck', 'chest', 'spine'], 4)
for i in range(17):
    a = math.radians(70 + 220 * i / 16)
    x, y = math.sin(a), math.cos(a)
    l = rnd.uniform(0.6, 0.82) if 3 < i < 13 else rnd.uniform(0.36, 0.5)
    pts = [at((x * 0.05, y * 0.05 - 0.03, 0.11)), at((x * 0.12, y * 0.11 - 0.04, 0.02)), (x * 0.2, y * 0.17 + 0.02, 1.25), (x * 0.24, y * 0.24 + 0.0, 1.25 - l * 0.45), (x * 0.23, y * 0.26, 1.25 - l)]
    body.append(curve(pts, [0.03, 0.045, 0.055, 0.045, 0.004], MOSS, hair_w, seg=5, n=7, flat=0.35))


# ---------- tay ----------
def arm_parts():
    sh, el, wr, tip = ((0.23, 0.03, 1.23), (0.54, -0.04, 0.9), (0.68, 0.26, 0.5), (0.74, 0.4, 0.34))
    limb = blob([curve([(0.13, 0.03, 1.2), sh, (0.39, 0.0, 1.07), el], [0.085, 0.082, 0.056, 0.05], SKIN, 'arm_R', seg=12, n=10), curve([el, (0.63, 0.1, 0.74), wr, (0.7, 0.31, 0.45)], [0.052, 0.068, 0.046, 0.055], SKIN, 'fore_R', seg=12, n=10), ball(el, 0.06, SKIN, 'fore_R')],
                SKIN, W_ARMS, voxel=0.018, smooth=4, tris=850)
    out = [limb, spike((0.54, -0.07, 0.9), (0.6, -0.27, 0.98), 0.036, BARK, 'fore_R', bend=(0, -0.02, -0.03))]
    w, d = V(wr), (V(tip) - V(wr)).normalized()
    side = V((0.75, -0.55, 0)).normalized()
    nrm = d.cross(side).normalized()
    P = lambda a, b, c: tuple(w + d * a + side * b + nrm * c)
    if P(0, 0, 1)[2] < w.z:
        nrm = -nrm
    out.append(ball(P(0.07, 0, 0), (0.07, 0.065, 0.075), SKIN, 'hand_R', seg=10, rings=7))
    for i, (b, l) in enumerate(((-0.06, 0.92), (-0.02, 1.08), (0.022, 1.04), (0.062, 0.88))):
        out.append(curve([P(0.08, b, 0.01), P(0.17 * l, b * 1.6, 0.045), P(0.27 * l, b * 2.0, 0.02), P(0.33 * l, b * 2.1, -0.02)], [0.026, 0.024, 0.021, 0.018], SKIN, 'hand_R', seg=6, n=6))
        out.append(ball(P(0.17 * l, b * 1.6, 0.045), 0.029, SKIN, 'hand_R', seg=6, rings=4))
        out.append(spike(P(0.31 * l, b * 2.08, 0.0), P(0.5 * l, b * 2.2, -0.14), 0.023, CLAW, 'hand_R', bend=(0, 0.01, 0.035), seg=6, n=5))
    out.append(curve([P(0.05, -0.05, 0), P(0.1, -0.13, -0.01), P(0.17, -0.15, -0.05)], [0.027, 0.023, 0.016], SKIN, 'hand_R', seg=6, n=4))
    out.append(spike(P(0.16, -0.15, -0.04), P(0.27, -0.13, -0.14), 0.019, CLAW, 'hand_R', seg=5, n=4))
    for i in range(5):  # rêu rủ dưới cẳng tay
        k = 0.12 + i * 0.17
        a = V(el).lerp(V(wr), k) + V((0, 0, -0.03))
        l = 0.26 - 0.03 * abs(i - 2)
        out.append(curve([tuple(a), tuple(a + V((0.01, 0, -l * 0.5))), tuple(a + V((0, 0.01, -l)))], [0.03, 0.036, 0.004], MOSS, 'fore_R', seg=5, n=4, flat=0.4))
    for i in range(3):
        a = V((0.16 + i * 0.07, -0.01 - 0.02 * i, 1.3 - i * 0.02))
        out.append(ball(tuple(a), (0.07, 0.075, 0.03), MOSS, 'clav_R' if i < 2 else 'arm_R', seg=8, rings=5, rot=rot('Y', 20 * i)))
    return out


body += arm_parts() + [p.mirrored() for p in arm_parts()]

# ---------- rễ ----------
for i, a in enumerate(ROOTS):
    x, y = math.sin(math.radians(a)), math.cos(math.radians(a))
    w = seg_weights(arm, SEGS, ['base', f'root{i}_0', f'root{i}_1'], 6)
    p = lambda r, z, off=0.0: (x * r + y * off, y * r - x * off - 0.12, z)
    b = 0.07 if i % 2 else -0.07
    body.append(curve([p(0.18, 0.3), p(0.42, 0.22, b * 0.5), p(0.68, 0.09, b), p(0.92, 0.055, -b * 0.4), p(1.12, 0.04, -b * 1.6)], [0.15, 0.125, 0.085, 0.052, 0.006], BARK if i % 2 else SKIN, w, seg=8, n=10))
    for j in range(4):  # giác hút hoặc rễ con
        q = 0.45 + j * 0.15
        body.append(spike(p(q, 0.13 - j * 0.02, b), p(q + 0.1, 0.03, b + (0.16 if j % 2 else -0.16)), 0.03 - j * 0.004, BARK, f'root{i}_{0 if q < 0.68 else 1}', seg=4, n=3))
for i in range(16):  # rêu và lau quanh chân bọc
    a = i / 16 * 2 * math.pi
    x, y = math.sin(a), math.cos(a)
    if abs(x) < 0.25 and y > 0:
        continue
    body.append(curve([(x * 0.4, y * 0.42 - 0.14, 0.36), (x * 0.58, y * 0.6 - 0.14, 0.2), (x * 0.68, y * 0.7 - 0.14, 0.03)], [0.05, 0.07, 0.008], MOSS, 'base', seg=5, n=5, flat=0.35))


def outward(p):
    """Mảnh đơn có mặt quay vào trong thì lật lại kẻo AO nướng ra đen."""
    c = sum(p.verts, V()) / len(p.verts)
    if sum((p.verts[f[0]] - c).dot((p.verts[f[i]] - c).cross(p.verts[f[i + 1]] - c)) for f in p.faces for i in range(1, len(f) - 1)) < 0:
        p.faces = [tuple(reversed(f)) for f in p.faces]
    return p


bpy.context.scene.render.fps = 20  # game tự chỉnh nhịp clip; ít khung thì nhẹ file
finish({'body': [outward(p) for p in body]}, matron_clips.make_clips)
