"""Động tác của Man Tộc: nặng, thấp, trọng tâm dồn theo đầu rìu. Clip hành động: chạm đòn ở t = 0.45."""
import math
from skeleton import DEFAULT, Solver, sample, track

# Đứng tấn rộng, rìu ghìm chéo trước hông, đầu rìu vểnh bên vai phải.
STAND = {**DEFAULT, 'free': 0.0, 'grip': -0.42, 'hips': (0, 0, 0.87), 'hrot': (2, 14, 0), 'spine': (10, 6, 0), 'head': (4, 0, 0),
         'w': (0.24, 0.32, 1.08), 'dir': (0.86, 0.12, 0.42), 'edge': (-0.42, 0.1, 0.86), 'er': (0.9, -0.6, -0.3), 'el': (-0.9, -0.2, -0.5),
         'fr': (0.24, -0.16, 0.1), 'fl': (-0.2, 0.18, 0.1), 'fry': 32, 'fly': -14, 'kr': (0.45, 1, 0), 'kl': (-0.35, 1, 0)}


def idle(t):
    s, c = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi)
    return {**STAND, 'hips': (0.014 * s, 0, 0.87 + 0.01 * c), 'spine': (10 - 3 * c, 6 + 1.5 * s, 1.5 * s), 'head': (4 + 2 * c, -5 * s, 0),
            'w': (0.24 + 0.01 * s, 0.32, 1.08 + 0.02 * c), 'dir': (0.86, 0.12, 0.42 + 0.03 * s)}


REACH, STANCE = 0.92, 0.36  # sải chân chạm đất; quyết định `stride` trong defs


def run(t):
    a = t * 2 * math.pi

    def foot(ph, side):
        x = ph % 1
        if x < STANCE:
            k = x / STANCE
            return (side * 0.12, 0.42 - REACH * k, 0.1 + 0.12 * max(0, k - 0.6) / 0.4), 10 - 70 * max(0, k - 0.5)
        k = (x - STANCE) / (1 - STANCE)
        e = k * k * (3 - 2 * k)
        return (side * 0.13, 0.42 - REACH * (1 - e), 0.1 + 0.12 * (1 - k) + 0.4 * math.sin(k * math.pi) ** 1.1), -25 + 35 * e
    fr, frp = foot(t, 1)
    fl, flp = foot(t + 0.5, -1)
    s, c = math.sin(a), math.cos(a)
    # Vác rìu kéo sau hông phải, hai tay ghìm cán; vai lắc theo bước.
    return {**STAND, 'hips': (0.025 * s, 0, 0.85 + 0.045 * math.cos(2 * a + 2.0)), 'hrot': (20, 12 * c, 4 * s), 'spine': (14, 14 - 16 * c, -4 * s), 'head': (6, 0, 0),
            'fr': fr, 'fl': fl, 'frp': frp, 'flp': flp, 'fry': 6, 'fly': -6, 'kr': (0.3, 1, 0), 'kl': (-0.3, 1, 0),
            'w': (0.32, 0.2 + 0.05 * c, 1.0 + 0.03 * math.cos(2 * a + 1)), 'dir': (0.62, -0.72, 0.2 + 0.06 * s), 'edge': (0.1, 0.35, 0.9), 'grip': -0.38}


def keys(base, ks):
    tr = track(base, ks)
    return lambda t: sample(tr, t)


G0 = (0, 'lin', {})
END = (1, 'io', STAND)
# Vung rìu qua vai phải rồi bổ chéo xuống trái, cả người đổ theo.
attack = keys(STAND, [
    G0,
    (0.26, 'out', {'hips': (0.07, -0.1, 0.88), 'hrot': (-6, 34, 4), 'spine': (-14, 34, 8), 'head': (2, 0, 0), 'w': (0.36, 0.0, 1.62), 'dir': (0.5, -0.72, 0.5), 'edge': (0.25, 0.7, 0.75), 'grip': -0.32,
                   'er': (1, -0.3, 0), 'el': (-0.4, 0.8, -0.4), 'fl': (-0.2, 0.3, 0.2), 'flp': 15}),
    (0.37, 'in', {'hips': (0.02, 0.08, 0.84), 'hrot': (8, 10, 0), 'spine': (8, 10, 0), 'w': (0.2, 0.4, 1.5), 'dir': (0.45, 0.5, 0.74), 'edge': (-0.4, 0.75, -0.5), 'fl': (-0.2, 0.42, 0.1), 'flp': 0, 'el': (-0.9, 0, -0.5)}),
    (0.45, 'lin', {'hips': (-0.03, 0.18, 0.7), 'hrot': (20, -14, -4), 'spine': (26, -14, -4), 'head': (10, 0, 0), 'w': (0.05, 0.56, 0.96), 'dir': (0.0, 0.97, -0.1), 'edge': (-0.5, -0.1, -0.86), 'fr': (0.24, -0.34, 0.17), 'frp': -30}),
    (0.6, 'out', {'hips': (-0.05, 0.18, 0.66), 'hrot': (20, -34, -4), 'spine': (26, -30, -6), 'w': (-0.16, 0.42, 0.78), 'dir': (-0.72, 0.62, -0.18), 'edge': (-0.5, -0.4, -0.75), 'er': (0.6, 0.2, 0.3), 'el': (-1, -0.6, 0.1)}),
    (0.74, 'io', {'w': (-0.16, 0.4, 0.8)}),
    END,
])
_whirl = track(STAND, [
    G0,
    (0.16, 'out', {'hips': (0, 0, 0.78), 'hrot': (4, 26, 0), 'spine': (8, 32, 0), 'w': (0.42, 0.06, 1.06), 'dir': (0.9, -0.5, 0.05), 'edge': (0.45, 0.9, 0.0), 'grip': -0.34}),
    (0.36, 'in', {'hips': (-0.04, -0.06, 0.8), 'hrot': (-6, 0, -8), 'spine': (-4, 6, -6), 'head': (4, 0, 0), 'w': (0.34, 0.36, 1.14), 'dir': (0.86, 0.5, 0.04), 'edge': (-0.5, 0.86, 0.0), 'fr': (0.24, -0.1, 0.12), 'fl': (-0.12, 0.08, 0.1)}),
    (0.8, 'lin', {'w': (0.3, 0.4, 1.2)}),
    END,
])


def whirl(t):
    P = sample(_whirl, t)
    k = max(0, min(1, (t - 0.14) / 0.74))
    P['turn'] = -720 * (k * k * (3 - 2 * k))
    P['lift'] = 0.07 * math.sin(k * math.pi)
    return P


_roar = track(STAND, [
    G0,
    (0.24, 'out', {'hips': (0, -0.02, 0.72), 'hrot': (16, 6, 0), 'spine': (34, 0, 0), 'head': (44, 0, 0), 'w': (0.34, 0.3, 0.92), 'dir': (0.8, 0.3, 0.3), 'free': 1.0, 'lh': (-0.2, 0.34, 0.95), 'lpalm': (0, 1, 0)}),
    (0.45, 'in', {'hips': (0, 0.04, 0.84), 'hrot': (-8, 0, 0), 'spine': (-17, 0, 0), 'head': (-26, 0, 0), 'w': (0.7, 0.12, 1.5), 'dir': (0.5, 0.0, 0.9), 'edge': (0.86, 0.1, -0.5), 'lh': (-0.72, 0.14, 1.42), 'lpalm': (0, 0.4, 1),
                   'er': (0.5, -0.4, -1), 'el': (-0.5, -0.4, -1), 'fr': (0.3, -0.12, 0.1), 'fl': (-0.3, 0.12, 0.1)}),
    (0.8, 'lin', {'w': (0.72, 0.1, 1.54), 'lh': (-0.74, 0.12, 1.46)}),
    END,
])


def roar(t):
    P = sample(_roar, t)
    k = max(0, 1 - abs(t - 0.62) / 0.2)  # rung người khi gầm
    P['head'] = (P['head'][0], 7 * k * math.sin(t * 75), 0)
    P['spine'] = (P['spine'][0] + 2 * k * math.sin(t * 90), P['spine'][1], P['spine'][2])
    return P


hurt = keys(STAND, [G0, (0.25, 'out', {'hips': (0.02, -0.09, 0.83), 'hrot': (-6, 26, 4), 'spine': (-8, 22, 8), 'head': (10, 24, 6), 'w': (0.3, 0.24, 1.14)}), END])
# Quỵ một gối rồi đổ ngửa, rìu văng sang phải.
_fall = [
    G0,
    (0.16, 'out', {'hips': (0, -0.06, 0.84), 'hrot': (-8, 10, 0), 'spine': (-16, 10, 0), 'head': (-24, 0, 0), 'free': 1.0, 'lh': (-0.5, 0.25, 1.3), 'lpalm': (0, 0.5, 1)}),
    (0.42, 'in', {'hips': (0, -0.12, 0.55), 'hrot': (6, 0, 0), 'spine': (20, 0, 0), 'head': (30, 0, 0), 'lh': (-0.42, 0.2, 0.62), 'w': (0.48, 0.2, 0.62), 'dir': (0.8, 0.3, 0.1), 'fr': (0.2, -0.4, 0.2), 'frp': -65, 'fry': 10, 'fl': (-0.22, 0.24, 0.1), 'kr': (0.25, 1, -0.3), 'kl': (-0.6, 1, 0)}),
    (0.54, 'io', {'spine': (14, 0, 0), 'head': (16, 0, 0)}),
    (0.8, 'in', {'hips': (0, -0.14, 0.17), 'hrot': (-80, 0, 0), 'spine': (-4, 0, 4), 'head': (-74, 18, 0), 'lh': (-0.7, -0.6, 0.1), 'lpalm': (0.3, -1, 0), 'w': (0.66, -0.5, 0.1), 'dir': (0.75, 0.66, 0.0), 'edge': (0.66, -0.75, 0.04),
                  'er': (1, 0, 0.1), 'el': (-1, 0, 0.1), 'fr': (0.28, 0.5, 0.1), 'fl': (-0.2, 0.64, 0.1), 'frp': 20, 'flp': 50, 'fry': 30, 'fly': -40, 'kr': (0.7, 0, 1), 'kl': (-0.5, 0, 1)}),
    (0.88, 'out', {'hips': (0, -0.14, 0.19)}),
    (1, 'io', {'hips': (0, -0.14, 0.17)}),
]
dead = keys(STAND, _fall)
_rise = [(1 - t, 'io', p) for (t, _, p) in reversed(track(STAND, _fall))]
revive = lambda t: sample(_rise, t)

CLIPS = {'idle': (80, idle), 'run': (22, run), 'hurt': (12, hurt), 'dead': (42, dead), 'revive': (36, revive), 'attack': (34, attack), 'whirl': (40, whirl), 'roar': (44, roar)}


def make_clips(arm):
    s = Solver(arm)
    for name, (frames, fn) in CLIPS.items():
        s.clip(name, frames, fn)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
