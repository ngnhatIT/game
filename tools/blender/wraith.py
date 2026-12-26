"""Oan Hồn: áo liệm trùm đầu tan thành khói ở gấu, tay vuốt dài, vành gai hồn xòe sau vai. Chạy: npm run models -- wraith

Không có chân: xương chân giữ lại cho bộ giải, áo đi theo ba xương `veil`.
"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
import skeleton

skeleton.JOINTS |= {'jaw': ('head', None, None), 'halo': ('chest', None, None), 'veil0': ('hips', None, None), 'veil1': ('veil0', None, None), 'veil2': ('veil1', None, None),
                    'rag_R': ('clav_R', None, None), 'rag_L': ('clav_L', None, None)}
shape = {'jaw': ((0, 0.05, 1.68), (0, 0.13, 1.61)), 'halo': ((0, -0.2, 1.62), (0, -0.2, 1.82)),
         'veil0': ((0, 0, 0.98), (0, -0.03, 0.68)), 'veil1': ((0, -0.03, 0.68), (0, -0.1, 0.38)), 'veil2': ((0, -0.1, 0.38), (0, -0.2, 0.05))}
for s, k in (('R', 1), ('L', -1)):
    shape |= {f'arm_{s}': ((0.19 * k, -0.01, 1.47), (0.43 * k, -0.04, 1.2)), f'fore_{s}': ((0.43 * k, -0.04, 1.2), (0.64 * k, 0.02, 0.92)), f'hand_{s}': ((0.64 * k, 0.02, 0.92), (0.71 * k, 0.03, 0.83)),
              f'rag_{s}': ((0.2 * k, -0.08, 1.46), (0.3 * k, -0.2, 1.05))}
WRIST = skeleton.V((0.64, 0.02, 0.92))
AIM, PALM, FWD = skeleton.V((0.07, 0.01, -0.09)).normalized(), skeleton.V((-0.78, 0, -0.62)), skeleton.V((0, 1, 0))
finger = lambda i, y, n: WRIST + AIM * y + PALM * n + FWD * (i - 1.5) * (0.021 + y * 0.12)
shape['weapon'] = (finger(1, 0.1, 0), finger(1, 0.3, 0.06))
skeleton.reshape(shape)

import skelet_body
from skelet_body import *
from wraith_clips import make_clips
kit.sharpen = lambda o: lib.sharpen(o, 75)

PALE = material('pale_bone', (0.42, 0.45, 0.46), (0.25, 0.28, 0.31), 0.6, bump='crack', scale=16, strength=0.4, edge=(0.66, 0.7, 0.7), edge_amt=0.7)
SHROUD = material('shroud', (0.17, 0.225, 0.27), (0.085, 0.115, 0.15), 0.92, bump='weave', scale=42, strength=0.5, edge=(0.3, 0.37, 0.42), edge_amt=0.7)
DEEP = material('deep', (0.05, 0.068, 0.1), (0.026, 0.036, 0.056), 0.95, bump='weave', scale=40, strength=0.4, edge=(0.08, 0.11, 0.15), edge_amt=0.5)
MIST = material('mist', (0.09, 0.2, 0.26), (0.05, 0.12, 0.17), 0.8, strength=0.2, glow=0.17)
SPIRIT = material('spirit', (0.2, 0.42, 0.5), (0.2, 0.42, 0.5), 0.5, strength=0.0, glow=0.85)
SPIRIT_S = material('spirit_soft', (0.1, 0.24, 0.3), (0.08, 0.2, 0.26), 0.6, strength=0.1, glow=0.38)
skelet_body.IVORY = kit.BONE = PALE
skelet_body.SOUL = SPIRIT
TAIL = ['hips', 'veil0', 'veil1', 'veil2']


def tail_w(p):
    """Trọng số theo chiều cao, chuyển mềm giữa các khúc áo."""
    x = max(0, min(2.999, (1.0 - p.z) / 0.31 + 0.5))
    j, f = int(x), x - int(x)
    return {TAIL[j]: 1 - f + 1e-4, TAIL[j + 1]: f + 1e-4}


# ---------- đầu: sọ há miệng trong mũ trùm sâu ----------
face = skull((0, 0.03, 1.735), 0.172, 'head', eyes=SPIRIT, tris=420, jaw=False)
body = [face[0]] + [solid(p) for p in face[1:3]] + [solid(p) for p in face[3:]]
body += [solid(ball((k * 0.037, 0.125, 1.738), (0.026, 0.022, 0.026), SPIRIT, 'head', seg=6, rings=4)) for k in (1, -1)]
body += [blob([curve([(k * 0.055, 0.05, 1.66), (k * 0.048, 0.1, 1.62), (0, 0.145, 1.605)], [0.014, 0.016, 0.018], PALE, 'jaw') for k in (1, -1)], PALE, 'jaw', voxel=0.007, smooth=2, tris=150)]
body += [solid(ball((0, 0.075, 1.655), (0.036, 0.045, 0.028), SPIRIT_S, 'head', seg=6, rings=4))]
# Lồng ngực và lõi hồn thấy qua áo hở.
body += [p for p in trunk(pelvis=False)]

# ---------- tay dài, vuốt cong ----------
body += both([long_bone(*shape['arm_R'], 0.023, 'arm_R', 5), long_bone(*shape['fore_R'], 0.016, 'fore_R', 5, (0.006, 0.016, 0.006)), long_bone(*shape['fore_R'], 0.014, 'fore_R', 5, (-0.006, -0.016, -0.006))])
claw = [solid(ellipsoid(C(WRIST + AIM * 0.045), (0.03, 0.044, 0.045), PALE, 'hand_R', seg=6, rings=4))]
for i in range(4):
    l = 1.12 - abs(i - 1.4) * 0.1
    claw += [solid(curve([finger(i, 0.07, 0.0), finger(i, 0.16 * l, -0.014), finger(i, 0.235 * l, 0.012), finger(i, 0.33 * l, 0.09)], [0.0155, 0.013, 0.011, 0.001], PALE, 'hand_R', seg=5, n=5))]
T = lambda f, y, n: WRIST + AIM * y + PALM * n + FWD * f
claw += [solid(curve([T(0.035, 0.03, 0.01), T(0.075, 0.08, 0.03), T(0.075, 0.17, 0.09)], [0.016, 0.013, 0.001], PALE, 'hand_R', seg=5, n=3))]
body += both(claw)

# ---------- mũ, khăn vai ----------
W_COWL = seg_weights(arm, SEGS, ['chest', 'clav_R', 'clav_L', 'neck'], 3)


def hoodie(u, v):
    R = [(0.17, 0.13, 0.16), (0.15, 0.158, 0.19), (0.05, 0.172, 0.2), (-0.07, 0.16, 0.18), (-0.17, 0.115, 0.13), (-0.26, 0.06, 0.066), (-0.36, 0.006, 0.006)]
    f, rx, ru = R[round(v * 6)]
    a = u * 2 * math.pi
    s, k = math.sin(a), math.cos(a)
    return C((s * rx, f + (0.075 * k if v == 0 else 0.02 * k if v < 0.2 else 0), 1.745 + k * ru + 0.05 * max(0, k) ** 6 * (1 - v) - 0.13 * v * v))


def cowl(u, v):
    a = u * 2 * math.pi
    rx, ry, z = [(0.12, 0.115, 1.6), (0.2, 0.165, 1.56), (0.28, 0.2, 1.47), (0.33, 0.235, 1.34), (0.33, 0.25, 1.22)][round(v * 4)]
    open_ = max(0, math.cos(a)) ** 3  # hở trước ngực
    return C((math.sin(a) * rx, math.cos(a) * ry - 0.015, z + (0.17 * open_ if v > 0.7 else 0) - (0.12 * (round(u * 20) % 2) if v == 1 else 0)))


armor = [solid(grid(16, 6, hoodie, SHROUD, 'head', closed=True)), solid(grid(20, 4, cowl, SHROUD, lambda u, v, p: W_COWL(p), closed=True))]

# ---------- áo: thân hẹp, phình ở hông rồi thắt lại thành đuôi khói lệch ra sau ----------
PROF = [(1.36, 0.17, 0.13, 0), (1.18, 0.145, 0.115, 0), (1.02, 0.165, 0.135, 0), (0.84, 0.215, 0.19, -0.01), (0.64, 0.235, 0.22, -0.03), (0.42, 0.205, 0.2, -0.08), (0.2, 0.14, 0.14, -0.15), (0.0, 0.07, 0.07, -0.22), (-0.16, 0.012, 0.012, -0.27)]
W_TOP = seg_weights(arm, SEGS, ['hips', 'spine', 'chest'], 4)


def robe(grow, tatter, k0, phase):
    def fn(u, v):
        x = v * (len(PROF) - 1)
        i = min(int(x), len(PROF) - 2)
        z, rx, ry, f = (a + (b - a) * (x - i) for a, b in zip(PROF[i], PROF[i + 1]))
        a = u * 2 * math.pi
        fold = 1 + 0.09 * math.sin(a * 7 + phase + z * 3) * min(1, max(0, 1.1 - z) * 1.6)
        return C((math.sin(a) * (rx + grow) * fold, math.cos(a) * (ry + grow) * fold + f, z))
    return fn


w_robe = lambda u, v, p: W_TOP(p) if p.z > 1.02 else tail_w(p)


def bodice(u, v):
    """Thân áo xẻ ngực cho lõi hồn lọt sáng."""
    prof = [(1.42, 0.185, 0.14, 0.8), (1.3, 0.175, 0.135, 0.62), (1.18, 0.15, 0.12, 0.4), (1.04, 0.165, 0.137, 0.12)]
    z, rx, ry, gap = prof[round(v * 3)]
    a = gap + u * (2 * math.pi - 2 * gap)
    return C((math.sin(a) * rx, math.cos(a) * ry - 0.005, z))


skirt = grid(20, 11, lambda u, v: robe(0, 0, 0, 0)(u, 0.25 + 0.75 * v), SHROUD, w_robe, closed=True)
low = [sum(skirt.verts[i].z for i in f) / len(f) < 0.2 for f in skirt.faces]
armor += [grid(16, 3, bodice, SHROUD, w_robe)] + [Part(skirt.verts, [f for f, h in zip(skirt.faces, low) if h is w], m, skirt.weights) for w, m in ((False, SHROUD), (True, MIST))]


def tongue(deg, width, top, hem, flare, mat, nv=7):
    """Dải áo rách phủ ngoài, đuôi vót nhọn, bay tách khỏi thân áo."""
    def fn(u, v):
        z = top - v * (top - hem)
        x = max(0, min(len(PROF) - 1.001, next(i + (PROF[i][0] - z) / (PROF[i][0] - PROF[i + 1][0]) for i in range(len(PROF) - 1) if z >= PROF[i + 1][0] - 1e-6)))
        i = int(x)
        rx, ry, f = (PROF[i][c] + (PROF[i + 1][c] - PROF[i][c]) * (x - i) for c in (1, 2, 3))
        a = math.radians(deg + (u - 0.5) * width * (1 - 0.92 * v ** 1.6) + 9 * math.sin(v * 5 + deg))
        k = 0.02 + flare * v ** 1.5
        return C((math.sin(a) * (rx + k), math.cos(a) * (ry + k) + f, z + 0.03 * math.sin(u * 14 + deg) * v))
    return grid(3, nv, fn, mat, w_robe)


for i, (d, w, hem, fl) in enumerate(((20, 58, 0.22, 0.14), (68, 60, 0.05, 0.2), (112, 58, 0.24, 0.24), (158, 60, -0.02, 0.22), (205, 60, 0.1, 0.24), (250, 58, 0.26, 0.24), (296, 60, 0.06, 0.18), (338, 56, 0.3, 0.13))):
    armor.append(tongue(d, w, 1.06, hem, fl, DEEP if i % 2 else SHROUD))
for d, hem, fl in ((45, -0.1, 0.05), (130, -0.13, 0.09), (190, -0.15, 0.03), (275, -0.12, 0.08)):
    armor.append(tongue(d, 34, 0.55, hem, fl, MIST, 5))
armor += [ring(0.17, 0.14, 1.03, 0.02, PALE, 'hips', n=12), solid(p := skull((0, 0.155, 1.02), 0.062, 'hips', tris=150)[0])]


# ---------- tay áo loe, vạt vai bay ----------
def sleeve():
    a, b, c = (C(p) for p in (shape['arm_R'][0], shape['arm_R'][1], shape['fore_R'][1]))
    pts, rad = [a, a.lerp(b, 0.5), b, b.lerp(c, 0.45), b.lerp(c, 0.8)], [0.075, 0.066, 0.07, 0.105, 0.15]

    def fn(u, v):
        i = round(v * 4)
        d = (pts[min(i + 1, 4)] - pts[max(i - 1, 0)]).normalized()
        s = d.cross(C(FWD)).normalized()
        q = s.cross(d)
        x = u * 2 * math.pi
        down = max(0, V((0, 0, -1)).dot(s * math.cos(x) + q * math.sin(x)))
        rag = 0.07 * (round(u * 12) % 2) if v == 1 else 0
        drop = V((0, 0, -1)) * down * (0, 0, 0.02, 0.09, 0.2)[i]
        return pts[i] + (s * math.cos(x) + q * math.sin(x)) * rad[i] + d * rag + drop
    return grid(12, 4, fn, SHROUD, lambda u, v, p: {'arm_R': 1.0} if v < 0.4 else {'arm_R': 0.5, 'fore_R': 0.5} if v < 0.6 else {'fore_R': 1.0}, closed=True)


def rag(u, v):
    x = 0.12 + (u - 0.5) * 0.2 * (1 - 0.8 * v * v) + 0.17 * v
    return C((x + 0.03 * math.sin(v * 7), -0.15 - 0.2 * v + 0.02 * math.sin(u * 9), 1.5 - 0.75 * v))


armor += both([sleeve(), grid(3, 6, rag, DEEP, lambda u, v, p: {'clav_R': 1.0} if v < 0.2 else {'rag_R': 1.0})])

# ---------- vành gai hồn sau vai: nhìn từ trên cao là biết ngay ----------
O_ = V((0, -0.22, 1.62))
halo = []
for i in range(9):
    a = math.radians(-116 + i * 29)
    d = V((math.sin(a), -0.12, math.cos(a)))
    l = 0.3 - 0.028 * abs(i - 4)
    r0 = 0.27
    p0, p1, p2 = O_ + d * r0, O_ + d * (r0 + l * 0.4), O_ + d * (r0 + l)
    halo += [solid(curve([p0, p1, p2], [0.012, 0.034, 0.002], PALE if i % 2 else SPIRIT_S, 'halo', seg=4, n=3))]
halo += [solid(curve([O_ + V((math.sin(a) * 0.25, 0, math.cos(a) * 0.25)) for a in [math.radians(x) for x in range(-125, 126, 25)]], [0.012, 0.016, 0.012], SPIRIT, 'halo', seg=4, n=12))]

finish({'body': body, 'armor0': armor + halo}, make_clips)
