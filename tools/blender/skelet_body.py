"""Thân xương dùng chung cho Lính Xương và Pháp Sư Xương: xương to quá cỡ thật để còn đọc được từ camera trên cao.

Mọi mảnh bám cứng vào đúng một xương nên không bao giờ méo ở khớp. Tới 18 con cùng lúc: 20 xương, dưới 5.000 tam giác.
"""
import skeleton

for n in [n for n in skeleton.JOINTS if n.startswith(('coat', 'cape'))]:
    del skeleton.JOINTS[n], skeleton.SEGS[n]

import kit
from kit import *

IVORY = material('ivory', (0.62, 0.52, 0.33), (0.45, 0.35, 0.2), 0.6, bump='crack', scale=16, strength=0.4, edge=(0.85, 0.78, 0.58), edge_amt=0.7)
TEAL = material('teal', (0.018, 0.075, 0.066), (0.01, 0.035, 0.036), 0.92, bump='weave', scale=45, strength=0.4, edge=(0.12, 0.34, 0.28), edge_amt=0.7)
RUST = material('rust', (0.24, 0.115, 0.055), (0.13, 0.11, 0.105), 0.62, 0.7, bump='hammer', scale=42, strength=0.35, edge=(0.6, 0.5, 0.42), edge_amt=0.8)
SOUL = material('soul', (0.08, 0.4, 0.28), (0.08, 0.4, 0.28), 0.5, strength=0.0, glow=0.75)
SOUL_S = material('soul_soft', (0.03, 0.25, 0.16), (0.02, 0.15, 0.1), 0.6, strength=0.0, glow=0.35)
kit.BONE = IVORY  # kit.skull lấy vật liệu theo tên này
kit.sharpen = lambda o: lib.sharpen(o, 80)  # ống 5-6 cạnh vẫn mượt, đỡ tách đỉnh


def solid(part):
    """Khối kín phải có pháp tuyến hướng ra ngoài thì AO mới nướng đúng."""
    c = sum(part.verts, V((0, 0, 0))) / len(part.verts)
    vol = sum((part.verts[f[0]] - c).dot((part.verts[f[i]] - c).cross(part.verts[f[i + 1]] - c)) for f in part.faces for i in range(1, len(f) - 1))
    return part if vol > 0 else Part(part.verts, [tuple(reversed(f)) for f in part.faces], part.mat, part.weights)


def long_bone(a, b, r, w, seg=6, off=(0, 0, 0)):
    """Xương dài: hai đầu phình, thân thắt."""
    a, b = V(a) + V(off), V(b) + V(off)
    return solid(curve([a, a.lerp(b, 0.5), b], [r * 1.55, r * 1.3, r * 0.85, r * 0.85, r * 1.3, r * 1.6], IVORY, w, seg=seg, n=5))


def crystal(rnd, base, tip, r, mat, w, seg=5, waist=0.62):
    """Lăng trụ băng hoặc muối: phình ở `waist` rồi vót nhọn, mỗi cạnh lệch một chút."""
    a, b = V(base), V(tip)
    d = (b - a).normalized()
    s = d.cross(V((0, 0, 1)) if abs(d.z) < 0.9 else V((1, 0, 0))).normalized()
    q = d.cross(s)
    turn, wob = rnd.random() * 6.28, [0.8 + 0.4 * rnd.random() for _ in range(seg)]
    ringed = lambda k, f: [C(a.lerp(b, k + 0.05 * (wob[i] - 1)) + (s * math.cos(turn + i / seg * 6.283) + q * math.sin(turn + i / seg * 6.283)) * r * f * wob[i]) for i in range(seg)]
    vs = ringed(0, 0.82) + ringed(waist, 1) + [C(b)]
    n = seg
    return solid(Part(vs, [tuple(range(n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [(n + i, n + (i + 1) % n, 2 * n) for i in range(n)], mat, w))


def flame(base, tip, r, w, mat=SOUL, sway=(0.02, 0, 0), seg=5):
    m = [V(base).lerp(V(tip), k) for k in (0, 0.35, 0.7, 1)]
    return solid(curve([m[0], m[1] - V(sway), m[2] + V(sway), m[3]], [r * 0.6, r, r * 0.5, 0.001], mat, w, seg=seg, n=4))


def head(s=0.172, at=(0, 0.03, 1.735)):
    k = skull(at, s, 'head', tris=430)
    out = [k[0]] + [solid(p) for p in k[3:]]
    for e in (1, -1):
        x, f, u = at[0] + e * 0.215 * s, at[1] + 0.5 * s, at[2] + 0.02 * s
        out += [solid(ball((x, f, u), (0.135 * s, 0.12 * s, 0.13 * s), SOUL, 'head', seg=6, rings=4)),
                flame((x, f + 0.13 * s, u), (x + e * 0.3 * s, f - 0.02 * s, u + 0.62 * s), 0.1 * s, 'head', seg=4)]
    return out


def trunk(pelvis=True):
    out = [solid(curve([(0, -0.03, 0.98), (0, -0.045, 1.1), (0, -0.06, 1.2)], [0.036, 0.05, 0.034, 0.05, 0.034, 0.05, 0.034], IVORY, 'spine', seg=6, n=6)),
           solid(curve([(0, -0.06, 1.2), (0, -0.105, 1.34), (0, -0.075, 1.48)], [0.034, 0.045, 0.034, 0.045, 0.034], IVORY, 'chest', seg=5, n=4)),
           solid(curve([(0, -0.06, 1.47), (0, 0.0, 1.62)], [0.042, 0.032, 0.042, 0.032], IVORY, 'neck', seg=6, n=3)),
           solid(curve([(0, 0.115, 1.47), (0, 0.15, 1.36), (0, 0.145, 1.24)], [0.034, 0.028, 0.016], IVORY, 'chest', seg=5, n=3, flat=0.6))]
    # Lồng ngực thưa, để hồn cháy bên trong lọt ra ngoài.
    half = []
    for i, (w, z) in enumerate([(0.125, 1.45), (0.165, 1.395), (0.18, 1.335), (0.17, 1.275), (0.14, 1.215)]):
        f = 0.13 - 0.02 * abs(i - 2)
        half.append(solid(curve([(0.01, f + 0.012, z - 0.03), (w * 0.62, f - 0.005, z - 0.035), (w, 0.02, z), (w * 0.72, -0.095, z + 0.03), (0.02, -0.1, z + 0.035)], [0.017, 0.02, 0.018, 0.013], IVORY, 'chest', seg=5, n=6)))
    out += both(half)
    out += both([solid(curve([(0.02, 0.1, 1.475), (0.1, 0.075, 1.5), (0.2, -0.005, 1.485)], [0.02, 0.018, 0.026], IVORY, 'clav_R', seg=5, n=3)),
                 solid(curve([(0.19, -0.05, 1.49), (0.13, -0.12, 1.42), (0.09, -0.125, 1.31)], [0.03, 0.05, 0.012], IVORY, 'chest', seg=5, n=3, flat=0.4))])
    out += [solid(ball((0, 0.01, 1.33), (0.09, 0.07, 0.1), SOUL, 'chest', seg=7, rings=5))]
    if pelvis:
        out += both([solid(curve([(0.02, -0.07, 1.0), (0.1, -0.055, 1.05), (0.155, 0.01, 1.035), (0.115, 0.05, 0.94), (0.02, 0.075, 0.915)], [0.03, 0.036, 0.036, 0.03, 0.024], IVORY, 'hips', seg=5, n=6))])
        out += [solid(ball((0, -0.065, 0.965), (0.055, 0.03, 0.07), IVORY, 'hips', seg=6, rings=4))]
    return out


J = {n: (V(h), V(t)) for n, (_, h, t) in skeleton.JOINTS.items()}


def arm_bones():
    a, b = J['fore_R']
    return both([long_bone(*J['arm_R'], 0.027, 'arm_R'), long_bone(a, b, 0.018, 'fore_R', 5, (0.006, 0.02, 0.006)), long_bone(a, b, 0.0165, 'fore_R', 5, (-0.008, -0.02, -0.008))])


def leg_bones(robe=False):
    """robe: chân khuất dưới áo thì bỏ xương bánh chè và xương mác."""
    a, b = J['shin_R']
    toes = [solid(curve([(0.13, -0.02, 0.085), (0.13 + x * 0.6, 0.07, 0.055), (0.132 + x * 1.35, 0.19 - abs(x) * 0.6, 0.017)], [0.028, 0.022, 0.016], IVORY, 'foot_R', seg=5, n=3)) for x in (-0.036, 0, 0.036)]
    extra = [] if robe else [solid(ball((0.115, 0.075, 0.515), (0.038, 0.026, 0.044), IVORY, 'shin_R', seg=6, rings=4)), long_bone(a, b, 0.014, 'shin_R', 5, (0.032, -0.02, 0))]
    return both([long_bone(*J['thigh_R'], 0.034, 'thigh_R', 5 if robe else 6), long_bone(a, b, 0.026, 'shin_R', 6, (-0.008, 0.006, 0)), *extra,
                 solid(ball((0.128, -0.05, 0.05), (0.03, 0.045, 0.045), IVORY, 'foot_R', seg=6, rings=4)), *toes])


# Hệ của bàn tay phải lúc nghỉ: Y dọc bàn tay, FWD trục cán, BACK mu bàn tay.
W0 = SEGS['hand_R'][0]
Y = (SEGS['hand_R'][1] - W0).normalized()
FWD = C((0, 1, 0))
BACK = Y.cross(FWD).normalized()
BACK = BACK if BACK.z > 0 else -BACK


def fist():
    g = W0 + Y * 0.055
    out = [ellipsoid(W0 + Y * 0.025 + BACK * 0.018, (0.03, 0.045, 0.045), IVORY, 'hand_R', seg=6, rings=4)]
    out += [tube([g + FWD * (i - 1.5) * 0.028 + (Y * math.cos(a) + BACK * math.sin(a)) * 0.037 for a in (2.2, 0.75, -0.75, -2.2)], [0.016, 0.016, 0.012], IVORY, 'hand_R', seg=5, n=3) for i in range(4)]
    out += [tube([W0 + Y * 0.02 + FWD * 0.035, g + FWD * 0.06 - BACK * 0.02, g + FWD * 0.03 - BACK * 0.042], [0.016, 0.015, 0.011], IVORY, 'hand_R', seg=5, n=2)]
    return [solid(p) for p in out]


def strip(deg, width, top, hem, w, rx=0.15, ry=0.115, flare=0.1, nu=4, nv=4, mat=TEAL, rag=0.09):
    """Dải vải rách treo ở hông; w(u, v, p) -> trọng số."""
    def fn(u, v):
        a = math.radians(deg + (u - 0.5) * width * (1 - 0.25 * v))
        z = top - v * (top - hem - rag * (0.5 + 0.5 * math.sin(u * 13 + deg)) - rag * 0.6 * (round(u * nu) % 2))
        k = flare * v + 0.016 * math.sin(a * 9) * v
        return C((math.sin(a) * (rx + k), math.cos(a) * (ry + k) - 0.008, z))
    return grid(nu, nv, fn, mat, w)


def skirt_w(u, v, p):
    """Vạt trên theo hông, càng xuống càng theo đùi cùng bên."""
    k, side = min(1, v * 1.25) * 0.85, 0.5 - 0.5 * max(-1, min(1, p.x / 0.07))
    return {'hips': 1 - k, 'thigh_R': k * side + 1e-4, 'thigh_L': k * (1 - side) + 1e-4}


def ring(rx, ry, z, r, mat, w, seg=5, n=14, wob=0.006, f=0.0):
    return tube([C((math.sin(a) * rx, math.cos(a) * ry + f, z + wob * math.sin(a * 2 + 1))) for a in [i / n * 2 * math.pi for i in range(n + 1)]], [r, r], mat, w, seg=seg, n=n)


def export(path):
    """Như lib.export nhưng bỏ kênh đứng yên; nhám và pháp tuyến chỉ cần 256 vì con lính cao chừng 150 điểm ảnh."""
    for k in ('orm', 'normal'):
        if k in bpy.data.images:
            bpy.data.images[k].scale(256, 256)
            bpy.data.images[k].pack()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_animation_mode='ACTIONS', export_frame_range=False,
        export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=False,
        export_image_format='JPEG', export_image_quality=70)
    lib.pack(path)


_bake = lib.bake


def bake(objs, size, hide_for):
    """Nướng gấp đôi rồi thu nhỏ: viền đệm 6 điểm ảnh của lib.bake quá rộng so với atlas 512, ánh hồn lem sang vải."""
    images = _bake(objs, size * 2, hide_for)
    for i in images.values():
        i.scale(size, size)
    return images


lib.bake, lib.export = bake, export
