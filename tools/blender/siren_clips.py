"""Động tác của San Hô Hát: đung đưa như dưới nước, trượt đi bằng chân đế; hát thì cụp quạt lấy hơi rồi bung hết cỡ. Tiếng hát phát ra ở t = 0.45."""
import math
from skeleton import DEFAULT, _rot, sample, track
from ghoul_clips import ClawSolver

S = {**DEFAULT, 'hips': (0, 0, 0.95), 'hrot': (2, 0, 0), 'spine': (4, 0, 0), 'head': (4, 0, 0), 'jaw': 4, 'frill': 0.0,
     'w': (0.42, 0.24, 0.98), 'rd': (0.35, 0.7, -0.6), 'rp': (-0.5, -0.2, -0.8), 'er': (1, -0.5, 0.0),
     'lh': (-0.42, 0.24, 0.98), 'ld': (-0.35, 0.7, -0.6), 'lp': (0.5, -0.2, -0.8), 'el': (-1, -0.5, 0.0),
     'fr': (0.1, 0.0, 0.1), 'fl': (-0.1, 0.0, 0.1), 'fry': 0, 'fly': 0}


class CoralSolver(ClawSolver):
    def solve(self, P):
        G = super().solve(P)
        head = G['head'].to_3x3() @ self.rest['head'].to_3x3().inverted()
        for s, k in (('R', 1), ('L', -1)):
            # frill > 0 là cụp lên trên đỉnh đầu, < 0 là bung quá vai.
            self.place(G, f'frill_{s}', head @ _rot(-0.35 * P['frill'], 0, -k * P['frill']) @ self.rest[f'frill_{s}'].to_3x3())
        return G


def keys(*ks, first=()):
    tr = track(S, [(0, 'lin', dict(first)), *ks])
    return lambda t: sample(tr, t)


def sway(t, amp=1.0):
    s, c, q = (f(t * 2 * math.pi) for f in (math.sin, math.cos, lambda x: math.sin(x - 1.0)))
    return {'hips': (0.03 * s * amp, 0, 0.95 + 0.006 * c), 'hrot': (2, 0, -3 * s * amp), 'spine': (4 + 2 * c, 5 * q, 7 * q * amp), 'head': (4, 6 * s, -9 * q * amp), 'frill': 5 * c,
            'w': (0.43 + 0.05 * q, 0.24 + 0.03 * c, 1.0 + 0.05 * s), 'lh': (-0.43 + 0.05 * q, 0.24 - 0.03 * c, 1.0 - 0.05 * s)}


idle = lambda t: {**S, **sway(t)}


def run(t):
    s, c = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi)
    # Không bước: chân đế trườn từng đợt, nửa thân trên trễ lại sau.
    return {**S, **sway(t, 1.5), 'hips': (0.03 * s, 0.03 * c, 0.945 + 0.012 * c), 'hrot': (10 + 3 * c, 0, -4 * s), 'spine': (4 - 4 * s, 5 * s, 6 * s), 'head': (0, 0, -5 * s), 'fr': (0.1, -0.05 + 0.07 * c, 0.1), 'fl': (-0.1, -0.05 - 0.07 * c, 0.1), 'frill': 14 + 6 * s,
            'w': (0.4, 0.02 + 0.06 * s, 0.96), 'rd': (0.5, -0.1, -0.8), 'lh': (-0.4, 0.02 - 0.06 * s, 0.96), 'ld': (-0.5, -0.1, -0.8)}


sing = keys(
    (0.22, 'io', {'hips': (0, -0.02, 0.92), 'hrot': (8, 0, 0), 'spine': (26, 0, 0), 'head': (26, 0, 0), 'jaw': 0, 'frill': 52, 'w': (0.14, 0.3, 1.3), 'rd': (-0.6, 0.3, 0.6), 'rp': (0, -1, 0.2), 'lh': (-0.14, 0.3, 1.3), 'ld': (0.6, 0.3, 0.6), 'lp': (0, -1, 0.2)}),
    (0.38, 'lin', {'spine': (30, 0, 0), 'head': (30, 0, 0), 'frill': 58}),
    (0.45, 'in', {'hips': (0, 0.04, 0.955), 'hrot': (-4, 0, 0), 'spine': (-18, 0, 0), 'head': (-26, 0, 0), 'jaw': 34, 'frill': -22, 'w': (0.66, 0.2, 1.5), 'rd': (0.8, 0.3, 0.5), 'rp': (-0.1, 0.8, 0.4), 'lh': (-0.66, 0.2, 1.5), 'ld': (-0.8, 0.3, 0.5), 'lp': (0.1, 0.8, 0.4)}),
    (0.6, 'io', {'spine': (-20, 0, 5), 'head': (-28, 0, -8), 'frill': -14, 'w': (0.7, 0.16, 1.44), 'lh': (-0.68, 0.16, 1.58)}),
    (0.75, 'io', {'spine': (-20, 0, -5), 'head': (-28, 0, 8), 'frill': -24, 'w': (0.68, 0.16, 1.58), 'lh': (-0.7, 0.16, 1.44)}),
    (1, 'io', S))
hurt = keys((0.25, 'out', {'hips': (0.02, -0.06, 0.94), 'hrot': (-8, 12, 0), 'spine': (-12, 16, 8), 'head': (-14, 18, 14), 'jaw': 26, 'frill': 34, 'w': (0.5, 0.3, 1.3), 'lh': (-0.5, 0.3, 1.24)}), (1, 'io', S))
# Quạt cụp, thân gãy ngang, đổ nghiêng.
dead = keys(
    (0.18, 'out', {'hrot': (-10, 0, 0), 'spine': (-26, 0, 6), 'head': (-34, 0, 10), 'jaw': 40, 'frill': -30, 'w': (0.5, 0.1, 1.7), 'rd': (0.3, 0, 1), 'lh': (-0.5, 0.1, 1.66), 'ld': (-0.3, 0, 1)}),
    (0.68, 'in', {'hips': (0.16, 0.05, 0.24), 'hrot': (34, 20, 66), 'spine': (20, 10, 16), 'head': (30, 20, 60), 'frill': 60, 'w': (0.66, 0.4, 0.14), 'rd': (0.6, 0.6, -0.1), 'lh': (0.2, 0.62, 0.2), 'ld': (0.5, 0.8, -0.1), 'fr': (-0.5, -0.1, 0.12), 'fl': (-0.56, 0.06, 0.26)}),
    (0.76, 'out', {'hips': (0.16, 0.05, 0.28)}),
    (0.84, 'in', {'hips': (0.16, 0.05, 0.235)}),
    (1, 'io', {}))
spawn = keys(
    (0.6, 'out', {'lift': 0.0, 'frill': 40, 'spine': (18, 0, 0), 'head': (18, 0, 0)}),
    (1, 'io', S), first={'lift': -2.4, 'frill': 60, 'spine': (24, 0, 0), 'w': (0.14, 0.3, 1.3), 'lh': (-0.14, 0.3, 1.3)})

CLIPS = {'idle': (90, idle), 'run': (30, run), 'sing': (44, sing), 'hurt': (12, hurt), 'dead': (30, dead), 'spawn': (30, spawn)}


def make_clips(arm):
    s = CoralSolver(arm)
    for name, (frames, fn) in CLIPS.items():
        s.clip(name, frames, fn)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
