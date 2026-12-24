"""Tà Giáo Đồ: quái ném lửa, áo chùng đỏ, mũ trùm nhọn, mặt nạ nhiều mắt. Chạy: npm run models"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
import skeleton
from skeleton import JOINTS, SEGS, C, reshape

# Không có áo choàng sau lưng: bỏ 9 xương vải thừa.
for n in [n for n in JOINTS if n.startswith('cape')]:
    del JOINTS[n], SEGS[n]

# Vai hẹp: kéo cả cánh tay vào trong, giữ nguyên độ dài tay cho bộ giải IK.
IN = 0.035
over = {}
for s, k in (('R', 1), ('L', -1)):
    over[f'clav_{s}'] = (JOINTS[f'clav_{s}'][1], (0.155 * k, -0.01, 1.455))
    for n in ('arm', 'fore', 'hand'):
        over[f'{n}_{s}'] = tuple((r - IN * k, f, u - 0.015) for r, f, u in JOINTS[f'{n}_{s}'][1:])
over['weapon'] = tuple((r - IN, f, u - 0.015) for r, f, u in JOINTS['weapon'][1:])
reshape(over)
OR, OF, OU = over['weapon'][0]
w0 = SEGS['hand_L'][0]
yL = (SEGS['hand_L'][1] - w0).normalized()
palmL = yL.cross(C((0, 1, 0))).normalized()
palmL = palmL if palmL.z < 0 else -palmL
orb_at = w0 + yL * 0.14 + palmL * 0.09
# Hai xương phụ: cầu lửa trong lòng bàn tay trái và ngọn lửa đầu trượng, chỉ co giãn trong clip.
rfu = lambda p: (-p.x, -p.y, p.z)
JOINTS['orb'] = ('hand_L', rfu(orb_at), rfu(orb_at + yL * 0.1))
JOINTS['flame'] = ('weapon', (OR, OF + 0.05, OU + 1.04), (OR, OF + 0.05, OU + 1.3))

import kit
from kit import *
from cultist_clips import make_clips
kit.O = C((OR, OF, OU))

ROBE = material('robe', (0.2, 0.012, 0.014), (0.085, 0.006, 0.01), 0.88, bump='weave', scale=45, strength=0.35, edge=(0.42, 0.1, 0.07), edge_amt=0.5)
OVER = material('over', (0.035, 0.012, 0.016), (0.016, 0.008, 0.012), 0.9, bump='weave', scale=45, strength=0.35, edge=(0.2, 0.05, 0.05), edge_amt=0.6)
MASK = material('mask', (0.7, 0.42, 0.14), (0.34, 0.16, 0.06), 0.38, 1.0, bump='hammer', scale=55, strength=0.25, edge=(1, 0.8, 0.45), edge_amt=0.8)
HORN = material('horn', (0.05, 0.035, 0.03), (0.16, 0.11, 0.075), 0.5, bump='crack', scale=24, strength=0.5, edge=(0.45, 0.35, 0.24), edge_amt=0.7)
SKIN = material('skin', (0.4, 0.33, 0.31), (0.26, 0.17, 0.17), 0.7, bump='grain', scale=40, strength=0.3)
PAPER = material('paper', (0.62, 0.5, 0.3), (0.42, 0.3, 0.16), 0.95, bump='weave', scale=60, strength=0.3)
BOOT = material('boot', (0.045, 0.026, 0.02), (0.02, 0.012, 0.012), 0.7, bump='grain', scale=40, strength=0.3)
PANTS = material('pants', (0.03, 0.012, 0.016), (0.014, 0.007, 0.01), 0.92, bump='weave', scale=45, strength=0.35)
INK = material('ink', (0.05, 0.01, 0.01), (0.03, 0.005, 0.008), 0.9, strength=0.0)
FIRE = material('fire', (0.72, 0.42, 1.0), (0.5, 0.2, 0.95), 0.5, strength=0.0, glow=1.0)
FIRE_S = material('fire_soft', (0.4, 0.15, 0.7), (0.25, 0.06, 0.5), 0.5, strength=0.0, glow=0.45)


def link(c, t, up, mat, w, s=1.0):
    """Một mắt xích dẹt dọc theo t."""
    t, a = t.normalized(), t.cross(up).normalized()
    return tube([c + t * (math.cos(k / 6 * 6.283) * 0.027 * s) + a * (math.sin(k / 6 * 6.283) * 0.016 * s) for k in range(7)], [0.0065 * s] * 2, mat, w, seg=3, n=6)


def chain(pts, n, w, mat=IRON, s=1.0, out=None):
    """Xích n mắt chạy theo các điểm (phải, trước, lên); mắt chẵn lẻ vuông góc nhau."""
    p = lib.bezier([C(x) for x in pts], n)
    res = []
    for i in range(n):
        c, t = (p[i] + p[i + 1]) / 2, p[i + 1] - p[i]
        nrm = V((c.x, c.y, 0)) if out is None else C(out)
        up = nrm if i % 2 else t.cross(nrm)
        res.append(link(c, t, up, mat, w(c) if callable(w) else w, s))
    return res


# ---------- thân ----------
def hands():
    a, y, ax = SEGS['hand_R'][0], (SEGS['hand_R'][1] - SEGS['hand_R'][0]).normalized(), C((0, 1, 0))
    back = y.cross(ax).normalized()  # mu bàn tay, lòng bàn tay hướng ngược lại
    m = Matrix((back, y, ax)).transposed()
    grip = a + y * 0.055
    fist = [ellipsoid(a + y * 0.03 + back * 0.018, (0.028, 0.042, 0.04), SKIN, 'hand_R', seg=7, rings=4, rot=m)]
    for i in range(4):
        f = grip + ax * ((i - 1.5) * 0.023)
        fist.append(tube([f + (y * math.cos(k) + back * math.sin(k)) * 0.034 for k in (2.2, 1.0, 0, -1.2, -2.2)], [0.014, 0.013, 0.01], SKIN, 'hand_R', seg=4, n=5))
    fist.append(tube([a + y * 0.02 + ax * 0.03, grip + ax * 0.055 - back * 0.012, grip + ax * 0.03 - back * 0.036 + y * 0.014], [0.015, 0.014, 0.01], SKIN, 'hand_R', seg=4, n=3))
    # Tay trái xòe móng để nâng cầu lửa.
    claw = [ellipsoid(a + y * 0.036, (0.02, 0.046, 0.04), SKIN, 'hand_R', seg=7, rings=4, rot=m)]
    for i in range(4):
        x = i - 1.5
        b = a + y * 0.07 + ax * (x * 0.021)
        claw.append(tube([b, b + y * 0.042 + ax * (x * 0.008) + back * 0.008, b + y * 0.075 + ax * (x * 0.012) - back * 0.016, b + y * 0.094 + ax * (x * 0.011) - back * 0.05], [0.0125, 0.012, 0.01, 0.002], SKIN, 'hand_R', seg=4, n=5))
    b = a + y * 0.02 + ax * 0.028
    claw.append(tube([b, b + ax * 0.035 + y * 0.02 - back * 0.012, b + ax * 0.042 + y * 0.052 - back * 0.045], [0.015, 0.012, 0.002], SKIN, 'hand_R', seg=4, n=4))
    return fist + [p.mirrored() for p in claw]


def limbs():
    leg = [curve([(0.1, 0, 0.96), (0.115, 0.03, 0.51), (0.123, -0.015, 0.14)], [0.078, 0.058, 0.042], PANTS, W_LEG, seg=6, n=5),
           curve([(0.125, -0.03, 0.2), (0.127, -0.02, 0.1), (0.13, 0.03, 0.055), (0.137, 0.16, 0.035)], [0.054, 0.056, 0.055, 0.03], BOOT, 'foot_R', seg=7, n=5, flat=0.85)]
    f = V(SEGS['fore_R'][0]), V(SEGS['fore_R'][1])
    wrap = tube([f[0].lerp(f[1], 0.25), f[1]], [0.045, 0.031], WRAP, W_ARM, seg=8, n=3)
    return both(leg + [wrap])


def mask():
    W = [(1.845, 0.03), (1.815, 0.072), (1.775, 0.09), (1.735, 0.092), (1.695, 0.082), (1.65, 0.06), (1.6, 0.034), (1.555, 0.006)]

    def fn(u, v):
        z, w = W[round(v * (len(W) - 1))]
        x = u * 2 - 1
        brow = 0.014 if abs(z - 1.775) < 0.01 else -0.006 if abs(z - 1.735) < 0.01 and 0.2 < abs(x) < 0.9 else 0
        return C((x * w, 0.15 - 0.075 * x * x + 0.022 * (1 - abs(x)) + brow + 0.25 * max(0, 1.65 - z), z + 0.012 * abs(x)))
    out = [grid(10, len(W) - 1, fn, MASK, 'head')]
    for r, u, s in ((0.037, 1.735, 1.35), (0.058, 1.787, 0.95), (0.048, 1.685, 0.8)):  # ba cặp mắt
        out += both([ball((r, 0.168 - r * r * 9, u), (0.0185 * s, 0.012, 0.0115 * s), FIRE, 'head', seg=6, rings=3)])
    out.append(ball((0, 0.172, 1.807), (0.0115, 0.011, 0.024), FIRE, 'head', seg=6, rings=3))
    out += both([curve([(0.055, 0.12, 1.83), (0.145, 0.15, 1.85), (0.215, 0.12, 1.95), (0.19, 0.06, 2.09)], [0.03, 0.027, 0.019, 0.002], HORN, 'head', seg=6, n=7)])
    return out


body = limbs() + hands() + mask()


# ---------- áo chùng ----------
#        z     rx     ry     tâm trước  nửa góc khe mặt
HOOD = [(1.50, 0.135, 0.125, 0.0, 0.0), (1.56, 0.118, 0.122, 0.02, 0.22), (1.63, 0.128, 0.14, 0.025, 0.62), (1.71, 0.138, 0.152, 0.025, 0.8), (1.79, 0.136, 0.156, 0.02, 0.68),
        (1.86, 0.122, 0.148, 0.01, 0.3), (1.915, 0.105, 0.128, -0.002, 0.0), (2.0, 0.078, 0.092, -0.024, 0.0), (2.11, 0.048, 0.054, -0.05, 0.0), (2.22, 0.024, 0.026, -0.088, 0.0), (2.31, 0.003, 0.003, -0.15, 0.0)]


def hood_ring(j, u, k=1.0):
    z, rx, ry, c, h = HOOD[j]
    a = h + u * (2 * math.pi - 2 * h)
    front = max(0, math.cos(a)) ** 3 * (0.035 if 0 < j < 7 else 0.01)
    fold = 1 + 0.035 * math.sin(a * 5 + j * 0.9) * (0.4 if 1 < j < 6 else 1)
    return C((math.sin(a) * rx * k * fold, c + (math.cos(a) * ry * fold + front) * k, z))


def hood_tall():
    n = len(HOOD) - 1
    out = [grid(18, n, lambda u, v: hood_ring(round(v * n), u), ROBE, lambda u, v, p: {'head': 1.0} if p.z > 1.6 else {'head': 0.5, 'neck': 0.5}),
           grid(10, 5, lambda u, v: hood_ring(1 + round(v * 5), u, 0.93), SHADOW, 'head')]
    rim = [hood_ring(j, 0) for j in range(1, 7)]
    rim += [hood_ring(j, 1) for j in range(5, 0, -1)]
    return out + [tube(rim, [0.012, 0.012], OVER, 'head', seg=5, n=16)]


def torso_slim():
    prof = [(1.02, 0.172, 0.138), (1.12, 0.158, 0.13), (1.25, 0.146, 0.122), (1.38, 0.156, 0.128), (1.46, 0.14, 0.115), (1.53, 0.08, 0.08)]

    def fn(u, v):
        z, rx, ry = prof[round(v * 5)]
        a = u * 2 * math.pi
        return C((math.sin(a) * rx, math.cos(a) * ry, z))
    return grid(16, 5, fn, ROBE, lambda u, v, p: W_TORSO(p), closed=True)


def sleeve():
    """Ống tay loe, miệng rủ về phía lòng bàn tay."""
    f = V(SEGS['fore_R'][1]) - V(SEGS['fore_R'][0])
    d = f.normalized()
    ax = (C((0, 1, 0)) - d * d.dot(C((0, 1, 0)))).normalized()
    hang = d.cross(ax).normalized()
    hang = hang if hang.z < 0 else -hang
    P = [C(x) for x in ((0.1, -0.01, 1.462), (0.17, -0.012, 1.43), (0.265, -0.016, 1.35), (0.365, -0.02, 1.255), (0.43, -0.006, 1.19), (0.495, 0.003, 1.125), (0.545, 0.008, 1.075))]
    R = [0.07, 0.074, 0.062, 0.058, 0.066, 0.084, 0.102]
    H = [0, 0, 0, 0.012, 0.045, 0.1, 0.17]
    n = len(P) - 1

    def at(u, j, k=1.0):
        a = u * 2 * math.pi
        x, y = math.cos(a), math.sin(a)
        return P[j] + (hang * x * R[j] + ax * y * R[j] * (1 + 0.05 * math.sin(a * 6))) * k + hang * max(0, x) ** 1.5 * H[j] * k + d * (max(0, x) * H[j] * 0.15)
    wt = lambda u, v, p: W_ARM(p)
    out = [grid(12, n, lambda u, v: at(u, round(v * n)), ROBE, wt, closed=True),
           grid(10, 2, lambda u, v: at(u, n - round(v * 2), 0.93), SHADOW, wt, closed=True),
           grid(12, 1, lambda u, v: at(u, n, 1.03) - d * (0.03 * v), MASK, wt, closed=True)]
    return both(out)


def scroll_strip(deg, top, bottom, w, grow=0.055, lines=5):
    """Dải kinh rủ theo vạt áo, có dòng chữ mực."""
    at = lambda x, z, g=0.0: C(coat_point(deg + x * w * (1.25 - 0.5 * (0.98 - z)), z, grow + g + 0.008 * math.sin(z * 22)))
    out = [grid(2, 4, lambda u, v: at(u - 0.5, top + (bottom - top) * v - (0.03 * abs(u - 0.5) if v == 1 else 0)), PAPER, lambda u, v, p: coat_weights(deg, p.z))]
    for i in range(lines):
        z, x = top + (bottom - top) * (i + 0.7) / (lines + 0.6), 0.36 - 0.1 * (i % 2)
        out.append(Part([at(-x, z, 0.004), at(x, z, 0.004), at(x, z - 0.02, 0.004), at(-x, z - 0.02, 0.004)], [(0, 1, 2, 3)], INK, coat_weights(deg, z)))
    return out


armor0 = [torso_slim(), cowl(OVER, 0.205, 1.33, 0.05, nu=22), *hood_tall(), *sleeve()]
# Xẻ tà hai bên vạt trước đúng chỗ đùi đưa lên, chân bước ra khe chứ không xuyên vải.
armor0 += coat(ROBE, 50, 310, 0.07, 0.07, 0.01, nu=26, nv=8)
armor0 += coat(ROBE, -15, 15, 0.12, 0.05, 0.01, nu=4, nv=7)
armor0 += coat(OVER, 54, 306, 0.36, 0.2, 0.036, nu=24, nv=5, top=1.08)
armor0 += coat(OVER, -13, 13, 0.26, 0.05, 0.026, nu=4, nv=6, top=1.04)
armor0.append(tube([C((math.sin(a) * 0.186, math.cos(a) * 0.153, 1.05 + 0.008 * math.sin(a * 3))) for a in [i / 14 * 2 * math.pi for i in range(15)]], [0.024, 0.024], LEATHER, 'hips', seg=5, n=16))
# Khóa thắt lưng hình con mắt, phù hiệu trên ngực và dọc vạt trước.
armor0 += [ball((0, 0.17, 1.05), (0.055, 0.02, 0.04), MASK, 'hips', seg=8, rings=4), ball((0, 0.188, 1.05), (0.012, 0.01, 0.026), FIRE, 'hips', seg=6, rings=3)]
for i in range(3):
    z = 0.84 - i * 0.16
    p, s = C(coat_point(0, z, 0.034)), 1 - i * 0.18
    armor0.append(Part([p + C((x * s, 0, y * s)) for x, y in ((0, 0.055), (0.03, 0), (0, -0.055), (-0.03, 0))], [(0, 1, 2, 3)], FIRE_S, coat_weights(0, z)))
armor0 += scroll_strip(72, 1.0, 0.5, 26) + scroll_strip(298, 1.0, 0.62, 24, lines=4) + scroll_strip(180, 1.0, 0.56, 30)
# Ống kinh gài bên hông trái.
armor0 += [curve([(-0.13, 0.19, 1.0), (-0.27, 0.05, 0.97)], [0.036, 0.036], PAPER, 'hips', seg=7, n=1), curve([(-0.115, 0.205, 1.003), (-0.285, 0.035, 0.967)], [0.014, 0.014], MASK, 'hips', seg=5, n=1)]
torso_w = lambda p: W_TORSO(p)
armor0 += chain([(-0.13, 0.13, 1.4), (-0.04, 0.178, 1.29), (0.07, 0.165, 1.18), (0.155, 0.1, 1.07)], 11, torso_w)
armor0 += chain([(0.17, 0.11, 1.05), (0.2, 0.17, 0.86), (0.13, 0.215, 0.8), (0.06, 0.18, 1.02)], 13, 'hips')


# ---------- quyền trượng đầu lâu ----------
weapon0 = [shaft([(0, 0.0, -0.98), (0.008, 0.02, -0.5), (-0.006, -0.012, 0.0), (0.012, 0.015, 0.45), (0, -0.03, 0.8), (0, -0.05, 0.96)], [0.013, 0.02, 0.019, 0.022, 0.027, 0.034], HORN, seg=6, n=13),
           shaft([(0, 0.0, -0.9), (0, 0.0, -1.0)], [0.026, 0.004], IRON, seg=5, n=1)]
for z, r in ((-0.14, 0.027), (0.14, 0.027), (0.7, 0.036)):
    weapon0.append(shaft([(0, -0.005 if z < 0.5 else -0.02, z), (0, -0.005 if z < 0.5 else -0.02, z + 0.04)], [r, r], MASK, seg=6, n=1))
# Rễ cây quặp lấy sọ, hai nhánh vươn thành sừng.
for r0, f0, r1, f1, r2, f2, top in ((0.02, -0.03, 0.15, 0.02, 0.1, 0.07, 1.36), (-0.02, -0.03, -0.15, 0.02, -0.1, 0.07, 1.36), (0, -0.05, 0, -0.14, 0, -0.06, 1.42)):
    weapon0.append(shaft([(r0, f0, 0.8), (r1 * 0.7, f1, 0.92), (r1, f1 * 1.2, 1.1), (r2, f2, top)], [0.022, 0.022, 0.017, 0.002], HORN, seg=5, n=7))
SK = (OR, OF + 0.035, OU + 1.0)
weapon0 += [skull(SK, 0.115, 'weapon', tris=330)[0]]
weapon0 += [ball((SK[0] + k * 0.025, SK[1] + 0.056, SK[2] + 0.002), (0.013, 0.012, 0.012), FIRE, 'weapon', seg=6, rings=3) for k in (1, -1)]
flame = []
for i in range(6):
    a = i * 1.047 + 0.4
    r, h = (0.05, 0.27) if i % 2 else (0.06, 0.2)
    x, y = math.sin(a), math.cos(a)
    flame.append(shaft([(x * r * 0.6, 0.04 + y * r * 0.6, 1.04), (x * r * 1.15, 0.04 + y * r * 1.15, 1.04 + h * 0.4), (x * r * 0.35 + 0.015, 0.03 + y * r * 0.35, 1.04 + h * 0.75), (x * r * 0.7, 0.0 + y * r * 0.6, 1.06 + h)], [0.034, 0.04, 0.02, 0.001], FIRE if i % 2 else FIRE_S, seg=4, n=4))
flame.append(shaft([(0, 0.04, 1.05), (0.015, 0.045, 1.2), (-0.01, 0.02, 1.34), (0.01, -0.02, 1.46)], [0.05, 0.05, 0.025, 0.001], FIRE, seg=5, n=5))
for p in flame:
    p.weights = [{'flame': 1.0}] * len(p.verts)
weapon0 += flame
weapon0 += chain([(OR + 0.1, OF + 0.0, OU + 0.93), (OR + 0.125, OF, OU + 0.8), (OR + 0.12, OF, OU + 0.7)], 5, 'weapon', out=(0, 1, 0))
# Cầu lửa trong tay trái: lõi sáng và các lưỡi lửa xoáy.
oc = orb_at
weapon0.append(ellipsoid(oc, (0.075, 0.075, 0.075), FIRE, 'orb', seg=9, rings=6))
for i in range(7):
    d = V((math.sin(i * 2.4) * math.sqrt(1 - ((i - 3) / 3.6) ** 2), math.cos(i * 2.4) * math.sqrt(1 - ((i - 3) / 3.6) ** 2), (i - 3) / 3.6))
    s = d.cross(V((0.3, 0.2, 1))).normalized()
    weapon0.append(tube([oc + d * 0.055, oc + d * 0.095 + s * 0.03, oc + d * 0.105 + s * 0.095], [0.03, 0.022, 0.001], FIRE_S, 'orb', seg=4, n=3))


def export(path):
    """Như lib.export nhưng bỏ kênh hoạt ảnh đứng yên; độ nhám và pháp tuyến chỉ cần 512, màu và phát sáng giữ nguyên."""
    for k in ('orm', 'normal'):
        if k in bpy.data.images:
            bpy.data.images[k].scale(512, 512)
            bpy.data.images[k].pack()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
        export_force_sampling=True, export_frame_range=False, export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=False,
        export_image_format='JPEG', export_image_quality=88, export_tangents=False, export_influence_nb=4,
        export_def_bones=False, export_morph=False, export_extras=False, export_cameras=False, export_lights=False)


lib.export = export
finish({'body': body, 'armor0': armor0, 'weapon0': weapon0}, make_clips)
