"""Động tác của NguyệtDạ: đứng thẳng, lướt êm, tay phải cầm trượng, tay trái xòe dẫn phép. Chạm đòn ở t = 0.45."""
import math
from mathutils import Matrix, Quaternion, Vector
from skeleton import C, DEFAULT, Solver, sample, track

# lbend: gập cổ tay trái (độ), dương là ngửa bàn tay ra sau.
STAND = {'w': (0.45, 0.19, 1.1), 'dir': (0.13, 0.05, 1), 'edge': (1, 0.2, 0), 'lh': (-0.2, 0.3, 1.13), 'lpalm': (1, 0.2, 0), 'lbend': 15,
         'hips': (0.02, 0, 0.94), 'hrot': (-2, -12, 2), 'spine': (0, -4, -2), 'head': (2, 0, 0), 'el': (-0.8, -0.5, -0.9),
         'fr': (0.1, -0.05, 0.1), 'fl': (-0.09, 0.09, 0.1), 'fry': 18, 'fly': -8}
BASE = {**DEFAULT, **STAND}


def idle(t):
    s, c = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi)
    return {**BASE, 'hips': (0.02 + 0.008 * s, 0, 0.937 + 0.005 * c), 'spine': (-1 + 1.4 * c, -4 + 1.2 * s, -2), 'head': (2 - c, 5 * s, 0),
            'w': (0.45, 0.19, 1.1 + 0.008 * c), 'lh': (-0.2 + 0.012 * s, 0.31, 1.14 + 0.022 * c), 'lbend': 15 + 6 * s}


def run(t):
    a = t * 2 * math.pi

    def foot(ph, side):
        x = ph % 1
        if x < 0.3:  # chạm đất: lùi đều đúng bằng quãng thân tiến nên không trượt
            k = x / 0.3
            return (side * 0.07, 0.36 - 0.8 * k, 0.1 + 0.07 * max(0, k - 0.55) / 0.45), 8 - 38 * max(0, k - 0.45) / 0.55
        k = (x - 0.3) / 0.7
        e = k * k * (3 - 2 * k)
        return (side * 0.08, -0.44 + 0.8 * e, 0.17 + 0.3 * math.sin(k * math.pi) ** 0.8 - 0.07 * k), -52 * math.sin(min(1, k * 1.3) * math.pi) - 30 * (1 - e) + 8 * e
    fr, frp = foot(t, 1)
    fl, flp = foot(t + 0.5, -1)
    s, c = math.sin(a), math.cos(a)
    return {**BASE, 'hips': (0, 0, 0.86 + 0.015 * math.cos(2 * a + 1.2)), 'hrot': (13, 11 * c, 3 * s), 'spine': (8, -17 * c - 4, -3 * s), 'head': (3, 0, 0),
            'fr': fr, 'fl': fl, 'frp': frp, 'flp': flp, 'fry': 0, 'fly': 0,
            'w': (0.38, 0.18 + 0.08 * c, 1.08 + 0.025 * math.cos(2 * a)), 'dir': (0.3 + 0.06 * s, 0.4 + 0.12 * c, 0.9), 'edge': (1, 0, -0.3),
            'lh': (-0.42, -0.06 - 0.2 * c, 1.0 + 0.05 * s), 'lpalm': (0, -1, 0.2), 'lbend': 25}


def keys(ks, base=STAND):
    tr = track(base, ks)
    return lambda t: sample(tr, t)


G0 = (0, 'lin', {})
REST = {k: BASE[k] for k in BASE}


def wheel(ks, plane, a0, turns, t0, t1):
    """Trượng quay tròn quanh bàn tay trong `plane` (hai trục) từ t0 tới t1, hai đầu hòa vào hướng của khung khóa: đầu trượng vẽ một vòng phép."""
    tr = track(STAND, ks)
    a, b = (Vector(v).normalized() for v in plane)
    s = lambda x: x * x * (3 - 2 * x)

    def pose(t):
        P = sample(tr, t)
        k = max(0, min(1, (t - t0) / (t1 - t0)))
        on = s(max(0, min(1, t / max(0.02, t0)))) * (1 - s(max(0, min(1, (t - t1) / 0.09))))
        if on > 0:
            an = math.radians(a0 + 360 * turns * s(k))
            d = a * math.cos(an) + b * math.sin(an)
            P['dir'] = tuple(Vector(P['dir']).normalized() * (1 - on) + d * on)
            e = a * -math.sin(an) + b * math.cos(an)
            P['edge'] = tuple(Vector(P['edge']).normalized() * (1 - on) + e * on)
        return P
    return pose


# Lửa: xoay trượng một vòng trước mặt như vẽ vành lửa, rồi chọc xuyên tâm vòng; lòng tay trái mở ngay sau đầu trượng dẫn phép đi.
attack1 = wheel([
    G0,
    (0.16, 'out', {'hips': (0.02, -0.08, 0.86), 'hrot': (-2, 22, 0), 'spine': (-4, 18, 0), 'head': (2, -16, 0), 'w': (0.24, 0.42, 1.34), 'dir': (0.3, 0.1, 1), 'edge': (1, 0, 0), 'er': (1, -0.3, -0.5), 'lh': (-0.3, 0.26, 1.5), 'lpalm': (1, 0.3, 0), 'lbend': 40,
                   'fr': (0.15, -0.24, 0.1), 'fl': (-0.1, 0.16, 0.1), 'fry': 40, 'flp': 4}),
    (0.34, 'lin', {'hips': (0.02, -0.06, 0.85), 'w': (0.24, 0.4, 1.36), 'dir': (0.1, 0.5, 0.9)}),
    (0.45, 'in', {'hips': (0, 0.14, 0.84), 'hrot': (5, -16, 0), 'spine': (7, -16, 0), 'head': (0, 12, 0), 'w': (0.17, 0.66, 1.3), 'dir': (-0.04, 1, 0.06), 'lh': (-0.2, 0.58, 1.46), 'lpalm': (0.2, 1, 0), 'lbend': 78, 'el': (-1, -0.1, -0.5),
                  'fr': (0.16, -0.3, 0.14), 'frp': -30, 'fl': (-0.12, 0.38, 0.1), 'flp': 0}),
    (0.66, 'out', {'w': (0.18, 0.62, 1.34), 'dir': (-0.02, 0.96, 0.26), 'lh': (-0.26, 0.56, 1.5), 'spine': (4, -14, 0)}),
    (1, 'io', REST),
], ((1, 0, 0), (0, 0.12, 1)), 70, 1.0, 0.06, 0.34)
# Băng: trượng lăn một vòng dọc sườn phải rồi khóa ra sau, thân xoay hẳn sang trái, lòng tay trái đẩy khối lạnh ra trước.
attack2 = wheel([
    G0,
    (0.14, 'out', {'hips': (-0.02, -0.04, 0.84), 'hrot': (0, -26, 0), 'spine': (2, -20, 2), 'head': (2, 20, 0), 'w': (0.5, 0.26, 1.34), 'dir': (0.05, 0.2, 1), 'edge': (0, 1, 0), 'lh': (0.02, 0.34, 1.1), 'lpalm': (0, 0, 1), 'lbend': 10,
                   'fr': (0.14, 0.12, 0.1), 'fl': (-0.14, -0.16, 0.1), 'flp': -12}),
    (0.33, 'lin', {'w': (0.52, 0.12, 1.34), 'lh': (-0.04, 0.24, 1.24), 'dir': (0.2, -0.5, 0.7)}),
    (0.45, 'in', {'hips': (0, 0.16, 0.8), 'hrot': (4, 46, 0), 'spine': (4, 30, 0), 'head': (0, -40, 0), 'w': (0.5, -0.2, 1.26), 'dir': (0.3, -0.74, 0.62), 'er': (0.8, -0.8, -0.3), 'lh': (-0.06, 0.76, 1.34), 'lpalm': (0, 1, 0), 'lbend': 84, 'el': (-1, 0, -0.5),
                  'fr': (0.18, -0.34, 0.12), 'frp': -26, 'fry': 50, 'fl': (-0.08, 0.42, 0.1), 'flp': 0}),
    (0.66, 'out', {'hips': (0, 0.14, 0.82), 'lh': (-0.08, 0.74, 1.4), 'w': (0.5, -0.18, 1.3)}),
    (1, 'io', REST),
], ((0, 1, 0), (0.14, 0, 1)), 95, -1.0, 0.06, 0.33)
# Sét: hai tay múa trượng một vành ngang trên đầu gom mây, rồi khuỵu sâu một gối phóng cả cây trượng như ngọn thương. Chân không rời đất.
attack3 = wheel([
    G0,
    (0.13, 'out', {'hips': (0, -0.06, 0.9), 'hrot': (-4, 10, 0), 'spine': (-8, 8, 0), 'head': (-14, 0, 0), 'w': (0.1, 0.14, 1.98), 'dir': (0.2, 1, 0.1), 'edge': (1, 0, 0), 'er': (1, 0.1, -0.2), 'el': (-1, 0.1, -0.2), 'lh': (-0.24, 0.16, 1.86), 'lpalm': (0, 0, 1), 'lbend': 60,
                   'fr': (0.13, -0.18, 0.12), 'frp': -16, 'fl': (-0.12, 0.12, 0.1)}),
    (0.34, 'lin', {'hips': (0, -0.1, 0.87), 'hrot': (-6, 24, 0), 'spine': (-12, 18, 0), 'w': (0.2, 0.06, 1.74), 'dir': (0.1, 0.9, 0.5), 'lh': (-0.16, 0.36, 1.66)}),
    (0.45, 'in', {'hips': (0, 0.28, 0.6), 'hrot': (16, 14, 0), 'spine': (16, 10, 0), 'head': (-12, -8, 0), 'w': (0.18, 0.62, 1.12), 'dir': (-0.08, 1, 0.22), 'free': 0.0, 'grip': -0.4, 'lpalm': (0, 1, 0),
                  'fr': (0.17, -0.5, 0.16), 'frp': -48, 'fl': (-0.13, 0.62, 0.1), 'flp': 0}),
    (0.7, 'out', {'hips': (0, 0.25, 0.64), 'w': (0.18, 0.56, 1.18), 'dir': (-0.05, 1, 0.34)}),
    (1, 'io', {**REST}),
], ((0, 1, 0.06), (-1, 0, 0.06)), 0, 1.25, 0.08, 0.33)
# Nâng trượng lên cao hút khí lạnh, rồi đẩy cả trượng lẫn lòng bàn tay trái.
cast = keys([
    G0,
    (0.27, 'out', {'lift': 0.05, 'hips': (0, -0.05, 0.94), 'hrot': (-5, 16, 0), 'spine': (-10, 14, 0), 'head': (-6, 0, 0), 'w': (0.32, 0.14, 1.52), 'dir': (0.16, -0.12, 1), 'edge': (1, 0, 0), 'er': (1, -0.2, -0.4),
                   'lh': (-0.16, 0.22, 1.3), 'lpalm': (1, 0, 0), 'lbend': 50, 'fr': (0.12, -0.14, 0.12), 'fl': (-0.1, 0.1, 0.14), 'frp': -20, 'flp': -12}),
    (0.45, 'in', {'lift': 0.0, 'hips': (0, 0.12, 0.83), 'hrot': (7, 4, 0), 'spine': (9, 2, 0), 'head': (2, 0, 0), 'w': (0.26, 0.54, 1.36), 'dir': (-0.08, 0.72, 0.7), 'lh': (-0.17, 0.72, 1.42), 'lbend': 72, 'el': (-1, -0.2, -0.5),
                  'fr': (0.15, -0.3, 0.12), 'fl': (-0.12, 0.36, 0.1), 'frp': -20, 'flp': 0}),
    (0.64, 'out', {'w': (0.26, 0.52, 1.4), 'lh': (-0.17, 0.7, 1.46), 'spine': (6, 2, 0)}),
    (1, 'io', REST),
])
# Gọi từ lòng đất: cúi thấp vớt tay trái sát đất rồi giật ngược lên trời.
cast2 = keys([
    G0,
    (0.28, 'out', {'hips': (0.02, -0.02, 0.76), 'hrot': (14, -18, -4), 'spine': (26, -16, -6), 'head': (14, 0, 0), 'w': (0.4, 0.24, 1.1), 'dir': (0.1, 0.1, 1), 'lh': (-0.2, 0.42, 0.7), 'lpalm': (0, 0, 1), 'lbend': 0, 'fr': (0.15, -0.16, 0.1), 'fl': (-0.14, 0.26, 0.1)}),
    (0.45, 'in', {'lift': 0.03, 'hips': (0, 0.04, 0.94), 'hrot': (-8, 12, 2), 'spine': (-16, 12, 4), 'head': (-14, 0, 0), 'w': (0.46, 0.16, 1.14), 'dir': (0.24, -0.06, 1), 'lh': (-0.28, 0.34, 1.8), 'lpalm': (1, 0, 0), 'lbend': 40, 'el': (-1, 0.1, -0.2), 'frp': -20}),
    (0.68, 'out', {'lh': (-0.3, 0.28, 1.84), 'spine': (-18, 12, 4)}),
    (1, 'io', REST),
])
_ch = track(STAND, [
    G0,
    (0.24, 'out', {'hips': (0.02, -0.1, 0.86), 'hrot': (-4, 26, 0), 'spine': (-6, 20, 0), 'w': (0.36, 0.02, 1.16), 'dir': (0.1, 0.6, 0.8), 'edge': (1, 0, 0), 'lh': (-0.1, 0.34, 1.24), 'lpalm': (1, 0, 0), 'fr': (0.16, -0.26, 0.1), 'fl': (-0.11, 0.2, 0.1), 'fry': 40}),
    (0.45, 'in', {'hips': (0, 0.08, 0.8), 'hrot': (10, 8, 0), 'spine': (12, 6, 0), 'w': (0.2, 0.56, 1.2), 'dir': (-0.05, 1, 0.12), 'lh': (-0.2, 0.68, 1.3), 'lbend': 75, 'el': (-1, -0.2, -0.5), 'fr': (0.18, -0.38, 0.13), 'frp': -24, 'fl': (-0.13, 0.36, 0.1)}),
    (0.9, 'lin', {'hips': (0, 0.02, 0.81), 'spine': (6, 6, 0)}),
    (1, 'io', REST),
])


def channel(t):
    """Phun liên tục: ghì trượng chống sức giật, cả người rung theo luồng phép."""
    P = sample(_ch, t)
    k = max(0, min(1, (t - 0.42) / 0.05)) * max(0, min(1, (0.95 - t) / 0.05))
    a = math.sin(t * 150) * 0.012 * k
    b = math.sin(t * 47) * k
    P['w'] = (P['w'][0] + a, P['w'][1] - abs(a), P['w'][2] + 0.02 * b)
    P['lh'] = (P['lh'][0] - a, P['lh'][1], P['lh'][2] + 0.02 * b)
    P['spine'] = (P['spine'][0] + 2 * b, P['spine'][1] + 90 * a, P['spine'][2])
    return P


# Thu mình ôm phép vào ngực rồi bung cả hai tay, người nhấc khỏi đất.
nova = keys([
    G0,
    (0.28, 'out', {'hips': (0, -0.04, 0.74), 'hrot': (12, 0, 0), 'spine': (26, 0, 0), 'head': (24, 0, 0), 'w': (0.16, 0.34, 1.1), 'dir': (-0.4, 0.1, 1), 'edge': (0, 1, 0), 'lh': (0.08, 0.34, 1.08), 'lpalm': (0, -1, 0), 'lbend': 0, 'fr': (0.13, -0.12, 0.12), 'frp': -16, 'fl': (-0.13, 0.1, 0.1)}),
    (0.45, 'in', {'lift': 0.12, 'hips': (0, 0, 0.96), 'hrot': (-8, 0, 0), 'spine': (-20, 0, 0), 'head': (-16, 0, 0), 'w': (0.56, 0.1, 1.46), 'dir': (0.75, 0.05, 0.85), 'lh': (-0.62, 0.08, 1.56), 'lpalm': (0.3, 1, 0), 'lbend': 45, 'er': (0.8, -0.8, -0.3), 'el': (-0.8, -0.8, -0.3), 'fr': (0.14, -0.06, 0.12), 'fl': (-0.14, 0.02, 0.16), 'frp': -36, 'flp': -30}),
    (0.66, 'out', {'lift': 0.02, 'hips': (0, 0, 0.92), 'w': (0.56, 0.06, 1.42), 'lh': (-0.62, 0.02, 1.5), 'frp': -6, 'flp': -4}),
    (1, 'io', REST),
])
# Nhấc trượng thẳng đứng rồi gõ cán xuống đất, gối trước khuỵu theo.
slam = keys([
    G0,
    (0.28, 'out', {'lift': 0.04, 'hips': (0, -0.04, 0.96), 'hrot': (-6, 6, 0), 'spine': (-12, 6, 0), 'head': (-4, 0, 0), 'w': (0.16, 0.4, 1.72), 'dir': (0, -0.12, 1), 'edge': (1, 0, 0), 'free': 0.0, 'grip': -0.3, 'er': (1, 0, -0.1), 'el': (-1, 0, -0.1), 'fr': (0.12, -0.12, 0.12), 'frp': -24, 'fl': (-0.1, 0.16, 0.3), 'flp': 10}),
    (0.45, 'in', {'lift': 0.0, 'hips': (0, 0.08, 0.7), 'hrot': (12, 0, 0), 'spine': (20, 0, 0), 'head': (6, 0, 0), 'w': (0.12, 0.52, 1.12), 'dir': (0, 0.16, 1), 'fr': (0.17, -0.34, 0.14), 'frp': -36, 'fl': (-0.14, 0.34, 0.1), 'flp': 0}),
    (0.68, 'out', {'hips': (0, 0.07, 0.72)}),
    (1, 'io', REST),
])
# Chiêu lớn: nén thấp, bay lên giơ hai tay kéo trời xuống, rồi giáng cả thân.
meteor = keys([
    G0,
    (0.12, 'out', {'hips': (0, -0.03, 0.76), 'hrot': (10, 0, 0), 'spine': (20, 0, 0), 'head': (12, 0, 0), 'w': (0.36, 0.22, 1.0), 'lh': (-0.36, 0.22, 0.86), 'lpalm': (0, 0, 1), 'lbend': 0}),
    (0.32, 'io', {'lift': 0.24, 'hips': (0, -0.02, 0.96), 'hrot': (-10, 0, 0), 'spine': (-22, 0, 0), 'head': (-30, 0, 0), 'w': (0.42, 0.12, 1.86), 'dir': (0.26, 0, 1), 'edge': (1, 0, -0.3), 'lh': (-0.44, 0.12, 1.92), 'lpalm': (0.4, 1, 0), 'lbend': 45, 'er': (1, -0.2, 0), 'el': (-1, -0.2, 0),
                   'fr': (0.1, -0.1, 0.16), 'fl': (-0.09, 0.0, 0.26), 'frp': -42, 'flp': -34}),
    (0.38, 'lin', {'lift': 0.27}),
    (0.45, 'in', {'lift': 0.0, 'hips': (0, 0.14, 0.74), 'hrot': (16, 0, 0), 'spine': (24, 0, 0), 'head': (4, 0, 0), 'w': (0.3, 0.6, 1.16), 'dir': (0.05, 1, 0.1), 'lh': (-0.3, 0.68, 1.14), 'lpalm': (0, 0, -1), 'lbend': 10, 'fr': (0.18, -0.36, 0.14), 'frp': -34, 'fl': (-0.14, 0.38, 0.1), 'flp': 0}),
    (0.72, 'out', {'hips': (0, 0.12, 0.77), 'w': (0.3, 0.58, 1.2)}),
    (1, 'io', REST),
])
# Dịch chuyển: co người xoáy trượng vào thân, hiện ra thì bung tay hãm lại.
teleport = keys([
    G0,
    (0.45, 'out', {'hips': (0, 0, 0.72), 'hrot': (10, -40, 0), 'spine': (22, -36, 0), 'head': (18, -10, 0), 'w': (0.02, 0.34, 1.2), 'dir': (-0.5, 0.1, 1), 'lh': (0.1, 0.3, 1.24), 'lbend': 0, 'fr': (0.1, 0.08, 0.1), 'fl': (-0.1, -0.1, 0.12), 'flp': -20}),
    (0.62, 'out', {'lift': 0.06, 'hips': (0, 0.04, 0.88), 'hrot': (-4, 26, 0), 'spine': (-8, 22, 0), 'head': (0, 0, 0), 'w': (0.54, 0.22, 1.34), 'dir': (0.6, 0.3, 0.8), 'lh': (-0.56, 0.12, 1.3), 'lbend': 40, 'fr': (0.18, -0.22, 0.12), 'fl': (-0.14, 0.26, 0.12)}),
    (1, 'io', REST),
])
_sp = track(STAND, [
    G0,
    (0.2, 'out', {'lift': 0.05, 'hips': (0, 0, 0.95), 'hrot': (-3, 14, 0), 'spine': (-4, 16, -8), 'head': (10, 0, -6), 'w': (0.22, 0.1, 2.04), 'er': (1, 0.1, -0.2), 'edge': (0, 0, 1), 'lh': (-0.46, 0.06, 1.42), 'lpalm': (0, -1, 0), 'lbend': 25, 'el': (-1, -0.3, -0.4),
                  'fr': (0.09, -0.1, 0.12), 'fl': (-0.08, 0.05, 0.15), 'frp': -28, 'flp': -20}),
    (0.45, 'lin', {'lift': 0.08, 'hrot': (0, -10, 0), 'spine': (-2, -14, -4)}),
    (0.62, 'io', {'lift': 0.02, 'hrot': (3, -14, 0), 'spine': (5, -14, 4), 'head': (0, 0, 0), 'w': (0.52, 0.2, 1.22), 'er': (0.7, -0.6, -0.7), 'lh': (-0.5, 0.0, 1.22)}),
    (0.8, 'lin', {'lift': 0.0, 'hips': (0, 0, 0.88), 'fr': (0.14, -0.08, 0.1), 'fl': (-0.13, 0.12, 0.1), 'frp': 0, 'flp': 0}),
    (1, 'io', REST),
])


def spin(t):
    """Trượng múa ngang trên đầu hơn một vòng rồi hạ quét ra trước; thân chỉ vặn theo để váy không tung hở chân."""
    P = sample(_sp, t)
    e = lambda a, b: (lambda k: k * k * (3 - 2 * k))(max(0, min(1, (t - a) / (b - a))))
    a = math.radians(90 + 360 * e(0.13, 0.64))
    flat = e(0.02, 0.2) * (1 - e(0.78, 0.98))
    # Quay quanh trục đứng: a = 90 độ là chỉ thẳng tới trước.
    P['dir'] = (flat * math.cos(a) - 0.07 * (1 - flat), flat * math.sin(a), (1 - flat) + 0.06)
    P['edge'] = (-math.sin(a), math.cos(a), 0)
    return P


# Trúng đòn: rụt nửa bước, trượng vắt chéo che ngực, tay trái bật lên dựng khiên phép.
hurt = keys([G0,
    (0.24, 'out', {'hips': (0.03, -0.14, 0.86), 'hrot': (-8, 26, 4), 'spine': (10, 22, 6), 'head': (14, -20, 8), 'w': (0.3, 0.34, 1.16), 'dir': (-0.62, 0.12, 0.8), 'edge': (0, 1, 0), 'lh': (-0.18, 0.46, 1.52), 'lpalm': (0, 1, 0), 'lbend': 76, 'el': (-1, 0, -0.6),
                   'fr': (0.17, -0.32, 0.12), 'frp': -18, 'fl': (-0.1, 0.12, 0.13), 'flp': 14}),
    (0.5, 'io', {'hips': (0.02, -0.1, 0.88), 'spine': (6, 14, 3), 'lh': (-0.22, 0.42, 1.44)}),
    (1, 'io', REST)])
# Phép vuột khỏi người: ưỡn ngực nhón gót, tay trái với theo lên trời; rồi quỳ sụp, hai tay níu trượng, trán gục vào cán, tuột dần và đổ nghiêng.
_fall = [
    G0,
    (0.17, 'out', {'lift': 0.05, 'hips': (0, 0.07, 0.96), 'hrot': (-12, -8, 0), 'spine': (-26, -10, -4), 'head': (-34, 0, 8), 'w': (0.5, 0.12, 1.2), 'dir': (0.42, 0.1, 1), 'lh': (-0.4, 0.2, 1.86), 'lpalm': (0.4, 1, 0), 'lbend': 30, 'el': (-1, 0.1, -0.2), 'frp': -34, 'flp': -30}),
    (0.42, 'in', {'lift': 0.0, 'hips': (0, -0.05, 0.47), 'hrot': (6, 0, 0), 'spine': (16, 0, 0), 'head': (10, 0, 0), 'fr': (0.12, -0.38, 0.18), 'fl': (-0.12, -0.4, 0.18), 'frp': -70, 'flp': -70, 'w': (0.14, 0.42, 1.16), 'dir': (0.0, 0.06, 1), 'free': 0.0, 'grip': -0.24, 'lpalm': (1, 0, 0), 'lbend': 0}),
    (0.6, 'out', {'hips': (0, -0.02, 0.44), 'spine': (34, 4, 0), 'head': (52, 0, 6), 'w': (0.16, 0.42, 1.0), 'dir': (0.1, 0.02, 1)}),
    (0.66, 'io', {'head': (56, 0, 0), 'free': 1.0, 'lh': (-0.2, 0.34, 0.5), 'w': (0.2, 0.42, 0.9), 'dir': (0.3, 0.1, 1)}),
    (0.88, 'in', {'hips': (-0.14, 0.05, 0.22), 'hrot': (30, 0, -76), 'spine': (12, 0, -8), 'head': (20, 0, -78), 'fr': (0.0, -0.42, 0.24), 'fl': (-0.1, -0.5, 0.18), 'frp': -60, 'flp': -60, 'kr': (0.3, 1, 0.2), 'kl': (-0.1, 1, 0),
                  'w': (-0.3, 0.58, 0.1), 'dir': (1, -0.1, 0.0), 'edge': (0.1, 1, 0), 'er': (0.4, 0.3, 1), 'lh': (-0.85, 0.42, 0.14), 'lpalm': (0, 1, 0), 'el': (-0.4, -0.5, 0.6)}),
    (1, 'io', {}),
]
dead = keys(_fall)
_end = {k: v for _, _, over in _fall for k, v in over.items()}
# Hồi sinh: băng nâng bổng dậy, dang tay rồi đáp nhẹ.
revive = keys([
    G0,
    (0.45, 'io', {'lift': 0.14, 'hips': (0, 0, 0.8), 'hrot': (6, 0, 0), 'spine': (14, 0, 0), 'head': (24, 0, 0), 'fr': (0.1, -0.2, 0.2), 'fl': (-0.09, -0.12, 0.22), 'frp': -50, 'flp': -50, 'kr': DEFAULT['kr'], 'kl': DEFAULT['kl'],
                  'w': (0.4, 0.2, 1.0), 'dir': (0.3, 0.2, 1), 'edge': (1, 0, -0.3), 'er': DEFAULT['er'], 'lh': (-0.44, 0.14, 0.92), 'el': STAND['el'], 'lpalm': (0.2, -1, 0)}),
    (0.72, 'io', {'lift': 0.2, 'hips': (0, 0, 0.94), 'hrot': (-6, 0, 0), 'spine': (-10, 0, 0), 'head': (-14, 0, 0), 'w': (0.42, 0.1, 1.42), 'dir': (0.2, 0, 1), 'lh': (-0.5, 0.08, 1.42), 'lbend': 40}),
    (1, 'io', REST),
], {**STAND, **_end})

# tên: (số khung, tư thế, số phần ba vòng xoay của pha lê)
CLIPS = {
    'idle': (90, idle, 1), 'run': (20, run, 1), 'attack1': (24, attack1, 3), 'attack2': (24, attack2, 3), 'attack3': (28, attack3, 3), 'cast2': (24, cast2, 3), 'channel': (54, channel, 3), 'nova': (24, nova, 3), 'slam': (24, slam, 3), 'meteor': (36, meteor, 3), 'teleport': (14, teleport, 3), 'cast': (28, cast, 3), 'spin': (40, spin, 3),
    'hurt': (12, hurt, 1), 'dead': (45, dead, 1), 'revive': (40, revive, 3),
}


class Caster(Solver):
    def solve(self, P):
        G = super().solve(P)
        m = G['hand_L']
        knuckle = m.to_3x3() @ self.rest['hand_L'].to_3x3().inverted() @ C((0, 1, 0))
        head = m.translation.copy()
        self.place(G, 'hand_L', Matrix.Rotation(math.radians(P['lbend']), 3, knuckle) @ m.to_3x3(), head)
        for s in 'RL':  # xoay ống tay quanh cẳng tay cho mép dài rủ xuống đất
            m = G[f'fore_{s}'].to_3x3() @ self.rest[f'fore_{s}'].to_3x3().inverted()
            k = -1 if s == 'R' else 1
            axis = m @ C((-k * 0.7, 0, -0.7)).normalized()
            hang = (m @ C((k * 0.7, 0, -0.7))).normalized()
            down = Vector((0, 0, -1)) - axis * -axis.z
            if down.length > 0.15:
                hang = hang.rotation_difference(down).to_matrix() @ m
            else:
                hang = m
            self.place(G, f'sleeve_{s}', hang @ self.rest[f'sleeve_{s}'].to_3x3(), G[f'fore_{s}'].translation.copy())
        return G


def make_clips(arm):
    s = Caster(arm)
    gem = arm.pose.bones['crystal']
    gem.rotation_mode = 'QUATERNION'
    for name, (frames, fn, thirds) in CLIPS.items():
        s.clip(name, frames, fn)
        for f in range(frames + 1):
            t = f / frames
            gem.rotation_quaternion = Quaternion((0, 1, 0), t * thirds * math.tau / 3)
            gem.location = Vector((0, 0.018 * math.sin(t * math.tau), 0))
            gem.keyframe_insert('rotation_quaternion', frame=f)
            gem.keyframe_insert('location', frame=f)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
