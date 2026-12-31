"""Động tác của Nữ Chiến Binh: cung ở tay phải, tay trái kéo dây; đâm và ném thì cất cung ra sau lưng, rút lao bằng tay phải. Tên rời dây, lao rời tay ở t = 0.45."""
import math
from mathutils import Matrix
from skeleton import C, DEFAULT, V, Solver, sample, track

# draw: 0 dây nghỉ, 1 dây theo tay trái; ar: có tên trên dây; vib: dây và cánh cung rung sau khi buông.
# lan: lao trong tay phải, chỉ theo dir (0 là đeo lưng); bk: cung ở sau lưng.
STAND = {**DEFAULT, 'draw': 0.0, 'ar': 0.0, 'vib': 0.0, 'lan': 0.0, 'bk': 0.0,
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
        body = G['chest'] @ self.rest['chest'].inverted()
        turn, palm, spear = body.to_3x3(), G['weapon'].translation.copy(), G['weapon'].to_3x3() @ V((0, 1, 0))

        def lay(name, axis, d, at):
            self.place(G, name, C(axis).rotation_difference(d).to_matrix() @ self.rest[name].to_3x3(), at)
        if P['bk'] > 0.5:
            d, e = turn @ C((-0.5, 0, 0.87)), turn @ C((0, 1, 0))
            self.place(G, 'weapon', Matrix((d.cross(e), d, e)).transposed(), body @ C((0.02, -0.36, 1.27)))
        lay('lance', (0, 1, 0), spear if P['lan'] > 0.5 else turn @ C((0.56, -0.06, 0.83)), palm if P['lan'] > 0.5 else body @ C((0.03, -0.3, 1.2)))
        m = self.attach(G, 'nock')
        rest = m.translation.copy()
        hand = G['hand_L'] @ V((0, 0.075, 0))
        shake = P['vib'] * math.sin(P['vib'] * 45)
        at = rest.lerp(hand, P['draw']) + G['weapon'].to_3x3() @ V((0, 0, 0.06 * shake))
        # Kéo dây tới đâu cánh cung cong tới đó, buông ra thì bật quá đà rồi rung.
        pull = math.radians(25 * min(1, (at - rest).length / 0.6) * P['draw'] - 13 * shake)
        side = G['weapon'].to_3x3() @ V((1, 0, 0))
        for n, k in (('bend_U', -1), ('bend_D', 1)):
            self.place(G, n, Matrix.Rotation(k * pull, 3, side) @ self.attach(G, n).to_3x3())
        self.place(G, 'nock', m.to_3x3(), at)
        fwd = (G['weapon'].to_3x3() @ self.rest['weapon'].to_3x3().inverted() @ C((0, 1, 0))).normalized()
        aim = (rest + fwd * 0.18 - at).normalized()  # tên luôn gác qua tay cầm cung
        self.place(G, 'arrow', fwd.rotation_difference(aim).to_matrix() @ m.to_3x3(), at)
        self.nocked = P['ar'] >= 0.5
        return G

    def key(self, G, frame):
        super().key(G, frame)
        for n in ('nock', 'arrow', 'lance'):
            pb = self.arm.pose.bones[n]
            pb.location = self.attach(G, n).inverted() @ G[n].translation
            pb.keyframe_insert('location', frame=frame)
        # Chưa lắp thì tên thu lại bằng không: ống tên mỗi bộ một chỗ nên không có chỗ cất chung.
        pb = self.arm.pose.bones['arrow']
        pb.scale = (1, 1, 1) if self.nocked else (0.001,) * 3
        pb.keyframe_insert('scale', frame=frame)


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


AIM = {'hips': (0, -0.05, 0.86), 'hrot': (-3, -52, 0), 'spine': (-7, -30, 0), 'head': (3, 0, -5), 'w': (0.05, 0.74, 1.46), 'dir': (-0.16, 0.0, 1), 'edge': (0, 1, 0),
       'fr': (0.13, 0.32, 0.1), 'fl': (-0.17, -0.34, 0.1), 'fry': 6, 'fly': -58, 'er': (1, -0.2, -0.3)}
CHEEK = {'lh': (-0.01, 0.03, 1.48), 'el': (-0.4, -1, 0.3), 'lpalm': (0.2, 0.2, -1)}


def loosed(full, a, c, after={}):
    """Buông dây: ngực giật mở, tay kéo văng ra sau, cung chúi tới trong lòng bàn tay rồi thân mới dội lại; tóc và áo choàng ăn theo cú giật."""
    kick = {'hips': plus(a['hips'], (0, 0.13 * full, -0.015)), 'lh': (-0.3 - 0.12 * full, -0.34, 1.46), 'w': plus(a['w'], (0.02, 0.05, -0.05 * full)), 'dir': plus(a['dir'], (-0.1, 0.5 * full, 0)), 'spine': plus(a['spine'], (15 * full, 12 * full, 0)), 'head': plus(a['head'], (-5 * full, 0, 0)), **after}
    return [(0.45, 'lin', {'draw': 0.0, 'ar': 0.0, 'vib': 1.0}), (0.5, 'out', {'vib': 0.72, **kick}),
            (0.6, 'io', {'vib': 0.3, 'spine': plus(kick['spine'], (-9 * full, -5 * full, 0)), 'hips': plus(kick['hips'], (0, -0.05 * full, 0.01)), 'lh': plus(kick['lh'], (0.02, 0.05, -0.12))}), (0.72, 'lin', {'vib': 0.0})]


def shot(full, aim={}, cheek={}, after={}, low={}):
    """Khung chung của mọi phát bắn: rút tên lắp dây, hạ cung vặn vai lấy đà, giương lên vừa kéo vừa xoay vai, buông ngay ở tầm căng nhất."""
    a, c = {**AIM, **aim}, {**CHEEK, **cheek}
    ready = {'hips': plus(a['hips'], (0.02, 0.03, -0.07)), 'hrot': (6, -8, 0), 'spine': (15, 16, 0), 'head': (8, -4, 0), 'w': (0.2, 0.5, 1.02), 'dir': (0.5, 0.12, 0.86), 'edge': (0.1, 1, 0),
             'lh': (0.13, 0.33, 1.05), 'el': (-1, -0.2, -0.3), 'fr': plus(a['fr'], (0, -0.1, 0.06)), 'fl': a['fl'], 'fry': 6, 'fly': -40, **low}
    return keys(
        G0,
        (0.09, 'io', {'draw': 0.0, 'w': (0.22, 0.46, 1.1), 'dir': (0.2, 0.1, 1), 'edge': (0.1, 1, 0), 'lh': (0.1, 0.3, 1.1), 'lpalm': (0.2, 0.2, -1), 'spine': (10, 4, 0)}),
        (0.11, 'lin', {'ar': 1.0, 'draw': 1.0}),
        (0.2, 'out', ready),
        (0.4, 'io', {**a, **c}),
        (0.449, 'lin', {'lh': plus(c['lh'], (-0.02, -0.09 * full, 0.005)), 'hips': plus(a['hips'], (0, -0.06 * full, -0.015)), 'spine': plus(a['spine'], (-5 * full, -6, 0))}),
        *loosed(full, a, c, after),
        (1, 'io', REST))


# Nhịp một: đứng thẳng cao người, chân trước duỗi, khuỷu kéo cao ngang tai.
attack1 = shot(0.8, {'hips': (0, -0.06, 0.91), 'spine': (-6, -30, 3), 'w': (0.05, 0.75, 1.52), 'fr': (0.11, 0.24, 0.1), 'fl': (-0.12, -0.24, 0.1)}, {'lh': (-0.01, 0.0, 1.55), 'el': (-0.4, -0.8, 0.8)})
# Nhịp hai: bước ngang xoạc rộng, đổ người sang phải, cung nằm ngang tầm hông; buông xong tay kéo quạt vút lên cao.
SIDE = {'hips': (0.12, 0.0, 0.62), 'hrot': (6, -14, 10), 'spine': (12, -16, 26), 'head': (4, 8, -22), 'w': (0.3, 0.6, 0.98), 'dir': (1, 0.0, -0.12), 'er': (0.6, -0.3, 1),
        'fr': (0.44, 0.1, 0.1), 'fry': 42, 'kr': (0.8, 1, 0), 'fl': (-0.4, -0.12, 0.1), 'fly': -40, 'kl': (-0.5, 1, 0)}
attack2 = keys(
    G0,
    (0.09, 'io', {'hips': (0.1, 0.02, 0.8), 'spine': (12, 10, 10), 'draw': 0.0, 'w': (0.36, 0.44, 1.0), 'dir': (0.9, 0.1, 0.4), 'edge': (0, 1, 0), 'lh': (0.2, 0.32, 1.0), 'lpalm': (0.2, 0.2, -1),
                  'fr': (0.42, 0.14, 0.2), 'fl': (-0.24, -0.12, 0.1), 'kr': SIDE['kr'], 'kl': SIDE['kl']}),
    (0.11, 'lin', {'ar': 1.0, 'draw': 1.0}),
    # Dồn người sang trái, cung kéo về hông rồi mới quật cả thân sang phải.
    (0.2, 'out', {'hips': (-0.12, 0.02, 0.74), 'hrot': (4, 16, -6), 'spine': (14, 24, -14), 'head': (4, -14, 6), 'w': (0.2, 0.42, 0.96), 'dir': (0.75, 0.1, 0.6), 'lh': (0.1, 0.24, 0.98), 'fr': (0.34, 0.12, 0.17), 'fl': (-0.36, -0.12, 0.1)}),
    (0.39, 'io', {**SIDE, 'lh': (0.1, -0.02, 1.08), 'el': (-0.9, -0.6, 0.6)}),
    (0.449, 'lin', {'lh': (0.05, -0.1, 1.1), 'hips': (0.2, -0.04, 0.62)}),
    *loosed(0.8, SIDE, {}, {'hips': (0.2, 0.06, 0.64), 'lh': (-0.5, -0.12, 1.62), 'el': (-1, -0.4, 0.2), 'spine': (4, -4, 30), 'dir': (0.9, 0.35, -0.3)}),
    (1, 'io', {**REST, 'kr': DEFAULT['kr'], 'kl': DEFAULT['kl']}))
# Nhịp ba: xoay trọn một vòng trên không, đáp xoạc rộng rồi buông cả người theo tên.
_a3 = {**AIM, 'hips': (0, -0.1, 0.76), 'hrot': (-6, -60, 0), 'spine': (-14, -30, 0), 'head': (6, 0, -8), 'w': (0.05, 0.66, 1.46), 'dir': (-0.3, 0.0, 1), 'fr': (0.14, 0.46, 0.1), 'fl': (-0.2, -0.5, 0.12), 'flp': -20, 'turn': -360.0}
_c3 = {**CHEEK, 'lh': (-0.06, -0.14, 1.48), 'el': (-0.5, -1, 0.5)}
attack3 = keys(
    G0,
    (0.09, 'io', {'turn': -24.0, 'hips': (0, 0, 0.78), 'hrot': (8, 0, 0), 'spine': (14, 14, 0), 'w': (0.26, 0.4, 1.16), 'dir': (0.1, 0.3, 1), 'edge': (0.1, 1, 0), 'lh': (0.12, 0.26, 1.14), 'lpalm': (0.2, 0.2, -1)}),
    (0.11, 'lin', {'ar': 1.0, 'draw': 1.0}),
    (0.22, 'lin', {'turn': -205.0, 'hips': (0, 0, 1.1), 'hrot': (-4, -30, 0), 'spine': (-4, -16, 0), 'w': (0.18, 0.56, 1.52), 'lh': (0.04, 0.16, 1.5), 'el': (-0.6, -1, 0.3), 'fr': (0.14, 0.2, 0.46), 'frp': -30, 'fl': (-0.14, -0.26, 0.56), 'flp': -64}),
    (0.32, 'out', {**_a3, **_c3, 'frp': 0}),
    (0.449, 'lin', {'lh': plus(_c3['lh'], (-0.01, -0.07, 0.01)), 'hips': plus(_a3['hips'], (0, -0.05, -0.02)), 'spine': plus(_a3['spine'], (-4, -4, 0))}),
    *loosed(1.3, _a3, _c3, {'hips': (0, 0.12, 0.8), 'dir': (0.3, 0.7, 0.8), 'w': (0.24, 0.62, 1.26)}),
    (1, 'io', {**REST, 'turn': -360.0}))
shoot = shot(1.1, {'hips': (0, -0.03, 0.85), 'fr': (0.13, 0.32, 0.1), 'fl': (-0.17, -0.32, 0.1)}, {'lh': (-0.03, -0.03, 1.48)})
# Bắn cầu vồng: ngửa người, mũi tên chỉ lên trời.
volley = shot(1.0, {'hips': (0, -0.04, 0.86), 'spine': (-20, -28, 0), 'head': (-34, 0, -6), 'w': (0.05, 0.42, 1.83), 'dir': (-0.12, -0.8, 0.6), 'edge': (0, 0.6, 0.8), 'fl': (-0.17, -0.3, 0.1)},
              {'lh': (-0.05, -0.1, 1.4), 'el': (-0.5, -0.9, -0.3)}, {'lh': (-0.34, -0.3, 1.22), 'dir': (-0.2, -0.7, 0.7)})
# Quỳ một gối trụ người, bắn liền ba phát dây rung.
_st = [G0, (0.09, 'io', {'w': (0.2, 0.46, 1.1), 'dir': (-0.12, 0.1, 1), 'edge': (0.1, 1, 0), 'lh': (0.08, 0.3, 1.1), 'lpalm': (0.2, 0.2, -1)}), (0.11, 'lin', {'ar': 1.0, 'draw': 1.0})]
_low = {**AIM, 'hips': (0, -0.04, 0.6), 'w': (0.05, 0.74, 1.2), 'fr': (0.13, 0.36, 0.1), 'fl': (-0.14, -0.34, 0.14), 'flp': -60, 'fly': -20, 'kl': (-0.3, 1, -0.4)}
for i, t0 in enumerate((0.3, 0.5, 0.7)):
    _st += [(t0, 'out', {**_low, 'lh': (-0.02, 0.02, 1.2), 'el': (-0.5, -1, 0.2), 'draw': 1.0, 'ar': 1.0, 'vib': 0.0}), (t0 + 0.149, 'lin', {'lh': (-0.03, -0.02, 1.2)}), (t0 + 0.15, 'lin', {'draw': 0.0, 'ar': 0.0, 'vib': 1.0}), (t0 + 0.17, 'out', {'lh': (-0.16, -0.16, 1.2), 'vib': 0.3})]
strafe = keys(*_st, (0.9, 'lin', {'vib': 0.0}), (1, 'io', REST))

# Rút lao: tay phải vòng ra sau vai cất cung, cầm lao kéo lên.
_reach = {'w': (0.24, -0.14, 1.6), 'dir': (0.2, 0.75, 0.6), 'edge': (0, -0.6, 0.8), 'er': (1, 0.2, 0.1)}
# Cất lao, lấy lại cung: để muộn cho lao còn nằm trong tay suốt nhịp thu về.
_swap = [(0.9, 'io', {**_reach, 'hips': (0.02, 0.02, 0.9), 'hrot': STAND['hrot'], 'spine': STAND['spine'], 'free': 1.0, 'lh': (-0.32, 0.12, 1.05)}), (0.91, 'lin', {'lan': 0.0, 'bk': 0.0}), (1, 'io', REST)]

# Phóng lao: vặn người lấy đà, tay trái chỉ đích, chân trái bước tới, quật cả vai.
throw = keys(
    G0,
    (0.1, 'io', {**_reach, 'spine': (-4, 14, 0)}),
    (0.11, 'lin', {'lan': 1.0, 'bk': 1.0}),
    (0.31, 'out', {'hips': (0, -0.14, 0.86), 'hrot': (-6, 40, 0), 'spine': (-14, 30, 8), 'head': (0, 0, 0), 'w': (0.24, -0.34, 1.72), 'dir': (-0.05, 1, 0.12), 'er': (0.9, -0.5, 0.2),
                   'lh': (-0.2, 0.56, 1.5), 'lpalm': (0.2, 0.3, -1), 'el': (-1, -0.2, -0.4), 'fr': (0.15, -0.36, 0.1), 'fry': 50, 'fl': (-0.13, 0.2, 0.18), 'flp': 14, 'fly': -4}),
    (0.449, 'in', {'hips': (0, 0.16, 0.81), 'hrot': (10, -22, 0), 'spine': (15, -28, -6), 'w': (0.12, 0.62, 1.62), 'dir': (-0.02, 1, -0.06), 'er': (1, -0.1, 0.4), 'lh': (-0.34, -0.12, 1.16), 'el': (-1, -0.7, 0),
                   'fl': (-0.13, 0.42, 0.1), 'flp': 0, 'fr': (0.14, -0.36, 0.15), 'frp': -36, 'fry': 20}),
    (0.45, 'lin', {'lan': 0.0}),
    (0.58, 'out', {'spine': (26, -34, -8), 'w': (-0.12, 0.5, 1.02), 'dir': (-0.3, 0.9, -0.3)}),
    (0.68, 'lin', {}),
    *_swap)

# Đâm liên hoàn hai tay: thấp gối, mỗi nhát thu về hông rồi bung cả người.
_coil = {'hips': (0, -0.1, 0.8), 'hrot': (4, 44, 0), 'spine': (4, 22, 0), 'head': (4, 0, 0), 'w': (0.24, -0.26, 1.16), 'dir': (-0.12, 1, 0.06), 'edge': (0, 0, 1), 'er': (1, -0.8, 0.1), 'free': 0.0, 'grip': 0.5, 'el': (-1, -0.2, -0.6),
         'fl': (-0.13, 0.24, 0.1), 'fly': -4, 'fr': (0.16, -0.34, 0.1), 'fry': 56}


def stab(x, z, tilt):
    return {'hips': (0, 0.2, 0.74), 'hrot': (10, -8, 0), 'spine': (12, -12, 0), 'w': (x, 0.44, z), 'dir': (-x * 0.5, 1, tilt), 'grip': 0.24, 'er': (1, -0.3, 0.2), 'fl': (-0.13, 0.52, 0.1), 'fr': (0.16, -0.36, 0.16), 'frp': -40}


_draw = [G0, (0.1, 'io', _reach), (0.11, 'lin', {'lan': 1.0, 'bk': 1.0}), (0.3, 'out', _coil)]
_fd = list(_draw)
for t0, x, z, tilt in ((0.44, 0.1, 1.24, -0.02), (0.57, 0.02, 1.08, 0.14), (0.7, 0.12, 1.4, -0.12)):
    _fd += [(t0, 'in', stab(x, z, tilt)), (t0 + 0.03, 'lin', {})] + ([(t0 + 0.08, 'out', {**_coil, 'w': (0.22, -0.12, 1.2), 'hips': (0, 0.0, 0.78), 'fr': (0.16, -0.4, 0.12)})] if t0 < 0.7 else [])
fend = keys(*_fd, *_swap)
# Một nhát xốc dài: lấy đà sâu, nhoài hết người rồi giữ.
lunge = keys(*_draw, (0.36, 'out', {'hips': (0, -0.18, 0.76), 'spine': (0, 30, 0), 'w': (0.26, -0.36, 1.12)}), (0.45, 'in', {**stab(0.06, 1.18, 0.0), 'hips': (0, 0.28, 0.68), 'fl': (-0.13, 0.62, 0.1), 'fr': (0.16, -0.3, 0.17), 'frp': -46, 'spine': (16, -16, 0)}),
             (0.52, 'out', {'w': (0.06, 0.5, 1.16)}), (0.72, 'lin', {}), *_swap)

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

# Trúng đòn: thân bị vặn ngược, chân sau trượt, rồi thụp xuống giương ngang cánh cung trước mặt như khiên.
hurt = keys(
    G0,
    (0.2, 'out', {'hips': (-0.05, -0.17, 0.84), 'hrot': (-14, 26, -6), 'spine': (-16, 32, -12), 'head': (-16, 34, -12), 'lh': (-0.62, 0.06, 1.42), 'el': (-1, -0.3, 0.4), 'w': (0.52, 0.02, 1.26), 'dir': (0.62, -0.2, 0.75), 'fr': (0.18, 0.2, 0.17), 'frp': 24, 'fl': (-0.2, -0.36, 0.1)}),
    (0.52, 'io', {'hips': (0.02, -0.1, 0.72), 'hrot': (12, -22, 4), 'spine': (12, -16, 0), 'head': (-2, 4, 4), 'w': (0.16, 0.44, 1.3), 'dir': (0.86, 0.1, 0.5), 'edge': (0.1, 1, 0), 'lh': (-0.18, 0.34, 1.16), 'fr': (0.17, 0.26, 0.1), 'frp': 0, 'fl': (-0.2, -0.32, 0.12), 'flp': -20}),
    (0.66, 'lin', {}),
    (1, 'io', REST))
# Gục: lùi loạng choạng, cắm cung xuống đất làm gậy, bám cả hai tay tụt dần theo cán, tay tuột ra rồi mới đổ nghiêng.
_fall = [
    G0,
    (0.13, 'out', {'hips': (0.03, -0.16, 0.86), 'hrot': (-12, 18, 0), 'spine': (-18, 16, 6), 'head': (-22, 14, 8), 'lh': (-0.2, 0.16, 1.24), 'el': (-1, -0.4, 0.2), 'fl': (-0.16, -0.38, 0.1), 'fr': (0.14, 0.16, 0.14)}),
    (0.27, 'in', {'hips': (0, -0.04, 0.7), 'hrot': (14, 0, 0), 'spine': (18, 0, 0), 'head': (12, 0, 0), 'w': (0.12, 0.44, 1.08), 'dir': (0.04, 0.02, 1), 'edge': (0, 1, 0), 'er': (1, -0.4, 0.1), 'lh': (0.08, 0.42, 1.3), 'lpalm': (0.2, 0.3, -1), 'fr': (0.14, 0.2, 0.1), 'fl': (-0.13, -0.42, 0.16), 'flp': -50}),
    (0.42, 'out', {'hips': (0, -0.05, 0.49), 'hrot': (12, 0, 4), 'spine': (22, 0, 4), 'head': (30, -6, 4), 'w': (0.12, 0.42, 1.0), 'lh': (0.06, 0.41, 1.12), 'fl': (-0.13, -0.42, 0.18), 'flp': -70, 'fly': 0}),
    (0.6, 'io', {'hips': (0, -0.06, 0.45), 'spine': (32, 0, 8), 'head': (48, -8, 8), 'lh': (0.04, 0.4, 0.84), 'dir': (0.12, 0.08, 1), 'fr': (0.13, 0.1, 0.12)}),
    (0.88, 'in', {'hips': (-0.14, 0.05, 0.22), 'hrot': (30, 0, -76), 'spine': (12, 0, -8), 'head': (20, 0, -78), 'fr': (0.0, -0.42, 0.24), 'fl': (-0.1, -0.5, 0.18), 'frp': -60, 'flp': -60, 'fry': 0, 'kr': (0.3, 1, 0.2), 'kl': (-0.1, 1, 0),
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
    'throw': (26, throw), 'fend': (30, fend), 'lunge': (28, lunge), 'cast': (28, cast), 'dash': (14, dash), 'hurt': (12, hurt), 'dead': (42, keys(*_fall)), 'revive': (40, revive),
}


def make_clips(arm):
    s = HunterSolver(arm)
    for name, (frames, fn) in CLIPS.items():
        s.clip(name, frames, fn)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
