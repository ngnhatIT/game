"""Động tác của NguyệtDạ: đứng thẳng, lướt êm, tay phải cầm trượng, tay trái xòe dẫn phép. Chạm đòn ở t = 0.45."""
import math
from mathutils import Matrix, Quaternion, Vector
from skeleton import C, DEFAULT, Solver, sample, track

# lbend: gập cổ tay trái (độ), dương là ngửa bàn tay ra sau.
STAND = {'w': (0.38, 0.17, 1.1), 'dir': (-0.07, 0.05, 1), 'edge': (1, 0.2, 0), 'lh': (-0.2, 0.3, 1.13), 'lpalm': (1, 0.2, 0), 'lbend': 15,
         'hips': (0.02, 0, 0.94), 'hrot': (-2, -12, 2), 'spine': (0, -4, -2), 'head': (2, 0, 0), 'el': (-0.8, -0.5, -0.9),
         'fr': (0.1, -0.05, 0.1), 'fl': (-0.09, 0.09, 0.1), 'fry': 18, 'fly': -8}
BASE = {**DEFAULT, **STAND}


def idle(t):
    s, c = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi)
    return {**BASE, 'hips': (0.02 + 0.008 * s, 0, 0.937 + 0.005 * c), 'spine': (-1 + 1.4 * c, -4 + 1.2 * s, -2), 'head': (2 - c, 5 * s, 0),
            'w': (0.38, 0.17, 1.1 + 0.008 * c), 'lh': (-0.2 + 0.012 * s, 0.31, 1.14 + 0.022 * c), 'lbend': 15 + 6 * s}


def run(t):
    a = t * 2 * math.pi

    def foot(ph, side):
        x = ph % 1
        if x < 0.3:  # chạm đất: lùi đều đúng bằng quãng thân tiến nên không trượt
            k = x / 0.3
            return (side * 0.07, 0.36 - 0.8 * k, 0.1 + 0.07 * max(0, k - 0.55) / 0.45), 8 - 38 * max(0, k - 0.45) / 0.55
        k = (x - 0.3) / 0.7
        e = k * k * (3 - 2 * k)
        return (side * 0.08, -0.44 + 0.8 * e, 0.17 + 0.2 * math.sin(k * math.pi) - 0.07 * k), -30 + 38 * e
    fr, frp = foot(t, 1)
    fl, flp = foot(t + 0.5, -1)
    s, c = math.sin(a), math.cos(a)
    return {**BASE, 'hips': (0, 0, 0.86 + 0.015 * math.cos(2 * a + 1.2)), 'hrot': (9, 7 * c, 0), 'spine': (5, -10 * c - 4, 0), 'head': (3, 0, 0),
            'fr': fr, 'fl': fl, 'frp': frp, 'flp': flp, 'fry': 0, 'fly': 0,
            'w': (0.36, 0.2 + 0.03 * c, 1.1 + 0.012 * math.cos(2 * a)), 'dir': (0.3, 0.34 + 0.03 * c, 0.9), 'edge': (1, 0, -0.3),
            'lh': (-0.44, -0.16 - 0.05 * c, 0.98 + 0.02 * s), 'lpalm': (0, -1, 0.2), 'lbend': 25}


def keys(ks, base=STAND):
    tr = track(base, ks)
    return lambda t: sample(tr, t)


G0 = (0, 'lin', {})
REST = {k: BASE[k] for k in BASE}
# Rút trượng về hông rồi phóng thẳng tới trước như mũi thương.
attack = keys([
    G0,
    (0.26, 'out', {'hips': (0.03, -0.07, 0.87), 'hrot': (-2, 34, 0), 'spine': (-4, 26, 4), 'w': (0.4, -0.02, 1.2), 'dir': (0.12, 0.62, 0.75), 'edge': (1, 0, 0), 'lh': (-0.12, 0.52, 1.38), 'lpalm': (1, 0, 0), 'lbend': 55,
                   'fr': (0.17, -0.22, 0.1), 'fl': (-0.1, 0.18, 0.1), 'fry': 45}),
    (0.45, 'in', {'hips': (0, 0.15, 0.8), 'hrot': (8, -22, 0), 'spine': (8, -20, 0), 'w': (0.14, 0.62, 1.32), 'dir': (0, 1, 0.1), 'lh': (-0.46, -0.16, 1.2), 'lbend': 20, 'el': (-1, -0.4, -0.4),
                  'fr': (0.17, -0.34, 0.12), 'frp': -22, 'fl': (-0.1, 0.4, 0.1)}),
    (0.62, 'out', {'w': (0.14, 0.58, 1.36), 'dir': (0, 1, 0.16), 'spine': (5, -18, 0)}),
    (1, 'io', REST),
])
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


hurt = keys([G0, (0.25, 'out', {'hips': (-0.01, -0.08, 0.89), 'hrot': (-6, 14, 0), 'spine': (12, 16, -6), 'head': (16, 12, 0), 'lh': (-0.06, 0.26, 1.32), 'lbend': 0, 'w': (0.36, 0.14, 1.06), 'dir': (0.26, -0.1, 1)}), (1, 'io', REST)])
# Khuỵu gối, níu trượng tụt dần rồi đổ nghiêng sang trái.
_fall = [
    G0,
    (0.16, 'out', {'hips': (0, -0.05, 0.88), 'hrot': (-6, 0, 0), 'spine': (-10, 0, 0), 'head': (-12, 0, 0), 'lh': (-0.1, 0.2, 1.3), 'lbend': 0}),
    (0.46, 'in', {'hips': (0, -0.05, 0.47), 'hrot': (4, 0, 0), 'spine': (20, 0, 0), 'head': (34, 0, 0), 'fr': (0.12, -0.38, 0.18), 'fl': (-0.12, -0.4, 0.18), 'frp': -70, 'flp': -70, 'w': (0.3, 0.34, 1.11), 'dir': (0.06, 0.1, 1), 'lh': (-0.2, 0.3, 0.6)}),
    (0.6, 'io', {'head': (40, 0, 0), 'w': (0.32, 0.36, 1.05), 'dir': (0.3, 0.2, 1)}),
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
    'idle': (90, idle, 1), 'run': (20, run, 1), 'attack': (28, attack, 3), 'cast': (28, cast, 3), 'spin': (40, spin, 3),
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
