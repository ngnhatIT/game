"""Động tác của Nữ Tu Viện Trưởng: không chạm đất, trôi và cúi như trong lễ. Clip hành động chạm đòn ở t = 0,45.

dir: hướng gậy; hang: hướng dây lư hương; tilt/spin: hào quang ngả và quay (độ); drag: váy bạt ra sau; flare: váy xòe;
upA/upB: hai đôi tay cầm nến nâng lên (độ); pray: đôi tay chắp mở ra (độ).
"""
import math
from mathutils import Matrix
import skeleton
from skeleton import C, DEFAULT, V
from giant import BruteSolver, keys

HEMS = [0, 45, 90, 135, 180, 225, 270, 315]  # góc các xương gấu váy, 0 = trước mặt, dương về bên phải
STAND = {**DEFAULT, 'hips': (0, 0, 0.98), 'hrot': (0, 0, 0), 'spine': (4, 0, 0), 'head': (12, 0, 0),
         'w': (0.5, 0.26, 1.1), 'lh': (-0.5, 0.26, 1.1), 'er': (1, -0.5, -0.3), 'el': (-1, -0.5, -0.3),
         'dir': (0.08, 0.04, 1), 'edge': (0, 1, 0), 'hang': (0, 0, -1), 'tilt': -22, 'spin': 0.0, 'drag': 0, 'flare': 0, 'upA': 0, 'upB': 0, 'pray': 0}
TAU = 2 * math.pi


class Solver(BruteSolver):
    """Tay phải nắm gậy, tay trái nắm dây lư: bàn tay và vật cầm xoay cùng nhau theo hướng vật."""

    def solve(self, P):
        feet = {k: tuple(a + b for a, b in zip(P['hips'], o)) for k, o in (('fr', (0.12, 0, -0.84)), ('fl', (-0.12, 0, -0.84)))}
        G = super().solve({**P, **feet})
        turn = Matrix.Rotation(-math.radians(P['turn']), 3, 'Z')
        d = (turn @ C(P['dir'])).normalized()
        e = turn @ C(P['edge'])
        e = (e - d * e.dot(d)).normalized()
        R = Matrix((d.cross(e), d, e)).transposed() @ self.rest['weapon'].to_3x3().inverted()
        self.place(G, 'hand_R', R @ self.rest['hand_R'].to_3x3())
        G['weapon'] = self.attach(G, 'weapon')
        q = V((0, 0, -1)).rotation_difference((turn @ C(P['hang'])).normalized()).to_matrix()
        self.place(G, 'censer', q @ self.rest['censer'].to_3x3(), self.attach(G, 'censer').translation)
        return G


def extra(P):
    t, out = P['t'], {}
    for i, a in enumerate(HEMS):
        r = math.radians(a)
        up = P['flare'] + 4 * math.sin(TAU * t + i * 1.7)
        out[f'hem{i}'] = (P['drag'] * (1 if abs(a - 180) > 60 else 1.25) - up * math.cos(r), 2.5 * math.sin(TAU * t + i), -up * math.sin(r))
    s = math.sin(TAU * t)
    out['veil0'] = (P['drag'] * 0.5 + 3 * s, 0, 2 * math.cos(TAU * t))
    out['veil1'] = (P['drag'] * 0.6 + 5 * math.sin(TAU * t - 1), 0, 3 * math.cos(TAU * t - 1))
    out['halo'] = (P['tilt'], 0, P['spin'])
    for k, m in (('R', 1), ('L', -1)):
        wave = 3 * math.sin(TAU * t + m)
        out[f'upA_{k}'] = (0, 0, -m * (P['upA'] + wave))
        out[f'lowA_{k}'] = (0, 0, m * (P['upA'] * 0.8 + wave))
        out[f'upB_{k}'] = (0, 0, -m * (P['upB'] - wave))
        out[f'lowB_{k}'] = (0, 0, m * (P['upB'] * 0.8 - wave))
        out[f'upC_{k}'] = (0, m * P['pray'] * 0.7, 0)
        out[f'lowC_{k}'] = (0, m * P['pray'], 0)
    return out


def idle(t):
    s, c = math.sin(t * TAU), math.cos(t * TAU)
    return {**STAND, 'hips': (0.012 * s, 0, 0.99 + 0.022 * c), 'spine': (4 + 1.5 * c, 0, 1.5 * s), 'head': (12 + 3 * c, 5 * s, 3 * s), 'spin': 60 * t,
            'lh': (-0.5, 0.26, 1.1 + 0.012 * c), 'hang': (0.1 * s, 0.14 * c, -1), 'flare': 2 + 2 * c}


def run(t):
    s, c = math.sin(t * TAU), math.cos(t * TAU)
    return {**STAND, 'hips': (0.02 * s, 0.03, 1.02 + 0.018 * c), 'hrot': (10, 0, 3 * s), 'spine': (10, 0, 0), 'head': (8, 0, 2 * s), 'w': (0.5, 0.32, 1.12), 'lh': (-0.5, 0.18, 1.1),
            'dir': (0.1, 0.26, 1), 'hang': (0.08 * s, -0.35 + 0.1 * c, -1), 'drag': 17 + 3 * c, 'spin': 60 * t, 'tilt': -26}


BACK = dict(STAND)
K = lambda ks: keys(STAND, ks)
# Lư hương vung vòng quanh người, thân xoay theo; nửa phải trước rồi nửa trái.
censer = K([
    (0.28, 'out', {'hips': (0, -0.05, 1.03), 'hrot': (-4, -38, 0), 'spine': (-6, -26, 0), 'head': (6, 6, 0), 'lh': (-0.56, -0.12, 1.42), 'el': (-1, -0.4, 0.2), 'hang': (-0.7, -0.7, 0.1), 'w': (0.42, 0.34, 1.16), 'flare': 10}),
    (0.38, 'io', {'hang': (-0.5, -1, 0.25), 'spine': (-8, -30, 0)}),
    (0.45, 'in', {'hips': (0, 0.05, 0.96), 'hrot': (8, 24, 0), 'spine': (10, 22, 0), 'lh': (0.02, 0.62, 1.24), 'el': (-0.8, 0.3, -0.2), 'hang': (0.6, 1, -0.12), 'flare': 20}),
    (0.6, 'out', {'hrot': (6, 46, 0), 'spine': (8, 34, 0), 'lh': (0.12, 0.5, 1.26), 'hang': (1, 0.1, -0.15)}),
    (0.8, 'io', {'hrot': (4, -24, 0), 'spine': (4, -22, 0), 'lh': (-0.62, 0.16, 1.24), 'hang': (-1, 0.1, -0.2), 'flare': 16}),
    (1, 'io', BACK)])
# Kinh Cầu: cúi gập gom lại rồi ưỡn lên, mọi cánh tay bung ra.
hymn = K([
    (0.28, 'io', {'hips': (0, -0.03, 0.9), 'spine': (26, 0, 0), 'head': (34, 0, 0), 'w': (0.34, 0.4, 1.08), 'lh': (-0.34, 0.4, 1.08), 'dir': (-0.1, 0.1, 1), 'upA': -20, 'upB': -26, 'pray': -4, 'tilt': -10, 'spin': 20}),
    (0.38, 'io', {'hips': (0, -0.03, 0.88), 'spine': (30, 0, 0)}),
    (0.45, 'in', {'hips': (0, 0, 1.14), 'spine': (-14, 0, 0), 'head': (-22, 0, 0), 'w': (0.6, 0.12, 1.5), 'lh': (-0.62, 0.12, 1.46), 'dir': (0.4, 0.05, 1), 'hang': (-0.4, 0.2, -1), 'upA': 22, 'upB': 24, 'pray': 40, 'tilt': -34, 'spin': 110, 'flare': 24}),
    (0.82, 'io', {'hips': (0, 0, 1.1), 'spin': 210, 'flare': 14}),
    (1, 'io', {**BACK, 'spin': 240})])
# Hàng Nến: nhấc gậy rồi nện cán xuống đất.
candles = K([
    (0.3, 'out', {'hips': (0, -0.05, 1.12), 'spine': (-10, 8, 0), 'head': (2, 0, 0), 'w': (0.44, 0.26, 1.52), 'dir': (0.05, -0.14, 1), 'lh': (-0.6, 0.1, 1.24), 'upA': 14, 'upB': 14, 'flare': 6}),
    (0.38, 'io', {'w': (0.44, 0.24, 1.56)}),
    (0.45, 'in', {'hips': (0, 0.04, 0.92), 'spine': (18, -6, 0), 'head': (4, 0, 0), 'w': (0.38, 0.46, 0.98), 'dir': (0, 0.06, 1), 'lh': (-0.64, 0.2, 1.06), 'upA': -8, 'upB': -4, 'flare': 26}),
    (0.75, 'io', {'flare': 10}),
    (1, 'io', BACK)])
# Lệ Băng: hai đôi tay nến hắt lên trời.
tears = K([
    (0.28, 'io', {'hips': (0, 0, 0.94), 'spine': (16, 0, 0), 'head': (30, 0, 0), 'lh': (-0.3, 0.42, 1.3), 'upA': -26, 'upB': -30}),
    (0.38, 'io', {'spine': (20, 0, 0)}),
    (0.45, 'in', {'hips': (0, 0, 1.06), 'spine': (-12, 0, 0), 'head': (-30, 0, 0), 'lh': (-0.56, 0.24, 1.52), 'hang': (-0.3, 0.3, -1), 'w': (0.56, 0.2, 1.3), 'upA': 26, 'upB': 34, 'pray': 14, 'spin': 40}),
    (0.75, 'io', {'spin': 55}),
    (1, 'io', {**BACK, 'spin': 60})])
# Quỳ gọi giữa không trung, giữ thế rất lâu: dùng cho Gương Băng và Im Lặng.
_pray = K([
    (0.3, 'io', {'hips': (0, 0, 1.02), 'spine': (20, 0, 0), 'head': (32, 0, 0), 'w': (0.3, 0.36, 1.14), 'lh': (-0.3, 0.36, 1.14), 'dir': (-0.05, 0.05, 1), 'upA': -14, 'upB': -34, 'spin': 60}),
    (0.45, 'io', {'hips': (0, 0, 1.16), 'spine': (8, 0, 0), 'head': (24, 0, 0), 'upA': 12, 'upB': 12, 'spin': 120, 'flare': 8, 'tilt': -30}),
    (0.92, 'lin', {'spin': 660}),
    (1, 'io', {**BACK, 'spin': 720})])


def pray(t):
    P = _pray(t)
    k = min(1, max(0, (t - 0.45) / 0.05), max(0, (0.92 - t) / 0.05))
    s = math.sin((t - 0.45) * TAU * 6)
    x, y, z = P['hips']
    return {**P, 'hips': (x, y, z + 0.02 * k * s), 'head': (P['head'][0] + 3 * k * s, 7 * k * math.sin((t - 0.45) * TAU * 3), 0), 'upA': P['upA'] + 3 * k * s, 'upB': P['upB'] - 3 * k * s}


_wail = K([
    (0.28, 'io', {'hips': (0, 0, 0.92), 'spine': (28, 0, 0), 'head': (40, 0, 0), 'w': (0.34, 0.34, 1.06), 'lh': (-0.34, 0.34, 1.06), 'upA': -24, 'upB': -34}),
    (0.45, 'in', {'hips': (0, -0.04, 1.2), 'hrot': (-6, 0, 0), 'spine': (-20, 0, 0), 'head': (-38, 0, 0), 'w': (0.68, -0.02, 1.36), 'lh': (-0.68, -0.02, 1.36), 'dir': (0.7, 0, 1), 'hang': (-0.7, 0, -1), 'upA': 30, 'upB': 30, 'pray': 60, 'tilt': -40, 'spin': 60, 'flare': 30}),
    (0.8, 'io', {'spin': 170, 'flare': 20}),
    (1, 'io', {**BACK, 'spin': 180})])


def wail(t):
    P = _wail(t)
    k = math.sin(min(1, max(0, (t - 0.42) / 0.42)) * math.pi)
    p, y, r = P['spine']
    return {**P, 'spine': (p, y + 2 * k * math.sin(t * 95), r + 1.5 * k * math.sin(t * 71)), 'head': (P['head'][0] + 2 * k * math.sin(t * 83), 9 * k * math.sin(t * 24), 0)}


hurt = K([(0.25, 'out', {'hips': (0, -0.06, 0.98), 'spine': (-8, 12, 5), 'head': (-6, 16, 6), 'upA': -10, 'upB': -12, 'flare': 8, 'drag': -8}), (1, 'io', BACK)])
# Rơi khỏi không trung: váy băng chống đất, gục trên gậy, hào quang lệch.
_exhaust = K([
    (0.07, 'out', {'hips': (0, -0.08, 1.08), 'spine': (-16, 6, 4), 'head': (-26, 0, 0), 'upA': 20, 'upB': 24, 'pray': 30, 'flare': 12}),
    (0.16, 'in', {'hips': (0, 0, 0.74), 'hrot': (10, 0, 4), 'spine': (34, 4, 8), 'head': (56, 0, 10), 'w': (0.36, 0.52, 1.08), 'lh': (-0.42, 0.42, 0.66), 'dir': (-0.12, 0.05, 1), 'hang': (-0.7, 0.5, -0.45), 'upA': -46, 'upB': -52, 'pray': 26, 'tilt': 12, 'flare': 34}),
    (0.88, 'io', {}),
    (1, 'io', BACK)])


def exhaust(t):
    P = _exhaust(t)
    k = min(1, max(0, (t - 0.18) / 0.06), max(0, (0.9 - t) / 0.06))
    b = math.sin((t - 0.2) / 0.17 * TAU)
    p, y, z = P['spine']
    return {**P, 'spine': (p - 5 * k * b, y, z), 'head': (P['head'][0] - 8 * k * b, P['head'][1], P['head'][2]), 'upA': P['upA'] + 4 * k * b, 'upB': P['upB'] + 5 * k * b}


# Bay vút lên, run bần bật khi băng nứt khắp người; 0,66 vỡ, chỉ còn tấm áo sụp xuống.
_dead = K([
    (0.12, 'out', {'hips': (0, -0.06, 1.1), 'spine': (-22, -14, 0), 'head': (-34, -14, 0), 'w': (0.62, 0.1, 1.5), 'lh': (-0.6, 0.12, 1.5), 'dir': (0.6, 0, 1), 'upA': 24, 'upB': 30, 'pray': 50, 'flare': 16}),
    (0.4, 'io', {'hips': (0, 0, 1.34), 'spine': (-10, 10, 0), 'head': (-44, 10, 0), 'w': (0.7, 0.0, 1.62), 'lh': (-0.7, 0.0, 1.62), 'dir': (0.9, 0, 0.8), 'hang': (-0.6, 0, -1), 'upA': 36, 'upB': 40, 'pray': 70, 'tilt': -48, 'spin': 200, 'flare': 26}),
    (0.62, 'io', {'hips': (0, 0, 1.42), 'spine': (-26, 0, 0), 'head': (-52, 0, 0), 'spin': 520, 'flare': 36}),
    (0.74, 'in', {'hips': (0, 0.04, 0.6), 'hrot': (20, 0, 8), 'spine': (52, 0, 10), 'head': (64, 0, 16), 'w': (0.5, 0.5, 0.6), 'lh': (-0.46, 0.5, 0.56), 'dir': (0.9, 0.5, 0.25), 'hang': (-0.6, 0.7, -0.2), 'upA': -70, 'upB': -70, 'pray': 20, 'tilt': 46, 'spin': 560, 'flare': 52}),
    (0.8, 'out', {'hips': (0, 0.04, 0.64)}),
    (1, 'io', {'hips': (0, 0.06, 0.4), 'hrot': (30, 0, 12), 'tilt': 60, 'flare': 62})])


def dead(t):
    P = _dead(t)
    k = max(0, min(1, (t - 0.25) / 0.35)) * (t < 0.63)
    p, y, z = P['spine']
    return {**P, 'spine': (p, y + 5 * k * math.sin(t * 310), z + 4 * k * math.sin(t * 270))}


CLIPS = {'idle': (40, idle), 'run': (24, run), 'hurt': (8, hurt), 'censer': (28, censer), 'hymn': (28, hymn), 'candles': (24, candles), 'tears': (24, tears),
         'pray': (50, pray), 'roar': (28, wail), 'exhaust': (28, exhaust), 'dead': (44, dead)}


def make_clips(arm):
    s = Solver(arm, extra, 0.05)
    for name, (frames, fn) in CLIPS.items():
        s.clip(name, frames, lambda t: {**fn(t), 't': t, 'name': name})
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
