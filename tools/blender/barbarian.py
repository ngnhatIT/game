"""HắcLong99, Man Tộc: thân trần xăm chàm, lông thú thành chùm. Hình 0 (sọ sừng) và 3 (chiến vương) trọn bộ; 1 và 2 là phần nền, mỗi trang phục đeo thêm mảnh rời (SUITS). Chạy như necromancer.py"""
import json
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(__file__))
from mathutils import Matrix, Vector as V
from mathutils.bvhtree import BVHTree
import bmesh
import bpy
import numpy as np
import skeleton

# Dời nguyên chuỗi tay ra ngoài: vai rộng gấp rưỡi mà chiều dài xương tay giữ nguyên cho bộ giải IK.
WIDE = 0.095
skeleton.reshape({n: tuple((p[0] + (-WIDE if n.endswith('_L') else WIDE), p[1], p[2]) for p in skeleton.JOINTS[n][1:])
                  for n in [f'{b}_{s}' for b in ('clav', 'arm', 'fore', 'hand') for s in 'RL'] + ['weapon']})
import kit
from kit import *
from barbarian_clips import make_clips
kit.O = O = C(skeleton.JOINTS['weapon'][1])

# Game nhân màu với 1,7 nên màu nền phải tối, kẻo xương với lông cháy trắng.
SKIN = material('skin', (0.262, 0.15, 0.1), (0.18, 0.09, 0.06), 0.72, bump='grain', scale=70, strength=0.2, edge=(0.33, 0.21, 0.145), edge_amt=0.4, rough2=0.6)
INK = material('ink', (0.022, 0.05, 0.075), (0.05, 0.062, 0.07), 0.7, bump='grain', scale=70, strength=0.15, glow=0.035)
BRAID = material('braid', (0.2, 0.05, 0.016), (0.11, 0.024, 0.009), 0.65, bump='crack', scale=45, strength=0.6, edge=(0.36, 0.12, 0.04), edge_amt=0.6)
kit.BONE = BONE = material('old_bone', (0.33, 0.26, 0.165), (0.17, 0.12, 0.07), 0.62, bump='crack', scale=20, strength=0.6, edge=(0.46, 0.39, 0.27), edge_amt=0.7)
kit.LEATHER = LEATHER = material('hide', (0.095, 0.05, 0.028), (0.05, 0.027, 0.017), 0.74, bump='hammer', scale=60, strength=0.4, edge=(0.24, 0.145, 0.08), edge_amt=0.8)
WRAP = material('strap', (0.17, 0.115, 0.07), (0.1, 0.062, 0.038), 0.92, bump='weave', scale=70, strength=0.5, edge=(0.28, 0.2, 0.13), edge_amt=0.6)
IRON = material('axe_iron', (0.17, 0.165, 0.175), (0.085, 0.078, 0.082), 0.5, 0.45, bump='hammer', scale=42, strength=0.35, edge=(0.38, 0.37, 0.36), edge_amt=0.8, rough2=0.34)
STEEL = material('axe_steel', (0.4, 0.41, 0.44), (0.25, 0.25, 0.28), 0.34, 0.55, bump='crack', scale=22, strength=0.16, rough2=0.46)
RED = material('war_cloth', (0.16, 0.022, 0.014), (0.08, 0.01, 0.008), 0.9, bump='weave', scale=45, strength=0.4, edge=(0.32, 0.1, 0.06), edge_amt=0.6)
rnd = random.Random(7)
R = lambda a, b: rnd.uniform(a, b)


# ---------- lông, tóc, sừng: vân chạy dọc sợi ----------
def graph(m):
    """Nối nút cho gọn: node(kiểu, vào...), calc(phép, a, b), remap, mix, shade (nhân sáng tối)."""
    N, L = m.node_tree.nodes, m.node_tree.links

    def node(kind, *vals, **props):
        n = N.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        for i, v in enumerate(vals):
            if hasattr(v, 'node'):
                L.new(v, n.inputs[i])
            else:
                n.inputs[i].default_value = v
        return n.outputs[0]
    calc = lambda op, a, b=0.0: node('ShaderNodeMath', a, b, operation=op)
    remap = lambda x, a, b, c=0.0, d=1.0: node('ShaderNodeMapRange', x, a, b, c, d)
    mix = lambda f, a, b, mode='MIX': node('ShaderNodeMixRGB', f, a, b, blend_type=mode)
    shade = lambda c, k: mix(1.0, c, node('ShaderNodeCombineXYZ', k, k, k), 'MULTIPLY')
    return node, calc, remap, mix, shade


def coords(m):
    """Thuộc tính 'fur' của đỉnh, tách làm ba số."""
    N, L = m.node_tree.nodes, m.node_tree.links
    at, sep = N.new('ShaderNodeAttribute'), N.new('ShaderNodeSeparateXYZ')
    at.attribute_name = 'fur'
    L.new(at.outputs['Vector'], sep.inputs[0])
    return tuple(sep.outputs)


def bumped(m, height, strength, distance=0.008):
    """Chồng thêm một lớp lồi lõm lên pháp tuyến đang có."""
    L, bsdf = m.node_tree.links, next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b, old = m.node_tree.nodes.new('ShaderNodeBump'), bsdf.inputs['Normal'].links
    b.inputs['Strength'].default_value, b.inputs['Distance'].default_value = strength, distance
    if old:
        L.new(old[0].from_socket, b.inputs['Normal'])
    L.new(height, b.inputs['Height'])
    L.new(b.outputs['Normal'], bsdf.inputs['Normal'])


def strand(name, root, tip, guard, rough=0.9, lines=8, bump=0.7, ao=0.3, hair=None):
    """Vật liệu đọc thuộc tính 'fur' = (ngang, dọc, ngẫu nhiên) của đỉnh: gốc sẫm, ngọn sáng, sợi mảnh chạy dọc, vài chùm khác màu.
    `hair` = (ngắn nhất, vót) là lông thật: từng sợi có màu, độ dài và ngọn nhọn riêng, phần giữa các sợi để thủng; 'feather' là lông vũ."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    node, calc, remap, mix, shade = graph(m)
    x, y, r = coords(m)
    vec = lambda a, b, c: node('ShaderNodeCombineXYZ', a, b, c)
    passes = {'rough': (rough,) * 3 + (1,), 'metal': (0, 0, 0, 1), 'glow': (0, 0, 0, 1)}
    c = mix(remap(y, 0.05, 0.9), (*root, 1), (*tip, 1))
    if hair == 'feather':
        off = calc('ABSOLUTE', x)
        barb = calc('ADD', calc('MULTIPLY', y, 34.0), calc('MULTIPLY', off, -9.0))  # tơ xếp chéo về ngọn
        cell, f = calc('FLOOR', barb), calc('FRACT', barb)
        k = node('ShaderNodeTexWhiteNoise', vec(cell, calc('SIGN', x), r))
        vane = calc('MULTIPLY', calc('POWER', calc('SINE', calc('MULTIPLY', calc('POWER', calc('MAXIMUM', y, 0.001), 0.62), 3.0)), 0.55), remap(k, 0.0, 1.0, 0.8, 1.0))
        line, quill = calc('SUBTRACT', 1.0, calc('ABSOLUTE', calc('SUBTRACT', calc('MULTIPLY', f, 2.0), 1.0))), remap(off, 0.035, 0.075, 1.0, 0.0)
        passes['alpha'] = remap(calc('MAXIMUM', calc('SUBTRACT', vane, off), calc('SUBTRACT', quill, 0.5)), -0.02, 0.05)
        c = shade(c, remap(k, 0.0, 1.0, 0.65, 1.3))
        c = mix(quill, shade(c, remap(line, 0.0, 0.7, 0.55, 1.15)), (*guard, 1))
        line = calc('MAXIMUM', line, quill)
    elif hair:
        least, thin = hair
        bend = calc('SINE', calc('ADD', calc('MULTIPLY', y, 2.6), calc('MULTIPLY', r, 40.0)))
        at = calc('ADD', calc('MULTIPLY', calc('ADD', x, calc('MULTIPLY', calc('MULTIPLY', bend, y), 0.14)), lines / 2), calc('MULTIPLY', r, 57.0))
        k = node('ShaderNodeTexWhiteNoise', vec(calc('FLOOR', at), 3.0, 1.0))
        line = calc('SUBTRACT', 1.0, calc('ABSOLUTE', calc('SUBTRACT', calc('MULTIPLY', calc('FRACT', at), 2.0), 1.0)))
        long_ = calc('MULTIPLY', remap(k, 0.0, 1.0, least, 1.04), calc('SUBTRACT', 1.0, calc('MULTIPLY', calc('MULTIPLY', x, x), 0.42)))
        passes['alpha'] = remap(calc('SUBTRACT', calc('ADD', line, 0.3), calc('MULTIPLY', calc('POWER', calc('DIVIDE', y, long_), thin), 1.3)), -0.08, 0.16)
        c = mix(calc('MULTIPLY', remap(k, 0.74, 0.8), remap(y, 0.0, 0.7)), c, (*guard, 1))
        c = shade(shade(c, remap(calc('FRACT', calc('MULTIPLY', k, 7.0)), 0.0, 1.0, 0.62, 1.32)), remap(line, 0.0, 0.8, 0.5, 1.14))
    else:
        t = m.node_tree.nodes.new('ShaderNodeTexNoise')
        t.inputs['Scale'].default_value, t.inputs['Detail'].default_value = 1.0, 3.0
        m.node_tree.links.new(vec(calc('ADD', calc('MULTIPLY', x, float(lines)), calc('MULTIPLY', r, 57.0)), calc('MULTIPLY', y, 1.6), calc('MULTIPLY', r, 31.0)), t.inputs['Vector'])
        line = t.outputs[0]
        c = mix(calc('MULTIPLY', remap(r, 0.62, 0.8), remap(y, 0.0, 0.7)), c, (*guard, 1))
        c = shade(c, remap(line, 0.3, 0.7, 0.42, 1.45))
    occ = m.node_tree.nodes.new('ShaderNodeAmbientOcclusion')
    occ.inputs['Distance'].default_value = 0.07
    occ.samples = 8
    c = shade(c, remap(occ.outputs['AO'], 0.1, 0.9, ao, 1.0))
    bumped(m, line, bump, 0.035 if hair else 0.008)
    m.node_tree.links.new(c, bsdf.inputs['Base Color'])
    lib.PASSES[m.name] = {'color': c, **passes}
    return m


def spot(m):
    """Chỗ của điểm đang nướng theo hệ Blender (x sang phải nhân vật là âm, y ra trước là âm, z lên)."""
    N, L = m.node_tree.nodes, m.node_tree.links
    tc, sep = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeSeparateXYZ')
    L.new(tc.outputs['Object'], sep.inputs[0])
    return tuple(sep.outputs)


def worn(m, dent=0.5, scratch=0.5, light=(0.5, 0.48, 0.46), size=9.0):
    """Đồ đã qua trận: móp to, xước dài sáng màu kim loại trần, bụi đọng mảng lớn."""
    node, calc, remap, mix, shade = graph(m)
    x, y, z = spot(m)
    vec = lambda a, b, c: node('ShaderNodeCombineXYZ', a, b, c)
    noise = lambda v, k, d=2.0: cloud(m, v, k, d)
    c = shade(lib.PASSES[m.name]['color'], remap(noise(vec(x, y, z), 3.1), 0.35, 0.65, 0.72, 1.12))
    lines = 0.0
    for a, b in ((0.8, 1.1), (-1.3, 0.7)):  # hai chiều xước
        s = noise(vec(calc('MULTIPLY', calc('ADD', x, calc('MULTIPLY', z, a)), 95.0), calc('MULTIPLY', y, 70.0), calc('MULTIPLY', calc('SUBTRACT', z, calc('MULTIPLY', x, b)), 5.0)), 1.0, 1.0)
        lines = calc('MAXIMUM', lines, remap(s, 0.69, 0.74))
    lines = calc('MULTIPLY', lines, remap(noise(vec(x, z, y), 6.0), 0.42, 0.58, 0.0, scratch))
    lib.PASSES[m.name]['color'] = mix(lines, c, (*light, 1))
    bumped(m, noise(vec(x, y, z), size), dent, 0.035)
    bumped(m, calc('SUBTRACT', 1.0, lines), 0.3, 0.004)
    return m


def cloud(m, v, scale, detail):
    t = m.node_tree.nodes.new('ShaderNodeTexNoise')
    t.inputs['Scale'].default_value, t.inputs['Detail'].default_value = scale, detail
    m.node_tree.links.new(v, t.inputs['Vector'])
    return t.outputs[0]


def stencil(name, fn, n=512):
    """Khuôn vẽ bằng công thức: fn(x, y) trong [0, 1] trả về (độ cao 0..1 với 0.5 là mặt phẳng, phát sáng, sơn)."""
    y, x = np.mgrid[0:n, 0:n] / (n - 1)
    img = bpy.data.images.new(name, n, n, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    img.pixels.foreach_set(np.stack([*(np.broadcast_to(np.clip(c, 0, 1), x.shape) for c in fn(x, y)), np.ones_like(x)], -1).astype(np.float32).ravel())
    return img


def stroke(x, y, pts):
    """Khoảng cách tới đường gấp khúc."""
    d = np.full(np.broadcast(x, y).shape, 9.0)
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        t = np.clip(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 + 1e-9), 0, 1)
        d = np.minimum(d, np.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t))
    return d


def drawn_on(m, img, at, paint, strength=0.7, dark=0.3):
    """In khuôn lên vật liệu: chỗ lõm sẫm và lõm thật, chỗ sơn ăn màu, chỗ sáng phát quang. `at` = (ngang, dọc) trong [0, 1]."""
    node, calc, remap, mix, shade = graph(m)
    N, L = m.node_tree.nodes, m.node_tree.links
    t, sep = N.new('ShaderNodeTexImage'), N.new('ShaderNodeSeparateColor')
    t.image, t.extension = img, 'EXTEND'
    L.new(node('ShaderNodeCombineXYZ', at[0], at[1], 0.0), t.inputs[0])
    L.new(t.outputs[0], sep.inputs[0])
    h, glow, mask = sep.outputs
    c = mix(mask, lib.PASSES[m.name]['color'], (*paint, 1))
    lib.PASSES[m.name]['color'] = shade(c, remap(h, 0.0, 0.5, dark, 1.0))
    lib.PASSES[m.name]['glow'] = node('ShaderNodeCombineXYZ', glow, glow, glow)
    bumped(m, h, strength, 0.012)
    return m


def threads(m, k=820.0, strength=0.35):
    """Sợi ngang sợi dọc thấy được khi nhìn gần, gấu vải bạc màu."""
    node, calc, remap, mix, shade = graph(m)
    x, y, z = spot(m)
    s = calc('MULTIPLY', calc('SINE', calc('MULTIPLY', calc('ADD', x, y), k)), calc('SINE', calc('MULTIPLY', z, k)))
    lib.PASSES[m.name]['color'] = shade(lib.PASSES[m.name]['color'], remap(s, -1.0, 1.0, 0.72, 1.2))
    bumped(m, s, strength, 0.003)
    return m


COAT = (0.55, 2.4)
FUR = strand('fur', (0.018, 0.012, 0.009), (0.115, 0.074, 0.046), (0.2, 0.142, 0.092), lines=15, hair=COAT)
GREY = strand('fur_wolf', (0.07, 0.069, 0.071), (0.24, 0.232, 0.222), (0.36, 0.34, 0.31), lines=15, hair=COAT)  # đủ sáng để thuốc nhuộm chỉ ăn một nửa, lông vẫn ra lông
SNOW = strand('fur_snow', (0.1, 0.09, 0.08), (0.38, 0.35, 0.31), (0.2, 0.17, 0.14), lines=15, hair=COAT)
HAIR = strand('hair', (0.05, 0.012, 0.005), (0.22, 0.062, 0.019), (0.32, 0.125, 0.045), rough=0.62, lines=12, hair=(0.72, 3.0))
HORN = strand('horn', (0.2, 0.15, 0.095), (0.028, 0.02, 0.016), (0.15, 0.11, 0.07), rough=0.45, lines=5, bump=0.5, ao=0.4)
TUSK = strand('tusk', (0.15, 0.095, 0.05), (0.4, 0.33, 0.22), (0.3, 0.23, 0.14), rough=0.45, lines=4, bump=0.35, ao=0.4)
FEATHER = strand('feather', (0.018, 0.017, 0.02), (0.062, 0.058, 0.068), (0.16, 0.145, 0.13), rough=0.55, bump=0.5, hair='feather')

worn(IRON), worn(STEEL, 0.15, 0.7, (0.66, 0.67, 0.7)), worn(LEATHER, 0.35, 0.35, (0.2, 0.125, 0.075), 26.0), worn(kit.BONE, 0.3, 0.3, (0.13, 0.085, 0.05), 14.0)
worn(SKIN, 0.12, 0.3, (0.36, 0.22, 0.17), 30.0)  # sẹo cũ nhạt màu
threads(RED), threads(WRAP, 640.0, 0.5)

# Thẻ lông: mỗi chất vài chùm vẽ thật nét trên ảnh nướng, mọi chùm lông trên người dán chung các thẻ ấy.
CARDS = {FUR: 9, GREY: 9, SNOW: 7, HAIR: 10, FEATHER: 7}
CARD_AT, card_parts = {}, []
for m_, n_ in CARDS.items():
    CARD_AT[m_] = range(len(card_parts), len(card_parts) + n_)
    for i_ in range(n_):
        x_, z_ = 4 + 1.6 * len(card_parts), 0.0  # thẻ to gấp ba chùm thật để được chia nhiều điểm ảnh
        p_ = Part([(x_, 0, z_), (x_ + 0.52, 0, z_), (x_ + 0.52, 0, z_ + 1.3), (x_, 0, z_ + 1.3)], [(0, 1, 2, 3)], m_, 'hips')
        p_.fur = [(a, b, (i_ + 0.37) / n_) for a, b in ((-1, 0), (1, 0), (1, 1), (-1, 1))]
        card_parts.append(p_)


def bevel_box(c, size, mat, w, rot=None, b=0.2):
    """Như lib.bevel_box nhưng vát một nấc: 44 tam giác thay vì 108."""
    x, y, z = (v / 2 for v in size)
    k = min(size) * b
    m = rot or Matrix.Identity(3)
    seat = lambda p: V(c) + m @ V(p)
    pts = [seat((sx * (x - k * (i != 0)), sy * (y - k * (i != 1)), sz * (z - k * (i != 2)))) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1) for i in range(3)]
    hull = bpy.data.meshes.new('tmp')
    bm = bmesh.new()
    for p in pts:
        bm.verts.new(p)
    bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.dissolve_limit(bm, angle_limit=0.01, verts=bm.verts, edges=bm.edges)
    bm.to_mesh(hull)
    bm.free()
    out = Part([v.co.copy() for v in hull.vertices], [tuple(p.vertices) for p in hull.polygons], mat, w)
    bpy.data.meshes.remove(hull)
    return out


def weld(part, near=0.0042):
    """Chập các đỉnh trùng nhau ở chỏm cầu và mũi nhọn, bỏ mặt suy biến: bớt chừng một phần mười dung lượng."""
    if len(part.verts) > 700 or hasattr(part, 'card'):
        return
    keep, to = [], []
    for i, p in enumerate(part.verts):
        j = next((n for n, k in enumerate(keep) if (part.verts[k] - p).length_squared < near * near), len(keep))
        if j == len(keep):
            keep.append(i)
        to.append(j)
    if len(keep) == len(part.verts):
        return
    faces = [tuple(dict.fromkeys(to[i] for i in f)) for f in part.faces]
    part.faces = [f for f in faces if len(f) > 2]
    part.verts, part.weights = [part.verts[k] for k in keep], [part.weights[k] for k in keep]
    if hasattr(part, 'fur'):
        part.fur = [part.fur[k] for k in keep]


def furred(part, at):
    part.fur = at
    return part


def both(parts):
    """Như kit.both nhưng giữ thuộc tính lông."""
    out = [p.mirrored() for p in parts]
    for a, b in zip(parts, out):
        for k in ('fur', 'sheet', 'card', 'at'):
            if hasattr(a, k):
                setattr(b, k, getattr(a, k))
        if hasattr(a, 'nrm'):
            b.nrm = [V((-v.x, v.y, v.z)) for v in a.nrm]
    return parts + out


def horned(pts, radii, mat, w, seg=8, n=14, ring=0.0, **k):
    """Sừng, ngà: ống có màu chuyển từ gốc tới ngọn; `ring` là vòng gợn theo tuổi."""
    part, r = curve(pts, [lib.lerp_list(radii, i / n) * (1 + (ring if i % 2 else 0)) for i in range(n + 1)], mat, w, seg=seg, n=n, **k), rnd.random()
    return furred(part, [(math.cos(i % seg / seg * 6.283), i // seg / n, r) for i in range(len(part.verts))])


def streaked(part, y=0.16):
    """Nền lông dưới các chùm: vẫn có vân sợi, sẫm như lông tơ sát da."""
    return furred(part, [((p.x + p.y * 0.8) * 30, y + 0.08 * math.sin(p.z * 60 + p.x * 40), 0.3) for p in part.verts])


def fang(base, tip, r, w, bend=(0, 0, 0), seg=5, n=4):
    mid = tuple((a + b) / 2 + c for a, b, c in zip(base, tip, bend))
    return horned([base, mid, tip], [r, r * 0.72, 0.002], TUSK, w, seg=seg, n=n)


def lock(p, d, n, w, l, mat, ws, droop=0.2, sway=0.0):
    """Một chùm lông: thẻ cong bốn nấc dán hình chùm sợi. p, d, n theo hệ Blender; ws là dict, tên xương hoặc hàm(điểm)."""
    d = d.normalized()
    s = d.cross(n).normalized()
    n = s.cross(d)
    card, turn = rnd.choice(CARD_AT[mat]), rnd.choice((-1, 1))
    verts, at, nrm = [], [], []
    for t in (0, 0.36, 0.7, 1.06):
        c = p + d * (l * t) + V((0, 0, -droop * l * t * t)) + s * (sway * l * t * t) + n * (w * 0.5 * math.sin(min(1, t) * 2.6))
        for a in (-1, 1):
            verts.append(c + s * w * 1.45 * a)
            at.append((a * turn, min(1, t / 1.06)))
            nrm.append((n + s * a * 0.55 + d * 0.25).normalized())  # pháp tuyến xòe như chùm tròn, khỏi thành phiến phẳng
    faces = [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(3)]
    if (verts[1] - verts[0]).cross(verts[2] - verts[0]).dot(n) < 0:
        faces = [tuple(reversed(f)) for f in faces]
    out = Part(verts, faces, mat, [ws(v) for v in verts] if callable(ws) else ws)
    out.card, out.at, out.nrm, out.sheet = card, at, nrm, True
    return out


def flow(u, v, k=0.0):
    """Hướng rẽ của lông: đổi từ từ theo chỗ nên các chùm cạnh nhau cùng ngả."""
    return 0.55 * math.sin(u * 11 + k + v * 4) + 0.35 * math.sin(u * 23 + 2 * k - v * 7) + R(-0.3, 0.3)


def thatch(P, rows, mat, ws, ref, lift=0.3, w=0.034, skip=None, short=None, k=0.0, droop=0.2, bend=False):
    """Lợp chùm lông lên mặt P(u, v): rows = [(v, số chùm, dài)], ref(p) chỉ phía ngoài. `bend`: trọng số theo từng đỉnh, cho chỗ vải uốn."""
    out = []
    for row, (v, n, l) in enumerate(rows):
        for i in range(n):
            u = max(0, min(1, (i + 0.5 * (row % 2) + 0.25 + R(-0.35, 0.35)) / n))
            vv = max(0.02, min(1, v + R(-0.035, 0.035)))
            if skip and skip(u, vv):
                continue
            p = P(u, vv)
            d = P(u, min(1, vv + 0.04)) - P(u, max(0, vv - 0.04))
            m = d.cross(P(u + 0.01, vv) - P(u - 0.01, vv)).normalized()
            if m.dot(ref(p)) < 0:
                m = -m
            d = d.normalized()
            f = flow(u, vv, k)
            size = R(0.6, 1.45) * (short(u) if short else 1)
            out.append(lock(p - m * 0.006, d + d.cross(m) * f * 0.55 + m * (lift + R(-0.12, 0.16)), m, w * R(0.75, 1.3) * (0.6 + 0.4 * size), l * size, mat, ws if bend else ws(p), droop, f * 0.35))
    return out


def near(part):
    """Trọng số của đỉnh gần nhất trên một mảnh có sẵn."""
    return lambda p: part.weights[min(range(len(part.verts)), key=lambda i: (part.verts[i] - p).length_squared)]


def lerp_poly(pts, x):
    x = max(0, min(1, x)) * (len(pts) - 1)
    k = min(int(x), len(pts) - 2)
    return tuple(a + (b - a) * (x - k) for a, b in zip(pts[k], pts[k + 1]))


def braid(pts, r, n, w, tip=True):
    """Bím: các nút tết so le, thắt vòng vàng, chỏm cuối."""
    path = lib.bezier([C(p) for p in pts], n)
    out = []
    for i in range(n):
        t = (path[i + 1] - path[i]).normalized()
        side = t.cross(V((0, 1, 0))).normalized()
        k = r * (1 - 0.35 * i / n)
        m = Matrix((side, t.cross(side), t)).transposed()
        c = path[i].lerp(path[i + 1], 0.5)
        h = (path[i + 1] - path[i]).length
        out.append(ellipsoid(c + side * k * 0.22 * (1 if i % 2 else -1), (k, k * 0.85, h * 0.85), BRAID, w(c), seg=6, rings=4, rot=m))
    if tip:
        e, d = path[-1], path[-1] - path[-2]
        d.normalize()
        out += [tube([e - d * 0.018, e + d * 0.018], [r * 0.85, r * 0.85], GOLD, w(e), seg=7, n=1),
                tube([e, e + d * 0.04, e + d * 0.1], [r * 0.6, r * 0.7, 0.002], BRAID, w(e), seg=5, n=3)]
    return out


# ---------- da thịt ----------
_skin_w = seg_weights(arm, SEGS, ['hips', 'spine', 'chest', 'neck', 'clav_R', 'arm_R', 'fore_R', 'clav_L', 'arm_L', 'fore_L'], 5)


def W_SKIN(p):
    """Sườn và lưng xô theo lồng ngực, không theo cánh tay: giơ tay thì sườn không phình ra."""
    k = max(0, min(1, (abs(p.x) - 0.21) / 0.11))
    k = k * k * (3 - 2 * k)
    w = {n: x * (k if n[:3] in ('arm', 'for') else 1) for n, x in _skin_w(p).items()}
    w['chest'] = w.get('chest', 0) + 1 - sum(w.values())
    return dict(sorted(w.items(), key=lambda kv: -kv[1])[:4])


W_SKIN.by_point = True
half = [
    ball((0.088, 0.1, 1.385), (0.1, 0.062, 0.07), SKIN, 'hips'), ball((0.14, 0.085, 1.42), (0.08, 0.055, 0.055), SKIN, 'hips'),  # ngực hai múi
    ball((0.17, -0.045, 1.31), (0.07, 0.1, 0.16), SKIN, 'hips'), ball((0.07, -0.105, 1.4), (0.075, 0.05, 0.12), SKIN, 'hips'),  # xô, bả vai
    curve([(0.045, -0.095, 1.36), (0.04, -0.1, 1.2), (0.045, -0.085, 1.06)], [0.04, 0.045, 0.04], SKIN, 'hips'),  # hai dải cơ dọc sống lưng
    curve([(0.02, -0.03, 1.62), (0.12, -0.035, 1.555), (0.27, -0.02, 1.5)], [0.055, 0.062, 0.05], SKIN, 'hips'),
    ball((0.3, 0.035, 1.455), (0.068, 0.062, 0.085), SKIN, 'hips'), ball((0.325, -0.015, 1.462), (0.075, 0.075, 0.092), SKIN, 'hips'), ball((0.3, -0.065, 1.455), (0.066, 0.055, 0.08), SKIN, 'hips'),  # vai ba đầu
    curve([(0.31, -0.01, 1.44), (0.4, -0.015, 1.36), (0.495, -0.02, 1.27)], [0.05, 0.055, 0.045], SKIN, 'hips', seg=12),
    ball((0.405, 0.034, 1.37), (0.066, 0.046, 0.05), SKIN, 'hips', rot=rot('Y', -44)), ball((0.385, -0.07, 1.375), (0.075, 0.042, 0.052), SKIN, 'hips', rot=rot('Y', -44)),  # bắp trước, bắp sau
    curve([(0.48, -0.02, 1.285), (0.55, -0.01, 1.215), (0.69, 0.01, 1.075)], [0.046, 0.05, 0.034], SKIN, 'hips', seg=12),
    curve([(0.47, 0.025, 1.31), (0.545, 0.035, 1.235), (0.62, 0.025, 1.14)], [0.026, 0.036, 0.018], SKIN, 'hips', seg=10), curve([(0.5, -0.05, 1.27), (0.565, -0.042, 1.2), (0.64, -0.01, 1.11)], [0.026, 0.034, 0.016], SKIN, 'hips', seg=10),
] + [ball((0.036, 0.116 - i * 0.004, 1.262 - i * 0.062), (0.031, 0.024, 0.026), SKIN, 'hips') for i in range(4)] + [
    ball((0.125 - i * 0.008, 0.075 - i * 0.004, 1.27 - i * 0.05), (0.034, 0.03, 0.022), SKIN, 'hips', rot=rot('Y', 25)) for i in range(3)]
skin = blob(both(half) + [
    ball((0, 0, 1.08), (0.15, 0.112, 0.16), SKIN, 'hips'), ball((0, -0.01, 1.32), (0.2, 0.13, 0.18), SKIN, 'hips'),
    curve([(0, -0.02, 1.48), (0, 0.01, 1.66)], [0.082, 0.072], SKIN, 'hips', seg=12),
], SKIN, W_SKIN, voxel=0.0115, smooth=2, tris=2450)
bvh = BVHTree.FromPolygons(skin.verts, skin.faces)

leg = [
    curve([(0.09, 0, 0.99), (0.112, 0.022, 0.74), (0.115, 0.032, 0.52)], [0.088, 0.08, 0.052], SKIN, 'hips', seg=12),
    curve([(0.13, 0.03, 0.92), (0.155, 0.045, 0.74), (0.137, 0.052, 0.58)], [0.045, 0.052, 0.024], SKIN, 'hips', seg=10), ball((0.078, 0.072, 0.625), (0.036, 0.032, 0.058), SKIN, 'hips'),  # đùi ngoài, giọt nước trên gối
    curve([(0.1, 0.05, 0.92), (0.112, 0.088, 0.76), (0.115, 0.078, 0.62)], [0.035, 0.042, 0.022], SKIN, 'hips', seg=10), curve([(0.1, -0.05, 0.9), (0.112, -0.05, 0.72), (0.112, -0.02, 0.56)], [0.05, 0.052, 0.03], SKIN, 'hips', seg=10),
    ball((0.115, 0.074, 0.525), (0.036, 0.026, 0.04), SKIN, 'hips'),  # bánh chè
    curve([(0.115, 0.03, 0.54), (0.12, 0.0, 0.34), (0.125, -0.01, 0.1)], [0.05, 0.052, 0.04], SKIN, 'hips', seg=12),
    ball((0.092, -0.04, 0.385), (0.036, 0.046, 0.09), SKIN, 'hips'), ball((0.145, -0.038, 0.4), (0.036, 0.044, 0.082), SKIN, 'hips'),  # hai múi bắp chân
]
legs_ = blob(both(leg) + [ball((0, 0, 0.99), (0.15, 0.11, 0.09), SKIN, 'hips')], SKIN, W_LEG, voxel=0.0135, smooth=2, tris=1200)
leg_bvh = BVHTree.FromPolygons(legs_.verts, legs_.faces)


def on_skin(o, d, tree=bvh):
    p, n, _, _ = tree.ray_cast(o, d.normalized())
    return p + n * 0.0045 if n.dot(d) < 0 else p - n * 0.0045


def ink(rays, m, tree=bvh, w=W_SKIN):
    """Dải xăm bám da: rays(i, bên) -> (gốc tia, hướng tia)."""
    v = [on_skin(*rays(i / m, s), tree) for i in range(m + 1) for s in (-1, 1)]
    out = Part(v, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(m)], INK, [w(p) for p in v])
    a, b, c = (v[i] for i in out.faces[m // 2][:3])
    out.sheet = True
    if (b - a).cross(c - a).dot(rays((m // 2 + 0.5) / m, 0)[1]) > 0:
        out.faces = [tuple(reversed(f)) for f in out.faces]
    return out


def drawn(pts, w, m=12, back=False, tree=bvh, ws=W_SKIN):
    """Nét xăm vẽ trên mặt phẳng (phải, lên) rồi chiếu vào da từ phía trước hoặc sau lưng; hai đầu nhọn."""
    line = lib.bezier([V((x, 0, z)) for x, z in pts], 60)

    def rays(t, s):
        i = round(t * 60)
        d = (line[min(60, i + 1)] - line[max(0, i - 1)]).normalized()
        q = line[i] + V((-d.z, 0, d.x)) * s * w * 0.5 * (0.12 + math.sin(min(1, 0.06 + t) * math.pi) ** 0.6)
        return C((q.x, -0.6 if back else 0.6, q.z)), C((0, 1 if back else -1, 0))
    return ink(rays, m, tree, ws)


def spiral(cx, cz, r, turns, start=0.0, hand=1, n=14):
    return [(cx + hand * r * k * math.cos(start + (1 - k) * turns * 6.283), cz + r * k * math.sin(start + (1 - k) * turns * 6.283)) for k in [1 - i / n * 0.86 for i in range(n + 1)]]


def arm_ink(t0, amp, w, bone='arm_L', waves=3):
    a, b = SEGS[bone]
    ax = (b - a).normalized()
    s = ax.cross(V((0, 1, 0))).normalized()
    q = ax.cross(s)

    def rays(t, k):
        th = t * 2 * math.pi
        c = a.lerp(b, t0) + ax * (amp * abs((th * waves / 3.1416) % 2 - 1) + k * w * 0.5)
        d = s * math.cos(th) + q * math.sin(th)
        return c + d * 0.17, -d
    return ink(rays, 24)


# Xăm lệch một bên cho khỏi giống xương sườn: xoáy trôn ốc ngực trái vắt qua vai, răng cưa bắp tay, vết vuốt trên đùi, mặt trời sau lưng.
marks = [drawn([(-0.235, 1.5), (-0.17, 1.47)] + spiral(-0.112, 1.392, 0.062, 1.75, 1.2, -1), 0.019, 34),
         drawn([(-0.05, 1.31), (-0.09, 1.27), (-0.13, 1.21), (-0.115, 1.13)], 0.02, 10), drawn([(-0.09, 1.27), (-0.15, 1.285), (-0.18, 1.255)], 0.014, 7),
         arm_ink(0.36, 0.03, 0.02), arm_ink(0.62, 0.0, 0.017), arm_ink(0.3, 0.0, 0.016, 'arm_R'), arm_ink(0.42, 0.026, 0.014, 'arm_R', 4),
         drawn(spiral(0, 1.36, 0.075, 2.0, 0.4), 0.018, 34, back=True)]
marks += [drawn([(0.075 + i * 0.034, 0.83 - i * 0.012), (0.09 + i * 0.032, 0.74 - i * 0.01), (0.082 + i * 0.03, 0.66)], 0.015, 7, tree=leg_bvh, ws=W_LEG) for i in range(3)]

hands = arms()
hands = [p for p in hands[:len(hands) // 2] if p.mat is LEATHER]  # chỉ lấy bàn tay, cánh tay đã có da riêng
grow = Matrix.Translation(O) @ Matrix.Scale(1.18, 4) @ Matrix.Translation(-O)
for p in hands:
    p.mat = SKIN
hands = [blob([p.moved(grow) for p in hands], SKIN, 'hand_R', voxel=0.0045, smooth=0, tris=360)]

# ---------- chân quấn da, ủng ----------
shorts = blob([ball((0, 0, 1.0), (0.162, 0.122, 0.09), LEATHER, 'hips')] + both([curve([(0.09, 0, 0.98), (0.106, 0.015, 0.84)], [0.098, 0.1], LEATHER, 'hips', seg=12)]), LEATHER, W_LEG, voxel=0.02, smooth=3, tris=420)


def girdle(z, r, th, mat, tilt=0.0, w=W_LEG, out=0.0, n=9):
    """Dải da quấn quanh chân phải ở cao độ z, bám theo da."""
    pts = []
    k = (0.98 - z) / 0.46
    cx, cy = (0.09 + 0.025 * k, 0.03 * k) if z > 0.52 else (0.115 + 0.01 * (0.52 - z) / 0.42, 0.032 - 0.045 * (0.52 - z) / 0.42)
    for i in range(n + 1):
        a = i / n * 6.2832
        o = C((math.sin(a), math.cos(a), 0))
        c = C((cx, cy, z + tilt * math.cos(a)))
        hit = leg_bvh.ray_cast(c + o * 0.12, -o)[0]
        pts.append((c + o * (((hit - c).xy.length if hit else r) + 0.004 + out)))
    return tube(pts, [th, th], mat, w, seg=4, n=n, flat=0.45, up=(0, 0, 1))


feet = [blob([curve([(0.123, 0, 0.27), (0.124, -0.014, 0.18), (0.126, -0.018, 0.08)], [0.064, 0.058, 0.056], LEATHER, 'hips', seg=12), ball((0.127, -0.05, 0.05), (0.046, 0.048, 0.045), LEATHER, 'hips'),
              ball((0.13, 0.04, 0.06), (0.05, 0.1, 0.048), LEATHER, 'hips'), ball((0.136, 0.135, 0.045), (0.056, 0.066, 0.038), LEATHER, 'hips')], LEATHER, W_FOOT, voxel=0.012, smooth=2, tris=380),
        blob([ball((0.128, -0.045, 0.016), (0.05, 0.05, 0.016), WRAP, 'hips'), ball((0.135, 0.12, 0.016), (0.062, 0.088, 0.016), WRAP, 'hips'), ball((0.131, 0.04, 0.016), (0.05, 0.09, 0.016), WRAP, 'hips')], WRAP, W_FOOT, voxel=0.012, smooth=1, tris=110)]
feet += [girdle(z, 0.06, 0.013, WRAP, t, W_FOOT) for z, t in ((0.4, 0.028), (0.4, -0.028), (0.335, 0.03), (0.335, -0.03), (0.275, 0.0))] + [girdle(0.605, 0.07, 0.013, LEATHER, 0.01), girdle(0.64, 0.07, 0.01, LEATHER, -0.012)]
for y, z in ((0.075, 0.105), (0.025, 0.125)):  # đai mu ủng
    feet.append(curve([(0.075, y - 0.03, 0.03), (0.1, y, z - 0.012), (0.135, y + 0.004, z), (0.17, y, z - 0.012), (0.186, y - 0.03, 0.03)], [0.012, 0.012], WRAP, W_FOOT, seg=4, n=8, flat=0.6))
cuff = lambda u, v: C((0.123 + math.sin(u * 6.2832) * (0.068 + 0.012 * v), -0.006 + math.cos(u * 6.2832) * (0.07 + 0.012 * v), 0.285 - v * 0.06))
fur_top = lambda mat: thatch(cuff, [(0.1, 13, 0.095), (0.75, 12, 0.085)], mat, lambda p: W_FOOT(p), lambda p: p - C((0.123, -0.006, p.z)), 0.4, 0.026)


def sabaton(mat, rim):
    """Mu giày giáp: bốn lá chồng từ mũi lên cổ chân, mép cuộn."""
    out = []
    for i in range(4):
        y0, h = 0.172 - i * 0.045, 0.074 + i * 0.017
        arc_ = lambda u, v, y0=y0, h=h: C((0.133 + math.sin((u - 0.5) * 3.0) * (0.066 + 0.004 * v), y0 - 0.062 * v - 0.02 * abs(u - 0.5), 0.022 + math.cos((u - 0.5) * 3.0) * (h + 0.012 * v)))
        out += [normal_out(grid(8, 1, arc_, mat, lambda u, v, p: W_FOOT(p)), V((0, 0, 1))), tube([arc_(k / 8, 0.0) for k in range(9)], [0.007, 0.007], rim, W_FOOT, seg=4, n=8)]
    return out


# ---------- mặt, râu, tóc ----------
face = blob([ball((0, 0.005, 1.752), (0.083, 0.098, 0.088), SKIN, 'head'), ball((0, 0.05, 1.675), (0.062, 0.066, 0.06), SKIN, 'head'), ball((0, 0.09, 1.645), (0.034, 0.032, 0.026), SKIN, 'head'),
             curve([(0, 0.1, 1.762), (0, 0.128, 1.735), (0, 0.139, 1.708)], [0.013, 0.015, 0.02], SKIN, 'head'), ball((0, 0.098, 1.783), (0.062, 0.016, 0.013), SKIN, 'head')]
            + both([ball((0.047, 0.075, 1.712), (0.027, 0.028, 0.02), SKIN, 'head'), ball((0.014, 0.123, 1.704), (0.012, 0.012, 0.01), SKIN, 'head'), ball((0.086, 0.005, 1.735), (0.013, 0.024, 0.032), SKIN, 'head')]),
            SKIN, 'head', voxel=0.0068, smooth=2, tris=640, cut=both([ball((0.034, 0.12, 1.75), (0.021, 0.032, 0.0135), SKIN, 'head')]))
face_bvh = BVHTree.FromPolygons(face.verts, face.faces)
head = [face] + both([ball((0.034, 0.083, 1.75), (0.015, 0.014, 0.012), BONE, 'head', seg=8, rings=5), ball((0.034, 0.0945, 1.75), (0.0065, 0.004, 0.0075), kit.SHADOW, 'head', seg=6, rings=4)])
head += [drawn([(-0.066, 1.728), (-0.03, 1.724), (0.03, 1.722), (0.066, 1.73)], 0.02, 16, tree=face_bvh, ws=lambda p: {'head': 1.0}), drawn([(-0.04, 1.735), (-0.052, 1.7), (-0.048, 1.66)], 0.013, 6, tree=face_bvh, ws=lambda p: {'head': 1.0}),
         drawn([(0.04, 1.735), (0.052, 1.7), (0.048, 1.66)], 0.013, 6, tree=face_bvh, ws=lambda p: {'head': 1.0})]
head += both([lock(C((0.012, 0.114, 1.792)), C((1, -0.3, 0.12)), C((0.2, 1, 0.2)), 0.009, 0.062, HAIR, 'head', 0.3)])


def w_hair(p):
    """Râu tóc: gốc theo đầu, ngọn theo ngực."""
    k = max(0, min(0.75, (1.62 - p.z) / 0.25))
    return {'head': 1 - k, 'chest': k} if k else {'head': 1.0}


w_hair.by_point = True
beard = blob([ball((0, 0.055, 1.645), (0.072, 0.06, 0.045), HAIR, 'head'), curve([(0, 0.09, 1.63), (0, 0.13, 1.565), (0, 0.145, 1.5)], [0.045, 0.034, 0.014], HAIR, 'head')]
             + both([ball((0.076, 0.03, 1.68), (0.018, 0.04, 0.055), HAIR, 'head')]), HAIR, w_hair, voxel=0.014, smooth=2, tris=260)
head.append(beard)
for z, y, n, wide, l in ((1.695, 0.128, 4, 0.07, 0.075), (1.668, 0.112, 9, 0.17, 0.12), (1.64, 0.142, 8, 0.14, 0.14), (1.6, 0.17, 7, 0.115, 0.14), (1.55, 0.183, 6, 0.08, 0.12)):  # ria rồi râu rẽ lọn
    for i in range(n):
        x = (i / (n - 1) - 0.5) * wide + R(-0.005, 0.005)
        out = C((x * 5, 1, 0.15))
        p = C((x, y - x * x * 11, z + R(-0.008, 0.008)))
        head.append(lock(p, C((x * (6 if n == 4 else 2.2) + R(-0.12, 0.12), 0.32, -1)), out, 0.017 * R(0.8, 1.3), l * R(0.75, 1.3), HAIR, w_hair, 0.15, R(-0.35, 0.35)))
head += braid([(0, 0.175, 1.5), (0, 0.19, 1.44), (0, 0.18, 1.38)], 0.026, 3, w_hair)
head += both(braid([(0.09, 0.0, 1.73), (0.155, 0.075, 1.635), (0.19, 0.16, 1.54), (0.205, 0.17, 1.41)], 0.031, 7, w_hair))
for row, (z, y, l) in enumerate([(1.8, -0.088, 0.17), (1.74, -0.1, 0.2), (1.68, -0.1, 0.22), (1.62, -0.1, 0.24)]):  # bờm sau gáy
    for i in range(8 + row):
        x = (i / (7 + row) - 0.5) * (0.17 + row * 0.03)
        head.append(lock(C((x, y + abs(x) * 0.55, z)), C((x * 1.6 + R(-0.15, 0.15), -0.4, -1)), C((x * 4, -1, 0.3)), 0.027 * R(0.8, 1.25), l * R(0.7, 1.35), HAIR, w_hair, 0.15, R(-0.4, 0.4)))

body = [skin, legs_, shorts] + marks + head + both(hands + feet)

# ========== hình 0: sọ thú sừng trâu ==========
mask = [blob([ball((0, 0.015, 1.812), (0.118, 0.135, 0.092), BONE, 'head'), curve([(0, 0.09, 1.79), (0, 0.19, 1.765), (0, 0.29, 1.722)], [0.075, 0.052, 0.042], BONE, 'head'), ball((0, 0.09, 1.858), (0.02, 0.12, 0.026), BONE, 'head')]
             + both([ball((0.062, 0.118, 1.832), (0.054, 0.042, 0.026), BONE, 'head'), ball((0.088, 0.06, 1.752), (0.03, 0.085, 0.036), BONE, 'head'), ball((0.03, 0.28, 1.712), (0.026, 0.035, 0.028), BONE, 'head'), ball((0.09, -0.01, 1.845), (0.045, 0.045, 0.045), BONE, 'head')]),
             BONE, 'head', voxel=0.0085, smooth=2, tris=1150,
             cut=both([ball((0.074, 0.155, 1.785), (0.04, 0.062, 0.03), BONE, 'head', rot=rot('Y', 18)), ball((0.018, 0.325, 1.742), (0.013, 0.06, 0.017), BONE, 'head'), ball((0.098, 0.08, 1.79), (0.03, 0.03, 0.013), BONE, 'head'),
                       curve([(0.047, 0.2, 1.79), (0.052, 0.25, 1.76)], [0.006, 0.006], BONE, 'head')]) + [curve([(0, -0.09, 1.9), (0.006, -0.02, 1.912), (-0.005, 0.05, 1.905)], [0.005, 0.006, 0.004], BONE, 'head', seg=5)])]
eye = ball((0.066, 0.106, 1.783), (0.017, 0.014, 0.013), GLOW, 'head', seg=8, rings=6)
teeth = [fang((0.034, 0.295, 1.702), (0.036, 0.305, 1.61), 0.014, 'head', (0.004, 0.012, 0), n=3)] + [fang((0.052 + i * 0.008, 0.24 - i * 0.045, 1.71), (0.054 + i * 0.008, 0.24 - i * 0.045, 1.672), 0.009, 'head', seg=4, n=2) for i in range(3)]
horn = [horned([(0.085, -0.005, 1.845), (0.2, -0.03, 1.885), (0.315, 0.02, 1.955), (0.345, 0.13, 2.1)], [0.052, 0.047, 0.032, 0.002], HORN, 'head', seg=9, n=20, ring=0.09)]
horn += [curve([(0.13, -0.014, 1.857), (0.165, -0.022, 1.87)], [0.057, 0.055], LEATHER, 'head', seg=9, n=2), curve([(0.15, 0.03, 1.835), (0.155, 0.05, 1.78), (0.15, 0.045, 1.7)], [0.007, 0.006, 0.006], LEATHER, 'head', seg=4, n=5),
         fang((0.15, 0.045, 1.71), (0.152, 0.06, 1.63), 0.013, 'head')]
mask += both([eye] + teeth + horn)

W_FUR = lambda p: W_SKIN(bvh.find_nearest(p)[0])  # bám đúng da bên dưới nên giơ tay vai không chọc thủng
SIDE = [(0.1, 1.64), (0.18, 1.615), (0.28, 1.605), (0.385, 1.56), (0.44, 1.45)]
FRONT = [(0.09, 1.6), (0.11, 1.585), (0.125, 1.565), (0.14, 1.545), (0.15, 1.525)]
BACK = [(0.1, 1.64), (0.165, 1.59), (0.195, 1.52), (0.205, 1.44), (0.21, 1.34)]


def mantle_pt(u, v):
    a = u * 2 * math.pi
    s, c = math.sin(a), math.cos(a)
    big = 1.07 if s < 0 else 1.0  # vai trái dày hơn: dáng lệch
    k = abs(s) ** 1.5
    r0, z0 = lerp_poly(SIDE, v)
    r1, z1 = lerp_poly(FRONT if c > 0 else BACK, v)
    r, z = r1 + (r0 * big - r1) * k, z1 + (z0 - z1) * k
    return C((s * r, c * (r1 if abs(s) < 0.99 else r0) - 0.01, z))


UP = lambda p: p - V((0, 0, 1.4))
front = lambda u: max(0, math.cos(u * 2 * math.pi)) ** 3
bare = lambda u, v: front(u) > 0.4 and v > 0.85  # chừa ngực trần cho hình xăm


def mantle(mat, rows, w=0.021, lift=0.18, k=0.0):
    base = grid(24, 5, mantle_pt, mat, lambda u, v, p: W_FUR(p), closed=True)
    return [streaked(base)] + thatch(mantle_pt, rows, mat, W_FUR, UP, lift, w, bare, lambda u: 1 - 0.6 * front(u), k)


def pelt(mat, inner, rows, width=1.3, top=1.5, hem=0.62, legs=0.16, k=0.0, w=0.024, l_edge=0.15, tail=True, nu=14, nv=10):
    """Tấm da thú có bề dày và nếp sâu: hai chân sau và đuôi thõng xuống, lông lợp kín mặt ngoài."""
    wt = near(kit.cape(mat, hem - 0.05, 0.0, width, nu=12, nv=10)[0])

    def P(u, v):
        x = u * 2 - 1
        drop = hem - legs * math.exp(-((abs(x) - 0.78) / 0.2) ** 2) - (0.1 * math.exp(-(x / 0.16) ** 2) if tail else 0) + 0.03 * math.sin(u * 31 + k)
        z = top - v * (top - drop)
        span = (0.2 + 0.13 * v ** 0.7 - 0.05 * max(0, v - 0.75) * 4 * (1 - abs(x))) * width
        fold = (0.045 * math.sin(x * 7.5 + k) + 0.02 * math.sin(x * 15 + 1 + v * 2)) * v ** 0.8
        return C((x * span + 0.012 * math.sin(v * 9 + k), -0.165 - 0.2 * v ** 0.8 + 0.1 * x * x * (1 - v * 0.5) + fold, z + 0.03 * (1 - v) * (1 - x * x)))
    behind = C((0, -1, 0))
    # Tấm nền lùi sau gốc lông 2 cm: lúc chạy vạt hất lên thành lõm, nền sát gốc thì nuốt hết chùm, lộ mảng trơ.
    out = [grid(nu, nv, lambda u, v: P(u, v) + C((0, 0.02, 0)), mat, lambda u, v, p: wt(p))]
    normal_out(streaked(out[0]), behind)
    lining = grid(nu, nv, lambda u, v: P(u, v) + C((0, 0.034, 0)), inner, lambda u, v, p: wt(p))
    normal_out(streaked(lining), -behind)  # chạy thì tấm da lật lên, mặt trong cũng phải là lông
    out.append(lining)
    out += thatch(P, [(v, n, l * 0.88) for v, n, l in rows], mat, wt, lambda p: behind, 0.34, w * 1.15, k=k, droop=0.05)  # chùm cứng theo gốc: uốn theo vải là bị kéo thành mảng phẳng
    # Lông lót mặt trong: chạy hay ngã thì vạt lật ra, không được lộ tấm trơ.
    out += thatch(lambda u, v: P(u, v) + C((0, 0.036, 0)), [(0.22 + i * 0.12, 10 + i % 2, 0.17) for i in range(7)], inner, wt, lambda p: -behind, 0.5, w * 1.9, k=k + 2, droop=0.0)  # ngắn và vểnh: vải phồng ra thì lòng lõm, chùm dài áp sát bị vải nuốt
    for side in (0.0, 1.0):  # lông mép chìa ra hai bên
        for i in range(12):
            p = P(side, (i + 0.5) / 12)
            out.append(lock(p, C(((side * 2 - 1) * R(0.35, 0.8), -0.1, -1)), behind, w * 0.75, l_edge * R(0.7, 1.35), mat, wt, 0.1, R(-0.3, 0.3)))
    if tail:
        base = P(0.5, 0.97)
        for i in range(12):
            a, t = i * 2.4, i / 12
            out.append(lock(base + C((0.02 * math.sin(a), 0.02 * math.cos(a), 0.05 - t * 0.2)), C((0.25 * math.sin(a), 0.25 * math.cos(a), -1)), C((math.sin(a), math.cos(a), 0.1)), 0.03, 0.17 * R(0.8, 1.2), mat, wt, 0.0))
    return out


def normal_out(part, ref):
    """Tấm hở: mặt phải quay về phía ref, không thì AO nướng ra đen."""
    a = sum(((part.verts[f[1]] - part.verts[f[0]]).cross(part.verts[f[2]] - part.verts[f[0]]) for f in part.faces), V())
    if a.dot(ref) < 0:
        part.faces = [tuple(reversed(f)) for f in part.faces]
    part.sheet = True
    return part


fur = mantle(FUR, [(0.03, 26, 0.09), (0.14, 32, 0.11), (0.26, 38, 0.13), (0.38, 42, 0.14), (0.5, 46, 0.15), (0.62, 50, 0.155), (0.74, 52, 0.16), (0.86, 54, 0.165), (0.97, 54, 0.17)])
fur += pelt(FUR, FUR, [(0.08 + i * 0.066, 20 + i % 2, 0.18) for i in range(15)])
fur += [curve([(-0.17, 0.135, 1.5), (-0.08, 0.172, 1.468), (0, 0.178, 1.46), (0.08, 0.172, 1.468), (0.17, 0.135, 1.5)], [0.015, 0.015], LEATHER, 'chest', seg=5, n=10, flat=0.6)]
fur += both([ball((0.165, 0.15, 1.5), (0.034, 0.018, 0.034), IRON, 'chest', seg=8, rings=5), fang((0.09, 0.176, 1.468), (0.085, 0.19, 1.405), 0.012, 'chest'), fang((0.04, 0.182, 1.462), (0.038, 0.196, 1.385), 0.013, 'chest')])


def sash(mat, z0=1.115, r=0.0):
    return grid(24, 3, lambda u, v: C((math.sin(u * 6.2832) * (0.155 + r + 0.028 * v + 0.012 * math.sin(v * math.pi)), math.cos(u * 6.2832) * (0.117 + r + 0.032 * v + 0.012 * math.sin(v * math.pi)), z0 - v * 0.115)), mat, 'hips', closed=True)


def hoop(z, rx, ry, th, mat, w='hips'):
    return tube([C((math.sin(a) * rx, math.cos(a) * ry, z)) for a in [i / 12 * 6.2832 for i in range(13)]], [th, th], mat, w, seg=4, n=20)


def fur_skirt(mat, rows, a0=30, a1=160, w=0.036):
    """Khố lông hai bên hông, chừa khe trước sau cho bước chân."""
    out = []
    for deg0, deg1 in ((a0, a1), (360 - a1, 360 - a0)):
        P = lambda u, v, a=deg0, b=deg1: C(coat_point(a + (b - a) * u, 1.0 - v * 0.4, 0.028))
        out += thatch(P, rows, mat, lambda p: coat_weights(math.degrees(math.atan2(-p.x, -p.y)) % 360, p.z), lambda p: V((p.x, p.y, 0)), 0.22, w, k=deg0, bend=True)
    return out


gear = [sash(LEATHER)] + [hoop(1.112, 0.161, 0.123, 0.009, WRAP), hoop(1.004, 0.189, 0.154, 0.009, WRAP)]
gear += [ball((0, 0.163, 1.058), (0.06, 0.022, 0.06), IRON, 'hips', seg=10, rings=6)] + skull((0, 0.185, 1.06), 0.042, 'hips', tris=240, jaw=False)
gear += coat(LEATHER, 24, 150, 0.68, 0.06, 0.02, nu=9, nv=5, top=1.05) + coat(LEATHER, 210, 336, 0.68, 0.06, 0.02, nu=9, nv=5, top=1.05)
gear += coat(RED, -19, 19, 0.44, 0.07, 0.034, nu=8, nv=8, top=1.05, trim=WRAP) + coat(RED, 157, 203, 0.44, 0.09, 0.03, nu=6, nv=8, top=1.05)
gear += fur_skirt(FUR, [(0.04, 12, 0.15), (0.26, 14, 0.16), (0.48, 15, 0.17)], w=0.026)

f0, f1 = SEGS['fore_R']
fd = (f1 - f0).normalized()
on = lambda t: f0.lerp(f1, t)
a0, a1 = SEGS['arm_R']


def ring_on(a, b, t, r, h, mat, w, seg=10):
    return tube([a.lerp(b, t - h), a.lerp(b, t + h)], [r, r * 0.97], mat, w, seg=seg, n=1)


def cuff_fur(t, r, l, mat, n=11):
    s = fd.cross(V((0, 1, 0))).normalized()
    q = fd.cross(s)
    out = []
    for i in range(n):
        a = i / n * 6.2832 + R(-0.15, 0.15)
        o = s * math.cos(a) + q * math.sin(a)
        out.append(lock(on(t) + o * r, -fd + o * R(0.3, 0.7), o, 0.023 * R(0.8, 1.3), l * R(0.7, 1.35), mat, 'fore_R', 0.1, R(-0.4, 0.4)))
    return out


def lacing(r0, r1, t0, t1, n=4, th=0.0065):
    """Dây da bắt chéo dọc bao tay."""
    s = fd.cross(V((0, 1, 0))).normalized()
    q = fd.cross(s)
    out = []
    for h in (1, -1):
        pts = []
        for i in range(17):
            k = i / 16
            a = h * k * n * 3.1416
            pts.append(on(t0 + (t1 - t0) * k) + (s * math.cos(a) + q * math.sin(a)) * (r0 + (r1 - r0) * k + 0.003))
        out.append(tube(pts, [th, th], WRAP, 'fore_R', seg=4, n=24))
    return out


bracer = [tube([on(0.3), on(0.62), on(0.97)], [0.075, 0.066, 0.049], LEATHER, 'fore_R', seg=12, n=5)] + lacing(0.073, 0.05, 0.36, 0.9)
bracer += [ring_on(f0, f1, 0.94, 0.054, 0.025, IRON, 'fore_R')] + cuff_fur(0.36, 0.066, 0.1, FUR) + [ring_on(a0, a1, 0.86, 0.076, 0.03, LEATHER, 'arm_R')]
armor0 = mask + fur + gear + both(bracer + fur_top(FUR))

# ---------- rìu hai lưỡi ----------
AXE = {'ks': [(0.0, 0.07, 0.07, 0.07, 0.0), (0.11, 0.058, 0.058, 0.056, 0.0), (0.22, 0.13, 0.13, 0.042, 0.035), (0.33, 0.27, 0.27, 0.032, 0.09), (0.4, 0.36, 0.36, 0.0, 0.14)], 'u': 0.76}  # (ra trước, cao phần trên, cao phần dưới, dày, cong)


def axe_pt(k, s, side, k0=1):
    f, up_, dn, t, c = lerp_poly(AXE['ks'], k)
    return wp((side * t * 0.5, k0 * (f - c * s * s), AXE['u'] + s * (up_ if s > 0 else dn)))


def axe_blade(k0, n=8, core_mat=IRON, edge_mat=STEEL, jag=0.035, runes=((0.56, 0.62, -0.78, 0.78), (0.26, 0.5, -0.12, 0.12))):
    m = len(AXE['ks'])
    loop = [(i / (m - 1), 1) for i in range(m)] + [(i / (m - 1), -1) for i in range(m - 2, -1, -1)]
    chip = [0 if i in (0, n) else R(0, jag) for i in range(n + 1)]  # mép sứt mẻ
    verts = [axe_pt(k - (chip[i] if k == 1 else 0), i / n * 2 - 1, s, k0) for i in range(n + 1) for k, s in loop]
    q, core, edge = len(loop), [], []
    for i in range(n):
        for j in range(q - 1):
            (edge if j in (m - 2, m - 1) else core).append((i * q + j, i * q + j + 1, (i + 1) * q + j + 1, (i + 1) * q + j))
    for i in (0, n):
        for j in range(m - 1):
            f = (i * q + j, i * q + j + 1, i * q + q - 2 - j, i * q + q - 1 - j)
            (edge if j == m - 2 else core).append(tuple(dict.fromkeys(f)))
    if k0 > 0:
        core, edge = [[tuple(reversed(f)) for f in x] for x in (core, edge)]
    out = [Part(verts, core, core_mat, 'weapon'), Part(verts, edge, edge_mat, 'weapon')]
    for side in (1, -1):
        for lo, hi, a, b in runes:
            e = [axe_pt(k, a + (b - a) * i / 8, side, k0) + C((side * 0.004, 0, 0)) for i in range(9) for k in ((lo + hi) / 2 - (hi - lo) / 2 * math.sin(i / 8 * math.pi), (lo + hi) / 2 + (hi - lo) / 2 * math.sin(i / 8 * math.pi))]
            out.append(Part(e, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(8)], GLOW, 'weapon'))
    return out


def binding(z, n, r, pitch=0.034):
    return [shaft([(math.sin(k) * r, math.cos(k) * r, z + i * pitch + pitch * k / 6.283) for k in [x / 6 * 6.283 for x in range(7)]], [0.008, 0.008], WRAP, seg=4, n=7) for i in range(n)]


def tassel(z, n, l, mat, w=0.016, r=0.03):
    out = []
    for i in range(n):
        a = i * 2.4
        o = C((math.sin(a), math.cos(a), 0))
        out.append(lock(wp((math.sin(a) * r, math.cos(a) * r, z)), V((0, 0, -1)) + o * R(0.2, 0.5), o, w, l * R(0.7, 1.3), mat, 'weapon', 0.0, R(-0.3, 0.3)))
    return out


weapon0 = [shaft([(0, 0, -0.72), (0, 0, 0.1), (0, 0, 0.95)], [0.023, 0.025, 0.028], WOOD, seg=8, n=6)]
weapon0 += axe_blade(1) + axe_blade(-1)
weapon0 += [bevel_box(wp((0, 0, AXE['u'])), (0.088, 0.1, 0.2), IRON, 'weapon'), shaft([(0, 0, 0.93), (0, 0, 1.0), (0, 0, 1.2)], [0.036, 0.034, 0.002], IRON, seg=6, n=3)]
weapon0 += [shaft([(0, 0, z - 0.02), (0, 0, z + 0.02)], [0.036, 0.036], IRON, seg=8, n=1) for z in (0.52, -0.62)] + binding(-0.52, 4, 0.027) + binding(0.36, 4, 0.027)
weapon0 += [furred(p, [(0, i / len(p.verts), 0.4) for i in range(len(p.verts))]) for p in [shaft([(0, 0, -0.7), (0, 0, -0.76), (0, 0, -0.9)], [0.034, 0.03, 0.002], TUSK, seg=6, n=3)]] + tassel(0.5, 9, 0.17, FUR)

def beast(c, s, w, yaw=0, pitch=0, tris=760):
    """Sọ thú nanh kiếm: mõm dài, hốc mắt khoét thật, hai nanh lớn, hàng răng. s là cỡ, mõm hướng trước rồi xoay yaw sang phải."""
    m = rot('Z', -yaw) @ rot('X', pitch)
    at = lambda p: C(c) + m @ (C(p) * s)
    e = lambda p, r, mat=BONE, **k: ellipsoid(at(p), tuple(x * s for x in r), mat, w, rot=m, **k)
    lump = [e((0, -0.1, 0.12), (0.6, 0.72, 0.5)), e((0, 0.55, -0.06), (0.36, 0.55, 0.3)), e((0, 0.95, -0.12), (0.3, 0.24, 0.24)), e((0, 0.2, 0.42), (0.12, 0.6, 0.2))]
    for k in (1, -1):
        lump += [e((k * 0.36, 0.42, 0.24), (0.24, 0.26, 0.15)), e((k * 0.5, 0.16, -0.2), (0.17, 0.45, 0.17))]
    cut = [e((k * 0.4, 0.62, 0.06), (0.17, 0.26, 0.15)) for k in (1, -1)] + [e((k * 0.1, 1.18, 0.06), (0.075, 0.2, 0.09)) for k in (1, -1)]
    out = [blob(lump, BONE, w, voxel=0.06 * s, smooth=3, tris=tris, cut=cut)]
    for k in (1, -1):
        out.append(e((k * 0.36, 0.46, 0.06), (0.13, 0.1, 0.1), GLOW, seg=7, rings=5))
        tusk = tube([at((k * 0.22, 0.98, -0.2)), at((k * 0.27, 1.1, -0.68)), at((k * 0.25, 0.9, -1.12))], [0.12 * s, 0.09 * s, 0.004], TUSK, w, seg=6, n=5)
        out.append(furred(tusk, [(math.cos(i % 6), i // 6 / 5, 0.3) for i in range(len(tusk.verts))]))
        out += [tube([at((k * (0.28 + i * 0.035), 0.78 - i * 0.17, -0.2)), at((k * (0.29 + i * 0.035), 0.78 - i * 0.17, -0.46))], [0.055 * s, 0.004], BONE, w, seg=4, n=2) for i in range(4)]
    return out


# ========== hình 1: thợ săn trùm đầu sói ==========
def W_HOOD(p):
    k = max(0, min(1, (p.z - 1.5) / 0.16))
    return {'head': k, 'chest': 1 - k}


hood_ = blob([ball((0, -0.012, 1.815), (0.128, 0.148, 0.115), GREY, 'head'), curve([(0, 0.08, 1.868), (0, 0.17, 1.872), (0, 0.255, 1.848)], [0.07, 0.052, 0.036], GREY, 'head'), ball((0, 0.262, 1.85), (0.034, 0.034, 0.028), GREY, 'head'),
              curve([(0, -0.1, 1.8), (0, -0.14, 1.68), (0, -0.16, 1.55)], [0.11, 0.12, 0.13], GREY, 'head')]
             + both([ball((0.05, 0.1, 1.895), (0.036, 0.04, 0.02), GREY, 'head'), curve([(0.105, 0.03, 1.8), (0.122, 0.0, 1.7), (0.13, -0.03, 1.6)], [0.035, 0.04, 0.045], GREY, 'head')]),
             GREY, W_HOOD, voxel=0.013, smooth=2, tris=560,
             cut=[ball((0, 0.07, 1.735), (0.088, 0.11, 0.092), GREY, 'head')])
hood_bvh = BVHTree.FromPolygons(hood_.verts, hood_.faces)
wolf = [furred(hood_, [((p.x + p.z * 0.7) * 30, 0.42, 0.35) for p in hood_.verts]), ball((0, 0.292, 1.858), (0.02, 0.016, 0.015), kit.SHADOW, 'head', seg=8, rings=5)]
wolf += both([ball((0.052, 0.128, 1.888), (0.016, 0.012, 0.009), GLOW, 'head', seg=7, rings=5), fang((0.026, 0.27, 1.825), (0.028, 0.272, 1.765), 0.01, 'head'), fang((0.04, 0.22, 1.825), (0.043, 0.222, 1.785), 0.008, 'head', n=2), fang((0.05, 0.18, 1.825), (0.053, 0.18, 1.79), 0.008, 'head', n=2)])


def ear(u, v):
    a = (u - 0.5) * 2.6
    r = 0.05 * (1 - v ** 1.6)
    return C((0.078 + 0.035 * v + math.sin(a) * r, -0.035 - 0.03 * v + math.cos(a) * r * 0.8, 1.9 + 0.135 * v))


ears = [furred(grid(6, 4, ear, GREY, 'head'), [(i % 7 / 3 - 1, i // 7 / 4 * 0.5, 0.3) for i in range(35)])]
ears += [lock(C((0.078 + R(-0.03, 0.03), -0.05, 1.91)), C((0.25, -0.35, 1)), C((0, -1, 0.3)), 0.016, R(0.05, 0.08), GREY, 'head', 0.0) for _ in range(4)]
wolf += both(ears)
for row in range(9):  # lông đầu sói rẽ từ mõm ngược về gáy rồi xuống vai
    t = row / 8
    for i in range(9 + min(row, 6)):
        a = (i + 0.5 * (row % 2) + R(-0.2, 0.2)) / (8.5 + min(row, 6)) * 2 - 1
        phi = 0.55 + t * 1.75
        o = C((math.sin(a * 1.75) * math.sin(phi + 0.35), 0.75 * math.cos(phi) * math.cos(a * 1.4), math.cos(a * 1.75) * 0.9 + 0.12)) if row < 7 else C((math.sin(a * 1.9), -math.cos(a * 1.9) - 0.1, 0.1))
        core = C((0, 0.1 * (1 - t) - 0.05, 1.8 if row < 7 else 1.72 - (row - 7) * 0.1))
        hit, nor, _, _ = hood_bvh.ray_cast(core + o.normalized() * 0.5, -o.normalized())
        if hit is None or -hit.y > 0.2:
            continue
        nor = nor if nor.dot(o) > 0 else -nor
        back_ = C((a * 0.5, -1, 0.05 - t * 1.1))
        wolf.append(lock(hit - nor * 0.004, back_ - nor * back_.dot(nor) + nor * 0.22, nor, 0.019 * R(0.8, 1.3), R(0.06, 0.11) * (0.8 + 0.6 * t), GREY, W_HOOD, 0.15, R(-0.35, 0.35)))
for z in (1.8, 1.75, 1.7, 1.65, 1.6, 1.55):  # má và gáy
    for i in range(14):
        a = (i + R(0.1, 0.9)) / 14 * 5.0 + 0.64
        o = C((math.sin(a), math.cos(a), 0))
        hit, nor, _, _ = hood_bvh.ray_cast(C((0, -0.03, z + R(-0.015, 0.015))) + o * 0.5, -o)
        if hit is None:
            continue
        nor = nor if nor.dot(o) > 0 else -nor
        wolf.append(lock(hit - nor * 0.004, C((0, -0.35, -1)) + nor * 0.12, nor, 0.02 * R(0.8, 1.3), R(0.09, 0.14), GREY, W_HOOD, 0.1, R(-0.35, 0.35)))
for i in range(26):  # lông ngắn dọc mõm
    y, a = 0.1 + 0.13 * (i // 2 / 13), (1 if i % 2 else -1) * R(0.15, 1.35)
    o = C((math.sin(a), 0, math.cos(a)))
    hit, nor, _, _ = hood_bvh.ray_cast(C((0, y, 1.862)) + o * 0.2, -o)
    if hit is not None:
        nor = nor if nor.dot(o) > 0 else -nor
        wolf.append(lock(hit - nor * 0.003, C((0, -1, 0)) + nor * 0.3, nor, 0.012, R(0.04, 0.06), GREY, 'head', 0.0, R(-0.3, 0.3)))
hunter = mantle(GREY, [(0.06, 26, 0.1), (0.2, 34, 0.12), (0.34, 40, 0.14), (0.48, 44, 0.15), (0.62, 48, 0.155), (0.76, 48, 0.16), (0.88, 48, 0.16), (0.98, 46, 0.16)], 0.021, 0.17, 2.0)
hide_ = pelt(GREY, GREY, [(0.08 + i * 0.066, 18 + i % 2, 0.19) for i in range(15)], 1.18, 1.5, 0.5, 0.2, 2.0)
paw = [(0.2, 0.13, 1.52), (0.13, 0.172, 1.44), (0.05, 0.19, 1.37), (-0.03 + 0.05, 0.198, 1.29)]
paws = [furred(p, [(0, 0.4, 0.3)] * len(p.verts)) for p in [curve(paw, [0.042, 0.034, 0.028, 0.03], GREY, 'chest', seg=8, n=8, flat=0.7)]]
path = lib.bezier([C(p) for p in paw], 7)
paws += [lock(path[i] + C((R(-0.02, 0.02), 0.018, 0)), path[min(7, i + 1)] - path[max(0, i - 1)], C((0.2, 1, 0.2)), 0.024, 0.1 * R(0.8, 1.2), GREY, 'chest', 0.1, R(-0.4, 0.4)) for i in range(7) for _ in range(2)]
paws += [fang((0.008 + i * 0.013, 0.215, 1.268), (0.004 + i * 0.013, 0.235, 1.222), 0.006, 'chest', seg=4, n=2) for i in range(3)]
hide_ += both(paws)
kilt = [sash(LEATHER), hoop(1.112, 0.161, 0.123, 0.009, WRAP), hoop(1.004, 0.189, 0.154, 0.012, WRAP), bevel_box(C((0, 0.166, 1.06)), (0.09, 0.022, 0.075), IRON, 'hips')]
for i in range(11):  # váy dải da đính đinh
    d0 = 18 + i * 29.5
    kilt += coat(LEATHER if i % 2 else WRAP, d0, d0 + 26, 0.66 + 0.05 * (i % 3), 0.02, 0.024 + 0.008 * (i % 2), nu=2, nv=4, top=1.03)
    p = coat_point(d0 + 13, 0.74 + 0.05 * (i % 3), 0.052)
    kilt.append(ball(p, (0.016, 0.016, 0.016), IRON, coat_weights(d0 + 13, p[2]), seg=6, rings=4))
kilt += [pouch(0.17, 0.09, 0.98), curve([(-0.2, 0.05, 1.04), (-0.215, 0.05, 0.9), (-0.22, 0.03, 0.74)], [0.026, 0.024, 0.01], LEATHER, 'hips', seg=6, n=5), curve([(-0.2, 0.05, 1.04), (-0.192, 0.055, 1.14)], [0.014, 0.018], WOOD, 'hips', seg=6, n=2)]
strap = [curve([(0.19, 0.11, 1.5), (0.06, 0.168, 1.37), (-0.08, 0.15, 1.2), (-0.15, 0.08, 1.1)], [0.022, 0.022], LEATHER, 'chest', seg=5, n=12, flat=0.45)]
mitt = [tube([on(0.34), on(0.62), on(0.97)], [0.073, 0.066, 0.05], WRAP, 'fore_R', seg=12, n=5)] + lacing(0.072, 0.051, 0.38, 0.9, 5) + cuff_fur(0.4, 0.064, 0.13, GREY, 14)
gait = lambda u, v: C((0.12 + math.sin(u * 6.2832) * (0.082 - 0.006 * v), 0.012 - 0.022 * v + math.cos(u * 6.2832) * (0.088 - 0.006 * v), 0.47 - v * 0.2))
warm = thatch(gait, [(0.02, 12, 0.12), (0.5, 13, 0.13)], GREY, lambda p: 'shin_R', lambda p: p - C((0.12, 0, p.z)), 0.22, 0.028, k=1.0) + [girdle(0.475, 0.08, 0.014, LEATHER, 0.0, 'shin_R', 0.012)]
hunter += both(warm + fur_top(GREY))  # ghệt lông chỉ đi với áo lông, Tủy Lạnh và Dịch Hạch có ghệt riêng
armor1 = kilt + strap + both(mitt)

# ---------- rìu râu cán dài ----------
AXE = {'ks': [(0.0, 0.075, 0.075, 0.075, 0.0), (0.1, 0.055, 0.06, 0.055, 0.0), (0.18, 0.08, 0.15, 0.042, 0.0), (0.29, 0.17, 0.34, 0.03, 0.03), (0.37, 0.24, 0.44, 0.0, 0.07)], 'u': 0.84}
weapon1 = [shaft([(0, -0.03, -0.8), (0, 0.012, -0.2), (0, -0.012, 0.45), (0, 0, 1.0)], [0.026, 0.022, 0.024, 0.027], WOOD, seg=8, n=12)] + []
beard_axe = axe_blade(1, 12, runes=((0.6, 0.67, -0.82, 0.7),))
weapon1 += [bevel_box(wp((0, -0.02, AXE['u'])), (0.084, 0.12, 0.17), IRON, 'weapon'), shaft([(0, 0, 0.99), (0, 0, 1.05)], [0.034, 0.024], IRON, seg=8, n=2)]
weapon1 += binding(0.5, 6, 0.027) + binding(-0.42, 7, 0.026) + tassel(0.5, 16, 0.26, GREY, 0.02) + [shaft([(0, -0.03, -0.79), (0, -0.035, -0.87)], [0.032, 0.026], IRON, seg=8, n=2)]
weapon1 += [shaft([(math.sin(a) * 0.03, math.cos(a) * 0.03, 0.52), (math.sin(a) * 0.05, math.cos(a) * 0.05, 0.42), (math.sin(a) * 0.045, math.cos(a) * 0.045, 0.36)], [0.004, 0.004], WRAP, seg=3, n=3) for a in (1.0, 3.4)]
weapon1 += [ellipsoid(wp((math.sin(a) * 0.045, math.cos(a) * 0.045, 0.34)), (0.017, 0.017, 0.022), BONE, 'weapon', seg=7, rings=5) for a in (1.0, 3.4)]

# ========== hình 2: cuồng tướng đeo ngà voi ==========
crest = []
for i in range(15):  # bờm dựng giữa đầu cạo trọc
    t = i / 14
    b = C((0, 0.09 - 0.19 * t, 1.812 + 0.035 * math.sin(min(1, t * 1.25) * math.pi) - 0.05 * t))
    for k in (-1, 0, 1):
        crest.append(lock(b + C((k * 0.014, R(-0.006, 0.006), 0)), C((k * 0.22 + R(-0.1, 0.1), -0.45 - t * 0.9, 1.15 - t * 0.85)), C((k or 0.2, -0.3, 0.3)), 0.021 * R(0.8, 1.2), (0.2 - 0.03 * t) * R(0.75, 1.2), HAIR, 'head', 0.05, R(-0.25, 0.25)))
crest += braid([(0, -0.1, 1.79), (0, -0.2, 1.68), (0, -0.235, 1.5), (0, -0.23, 1.28)], 0.036, 10, w_hair)
crest += both([drawn([(0.035, 1.8), (0.055, 1.79), (0.07, 1.775)], 0.012, 5, tree=face_bvh, ws=lambda p: {'head': 1.0}), ring_on(C((0.084, 0.0, 1.7)), C((0.1, 0.0, 1.7)), 0.5, 0.012, 0.3, GOLD, 'head', 8)])
rack = both([horned([(0.12, -0.17, 1.36), (0.33, -0.27, 1.55), (0.5, -0.25, 1.86), (0.44, -0.08, 2.16)], [0.056, 0.06, 0.042, 0.003], TUSK, 'chest', seg=9, n=20, ring=0.03)]
            + [curve([(x, f, u), (x + 0.02, f - 0.008, u + 0.016)], [r, r], IRON, 'chest', seg=9, n=1) for x, f, u, r in ((0.2, -0.215, 1.42, 0.066), (0.33, -0.272, 1.55, 0.067))]
            )
rack += [bevel_box(C((0, -0.17, 1.36)), (0.2, 0.05, 0.14), LEATHER, 'chest', b=0.3)]
harness = [ball((0, 0.17, 1.33), (0.07, 0.022, 0.07), IRON, 'chest', seg=12, rings=6), ball((0, 0.187, 1.33), (0.03, 0.016, 0.03), GLOW, 'chest', seg=8, rings=5)]
harness += both([curve([(0.0, -0.17, 1.36), (0.1, -0.165, 1.4), (0.2, -0.1, 1.56), (0.2, 0.05, 1.575), (0.14, 0.14, 1.48), (0.04, 0.172, 1.35)], [0.024, 0.024], LEATHER, 'chest', seg=5, n=18, flat=0.5),
                 curve([(0.02, 0.17, 1.3), (0.1, 0.14, 1.2), (0.15, 0.06, 1.1)], [0.02, 0.02], LEATHER, 'chest', seg=5, n=8, flat=0.5)])


def shoulder(mats, spikes, n=3, s=1.0):
    """Vai giáp ba phiến chồng, bên phải; `both` hoặc lật để ra bên trái."""
    core, rim = mats
    pad = []
    for i in range(n):
        c, tilt, k = V((0.29 + i * 0.05, -0.015, 1.5 - i * 0.062)), math.radians(20 + i * 24), (1.12 - i * 0.07) * s

        def dome(u, v, c=c, tilt=tilt, k=k):
            a, b = u * 2 * math.pi, v * 1.25
            x, y, z = math.sin(b) * math.cos(a) * 0.125 * k, math.sin(b) * math.sin(a) * 0.15 * k, math.cos(b) * 0.1 * k
            return C((c.x + x * math.cos(tilt) + z * math.sin(tilt), c.y + y, c.z + z * math.cos(tilt) - x * math.sin(tilt)))
        bone_of = 'clav_R' if i == 0 else 'arm_R'
        pad += [grid(14, 4, dome, core, bone_of, closed=True), tube([dome(x / 14, 1.0) for x in range(15)], [0.011, 0.011], rim, bone_of, seg=4, n=16)]
    return pad + [fang(b, t, r, 'clav_R', (0.05, 0, -0.02), seg=6, n=5) for b, t, r in spikes]


def mirrored(parts):
    return both(parts)[len(parts):]


SPIKES = (((0.3, -0.06, 1.64), (0.36, -0.17, 1.93), 0.034), ((0.37, -0.05, 1.62), (0.52, -0.13, 1.84), 0.032), ((0.41, -0.03, 1.56), (0.62, -0.06, 1.68), 0.028))
warlord = mirrored(shoulder((IRON, LEATHER), [(b, tuple(x + (y - x) * 0.8 for x, y in zip(b, t)), r) for b, t, r in SPIKES], 3, 1.12) + [ball((0.33 + 0.075 * math.cos(a), 0.0 + 0.1 * math.sin(a), 1.585 + 0.0 * a), (0.012, 0.012, 0.012), GOLD, 'clav_R', seg=6, rings=4) for a in (0.9, 1.6, 2.3)])
chain = []
for i in range(26):  # xích quấn cánh tay phải trần
    k = i / 25
    a = k * 3.2 * 6.2832
    ax = (a1 - a0).normalized()
    s = ax.cross(V((0, 1, 0))).normalized()
    o = s * math.cos(a) + ax.cross(s) * math.sin(a)
    chain.append(ellipsoid(a0.lerp(a1, 0.22 + 0.62 * k) + o * (0.094 - 0.014 * k), (0.012, 0.024, 0.017), IRON, 'arm_R', seg=6, rings=4, rot=Matrix((o, ax.cross(o) if i % 2 else ax, ax if i % 2 else ax.cross(o))).transposed()))
waist = [sash(IRON, 1.13, 0.004), hoop(1.125, 0.168, 0.13, 0.012, LEATHER), hoop(1.012, 0.194, 0.158, 0.014, LEATHER)] + skull((0, 0.2, 1.07), 0.052, 'hips', tris=300)
waist += fur_skirt(FUR, [(0.0, 14, 0.17), (0.2, 16, 0.19), (0.4, 17, 0.2), (0.6, 17, 0.2)], 20, 172, 0.029)
waist += coat(LEATHER, 22, 158, 0.72, 0.05, 0.018, nu=8, nv=4, top=1.04) + coat(LEATHER, 202, 338, 0.72, 0.05, 0.018, nu=8, nv=4, top=1.04)
waist += coat(RED, -15, 15, 0.36, 0.1, 0.034, nu=6, nv=9, top=1.03) + coat(RED, 150, 210, 0.2, 0.2, 0.04, nu=12, nv=11, top=1.04)  # vạt sau xẻ rách dài
fist = [tube([on(0.24), on(0.55), on(0.98)], [0.085, 0.078, 0.057], IRON, 'fore_R', seg=10, n=4)] + [ring_on(f0, f1, t, r, 0.03, LEATHER, 'fore_R') for t, r in ((0.28, 0.091), (0.6, 0.083), (0.92, 0.066))]
for i in range(3):
    b = on(0.34 + i * 0.2)
    fist.append(horned([(-(b.x), -(b.y + 0.05), b.z + 0.03), (-(b.x - 0.02), -(b.y + 0.1), b.z + 0.085), (-(b.x - 0.045), -(b.y + 0.11), b.z + 0.15)], [0.022, 0.015, 0.002], TUSK, 'fore_R', seg=5, n=3))


def greave(mat, rim, w='shin_R'):
    plate = normal_out(grid(8, 5, lambda u, v: C((0.12 + math.sin((u - 0.5) * 2.8) * (0.1 - v * 0.012), 0.012 + math.cos((u - 0.5) * 2.8) * (0.108 - v * 0.02), 0.49 - v * 0.33 - abs(u - 0.5) * 0.1 * (1 - v))), mat, w), C((0, 1, 0)))
    return [plate, curve([(0.045, 0.06, 0.45), (0.12, 0.13, 0.5), (0.195, 0.06, 0.45)], [0.013, 0.015, 0.013], rim, w, seg=5, n=8), fang((0.12, 0.115, 0.47), (0.12, 0.215, 0.56), 0.03, w, (0, 0.02, -0.01), seg=6)]


armor2 = harness + waist + both(fist + greave(IRON, LEATHER))

# ---------- đao rìu răng cưa, lưng búa ----------
AXE = {'ks': [(0.0, 0.1, 0.1, 0.1, 0.0), (0.1, 0.12, 0.15, 0.08, 0.0), (0.26, 0.25, 0.27, 0.06, 0.0), (0.41, 0.33, 0.31, 0.046, 0.02), (0.48, 0.38, 0.33, 0.0, 0.03)], 'u': 0.84}
weapon2 = [shaft([(0, 0, -0.76), (0, 0, 0.1), (0, 0, 1.05)], [0.028, 0.03, 0.035], WOOD, seg=8, n=6)]
saw = axe_blade(1, 13, jag=0.0, runes=((0.3, 0.37, -0.7, 0.7), (0.5, 0.56, -0.6, 0.6)))
for i in range(6):  # răng thép hàn dọc mép
    s = -0.86 + i * 0.35
    p = axe_pt(0.94, s, 0)
    saw.append(tube([p, p + C((0, 0.1 + 0.02 * (i % 2), 0.035))], [0.03, 0.002], STEEL, 'weapon', seg=4, n=2, flat=0.5))
weapon2 += [bevel_box(wp((0, -0.02, 0.84)), (0.12, 0.17, 0.27), IRON, 'weapon')]
saw += [bevel_box(wp((0, -0.2, 0.84)), (0.17, 0.22, 0.2), IRON, 'weapon', b=0.16)] + [shaft([(x, -0.3, 0.84 + z), (x * 1.1, -0.39, 0.84 + z * 1.15)], [0.032, 0.002], STEEL, seg=4, n=2) for x in (-0.045, 0.045) for z in (-0.055, 0.055)]
weapon2 += [shaft([(0, 0, z - 0.024), (0, 0, z + 0.024)], [0.044, 0.044], IRON, seg=8, n=1) for z in (0.44, 0.1, -0.66)] + binding(-0.5, 5, 0.032) + binding(0.18, 6, 0.034) + tassel(0.42, 10, 0.2, HAIR, 0.02, 0.04)
weapon2 += [shaft([(0, 0, -0.75), (0, 0, -0.8), (0, 0, -0.86)], [0.05, 0.056, 0.03], IRON, seg=8, n=3)]

# ========== hình 3: Chiến Vương Bắc Địa ==========
BLACK = material('black_iron', (0.075, 0.072, 0.082), (0.04, 0.038, 0.045), 0.42, 0.5, bump='hammer', scale=40, strength=0.35, edge=(0.34, 0.32, 0.31), edge_amt=0.9, rough2=0.3)
BRASS = material('war_gold', (0.46, 0.26, 0.075), (0.27, 0.135, 0.037), 0.36, 0.6, bump='hammer', scale=50, strength=0.25, edge=(0.7, 0.52, 0.26), edge_amt=0.8)
worn(BLACK, 0.6, 0.7), worn(BRASS, 0.6, 0.6, (0.75, 0.6, 0.34))
helm = [blob([ball((0, 0.012, 1.812), (0.122, 0.142, 0.108), BLACK, 'head'), ball((0, 0.13, 1.838), (0.104, 0.05, 0.03), BLACK, 'head')]
             + both([ball((0.098, 0.05, 1.735), (0.028, 0.082, 0.075), BLACK, 'head'), curve([(0.02, 0.158, 1.835), (0.012, 0.172, 1.775), (0.008, 0.168, 1.715)], [0.024, 0.02, 0.012], BLACK, 'head')]),
             BLACK, 'head', voxel=0.01, smooth=2, tris=620, cut=both([ball((0.056, 0.16, 1.787), (0.034, 0.06, 0.021), BLACK, 'head', rot=rot('Y', 14))]))]
helm += [tube([C((math.sin(a) * 0.128, 0.012 + math.cos(a) * 0.15, 1.822 + 0.018 * math.cos(a))) for a in [i / 14 * 6.2832 for i in range(15)]], [0.013, 0.013], BRASS, 'head', seg=5, n=20)]
helm += [curve([(0, 0.172, 1.84), (0, 0.13, 1.905), (0, 0.02, 1.935), (0, -0.1, 1.89), (0, -0.14, 1.8)], [0.016, 0.02, 0.022, 0.02, 0.014], BRASS, 'head', seg=5, n=10)]
helm += both([ball((0.055, 0.12, 1.787), (0.03, 0.02, 0.018), GLOW, 'head', seg=8, rings=6)])
ram = [(0.1, -0.005, 1.86), (0.21, -0.05, 1.96), (0.335, -0.07, 1.955), (0.4, -0.01, 1.85), (0.385, 0.095, 1.765), (0.33, 0.185, 1.8), (0.325, 0.215, 1.89)]
side = [horned(ram, [0.062, 0.068, 0.062, 0.052, 0.038, 0.022, 0.003], HORN, 'head', seg=8, n=24, ring=0.12)]
path = lib.bezier([C(p) for p in ram], 26)
for i, r in ((2, 0.08), (11, 0.078)):  # khoen vàng dọc sừng
    side.append(tube([path[i].lerp(path[i + 1], 0.1), path[i].lerp(path[i + 1], 0.75)], [r, r * 0.98], BRASS, 'head', seg=9, n=1))
helm += both(side)
for i in range(12):  # mào lông đỏ dựng dọc sống mũ
    t = i / 11
    b = C((0, 0.1 - t * 0.25, 1.92 + 0.03 * math.sin(t * math.pi) - 0.09 * t * t))
    for k in (-1, 1):
        helm.append(lock(b, C((k * 0.12 + R(-0.08, 0.08), -0.75 - t * 0.5, 1 - t * 0.9)), C((k, -0.2, 0.2)), 0.024, 0.2 * R(0.8, 1.25), HAIR, 'head', 0.1, R(-0.2, 0.2)))

royal = mantle(SNOW, [(0.05, 24, 0.1), (0.22, 30, 0.12), (0.4, 36, 0.14), (0.58, 40, 0.15), (0.76, 42, 0.16), (0.94, 42, 0.17)], 0.026, 0.22, 4.0)


def drape(u, v):
    x = u * 2 - 1
    z = 1.5 - v * (1.5 - 0.17 - 0.1 * (0.5 + 0.5 * math.sin(u * 37 + math.sin(u * 11) * 4)))
    fold = 0.05 * math.sin(x * 8.5 + 0.6) * v ** 0.7 + 0.02 * math.sin(x * 17 + v * 3) * v
    top = max(0, 1 - v / 0.45) ** 1.5  # trên cùng vải vắt qua vai, hai mép ôm ra trước nên nhìn chéo không hở lưng
    return C((x * ((0.2 + 0.14 * v) * 1.42 + 0.05 * top), -0.155 - 0.22 * v ** 0.8 + (0.09 * (1 - v * 0.6) + 0.06 * (1 - v)) * x * x + 0.1 * top * x ** 4 + fold, z + 0.03 * (1 - v) * (1 - x * x) + 0.03 * top))



def sewn(x, y):
    """Đường thêu áo choàng: viền đôi, răng sói dọc hai mép và gấu, đầu bò rừng giữa lưng."""
    e = np.minimum(np.minimum(x, 1 - x) * 0.72, y * 1.25)  # khoảng cách tới mép, đơn vị chừng mét
    along = np.where(np.minimum(x, 1 - x) * 0.72 < y * 1.25, y * 1.25, x * 0.72)
    tooth = np.abs((along * 22) % 1 - 0.5) * 2
    band = ((np.abs(e - 0.028) < 0.005) | (np.abs(e - 0.082) < 0.005) | ((e > 0.034) & (e < 0.034 + 0.04 * tooth))).astype(float)
    a, b = np.abs(x - 0.5) * 0.72, (y - 0.5) * 1.25
    horn_ = stroke(a, b, [(0.0, 0.05), (0.06, 0.055), (0.12, 0.09), (0.135, 0.15), (0.1, 0.2)]) < 0.014 - 0.05 * np.clip(b - 0.1, 0, 0.2)
    head_ = (a < 0.05 - 0.16 * np.abs(b + 0.02)) & (np.abs(b + 0.02) < 0.13) & (np.hypot(a - 0.022, b - 0.01) > 0.011)
    ring_ = np.abs(np.hypot(a, b - 0.03) - 0.215) < 0.007
    ink_ = np.maximum(band, horn_ | head_ | ring_)
    stitch = 0.5 + 0.5 * np.sin((x * 0.72 + y * 1.25) * 700)
    return 0.5 + ink_ * (0.2 + 0.25 * stitch), 0, ink_ * (0.7 + 0.3 * stitch)


CLOAK = threads(material('cloak', (0.17, 0.021, 0.014), (0.085, 0.01, 0.009), 0.9, bump='weave', scale=45, strength=0.4))
drawn_on(CLOAK, stencil('sewn', sewn), coords(CLOAK), (0.42, 0.25, 0.075), 0.5)


w_drape = near(kit.cape(RED, 0.16, 0.0, 1.35, nu=12, nv=10)[0])
royal += [furred(normal_out(grid(16, 9, drape, CLOAK, lambda u, v, p: w_drape(p)), C((0, -1, 0))), [(i % 17 / 16, 1 - i // 17 / 9, 0) for i in range(170)]), normal_out(grid(16, 9, lambda u, v: drape(u, v) + C((0, 0.014, 0)), LEATHER, lambda u, v, p: w_drape(p)), C((0, 1, 0)))]
for e in (0.0, 1.0):
    royal.append(normal_out(grid(1, 9, lambda u, v: drape(abs(e - u * 0.05), v) + C((0, -0.006, 0)), BRASS, lambda u, v, p: w_drape(p)), C((0, -1, 0))))
for i in range(34):  # viền lông dưới gấu áo choàng
    p = drape((i + 0.5) / 34, 0.96 - 0.05 * (i % 2))
    royal.append(lock(p, C((R(-0.25, 0.25), -0.25, -1)), C((0, -1, 0.2)), 0.034, 0.15 * R(0.7, 1.3), SNOW, w_drape, 0.05, R(-0.3, 0.3)))

pad = shoulder((BLACK, BRASS), SPIKES) + beast((0.335, 0.045, 1.6), 0.172, 'clav_R', yaw=42, pitch=6, tris=520)
trunk = both([curve([(0.2, 0.125, 1.49), (0.12, 0.172, 1.4), (0.045, 0.172, 1.31)], [0.02, 0.018], LEATHER, 'chest', seg=5, n=6, flat=0.6)])
trunk += [ball((0, 0.172, 1.285), (0.062, 0.022, 0.062), BRASS, 'chest', seg=10, rings=6), ball((0, 0.186, 1.285), (0.034, 0.02, 0.034), GLOW, 'chest', seg=8, rings=5)]
for i in range(9):  # vòng cổ vuốt thú
    a = math.radians(-64 + i * 16)
    x, y = math.sin(a) * 0.17, 0.02 + math.cos(a) * 0.145
    trunk.append(fang((x, y, 1.515 - 0.045 * math.cos(a)), (x * 1.05, y + 0.03, 1.43 - 0.055 * math.cos(a)), 0.013, 'chest', n=2))
trunk += [grid(24, 3, lambda u, v: C((math.sin(u * 6.2832) * (0.163 + 0.03 * v + 0.016 * math.sin(v * math.pi)), math.cos(u * 6.2832) * (0.124 + 0.034 * v + 0.016 * math.sin(v * math.pi)), 1.135 - v * 0.145)), BLACK, 'hips', closed=True)]
trunk += [hoop(1.132, 0.169, 0.13, 0.014, BRASS), hoop(0.994, 0.198, 0.162, 0.014, BRASS)]
trunk += beast((0, 0.17, 1.075), 0.088, 'hips', pitch=10, tris=420)
trunk += coat(RED, -20, 20, 0.26, 0.08, 0.036, nu=8, nv=9, top=1.03, trim=BRASS) + coat(LEATHER, 24, 156, 0.6, 0.05, 0.02, nu=9, nv=5, top=1.05) + coat(LEATHER, 204, 336, 0.6, 0.05, 0.02, nu=9, nv=5, top=1.05)
for deg0, hem in ((38, 0.62), (74, 0.58), (110, 0.62)):  # phiến giáp hông viền vàng
    for s in (1, -1):
        d0, d1 = sorted((s * (deg0 - 15), s * (deg0 + 15)))
        trunk += coat(BLACK, d0 % 360, d1 % 360, hem, 0.0, 0.05, nu=3, nv=4, top=1.02, trim=BRASS)
arm_gear = [tube([on(0.22), on(0.5), on(0.97)], [0.088, 0.082, 0.058], BLACK, 'fore_R', seg=10, n=4)] + [ring_on(f0, f1, t, r, 0.03, BRASS, 'fore_R') for t, r in ((0.24, 0.096), (0.94, 0.066))]
arm_gear += [horned([(-(on(t).x), -(on(t).y + 0.05), on(t).z + 0.03), (-(on(t).x - 0.02), -(on(t).y + 0.1), on(t).z + 0.085), (-(on(t).x - 0.045), -(on(t).y + 0.11), on(t).z + 0.15)], [0.022, 0.015, 0.002], TUSK, 'fore_R', seg=5, n=3) for t in (0.34, 0.54, 0.74)]
arm_gear += [ring_on(a0, a1, 0.84, 0.084, 0.08, BRASS, 'arm_R')]
armor3 = helm + royal + both(pad) + trunk + both(arm_gear + greave(BLACK, BRASS) + sabaton(BLACK, BRASS) + fur_top(SNOW))

# ---------- Đại phủ: hai lưỡi trăng khuyết quanh sọ thú ----------
AXE = {'ks': [(0.0, 0.085, 0.085, 0.09, 0.0), (0.13, 0.072, 0.072, 0.07, 0.0), (0.26, 0.21, 0.21, 0.052, 0.05), (0.4, 0.4, 0.4, 0.04, 0.15), (0.5, 0.52, 0.52, 0.0, 0.26)], 'u': 0.88}
HEAD_U = AXE['u']
weapon3 = [shaft([(0, 0, -0.78), (0, 0, 0.1), (0, 0, 1.1)], [0.027, 0.029, 0.033], WOOD, seg=8, n=6)]
weapon3 += axe_blade(1, 12, BLACK, STEEL) + axe_blade(-1, 12, BLACK, STEEL)
for k0 in (1, -1):  # rãnh lửa chạy sát mép lưỡi
    for sd in (1, -1):
        e = [axe_pt(k, i / 12 * 1.8 - 0.9, sd, k0) + C((sd * 0.004, 0, 0)) for i in range(13) for k in (0.79, 0.86)]
        weapon3.append(Part(e, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(12)], GLOW, 'weapon'))
weapon3 += [bevel_box(wp((0, 0, HEAD_U)), (0.105, 0.13, 0.25), BRASS, 'weapon'), shaft([(0, 0, 1.08), (0, 0, 1.18), (0, 0, 1.5)], [0.05, 0.046, 0.002], BLACK, seg=6, n=3)]
for s in (1, -1):  # sọ nhìn ra hai mặt bên của lưỡi
    turn = rot('Z', 90 * s) @ rot('X', -90)
    for p in beast((0, 0, 0), 0.115, 'weapon', tris=420):
        q = p.moved(Matrix.Translation(wp((0, 0, HEAD_U - 0.02)) + C((s * 0.05, 0, 0))) @ turn.to_4x4())
        weapon3.append(furred(q, p.fur) if hasattr(p, 'fur') else q)
weapon3 += [shaft([(0, 0, z - 0.022), (0, 0, z + 0.022)], [0.042, 0.042], BRASS, seg=8, n=1) for z in (0.42, 0.14, -0.66)] + binding(-0.56, 4, 0.031, 0.04) + binding(0.2, 4, 0.031, 0.04)
weapon3 += [shaft([(0, 0, -0.76), (0, 0, -0.84), (0, 0, -1.05)], [0.042, 0.038, 0.002], BONE, seg=6, n=3)] + tassel(0.4, 12, 0.2, HAIR, 0.02, 0.036)


# ========== mảnh rời: mười trang phục, mười bóng đen ==========
STONE = material('grave_stone', (0.1, 0.105, 0.1), (0.052, 0.058, 0.055), 0.95, bump='crack', scale=14, strength=0.7, edge=(0.25, 0.26, 0.24), edge_amt=0.8)
ICE = material('ice', (0.2, 0.3, 0.36), (0.09, 0.18, 0.26), 0.2, bump='crack', scale=12, strength=0.3, edge=(0.5, 0.62, 0.68), edge_amt=0.9, glow=0.1)



def carved(x, y):
    """Mặt bia: viền đục, chữ thập trong vòng, năm hàng chữ khắc mòn dần, vết nứt, rêu bám chân và đỉnh."""
    X, Z, g = x * 0.68 - 0.34, y * 1.3 - 0.16, np.random.default_rng(5)
    inner = [(-0.235, -0.07), (-0.245, 0.8)] + [(-0.245 * math.cos(a), 0.8 + 0.255 * math.sin(a)) for a in np.linspace(0, math.pi, 13)] + [(0.24, 0.8), (0.225, -0.07)]
    edge_ = stroke(X, Z, inner)
    cross = np.minimum(np.minimum(stroke(X, Z, [(0, 0.63), (0, 1.0)]), stroke(X, Z, [(-0.12, 0.86), (0.12, 0.86)])), np.abs(np.hypot(X, Z - 0.86) - 0.085))
    runes = np.full(x.shape, 9.0)
    for r_, z0 in enumerate((0.55, 0.475, 0.275, 0.2, 0.0)):
        for i in range(8):
            cx = -0.185 + i * 0.053 + g.uniform(-0.004, 0.004)
            if g.random() < 0.06 * r_:
                continue  # chữ đã mòn mất
            runes = np.minimum(runes, stroke(X, Z, [(cx, z0), (cx, z0 + 0.048)]))
            for _ in range(2):
                a, b = g.uniform(0, 0.048, 2)
                runes = np.minimum(runes, stroke(X, Z, [(cx, z0 + a), (cx + g.choice((-0.017, 0.017)), z0 + b)]))
    crack = np.full(x.shape, 9.0)
    for px, pz, dx, dz in ((0.3, 0.66, -0.06, -0.035), (-0.3, 0.42, 0.06, 0.02), (0.06, -0.14, -0.02, 0.06), (-0.12, 1.1, 0.03, -0.06)):
        path_ = [(px, pz)]
        for _ in range(6):
            path_.append((path_[-1][0] + dx * g.uniform(0.3, 1.2) + g.uniform(-0.025, 0.025), path_[-1][1] + dz * g.uniform(0.3, 1.2) + g.uniform(-0.03, 0.03)))
        crack = np.minimum(crack, stroke(X, Z, path_) + 0.0012 * np.hypot(X - px, Z - pz) / 0.1)
    cut = lambda d, r: np.clip(1.4 - d / r, 0, 1)
    fuzz = sum(np.sin(X * a + b * Z + c) * np.sin(Z * a * 0.9 - b * X + 2 * c) for a, b, c in ((31, 9, 0.3), (73, 40, 1.7), (161, 90, 4.0), (330, 150, 2.2))) / 4
    moss = np.clip((np.maximum(0.24 - Z, (Z - 0.93) * 1.6) * 3 + fuzz * 1.5 + (X > 0.12) * 0.25) * 3 - 0.35, 0, 1)
    deep = np.maximum.reduce([cut(edge_, 0.009), cut(cross, 0.013), cut(runes, 0.0055), cut(crack, 0.006)])
    return 0.5 - 0.5 * deep + moss * (0.1 + 0.25 * fuzz), np.maximum(cut(cross, 0.011), cut(runes, 0.005) * 0.55 * (Z > 0.4)), moss * (1 - deep)


GRAVE = worn(material('grave_slab', (0.17, 0.175, 0.165), (0.085, 0.092, 0.088), 0.95, bump='crack', scale=14, strength=0.7, edge=(0.3, 0.31, 0.29), edge_amt=0.8), 0.7, 0.5, (0.27, 0.275, 0.26), 13.0)
x_, z_, _ = coords(GRAVE)
g_ = graph(GRAVE)[2]
drawn_on(GRAVE, stencil('carved', carved, 1024), (g_(x_, -0.34, 0.34), g_(z_, -0.16, 1.14)), (0.085, 0.125, 0.035), 1.0, 0.16)


# Khối ít đỉnh thì đỉnh nào cũng là cạnh nhọn, vân sờn cạnh phủ trắng cả mặt như sứ: dùng bản gần như không sờn.
DULL = {IRON: material('iron_plain', (0.15, 0.145, 0.155), (0.075, 0.07, 0.074), 0.5, 0.45, bump='hammer', scale=42, strength=0.4, edge=(0.3, 0.29, 0.285), edge_amt=0.22, rough2=0.34),
        BLACK: material('black_plain', (0.075, 0.072, 0.082), (0.04, 0.038, 0.045), 0.42, 0.5, bump='hammer', scale=40, strength=0.4, edge=(0.26, 0.24, 0.235), edge_amt=0.22, rough2=0.3)}


def on_weapon(f, u, side):
    return wp((side, f, u))


def plate(outline, th, core, edge, at=on_weapon, w='weapon', bevel=0.03):
    """Tấm phẳng mép vát theo đường viền kín (ngang, cao); at(ngang, cao, bề dày) đặt nó vào chỗ."""
    P = [V((*p, 0)) for p in outline]
    n = len(P)
    turn = 1 if sum(P[i].cross(P[(i + 1) % n]).z for i in range(n)) > 0 else -1
    inner = []
    for i, p in enumerate(P):
        a, b = (p - P[i - 1]).normalized(), (P[(i + 1) % n] - p).normalized()
        d = a + b
        d = V((-d.y, d.x, 0)).normalized() * turn
        inner.append(p + d * bevel)
    verts = [at(p.x, p.y, 0) for p in P] + [at(p.x, p.y, s * th / 2) for s in (1, -1) for p in inner]
    rim = [f for i in range(n) for j in ((i + 1) % n,) for f in ((i, j, n + j, n + i), (j, i, 2 * n + i, 2 * n + j))]
    return [Part(verts, [tuple(range(n, 2 * n)), tuple(reversed(range(2 * n, 3 * n)))], core, w), Part(verts, rim, edge, w)]


def loft(prof, at, mat, w, seg=18, power=4.0):
    """Khối rèn: tiết diện vuông bo góc chạy dọc theo trục, prof = [(vị trí, nửa rộng, nửa cao)], at(rộng, cao, vị trí) đặt vào chỗ."""
    verts = []
    for s, a, b in prof:
        for i in range(seg):
            c, d = math.cos((i + 0.5) / seg * 6.2832), math.sin((i + 0.5) / seg * 6.2832)
            k = (abs(c) ** power + abs(d) ** power) ** (-1 / power)
            verts.append(at(a * c * k, b * d * k, s))
    faces = [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for j in range(len(prof) - 1) for i in range(seg)]
    return Part(verts, faces + [tuple(reversed(range(seg))), tuple(range(len(verts) - seg, len(verts)))], mat, w)


def coals(name, hot, crust=0.45):
    """Than hồng: vỏ xỉ đen nứt ra lửa cam. Màu nền phải sẫm, nền sáng thì đèn cảnh rọi vào là cháy trắng."""
    m = material(name, (0.4, 0.09, 0.01), (0.4, 0.09, 0.01), 0.8, bump='crack', scale=30, strength=0.5)
    N, L = m.node_tree.nodes, m.node_tree.links
    tc, tex, k, mix, dim = (N.new(f'ShaderNode{t}') for t in ('TexCoord', 'TexNoise', 'MapRange', 'MixRGB', 'Math'))
    tex.inputs['Scale'].default_value, tex.inputs['Detail'].default_value = 48.0, 3.0
    L.new(tc.outputs['Object'], tex.inputs['Vector'])
    L.new(tex.outputs[0], k.inputs['Value'])
    k.inputs['From Min'].default_value, k.inputs['From Max'].default_value = crust, crust + 0.16
    mix.inputs[1].default_value, mix.inputs[2].default_value = (0.03, 0.013, 0.009, 1), (0.42, 0.095, 0.01, 1)
    L.new(k.outputs['Result'], mix.inputs[0])
    dim.operation, dim.inputs[1].default_value = 'MULTIPLY', hot
    L.new(k.outputs['Result'], dim.inputs[0])
    lib.PASSES[name].update(color=mix.outputs[0], glow=dim.outputs[0])
    return m


COAL, FLAME = coals('coal', 0.75, 0.47), coals('flame', 0.95, 0.3)
# Khối rèn bo tròn và vải nhiều nếp: không sáng cạnh, kẻo cả mặt cong bị tính là cạnh mòn mà trắng ra.
SOOT = material('soot_iron', (0.1, 0.092, 0.095), (0.036, 0.033, 0.038), 0.48, 0.5, bump='hammer', scale=34, strength=0.5, rough2=0.3)
# Vải liệm nhuộm sẵn xanh rêu: ảnh kim loại thu nhỏ hay lem sang vải, chỗ lem không ăn màu nhuộm nên màu gốc phải cùng tông, kẻo mũ loang từng ô.
SHROUD = material('shroud', (0.036, 0.06, 0.026), (0.028, 0.048, 0.02), 0.92, bump='weave', scale=70, strength=0.5)


def rag(mat, cx, half, top, hem, torn, nu, nv, k=0.0, grow=0.0):
    """Vạt vải buông sau lưng: nếp sâu dần xuống gấu, gấu xé răng cưa."""
    def fn(u, v):
        jag = abs(math.sin(u * 9 + k) * 0.6 + math.sin(u * 23 + 2 * k) * 0.4)
        z = top - v * (top - hem - torn * jag)
        x = u * 2 - 1
        return C((cx + x * half * (1 + 0.3 * v) + 0.012 * math.sin(v * 8 + k), -0.17 - grow - 0.2 * max(0, (1.5 - z) / 1.3) ** 0.8 + (0.034 * math.sin(x * 6.5 + k) + 0.014 * math.sin(x * 15 + v * 4)) * v ** 0.6, z))
    return normal_out(grid(nu, nv, fn, mat, lambda u, v, p: w_drape(p)), C((0, -1, 0)))


def lines(paths, r=0.009, at=wp, w='weapon', mat=GLOW):
    return [tube([at(p) for p in q], [r, r], mat, w, seg=4, n=max(1, 2 * len(q) - 3), flat=0.6) for q in paths]


def shard(base, tip, r, w, at=C):
    a, b = at(base), at(tip)
    return tube([a, a.lerp(b, 0.72), b], [r * 0.85, r, 0.002], ICE, w, seg=5, n=2)


def bone_fang(base, tip, r, mat=TUSK):
    return furred(shaft([base, tuple((a + b) / 2 for a, b in zip(base, tip)), tip], [r, r * 0.7, 0.002], mat, seg=5, n=2), [(math.cos(i), i // 5 / 2, 0.3) for i in range(15)])


# ---------- Canh Mộ: bia đá trên lưng, mũ trùm nhọn, đèn mộ, mai đào huyệt ----------
tilt = Matrix.Translation(C((0, -0.24, 1.14))) @ (rot('Y', 10) @ rot('X', -16)).to_4x4()  # bia đeo xiên, ngả ra sau cho khỏi thành vành mũ
on_back = lambda x, z, y: tilt @ C((x, y, z))
arch = [(0.29 * math.cos(a), 0.8 + 0.31 * math.sin(a)) for a in [i / 10 * math.pi for i in range(11)]]
rim_ = [(0.2, -0.13), (0.27, -0.12), (0.29, 0.04), (0.265, 0.075), (0.297, 0.12), (0.3, 0.3), (0.285, 0.55), (0.292, 0.66), (0.25, 0.69), (0.288, 0.74)] + arch + [(-0.3, 0.6), (-0.268, 0.55), (-0.295, 0.5), (-0.28, 0.33), (-0.3, 0.27), (-0.3, 0.08), (-0.24, 0.03), (-0.25, -0.06), (-0.15, -0.1), (-0.06, -0.13), (0.04, -0.085), (0.1, -0.125)]
slab = plate(rim_, 0.12, GRAVE, GRAVE, on_back, 'chest', 0.022)
for p in slab:
    p.fur = [tuple((tilt.inverted() @ v)[k] * f for k, f in ((0, -1), (2, 1), (1, 1))) for v in p.verts]
slab += [ball(on_back(x, z, y), (r, r, r), IRON, 'chest', seg=6, rings=3) for x in (-0.25, 0.25) for z in (0.1, 0.36) for y, r in ((0.075, 0.017), (-0.075, 0.017))]
slab += both([curve([(0.17, -0.2, 1.42), (0.19, -0.1, 1.6), (0.19, 0.06, 1.61), (0.13, 0.17, 1.47), (0.04, 0.19, 1.33)], [0.02, 0.023, 0.02, 0.023, 0.02, 0.023, 0.02, 0.023, 0.02], WRAP, 'chest', seg=6, n=16)])  # dây thừng đeo bia
slab += [p.moved(tilt) for z in (0.1, 0.36) for p in [bevel_box(C((0, 0, z)), (0.63, 0.14, 0.045), IRON, 'chest')]]
slab += [curve([(-0.24, -0.12, 0.96), (-0.2, 0.1, 1.0), (0.05, 0.2, 1.0), (0.22, 0.06, 0.98)], [0.013, 0.013], IRON, 'hips', seg=4, n=10)]
slab += [ball((0.25, 0.1, 0.8), (0.04, 0.04, 0.052), GLOW, 'hips', seg=7, rings=5), curve([(0.25, 0.1, 0.87), (0.25, 0.1, 0.92)], [0.058, 0.01], IRON, 'hips', seg=6, n=1), curve([(0.25, 0.1, 0.725), (0.25, 0.1, 0.745)], [0.052, 0.05], IRON, 'hips', seg=6, n=1)]
slab += [curve([(0.25 + 0.048 * math.cos(a), 0.1 + 0.048 * math.sin(a), 0.74), (0.25 + 0.048 * math.cos(a), 0.1 + 0.048 * math.sin(a), 0.87)], [0.007, 0.007], IRON, 'hips', seg=3, n=1) for a in (0.8, 2.4, 3.9, 5.5)]
# Mũ trùm riêng: vành cụp xuống trán rồi khoét ngược về má, chỏm cao nhất ở đỉnh đầu, đuôi thõng sau gáy. (trước trên, trước dưới, rộng, đỉnh, đáy, nhọn)
COWL = [(0.085, 0.045, 0.094, 1.855, 1.6, 0.0), (0.14, 0.058, 0.106, 1.87, 1.585, 0.012), (0.17, 0.062, 0.12, 1.882, 1.565, 0.02), (0.152, 0.04, 0.138, 1.922, 1.545, 0.024), (0.09, 0.0, 0.15, 1.958, 1.53, 0.02),
        (0.02, -0.045, 0.158, 1.974, 1.515, 0.012), (-0.06, -0.09, 0.158, 1.955, 1.505, 0.006), (-0.135, -0.125, 0.145, 1.895, 1.5, 0.012), (-0.195, -0.16, 0.108, 1.815, 1.51, 0.022), (-0.235, -0.2, 0.066, 1.73, 1.54, 0.012),
        (-0.255, -0.228, 0.036, 1.645, 1.55, 0.0), (-0.262, -0.245, 0.022, 1.57, 1.52, 0.0), (-0.258, -0.25, 0.004, 1.475, 1.467, 0.0)]


def cowl_pt(u, v):
    top, low, rx, hi, lo, peak = COWL[round(v * (len(COWL) - 1))]
    a = u * 2 * math.pi
    s, k = math.sin(a), math.cos(a)
    side = min(a, 2 * math.pi - a)  # 0 trên đỉnh, pi dưới cằm
    fold = (1 - 1.7 * abs(math.sin(side * 4.2 - v * 5.5 + 0.5 * math.sin(a + v * 4))) ** 0.7) * 0.021 * min(1, max(0, v * 5 - 0.6)) * min(1, (1 - v) * 3) * abs(s) ** 0.5
    r = 1 + fold / max(rx, 0.05)
    return C((s * rx * r * (1 - 0.12 * max(0, -k)), low + (top - low) * (0.5 + 0.5 * k) ** 0.8 - 0.04 * s * s * max(0, 1 - v * 3), (hi + lo) / 2 + k * (hi - lo) / 2 * r + peak * max(0, k) ** 6))


def hem_(u, v):
    """Vạt choàng vai: vải dồn cuộn quanh cổ dưới chân mũ, đổ nếp xuống vai, gấu rách."""
    p = mantle_pt(u, v * (0.8 + 0.12 * math.sin(u * 44 + 3 * math.sin(u * 9))))
    out = (mantle_pt(u, v) - C((0, -0.01, 1.42))).normalized()
    neck = max(0, 1 - v / 0.3)
    p = p + out * (0.045 + (0.034 - 0.06 * abs(math.sin(u * 34.56 + v * 2.2 + math.sin(u * 12.57))) ** 0.8) * min(1, v * 2.5) + 0.02 * math.sin(neck * 9)) + C((0, 0, 0.03 * (1 - v) + 0.085 * neck ** 1.5))
    mid = C((0, -0.01, 0))
    return V((p.x + (mid.x - p.x) * 0.25 * neck, p.y + (mid.y - p.y) * 0.25 * neck, p.z))


hood_cloth = grid(32, len(COWL) - 1, cowl_pt, SHROUD, 'head', closed=True)
cowl_ = [Part(hood_cloth.verts, hood_cloth.faces[:32], kit.SHADOW, hood_cloth.weights), Part(hood_cloth.verts, hood_cloth.faces[32:], SHROUD, hood_cloth.weights)]
cowl_ += [tube([cowl_pt(i / 20, 2 / (len(COWL) - 1)) for i in range(21)], [0.012, 0.012], WRAP, 'head', seg=5, n=22), normal_out(grid(44, 8, hem_, SHROUD, lambda u, v, p: W_FUR(p), closed=True), V((0, 0, 1)))]
spade = plate([(0.05, 0.74), (0.21, 0.8), (0.27, 0.98), (0.25, 1.17), (0.14, 1.36), (0, 1.5), (-0.13, 1.34), (-0.2, 1.16), (-0.17, 1.1), (-0.21, 0.98), (-0.19, 0.82), (-0.05, 0.74)], 0.05, IRON, STEEL, bevel=0.045)
spade += [q for s in (-0.027, 0.027) for q in lines([[(s, 0.0, 1.05), (s, 0.0, 1.32)], [(s, -0.08, 1.22), (s, 0.09, 1.22)]], 0.011)] + [shaft([(0, 0, 0.9), (0, 0, 1.12)], [0.045, 0.02], IRON, seg=6, n=2)]

# ---------- Tủy Lạnh: sọ gạc nai, xương sườn bung thành cánh, rìu hàm thú ----------
antler = [blob([ball((0, 0.0, 1.822), (0.112, 0.13, 0.08), BONE, 'head'), ball((0, 0.108, 1.806), (0.086, 0.034, 0.026), BONE, 'head'), curve([(0, 0.12, 1.8), (0, 0.15, 1.74)], [0.022, 0.012], BONE, 'head')]
               + both([curve([(0.092, 0.05, 1.8), (0.092, 0.085, 1.72), (0.07, 0.11, 1.65)], [0.03, 0.022, 0.012], BONE, 'head')]), BONE, 'head', voxel=0.011, smooth=2, tris=420)]
beam = [(0.075, -0.02, 1.87), (0.2, -0.09, 1.98), (0.36, -0.1, 2.13), (0.43, -0.02, 2.33), (0.38, 0.07, 2.52)]
half = [horned(beam, [0.036, 0.032, 0.027, 0.02, 0.002], TUSK, 'head', seg=6, n=10, ring=0.06)]
half += [horned([a, tuple((x + y) / 2 + c for x, y, c in zip(a, b, (0.015, 0.02, -0.02))), b], [r, r * 0.8, 0.002], TUSK, 'head', seg=5, n=4)
         for a, b, r in (((0.15, -0.07, 1.94), (0.16, 0.12, 2.1), 0.022), ((0.3, -0.105, 2.07), (0.2, -0.02, 2.33), 0.022), ((0.4, -0.08, 2.2), (0.57, 0.0, 2.36), 0.02), ((0.43, -0.02, 2.35), (0.55, -0.1, 2.52), 0.016))]
antler += both(half)
spine_ = []
for i in range(7):  # đốt sống to dần lên gáy, gai chĩa ra sau
    z, k = 1.06 + i * 0.085, 0.7 + i * 0.06
    y = -0.135 - 0.03 * math.sin(i / 6 * math.pi)
    spine_ += [bevel_box(C((0, y, z)), (0.095 * k, 0.07, 0.062), BONE, 'chest' if i > 1 else 'spine', b=0.3), fang((0, y - 0.03, z), (0, y - 0.13 - 0.02 * i, z + 0.07), 0.024 * k, 'chest' if i > 1 else 'spine', seg=5, n=2)]
spine_ += both([horned(p, [r, r * 1.1, r * 0.8, 0.003], TUSK, 'chest', seg=6, n=9, flat=0.6) for p, r in (
    ([(0.03, -0.16, 1.55), (0.28, -0.36, 1.82), (0.56, -0.38, 1.98), (0.78, -0.2, 1.93)], 0.047), ([(0.03, -0.17, 1.43), (0.3, -0.42, 1.55), (0.6, -0.44, 1.57), (0.8, -0.25, 1.46)], 0.043),
    ([(0.03, -0.16, 1.3), (0.27, -0.4, 1.28), (0.5, -0.44, 1.2), (0.66, -0.28, 1.04)], 0.037))])
spine_ += both([horned([(x, y, 0.5), (x * 0.99 + 0.001, y * 0.92, 0.36), (x, y * 0.8, 0.21)], [0.026, 0.015, 0.024], BONE, 'shin_R', seg=6, n=6) for x, y in ((0.12, 0.105), (0.195, 0.05), (0.05, 0.06))] + [girdle(z, 0.08, 0.012, LEATHER, 0.0, 'shin_R', 0.034) for z in (0.44, 0.28)])
trophy = skull((-0.34, 0.03, 1.615), 0.135, 'clav_L', tris=460, yaw=-28, pitch=-8)
jaw = plate([(0.03, 1.12), (0.12, 1.3), (0.28, 1.27), (0.41, 1.1), (0.45, 0.88), (0.38, 0.64), (0.22, 0.47), (0.1, 0.46), (0.19, 0.62), (0.22, 0.78), (0.16, 0.86), (0.03, 0.8)], 0.07, BONE, BONE, bevel=0.035)
jaw += [bone_fang((0, f, u), (0, f + a, u + b), 0.026) for f, u, a, b in ((0.2, 1.29, 0.05, 0.15), (0.33, 1.2, 0.12, 0.12), (0.42, 1.05, 0.15, 0.06), (0.44, 0.9, 0.15, 0.0), (0.41, 0.75, 0.14, -0.06), (0.32, 0.57, 0.1, -0.12))]
jaw += [shaft([(0, -0.03, 0.85), (0, -0.2, 0.88), (0, -0.34, 0.86)], [0.036, 0.026, 0.034], BONE, seg=6, n=4)] + [ellipsoid(wp((0, -0.36, 0.86 + s * 0.028)), (0.036, 0.042, 0.036), BONE, 'weapon', seg=7, rings=5) for s in (1, -1)]
jaw += [q for s in (-0.038, 0.038) for q in lines([[(s, 0.13, 1.2), (s, 0.3, 1.1), (s, 0.34, 0.88), (s, 0.27, 0.66)]], 0.012)]

def sewn_beak(x, y):
    """Mỏ vải sáp nhìn ngang: đường nối dọc và hai đường ngang, mũi khâu bắt chéo, lỗ thở, chóp sờn đen."""
    Y, Z = x * 0.72 - 0.12, y * 0.4 + 1.48
    seams = [[(0.1, 1.735), (0.27, 1.722), (0.44, 1.65), (0.58, 1.51)], [(0.15, 1.6), (0.155, 1.9)], [(0.3, 1.6), (0.32, 1.8)], [(0.42, 1.55), (0.46, 1.72)]]
    d, run = np.full(x.shape, 9.0), np.zeros(x.shape)
    for q in seams:
        near_ = stroke(Y, Z, q)
        run = np.where(near_ < d, Y + Z if q is seams[0] else Z, run)
        d = np.minimum(d, near_)
    thread = (d < 0.011) & (np.abs((run * 62) % 1 - 0.5) < 0.17)
    holes = np.minimum.reduce([np.hypot(Y - a, Z - b) for a, b in ((0.35, 1.725), (0.38, 1.712), (0.41, 1.695))])
    tip = np.clip((Y - 0.47) * 12, 0, 1)
    return 0.5 - 0.42 * (d < 0.003) + 0.35 * thread - 0.5 * (holes < 0.006), 0, np.maximum(thread * 0.95, tip * 0.8)


def plaited(x, y):
    """Nan đan: nan ngang luồn trên dưới nan dọc, mỗi hàng so le."""
    row, col = np.floor(y * 22), np.floor(x * 44)
    over = (row + col) % 2
    bow = lambda t: np.sqrt(np.clip(1 - (2 * (t % 1) - 1) ** 2, 0, 1))
    return 0.08 + 0.42 * np.where(over > 0, bow(y * 22) * (0.55 + 0.45 * bow(x * 44)), bow(x * 44) * (0.5 + 0.5 * bow(y * 22))), 0, 0.25 * over


def plaid(x, y):
    """Chăn len kẻ ô."""
    return 0.5 + 0.2 * np.sin(x * 640) * np.sin(y * 300), 0, np.maximum((np.abs((x * 9) % 1 - 0.5) < 0.13) * 0.85, (np.abs((y * 3) % 1 - 0.5) < 0.12) * 0.6)


FELT = threads(material('felt', (0.062, 0.05, 0.046), (0.034, 0.028, 0.028), 0.97, bump='grain', scale=95, strength=0.45, edge=(0.17, 0.135, 0.105), edge_amt=0.8), 1100.0, 0.2)
IVORY = worn(material('waxed_linen', (0.43, 0.36, 0.255), (0.31, 0.245, 0.165), 0.66, bump='weave', scale=80, strength=0.3, edge=(0.52, 0.45, 0.33), edge_amt=0.5), 0.35, 0.4, (0.2, 0.145, 0.09), 16.0)
_, y_, z_ = spot(IVORY)
g_ = graph(IVORY)
drawn_on(IVORY, stencil('sewn_beak', sewn_beak), (g_[2](g_[1]('MULTIPLY', y_, -1.0), -0.12, 0.6), g_[2](z_, 1.48, 1.88)), (0.07, 0.042, 0.028), 0.9, 0.25)
SACK = threads(material('sacking', (0.3, 0.235, 0.15), (0.2, 0.15, 0.095), 0.95, bump='weave', scale=50, strength=0.5), 560.0, 0.6)
BLANKET = threads(material('blanket', (0.4, 0.345, 0.26), (0.3, 0.25, 0.185), 0.97, bump='weave', scale=60, strength=0.4), 700.0, 0.4)
drawn_on(BLANKET, stencil('plaid', plaid), coords(BLANKET), (0.2, 0.05, 0.035), 0.4)

# ---------- Thầy Thuốc Dịch Hạch: mũ rộng vành, mỏ quạ, giỏ thuốc, lông quạ, lưỡi móc treo lư ----------
brim = lambda u, v: C((math.sin(u * 6.2832) * (0.1 + 0.25 * v), -0.01 + math.cos(u * 6.2832) * (0.115 + (0.17 - 0.09 * math.cos(u * 6.2832)) * v), 1.862 + (0.06 * math.cos(u * 6.2832) - 0.03) * v * v + 0.035 * v * math.cos(u * 12.566 + 0.5) + 0.012 * v * math.sin(u * 31)))
beak = [grid(22, 3, brim, FELT, 'head', closed=True), grid(22, 3, lambda u, v: brim(u, v) - V((0, 0, 0.012)), FELT, 'head', closed=True), tube([brim(i / 24, 1.0) - V((0, 0, 0.006)) for i in range(25)], [0.011, 0.011], LEATHER, 'head', seg=4, n=26)]
normal_out(beak[0], V((0, 0, 1))), normal_out(beak[1], V((0, 0, -1)))
beak += [curve([(0, 0.0, 1.85), (0.004, -0.01, 1.96), (0.02, -0.035, 2.06), (0.05, -0.09, 2.13)], [0.122, 0.112, 0.092, 0.05], FELT, 'head', seg=11, n=5), curve([(0, 0, 1.868), (0, 0, 1.905)], [0.128, 0.124], SACK, 'head', seg=11, n=1), bevel_box(C((0.0, 0.128, 1.887)), (0.055, 0.014, 0.045), kit.GOLD, 'head')]
beak += [lock(C((0.125, -0.01 - i * 0.03, 1.9)), C((0.5, -0.55 - i * 0.25, 0.75 - i * 0.2)), C((1, 0, 0.3)), 0.032, 0.26 - i * 0.03, FEATHER, 'head', 0.15) for i in range(3)]  # lông quạ cài băng mũ
beak += [blob([ball((0, 0.045, 1.745), (0.098, 0.112, 0.098), IVORY, 'head'), curve([(0, 0.1, 1.735), (0, 0.27, 1.72), (0, 0.44, 1.65), (0, 0.56, 1.52)], [0.075, 0.062, 0.042, 0.009], IVORY, 'head')], IVORY, 'head', voxel=0.012, smooth=2, tris=420)]
beak += both([ball((0.05, 0.142, 1.775), (0.028, 0.02, 0.028), GLOW, 'head', seg=8, rings=5), tube([C((0.05 + math.cos(a) * 0.031, 0.148 - math.cos(a) * 0.012, 1.775 + math.sin(a) * 0.031)) for a in [i / 8 * 6.2832 for i in range(9)]], [0.009, 0.009], IRON, 'head', seg=4, n=10)])
plume = [streaked(grid(24, 5, mantle_pt, FEATHER, lambda u, v, p: W_FUR(p), closed=True))]
plume += thatch(mantle_pt, [(0.1, 16, 0.17), (0.38, 20, 0.23), (0.68, 24, 0.29), (0.95, 26, 0.34)], FEATHER, W_FUR, UP, 0.24, 0.036, bare, lambda u: 1 - 0.6 * front(u), 5.0, droop=0.32)
WICKER = material('wicker', (0.4, 0.275, 0.13), (0.27, 0.17, 0.075), 0.85, bump='grain', scale=60, strength=0.4)
WOVEN = material('woven', (0.42, 0.29, 0.14), (0.28, 0.18, 0.08), 0.85, bump='grain', scale=60, strength=0.3)
drawn_on(WOVEN, stencil('plaited', plaited, 1024), coords(WOVEN), (0.24, 0.14, 0.06), 1.0, 0.12)
ICHOR = material('ichor', (0.36, 0.2, 0.025), (0.24, 0.11, 0.012), 0.25, bump='grain', scale=12, strength=0.2, glow=0.5)
GUI = [(1.05, 0.15, 0.075), (1.09, 0.185, 0.095), (1.2, 0.215, 0.112), (1.32, 0.228, 0.118), (1.44, 0.222, 0.114), (1.55, 0.2, 0.1)]


def gui_pt(u, z, out=0.0, power=3.0):
    """Mặt gùi thuốc: đáy thót, bụng phình."""
    k = next((i for i in range(len(GUI) - 2) if z <= GUI[i + 1][0]), len(GUI) - 2)
    t = (z - GUI[k][0]) / (GUI[k + 1][0] - GUI[k][0])
    a, b = (GUI[k][i] + (GUI[k + 1][i] - GUI[k][i]) * t + out for i in (1, 2))
    c, d = math.sin(u * 6.2832), math.cos(u * 6.2832)
    r = (abs(c) ** power + abs(d) ** power) ** (-1 / power)
    return C((a * c * r, -0.345 + b * d * r, z))


pack_ = [grid(30, 10, lambda u, v: gui_pt(u, 1.05 + 0.5 * v, 0.007 if (round(u * 30) + round(v * 10)) % 2 else -0.004), WOVEN, 'chest')]
pack_[0].fur = [(i % 31 / 30, i // 31 / 10, 0) for i in range(len(pack_[0].verts))]
assert len(pack_[0].verts) == 341  # nan đan nhô lún so le
pack_ += [tube([gui_pt(i / 20, z, 0.008) for i in range(21)], [r, r], m, 'chest', seg=5, n=24) for z, r, m in ((1.075, 0.018, WICKER), (1.3, 0.011, LEATHER), (1.54, 0.02, WICKER))]
pack_ += [grid(26, 5, lambda u, v: gui_pt(u, 1.6 - 0.155 * max(0, v - 0.35) / 0.65 - (0.03 * abs(math.sin(u * 28)) if v > 0.9 else 0), 0.022 + 0.01 * math.sin(u * 50.27) * v - 0.19 * max(0, 0.35 - v) / 0.35 * (0.5 if v > 0.1 else 0.55)), SACK, 'chest', closed=True)]  # khăn bố bịt miệng gùi, gấu nhăn
pack_ += [curve([(-0.34, -0.37, 1.0), (-0.2, -0.385, 0.985), (0, -0.38, 0.99), (0.2, -0.385, 0.985), (0.34, -0.37, 1.0)], [0.05, 0.08, 0.084, 0.07, 0.086, 0.084, 0.07, 0.086, 0.084, 0.07, 0.084, 0.08, 0.05], BLANKET, 'chest', seg=12, n=12)]
furred(pack_[-1], [(p.x + 0.5, 0.5 + 0.5 * math.cos(i % 12 / 12 * 6.2832), 0) for i, p in enumerate(pack_[-1].verts)])  # chăn cuộn thắt hai dây
pack_ += both([curve([(x, -0.383 + 0.084 * math.cos(a), 0.99 + 0.084 * math.sin(a)) for a in [i / 8 * 6.2832 for i in range(9)]], [0.012, 0.012], LEATHER, 'chest', seg=4, n=10) for x in (0.165,)])
pack_ += both([curve([(0.2, -0.23, 0.98), (0.21, -0.24, 1.5), (0.25, -0.28, 1.92)], [0.02, 0.016], WOOD, 'chest', seg=5, n=3), curve([(0.11, -0.45, 1.06), (0.115, -0.478, 1.3), (0.1, -0.455, 1.55)], [0.014, 0.014], LEATHER, 'chest', seg=4, n=6)])
pack_ += [curve([(-0.24, -0.27, 1.78), (0.24, -0.27, 1.78)], [0.015, 0.015], WOOD, 'chest', seg=5, n=1)]
for x, z, r, h in ((-0.13, 1.66, 0.075, 0.13), (0.03, 1.64, 0.06, 0.18), (0.15, 1.65, 0.068, 0.1)):  # bình thuốc cổ dài
    pack_ += [ball((x, -0.34, z), (r, r, r * 1.05), ICHOR, 'chest', seg=8, rings=6), curve([(x, -0.34, z + r * 0.7), (x, -0.34, z + r * 0.8 + h)], [0.026, 0.02], IRON, 'chest', seg=6, n=1), curve([(x, -0.34, z - r * 0.85), (x, -0.34, z - r * 0.4)], [r * 0.7, r * 1.02], IRON, 'chest', seg=8, n=1)]
gaiter = grid(12, 4, lambda u, v: C((0.12 + math.sin(u * 6.2832) * (0.088 - 0.012 * v), 0.012 - 0.026 * v + math.cos(u * 6.2832) * (0.092 - 0.012 * v), 0.5 - v * 0.27)), FELT, 'shin_R', closed=True)
pack_ += both([gaiter] + [girdle(z, 0.08, 0.012, LEATHER, 0.0, 'shin_R', 0.026) for z in (0.46, 0.38, 0.3)] + [bevel_box(C((0.12, 0.115 - i * 0.008, 0.46 - i * 0.08)), (0.03, 0.014, 0.026), kit.GOLD, 'shin_R') for i in range(3)])  # ghệt nỉ cài khóa
hook_ = plate([(0.02, 1.04), (0.2, 1.13), (0.42, 1.06), (0.57, 0.87), (0.63, 0.6), (0.6, 0.48), (0.52, 0.68), (0.4, 0.82), (0.24, 0.87), (0.02, 0.78)], 0.055, IRON, STEEL, bevel=0.035)
hook_ += [q for s in (-0.03, 0.03) for q in lines([[(s, 0.1, 0.99), (s, 0.3, 0.98), (s, 0.45, 0.87), (s, 0.54, 0.7)]], 0.011)]
hook_ += [shaft([(0, 0, 0.98), (0, -0.14, 1.07), (0, -0.27, 1.02)], [0.02, 0.018, 0.013], IRON, seg=5, n=5), shaft([(0, -0.27, 1.02), (0, -0.275, 0.84)], [0.009, 0.009], IRON, seg=4, n=1),
          ellipsoid(wp((0, -0.275, 0.75)), (0.06, 0.06, 0.066), GLOW, 'weapon', seg=8, rings=6), shaft([(0, -0.275, 0.79), (0, -0.275, 0.86)], [0.075, 0.012], IRON, seg=8, n=1), shaft([(0, -0.275, 0.66), (0, -0.275, 0.71)], [0.03, 0.068], IRON, seg=8, n=1)]
hook_ += [shaft([(math.sin(a) * 0.066, -0.275 + math.cos(a) * 0.066, 0.7), (math.sin(a) * 0.07, -0.275 + math.cos(a) * 0.07, 0.8)], [0.009, 0.009], IRON, seg=3, n=1) for a in (0.5, 1.75, 3.0, 4.3, 5.5)]

# ---------- Nữ Tu Băng Giá: đầu sói, băng mọc từ vai và lưng ----------
ice = [shard(b, t, r, w) for b, t, r, w in (
    ((-0.3, -0.05, 1.52), (-0.44, -0.2, 2.02), 0.052, 'clav_L'), ((-0.22, -0.08, 1.54), (-0.26, -0.26, 1.96), 0.042, 'clav_L'), ((-0.37, -0.02, 1.5), (-0.66, -0.1, 1.82), 0.044, 'clav_L'), ((-0.36, 0.04, 1.5), (-0.55, 0.14, 1.74), 0.032, 'clav_L'), ((-0.28, 0.04, 1.54), (-0.33, 0.12, 1.8), 0.028, 'clav_L'),
    ((0.3, -0.05, 1.52), (0.46, -0.16, 1.84), 0.042, 'clav_R'), ((0.36, 0.0, 1.5), (0.6, 0.0, 1.68), 0.034, 'clav_R'), ((0.22, -0.08, 1.54), (0.27, -0.24, 1.8), 0.034, 'clav_R'),
    ((0, -0.16, 1.5), (0.02, -0.46, 1.98), 0.05, 'chest'), ((-0.09, -0.17, 1.42), (-0.2, -0.52, 1.76), 0.042, 'chest'), ((0.1, -0.17, 1.42), (0.2, -0.5, 1.72), 0.042, 'chest'), ((0, -0.17, 1.3), (0.0, -0.55, 1.5), 0.04, 'chest'))]
rime = beard_axe + [shard(b, t, r, 'weapon', wp) for b, t, r in (
    ((0, -0.04, 0.9), (0.03, -0.36, 1.1), 0.045), ((0, -0.04, 0.84), (-0.03, -0.42, 0.86), 0.05), ((0, -0.04, 0.78), (0.02, -0.3, 0.64), 0.036), ((0, 0.0, 1.0), (0, 0.03, 1.5), 0.046), ((0.01, 0.04, 0.98), (0.03, 0.22, 1.36), 0.036), ((-0.01, -0.03, 0.98), (-0.03, -0.14, 1.28), 0.032))]

# ---------- Quân Đoàn Câm: mũ kín mào ngang, vai giáp vuông, khiên tháp trên lưng, trường kích ----------
centurion = [blob([ball((0, 0.012, 1.8), (0.124, 0.142, 0.125), BLACK, 'head'), curve([(0, 0.05, 1.76), (0, 0.055, 1.62)], [0.112, 0.1], BLACK, 'head', seg=12)], BLACK, 'head', voxel=0.011, smooth=2, tris=520,
                  cut=[ball((0, 0.17, 1.785), (0.082, 0.06, 0.015), BLACK, 'head'), ball((0, 0.19, 1.68), (0.014, 0.08, 0.1), BLACK, 'head')])]
centurion += [ball((0, 0.09, 1.782), (0.08, 0.05, 0.018), GLOW, 'head', seg=10, rings=5), tube([C((math.sin(a) * 0.128, 0.014 + math.cos(a) * 0.148, 1.83)) for a in [i / 14 * 6.2832 for i in range(15)]], [0.012, 0.012], BRASS, 'head', seg=4, n=18)]
centurion += [tube([C((math.sin(a) * 0.145, -0.005, 1.8 + math.cos(a) * 0.15)) for a in [-1.5 + i / 10 * 3.0 for i in range(11)]], [0.02, 0.02], BRASS, 'head', seg=5, n=12)]
centurion += [tube([C((math.sin(a) * 0.158, -0.005, 1.8 + math.cos(a) * 0.163)) for a in [-1.45 + i / 10 * 2.9 for i in range(11)]], [0.034, 0.036, 0.034], BLACK, 'head', seg=6, n=12, flat=0.55)]
for i in range(21):  # mào quạt từ tai này sang tai kia, bốn lớp lông xòe ra trước ra sau cho có bề dày
    a = -1.5 + i / 20 * 3.0
    o = C((math.sin(a), 0, math.cos(a)))
    for k in (-1.6, -0.5, 0.5, 1.6):
        centurion.append(lock(C((math.sin(a) * 0.158, k * 0.018, 1.8 + math.cos(a) * 0.163)), o + C((R(-0.09, 0.09), k * R(0.1, 0.24), 0)), C((R(-0.5, 0.5), k, 0)), 0.03, (0.27 - 0.03 * abs(k)) * R(0.85, 1.1), FEATHER, 'head', 0.0))
DENTED = worn(material('dented_iron', (0.17, 0.165, 0.175), (0.085, 0.078, 0.085), 0.52, 0.45, bump='hammer', scale=30, strength=0.6, edge=(0.4, 0.38, 0.36), edge_amt=0.6, rough2=0.34), 1.0, 0.9, size=7.0)


def pauldron():
    """Vai giáp quân đoàn: hai vòm dày có lót da, mép cuộn, gân đồng tán đinh, cổ chắn dựng cao."""
    out = []
    for i in range(2):
        c, tilt_, k = V((0.29 + i * 0.055, -0.015, 1.5 - i * 0.075)), math.radians(20 + i * 26), 1.44 - i * 0.06
        bone_of = 'clav_R' if i == 0 else 'arm_R'

        def dome(u, v, off=0.0, c=c, tilt_=tilt_, k=k):
            a, b = u * 2 * math.pi, v * 1.3
            r = k + off / 0.125
            x, y, z = math.sin(b) * math.cos(a) * 0.125 * r, math.sin(b) * math.sin(a) * 0.15 * r, math.cos(b) * 0.1 * r + (0.016 if abs(v - 0.62) < 0.05 else 0)
            return C((c.x + x * math.cos(tilt_) + z * math.sin(tilt_), c.y + y, c.z + z * math.cos(tilt_) - x * math.sin(tilt_)))
        out += [grid(18, 6, dome, DENTED, bone_of, closed=True), normal_out(grid(18, 1, lambda u, v: dome(u, 1.0 - 0.3 * v, -0.02 - 0.012 * v), LEATHER, bone_of, closed=True), V((0, 0, -1)))]
        out += [tube([dome(x / 18, 1.0, -0.004) for x in range(19)], [0.017, 0.017], BRASS, bone_of, seg=6, n=20)]
        for a in (0.0, 0.17, -0.17) if i == 0 else (0.0,):  # gân đồng
            out.append(tube([dome(a, v, 0.007) for v in (0.12, 0.35, 0.55, 0.75, 0.97)], [0.014, 0.012], BRASS, bone_of, seg=4, n=6, flat=0.6))
        out += [ball(tuple(C(dome((x + 0.5) / 9, 0.86, 0.004))), (0.011, 0.011, 0.011), BRASS, bone_of, seg=6, rings=3) for x in range(9)]
    guard = lambda s, h, d: C((0.205 + d + 0.05 * math.cos(s * 1.2) - 0.045, -0.01 - s * 0.17, 1.575 + h * (0.17 - 0.05 * s * s) + 0.0))
    out += plate([(-1, 0), (-0.4, 0), (0.4, 0), (1, 0), (1, 1), (0.4, 1), (-0.4, 1), (-1, 1)], 0.03, DENTED, BRASS, guard, 'clav_R', 0.12)
    return out


square = both(pauldron() + sabaton(IRON, BRASS) + [ball((0.12 + 0.08 * math.sin(a), 0.02 + 0.09 * math.cos(a), 0.44), (0.012, 0.012, 0.012), BRASS, 'shin_R', seg=6, rings=3) for a in (-0.8, 0.0, 0.8)])


def tower_at(u, v, off=0.0):
    x = (u * 2 - 1) * 0.35
    return C((x, -0.37 - off + 0.9 * x * x, 1.78 - v * 1.08 - 0.05 * math.cos(x * 4.4) + 0.05))


def blazon(x, y):
    """Khiên trận: viền sơn đôi, tia chớp, đôi cánh; sơn tróc từng mảng, ván gỗ ghép dọc."""
    a, b = np.abs(x - 0.5) * 0.7, (y - 0.5) * 1.08
    e = np.minimum(0.35 - a, 0.54 - np.abs(b))
    line = (np.abs(e - 0.045) < 0.006) | (np.abs(e - 0.064) < 0.003)
    wing = np.minimum.reduce([stroke(a, b, [(0.1, k * 0.035 - 0.03), (0.2 + 0.03 * k, 0.03 + k * 0.045), (0.26 - 0.02 * k, 0.1 + k * 0.04)]) for k in range(4)]) < 0.009
    chip = sum(np.sin(x * p + y * q + r) for p, q, r in ((37, 21, 0), (-61, 48, 2), (120, 97, 1), (-190, 230, 4))) / 4
    paint = (line | wing) * (chip < 0.3)
    return 0.5 - 0.3 * (np.abs((a * 14) % 1 - 0.5) < 0.04) + 0.1 * paint - 0.12 * (chip > 0.45), 0, paint * 0.9


SHIELD = worn(threads(material('shield', (0.13, 0.026, 0.018), (0.07, 0.014, 0.011), 0.7, bump='hammer', scale=26, strength=0.4)), 0.8, 0.9, (0.3, 0.24, 0.17))
drawn_on(SHIELD, stencil('blazon', blazon), coords(SHIELD), (0.4, 0.28, 0.12), 0.7)
tower = [furred(normal_out(grid(8, 5, tower_at, SHIELD, 'chest'), C((0, -1, 0))), [(i % 9 / 8, 1 - i // 9 / 5, 0) for i in range(54)]), normal_out(grid(8, 5, lambda u, v: tower_at(u, v, -0.025), LEATHER, 'chest'), C((0, 1, 0)))]
tower += [tube([tower_at(u, v, 0.004) for u, v in [(0, 0), (0.25, 0), (0.5, 0), (0.75, 0), (1, 0), (1, 0.5), (1, 1), (0.5, 1), (0, 1), (0, 0.5), (0, 0)]], [0.02, 0.02], BRASS, 'chest', seg=4, n=40)]
tower += [ellipsoid(tower_at(0.5, 0.48, 0.02), (0.095, 0.05, 0.095), BRASS, 'chest', seg=10, rings=6), tube([tower_at(0.5, v, 0.012) for v in (0.03, 0.35)], [0.024, 0.024], BRASS, 'chest', seg=4, n=2), tube([tower_at(0.5, v, 0.012) for v in (0.6, 0.97)], [0.024, 0.024], BRASS, 'chest', seg=4, n=2)]
tower += [tube([tower_at(0.5 + s * a, v + b, 0.01) for a, b in ((0.12, 0.0), (0.26, -0.09), (0.36, -0.02), (0.3, 0.1))], [0.013, 0.011], GLOW, 'chest', seg=4, n=6) for s in (1, -1) for v in (0.24, 0.76)]
glaive = plate([(0.045, 1.02), (0.1, 1.16), (0.09, 1.42), (0, 1.78), (-0.09, 1.42), (-0.1, 1.16), (-0.045, 1.02)], 0.05, IRON, STEEL, bevel=0.034)
glaive += plate([(0.03, 0.94), (0.16, 0.98), (0.3, 1.12), (0.37, 0.9), (0.36, 0.72), (0.27, 0.56), (0.17, 0.72), (0.03, 0.75)], 0.05, IRON, STEEL, bevel=0.034)
glaive += plate([(-0.03, 0.92), (-0.18, 0.95), (-0.36, 0.8), (-0.2, 0.83), (-0.03, 0.78)], 0.045, IRON, STEEL, bevel=0.018)
glaive += [q for s in (-0.027, 0.027) for q in lines([[(s, 0.0, 1.14), (s, 0.0, 1.55)], [(s, 0.13, 0.86), (s, 0.27, 0.9)]], 0.012)] + tassel(1.02, 9, 0.2, FEATHER, 0.02, 0.04)

# ---------- Da Của Thần Đã Chết: hào quang gãy, mặt nạ một mắt, bàn tay thần bấu vai, rìu trăng ----------
ring = lambda a, r, y=0.0: C((math.sin(a) * r, -0.24 + y - 0.1 * math.cos(a) * r, 1.93 + math.cos(a) * r))
halo_ = [tube([ring(a, 0.4) for a in [0.95 + i / 24 * 5.2 for i in range(25)]], [0.026, 0.03, 0.026], BRASS, 'chest', seg=6, n=30, flat=0.6), tube([ring(a, 0.345, 0.012) for a in [1.05 + i / 20 * 4.9 for i in range(21)]], [0.011, 0.011], GLOW, 'chest', seg=4, n=26)]
for i in range(12):  # tia dài ngắn xen nhau, chỗ gãy để trống
    a = 1.05 + i / 11 * 4.95
    halo_.append(tube([ring(a, 0.41), ring(a, 0.5), ring(a, 0.66 if i % 2 else 0.55)], [0.03, 0.022, 0.002], BRASS, 'chest', seg=4, n=2, flat=0.5))
halo_ += [tube([ring(0.62, 0.42), ring(0.5, 0.44), ring(0.4, 0.47)], [0.026, 0.028, 0.01], BRASS, 'chest', seg=5, n=3)] + both([curve([(0.05, -0.16, 1.42), (0.14, -0.26, 1.52), (0.19, -0.24, 1.6)], [0.026, 0.02], BRASS, 'chest', seg=5, n=3)])
visage = [blob([ball((0, 0.03, 1.755), (0.1, 0.125, 0.115), BRASS, 'head'), curve([(0, 0.13, 1.8), (0, 0.155, 1.71)], [0.02, 0.018], BRASS, 'head'), ball((0, 0.12, 1.66), (0.045, 0.035, 0.03), BRASS, 'head')], BRASS, 'head', voxel=0.011, smooth=2, tris=420,
                cut=both([ball((0.042, 0.165, 1.752), (0.026, 0.04, 0.006), BRASS, 'head')]))]
visage += [ellipsoid(C((0, 0.128, 1.835)), (0.03, 0.022, 0.046), GLOW, 'head', seg=8, rings=6)] + both([tube([C((0, 0.137, 1.835 - 0.062)), C((0.045, 0.125, 1.835)), C((0, 0.112, 1.835 + 0.07))], [0.01, 0.01], IRON, 'head', seg=4, n=6)])
visage += both([curve([(0.05, 0.08, 1.86), (0.09, 0.05, 1.95), (0.1, 0.0, 2.05)], [0.026, 0.02, 0.002], BRASS, 'head', seg=5, n=4), curve([(0.08, 0.02, 1.85), (0.14, -0.02, 1.92), (0.19, -0.06, 2.0)], [0.024, 0.018, 0.002], BRASS, 'head', seg=5, n=4)])
hand = [blob([ball((-0.32, -0.2, 1.5), (0.13, 0.07, 0.11), BONE, 'chest'), curve([(-0.33, -0.2, 1.42), (-0.36, -0.28, 1.2), (-0.4, -0.3, 1.02)], [0.07, 0.05, 0.06], BONE, 'chest')], BONE, 'clav_L', voxel=0.02, smooth=2, tris=220)]
for i in range(4):  # bốn ngón vắt qua vai, đốt nổi, móng dài
    x = -0.2 - i * 0.082
    drop = 0.03 * i + 0.02 * (i == 3)
    p = [(x, -0.18, 1.56 - drop), (x - 0.01, -0.07, 1.68 - drop), (x - 0.02, 0.07, 1.67 - drop), (x - 0.015, 0.16, 1.55 - drop), (x, 0.175, 1.42 - drop)]
    hand += [curve(p, [0.036, 0.04, 0.03, 0.036, 0.026, 0.03, 0.018], BONE, 'clav_L', seg=7, n=9), fang(p[-1], (x + 0.015, 0.165, 1.31 - drop), 0.02, 'clav_L', seg=5, n=2)]
hand += [curve([(-0.22, -0.2, 1.44), (-0.12, -0.21, 1.4), (-0.03, -0.19, 1.34)], [0.038, 0.034, 0.016], BONE, 'chest', seg=6, n=4)]
arc = lambda r, c, a0, a1, n: [(c[0] + math.cos(a0 + (a1 - a0) * i / n) * r, c[1] + math.sin(a0 + (a1 - a0) * i / n) * r) for i in range(n + 1)]
moon = plate(arc(0.4, (0.16, 1.0), -2.2, 1.95, 16) + arc(0.31, (0.08, 1.02), 1.75, -1.95, 14), 0.05, IRON, STEEL, bevel=0.022)
moon += [ellipsoid(wp((0, 0.12, 1.0)), (0.06, 0.085, 0.085), GLOW, 'weapon', seg=9, rings=6), tube([wp((0, 0.12 + math.cos(a) * 0.115, 1.0 + math.sin(a) * 0.115)) for a in [i / 12 * 6.2832 for i in range(13)]], [0.024, 0.024], BRASS, 'weapon', seg=5, n=14)]
moon += [shaft([(0, 0.12 + math.cos(a) * 0.12, 1.0 + math.sin(a) * 0.12), (0, 0.13 + math.cos(a) * 0.3, 1.0 + math.sin(a) * 0.3)], [0.024, 0.012], BRASS, seg=4, n=1) for a in (0.0, 1.1, -1.1)] + [shaft([(0, 0, 1.03), (0, 0.04, 1.05)], [0.04, 0.03], BRASS, seg=6, n=1)]

# ---------- Vua Lò Nung: mũ lò có vương miện lửa, hai ống khói, vai đe, búa tạ ----------
furnace = [curve([(0, 0.02, 1.61), (0, 0.018, 1.72), (0, 0.014, 1.84), (0, 0.01, 1.93)], [0.128, 0.142, 0.14, 0.122], BLACK, 'head', seg=12, n=4)]
furnace += [tube([C((math.sin(a) * r, 0.016 + math.cos(a) * r, z)) for a in [i / 14 * 6.2832 for i in range(15)]], [0.014, 0.014], BRASS, 'head', seg=4, n=18) for z, r in ((1.62, 0.132), (1.82, 0.146), (1.925, 0.13))]
furnace += [curve([(x, 0.158 - abs(x) * 0.4, 1.655), (x, 0.166 - abs(x) * 0.4, 1.73)], [0.011, 0.011], FLAME, 'head', seg=4, n=1) for x in (-0.066, -0.033, 0.0, 0.033, 0.066)] + both([curve([(0.018, 0.16, 1.772), (0.075, 0.13, 1.79)], [0.014, 0.012], FLAME, 'head', seg=4, n=1)])
furnace += [ball((0, 0.01, 1.93), (0.105, 0.105, 0.03), COAL, 'head', seg=12, rings=4)]
for i in range(9):  # lưỡi lửa đúc bằng thép, cao thấp xen nhau
    a = i / 9 * 6.2832
    s, c, h = math.sin(a), math.cos(a), 0.2 if i % 2 == 0 else 0.13
    furnace.append(curve([(s * 0.12, 0.01 + c * 0.12, 1.92), (s * 0.15 + 0.02 * c, 0.01 + c * 0.15 - 0.02 * s, 1.92 + h * 0.5), (s * 0.13 - 0.01 * c, 0.01 + c * 0.13, 1.93 + h)], [0.03, 0.026, 0.002], BRASS if i % 2 == 0 else FLAME, 'head', seg=5, n=4))
boiler = lambda x, a, r: C((x, -0.345 - math.cos(a) * r, 1.3 + math.sin(a) * r))
stacks = [curve([(-0.27, -0.345, 1.3), (0, -0.345, 1.3), (0.27, -0.345, 1.3)], [0.07, 0.14, 0.168, 0.172, 0.172, 0.172, 0.168, 0.14, 0.07], BLACK, 'chest', seg=18, n=8)]
stacks += [tube([boiler(x, i / 16 * 6.2832, 0.172) for i in range(17)], [0.015, 0.015], BRASS, 'chest', seg=4, n=16) for x in (-0.17, 0.17)]
stacks += [grid(6, 6, lambda u, v: boiler((u - 0.5) * 0.23, -0.45 + v * 1.4, 0.176), COAL, 'chest')]  # than sau song sắt
stacks += [tube([boiler((i / 5 - 0.5) * 0.23, a + 0.05 * math.sin(i * 2 + a), 0.186) for i in range(6)], [0.011, 0.011], BLACK, 'chest', seg=4, n=4) for a in (-0.18, 0.1, 0.38, 0.66)]
stacks += [tube([boiler(x, a, 0.182) for x, a in ((-0.12, -0.46), (0, -0.48), (0.12, -0.46), (0.128, 0.25), (0.12, 0.96), (0, 1.0), (-0.12, 0.96), (-0.128, 0.25), (-0.12, -0.46))], [0.015, 0.015], BRASS, 'chest', seg=4, n=20)]
stacks += both([ball((0.235, -0.345 - math.cos(a) * 0.125, 1.3 + math.sin(a) * 0.125), (0.012, 0.015, 0.015), BRASS, 'chest', seg=6, rings=3) for a in [i / 5 * 6.2832 for i in range(5)]])
stacks += both([curve([(0.13, -0.33, 1.4), (0.17, -0.33, 1.55), (0.19, -0.35, 1.78), (0.265, -0.415, 2.1)], [0.07, 0.066, 0.06, 0.058, 0.06, 0.064], BLACK, 'chest', seg=12, n=6),
                curve([(0.24, -0.393, 1.99), (0.266, -0.416, 2.1), (0.282, -0.43, 2.17)], [0.066, 0.074, 0.094, 0.1, 0.092], BLACK, 'chest', seg=12, n=4), curve([(0.274, -0.423, 2.135), (0.281, -0.429, 2.165)], [0.107, 0.105], BRASS, 'chest', seg=12, n=1),
                ellipsoid(C((0.284, -0.432, 2.17)), (0.082, 0.082, 0.026), COAL, 'chest', seg=12, rings=5),
                curve([(0.178, -0.34, 1.62), (0.186, -0.346, 1.67)], [0.075, 0.075], BRASS, 'chest', seg=12, n=1), curve([(0.202, -0.36, 1.83), (0.212, -0.37, 1.87)], [0.07, 0.07], BRASS, 'chest', seg=12, n=1)])
stacks += [curve([(-0.2, -0.36, 1.84), (0, -0.4, 1.8), (0.2, -0.36, 1.84)], [0.016, 0.013, 0.016], BLACK, 'chest', seg=6, n=6)]  # thanh giằng hai ống
lean = rot('Y', 14)
on_anvil = lambda x, y, s: C((0.33, -0.01, 1.61)) + lean @ V((x, y, s))
anvil = both([loft([(-0.11, 0.09, 0.105), (-0.075, 0.078, 0.09), (-0.045, 0.088, 0.105), (-0.022, 0.122, 0.146), (0.035, 0.13, 0.156), (0.055, 0.118, 0.144)], on_anvil, SOOT, 'clav_R', power=4.5),
              curve([(0.33, 0.11, 1.605), (0.335, 0.17, 1.61), (0.34, 0.25, 1.62), (0.345, 0.34, 1.65)], [0.066, 0.06, 0.042, 0.004], SOOT, 'clav_R', seg=12, n=7),
              loft([(-0.012, 0.134, 0.16), (0.016, 0.137, 0.164)], on_anvil, BRASS, 'clav_R', power=4.5)]
             + [tube([on_anvil(x, y, 0.056) for x, y in p], [0.011, 0.008], COAL, 'clav_R', seg=4, n=4, flat=0.6) for p in (((-0.08, -0.1), (-0.01, -0.02), (0.0, 0.05), (0.07, 0.11)), ((-0.01, -0.02), (0.05, -0.05), (0.09, -0.04)))])
on_maul = lambda x, y, s: wp((x, s, 0.9 + y))
hammer = [loft([(-0.25, 0.1, 0.135), (-0.232, 0.127, 0.168), (-0.165, 0.132, 0.175), (-0.135, 0.108, 0.15), (-0.03, 0.098, 0.138), (0.07, 0.104, 0.145), (0.17, 0.098, 0.138), (0.275, 0.108, 0.15), (0.305, 0.132, 0.175), (0.372, 0.127, 0.168), (0.39, 0.1, 0.135)], on_maul, SOOT, 'weapon', seg=20, power=4.5)]
hammer += [loft([(f - 0.026, 0.112, 0.155), (f - 0.017, 0.121, 0.164), (f + 0.017, 0.121, 0.164), (f + 0.026, 0.112, 0.155)], on_maul, BRASS, 'weapon', seg=20, power=4.5) for f in (-0.115, 0.255)]
hammer += [loft([(f, 0.07, 0.1), (f + d, 0.062, 0.09)], on_maul, COAL, 'weapon', seg=16, power=4.0) for f, d in ((-0.25, -0.012), (0.39, 0.012))]  # mặt nện: than hồng nằm lọt trong viền sắt
hammer += [ellipsoid(wp((s * 0.129, f, 0.9 + z)), (0.014, 0.018, 0.018), BRASS, 'weapon', seg=6, rings=4) for s in (1, -1) for f in (-0.198, 0.338) for z in (-0.1, 0.1)]
hammer += [q for s in (-0.104, 0.104) for q in lines([[(s, -0.06, 0.79), (s, -0.01, 0.86), (s, 0.05, 0.9), (s, 0.04, 0.96), (s, 0.09, 1.02)], [(s, 0.05, 0.9), (s, 0.12, 0.91), (s, 0.18, 0.86), (s, 0.2, 0.8)], [(s, 0.12, 0.91), (s, 0.17, 0.98)]], 0.013, mat=COAL)]
hammer += [shaft([(0, 0.07, 1.03), (0, 0.07, 1.06), (0, 0.07, 1.1), (0, 0.07, 1.25)], [0.07, 0.062, 0.05, 0.002], BRASS, seg=8, n=4)]

# ---------- lưng của Tủy Lạnh và Da Của Thần: đặt cuối cùng để không xáo dãy ngẫu nhiên của lông các bộ khác ----------
spine_ += both([rag(LEATHER, 0.125, 0.06, 1.47, 0.62, 0.22, 6, 10, 1.7), ball((0.125, -0.168, 1.42), (0.066, 0.02, 0.1), BONE, 'chest', seg=12, rings=7, rot=rot('Y', 16)), curve([(0.06, -0.188, 1.47), (0.12, -0.2, 1.465), (0.2, -0.17, 1.5)], [0.012, 0.016, 0.01], BONE, 'chest', seg=6, n=4)])  # hai dải da thú, hai bả vai xương
for i, z in enumerate((1.14, 1.03, 0.92, 0.82)):  # xương ống buộc ngang như thang dây
    y, half_ = -0.215 - 0.2 * ((1.5 - z) / 1.3) ** 0.8, 0.13 - 0.012 * (i % 2)
    pts = [C((x * half_, y - 0.012 * (1 - x * x), z + 0.012 * x * (1 if i % 2 else -1))) for x in (-1, -0.8, 0, 0.8, 1)]
    spine_ += [tube(pts, [0.024, 0.021, 0.011, 0.011, 0.011, 0.021, 0.024], BONE, w_drape(pts[2]), seg=6, n=6)]
for i in range(16):  # túm lông nơi dải da buộc vào vai
    s = 1 if i % 2 else -1
    spine_.append(lock(C((s * (0.065 + 0.016 * (i // 2)), -0.185, 1.5)), C((s * 0.15, -0.35, -1)), C((0, -1, 0.3)), 0.024 * R(0.8, 1.2), 0.17 * R(0.8, 1.25), GREY, 'chest', 0.1, R(-0.3, 0.3)))
halo_ += [rag(RED, 0, 0.155, 1.5, 0.42, 0.3, 14, 11, 0.6), rag(BRASS, -0.158, 0.008, 1.5, 0.55, 0.0, 1, 11, 0.6, 0.004), rag(BRASS, 0.158, 0.008, 1.5, 0.55, 0.0, 1, 11, 0.6, 0.004)]

ARMOR_BITS = {'mantle': hunter, 'pelt': hide_, 'wolf': wolf, 'ice': ice, 'slab': slab, 'cowl': cowl_, 'antler': antler, 'ribs': spine_, 'skull': trophy, 'beak': beak, 'plume': plume, 'pack': pack_,
              'crest': crest, 'rack': rack, 'warlord': warlord + chain + both(fur_top(FUR)), 'centurion': centurion, 'square': square, 'tower': tower, 'halo': halo_ + both(sabaton(BRASS, IRON)), 'visage': visage, 'hand': hand, 'furnace': furnace, 'stacks': stacks + both(sabaton(SOOT, BRASS)), 'anvil': anvil}
WEAPON_BITS = {'rime': rime, 'spade': spade, 'jaw': jaw, 'hook': hook_, 'saw': saw, 'glaive': glaive, 'moon': moon, 'hammer': hammer}
SUITS = {'tang': (0, []), 'king': (3, []), 'grave': (1, ['cowl', 'mantle', 'slab', 'spade']), 'marrow': (1, ['antler', 'ribs', 'skull', 'jaw']), 'plague': (1, ['beak', 'plume', 'pack', 'hook']), 'frost': (1, ['wolf', 'mantle', 'pelt', 'ice', 'rime']),
         'blood': (2, ['crest', 'rack', 'warlord', 'saw']), 'legion': (2, ['centurion', 'square', 'tower', 'glaive']), 'myth': (2, ['visage', 'halo', 'hand', 'moon']), 'ember': (2, ['furnace', 'stacks', 'anvil', 'hammer'])}  # khớp `suits`, `bits` trong defs/barbarian.js


def share(g, views):
    """Bớt phần thừa mà không mất gì: mảnh cứng (mọi đỉnh theo một xương) dùng chung một mảng xương và trọng số, các kênh hoạt ảnh nằm chung một bufferView."""
    A, B = g['accessors'], g['bufferViews']
    solid = {}
    for i in {p['attributes'][k] for m in g['meshes'] for p in m['primitives'] for k in ('JOINTS_0', 'WEIGHTS_0')}:
        b = views[A[i]['bufferView']]
        step = len(b) // A[i]['count']
        if b == b[:step] * A[i]['count']:
            solid.setdefault((A[i]['componentType'], b[:step]), []).append(i)
    for ids in solid.values():
        big = A[max(ids, key=lambda i: A[i]['count'])]['bufferView']
        for i in ids:
            A[i]['bufferView'] = big
    whole = bytearray()
    moving = {s[k] for a in g['animations'] for s in a['samplers'] for k in ('input', 'output')}
    for i in sorted(moving):
        b = views[A[i]['bufferView']]
        A[i]['at'] = len(whole)
        whole += b + bytes(-len(b) % 4)
    used = [a['bufferView'] for i, a in enumerate(A) if i not in moving] + [im['bufferView'] for im in g['images']]
    keep = sorted(set(used))
    new = {v: k for k, v in enumerate(keep)}
    for i, a in enumerate(A):
        if i in moving:
            a['bufferView'], a['byteOffset'] = len(keep), a.pop('at')
        else:
            a['bufferView'] = new[a['bufferView']]
    for im in g['images']:
        im['bufferView'] = new[im['bufferView']]
    g['bufferViews'] = [B[v] for v in keep] + [{'buffer': 0}]
    return [views[v] for v in keep] + [bytes(whole)]


def slim(path):
    """Pháp tuyến về 8 bit, vị trí về 16 bit (KHR_mesh_quantization, three đọc sẵn): bớt chừng 0,8 MB, vân nhỏ đã có ảnh normal lo.
    Mọi lưới chung một skin nên phần giải nén vị trí gộp thẳng vào inverseBindMatrices."""
    raw = open(path, 'rb').read()
    n = int.from_bytes(raw[12:16], 'little')
    g, data = json.loads(raw[20:20 + n]), raw[28 + n:]
    views = [data[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in g['bufferViews']]
    for i in {p['attributes']['NORMAL'] for m in g['meshes'] for p in m['primitives']}:
        a = g['accessors'][i]
        assert a['componentType'] == 5126 and a['count'] * 12 == len(views[a['bufferView']]), 'pháp tuyến phải nằm riêng một bufferView'
        x = np.zeros((a['count'], 4), np.int8)
        x[:, :3] = np.rint(np.frombuffer(views[a['bufferView']], np.float32).reshape(-1, 3) * 127).clip(-127, 127)
        views[a['bufferView']] = x.tobytes()
        g['bufferViews'][a['bufferView']]['byteStride'] = 4
        a.update(componentType=5120, normalized=True)
        a.pop('min', None), a.pop('max', None)
    spots = {p['attributes']['POSITION'] for m in g['meshes'] for p in m['primitives']}
    lo, hi = (np.array([f(g['accessors'][i][k][c] for i in spots) for c in range(3)]) for f, k in ((min, 'min'), (max, 'max')))
    mid, half = (lo + hi) / 2, float((hi - lo).max()) / 2
    for i in spots:
        a = g['accessors'][i]
        assert a['componentType'] == 5126 and a['count'] * 12 == len(views[a['bufferView']]), 'vị trí phải nằm riêng một bufferView'
        x = np.zeros((a['count'], 4), np.int16)
        x[:, :3] = np.rint((np.frombuffer(views[a['bufferView']], np.float32).reshape(-1, 3) - mid) / half * 32767).clip(-32767, 32767)
        views[a['bufferView']] = x.tobytes()
        g['bufferViews'][a['bufferView']]['byteStride'] = 8
        a.update(componentType=5122, normalized=True, min=x[:, :3].min(0).tolist(), max=x[:, :3].max(0).tolist())
    assert len(g['skins']) == 1
    a = g['accessors'][g['skins'][0]['inverseBindMatrices']]
    unpack = np.diag([half, half, half, 1.0])
    unpack[:3, 3] = mid
    ibm = np.frombuffer(views[a['bufferView']], np.float32).reshape(-1, 4, 4).transpose(0, 2, 1) @ unpack  # glTF xếp theo cột
    views[a['bufferView']] = ibm.transpose(0, 2, 1).astype(np.float32).tobytes()
    a.pop('min', None), a.pop('max', None)
    for k in ('extensionsUsed', 'extensionsRequired'):
        g[k] = sorted({*g.get(k, []), 'KHR_mesh_quantization'})
    views = share(g, views)
    for k in ('rotation', 'translation', 'scale'):
        for o in g['nodes']:
            if k in o:
                o[k] = [round(x, 6) for x in o[k]]
    out = b''
    for v, b in zip(g['bufferViews'], views):
        v['byteOffset'], v['byteLength'] = len(out), len(b)
        out += b + bytes(-len(b) % 4)
    g['buffers'][0]['byteLength'] = len(out)
    js = json.dumps(g, separators=(',', ':'), ensure_ascii=False).encode()
    js += b' ' * (-len(js) % 4)
    word = lambda x: x.to_bytes(4, 'little')
    open(path, 'wb').write(raw[:8] + word(28 + len(js) + len(out)) + word(len(js)) + b'JSON' + js + word(len(out)) + b'BIN\0' + out)


def export(path):
    """Như lib.export nhưng bỏ kênh hoạt ảnh đứng yên (xương vải, tỉ lệ), ảnh nhám/kim loại, normal và sáng còn nửa cỡ, nén mạnh hơn."""
    for name in ('orm', 'glow', 'normal'):
        img = bpy.data.images.get(name)
        if img:
            img.scale(img.size[0] // 2, img.size[1] // 2)  # nhỏ hơn nữa thì độ kim loại lem sang thẻ lông, lông lóe như giấy bạc
            img.pack()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_animation_mode='ACTIONS', export_frame_range=False,
        export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=False,
        export_image_format='WEBP', export_image_quality=62)
    lib.pack(path)
    slim(path)


def outward(part):
    """Lật mảnh có mặt quay vào trong (ellipsoid của lib bị vậy), nếu không AO nướng ra đen."""
    c = sum(part.verts, V()) / len(part.verts)
    vol = sum((part.verts[f[0]] - c).dot((part.verts[f[i]] - c).cross(part.verts[f[i + 1]] - c)) for f in part.faces for i in range(1, len(f) - 1))
    if vol < 0:
        part.faces = [tuple(reversed(f)) for f in part.faces]


def build(name, parts, uv=None):
    """new_obj kèm thuộc tính 'fur' cho vật liệu strand. `uv` (từ lượt nướng, chưa có thẻ lông): nối thêm chỗ dán của từng thẻ và pháp tuyến riêng."""
    o = new_obj(name, parts, arm)
    o.data.attributes.new('fur', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', [x for p in parts for at in getattr(p, 'fur', None) or [(0, 0, 0)] * len(p.verts) for x in at])
    o.data.validate()  # chập đỉnh có thể để lại hai mặt trùng nhau
    sharpen(o)
    if uv is not None:
        spots, base = [], []
        for p in parts:
            if hasattr(p, 'card'):
                a, b, c, d = (V(q) for q in uv['cards'][p.card])
                spots += [a.lerp(b, 0.5 + 0.485 * x).lerp(d.lerp(c, 0.5 + 0.485 * x), 0.01 + 0.98 * y) for x, y in p.at]
            else:
                spots += [None] * len(p.verts)
        lead = uv[name]
        for l in o.data.loops:
            i = l.index
            base += lead[i * 2:i * 2 + 2] if i * 2 < len(lead) else spots[l.vertex_index][:]
        o.data.uv_layers.new(name='UVMap').data.foreach_set('uv', base)
        o.data.normals_split_custom_set_from_vertices([n for p in parts for n in getattr(p, 'nrm', None) or [(0, 0, 0)] * len(p.verts)])
    return o


def bake_alpha(cards, others, size):
    """Độ đặc của thẻ lông, chỗ khác đặc hẳn."""
    img = bpy.data.images.new('alpha', size, size)
    img.colorspace_settings.name, img.generated_color = 'Non-Color', (1, 1, 1, 1)
    for m in cards.data.materials:
        nt = m.node_tree
        t, em, out = nt.nodes.new('ShaderNodeTexImage'), nt.nodes.new('ShaderNodeEmission'), next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
        t.image, nt.nodes.active = img, t
        nt.links.new(lib.PASSES[m.name]['alpha'], em.inputs['Color'])
        nt.links.new(em.outputs[0], out.inputs['Surface'])
    for x in others + [cards]:
        x.hide_render = x is not cards
        x.select_set(x is cards)
    bpy.context.view_layer.objects.active = cards
    bpy.ops.object.bake(type='EMIT', use_clear=False)
    px = np.empty(size * size * 4, np.float32)
    img.pixels.foreach_get(px)
    return px[0::4]


meshes = {'body': body} | {f'armor{i}': a for i, a in enumerate((armor0, armor1, armor2, armor3))} | {f'weapon{i}': w for i, w in enumerate((weapon0, weapon1, weapon2, weapon3))}
meshes |= {f'armorbit_{n}': p for n, p in ARMOR_BITS.items()} | {f'weaponbit_{n}': p for n, p in WEAPON_BITS.items()}
for p in (p for parts in meshes.values() for p in parts):
    if not hasattr(p, 'sheet'):
        outward(p)
    weld(p)
    if len(p.verts) < 70:
        p.mat = DULL.get(p.mat, p.mat)
meshes = {n: sorted(p, key=lambda x: hasattr(x, 'card')) for n, p in meshes.items()}  # thẻ lông xuống cuối: phần đầu khớp thứ tự với lưới đem nướng
tris = {n: sum(len(f) - 2 for p in parts for f in p.faces) for n, parts in meshes.items()}
worn = {id: {n for n in meshes if n in ('body', f'armor{k}', f'weapon{k}') or n.split('bit_')[-1] in bits} for id, (k, bits) in SUITS.items()}
print('TRIS', tris, {id: sum(tris[n] for n in w) for id, w in worn.items()}, sum(tris.values()))
# Nướng khi chưa có lông: lông dán chung thẻ nên không mang bóng riêng, nền dưới lông đã sẫm sẵn.
objs = {n: build(n, [x for x in p if not hasattr(x, 'card')]) for n, p in meshes.items()}
cards = build('cards', card_parts)
# Chỉ món nào luôn đi cùng trong mọi bộ có `n` mới được che nó khi nướng AO; thân thì không ai che.
mates = lambda n: {n} if n == 'body' else set.intersection(*(w for w in worn.values() if n in w))
hide = {o: [cards] + [x for m, x in objs.items() if m not in mates(n)] for n, o in objs.items()} | {cards: list(objs.values())}
images = lib.bake([*objs.values(), cards], SIZE, hide)
solid_ = bake_alpha(cards, list(objs.values()), SIZE)
uv = {}
for n, o in {**objs, 'cards': cards}.items():
    uv[n] = [0.0] * (len(o.data.loops) * 2)
    o.data.uv_layers['UVMap'].data.foreach_get('uv', uv[n])
uv['cards'] = [[uv['cards'][i * 8 + k * 2:i * 8 + k * 2 + 2] + [0.0] for k in range(4)] for i in range(len(card_parts))]
print('THẺ', SIZE, [round((V(q[1]) - V(q[0])).length * SIZE) for q in uv['cards'][:3]], [round((V(q[3]) - V(q[0])).length * SIZE) for q in uv['cards'][:3]])
for o in [*objs.values(), cards]:
    bpy.data.meshes.remove(o.data)
objs = {n: build(n, p, uv) for n, p in meshes.items()}
flat = images['color']  # ảnh nướng không có kênh trong suốt: chép sang ảnh có
px = np.empty(SIZE * SIZE * 4, np.float32)
flat.pixels.foreach_get(px)
px[3::4] = np.clip(solid_, 0.02, 1)  # đừng để 0: bộ nén xóa mất màu dưới chỗ trong suốt, mép lông hóa đen
flat.name = 'bake'
images['color'] = bpy.data.images.new('color', SIZE, SIZE, alpha=True)
images['color'].pixels.foreach_set(px)
bumps = images['normal']  # vân nướng ra chỉ nghiêng một hai độ, vào game là phẳng lì: khoét sâu thêm
px = np.empty(SIZE * SIZE * 4, np.float32)
bumps.pixels.foreach_get(px)
n3 = px.reshape(-1, 4)[:, :3] * 2 - 1
n3[:, :2] = np.clip(n3[:, :2] * 2.6, -0.8, 0.8)
n3 /= np.maximum(np.linalg.norm(n3, axis=1, keepdims=True), 1e-6)
px.reshape(-1, 4)[:, :3] = n3 * 0.5 + 0.5
bumps.pixels.foreach_set(px)
lib.pack_atlas(list(objs.values()), images)
atlas = objs['body'].data.materials[0].node_tree
cut = atlas.nodes.new('ShaderNodeMath')
cut.operation, cut.inputs[1].default_value = 'GREATER_THAN', 0.45
atlas.links.new(next(n for n in atlas.nodes if n.type == 'TEX_IMAGE' and n.image.name == 'color').outputs['Alpha'], cut.inputs[0])
atlas.links.new(cut.outputs[0], next(n for n in atlas.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Alpha'])
make_clips(arm)
export(OUT)
print('XONG', OUT, os.path.getsize(OUT) // 1024, 'KB')
