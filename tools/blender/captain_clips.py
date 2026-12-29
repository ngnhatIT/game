"""Động tác của Ysmay Vorr: đi như người quen boong lắc, chém gọn, đèn luôn giơ cao hơn cần thiết. Clip hành động chạm đòn ở t = 0,45.

hang: hướng đèn rủ; plume: lông mũ hất (độ).
"""
import math
from mathutils import Matrix
from skeleton import C, DEFAULT, V, Solver, _rot, sample, track

TAU = 2 * math.pi
STAND = {**DEFAULT, 'hips': (0.01, 0, 0.925), 'hrot': (0, -14, 0), 'spine': (-2, -8, 0), 'head': (4, 4, 0),
         'w': (0.42, 0.2, 0.92), 'dir': (0.35, 0.72, -0.5), 'edge': (0.1, -0.5, -0.8), 'er': (1, -0.6, -0.3),
         'free': 1.0, 'lh': (-0.36, 0.3, 1.2), 'lpalm': (1, 0.35, 0), 'el': (-0.8, -0.4, -0.8), 'hang': (0, 0, -1), 'plume': 0.0,
         'fr': (0.17, -0.12, 0.1), 'fl': (-0.14, 0.16, 0.1), 'fry': 34, 'fly': -10}


class CaptainSolver(Solver):
    def solve(self, P):
        G = super().solve(P)
        turn = Matrix.Rotation(-math.radians(P['turn']), 3, 'Z')
        q = V((0, 0, -1)).rotation_difference((turn @ C(P['hang'])).normalized()).to_matrix()
        self.place(G, 'lantern', q @ self.rest['lantern'].to_3x3())
        h = G['head'].to_3x3() @ self.rest['head'].to_3x3().inverted()
        self.place(G, 'plume', h @ _rot(P['plume'], 0, 0) @ self.rest['plume'].to_3x3())
        return G


def keys(ks, base=STAND):
    tr = track(base, [(0, 'lin', {})] + ks)
    return lambda t: sample(tr, t)


def idle(t):
    s, c = math.sin(t * TAU), math.cos(t * TAU)
    look = math.exp(-((t - 0.6) / 0.13) ** 2)  # mỗi vòng ngoảnh ra biển một lần
    return {**STAND, 'hips': (0.01 + 0.022 * s, 0, 0.92 + 0.008 * c), 'hrot': (0, -14, 2.4 * s), 'spine': (-2 + 1.6 * c, -8, -3 * s), 'head': (4 - c, 4 + 34 * look, 0),
            'w': (0.42, 0.2, 0.92 + 0.01 * c), 'lh': (-0.36, 0.3 + 0.01 * s, 1.2 + 0.016 * c), 'hang': (0.09 * math.sin(t * TAU - 0.7), 0.05 * c, -1), 'plume': 5 * s}


CONTACT, FRONT, BACK = 0.55, 0.38, -0.36  # khớp với stride trong defs/captain.js


def run(t):
    def foot(ph, side):
        x = ph % 1
        if x < CONTACT:
            k = x / CONTACT
            up = max(0, k - 0.72) / 0.28
            return (side * 0.13, FRONT + (BACK - FRONT) * k, 0.1 + 0.06 * up), 12 * max(0, 1 - k * 5) - 34 * up
        k = (x - CONTACT) / (1 - CONTACT)
        e = k * k * (3 - 2 * k)
        return (side * (0.13 + 0.02 * math.sin(k * math.pi)), BACK + (FRONT - BACK) * e, 0.16 - 0.06 * k + 0.12 * math.sin(k * math.pi)), -34 + 46 * e
    (fr, frp), (fl, flp) = foot(t, 1), foot(t + 0.5, -1)
    s, c = math.sin(t * TAU), math.cos(t * TAU)
    drop = math.cos(2 * t * TAU - 0.8)
    return {**STAND, 'hips': (0.028 * s, 0.02, 0.885 - 0.014 * drop), 'hrot': (6, -9 * c, 3 * s), 'spine': (5, 12 * c, -5 * s), 'head': (0, 0, 0),
            'fr': fr, 'fl': fl, 'frp': frp, 'flp': flp, 'fry': 8, 'fly': -8, 'w': (0.42, 0.05 - 0.09 * c, 0.9), 'dir': (0.5, -0.45, -0.62), 'edge': (0.3, -0.6, -0.5),
            'lh': (-0.34, 0.34, 1.26 + 0.02 * drop), 'hang': (0.1 * s, -0.3 + 0.12 * math.cos(2 * t * TAU), -1), 'plume': -16 + 7 * drop}


K = keys
# Chém ngang từ phải sang trái, bước chân trái theo.
slash = K([
    (0.28, 'out', {'hips': (0.05, -0.06, 0.88), 'hrot': (2, 38, 0), 'spine': (2, 30, 4), 'head': (2, 0, 0), 'w': (0.5, -0.14, 1.36), 'dir': (0.5, -0.8, 0.35), 'edge': (0.85, 0.4, 0), 'lh': (-0.18, 0.42, 1.3), 'hang': (0.2, 0.2, -1), 'plume': 8}),
    (0.38, 'in', {'hrot': (4, 16, 0), 'spine': (8, 14, 2), 'w': (0.54, 0.22, 1.3), 'dir': (0.95, 0.25, 0.12), 'edge': (-0.25, 0.95, -0.1)}),
    (0.45, 'lin', {'hips': (-0.02, 0.1, 0.85), 'hrot': (8, -16, 0), 'spine': (10, -14, 0), 'w': (0.2, 0.5, 1.18), 'dir': (0.1, 1, -0.05), 'edge': (-1, 0.1, -0.1), 'lh': (-0.46, 0.1, 1.26), 'hang': (-0.4, -0.2, -1), 'fl': (-0.16, 0.4, 0.1), 'plume': -14}),
    (0.56, 'out', {'hrot': (6, -44, 0), 'spine': (8, -38, -4), 'w': (-0.16, 0.42, 1.12), 'dir': (-0.92, 0.35, -0.12), 'edge': (-0.35, -0.92, -0.1), 'lh': (-0.5, -0.16, 1.2), 'hang': (-0.2, -0.5, -1)}),
    (0.72, 'io', {'w': (-0.14, 0.4, 1.08), 'hang': (0.1, 0.2, -1)}),
    (1, 'io', STAND)])
# Chém ngược từ trái sang phải.
back = K([
    (0.25, 'out', {'hips': (-0.03, 0, 0.86), 'hrot': (4, -46, 0), 'spine': (8, -40, -4), 'w': (-0.2, 0.36, 1.2), 'dir': (-0.85, -0.3, 0.4), 'edge': (0.3, -0.9, 0), 'lh': (-0.5, -0.12, 1.22), 'fr': (0.17, -0.02, 0.1)}),
    (0.38, 'in', {'hrot': (6, -22, 0), 'spine': (10, -18, 0), 'w': (0.0, 0.5, 1.22), 'dir': (-0.6, 0.8, 0.1), 'edge': (0.8, 0.6, 0)}),
    (0.45, 'lin', {'hips': (0.03, 0.12, 0.85), 'hrot': (8, 8, 0), 'spine': (8, 10, 0), 'w': (0.32, 0.48, 1.2), 'dir': (0.3, 0.95, 0), 'edge': (0.95, -0.3, 0), 'lh': (-0.38, 0.22, 1.26), 'fr': (0.18, 0.34, 0.1), 'fl': (-0.16, -0.14, 0.1), 'fly': -30, 'hang': (0.35, 0.1, -1), 'plume': -12}),
    (0.56, 'out', {'hrot': (4, 34, 0), 'spine': (4, 30, 4), 'w': (0.56, 0.12, 1.24), 'dir': (0.9, -0.4, 0.15), 'edge': (-0.4, -0.9, 0), 'lh': (-0.24, 0.38, 1.26)}),
    (1, 'io', STAND)])
# Bổ dọc hai tay hụt đèn: tay trái giật đèn ra sau, cả người đè xuống.
cleave = K([
    (0.22, 'out', {'hips': (0, -0.08, 0.95), 'hrot': (-6, 14, 0), 'spine': (-16, 8, 0), 'head': (-4, 0, 0), 'w': (0.26, 0.02, 1.86), 'dir': (0.05, -0.75, 0.55), 'edge': (0, 0.6, 0.8), 'er': (1, 0.4, 0.2), 'lh': (-0.4, 0.34, 1.44), 'fr': (0.17, 0.0, 0.18), 'plume': 12}),
    (0.36, 'io', {'w': (0.25, -0.03, 1.88), 'spine': (-20, 8, 0)}),
    (0.45, 'in', {'hips': (0, 0.14, 0.74), 'hrot': (18, -6, 0), 'spine': (26, -8, 0), 'head': (8, 0, 0), 'w': (0.16, 0.58, 0.86), 'dir': (0, 0.95, -0.28), 'edge': (0, -0.28, -0.95), 'er': (1, -0.4, 0), 'fr': (0.18, 0.42, 0.1), 'fl': (-0.16, -0.26, 0.14), 'flp': -26, 'lh': (-0.52, -0.16, 1.1), 'hang': (-0.3, -0.6, -1), 'plume': -26}),
    (0.52, 'out', {'w': (0.16, 0.57, 0.89)}),
    (0.72, 'io', {'spine': (23, -8, 0), 'hang': (0, 0.2, -1)}),
    (1, 'io', {**STAND, 'flp': 0})])
# Lao đâm: hạ người, mũi kiếm dẫn trước; giữ thế tới 0,72.
lunge = K([
    (0.3, 'out', {'hips': (0, -0.18, 0.78), 'hrot': (4, 40, 0), 'spine': (8, 26, 0), 'head': (4, -4, 0), 'w': (0.42, -0.2, 1.22), 'dir': (0.05, 0.98, 0.06), 'edge': (-1, 0, 0), 'fr': (0.18, -0.36, 0.1), 'fry': 60, 'lh': (-0.2, 0.46, 1.32)}),
    (0.38, 'io', {'hips': (0, -0.2, 0.76)}),
    (0.45, 'in', {'hips': (0, 0.2, 0.72), 'hrot': (20, -20, 0), 'spine': (14, -22, 0), 'head': (6, 0, 0), 'w': (0.12, 0.72, 1.2), 'dir': (0, 1, 0), 'fl': (-0.15, 0.52, 0.1), 'fr': (0.18, -0.46, 0.18), 'frp': -46, 'lh': (-0.5, -0.24, 1.24), 'hang': (-0.1, -0.9, -0.8), 'plume': -30}),
    (0.72, 'lin', {'hips': (0, 0.21, 0.73)}),
    (1, 'io', {**STAND, 'frp': 0})])
# Vẫy tàu: giơ đèn cao, quét một vòng cung chậm từ trái sang phải.
hail = K([
    (0.24, 'io', {'hips': (0, -0.02, 0.9), 'spine': (8, 0, 0), 'head': (10, 0, 0), 'lh': (-0.4, 0.3, 1.02), 'w': (0.42, 0.16, 0.9)}),
    (0.45, 'out', {'hips': (0.02, 0, 0.95), 'hrot': (0, 10, 3), 'spine': (-10, 10, 6), 'head': (-14, -16, 0), 'lh': (-0.34, 0.12, 1.98), 'lpalm': (1, 0, 0), 'el': (-1, 0.2, 0), 'hang': (-0.35, 0, -1), 'w': (0.5, 0.1, 0.94), 'dir': (0.6, 0.35, -0.7), 'plume': 14}),
    (0.6, 'io', {'lh': (-0.12, 0.2, 2.0), 'hang': (0.4, 0, -1), 'spine': (-10, 16, -3)}),
    (0.76, 'io', {'lh': (-0.36, 0.16, 1.98), 'hang': (-0.4, 0, -1), 'spine': (-9, 8, 5)}),
    (1, 'io', STAND)])
# Gọi sương: úp đèn vào áo, quấn người lại, đèn tắt.
fog = K([
    (0.3, 'io', {'hips': (0, -0.02, 0.82), 'hrot': (10, 14, 0), 'spine': (26, 16, 0), 'head': (28, 0, 0), 'lh': (0.02, 0.32, 1.3), 'el': (-1, 0, 0), 'w': (0.34, 0.24, 1.0), 'dir': (-0.3, 0.3, -0.9)}),
    (0.4, 'io', {'hips': (0, -0.02, 0.8)}),
    (0.45, 'in', {'hips': (0, 0, 0.93), 'hrot': (-2, -20, 0), 'spine': (-8, -26, 0), 'head': (-10, 0, 0), 'lh': (-0.54, 0.14, 1.34), 'hang': (-0.8, 0, -0.8), 'w': (0.52, 0.0, 1.22), 'dir': (0.9, 0.1, 0.4), 'edge': (0, 1, 0), 'plume': 18}),
    (0.8, 'io', {'hang': (0.1, 0, -1), 'spine': (-6, -22, 0)}),
    (1, 'io', STAND)])
# Gõ sống kiếm vào đèn như gõ chuông tàu, hai lượt.
toll = K([
    (0.2, 'io', {'spine': (-4, 6, 0), 'lh': (-0.14, 0.46, 1.5), 'lpalm': (1, 0.2, 0), 'w': (0.5, 0.14, 1.5), 'dir': (0.2, 0.1, 1), 'edge': (1, 0, 0), 'head': (-6, 0, 0)}),
    (0.36, 'out', {'w': (0.54, 0.06, 1.56), 'dir': (0.6, -0.1, 0.8)}),
    (0.45, 'in', {'w': (0.32, 0.38, 1.36), 'dir': (-0.75, 0.25, 0.2), 'hang': (-0.7, 0.1, -1), 'spine': (4, -4, 0)}),
    (0.54, 'out', {'w': (0.46, 0.2, 1.46), 'dir': (0.3, 0.1, 0.9), 'hang': (0.3, 0, -1)}),
    (0.64, 'in', {'w': (0.32, 0.38, 1.36), 'dir': (-0.75, 0.25, 0.2), 'hang': (-0.6, 0.1, -1)}),
    (0.78, 'out', {'w': (0.48, 0.18, 1.3), 'dir': (0.4, 0.3, 0.6), 'hang': (0.2, 0, -1)}),
    (1, 'io', STAND)])
_roar = track(STAND, [
    (0, 'lin', {}),
    (0.28, 'io', {'hips': (0, -0.03, 0.85), 'hrot': (8, 0, 0), 'spine': (24, 0, 0), 'head': (26, 0, 0), 'lh': (-0.3, 0.36, 1.06), 'w': (0.32, 0.34, 0.96)}),
    (0.45, 'in', {'hips': (0, 0.03, 0.95), 'hrot': (-4, 0, 0), 'spine': (-18, 0, 0), 'head': (-24, 0, 0), 'lh': (-0.5, 0.14, 1.84), 'lpalm': (1, 0, 0), 'el': (-1, 0.1, 0), 'w': (0.62, 0.02, 1.2), 'dir': (0.85, 0.1, -0.35), 'edge': (0, 1, 0), 'hang': (-0.4, 0, -1), 'plume': 26}),
    (0.8, 'io', {'spine': (-15, 0, 0), 'hang': (0.2, 0, -1)}),
    (1, 'io', STAND)])


def roar(t):
    P = sample(_roar, t)
    k = math.sin(min(1, max(0, (t - 0.42) / 0.42)) * math.pi)
    p, y, r = P['spine']
    return {**P, 'spine': (p, y + 1.6 * k * math.sin(t * 95), r + k * math.sin(t * 71)), 'head': (P['head'][0] + 2 * k * math.sin(t * 83), 6 * k * math.sin(t * 24), 0)}


hurt = K([(0.25, 'out', {'hips': (0, -0.05, 0.9), 'hrot': (0, 4, 0), 'spine': (-6, 14, 5), 'head': (-4, 12, 4), 'lh': (-0.42, 0.2, 1.12), 'hang': (0.4, -0.3, -1), 'plume': 12}), (1, 'io', STAND)])
# Khựng: quỳ một gối, chống kiếm, đèn chạm đất; ngẩng lên nhìn tìm ngọn đèn trên bờ.
_exhaust = track(STAND, [
    (0, 'lin', {}),
    (0.07, 'out', {'hips': (0.02, -0.08, 0.9), 'spine': (-10, 8, 5), 'head': (-16, 0, 0), 'lh': (-0.5, 0.1, 1.2), 'hang': (-0.5, -0.3, -1)}),
    (0.16, 'in', {'hips': (0.02, 0.02, 0.56), 'hrot': (10, 0, 3), 'spine': (22, 0, 4), 'head': (34, 0, 0), 'fr': (0.17, -0.34, 0.12), 'frp': -150, 'fl': (-0.16, 0.34, 0.1), 'w': (0.3, 0.46, 0.98), 'dir': (0.04, 0.12, -1), 'edge': (0, 1, 0), 'lh': (-0.42, 0.34, 0.66), 'hang': (0, 0, -1), 'plume': 8}),
    (0.6, 'io', {'head': (12, 20, 0)}),
    (0.88, 'io', {'head': (28, 0, 0)}),
    (1, 'io', {**STAND, 'frp': 0})])


def exhaust(t):
    P = sample(_exhaust, t)
    k = min(1, max(0, (t - 0.18) / 0.06), max(0, (0.9 - t) / 0.06))
    b = math.sin((t - 0.2) / 0.17 * TAU)
    (r, f, u), (p, y, z), (h, hy, _) = P['hips'], P['spine'], P['head']
    return {**P, 'hips': (r, f, u + 0.01 * k * b), 'spine': (p - 5 * k * b, y, z), 'head': (h - 6 * k * b, hy, 0)}


# Thả kiếm xuôi tay, giơ đèn lên lần cuối, rồi khuỵu xuống ngồi trên gót, đèn đặt trước mặt.
dead = K([
    (0.12, 'out', {'hips': (0, -0.06, 0.91), 'spine': (-10, 8, 0), 'head': (-16, 0, 0), 'w': (0.46, 0.02, 0.9), 'dir': (0.3, 0.2, -1), 'lh': (-0.44, 0.24, 1.2)}),
    (0.36, 'io', {'hips': (0, 0.02, 0.94), 'hrot': (0, 0, 0), 'spine': (-8, 0, 0), 'head': (-22, 0, 0), 'lh': (-0.22, 0.34, 1.9), 'lpalm': (1, 0, 0), 'el': (-1, 0.2, 0), 'plume': 10}),
    (0.52, 'io', {'lh': (-0.2, 0.36, 1.88)}),
    (0.7, 'in', {'hips': (0, -0.04, 0.42), 'hrot': (6, 0, 0), 'spine': (16, 0, 0), 'head': (24, 0, 0), 'fr': (0.15, -0.38, 0.12), 'fl': (-0.15, -0.38, 0.12), 'frp': -160, 'flp': -160, 'w': (0.42, 0.24, 0.56), 'dir': (0.75, 0.66, -0.16), 'edge': (0, 0.2, -1), 'lh': (-0.2, 0.46, 0.74), 'el': (-1, -0.4, 0)}),
    (0.78, 'out', {'hips': (0, -0.04, 0.44)}),
    (1, 'io', {'hips': (0, -0.04, 0.41), 'spine': (24, 0, 0), 'head': (40, 0, 0), 'lh': (-0.16, 0.48, 0.66), 'w': (0.42, 0.26, 0.48)})])

CLIPS = {'idle': (60, idle), 'run': (22, run), 'hurt': (8, hurt), 'slash': (22, slash), 'back': (22, back), 'cleave': (26, cleave), 'lunge': (26, lunge), 'hail': (32, hail), 'fog': (28, fog), 'toll': (28, toll),
         'roar': (28, roar), 'exhaust': (36, exhaust), 'dead': (48, dead)}


def make_clips(arm):
    s = CaptainSolver(arm)
    for name, (frames, fn) in CLIPS.items():
        s.clip(name, frames, fn)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
