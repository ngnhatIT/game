"""Chó Săn Xương: bốn chân, sườn phơi, gai sống lưng và cặp sừng vuốt ngược. Chạy: npm run models -- hound

Dùng lại tên xương của người: tay là chân trước, đùi và ống chân là chân sau; thêm hàm và đuôi.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
import skeleton

J = skeleton.JOINTS
J['weapon'] = ('head', None, None)  # răng nanh: vệt đòn mọc từ mõm
J |= {'jaw': ('head', None, None), 'tail0': ('hips', None, None), 'tail1': ('tail0', None, None), 'tail2': ('tail1', None, None)}
shape = {
    'hips': ((0, -0.42, 0.74), (0, -0.28, 0.79)), 'spine': ((0, -0.28, 0.79), (0, 0.0, 0.82)), 'chest': ((0, 0.0, 0.82), (0, 0.36, 0.8)),
    'neck': ((0, 0.36, 0.82), (0, 0.55, 0.96)), 'head': ((0, 0.55, 0.96), (0, 0.9, 0.9)), 'jaw': ((0, 0.6, 0.9), (0, 0.86, 0.82)), 'weapon': ((0, 0.78, 0.86), (0, 0.98, 0.86)),
    'tail0': ((0, -0.47, 0.79), (0, -0.66, 0.77)), 'tail1': ((0, -0.66, 0.77), (0, -0.85, 0.68)), 'tail2': ((0, -0.85, 0.68), (0, -1.02, 0.54)),
}
for s, k in (('R', 1), ('L', -1)):
    shape |= {
        f'clav_{s}': ((0.05 * k, 0.24, 0.92), (0.14 * k, 0.32, 0.74)), f'arm_{s}': ((0.14 * k, 0.32, 0.74), (0.165 * k, 0.17, 0.5)),
        f'fore_{s}': ((0.165 * k, 0.17, 0.5), (0.165 * k, 0.24, 0.19)), f'hand_{s}': ((0.165 * k, 0.24, 0.19), (0.17 * k, 0.32, 0.03)),
        f'thigh_{s}': ((0.1 * k, -0.42, 0.72), (0.15 * k, -0.25, 0.47)), f'shin_{s}': ((0.15 * k, -0.25, 0.47), (0.15 * k, -0.52, 0.25)),
        f'foot_{s}': ((0.15 * k, -0.52, 0.25), (0.155 * k, -0.4, 0.03)),
    }
skeleton.reshape(shape)

import skelet_body
from skelet_body import *
from hound_clips import make_clips

ASH = material('ash_bone', (0.36, 0.31, 0.24), (0.2, 0.165, 0.13), 0.66, bump='crack', scale=16, strength=0.45, edge=(0.62, 0.56, 0.45), edge_amt=0.7)
HIDE = material('hide', (0.085, 0.03, 0.026), (0.035, 0.016, 0.018), 0.6, bump='crack', scale=20, strength=0.7, edge=(0.26, 0.1, 0.07), edge_amt=0.6)
BLOOD = material('blood_glow', (0.45, 0.1, 0.05), (0.45, 0.1, 0.05), 0.5, strength=0.0, glow=0.85)
skelet_body.IVORY = kit.BONE = ASH
D = {n: (V(h), V(t)) for n, (h, t) in shape.items()}


def limb(a, b, r, w, seg=6, off=(0, 0, 0)):
    return long_bone(a, b, r, w, seg, off)


body = []
# ---------- sọ sói: mõm dài, hàm rời, sừng vuốt ra sau ----------
H = lambda r, f, u: (r, 0.6 + f, 0.965 + u)
core = [ball(H(0, -0.02, 0.02), (0.088, 0.115, 0.08), ASH, 'head'), ball(H(0, 0.13, -0.02), (0.052, 0.14, 0.046), ASH, 'head'), ball(H(0, 0.25, -0.03), (0.038, 0.055, 0.034), ASH, 'head'), ball(H(0, 0.05, 0.045), (0.06, 0.07, 0.035), ASH, 'head'),
        *both([ball(H(0.066, 0.05, -0.012), (0.026, 0.075, 0.024), ASH, 'head')])]
body += [blob(core, ASH, 'head', voxel=0.009, smooth=3, tris=560, cut=[ball(H(k * 0.055, 0.072, 0.028), (0.026, 0.032, 0.022), ASH, 'head') for k in (1, -1)] + [ball(H(0, 0.3, -0.008), (0.018, 0.03, 0.014), ASH, 'head')])]
body += both([solid(ball(H(0.047, 0.066, 0.028), (0.021, 0.022, 0.019), BLOOD, 'head', seg=6, rings=4)),
              solid(curve([H(0.055, -0.03, 0.075), H(0.105, -0.13, 0.15), H(0.135, -0.27, 0.17), H(0.12, -0.39, 0.13)], [0.034, 0.029, 0.018, 0.002], ASH, 'head', seg=6, n=6)),
              solid(curve([H(0.07, -0.05, 0.02), H(0.14, -0.11, 0.03), H(0.17, -0.2, 0.0)], [0.022, 0.015, 0.002], ASH, 'head', seg=5, n=3))])
jaw = [curve([(k * 0.06, 0.6, 0.905), (k * 0.045, 0.74, 0.865), (0.0, 0.865, 0.852)], [0.019, 0.02, 0.017], ASH, 'jaw') for k in (1, -1)]
body += [blob(jaw, ASH, 'jaw', voxel=0.008, smooth=2, tris=180), solid(ball((0, 0.71, 0.885), (0.03, 0.09, 0.012), HIDE, 'jaw', seg=6, rings=4))]
for k in (1, -1):
    for f, l, r in ((0.27, 0.075, 0.012), (0.215, 0.036, 0.009), (0.17, 0.04, 0.009), (0.125, 0.034, 0.009)):
        body += [curve([H(k * 0.034, f, -0.045), H(k * 0.037, f + 0.004, -0.045 - l)], [r, 0.002], ASH, 'head', seg=4, n=1)]
    for y, l, r in ((0.845, 0.065, 0.011), (0.79, 0.034, 0.008), (0.74, 0.034, 0.008)):
        body += [curve([(k * 0.03, y, 0.868), (k * 0.032, y + 0.006, 0.868 + l)], [r, 0.002], ASH, 'jaw', seg=4, n=1)]

# ---------- sống lưng, gai, đuôi ----------
W_SPINE = seg_weights(arm, SEGS, ['hips', 'spine', 'chest', 'neck'], 5)
wt = lambda u, v, p: W_SPINE(p)
body += [solid(curve([(0, -0.47, 0.79), (0, -0.28, 0.83), (0, -0.05, 0.86), (0, 0.2, 0.87), (0, 0.38, 0.86), (0, 0.55, 0.96)], [0.036, 0.05] * 7 + [0.036], ASH, wt, seg=6, n=14))]
for i, (f, z, l) in enumerate(((-0.36, 0.83, 0.07), (-0.26, 0.85, 0.09), (-0.15, 0.87, 0.115), (-0.04, 0.885, 0.14), (0.07, 0.895, 0.165), (0.18, 0.9, 0.175), (0.28, 0.9, 0.15), (0.38, 0.9, 0.11), (0.47, 0.94, 0.075))):
    w = 'hips' if f < -0.3 else 'spine' if f < 0 else 'chest' if f < 0.36 else 'neck'
    body += [solid(spike((0, f, z - 0.02), (0, f - l * 0.75, z + l), 0.024, ASH, w, seg=5, n=2))]
for i in range(3):
    a, b = D[f'tail{i}']
    body += [solid(curve([a.lerp(b, k / 4) for k in range(5)], [0.03 - i * 0.007, 0.021 - i * 0.005] * 2 + [0.024 - i * 0.007], ASH, f'tail{i}', seg=5, n=4)), solid(spike(a.lerp(b, 0.4), a.lerp(b, 0.75) + V((0, 0, 0.075 - i * 0.015)), 0.014, ASH, f'tail{i}', seg=4, n=1))]
body += [solid(spike(D['tail2'][1] - V((0, -0.02, 0.0)), D['tail2'][1] + V((0, -0.13, -0.13)), 0.018, ASH, 'tail2', seg=5, n=2))]

# ---------- lồng ngực hở, lõi máu bên trong ----------
rib = []
for i, (f, w, low) in enumerate(((0.33, 0.12, 0.56), (0.24, 0.15, 0.51), (0.15, 0.165, 0.49), (0.06, 0.16, 0.51), (-0.03, 0.145, 0.56), (-0.12, 0.115, 0.64))):
    pts = [(0.02, f, 0.86), (w * 0.8, f - 0.02, 0.83), (w, f - 0.01, 0.7), (w * 0.72, f + 0.03, low + 0.05), (0.015 if i < 4 else w * 0.5, f + 0.06, low)]
    rib.append(solid(curve(pts, [0.018, 0.021, 0.02, 0.017, 0.011], ASH, 'chest' if f > -0.05 else 'spine', seg=5, n=6)))
body += both(rib)
body += [solid(curve([(0, 0.4, 0.62), (0, 0.27, 0.545), (0, 0.1, 0.55)], [0.034, 0.03, 0.016], ASH, 'chest', seg=5, n=3)), solid(ball((0, 0.15, 0.69), (0.075, 0.12, 0.075), BLOOD, 'chest', seg=7, rings=5))]

# ---------- bắp thịt khô: vai, đùi, cổ ----------
W_HIND = seg_weights(arm, SEGS, ['hips', 'thigh_R', 'thigh_L', 'shin_R', 'shin_L'], 6)
W_FORE = seg_weights(arm, SEGS, ['chest', 'clav_R', 'arm_R', 'fore_R'], 6)
hind = [ball((0, -0.4, 0.76), (0.11, 0.13, 0.085), HIDE, 'hips')] + both([curve([(0.08, -0.42, 0.75), (0.13, -0.35, 0.6), (0.15, -0.25, 0.47)], [0.085, 0.092, 0.042], HIDE, 'hips', seg=10), curve([(0.15, -0.27, 0.48), (0.15, -0.4, 0.35), (0.15, -0.5, 0.26)], [0.05, 0.042, 0.02], HIDE, 'hips', seg=8)])
body += [blob(hind, HIDE, W_HIND, voxel=0.014, smooth=4, tris=900)]
front = [ball((0.115, 0.27, 0.8), (0.045, 0.1, 0.12), HIDE, 'hips'), curve([(0.13, 0.3, 0.8), (0.155, 0.27, 0.66), (0.165, 0.18, 0.51)], [0.07, 0.065, 0.034], HIDE, 'hips', seg=10), curve([(0.165, 0.18, 0.5), (0.165, 0.21, 0.37), (0.165, 0.24, 0.24)], [0.038, 0.034, 0.018], HIDE, 'hips', seg=8)]
body += both([blob(front, HIDE, W_FORE, voxel=0.013, smooth=3, tris=520)])
W_NECK = seg_weights(arm, SEGS, ['chest', 'neck', 'head'], 5)
body += [blob([curve([(0, 0.3, 0.78), (0, 0.42, 0.83), (0, 0.54, 0.93)], [0.1, 0.085, 0.055], HIDE, 'hips', seg=10)], HIDE, W_NECK, voxel=0.014, smooth=3, tris=260)]

# ---------- xương chân và vuốt ----------
leg = [limb(*D['fore_R'], 0.02, 'fore_R', 5, (0, 0.02, 0)), limb(*D['shin_R'], 0.021, 'shin_R', 5, (0, -0.012, 0)), solid(ball((0.165, 0.165, 0.5), (0.03, 0.045, 0.035), ASH, 'fore_R', seg=6, rings=4)), solid(spike((0.165, 0.15, 0.52), (0.185, 0.03, 0.6), 0.022, ASH, 'fore_R', seg=5, n=2)),
       solid(ball((0.15, -0.235, 0.475), (0.032, 0.03, 0.035), ASH, 'shin_R', seg=6, rings=4)), solid(spike((0.15, -0.52, 0.27), (0.155, -0.63, 0.33), 0.022, ASH, 'foot_R', seg=5, n=2))]
for bone, r0 in (('hand_R', 0.026), ('foot_R', 0.027)):
    a, b = D[bone]
    leg += [solid(curve([a, a.lerp(b, 0.55), b + V((0, -0.01, 0.02))], [r0 * 1.2, r0 * 0.85, r0 * 1.2], ASH, bone, seg=6, n=3))]
    for x in (-0.035, 0, 0.035):
        leg += [solid(curve([b + V((x * 0.5, -0.02, 0.025)), b + V((x, 0.06 - abs(x) * 0.5, 0.02)), b + V((x * 1.3, 0.12 - abs(x) * 0.7, -0.025))], [0.019, 0.017, 0.002], ASH, bone, seg=5, n=3))]
body += both(leg)

# ---------- vòng cổ gai, xích đứt ----------
o, d = V((0, 0.42, 0.85)), V((0, 0.8, 0.6))
s = V((1, 0, 0))
q = V((0, -0.6, 0.8))
at = lambda a, r: o + (s * math.sin(a) + q * math.cos(a)) * r
armor = [solid(curve([at(i / 12 * 2 * math.pi, 0.105) for i in range(13)], [0.03, 0.03], RUST, 'neck', seg=5, n=12, flat=0.8))]
armor += [solid(curve([at(a, 0.12), at(a, 0.2)], [0.021, 0.002], RUST, 'neck', seg=4, n=1)) for a in [i / 7 * 2 * math.pi for i in range(7)]]
p0 = at(math.pi, 0.13)
for i in range(3):
    c = p0 + V((0, -0.012 * i, -0.035 - i * 0.052))
    e = V((1, 0, 0)) if i % 2 else V((0, 1, 0))
    armor += [solid(curve([c + e * math.cos(k) * 0.018 + V((0, 0, 1)) * math.sin(k) * 0.034 for k in [x / 6 * 2 * math.pi for x in range(7)]], [0.0085, 0.0085], RUST, 'neck', seg=3, n=6))]

finish({'body': body, 'armor0': armor}, make_clips)
