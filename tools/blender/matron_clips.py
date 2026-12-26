"""Động tác của Mẹ Đầm Lầy: trườn bằng hai tay, thân oằn, rễ quẫy. Clip hành động chạm đòn ở t = 0,45.

jaw: độ há mõm; maw: độ mở miệng bụng; sac: độ phồng bọc trứng; writhe: biên độ quẫy của rễ (độ); rise: rễ dựng lên (độ).
"""
import math
from skeleton import DEFAULT
from giant import keys, make, shake

ROOTS = [25, 70, 112, 155, 205, 248, 290, 335]  # góc các rễ quanh chân, 0 = trước mặt, dương về bên phải
STAND = {**DEFAULT, 'hips': (0, -0.02, 0.55), 'hrot': (4, 4, 0), 'spine': (10, -4, 0), 'head': (2, 0, 0),
         'w': (0.62, 0.36, 0.42), 'lh': (-0.66, 0.26, 0.48), 'er': (1, -0.5, 0.35), 'el': (-1, -0.5, 0.35), 'cr': 10, 'cl': 10,
         'fr': (0.12, 0, 0.1), 'fl': (-0.12, 0, 0.1), 'jaw': 6, 'maw': 4, 'sac': 1.0, 'writhe': 7, 'rise': 0}
TAU = 2 * math.pi
STANCE, REACH = 0.55, 0.62  # stride trong defs/matron.js = 5 * STANCE / (REACH * scale)


def extra(P):
    t, out = P['t'], {}
    n = 2 if P['name'] in ('dead', 'exhaust') else 1
    for i, a in enumerate(ROOTS):
        r = math.radians(a)
        for j in (0, 1):
            ph = TAU * n * t + i * 1.9 - j * 1.1
            up = P['writhe'] * (0.5 + 0.5 * math.sin(ph)) * (1 + 0.9 * j) + P['rise'] * (1 + 0.6 * j)
            side = P['writhe'] * 1.3 * math.sin(ph + 1.3)
            # Nhấc ngọn rễ = quay quanh trục tiếp tuyến: phần trước ngửa ra, phần bên nghiêng.
            out[f'root{i}_{j}'] = (-up * math.cos(r), side, -up * math.sin(r))
    k = P['sac']
    out['sac'] = (1.5 * math.sin(TAU * t), 0, 1.5 * math.cos(TAU * t), k)
    out['jaw'] = (P['jaw'], 0, 0)
    out['maw_R'], out['maw_L'] = (0, P['maw'], 0), (0, -P['maw'], 0)
    return out


def idle(t):
    s, c = math.sin(t * TAU), math.cos(t * TAU)
    return {**STAND, 'hips': (0.02 * s, -0.02, 0.55 + 0.012 * c), 'spine': (12 - 4 * c, -4 + 3 * s, 3 * s), 'head': (2 + 3 * c, 9 * s, -4 * s), 'sac': 1.01 + 0.035 * c, 'maw': 6 - 4 * c,
            'w': (0.62 + 0.02 * s, 0.36, 0.43 + 0.03 * c), 'lh': (-0.66 + 0.02 * s, 0.27, 0.48 - 0.03 * c), 'cr': 10 + 9 * s, 'cl': 10 - 9 * s}


def run(t):
    def hand(ph, side):
        x = ph % 1
        if x < STANCE:  # bấu đất kéo thân tới: tay lùi đều đúng tốc độ trườn
            return (side * 0.56, 0.72 - REACH * x / STANCE, 0.16)
        k = (x - STANCE) / (1 - STANCE)
        return (side * (0.56 + 0.14 * math.sin(k * math.pi)), 0.72 - REACH * (1 - k * k * (3 - 2 * k)), 0.16 + 0.42 * math.sin(k * math.pi))
    s, c = math.sin(t * TAU), math.cos(t * TAU)
    d = math.cos(2 * t * TAU - 0.8)
    return {**STAND, 'hips': (0.05 * s, 0.02, 0.52 - 0.02 * d), 'hrot': (10, 9 * c, 5 * s), 'spine': (30 + 4 * d, -13 * c, -7 * s), 'head': (6, 4 * c, 0), 'jaw': 12,
            'w': hand(t, 1), 'lh': hand(t + 0.5, -1), 'cr': 0, 'cl': 0, 'sac': 1.02 + 0.03 * d, 'writhe': 13}


BACK = dict(STAND)
K = lambda ks, base=STAND: keys(base, ks)
# Quét hai vuốt chéo trước mặt.
claw = K([
    (0.3, 'out', {'hips': (0.03, -0.08, 0.58), 'hrot': (-4, 26, 0), 'spine': (-10, 26, 6), 'head': (4, -8, 0), 'w': (0.82, -0.18, 1.45), 'lh': (-0.7, -0.05, 1.1), 'er': (1, -0.6, -0.2), 'el': (-1, -0.6, -0.2), 'cr': -30, 'cl': -20, 'jaw': 22, 'maw': 16, 'rise': 8}),
    (0.38, 'io', {'spine': (-13, 30, 7), 'w': (0.8, -0.24, 1.5)}),
    (0.45, 'in', {'hips': (-0.02, 0.1, 0.52), 'hrot': (14, -10, 0), 'spine': (26, -16, 0), 'head': (4, 4, 0), 'w': (0.1, 0.92, 0.62), 'lh': (-0.34, 0.8, 0.8), 'cr': 34, 'cl': 20, 'jaw': 34, 'maw': 26, 'rise': 0}),
    (0.56, 'out', {'hrot': (14, -26, 0), 'spine': (28, -32, -4), 'w': (-0.42, 0.74, 0.5), 'lh': (0.3, 0.72, 0.66), 'er': (0.6, 0.3, 0.7), 'el': (-0.6, 0.3, 0.7)}),
    (0.7, 'io', {'w': (-0.4, 0.72, 0.5)}),
    (1, 'io', BACK)])
# Ngửa cổ nuốt hơi, bụng phồng, rồi chồm tới phun.
spit = K([
    (0.3, 'out', {'hips': (0, -0.1, 0.56), 'hrot': (-6, 0, 0), 'spine': (-20, 0, 0), 'head': (-32, 0, 0), 'w': (0.72, 0.0, 0.8), 'lh': (-0.72, 0.0, 0.8), 'jaw': 2, 'maw': 0, 'sac': 1.14, 'rise': 6}),
    (0.38, 'io', {'spine': (-24, 0, 0), 'sac': 1.17}),
    (0.45, 'in', {'hips': (0, 0.08, 0.56), 'hrot': (12, 0, 0), 'spine': (26, 0, 0), 'head': (-14, 0, 0), 'w': (0.6, 0.56, 0.3), 'lh': (-0.6, 0.56, 0.3), 'cr': 40, 'cl': 40, 'jaw': 44, 'maw': 30, 'sac': 0.94, 'rise': 0}),
    (0.62, 'io', {'spine': (30, 0, 0)}),
    (1, 'io', BACK)])
# Cắm hai vuốt xuống bùn, sai rễ chạy dưới đất.
lash = K([
    (0.28, 'out', {'hips': (0, -0.06, 0.6), 'hrot': (-6, 0, 0), 'spine': (-18, 0, 0), 'head': (-10, 0, 0), 'w': (0.44, 0.16, 1.66), 'lh': (-0.44, 0.16, 1.66), 'er': (1, 0.2, 0), 'el': (-1, 0.2, 0), 'cr': -20, 'cl': -20, 'jaw': 24, 'rise': 14}),
    (0.38, 'io', {'spine': (-23, 0, 0), 'rise': 18}),
    (0.45, 'in', {'hips': (0, 0.1, 0.47), 'hrot': (18, 0, 0), 'spine': (38, 0, 0), 'head': (-8, 0, 0), 'w': (0.38, 0.84, 0.17), 'lh': (-0.38, 0.84, 0.17), 'er': (1, 0, 0.5), 'el': (-1, 0, 0.5), 'cr': 46, 'cl': 46, 'jaw': 36, 'rise': -2, 'writhe': 3}),
    (0.75, 'io', {'spine': (35, 0, 0), 'writhe': 16}),
    (1, 'io', BACK)])
# Ôm bọc trứng, rặn: bọc phồng to rồi xẹp.
lay = K([
    (0.25, 'io', {'hips': (0, -0.04, 0.52), 'hrot': (10, 0, 0), 'spine': (30, 0, 0), 'head': (24, 0, 0), 'w': (0.34, 0.42, 0.6), 'lh': (-0.34, 0.42, 0.6), 'cr': 30, 'cl': 30, 'sac': 1.16, 'maw': 0}),
    (0.38, 'io', {'sac': 1.24, 'spine': (34, 0, 0)}),
    (0.45, 'in', {'hips': (0, -0.06, 0.62), 'hrot': (-10, 0, 0), 'spine': (-20, 0, 0), 'head': (-30, 0, 0), 'w': (0.9, 0.0, 1.0), 'lh': (-0.9, 0.0, 1.0), 'cr': -20, 'cl': -20, 'er': (0.4, -1, -0.4), 'el': (-0.4, -1, -0.4), 'sac': 0.88, 'jaw': 40, 'maw': 32, 'rise': 16, 'writhe': 14}),
    (0.72, 'io', {'spine': (-24, 0, 0), 'sac': 0.92}),
    (1, 'io', BACK)])
_roar = K([
    (0.28, 'io', {'hips': (0, -0.05, 0.5), 'hrot': (12, 0, 0), 'spine': (36, 0, 0), 'head': (30, 0, 0), 'w': (0.4, 0.46, 0.4), 'lh': (-0.4, 0.46, 0.4), 'sac': 1.08}),
    (0.45, 'in', {'hips': (0, 0, 0.62), 'hrot': (-8, 0, 0), 'spine': (-24, 0, 0), 'head': (-34, 0, 0), 'w': (0.92, 0.06, 1.28), 'lh': (-0.92, 0.06, 1.28), 'er': (0.4, -0.8, -0.8), 'el': (-0.4, -0.8, -0.8), 'cr': -30, 'cl': -30, 'jaw': 46, 'maw': 36, 'sac': 0.95, 'rise': 26, 'writhe': 18}),
    (0.8, 'io', {'spine': (-20, 0, 0)}),
    (1, 'io', BACK)])
hurt = K([(0.25, 'out', {'hips': (0, -0.07, 0.55), 'spine': (-6, 14, 6), 'head': (-14, 14, 6), 'w': (0.7, 0.24, 0.6), 'lh': (-0.72, 0.2, 0.66), 'jaw': 24, 'sac': 1.05}), (1, 'io', BACK)])
# Gục chúi, hai tay chống; miệng bụng há ra để lộ ruột sáng.
_exhaust = K([
    (0.07, 'out', {'hips': (0, -0.1, 0.56), 'spine': (-14, 6, 4), 'head': (-22, 0, 0), 'jaw': 30}),
    (0.16, 'in', {'hips': (0, 0.04, 0.42), 'hrot': (14, 0, 5), 'spine': (30, 6, 6), 'head': (42, 0, 8), 'w': (0.6, 0.66, 0.16), 'lh': (-0.52, 0.6, 0.16), 'cr': 60, 'cl': 60, 'jaw': 20, 'maw': 40, 'sac': 0.93, 'writhe': 3, 'rise': 0}),
    (0.88, 'io', {}),
    (1, 'io', BACK)])


def exhaust(t):
    P = _exhaust(t)
    k = min(1, max(0, (t - 0.18) / 0.06), max(0, (0.9 - t) / 0.06))
    b = math.sin((t - 0.2) / 0.17 * TAU)
    p, y, z = P['spine']
    return {**P, 'spine': (p - 7 * k * b, y, z), 'head': (P['head'][0] - 11 * k * b, P['head'][1], P['head'][2]), 'sac': P['sac'] + 0.05 * k * b, 'maw': P['maw'] - 8 * k * b}


# Oằn ngửa, quằn quại, bọc xẹp rồi cả người chìm xuống bùn.
_dead = K([
    (0.1, 'out', {'hips': (0, -0.08, 0.6), 'hrot': (-12, -14, 0), 'spine': (-26, -14, 0), 'head': (-36, 0, 0), 'w': (0.8, 0.1, 1.5), 'lh': (-0.7, 0.2, 1.36), 'cr': -40, 'cl': -40, 'jaw': 48, 'maw': 40, 'rise': 30, 'writhe': 26, 'sac': 1.12}),
    (0.26, 'io', {'hrot': (6, 18, 6), 'spine': (16, 22, 10), 'head': (10, 20, 0), 'w': (0.34, 0.62, 0.9), 'lh': (-0.8, 0.0, 1.2), 'sac': 1.2}),
    (0.42, 'io', {'hrot': (-10, -16, -6), 'spine': (-22, -20, -8), 'head': (-30, -16, 0), 'w': (0.86, 0.2, 1.4), 'lh': (-0.5, 0.5, 1.5), 'sac': 1.26}),
    (0.52, 'in', {'hips': (0, 0.06, 0.44), 'hrot': (16, 0, 0), 'spine': (42, 0, 6), 'head': (40, 0, 10), 'w': (0.5, 0.8, 0.2), 'lh': (-0.56, 0.74, 0.2), 'cr': 50, 'cl': 50, 'er': (1, 0, 0.5), 'el': (-1, 0, 0.5), 'sac': 0.72, 'jaw': 30, 'rise': 0, 'writhe': 8}),
    (0.68, 'io', {'lift': -0.18, 'sac': 0.66, 'writhe': 3}),
    (1, 'io', {'lift': -1.0, 'hrot': (24, 6, 8), 'spine': (30, 0, 10), 'w': (0.5, 0.7, 0.9), 'lh': (-0.5, 0.66, 0.2), 'cr': -30, 'rise': 24, 'sac': 0.6})])

CLIPS = {'idle': (45, idle), 'run': (24, run), 'hurt': (8, hurt), 'claw': (24, claw), 'spit': (24, spit), 'lash': (24, lash), 'lay': (28, lay),
         'roar': (28, lambda t: shake(_roar(t), t)), 'exhaust': (30, exhaust), 'dead': (50, _dead)}


def make_clips(arm):
    make(arm, CLIPS, extra, 0.5)
