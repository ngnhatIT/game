"""Động tác của Thánh Kỵ: luôn nấp sau khiên. Clip hành động: chạm đòn ở t = 0.45."""
import math
from mathutils import Matrix, Vector as V
from skeleton import C, DEFAULT, SEGS, Solver, sample, track

# Khiên nắm giữa: mặt khiên nhìn theo hướng nắm đấm trái, cạnh trên theo trục nắm.
_y = (SEGS['hand_L'][1] - SEGS['hand_L'][0]).normalized()
_z = C((0, 1, 0))
_z = (_z - _y * _z.dot(_y)).normalized()
SHIELD = (SEGS['hand_L'][0] + _y * 0.055, _y.cross(_z), _z, _y)  # gốc, phải, lên, ra trước

STAND = {'w': (0.4, 0.14, 0.96), 'dir': (0.5, 0.75, -0.4), 'edge': (0.1, -0.4, -0.8), 'hips': (0, 0, 0.89), 'hrot': (3, 16, 0), 'spine': (3, 8, 0), 'head': (4, -4, 0),
         'lh': (-0.36, 0.3, 1.04), 'sf': (-0.62, 0.8, 0.04), 'su': (0, 0, 1), 'el': (-0.9, -0.7, -0.6), 'er': (0.8, -0.9, -0.4),
         'fl': (-0.17, 0.2, 0.1), 'fr': (0.19, -0.2, 0.1), 'fly': -10, 'fry': 38}
FEET = {k: STAND[k] for k in ('fl', 'fr', 'fly', 'fry')} | {'flp': 0, 'frp': 0}


class ShieldSolver(Solver):
    """Thêm sf (hướng mặt khiên) và su (cạnh trên) thay cho lpalm."""

    def solve(self, P):
        G = super().solve(P)
        turn = Matrix.Rotation(-math.radians(P['turn']), 3, 'Z')
        y = (turn @ C(P['sf'])).normalized()
        z = turn @ C(P['su'])
        z = (z - y * z.dot(y)).normalized()
        new = Matrix((y.cross(z), y, z)).transposed()
        old = Matrix((_y.cross(_z), _y, _z)).transposed()
        head = G['hand_L'].translation.copy()
        fore = (head - G['fore_L'].translation).normalized()
        self.place(G, 'hand_L', new @ old.inverted() @ self.rest['hand_L'].to_3x3(), head)
        self.bend = max(self.bend, math.degrees(fore.angle(y)))
        R = G['hand_L'] @ self.rest['hand_L'].inverted()
        o, x, up, n = SHIELD
        low = min((R @ (o + x * a + up * b)).z for a, b in ((0, -0.62), (0.32, 0.1), (-0.32, 0.1), (0.32, 0.43), (-0.32, 0.43)))
        tip = (G['weapon'] @ V((0, 1.13, 0))).z
        self.low = min(self.low, low)
        self.tip = min(self.tip, tip)
        return G

    def clip(self, name, frames, fn):
        self.bend, self.low, self.tip = 0, 9, 9
        super().clip(name, frames, fn)
        if self.bend > 78 or self.low < 0 or self.tip < 0:
            print(f'CẢNH BÁO {name}: cổ tay khiên gập {self.bend:.0f} độ, đáy khiên {self.low:.2f}, mũi kiếm {self.tip:.2f}')


def idle(t):
    s, c = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi)
    return {**DEFAULT, **STAND, 'hips': (0.008 * s, 0, 0.888 + 0.006 * c), 'spine': (3 + 1.6 * c, 8 + 1.2 * s, 0.8 * s), 'head': (4 - 1.2 * c, -4 + 7 * s, 0),
            'w': (0.4, 0.14, 0.96 + 0.012 * c), 'dir': (0.5, 0.75, -0.4 + 0.03 * s), 'lh': (-0.36, 0.3, 1.04 + 0.014 * c)}


def run(t):
    """Chạy nặng, khiên chắn trước, kiếm kéo sau. Pha chạm đất 30% chu kỳ, mỗi bước tì 0,9 m để khớp tốc độ trong game."""
    a = t * 2 * math.pi

    def foot(ph, side):
        x = ph % 1
        if x < 0.3:
            k = x / 0.3
            return (side * 0.1, 0.42 - 0.9 * k, 0.1 + 0.1 * max(0, k - 0.55) / 0.45), 10 * (1 - k * 2.5) if k < 0.4 else -48 * max(0, k - 0.55) / 0.45
        k = (x - 0.3) / 0.7
        e = k * k * (3 - 2 * k)
        return (side * 0.11, -0.48 + 0.9 * e, 0.2 - 0.1 * k + 0.3 * math.sin(k * math.pi) ** 1.1), -48 + 58 * e
    fr, frp = foot(t, 1)
    fl, flp = foot(t + 0.5, -1)
    s, c = math.sin(a), math.cos(a)
    bob = math.cos(2 * a - 0.6 * math.pi)  # thấp nhất giữa pha tì chân
    return {**DEFAULT, **STAND, 'hips': (0, 0, 0.845 - 0.03 * bob), 'hrot': (13, 10 * c + 6, 2.5 * s), 'spine': (9, -12 * c + 6, 0), 'head': (6, 0, 0),
            'fr': fr, 'fl': fl, 'frp': frp, 'flp': flp, 'fry': 4, 'fly': -4,
            'w': (0.42, -0.06 - 0.07 * c, 0.92 - 0.015 * bob), 'dir': (0.4, -0.85, 0.28 + 0.05 * s), 'edge': (0.2, 0.3, -0.9),
            'lh': (-0.33, 0.36 + 0.03 * c, 1.06 - 0.02 * bob), 'sf': (-0.6 - 0.06 * c, 0.9, 0.12), 'su': (0.05 * s, 0, 1)}


def keys(base, ks):
    tr = track(base, ks)
    return lambda t: sample(tr, t)


G0 = (0, 'lin', {})
BACK = (1, 'io', {**DEFAULT, **STAND})
# Nấp khiên lấy đà, gạt khiên sang trái rồi bổ chéo qua khe hở.
attack = keys(STAND, [
    G0,
    (0.24, 'out', {'hips': (0.03, -0.08, 0.84), 'hrot': (4, 34, 0), 'spine': (0, 24, 4), 'head': (6, -4, 0), 'w': (0.42, -0.02, 1.62), 'dir': (0.3, -0.72, 0.62), 'edge': (0.1, 0.6, 0.8), 'er': (1, -0.3, -0.3),
                   'lh': (-0.12, 0.4, 1.2), 'sf': (-0.05, 1, 0.05), 'fr': (0.2, -0.28, 0.1)}),
    (0.36, 'in', {'hips': (0, 0.06, 0.84), 'hrot': (8, 4, 0), 'spine': (12, 4, 0), 'w': (0.3, 0.36, 1.5), 'dir': (0.2, 0.55, 0.8), 'edge': (-0.2, 0.8, -0.5), 'lh': (-0.34, 0.32, 1.12), 'sf': (-0.6, 0.9, 0.05), 'fl': (-0.17, 0.36, 0.13), 'er': (1, -0.5, -0.5)}),
    (0.45, 'lin', {'hips': (-0.01, 0.17, 0.78), 'hrot': (12, -20, 0), 'spine': (18, -16, 0), 'w': (0.12, 0.56, 1.14), 'dir': (-0.1, 1, 0.02), 'edge': (-0.4, -0.05, -0.9), 'lh': (-0.46, 0.2, 1.08), 'sf': (-1, 0.55, 0.05), 'fl': (-0.17, 0.46, 0.1), 'fr': (0.18, -0.3, 0.13), 'frp': -25}),
    (0.6, 'out', {'hrot': (12, -34, 0), 'spine': (18, -26, 0), 'w': (-0.06, 0.46, 0.88), 'dir': (-0.75, 0.65, -0.3), 'edge': (-0.5, -0.4, -0.75), 'lh': (-0.5, 0.06, 1.12), 'sf': (-1, 0.15, 0.1)}),
    (0.72, 'io', {}),
    BACK,
])
# Kiếm chào trước mặt, rồi vươn thẳng lên trời, khiên mở ra, ngực đón sáng.
bless = keys(STAND, [
    G0,
    (0.24, 'out', {'hips': (0, 0, 0.83), 'hrot': (6, 4, 0), 'spine': (8, 0, 0), 'head': (18, 0, 0), 'w': (0.07, 0.36, 1.16), 'dir': (0, 0.06, 1), 'edge': (1, 0, 0), 'er': (1, -0.3, -0.5), 'lh': (-0.34, 0.26, 1.02), 'sf': (-0.5, 1, 0.0)}),
    (0.45, 'in', {'hips': (0, 0.03, 0.94), 'hrot': (-5, 0, 0), 'spine': (-14, 6, 0), 'head': (-26, 0, 0), 'w': (0.17, 0.12, 1.96), 'dir': (0, 0.02, 1), 'er': (1, 0.1, -0.3), 'lh': (-0.5, 0.16, 1.06), 'sf': (-0.85, 0.8, 0.12), 'fl': (-0.16, 0.16, 0.1), 'fr': (0.17, -0.16, 0.12), 'frp': -18}),
    (0.72, 'io', {'w': (0.17, 0.12, 1.98), 'spine': (-16, 6, 0)}),
    BACK,
])
_sw = track(STAND, [
    G0,
    (0.2, 'out', {'hips': (-0.02, -0.02, 0.78), 'hrot': (8, -26, 0), 'spine': (10, -30, 0), 'head': (6, -30, 0), 'lh': (-0.5, 0.12, 1.02), 'sf': (-0.9, 0.7, 0), 'w': (0.36, 0.2, 0.96), 'dir': (0.7, 0.6, 0.35), 'fr': (0.24, -0.14, 0.1), 'fl': (-0.24, 0.12, 0.1), 'fry': 20, 'fly': -20}),
    (0.45, 'in', {'hips': (0, 0.06, 0.76), 'hrot': (10, 14, 0), 'spine': (12, 20, -4), 'head': (6, 10, 0), 'lh': (-0.3, 0.58, 1.1), 'sf': (0.25, 1, 0.0), 'su': (-0.25, 0, 1), 'w': (0.5, -0.12, 1.06), 'dir': (0.9, -0.6, 0.12), 'edge': (0.5, 0.8, 0)}),
    (0.72, 'out', {'hrot': (8, 24, 0), 'lh': (-0.12, 0.56, 1.12), 'sf': (0.5, 1, 0)}),
    BACK,
])


def sweep(t):
    P = sample(_sw, t)
    k = max(0, min(1, (t - 0.18) / 0.6))
    P['turn'] = 360 * (k * k * (3 - 2 * k))
    P['lift'] = 0.1 * math.sin(k * math.pi)
    return P


# Trúng đòn: khiên giật vào người, lùi nửa bước.
hurt = keys(STAND, [G0, (0.25, 'out', {'hips': (0, -0.1, 0.83), 'hrot': (-6, 24, 0), 'spine': (4, 20, -5), 'head': (14, 4, 0), 'lh': (-0.16, 0.3, 1.22), 'sf': (-0.1, 1, 0.35), 'w': (0.42, 0.0, 0.94)}), BACK])
# Khuỵu gối chống kiếm, rồi đổ ngửa, khiên phủ lên ngực.
_fall = [
    G0,
    (0.16, 'out', {'hips': (0, -0.1, 0.84), 'hrot': (-10, 6, 0), 'spine': (-12, 0, 0), 'head': (-16, 0, 0), 'lh': (-0.38, 0.28, 1.2)}),
    (0.42, 'in', {'hips': (0, -0.16, 0.5), 'hrot': (4, 0, 0), 'spine': (20, 0, 0), 'head': (34, 0, 0), 'fl': (-0.17, 0.24, 0.1), 'fr': (0.17, 0.12, 0.1), 'fry': 14, 'fly': -14, 'lh': (-0.34, 0.2, 0.76), 'sf': (-0.4, 1, 0.3), 'w': (0.42, 0.1, 0.74), 'dir': (0.5, 0.6, -0.25), 'edge': (0, -0.3, -0.8)}),
    (0.54, 'io', {}),
    (0.8, 'in', {'hips': (0, -0.34, 0.2), 'hrot': (-84, 0, 0), 'spine': (-2, 0, 0), 'head': (-74, 16, 0), 'fl': (-0.2, 0.38, 0.1), 'fr': (0.2, 0.44, 0.1), 'flp': 40, 'frp': 60, 'kl': (-0.5, 0.2, 1), 'kr': (0.4, 0.2, 1),
                 'lh': (-0.12, -0.6, 0.46), 'sf': (-0.12, 0.1, 1), 'su': (0.1, -1, 0), 'el': (-1, 0, 0.1), 'w': (0.58, -0.62, 0.1), 'dir': (0.75, 0.7, 0.0), 'edge': (0.7, -0.75, 0), 'er': (1, 0, 0.1)}),
    (0.86, 'out', {'hips': (0, -0.34, 0.215)}),
    (0.92, 'in', {'hips': (0, -0.34, 0.2)}),
    (1, 'io', {}),
]
dead = keys(STAND, _fall)
_rise = [(1 - t, 'io', p) for (t, _, p) in reversed(track(STAND, _fall))]
revive = lambda t: sample(_rise, t)

CLIPS = {'idle': (75, idle), 'run': (24, run), 'attack': (30, attack), 'bless': (36, bless), 'sweep': (36, sweep), 'hurt': (12, hurt), 'dead': (45, dead), 'revive': (36, revive)}


def make_clips(arm):
    s = ShieldSolver(arm)
    for name, (frames, fn) in CLIPS.items():
        s.clip(name, frames, fn)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
