"""Động tác của Kẻ Chết Đuối: lê bước nặng nước, quăng mỏ neo rồi giật về, và bổ neo khi đã sát người. Cả hai đòn chạm ở t = 0.45."""
import math
import brute_clips
from skeleton import C, DEFAULT, Solver, sample, track

REACH = 4.5  # neo rời tay xa chừng này mét; nhân tỉ lệ 1.35 cộng tay và thân neo là 8, bằng HOOK.length trong monsters.js
B = {**brute_clips.B, 'hrot': (8, 10, 0), 'spine': (16, 6, 5), 'head': (10, -4, -6), 'w': (0.5, 0.26, 1.24), 'dir': (0.1, -0.8, 0.52), 'edge': (0.1, 0.52, 0.8), 'grip': -0.2,
     'lh': (-0.6, 0.2, 0.8), 'cast': 0.0, 'sink': 0.0, 'aim': 0.0}


class AnchorSolver(Solver):
    def solve(self, P):
        G = super().solve(P)
        if P['cast']:
            G['weapon'].translation += C((P['aim'], P['cast'], -P['sink']))
        return G


def keys(*ks, first=()):
    tr = track(B, [(0, 'lin', dict(first)), *ks])
    return lambda t: sample(tr, t)


def idle(t):
    s, c = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi)
    return {**B, 'hips': (0.035 * s, -0.02, 0.82 + 0.014 * c), 'hrot': (8, 10, 2.5 * s), 'spine': (18 - 4 * c, 6 + 3 * s, 5 + 3 * s), 'head': (14 + 5 * c, -4 + 8 * s, -8 + 7 * s), 'w': (0.5, 0.26 + 0.01 * s, 1.24 + 0.02 * c), 'lh': (-0.6 - 0.04 * s, 0.2 + 0.05 * c, 0.8 + 0.02 * c)}


def run(t):
    s, c = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi)
    legs = brute_clips.run(t)
    return {**B, **{k: legs[k] for k in ('hips', 'fr', 'fl', 'frp', 'flp', 'fry', 'fly')}, 'hrot': (12, 8 + 7 * c, 10 * s), 'spine': (22, 4 - 10 * c, -7 * s), 'head': (14, 0, -13 * s),
            'w': (0.5, 0.26 - 0.03 * c, 1.2 + 0.02 * s), 'dir': (0.1 + 0.07 * s, -0.8, 0.5), 'lh': (-0.58, 0.16 + 0.3 * c, 0.78 + 0.05 * c)}


# Quăng: vung neo ra sau, xoay cả người, ném thẳng tầm ngực; neo cắm xuống rồi bị kéo lê về.
hurl = keys(
    (0.12, 'io', {'hips': (0, -0.06, 0.76), 'hrot': (6, 26, 0), 'spine': (14, 22, 4), 'head': (4, -14, 0), 'w': (0.66, -0.06, 1.0), 'dir': (0.5, -0.8, -0.1), 'edge': (0, 0, 1), 'er': (1, -0.4, 0.1), 'lh': (-0.42, 0.5, 1.2)}),
    (0.24, 'io', {'hrot': (0, 40, 0), 'spine': (-6, 34, 6), 'head': (-6, -24, 0), 'w': (0.62, -0.34, 1.5), 'dir': (0.4, -0.75, 0.55), 'lh': (-0.36, 0.62, 1.34)}),
    (0.36, 'lin', {'hips': (0, -0.12, 0.8), 'spine': (-12, 38, 8), 'w': (0.52, -0.36, 1.62), 'dir': (0.2, -0.8, 0.6), 'fl': (-0.25, 0.3, 0.2), 'flp': 12}),
    (0.4, 'in', {'hips': (0, 0.06, 0.76), 'hrot': (12, -8, 0), 'spine': (18, -14, 0), 'head': (4, 0, 0), 'w': (0.2, 0.62, 1.36), 'dir': (0, 1, 0.02), 'edge': (0, 0, 1), 'lh': (-0.62, -0.1, 1.0), 'fl': (-0.26, 0.4, 0.12), 'flp': 0, 'cast': 0.5}),
    (0.45, 'lin', {'hips': (0, 0.12, 0.7), 'hrot': (16, -16, 0), 'spine': (24, -20, 0), 'w': (0.14, 0.7, 1.16), 'dir': (0, 1, -0.12), 'cast': REACH, 'sink': 0.62}),
    (0.5, 'out', {'spine': (20, -14, 0), 'hips': (0, 0.08, 0.68), 'sink': 0.78, 'lh': (-0.05, 0.62, 1.06), 'lpalm': (0, 1, 0)}),
    (0.6, 'io', {'hips': (0, -0.12, 0.66), 'hrot': (-4, 10, 0), 'spine': (-8, 14, 0), 'head': (0, 0, 0), 'w': (0.2, 0.42, 1.1), 'lh': (0.0, 0.7, 1.1), 'cast': 2.2, 'sink': 0.7}),
    (0.76, 'io', {'hips': (0, -0.16, 0.68), 'spine': (-14, 24, 0), 'w': (0.3, 0.2, 1.06), 'lh': (-0.1, 0.42, 1.06), 'cast': 0.14, 'sink': 0.35}),
    (0.8, 'lin', {'cast': 0.0, 'sink': 0.0, 'dir': (0.1, 0.9, -0.1)}),
    (0.9, 'io', {'hips': (0, -0.04, 0.78), 'spine': (8, 12, 2), 'w': (0.56, 0.3, 1.2), 'dir': (0.4, 0.2, 0.9), 'edge': (0, 0.8, 0.3), 'lh': B['lh'], 'lpalm': B['lpalm']}),
    (1, 'io', B))


def slam(t):
    """Bổ neo như Đồ Tể, chỉ khác tư thế vác lúc vào và ra."""
    k = min(1, t / 0.13, (1 - t) / 0.12)
    e, a = k * k * (3 - 2 * k), brute_clips.attack(t)
    mix = lambda x, y: tuple(p + (q - p) * e for p, q in zip(x, y)) if isinstance(x, tuple) else x + (y - x) * e
    return {n: mix(B[n], a.get(n, B[n])) for n in B}


hurt = keys((0.25, 'out', {'hips': (0.02, -0.09, 0.8), 'hrot': (-3, 18, 0), 'spine': (-4, 16, 8), 'head': (-10, 18, 14), 'lh': (-0.66, 0.3, 1.05)}), (1, 'io', B))
# Oằn ngửa, nước ộc ra, rồi đổ sấp đè lên neo.
dead = keys(
    (0.16, 'out', {'hips': (0, -0.1, 0.8), 'hrot': (-10, 8, 0), 'spine': (-24, 8, 8), 'head': (-34, 10, 14), 'lh': (-0.66, 0.24, 1.35), 'w': (0.66, 0.1, 1.0), 'dir': (0.7, -0.4, 0.1)}),
    (0.4, 'in', {'hips': (0, -0.06, 0.44), 'hrot': (10, 0, 0), 'spine': (24, 0, 4), 'head': (40, 0, 0), 'fr': (0.27, -0.42, 0.12), 'frp': -60, 'fl': (-0.26, -0.38, 0.12), 'flp': -60, 'lh': (-0.46, 0.42, 0.5), 'w': (0.62, 0.2, 0.42), 'dir': (0.9, 0.3, -0.1)}),
    (0.5, 'lin', {'spine': (28, 0, 4)}),
    (0.72, 'in', {'hips': (0, 0.04, 0.32), 'hrot': (80, 0, 6), 'spine': (2, 0, 4), 'head': (58, 34, 0), 'fr': (0.3, -0.74, 0.1), 'fl': (-0.3, -0.7, 0.1), 'lh': (-0.62, 0.92, 0.12), 'lpalm': (0, 1, 0), 'el': (-1, 0, 0.4), 'er': (1, 0, 0.4), 'w': (0.6, 0.8, 0.14), 'dir': (0.8, 0.6, 0.0), 'edge': (0, 0, 1)}),
    (0.8, 'out', {'hips': (0, 0.04, 0.35), 'hrot': (77, 0, 5)}),
    (0.88, 'in', {'hips': (0, 0.04, 0.315), 'hrot': (81, 0, 6)}),
    (1, 'io', {}))
spawn = keys(
    (0.3, 'out', {'lift': -1.5, 'spine': (30, 0, 0), 'head': (26, 0, 0)}),
    (0.8, 'io', {'lift': -0.06, 'hips': (0, -0.04, 0.66), 'hrot': (24, 0, 0), 'spine': (28, 0, 6), 'head': (24, 0, 10), 'lh': (-0.5, 0.5, 0.4)}),
    (1, 'io', B), first={'lift': -2.6, 'head': (20, 0, 0)})

CLIPS = {'idle': (72, idle), 'run': (24, run), 'attack': (40, slam), 'hurl': (56, hurl), 'hurt': (12, hurt), 'dead': (36, dead), 'spawn': (32, spawn)}


def make_clips(arm):
    s = AnchorSolver(arm)
    for name, (frames, fn) in CLIPS.items():
        s.clip(name, frames, fn)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
