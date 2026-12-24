"""Bộ xương người dùng chung và bộ giải tư thế (IK hai khúc, hai tay bám vũ khí).

Tư thế viết theo hệ của nhân vật: (r, f, u) = phải, trước, lên; đơn vị mét, góc bằng độ.
"""
import math
import bpy
from mathutils import Matrix, Quaternion, Vector

V = Vector


def C(p):
    """(phải, trước, lên) -> tọa độ Blender."""
    return V((-p[0], -p[1], p[2]))


# tên: (cha, đầu, cuối) theo (r, f, u)
JOINTS = {
    'hips': (None, (0, 0, 0.96), (0, 0, 1.08)),
    'spine': ('hips', (0, 0, 1.08), (0, 0, 1.25)),
    'chest': ('spine', (0, 0, 1.25), (0, -0.01, 1.50)),
    'neck': ('chest', (0, -0.01, 1.50), (0, 0.01, 1.60)),
    'head': ('neck', (0, 0.01, 1.60), (0, 0.02, 1.86)),
}
for s, k in (('R', 1), ('L', -1)):
    JOINTS |= {
        f'clav_{s}': ('chest', (0.04 * k, 0, 1.46), (0.19 * k, -0.01, 1.47)),
        f'arm_{s}': (f'clav_{s}', (0.19 * k, -0.01, 1.47), (0.40 * k, -0.02, 1.27)),
        f'fore_{s}': (f'arm_{s}', (0.40 * k, -0.02, 1.27), (0.59 * k, 0.01, 1.08)),
        f'hand_{s}': (f'fore_{s}', (0.59 * k, 0.01, 1.08), (0.66 * k, 0.02, 1.01)),
        f'thigh_{s}': ('hips', (0.10 * k, 0, 0.94), (0.115 * k, 0.03, 0.51)),
        f'shin_{s}': (f'thigh_{s}', (0.115 * k, 0.03, 0.51), (0.125 * k, -0.02, 0.10)),
        f'foot_{s}': (f'shin_{s}', (0.125 * k, -0.02, 0.10), (0.135 * k, 0.14, 0.03)),
    }
JOINTS['weapon'] = ('hand_R', (0.625, 0.015, 1.045), (0.625, 0.015, 1.345))

# Chuỗi vải: game mô phỏng lò xo lúc chạy. Góc 0 = trước mặt, dương về bên phải nhân vật.
COAT = [28, 80, 140, 220, 280, 332]
COAT_Z = [0.98, 0.72, 0.46, 0.20]
CAPE = [-0.17, 0.0, 0.17]
CAPE_Z = [1.44, 1.08, 0.72, 0.36]


def coat_point(deg, z, grow=0.0):
    k = (0.98 - z) / 0.78
    a = math.radians(deg)
    return (math.sin(a) * (0.175 + 0.17 * k + grow), math.cos(a) * (0.14 + 0.17 * k + grow), z)


for i, a in enumerate(COAT):
    for j in range(3):
        JOINTS[f'coat{i}_{j}'] = (f'coat{i}_{j-1}' if j else 'hips', coat_point(a, COAT_Z[j]), coat_point(a, COAT_Z[j + 1]))
for i, r in enumerate(CAPE):
    for j in range(3):
        y = [-0.17, -0.25, -0.32, -0.38]
        JOINTS[f'cape{i}_{j}'] = (f'cape{i}_{j-1}' if j else 'chest', (r * (1 + j * 0.15), y[j], CAPE_Z[j]), (r * (1.15 + j * 0.15), y[j + 1], CAPE_Z[j + 1]))

SEGS = {n: (C(h), C(t)) for n, (_, h, t) in JOINTS.items()}


def reshape(over):
    """Đổi tỉ lệ cơ thể: over = {xương: (đầu, cuối)} theo (r, f, u). Phải gọi trước khi import kit."""
    for n, (h, t) in over.items():
        JOINTS[n] = (JOINTS[n][0], h, t)
        SEGS[n] = (C(h), C(t))


def build_armature():
    data = bpy.data.armatures.new('Rig')
    arm = bpy.data.objects.new('Rig', data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for n, (parent, h, t) in JOINTS.items():
        b = data.edit_bones.new(n)
        b.head, b.tail = C(h), C(t)
        if parent:
            b.parent = data.edit_bones[parent]
    # Trục Z của xương vũ khí chỉ về phía lưỡi (trước mặt) để dựng khung từ hai vector.
    data.edit_bones['weapon'].align_roll(C((0, 1, 0)))
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm


DEFAULT = {
    'hips': (0, 0, 0.93), 'hrot': (0, 0, 0),  # hrot/spine: (cúi, xoay sang phải, nghiêng phải)
    'spine': (0, 0, 0), 'head': (0, 0, 0),  # head tính theo hệ gốc nên mắt giữ hướng khi thân xoay
    'w': (0.36, 0.18, 1.08), 'dir': (0.05, 0, 1), 'edge': (0, 1, 0),
    'grip': -0.45, 'free': 1.0, 'lh': (-0.34, 0.08, 0.95), 'lpalm': (0, 0, -1),
    'fr': (0.13, -0.02, 0.10), 'fl': (-0.13, 0.08, 0.10), 'frp': 0, 'flp': 0, 'fry': 12, 'fly': -12,
    'kr': (0.25, 1, 0), 'kl': (-0.25, 1, 0), 'er': (0.9, -0.6, -0.7), 'el': (-0.9, -0.6, -0.7),
    'lift': 0.0, 'turn': 0.0,
}


def _ease(kind, x):
    return {'io': x * x * (3 - 2 * x), 'in': x ** 2.6, 'out': 1 - (1 - x) ** 2.6, 'lin': x}[kind]


def _mix(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(a, b)) if isinstance(a, tuple) else a + (b - a) * k


def track(base, keys):
    """keys: [(t 0..1, kiểu ease, {tham số})]; mỗi khung khóa kế thừa khung trước."""
    out, cur = [], {**DEFAULT, **base}
    for t, ease, over in keys:
        cur = {**cur, **over}
        out.append((t, ease, cur))
    return out


def sample(keys, t):
    for (t0, _, a), (t1, ease, b) in zip(keys, keys[1:]):
        if t <= t1:
            k = _ease(ease, max(0, min(1, (t - t0) / max(1e-6, t1 - t0))))
            return {n: _mix(a[n], b[n], k) for n in a}
    return dict(keys[-1][2])


def _rot(pitch, yaw, roll):
    """Cúi trước, xoay phải, nghiêng phải (độ) trong hệ Blender với nhân vật nhìn -Y."""
    p, y, r = (math.radians(a) for a in (pitch, yaw, roll))
    return Matrix.Rotation(-y, 3, 'Z') @ Matrix.Rotation(p, 3, 'X') @ Matrix.Rotation(-r, 3, 'Y')


class Solver:
    def __init__(self, arm):
        self.arm = arm
        self.rest = {b.name: b.matrix_local.copy() for b in arm.data.bones}
        self.parent = {b.name: b.parent.name if b.parent else None for b in arm.data.bones}
        self.miss = 0.0

    def attach(self, G, name):
        """Vị trí đầu xương khi đi theo cha."""
        p = self.parent[name]
        return (G[p] @ self.rest[p].inverted() @ self.rest[name])

    def place(self, G, name, rot3, head=None):
        m = rot3.to_4x4()
        m.translation = head if head is not None else self.attach(G, name).translation
        G[name] = m

    def limb(self, G, up, low, target, pole):
        a = self.attach(G, up).translation
        l1, l2 = ((SEGS[n][1] - SEGS[n][0]).length for n in (up, low))
        d = target - a
        reach = min(d.length, (l1 + l2) * 0.995)
        self.miss = max(self.miss, d.length - reach)
        n = d.normalized()
        cos = max(-1, min(1, (l1 * l1 + reach * reach - l2 * l2) / (2 * l1 * reach)))
        side = (pole - n * pole.dot(n)).normalized()
        knee = a + n * (cos * l1) + side * (math.sqrt(1 - cos * cos) * l1)
        end = a + n * reach
        for name, h, t in ((up, a, knee), (low, knee, end)):
            base = self.attach(G, name).to_3x3()
            q = (base @ V((0, 1, 0))).rotation_difference(t - h)
            self.place(G, name, q.to_matrix() @ base, h)
        return end

    def solve(self, P):
        G, R = {}, self.rest
        turn = Matrix.Rotation(-math.radians(P['turn']), 3, 'Z')
        root = lambda p: turn @ C(p) + V((0, 0, P['lift']))
        r3 = lambda n: R[n].to_3x3()
        H = turn @ _rot(*P['hrot'])
        self.place(G, 'hips', H @ r3('hips'), root(P['hips']))
        half = _rot(*(a / 2 for a in P['spine']))
        self.place(G, 'spine', H @ half @ r3('spine'))
        chest = H @ half @ half
        self.place(G, 'chest', chest @ r3('chest'))
        head = turn @ _rot(*P['head'])
        mid = chest.to_quaternion().slerp(head.to_quaternion(), 0.5).to_matrix()
        self.place(G, 'neck', mid @ r3('neck'))
        self.place(G, 'head', head @ r3('head'))

        # Vũ khí dẫn, tay theo sau: hai tay không bao giờ tuột khỏi cán.
        d = (turn @ C(P['dir'])).normalized()
        e = turn @ C(P['edge'])
        e = (e - d * e.dot(d)).normalized()
        frame = Matrix((d.cross(e), d, e)).transposed()
        grip = root(P['w'])
        # Tay phải luôn chạm cán: kéo vũ khí về trong tầm với của vai.
        at = self.attach(G, 'clav_R') @ V((0, 0.15, 0))
        if (grip - at).length > 0.56:
            grip = at + (grip - at).normalized() * 0.56
        palm = {}
        for s in 'RL':
            free = P['free'] if s == 'L' else 0.0
            if s == 'L':
                # Với không tới thì trượt tay dọc cán về phía tay phải.
                at = self.attach(G, 'clav_L') @ V((0, 0.15, 0))
                slide = next((g for g in (P['grip'] * k / 20 for k in range(20, 4, -1)) if (grip + d * g - at).length < 0.55), P['grip'] * 0.25)
                aim = (grip + d * slide).lerp(root(P['lh']), free)
            else:
                aim = grip
            clav = chest @ r3(f'clav_{s}')
            c = self.attach(G, f'clav_{s}').translation
            # Xương đòn nhích theo tay với khoảng 25% để vai không cứng.
            q = (clav @ V((0, 1, 0))).rotation_difference(aim - c)
            clav = Quaternion().slerp(q, 0.25).to_matrix() @ clav
            self.place(G, f'clav_{s}', clav)
            pole = turn @ C(P['e' + s.lower()])
            shoulder = self.attach(G, f'arm_{s}').translation
            n = (aim - shoulder).normalized()
            wrist = self.limb(G, f'arm_{s}', f'fore_{s}', aim - n * 0.05, pole)
            along = (aim - G[f'fore_{s}'].translation).normalized()
            grab = -d.lerp(turn @ C(P['lpalm']), free) if s == 'L' else d
            # Tay nghỉ nắm một trục hướng trước: xoay trục đó trùng với cán.
            y = (along - grab * along.dot(grab) * 0.85).normalized()
            z = (grab - y * grab.dot(y)).normalized()
            y0 = (SEGS[f'hand_{s}'][1] - SEGS[f'hand_{s}'][0]).normalized()
            z0 = C((0, 1, 0))
            z0 = (z0 - y0 * z0.dot(y0)).normalized()
            new = Matrix((y.cross(z), y, z)).transposed()
            old = Matrix((y0.cross(z0), y0, z0)).transposed()
            self.place(G, f'hand_{s}', new @ old.inverted() @ r3(f'hand_{s}'), wrist)
            palm[s] = wrist + y * 0.05
        self.place(G, 'weapon', frame, palm['R'])

        for s in 'RL':
            k = s.lower()
            self.limb(G, f'thigh_{s}', f'shin_{s}', root(P['f' + k]), turn @ C(P['k' + k]))
            f = turn @ _rot(-P[f'f{k}p'], P[f'f{k}y'], 0)
            self.place(G, f'foot_{s}', f @ r3(f'foot_{s}'))
        return G

    def key(self, G, frame):
        for n, m in G.items():
            pb = self.arm.pose.bones[n]
            pb.rotation_mode = 'QUATERNION'
            p = self.parent[n]
            local = self.rest[n] if not p else self.rest[p].inverted() @ self.rest[n]
            pose = m if not p else G[p].inverted() @ m
            basis = local.inverted() @ pose
            q = basis.to_quaternion()
            if n in self.last and q.dot(self.last[n]) < 0:
                q.negate()  # tránh nội suy quay vòng xa
            self.last[n] = q
            pb.rotation_quaternion = q
            pb.keyframe_insert('rotation_quaternion', frame=frame)
            if n in ('hips', 'weapon'):
                pb.location = basis.translation
                pb.keyframe_insert('location', frame=frame)

    def clip(self, name, frames, fn):
        """fn(t) -> tham số tư thế; lấy mẫu từng khung hình."""
        self.last, self.miss = {}, 0.0
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        self.arm.animation_data_create()
        self.arm.animation_data.action = act
        for f in range(frames + 1):
            self.key(self.solve(fn(f / frames)), f)
        if self.miss > 0.04:
            print(f'CẢNH BÁO {name}: tay/chân với hụt {self.miss:.2f} m')
