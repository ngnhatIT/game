"""Động tác của Xác Muối: lê chân cứng khớp, giật cục như sắp gãy; vặn người chém chéo bằng lưỡi muối. Đòn chạm ở t = 0.45."""
import math
from skeleton import DEFAULT, Solver, sample, track

SCALE, STRIDE = 1.1, 1.7  # phải trùng src/entities/defs/salter.js
B = {**DEFAULT, 'hips': (0, -0.02, 0.9), 'hrot': (4, -8, 0), 'spine': (20, -6, 5), 'head': (12, 6, -10),
     'w': (0.42, 0.2, 0.96), 'dir': (0.25, 0.8, -0.35), 'edge': (0.2, 0.4, 1), 'er': (1, -0.8, 0.1), 'lh': (-0.3, 0.34, 1.12), 'lpalm': (0.2, 0.4, -1), 'el': (-1, -0.6, 0.1),
     'fr': (0.15, -0.12, 0.1), 'fl': (-0.14, 0.12, 0.1), 'fry': 24, 'fly': 6}


def keys(*ks, first=()):
    tr = track(B, [(0, 'lin', dict(first)), *ks])
    return lambda t: sample(tr, t)


def idle(t):
    s, c = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi)
    jerk = max(0, math.sin(t * 6 * math.pi)) ** 8  # khớp muối kẹt rồi bật
    return {**B, 'hips': (0.015 * s, -0.02, 0.895 + 0.008 * c), 'spine': (20 - 2 * c, -6 + 3 * s, 5 + 5 * jerk), 'head': (12 + 3 * c, 6 + 14 * jerk, -10 - 10 * jerk), 'w': (0.42, 0.2, 0.96 + 0.015 * c), 'lh': (-0.3, 0.34 + 0.03 * jerk, 1.12 + 0.02 * s + 0.04 * jerk)}


def run(t):
    a, duty = t * 2 * math.pi, 0.5
    reach = 5 * duty / (STRIDE * SCALE)

    def foot(x, drag):
        x %= 1
        if x < duty:
            return reach * (0.5 - x / duty), 0.1, 0
        k = (x - duty) / (1 - duty)
        e = k * k * (3 - 2 * k)
        return reach * (e - 0.5), 0.1 + drag * math.sin(k * math.pi), -26 * (1 - e) * (drag > 0.1)
    (fr, zr, pr), (fl, zl, pl) = foot(t, 0.16), foot(t + 0.5, 0.05)  # chân trái cứng, kéo lê
    s, c = math.sin(a), math.cos(a)
    return {**B, 'hips': (0.05 * s, 0, 0.86 - 0.025 * math.cos(2 * a - 0.8)), 'hrot': (10, -8 + 8 * c, 7 * s), 'spine': (28, -4 - 12 * c, 4 - 10 * s), 'head': (18, 6, -10 + 8 * s),
            'fr': (0.13, fr, zr), 'fl': (-0.14, fl, zl), 'frp': pr, 'flp': pl, 'w': (0.44, 0.16 - 0.12 * c, 0.94), 'lh': (-0.26, 0.5 + 0.08 * c, 1.18 + 0.04 * s)}


attack = keys(
    (0.18, 'io', {'hips': (0, -0.06, 0.84), 'hrot': (4, 18, 0), 'spine': (14, 24, 6), 'head': (6, -10, -8), 'w': (0.56, -0.1, 1.24), 'dir': (0.6, -0.5, 0.5), 'edge': (0, 0.4, 1), 'er': (1, -0.8, 0.4)}),
    (0.32, 'out', {'hips': (0, -0.1, 0.88), 'hrot': (-4, 30, 0), 'spine': (-6, 38, 10), 'head': (-4, -18, -6), 'w': (0.42, -0.26, 1.74), 'dir': (0.3, -0.6, 0.75), 'lh': (-0.36, 0.44, 1.26), 'fl': (-0.14, 0.24, 0.1)}),
    (0.39, 'lin', {'w': (0.4, -0.28, 1.76), 'spine': (-8, 41, 11)}),
    (0.45, 'in', {'hips': (0, 0.14, 0.78), 'hrot': (16, -16, 0), 'spine': (30, -26, -4), 'head': (4, 0, 0), 'w': (0.1, 0.62, 1.1), 'dir': (-0.2, 0.95, -0.3), 'edge': (-0.6, -0.2, -0.8), 'lh': (-0.5, -0.12, 1.1), 'fl': (-0.15, 0.36, 0.1)}),
    (0.54, 'out', {'spine': (34, -40, -6), 'w': (-0.2, 0.5, 0.84), 'dir': (-0.7, 0.6, -0.4)}),
    (0.72, 'io', {'hips': (0, 0.06, 0.8), 'spine': (30, -26, 0), 'head': (16, 0, -14)}),
    (1, 'io', B))
hurt = keys((0.25, 'out', {'hips': (0.03, -0.12, 0.9), 'hrot': (-6, 18, 0), 'spine': (-12, 22, 14), 'head': (-16, 24, 20), 'lh': (-0.5, 0.2, 1.36)}), (1, 'io', B))
# Cứng đờ, nứt, rồi vỡ gục tại chỗ: phần còn lại do mảnh vụn trong game lo.
dead = keys(
    (0.14, 'out', {'hips': (0, -0.08, 0.92), 'spine': (-18, 0, 8), 'head': (-30, 10, 14), 'lh': (-0.5, 0.2, 1.5), 'w': (0.52, 0.06, 1.3), 'dir': (0.4, 0.1, 0.9)}),
    (0.3, 'lin', {'head': (-28, 14, 16)}),
    (0.62, 'in', {'hips': (0, 0.0, 0.2), 'hrot': (30, 10, 10), 'spine': (40, 10, 10), 'head': (70, 20, 0), 'fr': (0.24, 0.34, 0.1), 'fl': (-0.26, -0.36, 0.1), 'flp': -60, 'lh': (-0.44, 0.44, 0.1), 'w': (0.5, 0.4, 0.1), 'dir': (0.8, 0.5, 0)}),
    (1, 'io', {}))
spawn = keys(
    (0.3, 'out', {'lift': -1.3, 'spine': (30, 0, 0), 'head': (30, 0, 0)}),
    (0.8, 'io', {'lift': -0.04, 'hips': (0, -0.02, 0.66), 'hrot': (20, 0, 0), 'spine': (30, 0, 0), 'lh': (-0.4, 0.44, 0.4)}),
    (1, 'io', B), first={'lift': -2.4})

CLIPS = {'idle': (72, idle), 'run': (26, run), 'attack': (32, attack), 'hurt': (12, hurt), 'dead': (28, dead), 'spawn': (28, spawn)}


def make_clips(arm):
    s = Solver(arm)
    for name, (frames, fn) in CLIPS.items():
        s.clip(name, frames, fn)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
