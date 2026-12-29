"""San Hô Hát: người đứng đợi đò lâu quá hóa san hô. Thân tím than, váy là những tầng san hô bàn, hai quạt san hô hồng xòe từ đầu, đầu cành sáng ngọc lam. Chạy: npm run models -- siren

Hai nửa quạt có xương riêng (`frill_R`, `frill_L`): cụp lúc lấy hơi, bung ra lúc hát.
"""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(__file__))
import skeleton

skeleton.JOINTS |= {'jaw': ('head', None, None), 'frill_R': ('head', None, None), 'frill_L': ('head', None, None)}
shape = {'jaw': ((0, 0.04, 1.75), (0, 0.12, 1.68)), 'neck': ((0, -0.01, 1.52), (0, 0.01, 1.68)), 'head': ((0, 0.01, 1.68), (0, 0.02, 1.94)), 'weapon': ((0.7, 0.03, 0.8), (0.72, 0.03, 0.6))}
for s, k in (('R', 1), ('L', -1)):
    shape |= {f'arm_{s}': ((0.18 * k, -0.01, 1.47), (0.4 * k, -0.04, 1.2)), f'fore_{s}': ((0.4 * k, -0.04, 1.2), (0.62 * k, 0.02, 0.92)), f'hand_{s}': ((0.62 * k, 0.02, 0.92), (0.69 * k, 0.03, 0.83)),
              f'frill_{s}': ((0.05 * k, -0.02, 1.86), (0.4 * k, -0.04, 1.98))}
skeleton.reshape(shape)

import skelet_body
from skelet_body import *
from siren_clips import make_clips
kit.sharpen = lambda o: lib.sharpen(o, 62)
rnd = random.Random(21)

SKIN = material('drowned_skin', (0.15, 0.075, 0.24), (0.075, 0.04, 0.15), 0.5, bump='hammer', scale=26, strength=0.4, edge=(0.4, 0.22, 0.5), edge_amt=0.7)
PINK = material('coral_pink', (0.62, 0.085, 0.23), (0.44, 0.05, 0.2), 0.55, bump='hammer', scale=40, strength=0.6, edge=(0.85, 0.42, 0.45), edge_amt=0.7)
PLATE = material('coral_plate', (0.34, 0.075, 0.34), (0.2, 0.05, 0.25), 0.6, bump='hammer', scale=34, strength=0.7, edge=(0.75, 0.3, 0.55), edge_amt=0.8)
POLYP = material('polyp', (0.05, 0.5, 0.46), (0.03, 0.34, 0.36), 0.35, strength=0.1, glow=0.62)
LIGHT = material('song', (0.35, 0.9, 0.8), (0.35, 0.9, 0.8), 0.4, strength=0.0, glow=1.0)
skelet_body.IVORY = kit.BONE = SKIN

W_TOP = seg_weights(arm, SEGS, ['hips', 'spine', 'chest', 'neck'], 5)
W_ARMS = seg_weights(arm, SEGS, ['clav_R', 'arm_R', 'fore_R', 'hand_R'], 6)


def branch(a, d, l, r, w, mat=PINK, depth=2, spread=0.55, n=3, plane=None):
    """Cành san hô: mỗi đốt tách nhánh, đầu cành là chấm sáng. `plane`: pháp tuyến mặt phẳng để cành xòe thành quạt."""
    a, d = V(a), V(d).normalized()
    if plane is not None:
        d = (d - V(plane) * d.dot(V(plane))).normalized()
    b = a + d * l
    side = d.cross(V(plane) if plane is not None else V((rnd.random() - 0.5, rnd.random() - 0.5, rnd.random()))).normalized()
    out = [solid(curve([a, a.lerp(b, 0.5) + side * l * 0.07, b], [r, r * 0.8, r * 0.68], mat, w, seg=4, n=2))]
    if not depth:
        return out + [solid(ball(tuple(b), (r * 1.15,) * 3, POLYP, w, seg=4, rings=2))]
    for i in range(n):
        k = (i / (n - 1) - 0.5) * 2 if n > 1 else 0
        out += branch(b - d * l * 0.1 * abs(k), d + side * k * spread, l * (0.78 - 0.12 * abs(k)), r * 0.68, w, mat, depth - 1, spread, 2, plane)
    return out


# ---------- thân người còn nhận ra được ----------
body = [blob([ball((0, 0.0, 1.38), (0.155, 0.115, 0.14), SKIN, 'chest'), ball((0, 0.0, 1.18), (0.105, 0.085, 0.14), SKIN, 'spine'), ball((0, 0, 1.0), (0.16, 0.125, 0.12), SKIN, 'hips'), ball((0.06, 0.09, 1.38), (0.062, 0.05, 0.06), SKIN, 'chest'), ball((-0.06, 0.09, 1.38), (0.062, 0.05, 0.06), SKIN, 'chest'),
              curve([(-0.18, -0.01, 1.47), (0, -0.02, 1.49), (0.18, -0.01, 1.47)], [0.052, 0.06, 0.052], SKIN, 'chest'), curve([(0, -0.01, 1.48), (0, 0.01, 1.72)], [0.045, 0.04], SKIN, 'neck')], SKIN, W_TOP, voxel=0.018, smooth=5, tris=520)]
body += both([blob([curve([(0.17, -0.01, 1.47), (0.29, -0.025, 1.34), (0.4, -0.04, 1.2)], [0.05, 0.042, 0.036], SKIN, 'arm_R'), curve([(0.4, -0.04, 1.2), (0.52, -0.01, 1.05), (0.62, 0.02, 0.92)], [0.037, 0.038, 0.028], SKIN, 'arm_R'), ball((0.65, 0.026, 0.885), (0.034, 0.045, 0.042), SKIN, 'hand_R')], SKIN, W_ARMS, voxel=0.014, smooth=4, tris=300)])
# Ngón tay là cành san hô.
for i in range(4):
    f = (i - 1.5) * 0.028
    body += both([solid(curve([(0.665, 0.026 + f, 0.86), (0.71 - abs(f) * 0.3, 0.03 + f * 1.7, 0.76), (0.735 - abs(f) * 0.4, 0.035 + f * 2.5, 0.64 + abs(f) * 0.9)], [0.0165, 0.014, 0.009], PINK, 'hand_R', seg=5, n=3)), solid(ball((0.736 - abs(f) * 0.4, 0.035 + f * 2.5, 0.632 + abs(f) * 0.9), (0.016,) * 3, POLYP, 'hand_R', seg=5, rings=3))])

# ---------- đầu: mặt nhẵn, hai hốc sáng, miệng há ----------
face = blob([ball((0, 0.02, 1.86), (0.105, 0.125, 0.14), SKIN, 'head'), ball((0, 0.075, 1.8), (0.078, 0.07, 0.085), SKIN, 'head')], SKIN, 'head', voxel=0.014, smooth=4, tris=260, cut=[ball((0.043, 0.16, 1.87), (0.03, 0.05, 0.024), SKIN, 'head'), ball((-0.043, 0.16, 1.87), (0.03, 0.05, 0.024), SKIN, 'head'), ball((0, 0.17, 1.775), (0.032, 0.06, 0.045), SKIN, 'head')])
body += [face] + both([solid(ball((0.043, 0.122, 1.87), (0.026, 0.018, 0.02), LIGHT, 'head', seg=6, rings=4))]) + [solid(ball((0, 0.118, 1.775), (0.029, 0.02, 0.041), LIGHT, 'head', seg=6, rings=4))]
body += [blob([curve([(k * 0.05, 0.05, 1.75), (k * 0.04, 0.1, 1.715), (0, 0.13, 1.705)], [0.014, 0.016, 0.018], SKIN, 'jaw') for k in (1, -1)], SKIN, 'jaw', voxel=0.008, smooth=2, tris=120)]

# ---------- quạt san hô: hai nửa xòe rộng, hơi ngả ra sau, nhìn từ trên là chiếc quạt hồng ----------
frill = []
TILT = V((0, 0.62, 0.78)).normalized()  # pháp tuyến mặt quạt: ngửa lên và ra trước nên camera trên cao thấy trọn
for deg, l in ((8, 0.2), (38, 0.22), (70, 0.22), (102, 0.2), (132, 0.16)):
    a = math.radians(deg)
    d = V((math.sin(a), -math.cos(a) * 0.78, math.cos(a) * 0.62))
    frill += branch(V((0.03, -0.04, 1.9)) + d * 0.05, d, l, 0.034, 'frill_R', depth=2, spread=0.42, n=3, plane=TILT)


def web(u, v):
    """Màng mỏng nối các nan: mảng màu liền để đọc được từ xa."""
    a = math.radians(4 + 136 * u)
    d = V((math.sin(a), -math.cos(a) * 0.78, math.cos(a) * 0.62))
    r = 0.07 + v * (0.29 + 0.045 * math.cos(u * 8 * math.pi) - 0.05 * u)
    return C(V((0.02, -0.045, 1.895)) + d * r)


frill += [solid(grid(12, 3, web, PLATE, 'frill_R'))]
armor = both(frill)
armor += [solid(ball((0, -0.05, 1.93), (0.1, 0.1, 0.06), PINK, 'head', seg=8, rings=4))]


# ---------- váy: bốn tầng san hô bàn, vành gợn ----------
def table(z, r, tilt, phase, w, mat):
    def fn(u, v):
        a = u * 2 * math.pi
        k, h = [(0.55, 0.075), (0.8, 0.045), (1.0, 0.0), (0.93, -0.03), (0.5, -0.02)][round(v * 4)]
        wob = 1 + 0.1 * math.sin(a * 5 + phase) + 0.05 * math.sin(a * 11 + phase * 2)
        return C((math.sin(a) * r * k * wob, math.cos(a) * r * k * wob * 0.94 - 0.01, z + h + tilt * math.sin(a + phase) * k + 0.02 * math.sin(a * 5 + phase) * k))
    return solid(grid(20, 4, fn, mat, w, closed=True))


TIERS = ((0.98, 0.21, 0.02, 0.3, PINK), (0.78, 0.29, 0.03, 1.7, PLATE), (0.55, 0.37, 0.03, 3.1, PINK), (0.31, 0.45, 0.025, 4.4, PLATE))
sw = lambda z: lambda u, v, p: skirt_w(u, min(1, max(0, (1.0 - z) * 1.2)), p)
for z, r, tilt, ph, m in TIERS:
    armor.append(table(z, r, tilt, ph, sw(z), m))
    for i in range(9):  # chấm sáng dọc vành
        a = i / 9 * 6.283 + ph
        q = r * (1 + 0.1 * math.sin(a * 5 + ph) + 0.05 * math.sin(a * 11 + ph * 2)) * 0.96
        c = (math.sin(a) * q, math.cos(a) * q * 0.94 - 0.01, z + 0.02 + tilt * math.sin(a + ph) + 0.02 * math.sin(a * 5 + ph))
        armor.append(solid(ball(c, (0.02, 0.02, 0.017), POLYP, sw(z)(0, 0, C(c)), seg=5, rings=3)))
# Cuống nối các tầng, chân đế bè ra bám đất.
armor.append(solid(curve([(0, 0, 1.0), (0.01, 0, 0.7), (-0.01, 0, 0.35), (0, 0, 0.03)], [0.15, 0.13, 0.17, 0.25], SKIN, lambda u, v, p: skirt_w(u, v, p), seg=9, n=6)))
# San hô mọc trên vai, lưng, tay.
for a, d, l, r, w in (((0.2, -0.04, 1.5), (0.7, -0.3, 1), 0.13, 0.026, 'clav_R'), ((-0.21, -0.03, 1.49), (-0.9, -0.2, 0.8), 0.15, 0.028, 'clav_L'), ((0.04, -0.11, 1.42), (0.3, -1, 0.5), 0.13, 0.026, 'chest'), ((-0.08, -0.1, 1.3), (-0.4, -1, 0.3), 0.12, 0.024, 'chest'),
                      ((-0.4, -0.05, 1.21), (-0.7, -0.6, 0.4), 0.09, 0.02, 'fore_L'), ((0.41, -0.05, 1.2), (0.7, -0.7, 0.3), 0.08, 0.018, 'fore_R')):
    armor += branch(a, d, l, r, w, depth=1, spread=0.6)
# Chuỗi chấm sáng chạy từ cổ xuống bụng.
body += [solid(ball((0.012 * (-1) ** i, 0.125 - 0.018 * abs(i - 1.2), 1.46 - i * 0.075), (0.018, 0.012, 0.018), POLYP, 'chest' if i < 3 else 'spine', seg=5, rings=3)) for i in range(6)]

finish({'body': body, 'armor0': armor}, make_clips)
