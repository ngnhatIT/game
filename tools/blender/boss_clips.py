"""Động tác của Malgrath: nặng, lấy đà dài, dừng gắt. Clip hành động chạm đòn ở t = 0,45.

lpalm là hướng ngón cái của tay trái khi tay để tự do.
"""
import math
from skeleton import DEFAULT, Solver, sample, track

STAND = {'hips': (0, -0.02, 0.705), 'hrot': (2, 12, 0), 'spine': (10, -6, 0), 'head': (-16, 0, 0),
         'w': (0.5, 0.24, 0.7), 'dir': (0.5, 0.8, -0.3), 'edge': (-0.3, 0.4, 1), 'grip': -0.26,
         'lh': (-0.52, 0.2, 0.7), 'lpalm': (0.3, 1, 0.1), 'er': (0.9, -0.6, -0.3), 'el': (-0.9, -0.6, -0.3),
         'fr': (0.24, -0.1, 0.1), 'fl': (-0.22, 0.12, 0.1), 'fry': 26, 'fly': -16, 'kr': (0.45, 1, 0), 'kl': (-0.4, 1, 0)}
BASE = {**DEFAULT, **STAND}


def keys(ks, base=STAND):
    tr = track(base, [(0, 'lin', {})] + ks)
    return lambda t: sample(tr, t)


def idle(t):
    s, c = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi)
    return {**BASE, 'hips': (0.014 * s, -0.02, 0.7 + 0.01 * c), 'spine': (11 - 3.5 * c, -6 + 1.5 * s, 1.5 * s), 'head': (-16 + 2 * c, 7 * s, 0),
            'w': (0.5, 0.24, 0.7 + 0.016 * c), 'lh': (-0.52, 0.2 + 0.025 * s, 0.7 + 0.025 * c)}


CONTACT, FRONT, BACK = 0.52, 0.36, -0.34  # khớp với stride trong defs/boss.js


def run(t):
    a = t * 2 * math.pi

    def foot(ph, side):
        x = ph % 1
        if x < CONTACT:
            k = x / CONTACT
            up = max(0, k - 0.72) / 0.28
            return (side * 0.19, FRONT + (BACK - FRONT) * k, 0.1 + 0.05 * up), 10 * max(0, 1 - k * 6) - 34 * up
        k = (x - CONTACT) / (1 - CONTACT)
        e = k * k * (3 - 2 * k)
        return (side * (0.19 + 0.05 * math.sin(k * math.pi)), BACK + (FRONT - BACK) * e, 0.15 - 0.05 * k + 0.2 * math.sin(k * math.pi) ** 1.3), -34 + 44 * e
    (fr, frp), (fl, flp) = foot(t, 1), foot(t + 0.5, -1)
    s, c = math.sin(a), math.cos(a)
    # Thân sụp xuống ngay sau mỗi lần bàn chân nện đất.
    drop = math.cos(2 * a - 0.9)
    return {**BASE, 'hips': (0.035 * math.sin(a), 0.02, 0.615 - 0.026 * drop), 'hrot': (12, 11 * c, 4 * s), 'spine': (17 + 3 * drop, -19 * c, -5 * s), 'head': (-12, 0, 0),
            'fr': fr, 'fl': fl, 'frp': frp, 'flp': flp, 'fry': 10, 'fly': -10,
            'w': (0.52, 0.08 - 0.07 * c, 0.66 - 0.018 * drop), 'dir': (0.62, -0.72 - 0.05 * c, -0.12), 'edge': (0.7, 0.5, 0.3),
            'lh': (-0.5, 0.24 - 0.26 * c, 0.74 + 0.05 * abs(c)), 'lpalm': (0.4, 1, 0.3)}


# Nện chùy hai tay xuống trước mặt.
slam = keys([
    (0.12, 'io', {'hips': (0, -0.03, 0.6), 'hrot': (10, 22, 0), 'spine': (20, 10, 0), 'w': (0.4, 0.26, 0.68), 'free': 0.6}),
    (0.32, 'out', {'hips': (0, -0.08, 0.72), 'hrot': (-10, 6, 0), 'spine': (-20, 4, 0), 'head': (-4, 0, 0), 'w': (0.16, 0.06, 1.62), 'dir': (0.1, -0.75, 0.65), 'edge': (0, 0.65, 0.75), 'free': 0,
                   'er': (1, 0.5, 0), 'el': (-1, 0.5, 0), 'fl': (-0.22, 0.2, 0.18), 'flp': 14}),
    (0.38, 'io', {'hips': (0, -0.1, 0.725), 'spine': (-24, 4, 0), 'w': (0.16, 0.0, 1.62), 'dir': (0.1, -0.85, 0.5), 'edge': (0, 0.5, 0.85)}),
    (0.42, 'in', {'hips': (0, 0.06, 0.62), 'hrot': (12, 0, 0), 'spine': (16, 0, 0), 'w': (0.1, 0.44, 1.2), 'dir': (0, 0.8, 0.6), 'edge': (0, 0.6, -0.8), 'fl': (-0.22, 0.34, 0.1), 'flp': 0}),
    (0.45, 'lin', {'hips': (0, 0.08, 0.47), 'hrot': (26, 0, 0), 'spine': (30, 0, 0), 'head': (12, 0, 0), 'w': (0.06, 0.52, 0.46), 'dir': (0, 0.95, -0.24), 'edge': (0, -0.24, -0.95),
                   'er': (1, -0.4, 0.2), 'el': (-1, -0.4, 0.2), 'fr': (0.27, -0.2, 0.12), 'frp': -16}),
    (0.5, 'out', {'w': (0.06, 0.51, 0.5), 'dir': (0, 0.98, -0.18), 'hips': (0, 0.08, 0.485)}),
    (0.56, 'io', {'w': (0.06, 0.52, 0.45), 'dir': (0, 0.95, -0.24), 'hips': (0, 0.08, 0.465)}),
    (0.7, 'io', {'spine': (27, 0, 0)}),
    (0.84, 'io', {'hips': (0, 0.02, 0.6), 'hrot': (14, 6, 0), 'w': (0.3, 0.38, 0.72), 'dir': (0.3, 0.95, -0.12), 'edge': (-0.15, 0.1, 1)}),
    (1, 'io', {**BASE}),
])
# Quét ngang từ phải sang trái, cả thân xoay theo.
sweep = keys([
    (0.3, 'out', {'hips': (0.07, -0.06, 0.58), 'hrot': (8, 48, 0), 'spine': (14, 48, 6), 'head': (4, 4, 0), 'w': (0.52, -0.16, 0.86), 'dir': (0.72, -0.72, 0.05), 'edge': (0.7, 0.7, 0),
                  'lh': (-0.1, 0.5, 0.94), 'lpalm': (0.4, 0, 1), 'fr': (0.28, -0.22, 0.1), 'fry': 50}),
    (0.38, 'in', {'hrot': (10, 26, 0), 'spine': (16, 30, 4), 'w': (0.56, 0.16, 0.84), 'dir': (0.95, 0.25, -0.04), 'edge': (-0.25, 0.95, 0), 'lh': (-0.3, 0.4, 0.92)}),
    (0.45, 'lin', {'hips': (-0.02, 0.06, 0.54), 'hrot': (14, -14, 0), 'spine': (20, -8, 0), 'w': (0.2, 0.52, 0.76), 'dir': (0.05, 1, -0.12), 'edge': (-1, 0.05, 0), 'lh': (-0.56, 0.12, 0.9), 'fl': (-0.27, 0.3, 0.1), 'frp': -12, 'fr': (0.28, -0.22, 0.115)}),
    (0.56, 'out', {'hips': (-0.07, 0.06, 0.55), 'hrot': (12, -46, 0), 'spine': (18, -44, -6), 'w': (-0.14, 0.42, 0.82), 'dir': (-0.9, 0.42, 0.0), 'edge': (-0.42, -0.9, 0), 'lh': (-0.5, -0.3, 0.92), 'lpalm': (0, 0.5, 1), 'er': (0.6, 0.2, -0.6), 'fry': 14, 'frp': -26, 'fr': (0.28, -0.22, 0.13)}),
    (0.72, 'io', {'w': (-0.12, 0.4, 0.78), 'dir': (-0.95, 0.26, -0.08), 'spine': (20, -46, -6)}),
    (1, 'io', {**BASE}),
])
# Cào đất, hạ vai trái rồi lao; giữ thế lao tới t = 0,76 (giai đoạn II lao xong ở 0,743).
RAM = {'hips': (0, 0.16, 0.5), 'hrot': (34, 42, 0), 'spine': (20, 14, -8), 'head': (18, -6, 0), 'w': (0.42, -0.24, 0.72), 'dir': (0.35, -0.93, 0.1), 'edge': (0.9, 0.35, 0),
       'lh': (-0.14, 0.42, 0.86), 'lpalm': (0.3, 0.2, 1), 'fl': (-0.2, 0.46, 0.1), 'flp': 0, 'fr': (0.24, -0.4, 0.17), 'frp': -46}
charge = keys([
    (0.1, 'io', {'hips': (0, -0.06, 0.62), 'hrot': (16, 20, 0), 'spine': (22, 8, 0), 'fr': (0.24, 0.08, 0.2)}),
    (0.18, 'in', {'fr': (0.25, -0.34, 0.12), 'frp': -24}),
    (0.24, 'io', {'fr': (0.24, 0.04, 0.2), 'frp': 0}),
    (0.32, 'in', {'hips': (0, -0.14, 0.5), 'hrot': (26, 38, 0), 'spine': (26, 16, -6), 'head': (14, 0, 0), 'fr': (0.26, -0.36, 0.12), 'frp': -24, 'w': (0.46, -0.16, 0.66), 'dir': (0.5, -0.86, 0.0), 'edge': (0.86, 0.5, 0),
                  'lh': (-0.24, 0.34, 0.74), 'lpalm': (0.3, 0.2, 1)}),
    (0.4, 'io', {'hips': (0, -0.17, 0.48)}),
    (0.45, 'in', RAM),
    (0.76, 'lin', {'hips': (0, 0.18, 0.49)}),
    (0.85, 'out', {'hips': (0, -0.02, 0.52), 'hrot': (6, 30, 0), 'spine': (8, 14, 0), 'head': (6, 0, 0), 'fl': (-0.22, 0.34, 0.1), 'flp': 10, 'fr': (0.25, -0.24, 0.1), 'frp': 0, 'lh': (-0.5, 0.3, 0.86)}),
    (1, 'io', {**BASE, 'flp': 0}),
])
# Cuộn người ôm lõi rồi bung hai tay, đạn tỏa vòng từ ngực.
volley = keys([
    (0.3, 'out', {'hips': (0, -0.03, 0.54), 'hrot': (16, 0, 0), 'spine': (34, 0, 0), 'head': (26, 0, 0), 'w': (0.2, 0.46, 0.8), 'dir': (0.75, 0.3, 0.55), 'edge': (0, 1, 0), 'lh': (-0.08, 0.42, 0.92), 'lpalm': (0.2, 0, 1), 'el': (-1, 0, 0), 'er': (1, 0, 0)}),
    (0.38, 'io', {'hips': (0, -0.03, 0.525), 'spine': (36, 0, 0)}),
    (0.45, 'in', {'hips': (0, 0.05, 0.7), 'hrot': (-6, 0, 0), 'spine': (-16, 0, 0), 'head': (-14, 0, 0), 'w': (0.78, 0.1, 1.16), 'dir': (0.45, 0.2, 0.9), 'edge': (0.2, 1, 0), 'lh': (-0.8, 0.12, 1.16), 'lpalm': (0, 0, 1), 'el': (-0.4, -0.6, -1), 'er': (0.4, -0.6, -1)}),
    (0.54, 'out', {'spine': (-20, 0, 0), 'hips': (0, 0.06, 0.69), 'lh': (-0.8, 0.04, 1.2), 'w': (0.78, 0.02, 1.18)}),
    (0.66, 'io', {'spine': (-14, 0, 0), 'hips': (0, 0.05, 0.68)}),
    (0.78, 'io', {'spine': (-19, 0, 0)}),
    (1, 'io', {**BASE}),
])
# Chống chùy, vươn vuốt lên trời gọi thiên thạch, rồi giật xuống.
rain = keys([
    (0.2, 'io', {'hips': (0, -0.03, 0.56), 'hrot': (12, -12, 0), 'spine': (26, -14, 0), 'head': (16, 0, 0), 'lh': (-0.36, 0.3, 0.56)}),
    (0.45, 'out', {'hips': (0.03, 0.0, 0.715), 'hrot': (-6, 14, 6), 'spine': (-18, 16, 10), 'head': (-34, -10, 0), 'lh': (-0.42, 0.16, 1.82), 'lpalm': (1, 0, 0), 'el': (-1, 0.3, 0), 'w': (0.6, 0.12, 0.8), 'dir': (0.6, 0.55, -0.42)}),
    (0.66, 'io', {'lh': (-0.4, 0.2, 1.84), 'spine': (-21, 16, 10)}),
    (0.78, 'in', {'hips': (0, 0.02, 0.58), 'hrot': (12, -6, 0), 'spine': (24, -12, 0), 'head': (6, 0, 0), 'lh': (-0.34, 0.5, 0.78), 'lpalm': (1, 0, 0.3), 'el': (-1, -0.2, 0)}),
    (1, 'io', {**BASE}),
])
# Hai cú dậm: chân phải ở 0,45 (vành ngoài), chân trái ở 0,9 (tâm).
ring = keys([
    (0.14, 'io', {'hips': (-0.06, -0.02, 0.6), 'spine': (22, 0, 0), 'hrot': (8, 0, 0)}),
    (0.34, 'out', {'hips': (-0.13, -0.05, 0.73), 'hrot': (-8, 6, -10), 'spine': (-10, 6, -4), 'head': (4, 0, 0), 'fr': (0.24, 0.24, 0.5), 'frp': 16, 'fl': (-0.2, 0.0, 0.1), 'kr': (0.7, 1, 0.2), 'w': (0.62, 0.12, 1.1), 'dir': (0.6, 0.1, 0.8), 'edge': (0.2, 1, 0), 'lh': (-0.62, 0.16, 1.08), 'lpalm': (0, 0.4, 1)}),
    (0.39, 'io', {'fr': (0.24, 0.25, 0.53)}),
    (0.45, 'in', {'hips': (0.04, 0.02, 0.5), 'hrot': (16, 0, 3), 'spine': (28, 0, 0), 'head': (4, 0, 0), 'fr': (0.27, 0.14, 0.1), 'frp': 0, 'w': (0.62, 0.22, 0.64), 'dir': (0.75, 0.6, -0.14), 'lh': (-0.62, 0.22, 0.62), 'lpalm': (0.2, 1, 0.1)}),
    (0.62, 'io', {'hips': (0.05, 0.02, 0.53)}),
    (0.8, 'out', {'hips': (0.13, -0.04, 0.72), 'hrot': (-6, -6, 10), 'spine': (-8, -6, 4), 'fl': (-0.24, 0.26, 0.48), 'flp': 16, 'kl': (-0.7, 1, 0.2), 'w': (0.66, 0.16, 1.0), 'dir': (0.7, 0.4, 0.5), 'lh': (-0.5, 0.14, 1.06)}),
    (0.9, 'in', {'hips': (-0.03, 0.02, 0.53), 'hrot': (14, 0, -3), 'spine': (26, 0, 0), 'fl': (-0.24, 0.14, 0.1), 'flp': 0, 'w': (0.6, 0.24, 0.66), 'dir': (0.6, 0.75, -0.2), 'lh': (-0.58, 0.22, 0.64)}),
    (1, 'io', {**BASE}),
])
_roar = track(STAND, [
    (0, 'lin', {}),
    (0.28, 'io', {'hips': (0, -0.05, 0.52), 'hrot': (14, 0, 0), 'spine': (38, 0, 0), 'head': (38, 0, 0), 'w': (0.42, 0.3, 0.6), 'dir': (0.7, 0.65, -0.1), 'lh': (-0.4, 0.32, 0.6)}),
    (0.45, 'in', {'hips': (0, 0.05, 0.7), 'hrot': (-6, 0, 0), 'spine': (-26, 0, 0), 'head': (-36, 0, 0), 'w': (0.72, 0.0, 0.84), 'dir': (0.85, 0.35, 0.3), 'edge': (0.2, 0.5, 1), 'lh': (-0.76, 0.0, 0.88), 'lpalm': (-0.2, 0.4, 1), 'fr': (0.28, -0.12, 0.1), 'fl': (-0.27, 0.12, 0.1)}),
    (0.8, 'io', {'spine': (-22, 0, 0), 'head': (-30, 0, 0)}),
    (1, 'io', {**BASE}),
])


def roar(t):
    P = sample(_roar, t)
    k = math.sin(min(1, max(0, (t - 0.42) / 0.42)) * math.pi)  # rung người khi gầm
    P['spine'] = (P['spine'][0], 2.2 * k * math.sin(t * 95), 1.5 * k * math.sin(t * 71))
    P['head'] = (P['head'][0] + 3 * k * math.sin(t * 83), 7 * k * math.sin(t * 24), 0)
    return P


hurt = keys([(0.25, 'out', {'hips': (0, -0.05, 0.67), 'hrot': (0, 4, 0), 'spine': (6, -14, 4), 'head': (-4, 10, 0), 'lh': (-0.54, 0.26, 0.8)}), (1, 'io', {**BASE})])
# Loạng choạng, quỵ hai gối, chống tay rồi đổ sập.
dead = keys([
    (0.14, 'out', {'hips': (0, -0.1, 0.66), 'hrot': (-10, -10, 0), 'spine': (-20, -8, 0), 'head': (-30, 0, 0), 'lh': (-0.2, 0.3, 1.1), 'lpalm': (0, 0, 1), 'w': (0.62, 0.0, 0.8), 'dir': (0.8, 0.4, -0.2), 'fr': (0.24, -0.26, 0.1), 'frp': 0}),
    (0.26, 'io', {'hips': (0.02, -0.08, 0.6), 'spine': (4, 6, 0), 'head': (10, 0, 0)}),
    (0.4, 'in', {'hips': (0, 0.02, 0.4), 'hrot': (12, 0, 0), 'spine': (26, 0, 0), 'head': (30, 0, 0), 'fr': (0.24, -0.32, 0.11), 'fl': (-0.22, -0.3, 0.11), 'frp': -165, 'flp': -165, 'w': (0.5, 0.36, 0.5), 'dir': (0.6, 0.8, -0.08), 'lh': (-0.36, 0.44, 0.5), 'lpalm': (1, 0.3, 0)}),
    (0.56, 'io', {'spine': (20, 0, 0), 'head': (16, 0, 0)}),
    (0.64, 'in', {'w': (0.54, 0.54, 0.44), 'dir': (0.6, 0.85, 0), 'hips': (0, 0.1, 0.36), 'hrot': (34, 0, 3), 'lh': (-0.46, 0.68, 0.4)}),
    (0.72, 'in', {'hips': (0, 0.2, 0.25), 'hrot': (70, 0, 6), 'spine': (8, 0, 0), 'head': (50, 24, 0), 'fr': (0.22, -0.34, 0.12), 'fl': (-0.2, -0.36, 0.12), 'frp': -168, 'flp': -168, 'lh': (-0.56, 0.84, 0.19), 'lpalm': (1, 0, 0), 'w': (0.56, 0.7, 0.25), 'dir': (0.55, 0.85, 0.1), 'edge': (0.85, -0.55, 0.4), 'er': (1, 0, 0.4), 'el': (-1, 0, 0.4)}),
    (0.78, 'out', {'hips': (0, 0.2, 0.27)}),
    (0.84, 'in', {'hips': (0, 0.2, 0.25)}),
    (1, 'io', {}),
])

# Kiệt sức: quỵ gối phải ở 0,16, chống chùy thở dốc, gượng dậy từ 0,88.
_exhaust = track({**STAND, 'hips': (0, 0.0, 0.62), 'spine': (24, 0, 0), 'head': (14, 0, 0)}, [
    (0, 'lin', {}),
    (0.07, 'out', {'hips': (0.02, -0.06, 0.62), 'hrot': (-2, 6, 4), 'spine': (4, 6, 4), 'head': (-10, 0, 0), 'fr': (0.24, -0.24, 0.12), 'frp': -30, 'lh': (-0.42, 0.34, 0.86)}),
    (0.16, 'in', {'hips': (0.02, 0.0, 0.4), 'hrot': (16, 0, 4), 'spine': (34, 4, 4), 'head': (44, 0, 0), 'fr': (0.24, -0.32, 0.11), 'frp': -165, 'fl': (-0.24, 0.28, 0.1), 'flp': 0,
                  'w': (0.42, 0.44, 0.6), 'dir': (0.45, 0.85, -0.2), 'edge': (-0.2, 0.3, 1), 'lh': (-0.3, 0.36, 0.44), 'lpalm': (0.6, 0.6, 0)}),
    (0.22, 'out', {'hips': (0.02, 0.0, 0.42), 'spine': (28, 4, 4), 'head': (36, 0, 0)}),
    (0.88, 'io', {}),
    (1, 'io', {**BASE}),
])


def exhaust(t):
    P = sample(_exhaust, t)
    k = min(1, max(0, (t - 0.18) / 0.06), max(0, (0.9 - t) / 0.06))
    b = math.sin((t - 0.2) / 0.17 * 2 * math.pi)  # bốn nhịp thở, vai và đầu nhấp nhô
    (r, f, u), (p, y, z), (h, _, _) = P['hips'], P['spine'], P['head']
    return {**P, 'hips': (r, f, u + 0.012 * k * b), 'spine': (p - 8 * k * b, y, z), 'head': (h - 13 * k * b, 5 * k * math.sin(t * 21), 0)}


# Bánh Xe Hồn: lao về giữa phòng tới 0,35, giương chùy ở 0,45, rồi xoay một vòng với chín nhịp nện.
# Vạch lửa nổ ở 0,561 + 0,0549 i (i = 0..8), tính từ thời lượng wheel() trong boss.js.
BEAT0, BEAT = 0.561, 0.0549
_wheel = track(STAND, [
    (0, 'lin', {}),
    (0.07, 'out', RAM),
    (0.3, 'lin', {'hips': (0, 0.18, 0.49)}),
    (0.38, 'io', {'hips': (0, 0, 0.56), 'hrot': (8, 0, 0), 'spine': (14, 0, 0), 'head': (4, 0, 0), 'w': (0.2, 0.3, 0.9), 'dir': (0.2, 0.3, 0.9), 'edge': (0, 1, 0), 'free': 0,
                  'fr': (0.27, -0.02, 0.1), 'fl': (-0.27, 0.02, 0.1), 'frp': 0, 'flp': 0, 'er': (1, 0, 0), 'el': (-1, 0, 0)}),
    (0.45, 'out', {'hips': (0, -0.04, 0.72), 'hrot': (-6, 0, 0), 'spine': (-16, 0, 0), 'head': (-14, 0, 0), 'w': (0.12, 0.2, 1.5), 'dir': (0, -0.25, 1), 'edge': (0, 1, 0.2)}),
    (0.52, 'io', {'hips': (0, -0.05, 0.58), 'hrot': (2, 0, 0), 'spine': (4, 0, 0), 'head': (2, 0, 0), 'w': (0.08, 0.5, 0.98), 'dir': (0, 1, 0.2)}),
    (1, 'lin', {}),
])


def wheel(side):
    def fn(t):
        P = sample(_wheel, t)
        s = min(9, max(0, (t - BEAT0) / BEAT + 1))  # nhịp thứ i chạm đất ở s = i + 1
        n, x = min(8, int(s)), s - min(8, int(s))
        body = 40 * (n + x * x * (3 - 2 * x) * 0.6 + x * 0.4)
        plant = lambda i: 0 if i < 0 else min(360, 40 * (i + 1.5))
        for k, odd in (('r', side < 0), ('l', side > 0)):
            i = n if n % 2 == odd else n - 1  # bước gần nhất của chân này
            go = x if i == n else 1
            e = go * go * (3 - 2 * go)
            d = math.radians((plant(i - 2) + (plant(i) - plant(i - 2)) * e - body) * side)
            r, f, u = P['f' + k]
            P['f' + k] = (r * math.cos(d) + f * math.sin(d), f * math.cos(d) - r * math.sin(d), u + 0.11 * math.sin(go * math.pi) * (s > 0))
            P[f'f{k}y'] += math.degrees(d)
        P['turn'] = body * side
        on = min(1, max(0, (t - 0.5) / 0.03))
        lift = math.sin(x * math.pi) ** 0.8 if s < 9 else 0  # chùy nẩy lên giữa hai nhịp, nện gắt đúng nhịp
        P['edge'] = tuple(a + (b - a) * on for a, b in zip(P['edge'], (side, 0, 0.15)))
        if s > 0:
            in_ = min(1, s)
            (r, f, u), (a, b, c) = P['w'], P['dir']
            P['w'] = (r, f, u + in_ * (-0.24 + 0.16 * lift))
            P['dir'] = (a, b, c + in_ * (-0.46 + 0.3 * lift))
            h = P['hips']
            P['hips'] = (h[0], h[1], h[2] - in_ * 0.05 * (1 - lift))
            P['spine'] = (P['spine'][0] + in_ * (16 - 12 * lift), side * 8 * in_, 0)
        return P
    return fn


CLIPS = {'wheel': (100, wheel(-1)), 'wheelR': (100, wheel(1)), 'exhaust': (60, exhaust), 'idle': (90, idle), 'run': (30, run), 'hurt': (12, hurt), 'dead': (60, dead), 'slam': (50, slam), 'sweep': (44, sweep), 'charge': (52, charge),
         'volley': (44, volley), 'rain': (44, rain), 'ring': (60, ring), 'roar': (54, roar)}


def grounded(P):
    """Bàn chân chúc hay ngửa bao nhiêu thì nhấc cổ chân bấy nhiêu, vuốt không xuyên đất."""
    for k in 'rl':
        p, (r, f, u) = math.radians(P[f'f{k}p']), P['f' + k]
        P['f' + k] = (r, f, max(u, -0.31 * math.sin(p) + 0.088 * math.cos(p), 0.11 * math.sin(p) + 0.092 * math.cos(p)))
    return P


def make_clips(arm):
    s = Solver(arm)
    for name, (frames, fn) in CLIPS.items():
        s.clip(name, frames, lambda t: grounded(fn(t)))
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
