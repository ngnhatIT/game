"""Động tác của Oan Hồn: lơ lửng sẵn trong clip (game giữ y = 0). Thét và hồi máu đều chạm ở t = 0.45."""
import math
from mathutils import Matrix
from skeleton import DEFAULT, _rot, sample, track
from ghoul_clips import ClawSolver

S = {**DEFAULT, 'hips': (0, -0.04, 1.22), 'hrot': (8, 0, 0), 'spine': (12, 0, 0), 'head': (10, 0, 0), 'jaw': 8, 'veil': (10, 0), 'wave': 0.0, 'halo': 0.0, 'rag': 14,
     'w': (0.42, 0.42, 1.36), 'rd': (0.1, 0.8, -0.7), 'rp': (-0.6, -0.4, -0.6), 'er': (1, -0.5, 0.0),
     'lh': (-0.42, 0.42, 1.36), 'ld': (-0.1, 0.8, -0.7), 'lp': (0.6, -0.4, -0.6), 'el': (-1, -0.5, 0.0)}


class GhostSolver(ClawSolver):
    def solve(self, P):
        r, f, u = P['hips']
        P = {**P, 'fr': (r + 0.1, f - 0.1, u - 0.8), 'fl': (r - 0.1, f - 0.1, u - 0.8)}  # chân ẩn, chỉ đi theo hông
        G = super().solve(P)
        base = G['hips'].to_3x3() @ self.rest['hips'].to_3x3().inverted()
        lift, side = P['veil']
        m = base
        for i in range(3):
            a = P['wave'] * 2 * math.pi - i * 1.1
            m = m @ _rot(lift + 5 * (i + 1) * 0.6 * math.sin(a), 0, side + 6 * (i + 1) * 0.6 * math.cos(a))
            self.place(G, f'veil{i}', m @ self.rest[f'veil{i}'].to_3x3())
        for s, k in (('R', 1), ('L', -1)):
            sway = 7 * math.sin(P['wave'] * 2 * math.pi + k)
            c = G[f'clav_{s}'].to_3x3() @ self.rest[f'clav_{s}'].to_3x3().inverted()
            self.place(G, f'rag_{s}', c @ _rot(P['rag'] + sway, 0, 0) @ self.rest[f'rag_{s}'].to_3x3())
        chest = G['chest'].to_3x3() @ self.rest['chest'].to_3x3().inverted()
        self.place(G, 'halo', chest @ _rot(0, 0, P['halo']) @ self.rest['halo'].to_3x3())
        return G


def plus(a, b):
    return tuple(x + y for x, y in zip(a, b))


def idle(t):
    s, c = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi)
    return {**S, 'wave': t, 'hips': plus(S['hips'], (0.025 * s, 0, 0.05 * c)), 'spine': (12 - 3 * c, 5 * s, 2 * s), 'head': (10 + 2 * c, -9 * s, 5 * s), 'jaw': 8 + 4 * s, 'halo': 7 * s,
            'w': plus(S['w'], (0.03 * c, 0.03 * s, 0.06 * math.sin(t * 2 * math.pi - 0.7))), 'lh': plus(S['lh'], (-0.03 * s, 0.03 * c, 0.06 * math.sin(t * 2 * math.pi - 1.6)))}


def run(t):
    s, c = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi)
    return {**S, 'wave': t, 'hips': (0.02 * s, 0.0, 1.16 + 0.035 * c), 'hrot': (34, 3 * s, 3 * s), 'spine': (18, 6 * s, 0), 'head': (12, 0, 4 * s), 'veil': (17, 0), 'rag': 46, 'jaw': 16, 'halo': 5 * s,
            'w': (0.26, 0.8 + 0.03 * s, 1.34 + 0.05 * c), 'rd': (0, 1, -0.2), 'rp': (-0.4, -0.1, -0.9), 'lh': (-0.4, 0.28, 1.2 + 0.05 * s), 'ld': (-0.3, 0.5, -0.8)}


def keys(*ks, first=()):
    tr = track(S, [(0, 'lin', dict(first)), *ks])
    return lambda t: {**sample(tr, t), 'wave': t}


# Ngửa ra hít hơi, vuốt gom về ngực, rồi chồm tới thét.
wail = keys(
    (0.3, 'out', {'hips': (0, -0.2, 1.36), 'hrot': (-8, 0, 0), 'spine': (-24, 0, 0), 'head': (-18, 0, 0), 'jaw': 0, 'veil': (22, 0), 'halo': 40, 'w': (0.6, -0.12, 1.86), 'rd': (0.5, 0.1, 0.9), 'rp': (-0.3, 0.9, 0.2), 'lh': (-0.6, -0.12, 1.86), 'ld': (-0.5, 0.1, 0.9), 'lp': (0.3, 0.9, 0.2)}),
    (0.38, 'lin', {'hips': (0, -0.23, 1.38), 'spine': (-27, 0, 0)}),
    (0.45, 'in', {'hips': (0, 0.16, 1.14), 'hrot': (30, 0, 0), 'spine': (24, 0, 0), 'head': (-4, 0, 0), 'jaw': 46, 'veil': (4, 0), 'rag': 50, 'w': (0.38, 0.84, 1.3), 'rd': (0.35, 0.9, 0.0), 'rp': (-0.3, 0.2, -0.9), 'lh': (-0.38, 0.84, 1.3), 'ld': (-0.35, 0.9, 0.0), 'lp': (0.3, 0.2, -0.9)}),
    (0.6, 'out', {'hips': (0, 0.18, 1.12), 'head': (-10, 5, 4), 'jaw': 50, 'halo': 60}),
    (0.72, 'io', {'head': (-6, -5, -4), 'jaw': 44}),
    (1, 'io', S))
# Dâng hai tay lên, vành gai xoay, đổ hồn xuống cho bầy.
mend = keys(
    (0.2, 'io', {'hips': (0, -0.02, 1.16), 'spine': (26, 0, 0), 'head': (24, 0, 0), 'w': (0.16, 0.36, 1.3), 'rd': (-0.5, 0.6, 0.4), 'rp': (0, 0.2, 1), 'lh': (-0.16, 0.36, 1.3), 'ld': (0.5, 0.6, 0.4), 'lp': (0, 0.2, 1)}),
    (0.45, 'io', {'hips': (0, -0.04, 1.42), 'hrot': (0, 0, 0), 'spine': (-14, 0, 0), 'head': (-24, 0, 0), 'jaw': 26, 'veil': (3, 0), 'halo': 170, 'w': (0.5, 0.26, 2.16), 'rd': (0.35, 0.2, 1), 'rp': (0.1, 0.9, 0.3), 'lh': (-0.5, 0.26, 2.16), 'ld': (-0.35, 0.2, 1), 'lp': (-0.1, 0.9, 0.3)}),
    (0.65, 'out', {'hips': (0, -0.02, 1.36), 'w': (0.7, 0.3, 1.66), 'rd': (0.8, 0.5, 0), 'lh': (-0.7, 0.3, 1.66), 'ld': (-0.8, 0.5, 0), 'halo': 270}),
    (1, 'io', {**S, 'halo': 360.0}))
hurt = keys((0.25, 'out', {'hips': (0.03, -0.24, 1.26), 'hrot': (-12, 16, 0), 'spine': (-18, 18, 8), 'head': (-20, 22, 18), 'jaw': 36, 'veil': (-14, 8), 'w': (0.56, 0.2, 1.6), 'lh': (-0.56, 0.24, 1.5)}), (1, 'io', S))
# Bị rút hồn: vươn tay lên trời, xoắn lại rồi sụp thành đống vải.
dead = keys(
    (0.16, 'out', {'hips': (0, -0.12, 1.4), 'hrot': (-14, 0, 0), 'spine': (-30, 10, 0), 'head': (-42, 0, 0), 'jaw': 50, 'veil': (14, 0), 'halo': 40, 'w': (0.34, 0.1, 2.1), 'rd': (0.1, 0, 1), 'rp': (-0.2, 1, 0), 'lh': (-0.4, 0.14, 1.95), 'ld': (-0.2, 0, 1), 'lp': (0.2, 1, 0)}),
    (0.5, 'in', {'hips': (0, -0.06, 0.5), 'hrot': (20, 40, 6), 'spine': (30, 24, 10), 'head': (40, 20, 10), 'veil': (30, 14), 'halo': 90, 'w': (0.42, 0.3, 0.9), 'rd': (0.3, 0.8, -0.2), 'lh': (-0.42, 0.34, 0.7), 'ld': (-0.3, 0.8, -0.2)}),
    (0.72, 'in', {'hips': (0, -0.02, 0.17), 'hrot': (68, 60, 0), 'spine': (14, 14, 4), 'head': (66, 74, 0), 'veil': (4, 10), 'rag': 0, 'halo': 104, 'w': (0.6, 0.5, 0.06), 'rd': (0.6, 0.8, 0), 'rp': (0, 0, -1), 'lh': (-0.1, 0.8, 0.06), 'ld': (0.1, 1, 0), 'lp': (0, 0, -1), 'jaw': 30}),
    (1, 'io', {}))
spawn = keys(
    (0.5, 'out', {'lift': -0.7, 'halo': 60, 'w': (0.34, 0.2, 2.0), 'lh': (-0.34, 0.2, 2.0)}),
    (0.78, 'io', {'lift': 0.18, 'hrot': (0, 0, 0), 'spine': (-14, 0, 0), 'head': (-14, 0, 0), 'halo': 20, 'jaw': 30, 'w': (0.66, 0.16, 1.6), 'rd': (0.7, 0.5, 0), 'lh': (-0.66, 0.16, 1.6), 'ld': (-0.7, 0.5, 0)}),
    (1, 'io', S), first={'lift': -2.6, 'halo': 120, 'w': (0.28, 0.12, 2.1), 'rd': (0, 0.2, 1), 'rp': (0, 1, 0), 'lh': (-0.28, 0.12, 2.1), 'ld': (0, 0.2, 1), 'lp': (0, 1, 0), 'head': (-20, 0, 0)})

CLIPS = {'idle': (60, idle), 'run': (30, run), 'wail': (32, wail), 'mend': (36, mend), 'hurt': (12, hurt), 'dead': (32, dead), 'spawn': (32, spawn)}


def make_clips(arm):
    s = GhostSolver(arm)
    for name, (frames, fn) in CLIPS.items():
        s.clip(name, frames, fn)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
