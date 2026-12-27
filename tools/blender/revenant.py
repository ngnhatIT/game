"""Lữ Khách Chết Cóng: xác phu lữ đoàn đông cứng trong áo choàng, gùi hàng cao quá đầu, tay phải là cùi băng, tay trái liền vào tấm khiên băng. Chạy: npm run models -- revenant

Khiên tách thành ba mảng `guard1..3` rụng dần từ 3 về 1, `cracks` là vết nứt sáng trên mảng lõi.
"""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(__file__))
import skeleton

GRIP = (-0.78, 0.058, 0.88)
skeleton.JOINTS['shield'] = ('hand_L', GRIP, (GRIP[0], GRIP[1], GRIP[2] + 0.3))
shape = {'hips': ((0, 0, 0.88), (0, 0, 1.0)), 'spine': ((0, 0, 1.0), (0, 0.01, 1.22)), 'chest': ((0, 0.01, 1.22), (0, -0.02, 1.54)), 'neck': ((0, 0.04, 1.52), (0, 0.13, 1.6)), 'head': ((0, 0.13, 1.6), (0, 0.17, 1.86)),
         'weapon': ((0.788, 0.058, 0.875), (0.788, 0.058, 1.175)), 'shield': skeleton.JOINTS['shield'][1:]}
for s, k in (('R', 1), ('L', -1)):
    shape |= {f'clav_{s}': ((0.08 * k, -0.02, 1.46), (0.32 * k, -0.02, 1.46)), f'arm_{s}': ((0.32 * k, -0.02, 1.46), (0.53 * k, -0.03, 1.18)),
              f'fore_{s}': ((0.53 * k, -0.03, 1.18), (0.74 * k, 0.05, 0.92)), f'hand_{s}': ((0.74 * k, 0.05, 0.92), (0.82 * k, 0.065, 0.84)),
              f'thigh_{s}': ((0.17 * k, 0, 0.86), (0.21 * k, 0.05, 0.47)), f'shin_{s}': ((0.21 * k, 0.05, 0.47), (0.22 * k, -0.02, 0.12)), f'foot_{s}': ((0.22 * k, -0.02, 0.12), (0.25 * k, 0.17, 0.03))}
skeleton.reshape(shape)

import skelet_body
from skelet_body import *
from revenant_clips import make_clips
kit.O = C(shape['weapon'][0])
kit.sharpen = lambda o: lib.sharpen(o, 32)  # băng phải có mặt cắt gắt
rnd = random.Random(5)

RIME = (0.42, 0.52, 0.6)  # gờ nào cũng bám sương muối
COAT = material('coat', (0.34, 0.11, 0.06), (0.19, 0.065, 0.045), 0.9, bump='weave', scale=40, strength=0.5, edge=RIME, edge_amt=0.4)
HIDE = material('hide', (0.13, 0.095, 0.07), (0.075, 0.06, 0.055), 0.85, bump='hammer', scale=34, strength=0.5, edge=RIME, edge_amt=0.35)
FUR = material('fur', (0.2, 0.17, 0.145), (0.1, 0.09, 0.085), 1.0, bump='weave', scale=60, strength=0.8, edge=RIME, edge_amt=0.35)
CRATE = material('crate', (0.17, 0.115, 0.07), (0.09, 0.06, 0.042), 0.85, bump='crack', scale=20, strength=0.6, edge=RIME, edge_amt=0.3)
CORPSE = material('corpse', (0.2, 0.27, 0.32), (0.11, 0.16, 0.21), 0.6, bump='crack', scale=18, strength=0.4, edge=(0.4, 0.5, 0.57), edge_amt=0.35)
SNOW = material('snow', (0.4, 0.47, 0.56), (0.28, 0.35, 0.45), 0.95, bump='grain', scale=40, strength=0.25)
ICE = material('ice', (0.125, 0.28, 0.41), (0.065, 0.18, 0.3), 0.16, bump='crack', scale=7, strength=0.45, edge=(0.4, 0.64, 0.78), edge_amt=0.4, glow=0.06, rough2=0.34)
CORE = material('core_ice', (0.04, 0.12, 0.21), (0.02, 0.075, 0.15), 0.2, bump='crack', scale=9, strength=0.3, edge=(0.2, 0.42, 0.56), edge_amt=0.4, glow=0.07)
COLD = material('cold', (0.3, 0.6, 0.75), (0.3, 0.6, 0.75), 0.5, strength=0.0, glow=0.95)
skelet_body.IVORY = kit.BONE = CORPSE


def crystal(base, tip, r, mat, w, seg=5, waist=0.62):
    """Lăng trụ băng: phình ở `waist` rồi vót nhọn, mỗi cạnh lệch một chút."""
    a, b = V(base), V(tip)
    d = (b - a).normalized()
    s = d.cross(V((0, 0, 1)) if abs(d.z) < 0.9 else V((1, 0, 0))).normalized()
    q = d.cross(s)
    turn, wob = rnd.random() * 6.28, [0.8 + 0.4 * rnd.random() for _ in range(seg)]
    ringed = lambda k, f: [C(a.lerp(b, k + 0.05 * (wob[i] - 1)) + (s * math.cos(turn + i / seg * 6.283) + q * math.sin(turn + i / seg * 6.283)) * r * f * wob[i]) for i in range(seg)]
    vs = ringed(0, 0.82) + ringed(waist, 1) + [C(b)]
    n = seg
    return solid(Part(vs, [tuple(range(n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [(n + i, n + (i + 1) % n, 2 * n) for i in range(n)], mat, w))


def boxy(prof, mat, w, nu=16, power=0.55, rag=0.0, drop=0.0):
    """Ống tiết diện vuông bo góc: prof = [(cao, nửa rộng, nửa sâu, lệch trước)]."""
    def fn(u, v):
        z, rx, ry, f = prof[round(v * (len(prof) - 1))]
        a = (u + 0.5 / nu) * 2 * math.pi
        s, c = math.sin(a), math.cos(a)
        sq = lambda x: math.copysign(abs(x) ** power, x)
        return C((sq(s) * rx, sq(c) * ry + f, z - (rag * (round(u * nu) % 2) + drop * (round(u * nu) % 3 == 0)) * (v == 1)))
    return solid(grid(nu, len(prof) - 1, fn, mat, w, closed=True))


# ---------- thân: áo choàng đông cứng, dáng như cái tủ ----------
W_TOP = seg_weights(arm, SEGS, ['hips', 'spine', 'chest'], 5)


def coat_w(u, v, p):
    if p.z > 0.95:
        return W_TOP(p)
    k, side = min(1, (0.95 - p.z) * 2.2) * 0.62, 0.5 - 0.5 * max(-1, min(1, p.x / 0.16))
    return {'hips': 1 - k, 'thigh_R': k * side + 1e-4, 'thigh_L': k * (1 - side) + 1e-4}


body = [boxy([(1.56, 0.17, 0.14, 0.02), (1.5, 0.35, 0.21, 0), (1.3, 0.36, 0.235, 0), (1.04, 0.31, 0.215, 0.01), (0.98, 0.33, 0.235, 0.01), (0.68, 0.37, 0.285, 0.01), (0.36, 0.4, 0.325, 0.0)], COAT, coat_w, rag=0.09, drop=0.05)]
body += both([solid(curve([(0.19, 0.02, 0.62), (0.21, 0.04, 0.45), (0.22, -0.01, 0.28), (0.22, -0.02, 0.1)], [0.1, 0.095, 0.1, 0.085], HIDE, lambda u, v, p: {'thigh_R': 1.0} if p.z > 0.47 else {'shin_R': 1.0}, seg=8, n=4)),
              solid(bevel_box(C((0.235, 0.06, 0.055)), (0.17, 0.32, 0.12), HIDE, 'foot_R', b=0.25)),
              solid(ring(0.115, 0.115, 0.3, 0.032, FUR, 'shin_R', seg=5, n=8)).moved(Matrix.Translation(C((0.22, -0.01, 0)))),
              solid(curve([(0.29, -0.02, 1.47), (0.43, -0.03, 1.33), (0.53, -0.03, 1.19), (0.62, 0.0, 1.07)], [0.135, 0.13, 0.115, 0.125], COAT, lambda u, v, p: {'arm_R': 1.0} if p.z > 1.2 else {'arm_R': 0.4, 'fore_R': 0.6} if p.z > 1.14 else {'fore_R': 1.0}, seg=8, n=5))])

# ---------- đầu: sọ tái xanh trong mũ lông, râu băng ----------
face = skull((0, 0.17, 1.7), 0.15, 'head', eyes=COLD, tris=330, jaw=False)
body += [face[0]] + [solid(p) for p in face[1:3]]
body += both([solid(ball((0.034, 0.262, 1.705), (0.026, 0.018, 0.024), COLD, 'head', seg=6, rings=4))])
body += [crystal((x, 0.24 - abs(x) * 0.5, 1.63), (x * 1.3, 0.25 - abs(x) * 0.4, 1.63 - l), 0.024, ICE, 'head', 4, 0.2) for x, l in ((-0.07, 0.13), (-0.03, 0.22), (0.015, 0.27), (0.06, 0.17))]


def hood(u, v):
    f, rx, ru, c = [(0.235, 0.15, 0.17, 1.71), (0.12, 0.185, 0.2, 1.73), (-0.02, 0.18, 0.19, 1.73), (-0.12, 0.1, 0.11, 1.7), (-0.16, 0.01, 0.01, 1.68)][round(v * 4)]
    a = u * 2 * math.pi
    return C((math.sin(a) * rx, f + 0.03 * math.cos(a) * (v == 0), c + math.cos(a) * ru))


armor = [solid(grid(12, 4, hood, HIDE, 'head', closed=True))]
armor += [solid(tube([C((math.sin(a) * 0.16, 0.24 + 0.03 * math.cos(a), 1.71 + math.cos(a) * 0.18)) for a in [i / 14 * 2 * math.pi for i in range(15)]], [0.042, 0.052] * 7 + [0.042], FUR, 'head', seg=5, n=14))]
armor += [solid(tube([C((math.sin(a) * 0.3, math.cos(a) * 0.2 + 0.01, 1.53 - 0.03 * math.cos(a))) for a in [i / 14 * 2 * math.pi for i in range(15)]], [0.075, 0.09] * 7 + [0.075], FUR, 'chest', seg=5, n=14))]

# ---------- gùi hàng: khối vuông cao quá đầu, chăn cuộn, đèn lồng xanh ----------
box_ = lambda c, s, m, w='chest', y=0.0: solid(bevel_box(C(c), s, m, w, rot=rot('Y', y), b=0.12))
armor += [box_((0.0, -0.37, 1.22), (0.52, 0.26, 0.42), CRATE), box_((-0.05, -0.36, 1.58), (0.42, 0.25, 0.27), HIDE, y=4)]
armor += [solid(curve([(-0.42, -0.36, 1.8), (0, -0.37, 1.83), (0.4, -0.35, 1.79)], [0.095, 0.1, 0.095], COAT, 'chest', seg=8, n=3))]
armor += [solid(ring(0.105, 0.105, 0, 0.022, LEATHER, 'chest', seg=4, n=8, wob=0)).moved(Matrix.Translation(C((x, -0.365, 1.815))) @ rot('Y', 90).to_4x4()) for x in (-0.24, 0.24)]
armor += both([solid(curve([(0.24, -0.5, 1.02), (0.24, -0.5, 1.5), (0.22, -0.46, 1.74)], [0.022, 0.022], CRATE, 'chest', seg=4, n=3)), solid(curve([(0.2, -0.24, 1.5), (0.21, -0.02, 1.58), (0.22, 0.2, 1.42), (0.22, 0.22, 1.16)], [0.03, 0.03], LEATHER, 'chest', seg=4, n=7, flat=0.5))])
armor += [solid(curve([(0.22, -0.42, 1.7), (0.3, -0.4, 2.12), (0.42, -0.24, 2.22), (0.46, -0.1, 2.17)], [0.022, 0.02, 0.016], CRATE, 'chest', seg=4, n=6))]
lamp = (0.46, -0.1, 2.0)
armor += [solid(ball(lamp, (0.055, 0.055, 0.075), COLD, 'chest', seg=6, rings=4))] + [box_((lamp[0], lamp[1], lamp[2] + k * 0.09), (0.15, 0.15, 0.035), IRON) for k in (1, -1)]
armor += [solid(curve([(lamp[0] + x * 0.06, lamp[1] + y * 0.06, lamp[2] - 0.08), (lamp[0] + x * 0.06, lamp[1] + y * 0.06, lamp[2] + 0.08)], [0.011, 0.011], IRON, 'chest', seg=4, n=1)) for x in (1, -1) for y in (1, -1)]
# Tuyết đọng: chỗ nào ngửa lên trời thì trắng.
drift = lambda c, r, w: solid(ball(c, r, SNOW, w, seg=8, rings=4))
armor += [drift((0.02, -0.37, 1.915), (0.33, 0.09, 0.05), 'chest'), drift((0, 0.06, 1.92), (0.13, 0.15, 0.04), 'head'), drift((0.33, -0.02, 1.6), (0.13, 0.13, 0.05), 'clav_R'), drift((-0.33, -0.02, 1.6), (0.14, 0.13, 0.055), 'clav_L'), drift((0.03, -0.5, 1.44), (0.22, 0.05, 0.035), 'chest')]
# Băng mọc từ vai phải và gùi, chĩa chéo ra ngoài.
armor += [crystal(a, b, r, ICE, w) for a, b, r, w in (
    ((0.36, -0.05, 1.5), (0.56, -0.12, 1.88), 0.075, 'clav_R'), ((0.42, 0.05, 1.46), (0.66, 0.08, 1.7), 0.055, 'clav_R'), ((0.3, -0.13, 1.5), (0.36, -0.28, 1.84), 0.05, 'clav_R'),
    ((-0.24, -0.42, 1.6), (-0.5, -0.56, 2.06), 0.08, 'chest'), ((-0.2, -0.48, 1.4), (-0.5, -0.76, 1.66), 0.06, 'chest'), ((-0.1, -0.44, 1.75), (-0.18, -0.62, 2.16), 0.055, 'chest'))]
armor += [crystal((math.sin(a) * 0.4, math.cos(a) * 0.32, 0.4), (math.sin(a) * 0.41, math.cos(a) * 0.33, 0.4 - l), 0.03, ICE, coat_w(0, 0, C((math.sin(a) * 0.4, 0, 0.4))), 4, 0.15) for a, l in ((0.5, 0.2), (1.5, 0.24), (2.4, 0.18), (3.6, 0.23), (4.6, 0.2), (5.7, 0.24))]

# ---------- cùi băng: nuốt cả cẳng tay phải, đầu nặng tua tủa ----------
a, b = V(shape['fore_R'][0]), V(shape['fore_R'][1])
armor += [crystal(a.lerp(b, 0.3) + V(o), a.lerp(b, 1.15) + V(o) * 1.4, 0.085, m, 'fore_R', 5, 0.75) for o, m in (((0, 0.04, 0.02), ICE), ((0.03, -0.04, 0), CORE))]
W = shape['weapon'][0]
at = lambda x, f, u: (W[0] + x, W[1] + f, W[2] + u)
weapon = [crystal(at(0, 0, -0.12), at(0, 0.02, 0.74), 0.125, CORE, 'weapon', 6, 0.6)]
for i in range(9):
    t, h = i * 2.4, 0.2 + i * 0.05
    r = 0.2 + 0.05 * (i % 3)
    weapon.append(crystal(at(math.sin(t) * 0.04, math.cos(t) * 0.04, h - 0.1), at(math.sin(t) * r, math.cos(t) * r, h + 0.2 + 0.04 * (i % 2)), 0.066, ICE, 'weapon', 5, 0.5))

# ---------- khiên: ba mảng băng dựng đứng, cao tới mũ ----------
def slab(points, thick, mat, bulge=0.05):
    """Mảng băng đa giác: mặt trước có đỉnh lồi lệch tâm nên bắt sáng thành nhiều mặt."""
    n = len(points)
    P = lambda x, y, d: C((GRIP[0] + x, GRIP[1] + 0.1 + d - 0.22 * x * x, GRIP[2] + y))
    cx, cy = sum(p[0] for p in points) / n, sum(p[1] for p in points) / n
    back = [P(x, y, -thick) for x, y in points]
    rim = [P(x, y, thick * 0.3) for x, y in points]
    face_ = [P(cx + (x - cx) * 0.72, cy + (y - cy) * 0.78, thick + 0.02 * math.sin(i * 2.7)) for i, (x, y) in enumerate(points)]
    vs = back + rim + face_ + [P(cx + 0.04, cy + 0.07, thick + bulge)]
    q = [(i + 1) % n for i in range(n)]
    return solid(Part(vs, [tuple(range(n))] + [(i, q[i], n + q[i], n + i) for i in range(n)] + [(n + i, n + q[i], 2 * n + q[i], 2 * n + i) for i in range(n)] + [(2 * n + i, 2 * n + q[i], 3 * n) for i in range(n)], mat, 'shield'))


K = lambda x, y: C((GRIP[0] + x, GRIP[1] + 0.1 - 0.22 * x * x, GRIP[2] + y))
spur = lambda x, y, dx, dy, r, f=0.05: crystal((GRIP[0] + x, GRIP[1] + 0.09, GRIP[2] + y), (GRIP[0] + x + dx, GRIP[1] + 0.09 + f, GRIP[2] + y + dy), r, ICE, 'shield', 5, 0.55)
guard1 = [slab([(-0.24, -0.3), (0.02, -0.42), (0.25, -0.22), (0.27, 0.16), (0.1, 0.34), (-0.2, 0.26)], 0.085, ICE), spur(-0.05, 0.1, -0.06, 0.34, 0.07), solid(ball((GRIP[0], GRIP[1] + 0.02, GRIP[2]), (0.1, 0.09, 0.1), CORE, 'shield', seg=6, rings=4))]
guard2 = [slab([(-0.44, -0.62), (-0.1, -0.78), (0.26, -0.7), (0.46, -0.42), (0.44, -0.06), (0.28, -0.24), (0.02, -0.45), (-0.26, -0.33), (-0.47, -0.2)], 0.075, ICE), spur(0.3, -0.5, 0.14, -0.22, 0.06), spur(-0.3, -0.55, -0.12, -0.22, 0.055)]
guard3 = [slab([(-0.48, -0.17), (-0.27, -0.29), (-0.22, 0.28), (0.1, 0.37), (0.29, 0.18), (0.45, -0.03), (0.49, 0.36), (0.33, 0.66), (0.02, 0.8), (-0.32, 0.68), (-0.5, 0.36)], 0.075, ICE), spur(-0.2, 0.55, -0.1, 0.42, 0.075), spur(0.16, 0.6, 0.08, 0.4, 0.07), spur(0.38, 0.4, 0.18, 0.24, 0.055), spur(-0.42, 0.3, -0.16, 0.26, 0.055)]
from mathutils.bvhtree import BVHTree
front = BVHTree.FromPolygons(guard1[0].verts, guard1[0].faces)


def crack(pts):
    out = []
    for x, y, _ in lib.bezier([(x, y, 0) for x, y in pts], len(pts) * 2 - 2):
        hit = front.ray_cast(C((GRIP[0] + x, GRIP[1] + 1, GRIP[2] + y)), C((0, -1, 0)))[0]
        out.append((hit or K(x, y)) + C((0, 0.006, 0)))
    return solid(tube(out, [0.006, 0.017, 0.013, 0.005], COLD, 'shield', seg=4, n=len(out) - 1))


cracks = [crack(p) for p in ([(0.02, 0.05), (0.09, 0.14), (0.07, 0.24), (0.13, 0.31)], [(0.02, 0.05), (-0.08, 0.08), (-0.11, 0.17), (-0.18, 0.22)], [(0.02, 0.05), (0.0, -0.1), (0.07, -0.2), (0.04, -0.36)], [(0.02, 0.05), (0.13, 0.02), (0.18, -0.08), (0.25, -0.1)], [(0.0, -0.1), (-0.1, -0.14), (-0.14, -0.26)])]

finish({'body': body, 'armor0': armor, 'weapon0': weapon, 'guard1': guard1, 'guard2': guard2, 'guard3': guard3, 'cracks': cracks}, make_clips)
