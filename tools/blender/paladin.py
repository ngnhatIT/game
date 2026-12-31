"""Thánh Kỵ, bốn hình: 0 giáp tấm bạc, kiếm thẳng, khiên diều; 1 tu sĩ thập tự mũ trụ, khăn choàng, chùy cánh, khiên tròn; 2 giáp gô tích đen, sừng, cổ lông thú, kiếm bản rộng, khiên tháp; 3 (Huyền Thoại) men trắng viền vàng, vai cánh, vòng hào quang, búa và khiên cánh.
Hình 1 và 2 là khung chung, mỗi khung bốn bộ; mũ, đồ đeo lưng, đầu vũ khí và khiên của từng bộ là mảnh rời trong KITS."""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(__file__))
from mathutils import Matrix
from kit import *
import json
import numpy as np
from pack import pack_normals
from paladin_clips import SHIELD, make_clips
from paladin_cloth import *
from paladin_cloth import flush



def steel(name, lit, deep, rough=0.3, dents=30, edge=(0.6, 0.62, 0.66), dirt=(0.05, 0.04, 0.032), scratch=1.0, metal=1.0, sky=1.0):
    """Kim loại có đời: vệt trời và đường chân trời in sẵn theo hướng mặt, xước hai chiều, mòn sáng ở gờ, cáu bẩn (không còn là kim loại) ở khe.
    Màu gốc để thấp vì game nhân 1,7 rồi cộng thêm viền trăng; để cao là cháy trắng như sứ."""
    m = material(name, lit, deep, rough, metal, bump='hammer', scale=dents, strength=0.16)
    nt = m.node_tree
    N, L = nt.nodes, nt.links

    def node(kind, **ins):
        n = N.new(kind)
        for k, v in ins.items():
            sock = n.inputs[int(k[1:])] if k[0] == 'i' and k[1:].isdigit() else n.inputs[k]
            if hasattr(v, 'node'):
                L.new(v, sock)
            else:
                sock.default_value = v
        return n

    def ramp(src, a, b, c=0.0, d=1.0):
        r = node('ShaderNodeMapRange', Value=src)
        for k, v in (('From Min', a), ('From Max', b), ('To Min', c), ('To Max', d)):
            r.inputs[k].default_value = v
        return r.outputs['Result']

    def calc(op, a, b):
        n = node('ShaderNodeMath', i0=a, i1=b)
        n.operation, n.use_clamp = op, True
        return n.outputs[0]

    def mix(f, a, b, mode='MIX'):
        n = N.new('ShaderNodeMixRGB')
        n.blend_type = mode
        for i, v in enumerate((f, a, b)):
            L.new(v, n.inputs[i]) if hasattr(v, 'node') else setattr(n.inputs[i], 'default_value', v)
        return n.outputs[0]
    tc = N.new('ShaderNodeTexCoord').outputs['Object']

    def noise(scale, stretch=(1, 1, 1), turn=(0, 0, 0), detail=4):
        mp = node('ShaderNodeMapping', Vector=tc, Scale=stretch, Rotation=turn)
        n = node('ShaderNodeTexNoise', Vector=mp.outputs['Vector'], Scale=scale, Detail=detail)
        return n.outputs[0]
    geo = N.new('ShaderNodeNewGeometry')
    up = node('ShaderNodeSeparateXYZ', Vector=geo.outputs['Normal']).outputs['Z']
    wave = calc('ADD', ramp(up, -1, 1), ramp(noise(5), 0.3, 0.7, 0, 0.12))
    band = N.new('ShaderNodeValToRGB')
    cr = band.color_ramp
    stops = [(0.0, 0.42), (0.36, 0.5), (0.5, 0.36), (0.6, 1.0), (0.74, 1.3), (0.88, 0.82), (1.0, 1.12)]
    while len(cr.elements) < len(stops):
        cr.elements.new(0.5)
    for e, (at, k) in zip(cr.elements, stops):
        k = 1 + (k - 1) * sky
        e.position, e.color = at, (k * 0.72, k * 0.74, k * 0.78, 1)
    L.new(wave, band.inputs[0])
    c = mix(ramp(noise(4.5), 0.35, 0.65), (*lit, 1), (*deep, 1))
    c = mix(1.0, c, band.outputs[0], 'MULTIPLY')
    marks = calc('MAXIMUM', ramp(noise(7, (9, 9, 0.6), (0.5, 0.3, 0)), 0.64, 0.69), ramp(noise(6, (0.7, 10, 10), (0.2, -0.5, 0.7)), 0.65, 0.7))
    marks = calc('MULTIPLY', marks, ramp(noise(3), 0.4, 0.6, 0.15, scratch))
    c = mix(calc('MULTIPLY', marks, 0.55), c, (*edge, 1))
    c = mix(calc('MULTIPLY', ramp(geo.outputs['Pointiness'], 0.52, 0.6), 0.85), c, (*edge, 1))
    ao = N.new('ShaderNodeAmbientOcclusion')
    ao.inputs['Distance'].default_value = 0.09
    ao.samples = 8
    grime = calc('ADD', ramp(ao.outputs['AO'], 0.82, 0.3), ramp(noise(11, detail=8), 0.56, 0.74, 0, 0.4))
    c = mix(calc('MULTIPLY', grime, 0.9), c, (*dirt, 1))
    r = calc('ADD', ramp(noise(8, detail=6), 0.3, 0.7, rough * 0.7, rough * 1.5), calc('MULTIPLY', marks, 0.14))
    r = mix(grime, node('ShaderNodeCombineXYZ', X=r, Y=r, Z=r).outputs[0], (0.85, 0.85, 0.85, 1))
    lib.PASSES[m.name] = {'color': c, 'rough': r, 'metal': calc('MULTIPLY', ramp(grime, 0, 1, 1, 0.1), metal), 'glow': (0, 0, 0, 1)}
    return m


def soiled(m, lo=0.12, hi=0.62, dirt=(0.05, 0.038, 0.026)):
    """Vải lấm: bùn bám từ gấu lên, loang lổ, và sống nếp bạc màu hơn lòng nếp."""
    N, L = m.node_tree.nodes, m.node_tree.links
    tc = N.new('ShaderNodeTexCoord').outputs['Object']
    z = N.new('ShaderNodeSeparateXYZ')
    n = N.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = 9, 8
    L.new(tc, z.inputs[0]), L.new(tc, n.inputs['Vector'])
    add = N.new('ShaderNodeMath')
    add.operation = 'MULTIPLY_ADD'
    add.inputs[1].default_value = 0.55
    L.new(n.outputs[0], add.inputs[0]), L.new(z.outputs['Z'], add.inputs[2])
    r = N.new('ShaderNodeMapRange')
    for k, v in (('From Min', hi + 0.27), ('From Max', lo + 0.2), ('To Min', 0), ('To Max', 0.72)):
        r.inputs[k].default_value = v
    L.new(add.outputs[0], r.inputs['Value'])
    x = N.new('ShaderNodeMixRGB')
    L.new(r.outputs['Result'], x.inputs[0]), L.new(lib.PASSES[m.name]['color'], x.inputs[1])
    x.inputs[2].default_value = (*dirt, 1)
    lib.PASSES[m.name]['color'] = x.outputs[0]
    return m


SILVER = steel('silver', (0.25, 0.262, 0.29), (0.15, 0.16, 0.185), 0.3)
GILT = steel('gilt', (0.5, 0.285, 0.075), (0.3, 0.155, 0.04), 0.32, dents=44, edge=(0.85, 0.6, 0.27), dirt=(0.05, 0.028, 0.014))
IVORY = soiled(material('ivory', (0.4, 0.34, 0.25), (0.28, 0.23, 0.155), 0.92, bump='weave', scale=48, strength=0.5, edge=(0.62, 0.56, 0.45), edge_amt=0.5), dirt=(0.27, 0.225, 0.16))
ROYAL = soiled(material('royal', (0.03, 0.085, 0.3), (0.018, 0.045, 0.17), 0.88, bump='weave', scale=45, strength=0.5, edge=(0.07, 0.15, 0.36), edge_amt=0.5), 0.02, 0.4)
ENAMEL = steel('enamel', (0.03, 0.085, 0.3), (0.018, 0.05, 0.19), 0.26, dents=12, edge=(0.42, 0.45, 0.52), metal=0.25, scratch=0.9, sky=0.35)
MAIL = material('mail', (0.12, 0.12, 0.135), (0.055, 0.055, 0.066), 0.45, 0.9, bump='hammer', scale=110, strength=0.9, edge=(0.3, 0.3, 0.33), edge_amt=0.5)
BLADE = steel('blade', (0.33, 0.345, 0.38), (0.21, 0.222, 0.255), 0.2, dents=18, edge=(0.8, 0.82, 0.86), scratch=0.8, sky=0.6)
LIGHT = material('light', (1, 0.72, 0.3), (1, 0.72, 0.3), 0.4, strength=0.0, glow=0.55)

sin, cos, pi = math.sin, math.cos, math.pi
rad = math.radians


def lathe(rows, mat, w, nu=20, a0=0, a1=360, keel=0.0, lift=None):
    """Tấm giáp tròn xoay: rows = (u, r ngang, r trước, r sau, tâm f); keel vuốt sống giữa trước ngực."""
    full = a1 - a0 == 360

    def fn(u, v):
        z, rx, rf, rb, c = rows[round(v * (len(rows) - 1))]
        a = rad(a0 + (a1 - a0) * u)
        s, k = sin(a), cos(a)
        return C((s * rx, c + k * (rf + keel * max(0, k) ** 10 if k > 0 else rb), z + (lift(a, v) if lift else 0)))
    return grid(nu, len(rows) - 1, fn, mat, w, closed=full), fn


def rim(fn, v, r, w, mat=GILT, n=20, u0=0.0, u1=1.0, seg=5):
    return tube([fn(u0 + (u1 - u0) * i / n, v) for i in range(n + 1)], [r, r], mat, w, seg=seg, n=n)


def cuff(bone, t0, t1, rows, mat, w=None, seg=10, squash=1.0):
    """Ống giáp quanh đoạn xương: rows = bán kính từ t0 tới t1."""
    a, b = SEGS[bone]
    d = (b - a).normalized()
    s = d.cross(V((0, 1, 0))).normalized()
    q = d.cross(s)

    def fn(u, v):
        th = u * 2 * pi
        return a.lerp(b, t0 + (t1 - t0) * v) + (s * cos(th) + q * sin(th) * squash) * rows[round(v * (len(rows) - 1))]
    return grid(seg, len(rows) - 1, fn, mat, w or bone, closed=True), fn


# ---------- chân ----------
trousers = blob([ball((0, 0, 0.98), (0.15, 0.11, 0.11), MAIL, 'hips')] + both([
    curve([(0.09, 0, 0.98), (0.11, 0.02, 0.74), (0.115, 0.035, 0.52)], [0.095, 0.082, 0.06], MAIL, 'hips', seg=10),
    curve([(0.115, 0.035, 0.54), (0.12, -0.01, 0.34), (0.125, -0.01, 0.1)], [0.06, 0.06, 0.045], MAIL, 'hips', seg=10)]), MAIL, W_LEG, voxel=0.024, smooth=4, tris=800)


def leg():
    thigh, tf = cuff('thigh_R', 0.3, 0.86, [0.104, 0.096, 0.08], SILVER, seg=10)
    shin, sf = cuff('shin_R', 0.14, 0.9, [0.075, 0.084, 0.076, 0.062, 0.066], SILVER, seg=10)
    knee = {'thigh_R': 0.5, 'shin_R': 0.5}
    out = [thigh, shin, rim(tf, 1, 0.009, 'thigh_R', n=10, seg=4), rim(sf, 0, 0.01, 'shin_R', n=10, seg=4), rim(sf, 1, 0.009, 'shin_R', n=10, seg=4),
           curve([(0.119, 0.108, 0.44), (0.12, 0.1, 0.28), (0.124, 0.062, 0.13)], [0.014, 0.018, 0.01], GILT, 'shin_R', seg=4, n=4),
           ball((0.116, 0.055, 0.52), (0.074, 0.064, 0.082), SILVER, knee, seg=8, rings=6),
           spike((0.117, 0.105, 0.51), (0.118, 0.155, 0.6), 0.026, GILT, knee, seg=4, n=3)]

    return out


def boot(mat, sole, toe=2.4, long=0.225, wide=0.056, high=0.105, lames=0, flare=0.0):
    """Giày: `toe` nhỏ là mũi nhọn, lớn là mũi vuông; `lames` là số lá thép xếp; đế là một vành riêng chạy quanh."""
    def shape(v):
        t = max(0, v - 0.5) / 0.5
        return (1 - t ** toe) ** (1 / toe) if t < 1 else 0.02

    def fn(u, v):
        f, a, k = -0.085 + long * v, (u - 0.5) * pi, shape(v)
        w = wide * max(0.03, k) * (0.78 + 0.22 * min(1, v * 5) + flare * max(0, v - 0.4))
        h = (high if v < 0.3 else high - (v - 0.3) * high * 0.72) * max(0.12, k) ** 0.55 + (0.008 * (1 - v * lames % 1) if lames and v > 0.25 else 0)
        return C((0.13 + 0.012 * v + sin(a) * w, f, 0.012 + max(0, cos(a)) ** 0.62 * h))
    n = 12
    loop = [fn(0, i / n) for i in range(n + 1)] + [fn(1, i / n) for i in range(n, -1, -1)]
    loop = [V((q.x, q.y, 0.013)) for q in loop]
    return [grid(8, 14 if lames else 9, fn, mat, 'foot_R'), tube(loop + loop[:1], [0.013, 0.013], sole, 'foot_R', seg=4, n=len(loop))]


# ---------- tay ----------
def arm_parts():
    sleeve = curve([(0.16, -0.01, 1.47), (0.28, -0.015, 1.385), (0.4, -0.02, 1.27)], [0.082, 0.068, 0.06], MAIL, W_ARM, seg=10, n=6)
    fore = curve([(0.38, -0.02, 1.29), (0.48, 0, 1.19), (0.58, 0.01, 1.09)], [0.056, 0.05, 0.036], MAIL, W_ARM, seg=8, n=5)
    up, uf = cuff('arm_R', 0.35, 0.86, [0.074, 0.076, 0.07], SILVER)
    vam, vf = cuff('fore_R', 0.2, 0.93, [0.071, 0.068, 0.054, 0.05, 0.068], SILVER)
    el = {'arm_R': 0.5, 'fore_R': 0.5}
    p = V((0.405, -0.035, 1.268))
    out = [sleeve, fore, up, vam, rim(uf, 1, 0.009, 'arm_R', n=10, seg=4), rim(vf, 0, 0.009, 'fore_R', n=10, seg=4), rim(vf, 1, 0.01, 'fore_R', n=10, seg=4),
           ball(p, (0.068, 0.072, 0.068), SILVER, el, seg=8, rings=6),
           spike((0.42, -0.08, 1.25), (0.46, -0.16, 1.22), 0.024, GILT, el, seg=4, n=2)]
    fist = [q for q in arms()[:-1] if q.mat is LEATHER]
    fist = fist[:len(fist) // 2]
    for q in fist:
        q.mat = SILVER
    return out + fist


# ---------- giáp vai: bốn lá úp, bên khiên lớn hơn và có tấm chắn cổ ----------
def pauldron(k):
    out = []
    for i in range(4):
        c, tilt, g = V((0.212 + i * 0.036, -0.012, 1.492 - i * 0.05)), rad(14 + i * 20), k * (1 - i * 0.07)

        def dome(u, v, c=c, tilt=tilt, g=g):
            a, b = u * 2 * pi, 0.12 + v * 1.25
            x, y, z = sin(b) * cos(a) * 0.112 * g, sin(b) * sin(a) * 0.15 * g, cos(b) * 0.098 * g
            return C((c.x + x * cos(tilt) + z * sin(tilt), c.y + y, c.z + z * cos(tilt) - x * sin(tilt)))
        w = {'clav_R': 1.0} if i == 0 else {'clav_R': 0.5, 'arm_R': 0.5} if i == 1 else 'arm_R'
        # Lá dưới chỉ lộ nửa ngoài nên bỏ đỉnh.
        out.append(grid(12, 4 if i == 0 else 2, dome if i == 0 else lambda u, v, d=dome: d(u, 0.45 + v * 0.55), SILVER, w, closed=True))
        out.append(rim(dome, 1.0, 0.009, w, n=14, seg=4))
    out.append(ball((0.235, -0.012, 1.597 * 1), (0.03, 0.03, 0.02), GILT, 'clav_R', seg=8, rings=4))
    return out


guard = []  # tấm chắn cổ dựng đứng trên vai mang khiên
g0 = lambda u, v: C((-0.17 - 0.06 * cos((u - 0.5) * 2.4) - 0.03 * v, 0.01 + sin((u - 0.5) * 2.4) * 0.14, 1.56 + v * (0.15 * cos((u - 0.5) * 2.2) + 0.01)))
guard += [grid(8, 2, g0, SILVER, 'clav_L'), rim(g0, 1, 0.01, 'clav_L', n=8, seg=4)]


# ---------- thân ----------
W_BELLY = lambda u, v, p: W_TORSO(p)
breast, bf = lathe([(1.2, 0.166, 0.128, 0.122, 0), (1.25, 0.182, 0.156, 0.13, 0), (1.33, 0.196, 0.18, 0.136, 0), (1.41, 0.196, 0.168, 0.134, 0), (1.47, 0.172, 0.13, 0.12, 0), (1.52, 0.125, 0.1, 0.1, 0)], SILVER, 'chest', nu=24, keel=0.022)
belly, _ = lathe([(1.0, 0.176, 0.138, 0.13, 0), (1.07, 0.162, 0.126, 0.118, 0), (1.13, 0.154, 0.126, 0.114, 0), (1.21, 0.158, 0.13, 0.116, 0), (1.26, 0.16, 0.13, 0.116, 0)], SILVER, W_BELLY, nu=18, keel=0.012)
gorget, gf = lathe([(1.475, 0.17, 0.14, 0.135, 0), (1.515, 0.122, 0.112, 0.11, 0), (1.56, 0.108, 0.108, 0.1, 0.01), (1.625, 0.118, 0.128, 0.112, 0.012)], SILVER, {'chest': 0.7, 'neck': 0.3}, nu=16, keel=0.01)
armor0 = [breast, belly, gorget, rim(bf, 0, 0.012, 'chest', n=24), rim(gf, 0, 0.011, {'chest': 0.7, 'neck': 0.3}, n=16, seg=4), rim(gf, 1, 0.009, {'chest': 0.7, 'neck': 0.3}, n=16, seg=4)]


def sunburst(at, r, w, n=8, gem=0.35, gmat=GILT):
    """Mặt trời thêu/đúc: at(x, y) đặt điểm phẳng lên mặt cong; tia hình thoi dài ngắn xen kẽ."""
    out = []
    for i in range(n):
        a, l = i / n * 2 * pi, r * (1.0 if i % 2 == 0 else 0.68)
        d, e = (sin(a), cos(a)), (cos(a), -sin(a))
        wd = r * 0.15
        q = [(d[0] * x + e[0] * y, d[1] * x + e[1] * y) for x, y in ((r * 0.3, 0), (r * 0.48, wd), (l, 0), (r * 0.48, -wd))]
        c = (d[0] * r * 0.48, d[1] * r * 0.48)
        verts = [at(x, y, 0.004) for x, y in q] + [at(*c, 0.004 + r * 0.07)]
        ws = [w(p) if callable(w) else {w: 1.0} for p in verts]
        out.append(Part(verts, [(4, (j + 1) % 4, j) for j in range(4)], gmat, ws))
    if gem:
        verts = [at(sin(k / 8 * 2 * pi) * r * gem, cos(k / 8 * 2 * pi) * r * gem, 0.006) for k in range(8)] + [at(0, 0, 0.006 + r * 0.16)]
        out.append(Part(verts, [(8, (j + 1) % 8, j) for j in range(8)], LIGHT, [w(p) if callable(w) else {w: 1.0} for p in verts]))
    return out


def on_breast(x, y, h):
    z = 1.355 + y
    a = math.asin(max(-1, min(1, x / 0.19)))
    f = 0.182 - (abs(y) / 0.14) ** 2 * 0.028
    return C((x, cos(a) * f + 0.022 * cos(a) ** 10 + h, z))


armor0 += sunburst(on_breast, 0.105, 'chest')


# ---------- áo choàng: nếp lớn, và chỗ để từng bộ thêu, vá, xé lên lưng ----------
class Back:
    """Áo choàng riêng của một bộ: nếp sâu, gấu cắt theo `cut(e)` (e chạy -1 trái tới 1 phải, trả về hệ số dài), hình thêu vẽ lên `self.c`."""

    def __init__(self, mat, hem, tatter, width, amp=0.05, waves=3.4, phase=0.4, cut=lambda e: 1.0, nu=22, nv=10):
        self.hem, self.width, self.nu, self.nv, self.cut, self.tatter = hem, width, nu, nv, cut, tatter
        self.parts = cape(mat, hem, tatter, width, nu, nv)
        self.c = Canvas(mat)
        for v in self.parts[0].verts:
            e = -v.x / self.half(v.z)
            v.z = 1.5 - (1.5 - v.z) * cut(e) if v.z < 1.5 else v.z
            k = min(1, max(0, (1.42 - v.z) / 1.1))
            k *= 1 - 0.7 * math.exp(-(e / 0.62) ** 4 - ((v.z - 0.78) / 0.27) ** 4)  # giữa lưng căng phẳng để hình thêu rõ nét
            a = e * waves * pi + phase + 0.5 * sin(v.z * 3.1)
            v.y += amp * k ** 1.2 * (sin(a) + 0.32 * sin(2 * a + 0.7)) - 0.35 * amp * k  # sống nếp nhọn hơn lòng nếp

    def half(self, z):
        return (0.2 + 0.13 * min(1, max(0, (1.5 - z) / (1.5 - self.hem)))) * self.width

    def low(self, x):
        """Độ cao gấu tại x."""
        e = x / self.half(self.hem)
        u = 0.5 + e / 2
        torn = self.tatter * (0.5 + 0.5 * sin(u * 37 + sin(u * 11) * 4))
        return 1.5 - (1.5 - self.hem - torn) * self.cut(e)

    def side(self, inset, w, ink, z0=1.42, z1=None, **k):
        z1 = z1 if z1 is not None else self.low(self.half(self.hem)) + inset
        self.c.line([(self.half(1.5 - (1.5 - z) / self.cut(1)) - inset, z) for z in [z0 + (z1 - z0) * i / 10 for i in range(11)]], [w, w], ink, both=True, n=20, **k)

    def hemline(self, up, w, ink, flat=0.0, **k):
        """Viền chạy theo gấu; `flat` 1 thì thẳng, 0 thì bám từng răng rách."""
        b = self.half(self.hem) - 0.02
        xs = [-b + 2 * b * i / 40 for i in range(41)]
        mid = sum(self.low(x) for x in xs) / 41
        self.c.line([(x, self.low(x) * (1 - flat) + mid * flat + up) for x in xs], [w, w], ink, smooth=False, **k)

    def band(self, up, k):
        """Dải vải khác sắc sát gấu."""
        c = self.c
        edge = np.interp(c.x[0], *zip(*[(x, self.low(x)) for x in np.linspace(-0.6, 0.6, 121)]))
        c.shade(c.cover(edge[None] + up - c.z), k)

    def fringe(self, n, mat, long, r=0.02, seg=4):
        """Hàng răng khâu vào mép gấu."""
        out, g, w = [], self.parts[0].verts, self.parts[0].weights
        for i in range(n):
            j = self.nv * (self.nu + 1) + round((i + 0.5) / n * self.nu)
            p = g[j]
            out.append(tube([p + V((0, 0, 0.035)), p - V((0, 0, 0.02)), p + V((0, 0.012, -min(long * (0.65 + 0.35 * sin(i * 2.4)), p.z - 0.03)))], [r * 0.6, r, 0.002], mat, w[j], seg=seg, n=2))
        return out


def dyed(name, a, b, bump='weave', scale=42, strength=0.55, rough=0.92, edge=None, mud=(0.02, 0.42), dirt=(0.05, 0.038, 0.026)):
    """Vải riêng của một món để vẽ lên."""
    return soiled(material(name, a, b, rough, bump=bump, scale=scale, strength=strength, edge=edge or tuple(min(1, q * 1.9 + 0.01) for q in a), edge_amt=0.6), *mud, dirt=dirt)


def front(mat, a0, a1, hem, tatter, grow, folds, nu=10, nv=8, trim=None):
    """Vạt áo có tấm vẽ: trả về (mảnh lưới, tấm vẽ)."""
    return coat(mat, a0, a1, hem, tatter, grow, folds, trim, nu, nv), Canvas(mat)


# ---------- áo khoác thêu ----------
def tuck(parts):
    """Ép nửa sau của tà vào sát người, nhường chỗ cho áo choàng khỏi bị áo trong đâm thủng lúc chạy."""
    for part in parts:
        for v in part.verts:
            if v.y > 0:
                v.y *= 0.84


def edge_band(a0, a1, hem, wide, grow, mat, folds, nu):
    """Dải thêu vàng sát gấu áo, bám đúng nếp của coat()."""
    def fn(u, v):
        deg, z = a0 + (a1 - a0) * u, hem + 0.02 + wide * v
        g = grow + 0.018 * sin(rad(deg) * folds) * (1.02 - z) * 2.4 + 0.006
        return C(coat_point(deg, z, g))
    return grid(nu, 1, fn, mat, lambda u, v, p: coat_weights(a0 + (a1 - a0) * u, p.z))


TABARD = dyed('tabard', (0.4, 0.34, 0.25), (0.31, 0.26, 0.18), scale=48, edge=(0.62, 0.56, 0.45), mud=(0.12, 0.62), dirt=(0.27, 0.225, 0.16))
skirt = len(armor0)
for a0, a1 in ((30, 176), (184, 330)):
    armor0 += coat(TABARD, a0, a1, 0.3, 0.0, 0.026, nu=18, nv=7, trim=GILT)
    armor0.append(edge_band(a0, a1, 0.3, 0.045, 0.026, GILT, 9, 18))
armor0 += coat(TABARD, -23, 23, 0.36, 0.0, 0.03, nu=6, nv=7, folds=4, trim=GILT)
armor0.append(edge_band(-23, 23, 0.36, 0.05, 0.03, GILT, 4, 6))


T = Canvas(TABARD)
T.burst(0, 0.7, 0.115, 8, GILD, 0.32)
T.ring(0, 0.7, 0.135, 0.006, GILD)
for i in range(3):  # hoa thêu hai vạt bên
    z = 0.84 - i * 0.17
    for k in (1, -1):
        T.burst(k * 0.2, z, 0.06, 4, GILD, 0.0)
        T.burst(k * 0.2, z, 0.03, 4, GILD, 0.5)
T.line([(-0.5, 0.42), (0.5, 0.42)], [0.006, 0.006], GILD, smooth=False)
for i in range(-12, 13):
    T.line([(i * 0.04 - 0.02, 0.435), (i * 0.04, 0.475), (i * 0.04 + 0.02, 0.435)], [0.005, 0.005], GILD, smooth=False)
# Tấm hông thép phủ lên áo khoác.
for a in (62, 104):
    def tas(u, v, a=a):
        deg, z = a + (u - 0.5) * (40 - 8 * v), 1.03 - v * 0.23 - 0.035 * v * (1 - abs(u - 0.5) * 2)
        return C(coat_point(deg, z, 0.045 + 0.01 * (round(v * 3) % 2)))
    wt = lambda u, v, p, a=a: coat_weights(a, min(p.z, 0.97))
    armor0 += both([grid(4, 3, tas, SILVER, wt), tube([tas(i / 6, 1) for i in range(7)], [0.009, 0.009], GILT, coat_weights(a, 0.79), seg=4, n=6)])
tuck(armor0[skirt:])
armor0 += belt(LEATHER, GILT, 0.034)
back0 = Back(dyed('cape_tang', (0.03, 0.085, 0.3), (0.018, 0.045, 0.17), scale=45, edge=(0.07, 0.15, 0.36), mud=(0.02, 0.36)), 0.14, 0.0, 1.2, cut=lambda e: 1 + 0.03 * cos(e * pi))
c = back0.c
c.damask('lozenge', 0.09, 0.45)
back0.band(0.17, -0.45)
back0.side(0.03, 0.014, GILD), back0.side(0.06, 0.005, GILD)
back0.hemline(0.03, 0.015, GILD), back0.hemline(0.16, 0.007, GILD)
for i in range(-4, 5):  # hoa lửa đứng trên gấu
    x = i * 0.082
    c.fill([(x, back0.low(x) + 0.14), (x + 0.018, back0.low(x) + 0.09), (x, back0.low(x) + 0.055), (x - 0.018, back0.low(x) + 0.09)], GILD)
c.shade(c.cover(0.235 - np.hypot(c.x, c.z - 0.84)), -0.5)
c.burst(0, 0.84, 0.2, 16, GILD, 0.0), c.ring(0, 0.84, 0.065, 0.018, GILD), c.ring(0, 0.84, 0.228, 0.009, GILD)
c.burst(0, 0.84, 0.05, 8, GILD, 0.4)
for k in (1, -1):  # cành nguyệt quế từ mặt trời xuống gấu
    c.line([(k * 0.02, 0.6), (k * 0.11, 0.53), (k * 0.2, 0.42)], [0.006, 0.005], GILD)
    for x, z, a in ((0.05, 0.585, 0.5), (0.1, 0.54, 0.2), (0.15, 0.485, 0.0), (0.19, 0.44, -0.2)):
        c.line([(k * x, z), (k * (x + 0.03), z + 0.028 + 0.02 * a), (k * (x + 0.055), z + 0.03)], [0.003, 0.012, 0.002], GILD)
c.line([(0, 0.58), (0, 0.42)], [0.012, 0.003], GILD)
armor0 += back0.parts + both(boot(SILVER, GILT, 3.2, 0.225, 0.06, lames=6) + [curve([(0.13, 0.03, 0.115), (0.135, 0.08, 0.098), (0.14, 0.125, 0.06)], [0.008, 0.011, 0.006], GILT, 'foot_R', seg=4, n=4)])
armor0 += both([ball((0.135, 0.115, 1.47), (0.034, 0.022, 0.034), GILT, 'chest', seg=8, rings=4)])

big = [p.moved(Matrix.Identity(4)) for p in pauldron(1.14)]
armor0 += pauldron(1.0) + [p.mirrored() for p in big] + guard

# ---------- mũ kín ----------
#       u     ngang  trước  sau   tâm f
HELM = [(1.575, 0.1, 0.118, 0.108, 0.015), (1.61, 0.102, 0.138, 0.11, 0.018), (1.66, 0.112, 0.15, 0.12, 0.02), (1.715, 0.12, 0.146, 0.13, 0.02), (1.717, 0.12, 0.146, 0.13, 0.02), (1.751, 0.123, 0.142, 0.134, 0.02),
        (1.753, 0.127, 0.15, 0.136, 0.02), (1.81, 0.125, 0.14, 0.136, 0.018), (1.865, 0.106, 0.114, 0.118, 0.014), (1.905, 0.07, 0.075, 0.08, 0.01), (1.925, 0.012, 0.012, 0.012, 0.005)]
NH = 24
slot = lambda i: min(i, NH - i) <= 5  # khe mắt mở về phía trước, thụt vào sau mặt nạ


def helm(u, v):
    i, j = round(u * NH) % NH, round(v * (len(HELM) - 1))
    z, rx, rf, rb, c = HELM[j]
    a = u * 2 * pi
    k = cos(a)
    q = 0.86 if j in (4, 5) and slot(i) else 1.0
    return C((sin(a) * rx * q, c + k * (rf if k > 0 else rb) * q + (0.028 * max(0, k) ** 12 if j not in (4, 5) else 0), z))


h = grid(NH, len(HELM) - 1, helm, SILVER, 'head', closed=True)
dark = [j * NH + i for j in (3, 4, 5) for i in range(NH) if slot(i) and slot(i + 1)]
helmet = [Part(h.verts, [f for n, f in enumerate(h.faces) if n not in dark], SILVER, 'head'), Part(h.verts, [h.faces[n] for n in dark], SHADOW, 'head')]
hr = lambda a, j, g=0.0: C((sin(a) * (HELM[j][1] + g), HELM[j][4] + cos(a) * ((HELM[j][2] if cos(a) > 0 else HELM[j][3]) + g) + 0.028 * max(0, cos(a)) ** 12, HELM[j][0]))
helmet += both([tube([hr(rad(x), 4, -0.012) + V((0, 0, 0.018)) for x in (9, 24, 40, 56)], [0.01, 0.0135, 0.0125, 0.005], LIGHT, 'head', seg=5, n=5)])
helmet += [tube([hr(rad(x), 6, 0.004) for x in range(0, 361, 18)], [0.011, 0.011], GILT, 'head', seg=4, n=20),
           tube([hr(rad(x), 3, 0.002) for x in range(-78, 79, 13)], [0.007, 0.007], GILT, 'head', seg=4, n=12),
           tube([hr(rad(x), 0, 0.002) for x in range(0, 361, 24)], [0.01, 0.01], GILT, 'head', seg=4, n=15),
           curve([(0, 0.198, 1.8), (0, 0.206, 1.735), (0, 0.205, 1.665), (0, 0.178, 1.59)], [0.012, 0.015, 0.014, 0.006], GILT, 'head', seg=4, n=5)]
for k in (1, -1):  # lỗ thở
    for i in range(4):
        a = rad(k * (20 + i * 10))
        helmet.append(tube([hr(a, 1, 0.012), hr(a, 2, 0.004) + V((0, 0, -0.008))], [0.0045, 0.0045], SHADOW, 'head', seg=4, n=1))


def crest_at(t, k=1.0, x=0.0):  # mào lông xanh chạy từ trán ra sau gáy
    R = [(0.13, 1.85, 0.03), (0.09, 1.905, 0.055), (0.0, 1.925, 0.075), (-0.1, 1.9, 0.09), (-0.155, 1.82, 0.1), (-0.175, 1.71, 0.1), (-0.18, 1.6, 0.06)]
    D = [(0.9, 0.45), (0.55, 0.85), (0.05, 1), (-0.5, 0.87), (-0.85, 0.5), (-1, 0.1), (-1, -0.3)]
    f, z, h = (lib.lerp_list([r[i] for r in R], t) for i in range(3))
    n = V((lib.lerp_list([d[0] for d in D], t), lib.lerp_list([d[1] for d in D], t), 0)).normalized()
    return (x, f + n.x * h * k, z + n.y * h * k)


rng = random.Random(5)
crest = []
for i in range(30):
    t, x = i / 29, rng.uniform(-0.012, 0.012)
    t2 = min(1, t + rng.uniform(0.05, 0.13))
    crest.append(curve([crest_at(t, 0.0, x), crest_at((t + t2) / 2, 0.75, x * 1.8), crest_at(t2, rng.uniform(1.15, 1.5), x * 2.6)], [0.017, 0.024, 0.003], ROYAL, 'head', seg=5, n=3))
helmet += crest + [curve([(0, 0.145, 1.84), (0, 0.075, 1.918), (0, -0.04, 1.93), (0, -0.13, 1.86), (0, -0.155, 1.76)], [0.02, 0.026, 0.028, 0.026, 0.018], GILT, 'head', seg=5, n=8)]
wing = []
for i in range(4):  # cánh vàng hai bên mũ
    b, m, t = (0.122, 0.035 - i * 0.012, 1.775 - i * 0.012), (0.165 + i * 0.004, -0.045 - i * 0.02, 1.865 - i * 0.03), (0.165 + i * 0.014, -0.17 - i * 0.03, 2.0 - i * 0.07)
    wing.append(tube([pt(b), pt(m), pt(t)], [0.026, 0.03, 0.003], GILT, 'head', seg=4, n=4, flat=0.42, up=(1, 0, 0)))
helmet += both(wing + [ball((0.127, 0.03, 1.765), (0.018, 0.034, 0.034), SILVER, 'head', seg=8, rings=4)])
armor0 += helmet


# ---------- kiếm ----------
def sword():
    rows = [(0.13, 0.05, 0.012), (0.2, 0.052, 0.012), (0.55, 0.045, 0.011), (0.85, 0.041, 0.009), (0.98, 0.034, 0.007), (1.13, 0.001, 0.001)]
    verts = [wp((x * t, y * w, z)) for z, w, t in rows for x, y in ((0, 1), (1, 0.35), (1, -0.35), (0, -1), (-1, -0.35), (-1, 0.35))]
    out = [Part(verts, [(i * 6 + j, i * 6 + (j + 1) % 6, i * 6 + 6 + (j + 1) % 6, i * 6 + 6 + j) for i in range(5) for j in range(6)], BLADE, 'weapon')]
    for s in (1, -1):  # rãnh khắc sáng giữa thân kiếm
        line = [(0.17, 0.004), (0.24, 0.013), (0.5, 0.009), (0.8, 0.003)]
        v = [wp((s * (0.0138 - 0.003 * i / 3), y * k, z)) for i, (z, y) in enumerate(line) for k in (1, -1)]
        out.append(Part(v, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(3)], LIGHT, 'weapon'))
    out += [shaft([(0, 0, -0.13), (0, 0, 0.12)], [0.018, 0.02], LEATHER, seg=6, n=3), ellipsoid(wp((0, 0, -0.155)), (0.03, 0.036, 0.036), GILT, 'weapon', seg=8, rings=5)]
    out += [shaft([(0, s * 0.0, 0.115), (0, s * 0.09, 0.12), (0, s * 0.165, 0.165)], [0.028, 0.02, 0.024], GILT, seg=5, n=4) for s in (1, -1)]
    out += [ellipsoid(wp((s * 0.022, 0, 0.118)), (0.014, 0.022, 0.022), LIGHT, 'weapon', seg=6, rings=4) for s in (1, -1)]
    return out


# ---------- khiên: hệ riêng (x phải, y lên, n ra mặt trước) gắn vào hand_L ----------
SO, SX, SY, SN = SHIELD


def sp(x, y, n):
    return SO + (SX * x + SY * y) * 0.88 + SN * n


def half_width(y):
    """Nửa bề ngang khiên theo chiều cao: vai vuông, thắt dần thành mũi nhọn."""
    return 0.315 if y > 0.12 else 0.315 * max(0, 1 - ((0.12 - y) / 0.72) ** 2.1)


def dish(x, y):
    return 0.1 - x * x * 1.05 - max(0, 0.1 - y) ** 2 * 0.16


def plate(k, h, nu, nv, mat, flip=False):
    def fn(u, v):
        x = (u * 2 - 1) * (1 if not flip else -1)
        y = (0.42 - v * 1.02) * k
        y0 = y / k
        top = 0.05 * (1 - abs(x)) * (1 - v) ** 6
        w = half_width(y0) * k * x
        return sp(w, y + top * k, dish(w, y) + h)
    return grid(nu, nv, fn, mat, 'hand_L')


def outline(k):
    ys = [0.42 - i / 9 * 1.02 for i in range(10)]
    r = [(half_width(y) * k, y * k) for y in ys]
    r = [(x * k, (0.47 - 0.05 * x / 0.315) * k) for x in (0.105, 0.21)] + r
    return [(0, 0.47 * k)] + r + [(-x, y) for x, y in reversed(r) if x > 1e-6] + [(0, 0.47 * k)]


def band(k0, k1, h, mat):
    a, b = outline(k0), outline(k1)
    v = [sp(x, y, dish(x, y) + h) for p in zip(a, b) for x, y in p]
    return Part(v, [(i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1) for i in range(len(a) - 1)], mat, 'hand_L')


def seam(pts, r, mat, **k):
    return tube([sp(x, y, dish(x, y) + 0.008) for x, y in pts], r, mat, 'hand_L', **k)


o1 = [sp(x, y, dish(x, y)) for x, y in outline(1.0)]
frame = grid(len(o1) - 1, 4, lambda u, v: o1[round(u * (len(o1) - 1))] + (o1[round(u * (len(o1) - 1))] - sp(0, -0.02, 0.05)).normalized() * 0.016 * cos(v * 2 * pi) + SN * 0.018 * sin(v * 2 * pi), GILT, 'hand_L')
on_shield = lambda x, y, h: sp(x, y + 0.08, dish(x, y + 0.08) + 0.012 + h)
shield = [plate(0.99, -0.014, 6, 8, WOOD, flip=True), band(0.985, 0.84, 0.0, SILVER), plate(0.85, 0.01, 8, 9, ENAMEL), frame,
          seam([(0, 0.38), (0, 0.25), (0, 0.19)], [0.014, 0.018, 0.012], GILT, seg=4, n=3), seam([(0, -0.03), (0, -0.25), (0, -0.49)], [0.016, 0.019, 0.006], GILT, seg=4, n=6)]
shield += [seam([(s * 0.11, 0.08), (s * 0.18, 0.08), (s * 0.26, 0.08)], [0.012, 0.018, 0.012], GILT, seg=4, n=3) for s in (1, -1)]
shield += sunburst(on_shield, 0.17, 'hand_L', gem=0.36)
for x, y in outline(0.915)[3:10:2]:  # đinh tán
    shield += [ellipsoid(sp(s * x, y, dish(x, y) + 0.004), (0.015, 0.015, 0.015), GILT, 'hand_L', seg=5, rings=3) for s in (1, -1)]
shield += [tube([sp(0, y, n) for y, n in ((-0.13, 0.07), (-0.1, 0.0), (0.1, 0.0), (0.13, 0.07))], [0.013, 0.014], LEATHER, 'hand_L', seg=5, n=6)]


# ---------- bậc quý: Giáp Sứ Giả Bình Minh ----------
# Tấm men trắng viền vàng, vai xòe cánh thật, vòng hào quang sau gáy, áo và áo choàng đỏ thẫm (vải sẫm nên ăn được thuốc nhuộm).
PEARL = steel('pearl', (0.36, 0.335, 0.29), (0.25, 0.228, 0.19), 0.26, dents=14, edge=(0.75, 0.55, 0.28), dirt=(0.09, 0.055, 0.025), metal=0.35, scratch=0.7, sky=0.6)
SUNGOLD = steel('sungold', (0.6, 0.345, 0.085), (0.37, 0.19, 0.045), 0.26, dents=40, edge=(0.95, 0.72, 0.36), dirt=(0.06, 0.03, 0.012))
CRIMSON = soiled(material('crimson', (0.2, 0.014, 0.022), (0.11, 0.008, 0.014), 0.87, bump='weave', scale=46, strength=0.5, edge=(0.42, 0.07, 0.06), edge_amt=0.6), 0.0, 0.36)


def feather(b, out, up, back, l, r, mat, w, n=5):
    """Lông vũ thép: gốc b, vươn theo (ngang, lên, sau), dẹt, sống nổi giữa, mũi hơi vểnh."""
    d = V((out, back, up)).normalized() * l
    tip = V(b) + d
    mid = V(b) + d * 0.5 + V((0, -0.02, -0.028 * l / 0.4))
    return tube([pt(b), pt(mid), pt(tip)], [r * 0.6, r, r * 0.92, r * 0.62, 0.002], mat, w, seg=6, n=n, flat=0.24, up=(0, 1, 0))


def wing_pad(k):
    """Vai cánh bên phải, k là độ lớn: vòm men trắng, ba lớp lông vàng, trắng, vàng."""
    out = []
    for i in range(3):
        c, tilt, g = V((0.215 + i * 0.038, -0.012, 1.497 - i * 0.055)), rad(12 + i * 22), 1.1 * k * (1 - i * 0.08)

        def dome(u, v, c=c, tilt=tilt, g=g):
            a, b = u * 2 * pi, 0.08 + v * 1.3
            x, y, z = sin(b) * cos(a) * 0.115 * g, sin(b) * sin(a) * 0.155 * g, cos(b) * 0.1 * g
            return C((c.x + x * cos(tilt) + z * sin(tilt), c.y + y, c.z + z * cos(tilt) - x * sin(tilt)))
        w = {'clav_R': 1.0} if i == 0 else {'clav_R': 0.5, 'arm_R': 0.5} if i == 1 else 'arm_R'
        out += [grid(14, 4, dome, PEARL, w, closed=True), rim(dome, 1.0, 0.011, w, SUNGOLD, n=16, seg=5)]
    for row, (cnt, l0, l1, r, mat, back, lift) in enumerate(((7, 0.62, 0.3, 0.05, SUNGOLD, -0.42, 0.0), (6, 0.44, 0.22, 0.045, PEARL, -0.3, 0.012), (5, 0.27, 0.15, 0.04, SUNGOLD, -0.2, 0.024))):
        for i in range(cnt):
            t = i / (cnt - 1)
            a = rad(82 - 78 * t)
            b = (0.205 + 0.055 * t, -0.075 + 0.028 * row, 1.575 - 0.075 * t + lift)
            out.append(feather(b, cos(a), sin(a), back, (l0 + (l1 - l0) * t) * k, r * k, mat, 'clav_R', n=5))
    out += [ball((0.225, 0.035, 1.6), (0.042, 0.03, 0.042), SUNGOLD, 'clav_R', seg=10, rings=6), ball((0.228, 0.062, 1.605), (0.02, 0.014, 0.02), LIGHT, 'clav_R', seg=8, rings=5)]
    return out


breast3, b3 = lathe([(1.17, 0.168, 0.13, 0.126, 0), (1.23, 0.188, 0.166, 0.136, 0), (1.32, 0.207, 0.196, 0.144, 0), (1.41, 0.205, 0.18, 0.142, 0), (1.48, 0.178, 0.136, 0.126, 0), (1.53, 0.128, 0.104, 0.104, 0)], PEARL, 'chest', nu=26, keel=0.034)
belly3, l3 = lathe([(0.99, 0.184, 0.146, 0.136, 0), (1.06, 0.169, 0.133, 0.124, 0), (1.12, 0.161, 0.132, 0.12, 0), (1.19, 0.165, 0.137, 0.122, 0), (1.24, 0.166, 0.137, 0.122, 0)], SUNGOLD, W_BELLY, nu=20, keel=0.014)
neck3, n3 = lathe([(1.485, 0.176, 0.146, 0.14, 0), (1.525, 0.128, 0.118, 0.116, 0), (1.58, 0.116, 0.118, 0.11, 0.01), (1.655, 0.134, 0.15, 0.128, 0.012)], PEARL, {'chest': 0.7, 'neck': 0.3}, nu=18, keel=0.012)
NK = {'chest': 0.7, 'neck': 0.3}
armor3 = [breast3, belly3, neck3, rim(b3, 0, 0.015, 'chest', SUNGOLD, n=26), rim(b3, 0.6, 0.008, 'chest', SUNGOLD, n=26, seg=4), rim(n3, 0, 0.012, NK, SUNGOLD, n=18), rim(n3, 1, 0.012, NK, SUNGOLD, n=18)]
on3 = lambda x, y, h: C((x, cos(math.asin(max(-1, min(1, x / 0.2)))) * (0.197 - (abs(y) / 0.14) ** 2 * 0.026) + 0.034 * cos(math.asin(max(-1, min(1, x / 0.2)))) ** 10 + h, 1.345 + y))
armor3 += sunburst(on3, 0.125, 'chest', n=12, gem=0.36, gmat=SUNGOLD)
armor3 += both([feather((0.05 + i * 0.012, 0.19 - i * 0.016, 1.4 - i * 0.042), 0.93, 0.36 - i * 0.2, -0.55, 0.16 - i * 0.02, 0.024, SUNGOLD, 'chest', n=3) for i in range(4)])  # đôi cánh nhỏ đúc trên ngực

skirt = len(armor3)
for a0, a1 in ((30, 176), (184, 330)):
    armor3 += coat(CRIMSON, a0, a1, 0.2, 0.0, 0.03, nu=20, nv=8, trim=SUNGOLD)
    armor3.append(edge_band(a0, a1, 0.2, 0.06, 0.03, SUNGOLD, 9, 20))
TABARD3 = dyed('tabard3', (0.4, 0.34, 0.25), (0.31, 0.26, 0.18), scale=48, edge=(0.62, 0.56, 0.45), mud=(0.12, 0.5), dirt=(0.27, 0.225, 0.16))
armor3 += coat(TABARD3, -24, 24, 0.24, 0.0, 0.036, nu=6, nv=8, folds=4, trim=SUNGOLD)
armor3.append(edge_band(-24, 24, 0.24, 0.07, 0.036, SUNGOLD, 4, 6))
T = Canvas(TABARD3)
T.burst(0, 0.64, 0.115, 16, SUN, 0.3)
for k in (1, -1):
    for i in range(4):
        T.line([(k * 0.03, 0.5 - i * 0.02), (k * (0.075 - i * 0.008), 0.49 - i * 0.03), (k * (0.115 - i * 0.012), 0.52 - i * 0.045)], [0.004, 0.012, 0.002], SUN)
T.line([(0, 0.51), (0, 0.38)], [0.01, 0.003], SUN)
for a in (40, 74, 108):  # váy giáp: ba phiến lông vũ mỗi bên
    def tas3(u, v, a=a):
        deg, z = a + (u - 0.5) * (36 - 16 * v * v), 1.04 - v * 0.3 - 0.07 * v * (1 - abs(u - 0.5) * 2)
        return C(coat_point(deg, z, 0.052 + 0.012 * (round(v * 4) % 2)))
    wt3 = lambda u, v, p, a=a: coat_weights(a, min(p.z, 0.97))
    armor3 += both([grid(6, 4, tas3, PEARL, wt3), tube([tas3(i / 8, 1) for i in range(9)], [0.011, 0.011], SUNGOLD, coat_weights(a, 0.74), seg=4, n=8),
                    tube([tas3(0.5, i / 4) + C((sin(rad(a)) * 0.006, cos(rad(a)) * 0.006, 0)) for i in range(5)], [0.006, 0.01, 0.005], SUNGOLD, coat_weights(a, 0.82), seg=4, n=4)])
tuck(armor3[skirt:])
armor3 += belt(LEATHER, SUNGOLD, 0.042) + [ball((0, 0.195, 1.05), (0.026, 0.014, 0.026), LIGHT, 'hips', seg=8, rings=5)]
back3 = Back(dyed('cape_king', (0.2, 0.014, 0.022), (0.11, 0.008, 0.014), scale=46, edge=(0.3, 0.04, 0.04), mud=(0.0, 0.3)), 0.07, 0.0, 1.38, amp=0.055, waves=3.0, cut=lambda e: 1 - 0.05 * abs(e), nu=24)
c = back3.c
c.damask('sun', 0.12, 0.5)
back3.band(0.26, -0.5)
back3.side(0.035, 0.02, SUN), back3.side(0.075, 0.006, SUN)
back3.hemline(0.04, 0.02, SUN), back3.hemline(0.25, 0.008, SUN)
for i in range(-5, 6):  # lưỡi lửa vàng trên gấu
    x, z = i * 0.08, back3.low(i * 0.08) + 0.075
    c.line([(x - 0.022, z), (x + 0.012, z + 0.05), (x - 0.004, z + 0.09), (x + 0.014, z + 0.135)], [0.016, 0.017, 0.01, 0.002], SUN)
c.shade(c.cover(0.2 - np.hypot(c.x, c.z - 0.87)), -0.5)
c.burst(0, 0.87, 0.18, 24, SUN, 0.0), c.ring(0, 0.87, 0.06, 0.017, SUN), c.burst(0, 0.87, 0.045, 8, SUN, 0.45)
for i in range(6):  # đôi cánh thêu ôm mặt trời
    a = i / 5
    c.line([(0.05 + 0.02 * a, 0.68 - 0.045 * i), (0.19 - 0.05 * a, 0.7 - 0.065 * i), (0.34 - 0.12 * a, 0.9 - 0.13 * i)], [0.007, 0.022, 0.003], SUN, both=True)
c.line([(0, 0.7), (0, 0.6), (0, 0.4)], [0.022, 0.026, 0.003], SUN)
armor3 += back3.parts + both(boot(PEARL, SUNGOLD, 1.25, 0.255, 0.058, lames=6) + [feather((0.135, 0.02, 0.1), 0.0, 0.32, 0.9, 0.13, 0.024, SUNGOLD, 'foot_R', n=3), rim(cuff('shin_R', 0.9, 0.99, [0.075, 0.08], SUNGOLD)[1], 0, 0.013, 'shin_R', SUNGOLD, n=10, seg=4)])
# Ống tay, ống chân phủ thêm phiến vàng có cánh.
limbs = []
for bone, t0, t1, rows, e in (('fore_R', 0.3, 0.98, [0.082, 0.078, 0.064, 0.078], (0.49, -0.045, 1.2)), ('shin_R', 0.05, 0.72, [0.09, 0.098, 0.088, 0.074], (0.17, 0.02, 0.42))):
    plate3, pf = cuff(bone, t0, t1, rows, PEARL, seg=12)
    limbs += [plate3, rim(pf, 0, 0.011, bone, SUNGOLD, n=12, seg=4), rim(pf, 1, 0.011, bone, SUNGOLD, n=12, seg=4)]
    limbs += [feather((e[0] + 0.01 * i, e[1], e[2] - 0.05 * i), 0.5, 0.8 - 0.25 * i, -0.5, 0.2 - 0.04 * i, 0.03, SUNGOLD, bone, n=3) for i in range(3)]
limbs += [ball((0.117, 0.07, 0.52), (0.08, 0.066, 0.088), PEARL, {'thigh_R': 0.5, 'shin_R': 0.5}, seg=10, rings=6), spike((0.117, 0.125, 0.5), (0.118, 0.2, 0.64), 0.032, SUNGOLD, {'thigh_R': 0.5, 'shin_R': 0.5}, seg=5, n=3)]
armor3 += both(limbs)
armor3 += wing_pad(0.86) + [p.mirrored() for p in wing_pad(1.12)]

# Mũ: vẫn khuôn mũ kín nhưng men trắng, khe mắt sáng, vương miện tia và vòng hào quang.
helm3 = [Part(h.verts, [f for n, f in enumerate(h.faces) if n not in dark and n < 7 * NH], PEARL, 'head'), Part(h.verts, h.faces[7 * NH:], SUNGOLD, 'head'), Part(h.verts, [h.faces[n] for n in dark], SHADOW, 'head')]
helm3 += both([tube([hr(rad(x), 4, -0.008) + V((0, 0, 0.018)) for x in (5, 24, 42, 60)], [0.013, 0.018, 0.016, 0.005], LIGHT, 'head', seg=5, n=5)])
helm3 += [tube([hr(rad(x), 6, 0.007) for x in range(0, 361, 18)], [0.016, 0.016], SUNGOLD, 'head', seg=5, n=20), tube([hr(rad(x), 3, 0.003) for x in range(-78, 79, 13)], [0.009, 0.009], SUNGOLD, 'head', seg=4, n=12),
          tube([hr(rad(x), 0, 0.003) for x in range(0, 361, 24)], [0.012, 0.012], SUNGOLD, 'head', seg=4, n=15), curve([(0, 0.2, 1.84), (0, 0.212, 1.735), (0, 0.21, 1.665), (0, 0.182, 1.585)], [0.016, 0.02, 0.018, 0.006], SUNGOLD, 'head', seg=5, n=5)]
for i in range(9):  # tia vương miện, cao nhất ở trán
    a = rad(-100 + i * 25)
    b = hr(a, 6, 0.006)
    o3 = V((b.x, b.y, 0)).normalized()
    tall = 0.1 + 0.09 * max(0, cos(a)) + (0.03 if i % 2 == 0 else 0)
    helm3.append(tube([b, b + o3 * 0.03 + V((0, 0, tall * 0.55)), b + o3 * 0.035 + V((0, 0, tall))], [0.017, 0.015, 0.002], SUNGOLD, 'head', seg=5, n=3, flat=0.55))
helm3.append(tube([hr(0, j, 0.006) for j in (6, 7, 8, 9)] + [C((0, 0.005, 1.95))] + [hr(pi, j, 0.006) for j in (9, 8, 7, 6, 2)], [0.014, 0.022, 0.026, 0.022, 0.012], PEARL, 'head', seg=5, n=14))  # một sống men trắng từ trán ra gáy
helm3.append(tube([C((0, 0.005, 1.92)), C((0, 0.005, 1.96)), C((0, 0.005, 2.03))], [0.03, 0.02, 0.002], SUNGOLD, 'head', seg=6, n=3))
HC, HR = (0, -0.17, 1.86), 0.25
ring = lambda a, r, f=0.0: C((sin(a) * r, HC[1] + f, HC[2] + cos(a) * r))
helm3 += [tube([ring(i / 32 * 2 * pi, HR) for i in range(33)], [0.008, 0.008], LIGHT, 'head', seg=5, n=40), tube([ring(i / 32 * 2 * pi, HR + 0.028, -0.006) for i in range(33)], [0.011, 0.011], SUNGOLD, 'head', seg=5, n=40)]
for i in range(16):
    a, l = i / 16 * 2 * pi, 0.13 if i % 2 == 0 else 0.07
    if cos(a) > -0.75:  # phần dưới khuất sau lưng nên bỏ
        helm3.append(tube([ring(a, HR + 0.03), ring(a, HR + 0.03 + l * 0.5), ring(a, HR + 0.03 + l)], [0.014, 0.017, 0.002], SUNGOLD, 'head', seg=4, n=3, flat=0.5, up=(0, 1, 0)))
helm3 += [curve([(0, -0.1, 1.83 + s * 0.02), (0, -0.15, HC[2] + s * 0.1), (0, HC[1], HC[2] + s * HR)], [0.012, 0.009, 0.009], SUNGOLD, 'head', seg=4, n=4) for s in (1, -1)]
armor3 += helm3


# ---------- Chùy Bình Minh và khiên cánh ----------
def maul():
    out = [shaft([(0, 0, -0.34), (0, 0, 0.2), (0, 0, 0.9)], [0.019, 0.021, 0.024], LEATHER, seg=8, n=8), ellipsoid(wp((0, 0, -0.37)), (0.036, 0.036, 0.042), SUNGOLD, 'weapon', seg=8, rings=6)]
    out += [shaft([(sin(k) * 0.026, cos(k) * 0.026, z + 0.012 * k) for k in [x / 6 * 2 * pi for x in range(7)]], [0.007, 0.007], SUNGOLD, seg=4, n=8) for z in (-0.22, -0.1, 0.3, 0.45, 0.6)]
    out += [bevel_box(wp((0, 0, 0.92)), (0.15, 0.3, 0.19), PEARL, 'weapon', b=0.16)]
    for s in (1, -1):  # hai mặt búa loe, mặt nện nổi sáng
        rows = [(0.13, 0.082), (0.17, 0.108), (0.235, 0.116), (0.25, 0.1)]
        v = [wp((sin(j / 8 * 2 * pi + pi / 8) * r, s * y, 0.92 + cos(j / 8 * 2 * pi + pi / 8) * r)) for y, r in rows for j in range(8)]
        out.append(Part(v, [(i * 8 + j, i * 8 + (j + 1) % 8, i * 8 + 8 + (j + 1) % 8, i * 8 + 8 + j) for i in range(3) for j in range(8)] + [tuple(range(24, 32))], SUNGOLD, 'weapon'))
        out.append(Part([wp((sin(j / 8 * 2 * pi) * 0.07, s * 0.2525, 0.92 + cos(j / 8 * 2 * pi) * 0.07)) for j in range(8)], [tuple(range(8))], LIGHT, 'weapon'))
        out.append(Part([wp((s * 0.0775, y, 0.92 + z)) for y, z in ((0, 0.075), (0.026, 0.018), (0.09, 0), (0.026, -0.018), (0, -0.075), (-0.026, -0.018), (-0.09, 0), (-0.026, 0.018))], [tuple(range(8))], LIGHT, 'weapon'))
        out += [tube([wp((s * 0.05, 0.02 * i - 0.02, 1.0)), wp((s * (0.1 + 0.03 * i), 0.05 * i - 0.05, 1.1 + 0.02 * i)), wp((s * (0.13 + 0.05 * i), 0.09 * i - 0.09, 1.2 - 0.03 * i))], [0.02, 0.026, 0.002], SUNGOLD, 'weapon', seg=5, n=4, flat=0.4) for i in range(3)]
    out += [shaft([(0, 0, 1.0), (0, 0, 1.1), (0, 0, 1.24)], [0.034, 0.028, 0.002], SUNGOLD, seg=6, n=3), ellipsoid(wp((0, 0, 0.79)), (0.046, 0.046, 0.026), SUNGOLD, 'weapon', seg=8, rings=5)]
    return out


def wide3(y):
    return 0.35 + max(0, y - 0.2) * 0.16 if y > 0.0 else 0.35 * max(0, 1 - (-y / 0.66) ** 2.2)


top3 = lambda x: 0.47 + 0.15 * abs(x) ** 2.2  # góc trên vểnh như đôi cánh
dish3 = lambda x, y: 0.12 - x * x * 1.1 - max(0, 0.05 - y) ** 2 * 0.2


def plate3s(k, hgt, nu, nv, mat, flip=False):
    def fn(u, v):
        x = (u * 2 - 1) * (-1 if flip else 1)
        y = top3(x) * (1 - v) - 0.655 * v
        w = wide3(min(y, 0.5)) * x * k
        return sp(w, y * k, dish3(w, y * k) + hgt)
    return grid(nu, nv, fn, mat, 'hand_L')


def edge3(k, n=26):
    side = [(wide3(min(y, 0.5)) * k, y * k) for y in (0.62 - 1.27 * (i / 14) for i in range(15))]
    top = [(wide3(0.5) * x * k, top3(x) * k) for x in (0, 0.25, 0.5, 0.75)]
    half = top + side + [(0, -0.655 * k)]
    return half + [(-x, y) for x, y in reversed(half[1:-1])] + [half[0]]


line3 = lambda pts, r, mat, h=0.01, **kw: tube([sp(x, y, dish3(x, y) + h) for x, y in pts], r, mat, 'hand_L', **kw)
shield3 = [plate3s(0.99, -0.016, 6, 9, WOOD, flip=True), plate3s(1.0, 0.0, 10, 11, SUNGOLD), plate3s(0.86, 0.013, 10, 11, PEARL),
           line3(edge3(1.0), [0.021, 0.021], SUNGOLD, 0.0, seg=6, n=52), line3(edge3(0.86), [0.009, 0.009], SUNGOLD, 0.014, seg=4, n=48)]
shield3 += [line3([(0, 0.4), (0, 0.2), (0, -0.2), (0, -0.52)], [0.02, 0.026, 0.024, 0.006], SUNGOLD, 0.02, seg=5, n=8), line3([(0, 0.34), (0, 0.1), (0, -0.2), (0, -0.44)], [0.006, 0.012, 0.011, 0.003], LIGHT, 0.043, seg=4, n=8)]
shield3 += sunburst(lambda x, y, hh: sp(x, y + 0.08, dish3(x, y + 0.08) + 0.03 + hh), 0.2, 'hand_L', n=12, gem=0.36, gmat=SUNGOLD)
for s in (1, -1):  # đôi cánh đúc xòe từ mặt trời
    for i in range(4):
        a = rad(62 - i * 24)
        l = 0.27 - i * 0.03
        p0, p1, p2 = [(s * (0.07 + cos(a) * l * t), 0.09 + sin(a) * l * t + 0.02 * t * t) for t in (0, 0.55, 1)]
        shield3.append(line3([p0, p1, p2], [0.018, 0.026, 0.002], SUNGOLD, 0.02, seg=5, n=4, flat=0.6))
    shield3.append(tube([sp(s * 0.36, 0.54, 0.0), sp(s * 0.41, 0.64, 0.0), sp(s * 0.42, 0.76, -0.02)], [0.03, 0.022, 0.002], SUNGOLD, 'hand_L', seg=5, n=4))
shield3 += [tube([sp(0, y, n) for y, n in ((-0.13, 0.07), (-0.1, 0.0), (0.1, 0.0), (0.13, 0.07))], [0.013, 0.014], LEATHER, 'hand_L', seg=5, n=6)]


# ---------- mảnh dùng chung cho hai bộ gọn hơn ----------
def patch(at, x0, x1, y0, y1, h, mat, w, nu=3, nv=3):
    """Miếng vải may đè lên mặt cong: at(x, y, h) đặt điểm."""
    p = grid(nu, nv, lambda u, v: at(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, h), mat, 'chest')
    p.weights = [w(v) if callable(w) else {w: 1.0} for v in p.verts]
    return p


def helm_of(rows, mat, eye, half, snout_pow=6, nh=24):
    """Mũ kín tròn xoay: rows = (u, ngang, trước, sau, tâm f, mõm); eye = hai hàng của khe mắt, half = số cột mỗi bên."""
    def at(a, j, g=0.0):
        z, rx, rf, rb, c, sn = rows[j]
        k = cos(a)
        return C((sin(a) * (rx + g), c + k * ((rf if k > 0 else rb) + g) + sn * max(0, k) ** snout_pow, z))
    side = lambda i: min(i % nh, nh - i % nh)

    def fn(u, v):
        i, j = round(u * nh) % nh, round(v * (len(rows) - 1))
        return at(i / nh * 2 * pi, j, -0.018 if j in eye and side(i) <= half else 0.0)
    g = grid(nh, len(rows) - 1, fn, mat, 'head', closed=True)
    hole = [j * nh + i for j in (eye[0] - 1, *eye) for i in range(nh) if side(i) <= half and side(i + 1) <= half]
    return [Part(g.verts, [f for n, f in enumerate(g.faces) if n not in hole], mat, 'head'), Part(g.verts, [g.faces[n] for n in hole], SHADOW, 'head')], at


def ring_on(at, j, r, mat, a0=0, a1=360, step=20, g=0.003, seg=4):
    return tube([at(rad(a), j, g) for a in range(a0, a1 + 1, step)], [r, r], mat, 'head', seg=seg, n=(a1 - a0) // step)


def over_limbs(mat, trim, spikes):
    """Bọc lại ống tay, ống chân, đầu gối của thân chung cho khớp chất thép của bộ."""
    out = []
    for bone, t0, t1, rows in (('fore_R', 0.18, 0.97, [0.078, 0.074, 0.061, 0.075]), ('shin_R', 0.06, 0.93, [0.083, 0.092, 0.08, 0.069])):
        q, qf = cuff(bone, t0, t1, rows, mat, seg=10)
        out += [q, rim(qf, 0, 0.01, bone, trim, n=10, seg=4), rim(qf, 1, 0.01, bone, trim, n=10, seg=4)]
    out.append(ball((0.117, 0.064, 0.52), (0.08, 0.066, 0.088), mat, {'thigh_R': 0.5, 'shin_R': 0.5}, seg=8, rings=6))
    if spikes:
        out += [spike((0.117, 0.12, 0.5), (0.118, 0.19, 0.6), 0.03, trim, {'thigh_R': 0.5, 'shin_R': 0.5}, seg=4, n=2)]
        out += [spike((0.47 + i * 0.045, -0.06, 1.2 - i * 0.045), (0.5 + i * 0.045, -0.17, 1.24 - i * 0.045), 0.02, trim, 'fore_R', seg=4, n=2) for i in range(3)]
    return out


# ---------- bộ 1: Tu Sĩ Thập Tự ----------
# Lưới xích phủ áo vải trắng may chữ thập, khăn choàng có mũ trùm hạ sau gáy, mũ trụ đỉnh phẳng. Vải sẫm ăn thuốc nhuộm.
HABIT = soiled(material('habit', (0.1, 0.095, 0.09), (0.06, 0.056, 0.052), 0.93, bump='weave', scale=42, strength=0.55, edge=(0.2, 0.19, 0.18), edge_amt=0.6), 0.02, 0.42)
LINEN = soiled(material('linen', (0.46, 0.42, 0.34), (0.33, 0.29, 0.22), 0.94, bump='weave', scale=44, strength=0.5, edge=(0.66, 0.62, 0.53), edge_amt=0.4), 0.1, 0.62, dirt=(0.27, 0.23, 0.17))
OLDIRON = steel('oldiron', (0.19, 0.18, 0.172), (0.105, 0.096, 0.09), 0.42, dents=20, edge=(0.48, 0.46, 0.44), dirt=(0.075, 0.034, 0.015))
BRASS = steel('brass', (0.36, 0.235, 0.085), (0.21, 0.13, 0.045), 0.38, dents=36, edge=(0.66, 0.5, 0.25), dirt=(0.04, 0.035, 0.016))

smock_rows = [(1.0, 0.186, 0.148, 0.138, 0), (1.07, 0.172, 0.136, 0.128, 0), (1.14, 0.17, 0.138, 0.126, 0), (1.24, 0.186, 0.158, 0.134, 0), (1.34, 0.188, 0.158, 0.13, 0), (1.42, 0.17, 0.13, 0.12, 0), (1.49, 0.14, 0.1, 0.11, 0), (1.54, 0.115, 0.1, 0.1, 0)]
smock, sm = lathe(smock_rows, LINEN, W_BELLY, nu=22, lift=lambda a, v: 0.006 * sin(a * 7) * (1 - v))
armor1 = [smock]
armor1 += belt(LEATHER, BRASS, 0.034)
# Khăn choàng hai lớp.
mantle = cowl(HABIT, 0.31, 1.27, 0.04, nu=28)
for v in mantle.verts:  # vạt sau phủ ra ngoài áo choàng
    if v.y > 0:
        v.y *= 1 + 0.42 * min(1, max(0, (1.6 - v.z) / 0.2))
collar1, _ = lathe([(1.5, 0.15, 0.13, 0.15, -0.01), (1.555, 0.135, 0.13, 0.15, -0.012), (1.6, 0.118, 0.12, 0.13, 0.0)], HABIT, NK, nu=16)
armor1 += [mantle, collar1, ball((0, 0.158, 1.475), (0.032, 0.016, 0.032), BRASS, 'chest', seg=8, rings=5)]
for k in (1, -1):  # đĩa sắt che vai
    c, n = V((0.265 * k, 0.06, 1.42)), V((0.72 * k, 0.45, 0.52)).normalized()
    e1 = n.cross(V((0, 0, 1))).normalized()
    e2 = e1.cross(n)
    disc = grid(14, 3, lambda u, v: C(c + (e1 * cos(u * 2 * pi) + e2 * sin(u * 2 * pi)) * (0.02 + 0.085 * v) + n * (0.045 * (1 - v * v))), OLDIRON, {'clav_R' if k > 0 else 'clav_L': 0.6, 'arm_R' if k > 0 else 'arm_L': 0.4}, closed=True)
    w1 = {'clav_R' if k > 0 else 'clav_L': 0.6, 'arm_R' if k > 0 else 'arm_L': 0.4}
    armor1 += [disc, tube([C(c + (e1 * cos(i / 14 * 2 * pi) + e2 * sin(i / 14 * 2 * pi)) * 0.106) for i in range(15)], [0.01, 0.01], BRASS, w1, seg=4, n=14), ball(tuple(c + n * 0.05), (0.022, 0.022, 0.022), BRASS, w1, seg=6, rings=4)]
# Sách kinh đeo hông, xích và hai dải thư nguyện đóng sáp.
WH = coat_weights(75, 0.85)
armor1 += [bevel_box(C((0.27, 0.07, 0.86)), (0.06, 0.15, 0.19), LEATHER, WH, b=0.14), bevel_box(C((0.27, 0.07, 0.86)), (0.045, 0.156, 0.17), LINEN, WH, b=0.05), ball((0.303, 0.07, 0.86), (0.008, 0.028, 0.028), BRASS, WH, seg=6, rings=4),
           curve([(0.17, 0.09, 1.04), (0.235, 0.1, 1.0), (0.265, 0.09, 0.95)], [0.008, 0.008], BRASS, WH, seg=4, n=4)]
for i, (x, l) in enumerate(((-0.2, 0.3), (-0.24, 0.22))):
    ws = coat_weights(-55, 0.8)
    armor1 += [grid(1, 4, lambda u, v, x=x, l=l: C((x + (u - 0.5) * 0.045 - 0.03 * v, 0.155 - 0.05 * i + 0.012 * sin(v * 5 + i), 1.0 - v * l)), LINEN, ws), ball((x, 0.162 - 0.05 * i, 1.0), (0.02, 0.012, 0.02), CRIMSON, ws, seg=6, rings=4)]
armor1 += both(over_limbs(OLDIRON, BRASS, False))

helm1, h1 = helm_of([(1.555, 0.116, 0.142, 0.126, 0.014, 0.0), (1.6, 0.119, 0.152, 0.128, 0.016, 0.012), (1.67, 0.125, 0.158, 0.132, 0.018, 0.02), (1.722, 0.128, 0.155, 0.134, 0.018, 0.02), (1.724, 0.128, 0.155, 0.134, 0.018, 0.02), (1.746, 0.128, 0.153, 0.134, 0.018, 0.02),
                     (1.748, 0.128, 0.153, 0.134, 0.018, 0.02), (1.82, 0.124, 0.143, 0.13, 0.016, 0.008), (1.895, 0.117, 0.13, 0.122, 0.014, 0.0), (1.912, 0.1, 0.112, 0.104, 0.012, 0.0), (1.922, 0.01, 0.01, 0.01, 0.01, 0.0)], OLDIRON, (4, 5), 5, 10)
helm1 += [ring_on(h1, 8, 0.012, BRASS), ring_on(h1, 0, 0.012, BRASS), ring_on(h1, 3, 0.008, BRASS, -84, 84, 14), ring_on(h1, 6, 0.008, BRASS, -84, 84, 14),
          tube([h1(0, j, 0.006) for j in (0, 2, 3)], [0.011, 0.017, 0.02], BRASS, 'head', seg=4, n=4), tube([h1(0, j, 0.006) for j in (6, 7, 8)], [0.02, 0.017, 0.012], BRASS, 'head', seg=4, n=3),
          curve([(0, 0.13, 1.925), (0, 0.0, 1.934), (0, -0.1, 1.925)], [0.013, 0.013], BRASS, 'head', seg=4, n=3), curve([(-0.105, 0.012, 1.925), (0, 0.012, 1.934), (0.105, 0.012, 1.925)], [0.013, 0.013], BRASS, 'head', seg=4, n=3)]
helm1 += both([tube([h1(rad(x), 4, -0.012) + V((0, 0, 0.012)) for x in (12, 28, 44, 58)], [0.005, 0.0085, 0.0075, 0.003], LIGHT, 'head', seg=5, n=4)])
for k in (1, -1):
    for i in range(6):
        a = rad(k * (18 + i % 3 * 13))
        helm1.append(ellipsoid(h1(a, 1 if i < 3 else 2, 0.001), (0.008, 0.008, 0.009), SHADOW, 'head', seg=5, rings=3))


def haft():
    """Cán chung của bộ 1; đầu vũ khí là mảnh rời của từng bộ."""
    return [shaft([(0, 0, -0.2), (0, 0, 0.2), (0, 0, 0.62)], [0.019, 0.02, 0.023], OLDIRON, seg=7, n=5), shaft([(0, 0, -0.15), (0, 0, 0.0), (0, 0, 0.14)], [0.025, 0.027, 0.025], LEATHER, seg=7, n=5),
            ellipsoid(wp((0, 0, -0.22)), (0.036, 0.036, 0.036), BRASS, 'weapon', seg=8, rings=5), ellipsoid(wp((0, 0, 0.16)), (0.04, 0.04, 0.018), BRASS, 'weapon', seg=8, rings=4), ellipsoid(wp((0, 0, 0.6)), (0.05, 0.05, 0.026), BRASS, 'weapon', seg=8, rings=4)]


def round_shield():
    """Khiên tròn ván gỗ bịt sắt, thập tự đồng và núm giữa."""
    R = 0.43
    dm = lambda x, y: 0.085 - (x * x + y * y) * 0.42
    at = lambda r, a, h: sp(sin(a) * r, cos(a) * r, dm(sin(a) * r, cos(a) * r) + h)
    out = []
    for flip, mat, h in ((False, WOODEN, 0.0), (True, WOOD, -0.02)):
        for i in range(7):  # ván dọc, khe thật giữa các tấm
            x0, x1 = -R + i * 2 * R / 7 + 0.004, -R + (i + 1) * 2 * R / 7 - 0.004

            def fn(u, v, x0=x0, x1=x1):
                x = x0 + (x1 - x0) * (1 - u if flip else u)
                y = math.sqrt(max(0, R * R * 0.98 - x * x)) * (1 - 2 * v)
                return sp(x, y, dm(x, y) + h + (0.006 if 0 < u < 1 else 0) * (-1 if flip else 1) + 0.003 * (i % 2))
            out.append(grid(2, 5, fn, mat, 'hand_L'))
    out += [tube([at(R, i / 28 * 2 * pi, 0) for i in range(29)], [0.026, 0.026], OLDIRON, 'hand_L', seg=6, n=28), tube([at(R * 0.62, i / 24 * 2 * pi, 0.012) for i in range(25)], [0.01, 0.01], OLDIRON, 'hand_L', seg=4, n=24)]
    for i in range(4):  # nhánh thập tự loe đầu
        a = i * pi / 2
        q = [(0.09, 0.03), (0.26, 0.034), (0.4, 0.085)]
        v = [sp(sin(a) * r + cos(a) * w * s, cos(a) * r - sin(a) * w * s, dm(sin(a) * r, cos(a) * r) + 0.016) for r, w in q for s in (1, 0, -1)]
        for j in range(3):
            v[j * 3 + 1] = v[j * 3 + 1] + SN * 0.012
        out.append(Part(v, [(j * 3 + k, j * 3 + k + 1, j * 3 + k + 4, j * 3 + k + 3) for j in range(2) for k in range(2)], BRASS, 'hand_L'))
        out += [ellipsoid(at(R * 0.985, a + pi / 4 + x, 0.012), (0.02, 0.02, 0.02), BRASS, 'hand_L', seg=6, rings=4) for x in (-0.38, 0, 0.38)]
    prof = [(0.115, 0.012), (0.1, 0.05), (0.06, 0.085), (0.0, 0.1)]
    boss = grid(14, 3, lambda u, v: at(prof[round(v * 3)][0], u * 2 * pi, prof[round(v * 3)][1]), OLDIRON, 'hand_L', closed=True)
    out += [boss, tube([at(0.118, i / 14 * 2 * pi, 0.014) for i in range(15)], [0.012, 0.012], BRASS, 'hand_L', seg=4, n=14), ellipsoid(at(0, 0, 0.1), (0.026, 0.026, 0.026), LIGHT, 'hand_L', seg=8, rings=5)]
    return out + [tube([sp(0, y, n) for y, n in ((-0.13, 0.07), (-0.1, 0.0), (0.1, 0.0), (0.13, 0.07))], [0.013, 0.014], LEATHER, 'hand_L', seg=5, n=6)]


WOODEN = material('planks', (0.2, 0.115, 0.06), (0.11, 0.06, 0.032), 0.8, bump='crack', scale=16, strength=0.7, edge=(0.36, 0.24, 0.14), edge_amt=0.7)


# ---------- bộ 2: Kỵ Sĩ Gô Tích ----------
# Thép nhuộm đen gờ sáng, mũ mõm nhọn có đôi sừng và chùm lông đuôi ngựa, vai xếp gai, cổ lông thú, áo choàng rách.
NIGHT = steel('night', (0.075, 0.078, 0.09), (0.04, 0.042, 0.05), 0.27, dents=16, edge=(0.46, 0.48, 0.53), dirt=(0.05, 0.032, 0.02), scratch=1.0)
BRONZE = steel('bronze', (0.34, 0.17, 0.065), (0.19, 0.09, 0.032), 0.34, dents=34, edge=(0.68, 0.43, 0.2), dirt=(0.03, 0.036, 0.026))
SHROUD = soiled(material('shroud', (0.105, 0.098, 0.1), (0.055, 0.05, 0.053), 0.9, bump='weave', scale=38, strength=0.55, edge=(0.2, 0.19, 0.2), edge_amt=0.7), 0.0, 0.34)
FUR = material('fur', (0.38, 0.34, 0.29), (0.23, 0.2, 0.165), 0.97, bump='crack', scale=60, strength=0.7, edge=(0.6, 0.56, 0.5), edge_amt=0.6)

breast2, b2 = lathe([(1.18, 0.162, 0.128, 0.122, 0), (1.24, 0.188, 0.17, 0.134, 0), (1.32, 0.206, 0.2, 0.142, 0), (1.4, 0.206, 0.186, 0.14, 0), (1.47, 0.18, 0.138, 0.126, 0), (1.53, 0.128, 0.104, 0.104, 0)], NIGHT, 'chest', nu=26, keel=0.05)
belly2, l2 = lathe([(1.0, 0.18, 0.142, 0.134, 0), (1.045, 0.17, 0.132, 0.124, 0), (1.05, 0.177, 0.14, 0.13, 0), (1.095, 0.162, 0.128, 0.118, 0), (1.1, 0.17, 0.136, 0.125, 0), (1.145, 0.158, 0.128, 0.116, 0), (1.15, 0.166, 0.136, 0.123, 0), (1.21, 0.164, 0.134, 0.12, 0)], NIGHT, W_BELLY, nu=20, keel=0.02)
neck2, n2 = lathe([(1.48, 0.178, 0.146, 0.142, 0), (1.525, 0.13, 0.12, 0.118, 0), (1.59, 0.118, 0.126, 0.114, 0.01), (1.635, 0.13, 0.16, 0.124, 0.016)], NIGHT, NK, nu=18, keel=0.03)
armor2 = [breast2, belly2, neck2, rim(b2, 0, 0.014, 'chest', BRONZE, n=26), rim(n2, 0, 0.012, NK, BRONZE, n=18, seg=4), rim(n2, 1, 0.011, NK, BRONZE, n=18, seg=4)]
on2 = lambda x, y, h: C((x, math.sqrt(max(0.02, 1 - (x / 0.206) ** 2)) * (0.2 - (abs(y) / 0.14) ** 2 * 0.03) + 0.05 * max(0, 1 - (x / 0.206) ** 2) ** 5 + h, 1.335 + y))
for k in (1, -1):  # sườn giáp gờ tỏa như cánh quạt
    armor2 += [tube([on2(k * x0, -0.1, 0.004), on2(k * (x0 + x1) / 2, 0.02, 0.005), on2(k * x1, y1, 0.004)], [0.004, 0.0085, 0.003], BRONZE, 'chest', seg=4, n=5) for x0, x1, y1 in ((0.02, 0.05, 0.12), (0.035, 0.1, 0.105), (0.05, 0.145, 0.075))]
armor2 += [ball((0, 0.262, 1.385), (0.026, 0.018, 0.038), LIGHT, 'chest', seg=8, rings=5)] + [tube([on2(sin(a) * 0.05, 0.05 + cos(a) * 0.068, 0.006) for a in [i / 10 * 2 * pi for i in range(11)]], [0.009, 0.009], BRONZE, 'chest', seg=4, n=10)]
armor2 += belt(LEATHER, BRONZE, 0.045)


def lames(tiers, spans, n=12):
    """Váy giáp nhiều tầng lá thép."""
    out = []
    for i in range(tiers):
        z0, z1, g = 1.03 - i * 0.075, 0.935 - i * 0.075, 0.034 + i * 0.012
        for a0, a1 in spans:
            def lame(u, v, z0=z0, z1=z1, g=g, a0=a0, a1=a1):
                return C(coat_point(a0 + (a1 - a0) * u, z0 + (z1 - z0) * v - 0.014 * sin(u * 6 * pi) ** 2 * v, g + 0.02 * v))
            wl = lambda u, v, p, a0=a0, a1=a1: coat_weights(a0 + (a1 - a0) * u, min(p.z, 0.97))
            out += [grid(n, 1, lame, NIGHT, wl), tube([lame(j / n, 1) for j in range(n + 1)], [0.007, 0.007], BRONZE if i == tiers - 1 else NIGHT, lambda u, v, p, a0=a0, a1=a1: coat_weights(a0 + (a1 - a0) * v, 0.9), seg=4, n=n)]
    return out


rng = random.Random(11)
fur = []
for ring_i, (n, rr, z0) in enumerate(((19, 0.21, 1.5), (15, 0.165, 1.55))):  # cổ lông thú: chùm lệch hướng, dài ngắn khác nhau
    for i in range(n):
        a = rad(52 + (i + rng.uniform(-0.35, 0.35)) / (n - 1) * 256)
        l, tw = rng.uniform(0.12, 0.2), rng.uniform(-0.5, 0.5)
        b = V((sin(a) * rr, cos(a) * rr * 0.86 - 0.02, z0 + rng.uniform(-0.015, 0.015)))
        d = V((sin(a + tw), cos(a + tw), rng.uniform(-0.75, 0.1))).normalized()
        fur.append(curve([b - d * 0.03, b + d * l * 0.5 + V((0, 0, 0.03)), b + d * l], [0.03, 0.036, 0.003], FUR, 'chest', seg=5, n=3, flat=0.7))


def spaulder(k):
    """Vai gô tích: năm lá xếp; ba gai cong là mảnh rời."""
    out, thorns = [], []
    for i in range(5):
        c, tilt, g = V((0.215 + i * 0.034, -0.012, 1.5 - i * 0.048)), rad(8 + i * 18), k * (1.12 - i * 0.075)

        def dome(u, v, c=c, tilt=tilt, g=g):
            a, b = u * 2 * pi, 0.1 + v * 1.28
            x, y, z = sin(b) * cos(a) * 0.118 * g, sin(b) * sin(a) * 0.162 * g, cos(b) * 0.1 * g
            return C((c.x + x * cos(tilt) + z * sin(tilt), c.y + y, c.z + z * cos(tilt) - x * sin(tilt)))
        w = {'clav_R': 1.0} if i == 0 else {'clav_R': 0.5, 'arm_R': 0.5} if i < 3 else 'arm_R'
        out += [grid(12, 4 if i == 0 else 2, dome if i == 0 else lambda u, v, d=dome: d(u, 0.45 + v * 0.55), NIGHT, w, closed=True), rim(dome, 1.0, 0.008, w, BRONZE if i % 2 == 0 else NIGHT, n=14, seg=4)]
    for f, h, r in ((0.075, 0.17, 0.026), (-0.012, 0.25, 0.032), (-0.1, 0.19, 0.026)):
        thorns.append(curve([(0.25, f, 1.575), (0.31 * k ** 0.3, f * 1.25, 1.62 + h * 0.4 * k), (0.315, f * 1.35 - 0.02, 1.61 + h * k)], [r * k, r * 0.75 * k, 0.002], BRONZE, 'clav_R', seg=6, n=5))
    return out, thorns


(padR, thornR), (padL, thornL) = spaulder(1.0), spaulder(1.2)
armor2 += padR + [q.mirrored() for q in padL] + both(over_limbs(NIGHT, BRONZE, True))
helm2, h2 = helm_of([(1.565, 0.1, 0.112, 0.108, 0.012, 0.02), (1.605, 0.107, 0.125, 0.114, 0.016, 0.07), (1.655, 0.115, 0.132, 0.121, 0.02, 0.125), (1.705, 0.12, 0.136, 0.129, 0.02, 0.075), (1.707, 0.12, 0.136, 0.129, 0.02, 0.075), (1.736, 0.122, 0.138, 0.132, 0.02, 0.045),
                     (1.738, 0.13, 0.15, 0.137, 0.02, 0.05), (1.8, 0.128, 0.142, 0.138, 0.017, 0.02), (1.865, 0.108, 0.115, 0.12, 0.012, 0.01), (1.925, 0.068, 0.07, 0.078, 0.006, 0.0), (1.985, 0.004, 0.004, 0.004, -0.01, 0.0)], NIGHT, (4, 5), 5, 5)
helm2 += [ring_on(h2, 6, 0.011, BRONZE, -100, 100, 10), ring_on(h2, 0, 0.011, BRONZE), tube([h2(0, j, 0.004) for j in (6, 7, 8, 9, 10)] + [h2(pi, j, 0.004) for j in (9, 8, 7)], [0.012, 0.016, 0.012], BRONZE, 'head', seg=5, n=12)]
helm2 += both([tube([h2(rad(x), 4, -0.008) + V((0, 0, 0.015)) for x in (8, 24, 42, 60)], [0.008, 0.013, 0.012, 0.004], LIGHT, 'head', seg=5, n=5)])
for k in (1, -1):
    helm2 += [tube([h2(rad(k * a), 1, 0.004), h2(rad(k * (a + 4)), 2, 0.002)], [0.005, 0.005], SHADOW, 'head', seg=4, n=1) for a in (16, 26, 36, 46)]
horns2 = both([curve([(0.115, 0.03, 1.8), (0.21, 0.0, 1.85), (0.265, -0.06, 1.97), (0.235, -0.12, 2.12), (0.17, -0.14, 2.22)], [0.036, 0.034, 0.027, 0.016, 0.002], BRONZE, 'head', seg=7, n=9),
               ball((0.125, 0.028, 1.8), (0.02, 0.046, 0.046), NIGHT, 'head', seg=8, rings=5)])
armor2 += helm2


def hilt():
    """Chuôi chung của bộ 2."""
    return [shaft([(0, 0, -0.24), (0, 0, 0.0), (0, 0, 0.15)], [0.02, 0.024, 0.022], LEATHER, seg=7, n=5), ellipsoid(wp((0, 0, -0.27)), (0.032, 0.045, 0.045), BRONZE, 'weapon', seg=8, rings=5), ellipsoid(wp((0, 0, 0.155)), (0.04, 0.05, 0.034), NIGHT, 'weapon', seg=8, rings=5)]


def cleaver():
    """Kiếm hành quyết: bản rộng, mũi vát, ba lỗ khoét sáng, chắn tay hình liềm; chuôi là hilt()."""
    rows = [(0.17, 0.062, 0.017), (0.24, 0.088, 0.017), (0.5, 0.093, 0.015), (0.95, 0.112, 0.012), (1.12, 0.118, 0.01)]
    verts = [wp((x * t, y * w, z)) for z, w, t in rows for x, y in ((0, 1), (1, 0.55), (1, -0.55), (0, -1), (-1, -0.55), (-1, 0.55))]
    verts += [wp((x * 0.004, y * 0.118 + 0.0, 1.12 + (0.13 if y > 0 else 0.03) * abs(x) + (0.15 if y > 0 else 0.035) * (1 - abs(x)))) for x, y in ((0, 1), (1, 0.55), (1, -0.55), (0, -1), (-1, -0.55), (-1, 0.55))]
    n = len(rows)
    out = [Part(verts, [(i * 6 + j, i * 6 + (j + 1) % 6, i * 6 + 6 + (j + 1) % 6, i * 6 + 6 + j) for i in range(n) for j in range(6)] + [tuple(range(n * 6, n * 6 + 6))], BLADE, 'weapon')]
    for s in (1, -1):
        out.append(Part([wp((s * (0.0185 - 0.004 * i / 3), y * k, z)) for i, (z, y) in enumerate(((0.26, 0.012), (0.4, 0.022), (0.72, 0.016), (0.9, 0.003))) for k in (1, -1)], [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(3)], NIGHT, 'weapon'))
        for z, r in ((0.33, 0.012), (0.42, 0.015), (0.52, 0.012)):
            out.append(ellipsoid(wp((s * 0.017, 0, z)), (0.005, r, r * 1.8), LIGHT, 'weapon', seg=6, rings=4))
        out += [shaft([(0, s * 0.02, 0.15), (0, s * 0.12, 0.13), (0, s * 0.18, 0.2), (0, s * 0.165, 0.3)], [0.03, 0.03, 0.022, 0.002], BRONZE, seg=6, n=6)]
    return out


def tower_shield():
    """Khiên tháp: tấm cong chữ nhật cao, đỉnh ba chóp, gân giữa dày và đinh gai."""
    dm = lambda x, y: 0.1 - x * x * 1.5
    top = lambda x: 0.47 + (0.12 * max(0, 1 - abs(x) / 0.09) if abs(x) < 0.09 else 0.13 * max(0, (abs(x) - 0.17) / 0.12) ** 1.4)
    bot = lambda x: -0.56 - 0.05 * (1 - abs(x) / 0.29)

    def slab(k, h, nu, nv, mat, flip=False):
        def fn(u, v):
            x = (2 * u - 1) * 0.29 * (-1 if flip else 1)
            return sp(x * k, (top(x) * (1 - v) + bot(x) * v) * k, dm(x * k, 0) + h)
        return grid(nu, nv, fn, mat, 'hand_L')
    xs = [-0.29, -0.25, -0.21, -0.17, -0.09, -0.045, 0, 0.045, 0.09, 0.17, 0.21, 0.25, 0.29]
    loop = [(x, top(x)) for x in xs] + [(0.29, y) for y in (0.3, 0, -0.3)] + [(x, bot(x)) for x in reversed(xs[::2])] + [(-0.29, y) for y in (-0.3, 0, 0.3)] + [(xs[0], top(xs[0]))]
    pts = [sp(x, y, dm(x, y)) for x, y in loop]
    frame2 = Part([p + d for p in pts for d in (SN * 0.026, (sp(0, 0, dm(0, 0)) - p).normalized() * 0.036 + SN * 0.018, SN * -0.02)], [(i * 3 + a, i * 3 + b, i * 3 + 3 + b, i * 3 + 3 + a) for i in range(len(pts) - 1) for a, b in ((0, 1), (2, 0))], BRONZE, 'hand_L')
    out = [slab(0.985, -0.018, 6, 4, WOOD, True), slab(0.99, 0.0, 12, 6, NIGHT), frame2]
    ln = lambda q, r, mat, **k: tube([sp(x, y, dm(x, y) + 0.012) for x, y in q], r, mat, 'hand_L', **k)
    out += [ln([(0, 0.52), (0, 0.2), (0, -0.2), (0, -0.56)], [0.022, 0.036, 0.034, 0.014], NIGHT, seg=6, n=6), ln([(0, 0.5), (0, 0.2), (0, -0.2), (0, -0.54)], [0.006, 0.012, 0.012, 0.004], BRONZE, seg=4, n=6)]
    out[-1] = out[-1].moved(Matrix.Translation(SN * 0.03))
    for y in (0.3, -0.34):  # nẹp ngang đóng đinh gai
        out.append(ln([(-0.27, y), (-0.14, y), (0, y), (0.14, y), (0.27, y)], [0.02, 0.022, 0.02], BRONZE, seg=5, n=8, flat=0.8))
        for x in (-0.22, -0.11, 0.11, 0.22):
            b = sp(x, y, dm(x, y) + 0.018)
            out.append(tube([b, b + SN * 0.03, b + SN * 0.065], [0.018, 0.012, 0.001], BLADE, 'hand_L', seg=5, n=2))
    for s in (1, -1):  # ngọn lửa khắc hai bên gân
        out += [ln([(s * 0.05, y0), (s * (0.05 + w), y0 + 0.08), (s * (0.045 + w * 0.6), y0 + 0.2)], [0.008, 0.017, 0.002], BRONZE, seg=4, n=5, flat=0.6) for y0, w in ((-0.26, 0.15), (-0.14, 0.12), (-0.02, 0.09))]
    out += sunburst(lambda x, y, h: sp(x, y + 0.02, dm(x, y) + 0.05 + h), 0.1, 'hand_L', n=8, gem=0.45, gmat=BRONZE)
    return out + [tube([sp(0, y, n) for y, n in ((-0.13, 0.07), (-0.1, 0.0), (0.1, 0.0), (0.13, 0.07))], [0.013, 0.014], LEATHER, 'hand_L', seg=5, n=6)]


# ---------- mảnh rời: mỗi bộ một mũ, một lưng, một đầu vũ khí, một khiên ----------
# FLARE sáng trung tính để ăn đúng màu `glow` của từng bộ; ICE hơi tự sáng cho ra băng.
FLARE = material('flare', (0.3, 0.29, 0.27), (0.3, 0.29, 0.27), 0.4, strength=0.0, glow=0.6)
SOOT = steel('soot', (0.042, 0.036, 0.036), (0.022, 0.019, 0.02), 0.62, dents=14, edge=(0.075, 0.06, 0.052), dirt=(0.03, 0.016, 0.01), metal=0.45, sky=0.25)  # thép ám muội, không bắt trắng ánh trăng
COAL = material('coal', (0.09, 0.03, 0.014), (0.05, 0.016, 0.008), 0.7, bump='crack', scale=20, strength=0.4, glow=0.26)  # than hồng dịu: mảng rộng không cháy trắng
ICE = material('ice', (0.17, 0.38, 0.58), (0.06, 0.2, 0.38), 0.18, 0.1, bump='crack', scale=9, strength=0.4, edge=(0.6, 0.84, 1.0), edge_amt=0.7, glow=0.1)
GODSKIN = material('godskin', (0.36, 0.29, 0.36), (0.2, 0.14, 0.22), 0.6, bump='crack', scale=13, strength=0.7, edge=(0.6, 0.5, 0.58), edge_amt=0.6)
DEADSKIN = material('deadskin', (0.095, 0.062, 0.115), (0.035, 0.02, 0.05), 0.68, bump='crack', scale=17, strength=0.9, edge=(0.3, 0.2, 0.34), edge_amt=0.7)  # da thần sẫm: không cháy trắng dưới trăng
dome_n = lambda x, y: 0.09 - (x * x + y * y) * 0.4


def strap():
    return tube([sp(0, y, n) for y, n in ((-0.13, 0.07), (-0.1, 0.0), (0.1, 0.0), (0.13, 0.07))], [0.013, 0.014], LEATHER, 'hand_L', seg=5, n=5)


def hoop(at, r, mat, w, n=12, seg=4):
    """Vòng kín: at(a) cho điểm theo góc."""
    return tube([at(i / n * 2 * pi) for i in range(n + 1)], [r, r], mat, w, seg=seg, n=n)


def on_face(pts, r, mat, h=0.012, **k):
    """Đường nổi trên mặt khiên vồng nhẹ."""
    return tube([sp(x, y, dome_n(x, y) + h) for x, y in pts], r, mat, 'hand_L', **k)


def plaque(loop, mat, h=0.0, rings=2):
    """Mặt khiên theo đường viền bất kỳ (từ tâm nhìn thấy hết viền), có lưng gỗ."""
    n = len(loop)

    def fn(u, v):
        x, y = loop[round(u * n) % n]
        k = 0.02 + 0.98 * v
        return sp(x * k, y * k, dome_n(x * k, y * k) + h)
    face = grid(n, rings, fn, mat, 'hand_L', closed=True)
    rear = Part([v - SN * 0.024 for v in face.verts], face.faces, WOOD, 'hand_L')
    for p, sign in ((face, 1), (rear, -1)):
        a, b, c = (p.verts[i] for i in p.faces[n * (rings - 1)][:3])
        if (b - a).cross(c - a).dot(SN) * sign < 0:
            p.faces = [tuple(reversed(q)) for q in p.faces]
    return [face, rear]


def loop_rim(loop, r, mat, seg=5, h=0.0, k=1.0):
    q = [(x * k, y * k) for x, y in loop]
    return on_face(q + q[:1], [r, r], mat, h, seg=seg, n=len(q))


def mirror_loop(half):
    return half + [(-x, y) for x, y in reversed(half[1:-1])]


def shard(b, tip, r, mat, w, seg=5):
    """Tinh thể: thân lăng trụ hơi phình, đầu nhọn."""
    b, tip = V(b), V(tip)
    return tube([b, b.lerp(tip, 0.6), b.lerp(tip, 0.82), tip], [r * 0.7, r, r * 0.8, 0.002], mat, w, seg=seg, n=3)


def monk_hood(mat, rows, trim, cheek=0.06, nu=22, arch=0.0):
    """Mũ trùm khối cong thật: rows = (điểm trên (f, u), điểm dưới (f, u), nửa ngang, sống giữa, phần theo ngực), đi từ lòng mũ, qua miệng mũ (hàng 1), vòm sọ, tới chóp sau gáy.
    Hai bên miệng lùi về sau `cheek` nên nhìn ngang vẫn thấy mặt."""
    def fn(u, v):
        j = round(v * (len(rows) - 1))
        (f0, z0), (f1, z1), rx, ridge, _ = rows[j]
        a = u * 2 * pi
        sa, k = sin(a), cos(a)
        fold = 0.005 * sin(a * 7 + j * 0.9) * abs(sa) if j > 1 else 0
        return C((sa * (rx + fold) * (1 - arch * max(0, k) ** 1.5), (f0 + f1) / 2 + k * (f0 - f1) / 2 - cheek * abs(sa) ** 1.5 * max(0, 1 - max(0, j - 1) * 0.3), (z0 + z1) / 2 + k * (z0 - z1) / 2 + ridge * max(0, k) ** 6))
    w = lambda u, v, p: {'head': 1 - rows[round(v * (len(rows) - 1))][4], 'chest': rows[round(v * (len(rows) - 1))][4]}
    g = grid(nu, len(rows) - 1, fn, mat, w, closed=True)
    lining = Part(g.verts, g.faces[:nu], SHADOW, g.weights)
    g.faces = g.faces[nu:]
    return [g, lining, tube([fn(i / nu, 1 / (len(rows) - 1)) for i in range(nu + 1)], [0.0125, 0.0125], trim, 'head', seg=5, n=nu)]


def slat(c, size, mat, w='weapon'):
    """Thanh hộp trơn 12 tam giác cho khe than và đai nhỏ."""
    c, (x, y, z) = V(c), (q / 2 for q in size)
    v = [c + V((a * x, b * y, d * z)) for a in (-1, 1) for b in (-1, 1) for d in (-1, 1)]
    return Part(v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat, w)


def limb_wrap(mat, trim, k=1.0):
    """Bao tay và ủng riêng của bộ, trùm ra ngoài ống thép chung."""
    out = []
    for bone, t0, t1, rows in (('fore_R', 0.1, 0.99, [0.1 * k, 0.085, 0.069, 0.082]), ('shin_R', 0.02, 0.95, [0.103 * k, 0.1, 0.088, 0.077])):
        q, qf = cuff(bone, t0, t1, rows, mat, seg=9)
        out += [q, rim(qf, 0, 0.012, bone, trim, n=9, seg=4)]
    return out


def grave_kit():
    """Canh Mộ: mũ trùm nhọn, mặt nạ sắt, cây móc treo đèn sau vai; xẻng đào huyệt; nắp quan tài."""
    out = monk_hood(HABIT, [((0.075, 1.85), (0.06, 1.61), 0.092, 0.0, 0), ((0.165, 1.875), (0.118, 1.58), 0.115, 0.05, 0), ((0.13, 1.92), (0.09, 1.56), 0.137, 0.06, 0), ((0.06, 1.965), (0.04, 1.55), 0.15, 0.065, 0),
                            ((-0.03, 2.0), (-0.03, 1.55), 0.154, 0.06, 0), ((-0.12, 2.02), (-0.1, 1.575), 0.14, 0.03, 0), ((-0.21, 2.0), (-0.155, 1.65), 0.112, 0.025, 0), ((-0.295, 1.935), (-0.205, 1.72), 0.078, 0.015, 0),
                            ((-0.355, 1.83), (-0.275, 1.7), 0.05, 0.0, 0.2), ((-0.385, 1.7), (-0.33, 1.63), 0.031, 0.0, 0.5), ((-0.385, 1.545), (-0.365, 1.535), 0.008, 0.0, 0.7)], BRASS, 0.115, arch=0.45)
    out += [ball((0, 0.045, 1.72), (0.088, 0.09, 0.125), OLDIRON, 'head', seg=10, rings=7), curve([(0, 0.138, 1.79), (0, 0.152, 1.71), (0, 0.128, 1.63)], [0.008, 0.014, 0.006], BRASS, 'head', seg=4, n=4)]
    out += both([ball((0.036, 0.128, 1.745), (0.02, 0.014, 0.012), FLARE, 'head', seg=7, rings=4)])
    c = (-0.44, 0.1)
    out += [curve([(-0.13, -0.25, 0.78), (-0.17, -0.27, 1.5), (-0.24, -0.29, 2.05), (-0.31, -0.2, 2.34), (-0.4, -0.02, 2.36), (*c, 2.24)], [0.02, 0.022, 0.02, 0.018, 0.016, 0.01], WOODEN, 'chest', seg=6, n=13),
            curve([(*c, 2.25), (*c, 2.16)], [0.008, 0.008], OLDIRON, 'chest', seg=4, n=1), curve([(*c, 2.2), (*c, 2.15), (*c, 2.1)], [0.01, 0.04, 0.09], OLDIRON, 'chest', seg=6, n=3),
            curve([(*c, 1.86), (*c, 1.83)], [0.082, 0.07], OLDIRON, 'chest', seg=6, n=1), ball((*c, 1.975), (0.056, 0.056, 0.1), FLARE, 'chest', seg=8, rings=5)]
    out += [curve([(c[0] + sin(a) * 0.08, c[1] + cos(a) * 0.08, 2.1), (c[0] + sin(a) * 0.076, c[1] + cos(a) * 0.076, 1.85)], [0.009, 0.009], OLDIRON, 'chest', seg=4, n=1) for a in [i * pi / 3 for i in range(6)]]
    # Lưng áo người đào huyệt: bia mộ có đèn, hai xẻng chéo, miếng vá, vết xé khâu chằng, bùn từ gấu.
    B = Back(dyed('cape_grave', (0.1, 0.095, 0.09), (0.055, 0.05, 0.046), scale=26, strength=0.8, mud=(0.1, 0.66)), 0.14, 0.13, 1.06, amp=0.05, waves=2.6, cut=lambda e: 1 - 0.05 * sin(e * 5))
    c = B.c
    c.damask('cross', 0.115, 0.4)
    c.shade(c.cover(c.z - 1.12), 0.45), B.side(0.03, 0.009, FLAX), B.hemline(0.05, 0.006, FLAX)
    for k in (1, -1):  # xẻng bắt chéo sau bia
        c.line([(-k * 0.2, 0.5), (k * 0.17, 1.02)], [0.012, 0.012], IVOR, smooth=False)
        c.fill([(-k * 0.17, 0.545), (-k * 0.235, 0.52), (-k * 0.262, 0.44), (-k * 0.235, 0.39), (-k * 0.175, 0.42), (-k * 0.14, 0.49)], STEELY, both=False)
        c.line([(k * 0.13, 1.045), (k * 0.21, 0.995)], [0.013, 0.013], IVOR, smooth=False)
    stone = [(-0.115, 0.57), (-0.115, 0.86), (-0.09, 0.94), (-0.045, 0.985), (0, 1.0), (0.045, 0.985), (0.09, 0.94), (0.115, 0.86), (0.115, 0.57)]
    c.put(c.area(stone), DARK, 0.4, 0.004), c.line(stone, [0.013, 0.013], FLAX, n=40)
    c.line([(-0.16, 0.56), (0.16, 0.56)], [0.018, 0.018], FLAX, smooth=False)
    c.line([(0, 0.92), (0, 0.67)], [0.012, 0.012], BRASSY, smooth=False), c.line([(-0.055, 0.86), (0.055, 0.86)], [0.012, 0.012], BRASSY, smooth=False)
    c.line([(0, 0.74), (0.01, 0.705), (-0.004, 0.67), (0, 0.63)], [0.003, 0.016, 0.026, 0.012], GLARE)
    c.patch(-0.16, 0.36, 0.15, 0.13, 12, 0.9), c.patch(0.2, 1.1, 0.12, 0.14, -14, -0.6), c.patch(0.2, 0.62, 0.09, 0.11, 8, 0.8)
    c.tear(0.1, 0.46, 0.2, 0.016, 0.12, FLAX), c.tear(-0.23, 0.92, 0.22, 0.014, -0.1, FLAX), c.stain(-0.05, 0.3, 0.12), c.stain(0.24, 0.32, 0.09, seed=4)
    out += B.parts
    # Tạp dề da của phu huyệt, tà áo ngắn te tua lộ ủng.
    parts, c = front(dyed('apron', (0.13, 0.075, 0.042), (0.075, 0.042, 0.025), 'hammer', 55, 0.4, 0.62, (0.3, 0.19, 0.11), (0.2, 0.75)), -44, 44, 0.33, 0.03, 0.046, 3, 14)
    c.damask('tuft', 0.05, -0.3)
    c.line([(-0.17, 0.4), (0.17, 0.4)], [0.007, 0.007], FLAX, smooth=False), c.line([(-0.155, 0.9), (-0.165, 0.4)], [0.006, 0.006], FLAX, smooth=False, both=True)
    c.shade(c.cover(c.area([(-0.115, 0.5), (0.115, 0.5), (0.11, 0.72), (-0.11, 0.72)])), 0.5), c.line([(-0.115, 0.72), (-0.115, 0.5), (0.115, 0.5), (0.115, 0.72), (-0.115, 0.72)], [0.006, 0.006], FLAX, smooth=False)
    c.fill([(-0.05, 0.53), (-0.05, 0.64), (-0.03, 0.675), (0, 0.69), (0.03, 0.675), (0.05, 0.64), (0.05, 0.53)], IVOR, 0.6), c.line([(0, 0.66), (0, 0.55)], [0.009, 0.009], DARK, smooth=False, edge=0), c.line([(-0.025, 0.63), (0.025, 0.63)], [0.009, 0.009], DARK, smooth=False, edge=0)
    c.tear(0.13, 0.86, 0.12, 0.01, 0.1, FLAX), c.stain(-0.08, 0.42, 0.07)
    skirts = parts + coat(HABIT, 48, 172, 0.34, 0.2, 0.03, 8, None, 14, 7) + coat(HABIT, 188, 312, 0.34, 0.2, 0.03, 8, None, 14, 7)
    tuck(skirts)
    out += skirts + both(boot(LEATHER, OLDIRON, 2.9, 0.235, 0.069, 0.125) + [rim(cuff('shin_R', 0.8, 0.95, [0.1, 0.092], LEATHER)[1], 0, 0.02, 'shin_R', WRAP, n=10, seg=5), curve([(0.085, 0.06, 0.11), (0.13, 0.075, 0.125), (0.185, 0.06, 0.11)], [0.009, 0.009], WRAP, 'foot_R', seg=4, n=4), curve([(0.082, 0.095, 0.09), (0.135, 0.105, 0.105), (0.19, 0.095, 0.09)], [0.009, 0.009], WRAP, 'foot_R', seg=4, n=4)])
    out += both(limb_wrap(LEATHER, WRAP))
    spade = [(0.62, 0.05), (0.66, 0.135), (0.8, 0.15), (0.93, 0.135), (1.04, 0.075), (1.1, 0.004)]
    pan = []
    for s in (1, -1):
        v = [wp((s * 0.007 + 0.05 * (abs(y) * w / 0.15) ** 2, y * w, z)) for z, w in spade for y in (-1, -0.5, 0, 0.5, 1)]
        f = [(i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5) for i in range(5) for j in range(4)]
        pan.append(Part(v, f if s > 0 else [tuple(reversed(q)) for q in f], OLDIRON, 'weapon'))
        cross = [wp((s * 0.013, y, z)) for y, z in ((0, 0.93), (0.012, 0.86), (0.045, 0.85), (0.012, 0.835), (0, 0.74), (-0.012, 0.835), (-0.045, 0.85), (-0.012, 0.86))]
        pan.append(Part(cross, [tuple(range(8))], FLARE, 'weapon'))
    pan += [shaft([(0.012, 0, 0.55), (0.012, 0, 0.72), (0.01, 0, 0.92)], [0.036, 0.026, 0.004], OLDIRON, seg=6, n=3), shaft([(0.05, -0.135, 0.66), (0.022, 0, 0.655), (0.05, 0.135, 0.66)], [0.014, 0.016, 0.014], BRASS, seg=4, n=4)]
    box = mirror_loop([(0, 0.54), (0.16, 0.54), (0.235, 0.38), (0.31, 0.22), (0.27, 0.0), (0.22, -0.28), (0.17, -0.6), (0, -0.6)])
    lid = plaque(box, WOODEN, rings=3) + [loop_rim(box, 0.026, OLDIRON, 6), loop_rim(box, 0.008, BRASS, 4, 0.012, 0.78), strap(), ellipsoid(sp(0, 0.18, 0.11), (0.03, 0.03, 0.03), FLARE, 'hand_L', seg=8, rings=5)]
    lid += [on_face([(0, 0.4), (0, 0.1), (0, -0.42)], [0.024, 0.03, 0.02], BRASS, seg=5, n=5, flat=0.7), on_face([(-0.17, 0.18), (0, 0.18), (0.17, 0.18)], [0.02, 0.028, 0.02], BRASS, seg=5, n=4, flat=0.7)]
    lid += [ellipsoid(sp(x * 0.93, y * 0.93, dome_n(x, y) + 0.012), (0.018, 0.018, 0.018), OLDIRON, 'hand_L', seg=5, rings=3) for x, y in box if abs(x) > 0.1]
    return out, pan + lid


def marrow_kit():
    """Tủy Lạnh: gạc xương trên mũ trụ, xương sườn ôm ngực, gai xương vai; chùy sọ; khiên sọ thú sừng băng."""
    antler = [curve([(0.1, 0.01, 1.87), (0.24, -0.03, 1.95), (0.37, -0.07, 2.13), (0.38, -0.12, 2.34), (0.27, -0.13, 2.52)], [0.036, 0.033, 0.028, 0.02, 0.003], BONE, 'head', seg=6, n=9)]
    for b, m, t in (((0.24, -0.03, 1.95), (0.3, 0.1, 2.03), (0.29, 0.22, 2.16)), ((0.35, -0.06, 2.08), (0.47, 0.0, 2.17), (0.52, 0.05, 2.32)), ((0.385, -0.1, 2.27), (0.47, -0.12, 2.38), (0.47, -0.12, 2.52))):
        antler.append(curve([b, m, t], [0.024, 0.02, 0.002], BONE, 'head', seg=5, n=4))
    ribs = [curve([(0.015, 0.195, 1.42 - i * 0.075), (0.12, 0.185, 1.41 - i * 0.075), (0.2, 0.08, 1.385 - i * 0.07), (0.19, -0.06, 1.4 - i * 0.07)], [0.016, 0.02, 0.017, 0.004], BONE, 'chest' if i < 2 else W_BELLY, seg=5, n=6) for i in range(4)]
    horns = [curve([(0.22 + i * 0.05, -0.02 - i * 0.03, 1.5 - i * 0.03), (0.33 + i * 0.07, -0.05 - i * 0.05, 1.62 - i * 0.05), (0.33 + i * 0.12, -0.09 - i * 0.06, 1.84 - i * 0.11)], [0.04, 0.034, 0.003], ICE if i == 1 else BONE, 'clav_R', seg=6, n=5) for i in range(3)]
    out = helm1 + both(antler + ribs + horns) + [curve([(0, 0.2, 1.46), (0, 0.205, 1.3), (0, 0.17, 1.14)], [0.024, 0.022, 0.012], BONE, 'chest', seg=5, n=4)]
    # Da thú xẻ đuôi én, sườn và sống thú đính phẳng; trên lưng là giàn xương thật gắn vào ngực nên không đụng vải.
    B = Back(dyed('cape_marrow', (0.12, 0.112, 0.105), (0.05, 0.045, 0.042), 'crack', 24, 0.8, edge=(0.26, 0.24, 0.22), mud=(0.0, 0.36)), 0.12, 0.11, 1.16, amp=0.06, waves=2.2, phase=1.9, cut=lambda e: 0.74 + 0.3 * abs(e) ** 0.8)
    c = B.c
    c.damask('tuft', 0.06, 0.6), c.shade(c.cover(0.045 - np.abs(c.x)), -0.6)
    for i in range(8):
        z, k = 1.14 - i * 0.085, 1 - i * 0.07
        if i < 6:
            c.line([(0.03, z), (0.12 * k, z + 0.03), (0.22 * k, z - 0.02), (0.235 * k, z - 0.085)], [0.012 * k, 0.015 * k, 0.012 * k, 0.003], IVOR, 1.0, both=True)
        c.fill([(0, z + 0.036 * k), (0.03 * k, z + 0.014), (0.062 * k, z + 0.004), (0.03 * k, z - 0.014), (0, z - 0.036 * k), (-0.03 * k, z - 0.014), (-0.062 * k, z + 0.004), (-0.03 * k, z + 0.014)], IVOR, 1.0, grain=0)
        c.put(0.008 * k - np.hypot(c.x, c.z - z), DARK, 0.2, 0)
    B.side(0.03, 0.007, FLAX), c.tear(0.2, 0.42, 0.18, 0.014, 0.1), c.tear(-0.24, 0.5, 0.16, 0.013, -0.1)
    for k in (1, -1):  # khâu dây gân hai bên
        for i in range(9):
            z = 1.1 - i * 0.09
            c.line([(k * (B.half(z) - 0.055), z), (k * (B.half(z) - 0.012), z + 0.02)], [0.005, 0.005], FLAX, smooth=False, twist=0)
    out += B.parts + B.fringe(9, BONE, 0.13, 0.018)
    for i in range(6):  # đốt sống lớn, mấu gai chĩa ra
        z, k = 1.47 - i * 0.075, 1 - i * 0.07
        y = -0.25 - 0.05 * sin(i / 5 * pi * 0.8)
        out += [ellipsoid(C((0, y, z)), (0.05 * k, 0.034, 0.034 * k), BONE, 'chest', seg=8, rings=5), curve([(0, y - 0.02, z), (0, y - 0.075 * k, z - 0.012), (0, y - 0.11 * k, z - 0.05)], [0.022 * k, 0.017 * k, 0.003], ICE if i % 2 else BONE, 'chest', seg=5, n=3)]
        if 0 < i < 5:
            out += both([curve([(0.03, y, z), (0.13, y - 0.02, z + 0.02), (0.235, -0.2, z - 0.01), (0.275, -0.1, z - 0.06)], [0.017 * k, 0.021 * k, 0.017 * k, 0.004], BONE, 'chest', seg=5, n=7)])
    out += both([ball((0.125, -0.285, 1.4), (0.085, 0.022, 0.075), BONE, 'chest', seg=9, rings=6), curve([(0.06, -0.3, 1.345), (0.12, -0.318, 1.4), (0.2, -0.29, 1.455)], [0.008, 0.017, 0.01], BONE, 'chest', seg=5, n=4)])  # xương bả
    # Khố vải hẹp vẽ sọ thú, hai bên là dải da dài ngắn khác nhau, xương ống treo hông.
    parts, c = front(dyed('loin', (0.34, 0.31, 0.25), (0.24, 0.21, 0.16), scale=30, strength=0.7, mud=(0.1, 0.5), dirt=(0.2, 0.16, 0.11)), -19, 19, 0.16, 0.13, 0.045, 4, 8)
    c.put(np.minimum(0.075 - np.abs(c.x), 0.16 - np.abs(c.z - 0.66)), DARK, 0.1, 0.004)
    c.fill([(0, 0.79), (0.045, 0.785), (0.06, 0.735), (0.045, 0.69), (0.026, 0.665), (0.02, 0.585), (0, 0.56), (-0.02, 0.585), (-0.026, 0.665), (-0.045, 0.69), (-0.06, 0.735), (-0.045, 0.785)], IVOR, 1.0, grain=0)
    c.fill([(0.012, 0.715), (0.043, 0.745), (0.04, 0.712), (0.02, 0.7)], HOLE, -0.5, 0, grain=0, both=True), c.fill([(0.004, 0.62), (0.012, 0.6), (0.004, 0.585)], HOLE, -0.5, 0, grain=0, both=True)
    c.line([(0.045, 0.785), (0.075, 0.82), (0.07, 0.87)], [0.012, 0.009, 0.002], IVOR, both=True)
    for i in range(5):
        c.line([(-0.06, 0.45 - i * 0.045), (0.06, 0.45 - i * 0.045)], [0.006, 0.006], DARK, smooth=False)
    PELT = dyed('pelt', (0.13, 0.115, 0.1), (0.05, 0.042, 0.036), 'crack', 38, 0.9, edge=(0.3, 0.27, 0.23), mud=(0.0, 0.3))
    skirts = list(parts)
    for a0, a1, hem in ((24, 58, 0.5), (54, 92, 0.36), (88, 128, 0.24), (124, 172, 0.3)):
        for s in (1, -1):
            skirts += coat(PELT, *((a0, a1) if s > 0 else (360 - a1, 360 - a0)), hem, 0.17, 0.03 + 0.008 * (a0 // 30 % 2), 5, None, 7, 6)
    tuck(skirts)
    out += skirts
    for a, z, l in ((38, 0.95, 0.24), (52, 0.95, 0.17)):
        q = lambda dz, a=a: C(coat_point(a, z - dz, 0.075))
        out += both([tube([q(0), q(0.05)], [0.006, 0.006], LEATHER, coat_weights(a, z), seg=4, n=1), tube([q(0.04), q(0.055), q(0.05 + l * 0.5), q(0.035 + l), q(0.05 + l)], [0.012, 0.024, 0.012, 0.024, 0.012], BONE, coat_weights(a, z - l / 2), seg=6, n=8)])
    # Ủng lông thú, ba vuốt xương ở mũi.
    out += both(boot(PELT, LEATHER, 2.4, 0.2, 0.07, 0.12) + [curve([(0.13 + x, 0.09, 0.05), (0.133 + x * 1.25, 0.14, 0.055), (0.134 + x * 1.4, 0.185, 0.012)], [0.02, 0.019, 0.002], BONE, 'foot_R', seg=5, n=4) for x in (-0.034, 0, 0.034)])
    bands = []
    for bone, ts, r in (('fore_R', (0.32, 0.62), 0.079), ('shin_R', (0.25, 0.5), 0.093)):  # xương sườn ôm cẳng tay, cẳng chân
        for i, t in enumerate(ts):
            _, qf = cuff(bone, t, t + 0.05, [r - 0.006 * i, r - 0.006 * i], BONE, seg=8)
            bands.append(rim(qf, 0, 0.018, bone, BONE, n=8, seg=4))
    out += both(bands)
    club = skull((0.625, 0.015, 1.865), 0.16, 'weapon', eyes=FLARE, tris=420, jaw=False)
    club += [shard(wp((sin(a) * 0.05, cos(a) * 0.05 - 0.02, 0.86)), wp((sin(a) * 0.19, cos(a) * 0.19 - 0.05, 1.03 - 0.03 * cos(a))), 0.032, ICE, 'weapon') for a in [i / 5 * 2 * pi + 0.6 for i in range(5)]]
    club += [shard(wp((0, 0, 0.88)), wp((0, -0.02, 1.16)), 0.04, ICE, 'weapon', 6), ellipsoid(wp((0, 0, 0.64)), (0.05, 0.05, 0.045), BONE, 'weapon', seg=8, rings=5)]
    face = mirror_loop([(0, 0.34), (0.1, 0.36), (0.2, 0.32), (0.27, 0.2), (0.25, 0.06), (0.17, -0.06), (0.12, -0.24), (0.13, -0.42), (0.08, -0.56), (0, -0.6)])
    beast = plaque(face, BONE, 0.03, rings=4) + [strap(), on_face([(0, 0.3), (0, 0.0), (0, -0.34)], [0.02, 0.034, 0.01], BONE, 0.04, seg=5, n=5)]
    for s in (1, -1):
        beast += [ellipsoid(sp(s * 0.135, 0.12, dome_n(0.135, 0.12) + 0.028), (0.06, 0.05, 0.05), SHADOW, 'hand_L', seg=8, rings=5), ellipsoid(sp(s * 0.13, 0.115, dome_n(0.13, 0.11) + 0.068), (0.024, 0.024, 0.024), FLARE, 'hand_L', seg=6, rings=4),
                  on_face([(s * 0.03, -0.36), (s * 0.05, -0.47)], [0.02, 0.012], SHADOW, 0.028, seg=5, n=2), on_face([(s * 0.05, 0.2), (s * 0.15, 0.235), (s * 0.26, 0.17)], [0.014, 0.03, 0.016], BONE, 0.04, seg=5, n=4),
                  tube([sp(s * 0.18, 0.3, 0.06), sp(s * 0.36, 0.33, 0.1), sp(s * 0.45, 0.5, 0.14), sp(s * 0.38, 0.68, 0.16)], [0.06, 0.05, 0.034, 0.003], ICE, 'hand_L', seg=6, n=7)]
        beast += [on_face([(s * (0.03 + 0.035 * i), -0.53 + 0.02 * i), (s * (0.032 + 0.04 * i), -0.64 + 0.03 * i)], [0.016, 0.002], BONE, 0.02, seg=4, n=2) for i in range(3)]
    return out, club + beast


TONIC = material('tonic', (0.42, 0.3, 0.07), (0.2, 0.13, 0.03), 0.2, bump='grain', scale=14, strength=0.2, edge=(0.9, 0.75, 0.35), edge_amt=0.5, glow=0.24)  # thuốc sẫm trong thủy tinh, hơi hắt sáng


def plague_kit():
    """Thầy Thuốc Dịch Hạch: mũ vành rộng, mặt nạ mỏ quạ, bình thuốc đeo lưng; chùy lồng thuốc; khiên tròn."""
    curl = lambda a: 0.018 * sin(a * 2 + 1) + 0.12 * sin(a) ** 4  # hai bên cuộn lên cho thấy mặt nạ
    brim = grid(24, 3, lambda u, v: C((sin(u * 2 * pi) * (0.11 + 0.2 * v), cos(u * 2 * pi) * (0.12 + 0.24 * v), 1.87 - 0.06 * v * v + curl(u * 2 * pi) * v * v)), HABIT, 'head', closed=True)
    under = Part([v - V((0, 0, 0.016)) for v in brim.verts], [tuple(reversed(f)) for f in brim.faces], LEATHER, 'head')
    rows = [(1.865, 0.125, 0.0), (1.93, 0.12, 0.0), (2.03, 0.108, -0.012), (2.12, 0.092, -0.04), (2.17, 0.06, -0.07), (2.165, 0.004, -0.085)]

    def crown(u, v):
        z, r, f = rows[round(v * 5)]
        return C((sin(u * 2 * pi) * r, cos(u * 2 * pi) * r + f, z))
    out = [brim, under, grid(14, 5, crown, HABIT, 'head', closed=True), hoop(lambda a: C((sin(a) * 0.128, cos(a) * 0.128, 1.9)), 0.017, BRASS, 'head', 14), hoop(lambda a: C((sin(a) * 0.31, cos(a) * 0.36, 1.803 + curl(a))), 0.01, LEATHER, 'head', 24),
           ball((0, 0.0, 1.73), (0.115, 0.125, 0.16), LEATHER, 'head', seg=12, rings=8), curve([(0, 0.08, 1.72), (0, 0.22, 1.7), (0, 0.34, 1.64), (0, 0.42, 1.55)], [0.085, 0.066, 0.042, 0.003], WRAP, 'head', seg=8, n=7),
           curve([(0, 0.17, 1.775), (0, 0.27, 1.745), (0, 0.4, 1.6)], [0.008, 0.01, 0.004], BRASS, 'head', seg=4, n=5), hoop(lambda a: C((sin(a) * 0.074, 0.18, 1.71 + cos(a) * 0.074)), 0.009, BRASS, 'head', 10)]
    axis, pin = C((1, 0, 0)), C((0, -0.1, 1.86))  # mũ hất ra sau gáy cho máy quay từ trên thấy mỏ quạ
    turn = Matrix.Rotation(math.radians(26), 3, axis)
    if (turn @ C((0, 1, 0))).z < 0:
        turn.transpose()
    for part in out[:5]:
        part.verts[:] = [turn @ (V(v) - pin) + pin for v in part.verts]
    out += both([ball((0.06, 0.108, 1.785), (0.034, 0.02, 0.034), FLARE, 'head', seg=8, rings=5), hoop(lambda a: C((0.06 + sin(a) * 0.037, 0.118, 1.785 + cos(a) * 0.037)), 0.011, BRASS, 'head', 8),
                 curve([(0.13, -0.24, 1.2), (0.17, 0.0, 1.55), (0.12, 0.17, 1.44), (0.09, 0.19, 1.2)], [0.02, 0.02], LEATHER, 'chest', seg=4, n=8, flat=0.5)])
    y = -0.3  # giá thuốc: bình bụng tròn bó nan đồng, bầu cổ cong, bó ống nghiệm trong bao da
    out += [curve([(0, y, 1.1), (0, y, 1.16), (0, y, 1.3), (0, y, 1.44), (0, y, 1.56), (0, y, 1.7)], [0.06, 0.125, 0.15, 0.125, 0.05, 0.043], TONIC, 'chest', seg=10, n=9), curve([(0, y, 1.69), (0, y, 1.77)], [0.036, 0.046], LEATHER, 'chest', seg=7, n=1), hoop(lambda a: C((sin(a) * 0.056, y + cos(a) * 0.056, 1.66)), 0.014, BRASS, 'chest', 9)]
    out += [curve([(sin(a) * 0.05, y + cos(a) * 0.05, 1.57), (sin(a) * 0.15, y + cos(a) * 0.15, 1.4), (sin(a) * 0.155, y + cos(a) * 0.155, 1.24), (sin(a) * 0.07, y + cos(a) * 0.07, 1.09)], [0.01, 0.014, 0.014, 0.012], BRASS, 'chest', seg=4, n=6) for a in [i / 6 * 2 * pi for i in range(6)]] + [hoop(lambda a: C((sin(a) * 0.158, y + cos(a) * 0.158, 1.3)), 0.013, BRASS, 'chest', 12)]
    out += [curve([(-0.2, y, 1.16), (-0.215, y, 1.25), (-0.21, y, 1.38), (-0.19, y - 0.02, 1.5), (-0.235, y - 0.03, 1.6)], [0.045, 0.082, 0.05, 0.026, 0.02], WOODEN, 'chest', seg=7, n=8), curve([(-0.235, y - 0.03, 1.59), (-0.255, y - 0.035, 1.64)], [0.017, 0.021], WRAP, 'chest', seg=6, n=1)]  # bầu gỗ
    out += [curve([(x, y + f, 1.2), (x + 0.004, y + f, h)], [0.03, 0.03], TONIC, 'chest', seg=6, n=1) for x, f, h in ((0.19, 0.03, 1.55), (0.235, -0.02, 1.48), (0.18, -0.045, 1.42))] + [curve([(x + 0.004, y + f, h - 0.005), (x + 0.006, y + f, h + 0.045)], [0.024, 0.029], LEATHER, 'chest', seg=5, n=1) for x, f, h in ((0.19, 0.03, 1.55), (0.235, -0.02, 1.48), (0.18, -0.045, 1.42))]
    out += [bevel_box(C((0.205, y - 0.01, 1.25)), (0.14, 0.15, 0.2), LEATHER, 'chest', b=0.22), curve([(-0.3, y + 0.02, 1.33), (-0.1, y - 0.12, 1.36), (0.1, y - 0.14, 1.33), (0.29, y - 0.05, 1.29)], [0.016, 0.016], LEATHER, 'chest', seg=4, n=8, flat=0.5)]
    # Áo khoác dài đuôi nhọn: dấu cách ly, đường may, túi, vết thuốc cháy.
    B = Back(dyed('cape_plague', (0.105, 0.1, 0.095), (0.062, 0.058, 0.053), scale=60, strength=0.4, mud=(0.0, 0.4)), 0.1, 0.02, 1.08, amp=0.04, waves=2.0, phase=0.0, cut=lambda e: 1.07 - 0.2 * abs(e))
    c = B.c
    c.damask('stripe', 0.045, -0.35), c.shade(c.cover(c.z - 1.1), -0.5)
    B.band(0.12, -0.5), B.side(0.03, 0.012, BRASSY), B.hemline(0.03, 0.01, BRASSY), B.hemline(0.12, 0.005, FLAX)
    c.line([(-0.24, 1.1), (0, 1.06), (0.24, 1.1)], [0.007, 0.007], FLAX), c.line([(0, 1.06), (0, 0.98)], [0.006, 0.006], FLAX, smooth=False)
    c.put(0.215 - np.hypot(c.x, c.z - 0.76), DARK, 0.2, 0.004), c.ring(0, 0.76, 0.21, 0.016, FLAX), c.ring(0, 0.76, 0.18, 0.005, FLAX)
    for s in (1, -1):
        c.line([(-s * 0.13, 0.9), (0, 0.76), (s * 0.13, 0.62)], [0.02, 0.024, 0.02], IVOR, 1.0)
        c.line([(s * 0.05, 0.52), (s * 0.05, 0.2)], [0.005, 0.005], FLAX, smooth=False)
        for i in range(4):
            c.put(0.013 - np.hypot(c.x - s * 0.085, c.z - (0.47 - i * 0.08)), BRASSY, 1.0, 0.005)
    c.line([(0, 0.86), (0.028, 0.79), (0, 0.72), (-0.028, 0.79), (0, 0.86)], [0.006, 0.006], GLARE)
    c.patch(0.21, 0.5, 0.12, 0.14, 10, 0.8, BRASSY), c.tear(-0.2, 0.48, 0.17, 0.014, 0.1, FLAX)
    for x, z, r, q in ((-0.12, 0.33, 0.05, 1), (0.14, 0.3, 0.035, 3), (-0.2, 1.0, 0.045, 5)):
        c.stain(x, z, r, 0.9, q)
    out += B.parts
    out.append(curve([(0.02, -0.3, 1.84), (0.2, -0.26, 1.9), (0.26, -0.05, 1.68), (0.17, 0.12, 1.57), (0.05, 0.2, 1.64)], [0.017, 0.017], LEATHER, {'chest': 0.5, 'head': 0.5}, seg=5, n=11))
    out += both(limb_wrap(HABIT, BRASS, 1.2))
    # Áo khoác kín tới cổ chân, cài khuy, bình thuốc thêu trên ngực tà, hai túi hộp.
    COATED = dyed('longcoat', (0.105, 0.1, 0.095), (0.062, 0.058, 0.053), scale=60, strength=0.4, mud=(0.0, 0.42))
    skirts = coat(COATED, 2, 172, 0.09, 0.0, 0.034, 6, None, 20, 9) + coat(COATED, 188, 364, 0.09, 0.0, 0.042, 6, None, 20, 9)
    c = Canvas(COATED)
    c.damask('stripe', 0.045, -0.35)
    c.line([(-0.4, 0.13), (0.4, 0.13)], [0.012, 0.012], BRASSY, smooth=False), c.line([(-0.4, 0.17), (0.4, 0.17)], [0.005, 0.005], FLAX, smooth=False)
    c.line([(-0.012, 0.98), (-0.012, 0.13)], [0.007, 0.007], FLAX, smooth=False)
    for i in range(6):
        c.put(0.016 - np.hypot(c.x - 0.022, c.z - (0.9 - i * 0.075 - (0.0 if i < 2 else 0.18))), BRASSY, 1.0, 0.006)
    flask = [(-0.018, 0.84), (-0.018, 0.775), (-0.058, 0.72), (-0.075, 0.665), (-0.058, 0.61), (-0.02, 0.59), (0.02, 0.59), (0.058, 0.61), (0.075, 0.665), (0.058, 0.72), (0.018, 0.775), (0.018, 0.84)]
    c.put(c.area([(-0.105, 0.56), (0.105, 0.56), (0.105, 0.87), (-0.105, 0.87)]), DARK, 0.25, 0.005), c.put(c.area(flask), HIDE, 0.6, 0.004), c.fill([(-0.066, 0.67), (0.066, 0.67), (0.052, 0.615), (0.018, 0.598), (-0.018, 0.598), (-0.052, 0.615)], GLARE, 0.7, 0)
    c.line(flask + flask[:1], [0.009, 0.009], BRASSY, n=40), c.line([(-0.035, 0.845), (0.035, 0.845)], [0.012, 0.012], BRASSY, smooth=False)
    for k in (1, -1):
        q = [(k * 0.145, 0.76), (k * 0.235, 0.76), (k * 0.235, 0.6), (k * 0.145, 0.6), (k * 0.145, 0.76)]
        c.shade(c.cover(c.area(q[:4])), 0.55), c.line(q, [0.006, 0.006], FLAX, smooth=False), c.line([q[0], (k * 0.19, 0.71), q[1]], [0.006, 0.006], FLAX, smooth=False)
    tuck(skirts)
    out += skirts + both(boot(SOOT, LEATHER, 6, 0.232, 0.055, 0.11) + [rim(cuff('shin_R', 0.75, 0.96, [0.083, 0.08], LEATHER)[1], v, 0.014, 'shin_R', LEATHER, n=10, seg=4) for v in (0, 0.5)] + [bevel_box(C((0.137, 0.075, 0.098)), (0.075, 0.03, 0.045), BRASS, 'foot_R', b=0.2), curve([(0.075, 0.035, 0.05), (0.132, 0.04, 0.122), (0.19, 0.035, 0.05)], [0.013, 0.013], LEATHER, 'foot_R', seg=4, n=5)])
    cage = [ellipsoid(wp((0, 0, 0.8)), (0.088, 0.088, 0.12), FLARE, 'weapon', seg=10, rings=7), shaft([(0, 0, 0.6), (0, 0, 0.68)], [0.05, 0.075], BRASS, seg=8, n=1), shaft([(0, 0, 0.9), (0, 0, 0.95), (0, 0, 1.12)], [0.08, 0.05, 0.003], BRASS, seg=8, n=3)]
    for i in range(6):
        x, y = sin(i * pi / 3), cos(i * pi / 3)
        cage += [shaft([(x * 0.06, y * 0.06, 0.66), (x * 0.13, y * 0.13, 0.79), (x * 0.07, y * 0.07, 0.93)], [0.013, 0.02, 0.012], OLDIRON, seg=5, n=5), shaft([(x * 0.125, y * 0.125, 0.79), (x * 0.2, y * 0.2, 0.81)], [0.02, 0.002], OLDIRON, seg=5, n=1)]
    return out, cage + round_shield()


def frost_kit():
    """Nữ Tu Băng Giá: khăn hồ cứng hai cánh xòe, mạng che dài, vai mọc băng; chùy tinh thể; khiên bông tuyết."""
    main = [(0.085, -0.02, 1.9), (0.17, -0.05, 1.96), (0.265, -0.1, 2.05), (0.325, -0.18, 2.19), (0.31, -0.27, 2.35), (0.245, -0.33, 2.5)]  # sừng băng cong ngược ra sau, khía vòng từng đốt
    antler = [curve(main, [0.05, 0.056, 0.042, 0.052, 0.038, 0.047, 0.033, 0.041, 0.027, 0.034, 0.02, 0.022, 0.002], ICE, 'head', seg=6, n=12)]
    antler += [shard(C(b), C(t), k, ICE, 'head', 4) for b, t, k in (((0.17, -0.05, 1.97), (0.26, 0.03, 2.13), 0.026), ((0.27, -0.11, 2.07), (0.41, -0.09, 2.2), 0.027), ((0.32, -0.18, 2.2), (0.43, -0.24, 2.37), 0.024), ((0.31, -0.25, 2.32), (0.28, -0.42, 2.42), 0.02))]
    antler.append(hoop(lambda a: C((0.1 + 0.012 * sin(a), -0.03 + sin(a) * 0.055, 1.915 + cos(a) * 0.055)), 0.013, SILVER, 'head', 8))
    out = monk_hood(HABIT, [((0.08, 1.85), (0.07, 1.62), 0.09, 0.0, 0), ((0.13, 1.878), (0.108, 1.585), 0.11, 0.0, 0), ((0.1, 1.915), (0.08, 1.565), 0.13, 0.0, 0), ((0.03, 1.94), (0.02, 1.55), 0.144, 0.0, 0),
                            ((-0.05, 1.93), (-0.04, 1.55), 0.147, 0.0, 0), ((-0.12, 1.885), (-0.09, 1.57), 0.132, 0.0, 0), ((-0.165, 1.8), (-0.13, 1.63), 0.096, 0.0, 0), ((-0.178, 1.715), (-0.172, 1.7), 0.01, 0.0, 0)], LINEN, 0.09)
    fall = [(1.945, 0.05, 0.02), (1.9, 0.125, 0.0), (1.8, 0.168, 0.0), (1.69, 0.168, 0.0), (1.61, 0.158, 0.0), (1.52, 0.19, -0.02), (1.38, 0.255, -0.04), (1.22, 0.3, -0.05)]  # mạng che: ôm sọ, thắt ở gáy, tỏa xuống vai

    def drape(u, v):
        j = round(v * 7)
        z, r, f = fall[j]
        a = (u - 0.5) * (3.3 - 0.9 * max(0, j - 4) / 3)
        r += 0.012 * sin(u * 34) * max(0, j - 2) / 5
        return C((sin(a) * r, f - cos(a) * r, z - 0.05 * max(0, j - 5) * (1 - abs(u - 0.5) * 2)))
    vw = lambda u, v, p: {'head': max(0.0, min(1.0, 1.9 - v * 2.2)), 'chest': min(1.0, max(0.0, v * 2.2 - 0.9))}
    veil = grid(12, 7, drape, HABIT, vw)
    band = tube([drape(i / 12, 1) for i in range(13)], [0.01, 0.01], ICE, 'chest', seg=4, n=12)
    pads = [shard(C(b), C(t), r, ICE, w) for b, t, r, w in (((0.22, 0.0, 1.5), (0.3, -0.02, 1.86), 0.05, 'clav_R'), ((0.26, 0.05, 1.48), (0.43, 0.08, 1.74), 0.042, 'clav_R'), ((0.26, -0.08, 1.48), (0.42, -0.16, 1.76), 0.044, 'clav_R'), ((0.3, 0.0, 1.44), (0.54, -0.02, 1.6), 0.038, 'arm_R'), ((0.2, 0.09, 1.5), (0.26, 0.17, 1.7), 0.03, 'clav_R'))]
    out += both([*antler, ball((0.037, 0.137, 1.745), (0.024, 0.014, 0.011), FLARE, 'head', seg=7, rings=4)] + pads)
    out += [veil, band, ball((0, 0.052, 1.725), (0.084, 0.098, 0.125), SILVER, 'head', seg=12, rings=8),
            curve([(0, 0.15, 1.77), (0, 0.166, 1.71), (0, 0.15, 1.69)], [0.006, 0.013, 0.008], SILVER, 'head', seg=5, n=3), ball((0, 0.148, 1.885), (0.02, 0.014, 0.03), FLARE, 'head', seg=6, rings=4)]
    # Vương miện băng ôm vòng quanh trán, ngả ra ngoài nên nhìn ngang vẫn là một vành.
    out += [shard(C((sin(a) * 0.105, cos(a) * 0.1 + 0.015, 1.905)), C((sin(a) * 0.19, cos(a) * 0.17 + 0.0, 2.06 + 0.15 * max(0, cos(a)) ** 2)), 0.024, ICE, 'head') for a in (-1.7, -1.13, -0.57, 0, 0.57, 1.13, 1.7)]
    # Áo dòng xếp ly nhuyễn, khăn trước thẳng thêu bông tuyết và băng leo.
    parts, c = front(dyed('scapular', (0.4, 0.4, 0.4), (0.3, 0.3, 0.31), scale=70, strength=0.35, rough=0.85, mud=(0.0, 0.4), dirt=(0.22, 0.25, 0.3)), -21, 21, 0.13, 0.0, 0.05, 2, 8)
    c.shade(c.cover(np.maximum(np.abs(c.x) - 0.07, 0.3 - c.z)), -0.3)
    c.flake(0, 0.66, 0.085, (0.05, 0.12, 0.24)), c.line([(0.078, 0.98), (0.092, 0.15)], [0.007, 0.007], FROST, smooth=False, both=True)
    for i in range(-3, 4):
        c.line([(i * 0.032, 0.14), (i * 0.032 + 0.004, 0.2), (i * 0.03, 0.27 + 0.05 * (i % 2))], [0.012, 0.009, 0.002], ((0.12, 0.26, 0.42), 0.1, 0.4, 0))
    ROBE = dyed('robe', (0.095, 0.095, 0.1), (0.06, 0.06, 0.065), scale=70, strength=0.35, mud=(0.0, 0.2), dirt=(0.12, 0.15, 0.19))
    R = Canvas(ROBE)
    R.shade(R.cover(0.2 - R.z), 0.7), R.line([(-0.5, 0.2), (0.5, 0.2)], [0.007, 0.007], FROST, smooth=False)
    skirts = parts + coat(ROBE, 17, 343, 0.055, 0.0, 0.03, 19, None, 58, 6)
    tuck(skirts)
    out += skirts + both(boot(SILVER, ICE, 1.5, 0.215, 0.05, 0.095) + [shard(C((0.133, 0.09, 0.07)), C((0.136, 0.15, 0.15)), 0.02, ICE, 'foot_R', 4)])
    out += both([shard(C((0.46 + 0.035 * i, -0.05, 1.2 - 0.04 * i)), C((0.56 + 0.03 * i, -0.13, 1.3 - 0.07 * i)), 0.024, ICE, 'fore_R', 4) for i in range(3)] + [shard(C((0.12 + x, 0.09, z)), C((0.125 + x * 2.6, 0.17, z + 0.15)), 0.026, ICE, 'shin_R', 4) for x, z in ((0, 0.42), (0.035, 0.33), (-0.03, 0.32))])
    # Áo choàng gấu liền: bông tuyết lớn, tuyết nhỏ rải rác, sương muối leo từ gấu và hai mép.
    B = Back(dyed('cape_frost', (0.095, 0.095, 0.1), (0.055, 0.055, 0.06), scale=64, strength=0.35, mud=(0.0, 0.14), dirt=(0.14, 0.18, 0.23)), 0.07, 0.02, 1.24, amp=0.052, waves=4.2, phase=2.2, cut=lambda e: 1.03 - 0.08 * e * e, nu=26)
    c = B.c
    c.damask('flake', 0.1, 0.75), c.shade(c.cover(0.26 - np.hypot(c.x, c.z - 0.76)), -0.45)
    c.flake(0, 0.76, 0.23), c.ring(0, 0.76, 0.262, 0.007, FROST)
    B.side(0.022, 0.013, FROST), B.hemline(0.03, 0.013, FROST)
    for i in range(17):  # sương mọc từ gấu
        x = (i / 16 - 0.5) * 1.8 * B.half(0.1)
        z, l = B.low(x) + 0.03, 0.1 + 0.13 * abs(sin(i * 2.3 + 1))
        c.line([(x, z), (x + 0.012 * sin(i), z + l * 0.5), (x + 0.02 * sin(i * 1.7), z + l)], [0.018, 0.011, 0.002], FROST)
        if i % 2:
            c.line([(x + 0.045, z + l * 0.75), (x + 0.008, z + l * 0.4)], [0.002, 0.007], FROST, smooth=False), c.line([(x - 0.045, z + l * 0.8), (x + 0.004, z + l * 0.45)], [0.002, 0.007], FROST, smooth=False)
    for i in range(7):
        z = 0.4 + i * 0.11
        c.line([(B.half(z) - 0.02, z), (B.half(z) - 0.055, z + 0.03), (B.half(z) - 0.1 - 0.03 * (i % 2), z + 0.035)], [0.01, 0.007, 0.002], FROST, both=True)
    out += B.parts + B.fringe(11, ICE, 0.05, 0.016)
    star = [shard(wp((0, 0, 0.62)), wp((0, 0, 1.18)), 0.062, ICE, 'weapon', 6), ellipsoid(wp((0, 0, 0.74)), (0.052, 0.052, 0.07), FLARE, 'weapon', seg=8, rings=5)]
    star += [shard(wp((sin(i * pi / 3) * 0.03, cos(i * pi / 3) * 0.03, 0.76)), wp((sin(i * pi / 3) * 0.21, cos(i * pi / 3) * 0.21, 0.92 if i % 2 else 0.82)), 0.034, ICE, 'weapon') for i in range(6)]
    hexa = [(sin(i * pi / 6) * (0.27 if i % 2 else 0.235), cos(i * pi / 6) * (0.27 if i % 2 else 0.235)) for i in range(12)]
    flake = plaque(hexa, SILVER) + [strap(), loop_rim(hexa, 0.018, ICE), ellipsoid(sp(0, 0, 0.1), (0.06, 0.06, 0.06), FLARE, 'hand_L', seg=8, rings=6)]
    for i in range(6):  # sáu nhánh tuyết, mỗi nhánh hai răng
        a, l = i * pi / 3, 0.58 if i % 3 == 0 else 0.47
        q = lambda r, t, a=a: (sin(a) * r + cos(a) * t, cos(a) * r - sin(a) * t)
        flake.append(on_face([q(0.06, 0), q(l * 0.6, 0), q(l * 0.84, 0), q(l, 0)], [0.026, 0.044, 0.034, 0.002], ICE, 0.03, seg=5, n=5, flat=0.7))
        flake += [on_face([q(r, 0), q(r + 0.05, s * w * 0.6), q(r + 0.1, s * w)], [0.02, 0.022, 0.002], ICE, 0.028, seg=4, n=2) for s in (1, -1) for r, w in ((0.24, 0.13), (0.34, 0.09))]
    return out, star + flake


def crescent(at, r0, bite, mat, edge, bone, thick, n, open_deg):
    """Trăng khuyết hở phía trên trong mặt at(x, y, h): vành ngoài r0, chỗ dày nhất dày `bite`."""
    A = [rad(open_deg + (360 - 2 * open_deg) * i / n) for i in range(n + 1)]
    inner = [r0 - bite * max(0.0, sin(i / n * pi)) ** 0.9 for i in range(n + 1)]
    out = []
    for s in (1, -1):
        v = [at(sin(a) * r, cos(a) * r, s * h) for a, q in zip(A, inner) for r, h in ((r0, 0.0), ((r0 + q) / 2, thick), (q, 0.0))]
        f = [(i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3) for i in range(n) for j in range(2)]
        a, b, c = (v[i] for i in f[n][:3])
        if (b - a).cross(c - a).dot(at(0, 0, 1) - at(0, 0, 0)) * s < 0:
            f = [tuple(reversed(q)) for q in f]
        out.append(Part(v, f, mat, [bone(p) for p in v] if callable(bone) else bone))
    return out + [tube([at(sin(a) * r0, cos(a) * r0, 0) for a in A], [0.004, 0.014, 0.017, 0.014, 0.004], edge, bone, seg=4, n=n),
                  tube([at(sin(a) * q, cos(a) * q, 0) for a, q in list(zip(A, inner))[1:-1]], [0.003, 0.01, 0.012, 0.01, 0.003], FLARE, bone, seg=4, n=n - 2)]


def blood_kit():
    """Huyết Nguyệt: trăng khuyết dựng trên mũ, cổ lông thú, gai vai; kiếm hành quyết; khiên trăng khuyết."""
    out = fur + thornR + [q.mirrored() for q in thornL]
    moonhat = lambda x, y, h: C((x, 0.05 - y * 0.2 + h, 2.1 + y))
    out += crescent(moonhat, 0.3, 0.17, BRONZE, BRONZE, 'head', 0.022, 20, 38)
    # Giá đỡ: ngàm đồng úp trên chóp mũ, hai càng ôm từ thái dương lên lưng trăng, đinh chốt.
    out += [curve([(0, 0.04, 1.8), (0, 0.075, 1.88), (0, 0.09, 1.98)], [0.075, 0.066, 0.034], BRONZE, 'head', seg=7, n=4), ball((0, 0.15, 1.9), (0.028, 0.022, 0.028), FLARE, 'head', seg=8, rings=5), curve([(0, -0.09, 1.93), (0, -0.05, 1.99), (0, 0.06, 1.97)], [0.03, 0.026, 0.03], BRONZE, 'head', seg=6, n=5)]
    out += both([curve([(0.122, 0.02, 1.76), (0.165, 0.03, 1.82), (0.185, 0.06, 1.89), (0.16, 0.085, 1.94)], [0.02, 0.028, 0.024, 0.02], BRONZE, 'head', seg=6, n=6), ball((0.125, 0.02, 1.765), (0.02, 0.036, 0.036), BRONZE, 'head', seg=7, rings=4), ball((0.163, 0.082, 1.93), (0.03, 0.03, 0.03), BRONZE, 'head', seg=6, rings=4)])
    # Áo choàng rách nát: trăng khuyết rỉ máu, ba vết vuốt, gai leo hai mép.
    B = Back(dyed('cape_blood', (0.105, 0.098, 0.1), (0.055, 0.05, 0.053), scale=38, mud=(0.0, 0.34)), 0.05, 0.22, 1.42, amp=0.062, waves=3.7, phase=1.1, nu=26)
    c = B.c
    c.damask('drop', 0.105, 0.5), B.band(0.13, -0.6), c.shade(c.cover(0.27 - np.hypot(c.x, c.z - 0.86)), -0.55)
    disc = np.minimum(0.21 - np.hypot(c.x, c.z - 0.86), np.hypot(c.x, c.z - 0.925) - 0.165)
    c.put(disc, BRONZ, 1.0, 0.008, 0.03, 0.5 + 0.5 * np.sin(np.arctan2(c.x, c.z - 0.86) * 60)), c.ring(0, 0.86, 0.245, 0.006, BRONZ)
    for x, z, l, w in ((-0.12, 0.7, 0.2, 0.011), (-0.05, 0.665, 0.13, 0.009), (0.015, 0.66, 0.31, 0.014), (0.075, 0.675, 0.16, 0.01), (0.14, 0.715, 0.25, 0.011)):  # máu chảy từ trăng
        c.line([(x, z), (x + 0.004, z - l * 0.6), (x, z - l)], [w * 0.5, w * 0.6, w * 1.3], GLARE, 1.0, twist=0)
    B.side(0.035, 0.009, BRONZ), B.hemline(0.03, 0.006, BRONZ)
    for i in range(9):  # gai
        z = 0.32 + i * 0.105
        c.line([(B.half(z) - 0.035, z), (B.half(z) - 0.07, z + 0.03), (B.half(z) - 0.085, z + 0.075)], [0.013, 0.009, 0.002], BRONZ, both=True)
    for i in range(3):
        c.tear(0.19 + i * 0.062, 0.52 - i * 0.025, 0.3, 0.016, -0.35)
    c.tear(-0.27, 0.6, 0.24, 0.015, 0.15)
    parts, c = front(dyed('tasset_blood', (0.105, 0.098, 0.1), (0.055, 0.05, 0.053), scale=38, mud=(0.0, 0.34)), -19, 19, 0.2, 0.17, 0.036, 5, 8)
    c.put(np.minimum(0.068 - np.hypot(c.x, c.z - 0.68), np.hypot(c.x, c.z - 0.705) - 0.053), BRONZ, 1.0, 0.007, 0.02), c.line([(0, 0.6), (0, 0.45)], [0.005, 0.012], GLARE, twist=0), c.line([(0.075, 0.98), (0.085, 0.3)], [0.008, 0.008], BRONZ, smooth=False, both=True)
    skirts = lames(4, ((16, 172), (188, 344))) + parts + coat(SHROUD, 20, 174, 0.1, 0.2, 0.028, 10, None, 16, 8) + coat(SHROUD, 186, 340, 0.1, 0.2, 0.028, 10, None, 16, 8)
    tuck(skirts)
    out += B.parts + skirts + both(boot(NIGHT, BRONZE, 1.7, 0.225, 0.06, lames=7) + [curve([(0.134 + x, 0.1, 0.035), (0.137 + x * 1.3, 0.165, 0.06), (0.138 + x * 1.5, 0.215, 0.012)], [0.02, 0.018, 0.002], BRONZE, 'foot_R', seg=5, n=4) for x in (-0.026, 0.026)])
    moon = lambda x, y, h: sp(x, y - 0.06, dome_n(x, y) + h)
    disc = crescent(moon, 0.47, 0.32, NIGHT, BRONZE, 'hand_L', 0.045, 24, 30) + [strap(), ellipsoid(moon(0, -0.31, 0.05), (0.045, 0.045, 0.045), FLARE, 'hand_L', seg=8, rings=5)]
    disc += [tube([moon(sin(a) * r, cos(a) * r, 0.0) for r in (0.47, 0.53, 0.6)], [0.03, 0.02, 0.002], BRONZE, 'hand_L', seg=5, n=2) for a in (rad(100), rad(140), pi, rad(220), rad(260))]
    return out, cleaver() + disc


def legion_kit():
    """Quân Đoàn Câm: mào ngang kiểu bách binh trưởng, hai quân kỳ sau lưng; giáo; khiên tháp."""
    r2 = random.Random(23)
    out = [tube([C((sin(rad(x)) * 0.135, -0.01, 1.83 + cos(rad(x)) * 0.135)) for x in range(-96, 97, 16)], [0.024, 0.026, 0.024], BRONZE, 'head', seg=5, n=12)]
    for i in range(27):
        a, l = rad(-98 + i * 196 / 26), r2.uniform(0.21, 0.25)
        p = lambda r, f: (sin(a) * (0.14 + r), f, 1.83 + cos(a) * (0.14 + r))
        out.append(curve([p(0, -0.01), p(l * 0.55, r2.uniform(-0.03, 0.01)), p(l, -0.03)], [0.02, 0.032, 0.022], SHROUD, 'head', seg=5, n=2))
    out += [curve([(s * 0.2, 0.13, 1.47), (s * 0.215, -0.04, 1.56), (s * 0.13, -0.235, 1.4), (-s * 0.06, -0.265, 1.2), (-s * 0.19, -0.2, 1.05)], [0.026, 0.026], LEATHER, 'chest', seg=4, n=10, flat=0.45) for s in (1, -1)] + [bevel_box(C((0, -0.265, 1.29)), (0.17, 0.05, 0.2), BRONZE, 'chest', b=0.2), ball((0, -0.3, 1.29), (0.04, 0.02, 0.04), NIGHT, 'chest', seg=8, rings=4)]
    for s in (1, -1):
        rod = [(s * 0.09, -0.3, 1.12), (s * 0.23, -0.31, 1.5), (s * 0.4, -0.31, 1.95), (s * 0.5, -0.31, 2.3)]
        x0 = s * 0.52
        flag = lambda u, v, x0=x0, s=s: C((x0 + s * (u * 0.27 - 0.02 - 0.05 * v), -0.33 - 0.035 * sin(u * 8 + v * 2) * (0.3 + v) - 0.03 * v, 2.2 - 0.44 * v + (0.12 * abs(u - 0.5) + 0.03 * sin(u * 19) if v == 1 else 0)))
        out += [curve(rod, [0.02, 0.021, 0.018, 0.015], BRONZE, 'chest', seg=6, n=6), curve([(s * 0.47, -0.325, 2.21), (s * 0.79, -0.325, 2.21)], [0.014, 0.014], BRONZE, 'chest', seg=5, n=2), curve([(s * 0.5, -0.31, 2.29), (s * 0.515, -0.31, 2.36), (s * 0.54, -0.31, 2.49)], [0.012, 0.034, 0.002], BRONZE, 'chest', seg=4, n=3),
                grid(6, 5, flag, SHROUD, 'chest'), tube([flag(i / 6, 1) for i in range(7)], [0.011, 0.011], BRONZE, 'chest', seg=4, n=6)]
        out += [curve([rod[0], (s * 0.15, -0.305, 1.28)], [0.036, 0.04], BRONZE, 'chest', seg=7, n=2), curve([(s * 0.04, -0.27, 1.2), (s * 0.12, -0.31, 1.2)], [0.022, 0.026], BRONZE, 'chest', seg=5, n=2), curve([(s * 0.1, -0.26, 1.42), (s * 0.2, -0.315, 1.43), (s * 0.25, -0.33, 1.49)], [0.02, 0.026, 0.02], LEATHER, 'chest', seg=5, n=3)]  # ống cắm và quai giữ cán
        out += [Part([flag(0.5 + dx, 0.45 + dz) + C((0, k * 0.012, 0)) for dx, dz in ((0, -0.24), (0.22, 0), (0, 0.24), (-0.22, 0))], [(0, 1, 2, 3) if k > 0 else (3, 2, 1, 0)], BRONZE, 'chest') for k in (1, -1)]
    # Áo choàng gấu thẳng của quân thường trực: vòng nguyệt quế ôm đoản kiếm, dải chữ triện, vết chém khâu lại.
    B = Back(dyed('cape_legion', (0.105, 0.1, 0.1), (0.066, 0.062, 0.062), scale=52, strength=0.4, mud=(0.0, 0.32)), 0.2, 0.0, 1.3, amp=0.058, waves=4.6, phase=0.0, nu=28)
    c = B.c
    c.damask('scale', 0.075, 0.45), B.band(0.225, -0.6), c.shade(c.cover(0.27 - np.hypot(c.x, c.z - 0.86)), -0.5)
    B.side(0.03, 0.013, BRONZ), B.hemline(0.028, 0.013, BRONZ), B.hemline(0.225, 0.013, BRONZ)
    for i in range(-4, 5):  # hoa văn chữ triện
        x, z = i * 0.092, B.low(0) + 0.07
        c.line([(x - 0.046, z), (x + 0.03, z), (x + 0.03, z + 0.08), (x - 0.016, z + 0.08), (x - 0.016, z + 0.04), (x + 0.008, z + 0.04)], [0.0085, 0.0085], BRONZ, smooth=False), c.line([(x + 0.03, z), (x + 0.046, z)], [0.0085, 0.0085], BRONZ, smooth=False)
    c.line([(0.012, 0.635), (0.13, 0.69), (0.2, 0.84), (0.15, 1.02)], [0.008, 0.008, 0.004], BRONZ, both=True)
    for i in range(7):
        t = i / 6
        x, z = 0.05 + 0.155 * sin(t * 2.5) ** 0.8, 0.645 + 0.37 * t
        for o in (1, -1):
            c.line([(x, z), (x + 0.03 * o, z + 0.028), (x + 0.028 * o + 0.004, z + 0.075)], [0.004, 0.017, 0.002], BRONZ, 1.0, both=True)
    c.line([(0, 0.93), (0, 0.8), (0, 0.66)], [0.02, 0.024, 0.002], STEELY, 1.0, smooth=False), c.line([(-0.06, 0.94), (0.06, 0.94)], [0.014, 0.014], BRONZ, 1.0, smooth=False), c.line([(0, 0.95), (0, 1.03)], [0.013, 0.013], HIDE, smooth=False), c.put(0.02 - np.hypot(c.x, c.z - 1.045), BRONZ, 1.0)
    c.tear(-0.28, 0.98, 0.3, 0.013, 0.2, FLAX), c.tear(0.3, 0.75, 0.2, 0.013, -0.2, FLAX)
    # Áo chẽn ngắn, hai tầng dải da nẹp đồng; ủng quai da hở mũi.
    TUNIC = dyed('tunic', (0.105, 0.1, 0.1), (0.066, 0.062, 0.062), scale=52, strength=0.4, mud=(0.0, 0.5))
    c = Canvas(TUNIC)
    c.line([(-0.5, 0.47), (0.5, 0.47)], [0.01, 0.01], BRONZ, smooth=False), c.damask('scale', 0.075, 0.45)
    skirts = coat(TUNIC, 4, 176, 0.43, 0.0, 0.028, 12, None, 22, 6) + coat(TUNIC, 184, 356, 0.43, 0.0, 0.028, 12, None, 22, 6)
    for row, (n, off, z0, z1, g) in enumerate(((20, 9, 1.02, 0.56, 0.046), (20, 0, 1.02, 0.76, 0.064))):
        for i in range(n):
            a, w = off + i * 360 / n, 6.6
            if row == 0 and 150 < a < 210:
                continue
            fn = lambda u, v, a=a, z0=z0, z1=z1, g=g, w=w: C(coat_point(a + (u - 0.5) * 2 * w, z0 + (z1 - z0) * v, g + 0.012 * v + 0.006 * (1 - abs(2 * u - 1))))
            wt = lambda u, v, p, a=a: coat_weights(a, min(p.z, 0.97))
            skirts += [grid(2, 4, fn, LEATHER, wt), grid(2, 1, lambda u, v, fn=fn: V(fn(u, 0.8 + 0.23 * v)) + (V(fn(u, 0.9)) * V((1, 1, 0))).normalized() * 0.007, BRONZE, wt), ellipsoid(V(fn(0.5, 0.45)) + (V(fn(0.5, 0.45)) * V((1, 1, 0))).normalized() * 0.004, (0.011, 0.011, 0.011), BRONZE, coat_weights(a, 0.8), seg=5, rings=3)]
    tuck(skirts)
    out += B.parts + skirts + both(boot(LEATHER, BRONZE, 3.0, 0.215, 0.058, 0.09) + [curve([(0.075, f, 0.03), (0.105, f + 0.004, h), (0.16, f + 0.004, h), (0.192, f, 0.03)], [0.012, 0.012], BRONZE, 'foot_R', seg=4, n=6, flat=0.6) for f, h in ((0.0, 0.118), (0.05, 0.1), (0.095, 0.078))])
    spear = [shaft([(0, 0, 0.1), (0, 0, 0.5), (0, 0, 0.9)], [0.021, 0.021, 0.021], LEATHER, seg=6, n=3), shaft([(0, 0, 0.86), (0, 0, 0.92), (0, 0, 0.98)], [0.034, 0.04, 0.03], BRONZE, seg=7, n=2)]
    leaf = [(0.96, 0.02, 0.018), (1.06, 0.085, 0.017), (1.16, 0.07, 0.014), (1.42, 0.001, 0.001)]
    spear.append(Part([wp((x * t, y * w, z)) for z, w, t in leaf for x, y in ((0, 1), (1, 0), (0, -1), (-1, 0))], [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(3) for j in range(4)], BLADE, 'weapon'))
    for s in (1, -1):
        spear += [shaft([(0, s * 0.02, 0.93), (0, s * 0.1, 0.96), (0, s * 0.14, 1.06)], [0.022, 0.02, 0.002], BRONZE, seg=5, n=4), ellipsoid(wp((s * 0.016, 0, 1.08)), (0.007, 0.016, 0.05), FLARE, 'weapon', seg=6, rings=4)]
    return out, spear + tower_shield()


def myth_kit():
    """Da Của Thần Đã Chết: sừng lớn, vầng đá vỡ sau đầu, bàn tay thần bấu hai vai; vuốt cong; khiên con mắt."""
    out, hand = list(horns2), []
    for i in range(7):  # hào quang vỡ: phiến đá rời, khe sáng
        a = rad(-78 + i * 26)
        r0, r1 = 0.33 + 0.02 * (i % 2), 0.53 + 0.1 * (i % 2) + (0.08 if i == 3 else 0)
        at = lambda r, t, f: C((sin(a) * r + cos(a) * t, -0.15 + f, 1.86 + cos(a) * r - sin(a) * t))
        v = [at(r, t, f) for f in (0.018, -0.018) for r, t in ((r0, -0.05), (r0, 0.05), (r1 - 0.06, 0.075), (r1, 0.01), (r1 - 0.09, -0.07))]
        out.append(Part(v, [(4, 3, 2, 1, 0), (5, 6, 7, 8, 9)] + [(j, (j + 1) % 5, (j + 1) % 5 + 5, j + 5) for j in range(5)], NIGHT, 'head'))
        out += [Part([at(r0 + 0.02, -0.014, k), at(r0 + 0.02, 0.014, k), at(r1 - 0.05, 0.004, k)], [(0, 1, 2) if k < 0 else (2, 1, 0)], FLARE, 'head') for k in (0.021, -0.021)]
    arc = lambda a, r: C((sin(rad(a)) * r, -0.15, 1.86 + cos(rad(a)) * r))  # gân đá nối các phiến, hai càng bám sau mũ: vầng theo đầu, không lệch một bên
    out += [tube([arc(a, 0.365) for a in range(-88, 89, 16)], [0.006, 0.017, 0.02, 0.017, 0.006], DEADSKIN, 'head', seg=5, n=16)] + both([curve([(0.07, -0.1, 1.84), (0.13, -0.17, 1.98), (sin(rad(39)) * 0.365, -0.15, 1.86 + cos(rad(39)) * 0.365)], [0.03, 0.022, 0.018], DEADSKIN, 'head', seg=6, n=5)])
    for i, (x, l) in enumerate(((0.115, 0.86), (0.195, 1.08), (0.275, 1.0), (0.35, 0.78))):  # bốn ngón gầy: đốt thắt, khớp gồ, móng đen dài
        w, z = 'clav_R' if i < 3 else {'clav_R': 0.5, 'arm_R': 0.5}, 1.6 - max(0, x - 0.2) * 0.75
        hand += [curve([(x * 0.86, -0.25, z - 0.13), (x, -0.17, z + 0.03), (x + 0.012, -0.04, z + 0.06), (x + 0.016, 0.09 * l, z + 0.02), (x + 0.01, 0.17 * l, z - 0.09)], [0.026, 0.045, 0.024, 0.022, 0.039, 0.021, 0.02, 0.034, 0.02, 0.016], DEADSKIN, w, seg=6, n=10),
                 curve([(x + 0.01, 0.16 * l, z - 0.07), (x + 0.012, 0.215 * l, z - 0.16), (x + 0.003, 0.16 * l, z - 0.29)], [0.023, 0.019, 0.001], NIGHT, w, seg=5, n=3)]

    def palm(u, v):  # mu bàn tay: gân nổi theo từng ngón, thu lại thành cổ tay gãy sau lưng
        x = 0.115 + 0.235 * u
        wide, ridge = 1 - 0.62 * v ** 0.8, abs(sin((u * 3 + 0.5) * pi)) ** 0.7
        return C((0.215 + (x - 0.215) * wide - 0.075 * v, -0.215 - 0.075 * sin(v * 2.6) - 0.028 * ridge * (1 - 0.55 * v) + 0.05 * abs(2 * u - 1) ** 2, 1.535 - 0.09 * u * (1 - v) - 0.33 * v))
    hand += [grid(12, 5, palm, DEADSKIN, 'chest'), curve([(0.125, -0.24, 1.27), (0.105, -0.265, 1.19), (0.085, -0.265, 1.1)], [0.058, 0.064, 0.045], DEADSKIN, 'chest', seg=8, n=4)]
    hand += [tube([palm(q, k) + V((0, 0.014, 0)) for k in (0.05, 0.4, 0.75, 1)], [0.003, 0.009, 0.007, 0.002], FLARE, 'chest', seg=4, n=5) for q in (0.18, 0.5, 0.82)]  # da nứt, sáng rỉ giữa các gân
    hand += [curve([(0.085, -0.265, 1.11), (0.08 + 0.03 * sin(a), -0.265 + 0.03 * cos(a), 1.06), (0.075 + 0.05 * sin(a), -0.265 + 0.045 * cos(a), 0.98 - 0.03 * sin(a * 2))], [0.024, 0.02, 0.002], DEADSKIN, 'chest', seg=4, n=3) for a in (0.4, 2.2, 4.1, 5.4)]
    out += both(hand)
    # Da lột của thần: con mắt mở giữa lưng, tia mi, vết nứt sáng chạy xuống gấu lệch.
    B = Back(dyed('cape_myth', (0.11, 0.1, 0.108), (0.045, 0.04, 0.05), 'crack', 15, 0.9, 0.78, (0.25, 0.22, 0.26), (0.0, 0.24)), 0.05, 0.2, 1.36, amp=0.066, waves=2.8, phase=2.6, cut=lambda e: 0.97 + 0.09 * sin(e * 4 + 0.6), nu=26)
    c = B.c
    SKIN = ((0.42, 0.33, 0.42), 0, 0.55, 0)
    lid = lambda k: [(-0.225, 0.8), (-0.12, 0.8 + k * 0.085), (0, 0.8 + k * 0.118), (0.12, 0.8 + k * 0.085), (0.225, 0.8)]
    c.put(np.minimum(0.29 - np.hypot(c.x, (c.z - 0.8) * 1.2), 1), DARK, 0.1, 0)
    for i in range(16):  # tia quanh mắt
        a = i / 16 * 2 * pi + pi / 16
        r0, r1 = 0.17 + 0.09 * abs(sin(a)), 0.27 + 0.09 * abs(sin(a)) + 0.03 * (i % 2)
        c.line([(sin(a) * r0, 0.8 + cos(a) * r0 * 0.9), (sin(a) * r1, 0.8 + cos(a) * r1 * 0.9)], [0.013, 0.002], SKIN, smooth=False)
    almond = [(q.x, q.y) for k in (1, -1) for q in lib.bezier([V((x, z, 0)) for x, z in (lid(1) if k > 0 else lid(-1)[::-1])], 14)]
    c.put(c.area(almond), SILK, 0.7, 0, 0.1), c.put(0.088 - np.hypot(c.x, c.z - 0.8), GLARE, 0.9, 0.007, 0.08, 0.5 + 0.5 * np.sin(np.arctan2(c.x, c.z - 0.8) * 26))
    c.put(np.minimum(0.024 - np.abs(c.x) * (1 + 9 * np.abs(c.z - 0.8)), 0.07 - np.abs(c.z - 0.8)), HOLE, -0.2, 0)
    for k in (1, -1):
        c.line(lid(k), [0.004, 0.021, 0.026, 0.021, 0.004], SKIN, 1.0, n=24)
    for x, n in ((0, 6), (-0.14, 5), (0.16, 6), (0.32, 4), (-0.3, 4)):  # nứt sáng, tẽ nhánh
        path = [(x + 0.03 * sin(i * 2.7 + x * 20), 0.62 - i * 0.09) for i in range(n)]
        c.line(path, [0.011, 0.009, 0.002], GLARE, 0.2, smooth=False, twist=0)
        c.line([path[2], (path[2][0] + 0.05, path[2][1] - 0.04), (path[2][0] + 0.055, path[2][1] - 0.1)], [0.007, 0.002], GLARE, 0.2, smooth=False, twist=0)
    B.side(0.02, 0.012, SKIN), B.hemline(0.03, 0.008, SKIN), c.tear(-0.22, 1.12, 0.2, 0.016, 0.1), c.tear(0.24, 1.1, 0.18, 0.014, -0.1)
    # Váy: phiến đá vỡ quanh hông, dưới là dải da lột dài ngắn lộn xộn.
    PEEL = dyed('peel', (0.11, 0.1, 0.108), (0.045, 0.04, 0.05), 'crack', 15, 0.9, 0.78, (0.25, 0.22, 0.26), (0.0, 0.24))
    skirts = []
    for i, (a, w, hem) in enumerate(((8, 13, 0.16), (30, 14, 0.42), (52, 14, 0.2), (76, 15, 0.34), (100, 15, 0.1), (126, 16, 0.26), (154, 17, 0.12))):
        for s in (1, -1):
            h1 = max(0.06, hem + 0.07 * s * (-1) ** i)
            skirts += coat(PEEL, s * a - w, s * a + w, h1, 0.13, 0.026 + 0.012 * (i % 2), 5, None, 5, 7)
    Canvas(PEEL).damask('tuft', 0.08, 0.6)
    for i, a in enumerate((26, 58, 92, 126)):
        for s in (1, -1):
            z1, w = 0.72 + 0.08 * (i % 2) - 0.03 * s, 15
            q = [coat_point(s * a + x * w, z, 0.06) for x, z in ((-0.9, 1.02), (0.95, 1.0), (0.8, z1 + 0.1), (0.1, z1), (-0.75, z1 + 0.07))]
            o = [C(p) for p in q]
            n = V((sum(p.x for p in o), sum(p.y for p in o), 0)).normalized()
            v = o + [p + n * 0.03 for p in o] + [sum(o, V((0, 0, 0))) / 5 + n * 0.042]
            skirts += [Part(v, [(j, (j + 1) % 5, (j + 1) % 5 + 5, j + 5) for j in range(5)] + [(10, j + 5, (j + 1) % 5 + 5) for j in range(5)], NIGHT, coat_weights(s * a, 0.9)),
                       tube([o[0] + n * 0.036, v[10] + n * 0.002, o[3] + n * 0.036], [0.003, 0.008, 0.002], FLARE, coat_weights(s * a, 0.9), seg=4, n=4)]
    tuck(skirts)
    # Bàn chân đá ba vuốt.
    out += B.parts + skirts + both(boot(DEADSKIN, NIGHT, 2.6, 0.17, 0.062, 0.125) + [curve([(0.134 + x, 0.045, 0.06), (0.138 + x * 1.7, 0.115, 0.075), (0.14 + x * 2.0, 0.175, 0.05), (0.14 + x * 2.05, 0.215, 0.012)], [0.03, 0.03, 0.022, 0.002], NIGHT, 'foot_R', seg=6, n=6) for x in (-0.03, 0, 0.03)])
    spine = [(0, -0.02, 0.14), (0, -0.1, 0.45), (0, -0.09, 0.8), (0, 0.06, 1.1), (0, 0.24, 1.3)]
    claw = [shaft(spine, [0.05, 0.075, 0.082, 0.06, 0.002], NIGHT, seg=8, n=12, flat=0.3, up=(0, 1, 0)), shaft([(0, -0.07, 0.03), (0, -0.01, 0.12), (0, 0.05, 0.21)], [0.03, 0.045, 0.03], GODSKIN, seg=6, n=4)]
    claw += [shaft([(s * 0.026, p[1] + 0.015, p[2]) for p in spine[:-1]], [0.004, 0.011, 0.01, 0.002], FLARE, seg=4, n=8) for s in (1, -1)]
    claw += [shaft([(0, y - 0.05, z), (0, y - 0.14, z + 0.03), (0, y - 0.17, z + 0.15)], [0.03, 0.022, 0.002], NIGHT, seg=5, n=3, flat=0.6) for y, z in ((-0.06, 0.32), (-0.09, 0.55), (-0.08, 0.78))]
    ell = [(sin(i / 20 * 2 * pi) * 0.33, cos(i / 20 * 2 * pi) * 0.42) for i in range(20)]
    iris = Part([sp(sin(k / 10 * 2 * pi) * 0.085, cos(k / 10 * 2 * pi) * 0.085, 0.2) for k in range(10)] + [sp(0, 0, 0.222)], [(10, k, (k + 1) % 10) for k in range(10)], FLARE, 'hand_L')
    eye = plaque(ell, GODSKIN, rings=3) + [strap(), loop_rim(ell, 0.03, NIGHT, 6), ellipsoid(sp(0, 0, 0.085), (0.13, 0.13, 0.13), IVORY, 'hand_L', seg=12, rings=9), iris,
                                           tube([sp(0, y, 0.232 - abs(y) * 0.25) for y in (-0.07, 0, 0.07)], [0.004, 0.02, 0.004], SHADOW, 'hand_L', seg=5, n=4)]
    eye += [tube([sp(-0.25, 0, 0.09), sp(-0.14, s * 0.12, 0.17), sp(0, s * 0.165, 0.18), sp(0.14, s * 0.12, 0.17), sp(0.25, 0, 0.09)], [0.02, 0.05, 0.058, 0.05, 0.02], GODSKIN, 'hand_L', seg=6, n=8) for s in (1, -1)]  # hai mí thịt
    eye += [tube([sp(x * 0.95, y * 0.95, 0.03), sp(x * 1.22, y * 1.17, 0.06), sp(x * 1.42, y * 1.38 + 0.03, 0.13)], [0.034, 0.026, 0.002], NIGHT, 'hand_L', seg=5, n=3) for x, y in ell[::2]]
    return out, claw + eye


def ember_kit():
    """Vua Lò Nung: vương miện than hồng, hai ống khói sau lưng, vai đe có khe lửa; búa đe; khiên cửa lò."""
    out = [ring_on(h2, 7, 0.026, NIGHT, step=20, g=0.012, seg=5), ring_on(h2, 7, 0.01, BRONZE, step=20, g=0.034)]
    for i in range(8):  # răng sắt xen lưỡi than
        a, tall = i / 8 * 2 * pi, 0.25 if i == 0 else 0.2 if i % 2 == 0 else 0.15
        o, b, e = C((sin(a), cos(a), 0)), h2(a, 7, 0.012), h2(a + pi / 8, 7, 0.0)
        up = V((0, 0, 1))
        out += [tube([b, b + o * 0.045 + up * tall * 0.55, b + o * 0.05 + up * tall], [0.036, 0.04, 0.026], NIGHT, 'head', seg=4, n=2), tube([e, e + up * 0.1, e + up * 0.2], [0.026, 0.03, 0.002], FLARE, 'head', seg=5, n=3)]
    for s in (1, -1):
        x, y = s * 0.17, -0.31
        out += [curve([(s * 0.12, y + 0.02, 1.02), (x, y, 1.3), (x * 1.15, y, 1.7), (x * 1.3, y - 0.01, 2.12)], [0.085, 0.085, 0.07, 0.066], NIGHT, 'chest', seg=9, n=5), curve([(x * 1.3, y - 0.01, 2.1), (x * 1.3, y - 0.01, 2.135)], [0.062, 0.058], FLARE, 'chest', seg=8, n=1)]
        out += [hoop(lambda a, k=k, r=r, z=z: C((x * k + sin(a) * r, y - 0.005 + cos(a) * r, z)), t, BRONZE, 'chest', 9) for z, k, r, t in ((2.12, 1.3, 0.075, 0.022), (1.72, 1.16, 0.076, 0.013), (1.32, 1.0, 0.088, 0.013))]
        out += [curve([(x * k, y - 0.078, z), (x * k, y - 0.078, z + 0.13)], [0.014, 0.014], FLARE, 'chest', seg=4, n=1) for z, k in ((1.42, 1.04), (1.82, 1.19))]
    # Áo choàng cháy dở: lưỡi muội liếm từ gấu, mép than hồng, lỗ thủng, đe búa của lò.
    B = Back(dyed('cape_ember', (0.1, 0.09, 0.088), (0.05, 0.042, 0.042), scale=30, strength=0.7, mud=(0.0, 0.2), dirt=(0.02, 0.012, 0.01)), 0.13, 0.17, 1.34, amp=0.055, waves=3.2, phase=0.2, cut=lambda e: 0.97 + 0.04 * cos(e * 9), nu=28)
    c = B.c
    c.damask('drop', 0.095, 0.45), c.shade(c.cover(0.24 - np.hypot(c.x, c.z - 0.9)), -0.5)
    xs = c.x[0]
    lick = np.interp(xs, *zip(*[(x, B.low(x)) for x in np.linspace(-0.6, 0.6, 121)])) + 0.11 + 0.17 * np.abs(np.sin(xs * 13 + 0.5)) ** 1.5 * (0.6 + 0.4 * np.sin(xs * 31)) + 0.03 * np.sin(xs * 60)
    lap = (lick[None] + 0.02 * np.sin(c.z * 60 + c.x * 14) - c.z) * 0.6
    c.put(lap, ((0.012, 0.009, 0.009), 0, 1.0, 0), -0.3, 0, 0.05), c.put(0.008 - np.abs(lap), HOT, 0.2, 0.004)
    for i in range(26):  # than lấm tấm trong mảng cháy
        x, z = 0.42 * sin(i * 2.4), 0.2 + 0.17 * abs(sin(i * 4.1))
        c.put(0.0075 - np.hypot(c.x - x, c.z - z - 0.02), HOT, 0.2, 0)
    for x, z, k in ((0.25, 0.7, 0.045), (-0.27, 0.62, 0.055), (-0.22, 1.08, 0.035), (0.13, 0.5, 0.032)):
        a = np.arctan2(c.x - x, c.z - z)
        d = k * (1 + 0.25 * np.sin(a * 3 + x * 30) + 0.12 * np.sin(a * 7)) - np.hypot(c.x - x, c.z - z)
        c.shade(c.cover(d + 0.03, 12), -0.9), c.put(d + 0.009, HOT, 0.3, 0), c.put(d, HOLE, -0.8, 0)
    c.ring(0, 0.9, 0.205, 0.013, BRONZ), c.ring(0, 0.9, 0.175, 0.005, BRONZ)
    c.fill([(-0.135, 0.88), (-0.06, 0.88), (-0.045, 0.835), (-0.075, 0.79), (0.075, 0.79), (0.045, 0.835), (0.06, 0.88), (0.1, 0.89), (0.1, 0.92), (-0.08, 0.92)], STEELY, 1.0)  # đe
    c.line([(-0.05, 0.945), (0.075, 1.03)], [0.01, 0.01], IVOR, smooth=False), c.fill([(0.045, 1.06), (0.085, 0.995), (0.125, 1.02), (0.085, 1.085)], BRONZ, 1.0)
    for x, z, l in ((-0.06, 0.96, 0.05), (-0.09, 0.95, 0.035), (-0.02, 0.96, 0.03)):
        c.line([(x, z), (x * 1.5, z + l)], [0.007, 0.002], HOT, smooth=False, twist=0)
    B.side(0.03, 0.012, BRONZ)
    # Tạp dề da thợ rèn đinh đồng, ba tầng lá hai bên hông, tà áo cụt cháy.
    parts, c = front(dyed('smith', (0.12, 0.066, 0.038), (0.06, 0.032, 0.02), 'hammer', 50, 0.5, 0.6, (0.28, 0.16, 0.09), (0.1, 0.4), (0.014, 0.01, 0.009)), -37, 37, 0.28, 0.05, 0.05, 3, 14)
    c.line([(0.135, 0.98), (0.155, 0.36), (0, 0.33)], [0.011, 0.011], BRONZ, smooth=False, both=True)
    for i in range(6):
        c.put(0.013 - np.hypot(np.abs(c.x) - 0.112, c.z - (0.92 - i * 0.1)), BRONZ, 1.0)
    c.put(0.085 - np.hypot(c.x, c.z - 0.68), DARK, 0.2, 0.005), c.ring(0, 0.68, 0.083, 0.009, BRONZ)
    for x, l in ((-0.035, 0.07), (0, 0.11), (0.035, 0.075)):
        c.line([(x, 0.625), (x + 0.014, 0.625 + l * 0.5), (x - 0.004, 0.625 + l)], [0.016, 0.014, 0.002], HOT, twist=0)
    c.stain(0.07, 0.45, 0.06, -0.9), c.stain(-0.09, 0.84, 0.045, -0.9, 3)
    skirts = lames(3, ((40, 172), (188, 320)), 10) + parts + coat(SHROUD, 42, 174, 0.3, 0.24, 0.028, 8, None, 14, 7) + coat(SHROUD, 186, 318, 0.3, 0.24, 0.028, 8, None, 14, 7)
    tuck(skirts)
    out += B.parts + skirts + both(boot(SOOT, NIGHT, 7, 0.225, 0.066, 0.12) + [bevel_box(C((0.139, 0.1, 0.055)), (0.128, 0.085, 0.085), SOOT, 'foot_R', b=0.2), slat(C((0.139, 0.1435, 0.05)), (0.085, 0.01, 0.014), COAL, 'foot_R'), slat(C((0.139, 0.1435, 0.074)), (0.06, 0.01, 0.01), COAL, 'foot_R'), curve([(0.068, 0.045, 0.03), (0.135, 0.048, 0.125), (0.203, 0.045, 0.03)], [0.015, 0.015], BRONZE, 'foot_R', seg=4, n=5)])
    tilt = rad(16)

    def dome(u, v, g=1.0):  # vòm lò úp trên vai
        a, b = u * 2 * pi, 0.06 + v * 1.36
        x, y, z = sin(b) * cos(a) * 0.17 * g, sin(b) * sin(a) * 0.215 * g, cos(b) * 0.145 * g
        return C((0.232 + x * cos(tilt) + z * sin(tilt), -0.012 + y, 1.505 + z * cos(tilt) - x * sin(tilt)))

    def cowling(u, v):  # tấm chắn cổ, mép trên cắt hình lưỡi lửa
        a, tongue = (u - 0.5) * 2.5, abs(sin(u * 5 * pi)) ** 0.8
        return C((0.21 - 0.075 * cos(a) + 0.035 * v, -0.012 + sin(a) * 0.17 - 0.03 * v * tongue, 1.575 + v * (0.05 + (0.1 + 0.07 * cos(a)) * tongue)))
    forge = [grid(16, 5, dome, SOOT, 'clav_R', closed=True), rim(dome, 1.0, 0.016, 'clav_R', BRONZE, n=16, seg=5)]
    forge += [grid(20, 2, cowling, SOOT, 'clav_R'), rim(cowling, 1.0, 0.0085, 'clav_R', BRONZE, n=20, seg=4)]
    for i in range(5):  # miệng lò: năm khe than quanh sườn ngoài, có mi thép che trên
        u = (i - 2) * 0.095
        forge += [tube([dome(u, v, 1.012) for v in (0.52, 0.7, 0.9)], [0.005, 0.0165, 0.013], COAL, 'clav_R', seg=5, n=3, flat=0.6), tube([dome(u - 0.034, 0.62, 1.03), dome(u - 0.02, 0.48, 1.05), dome(u + 0.02, 0.48, 1.05), dome(u + 0.034, 0.62, 1.03)], [0.007, 0.011, 0.011, 0.007], BRONZE, 'clav_R', seg=4, n=4)]
    out += both(forge)
    # Búa đe: thân thép đen, hai mặt nện loe tám cạnh, than chỉ hé qua khe.
    maul2 = [shaft([(0, 0, 0.14), (0, 0, 0.5), (0, 0, 0.88)], [0.024, 0.024, 0.028], NIGHT, seg=7, n=3), bevel_box(wp((0, 0, 0.98)), (0.17, 0.3, 0.2), SOOT, 'weapon', b=0.14), shaft([(0, 0, 1.07), (0, 0, 1.13), (0, 0, 1.25)], [0.05, 0.04, 0.003], BRONZE, seg=6, n=2)]
    for s in (1, -1):
        rows = [(0.12, 0.09), (0.165, 0.125), (0.25, 0.142), (0.27, 0.122)]
        ring8 = lambda y, r: [wp((sin(j / 8 * 2 * pi + pi / 8) * r, s * y, 0.98 + cos(j / 8 * 2 * pi + pi / 8) * r)) for j in range(8)]
        maul2.append(Part([p for y, r in rows for p in ring8(y, r)], [(i * 8 + j, i * 8 + (j + 1) % 8, i * 8 + 8 + (j + 1) % 8, i * 8 + 8 + j) for i in range(3) for j in range(8)] + [tuple(range(24, 32))], SOOT, 'weapon'))
        maul2 += [tube(ring8(y, r) + ring8(y, r)[:1], [t, t], BRONZE, 'weapon', seg=4, n=8) for y, r, t in ((0.165, 0.128, 0.012), (0.25, 0.143, 0.009))]
        maul2 += [slat(wp((0, s * 0.27, 0.98 + z)), (l, 0.012, 0.017), COAL) for z, l in ((-0.045, 0.1), (0, 0.14), (0.045, 0.1))]  # mặt nện khoét ba khe như cửa lò
        maul2 += [slat(wp((s * 0.086, y, 0.98)), (0.012, 0.018, 0.13), COAL) for y in (-0.06, 0, 0.06)]
        maul2 += [slat(wp((s * 0.086, 0, 0.98 + z)), (0.02, 0.19, 0.018), BRONZE) for z in (-0.075, 0.075)]
    arch = mirror_loop([(0, 0.5), (0.12, 0.48), (0.22, 0.42), (0.29, 0.31), (0.31, 0.15), (0.31, -0.15), (0.31, -0.45), (0.27, -0.54), (0.13, -0.55), (0, -0.55)])
    pit = [(x * 0.66, y * 0.62 + 0.02) for x, y in arch]
    door = plaque(arch, NIGHT) + [strap(), loop_rim(arch, 0.038, NIGHT, 6), loop_rim(arch, 0.012, BRONZE, 4, 0.034), loop_rim(pit, 0.022, BRONZE, 5, 0.016),
                                  Part([sp(x, y, dome_n(x, y) + 0.012) for x, y in pit] + [sp(0, 0, 0.11)], [(len(pit), i, (i + 1) % len(pit)) for i in range(len(pit))], FLARE, 'hand_L')]
    door += [on_face([(x, y0), (x, 0.0), (x, -0.33)], [0.026, 0.026], NIGHT, 0.036, seg=5, n=3) for x, y0 in ((-0.14, 0.22), (-0.07, 0.29), (0, 0.32), (0.07, 0.29), (0.14, 0.22))]
    door += [on_face([(-0.27, y), (0, y), (0.27, y)], [0.03, 0.03], BRONZE, 0.04, seg=5, n=4, flat=0.7) for y in (0.12, -0.2)]
    door += [ellipsoid(sp(x * 0.86, y * 0.86, dome_n(x, y) + 0.018), (0.024, 0.024, 0.024), BRONZE, 'hand_L', seg=5, rings=3) for x, y in arch[::2]]
    return out, maul2 + door


# tên bộ: (hình khung 1 hoặc 2, (mảnh mặc, mảnh cầm)); src/entities/defs/paladin.js ghi bộ nào đeo mảnh nào.
KITS = {'grave': (1, grave_kit()), 'marrow': (1, marrow_kit()), 'plague': (1, plague_kit()), 'frost': (1, frost_kit()),
        'blood': (2, blood_kit()), 'legion': (2, legion_kit()), 'myth': (2, myth_kit()), 'ember': (2, ember_kit())}


def outward(parts):
    """Lật các mảnh quay mặt vào trong: để nguyên thì AO nướng từ mặt trong ra tối đen. Lưng khiên (WOOD) cố ý quay vào người."""
    for p in parts:
        flux = 0
        for f in p.faces:
            for i in range(1, len(f) - 1):
                a, b, c = p.verts[f[0]], p.verts[f[i]], p.verts[f[i + 1]]
                flux += (b - a).cross(c - a).dot((a + b + c) * V((1, 1, 0)))
        if flux < 0 and p.mat is not WOOD:
            p.faces = [tuple(reversed(f)) for f in p.faces]
    return parts


def pack_spots(path):
    """Vị trí đỉnh về 16 bit, bớt 4 byte mỗi đỉnh. Mọi lưới chung một skin nên phần giải nén gộp vào inverseBindMatrices. Gọi sau pack_normals()."""
    raw = open(path, 'rb').read()
    n = int.from_bytes(raw[12:16], 'little')
    g, data = json.loads(raw[20:20 + n]), raw[28 + n:]
    views = [data[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in g['bufferViews']]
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
    out = b''
    for v, b in zip(g['bufferViews'], views):
        v['byteOffset'], v['byteLength'] = len(out), len(b)
        out += b + bytes(-len(b) % 4)
    g['buffers'][0]['byteLength'] = len(out)
    js = json.dumps(g, separators=(',', ':'), ensure_ascii=False).encode()
    js += b' ' * (-len(js) % 4)
    word = lambda x: x.to_bytes(4, 'little')
    open(path, 'wb').write(raw[:8] + word(28 + len(js) + len(out)) + word(len(js)) + b'JSON' + js + word(len(out)) + b'BIN\0' + out)


def flood(a, m):
    """Lấp chỗ trống quanh các mảnh UV (`m`: ô có dữ liệu) bằng màu lân cận: ảnh nén nhẹ hơn, nhìn xa không lem viền đen."""
    if m.all() or a.shape[0] == 1:
        return a
    h, w = a.shape[0] // 2, m[..., None].astype(np.float32)
    total, n = (a * w).reshape(h, 2, h, 2, -1).sum((1, 3)), w.reshape(h, 2, h, 2, 1).sum((1, 3))
    low = flood(total / np.maximum(n, 1), n[..., 0] > 0)
    return np.where(m[..., None], a, low.repeat(2, 0).repeat(2, 1))


def fill_gaps():
    """Gọi trước khi thu nhỏ ảnh: mép mảnh không pha màu nền trống."""
    seen = None
    for name in ('color', 'orm', 'normal', 'glow'):
        img = bpy.data.images[name]
        a = np.array(img.pixels[:], np.float32).reshape(img.size[1], img.size[0], 4)
        seen = a[..., :3].max(-1) > 0 if seen is None else seen
        a[..., :3] = flood(a[..., :3], seen)
        img.pixels.foreach_set(a.ravel())
        img.pack()


def export(path):
    """Như lib.export nhưng bỏ kênh hoạt ảnh đứng yên (xương vải, tỉ lệ) và nén ảnh WebP cho đủ hạn mức."""
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_animation_mode='ACTIONS', export_frame_range=False,
        export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=False,
        export_image_format='WEBP', export_image_quality=56)
    lib.pack(path)
    pack_normals(path)
    pack_spots(path)


def bake_all(meshes):
    """Như kit.finish nhưng nhiều bộ: mỗi bộ chỉ che bóng với thân, không với bộ khác; mảnh rời che bóng với hình khung của nó."""
    objs = {n: new_obj(n, p, arm) for n, p in meshes.items()}
    for o in objs.values():
        sharpen(o)
    tris = {n: sum(len(p.vertices) - 2 for p in o.data.polygons) for n, o in objs.items()}
    print('TRIS', tris, 'TỔNG', sum(tris.values()), [tris['body'] + tris[f'armor{i}'] + tris[f'weapon{i}'] for i in range(4)])
    if SIZE:
        host = lambda n: KITS[n.split('_')[1]][0] if '_' in n else 0 if n == 'body' else int(n[-1])  # thân: bóng của bộ khởi đầu
        # Khung không nhận bóng từ mảnh vì mỗi bộ đeo mảnh khác nhau.
        seen = lambda n, m: m in (n, 'body') or '_' not in m and host(m) == host(n)
        hide = {o: [q for m, q in objs.items() if not seen(n, m)] for n, o in objs.items()}
        lib.pack_atlas(list(objs.values()), lib.bake(list(objs.values()), SIZE, hide))
        fill_gaps()
        orm = bpy.data.images['orm']  # nhám và kim loại không cần nét bằng màu: thu nhỏ nhường dung lượng cho lưới
        orm.scale(SIZE * 3 // 8, SIZE * 3 // 8)
        orm.pack()
        glow = bpy.data.images['glow']  # quầng sáng vốn mềm, nửa cỡ là đủ
        glow.scale(SIZE // 2, SIZE // 2)
        glow.pack()
    make_clips(arm)
    lib.export(OUT)
    print('XONG', OUT, os.path.getsize(OUT) // 1024, 'KB')


lib.export = export
flush()
bake_all({'body': outward([trousers] + both(leg()) + both(arm_parts())), 'armor0': outward(armor0), 'armor1': outward(armor1), 'armor2': outward(armor2), 'armor3': outward(armor3),
          'weapon0': outward(sword() + shield), 'weapon1': outward(haft()), 'weapon2': outward(hilt()), 'weapon3': outward(maul() + shield3),
          **{f'{slot}bit_{n}': outward(parts) for n, (_, kit) in KITS.items() for slot, parts in zip(('armor', 'weapon'), kit)}})
