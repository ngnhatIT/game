"""Động tác của Xạ Thủ Xương. Tên rời dây ở t = 0.45."""
import math
from skeleton import C, DEFAULT, V, Solver
from skelet_clips import fall, idle, keys, rise, run

# draw: 0 dây nghỉ, 1 dây theo tay trái; ar: có tên trên dây hay không. stride dùng chung với Lính Xương.
B = {**DEFAULT, 'hips': (0, -0.02, 0.88), 'hrot': (6, -26, 0), 'spine': (12, -12, 0), 'head': (6, 0, 0), 'draw': 0.0, 'ar': 1.0,
     'w': (0.3, 0.4, 1.06), 'dir': (-0.42, 0.1, 0.9), 'edge': (0.12, 1, 0), 'lh': (0.16, 0.2, 1.06), 'lpalm': (0.2, 0.2, -1), 'el': (-1, -0.5, -0.1), 'er': (1, -0.3, -0.5),
     'fr': (0.13, 0.16, 0.1), 'fl': (-0.15, -0.16, 0.1), 'fry': 6, 'fly': -46}


class BowSolver(Solver):
    def solve(self, P):
        G = super().solve(P)
        m = self.attach(G, 'nock')
        rest = m.translation.copy()
        pull = G['hand_L'] @ V((0, 0.075, 0))
        at = rest.lerp(pull, P['draw'])
        self.place(G, 'nock', m.to_3x3(), at)
        fwd = (G['weapon'].to_3x3() @ self.rest['weapon'].to_3x3().inverted() @ C((0, 1, 0))).normalized()
        aim = (rest + fwd * 0.24 - at).normalized()  # tên luôn gác qua tay cầm cung
        self.place(G, 'arrow', fwd.rotation_difference(aim).to_matrix() @ m.to_3x3(), at if P['ar'] > 0.5 else V((0, 0, -4)))
        return G

    def key(self, G, frame):
        super().key(G, frame)
        for n in ('nock', 'arrow'):
            pb = self.arm.pose.bones[n]
            pb.location = self.attach(G, n).inverted() @ G[n].translation
            pb.keyframe_insert('location', frame=frame)


AIM = {'hips': (0, 0.0, 0.87), 'hrot': (0, -52, 0), 'spine': (-2, -30, 0), 'head': (4, 0, -6), 'w': (0.06, 0.72, 1.46), 'dir': (-0.2, 0.0, 1), 'edge': (0, 1, 0), 'fr': (0.12, 0.26, 0.1), 'fl': (-0.16, -0.24, 0.1)}
shoot = keys(B,
    (0.08, 'io', {'draw': 1.0, 'lh': (0.2, 0.22, 1.12)}),
    (0.3, 'io', {**AIM, 'lh': (0.02, 0.06, 1.47), 'el': (-0.4, -1, 0.25)}),
    (0.44, 'lin', {'lh': (0.0, 0.0, 1.475), 'spine': (-4, -32, 0)}),
    (0.449, 'lin', {'ar': 1.0}),
    (0.45, 'lin', {'draw': 0.0, 'ar': 0.0}),
    (0.52, 'out', {'lh': (-0.2, -0.24, 1.42), 'w': (0.06, 0.74, 1.4), 'dir': (-0.3, 0.2, 1), 'spine': (4, -26, 0)}),
    (0.7, 'io', {**{k: B[k] for k in ('hips', 'hrot', 'w', 'dir', 'edge')}, 'spine': (4, 4, 0), 'lh': (-0.2, -0.16, 1.72), 'el': (-1, -0.2, 0.6)}),
    (0.92, 'io', {'lh': (0.14, 0.22, 1.1), 'el': B['el'], 'spine': B['spine']}),
    (0.93, 'lin', {'ar': 1.0}))

CLIPS = {
    'idle': (48, idle(B)),
    'run': (18, run(B, 20, lambda s, c: {'hrot': (10, -14 + 6 * c, 3 * s), 'w': (0.36, 0.34 - 0.05 * c, 1.04), 'dir': (-0.6, 0.35, 0.72), 'lh': (0.1, 0.24 - 0.05 * c, 1.08)})),
    'shoot': (30, shoot),
    'hurt': (10, keys(B, (0.25, 'out', {'hips': (0.02, -0.14, 0.84), 'hrot': (-8, -6, 0), 'spine': (-14, 10, 8), 'head': (-16, 26, 18), 'lh': (-0.34, 0.2, 1.3), 'w': (0.42, 0.28, 1.1)}))),
    'dead': (28, fall(B, {'ar': 0.0, 'lh': (-0.62, -0.72, 0.1), 'lpalm': (-0.3, -1, 0), 'el': (-1, 0, 0.2), 'er': (1, 0, 0.2), 'w': (0.56, -0.35, 0.06), 'dir': (0.35, 1, 0.0), 'edge': (1, -0.35, 0)})),
    'revive': (30, rise(B, {'lift': -2.9, 'w': (0.3, 0.3, 1.45), 'dir': (0, 0.05, 1), 'lh': (-0.2, 0.3, 1.2), 'head': (-14, 0, 0)},
                        {'w': (0.4, 0.5, 0.5), 'dir': (0.3, 0.8, 0.6), 'edge': (0.8, -0.3, 0), 'lh': (-0.36, 0.45, 0.28), 'lpalm': (0, -0.3, -1)})),
}


def make_clips(arm):
    s = BowSolver(arm)
    for name, (frames, fn) in CLIPS.items():
        s.clip(name, frames, fn)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
