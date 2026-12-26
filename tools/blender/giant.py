"""Phần chung của hai boss vùng: bỏ xương vải, tay dài hơn người, và các xương phụ cử động theo công thức."""
import math
from mathutils import Matrix, Quaternion
import skeleton
from skeleton import C, V, Solver, _rot, sample, track

for n in [n for n in skeleton.JOINTS if n.startswith(('coat', 'cape'))]:
    del skeleton.JOINTS[n], skeleton.SEGS[n]


def body(shape, extra):
    """shape: {xương: (đầu, cuối)}; extra: {xương: (cha, đầu, cuối)}. Gọi trước khi import kit."""
    for n, (parent, h, t) in extra.items():
        skeleton.JOINTS[n] = (parent, h, t)
    skeleton.reshape(shape | {n: (h, t) for n, (_, h, t) in extra.items()})


def keys(base, ks):
    tr = track(base, [(0, 'lin', {})] + ks)
    return lambda t: sample(tr, t)


def shake(P, t, amp=1.0):
    """Rung người khi gầm."""
    k = amp * math.sin(min(1, max(0, (t - 0.42) / 0.42)) * math.pi)
    p, y, r = P['spine']
    h = P['head']
    return {**P, 'spine': (p, y + 2.2 * k * math.sin(t * 95), r + 1.5 * k * math.sin(t * 71)), 'head': (h[0] + 3 * k * math.sin(t * 83), h[1] + 7 * k * math.sin(t * 24), h[2])}


class BruteSolver(Solver):
    """w/lh là cổ tay phải/trái; cr/cl gập bàn tay (độ). extra(P) trả {xương: (cúi, xoay, nghiêng)} hoặc thêm phần tử thứ tư là tỉ lệ."""

    def __init__(self, arm, extra, finger):
        super().__init__(arm)
        self.extra, self.finger = extra, finger  # finger: từ cổ tay tới đầu ngón

    def solve(self, P):
        G = super().solve(P)
        self.miss = 0
        turn = Matrix.Rotation(-math.radians(P['turn']), 3, 'Z')
        for s, at in (('R', 'w'), ('L', 'lh')):
            aim = turn @ C(P[at]) + V((0, 0, P['lift']))
            clav = self.attach(G, f'clav_{s}')
            q = (clav.to_3x3() @ V((0, 1, 0))).rotation_difference(aim - clav.translation)
            self.place(G, f'clav_{s}', Quaternion().slerp(q, 0.2).to_matrix() @ clav.to_3x3())
            self.limb(G, f'arm_{s}', f'fore_{s}', aim, turn @ C(P['e' + s.lower()]))
            hand = self.attach(G, f'hand_{s}')
            # Gập quanh trục ngang của thân, ngón chúc xuống khi góc dương.
            axis = turn @ V((1, 0, 0))
            a, tip = P.get('c' + s.lower(), 0), hand.to_3x3() @ V((0, self.finger, 0))
            # Ngón sắp xuyên đất thì ngửa bàn tay ra trước cho tới khi nằm trên mặt đất.
            while hand.translation.z - P['lift'] + (Matrix.Rotation(math.radians(a), 3, axis) @ tip).z < 0.03 and a > -110:
                a -= 5
            self.place(G, f'hand_{s}', Matrix.Rotation(math.radians(a), 3, axis) @ hand.to_3x3())
        G['weapon'] = self.attach(G, 'weapon')
        if 'base' in self.rest:  # đế nằm yên trên đất dù thân ngả nghiêng
            at = G['hips'].translation - self.rest['hips'].translation
            self.place(G, 'base', turn @ _rot(0, P['hrot'][1] * 0.5, 0) @ self.rest['base'].to_3x3(), self.rest['base'].translation + V((at.x, at.y, P['lift'])))
        self.scale = {}
        ex = self.extra(P)
        for n, p in skeleton.JOINTS.items():
            if n in G and n not in ex:
                continue
            a = ex.get(n, (0, 0, 0))
            base = self.attach(G, n).to_3x3()
            # Góc tính theo hệ của xương cha ở tư thế nghỉ, tức theo trước, phải, lên của nhân vật.
            pr = G[p[0]].to_3x3() @ self.rest[p[0]].to_3x3().inverted()
            self.place(G, n, pr @ _rot(*a[:3]) @ pr.inverted() @ base)
            if len(a) > 3:
                self.scale[n] = a[3]
        return G

    def key(self, G, frame):
        super().key(G, frame)
        if 'base' in G:
            pb = self.arm.pose.bones['base']
            pb.location = (self.attach(G, 'base').inverted() @ G['base']).translation
            pb.keyframe_insert('location', frame=frame)
        for n, k in self.scale.items():
            pb = self.arm.pose.bones[n]
            pb.scale = (k, k, k)
            pb.keyframe_insert('scale', frame=frame)


def make(arm, clips, extra, finger):
    s = BruteSolver(arm, extra, finger)
    for name, (frames, fn) in clips.items():
        s.clip(name, frames, lambda t: {**fn(t), 't': t, 'name': name})
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
