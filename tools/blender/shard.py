"""Mảnh Khóc: mũi băng nhọn lơ lửng, hai mắt hồn chảy thành vệt lệ, ba cánh băng xòe sau lưng, bốn mảnh vụn xoay quanh. Chạy: npm run models -- shard

Không dùng bộ xương người: mượn dụng cụ của skelet_body rồi thay bằng chín xương rời.
"""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(__file__))
import skeleton
import skelet_body
from skelet_body import *
from shard_clips import make_clips

ORBIT = {f'chip{i}': i * 90.0 for i in range(4)}
spots = {'core': (0, 0, 0.95), 'weapon': (0, 0.1, 0.95), 'fin_R': (0.1, -0.08, 1.05), 'fin_L': (-0.1, -0.08, 1.05), 'fin_B': (0, -0.12, 1.1)}
for n, a in ORBIT.items():
    spots[n] = (math.sin(math.radians(a)) * 0.4, math.cos(math.radians(a)) * 0.4, 0.95)
bpy.data.objects.remove(kit.arm)
skeleton.JOINTS.clear()
skeleton.JOINTS.update({n: (None, p, (p[0], p[1], p[2] + 0.12)) for n, p in spots.items()})
kit.arm = skeleton.build_armature()
kit.sharpen = lambda o: lib.sharpen(o, 12)  # mặt nào ra mặt nấy
rnd = random.Random(11)

ICE = material('ice', (0.07, 0.25, 0.42), (0.03, 0.14, 0.3), 0.12, bump='crack', scale=8, strength=0.4, edge=(0.35, 0.66, 0.85), edge_amt=0.45, glow=0.085, rough2=0.3)
DEEP = material('deep_ice', (0.02, 0.09, 0.22), (0.01, 0.05, 0.15), 0.16, bump='crack', scale=8, strength=0.3, edge=(0.15, 0.4, 0.65), edge_amt=0.45, glow=0.035, rough2=0.3)
HOT = material('tear', (0.5, 0.8, 0.95), (0.5, 0.8, 0.95), 0.4, strength=0.0, glow=1.0)
VOID = material('void', (0.01, 0.03, 0.06), (0.01, 0.03, 0.06), 0.8, strength=0.0)


def gem(stops, mat, w, seg=5, turn=0.3, flat=1.0, wild=0.16):
    """Khối nhọn hai đầu: stops = [(điểm giữa, bán kính)], bán kính 0 là chóp."""
    wob = [1 + wild * (rnd.random() * 2 - 1) for _ in range(seg)]
    vs, rows = [], []
    d = (V(stops[-1][0]) - V(stops[0][0])).normalized()
    s = d.cross(V((0, 0, 1)) if abs(d.z) < 0.9 else V((0, 1, 0))).normalized()
    q = d.cross(s)
    for c, r in stops:
        rows.append(len(vs))
        vs += [C(V(c))] if r == 0 else [C(V(c) + (s * math.cos(turn + i / seg * 6.283) + q * math.sin(turn + i / seg * 6.283) * flat) * r * wob[i]) for i in range(seg)]
    faces = []
    for (a, ra), (b, rb) in zip(zip(rows, [r for _, r in stops]), zip(rows[1:], [r for _, r in stops[1:]])):
        for i in range(seg):
            j = (i + 1) % seg
            faces.append((a, b + j, b + i) if ra == 0 else (a + i, a + j, b) if rb == 0 else (a + i, a + j, b + j, b + i))
    return solid(Part(vs, faces, mat, w))


# Lõi: giọt băng ngược, vai rộng ở trên, đuôi dài vuốt xuống.
body = [gem([((0, -0.06, 1.62), 0), ((0, 0, 1.28), 0.17), ((0, 0.01, 1.08), 0.235), ((0, 0, 0.78), 0.13), ((0, -0.05, 0.22), 0)], ICE, 'core', 6, 0.0)]
body += [gem([((k * 0.1, -0.03, 1.5), 0), ((k * 0.12, 0, 1.2), 0.075), ((k * 0.09, -0.02, 0.62), 0)], DEEP, 'core', 5) for k in (1, -1)]
# Mặt: hốc tối, mắt xếch, lệ chảy sáng.
for k in (1, -1):
    body += [solid(ball((k * 0.085, 0.175, 1.155), (0.068, 0.045, 0.075), VOID, 'core', seg=7, rings=4)), solid(ball((k * 0.085, 0.208, 1.16), (0.04, 0.022, 0.05), HOT, 'core', seg=6, rings=4)),
             solid(curve([(k * 0.085, 0.215, 1.13), (k * 0.09, 0.2, 1.0), (k * 0.07, 0.15, 0.86), (k * 0.05, 0.09, 0.7)], [0.02, 0.014, 0.018, 0.004], HOT, 'core', seg=4, n=4))]
body += [solid(ball((0, 0.2, 1.0), (0.03, 0.03, 0.052), VOID, 'core', seg=6, rings=4))]
# Ba cánh xòe sau lưng, dẹt và dài: nhìn từ trên thấy ngay hình ngôi sao nhọn.
for w, tip, mid, r in (('fin_R', (0.62, -0.42, 1.52), (0.3, -0.18, 1.22), 0.085), ('fin_L', (-0.62, -0.42, 1.52), (-0.3, -0.18, 1.22), 0.085), ('fin_B', (0, -0.66, 1.78), (0, -0.3, 1.36), 0.095)):
    body += [gem([(spots[w], 0.03), (mid, r), (tip, 0)], ICE, w, 4, 0.4, 0.45), gem([(tuple(V(spots[w]) - V((0, 0, 0.1))), 0.02), (tuple(V(mid) * 0.9 + V((0, 0, -0.02))), r * 0.7), (tuple(V(tip).lerp(V(mid), 0.35) - V((0, 0, 0.16))), 0)], DEEP, w, 4, 0.4, 0.45)]
weapon = [gem([((0, 0.06, 0.95), 0.05), ((0, 0.22, 0.93), 0.05), ((0, 0.46, 0.9), 0)], ICE, 'weapon', 4)]
for n in ORBIT:
    x, f, u = spots[n]
    body += [gem([((x, f, u + 0.2), 0), ((x, f, u + 0.03), 0.055), ((x, f, u - 0.17), 0)], ICE if n in ('chip0', 'chip2') else DEEP, n, 4)]

finish({'body': body, 'weapon0': weapon}, lambda arm: make_clips(arm, ORBIT))
