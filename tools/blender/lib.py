"""Công cụ dùng chung: dựng mesh tham số, vật liệu nướng thành atlas, xuất GLB.

Tọa độ Blender: Z lên, nhân vật nhìn về -Y (thành +Z trong game), tay phải ở -X.
"""
import math
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from pack import pack

V = Vector


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'  # chừa card đồ họa cho người đang dùng máy; số luồng do build.sh đặt
    s.render.fps = 30


# ---------- mesh ----------

class Part:
    """Một mảnh mesh kèm trọng số xương tính sẵn cho từng đỉnh."""

    def __init__(self, verts, faces, mat, weights):
        self.verts = [V(v) for v in verts]
        self.faces = faces
        self.mat = mat
        if isinstance(weights, str):
            weights = {weights: 1.0}
        self.weights = weights if isinstance(weights, list) else [weights] * len(self.verts)

    def moved(self, m):
        return Part([m @ v for v in self.verts], self.faces, self.mat, self.weights)

    def mirrored(self, swap=True):
        """Lật qua X; đổi _L/_R trong tên xương."""
        def sw(n):
            return n[:-2] + {'_L': '_R', '_R': '_L'}[n[-2:]] if swap and n[-2:] in ('_L', '_R') else n
        return Part([V((-v.x, v.y, v.z)) for v in self.verts], [tuple(reversed(f)) for f in self.faces], self.mat,
                    [{sw(k): w for k, w in ws.items()} for ws in self.weights])


def weigh(w, u, v, p):
    if callable(w):
        return w(p) if getattr(w, 'by_point', False) else w(u, v, p)
    return w if isinstance(w, dict) else {w: 1.0}


def grid(nu, nv, fn, mat, weights, closed=False):
    """Mặt lưới: fn(u, v) -> điểm; closed khép theo u. weights có thể là hàm (u, v, p) -> dict."""
    cols = nu if closed else nu + 1
    verts, ws = [], []
    for j in range(nv + 1):
        for i in range(cols):
            u, v = i / nu, j / nv
            p = V(fn(u, v))
            verts.append(p)
            ws.append(weigh(weights, u, v, p))
    faces = []
    for j in range(nv):
        for i in range(nu):
            a, b = j * cols + i, j * cols + (i + 1) % cols
            faces.append((a, b, b + cols, a + cols))
    return Part(verts, faces, mat, ws)


def bezier(pts, n):
    """Đường Catmull-Rom qua các điểm."""
    p = [V(x) for x in pts]
    p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]
    out = []
    for i in range(n + 1):
        t = i / n * (len(p) - 3)
        k = min(int(t), len(p) - 4)
        t -= k
        a, b, c, d = p[k:k + 4]
        out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out


def lerp_list(vals, t):
    x = t * (len(vals) - 1)
    k = min(int(x), len(vals) - 2)
    return vals[k] + (vals[k + 1] - vals[k]) * (x - k)


def tube(pts, radii, mat, weights, seg=8, n=8, flat=1.0, up=(0, 0, 1), section=None):
    """Ống thuôn theo đường cong. flat < 1 làm dẹt; section(angle) chỉnh hình cắt ngang."""
    path = bezier(pts, n)
    side = None
    frames = []
    for i, p in enumerate(path):
        t = (path[min(i + 1, n)] - path[max(i - 1, 0)]).normalized()
        if side is None:
            ref = V(up) if abs(t.dot(V(up))) < 0.95 else V((1, 0, 0))
            side = t.cross(ref).normalized()
        else:
            side = (side - t * side.dot(t)).normalized()
        frames.append((p, side, t.cross(side).normalized()))

    def fn(u, v):
        p, a, b = frames[round(v * n)]
        r, th = lerp_list(radii, v), u * 2 * math.pi
        k = section(th) if section else 1
        return p + (a * math.cos(th) + b * math.sin(th) * flat) * r * k
    part = grid(seg, n, fn, mat, weights, closed=True)
    for ring, rev in ((0, True), (n, False)):
        if lerp_list(radii, ring / n) > 0.004:
            base = ring * seg
            f = tuple(range(base, base + seg))
            part.faces.append(tuple(reversed(f)) if rev else f)
    return part


def ellipsoid(c, r, mat, weights, seg=12, rings=8, rot=None):
    c, m = V(c), (rot or Matrix.Identity(3))

    def fn(u, v):
        a, b = u * 2 * math.pi, v * math.pi
        return c + m @ V((r[0] * math.sin(b) * math.cos(a), r[1] * math.sin(b) * math.sin(a), r[2] * math.cos(b)))
    return grid(seg, rings, fn, mat, weights, closed=True)


def bevel_box(c, size, mat, weights, rot=None, b=0.2):
    c, m = V(c), (rot or Matrix.Identity(3))
    o = new_obj('tmp', [Part([(x, y, z) for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)],
                             [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat, weights)], None)
    for v in o.data.vertices:
        v.co = V((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    md = o.modifiers.new('b', 'BEVEL')
    md.width, md.segments = min(size) * b, 2
    return harvest(o, mat, weights, lambda p: c + m @ p)


def harvest(o, mat, weights, move=lambda p: p):
    """Áp modifier rồi rút lại thành Part."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = o.evaluated_get(dg).to_mesh()
    verts = [move(v.co.copy()) for v in me.vertices]
    faces = [tuple(p.vertices) for p in me.polygons]
    ws = [weights(p) for p in verts] if callable(weights) else weights
    bpy.data.objects.remove(o)
    return Part(verts, faces, mat, ws)


def blob(parts, mat, weights, voxel=0.018, smooth=6, tris=1500, cut=None):
    """Hợp nhất nhiều khối thành một da liền: remesh voxel, làm mượt, giảm lưới."""
    o = new_obj('blob', parts, None)
    m = o.modifiers.new('r', 'REMESH')
    m.mode, m.voxel_size = 'VOXEL', voxel
    m = o.modifiers.new('s', 'SMOOTH')
    m.factor, m.iterations = 0.5, smooth
    cutter = None
    if cut:
        cutter = new_obj('cut', cut, None)
        # Lưới tham số có cực trùng đỉnh nên không kín; remesh để phép trừ khối chạy đúng.
        cm = cutter.modifiers.new('r', 'REMESH')
        cm.mode, cm.voxel_size = 'VOXEL', voxel * 0.6
        m = o.modifiers.new('c', 'BOOLEAN')
        m.operation, m.object, m.solver = 'DIFFERENCE', cutter, 'EXACT'
        m = o.modifiers.new('s2', 'SMOOTH')
        m.factor, m.iterations = 0.4, 2
    m = o.modifiers.new('d', 'DECIMATE')
    dg = bpy.context.evaluated_depsgraph_get()
    count = sum(len(p.vertices) - 2 for p in o.evaluated_get(dg).data.polygons)
    m.ratio = min(1, tris / max(1, count))
    part = harvest(o, mat, weights)
    if cutter:
        bpy.data.objects.remove(cutter)
    return part


def seg_weights(bones, joints, names, power=5):
    """Trọng số theo khoảng cách tới đoạn xương, chỉ xét các xương cho phép."""
    segs = [(n, V(joints[n][0]), V(joints[n][1])) for n in names]

    def fn(p):
        out = {}
        for n, a, b in segs:
            ab = b - a
            t = max(0, min(1, (p - a).dot(ab) / ab.length_squared))
            out[n] = 1 / max(1e-4, (p - (a + ab * t)).length) ** power
        top = sorted(out.items(), key=lambda kv: -kv[1])[:4]
        s = sum(w for _, w in top)
        return {n: w / s for n, w in top if w / s > 0.02}
    fn.by_point = True
    return fn


def new_obj(name, parts, arm):
    verts, faces, mats, midx, ws = [], [], [], [], []
    for p in parts:
        base = len(verts)
        verts += p.verts
        ws += p.weights
        if p.mat not in mats:
            mats.append(p.mat)
        faces += [tuple(i + base for i in f) for f in p.faces]
        midx += [mats.index(p.mat)] * len(p.faces)
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    for m in mats:
        me.materials.append(m)
    me.polygons.foreach_set('material_index', midx)
    me.polygons.foreach_set('use_smooth', [True] * len(faces))
    if arm:
        groups = {}
        for i, w in enumerate(ws):
            tot = sum(w.values())
            for n, x in w.items():
                if n not in groups:
                    assert n in arm.data.bones, f'không có xương {n}'
                    groups[n] = o.vertex_groups.new(name=n)
                groups[n].add([i], x / tot, 'REPLACE')
        o.parent = arm
        o.modifiers.new('Armature', 'ARMATURE').object = arm
    me.update()
    return o


def outward(verts, faces):
    """Khối kín mà mặt quay vào trong (ellipsoid, lathe từ trên xuống) thì lật ra: để vậy AO nướng từ trong ruột, vật thành đen kịt. Tấm hở giữ nguyên."""
    use = {}
    for f in faces:
        for a, b in zip(f, f[1:] + f[:1]):
            use[min(a, b), max(a, b)] = use.get((min(a, b), max(a, b)), 0) + 1
    if not faces or sum(n == 1 for n in use.values()) > 0.45 * len(use):
        return faces
    mid = sum((V(v) for v in verts), V()) / len(verts)
    vol = sum((verts[f[0]] - mid).dot((verts[f[i]] - mid).cross(verts[f[i + 1]] - mid)) for f in faces for i in range(1, len(f) - 1))
    return [tuple(reversed(f)) for f in faces] if vol < 0 else faces


def sharpen(o, angle=40):
    """Cạnh gắt vẫn gắt: đánh dấu sharp theo góc."""
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.selected_objects:
        x.select_set(False)
    o.select_set(True)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))


# ---------- vật liệu ----------

def material(name, color, color2, rough=0.8, metal=0.0, bump='grain', scale=30.0, strength=0.3, edge=None, edge_amt=0.0, glow=0.0, rough2=None):
    """PBR thủ tục: hai màu trộn theo noise, tối ở khe (AO), sờn ở gờ (pointiness)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    bsdf = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    tc = N.new('ShaderNodeTexCoord')

    def noise(s, detail=5, stretch=(1, 1, 1)):
        mp = N.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = stretch
        L.new(tc.outputs['Object'], mp.inputs['Vector'])
        n = N.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = s
        n.inputs['Detail'].default_value = detail
        L.new(mp.outputs['Vector'], n.inputs['Vector'])
        return n.outputs[0]

    def ramp(src, a, b):
        r = N.new('ShaderNodeMapRange')
        r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = a, b
        L.new(src, r.inputs['Value'])
        return r.outputs['Result']

    def mix(fac, a, b, mode='MIX'):
        x = N.new('ShaderNodeMixRGB')
        x.blend_type = mode
        for sock, val in ((x.inputs[0], fac), (x.inputs[1], a), (x.inputs[2], b)):
            if hasattr(val, 'node'):
                L.new(val, sock)
            else:
                sock.default_value = val
        return x.outputs[0]

    c = mix(ramp(noise(5), 0.35, 0.65), (*color, 1), (*color2, 1))
    c = mix(ramp(noise(scale * 1.7), 0.3, 0.75), c, mix(1.0, c, (0.55, 0.55, 0.55, 1), 'MULTIPLY'))
    if edge:
        geo = N.new('ShaderNodeNewGeometry')
        wear = ramp(geo.outputs['Pointiness'], 0.52, 0.62)
        gain = N.new('ShaderNodeMath')
        gain.operation = 'MULTIPLY'
        gain.inputs[1].default_value = edge_amt
        L.new(wear, gain.inputs[0])
        c = mix(gain.outputs[0], c, (*edge, 1))
    ao = N.new('ShaderNodeAmbientOcclusion')
    ao.inputs['Distance'].default_value = 0.16
    ao.samples = 8
    c = mix(1.0, c, mix(ramp(ao.outputs['AO'], 0.15, 0.95), (0.12, 0.1, 0.14, 1), (1, 1, 1, 1)), 'MULTIPLY')

    if bump == 'weave':
        w = N.new('ShaderNodeTexWave')
        w.inputs['Scale'].default_value = scale
        w.inputs['Distortion'].default_value = 3
        L.new(tc.outputs['Object'], w.inputs['Vector'])
        h = mix(0.6, w.outputs[0], noise(14))
    elif bump == 'hammer':
        vo = N.new('ShaderNodeTexVoronoi')
        vo.inputs['Scale'].default_value = scale
        L.new(tc.outputs['Object'], vo.inputs['Vector'])
        h = mix(0.35, vo.outputs[0], noise(60))
    elif bump == 'crack':
        h = mix(0.5, ramp(noise(scale, 9, (1, 1, 0.25)), 0.42, 0.55), noise(9))
    else:
        h = noise(scale, 8)
    b = N.new('ShaderNodeBump')
    b.inputs['Strength'].default_value = strength
    b.inputs['Distance'].default_value = 0.01
    L.new(h, b.inputs['Height'])
    L.new(b.outputs['Normal'], bsdf.inputs['Normal'])
    L.new(c, bsdf.inputs['Base Color'])

    r = mix(ramp(noise(scale * 0.4), 0.3, 0.7), (rough,) * 3 + (1,), ((rough2 or rough * 0.75),) * 3 + (1,))
    # Giữ các nguồn để lượt nướng nối thẳng vào Emission.
    PASSES[m.name] = {'color': c, 'rough': r, 'metal': (metal,) * 3 + (1,), 'glow': (glow,) * 3 + (1,)}
    return m


PASSES = {}


def bake(objs, size, hide_for):
    """Nướng mọi object vào chung một atlas. hide_for[o]: các object phải ẩn khi nướng o."""
    s = bpy.context.scene
    s.cycles.samples = 12
    s.render.bake.margin = 1  # lượt nướng sau được ghi đè lượt trước, nên lề phải nằm gọn trong khe 2 điểm ảnh giữa các mảnh
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
        o.data.uv_layers.new(name='UVMap')
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin=2 / size, margin_method='FRACTION')  # lề tính theo cỡ mảnh thì vài nghìn mảnh nhỏ nuốt hết 97% ảnh
    bpy.ops.object.mode_set(mode='OBJECT')

    images = {}
    mats = {m.name: m for o in objs for m in o.data.materials}
    for kind in ('color', 'rough', 'metal', 'glow', 'normal'):
        img = images[kind] = bpy.data.images.new(kind, size, size, float_buffer=False)
        img.colorspace_settings.name = 'sRGB' if kind == 'color' else 'Non-Color'
        img.generated_color = (0.5, 0.5, 1, 1) if kind == 'normal' else (0, 0, 0, 1)
        restore = []
        for m in mats.values():
            nt = m.node_tree
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = img
            nt.nodes.active = t
            restore.append((nt, t))
            if kind == 'normal':
                continue
            out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
            old = out.inputs['Surface'].links[0].from_socket
            em = nt.nodes.new('ShaderNodeEmission')
            src = PASSES[m.name][kind]
            if hasattr(src, 'node'):
                nt.links.new(src, em.inputs['Color'])
            else:
                em.inputs['Color'].default_value = src
            nt.links.new(em.outputs[0], out.inputs['Surface'])
            restore.append((nt, em, old, out))
        for o in objs:
            for x in objs:
                x.hide_render = x in hide_for.get(o, ())
                x.select_set(x is o)
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.bake(type='NORMAL' if kind == 'normal' else 'EMIT', use_clear=False)
        for r in restore:
            if len(r) == 4:
                r[0].links.new(r[2], r[3].inputs['Surface'])
            r[0].nodes.remove(r[1])
    for o in objs:
        o.hide_render = False
    return images


def pack_atlas(objs, images):
    """Một vật liệu glTF duy nhất từ các ảnh đã nướng (ORM gộp G = nhám, B = kim loại)."""
    size = images['color'].size[0]
    buf = {k: np.empty(size * size * 4, dtype=np.float32) for k in ('rough', 'metal')}
    for k in buf:
        images[k].pixels.foreach_get(buf[k])
    orm = np.ones(size * size * 4, dtype=np.float32)
    orm[1::4], orm[2::4] = buf['rough'][0::4], buf['metal'][0::4]
    img = bpy.data.images.new('orm', size, size)
    img.colorspace_settings.name = 'Non-Color'
    img.pixels.foreach_set(orm)
    images['orm'] = img

    m = bpy.data.materials.new('atlas')
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    bsdf = next(n for n in N if n.type == 'BSDF_PRINCIPLED')

    def tex(k):
        t = N.new('ShaderNodeTexImage')
        t.image = images[k]
        images[k].pack()
        return t.outputs['Color']
    L.new(tex('color'), bsdf.inputs['Base Color'])
    sep = N.new('ShaderNodeSeparateColor')
    L.new(tex('orm'), sep.inputs[0])
    L.new(sep.outputs[1], bsdf.inputs['Roughness'])
    L.new(sep.outputs[2], bsdf.inputs['Metallic'])
    nm = N.new('ShaderNodeNormalMap')
    L.new(tex('normal'), nm.inputs['Color'])
    L.new(nm.outputs[0], bsdf.inputs['Normal'])
    L.new(tex('glow'), bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value = 1
    m.use_backface_culling = False
    for o in objs:
        o.data.materials.clear()
        o.data.materials.append(m)
        o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons))


def export(path, quality=88):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
        export_force_sampling=True, export_frame_range=False, export_optimize_animation_size=True,
        export_image_format='JPEG', export_image_quality=quality, export_tangents=False,
        export_influence_nb=4, export_def_bones=False, export_morph=False,
        export_extras=False, export_cameras=False, export_lights=False)
    pack(path)
