"""Động tác của Xác Sống: gù thấp, lao bốn chi. Clip hành động: chạm đòn ở t = 0.45."""
import math
from mathutils import Matrix, Quaternion
from skeleton import C, DEFAULT, SEGS, V, Solver, _rot, sample, track

SCALE, STRIDE = 1.15, 1.8  # phải trùng với src/entities/defs/ghoul.js
PALM = {'R': C((-0.78, 0, -0.62)), 'L': C((0.78, 0, -0.62))}  # hướng lòng bàn tay ở tư thế nghỉ


class ClawSolver(Solver):
    """Hai tay không cầm gì: w/lh là lòng bàn tay phải/trái, rd/ld hướng ngón, rp/lp hướng lòng bàn tay, jaw độ há hàm."""

    def solve(self, P):
        G = super().solve(P)
        turn = Matrix.Rotation(-math.radians(P['turn']), 3, 'Z')
        for s, at in (('R', 'w'), ('L', 'lh')):
            k = s.lower()
            y = (turn @ C(P[k + 'd'])).normalized()
            aim = turn @ C(P[at]) + V((0, 0, P['lift']))
            wrist = self.limb(G, f'arm_{s}', f'fore_{s}', aim - y * 0.06, turn @ C(P['e' + k]))
            y0 = (SEGS[f'hand_{s}'][1] - SEGS[f'hand_{s}'][0]).normalized()

            def frame(y, n):
                n = (n - y * n.dot(y)).normalized()
                return Matrix((y.cross(n), y, n)).transposed()
            hand = frame(y, turn @ C(P[k + 'p'])) @ frame(y0, PALM[s]).inverted() @ self.rest[f'hand_{s}'].to_3x3()
            # Cẳng tay gánh nửa độ vặn để cổ tay không thắt lại.
            fore = G[f'fore_{s}'].to_3x3()
            q = (hand @ self.attach(G, f'hand_{s}').to_3x3().inverted()).to_quaternion()
            a = fore.col[1].normalized()
            d = V((q.x, q.y, q.z)).dot(a)
            twist = Quaternion((q.w, *(a * d))).normalized()
            if twist.w < 0:
                twist.negate()
            self.place(G, f'fore_{s}', Quaternion().slerp(twist, 0.5).to_matrix() @ fore)
            self.place(G, f'hand_{s}', hand, wrist)
        G['weapon'] = self.attach(G, 'weapon')
        self.place(G, 'jaw', G['head'].to_3x3() @ _rot(P['jaw'], 0, 0) @ self.rest['head'].to_3x3().inverted() @ self.rest['jaw'].to_3x3())
        return G


STAND = {**DEFAULT, 'hips': (0, -0.05, 0.83), 'hrot': (14, -8, 0), 'spine': (16, -6, 3), 'head': (4, 0, 8), 'jaw': 0,
         'w': (0.36, 0.34, 0.62), 'rd': (-0.1, 0.45, -1), 'rp': (-0.9, -0.2, -0.2), 'er': (0.7, -1, 0.1),
         'lh': (-0.37, 0.2, 0.7), 'ld': (0.05, 0.3, -1), 'lp': (0.9, -0.2, -0.2), 'el': (-0.7, -1, 0.1),
         'fr': (0.17, -0.14, 0.1), 'fl': (-0.16, 0.14, 0.1), 'fry': 22, 'fly': -18, 'kr': (0.5, 1, 0), 'kl': (-0.5, 1, 0)}


def idle(t):
    s, c, s2 = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi), math.sin(t * 4 * math.pi)
    jerk = math.exp(-((t - 0.62) / 0.035) ** 2) - 0.6 * math.exp(-((t - 0.7) / 0.04) ** 2)  # giật cổ
    return {**STAND, 'hips': (0.025 * s, -0.05, 0.83 + 0.012 * c), 'spine': (17 + 3 * c, -6 + 3 * s, 3 + 2 * s), 'head': (5 - 2 * c, 7 * s - 14 * jerk, 8 + 16 * jerk), 'jaw': 5 + 4 * s2,
            'w': (0.36 + 0.02 * s, 0.34 + 0.015 * c, 0.62 + 0.02 * c), 'lh': (-0.37 + 0.025 * s, 0.2 + 0.02 * s2, 0.7 + 0.02 * s)}


def run(t):
    # Quãng chân quét khi chạm đất suy từ tốc độ game (speed 5 ứng với STRIDE vòng/giây) nên bàn chân không trượt.
    def limb(x, duty, front, up, z0):
        sweep = 5 * duty / (STRIDE * SCALE)
        x %= 1
        if x < duty:
            return front - sweep * x / duty, z0, 0.0, x / duty
        k = (x - duty) / (1 - duty)
        e = k * k * (3 - 2 * k)
        return front - sweep * (1 - e), z0 + up * math.sin(k * math.pi), math.sin(k * math.pi), 1 + k

    def foot(x):
        f, z, air, k = limb(x, 0.3, 0.44, 0.3, 0.1)
        heel = max(0, (k - 0.55) / 0.45) if k < 1 else max(0, 1 - (k - 1) * 1.4)
        return f, z + 0.125 * heel, -42 * heel
    fr, zr, pr = foot(t)
    fl, zl, pl = foot(t + 0.8)
    # Tay trái chống đất đẩy người, tay phải vươn vuốt chực vồ.
    hl, hz, air, _ = limb(t - 0.56, 0.17, 0.74, 0.34, 0.1)
    low = 0.5 - 0.5 * math.cos((t - 0.145) * 2 * math.pi)  # 1 lúc chống tay
    c, s = math.cos((t - 0.645) * 2 * math.pi), math.sin((t - 0.645) * 2 * math.pi)
    return {**STAND, 'hips': (0, -0.02, 0.73 - 0.04 * low + 0.03 * math.sin(4 * math.pi * t)), 'hrot': (38 + 12 * low, -6 * c, 4 * s), 'spine': (12 + 12 * low, -12 * c, -5 * c), 'head': (8 + 6 * low, 0, 5 * s), 'jaw': 10 + 10 * low,
            'fr': (0.13, fr, zr), 'fl': (-0.13, fl, zl), 'frp': pr, 'flp': pl, 'fry': 6, 'fly': -6, 'kr': (0.35, 1, 0.2), 'kl': (-0.35, 1, 0.2),
            'lh': (-0.27, hl, hz), 'ld': (0.1, 1, -0.25 - 0.9 * air), 'lp': (0.15, -0.25 * air, -1), 'el': (-1, -0.3, 0.3),
            'w': (0.33, 0.5 + 0.4 * c, 0.72 + 0.16 * c), 'rd': (-0.15, 1, -0.5 + 0.55 * c), 'rp': (-0.35, -0.1, -1), 'er': (1, -0.3, 0.3)}


def keys(ks):
    tr = track(STAND, ks)
    return lambda t: sample(tr, t)


G0 = (0, 'lin', {})
# Rướn người giơ hai vuốt rồi chồm tới cào chéo xuống.
attack = keys([
    G0,
    (0.27, 'out', {'hips': (0, -0.14, 0.76), 'hrot': (-4, 16, 0), 'spine': (-20, 12, 0), 'head': (-8, 0, 0), 'jaw': 26, 'w': (0.5, 0.0, 1.6), 'rd': (0.1, 0.25, 1), 'rp': (-0.2, 1, -0.2), 'er': (1, -0.4, 0.1),
                   'lh': (-0.52, 0.12, 1.42), 'ld': (-0.15, 0.3, 1), 'lp': (0.2, 1, -0.2), 'el': (-1, -0.4, 0.1), 'fr': (0.18, -0.24, 0.1), 'fl': (-0.16, 0.16, 0.1)}),
    (0.38, 'in', {'hips': (0, 0.08, 0.78), 'hrot': (14, 6, 0), 'spine': (6, 2, 0), 'head': (-4, 0, 0), 'w': (0.4, 0.66, 1.52), 'rd': (-0.1, 0.8, 0.55), 'rp': (-0.2, 0.5, -0.8), 'lh': (-0.42, 0.62, 1.4), 'ld': (0.1, 0.85, 0.5), 'lp': (0.2, 0.5, -0.8), 'fl': (-0.16, 0.4, 0.16)}),
    (0.45, 'lin', {'hips': (0, 0.2, 0.7), 'hrot': (28, -8, 0), 'spine': (20, -10, 0), 'head': (2, 0, 0), 'jaw': 30, 'w': (0.12, 1.04, 0.98), 'rd': (-0.35, 0.9, -0.35), 'rp': (-0.45, -0.3, -0.85), 'lh': (-0.18, 0.96, 1.08), 'ld': (0.35, 0.9, -0.2), 'lp': (0.45, -0.2, -0.85),
                   'fl': (-0.16, 0.5, 0.1), 'fr': (0.18, -0.3, 0.215), 'frp': -38}),
    (0.6, 'out', {'hips': (0, 0.22, 0.62), 'hrot': (36, -18, 0), 'spine': (26, -16, 0), 'head': (12, 0, 0), 'jaw': 14, 'w': (-0.2, 0.72, 0.36), 'rd': (-0.7, 0.2, -0.7), 'rp': (-0.5, -0.8, 0.1), 'er': (1, 0.1, 0.4), 'lh': (0.16, 0.82, 0.52), 'ld': (0.7, 0.3, -0.6), 'lp': (0.5, -0.8, 0.1), 'el': (-1, 0.1, 0.4)}),
    (0.72, 'io', {}),
    (1, 'io', STAND),
])
hurt = keys([G0, (0.25, 'out', {'hips': (0.02, -0.14, 0.8), 'hrot': (-8, 16, 0), 'spine': (-14, 20, 8), 'head': (-16, 24, 20), 'jaw': 24, 'w': (0.52, 0.12, 0.98), 'rd': (0.3, 0.7, -0.4), 'lh': (-0.42, 0.3, 1.1), 'ld': (-0.1, 0.7, 0.3)}), (1, 'io', STAND)])
# Giật ngửa rồi đổ vật xuống lưng, tay chân văng ra; nằm yên từ nửa clip.
dead = keys([
    G0,
    (0.1, 'out', {'hips': (0, -0.16, 0.74), 'hrot': (-22, 10, 0), 'spine': (-26, 10, 0), 'head': (-48, 10, 10), 'jaw': 32, 'w': (0.62, 0.1, 1.3), 'rd': (0.6, 0.5, 0.5), 'lh': (-0.62, 0.16, 1.2), 'ld': (-0.6, 0.5, 0.5)}),
    (0.32, 'in', {'hips': (0, -0.36, 0.15), 'hrot': (-80, 14, 0), 'spine': (-20, 6, 0), 'head': (-86, 38, 0), 'jaw': 38, 'w': (0.72, -0.72, 0.06), 'rd': (0.9, -0.35, 0.02), 'rp': (0.1, 0.1, 1), 'er': (0.5, 1, 0.3),
                  'lh': (-0.62, -1.28, 0.06), 'ld': (-0.5, -0.9, 0.02), 'lp': (0, 0, 1), 'el': (-1, 0.2, 0.3), 'fr': (0.36, 0.1, 0.1), 'frp': 0, 'fry': 55, 'kr': (1, 0.5, 0.9), 'fl': (-0.26, 0.4, 0.09), 'flp': 62, 'fly': -40, 'kl': (-0.8, 0, 1)}),
    (0.38, 'out', {'hips': (0, -0.36, 0.19)}),
    (0.45, 'in', {'hips': (0, -0.36, 0.165), 'head': (-90, 52, 0)}),
    (1, 'io', {}),
])
_g = {'rp': (0, 0, -1), 'lp': (0, 0, -1), 'rd': (-0.1, 1, -0.2), 'ld': (0.1, 1, -0.2)}
# Một vuốt chọc lên khỏi đất, tay kia bấu theo, rồi kéo xác lên. Cao thật của tay = lift + z.
spawn = keys([
    (0, 'lin', {'lift': -1.72, 'w': (0.24, 0.42, 1.5), 'rd': (0, 0.2, 1), 'rp': (0, 1, 0), 'lh': (-0.26, 0.4, 1.4), 'ld': (0, 0.2, 1), 'lp': (0, 1, 0), 'head': (-20, 0, 0), 'er': (1, -0.2, -0.6), 'el': (-1, -0.2, -0.6)}),
    (0.14, 'out', {'lift': -1.45, 'w': (0.24, 0.42, 1.85)}),
    (0.27, 'io', {'lift': -1.2, 'w': (0.27, 0.56, 1.25), 'rd': _g['rd'], 'rp': _g['rp'], 'lh': (-0.26, 0.42, 1.55)}),
    (0.45, 'io', {'lift': -0.78, 'hrot': (22, 0, 0), 'spine': (20, 10, 0), 'head': (-14, 0, 0), 'jaw': 28, 'w': (0.27, 0.56, 0.88), 'lh': (-0.29, 0.62, 0.88), 'ld': _g['ld'], 'lp': _g['lp']}),
    (0.68, 'io', {'lift': -0.28, 'hips': (0, -0.05, 0.7), 'hrot': (38, 0, 0), 'spine': (24, -8, 0), 'w': (0.27, 0.56, 0.38), 'lh': (-0.29, 0.62, 0.38), 'er': (1, -0.3, 0.2), 'el': (-1, -0.3, 0.2)}),
    (0.8, 'io', {'lift': 0.0, 'hips': (0, -0.05, 0.58), 'hrot': (46, 0, 0), 'spine': (24, 0, 0), 'head': (4, 0, 0), 'w': (0.27, 0.56, 0.1), 'lh': (-0.29, 0.62, 0.1), 'jaw': 10}),
    (1, 'io', STAND),
])

CLIPS = {'idle': (72, idle), 'run': (20, run), 'attack': (30, attack), 'hurt': (12, hurt), 'dead': (33, dead), 'spawn': (32, spawn)}


def make_clips(arm):
    s = ClawSolver(arm)
    for name, (frames, fn) in CLIPS.items():
        s.clip(name, frames, fn)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
