"""Động tác của Tà Giáo Đồ: lom khom chống trượng, chạy như rước đuốc, ném lửa bằng tay trái. Chạm đòn ở t = 0.45."""
import math
from skeleton import DEFAULT, Solver, sample, track

FEET = {'fr': (0.13, 0.06, 0.1), 'fl': (-0.14, -0.07, 0.1), 'frp': 0, 'flp': 0, 'fry': 14, 'fly': -22}
STAND = {**FEET, 'hips': (0, -0.02, 0.895), 'hrot': (3, -8, 0), 'spine': (28, -6, 0), 'head': (12, 0, 0), 'w': (0.3, 0.32, 1.02), 'dir': (0.03, -0.02, 1), 'edge': (0.1, 1, 0),
         'lh': (-0.17, 0.4, 1.2), 'lpalm': (1, 0.1, 0), 'el': (-1, -0.5, -0.5), 'er': (1, -0.5, -0.5)}


def idle(t):
    a = t * 2 * math.pi
    s, c = math.sin(a), math.cos(a)
    tic = math.exp(-((t - 0.62) / 0.03) ** 2)  # giật đầu một cái mỗi vòng
    return {**DEFAULT, **STAND, 'hips': (0.018 * s, -0.02, 0.895 + 0.006 * c), 'spine': (28 + 2.5 * c, -6 + 4 * s, 2.5 * s), 'head': (12 - 3 * c, 9 * s + 14 * tic, 4 * s + 10 * tic),
            'lh': (-0.17 + 0.035 * math.sin(2 * a), 0.4 + 0.02 * c, 1.2 + 0.035 * math.cos(2 * a)), 'w': (0.3, 0.32, 1.02), 'dir': (0.03 + 0.03 * s, -0.02 + 0.02 * c, 1)}


STANCE, FRONT, BACK = 0.36, 0.34, -0.38


def run(t):
    a = t * 2 * math.pi
    s, c = math.sin(a), math.cos(a)

    def foot(ph, side):
        x = ph % 1
        if x < STANCE:
            k = x / STANCE
            return (side * 0.09, FRONT + (BACK - FRONT) * k, 0.1 + 0.05 * max(0, k - 0.65) / 0.35), 8 - 38 * max(0, k - 0.5) * 2
        k = (x - STANCE) / (1 - STANCE)
        e = k * k * (3 - 2 * k)
        return (side * 0.1, BACK + (FRONT - BACK) * e, 0.15 - 0.05 * k + 0.24 * math.sin(k * math.pi)), -30 + 38 * e
    fr, frp = foot(t, 1)
    fl, flp = foot(t + 0.5, -1)
    return {**DEFAULT, **STAND, 'hips': (0.012 * s, 0, 0.85 + 0.022 * math.cos(2 * a - 2.6)), 'hrot': (7, 9 * c, 3 * s), 'spine': (32, -14 * c, 3 * s), 'head': (10, 0, -3 * s),
            'fr': fr, 'fl': fl, 'frp': frp, 'flp': flp, 'fry': 0, 'fly': 0,
            'w': (0.27, 0.42 + 0.03 * c, 1.16 + 0.03 * math.cos(2 * a)), 'dir': (0.12 + 0.05 * s, 0.28 + 0.06 * c, 1),
            'lh': (-0.36, 0.02 - 0.16 * c, 0.98 + 0.05 * s), 'lpalm': (0.2, -0.4, -1)}


def keys(base, ks):
    tr = track(base, ks)
    return lambda t: sample(tr, t)


G0 = (0, 'lin', {})
HOME = {**{k: DEFAULT[k] for k in ('grip', 'free', 'lift')}, **STAND}

# Vốc lửa từ đầu trượng, dồn thành cầu sau vai rồi ném qua đầu.
hurl = keys(STAND, [
    G0,
    (0.13, 'out', {'hips': (0.02, -0.02, 0.86), 'hrot': (4, 8, 0), 'spine': (10, 14, 0), 'head': (0, -8, 0), 'w': (0.26, 0.36, 1.0), 'dir': (-0.42, 0.0, 0.9), 'lh': (-0.3, 0.42, 1.68), 'lpalm': (-0.2, 0, -1)}),
    (0.33, 'io', {'hips': (-0.02, -0.14, 0.8), 'hrot': (-8, -30, 0), 'spine': (-12, -34, -6), 'head': (-2, 6, 0), 'w': (0.3, 0.4, 1.2), 'dir': (0.1, 0.3, 1), 'lh': (-0.46, -0.26, 1.72), 'lpalm': (-1, 0, -0.1), 'el': (-1, 0.2, -0.3),
                  'fr': (0.13, 0.26, 0.16), 'frp': 12, 'fl': (-0.16, -0.26, 0.1), 'fly': -40}),
    (0.38, 'lin', {'lh': (-0.45, -0.28, 1.74)}),
    (0.45, 'in', {'hips': (0.03, 0.14, 0.79), 'hrot': (8, 24, 0), 'spine': (26, 30, 0), 'head': (4, 0, 0), 'w': (0.42, -0.02, 1.08), 'dir': (0.5, -0.4, 0.9), 'lh': (-0.05, 0.72, 1.5), 'lpalm': (-1, 0, -0.4),
                  'fr': (0.14, 0.42, 0.1), 'frp': 0, 'fl': (-0.15, -0.34, 0.13), 'flp': -35, 'fly': -20}),
    (0.6, 'out', {'hips': (0.03, 0.17, 0.76), 'hrot': (11, 30, 0), 'spine': (38, 38, 0), 'lh': (0.16, 0.62, 0.92), 'lpalm': (-0.8, 0, -0.7)}),
    (0.78, 'io', {'lh': (-0.08, 0.5, 1.0), 'lpalm': (0, 0, -1), 'hips': (0.02, 0.08, 0.82), 'hrot': (6, 10, 0), 'spine': (30, 12, 0), 'flp': -15}),
    (1, 'io', HOME),
])
# Cận chiến: hai tay bổ đầu trượng xuống.
smash = keys(STAND, [
    G0,
    (0.28, 'out', {'hips': (0, -0.1, 0.88), 'hrot': (-8, 14, 0), 'spine': (-14, 16, 0), 'head': (4, 0, 0), 'w': (0.2, 0.16, 1.5), 'dir': (0.25, -0.75, 0.75), 'edge': (0, 0.8, 0.7), 'free': 0.0, 'grip': -0.34, 'el': (-1, 0.1, -0.3)}),
    (0.45, 'in', {'hips': (0, 0.14, 0.74), 'hrot': (12, -8, 0), 'spine': (34, -10, 0), 'head': (8, 0, 0), 'w': (0.1, 0.52, 1.0), 'dir': (-0.08, 1, 0.12), 'edge': (0, 0.1, -1), 'fr': (0.15, 0.36, 0.1), 'fl': (-0.15, -0.3, 0.12), 'flp': -30}),
    (0.62, 'out', {'hips': (0, 0.15, 0.72), 'w': (0.1, 0.5, 0.94), 'dir': (-0.1, 1, 0.02)}),
    (1, 'io', HOME),
])
_whirl = track(STAND, [
    G0,
    (0.2, 'out', {'hips': (0, 0, 0.78), 'hrot': (6, 20, 0), 'spine': (12, 26, 0), 'w': (0.42, 0.12, 1.16), 'dir': (0.95, -0.1, 0.3), 'edge': (0.1, 0.95, 0), 'lh': (-0.5, 0.15, 1.3), 'lpalm': (0, 0.3, -1), 'fr': (0.22, -0.06, 0.1), 'fl': (-0.22, 0.08, 0.1)}),
    (0.45, 'in', {'spine': (12, -6, 0), 'hrot': (6, -4, 0), 'w': (0.4, 0.26, 1.14), 'dir': (0.9, 0.35, 0.15)}),
    (0.75, 'lin', {}),
    (1, 'io', HOME),
])


def whirl(t):
    P = sample(_whirl, t)
    k = max(0, min(1, (t - 0.18) / 0.6))
    return {**P, 'turn': -360 * (k * k * (3 - 2 * k)), 'lift': 0.08 * math.sin(k * math.pi)}


hurt = keys(STAND, [G0, (0.25, 'out', {'hips': (0.03, -0.12, 0.85), 'hrot': (-8, 18, 0), 'spine': (-8, 26, 10), 'head': (-12, 30, 12), 'lh': (-0.34, 0.24, 1.5), 'lpalm': (0, 0, -1)}), (1, 'io', HOME)])
# Loạng choạng, khuỵu gối rồi ngã ngửa, tay buông trượng sang bên.
_fall = [
    G0,
    (0.16, 'out', {'hips': (0.03, -0.12, 0.86), 'hrot': (-10, 20, 0), 'spine': (-16, 24, 8), 'head': (-24, 20, 10), 'lh': (-0.42, 0.18, 1.5), 'lpalm': (0, 0, -1)}),
    (0.42, 'in', {'hips': (0, -0.06, 0.52), 'hrot': (-12, 6, 0), 'spine': (-10, 8, 6), 'head': (10, 0, 0), 'fr': (0.17, -0.3, 0.12), 'fl': (-0.17, 0.26, 0.1), 'frp': -60, 'lh': (-0.34, 0.2, 0.9), 'w': (0.44, 0.1, 0.8), 'dir': (0.4, 0.1, 0.9)}),
    (0.52, 'io', {'hips': (0, -0.08, 0.5)}),
    (0.8, 'in', {'hips': (0.02, -0.26, 0.2), 'hrot': (-84, 0, 8), 'spine': (-2, 0, 6), 'head': (-80, 0, 16), 'fr': (0.2, 0.36, 0.1), 'fl': (-0.2, 0.5, 0.1), 'frp': 0, 'flp': 30, 'kr': (0.6, 0.3, 1), 'kl': (-0.8, 0.2, 0.7),
                  'lh': (-0.6, -0.78, 0.1), 'lpalm': (0, 1, 0), 'el': (-1, 0, 0.2), 'er': (1, 0, 0.2), 'w': (0.6, -0.5, 0.07), 'dir': (0.45, -1, 0.02), 'edge': (0.2, 0, 1)}),
    (0.86, 'out', {'hips': (0.02, -0.26, 0.22)}),
    (1, 'io', {'hips': (0.02, -0.26, 0.2)}),
]
dead = keys(STAND, _fall)
_rise = [(1 - t, 'io', p) for (t, _, p) in reversed(track(STAND, _fall))]
rise = lambda t: sample(_rise, t)


def ramp(t, *ks):
    """Nội suy từng đoạn [(t, giá trị)]."""
    for (a, x), (b, y) in zip(ks, ks[1:]):
        if t <= b:
            return x + (y - x) * max(0, (t - a) / (b - a))
    return ks[-1][1]


CLIPS = {'idle': (90, idle), 'run': (20, run), 'hurl': (44, hurl), 'smash': (30, smash), 'whirl': (36, whirl), 'hurt': (12, hurt), 'dead': (40, dead), 'rise': (36, rise)}
NONE = 0.001
ORB = {'hurl': lambda t: ramp(t, (0, NONE), (0.09, NONE), (0.15, 0.4), (0.36, 1.35), (0.45, 1.25), (0.48, NONE))}
FLAME = {'hurl': lambda t: ramp(t, (0, 1), (0.1, 1.5), (0.2, 0.55), (0.6, 0.6), (1, 1)), 'dead': lambda t: ramp(t, (0, 1), (0.5, 0.9), (0.85, NONE)), 'rise': lambda t: ramp(t, (0, NONE), (0.4, 0.2), (1, 1))}


def make_clips(arm):
    s = Solver(arm)
    orb, flame = arm.pose.bones['orb'], arm.pose.bones['flame']
    orb.rotation_mode = flame.rotation_mode = 'QUATERNION'
    for name, (frames, fn) in CLIPS.items():
        s.clip(name, frames, fn)
        for f in range(frames + 1):
            t = f / frames
            k = ORB.get(name, lambda t: NONE)(t)
            orb.scale = (k, k, k)
            a = t * math.pi * 2
            orb.rotation_quaternion = (math.cos(a), 0, math.sin(a), 0)
            # Lửa bập bùng, số vòng nguyên để clip lặp không giật.
            n = max(2, round(frames / 12))
            h, x = FLAME.get(name, lambda t: 1)(t), a * n
            flame.scale = (h * (1 + 0.1 * math.sin(x)), h * (1 + 0.2 * math.sin(x + 1.3) + 0.08 * math.sin(3 * a)), h * (1 - 0.1 * math.sin(x)))
            flame.rotation_quaternion = (1, 0.06 * math.sin(x * 0.5 if n % 2 == 0 else x), 0, 0.05 * math.sin(a))
            for pb in (orb, flame):
                pb.keyframe_insert('scale', frame=f)
                pb.keyframe_insert('rotation_quaternion', frame=f)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
