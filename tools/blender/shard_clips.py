"""Động tác của Mảnh Khóc: lơ lửng sẵn trong clip (game giữ y = 0), mảnh vụn xoay quanh lõi. Lúc vọt thì mọi mảnh chụm lại thành mũi lao, chạm đòn ở t = 0.45.

Không có khớp người: mỗi mảnh là một xương rời, đặt thẳng bằng ma trận.
"""
import math
from mathutils import Matrix
from skeleton import C, _rot, _ease, _mix

HOVER = 0.18  # phần nâng thêm so với tư thế nghỉ
S = {'at': (0, 0, HOVER), 'rot': (6, 0, 0), 'orbit': 0.0, 'far': 1.0, 'spear': 0.0, 'open': 0.0, 'size': 1.0}


def pose(P, rest, orbit):
    """Trả về {xương: ma trận}. orbit: tên mảnh vụn -> góc gốc (độ)."""
    whole = Matrix.Translation(C(P['at'])) @ _around(C((0, 0, 0.95)), _rot(*P['rot']).to_4x4() @ Matrix.Scale(max(P['size'], 0.01), 4))
    out = {}
    for n, r in rest.items():
        m = Matrix.Identity(4)
        head = r.translation
        if n in orbit:
            a = math.radians(orbit[n] + P['orbit'])
            near = C((math.sin(a) * 0.4 * P['far'], math.cos(a) * 0.4 * P['far'], 0.95 + 0.1 * math.sin(a * 2 + 1)))
            tip = C((math.sin(a) * 0.1, 0.42 + 0.05 * math.cos(a), 0.98 + math.cos(a) * 0.1))  # chụm thành mũi lao trước mặt
            spin = _rot(0, math.degrees(a), 0) @ _rot(18, 0, 0)
            aim = _rot(86, 0, 0)
            q = spin.to_quaternion().slerp(aim.to_quaternion(), P['spear']).to_matrix().to_4x4()
            m = Matrix.Translation(near.lerp(tip, P['spear'])) @ q @ Matrix.Translation(-head)
        elif n.startswith('fin'):
            k = {'fin_R': 1, 'fin_L': -1}.get(n, 0)
            m = _around(head, _rot(-P['open'] * 0.8 if not k else -P['open'] * 0.35, P['open'] * k * 0.3, P['open'] * k).to_4x4())
        elif n == 'weapon':
            m = Matrix.Translation(C((0, 0.12 * P['spear'], 0)))
        out[n] = whole @ m
    return out


def _around(c, m):
    return Matrix.Translation(c) @ m @ Matrix.Translation(-c)


def keys(*ks, first=()):
    out, cur = [(0, 'lin', {**S, **dict(first)})], {**S, **dict(first)}
    for t, ease, over in ks:
        cur = {**cur, **over}
        out.append((t, ease, cur))

    def fn(t):
        for (t0, _, a), (t1, ease, b) in zip(out, out[1:]):
            if t <= t1:
                k = _ease(ease, max(0, min(1, (t - t0) / max(1e-6, t1 - t0))))
                return {n: _mix(a[n], b[n], k) for n in a}
        return out[-1][2]
    return fn


def idle(t):
    s, c = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi)
    return {**S, 'at': (0.02 * s, 0, HOVER + 0.07 * c), 'rot': (6 + 4 * s, 8 * c, 5 * s), 'orbit': t * 90, 'far': 1 + 0.08 * c, 'open': 5 * s}


def run(t):
    s, c = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi)
    return {**S, 'at': (0.03 * s, 0, HOVER + 0.05 * c), 'rot': (38 + 3 * c, 5 * s, 8 * s), 'orbit': t * 180, 'far': 0.86, 'open': -14 + 4 * s}


attack = keys(
    (0.2, 'out', {'at': (0, -0.22, HOVER + 0.16), 'rot': (-26, 0, 0), 'orbit': 140.0, 'far': 1.3, 'open': 26.0}),
    (0.3, 'io', {'rot': (56, 0, 0), 'orbit': 180.0, 'far': 0.8, 'spear': 0.8, 'open': -18.0}),
    (0.45, 'lin', {'at': (0, 0.2, HOVER), 'rot': (76, 0, 0), 'spear': 1.0, 'open': -24.0}),
    (0.6, 'out', {'at': (0, 0.1, HOVER - 0.06), 'rot': (40, 0, 0), 'spear': 0.3, 'open': 12.0}),
    (1, 'io', {**S, 'orbit': 360.0}))
hurt = keys((0.25, 'out', {'at': (0.03, -0.2, HOVER + 0.06), 'rot': (-28, 26, 14), 'far': 1.6, 'open': 30.0, 'orbit': 20.0}), (1, 'io', {**S, 'orbit': 90.0}))
dead = keys(
    (0.2, 'out', {'at': (0, 0, HOVER + 0.1), 'rot': (-20, 40, 0), 'far': 1.9, 'open': 50.0}),
    (0.6, 'in', {'at': (0, 0, -0.75), 'rot': (70, 120, 30), 'far': 2.4, 'open': 80.0, 'orbit': 60.0, 'size': 0.8}),
    (1, 'io', {'size': 0.55}))
spawn = keys((0.6, 'out', {'at': (0, 0, HOVER + 0.2), 'rot': (0, 300, 0), 'far': 1.3, 'orbit': 300.0, 'size': 1.0}), (1, 'io', {**S, 'orbit': 360.0, 'rot': (6, 360, 0)}), first={'at': (0, 0, -0.9), 'far': 2.4, 'size': 0.2})

CLIPS = {'idle': (48, idle), 'run': (20, run), 'attack': (28, attack), 'hurt': (10, hurt), 'dead': (18, dead), 'spawn': (24, spawn)}


def make_clips(arm, orbit):
    rest = {b.name: b.matrix_local.copy() for b in arm.data.bones}
    arm.animation_data_create()
    for name, (frames, fn) in CLIPS.items():
        act = bpy_action(name)
        arm.animation_data.action = act
        last = {}
        for f in range(frames + 1):
            for n, m in pose(fn(f / frames), rest, orbit).items():
                pb = arm.pose.bones[n]
                pb.rotation_mode = 'QUATERNION'
                loc, q, size = (rest[n].inverted() @ m @ rest[n]).decompose()
                if n in last and q.dot(last[n]) < 0:
                    q.negate()
                last[n] = q
                pb.location, pb.rotation_quaternion, pb.scale = loc, q, size
                for path in ('location', 'rotation_quaternion') + (('scale',) if name in ('dead', 'spawn') else ()):
                    pb.keyframe_insert(path, frame=f)
        for pb in arm.pose.bones:
            pb.matrix_basis.identity()
    arm.animation_data.action = None


def bpy_action(name):
    import bpy
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    return act
