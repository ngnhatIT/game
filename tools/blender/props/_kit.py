"""Đồ nghề dựng đạo cụ: khối gỗ đá, vật liệu có gờ mòn, rêu, nứt, và nướng mọi đạo cụ vào một atlas.

Tọa độ đầu vào là tọa độ của game: Y lên, máy quay nhìn từ phía +X +Z xuống. Gốc của đạo cụ là tâm vật trên mặt đất.
Import file này là đọc tham số dòng lệnh và dựng cảnh trống.
"""
import json
import math
import os
import random
import sys
import bpy
import numpy as np
from mathutils import Matrix, Vector as V, noise
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
import lib
from pack import pack

args = sys.argv[sys.argv.index('--') + 1:]
OUT, SIZE = args[0], int(args[1])
ONLY = os.environ.get('ONLY')  # tên các đạo cụ cần xem thử, cách nhau dấu phẩy
lib.reset()
rng = random.Random(7)
PI = math.pi
ri = rng.uniform


def R(x=0, y=0, z=0):
    """Xoay theo thứ tự Euler XYZ của three.js, radian."""
    return Matrix.Rotation(x, 3, 'X') @ Matrix.Rotation(y, 3, 'Y') @ Matrix.Rotation(z, 3, 'Z')


# ---------- khối ----------

class Piece:
    """Một khối: `loc` là tọa độ riêng có trục X dọc thớ, để vân gỗ chạy đúng chiều dù khối xoay hướng nào."""

    def __init__(self, v, f, mat, loc=None):
        self.v, self.f, self.mat, self.seed = [V(p) for p in v], f, mat, rng.random()
        self.loc = [V(p) for p in (loc or v)]
        off = V((ri(-9, 9), ri(-9, 9), ri(-9, 9)))
        self.loc = [p + off for p in self.loc]

    def move(self, fn):
        self.v = [V(fn(p)) for p in self.v]
        return self


def at(pieces, pos=(0, 0, 0), yaw=0, scale=1, rot=None):
    m, o = rot or R(0, yaw, 0), V(pos)
    for p in pieces:
        p.move(lambda q: m @ (q * scale) + o)
    return pieces


def grain(p, s):
    """Đổi trục để trục dài nhất thành X."""
    k = max(range(3), key=lambda i: s[i])
    return (p[k], p[(k + 1) % 3], p[(k + 2) % 3])


def box(c, s, mat, rot=(0, 0, 0), j=0.0, b=0.0, skip=''):
    """Hộp; j lệch góc ngẫu nhiên, b vát cạnh thật, skip bỏ mặt khuất: chuỗi trong 'xXyYzZ' (chữ hoa là phía dương)."""
    c, m, h = V(c), rot if isinstance(rot, Matrix) else R(*rot), [x / 2 for x in s]
    sg = [(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    off = [V((ri(-j, j), ri(-j, j), ri(-j, j))) for _ in sg]
    b = min(b, min(h) * 0.9)
    vs, faces, ix = [], [], {}
    if not b:
        vs = [V([k * q for k, q in zip(g, h)]) + o for g, o in zip(sg, off)]
        quads = {'x': (0, 1, 3, 2), 'X': (4, 6, 7, 5), 'y': (0, 4, 5, 1), 'Y': (2, 3, 7, 6), 'z': (0, 2, 6, 4), 'Z': (1, 5, 7, 3)}
        faces = [f for k, f in quads.items() if k not in skip]
    else:
        for i, g in enumerate(sg):
            for a in range(3):
                ix[i, a] = len(vs)
                vs.append(V([g[k] * (h[k] if k == a else h[k] - b) for k in range(3)]) + off[i])
        for a, lo, up in ((0, 'x', 'X'), (1, 'y', 'Y'), (2, 'z', 'Z')):
            for side, name in ((-1, lo), (1, up)):
                if name in skip:
                    continue
                q, r = (a + 1) % 3, (a + 2) % 3
                ring = [next(i for i, g in enumerate(sg) if g[a] == side and g[q] == u and g[r] == w) for u, w in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                faces.append(tuple(ix[i, a] for i in ring))
        for a in range(3):
            q, r = (a + 1) % 3, (a + 2) % 3
            for u in (-1, 1):
                for w in (-1, 1):
                    e = [next(i for i, g in enumerate(sg) if g[a] == s_ and g[q] == u and g[r] == w) for s_ in (-1, 1)]
                    faces.append((ix[e[0], q], ix[e[1], q], ix[e[1], r], ix[e[0], r]))
        faces += [tuple(ix[i, a] for a in range(3)) for i in range(8)]
        mid = V((0, 0, 0))
        faces = [f if _normal(vs, f).dot(sum((vs[i] for i in f), V()) / len(f) - mid) > 0 else tuple(reversed(f)) for f in faces]
    return Piece([c + m @ p for p in vs], faces, mat, [grain(p, s) for p in vs])


def _normal(vs, f):
    return (vs[f[1]] - vs[f[0]]).cross(vs[f[2]] - vs[f[0]])


def lathe(prof, mat, c=(0, 0, 0), seg=12, rot=(0, 0, 0), shape=None, caps=(False, True), squash=1.0, turn=0.0):
    """Xoay tròn quanh trục Y: prof [(bán kính, cao)] từ dưới lên; shape(góc, cao) nhân bán kính."""
    c, m, vs, loc = V(c), rot if isinstance(rot, Matrix) else R(*rot), [], []
    top = sum(r for r, _ in prof) / len(prof)
    for r, y in prof:
        for i in range(seg):
            a = i / seg * 2 * PI + turn
            k = r * (shape(a, y) if shape else 1)
            vs.append(c + m @ V((math.cos(a) * k, y, math.sin(a) * k * squash)))
            loc.append((y, a * top, r))
    f = []
    for j in range(len(prof) - 1):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            f.append((a, a + seg, b + seg, b))
    n = (len(prof) - 1) * seg
    if caps[0]:
        f.append(tuple(range(seg)))
    if caps[1]:
        f.append(tuple(reversed(range(n, n + seg))))
    return Piece(vs, f, mat, loc)


def cyl(c, r, h, mat, seg=10, rot=(0, 0, 0), r2=None, caps=(True, True), **k):
    r2 = r if r2 is None else r2
    return lathe([(r, -h / 2), (r2, h / 2)], mat, c, seg, rot, caps=caps, **k)


def tube(pts, radii, mat, seg=7, n=8, flat=1.0, j=0.0):
    p = lib.tube([V(q) for q in pts], radii, 'x', {}, seg=seg, n=n, flat=flat)
    out = Piece(p.verts, p.faces, mat, [(i // seg / n * 2, i % seg * 0.05, 0) for i in range(len(p.verts))])
    return rough(out, j) if j else out


def ball(c, r, mat, seg=10, rings=7, rot=None, j=0.0):
    r = r if isinstance(r, tuple) else (r, r, r)
    # ellipsoid của lib có cực trên Z; đổi trục cho cực nằm trên Y của game.
    e = lib.ellipsoid((0, 0, 0), (r[0], r[2], r[1]), 'x', {}, seg=seg, rings=rings)
    m = rot if isinstance(rot, Matrix) else R(*(rot or (0, 0, 0)))
    out = Piece([V(c) + m @ V((v.x, v.z, -v.y)) for v in e.verts], [tuple(reversed(f)) for f in e.faces], mat)  # lib.ellipsoid quay mặt vào trong; lật từ gốc vì cầu cắt dở thì lib.outward không nhận ra
    return rough(out, j) if j else out


def rough(p, amp, freq=3.0):
    """Méo mặt theo nhiễu để khối bớt đều."""
    off = V((ri(-50, 50), ri(-50, 50), ri(-50, 50)))
    p.v = [v + noise.noise_vector(v * freq + off) * amp for v in p.v]
    return p


def rock(c, r, mat, rot=None, flat=0.75):
    """Hòn đá chẻ: khối cầu ít mặt méo mạnh, đẽo phẳng vài phía."""
    r = r if isinstance(r, tuple) else (r, r * flat, r * ri(0.75, 1.1))
    p = ball((0, 0, 0), 1.0, mat, seg=7, rings=5)
    cuts = [(V((ri(-1, 1), ri(-1, 1), ri(-1, 1))).normalized(), ri(0.55, 0.8)) for _ in range(6)]
    for v in p.v:
        for n, d in cuts:
            over = v.dot(n) - d
            if over > 0:
                v -= n * over
    m = rot or R(ri(-0.3, 0.3), ri(0, 6), ri(-0.3, 0.3))
    return p.move(lambda v: V(c) + m @ V((v.x * r[0], v.y * r[1], v.z * r[2])))


def prism(c, s, mat, rot=(0, 0, 0)):
    """Đầu hồi: đáy ở c, rộng s.x, cao s.y, dày s.z."""
    c, m = V(c), R(*rot)
    vs = [V((x * s[0] / 2, y * s[1], z * s[2] / 2)) for z in (-1, 1) for x, y in ((-1, 0), (1, 0), (0, 1))]
    return Piece([c + m @ v for v in vs], [(0, 2, 1), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)], mat, vs)


def sheet(nu, nv, fn, mat, thick=0.0, loc=None):
    """Tấm cong; fn(u, v) -> điểm. thick > 0 thì có mặt sau để đổ bóng và không bị thủng khi nhìn ngược."""
    vs = [V(fn(i / nu, j / nv)) for j in range(nv + 1) for i in range(nu + 1)]
    f = [(j * (nu + 1) + i, (j + 1) * (nu + 1) + i, (j + 1) * (nu + 1) + i + 1, j * (nu + 1) + i + 1) for j in range(nv) for i in range(nu)]
    lc = [((loc or (lambda u, v: (u, v, 0)))(i / nu, j / nv)) for j in range(nv + 1) for i in range(nu + 1)]
    if thick:
        n = len(vs)
        nor = [V() for _ in vs]
        for q in f:
            k = _normal(vs, q)
            for i in q:
                nor[i] += k
        vs += [v - k.normalized() * thick for v, k in zip(vs, nor)]
        lc += lc
        rim = [i for i in range(nu)] + [(j * (nu + 1) + nu) for j in range(nv)] + [nv * (nu + 1) + i for i in range(nu, 0, -1)] + [j * (nu + 1) for j in range(nv, 0, -1)]
        f = f + [tuple(i + n for i in reversed(q)) for q in f] + [(a, b, b + n, a + n) for a, b in zip(rim, rim[1:] + rim[:1])]
    return Piece(vs, f, mat, lc)


def sculpt(pieces, mat, voxel=0.03, smooth=4, tris=600, cut=None):
    """Hợp nhất nhiều khối thành một bề mặt liền như tạc từ một tảng rồi giảm lưới."""
    conv = lambda ps: [lib.Part(p.v, p.f, None, {}) for p in ps]
    out = lib.blob(conv(pieces), mat, {}, voxel=voxel, smooth=smooth, tris=tris, cut=conv(cut) if cut else None)
    return Piece(out.verts, out.faces, mat)


# ---------- vật liệu ----------

class Nodes:
    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.nt = self.m.node_tree
        self.bsdf = next(n for n in self.nt.nodes if n.type == 'BSDF_PRINCIPLED')
        tc = self.nt.nodes.new('ShaderNodeTexCoord')
        self.co = tc.outputs['Object']
        self.nor = self.nt.nodes.new('ShaderNodeNewGeometry').outputs['True Normal']

    def put(self, sock, val):
        if hasattr(val, 'node'):
            self.nt.links.new(val, sock)
        elif isinstance(val, (int, float)) and sock.type in ('RGBA', 'VECTOR'):
            sock.default_value = (val,) * 3 + ((1,) if sock.type == 'RGBA' else ())
        else:
            sock.default_value = (*val, 1) if sock.type == 'RGBA' and len(val) == 3 else val

    def new(self, kind, **ins):
        n = self.nt.nodes.new('ShaderNode' + kind)
        for k, v in ins.items():
            self.put(n.inputs[k.replace('_', ' ')], v)
        return n

    def attr(self, name, out='Fac'):
        n = self.nt.nodes.new('ShaderNodeAttribute')
        n.attribute_name = name
        return n.outputs[out]

    def math(self, op, a, b=0.0):
        n = self.nt.nodes.new('ShaderNodeMath')
        n.operation = op
        self.put(n.inputs[0], a)
        self.put(n.inputs[1], b)
        return n.outputs[0]

    def mul(self, a, b):
        return self.math('MULTIPLY', a, b)

    def add(self, a, b):
        return self.math('ADD', a, b)

    def ramp(self, src, a, b, lo=0.0, hi=1.0):
        r = self.nt.nodes.new('ShaderNodeMapRange')
        for k, v in zip(('From Min', 'From Max', 'To Min', 'To Max'), (a, b, lo, hi)):
            r.inputs[k].default_value = v
        self.nt.links.new(src, r.inputs['Value'])
        return r.outputs['Result']

    def mix(self, fac, a, b, mode='MIX'):
        x = self.nt.nodes.new('ShaderNodeMixRGB')
        x.blend_type = mode
        for sock, val in zip(x.inputs, (fac, a, b)):
            self.put(sock, val)
        return x.outputs[0]

    def noise(self, scale, detail=5, stretch=(1, 1, 1), co=None):
        mp = self.nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = stretch
        self.nt.links.new(co or self.co, mp.inputs['Vector'])
        n = self.new('TexNoise', Vector=mp.outputs[0], Scale=scale, Detail=detail)
        return n.outputs[0]

    def xyz(self, vec):
        n = self.nt.nodes.new('ShaderNodeSeparateXYZ')
        self.nt.links.new(vec, n.inputs[0])
        return n.outputs

    def ao(self, dist):
        n = self.nt.nodes.new('ShaderNodeAmbientOcclusion')
        n.inputs['Distance'].default_value = dist
        n.samples = 8
        return n.outputs['AO']


MOSS, SOIL = (0.085, 0.115, 0.03), (0.075, 0.052, 0.036)


def material(name, a, b, kind='stone', rough=0.85, metal=0.0, edge=(0.6, 0.56, 0.5), wear=0.5, moss=0.0, crack=0.0, bump=0.012, vary=0.5, glow=None, grime=0.6, radius=0.025, brick=(0.55, 0.26), scale=1.0):
    """PBR thủ tục. kind chọn vân; mòn ở gờ (nút Bevel), rêu ở mặt ngửa và chân, nứt, bẩn ở khe theo AO hai tầm."""
    n = Nodes(name)
    loc, seed = n.attr('loc', 'Vector'), n.attr('seed')
    nx, ny, nz = n.xyz(n.nor)
    px, py, pz = n.xyz(n.co)
    big, mid = n.noise(0.9, 4), n.noise(4.5 * scale, 6)
    c = n.mix(n.ramp(mid, 0.35, 0.65), a, b)
    h = 0.5
    if kind in ('stone', 'brick', 'plaster', 'slate'):
        chip = n.new('TexVoronoi', Vector=n.co, Scale=6.0 * scale).outputs[0]
        h = n.add(n.mul(n.noise(7 * scale, 9), 0.75), n.mul(chip, 0.35))
        c = n.mix(n.ramp(n.noise(32 * scale, 4), 0.35, 0.7), c, n.mix(1.0, c, 0.62, 'MULTIPLY'))
    if kind == 'wood' or kind == 'log':
        g = n.noise(1.0, 7, (1.6, 26, 26), loc)
        streak = n.noise(1.0, 3, (0.5, 9, 9), loc)
        c = n.mix(n.ramp(g, 0.32, 0.66), b, a)
        c = n.mix(n.mul(n.ramp(streak, 0.52, 0.7), 0.55), c, n.mix(1.0, c, 0.35, 'MULTIPLY'))
        h = n.add(n.mul(g, 0.9), n.mul(streak, 0.5))
    elif kind == 'metal':
        h = n.add(n.mul(n.new('TexVoronoi', Vector=n.co, Scale=26.0 * scale).outputs[0], 0.5), n.mul(n.noise(14, 6), 0.4))
        rust = n.ramp(n.noise(6 * scale, 8), 0.52, 0.66)
        c = n.mix(n.mul(rust, 0.7), c, (0.19, 0.075, 0.03))
    elif kind == 'cloth':
        w = n.new('TexWave', Vector=loc, Scale=34.0 * scale, Distortion=2.0).outputs[0]
        h = n.add(n.mul(w, 0.35), n.mul(n.noise(5, 6), 0.7))
        c = n.mix(n.ramp(n.noise(2.4, 6), 0.45, 0.72), c, n.mix(1.0, c, (0.5, 0.42, 0.36), 'MULTIPLY'))
    elif kind == 'straw':
        g = n.noise(1.0, 5, (3, 46, 46), loc)
        c = n.mix(n.ramp(g, 0.35, 0.62), b, a)
        h = g
    elif kind == 'bone':
        h = n.add(n.mul(n.noise(11 * scale, 8), 0.7), 0.0)
        c = n.mix(n.ramp(n.noise(9 * scale, 6), 0.5, 0.72), c, n.mix(1.0, c, (0.42, 0.3, 0.19), 'MULTIPLY'))
    c = n.mix(1.0, c, n.ramp(seed, 0, 1, 1 - vary / 2, 1 + vary / 2), 'MULTIPLY')

    def bricks(w, row, warp=0.05):
        u = n.mix(n.ramp(n.math('ABSOLUTE', nx), 0.68, 0.72), px, py)
        cmb = n.new('CombineXYZ', X=n.add(u, n.mul(n.add(n.noise(2.2), -0.5), warp * 2)), Y=n.add(pz, n.mul(n.add(n.noise(2.9), -0.5), warp * 2)))
        t = n.new('TexBrick', Vector=cmb.outputs[0], Color1=(0, 0, 0), Color2=(1, 1, 1), Mortar=(0.5, 0.5, 0.5), Scale=1.0, Mortar_Size=0.018, Mortar_Smooth=0.45, Bias=0.0, Brick_Width=w, Row_Height=row)
        return t.outputs[0], t.outputs[1]
    if kind == 'brick':
        tone, gap = bricks(*brick)
        side = n.ramp(n.math('ABSOLUTE', nz), 0.6, 0.7, 1, 0)
        gap = n.mul(gap, side)
        c = n.mix(side, c, n.mix(1.0, c, n.ramp(tone, 0, 1, 0.68, 1.28), 'MULTIPLY'))
        c = n.mix(gap, c, n.mix(1.0, c, 0.4, 'MULTIPLY'))
        h = n.add(n.mul(h, 0.45), n.mul(gap, -1.6))
    elif kind == 'plaster':
        tone, gap = bricks(0.46, 0.2)
        # Vữa bong lộ gạch, nhiều hơn ở chân tường và quanh khung gỗ.
        hole = n.ramp(n.add(n.add(n.noise(1.25, 7), n.ramp(pz, 1.0, 1.7, 0.09, 0)), n.ramp(n.ao(0.5), 0.5, 1, 0.05, 0)), 0.605, 0.625)
        clay = n.mix(1.0, (0.27, 0.12, 0.07), n.ramp(tone, 0, 1, 0.55, 1.3), 'MULTIPLY')
        c = n.mix(hole, c, n.mix(gap, clay, (0.16, 0.13, 0.1)))
        h = n.add(n.mul(h, 0.4), n.add(n.mul(hole, -1.7), n.mul(n.mul(gap, hole), -0.8)))
        drip = n.noise(1.0, 5, (5, 5, 0.35))
        c = n.mix(n.mul(n.ramp(drip, 0.5, 0.72), 0.5), c, n.mix(1.0, c, (0.5, 0.42, 0.34), 'MULTIPLY'))

    if crack:
        warp = n.mix(0.16, n.co, n.new('TexNoise', Vector=n.co, Scale=3.0, Detail=6.0).outputs['Color'])
        v = n.nt.nodes.new('ShaderNodeTexVoronoi')
        v.feature = 'DISTANCE_TO_EDGE'
        n.put(v.inputs['Vector'], warp)
        v.inputs['Scale'].default_value = 1.9 * scale
        line = n.mul(n.ramp(v.outputs['Distance'], 0.0, 0.022, 1, 0), n.ramp(big, 0.5 - crack * 0.2, 0.62 - crack * 0.2))
        c = n.mix(n.mul(line, 0.85), c, (0.02, 0.016, 0.014))
        h = n.add(h, n.mul(line, -1.5))

    near, far = n.ao(0.14), n.ao(0.9)
    bev = n.new('Bevel', Radius=radius)
    bev.samples = 6
    gap = n.nt.nodes.new('ShaderNodeVectorMath')
    gap.operation = 'DOT_PRODUCT'
    n.put(gap.inputs[0], bev.outputs[0])
    n.put(gap.inputs[1], n.nor)
    lip = n.mul(n.ramp(gap.outputs['Value'], 0.985, 0.86), n.mul(n.ramp(near, 0.72, 0.95), n.ramp(n.noise(9, 6), 0.3, 0.55)))
    c = n.mix(n.mul(lip, wear), c, edge)
    r = n.ramp(mid, 0.3, 0.7, rough * 0.82, min(1, rough * 1.1))
    if kind in ('wood', 'stone', 'brick', 'slate') and grime:
        c = n.mix(n.mul(n.ramp(n.noise(1.0, 5, (6, 6, 0.4)), 0.5, 0.7), 0.45 * grime), c, n.mix(1.0, c, 0.45, 'MULTIPLY'))
    if moss:
        damp = n.add(n.mul(n.ramp(nz, 0.2, 0.9), 0.17), n.add(n.ramp(pz, 0.0, 0.8, 0.12, 0), n.ramp(near, 0.4, 0.95, 0.1, 0)))
        m = n.ramp(n.add(n.add(n.mul(big, 0.55), n.mul(n.noise(11, 8), 0.45)), damp), 0.74 - moss * 0.22, 0.8 - moss * 0.22)
        c = n.mix(n.mul(m, 0.88), c, n.mix(n.ramp(n.noise(40, 3), 0.35, 0.65), MOSS, tuple(x * 2.1 for x in MOSS)))
        h = n.add(h, n.mul(m, n.mul(n.noise(45, 4), 1.1)))
        r = n.mix(m, r, 0.98)
    if grime:
        c = n.mix(n.mul(n.ramp(pz, 0.0, 0.5, 0.75, 0), grime), c, SOIL)
        c = n.mix(1.0, c, n.mix(n.ramp(far, 0.1, 0.95), (0.26, 0.22, 0.25), (1, 1, 1)), 'MULTIPLY')
        c = n.mix(1.0, c, n.mix(n.ramp(near, 0.1, 0.9), (0.24, 0.2, 0.2), (1, 1, 1)), 'MULTIPLY')
    light = (0, 0, 0, 1)
    if kind == 'glass':
        # Kính ghép: ô màu viền chì.
        v = n.nt.nodes.new('ShaderNodeTexVoronoi')
        v.feature = 'DISTANCE_TO_EDGE'
        w = n.nt.nodes.new('ShaderNodeTexVoronoi')
        for q in (v, w):
            q.inputs['Scale'].default_value = 4.2 * scale
            n.put(q.inputs['Vector'], n.co)
        lead = n.ramp(v.outputs['Distance'], 0.035, 0.06)
        tone = n.xyz(w.outputs['Color'])
        pane = n.mix(n.ramp(tone[0], 0.45, 0.55), a, b)
        pane = n.mix(1.0, pane, n.ramp(tone[1], 0, 1, 0.45, 1.25), 'MULTIPLY')
        light = n.mix(lead, (0, 0, 0), pane)
        c = n.mix(lead, (0.02, 0.02, 0.025), n.mix(1.0, pane, 0.25, 'MULTIPLY'))
        h = lead
    elif glow == 'coal':
        hot = n.ramp(n.add(n.mul(n.noise(9 * scale, 6), 0.7), n.mul(n.noise(28, 3), 0.3)), 0.44, 0.62)
        light = n.mix(hot, (0.01, 0.0, 0.0), n.mix(n.ramp(n.noise(14, 5), 0.4, 0.62), (0.75, 0.07, 0.004), (1.0, 0.36, 0.05)))
        c = (0.03, 0.022, 0.02)
    elif glow:
        light = n.mix(1.0, (*glow, 1), n.ramp(mid, 0.2, 0.8, 0.75, 1.0), 'MULTIPLY')
    b_ = n.new('Bump', Strength=1.0, Distance=bump, Height=h, Normal=bev.outputs[0])
    n.put(n.bsdf.inputs['Normal'], b_.outputs[0])
    flat = lambda x: x if hasattr(x, 'node') else (*x, 1) if len(x) == 3 else x
    lib.PASSES[n.m.name] = {'color': flat(c), 'rough': r, 'metal': (metal,) * 3 + (1,), 'glow': light}
    return n.m


STONE = material('stone', (0.27, 0.25, 0.235), (0.17, 0.16, 0.16), edge=(0.5, 0.47, 0.42), wear=0.6, moss=0.45, crack=0.6, bump=0.03)
CLEAN = material('clean', (0.31, 0.285, 0.26), (0.2, 0.185, 0.18), edge=(0.55, 0.51, 0.45), wear=0.65, moss=0.1, crack=0.5, bump=0.022)
DARK = material('dark', (0.13, 0.125, 0.135), (0.08, 0.078, 0.088), edge=(0.34, 0.32, 0.31), wear=0.6, moss=0.3, crack=0.5, bump=0.03)
OAK = material('oak', (0.15, 0.085, 0.045), (0.055, 0.032, 0.02), 'wood', 0.78, edge=(0.36, 0.24, 0.14), wear=0.55, bump=0.016)
PLANK = material('plank', (0.27, 0.165, 0.085), (0.11, 0.062, 0.034), 'wood', 0.8, edge=(0.48, 0.34, 0.2), wear=0.55, bump=0.014, vary=0.7)
IRON = material('iron', (0.075, 0.073, 0.08), (0.045, 0.043, 0.05), 'metal', 0.5, 0.55, edge=(0.34, 0.33, 0.33), wear=0.75, bump=0.007, radius=0.012, grime=0.3)
STEEL = material('steel', (0.3, 0.31, 0.34), (0.19, 0.19, 0.21), 'metal', 0.34, 0.7, edge=(0.62, 0.62, 0.64), wear=0.7, bump=0.004, radius=0.01, grime=0.3, scale=1.6)
GOLD = material('gold', (0.44, 0.27, 0.085), (0.25, 0.14, 0.04), 'metal', 0.4, 0.6, edge=(0.85, 0.62, 0.28), wear=0.7, bump=0.005, radius=0.012, grime=0.4)
BONE = material('bone', (0.52, 0.43, 0.3), (0.36, 0.27, 0.17), 'bone', 0.65, edge=(0.72, 0.64, 0.48), wear=0.5, bump=0.008, radius=0.01, vary=0.35, grime=0.35)
VOID = material('void', (0.006, 0.005, 0.007), (0.006, 0.005, 0.007), 'flat', 1.0, wear=0, grime=0, vary=0, bump=0.001)
COAL = material('coal', (0.03, 0.02, 0.02), (0.02, 0.02, 0.02), 'flat', 0.95, wear=0, bump=0.03, glow='coal', grime=0)
ROPE = material('rope', (0.34, 0.25, 0.14), (0.2, 0.14, 0.075), 'straw', 0.95, wear=0.2, bump=0.012, grime=0.3)


def skull_piece(c, s=0.2, yaw=0.0, mat=BONE, tris=260, pitch=0.0):
    """Sọ người khoét hốc mắt mũi; s là nửa bề cao."""
    e = lambda p, r: ball(V(p) * s, tuple(x * s for x in r), mat, seg=12, rings=8)
    core = [e((0, 0.2, -0.12), (0.62, 0.62, 0.78)), e((0, -0.12, 0.32), (0.46, 0.42, 0.36)), e((0, 0.2, 0.5), (0.5, 0.13, 0.2)), e((0.36, -0.1, 0.34), (0.17, 0.13, 0.24)), e((-0.36, -0.1, 0.34), (0.17, 0.13, 0.24)), e((0, -0.44, 0.42), (0.28, 0.2, 0.24)), e((0, -0.66, 0.36), (0.26, 0.13, 0.22))]
    cut = [e((k * 0.215, 0.03, 0.75), (0.17, 0.15, 0.42)) for k in (1, -1)] + [e((0, -0.24, 0.85), (0.085, 0.13, 0.3))]
    head = sculpt(core, mat, voxel=0.07 * s, smooth=3, tris=tris, cut=cut)
    dark = [ball(V((k * 0.215, 0.03, 0.42)) * s, 0.13 * s, VOID, seg=6, rings=4) for k in (1, -1)]
    return at([head] + dark, c, rot=R(0, yaw, 0) @ R(pitch, 0, 0))


# ---------- nướng ----------

PROPS = []
CAM = V((0.497, 0.711, 0.497))


def add(name, pieces, texel=1.0, yaw=None, tris=None):
    """texel: độ nét so với nhà cửa; yaw: góc đặt cố định trong game (mặt khuất máy quay không tốn atlas), None là xoay tùy ý."""
    if ONLY and name not in ONLY.split(','):
        return
    vs, fs, mats, mi, loc, seed = [], [], [], [], [], []
    look = R(0, -yaw, 0) @ CAM if yaw is not None else None
    for p in pieces:
        if not getattr(p, 'open', False):  # tấm hở đã tự chọn mặt thì đừng đoán lại
            p.f = lib.outward(p.v, [tuple(f) for f in p.f])
        if look:
            # Mảnh nhỏ gắn trên vật lớn: bỏ hẳn mặt quay lưng máy quay. Khối lớn giữ lại để đổ bóng.
            size = max(max(v[i] for v in p.v) - min(v[i] for v in p.v) for i in range(3))
            p.f = [f for f in p.f if size > 2.4 or _normal(p.v, f).normalized().dot(look) > -0.3]
            used = sorted({i for f in p.f for i in f})
            at_ = {i: k for k, i in enumerate(used)}
            p.v, p.loc, p.f = [p.v[i] for i in used], [p.loc[i] for i in used], [tuple(at_[i] for i in f) for f in p.f]
        k = len(vs)
        vs += [(v.x, -v.z, v.y) for v in p.v]
        loc += [tuple(v) for v in p.loc]
        seed += [p.seed] * len(p.v)
        if p.mat not in mats:
            mats.append(p.mat)
        fs += [tuple(i + k for i in f) for f in p.f]
        mi += [mats.index(p.mat)] * len(p.f)
    me = bpy.data.meshes.new(name)
    me.from_pydata(vs, [], fs)
    for m in mats:
        me.materials.append(m)
    me.polygons.foreach_set('material_index', mi)
    me.attributes.new('loc', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', [x for v in loc for x in v])
    me.attributes.new('seed', 'FLOAT', 'POINT').data.foreach_set('value', seed)
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    lib.sharpen(o, 38)
    PROPS.append((o, texel, V((look.x, -look.z, look.y)) if look else None))


def unwrap():
    objs = [o for o, _, _ in PROPS]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
        o.data.uv_layers.new(name='UVMap')
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(64), island_margin=0.0)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    for o, texel, cam in PROPS:
        me = o.data
        uv = np.empty(len(me.loops) * 2, np.float64)
        me.uv_layers[0].data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 2)
        flat = real = 0.0
        for p in me.polygons:
            q = uv[list(p.loop_indices)]
            x, y = q[:, 0], q[:, 1]
            flat += abs(np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1))) / 2
            real += p.area
        uv *= texel * 0.02 * math.sqrt(real / max(flat, 1e-12))
        for p in me.polygons:
            n = p.normal
            under = n.z < -0.9 and p.center.z < 0.12
            if under or (cam and n.dot(cam) < -0.32) or p.material_index >= 0 and me.materials[p.material_index] is VOID:
                i = list(p.loop_indices)
                mid = uv[i].mean(axis=0)
                uv[i] = mid + (uv[i] - mid) * 0.03
        me.uv_layers[0].data.foreach_set('uv', uv.ravel())
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=1.6 / SIZE)
    bpy.ops.object.mode_set(mode='OBJECT')


def bake():
    """Như lib.bake nhưng xếp đạo cụ cách nhau rồi nướng một lượt, để bóng khe không dính sang nhau."""
    s = bpy.context.scene
    s.cycles.samples, s.render.bake.margin = 14, 5
    objs = [o for o, _, _ in PROPS]
    x = 0
    for o in objs:
        w = max(o.dimensions.x, o.dimensions.y) + 3
        o.location.x = x + w / 2
        x += w
    unwrap()
    uv_area = 0
    for o in objs:
        uv = np.empty(len(o.data.loops) * 2)
        o.data.uv_layers[0].data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 2)
        for p in o.data.polygons:
            q = uv[list(p.loop_indices)]
            uv_area += abs(np.dot(q[:, 0], np.roll(q[:, 1], 1)) - np.dot(q[:, 1], np.roll(q[:, 0], 1))) / 2
    print('ATLAS phủ', round(uv_area * 100), '%')
    images, mats = {}, {m.name: m for o in objs for m in o.data.materials}
    for kind in ('color', 'rough', 'metal', 'glow', 'normal'):
        img = images[kind] = bpy.data.images.new(kind, SIZE, SIZE, float_buffer=False)
        img.colorspace_settings.name = 'sRGB' if kind in ('color', 'glow') else 'Non-Color'
        img.generated_color = {'normal': (0.5, 0.5, 1, 1), 'color': (0.12, 0.09, 0.07, 1), 'rough': (0.85, 0.85, 0.85, 1)}.get(kind, (0, 0, 0, 1))
        for m in mats.values():
            nt = m.node_tree
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = img
            nt.nodes.active = t
            if kind == 'normal':
                bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
                nt.links.new(bsdf.outputs[0], next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL').inputs['Surface'])
                continue
            em = nt.nodes.new('ShaderNodeEmission')
            src = lib.PASSES[m.name][kind]
            if hasattr(src, 'node'):
                nt.links.new(src, em.inputs['Color'])
            else:
                em.inputs['Color'].default_value = src
            nt.links.new(em.outputs[0], next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL').inputs['Surface'])
        bpy.ops.object.bake(type='NORMAL' if kind == 'normal' else 'EMIT', use_clear=False)
        print('NƯỚNG', kind, flush=True)
    for o in objs:
        o.location.x = 0
        for a in ('loc', 'seed'):
            o.data.attributes.remove(o.data.attributes[a])
    return objs, images


def shrink(path):
    """Tọa độ 16 bit, pháp tuyến 8 bit (KHR_mesh_quantization): lưới nhẹ đi một nửa."""
    raw = open(path, 'rb').read()
    n = int.from_bytes(raw[12:16], 'little')
    g, data = json.loads(raw[20:20 + n]), raw[28 + n:]
    views = [data[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in g['bufferViews']]
    for node in g['nodes']:
        at_ = g['meshes'][node['mesh']]['primitives'][0]['attributes']
        for name, dtype, code, top in (('POSITION', np.int16, 5122, 32767), ('NORMAL', np.int8, 5120, 127)):
            a = g['accessors'][at_[name]]
            x = np.frombuffer(views[a['bufferView']], np.float32).reshape(-1, 3)
            k = float(np.abs(x).max()) if name == 'POSITION' else 1.0
            q = np.zeros((len(x), 4), dtype)
            q[:, :3] = np.rint(x / k * top)
            views[a['bufferView']] = q.tobytes()
            g['bufferViews'][a['bufferView']]['byteStride'] = q.itemsize * 4
            a.update(componentType=code, normalized=True)
            if name == 'POSITION':
                a.update(min=q[:, :3].min(0).tolist(), max=q[:, :3].max(0).tolist())
                node['scale'] = [k] * 3
    for key in ('extensionsUsed', 'extensionsRequired'):
        g[key] = g.get(key, []) + ['KHR_mesh_quantization']
    out = b''
    for v, b in zip(g['bufferViews'], views):
        v['byteOffset'], v['byteLength'] = len(out), len(b)
        out += b + bytes(-len(b) % 4)
    g['buffers'][0]['byteLength'] = len(out)
    head = json.dumps(g, separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4)
    with open(path, 'wb') as f:
        f.write(b'glTF' + (2).to_bytes(4, 'little') + (28 + len(head) + len(out)).to_bytes(4, 'little'))
        f.write(len(head).to_bytes(4, 'little') + b'JSON' + head + len(out).to_bytes(4, 'little') + b'BIN\0' + out)


def finish(quality=82):
    counts = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o, _, _ in PROPS}
    print('TRIS', sum(counts.values()), counts)
    objs, images = bake()
    lib.pack_atlas(objs, images)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_image_format='WEBP', export_image_quality=quality,
                              export_tangents=False, export_extras=False, export_cameras=False, export_lights=False, export_attributes=False)
    pack(OUT)
    shrink(OUT)
    print('XONG', OUT, os.path.getsize(OUT) // 1024, 'KB')
