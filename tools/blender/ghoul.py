"""Xác Sống: gầy trơ xương, lưng gù, tay dài quá gối. Đông 30-40 con nên lưới và bộ xương đều tối giản."""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
import skeleton

# Bỏ 27 xương vải: giẻ ngắn bám thẳng vào hông và đùi.
for n in [n for n in skeleton.JOINTS if n.startswith(('coat', 'cape'))]:
    del skeleton.JOINTS[n], skeleton.SEGS[n]
skeleton.JOINTS['jaw'] = ('head', None, None)
shape = {
    'hips': ((0, -0.01, 0.94), (0, -0.04, 1.04)), 'spine': ((0, -0.04, 1.04), (0, -0.06, 1.22)), 'chest': ((0, -0.06, 1.22), (0, 0.06, 1.46)),
    'neck': ((0, 0.06, 1.46), (0, 0.17, 1.53)), 'head': ((0, 0.17, 1.53), (0, 0.22, 1.76)), 'jaw': ((0, 0.18, 1.575), (0, 0.32, 1.5)),
}
for s, k in (('R', 1), ('L', -1)):
    shape |= {
        f'clav_{s}': ((0.04 * k, 0.05, 1.43), (0.2 * k, 0.05, 1.43)), f'arm_{s}': ((0.2 * k, 0.05, 1.43), (0.438 * k, 0.018, 1.149)),
        f'fore_{s}': ((0.438 * k, 0.018, 1.149), (0.667 * k, 0.087, 0.84)), f'hand_{s}': ((0.667 * k, 0.087, 0.84), (0.747 * k, 0.107, 0.74)),
    }
WRIST, AIM, PALM, FWD = skeleton.V((0.667, 0.087, 0.84)), skeleton.V((0.08, 0.02, -0.1)).normalized(), skeleton.V((-0.78, 0, -0.62)), skeleton.V((0, 1, 0))
finger = lambda i, y, n: WRIST + AIM * y + PALM * n + FWD * (i - 1.5) * (0.021 + y * 0.1)
shape['weapon'] = (finger(1, 0.1, 0), finger(1, 0.27, 0.07))  # gốc và mũi móng tay phải
skeleton.reshape(shape)

from kit import *
from ghoul_clips import make_clips

SKIN = material('skin', (0.15, 0.225, 0.245), (0.085, 0.1, 0.07), 0.68, bump='crack', scale=16, strength=0.42, edge=(0.36, 0.44, 0.41), edge_amt=0.6, rough2=0.62)
FLESH = material('flesh', (0.13, 0.018, 0.016), (0.05, 0.01, 0.012), 0.42, bump='crack', scale=30, strength=0.6)
CLAW = material('claw', (0.06, 0.05, 0.045), (0.03, 0.026, 0.024), 0.4, bump='crack', scale=20, strength=0.3, edge=(0.45, 0.38, 0.28), edge_amt=0.55)
RUST = material('rust', (0.13, 0.075, 0.05), (0.06, 0.05, 0.05), 0.6, 0.75, bump='hammer', scale=42, strength=0.3, edge=(0.35, 0.27, 0.22), edge_amt=0.5)
HAIR = material('hair', (0.035, 0.03, 0.028), (0.016, 0.014, 0.015), 0.6, bump='weave', scale=60, strength=0.6, edge=(0.13, 0.12, 0.1), edge_amt=0.6)
RAG = material('rag', (0.13, 0.075, 0.045), (0.06, 0.038, 0.03), 0.95, bump='weave', scale=55, strength=0.5, edge=(0.3, 0.22, 0.15), edge_amt=0.6)

W_BODY = seg_weights(arm, SEGS, [n for n in SEGS if n in arm.data.bones and n not in ('weapon', 'jaw', 'head')], 6)


def split(part, test, mat):
    """Tách các mặt thỏa điều kiện sang vật liệu khác (thịt lộ ở vết rách)."""
    hit = [all(test(part.verts[i]) for i in f) for f in part.faces]
    return [Part(part.verts, [f for f, h in zip(part.faces, hit) if h is want], m, part.weights) for want, m in ((False, part.mat), (True, mat))]


def out(part):
    """Lật mặt: ellipsoid của lib và ống mở đầu theo trục đứng sinh pháp tuyến hướng vào trong."""
    return Part(part.verts, [tuple(reversed(f)) for f in part.faces], part.mat, part.weights)


def inside(c, r, k=1.06):
    c = C(c)
    return lambda p: sum(((p[i] - c[i]) / (r[i] * k)) ** 2 for i in range(3)) < 1


# ---------- da ----------
limbs = [
    curve([(0.03, 0.115, 1.34), (0.12, 0.1, 1.39), (0.2, 0.06, 1.42)], [0.03, 0.036, 0.04], SKIN, 'hips'), curve([(0.1, -0.07, 1.24), (0.155, -0.02, 1.34), (0.2, 0.035, 1.42)], [0.03, 0.034, 0.045], SKIN, 'hips'),
    ball((0.1, 0.05, 1.455), (0.08, 0.045, 0.025), SKIN, 'hips'), curve([(0.02, 0.07, 1.5), (0.1, 0.02, 1.485), (0.2, 0.04, 1.45)], [0.035, 0.04, 0.045], SKIN, 'hips'),
    ball((0.088, 0.01, 0.995), (0.036, 0.032, 0.04), SKIN, 'hips'), ball((0.1, -0.075, 1.4), (0.062, 0.035, 0.085), SKIN, 'hips'),
    curve([(0.03, 0.1, 1.44), (0.12, 0.1, 1.455), (0.2, 0.055, 1.445)], [0.022, 0.02, 0.03], SKIN, 'hips'),
    ball((0.205, 0.045, 1.43), (0.06, 0.06, 0.058), SKIN, 'hips'),
    curve([(0.2, 0.05, 1.43), (0.32, 0.038, 1.29), (0.438, 0.018, 1.149)], [0.05, 0.05, 0.036, 0.03], SKIN, 'hips'), ball((0.44, 0.012, 1.147), 0.04, SKIN, 'hips'),
    curve([(0.438, 0.018, 1.149), (0.52, 0.042, 1.04), (0.667, 0.087, 0.84)], [0.034, 0.048, 0.034, 0.024], SKIN, 'hips'),
    ellipsoid(C(WRIST + AIM * 0.055), (0.03, 0.046, 0.055), SKIN, 'hips', rot=rot('Y', 39)),
    curve([(0.09, -0.01, 0.95), (0.108, 0.025, 0.74), (0.115, 0.03, 0.52)], [0.075, 0.062, 0.038], SKIN, 'hips'), ball((0.115, 0.042, 0.51), 0.047, SKIN, 'hips'),
    curve([(0.115, 0.03, 0.51), (0.12, -0.015, 0.34), (0.125, -0.02, 0.1)], [0.04, 0.047, 0.027], SKIN, 'hips'),
    ball((0.126, -0.035, 0.05), (0.032, 0.045, 0.045), SKIN, 'hips'), ball((0.13, 0.07, 0.042), (0.05, 0.1, 0.034), SKIN, 'hips'),
]
trunk = [
    curve([(0, -0.055, 1.12), (0, -0.035, 1.24), (0, 0.02, 1.36), (0, 0.06, 1.45)], [0.09, 0.148, 0.158, 0.09], SKIN, 'hips', seg=14, flat=0.74),
    curve([(0, -0.01, 0.94), (0, -0.045, 1.04), (0, -0.055, 1.16)], [0.1, 0.07, 0.09], SKIN, 'hips', flat=0.8), ball((0, -0.005, 0.95), (0.13, 0.09, 0.075), SKIN, 'hips'),
    ball((0, -0.03, 1.45), (0.14, 0.09, 0.07), SKIN, 'hips'), curve([(0, 0.03, 1.45), (0, 0.17, 1.55)], [0.062, 0.045], SKIN, 'hips'),
]
HOLE = ((-0.09, 0.1, 1.25), (0.105, 0.085, 0.13))
skin = blob(trunk + both(limbs), SKIN, W_BODY, voxel=0.013, smooth=3, tris=2350, cut=[ball(*HOLE, SKIN, 'hips')])
body = split(skin, inside(*HOLE), FLESH)
W_CHEST = seg_weights(arm, SEGS, ['spine', 'chest'], 5)
for i in range(4):  # sườn phơi ra ngang vết rách
    z, k = 1.345 - i * 0.052, 1 - i * 0.07
    f = 0.02 - i * 0.03
    body.append(curve([(0.0, f + 0.118, z - 0.015), (-0.085 * k, f + 0.112, z - 0.006), (-0.152 * k, f + 0.03, z + 0.015), (-0.15 * k, f - 0.06, z + 0.035)], [0.011, 0.014, 0.013, 0.007], BONE, lambda u, v, p: W_CHEST(p), seg=5, n=6))
body.append(out(ball((-0.055, 0.035, 1.25), (0.05, 0.04, 0.075), GLOW, 'chest', seg=7, rings=5)))
for i, (f, z) in enumerate([(-0.115, 1.06), (-0.14, 1.15), (-0.155, 1.25), (-0.14, 1.35), (-0.115, 1.45), (-0.02, 1.52)]):  # gai đốt sống dọc lưng gù
    l = [0.05, 0.075, 0.1, 0.12, 0.1, 0.06][i]
    body.append(spike((0, f + 0.03, z), (0, f - l, z + l * (0.1 + i * 0.16)), 0.024, BONE, ['spine', 'spine', 'chest', 'chest', 'chest', 'neck'][i], seg=5, n=2))

# ---------- đầu ----------
H = lambda r, f, u: (r, 0.215 + f, 1.645 + u)
face = [ball(H(0, -0.02, 0.025), (0.078, 0.1, 0.082), SKIN, 'head'), ball(H(0, 0.055, 0.03), (0.066, 0.034, 0.02), SKIN, 'head'), ball(H(0, 0.055, -0.035), (0.05, 0.045, 0.042), SKIN, 'head'),
        *both([ball(H(0.05, 0.045, -0.022), (0.022, 0.035, 0.018), SKIN, 'head')])]
body += [blob(face, SKIN, 'head', voxel=0.0075, smooth=3, tris=620, cut=[ball(H(k * 0.03, 0.09, 0.004), (0.023, 0.045, 0.019), SKIN, 'head') for k in (1, -1)] + [ball(H(0, 0.105, -0.026), (0.011, 0.03, 0.016), SKIN, 'head')])]
body += both([out(ball(H(0.03, 0.062, 0.003), (0.0165, 0.013, 0.013), GLOW, 'head', seg=6, rings=4))])
body += [blob([curve([(k * 0.055, 0.2, 1.585), (k * 0.052, 0.255, 1.535), (0, 0.315, 1.515)], [0.017, 0.019, 0.021], SKIN, 'jaw') for k in (1, -1)], SKIN, 'jaw', voxel=0.008, smooth=2, tris=170)]
body += [out(ball((0, 0.235, 1.565), (0.038, 0.05, 0.02), FLESH, 'jaw', seg=6, rings=4))]
for i in range(6):
    x = (i - 2.5) * 0.0145
    d = abs(x) * 0.7
    body += [curve([H(x, 0.096 - d, -0.06), H(x * 1.05, 0.1 - d, -0.098 + (0 if i % 5 else -0.014))], [0.0085, 0.002], BONE, 'head', seg=4, n=1),
             curve([(x, 0.322 - d * 1.2, 1.524), (x, 0.332 - d * 1.2, 1.556 + (0.012 if i in (1, 4) else 0))], [0.008, 0.002], BONE, 'jaw', seg=4, n=1)]



def lock(a, l, w):
    """Lọn tóc bết: bắt đầu trên da đầu theo góc a, rũ xuống gáy và má."""
    def fn(u, v):
        t = a + (u - 0.5) * w * (1 - v * 0.6) + 0.12 * math.sin(v * 5 + a * 3) * v
        k = min(1, v * 2.2)
        out = math.sin(k * 1.5) * 1.06
        return C(H(math.sin(t) * 0.083 * out, -0.02 + math.cos(t) * 0.106 * out, 0.025 + 0.088 * math.cos(k * 1.5) - max(0, v - 0.4) * l + 0.006 * math.sin(u * 9 + a)))
    return grid(2, 5, fn, HAIR, lambda u, v, p: {'head': 1.0} if v < 0.7 else {'head': 0.6, 'neck': 0.4})


body += [lock(math.radians(d), l, 0.55) for d, l in ((88, 0.24), (122, 0.32), (158, 0.22), (190, 0.34), (226, 0.26), (262, 0.36))]

# ---------- vuốt ----------
nail = []
for i in range(4):
    l = 1 - abs(i - 1.4) * 0.09
    nail += [curve([finger(i, 0.075, 0.0), finger(i, 0.125 * l, -0.012), finger(i, 0.175 * l, 0.008)], [0.0155, 0.014, 0.0115], SKIN, 'hand_R', seg=5, n=2),
             curve([finger(i, 0.165 * l, 0.004), finger(i, 0.22 * l, 0.022), finger(i, 0.28 * l, 0.075)], [0.0135, 0.011, 0.001], CLAW, 'hand_R', seg=4, n=3)]
T = lambda f, y, n: WRIST + AIM * y + PALM * n + FWD * f
nail += [curve([T(0.035, 0.03, 0.01), T(0.068, 0.07, 0.03), T(0.07, 0.1, 0.045)], [0.017, 0.013, 0.012], SKIN, 'hand_R', seg=5, n=2), curve([T(0.07, 0.093, 0.04), T(0.068, 0.13, 0.065), T(0.055, 0.155, 0.1)], [0.0125, 0.009, 0.001], CLAW, 'hand_R', seg=4, n=2)]
for i in range(3):
    x = 0.13 + (i - 1) * 0.032
    nail += [curve([(x, 0.13, 0.04), (x * 1.02, 0.18, 0.045), (x * 1.04, 0.225, 0.012)], [0.02, 0.015, 0.001], CLAW, 'foot_R', seg=4, n=2)]
body += both(nail)

# ---------- giẻ ----------
W_RAG = seg_weights(arm, SEGS, ['hips', 'thigh_R', 'thigh_L'], 3)


def strip(deg, width, hem, lift):
    """Một dải giẻ treo ở hông, gấu rách lởm chởm."""
    def fn(u, v):
        a = math.radians(deg + (u - 0.5) * width * (1 - 0.35 * v))
        z = 0.995 - v * (0.995 - hem - 0.11 * (0.5 + 0.5 * math.sin(u * 13 + deg)) - 0.05 * (round(u * 6) % 2))
        k = lift + 0.05 * v + 0.012 * math.sin(a * 9) * v
        return C((math.sin(a) * (0.13 + k), math.cos(a) * (0.09 + k) - 0.008, z))
    return grid(6, 4, fn, RAG, skirt_w)


def skirt_w(u, v, p):
    k, side = min(1, v * 1.25) * 0.85, 0.5 - 0.5 * max(-1, min(1, p.x / 0.07))
    return {'hips': 1 - k, 'thigh_R': k * side + 1e-4, 'thigh_L': k * (1 - side) + 1e-4}


def wrap(a, b, r0, r1, bone, n=5):
    a, b = V(a), V(b)
    pts = [a.lerp(b, i / n) for i in range(n + 1)]
    return curve(pts, [r0 + (r1 - r0) * i / n + (0.006 if i % 2 else 0) for i in range(n + 1)], RAG, bone, seg=7, n=n)


armor0 = [strip(*k) for k in ((8, 75, 0.52, 0.02), (62, 55, 0.74, 0.012), (112, 55, 0.66, 0.02), (176, 80, 0.46, 0.014), (240, 60, 0.6, 0.022), (300, 60, 0.78, 0.012))]
# Cạp giẻ: hàng trên ôm sát eo để nhìn từ trên cao không thấy vành rỗng.
WAIST = [(0.078, 0.064, -0.045, 1.088), (0.124, 0.096, -0.022, 1.058), (0.149, 0.111, -0.009, 1.018), (0.15, 0.111, -0.008, 0.978)]


def waist(u, v):
    a, (rx, ry, f, z) = u * 2 * math.pi, WAIST[round(v * 3)]
    k = 1 + 0.045 * math.sin(a * 5 + v * 4) * v  # nếp vải xoắn
    return C((math.sin(a) * rx * k, math.cos(a) * ry * k + f, z + (0.012 + 0.008 * v) * math.sin(a * 2 + 1)))


armor0 += [grid(18, 3, waist, RAG, 'hips', closed=True)]
armor0 += [wrap((0.485, 0.032, 1.087), (0.625, 0.074, 0.897), 0.05, 0.036, 'fore_R'), wrap((-0.12, -0.012, 0.36), (-0.125, -0.02, 0.17), 0.053, 0.04, 'shin_L', 4)]

# Còng sắt đứt xích ở cổ tay trái.
a, b = V((-0.6, 0.067, 0.93)), V((-0.645, 0.08, 0.87))
armor0 += [curve([a, a.lerp(b, 0.5), b], [0.043, 0.046, 0.041], RUST, 'fore_L', seg=8, n=2)]
for i, q in enumerate([V((-0.625, 0.128, 0.885)), V((-0.628, 0.142, 0.84))]):
    side = V((1, 0, 0)) if i else V((0.3, 1, 0)).normalized()
    armor0 += [curve([q + side * math.cos(k) * 0.017 + V((0, 0, 1)) * math.sin(k) * 0.028 for k in [x / 6 * 2 * math.pi for x in range(7)]], [0.0075, 0.0075], RUST, 'fore_L', seg=3, n=6)]


def export(path):
    """Như lib.export nhưng bỏ kênh hoạt ảnh đứng yên: nhẹ file và bớt việc cho mixer khi có 40 con."""
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_animation_mode='ACTIONS', export_frame_range=False,
        export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=False,
        export_image_format='JPEG', export_image_quality=86)


lib.export = export
finish({'body': body, 'armor0': armor0}, make_clips)
