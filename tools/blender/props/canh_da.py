"""Đá tạc không cần ảnh riêng: khối vách, tượng ngã ở Tro Tàn, trụ gãy Tu Viện, trụ cổng Đèo Băng. Chạy: npm run models -- props/canh_da

Vân chiếu theo ba trục thế giới trong propModels.js, nên file chỉ có lưới: tọa độ, pháp tuyến lấy từ bản tạc kỹ, và hai số mỗi đỉnh (độ khuất, độ lồi của mép).
Khối vách: gốc ở mép trên, thân thòng xuống y = -3,4, mặt nứt quay +Z. Tọa độ của game: Y lên.
"""
import json
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from mathutils.bvhtree import BVHTree
from _kit import *

MESHES = {}
STONE_ = STONE


def chunk(c, s, cuts=6, rot=None, deep=0.72):
    """Tảng nứt: hộp bị chẻ vài nhát."""
    import bmesh
    m = bmesh.new()
    bmesh.ops.create_cube(m, size=1)
    for _ in range(cuts):
        n = V((ri(-1, 1), ri(-0.75, 1), ri(-0.4, 1.2))).normalized()
        d = sum(abs(x) for x in n) * 0.5 * ri(deep, 0.94)
        bmesh.ops.bisect_plane(m, geom=m.verts[:] + m.edges[:] + m.faces[:], plane_co=n * d, plane_no=n, clear_outer=True)
        bmesh.ops.holes_fill(m, edges=[e for e in m.edges if e.is_boundary], sides=0)
    bmesh.ops.recalc_face_normals(m, faces=m.faces[:])
    m.verts.index_update()
    r = rot or R(ri(-0.07, 0.07), ri(-0.16, 0.16), ri(-0.06, 0.06))
    out = Piece([V(c) + r @ V((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2])) for v in m.verts], [tuple(v.index for v in f.verts) for f in m.faces], STONE_)
    m.free()
    return out


def mesh(name, vs, fs):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in vs], [], fs)
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o


def apply(o, kind, **k):
    m = o.modifiers.new('m', kind)
    for a, b in k.items():
        setattr(m, a, b)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear()
    o.data = me


def strata(p, n, amp=1.0, lean=0.12, seed=V((0, 0, 0))):
    """Bào mòn: thớ ngang lõm vào, rãnh nứt dọc, sứt mẻ nhỏ."""
    q = p + seed
    wob = noise.noise(q * 0.7) * 0.5
    y = q.y + q.x * lean + wob
    band = math.sin(y * 5.3) * 0.5 + math.sin(y * 12.7 + 1.0) * 0.3
    side = 1 - abs(n.y)
    d = -0.055 * side * max(0, band) ** 1.5
    d += noise.noise(q * 2.1) * 0.075 + noise.noise(q * 5.5) * 0.03
    crack = abs(noise.noise(V((q.x * 1.3, q.y * 0.35, q.z * 1.3)) + V((3, 0, 0))))
    d -= 0.1 * max(0, 1 - crack / 0.06) * side
    return d * amp


def add_(name, pieces, tris, voxel=0.045, amp=1.0, soft=2, back=True, seed=0):
    if ONLY and name not in ONLY.split(','):
        return
    vs, fs = [], []
    for p in pieces:
        k = len(vs)
        f = lib.outward(p.v, [tuple(q) for q in p.f])
        vs += p.v
        fs += [tuple(i + k for i in q) for q in f]
    o = mesh(name, vs, fs)
    apply(o, 'REMESH', mode='VOXEL', voxel_size=voxel, adaptivity=0)
    apply(o, 'SMOOTH', factor=0.5, iterations=soft)
    off = V((seed * 7.3, seed * 3.1, seed * 5.7))
    if amp:
        co = [(v.co.copy(), v.normal.copy()) for v in o.data.vertices]
        for v, (p, n) in zip(o.data.vertices, co):
            v.co = p + n * strata(p, n, amp, seed=off)
    apply(o, 'SMOOTH', factor=0.35, iterations=1)
    hi = o.data
    hi.update()
    # Độ lồi trên bản kỹ: hàng xóm nằm dưới mặt tiếp tuyến là mép nhô
    pos, nor = np.empty(len(hi.vertices) * 3), np.empty(len(hi.vertices) * 3)
    hi.vertices.foreach_get('co', pos)
    hi.vertices.foreach_get('normal', nor)
    pos, nor = pos.reshape(-1, 3), nor.reshape(-1, 3)
    ed = np.empty(len(hi.edges) * 2, int)
    hi.edges.foreach_get('vertices', ed)
    a, b = ed.reshape(-1, 2).T
    acc = nor.copy()
    curve = np.zeros(len(pos))
    for _ in range(3):
        s, c = pos.copy() * 0, np.zeros(len(pos))
        np.add.at(s, a, pos[b]), np.add.at(s, b, pos[a]), np.add.at(c, a, 1), np.add.at(c, b, 1)
        curve += ((pos - s / c[:, None]) * nor).sum(1)
    for _ in range(3):
        s, c = curve.copy(), np.ones(len(pos))
        np.add.at(s, a, curve[b]), np.add.at(s, b, curve[a]), np.add.at(c, a, 1), np.add.at(c, b, 1)
        curve = s / c
    for _ in range(2):  # pháp tuyến dịu đi một chút cho ánh sáng lượn quanh mép
        s = acc.copy()
        np.add.at(s, a, acc[b]), np.add.at(s, b, acc[a])
        acc = s / np.linalg.norm(s, axis=1)[:, None]
    hi.calc_loop_triangles()
    tri = [tuple(t.vertices) for t in hi.loop_triangles]
    tree = BVHTree.FromPolygons([V(p) for p in pos], tri)
    have = len(tri)
    apply(o, 'DECIMATE', ratio=min(1, tris / have), use_collapse_triangulate=True)
    lo = o.data
    lo.calc_loop_triangles()
    P = [v.co.copy() for v in lo.vertices]
    F = [tuple(t.vertices) for t in lo.loop_triangles]
    if not back:  # mặt lưng và đáy chìm trong sườn đất
        keep = []
        for f in F:
            n = (P[f[1]] - P[f[0]]).cross(P[f[2]] - P[f[0]]).normalized()
            if n.y > -0.4 and n.z > -0.75:
                keep.append(f)
        F = keep
        used = sorted({i for f in F for i in f})
        ix = {i: k for k, i in enumerate(used)}
        P, F = [P[i] for i in used], [tuple(ix[i] for i in f) for f in F]
    dirs = []
    for i in range(40):
        z = 1 - (i + 0.5) / 40
        r = math.sqrt(1 - z * z)
        dirs.append(V((math.cos(i * 2.4) * r, math.sin(i * 2.4) * r, z)))
    N, C = [], []
    for p in P:
        hit, _, idx, _ = tree.find_nearest(p)
        t = tri[idx]
        w = [1 / (1e-4 + (V(pos[i]) - p).length) for i in t]
        n = sum((V(acc[i]) * k for i, k in zip(t, w)), V()).normalized()
        cv = sum(curve[i] * k for i, k in zip(t, w)) / sum(w)
        q = V((0, 0, 1)).rotation_difference(n)
        free = 0
        for d in dirs:
            h = tree.ray_cast(p + n * 0.03, q @ d, 1.3)
            free += 1 if h[0] is None else min(1, h[3] / 1.3) * 0.6
        N.append(tuple(n))
        C.append((min(1, free / 40 * 1.15), min(1, max(0, 0.5 + cv / voxel * 1.6))))
    MESHES[name] = (np.array([tuple(p) for p in P], np.float32), np.array(N, np.float32), np.array(C), np.array(F, np.uint16))
    bpy.data.objects.remove(o)
    print('TRIS', name, len(F), 'từ', have, flush=True)


def write():
    views, blob, acc, meshes, nodes = [], b'', [], [], []
    def view(x, target, **k):
        nonlocal blob
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': x.nbytes, 'target': target, **k})
        blob += x.tobytes() + bytes(-x.nbytes % 4)
        return len(views) - 1
    for name, (P, N, C, F) in MESHES.items():
        k = float(np.abs(P).max())
        q = np.zeros((len(P), 4), np.int16)
        q[:, :3] = np.rint(P / k * 32767)
        n = np.zeros((len(P), 4), np.int8)
        n[:, :3] = np.rint(N * 127)
        c = np.zeros((len(P), 4), np.uint8)
        c[:, :2] = np.rint(C * 255)
        i0 = len(acc)
        acc += [{'bufferView': view(q, 34962, byteStride=8), 'componentType': 5122, 'normalized': True, 'count': len(P), 'type': 'VEC3', 'min': q[:, :3].min(0).tolist(), 'max': q[:, :3].max(0).tolist()},
                {'bufferView': view(n, 34962, byteStride=4), 'componentType': 5120, 'normalized': True, 'count': len(P), 'type': 'VEC3'},
                {'bufferView': view(c, 34962, byteStride=4), 'componentType': 5121, 'normalized': True, 'count': len(P), 'type': 'VEC2'},
                {'bufferView': view(F.ravel(), 34963), 'componentType': 5123, 'count': F.size, 'type': 'SCALAR'}]
        meshes.append({'name': name, 'primitives': [{'attributes': {'POSITION': i0, 'NORMAL': i0 + 1, '_CARVE': i0 + 2}, 'indices': i0 + 3}]})
        nodes.append({'name': name, 'mesh': len(meshes) - 1, 'scale': [k] * 3})
    g = {'asset': {'version': '2.0'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}],
         'nodes': nodes, 'meshes': meshes, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    head = json.dumps(g, separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4)
    word = lambda x: x.to_bytes(4, 'little')
    with open(OUT, 'wb') as f:
        f.write(b'glTF' + word(2) + word(28 + len(head) + len(blob)) + word(len(head)) + b'JSON' + head + word(len(blob)) + b'BIN\0' + blob)
    print('XONG', OUT, os.path.getsize(OUT) // 1024, 'KB')


# ---------- vách ----------

def pillars(spec, lean):
    """Vách nứt dọc: trụ cao thấp thụt thò, tảng cạnh lấn vào nhau, thớ nghiêng cùng một chiều."""
    out, x = [], -1.5
    for w, top, z, cut in spec:
        y, n = top, 0
        while y > -3.3:
            h = min(cut * ri(0.8, 1.25), y + 3.6)
            out.append(chunk((x + w / 2 + lean * (y - h / 2) * -0.4, y - h / 2, z + n * 0.17 + ri(-0.08, 0.14) - 0.12), (w * ri(1.15, 1.4), h * 1.12, ri(1.1, 1.45)), 7, R(ri(-0.06, 0.1), ri(-0.35, 0.35), lean + ri(-0.07, 0.07)), 0.62))
            y, n = y - h, n + 1
        x += w
    return out + [chunk((ri(-1.1, 1.1), ri(-2.4, -1.2), ri(0.55, 0.7)), (ri(0.35, 0.6), ri(0.9, 1.5), 0.34), 5, R(0.12, ri(-0.3, 0.3), lean), 0.6) for _ in range(2)]


def shelves():
    """Vách phiến nằm: từng bậc mỏng đua ra thụt vào."""
    out, y, k = [], 0, 0
    while y > -3.3:
        h = ri(0.3, 0.62)
        step_ = 0.15 * k * 0.62 + ri(-0.12, 0.2)
        x = -1.55
        while x < 1.45:
            w = ri(0.8, 1.6)
            out.append(chunk((x + w / 2, y - h / 2, step_ - 0.35 + ri(-0.14, 0.14)), (w * 1.15, h * 1.1, ri(1.2, 1.5)), 5, R(ri(-0.03, 0.05), ri(-0.2, 0.2), 0.05 + ri(-0.04, 0.04)), 0.72))
            x += w
        y, k = y - h * 0.94, k + 1
    return out


def rubble():
    out = []
    for x, z, s in ((-0.55, -0.25, 0.62), (0.2, -0.35, 0.78), (0.8, -0.1, 0.5), (-0.1, 0.2, 0.42), (-0.95, 0.15, 0.32), (0.5, 0.38, 0.3), (-0.5, 0.48, 0.24), (0.95, 0.42, 0.2)):
        out.append(chunk((x, s * 0.3, z), (s * 1.2, s * 0.85, s), 5, R(ri(-0.4, 0.4), ri(0, 3), ri(-0.4, 0.4))))
    return out


random.seed(5)
add_('cliff_block0', pillars([(0.75, -0.95, -0.05, 1.3), (1.15, 0, 0.1, 1.9), (0.62, -0.4, 0.2, 0.9), (0.6, -1.25, 0.0, 1.5)], 0.1), 700, back=False, seed=1)
add_('cliff_block1', pillars([(1.25, -0.12, 0.05, 1.3), (0.6, -1.05, 0.28, 1.0), (0.95, 0, -0.1, 2.1)], -0.13), 700, back=False, seed=2)
add_('cliff_block2', pillars([(0.6, -0.5, 0.05, 1.0), (0.6, -1.3, 0.25, 1.2), (0.7, -0.25, 0.0, 1.6), (0.9, 0, -0.1, 1.1)], 0.05), 700, back=False, seed=3)
add_('cliff_block3', shelves(), 700, back=False, seed=4)
add_('cliff_rubble', rubble(), 380, voxel=0.035, amp=0.6, seed=5)
# Đá men theo mép đất: bán kính chừng 1, game thu nhỏ.
for k in range(2):
    add_('da_cuoi%d' % k, [chunk((0, 0.5, 0), (2.1 - k * 0.3, 1.5, 1.8), 11, deep=0.6), chunk((0.5 - k, 0.3, 0.4), (0.9, 0.8, 0.9), 7)], 130, voxel=0.06, amp=0.8, soft=3, seed=20 + k)


# ---------- trụ Tu Viện: đường chân trời trên vách ----------

def courses(cx, cz, w, d, y0, y1, h=0.42, jag=0.0, cut=0):
    """Trụ xây từng lớp đá khối, mạch lõm; đỉnh vỡ nham nhở."""
    out, y, n = [], y0, 0
    while y < y1:
        k = 2 if n % 2 else 1
        for i in range(k):
            if y > y1 - jag and rng.random() < 0.45:
                continue
            ww = w / k
            out.append(box((cx - w / 2 + ww * (i + 0.5) + ri(-0.03, 0.03), y + h / 2, cz + ri(-0.03, 0.03)), (ww - 0.045, h - 0.045, d + ri(-0.05, 0.03)), STONE_, (0, ri(-0.03, 0.03), 0), j=0.02, b=0.05))
        y, n = y + h, n + 1
    return out + [box((cx, (y0 + y1 - jag) / 2, cz), (w - 0.14, y1 - jag - y0, d - 0.14), STONE_)]


def pier(tall, broken):
    """Trụ chống gian giữa: bó cột tròn quanh lõi vuông, gờ đế, đầu cột loe, chân vòm gãy vươn ra."""
    out = [box((0, 0.2, 0), (1.9, 0.4, 1.9), STONE_, b=0.06), box((0, 0.5, 0), (1.6, 0.24, 1.6), STONE_, b=0.08)] + courses(0, 0, 1.05, 1.05, 0.6, tall, 0.5, 0.9 if broken else 0)
    for a in range(4):
        x, z = math.cos(a * HALF) * 0.6, math.sin(a * HALF) * 0.6
        h = tall - 0.5 if not broken else ri(tall * 0.5, tall * 0.85)
        out += [cyl((x, 0.6 + (h - 0.6) / 2, z), 0.17, h - 0.6, STONE_, 9)] + [cyl((x, y, z), 0.235, 0.12, STONE_, 9) for y in (0.7, 2.1, 3.6) if y < h]
        if not broken or a == 1:
            out.append(lathe([(0.17, 0), (0.3, 0.3), (0.32, 0.42)], STONE_, (x, h - 0.35, z), 9))
    if not broken:
        out.append(box((0, tall, 0), (1.75, 0.3, 1.75), STONE_, b=0.07))
        for i in range(6):  # chân vòm nhọn vươn sang phải rồi gãy
            a = 0.1 + i * 0.17
            out.append(box((0.75 + (1 - math.cos(a)) * 3.0, tall + 0.35 + math.sin(a) * 3.0, 0), (0.62, 0.52, 0.72), STONE_, (0, 0, -a), j=0.03, b=0.06))
        for i in range(3):
            a = 0.1 + i * 0.17
            out.append(box((-0.75 - (1 - math.cos(a)) * 3.0, tall + 0.35 + math.sin(a) * 3.0, 0), (0.6, 0.52, 0.72), STONE_, (0, 0, a), j=0.03, b=0.06))
    return out


HALF = PI / 2


def window():
    """Mảng tường cuối gian còn trơ khung cửa sổ nhọn: chạc đá chia ba ô, một bên sụp."""
    out = []
    for x, h in ((-1.75, 5.2), (1.75, 3.0)):
        out += courses(x, 0, 1.0, 0.95, 0, h, 0.46, 0.7)
    out += [box((0, 0.55, 0), (3.6, 1.1, 0.85), STONE_, b=0.05), box((0, 1.15, 0.05), (3.2, 0.16, 1.05), STONE_, b=0.05)]
    for s in (-1, 1):
        for i in range(6 if s < 0 else 4):
            a = i * 0.21
            out.append(box((s * (-1.35 + 2.7 * math.cos(a)) , 3.0 + math.sin(a) * 2.75, 0), (0.34, 0.6, 0.7), STONE_, (0, 0, s * a), j=0.02, b=0.05))
    for x, h in ((-0.45, 3.9), (0.45, 2.7)):
        out.append(cyl((x, 1.2 + (h - 1.2) / 2, 0), 0.09, h - 1.2, STONE_, 7))
    for i in range(5):
        a = PI * i / 5 + 0.2
        out.append(box((-0.9 + math.cos(a) * 0.42, 3.55 + math.sin(a) * 0.45, 0), (0.13, 0.32, 0.2), STONE_, (0, 0, a), b=0.02))
    return out


add_('da_tru0', pier(6.2, False), 1700, voxel=0.045, amp=0.22, soft=1, seed=6)
add_('da_tru1', pier(4.4, True), 1300, voxel=0.045, amp=0.28, soft=1, seed=7)
add_('da_cua', window(), 1900, voxel=0.045, amp=0.24, soft=1, seed=8)


# ---------- Tro Tàn: người khổng lồ ngã trong dung nham nguội ----------

def giant_head():
    e = lambda p, r, rot=None: ball(p, r, STONE_, 16, 11, rot)
    out = [e((0, 0.35, -0.1), (0.9, 1.0, 0.95)), box((0, -0.38, 0.3), (1.15, 0.75, 1.0), STONE_, b=0.2), box((0, 0.5, 0.72), (1.5, 0.3, 0.55), STONE_, (0.25, 0, 0), b=0.08)]
    out += [prism((0, 0.05, 1.0), (0.42, 0.85, 0.55), STONE_, (-0.25, 0, 0)), box((0, -0.24, 1.1), (0.5, 0.2, 0.36), STONE_, b=0.07)]
    out += [box((s * 0.6, -0.06, 0.66), (0.42, 0.32, 0.5), STONE_, (0, s * 0.5, s * 0.3), b=0.1) for s in (-1, 1)] + [e((s * 0.92, 0.1, -0.05), (0.14, 0.34, 0.22)) for s in (-1, 1)]
    out += [box((0, -0.48, 0.88), (0.72, 0.13, 0.26), STONE_, b=0.05), box((0, -0.76, 0.86), (0.62, 0.16, 0.3), STONE_, b=0.05), box((0, -1.0, 0.62), (0.7, 0.4, 0.55), STONE_, b=0.12)]
    for i in range(9):  # râu tết thành lọn
        a = (i - 4) * 0.27
        out.append(tube([(math.sin(a) * 0.62, -0.85, 0.35 + math.cos(a) * 0.36), (math.sin(a) * 0.72, -1.3, 0.42 + math.cos(a) * 0.4), (math.sin(a) * 0.58, -1.75 - 0.25 * math.cos(a * 2), 0.42 + math.cos(a) * 0.3)], [0.17, 0.15, 0.06], STONE_, seg=8, n=6))
    out += [lathe([(0.8, -0.1), (1.12, -0.06), (1.16, 0.2), (1.08, 0.4), (0.8, 0.42)], STONE_, (0, 0.78, -0.1), 20)]
    for i in range(9):  # miện gai
        a = i / 9 * 2 * PI + 0.2
        h = 0.45 if i in (3, 7) else ri(0.95, 1.25)
        out.append(lathe([(0.26, -0.15), (0.19, h * 0.55), (0.07 if h > 0.5 else 0.17, h)], STONE_, (math.cos(a) * 1.0, 1.15, -0.1 + math.sin(a) * 1.0), 6, R(math.sin(a) * 0.22, 0, -math.cos(a) * 0.22)))
    cut = [ball((s * 0.38, 0.2, 1.0), (0.25, 0.13, 0.36), STONE_, 10, 7) for s in (-1, 1)] + [ball((0, -0.62, 1.08), (0.32, 0.06, 0.3), STONE_, 10, 6)]
    return out, cut


def giant_chest():
    e = lambda p, r, rot=None: ball(p, r, STONE_, 16, 11, rot)
    out = [e((0, 0.2, -0.15), (1.3, 1.1, 0.7)), e((0, -0.75, -0.1), (0.92, 0.9, 0.6))] + [box((s * 0.55, 0.42, 0.45), (0.98, 0.78, 0.5), STONE_, (0.1, s * 0.25, s * 0.08), b=0.16) for s in (-1, 1)]
    out += [box((s * 0.27, -0.28 - i * 0.38, 0.46), (0.46, 0.32, 0.34), STONE_, (0, s * 0.15, 0), b=0.09) for s in (-1, 1) for i in range(3)] + [e((0, 1.0, -0.05), (0.5, 0.5, 0.45))]
    out += [tube([(-1.0, -0.8, 0.42), (-0.1, 0.0, 0.86), (1.05, 0.95, 0.55)], [0.2] * 3, STONE_, seg=6, n=8, flat=0.5)]
    for s in (-1, 1):  # vai giáp ba lớp và gai
        for i in range(3):
            out.append(lathe([(0.5 - i * 0.02, -0.02), (0.78 - i * 0.12, 0), (0.7 - i * 0.14, 0.24), (0.3, 0.3)], STONE_, (s * (1.45 + i * 0.05), 0.42 + i * 0.25, -0.05), 12, R(0, 0, -s * 0.45)))
        out += [lathe([(0.2, -0.1), (0.14, 0.4), (0.05, 0.8)], STONE_, (s * (1.45 + i * 0.32), 1.1 - abs(i) * 0.12, -0.05), 6, R(0, 0, -s * (0.2 + i * 0.5))) for i in (-1, 0, 1)]
    return out, None


def giant_hand():
    e = lambda p, r, rot=None: ball(p, r, STONE_, 12, 9, rot)
    out = [tube([(0.1, -0.4, -0.1), (0.05, 0.7, 0), (0, 1.75, 0)], [0.56, 0.47, 0.33], STONE_, seg=12, n=8), lathe([(0.5, 0), (0.56, 0.06), (0.54, 0.3), (0.47, 0.36)], STONE_, (0.03, 1.05, 0), 14), e((0, 2.2, 0), (0.48, 0.55, 0.26))]
    for i in range(4):
        x, h = -0.36 + i * 0.24, (0.55, 0.7, 0.66, 0.5)[i]
        out.append(tube([(x, 2.5, 0.02), (x * 1.25, 2.62 + h * 0.55, 0.1), (x * 1.35, 2.68 + h, 0.32), (x * 1.3, 2.62 + h * 1.1, 0.6)], [0.14, 0.13, 0.12, 0.09], STONE_, seg=8, n=8))
        out += [e((x * 1.25, 2.62 + h * 0.55, 0.12), (0.155, 0.13, 0.15))]
    return out + [tube([(-0.35, 1.95, 0.08), (-0.72, 2.25, 0.22), (-0.8, 2.6, 0.5)], [0.17, 0.15, 0.1], STONE_, seg=8, n=7)], None


def carve(name, made, tris, amp, seed):
    pieces, cut = made
    if cut:
        pieces = [sculpt(pieces, STONE_, voxel=0.03, smooth=0, tris=90000, cut=cut)]
    add_(name, pieces, tris, voxel=0.03, amp=amp, soft=1, seed=seed)


carve('da_dau', giant_head(), 3400, 0.4, 9)
carve('da_nguc', giant_chest(), 2200, 0.55, 10)
carve('da_tay', giant_hand(), 1300, 0.35, 11)


# ---------- cổng Đèo Băng: hai cột tượng người than khóc tạc liền vách ----------

def mourner(whole):
    """Tượng người trùm áo cúi đầu, tay ôm mặt, đứng trên bệ; bản thứ hai mất nửa trên."""
    e = lambda p, r, rot=None: ball(p, r, STONE_, 14, 10, rot)
    out = [box((0, 0.3, 0), (2.3, 0.6, 2.1), STONE_, b=0.08), box((0, 0.72, 0), (1.95, 0.3, 1.8), STONE_, b=0.1)]
    fold = lambda a, y: 1 + 0.09 * math.sin(a * 9 + y * 0.6) * (1 - y / 6) + 0.05 * math.sin(a * 4 + 1)
    top = 4.0 if whole else 2.5
    prof = [(0.98, 0.8), (0.86, 1.4), (0.74, 2.2), (0.7, 3.0), (0.78, 3.6), (0.7, 4.0)]
    out.append(lathe([(r, y) for r, y in prof if y <= top + 0.6], STONE_, (0, 0, 0), 48, shape=fold, caps=(True, True), squash=0.8))
    if whole:
        out += [e((0, 4.05, 0.05), (0.8, 0.42, 0.55)), e((0, 4.6, 0.28), (0.44, 0.56, 0.5), (0.35, 0, 0)), e((0, 4.75, 0.08), (0.52, 0.62, 0.52), (0.3, 0, 0))]
        for s in (-1, 1):  # hai tay ôm mặt, ống áo rủ
            out += [tube([(s * 0.72, 4.0, 0.1), (s * 0.8, 3.35, 0.55), (s * 0.3, 4.0, 0.82), (s * 0.15, 4.45, 0.76)], [0.27, 0.25, 0.17, 0.12], STONE_, seg=9, n=12), tube([(s * 0.74, 3.4, 0.5), (s * 0.72, 2.7, 0.6), (s * 0.66, 2.2, 0.55)], [0.24, 0.2, 0.05], STONE_, seg=8, n=8)]
    else:
        out += [chunk((0.1, 3.0, 0), (1.1, 0.7, 0.9), 6), e((0.95, 1.05, 0.9), (0.42, 0.5, 0.46), (1.2, 0, 0.6)), chunk((-0.9, 0.95, 0.75), (0.6, 0.5, 0.5), 5)]
    return out


add_('da_khoc0', mourner(True), 2200, voxel=0.045, amp=0.3, soft=2, seed=12)
add_('da_khoc1', mourner(False), 1500, voxel=0.045, amp=0.35, soft=2, seed=13)
write()
