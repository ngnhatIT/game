"""Động tác của Đồ Tể: vác dao trên vai, giơ quá đầu thật lâu rồi bổ sập đất. Đòn chạm ở t = 0.45; nửa sau là lúc giằng dao kẹt."""
import math
from skeleton import DEFAULT, Solver, sample, track

SCALE, STRIDE, DUTY = 1.35, 1.75, 0.38  # SCALE, STRIDE phải trùng src/entities/defs/brute.js
B = {**DEFAULT, 'hips': (0, -0.02, 0.83), 'hrot': (4, 14, 0), 'spine': (10, 8, 3), 'head': (6, -4, 0), 'grip': -0.3,
     'w': (0.5, 0.3, 1.2), 'dir': (0.16, -0.72, 0.62), 'edge': (0.1, 0.6, 0.75), 'er': (1, -0.2, -0.6), 'lh': (-0.56, 0.24, 0.86), 'lpalm': (0.2, 0.3, -1), 'el': (-1, -0.5, -0.1),
     'fr': (0.27, -0.14, 0.12), 'fl': (-0.25, 0.15, 0.12), 'fry': 26, 'fly': -16, 'kr': (0.5, 1, 0), 'kl': (-0.5, 1, 0)}


def keys(*ks, first=()):
    tr = track(B, [(0, 'lin', dict(first)), *ks])
    return lambda t: sample(tr, t)


def idle(t):
    s, c = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi)
    return {**B, 'hips': (0.02 * s, -0.02, 0.825 + 0.012 * c), 'spine': (12 - 4 * c, 8 + 2 * s, 3 + 2 * s), 'head': (6 + 3 * c, -4 + 9 * s, 5 * s), 'w': (0.5, 0.3 + 0.01 * s, 1.2 + 0.02 * c), 'lh': (-0.57 - 0.012 * c, 0.24, 0.86 + 0.025 * c)}


def run(t):
    a, reach = t * 2 * math.pi, 5 * DUTY / (STRIDE * SCALE)

    def foot(x):
        x %= 1
        if x < DUTY:
            k = x / DUTY
            up = max(0, k - 0.6) / 0.4
            return reach * (0.5 - k) + 0.02, 0.12 + 0.09 * up, -34 * up
        k = (x - DUTY) / (1 - DUTY)
        e = k * k * (3 - 2 * k)
        return reach * (e - 0.5) + 0.02, 0.21 - 0.09 * k + 0.15 * math.sin(k * math.pi), -34 * (1 - e) + 10 * math.sin(k * math.pi)
    (fr, zr, pr), (fl, zl, pl) = foot(t), foot(t + 0.5)
    s, c = math.sin(a), math.cos(a)
    drop = math.cos(2 * a - 1.0)
    return {**B, 'hips': (0.045 * s, 0, 0.79 - 0.03 * drop), 'hrot': (9, 10 + 9 * c, 7 * s), 'spine': (15 + 4 * drop, 6 - 16 * c, -10 * s), 'head': (9, 0, 3 * s),
            'fr': (0.2, fr, zr), 'fl': (-0.2, fl, zl), 'frp': pr, 'flp': pl, 'fry': 10, 'fly': -10,
            'w': (0.5, 0.3 - 0.03 * c, 1.16 + 0.02 * s), 'dir': (0.16 + 0.05 * s, -0.74, 0.6 + 0.04 * drop), 'lh': (-0.55, 0.22 + 0.24 * c, 0.92 + 0.05 * c)}


attack = keys(
    (0.13, 'io', {'hips': (0, -0.08, 0.76), 'hrot': (6, 22, 0), 'spine': (16, 14, 0), 'head': (4, -6, 0), 'w': (0.42, 0.3, 0.98), 'dir': (0.45, -0.45, 0.6), 'edge': (0, 0.7, 0.6), 'free': 0.0, 'er': (1, -0.3, 0), 'el': (-1, 0, 0)}),
    (0.27, 'out', {'hips': (0, -0.1, 0.87), 'hrot': (-7, 6, 0), 'spine': (-22, 4, 0), 'head': (-16, 0, 0), 'w': (0.14, 0.02, 2.05), 'dir': (0.08, -0.5, 0.85), 'edge': (0, 0.85, 0.5), 'fr': (0.27, -0.2, 0.12), 'fl': (-0.25, 0.2, 0.12)}),
    (0.38, 'lin', {'hips': (0, -0.13, 0.86), 'spine': (-28, 2, 0), 'w': (0.13, -0.05, 2.03), 'dir': (0.05, -0.75, 0.6), 'fl': (-0.25, 0.26, 0.24), 'flp': 14}),
    (0.42, 'in', {'hips': (0, 0.04, 0.8), 'hrot': (12, 0, 0), 'spine': (12, 0, 0), 'head': (0, 0, 0), 'w': (0.1, 0.62, 1.6), 'dir': (0.0, 0.7, 0.7), 'edge': (0, 0.7, -0.7), 'fl': (-0.26, 0.4, 0.12), 'flp': 0}),
    (0.45, 'lin', {'hips': (0, 0.1, 0.6), 'hrot': (24, 0, 0), 'spine': (32, 0, 0), 'head': (10, 0, 0), 'w': (0.08, 0.84, 0.52), 'dir': (0, 1, -0.24), 'edge': (0, -0.24, -1), 'fr': (0.28, -0.26, 0.17), 'frp': -20}),
    (0.52, 'out', {'spine': (28, 0, 0), 'hips': (0, 0.1, 0.62)}),
    (0.6, 'io', {'hips': (0, -0.02, 0.62), 'spine': (20, 8, 6), 'head': (4, 10, 8)}),
    (0.67, 'io', {'hips': (0, 0.08, 0.6), 'spine': (30, -4, -4), 'head': (12, -6, -8)}),
    (0.75, 'io', {'hips': (0, -0.05, 0.63), 'spine': (16, 8, 6), 'head': (0, 12, 8)}),
    (0.8, 'lin', {}),
    (0.88, 'out', {'hips': (0, -0.1, 0.78), 'hrot': (-2, 10, 0), 'spine': (-6, 10, 0), 'head': (0, 0, 0), 'w': (0.42, 0.44, 1.12), 'dir': (0.3, 0.3, 0.8), 'edge': (0, 0.8, -0.4), 'fr': B['fr'], 'frp': 0, 'fl': B['fl']}),
    (1, 'io', B))
hurt = keys((0.25, 'out', {'hips': (0.02, -0.09, 0.8), 'hrot': (-3, 20, 0), 'spine': (-6, 18, 6), 'head': (-12, 20, 12), 'lh': (-0.6, 0.3, 1.1)}), (1, 'io', B))
# Khuỵu gối rồi đổ sấp như cây gãy.
dead = keys(
    (0.14, 'out', {'hips': (0, -0.1, 0.82), 'hrot': (-8, 10, 0), 'spine': (-20, 10, 8), 'head': (-28, 14, 10), 'lh': (-0.7, 0.2, 1.3), 'w': (0.7, 0.05, 1.05), 'dir': (0.6, -0.4, 0.3)}),
    (0.36, 'in', {'hips': (0, -0.06, 0.46), 'hrot': (6, 4, 0), 'spine': (16, 4, 4), 'head': (30, 0, 0), 'fr': (0.27, -0.42, 0.12), 'frp': -60, 'fl': (-0.26, -0.38, 0.12), 'flp': -60, 'lh': (-0.5, 0.3, 0.6), 'w': (0.62, 0.2, 0.5), 'dir': (0.8, 0.4, -0.1)}),
    (0.5, 'lin', {'hrot': (12, 2, 3), 'spine': (20, 0, 4)}),
    (0.72, 'in', {'hips': (0, 0.04, 0.27), 'hrot': (80, 0, 6), 'spine': (4, 0, 4), 'head': (62, 34, 0), 'fr': (0.3, -0.74, 0.1), 'fl': (-0.3, -0.7, 0.1), 'lh': (-0.62, 0.95, 0.1), 'lpalm': (0, 1, 0), 'el': (-1, 0, 0.4), 'er': (1, 0, 0.4), 'w': (0.6, 0.86, 0.12), 'dir': (0.7, 0.7, 0.0), 'edge': (0.7, -0.7, 0.05)}),
    (0.78, 'out', {'hips': (0, 0.04, 0.31), 'hrot': (77, 0, 5)}),
    (0.86, 'in', {'hips': (0, 0.04, 0.265), 'hrot': (81, 0, 6)}),
    (1, 'io', {}))
BURIED = {'lift': -2.5, 'w': (0.4, 0.3, 1.5), 'dir': (0, 0, 1), 'edge': (0, 1, 0), 'lh': (-0.4, 0.3, 1.5), 'head': (-14, 0, 0)}
spawn = keys(
    (0.25, 'out', {'lift': -1.65}),
    (0.55, 'io', {'lift': -0.8, 'hrot': (18, 0, 0), 'spine': (22, 0, 0), 'w': (0.5, 0.5, 1.0), 'dir': (0.3, 0.9, 0.1), 'edge': (0.9, -0.3, 0), 'lh': (-0.5, 0.5, 1.0)}),
    (0.8, 'io', {'lift': -0.08, 'hips': (0, -0.06, 0.6), 'hrot': (26, 0, 0), 'spine': (24, 0, 0), 'w': (0.5, 0.5, 0.4), 'lh': (-0.5, 0.5, 0.35)}),
    (1, 'io', B), first=BURIED)

CLIPS = {'idle': (60, idle), 'run': (24, run), 'attack': (40, attack), 'hurt': (12, hurt), 'dead': (36, dead), 'spawn': (34, spawn)}



def make_clips(arm):
    s = Solver(arm)
    for name, (frames, fn) in CLIPS.items():
        s.clip(name, frames, fn)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
