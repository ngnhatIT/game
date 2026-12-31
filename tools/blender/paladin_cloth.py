"""Thêu, vá, xé vẽ thẳng vào vật liệu vải của Thánh Kỵ: lib.bake nướng ra màu, normal, nhám, kim loại. Không khối nào nổi khỏi vải nên áo bay cỡ nào cũng không đâm thủng.
Tấm vẽ chiếu phẳng theo (ngang, cao): nếp gấp chỉ dời điểm theo chiều trước sau nên hình không gãy ở nếp."""
import math
import bpy
import numpy as np
from mathutils import Vector as V
import lib

PX = 420  # điểm ảnh mỗi mét
WIDE, TALL = 1.3, 1.6
sin, cos, pi = math.sin, math.cos, math.pi

# chỉ thêu: (màu, kim loại, nhám, tự sáng). Màu giữ trên ngưỡng ăn thuốc nhuộm của game (sáng 0,42 sau khi nhân 1,7) để hình không chìm vào màu vải.
GILD = ((0.6, 0.36, 0.1), 0.5, 0.42, 0)
SUN = ((0.72, 0.43, 0.12), 0.55, 0.38, 0)
BRONZ = ((0.52, 0.3, 0.12), 0.5, 0.45, 0)
BRASSY = ((0.5, 0.36, 0.15), 0.5, 0.46, 0)
FLAX = ((0.5, 0.44, 0.33), 0, 0.95, 0)
SILK = ((0.62, 0.6, 0.55), 0, 0.7, 0)
IVOR = ((0.62, 0.53, 0.38), 0, 0.6, 0)
FROST = ((0.42, 0.62, 0.8), 0.1, 0.35, 0.05)
STEELY = ((0.48, 0.5, 0.55), 0.7, 0.35, 0)
GLARE = ((0.5, 0.48, 0.44), 0, 0.5, 0.5)
HOT = ((0.6, 0.2, 0.05), 0, 0.6, 0.34)
HOLE = ((0.006, 0.005, 0.006), 0, 1.0, 0)
HIDE = ((0.16, 0.09, 0.05), 0, 0.7, 0)
DARK = ((0.02, 0.018, 0.02), 0, 0.95, 0)
BLOODY = ((0.13, 0.006, 0.01), 0, 0.35, 0)


class Canvas:
    all = []

    def __init__(self, mat):
        h, w = round(TALL * PX), round(WIDE * PX)
        self.x, self.z = np.meshgrid((np.arange(w) + 0.5) / PX - WIDE / 2, (np.arange(h) + 0.5) / PX)
        self.rgb, self.a = np.zeros((h, w, 3)), np.zeros((h, w))
        self.high, self.metal, self.rough, self.glow, self.tone = (np.zeros((h, w)) for _ in range(5))
        self.rough += 0.9
        self.mat = mat
        self.img = [bpy.data.images.new(f'{mat.name}_{k}', w, h, alpha=True, float_buffer=True, is_data=True) for k in ('ink', 'relief')]
        self.wire()
        Canvas.all.append(self)

    def wire(self):
        nt, P = self.mat.node_tree, lib.PASSES[self.mat.name]
        N, L = nt.nodes, nt.links

        def node(kind, op=None, **ins):
            n = N.new(kind)
            if op:
                setattr(n, 'operation' if hasattr(n, 'operation') else 'blend_type', op)
            for k, v in ins.items():
                s = n.inputs[int(k[1:])]
                L.new(v, s) if hasattr(v, 'node') else setattr(s, 'default_value', v)
            return n
        sep = node('ShaderNodeSeparateXYZ', i0=N.new('ShaderNodeTexCoord').outputs['Object'])
        u = node('ShaderNodeMath', 'MULTIPLY_ADD', i0=sep.outputs['X'], i1=-1 / WIDE, i2=0.5).outputs[0]  # bên phải người là -X của Blender
        v = node('ShaderNodeMath', 'MULTIPLY', i0=sep.outputs['Z'], i1=1 / TALL).outputs[0]
        at = node('ShaderNodeCombineXYZ', i0=u, i1=v).outputs[0]
        tex = []
        for im in self.img:
            t = node('ShaderNodeTexImage', i0=at)
            t.image, t.extension = im, 'EXTEND'
            tex.append(t)
        ink, relief = tex
        ch = node('ShaderNodeSeparateColor', i0=relief.outputs['Color'])  # cao, nhám, kim loại
        gray = lambda s: node('ShaderNodeCombineXYZ', i0=s, i1=s, i2=s).outputs[0]
        # sắc độ mảng: ảnh thứ hai để ở alpha, 0,5 là giữ nguyên
        tone = node('ShaderNodeMath', 'MULTIPLY', i0=relief.outputs['Alpha'], i1=2).outputs[0]
        mix = lambda a, b: node('ShaderNodeMixRGB', 'MIX', i0=ink.outputs['Alpha'], i1=a, i2=b).outputs[0]
        cloth = node('ShaderNodeMixRGB', 'MULTIPLY', i0=1.0, i1=P['color'], i2=gray(tone)).outputs[0]
        self.glower = node('ShaderNodeMixRGB', 'MIX', i0=0.0, i1=P['glow'], i2=(1, 1, 1, 1))
        lib.PASSES[self.mat.name] = {'color': mix(cloth, ink.outputs['Color']), 'rough': mix(P['rough'], gray(ch.outputs[1])), 'metal': mix(P['metal'], gray(ch.outputs[2])), 'glow': self.glower.outputs[0]}
        bsdf = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
        bump = N.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = 1.0, 0.012
        L.new(bsdf.inputs['Normal'].links[0].from_socket, bump.inputs['Normal'])
        L.new(ch.outputs[0], bump.inputs['Height'])
        L.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
        self.at, self.node = at, node

    def flush(self):
        g = np.dstack([self.rgb, self.a]).astype(np.float32)
        r = np.dstack([0.5 + 0.5 * self.high, self.rough, self.metal, np.clip(0.5 + 0.5 * self.tone, 0.02, 1)]).astype(np.float32)
        for im, px in zip(self.img, (g, r)):
            im.alpha_mode = 'CHANNEL_PACKED'
            im.pixels.foreach_set(px.ravel())
            im.update()
        if self.glow.any():
            im = bpy.data.images.new(self.mat.name + '_glow', g.shape[1], g.shape[0], float_buffer=True, is_data=True)
            im.pixels.foreach_set(np.dstack([self.glow] * 3 + [np.ones_like(self.glow)]).astype(np.float32).ravel())
            im.update()
            t = self.node('ShaderNodeTexImage', i0=self.at)
            t.image, t.extension = im, 'EXTEND'
            self.mat.node_tree.links.new(t.outputs['Color'], self.glower.inputs[0])

    # ---------- nền ----------
    def cover(self, d, soft=1.2):
        """Khoảng cách có dấu (mét, dương là bên trong) thành độ phủ."""
        return np.clip(d * PX / soft + 0.5, 0, 1)

    def shade(self, mask, k):
        """Mảng vải đậm hơn (k âm) hay nhạt hơn, vẫn là vải nên vẫn ăn nhuộm."""
        self.tone = self.tone * (1 - mask) + k * mask

    def put(self, d, ink, high=0.8, edge=0.006, dome=0.012, thread=None):
        """Đắp chỉ theo khoảng cách `d`: viền sẫm quanh nét cho rời khỏi vải, thân nét vồng lên."""
        rgb, metal, rough, glow = ink
        if edge:
            rim = self.cover(d + edge) * 0.8
            keep = self.a + rim * (1 - self.a)
            self.rgb = np.where(keep[..., None] > 1e-4, (self.rgb * (self.a * (1 - rim))[..., None]) / np.maximum(keep, 1e-4)[..., None], 0)
            self.a = keep
            self.high -= 0.35 * rim * (1 - self.cover(d))
            self.metal *= 1 - rim
            self.glow *= 1 - rim
        c = self.cover(d)
        vein = 1 if thread is None else 0.82 + 0.3 * thread
        out = c + self.a * (1 - c)
        top = np.array(rgb)[None, None] * (np.ones_like(d) * vein)[..., None]
        self.rgb = (top * c[..., None] + self.rgb * (self.a * (1 - c))[..., None]) / np.maximum(out, 1e-4)[..., None]
        self.a = out
        lift = high * np.sqrt(np.clip(d / dome, 0.0, 1)) * (1 if thread is None else 0.86 + 0.2 * thread)
        self.high = self.high * (1 - c) + lift * c
        self.metal, self.rough, self.glow = self.metal * (1 - c) + metal * c, self.rough * (1 - c) + rough * c, self.glow * (1 - c) + glow * c

    def track(self, pts, radii, n=None, smooth=True):
        """(khoảng cách có dấu, quãng đường) tới nét thuôn qua các điểm."""
        path = [(q.x, q.y) for q in lib.bezier([V((x, z, 0)) for x, z in pts], n or 7 * len(pts))] if smooth and len(pts) > 2 else list(pts)
        best, run, s = np.full_like(self.x, -9.0), np.zeros_like(self.x), 0.0
        m = len(path) - 1
        for i, ((ax, az), (bx, bz)) in enumerate(zip(path, path[1:])):
            dx, dz = bx - ax, bz - az
            l2 = dx * dx + dz * dz or 1e-9
            t = np.clip(((self.x - ax) * dx + (self.z - az) * dz) / l2, 0, 1)
            r0, r1 = lib.lerp_list(radii, i / m), lib.lerp_list(radii, (i + 1) / m)
            d = r0 + (r1 - r0) * t - np.hypot(self.x - ax - dx * t, self.z - az - dz * t)
            run = np.where(d > best, s + t * math.sqrt(l2), run)
            best = np.maximum(best, d)
            s += math.sqrt(l2)
        return best, run

    def line(self, pts, radii, ink, high=0.8, n=None, smooth=True, edge=0.006, twist=95, both=False):
        for k in (1, -1) if both else (1,):
            d, run = self.track([(x * k, z) for x, z in pts], radii, n, smooth)
            self.put(d, ink, high, edge, max(radii), 0.5 + 0.5 * np.sin(run * twist * 2 * pi / 1.6 + d * 260) if twist else None)

    def area(self, poly):
        """Khoảng cách có dấu tới đa giác."""
        inside, best = np.zeros_like(self.x, bool), np.full_like(self.x, 9.0)
        for (ax, az), (bx, bz) in zip(poly, list(poly[1:]) + [poly[0]]):
            dx, dz = bx - ax, bz - az
            t = np.clip(((self.x - ax) * dx + (self.z - az) * dz) / (dx * dx + dz * dz or 1e-9), 0, 1)
            best = np.minimum(best, np.hypot(self.x - ax - dx * t, self.z - az - dz * t))
            if abs(dz) > 1e-9:
                inside ^= ((az > self.z) != (bz > self.z)) & (self.x < dx * (self.z - az) / dz + ax)
        return np.where(inside, best, -best)

    def fill(self, poly, ink, high=0.6, edge=0.006, dome=0.02, grain=70, both=False):
        for k in (1, -1) if both else (1,):
            q = [(x * k, z) for x, z in poly]
            self.put(self.area(q), ink, high, edge, dome, 0.5 + 0.5 * np.sin((self.x * k + self.z * 0.6) * grain * 2 * pi) if grain else None)

    # ---------- mẫu ----------
    def damask(self, kind, step, k):
        """Hoa văn dệt chìm so le: cùng màu vải, chỉ khác độ sáng và hơi nổi, để mảng trống không trơn."""
        row = np.floor(self.z / step)
        x, z = (self.x + 0.5 * step * (row % 2)) / step, self.z / step - row - 0.5
        x = x - np.floor(x) - 0.5
        r, a = np.hypot(x, z), np.arctan2(x, z)
        d = {'lozenge': np.minimum(0.34 - np.abs(x) - np.abs(z), np.abs(np.abs(x) + np.abs(z) - 0.2) - 0.04),
             'sun': np.maximum(0.12 - r, np.minimum(0.24 + 0.12 * np.cos(a * 8) - r, r - 0.17)),
             'cross': np.minimum(0.36 - r, 0.02 + 0.22 * r - np.minimum(np.abs(x), np.abs(z))),
             'scale': 0.05 - np.abs(np.hypot(x, z - 0.5) - 0.62 + 0.1 * np.abs(x)),
             'flake': np.minimum(0.4 - r, 0.045 - r * np.abs(np.sin(a * 3)) / 3),
             'drop': 0.2 * np.clip(0.5 - z, 0, 1) - np.hypot(x, np.maximum(0, np.abs(z) - 0.28)),
             'tuft': np.minimum(0.055 - np.abs(x + 0.18 * z * z + 0.12 * z), 0.4 - np.abs(z)),
             'stripe': 0.1 - np.abs(x)}[kind] * step
        m = self.cover(d, 1.6)
        self.shade(m, k)
        self.high = np.maximum(self.high, 0.3 * m)

    def burst(self, cx, cz, r, n, ink, core=0.3):
        for i in range(n):
            a, l = i / n * 2 * pi, r * (1.0 if i % 2 == 0 else 0.68)
            q = lambda p, t, a=a: (cx + sin(a) * p + cos(a) * t, cz + cos(a) * p - sin(a) * t)
            self.fill([q(r * 0.36, 0), q(r * 0.5, r * 0.13), q(l, 0), q(r * 0.5, -r * 0.13)], ink, 0.8, dome=0.014)
        if core:
            self.put(r * core - np.hypot(self.x - cx, self.z - cz), ink, 0.9, dome=0.03, thread=0.5 + 0.5 * np.sin(np.hypot(self.x - cx, self.z - cz) * 380))

    def flake(self, cx, cz, r, deep=None):
        """Bông tuyết sáu nhánh, mỗi nhánh ba cặp răng; `deep` là màu sẫm khi thêu trên vải sáng."""
        ink = (deep, 0.1, 0.45, 0) if deep else FROST
        for i in range(6):
            a = i * pi / 3
            q = lambda p, t, a=a: (cx + sin(a) * p + cos(a) * t, cz + cos(a) * p - sin(a) * t)
            self.line([q(r * 0.08, 0), q(r, 0)], [r * 0.055, r * 0.03], ink, smooth=False)
            for p, w in ((0.36, 0.2), (0.6, 0.24), (0.82, 0.13)):
                for k in (1, -1):
                    self.line([q(r * p, 0), q(r * (p + w * 0.75), k * r * w)], [r * 0.045, r * 0.012], ink, smooth=False)
        self.fill([(cx + sin(i * pi / 3 + pi / 6) * r * 0.2, cz + cos(i * pi / 3 + pi / 6) * r * 0.2) for i in range(6)], ink, 0.9)

    def ring(self, cx, cz, r, w, ink, high=0.8):
        a = np.arctan2(self.x - cx, self.z - cz)
        self.put(w - np.abs(np.hypot(self.x - cx, self.z - cz) - r), ink, high, dome=w, thread=0.5 + 0.5 * np.sin(a * r * 370))

    def patch(self, x, z, w, t, tilt, k, thread=FLAX):
        """Miếng vá: vải khác sắc, mép gồ, mũi khâu to."""
        c, s = cos(math.radians(tilt)), sin(math.radians(tilt))
        q = lambda a, b: (x + a * c * w - b * s * t, z + a * s * w + b * c * t)
        d = self.area([q(-0.5, -0.5), q(0.5, -0.47), q(0.48, 0.5), q(-0.5, 0.48)])
        m = self.cover(d)
        self.shade(self.cover(d + 0.008), -0.75)
        self.shade(m, k)
        self.high = self.high * (1 - m) + 0.45 * m
        for a in (-0.36, -0.12, 0.12, 0.36):
            for e in (0.5, -0.5):
                self.line([q(a, e * 1.16), q(a + 0.03, e * 0.78)], [0.0048, 0.0048], thread, 0.9, smooth=False, edge=0.003, twist=0)
                self.line([q(e * 1.16, a), q(e * 0.78, a + 0.03)], [0.0048, 0.0048], thread, 0.9, smooth=False, edge=0.003, twist=0)

    def tear(self, x, z, l, w, lean, sewn=None):
        """Vết xé: lòng tối, mép bong sáng; `sewn` là chỉ khâu chằng qua."""
        q = [(x + lean * l * t + 0.012 * sin(t * 9), z - l * t) for t in (0, 0.25, 0.5, 0.75, 1)]
        d, _ = self.track(q, [0.002, 0.7 * w, w, 0.75 * w, 0.002])
        self.shade(self.cover(d + 0.012), 0.55)
        self.high = np.maximum(self.high, 0.5 * self.cover(d + 0.012))
        self.put(d, HOLE, -0.9, 0)
        if sewn:
            for t in (0.2, 0.42, 0.64, 0.84):
                cx, cz = x + lean * l * t + 0.012 * sin(t * 9), z - l * t
                self.line([(cx - w - 0.016, cz + 0.01), (cx + w + 0.016, cz - 0.01)], [0.005, 0.005], sewn, 0.9, smooth=False, twist=0)

    def stain(self, x, z, r, k=-0.7, seed=1.0):
        a = np.arctan2(self.x - x, self.z - z)
        d = r * (1 + 0.22 * np.sin(a * 3 + seed) + 0.12 * np.sin(a * 7 + seed * 2)) - np.hypot(self.x - x, (self.z - z) * 0.8)
        self.tone += k * (0.5 * self.cover(d, 14) + 0.5 * self.cover(d, 3) * (1 - self.cover(d - 0.012, 6)))


def flush():
    for c in Canvas.all:
        c.flush()
