"""Khối dùng chung của ba gói hầm phụ.

Mảnh tường rộng 2, gốc ở chân tường, mặt tường z = 0, quay về +Z; tấm lưng dày 0,16 che kín tường gạch của level.js.
Mũ tường 1x1, y = 0 là tâm phiến. Vật mốc tựa vách xa của phòng cuối, chân y = 0; halls.js thu nhỏ và hạ nó xuống nên phần dưới chừng 3,3 chìm dưới sàn.
"""
from _kit import *

HALF = PI / 2
TALL = 3.4
_inward = ball


def ball(*a, **k):
    """ball của _kit có mặt quay vào trong nên AO nướng ra đen; lật lại."""
    p = _inward(*a, **k)
    p.f = [tuple(reversed(f)) for f in p.f]
    return p


def many(p, pos, yaw=0.0, k=1.0, rot=None):
    """Bản sao của các khối đã dựng: đỡ phải tạc lại từng cái sọ."""
    m, out = rot or R(0, yaw, 0), []
    for q in p:
        c = Piece([m @ (v * k) + V(pos) for v in q.v], q.f, q.mat)
        c.loc = [v + V((ri(-4, 4), 0, 0)) for v in q.loc]
        out.append(c)
    return out


def back(mat, h=TALL, d=0.16):
    return [box((0, h / 2, d / 2), (2.0, h, d), mat, skip='zyY')]


def courses(mat, h=TALL, row=0.42, z=0.16, w=(0.5, 0.95), deep=(0.05, 0.12), b=0.03, j=0.012, keep=None):
    """Hàng đá xếp so le, viên nhô viên thụt."""
    out, y = [], 0.0
    while y < h - 0.05:
        t, x = min(row * ri(0.9, 1.1), h - y), -1.0
        while x < 0.98:
            s = min(ri(*w), 1.0 - x)
            if 1.0 - x - s < 0.25:
                s = 1.0 - x
            if not keep or keep(x + s / 2, y + t / 2):
                k = ri(*deep)
                out.append(box((x + s / 2, y + t / 2, z + k / 2), (s * 0.985, t * 0.97, k), mat, j=j, b=b, skip='z'))
            x += s
        y += t
    return out


def arch_line(w, y0, spring, top, z, r, mat, seg=6, n=16):
    """Gờ vòm nhọn chạy một nét từ chân này sang chân kia."""
    pts = [(-w, y0, z), (-w, (y0 + spring) / 2, z), (-w, spring, z), (-w * 0.72, spring + (top - spring) * 0.55, z), (0, top, z), (w * 0.72, spring + (top - spring) * 0.55, z), (w, spring, z), (w, (y0 + spring) / 2, z), (w, y0, z)]
    return tube(pts, [r] * 9, mat, seg=seg, n=n)


def plate(w, y0, spring, top, z, mat):
    """Tấm phẳng hình vòm nhọn, quay về +Z."""
    side = [(w, y0), (w, spring), (w * 0.8, spring + (top - spring) * 0.45), (w * 0.45, spring + (top - spring) * 0.8), (0, top)]
    ring = side + [(-x, y) for x, y in reversed(side[:-1])]
    return Piece([(x, y, z) for x, y in ring], [tuple(range(len(ring)))], mat)


def root(pts, r, mat, seg=6, n=10, j=0.03):
    return tube(pts, [r, r * 0.8, r * 0.55, r * 0.2][:4], mat, seg=seg, n=n, j=j)


def chain(a, b, mat, r=0.05, sag=0.0):
    """Xích mắt xoay vuông góc xen kẽ."""
    a, b = V(a), V(b)
    n = max(2, int((b - a).length / (r * 2.3)))
    out = []
    for i in range(n):
        t = (i + 0.5) / n
        p = a.lerp(b, t) - V((0, math.sin(t * PI) * sag, 0))
        d = (b - a).normalized()
        q = V((0, 1, 0)).rotation_difference(d).to_matrix() @ R(0, HALF * (i % 2), 0)
        link = [(math.cos(t2) * r * 0.62, math.sin(t2) * r * 1.35, 0) for t2 in [k * PI / 3 for k in range(7)]]
        out.append(tube([p + q @ V(v) for v in link], [r * 0.24] * 7, mat, seg=4, n=6))
    return out


def lantern(c, k, iron, glass, square=False):
    """Đèn treo: nắp chóp, thân sáng, đáy; tâm ở c."""
    x, y, z = c
    s = 4 if square else 8
    t = PI / 4 if square else 0
    out = [lathe([(0.16 * k, -0.24 * k), (0.2 * k, 0), (0.17 * k, 0.24 * k)], glass, c, s, turn=t, caps=(False, False))]
    out += [lathe([(0.23 * k, 0), (0.24 * k, 0.05 * k), (0.17 * k, 0.08 * k)], iron, (x, y - 0.32 * k, z), s, turn=t, caps=(True, True)), lathe([(0.27 * k, 0), (0.2 * k, 0.07 * k), (0.06 * k, 0.2 * k), (0.03 * k, 0.24 * k)], iron, (x, y + 0.23 * k, z), s, turn=t)]
    for i in range(s if square else 4):
        a = t + i * 2 * PI / (s if square else 4)
        out.append(tube([(x + math.cos(a) * 0.19 * k, y - 0.27 * k, z + math.sin(a) * 0.19 * k), (x + math.cos(a) * 0.215 * k, y, z + math.sin(a) * 0.215 * k), (x + math.cos(a) * 0.19 * k, y + 0.26 * k, z + math.sin(a) * 0.19 * k)], [0.017 * k] * 3, iron, seg=4, n=3))
    return out


def preview(path):
    """PREVIEW=<ảnh>: chụp mọi đạo cụ xếp hàng, không nướng."""
    s = bpy.context.scene
    side, w = math.ceil(math.sqrt(len(PROPS))), 5.0
    for i, (o, _, _) in enumerate(PROPS):
        o.location = ((i % side) * w - (i // side) * w * 0.0, -(i // side) * w, 0)
    c = V(((side - 1) * w / 2, -(math.ceil(len(PROPS) / side) - 1) * w / 2, 1))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    cam.data.type, cam.data.ortho_scale = 'ORTHO', side * w * 1.25
    d = V((0.35, -0.62, 0.7)).normalized()
    cam.location, cam.rotation_euler = c + d * 80, d.to_track_quat('Z', 'Y').to_euler()
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.rotation_euler = 4.5, V((0.42, -0.5, 1)).to_track_quat('Z', 'Y').to_euler()
    s.collection.objects.link(sun)
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    next(n for n in s.world.node_tree.nodes if n.type == 'BACKGROUND').inputs[0].default_value = (0.4, 0.42, 0.48, 1)
    s.render.engine = 'CYCLES'
    s.camera, s.cycles.samples, s.view_settings.view_transform = cam, 16, 'Standard'
    for m in bpy.data.materials:
        src, bsdf = lib.PASSES.get(m.name), next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m.node_tree else None
        if not src or not bsdf:
            continue
        for key, sock in (('color', 'Base Color'), ('glow', 'Emission Color')):
            if hasattr(src[key], 'node'):
                m.node_tree.links.new(src[key], bsdf.inputs[sock])
            else:
                bsdf.inputs[sock].default_value = src[key]
        bsdf.inputs['Emission Strength'].default_value = 1.5
    s.render.resolution_x, s.render.resolution_y, s.render.filepath = 1700, 1300, path
    bpy.ops.render.render(write_still=True)


def done():
    if os.environ.get('PREVIEW'):
        print('TRIS', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o, _, _ in PROPS})
        preview(os.environ['PREVIEW'])
    else:
        finish()
