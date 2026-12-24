"""Động tác của Hiệp Sĩ Sa Ngã: nặng, chậm, kiếm quét đất. Clip hành động chạm đòn ở t = 0.45."""
import math
from skeleton import DEFAULT, Solver, sample, track

BLADE = 1.72  # từ tay phải tới mũi kiếm


def drag(w, yaw, tip=0.03):
    """Hướng kiếm để mũi vừa chạm đất; yaw tính từ trước mặt sang phải (độ)."""
    dz = (tip - w[2]) / BLADE
    k, a = math.sqrt(1 - dz * dz), math.radians(yaw)
    return (math.sin(a) * k, math.cos(a) * k, dz)


def pose(**k):
    return {**DEFAULT, 'free': 0.0, 'grip': -0.25, 'hips': (0, 0, 0.86), 'fr': (0.24, -0.14, 0.1), 'fl': (-0.22, 0.2, 0.1), 'fry': 32, 'fly': -14,
            'er': (1, -0.5, -0.5), 'el': (-1, -0.3, -0.6), **k}


W0 = (0.3, 0.24, 0.92)
STAND = pose(hrot=(6, 14, 0), spine=(14, 8, 2), head=(10, -2, 0), w=W0, dir=drag(W0, 62), edge=(-0.6, 0.6, 0.6))


def keys(base, ks):
    tr = track(base, [(0, 'lin', {})] + ks)
    return lambda t: sample(tr, t)


def idle(t):
    s, c = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi)
    w = (0.3, 0.24, 0.92 + 0.016 * c)
    return {**STAND, 'hips': (0.014 * s, 0, 0.858 + 0.007 * c), 'spine': (14 + 3 * c, 8 + s, 2), 'head': (9 - 2 * c, -2 + 7 * s, 3 * s), 'w': w, 'dir': drag(w, 62)}


STANCE, REACH = 0.42, 0.84  # tỉ lệ chạm đất và quãng bàn chân quét: def.stride = 5 * STANCE / (REACH * scale)


def run(t):
    a = t * 2 * math.pi

    def foot(ph, side):
        x = ph % 1
        if x < STANCE:  # chạm đất: lùi đều đúng tốc độ chạy nên không trượt
            k = x / STANCE
            lift = max(0, (k - 0.7) / 0.3)
            return (side * 0.15, 0.4 - REACH * k, 0.1 + 0.09 * lift), 10 * (1 - min(1, k * 4)) - 34 * lift
        k = (x - STANCE) / (1 - STANCE)
        e = k * k * (3 - 2 * k)
        return (side * (0.15 + 0.03 * math.sin(k * math.pi)), 0.4 - REACH * (1 - e), 0.1 + 0.09 * (1 - k) + 0.22 * math.sin(k * math.pi)), -34 + 44 * e
    fr, frp = foot(t, 1)
    fl, flp = foot(t + 0.5, -1)
    s, c = math.sin(a), math.cos(a)
    w = (0.45 + 0.02 * s, -0.16 + 0.04 * c, 0.76 + 0.02 * math.cos(2 * a + 1))
    return pose(free=1.0, hips=(0.02 * s, 0, 0.83 + 0.03 * math.cos(2 * a + 1.6)), hrot=(18, 8 * c + 8, 4 * s), spine=(20, -12 * c + 12, -3 * s), head=(12, 0, -2 * s),
                fr=fr, fl=fl, frp=frp, flp=flp, fry=6, fly=-6, w=w, dir=drag(w, 160 + 3 * s), edge=(0.7, 0.2, 0.7), er=(0.7, -1, 0.1),
                lh=(-0.42, 0.24 - 0.2 * c, 1.0 + 0.05 * s), lpalm=(0.2, 0.7, -0.3), el=(-1, -0.7, -0.2))


# Vung ngang: kéo kiếm từ đất vòng ra sau, ghì lâu, giậm chân trái rồi quét cả vòng cung.
attack = keys(STAND, [
    (0.2, 'io', {'hips': (0.05, -0.12, 0.76), 'hrot': (8, 42, 4), 'spine': (10, 44, 6), 'head': (8, -6, 0), 'w': (0.44, -0.02, 1.16), 'dir': (0.72, -0.86, 0.3), 'edge': (0.8, 0.66, 0.1), 'fr': (0.28, -0.3, 0.1), 'fry': 50,
                 'fl': (-0.2, 0.12, 0.16), 'er': (0.8, -1, 0.1), 'el': (-0.5, 0.3, -1)}),
    (0.35, 'io', {'hips': (0.06, -0.15, 0.73), 'hrot': (6, 50, 5), 'spine': (8, 50, 8), 'w': (0.42, -0.08, 1.2), 'dir': (0.5, -1, 0.42), 'edge': (0.9, 0.45, 0.1), 'fl': (-0.2, 0.2, 0.3), 'flp': 14}),
    (0.41, 'in', {'hips': (0.0, 0.06, 0.75), 'hrot': (12, 10, 0), 'spine': (16, 26, 2), 'w': (0.36, 0.3, 1.08), 'dir': (0.9, 0.44, 0.0), 'edge': (-0.44, 0.9, 0), 'fl': (-0.22, 0.42, 0.1), 'flp': 0, 'el': (-1, -0.2, -0.5)}),
    (0.45, 'lin', {'hips': (-0.02, 0.12, 0.74), 'hrot': (14, -14, -2), 'spine': (18, -8, 0), 'w': (0.1, 0.44, 1.0), 'dir': (0.0, 1, -0.08), 'edge': (-1, 0, 0), 'frp': -14}),
    (0.53, 'out', {'hrot': (12, -36, -4), 'spine': (16, -42, -4), 'head': (10, -14, 0), 'w': (-0.16, 0.36, 1.0), 'dir': (-0.96, 0.3, -0.04), 'edge': (-0.3, -0.96, 0), 'er': (0.6, 0.2, -0.8), 'el': (-0.8, -0.8, -0.1), 'fr': (0.26, -0.3, 0.14), 'frp': -32}),
    (0.68, 'out', {'hips': (-0.03, 0.12, 0.72), 'spine': (18, -48, -4), 'w': (-0.18, 0.3, 0.98), 'dir': (-0.9, -0.3, -0.3)}),
    (0.84, 'io', {'hrot': (10, -8, 0), 'spine': (20, -12, 0), 'head': (12, 0, 0), 'hips': (0, 0.06, 0.78), 'w': (0.12, 0.38, 0.9), 'dir': (-0.05, 0.9, -0.5), 'edge': (-0.6, 0.4, 0.6), 'fr': (0.26, -0.22, 0.14), 'fl': (-0.22, 0.4, 0.1), 'er': (1, -0.4, -0.5)}),
    (1, 'io', dict(STAND)),
])

# Nhấc kiếm quá đầu, cắm phập xuống nền rồi ngửa mặt gầm, tay trái giang ra.
PLANT = {'w': (0.12, 0.44, 1.16), 'dir': (-0.03, 0.22, -1), 'edge': (1, 0, 0)}
cast = keys(STAND, [
    (0.18, 'io', {'hips': (0, -0.04, 0.84), 'hrot': (0, 6, 0), 'spine': (0, 4, 0), 'head': (0, 0, 0), 'w': (0.2, 0.44, 1.4), 'dir': (0.3, 0.9, -0.45), 'edge': (0.9, -0.3, 0)}),
    (0.34, 'out', {'hips': (0, -0.02, 0.9), 'hrot': (-8, 0, 0), 'spine': (-16, 0, 0), 'head': (-10, 0, 0), 'w': (0.1, 0.34, 1.82), 'dir': (0, 0.3, -1), 'edge': (1, 0, 0), 'fl': (-0.2, 0.26, 0.24), 'flp': 10, 'er': (1, 0, -0.3), 'el': (-1, 0, -0.3)}),
    (0.45, 'in', {'hips': (0, 0.1, 0.68), 'hrot': (16, 0, 0), 'spine': (24, 0, 0), 'head': (24, 0, 0), **PLANT, 'fl': (-0.22, 0.4, 0.1), 'flp': 0, 'fr': (0.24, -0.3, 0.12), 'frp': -25}),
    (0.52, 'out', {'hips': (0, 0.08, 0.66)}),
    (0.66, 'out', {'hips': (0, 0.06, 0.78), 'hrot': (-4, -8, 0), 'spine': (-14, -14, 0), 'head': (-32, -6, 0), 'free': 1.0, 'lh': (-0.72, 0.02, 1.2), 'lpalm': (0.2, 1, 0.3), 'el': (-0.6, -1, -0.3)}),
    (0.82, 'io', {'spine': (-17, -12, 0), 'head': (-28, 8, 0), 'lh': (-0.72, 0.06, 1.25)}),
    (1, 'io', dict(STAND)),
])
hurt = keys(STAND, [
    (0.25, 'out', {'hips': (0.03, -0.07, 0.83), 'hrot': (-4, 24, 4), 'spine': (-6, 22, 8), 'head': (-4, 24, 8), 'w': (0.34, 0.16, 0.96), 'dir': drag((0.34, 0.16, 0.96), 70)}),
    (1, 'io', dict(STAND)),
])
# Khuỵu gối tì lên kiếm, gục đầu, rồi đổ ngửa ra sau.
KNEEL = {'hips': (0, 0.02, 0.5), 'hrot': (6, 0, 0), 'spine': (26, 0, 0), 'head': (46, 0, 0), 'w': (0.14, 0.42, 1.08), 'dir': (-0.02, 0.12, -1), 'edge': (1, 0, 0), 'fr': (0.2, -0.36, 0.12), 'frp': -65, 'fl': (-0.22, 0.34, 0.1), 'flp': 0, 'kl': (-0.5, 1, 0.3), 'fry': 4, 'er': (1, 0, -0.6), 'el': (-1, 0, -0.6)}
dead = keys(STAND, [
    (0.14, 'out', {'hips': (0, -0.1, 0.82), 'hrot': (-12, 10, 0), 'spine': (-14, 10, 0), 'head': (-24, 10, 0), 'w': (0.3, 0.3, 1.2), 'dir': (0.3, 0.7, -0.6)}),
    (0.38, 'in', KNEEL),
    (0.55, 'io', {'spine': (30, 0, 4), 'head': (54, 0, 6), 'hips': (0, 0.02, 0.47)}),
    (0.82, 'in', {'hips': (0, -0.16, 0.21), 'hrot': (-80, 6, 0), 'spine': (-4, 0, 0), 'head': (-72, 18, 0), 'free': 1.0, 'lh': (-0.72, -0.5, 0.12), 'lpalm': (0, 0, 1), 'w': (0.62, -0.42, 0.11), 'dir': (1, 0.5, -0.03), 'edge': (0.45, -1, 0.0),
                  'fr': (0.27, 0.46, 0.12), 'frp': 30, 'fl': (-0.26, 0.24, 0.12), 'flp': 5, 'kl': (-0.4, 0.3, 1), 'kr': (0.4, 0.2, 1), 'er': (0.6, 0, 1), 'el': (-0.6, 0, 1)}),
    (0.88, 'out', {'hips': (0, -0.16, 0.235)}),
    (1, 'in', {'hips': (0, -0.16, 0.21)}),
])
# Trỗi dậy: quỳ sau thanh kiếm cắm, than bừng lên, chống kiếm đứng dậy.
revive = keys(pose(**KNEEL), [
    (0.2, 'io', {'spine': (34, 0, 0), 'hips': (0, 0.02, 0.47)}),
    (0.45, 'in', {'hips': (0, 0.06, 0.66), 'spine': (4, 0, 0), 'head': (-12, 0, 0), 'w': (0.14, 0.44, 1.2)}),
    (0.7, 'out', {'hips': (0, 0.02, 0.84), 'spine': (-6, 6, 0), 'head': (-8, 0, 0), 'fr': (0.24, -0.16, 0.1), 'frp': 0, 'fry': 32, 'w': (0.22, 0.42, 1.26), 'dir': (0.3, 0.6, -0.8)}),
    (1, 'io', dict(STAND)),
])

CLIPS = {'idle': (80, idle), 'run': (24, run), 'attack1': (40, attack), 'cast': (44, cast), 'hurt': (12, hurt), 'dead': (40, dead), 'revive': (34, revive)}


def make_clips(arm):
    s = Solver(arm)
    for name, (frames, fn) in CLIPS.items():
        s.clip(name, frames, fn)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
