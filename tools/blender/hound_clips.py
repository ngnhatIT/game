"""Động tác của Chó Săn Xương. `hr`, `hl` là cổ chân trước phải, trái; `fr`, `fl` là khuỷu chân sau. Vồ chạm ở t = 0.45."""
import math
from mathutils import Matrix
from skeleton import C, DEFAULT, V, Solver, _rot, sample, track

SCALE, STRIDE, DUTY = 1.25, 1.75, 0.24  # SCALE, STRIDE phải trùng src/entities/defs/hound.js
STAND = {**DEFAULT, 'hips': (0, -0.42, 0.7), 'hrot': (4, 0, 0), 'spine': (0, 0, 0), 'head': (12, 0, 0), 'jaw': 4, 'tail': (0, 0),
         'fr': (0.16, -0.55, 0.25), 'fl': (-0.16, -0.46, 0.25), 'fry': 4, 'fly': -4, 'kr': (0.15, 1, 0), 'kl': (-0.15, 1, 0),
         'hr': (0.17, 0.28, 0.19), 'hl': (-0.17, 0.2, 0.19), 'hrp': 0, 'hlp': 0}


class DogSolver(Solver):
    def solve(self, P):
        G = super().solve(P)
        turn = Matrix.Rotation(-math.radians(P['turn']), 3, 'Z')
        for s in 'RL':
            k = s.lower()
            G[f'clav_{s}'] = self.attach(G, f'clav_{s}')
            self.limb(G, f'arm_{s}', f'fore_{s}', turn @ C(P[f'h{k}']) + V((0, 0, P['lift'])), turn @ C((0, -1, 0.1)))
            self.place(G, f'hand_{s}', turn @ _rot(-P[f'h{k}p'], 0, 0) @ self.rest[f'hand_{s}'].to_3x3())
        G['weapon'] = self.attach(G, 'weapon')
        r3 = lambda n: self.rest[n].to_3x3()
        self.place(G, 'jaw', G['head'].to_3x3() @ r3('head').inverted() @ _rot(P['jaw'], 0, 0) @ r3('jaw'))
        lift, side = P['tail']
        m = G['hips'].to_3x3() @ r3('hips').inverted()
        for i in range(3):
            m = m @ _rot(lift, side, 0)
            self.place(G, f'tail{i}', m @ r3(f'tail{i}'))
        return G


def idle(t):
    s, c, s2 = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi), math.sin(t * 4 * math.pi)
    sniff = math.exp(-((t - 0.55) / 0.12) ** 2)
    return {**STAND, 'hips': (0.012 * s, -0.42, 0.695 + 0.008 * c), 'spine': (2 * c, 3 * s, 0), 'head': (14 + 16 * sniff, 14 * s, 6 * s), 'jaw': 6 + 5 * s2, 'tail': (6 * c, 14 * s2)}


def run(t):
    """Phi nước đại: hai chân sau đạp, thân duỗi, hai chân trước đón, thân co."""
    sweep = 5 * DUTY / (STRIDE * SCALE)

    def foot(x, z0, front, up):
        x %= 1
        if x < DUTY:
            k = x / DUTY
            return front - sweep * k, z0 + 0.06 * max(0, k - 0.6), -50 * max(0, k - 0.45)
        k = (x - DUTY) / (1 - DUTY)
        e = k * k * (3 - 2 * k)
        a = math.sin(k * math.pi)
        return front - sweep * (1 - e) - 0.1 * a, z0 + up * a, -28 * (1 - k) - 50 * a * (1 - k)
    a = 2 * math.pi * t
    fr, zr, pr = foot(t, 0.25, -0.08, 0.2)
    fl, zl, pl = foot(t - 0.09, 0.25, -0.08, 0.2)
    hr, yr, qr = foot(t - 0.45, 0.19, 0.62, 0.24)
    hl, yl, ql = foot(t - 0.56, 0.19, 0.62, 0.24)
    pitch, curl = math.sin(a - 1.0), math.cos(a - 0.5)
    return {**STAND, 'hips': (0, -0.42 + 0.03 * curl, 0.68 + 0.05 * math.sin(2 * a - 0.8)), 'hrot': (4 - 13 * pitch, 0, 0), 'spine': (9 * curl, 0, 0), 'head': (6 - 6 * pitch, 0, 0), 'jaw': 16 + 6 * pitch, 'tail': (-16 + 18 * pitch, 6 * math.sin(a)),
            'fr': (0.12, fr, zr), 'fl': (-0.12, fl, zl), 'frp': pr, 'flp': pl, 'hr': (0.13, hr, yr), 'hl': (-0.13, hl, yl), 'hrp': qr, 'hlp': ql}


def keys(*ks, first=()):
    tr = track(STAND, [(0, 'lin', dict(first)), *ks])
    return lambda t: sample(tr, t)


# Thu mình sát đất, bung người bay tới há hàm, đáp xuống ngoạm và lắc đầu.
attack = keys(
    (0.18, 'out', {'hips': (0, -0.5, 0.52), 'hrot': (9, 0, 0), 'spine': (6, 0, 0), 'head': (-6, 0, 0), 'jaw': 20, 'tail': (-24, 0), 'hr': (0.2, 0.32, 0.19), 'hl': (-0.2, 0.26, 0.19)}),
    (0.24, 'in', {'hips': (0, -0.36, 0.68), 'hrot': (-16, 0, 0), 'spine': (-8, 0, 0), 'head': (-12, 0, 0), 'jaw': 38, 'hr': (0.13, 0.66, 0.6), 'hl': (-0.13, 0.62, 0.56), 'hrp': 20, 'hlp': 20}),
    (0.36, 'out', {'hrot': (0, 0, 0), 'spine': (-10, 0, 0), 'head': (-4, 0, 0), 'jaw': 46, 'hr': (0.12, 0.74, 0.52), 'hl': (-0.12, 0.7, 0.48), 'fr': (0.14, -0.98, 0.42), 'fl': (-0.14, -0.94, 0.4), 'frp': -70, 'flp': -70, 'tail': (12, 0)}),
    (0.45, 'in', {'hips': (0, -0.38, 0.62), 'hrot': (14, 0, 0), 'spine': (12, 0, 0), 'head': (24, 0, 0), 'jaw': 0, 'hr': (0.17, 0.42, 0.19), 'hl': (-0.17, 0.36, 0.19), 'hrp': 0, 'hlp': 0, 'fr': (0.17, -0.5, 0.27), 'fl': (-0.17, -0.42, 0.27), 'frp': 0, 'flp': 0}),
    (0.56, 'io', {'head': (20, 30, 22), 'spine': (8, 12, 0), 'tail': (0, 20)}),
    (0.68, 'io', {'head': (20, -30, -22), 'spine': (8, -12, 0), 'tail': (0, -20)}),
    (1, 'io', STAND))
hurt = keys((0.25, 'out', {'hips': (0.03, -0.46, 0.62), 'hrot': (-4, 10, 8), 'spine': (-8, 14, 6), 'head': (-22, 26, 24), 'jaw': 30, 'tail': (-26, 14)}), (1, 'io', STAND))
# Đổ nghiêng sang phải, chân duỗi cứng rồi co lại.
dead = keys(
    (0.14, 'out', {'hips': (0, -0.44, 0.66), 'hrot': (-10, 0, 14), 'spine': (-12, 8, 10), 'head': (-30, 10, 20), 'jaw': 36, 'hl': (-0.2, 0.42, 0.4)}),
    (0.42, 'in', {'hips': (0.12, -0.42, 0.15), 'hrot': (0, 8, 84), 'spine': (6, 6, 4), 'head': (16, 10, 92), 'jaw': 28, 'tail': (6, 10),
                  'fr': (-0.42, -0.62, 0.09), 'fl': (-0.4, -0.3, 0.3), 'kr': (-0.6, 1, 0.1), 'kl': (-0.6, 1, 0.3), 'frp': 0, 'fry': -80, 'flp': 0, 'fly': -80, 'hr': (-0.4, 0.42, 0.08), 'hl': (-0.42, 0.24, 0.28), 'hrp': 60, 'hlp': 60}),
    (0.5, 'out', {'hips': (0.12, -0.42, 0.18), 'fl': (-0.44, -0.4, 0.22)}),
    (0.6, 'in', {'hips': (0.12, -0.42, 0.14), 'fl': (-0.42, -0.42, 0.18), 'hl': (-0.44, 0.3, 0.18), 'head': (20, 14, 96)}),
    (1, 'io', {}))
# Hai chân trước bới đất trồi lên, rũ mình.
BURIED = {'lift': -1.25, 'hrot': (-34, 0, 0), 'spine': (-10, 0, 0), 'head': (-24, 0, 0), 'hr': (0.17, 0.4, 1.0), 'hl': (-0.17, 0.36, 0.9), 'hrp': 30, 'hlp': 30, 'fr': (0.16, -0.5, 0.2), 'fl': (-0.16, -0.5, 0.2)}
spawn = keys(
    (0.35, 'out', {'lift': -0.72, 'jaw': 34, 'hr': (0.17, 0.46, 0.98), 'hl': (-0.17, 0.42, 0.95), 'hrp': 0, 'hlp': 0}),
    (0.66, 'io', {'lift': -0.18, 'hrot': (-16, 0, 0), 'hr': (0.17, 0.42, 0.4), 'hl': (-0.17, 0.36, 0.4)}),
    (0.78, 'io', {**STAND, 'spine': (0, 0, 16), 'head': (8, 0, 26)}),
    (0.88, 'io', {'spine': (0, 0, -16), 'head': (8, 0, -26)}),
    (1, 'io', STAND), first=BURIED)

CLIPS = {'idle': (60, idle), 'run': (18, run), 'attack': (30, attack), 'hurt': (10, hurt), 'dead': (28, dead), 'spawn': (30, spawn)}


def make_clips(arm):
    s = DogSolver(arm)
    for name, (frames, fn) in CLIPS.items():
        s.clip(name, frames, fn)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
