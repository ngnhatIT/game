"""Động tác của Lính Xương và Pháp Sư Xương. Đòn chạm ở t = 0.45; `revive` trồi từ dưới đất lên."""
import math
from skeleton import DEFAULT, Solver, sample, track

SCALE, STRIDE = 1.0, 1.6  # phải trùng với src/entities/defs/{skeleton,skelmage}.js
G0 = (0, 'lin', {})

W = {**DEFAULT, 'hips': (0, -0.02, 0.86), 'hrot': (4, 14, 0), 'spine': (10, -6, 0), 'head': (4, 0, 0),
     'w': (0.4, 0.2, 1.0), 'dir': (0.12, 0.62, 0.78), 'edge': (0, 0.78, -0.62), 'lh': (-0.2, 0.36, 1.12), 'lpalm': (-0.05, 0.12, -1), 'el': (-1, -0.1, -0.5),
     'fr': (0.17, -0.16, 0.1), 'fl': (-0.15, 0.14, 0.1), 'fry': 30, 'fly': -8}
M = {**DEFAULT, 'hips': (0, -0.02, 0.9), 'hrot': (2, 8, 0), 'spine': (12, -4, 0), 'head': (6, 0, 0),
     'w': (0.36, 0.24, 1.06), 'dir': (0.08, 0.04, 1), 'edge': (0, 1, 0), 'lh': (-0.34, 0.36, 1.16), 'lpalm': (1, 0, 0), 'el': (-0.8, -0.7, -0.6),
     'fr': (0.13, -0.08, 0.1), 'fl': (-0.13, 0.1, 0.1), 'fry': 20, 'fly': -14}


def plus(a, b):
    return tuple(x + y for x, y in zip(a, b))


def idle(base):
    def fn(t):
        a = t * 2 * math.pi
        s, c = math.sin(a), math.cos(a)
        tic = math.exp(-((t - 0.6) / 0.03) ** 2)  # xương khớp giật một cái mỗi vòng
        return {**base, 'hips': plus(base['hips'], (0.015 * s, 0, 0.01 * c)), 'spine': plus(base['spine'], (2.5 * c, 3 * s, 2 * s)), 'head': plus(base['head'], (-2 * c, 8 * s + 12 * tic, 10 * tic)),
                'w': plus(base['w'], (0.01 * s, 0, 0.02 * c)), 'lh': plus(base['lh'], (0, 0.012 * s, 0.022 * math.sin(a + 0.8)))}
    return fn


def run(base, lean, arms):
    def fn(t):
        a = t * 2 * math.pi
        s, c = math.sin(a), math.cos(a)

        def foot(x):
            # Quãng quét khi chạm đất suy từ tốc độ game (speed 5 ứng với STRIDE vòng/giây) nên chân không trượt.
            duty, x = 0.27, x % 1
            sweep = 5 * duty / (STRIDE * SCALE)
            front = sweep * 0.5 + 0.02
            if x < duty:
                k = x / duty
                heel = max(0, (k - 0.55) / 0.45)
                return front - sweep * k, 0.1 + 0.08 * heel, -34 * heel
            k = (x - duty) / (1 - duty)
            e = k * k * (3 - 2 * k)
            return front - sweep * (1 - e), 0.1 + 0.08 * (1 - k) + 0.26 * math.sin(k * math.pi), -34 * (1 - e) + 14 * math.sin(k * math.pi)
        fr, zr, pr = foot(t)
        fl, zl, pl = foot(t + 0.5)
        return {**base, 'hips': (0, 0.02, base['hips'][2] - 0.05 + 0.03 * math.cos(2 * a - 2.4)), 'hrot': (10, 8 * c, 3 * s), 'spine': (lean, -16 * c, -3 * s), 'head': (6, 0, 2 * s),
                'fr': (0.11, fr, zr), 'fl': (-0.11, fl, zl), 'frp': pr, 'flp': pl, 'fry': 4, 'fly': -4, **arms(s, c)}
    return fn


def keys(base, *ks):
    tr = track(base, [G0, *ks, (1, 'io', base)])
    return lambda t: sample(tr, t)


def fall(base, drop):
    """Sụm gối, ngã ngửa rồi nằm yên."""
    tr = track(base, [
        G0,
        (0.14, 'out', {'hips': (0, -0.14, 0.8), 'hrot': (-12, 14, 0), 'spine': (-22, 12, 6), 'head': (-26, 16, 14), 'lh': (-0.52, 0.18, 1.3)}),
        (0.36, 'in', {'hips': (0, -0.12, 0.46), 'hrot': (-20, 6, 0), 'spine': (-8, 8, 6), 'head': (14, -10, 0), 'fr': (0.2, -0.18, 0.12), 'frp': -50, 'fl': (-0.2, 0.3, 0.1), 'lh': (-0.5, 0.1, 0.7), 'w': (0.48, 0.12, 0.66), 'dir': (0.5, 0.4, 0.6)}),
        (0.6, 'in', {'hips': (0, -0.3, 0.13), 'hrot': (-84, 0, 6), 'spine': (-4, 0, 6), 'head': (-82, 24, 10), 'fr': (0.24, 0.34, 0.08), 'frp': 20, 'fry': 40, 'fl': (-0.26, 0.42, 0.08), 'flp': 40, 'fly': -40, 'kr': (0.9, 0.3, 0.6), 'kl': (-0.9, 0.2, 0.6), **drop}),
        (0.67, 'out', {'hips': (0, -0.3, 0.17), 'head': (-76, 34, 10)}),
        (0.76, 'in', {'hips': (0, -0.3, 0.13), 'head': (-86, 48, 10)}),
        (1, 'io', {}),
    ])
    return lambda t: sample(tr, t)


def rise(base, first, second):
    """Vũ khí chọc lên khỏi đất trước, rồi chống tay kéo cả thân lên. Cao thật = lift + z."""
    tr = track(base, [
        (0, 'lin', first),
        (0.2, 'out', {'lift': first['lift'] + 0.62}),
        (0.5, 'io', {'lift': -0.85, 'hrot': (16, 0, 0), 'spine': (22, 8, 0), 'head': (-10, 0, 0), **{k: (v[0], v[1], v[2] + 0.85) if k in ('w', 'lh') else v for k, v in second.items()}}),
        (0.78, 'io', {'lift': -0.12, 'hips': (0, -0.06, 0.66), 'hrot': (30, 0, 0), 'spine': (26, 0, 0), 'head': (2, 0, 0), **{k: (v[0], v[1], v[2] + 0.12) if k in ('w', 'lh') else v for k, v in second.items()}}),
        (1, 'io', base),
    ])
    return lambda t: sample(tr, t)


def spin(fn, a, b):
    def out(t):
        k = max(0, min(1, (t - a) / (b - a)))
        return {**fn(t), 'turn': -360 * k * k * (3 - 2 * k)}
    return out


LUNGE = {'fr': (0.17, 0.4, 0.1), 'fl': (-0.16, -0.28, 0.13), 'flp': -32, 'fry': 6}
WARRIOR = {
    'idle': (48, idle(W)),
    'run': (18, run(W, 20, lambda s, c: {'w': (0.42, 0.06 - 0.14 * c, 0.98), 'dir': (0.25, 0.3, 0.9), 'edge': (0, 0.9, -0.3), 'lh': (-0.22, 0.38 + 0.05 * c, 1.12)})),
    # Bổ chéo từ trên vai xuống.
    'attack1': (22, keys(W,
        (0.26, 'out', {'hips': (0, -0.1, 0.87), 'hrot': (-4, 26, 0), 'spine': (-12, 26, 0), 'w': (0.42, -0.06, 1.62), 'dir': (0.2, -0.6, 0.75), 'edge': (0, 0.8, 0.6), 'lh': (-0.24, 0.44, 1.2), 'er': (1, -0.3, 0)}),
        (0.45, 'in', {**LUNGE, 'hips': (0, 0.16, 0.76), 'hrot': (12, -10, 0), 'spine': (26, -20, 0), 'w': (0.12, 0.62, 1.12), 'dir': (-0.15, 1, 0.0), 'edge': (-0.2, 0, -1), 'lh': (-0.4, 0.2, 1.1)}),
        (0.6, 'out', {'hips': (0, 0.18, 0.72), 'hrot': (16, -18, 0), 'spine': (32, -30, 0), 'w': (-0.1, 0.52, 0.78), 'dir': (-0.55, 0.75, -0.35)}))),
    # Giơ kiếm gõ khiên gầm lên.
    'nova': (26, keys(W,
        (0.24, 'out', {'hips': (0, -0.06, 0.74), 'spine': (24, 0, 0), 'head': (18, 0, 0), 'w': (0.32, 0.3, 0.95), 'dir': (-0.3, 0.6, 0.6), 'lh': (-0.16, 0.38, 1.05)}),
        (0.45, 'in', {'hips': (0, 0.02, 0.93), 'hrot': (-4, 0, 0), 'spine': (-18, 0, 0), 'head': (-22, 0, 0), 'w': (0.4, 0.1, 1.78), 'dir': (0.15, 0.1, 1), 'lh': (-0.5, 0.2, 1.3), 'er': (1, 0, 0)}),
        (0.7, 'lin', {'hips': (0, 0.02, 0.92)}))),
    # Xoay một vòng, kiếm vung ngang.
    'cleave': (26, spin(keys(W,
        (0.2, 'out', {'hips': (0, 0, 0.78), 'hrot': (6, 24, 0), 'spine': (10, 26, 0), 'w': (0.5, 0.05, 1.1), 'dir': (0.9, -0.4, 0.05), 'edge': (0.4, 0.9, 0), 'fr': (0.22, -0.06, 0.1), 'fl': (-0.22, 0.08, 0.1)}),
        (0.45, 'in', {'hrot': (6, -6, 0), 'spine': (12, -10, 0), 'w': (0.45, 0.3, 1.08), 'dir': (0.85, 0.5, 0), 'edge': (-0.5, 0.85, 0)}),
        (0.75, 'lin', {})), 0.16, 0.76)),
    'hurt': (10, keys(W, (0.25, 'out', {'hips': (0.02, -0.12, 0.83), 'hrot': (-8, 22, 0), 'spine': (-12, 20, 8), 'head': (-16, 26, 18), 'lh': (-0.3, 0.3, 1.24), 'w': (0.5, 0.06, 1.0)}))),
    'dead': (28, fall(W, {'lh': (-0.62, -0.72, 0.1), 'lpalm': (-0.3, -1, 0), 'el': (-1, 0, 0.2), 'er': (1, 0, 0.2), 'w': (0.62, -0.5, 0.05), 'dir': (0.8, -0.6, 0.0), 'edge': (0.6, 0.8, 0)})),
    'revive': (30, rise(W, {'lift': -2.45, 'w': (0.3, 0.3, 1.45), 'dir': (0, 0.05, 1), 'lh': (-0.2, 0.3, 1.2), 'head': (-14, 0, 0)},
                        {'w': (0.36, 0.5, 0.16), 'dir': (0.25, 1, 0.0), 'edge': (1, -0.25, 0), 'lh': (-0.36, 0.45, 0.28), 'lpalm': (0, -0.3, -1)})),
}
MAGE = {
    'idle': (48, idle(M)),
    'run': (18, run(M, 18, lambda s, c: {'w': (0.34, 0.34 + 0.05 * c, 1.12), 'dir': (0.1, 0.3, 1), 'lh': (-0.38, 0.28 - 0.06 * c, 1.12)})),
    # Vẩy lửa hồn từ tay trái qua vai.
    'attack1': (24, keys(M,
        (0.26, 'out', {'hips': (0, -0.1, 0.87), 'hrot': (-4, -24, 0), 'spine': (-10, -28, 0), 'head': (0, 0, 0), 'lh': (-0.46, -0.12, 1.62), 'w': (0.34, 0.36, 1.14), 'dir': (0.05, 0.25, 1), 'el': (-1, 0, -0.2)}),
        (0.45, 'in', {**LUNGE, 'hips': (0, 0.1, 0.82), 'hrot': (8, 20, 0), 'spine': (20, 22, 0), 'lh': (-0.1, 0.74, 1.4), 'lpalm': (0.8, 0.6, -0.1), 'w': (0.42, 0.04, 1.1), 'dir': (0.3, -0.25, 1)}),
        (0.62, 'out', {'spine': (26, 28, 0), 'lh': (0.04, 0.68, 1.16)}))),
    # Nện trượng gọi hồn.
    'nova': (28, keys(M,
        (0.28, 'out', {'hips': (0, -0.02, 0.93), 'spine': (-14, 0, 0), 'head': (-14, 0, 0), 'w': (0.3, 0.3, 1.46), 'dir': (0.04, 0.05, 1), 'lh': (-0.42, 0.22, 1.7)}),
        (0.45, 'in', {'hips': (0, 0.04, 0.76), 'spine': (24, 0, 0), 'head': (6, 0, 0), 'w': (0.3, 0.42, 1.0), 'lh': (-0.46, 0.4, 1.05), 'fr': (0.2, -0.12, 0.1), 'fl': (-0.2, 0.14, 0.1)}),
        (0.68, 'lin', {}))),
    'cleave': (26, spin(keys(M,
        (0.2, 'out', {'hips': (0, 0, 0.8), 'hrot': (6, 20, 0), 'spine': (10, 24, 0), 'w': (0.46, 0.1, 1.14), 'dir': (0.95, -0.2, 0.25), 'edge': (0.2, 0.95, 0), 'lh': (-0.48, 0.16, 1.26), 'fr': (0.2, -0.06, 0.1), 'fl': (-0.2, 0.08, 0.1)}),
        (0.45, 'in', {'hrot': (6, -4, 0), 'spine': (12, -6, 0), 'w': (0.42, 0.28, 1.12), 'dir': (0.9, 0.4, 0.15)}),
        (0.75, 'lin', {})), 0.16, 0.76)),
    'hurt': (10, keys(M, (0.25, 'out', {'hips': (0.02, -0.12, 0.86), 'hrot': (-8, 18, 0), 'spine': (-10, 22, 8), 'head': (-14, 26, 14), 'lh': (-0.44, 0.2, 1.4)}))),
    'dead': (28, fall(M, {'lh': (-0.6, -0.72, 0.1), 'el': (-1, 0, 0.2), 'er': (1, 0, 0.2), 'w': (0.6, -0.5, 0.06), 'dir': (0.45, -1, 0.02), 'edge': (0.2, 0, 1)})),
    'revive': (32, rise(M, {'lift': -2.95, 'w': (0.3, 0.3, 1.35), 'dir': (0, 0.05, 1), 'lh': (-0.25, 0.3, 1.5), 'head': (-14, 0, 0)},
                        {'w': (0.32, 0.5, 1.0), 'dir': (0, -0.1, 1), 'lh': (-0.36, 0.42, 0.3)})),
}


def make_clips(arm, clips):
    s = Solver(arm)
    for name, (frames, fn) in clips.items():
        s.clip(name, frames, fn)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
