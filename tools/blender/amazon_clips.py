"""Động tác của Nữ Chiến Binh: cung ở tay phải, tay trái kéo dây hoặc cầm lao. Tên rời dây, lao rời tay ở t = 0.45."""
import math
from skeleton import C, DEFAULT, V, Solver, sample, track

# draw: 0 dây nghỉ, 1 dây theo tay trái; ar: có tên trên dây; lan: có lao trong tay trái, chỉ theo ld.
STAND = {**DEFAULT, 'draw': 0.0, 'ar': 0.0, 'lan': 0.0, 'ld': (0, 1, 0),
         'hips': (0.02, 0, 0.93), 'hrot': (0, -16, 2), 'spine': (1, -6, -2), 'head': (2, 6, 0),
         'w': (0.4, 0.2, 1.08), 'dir': (0.06, 0.34, 0.92), 'edge': (0.35, 1, 0), 'er': (1, -0.5, -0.5),
         'lh': (-0.33, 0.1, 0.96), 'lpalm': (0.25, 1, -0.1), 'el': (-1, -0.7, -0.3),
         'fr': (0.13, 0.08, 0.1), 'fl': (-0.13, -0.1, 0.1), 'fry': 10, 'fly': -34}
REST = dict(STAND)
G0 = (0, 'lin', {})
TAU = math.tau


class HunterSolver(Solver):
    def solve(self, P):
        G = super().solve(P)
        m = self.attach(G, 'nock')
        rest = m.translation.copy()
        hand = G['hand_L'] @ V((0, 0.075, 0))
        at = rest.lerp(hand, P['draw'])
        self.place(G, 'nock', m.to_3x3(), at)
        fwd = (G['weapon'].to_3x3() @ self.rest['weapon'].to_3x3().inverted() @ C((0, 1, 0))).normalized()
        aim = (rest + fwd * 0.18 - at).normalized()  # tên luôn gác qua tay cầm cung
        self.place(G, 'arrow', fwd.rotation_difference(aim).to_matrix() @ m.to_3x3(), at)
        if P['ar'] < 0.5:  # chưa lắp thì nằm trong ống tên sau vai
            body = (G['chest'] @ self.rest['chest'].inverted())
            down = (body.to_3x3() @ C((0.313, -0.095, -0.945))).normalized()
            self.place(G, 'arrow', C((0, 1, 0)).rotation_difference(down).to_matrix() @ self.rest['arrow'].to_3x3(), body @ C((-0.285, -0.195, 1.83)))
        d = C(P['ld']).normalized()
        self.place(G, 'lance', C((0, 1, 0)).rotation_difference(d).to_matrix() @ self.rest['lance'].to_3x3(), hand if P['lan'] > 0.5 else V((0, 0, -4)))
        return G

    def key(self, G, frame):
        super().key(G, frame)
        for n in ('nock', 'arrow', 'lance'):
            pb = self.arm.pose.bones[n]
            pb.location = self.attach(G, n).inverted() @ G[n].translation
            pb.keyframe_insert('location', frame=frame)


def plus(a, b):
    return tuple(x + y for x, y in zip(a, b))


def keys(*ks, base=STAND):
    tr = track(base, ks)
    return lambda t: sample(tr, t)


def idle(t):
    s, c = math.sin(t * TAU), math.cos(t * TAU)
    look = math.exp(-((t - 0.62) / 0.12) ** 2)  # mỗi vòng liếc sang bên một lần
    return {**STAND, 'hips': plus(STAND['hips'], (0.012 * s, 0, 0.006 * c)), 'spine': plus(STAND['spine'], (1.6 * c, 1.5 * s, 0)), 'head': (2 - c, 6 + 3 * s - 24 * look, 0),
            'w': plus(STAND['w'], (0.004 * s, 0, 0.01 * c)), 'lh': plus(STAND['lh'], (0.008 * s, 0.01 * c, 0.012 * c))}


STANCE, REACH = 0.3, 0.84  # stride trong def = 5 * STANCE / (REACH * scale)


def run(t):
    a = t * TAU

    def foot(ph, side):
        x = ph % 1
        if x < STANCE:
            k = x / STANCE
            return (side * 0.075, 0.38 - REACH * k, 0.1 + 0.08 * max(0, k - 0.55) / 0.45), 10 - 44 * max(0, k - 0.45) / 0.55
        k = (x - STANCE) / (1 - STANCE)
        e = k * k * (3 - 2 * k)
        return (side * 0.08, -0.46 + REACH * e, 0.18 + 0.27 * math.sin(k * math.pi) - 0.08 * k), -34 + 44 * e
    fr, frp = foot(t, 1)
    fl, flp = foot(t + 0.5, -1)
    s, c = math.sin(a), math.cos(a)
    return {**STAND, 'hips': (0, 0, 0.865 + 0.02 * math.cos(2 * a + 1.2)), 'hrot': (13, 8 * c, 0), 'spine': (7, -14 * c, 0), 'head': (3, 0, 0),
            'fr': fr, 'fl': fl, 'frp': frp, 'flp': flp, 'fry': 0, 'fly': 0,
            'w': (0.37, 0.22 - 0.09 * c, 1.08 + 0.015 * math.cos(2 * a)), 'dir': (-0.12, 0.78, 0.5), 'edge': (0.4, 0.5, -0.8),
            'lh': (-0.3 + 0.05 * c, 0.1 + 0.24 * c, 1.08 + 0.08 * c), 'lpalm': (0.3, 0.6, 0.6), 'el': (-0.7, -1, -0.2)}


AIM = {'hips': (0, 0.0, 0.88), 'hrot': (0, -52, 0), 'spine': (-2, -30, 0), 'head': (3, 0, -5), 'w': (0.05, 0.74, 1.46), 'dir': (-0.16, 0.0, 1), 'edge': (0, 1, 0),
       'fr': (0.12, 0.26, 0.1), 'fl': (-0.16, -0.26, 0.1), 'fry': 6, 'fly': -58, 'er': (1, -0.2, -0.3)}
CHEEK = {'lh': (-0.01, 0.03, 1.48), 'el': (-0.4, -1, 0.3), 'lpalm': (0.2, 0.2, -1)}


def shot(full, aim={}, cheek={}, after={}, hold=0.34):
    """Khung chung của mọi phát bắn: lắp tên, kéo hết dây, giữ một nhịp, buông."""
    a, c = {**AIM, **aim}, {**CHEEK, **cheek}
    return keys(
        G0,
        (0.09, 'io', {'draw': 0.0, 'w': (0.22, 0.46, 1.2), 'dir': (-0.12, 0.1, 1), 'edge': (0.1, 1, 0), 'lh': (0.1, 0.3, 1.18), 'lpalm': (0.2, 0.2, -1)}),
        (0.11, 'lin', {'ar': 1.0, 'draw': 1.0}),
        (hold, 'out', {**a, **c}),
        (0.449, 'lin', {'lh': plus(c['lh'], (-0.01, -0.03 * full, 0.005)), 'spine': plus(a['spine'], (-2 * full, -2, 0))}),
        (0.45, 'lin', {'draw': 0.0, 'ar': 0.0}),
        (0.54, 'out', {'lh': (-0.2 - 0.12 * full, -0.24, 1.44), 'w': plus(a['w'], (0.01, 0.02, -0.05 * full)), 'dir': (-0.28, 0.28 * full, 1), 'spine': plus(a['spine'], (5 * full, 4, 0)), **after}),
        (0.68, 'lin', {}),
        (1, 'io', REST))


attack1 = shot(0.7)
# Nhịp hai: hạ trọng tâm, cung nghiêng ngang, thân đổ sang trái.
attack2 = shot(0.8, {'hips': (-0.05, 0.02, 0.82), 'spine': (4, -30, -9), 'head': (4, 0, -12), 'w': (0.1, 0.72, 1.32), 'dir': (0.62, 0.0, 0.8), 'fr': (0.17, 0.34, 0.1), 'fl': (-0.22, -0.28, 0.1)}, {'lh': (-0.03, 0.02, 1.35), 'el': (-0.8, -1, 0)})
# Nhịp ba: xoạc rộng, ngả lưng kéo quá tai rồi buông cả người theo tên.
attack3 = shot(1.4, {'hips': (0, -0.08, 0.8), 'hrot': (-4, -58, 0), 'spine': (-10, -30, 0), 'head': (4, 0, -8), 'w': (0.05, 0.68, 1.46), 'fr': (0.13, 0.4, 0.1), 'fl': (-0.18, -0.42, 0.1)}, {'lh': (-0.05, -0.1, 1.47)},
               {'hips': (0, 0.1, 0.82), 'lh': (-0.42, -0.36, 1.36)}, 0.32)
shoot = shot(1.1, {'hips': (0, -0.03, 0.85), 'fr': (0.13, 0.32, 0.1), 'fl': (-0.17, -0.32, 0.1)}, {'lh': (-0.03, -0.03, 1.48)})
# Bắn cầu vồng: ngửa người, mũi tên chỉ lên trời.
volley = shot(1.0, {'hips': (0, -0.04, 0.86), 'spine': (-20, -28, 0), 'head': (-34, 0, -6), 'w': (0.05, 0.42, 1.83), 'dir': (-0.12, -0.8, 0.6), 'edge': (0, 0.6, 0.8), 'fl': (-0.17, -0.3, 0.1)},
              {'lh': (-0.05, -0.1, 1.4), 'el': (-0.5, -0.9, -0.3)}, {'lh': (-0.34, -0.3, 1.22), 'dir': (-0.2, -0.7, 0.7)})
# Quỳ một gối trụ người, bắn liền ba phát dây rung.
_st = [G0, (0.09, 'io', {'w': (0.2, 0.46, 1.1), 'dir': (-0.12, 0.1, 1), 'edge': (0.1, 1, 0), 'lh': (0.08, 0.3, 1.1), 'lpalm': (0.2, 0.2, -1)}), (0.11, 'lin', {'ar': 1.0, 'draw': 1.0})]
_low = {**AIM, 'hips': (0, -0.04, 0.6), 'w': (0.05, 0.74, 1.2), 'fr': (0.13, 0.36, 0.1), 'fl': (-0.14, -0.34, 0.14), 'flp': -60, 'fly': -20, 'kl': (-0.3, 1, -0.4)}
for i, t0 in enumerate((0.3, 0.5, 0.7)):
    _st += [(t0, 'out', {**_low, 'lh': (-0.02, 0.02, 1.2), 'el': (-0.5, -1, 0.2), 'draw': 1.0, 'ar': 1.0}), (t0 + 0.149, 'lin', {'lh': (-0.03, -0.02, 1.2)}), (t0 + 0.15, 'lin', {'draw': 0.0, 'ar': 0.0}), (t0 + 0.17, 'out', {'lh': (-0.12, -0.12, 1.2)})]
strafe = keys(*_st, (1, 'io', REST))

# Phóng lao tay trái: vặn người, bước chân phải, quật cả vai.
throw = keys(
    G0,
    (0.1, 'io', {'lh': (-0.3, -0.12, 1.4), 'lpalm': (0, 1, 0), 'ld': (0.05, 1, 0.1)}),
    (0.11, 'lin', {'lan': 1.0}),
    (0.31, 'out', {'hips': (0, -0.12, 0.86), 'hrot': (-6, -46, 0), 'spine': (-12, -34, -8), 'head': (0, 0, 0), 'lh': (-0.2, -0.4, 1.7), 'lpalm': (0.05, 1, 0.12), 'ld': (0.05, 1, 0.16), 'el': (-0.8, -0.8, 0.4),
                   'w': (0.26, 0.5, 1.3), 'dir': (0.5, 0.2, 0.85), 'fr': (0.13, 0.3, 0.16), 'frp': 14, 'fl': (-0.15, -0.3, 0.1), 'fly': -50}),
    (0.449, 'in', {'hips': (0, 0.14, 0.82), 'hrot': (10, 20, 0), 'spine': (14, 26, 6), 'lh': (-0.16, 0.66, 1.62), 'ld': (0.02, 1, -0.04), 'lpalm': (0, 1, -0.1), 'el': (-1, -0.1, 0.4), 'w': (0.46, 0.04, 1.1), 'dir': (0.3, 0.4, 0.86),
                   'fr': (0.13, 0.36, 0.1), 'frp': 0, 'fl': (-0.14, -0.36, 0.14), 'flp': -34}),
    (0.45, 'lin', {'lan': 0.0}),
    (0.58, 'out', {'spine': (24, 34, 8), 'lh': (0.16, 0.52, 1.0), 'lpalm': (0.4, 0.4, -0.8)}),
    (0.68, 'lin', {}),
    (1, 'io', REST))

# Liên hoàn đâm lao: ba nhát giật, nhát nào cũng duỗi hết tay.
_fd = [G0, (0.06, 'io', {'lh': (-0.32, 0.05, 1.2), 'lpalm': (0, 1, 0)}), (0.07, 'lin', {'lan': 1.0}),
       (0.18, 'out', {'hips': (0, -0.04, 0.84), 'hrot': (2, -34, 0), 'spine': (4, -24, 0), 'head': (4, 0, 0), 'lh': (-0.26, -0.12, 1.26), 'el': (-1, -0.8, 0.2), 'w': (0.42, 0.24, 1.2), 'dir': (0.5, 0.3, 0.8), 'fr': (0.15, 0.0, 0.1), 'fl': (-0.12, 0.2, 0.1), 'fly': -10})]
for i, (t0, x, z) in enumerate(((0.3, 0.06, 1.3), (0.45, -0.12, 1.06), (0.6, 0.0, 1.42))):
    _fd += [(t0, 'in', {'hips': (0, 0.14, 0.8), 'hrot': (8, 24, 0), 'spine': (8, 18, 0), 'lh': (x, 0.7, z), 'ld': (0, 1, (z - 1.25) * 0.4), 'fl': (-0.12, 0.42, 0.1), 'fr': (0.15, -0.3, 0.12), 'frp': -24})]
    if i < 2:
        _fd += [(t0 + 0.075, 'out', {'hips': (0, 0.04, 0.82), 'hrot': (4, -20, 0), 'spine': (4, -16, 0), 'lh': (-0.26, 0.0, 1.26)})]
fend = keys(*_fd, (0.74, 'out', {}), (0.9, 'io', {'lh': (-0.32, 0.1, 1.08), 'hips': (0.02, 0.04, 0.9), 'hrot': STAND['hrot'], 'spine': STAND['spine']}), (0.91, 'lin', {'lan': 0.0}), (1, 'io', REST))

# Gọi: đưa cung chéo ra sau, tay trái vút cao rồi quật xuống ra lệnh.
cast = keys(
    G0,
    (0.28, 'out', {'hips': (0, -0.05, 0.93), 'hrot': (-4, 14, 0), 'spine': (-12, 12, 0), 'head': (-14, 0, 0), 'lh': (-0.2, 0.1, 1.94), 'lpalm': (0.2, 1, 0.3), 'el': (-1, -0.1, 0.2), 'w': (0.5, -0.02, 1.16), 'dir': (0.4, 0.3, 0.86), 'fr': (0.13, 0.12, 0.1), 'fl': (-0.13, -0.14, 0.12), 'flp': -14}),
    (0.45, 'in', {'hips': (0, 0.1, 0.84), 'hrot': (8, 14, 0), 'spine': (10, 14, 0), 'head': (4, 0, 0), 'lh': (-0.12, 0.66, 1.34), 'lpalm': (0.2, 0.4, -1), 'w': (0.52, 0.0, 1.2), 'dir': (0.6, 0.2, 0.8), 'fr': (0.14, 0.34, 0.1), 'fl': (-0.14, -0.26, 0.12), 'flp': -26}),
    (0.64, 'out', {'spine': (7, 12, 0), 'lh': (-0.14, 0.62, 1.38)}),
    (1, 'io', REST))

# Lướt: lao người thấp, một chân duỗi sau, cung thu sát hông.
dash = keys(
    (0, 'lin', {'hips': (0, 0.0, 0.8), 'hrot': (24, -10, 0), 'spine': (14, -8, 0), 'fr': (0.12, 0.36, 0.14), 'fl': (-0.12, -0.42, 0.2), 'flp': -50}),
    (0.35, 'out', {'hips': (0, 0.06, 0.7), 'hrot': (42, -14, 0), 'spine': (14, -14, 0), 'head': (6, 0, 0), 'fr': (0.12, 0.4, 0.22), 'frp': 14, 'fl': (-0.12, -0.66, 0.36), 'flp': -76, 'w': (0.42, -0.06, 0.96), 'dir': (-0.1, 0.9, 0.3), 'edge': (0.5, 0.2, -0.8), 'lh': (-0.34, -0.3, 0.98), 'lpalm': (0, 1, 0.3)}),
    (0.72, 'io', {'hips': (0, 0.05, 0.74), 'fr': (0.12, 0.3, 0.1), 'frp': 0}),
    (1, 'io', REST))

hurt = keys(G0, (0.25, 'out', {'hips': (0.02, -0.12, 0.88), 'hrot': (-8, 8, 0), 'spine': (-10, 16, 8), 'head': (-10, 20, 12), 'lh': (-0.42, 0.2, 1.26), 'w': (0.46, 0.18, 1.14), 'dir': (0.3, 0.2, 0.9), 'fl': (-0.14, -0.26, 0.1)}), (1, 'io', REST))
_fall = [
    G0,
    (0.15, 'out', {'hips': (0, -0.08, 0.86), 'hrot': (-10, 6, 0), 'spine': (-16, 8, 4), 'head': (-18, 10, 6), 'lh': (-0.12, 0.2, 1.3)}),
    (0.44, 'in', {'hips': (0, -0.05, 0.47), 'hrot': (4, 0, 0), 'spine': (20, 0, 0), 'head': (32, 0, 0), 'fr': (0.13, -0.38, 0.18), 'fl': (-0.13, -0.4, 0.18), 'frp': -70, 'flp': -70, 'fry': 0, 'fly': 0, 'w': (0.42, 0.26, 0.72), 'dir': (0.3, 0.8, 0.5), 'lh': (-0.12, 0.2, 0.98)}),
    (0.58, 'io', {'head': (40, 0, 0)}),
    (0.86, 'in', {'hips': (-0.14, 0.05, 0.22), 'hrot': (30, 0, -76), 'spine': (12, 0, -8), 'head': (20, 0, -78), 'fr': (0.0, -0.42, 0.24), 'fl': (-0.1, -0.5, 0.18), 'frp': -60, 'flp': -60, 'kr': (0.3, 1, 0.2), 'kl': (-0.1, 1, 0),
                  'w': (-0.24, 0.6, 0.1), 'dir': (0.9, 0.5, 0.0), 'edge': (-0.5, 0.9, 0), 'er': (0.4, 0.3, 1), 'lh': (-0.85, 0.42, 0.14), 'lpalm': (0, 1, 0), 'el': (-0.4, -0.5, 0.6)}),
    (1, 'io', {}),
]
_end = {**STAND, **{k: v for _, _, over in _fall for k, v in over.items()}}
# Chống tay bật dậy, quỳ một gối rồi đứng thẳng.
revive = keys(
    G0,
    (0.42, 'io', {'hips': (0, -0.02, 0.52), 'hrot': (16, 0, 0), 'spine': (18, 0, 0), 'head': (20, 0, 0), 'fr': (0.13, 0.26, 0.1), 'frp': 0, 'fl': (-0.13, -0.36, 0.16), 'flp': -64, 'kr': DEFAULT['kr'], 'kl': DEFAULT['kl'],
                  'w': (0.4, 0.34, 0.86), 'dir': (0.2, 0.5, 0.8), 'edge': STAND['edge'], 'er': STAND['er'], 'lh': (-0.3, 0.3, 0.5), 'el': STAND['el'], 'lpalm': (0.2, 0.6, -0.6)}),
    (0.72, 'io', {'hips': (0, 0, 0.88), 'hrot': (-2, -10, 0), 'spine': (-8, 0, 0), 'head': (-10, 0, 0), 'w': (0.46, 0.2, 1.3), 'lh': (-0.4, 0.12, 1.1), 'fl': (-0.13, -0.16, 0.1), 'flp': 0}),
    (1, 'io', REST), base=_end)

CLIPS = {
    'idle': (90, idle), 'run': (18, run), 'attack1': (22, attack1), 'attack2': (22, attack2), 'attack3': (30, attack3), 'shoot': (26, shoot), 'volley': (28, volley), 'strafe': (36, strafe),
    'throw': (26, throw), 'fend': (30, fend), 'cast': (28, cast), 'dash': (14, dash), 'hurt': (12, hurt), 'dead': (42, keys(*_fall)), 'revive': (40, revive),
}


def make_clips(arm):
    s = HunterSolver(arm)
    for name, (frames, fn) in CLIPS.items():
        s.clip(name, frames, fn)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
