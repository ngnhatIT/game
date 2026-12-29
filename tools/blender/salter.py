"""Xác Muối: người chết khát ướp muối, da nâu đỏ co quắp lộ giữa lớp vỏ muối trắng hồng, gai muối tua tủa sau lưng, tay phải kết thành lưỡi. Chạy: npm run models -- salter"""
import functools
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(__file__))
import skeleton

shape = {'hips': ((0, 0, 0.95), (0, 0, 1.06)), 'spine': ((0, 0, 1.06), (0, -0.01, 1.24)), 'chest': ((0, -0.01, 1.24), (0, -0.05, 1.5)), 'neck': ((0, -0.03, 1.5), (0, 0.05, 1.6)), 'head': ((0, 0.05, 1.6), (0, 0.08, 1.86)),
         'weapon': ((0.69, 0.04, 0.88), (0.69, 0.04, 1.18))}
for s, k in (('R', 1), ('L', -1)):
    shape |= {f'arm_{s}': ((0.2 * k, -0.02, 1.47), (0.43 * k, -0.05, 1.2)), f'fore_{s}': ((0.43 * k, -0.05, 1.2), (0.65 * k, 0.03, 0.92)), f'hand_{s}': ((0.65 * k, 0.03, 0.92), (0.72 * k, 0.045, 0.83)),
              f'thigh_{s}': ((0.1 * k, 0, 0.94), (0.14 * k, 0.05, 0.51)), f'shin_{s}': ((0.14 * k, 0.05, 0.51), (0.14 * k, -0.03, 0.1)), f'foot_{s}': ((0.14 * k, -0.03, 0.1), (0.15 * k, 0.14, 0.03))}
skeleton.reshape(shape)

import skelet_body
from skelet_body import *
from salter_clips import make_clips
kit.O = C(shape['weapon'][0])
kit.sharpen = lambda o: lib.sharpen(o, 30)  # tinh thể phải có mặt cắt gắt
rnd = random.Random(12)
crystal = functools.partial(skelet_body.crystal, rnd)

HUSK = material('husk', (0.21, 0.065, 0.05), (0.11, 0.035, 0.035), 0.8, bump='crack', scale=20, strength=0.6, edge=(0.42, 0.2, 0.16), edge_amt=0.6)
SALT = material('salt', (0.4, 0.3, 0.31), (0.3, 0.16, 0.19), 0.4, bump='grain', scale=34, strength=0.35, edge=(0.6, 0.52, 0.52), edge_amt=0.55, rough2=0.6)
ROSE = material('rose_salt', (0.44, 0.1, 0.15), (0.3, 0.05, 0.1), 0.3, bump='crack', scale=8, strength=0.35, edge=(0.66, 0.32, 0.36), edge_amt=0.55, glow=0.05, rough2=0.36)
EYE = material('salt_eye', (0.9, 0.5, 0.45), (0.9, 0.5, 0.45), 0.4, strength=0.0, glow=0.9)
skelet_body.IVORY = kit.BONE = HUSK

W_TOP = seg_weights(arm, SEGS, ['hips', 'spine', 'chest', 'neck'], 5)
W_LEGS = seg_weights(arm, SEGS, ['hips', 'thigh_R', 'thigh_L', 'shin_R', 'shin_L'], 6)
W_ARMS = seg_weights(arm, SEGS, ['clav_R', 'arm_R', 'fore_R', 'hand_R'], 6)

# ---------- xác khô: bụng hóp, sườn nổi ----------
body = [blob([ball((0, -0.03, 1.38), (0.185, 0.135, 0.15), HUSK, 'chest'), ball((0, -0.02, 1.17), (0.1, 0.085, 0.13), HUSK, 'spine'), ball((0, 0, 1.0), (0.145, 0.1, 0.09), HUSK, 'hips'),
              curve([(-0.2, -0.03, 1.47), (0, -0.05, 1.49), (0.2, -0.03, 1.47)], [0.06, 0.07, 0.06], HUSK, 'chest'), curve([(0, -0.04, 1.48), (0, 0.05, 1.64)], [0.05, 0.045], HUSK, 'neck')], HUSK, W_TOP, voxel=0.02, smooth=3, tris=520)]
body += both([solid(curve([(0.01, 0.105, z), (w * 0.7, 0.09, z - 0.01), (w, -0.02, z + 0.02), (w * 0.7, -0.13, z + 0.05)], [0.016, 0.02, 0.018, 0.01], HUSK, 'chest', seg=5, n=5)) for w, z in ((0.16, 1.42), (0.185, 1.36), (0.18, 1.3), (0.15, 1.24))])
body += both([blob([curve([(0.1, 0, 0.98), (0.13, 0.04, 0.74), (0.14, 0.05, 0.51)], [0.075, 0.058, 0.05], HUSK, 'hips'), curve([(0.14, 0.05, 0.52), (0.145, -0.01, 0.34), (0.14, -0.03, 0.09)], [0.054, 0.05, 0.034], HUSK, 'hips')], HUSK, W_LEGS, voxel=0.018, smooth=3, tris=240),
              solid(curve([(0.14, -0.07, 0.05), (0.145, 0.05, 0.05), (0.15, 0.17, 0.02)], [0.04, 0.045, 0.02], HUSK, 'foot_R', seg=6, n=3)),
              blob([curve([(0.19, -0.02, 1.47), (0.32, -0.035, 1.34), (0.43, -0.05, 1.2)], [0.058, 0.045, 0.04], HUSK, 'arm_R'), curve([(0.43, -0.05, 1.2), (0.54, -0.01, 1.06), (0.65, 0.03, 0.92)], [0.042, 0.044, 0.03], HUSK, 'arm_R')], HUSK, W_ARMS, voxel=0.015, smooth=3, tris=260)])
face = skull((0, 0.08, 1.72), 0.155, 'head', eyes=EYE, tris=380)
body += [face[0]] + [solid(p) for p in face[1:]] + both([solid(ball((0.034, 0.175, 1.725), (0.026, 0.018, 0.024), EYE, 'head', seg=6, rings=4))])
# Bàn tay trái: ngón khô quắp.
body += [p.mirrored() for p in [solid(ball((0.675, 0.035, 0.885), (0.035, 0.05, 0.045), HUSK, 'hand_R', seg=6, rings=4))] + [solid(curve([(0.69, 0.035 + (i - 1.5) * 0.028, 0.87), (0.735, 0.04 + (i - 1.5) * 0.04, 0.79), (0.72, 0.05 + (i - 1.5) * 0.045, 0.7)], [0.017, 0.014, 0.002], SALT, 'hand_R', seg=5, n=3)) for i in range(4)]]


# ---------- vỏ muối: mảng đóng cục trên chỗ hứng trời ----------
def crust(c, r, w, m=SALT):
    p = ball(c, r, m, w, seg=7, rings=5)
    p.verts = [v + (v - C(c)).normalized() * 0.022 * (rnd.random() - 0.4) for v in p.verts]
    return solid(p)


armor = [crust((0, -0.1, 1.44), (0.2, 0.1, 0.14), 'chest'), crust((0.21, -0.03, 1.5), (0.11, 0.1, 0.075), 'clav_R'), crust((-0.22, -0.03, 1.49), (0.12, 0.105, 0.085), 'clav_L'), crust((0.03, 0.02, 1.83), (0.125, 0.13, 0.06), 'head'), crust((-0.06, 0.02, 1.78), (0.09, 0.12, 0.08), 'head', ROSE),
         crust((0.02, 0.08, 0.98), (0.15, 0.07, 0.07), 'hips'), crust((-0.05, -0.08, 1.02), (0.15, 0.07, 0.08), 'hips', ROSE), crust((-0.34, -0.035, 1.33), (0.07, 0.065, 0.1), 'arm_L'), crust((0.13, 0.08, 0.55), (0.07, 0.05, 0.09), 'shin_R'), crust((-0.14, 0.06, 0.66), (0.07, 0.06, 0.12), 'thigh_L'), crust((0.14, 0.0, 0.14), (0.075, 0.09, 0.06), 'shin_R', ROSE), crust((-0.14, 0.0, 0.2), (0.075, 0.08, 0.12), 'shin_L')]
# Gai lưng xòe quạt: dấu nhận ra từ trên cao.
for x, f, z, dx, df, dz, l, r, m, w in (
        (0.0, -0.14, 1.5, 0.05, -0.5, 1.0, 0.62, 0.075, ROSE, 'chest'), (0.1, -0.13, 1.5, 0.55, -0.45, 0.95, 0.56, 0.062, SALT, 'chest'), (-0.1, -0.14, 1.49, -0.6, -0.5, 0.9, 0.6, 0.068, SALT, 'chest'),
        (0.17, -0.12, 1.44, 1.0, -0.55, 0.5, 0.46, 0.054, ROSE, 'chest'), (-0.18, -0.12, 1.43, -1.0, -0.5, 0.45, 0.5, 0.06, ROSE, 'chest'), (0.05, -0.17, 1.36, 0.25, -1.0, 0.45, 0.42, 0.055, SALT, 'chest'), (-0.07, -0.17, 1.33, -0.35, -1.0, 0.3, 0.38, 0.05, ROSE, 'chest'),
        (0.0, -0.13, 1.18, 0.1, -1.0, 0.25, 0.26, 0.04, SALT, 'spine'), (0.23, -0.02, 1.53, 0.7, 0.1, 1.0, 0.3, 0.05, SALT, 'clav_R'), (-0.25, 0.0, 1.53, -0.6, 0.2, 1.0, 0.34, 0.055, ROSE, 'clav_L'), (-0.29, -0.04, 1.48, -1.0, 0.0, 0.6, 0.28, 0.045, SALT, 'clav_L'),
        (0.05, -0.02, 1.86, 0.35, -0.3, 1.0, 0.24, 0.04, ROSE, 'head'), (-0.05, 0.0, 1.85, -0.45, -0.2, 1.0, 0.2, 0.036, SALT, 'head'), (0.0, -0.08, 1.82, 0.0, -0.8, 1.0, 0.22, 0.038, SALT, 'head'),
        (-0.39, -0.05, 1.27, -0.7, -0.6, 0.5, 0.22, 0.036, ROSE, 'arm_L'), (0.13, 0.12, 0.56, 0.2, 1.0, 0.5, 0.15, 0.03, ROSE, 'shin_R'), (-0.17, 0.09, 0.68, -0.6, 1.0, 0.4, 0.17, 0.034, SALT, 'thigh_L')):
    d = V((dx, df, dz)).normalized()
    armor.append(crystal(V((x, f, z)) - d * 0.03, V((x, f, z)) + d * l, r, m, w, 5, 0.35))
# Dải vải liệm cứng muối ở hông.
armor += [strip(d, w, 1.04, h, skirt_w, rx=0.15, ry=0.11, flare=0.12, nu=3, nv=3, mat=SALT, rag=0.12) for d, w, h in ((0, 60, 0.6), (180, 80, 0.5), (75, 40, 0.68))]

# ---------- lưỡi muối nuốt bàn tay phải ----------
W = V(shape['weapon'][0])
at = lambda x, f, u: tuple(W + V((x, f, u)))
weapon = [crystal(at(0, 0, -0.16), at(0, 0.02, 0.86), 0.085, ROSE, 'weapon', 6, 0.4), crystal(at(0.05, 0.03, -0.1), at(0.12, 0.08, 0.5), 0.055, SALT, 'weapon', 5, 0.45), crystal(at(-0.05, -0.03, -0.1), at(-0.12, -0.06, 0.42), 0.052, SALT, 'weapon', 5, 0.45),
          crystal(at(0.02, -0.05, -0.05), at(0.04, -0.16, 0.3), 0.042, SALT, 'weapon', 5, 0.45)]
a, b = (V(p) for p in shape['fore_R'])
armor += [crystal(a.lerp(b, 0.35) + V(o), a.lerp(b, 1.12) + V(o) * 1.3, 0.06, m, 'fore_R', 5, 0.7) for o, m in (((0.01, 0.035, 0.01), SALT), ((0.02, -0.035, 0), ROSE))]

finish({'body': body, 'armor0': armor, 'weapon0': weapon}, make_clips)
