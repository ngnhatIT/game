"""Xạ Thủ Xương: xương xám trùm mũ đỏ thẫm, cung sừng cao gần bằng người, ống tên xòe sau vai. Chạy: npm run models -- archer"""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
import skeleton

# Dây cung và mũi tên cần xương riêng để kéo được dây.
skeleton.JOINTS['nock'] = ('weapon', (0.625, -0.205, 1.045), (0.625, -0.105, 1.045))
skeleton.JOINTS['arrow'] = ('weapon', (0.625, -0.205, 1.045), (0.625, -0.105, 1.045))
for n in ('nock', 'arrow'):
    skeleton.SEGS[n] = tuple(skeleton.C(p) for p in skeleton.JOINTS[n][1:])

import skelet_body
from skelet_body import *
from archer_clips import make_clips

ASH = material('ash_bone', (0.3, 0.27, 0.23), (0.17, 0.145, 0.13), 0.68, bump='crack', scale=16, strength=0.45, edge=(0.56, 0.52, 0.44), edge_amt=0.7)
EMBER = material('ember', (0.45, 0.2, 0.05), (0.45, 0.2, 0.05), 0.5, strength=0.0, glow=0.8)
RED = material('red_rag', (0.15, 0.018, 0.015), (0.065, 0.01, 0.012), 0.9, bump='weave', scale=45, strength=0.45, edge=(0.42, 0.1, 0.06), edge_amt=0.7)
HORN = material('horn', (0.1, 0.07, 0.05), (0.045, 0.032, 0.026), 0.45, bump='crack', scale=18, strength=0.5, edge=(0.5, 0.38, 0.24), edge_amt=0.8)
FEATHER = material('feather', (0.62, 0.55, 0.44), (0.4, 0.33, 0.26), 0.9, bump='weave', scale=60, strength=0.4)
skelet_body.IVORY = skelet_body.kit.BONE = ASH
skelet_body.SOUL = EMBER

face = head()  # bỏ hai ngọn lửa mắt: chúng đâm xuyên mũ trùm
body = face[:-3] + [face[-2]] + trunk() + arm_bones() + leg_bones() + both(fist())

# ---------- vải ----------
W_COWL = seg_weights(arm, SEGS, ['chest', 'clav_R', 'clav_L'], 3)
W_CAPE = seg_weights(arm, SEGS, ['chest', 'spine', 'hips'], 4)


def hoodie(u, v):
    """Mũ trùm nhọn: hở mặt, chóp kéo ra sau gáy."""
    R = [(0.13, 0.125, 0.15), (0.12, 0.15, 0.178), (0.02, 0.165, 0.19), (-0.09, 0.15, 0.165), (-0.18, 0.1, 0.115), (-0.27, 0.05, 0.055), (-0.35, 0.006, 0.006)]
    f, rx, ru = R[round(v * 6)]
    a = u * 2 * math.pi
    s, k = math.sin(a), math.cos(a)
    return C((s * rx, f + (0.05 * k if v == 0 else 0), 1.75 + k * ru + 0.05 * max(0, k) ** 6 * (1 - v) + 0.06 * v * v))


def cowl(u, v):
    a = u * 2 * math.pi
    rx, ry, z = [(0.115, 0.115, 1.6), (0.2, 0.165, 1.565), (0.285, 0.2, 1.46), (0.315, 0.215, 1.33)][round(v * 3)]
    return C((math.sin(a) * rx, math.cos(a) * ry - 0.015, z - (0.085 * (round(u * 18) % 2) if v == 1 else 0)))


def cape(u, v):
    """Áo choàng cụt rách chéo sau lưng."""
    x, z = (u - 0.5) * (0.42 + 0.2 * v), 1.45 - v * (0.72 + 0.16 * math.sin(u * 9 + 1)) + 0.07 * (round(u * 8) % 2) * (v == 1)
    return C((x, -0.19 - 0.17 * v + 0.12 * (2 * u - 1) ** 2 + 0.02 * math.sin(u * 15) * v, z))


armor = [solid(grid(14, 6, hoodie, RED, 'head', closed=True)), solid(grid(18, 3, cowl, RED, lambda u, v, p: W_COWL(p), closed=True)), grid(8, 6, cape, RED, lambda u, v, p: W_CAPE(p))]
armor += [ring(0.165, 0.115, 1.0, 0.028, LEATHER, 'hips'), solid(ball((0, 0.12, 1.0), (0.045, 0.025, 0.045), HORN, 'hips', seg=6, rings=4))]
armor += [strip(d, w, 1.0, h, skirt_w, nu=3, nv=3, mat=RED) for d, w, h in ((0, 60, 0.56), (180, 90, 0.5), (75, 50, 0.72), (285, 50, 0.66))]
# Bao tay da bên kéo dây, tấm vai sừng bên cầm cung.
a, b = J['fore_L']
armor += [curve([a.lerp(b, 0.15), a.lerp(b, 0.9)], [0.055, 0.05, 0.044], LEATHER, 'fore_L', seg=7, n=2)]
a, b = J['fore_R']
armor += [curve([a.lerp(b, 0.1), a.lerp(b, 0.92)], [0.062, 0.054, 0.046], HORN, 'fore_R', seg=7, n=2)]
armor += both([curve([V(J['shin_R'][0]).lerp(J['shin_R'][1], 0.25), V(J['shin_R'][0]).lerp(J['shin_R'][1], 0.9)], [0.062, 0.058, 0.05], LEATHER, 'shin_R', seg=7, n=2)])
armor += [solid(spike((0.24 + i * 0.045, -0.02 - i * 0.02, 1.5 - i * 0.03), (0.33 + i * 0.075, -0.05 - i * 0.05, 1.7 - i * 0.07), 0.03, HORN, 'clav_R', seg=5, n=2)) for i in range(3)]

# ---------- ống tên chéo lưng, chuôi tên xòe quạt sau vai trái ----------
q0, q1 = V((0.12, -0.24, 1.02)), V((-0.17, -0.2, 1.56))
armor += [solid(curve([q0, q0.lerp(q1, 0.5), q1], [0.05, 0.07, 0.085], LEATHER, 'chest', seg=8, n=3)), solid(curve([q0.lerp(q1, 0.93), q0.lerp(q1, 1.02)], [0.094, 0.094], HORN, 'chest', seg=8, n=1))]
up = (q1 - q0).normalized()
for i, (x, y, l) in enumerate(((0, 0, 0.36), (-0.05, 0.01, 0.31), (0.05, 0.01, 0.33), (0.0, -0.05, 0.28), (-0.035, 0.045, 0.26), (0.04, -0.035, 0.38))):
    s = q1 + V((x, y, 0))
    d = (up + V((x * 3.2, y * 3, 0))).normalized()
    armor += [curve([s, s + d * l], [0.011, 0.011], WOOD, 'chest', seg=4, n=1)]
    side = V((1, 0, 0)).cross(d).normalized()
    for w in (side, d.cross(side).normalized()):
        p0, p1 = s + d * l * 0.52, s + d * l
        armor += [Part([C(p) for p in (p0 - w * 0.012, p0 + w * 0.012, p1 + w * 0.046, p1 + d * 0.02, p1 - w * 0.046)], [(0, 1, 2, 3, 4)], RED if i % 3 == 0 else FEATHER, 'chest')]

# ---------- cung ----------
LIMB = [(0, 0.0, 0.0), (0, 0.035, 0.16), (0, 0.075, 0.42), (0, 0.02, 0.7), (0, -0.12, 0.9), (0, -0.1, 1.06)]
weapon = []
for k in (1, -1):
    weapon += [solid(shaft([(x, f, u * k) for x, f, u in LIMB], [0.034, 0.036, 0.032, 0.026, 0.02, 0.008], HORN, seg=6, n=10))]
    weapon += [solid(shaft([(0, 0.075, 0.36 * k), (0, 0.19, 0.44 * k), (0, 0.24, 0.58 * k)], [0.024, 0.016, 0.002], ASH, seg=5, n=3)), solid(shaft([(0, 0.03, 0.64 * k), (0, 0.12, 0.72 * k), (0, 0.13, 0.84 * k)], [0.02, 0.013, 0.002], ASH, seg=5, n=3))]
    weapon += [solid(shaft([(0, 0.066, 0.3 * k), (0, 0.076, 0.42 * k)], [0.043, 0.041], RED, seg=6, n=1))]
    tip, mid = wp((0, -0.115, 0.95 * k)), wp((0, -0.205, 0))
    weapon += [tube([tip, tip.lerp(mid, 0.5), mid], [0.0075, 0.0075], EMBER, lambda u, v, p: {'weapon': 1.0} if v < 0.1 else {'nock': 1.0} if v > 0.9 else {'weapon': 1 - v, 'nock': v}, seg=4, n=2)]
weapon += [solid(shaft([(0, 0, -0.08), (0, 0.004, 0), (0, 0, 0.08)], [0.041, 0.038, 0.041], LEATHER, seg=6, n=2))]
S = lambda f, x=0, u=0: wp((x, -0.205 + f, u))
weapon += [tube([S(0), S(0.8)], [0.013, 0.013], WOOD, 'arrow', seg=5, n=1), solid(tube([S(0.77), S(0.82), S(0.95)], [0.014, 0.036, 0.002], EMBER, 'arrow', seg=4, n=2))]
weapon += [Part([S(0.02, x * 0.01, u * 0.01), S(0.2, x * 0.01, u * 0.01), S(0.17, x * 0.045, u * 0.045), S(0.0, x * 0.05, u * 0.05)], [(0, 1, 2, 3)], FEATHER, 'arrow') for x, u in ((1, 0), (-0.5, 0.87), (-0.5, -0.87))]

finish({'body': body, 'armor0': armor, 'weapon0': weapon}, make_clips)
