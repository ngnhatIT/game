"""Động tác của Người Lái Đò: chậm, thẳng, không thừa một cử chỉ. Lướt trên mặt nước nên không có bước chân. Clip hành động chạm đòn ở t = 0,45.

dir: hướng sào; hold: tay trái bám sào (1) hay để tự do theo lh (0), grip: chỗ bám dọc sào; hang: hướng đèn rủ;
flare/fold: vạt áo xòe ở hông và gập lại ở gối (độ); drag: vạt bạt ra sau.
"""
import math
from mathutils import Matrix
from skeleton import C, DEFAULT, V
from giant import BruteSolver, keys

HEMS = [0, 45, 90, 135, 180, 225, 270, 315]  # 0 = trước mặt, dương về bên phải
TAU = 2 * math.pi
STAND = {**DEFAULT, 'hips': (0, 0, 1.2), 'hrot': (0, 0, 0), 'spine': (6, 0, 0), 'head': (14, 0, 0),
         'w': (0.42, 0.3, 1.36), 'dir': (0.04, 0.02, 1), 'edge': (0, 1, 0), 'er': (1, -0.5, -0.4),
         'lh': (-0.3, 0.26, 1.24), 'el': (-1, -0.4, -0.4), 'hold': 0.0, 'grip': -0.4, 'cr': 0, 'cl': 20,
         'hang': (0, 0, -1), 'flare': 0.0, 'fold': 0.0, 'drag': 0.0}


class FerrySolver(BruteSolver):
    """Tay phải nắm sào; tay trái bám sào khi hold = 1. Ống tay và đèn giấy luôn rủ xuống đất."""

    def solve(self, P):
        d0 = V(P['dir']).normalized()
        on = tuple(a + b * P['grip'] for a, b in zip(P['w'], d0))
        feet = {k: tuple(a + b for a, b in zip(P['hips'], o)) for k, o in (('fr', (0.09, 0, -1.02)), ('fl', (-0.09, 0, -1.02)))}
        G = super().solve({**P, **feet, 'lh': tuple(a + (b - a) * P['hold'] for a, b in zip(P['lh'], on))})
        turn = Matrix.Rotation(-math.radians(P['turn']), 3, 'Z')
        d, e = (turn @ C(P['dir'])).normalized(), turn @ C(P['edge'])
        e = (e - d * e.dot(d)).normalized()
        R = Matrix((d.cross(e), d, e)).transposed() @ self.rest['weapon'].to_3x3().inverted()
        self.place(G, 'hand_R', R @ self.rest['hand_R'].to_3x3())
        G['weapon'] = self.attach(G, 'weapon')
        if P['hold'] > 0:
            q = G['hand_L'].to_quaternion().slerp((R @ self.rest['hand_L'].to_3x3()).to_quaternion(), P['hold'])
            self.place(G, 'hand_L', q.to_matrix())
        q = V((0, 0, -1)).rotation_difference((turn @ C(P['hang'])).normalized()).to_matrix()
        self.place(G, 'lamp', q @ self.rest['lamp'].to_3x3(), self.attach(G, 'lamp').translation)
        for s in 'RL':  # ống tay: xoay ngang theo thân, chiều dọc giữ nguyên
            self.place(G, f'slv_{s}', turn @ self.rest[f'slv_{s}'].to_3x3(), self.attach(G, f'slv_{s}').translation)
        return G


def extra(P):
    t, out = P['t'], {}
    for i, a in enumerate(HEMS):
        r = math.radians(a)
        up, dn = P['flare'] + 2.5 * math.sin(TAU * t + i * 1.7), -P['fold'] + 3.5 * math.sin(TAU * t + i * 1.7 - 1)
        back = 1.2 if abs(a - 180) < 60 else 1
        out[f'hem{i}'] = (P['drag'] * back - up * math.cos(r), 0, -up * math.sin(r))
        out[f'low{i}'] = (P['drag'] * 0.6 * back - dn * math.cos(r), 0, -dn * math.sin(r))
    return out


def idle(t):
    s, c = math.sin(t * TAU), math.cos(t * TAU)
    return {**STAND, 'hips': (0.012 * s, 0, 1.2 + 0.014 * c), 'spine': (6 + 1.4 * c, 0, 1.4 * s), 'head': (14 + 2 * c, 5 * s, 2 * s), 'lh': (-0.3, 0.26, 1.24 + 0.012 * c), 'cl': 20 + 8 * s,
            'dir': (0.04 + 0.012 * s, 0.02, 1), 'hang': (0.1 * math.sin(t * TAU - 0.8), 0.06 * c, -1)}


def run(t):
    s, c = math.sin(t * TAU), math.cos(t * TAU)
    # Một nhịp chống sào: cắm trước mặt, đẩy ra sau, nhấc lên.
    return {**STAND, 'hips': (0.012 * s, 0.03, 1.17 + 0.016 * c), 'hrot': (5, 5 * c, 0), 'spine': (9 + 3 * s, 0, 0), 'head': (12, 0, 0), 'w': (0.36, 0.38 - 0.13 * s, 1.5 + 0.07 * c), 'dir': (-0.02, 0.2 + 0.26 * s, 1),
            'hold': 1.0, 'grip': -0.42, 'hang': (0.05 * c, -0.3 + 0.12 * s, -1), 'drag': 15 + 3 * c}


K = lambda ks: keys(STAND, ks)
# Đếm: nhấc sào gõ xuống một tiếng, tay trái đưa ra chỉ từng chỗ.
count = K([
    (0.26, 'out', {'hips': (0, -0.02, 1.24), 'spine': (0, 0, 0), 'head': (4, 0, 0), 'w': (0.42, 0.3, 1.62), 'lh': (-0.3, 0.44, 1.56), 'cl': -20, 'hang': (0, 0.1, -1)}),
    (0.37, 'io', {'w': (0.42, 0.3, 1.66)}),
    (0.45, 'in', {'hips': (0, 0.02, 1.15), 'spine': (12, 0, 0), 'head': (18, 0, 0), 'w': (0.42, 0.34, 1.3), 'lh': (-0.34, 0.56, 1.42), 'cl': 0, 'hang': (0, -0.2, -1), 'flare': 8}),
    (0.75, 'io', {'lh': (-0.06, 0.62, 1.46), 'head': (14, 10, 0), 'hang': (0, 0.1, -1), 'flare': 2}),
    (1, 'io', STAND)])
# Dâng nước: hạ sào ngang người rồi hất lên sang một bên.
wave = K([
    (0.28, 'io', {'hips': (0, 0, 1.08), 'hrot': (8, 34, 0), 'spine': (20, 24, 0), 'head': (18, 0, 0), 'w': (0.44, 0.2, 1.06), 'dir': (0.72, -0.4, -0.35), 'hold': 1.0, 'grip': -0.5, 'flare': 10}),
    (0.37, 'io', {'hips': (0, 0, 1.06)}),
    (0.45, 'in', {'hips': (0, 0.05, 1.24), 'hrot': (0, -14, 0), 'spine': (-4, -16, 0), 'head': (4, 0, 0), 'w': (0.24, 0.52, 1.5), 'dir': (0.25, 0.85, 0.5), 'hang': (0.3, 0.3, -1), 'flare': 16}),
    (0.62, 'out', {'hrot': (-2, -40, 0), 'spine': (-8, -30, 0), 'w': (0.02, 0.5, 1.72), 'dir': (-0.6, 0.35, 0.75), 'hang': (-0.4, 0, -1)}),
    (1, 'io', STAND)])
# Quật ngang cả cây sào.
sweep = K([
    (0.28, 'out', {'hips': (0.04, -0.05, 1.16), 'hrot': (4, 44, 0), 'spine': (8, 32, 0), 'head': (12, 4, 0), 'w': (0.48, -0.02, 1.4), 'dir': (0.86, -0.5, 0.12), 'hold': 1.0, 'grip': -0.46, 'hang': (0.1, -0.2, -1)}),
    (0.37, 'io', {'hrot': (4, 48, 0)}),
    (0.45, 'in', {'hips': (-0.02, 0.06, 1.12), 'hrot': (8, -8, 0), 'spine': (14, -8, 0), 'w': (0.2, 0.5, 1.28), 'dir': (0.12, 1, -0.02), 'hang': (0.8, 0.1, -0.7), 'flare': 14}),
    (0.57, 'out', {'hrot': (6, -44, 0), 'spine': (10, -34, 0), 'w': (-0.1, 0.42, 1.3), 'dir': (-0.95, 0.35, 0.05), 'hang': (0.3, 0.9, -0.5)}),
    (0.75, 'io', {'hang': (-0.2, 0, -1)}),
    (1, 'io', STAND)])
# Bổ sào thẳng về trước: một vạch dài trên đất.
slam = K([
    (0.28, 'out', {'hips': (0, -0.07, 1.26), 'hrot': (-4, 0, 0), 'spine': (-14, 0, 0), 'head': (0, 0, 0), 'w': (0.18, 0.16, 2.02), 'dir': (0.02, -0.55, 0.85), 'hold': 1.0, 'grip': -0.46, 'hang': (0, -0.3, -1)}),
    (0.37, 'io', {'dir': (0.02, -0.66, 0.75)}),
    (0.45, 'in', {'hips': (0, 0.1, 1.04), 'hrot': (14, 0, 0), 'spine': (28, 0, 0), 'head': (20, 0, 0), 'w': (0.14, 0.6, 1.1), 'dir': (0, 1, -0.34), 'hang': (0, 0.2, -1), 'flare': 18}),
    (0.52, 'out', {'dir': (0, 1, -0.29)}),
    (0.75, 'io', {'spine': (24, 0, 0)}),
    (1, 'io', STAND)])
# Kéo về phía đò: vươn sào móc ra rồi giật vào lòng.
haul = K([
    (0.26, 'io', {'hips': (0, 0.08, 1.12), 'hrot': (10, 0, 0), 'spine': (20, 0, 0), 'w': (0.24, 0.54, 1.36), 'dir': (0.05, -0.9, 0.5), 'hold': 1.0, 'grip': 0.36}),
    (0.45, 'out', {'hips': (0, -0.12, 1.16), 'hrot': (-8, 0, 0), 'spine': (-12, 0, 0), 'head': (6, 0, 0), 'w': (0.3, 0.16, 1.44), 'dir': (0.05, -0.6, 0.85), 'hang': (0, 0.4, -1), 'drag': -14}),
    (0.6, 'io', {'hips': (0, 0.06, 1.14), 'hrot': (8, 0, 0), 'spine': (16, 0, 0), 'w': (0.26, 0.5, 1.4), 'drag': 4}),
    (0.78, 'out', {'hips': (0, -0.12, 1.16), 'hrot': (-8, 0, 0), 'spine': (-12, 0, 0), 'w': (0.3, 0.16, 1.44), 'drag': -14}),
    (1, 'io', STAND)])
_roar = K([
    (0.28, 'io', {'hips': (0, 0, 1.1), 'spine': (24, 0, 0), 'head': (34, 0, 0), 'w': (0.38, 0.36, 1.26)}),
    (0.45, 'io', {'hips': (0, 0, 1.32), 'spine': (-8, 0, 0), 'head': (-6, 0, 0), 'w': (0.52, 0.18, 1.66), 'dir': (0.14, 0.05, 1), 'lh': (-0.62, 0.2, 1.6), 'cl': -30, 'flare': 16, 'hang': (0.2, 0, -1)}),
    (0.8, 'io', {'flare': 12, 'hang': (-0.15, 0, -1)}),
    (1, 'io', STAND)])


def roar(t):
    P = _roar(t)
    k = math.sin(min(1, max(0, (t - 0.42) / 0.42)) * math.pi)
    return {**P, 'head': (P['head'][0], 9 * k * math.sin(t * 20), 0)}  # lắc đầu chậm, không gầm


hurt = K([(0.25, 'out', {'hips': (0, -0.05, 1.18), 'spine': (-3, 9, 4), 'head': (4, 10, 5), 'lh': (-0.34, 0.18, 1.2), 'hang': (0.3, -0.3, -1), 'drag': -6}), (1, 'io', STAND)])
# Quỵ: khuỵu xuống sau cây sào, hai tay bám, nón gục; tay trái thả ra nhìn đồng xu.
_exhaust = K([
    (0.07, 'out', {'hips': (0, -0.06, 1.2), 'spine': (-8, 4, 3), 'head': (-4, 0, 0)}),
    (0.16, 'in', {'hips': (0, -0.05, 0.72), 'hrot': (8, 0, 3), 'spine': (26, 0, 4), 'head': (46, 0, 4), 'w': (0.3, 0.42, 1.38), 'dir': (0.04, 0.12, 1), 'hold': 1.0, 'grip': -0.34, 'flare': 54, 'fold': 62}),
    (0.88, 'io', {}),
    (1, 'io', STAND)])


def exhaust(t):
    P = _exhaust(t)
    k = min(1, max(0, (t - 0.18) / 0.06), max(0, (0.9 - t) / 0.06))
    b = math.sin((t - 0.2) / 0.17 * TAU)
    p, y, z = P['spine']
    return {**P, 'spine': (p - 4 * k * b, y, z), 'head': (P['head'][0] - 6 * k * b, 0, P['head'][2]), 'hang': (0.12 * k * b, 0, -1)}


# Thôi đếm: gõ một tiếng cuối, nhìn quanh, rồi ngồi xuống, gác sào ngang đùi, nón cúi.
dead = K([
    (0.1, 'io', {'w': (0.42, 0.3, 1.56), 'head': (6, 0, 0)}),
    (0.16, 'in', {'w': (0.42, 0.32, 1.32), 'spine': (10, 0, 0), 'hang': (0, -0.2, -1)}),
    (0.34, 'io', {'head': (8, -26, 0), 'spine': (4, -8, 0), 'hang': (0, 0.05, -1)}),
    (0.5, 'io', {'head': (8, 14, 0), 'spine': (4, 4, 0), 'hold': 1.0, 'grip': -0.4}),
    (0.78, 'io', {'hips': (0, -0.08, 0.36), 'hrot': (0, 0, 0), 'spine': (14, 0, 0), 'head': (26, 0, 0), 'w': (0.36, 0.42, 0.62), 'dir': (1, 0.12, 0.16), 'edge': (0, 0.2, 1), 'grip': -0.72, 'flare': 74, 'fold': 58, 'er': (1, -0.6, 0.2), 'el': (-1, -0.6, 0.2)}),
    (1, 'io', {'hips': (0, -0.08, 0.33), 'spine': (20, 0, 0), 'head': (44, 0, 0), 'w': (0.36, 0.4, 0.56)})])

CLIPS = {'idle': (50, idle), 'run': (28, run), 'hurt': (8, hurt), 'count': (26, count), 'wave': (28, wave), 'sweep': (24, sweep), 'slam': (26, slam), 'haul': (36, haul),
         'roar': (30, roar), 'exhaust': (36, exhaust), 'dead': (70, dead)}


def make_clips(arm):
    s = FerrySolver(arm, extra, 0.07)
    for name, (frames, fn) in CLIPS.items():
        s.clip(name, frames, lambda t: {**fn(t), 't': t, 'name': name})
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
