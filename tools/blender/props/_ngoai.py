"""Đồ nghề chung của đạo cụ năm vùng ngoài trời. Tọa độ Blender: mặt trước là -Y (thành +Z trong game, phía camera), Z lên, gốc ở mặt đất.

PREVIEW=<file.png> npm run models -- props/wild  chỉ chụp thử, không nướng.
"""
import math
import os
import random
import sys
import bmesh
import bpy
from mathutils import Euler, Matrix, Vector as V, noise
sys.path[:0] = [os.path.join(os.path.dirname(__file__), '..'), os.path.join(os.path.dirname(__file__), '..', 'outfits')]
import kit
import _a  # nối bước loang màu ra mép atlas vào lib.pack_atlas
import lib
from lib import Part, blob, ellipsoid, grid, harvest, new_obj, sharpen, tube
from pack import pack

bpy.data.objects.remove(kit.arm)  # đạo cụ không có xương
if os.environ.get('CPU'):
    bpy.context.scene.cycles.device = 'CPU'  # khi card đồ họa hết bộ nhớ vì nhiều Blender cùng chạy
TAU = math.tau
Rz = lambda a: Matrix.Rotation(a, 3, 'Z')
rot3 = lambda x=0, y=0, z=0: Euler((x, y, z)).to_matrix()


def fbm(p, s=1.0, o=4):
    k, out, p = 1.0, 0.0, V(p) * s
    for _ in range(o):
        out += noise.noise(p) * k
        p, k = p * 2.03 + V((5.2, 1.3, 7.7)), k * 0.5
    return out


# ---------- vật liệu ----------
def surf(name, c1, c2, rough=0.85, metal=0.0, bump='crack', scale=7, strength=0.7, edge=None, wear=0.8, top=None, cracks=0, bevel=0.03, dirt=0.5, glow=None, ao=0.8):
    """Vật liệu của lib cộng thêm: gờ mòn và bo cạnh nướng vào normal, rêu hoặc tuyết phủ mặt ngửa (`top` = màu, màu, ngưỡng), vết nứt, bóng tiếp đất."""
    m = lib.material(name, c1, c2, rough, metal, bump, scale, strength)
    nt = m.node_tree
    N, L, P = nt.nodes, nt.links, lib.PASSES[m.name]

    def node(kind, out=0, **sock):
        n = N.new('ShaderNode' + kind)
        for k, v in sock.items():
            s = n.inputs[int(k[1:]) if k[0] == 'i' and k[1:].isdigit() else k.replace('_', ' ')]
            L.new(v, s) if hasattr(v, 'node') else setattr(s, 'default_value', v)
        return n.outputs[out], n

    def mix(f, a, b, mode='MIX'):
        o, n = node('MixRGB', i0=f, i1=a, i2=b)
        n.blend_type = mode
        return o

    def ramp(v, a, b, lo=0.0, hi=1.0):
        return node('MapRange', Value=v, From_Min=a, From_Max=b, To_Min=lo, To_Max=hi)[0]

    def calc(op, a, b):
        o, n = node('Math', i0=a, i1=b)
        n.operation = op
        return o
    obj = node('TexCoord')[1].outputs['Object']
    speck = lambda s, d=4: node('TexNoise', Vector=obj, Scale=s, Detail=d)[0]
    round_ = node('Bevel', Radius=bevel)[1]
    round_.samples = 8
    face = node('NewGeometry')[1].outputs['Normal']
    bump_ = next(n for n in N if n.type == 'BUMP')
    bump_.inputs['Distance'].default_value = 0.03
    L.new(round_.outputs[0], bump_.inputs['Normal'])
    c, r = P['color'], P['rough']
    if cracks:
        warp = node('MixRGB', i0=0.12, i1=obj, i2=node('TexNoise', out=1, Vector=obj, Scale=3)[0])[0]
        o, n = node('TexVoronoi', Vector=warp, Scale=cracks)
        n.feature = 'DISTANCE_TO_EDGE'
        gap = ramp(calc('ADD', n.outputs['Distance'], ramp(speck(2.2), 0.4, 0.62, 0.0, 0.08)), 0.0, 0.035)
        c = mix(gap, mix(1.0, c, (0.2, 0.18, 0.2, 1), 'MULTIPLY'), c)
        h = bump_.inputs['Height'].links[0].from_socket
        L.new(mix(gap, (0, 0, 0, 1), h), bump_.inputs['Height'])
    if edge:
        o, n = node('VectorMath', i0=round_.outputs[0], i1=face)
        n.operation = 'DOT_PRODUCT'
        k = calc('MULTIPLY', ramp(n.outputs['Value'], 0.995, 0.9), ramp(speck(6), 0.3, 0.6, 0.15, wear))
        c = mix(k, c, (*edge, 1))
    if top:
        up = node('SeparateXYZ', Vector=round_.outputs[0])[1].outputs[2]
        k = ramp(calc('ADD', up, ramp(speck(3.5, 6), 0.3, 0.7, -0.45, 0.45)), top[2], top[2] + 0.22)
        c = mix(k, c, mix(ramp(speck(24), 0.35, 0.65), (*top[0], 1), (*top[1], 1)))
        r = mix(k, r, (0.95, 0.95, 0.95, 1))
    n = node('AmbientOcclusion', Distance=0.9)[1]
    n.samples = 12
    c = mix(ao, c, mix(1.0, c, mix(ramp(n.outputs['AO'], 0.1, 0.85), (0.1, 0.09, 0.13, 1), (1, 1, 1, 1)), 'MULTIPLY'), 'MIX')
    if dirt:
        z = node('SeparateXYZ', Vector=obj)[1].outputs[2]
        c = mix(ramp(z, 0.0, 0.55, dirt, 0.0), c, mix(1.0, c, (0.32, 0.27, 0.25, 1), 'MULTIPLY'))
    if glow:  # (màu, độ phủ): than trong thớ, nấm lân tinh
        P['glow'] = mix(ramp(speck(glow[2] if len(glow) > 2 else 4, 5), glow[1], glow[1] + 0.09), (0, 0, 0, 1), (*glow[0], 1))
    P['color'], P['rough'] = c, r
    return m


# ---------- khối ----------
def reduce(part, tris):
    o = new_obj('tmp', [part], None)
    md = o.modifiers.new('d', 'DECIMATE')
    md.ratio = min(1, tris / sum(len(f) - 2 for f in part.faces))
    return harvest(o, part.mat, 'r')


def put(parts, at=(0, 0, 0), turn=None, k=1.0):
    m = Matrix.Translation(at) @ (turn or Matrix.Identity(3)).to_4x4() @ Matrix.Scale(k, 4)
    return [p.moved(m) for p in parts]


def rock(rng, c, size, mat, tris=260, planes=15, rough=0.05, turn=0.0):
    """Đá đẽo: cầu bị nhiều mặt phẳng cắt rồi gợn nhiễu, đáy cắm xuống đất."""
    cut = [(V((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 0.8))).normalized(), rng.uniform(0.62, 0.95)) for _ in range(planes)]
    off, bm = V((rng.uniform(0, 50), 0, 0)), bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1)
    m, verts = Rz(turn), []
    for v in bm.verts:
        d = v.co.normalized()
        r = min([1.05] + [k / d.dot(n) for n, k in cut if d.dot(n) > 0.05]) + rough * fbm(d + off, 2.4)
        p = V((d.x * size[0], d.y * size[1], d.z * size[2])) * r
        verts.append(V(c) + m @ p)
    faces = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    return reduce(Part(verts, faces, mat, 'r'), tris)


def pebbles(zone, mat):
    """Đá vụn ít tam giác, rải hàng trăm viên men mép vách."""
    return {f'{zone}_pebble{i}': [rock(random.Random(70 + i), (0, 0, 0.3), (1, 0.92, 0.8), mat, tris=96, planes=12)] for i in range(2)}


def block(rng, c, size, mat, turn=None, chip=0.12, b=0.1):
    """Phiến đá vát cạnh, tám góc sứt không đều."""
    o = new_obj('tmp', [Part([(x * size[0], y * size[1], z * size[2]) for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat, 'r')], None)
    o.modifiers.new('b', 'BEVEL').width = min(size) * b  # một nấc là đủ, cạnh tròn đã nướng vào normal
    p = harvest(o, mat, 'r')
    nick = {s: 1 - chip * rng.random() ** 2.5 * 2.2 for s in ((x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1))}
    low = min(size)
    for v in p.verts:
        k = nick[tuple(1 if a > 0 else -1 for a in v)]
        for i in range(3):
            v[i] -= math.copysign((1 - k) * min(low * 1.2, size[i] * 0.5), v[i])
    m = turn or Matrix.Identity(3)
    return Part([V(c) + m @ v for v in p.verts], p.faces, mat, 'r')


def pole(p, q, r0, r1, mat, seg=6, n=3, bow=0.0, rng=None, sect=None):
    p, q = V(p), V(q)
    mid = p.lerp(q, 0.5) + (V((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1))) * bow if rng else V((0, 0, 0)))
    return tube([p, mid, q], [r0, (r0 + r1) / 2, r1], mat, 'r', seg=seg, n=n, section=sect)


def lathe(prof, mat, seg=16, fold=0.0, folds=9, c=(0, 0, 0), turn=None, squash=1.0):
    """Khối tròn xoay từ [(bán kính, cao)], `fold` tạo nếp vải."""
    m, c, n = turn or Matrix.Identity(3), V(c), len(prof) - 1

    def fn(u, v):
        r, z = prof[round(v * n)]
        a = u * TAU
        k = r * (1 + fold * math.sin(a * folds + math.sin(a * 2) * 2) * (1 - v * 0.7))
        return c + m @ V((math.cos(a) * k, math.sin(a) * k * squash, z))
    return grid(seg, n, fn, mat, 'r', closed=True)


def ridged(folds, amt, phase=0.0):
    return lambda a: 1 + amt * math.sin(a * folds + phase) + amt * 0.5 * math.sin(a * (folds * 2 - 1) + phase * 3)


def bough(rng, p, d, length, r, mat, depth, droop=0.0, bend=0.75, tips=None, seg=5, tipmat=None):
    """Cành cong chia nhánh; ngọn cành gom vào `tips`."""
    d = V(d).normalized()
    wild = lambda k: V((rng.uniform(-k, k), rng.uniform(-k, k), rng.uniform(-k, k) - droop))
    a = V(p)
    b = a + d * length * 0.5 + wild(0.16) * length
    c = b + (d + wild(bend * 0.5)).normalized() * length * 0.55
    out = [tube([a, b, c], [r, r * 0.74, r * 0.5 if depth else r * 0.12], mat if depth or not tipmat else tipmat, 'r', seg=seg if depth else 3, n=4 if depth > 1 else 3)]
    if depth == 0:
        if tips is not None:
            tips.append(c)
        return out
    end = (c - b).normalized()
    for i in range(2 if depth < 3 else 3):
        at = c if i < 2 else b
        out += bough(rng, at, end + wild(bend) + V((0, 0, 0.12)), length * rng.uniform(0.6, 0.86), r * 0.5 * (1 if i < 2 else 0.8), mat, depth - 1, droop, bend, tips, max(3, seg - 1), tipmat)
    return out


def trunk(rng, h, r, mat, lean=0.25, roots=6, reach=0.9, arch=0.35, voxel=0.045, tris=700, extra=(), flare=1.7):
    """Thân vặn có gờ, rễ nổi vồng khỏi đất, hợp thành một khối liền. Trả (mảnh, đường tim thân)."""
    path = [V((0, 0, -0.15))]
    for i in range(1, 6):
        path.append(V((rng.uniform(-1, 1) * lean * i / 4, rng.uniform(-1, 1) * lean * i / 4, h * i / 5)))
    radii = [r * k for k in (flare, 1.15, 0.95, 0.85, 0.72, 0.5)]
    parts = [tube(path, radii, mat, 'r', seg=20, n=16, section=ridged(5, 0.11, rng.uniform(0, 6)))]
    for i in range(roots):
        a = TAU * i / roots + rng.uniform(-0.3, 0.3)
        k, s, b = reach * rng.uniform(0.72, 1.1), rng.uniform(-0.45, 0.45), r * rng.uniform(0.36, 0.6)
        P = lambda t, da, z: V((math.cos(a + da) * k * t, math.sin(a + da) * k * t, z))
        parts.append(tube([V((0, 0, h * 0.2 + 0.25)), P(0.3, 0, arch * 1.25 + 0.1), P(0.66, s * 0.5, arch * rng.uniform(0.4, 0.8)), P(1, s, -0.12)], [b * 1.2, b * 1.1, b * 0.8, b * 0.4], mat, 'r', seg=8, n=9))
    return blob(parts + list(extra), mat, 'r', voxel=voxel, smooth=2, tris=tris), path


def moss_strips(rng, tips, mat, n=2, long=(0.4, 0.9)):
    """Rêu, vải rách rủ từ các điểm cho trước: dải mảnh hai mặt."""
    out = []
    for p in tips:
        for _ in range(n):
            a, l, w = rng.uniform(0, TAU), rng.uniform(*long), rng.uniform(0.05, 0.13)
            d, o = V((math.cos(a), math.sin(a), 0)), V(p) + V((rng.uniform(-0.1, 0.1), rng.uniform(-0.1, 0.1), 0.03))
            out.append(grid(1, 3, lambda u, v: o + d * (u - 0.5) * w * 2 * (1 - v * 0.8) + V((math.sin(v * 5 + a) * 0.05, 0, -v * l)), mat, 'r'))
    return out


def finish(meshes, quality=80, small=1024):
    """{tên: [Part]}: nướng chung một atlas rồi xuất GLB, mỗi đạo cụ một mesh, gốc tọa độ ở chân."""
    objs, side = {}, math.ceil(math.sqrt(len(meshes)))
    for i, (n, parts) in enumerate(meshes.items()):
        for p in parts:
            p.faces = lib.outward(p.verts, [tuple(f) for f in p.faces])
        o = objs[n] = new_obj(n, parts, None)
        o.location = ((i % side) * 5.5, (i // side) * 5.5, 0)  # tách nhau để không đổ bóng nhau
        sharpen(o, 42)
    size = {n: (sum(len(p.vertices) - 2 for p in o.data.polygons), [round(x, 2) for x in (min(v.co.x for v in o.data.vertices), max(v.co.x for v in o.data.vertices), min(v.co.y for v in o.data.vertices), max(v.co.y for v in o.data.vertices), max(v.co.z for v in o.data.vertices))]) for n, o in objs.items()}
    for n, s in size.items():
        print('TRIS', n, *s)
    print('TỔNG', sum(s[0] for s in size.values()))
    ground = new_obj('ground', [Part([(-20, -20, 0), (80, -20, 0), (80, 80, 0), (-20, 80, 0)], [(0, 1, 2, 3)], lib.material('ground', (0.09, 0.09, 0.1), (0.07, 0.07, 0.08)), 'r')], None)
    if os.environ.get('PREVIEW'):
        return shoot(side, os.environ['PREVIEW'])
    images = lib.bake(list(objs.values()), 2048, {})
    lib.pack_atlas(list(objs.values()), images)
    for k, s in (('orm', small), ('glow', 512)):
        images[k].scale(s, s)
        images[k].pack()
    bpy.data.objects.remove(ground)
    for o in objs.values():
        o.location = (0, 0, 0)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=kit.OUT, export_format='GLB', export_animations=False, export_image_format='JPEG', export_image_quality=quality, export_tangents=False, export_morph=False, export_extras=False, export_cameras=False, export_lights=False)
    pack(kit.OUT)
    print('XONG', kit.OUT, os.path.getsize(kit.OUT) // 1024, 'KB')


def shoot(side, path):
    s, w = bpy.context.scene, (side - 1) * 2.75
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    cam.data.type, cam.data.ortho_scale = 'ORTHO', side * 7.6
    d = V((1, -1, 1.25)).normalized()
    cam.location, cam.rotation_euler = V((w, w, 1)) + d * 60, d.to_track_quat('Z', 'Y').to_euler()
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.data.color, sun.rotation_euler = 4.5, (0.86, 0.92, 1), V((0.42, 0.5, 1)).to_track_quat('Z', 'Y').to_euler()
    s.collection.objects.link(sun)
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    next(n for n in s.world.node_tree.nodes if n.type == 'BACKGROUND').inputs[0].default_value = (0.35, 0.42, 0.55, 1)
    s.camera, s.cycles.samples, s.view_settings.view_transform = cam, 12, 'Standard'
    for m in bpy.data.materials:  # ánh màu lên BSDF như lúc nướng
        src = lib.PASSES.get(m.name, {})
        bsdf = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if bsdf and hasattr(src.get('color'), 'node'):
            m.node_tree.links.new(src['color'], bsdf.inputs['Base Color'])
            if hasattr(src['glow'], 'node'):
                m.node_tree.links.new(src['glow'], bsdf.inputs['Emission Color'])
                bsdf.inputs['Emission Strength'].default_value = 1
    s.render.resolution_x, s.render.resolution_y, s.render.filepath = 1500, 1200, path
    bpy.ops.render.render(write_still=True)
