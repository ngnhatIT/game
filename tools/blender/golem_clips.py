"""Động tác của Golem Xương: nặng, lấy đà dài, nện gắt. Clip hành động chạm đòn ở t = 0,45.

w/lh là cổ tay phải/trái; nắm đấm luôn thẳng theo cẳng tay. jaw là độ há hàm.
"""
import math
import random
from mathutils import Matrix, Quaternion
from skeleton import C, DEFAULT, V, Solver, _rot, sample, track

FPS = 15  # game tự chỉnh nhịp clip, chỉ idle chạy theo giây thật; ít khung thì nhẹ file
CHUNKS = {}  # {xương: đỉnh ở tư thế nghỉ}, golem.py điền trước khi dựng clip

STAND = {**DEFAULT, 'hips': (0, -0.05, 0.65), 'hrot': (6, 8, 0), 'spine': (12, -6, 0), 'head': (4, 0, 0), 'jaw': 4,
         'w': (0.6, 0.2, 0.56), 'lh': (-0.62, 0.1, 0.58), 'er': (1, -0.7, 0.1), 'el': (-1, -0.7, 0.1),
         'fr': (0.27, -0.1, 0.12), 'fl': (-0.26, 0.12, 0.12), 'fry': 24, 'fly': -18, 'kr': (0.5, 1, 0), 'kl': (-0.5, 1, 0)}
STANCE, REACH = 0.4, 0.74  # stride trong defs/golem.js = 5 * STANCE / (REACH * scale)
clamp = lambda x: max(0, min(1, x))
smooth = lambda x: x * x * (3 - 2 * x)


class GolemSolver(Solver):
    loose = False  # clip tan rã: mọi xương đều có khóa vị trí

    def solve(self, P):
        G = super().solve(P)
        turn = Matrix.Rotation(-math.radians(P['turn']), 3, 'Z')
        for s, at in (('R', 'w'), ('L', 'lh')):
            aim = turn @ C(P[at]) + V((0, 0, P['lift']))
            clav = self.attach(G, f'clav_{s}')
            q = (clav.to_3x3() @ V((0, 1, 0))).rotation_difference(aim - clav.translation)
            self.place(G, f'clav_{s}', Quaternion().slerp(q, 0.22).to_matrix() @ clav.to_3x3())
            self.limb(G, f'arm_{s}', f'fore_{s}', aim, turn @ C(P['e' + s.lower()]))
            for n in ('hand', 'pad', 'guard', 'rib'):
                G[f'{n}_{s}'] = self.attach(G, f'{n}_{s}')
        for n in ('weapon', 'core', 'hump'):
            G[n] = self.attach(G, n)
        self.place(G, 'jaw', G['head'].to_3x3() @ self.rest['head'].to_3x3().inverted() @ _rot(P['jaw'], 0, 0) @ self.rest['jaw'].to_3x3())
        return G

    def key(self, G, frame):
        super().key(G, frame)
        self.low = min(self.low, min((G[n] @ v).z for n, vs in self.local.items() for v in vs))
        if self.loose:
            for n, m in G.items():
                p = self.parent[n]
                pb = self.arm.pose.bones[n]
                pb.location = ((G[p] @ self.rest[p].inverted() @ self.rest[n]) if p else self.rest[n]).inverted() @ m.translation
                pb.keyframe_insert('location', frame=frame)


def keys(ks, base=STAND):
    tr = track(base, [(0, 'lin', {})] + ks)
    return lambda t: sample(tr, t)


def idle(t):
    s, c = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi)
    return {**STAND, 'hips': (0.018 * s, -0.05, 0.645 + 0.012 * c), 'spine': (13 - 4 * c, -6 + 2 * s, 2 * s), 'head': (4 + 2 * c, 8 * s, 0), 'jaw': 5 - 4 * c,
            'w': (0.61 + 0.01 * c, 0.2 + 0.02 * s, 0.56 + 0.022 * c), 'lh': (-0.63 - 0.01 * c, 0.1 + 0.02 * s, 0.58 + 0.022 * c)}


def run(t):
    a = t * 2 * math.pi

    def foot(ph, side):
        x = ph % 1
        if x < STANCE:  # chạm đất: lùi đều đúng tốc độ chạy nên không trượt
            k = x / STANCE
            up = max(0, k - 0.65) / 0.35
            return (side * 0.21, 0.36 - REACH * k, 0.12 + 0.1 * up), 8 * max(0, 1 - k * 5) - 36 * up
        k = (x - STANCE) / (1 - STANCE)
        e = smooth(k)
        return (side * (0.21 + 0.05 * math.sin(k * math.pi)), 0.36 - REACH * (1 - e), 0.22 - 0.1 * k + 0.16 * math.sin(k * math.pi)), -36 + 44 * e
    (fr, frp), (fl, flp) = foot(t, 1), foot(t + 0.5, -1)
    s, c = math.sin(a), math.cos(a)
    drop = math.cos(2 * a - 0.9)
    return {**STAND, 'hips': (0.03 * s, 0, 0.61 - 0.03 * drop), 'hrot': (16, 10 * c, 5 * s), 'spine': (18 + 4 * drop, -20 * c, -6 * s), 'head': (8, 0, 0), 'jaw': 10 + 5 * drop,
            'fr': fr, 'fl': fl, 'frp': frp, 'flp': flp, 'fry': 8, 'fly': -8,
            'w': (0.56, 0.32 - 0.4 * c, 0.66 + 0.1 * abs(c)), 'lh': (-0.56, 0.32 + 0.4 * c, 0.66 + 0.1 * abs(c))}


BACK = dict(STAND)
# Móc phải: vặn người ra sau rồi tống nắm đấm xuống trước mặt.
attack = keys([
    (0.22, 'io', {'hips': (0.05, -0.12, 0.6), 'hrot': (4, 34, 0), 'spine': (2, 32, 6), 'head': (6, -4, 0), 'w': (0.72, -0.3, 1.5), 'lh': (-0.4, 0.46, 0.9), 'er': (1, -0.6, -0.4), 'jaw': 14}),
    (0.36, 'io', {'hrot': (2, 40, 0), 'spine': (-2, 38, 8), 'w': (0.68, -0.34, 1.62), 'fl': (-0.26, 0.24, 0.24), 'flp': 12}),
    (0.45, 'in', {'hips': (-0.02, 0.12, 0.55), 'hrot': (18, -18, 0), 'spine': (24, -22, 0), 'head': (12, 4, 0), 'w': (0.06, 0.88, 0.66), 'lh': (-0.68, -0.12, 0.78), 'er': (1, 0, 0.3), 'fl': (-0.26, 0.36, 0.12), 'flp': 0, 'fr': (0.28, -0.2, 0.16), 'frp': -20, 'jaw': 26}),
    (0.54, 'out', {'hrot': (18, -28, 0), 'spine': (26, -32, 0), 'w': (-0.14, 0.84, 0.56)}),
    (0.66, 'io', {'w': (-0.12, 0.82, 0.56)}),
    (1, 'io', BACK),
])
# Giơ hai nắm đấm quá đầu, nện sập nền.
slam = keys([
    (0.12, 'io', {'hips': (0, -0.06, 0.55), 'spine': (26, 0, 0), 'hrot': (12, 0, 0), 'w': (0.5, 0.34, 0.6), 'lh': (-0.5, 0.34, 0.6)}),
    (0.32, 'out', {'hips': (0, -0.08, 0.68), 'hrot': (-8, 0, 0), 'spine': (-20, 0, 0), 'head': (-14, 0, 0), 'w': (0.24, 0.02, 1.98), 'lh': (-0.24, 0.02, 1.98), 'er': (1, 0.5, 0), 'el': (-1, 0.5, 0), 'jaw': 22}),
    (0.38, 'io', {'spine': (-25, 0, 0), 'w': (0.24, -0.08, 1.96), 'lh': (-0.24, -0.08, 1.96), 'fl': (-0.26, 0.16, 0.2), 'flp': 8}),
    (0.42, 'in', {'hips': (0, 0.06, 0.6), 'hrot': (12, 0, 0), 'spine': (14, 0, 0), 'head': (4, 0, 0), 'w': (0.2, 0.74, 1.24), 'lh': (-0.2, 0.74, 1.24), 'fl': (-0.27, 0.3, 0.12), 'flp': 0}),
    (0.45, 'lin', {'hips': (0, 0.08, 0.46), 'hrot': (24, 0, 0), 'spine': (30, 0, 0), 'head': (4, 0, 0), 'w': (0.21, 1.0, 0.3), 'lh': (-0.21, 1.0, 0.3), 'er': (1, 0, 0.3), 'el': (-1, 0, 0.3), 'fr': (0.28, -0.18, 0.15), 'frp': -16, 'jaw': 30}),
    (0.52, 'out', {'hips': (0, 0.08, 0.475), 'spine': (27, 0, 0)}),
    (0.68, 'io', {'hips': (0, 0.08, 0.465), 'spine': (30, 0, 0), 'jaw': 12}),
    (1, 'io', BACK),
])
# Ôm lõi rồi bung hai tay gầm.
nova = keys([
    (0.3, 'out', {'hips': (0, -0.04, 0.54), 'hrot': (14, 0, 0), 'spine': (32, 0, 0), 'head': (28, 0, 0), 'w': (0.3, 0.56, 0.92), 'lh': (-0.3, 0.56, 0.92), 'er': (1, 0, 0.2), 'el': (-1, 0, 0.2), 'jaw': 0}),
    (0.38, 'io', {'hips': (0, -0.04, 0.52), 'spine': (35, 0, 0)}),
    (0.45, 'in', {'hips': (0, 0.03, 0.67), 'hrot': (-6, 0, 0), 'spine': (-18, 0, 0), 'head': (-24, 0, 0), 'w': (0.94, 0.1, 1.1), 'lh': (-0.94, 0.1, 1.1), 'er': (0.3, -1, -0.6), 'el': (-0.3, -1, -0.6), 'jaw': 34}),
    (0.72, 'io', {'spine': (-22, 0, 0), 'head': (-28, 0, 0), 'w': (0.95, 0.02, 1.14), 'lh': (-0.95, 0.02, 1.14)}),
    (1, 'io', BACK),
])
# Quét ngang cả hai tay từ phải sang trái.
cleave = keys([
    (0.3, 'out', {'hips': (0.06, -0.06, 0.56), 'hrot': (8, 42, 0), 'spine': (12, 42, 4), 'head': (6, 6, 0), 'w': (0.84, -0.4, 0.96), 'lh': (0.2, 0.62, 0.94), 'er': (0.8, -0.4, 0.6), 'el': (-0.6, 0.6, 0.5), 'fry': 44, 'jaw': 12}),
    (0.37, 'io', {'hrot': (8, 46, 0), 'spine': (12, 46, 4)}),
    (0.45, 'in', {'hips': (-0.02, 0.05, 0.53), 'hrot': (14, -4, 0), 'spine': (20, -4, 0), 'w': (0.42, 0.8, 0.86), 'lh': (-0.72, 0.5, 0.9), 'er': (1, 0, 0.5), 'el': (-1, 0, 0.5), 'jaw': 28}),
    (0.56, 'out', {'hips': (-0.06, 0.04, 0.55), 'hrot': (12, -40, 0), 'spine': (16, -44, -4), 'w': (-0.36, 0.76, 0.9), 'lh': (-0.82, -0.42, 0.96), 'el': (-0.8, -0.4, 0.6), 'fry': 14, 'fr': (0.28, -0.14, 0.16), 'frp': -20}),
    (0.7, 'io', {'spine': (18, -47, -4)}),
    (1, 'io', BACK),
])
hurt = keys([(0.25, 'out', {'hips': (0, -0.1, 0.63), 'hrot': (-4, 14, 3), 'spine': (-4, 14, 6), 'head': (-8, 16, 6), 'jaw': 22, 'w': (0.66, 0.1, 0.7), 'lh': (-0.68, 0.1, 0.74)}), (1, 'io', BACK)])
buckle = keys([(0.12, 'out', {'hips': (0, -0.08, 0.62), 'spine': (-8, 6, 4), 'head': (-20, 10, 6), 'jaw': 30}), (0.3, 'in', {'hips': (0, 0, 0.48), 'hrot': (14, 0, 0), 'spine': (24, 0, 0), 'head': (24, 0, 0), 'w': (0.56, 0.4, 0.5), 'lh': (-0.56, 0.36, 0.5)})])
rise = keys([(0.8, 'lin', {}), (0.9, 'out', {'hips': (0, -0.04, 0.67), 'hrot': (0, 0, 0), 'spine': (-10, 0, 0), 'head': (-18, 0, 0), 'jaw': 28, 'w': (0.74, 0.12, 0.72), 'lh': (-0.74, 0.12, 0.72)}), (1, 'io', dict(STAND))],
            {**STAND, 'hips': (0, -0.02, 0.58), 'spine': (22, 0, 0), 'head': (20, 0, 0)})


class Rubble:
    """Chỗ nằm của từng khối xương khi tan rã: vòng quanh gốc, úp theo mặt dẹt nhất, tựa đúng mặt đất."""

    def __init__(self, solver):
        rnd = random.Random(11)
        self.mid, self.quat, self.spot = {}, {}, {}
        self.local = solver.local
        for i, (n, vs) in enumerate(sorted(self.local.items())):
            self.mid[n] = sum(vs, V()) / len(vs)
            best = None
            for _ in range(40):
                q = Quaternion([rnd.gauss(0, 1) for _ in range(4)]).normalized()
                zs = [(q @ v).z for v in vs]
                # Vai, gù và sọ có mặt trong rỗng nên phải nằm ngửa mặt đẹp lên.
                face = (q @ (solver.rest[n].to_3x3().inverted() @ V((0, 0, 1)))).z if n[:3] in ('pad', 'hum', 'hea') else 1
                cost = max(zs) - min(zs) + (0 if face > 0.6 else 9)
                if best is None or cost < best[0]:
                    best = cost, q
            self.quat[n] = best[1]
            a, r = i * 2.4, 0.08 + 0.72 * math.sqrt((i + 0.5) / len(self.local))
            self.spot[n] = V((math.cos(a) * r, math.sin(a) * r, 0)) * (n != 'core')  # lõi nằm giữa đống xương

    def under(self, n, q):
        """Độ cao tâm khối để điểm thấp nhất vừa chạm đất."""
        return -min((q @ (v - self.mid[n])).z for v in self.local[n])

    def put(self, G, n, q, c):
        m = q.to_matrix().to_4x4()
        m.translation = c - q @ self.mid[n]
        G[n] = m


def make_clips(arm):
    s = GolemSolver(arm)
    s.local = {n: [s.rest[n].inverted() @ v for v in vs] for n, vs in CHUNKS.items()}
    rubble = Rubble(s)
    height = {n: (s.rest[n] @ rubble.mid[n]).z for n in s.local}
    top = max(height.values())
    pose = s.solve

    def dead(P):
        t, G = P['t'], pose(P)
        for n in s.local:
            x = clamp((t - 0.22 - 0.2 * (1 - height[n] / top)) / 0.5)  # đầu và vai rơi trước
            if x <= 0:
                continue
            fall = min(1, x / 0.62)
            q = G[n].to_quaternion().slerp(rubble.quat[n], smooth(fall))
            c, low = G[n] @ rubble.mid[n], rubble.under(n, q)
            hop = 0.07 * math.sin((x - 0.62) / 0.38 * math.pi) if x > 0.62 else 0
            z = c.z + (low - c.z) * fall ** 2.2
            c = c.lerp(rubble.spot[n], 1 - (1 - x) ** 1.8)
            rubble.put(G, n, q, V((c.x, c.y, max(z, low) + hop)))
        return G

    def revive(P):
        t, G = P['t'], pose(P)
        for n in s.local:
            x = smooth(clamp((t - 0.14 - 0.36 * height[n] / top) / 0.3))  # ráp từ chân lên
            if x >= 1:
                continue
            q = rubble.quat[n].slerp(G[n].to_quaternion(), x)
            low, goal = rubble.under(n, q), G[n] @ rubble.mid[n]
            spot = rubble.spot[n] * 1.25
            swirl = Matrix.Rotation(1.6 * math.sin(x * math.pi) * (1 - x), 3, 'Z')
            c = swirl @ V((spot.x, spot.y, 0)).lerp(V((goal.x, goal.y, 0)), x)
            z = low + (goal.z - low) * x + 0.3 * math.sin(x * math.pi)
            sunk = (1 - smooth(clamp(t / 0.16))) * (2 * low + 0.1)  # ban đầu còn vùi dưới đất
            rubble.put(G, n, q, V((c.x, c.y, z - sunk)))
        return G

    clips = {'idle': (40, idle), 'run': (20, run), 'attack1': (40, attack), 'slam': (40, slam), 'nova': (40, nova), 'cleave': (40, cleave), 'hurt': (10, hurt),
             'dead': (28, lambda t: {**buckle(t), 't': t}, dead), 'revive': (28, lambda t: {**rise(t), 't': t}, revive)}
    for name, (frames, fn, *solve) in clips.items():
        s.solve, s.loose, s.low = (solve or [pose])[0], bool(solve), 9
        s.clip(name, frames, fn)
        print(f'{name}: điểm thấp nhất {s.low:.3f}')
        assert s.low > -0.05 or name == 'revive', f'{name} xuyên đất'
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
