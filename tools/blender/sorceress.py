"""NguyệtDạ, Phù Thủy. Bốn thân áo (0 áo đi đường, 1 áo rách tà lệch, 2 áo ngắn, 3 áo chầu) và mười bộ mảnh rời: mỗi trang phục một mũ, vai, lưng, đầu trượng. Chạy: npm run models -- sorceress"""
import json
import math
import os
import sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import skeleton
# Pha lê có xương riêng để xoay và nhấp nhô giữa các nhánh trượng.
skeleton.JOINTS['crystal'] = ('weapon', (0.625, 0.015, 2.075), (0.625, 0.015, 2.275))
# Ống tay loe có xương riêng để luôn rủ xuống dù cẳng tay xoay hướng nào.
for s in 'RL':
    skeleton.JOINTS[f'sleeve_{s}'] = (f'fore_{s}', *skeleton.JOINTS[f'fore_{s}'][1:])
for n in ('crystal', 'sleeve_R', 'sleeve_L'):
    skeleton.SEGS[n] = tuple(skeleton.C(p) for p in skeleton.JOINTS[n][1:])
import kit
from kit import *


def thrift(fn, thin):
    """Viền, dây, nan mảnh ở cự ly chơi chỉ vài điểm ảnh: bớt đốt và cạnh để dành lưới cho tóc và nếp vải."""
    def tube_(pts, radii, mat, weights, seg=8, n=8, **k):
        r = max(radii)
        if r < thin:
            seg, n = min(seg, 4), max(1, round(n * 0.52))
        elif r < 0.03:
            seg, n = min(seg, 6), max(1, round(n * 0.7))
        return fn(pts, radii, mat, weights, seg=seg, n=n, **k)
    return tube_


def few(c, r, mat, weights, seg=12, rings=8, rot=None, full=kit.ellipsoid):
    if max(r) < 0.036:
        seg, rings = min(seg, 5), min(rings, 3)
    return full(c, r, mat, weights, seg=seg, rings=rings, rot=rot)


kit.tube = tube = thrift(kit.tube, 0.0125)
kit.ellipsoid = ellipsoid = few
from sorceress_clips import make_clips

FABRIC = dict(bump='weave', scale=45, strength=0.3, rough2=0.98)
NAVY = material('navy', (0.024, 0.042, 0.13), (0.034, 0.058, 0.17), 0.96, edge=(0.13, 0.19, 0.36), edge_amt=0.35, **FABRIC)
AZURE = material('azure', (0.045, 0.13, 0.27), (0.062, 0.165, 0.33), 0.96, edge=(0.18, 0.3, 0.5), edge_amt=0.4, **FABRIC)
# Vải lanh mộc của áo đi đường: sáng và ấm để người tách khỏi nền đêm xanh.
LINEN = material('linen', (0.37, 0.315, 0.235), (0.28, 0.235, 0.17), 0.96, edge=(0.5, 0.44, 0.35), edge_amt=0.4, **FABRIC)
ICE = material('ice', (0.4, 0.47, 0.56), (0.3, 0.38, 0.48), 0.9, **FABRIC)
SILVER = material('silver', (0.36, 0.38, 0.43), (0.2, 0.215, 0.26), 0.3, 1.0, bump='hammer', scale=50, strength=0.3, edge=(0.72, 0.74, 0.8), edge_amt=0.8, rough2=0.42)
SKIN = material('skin', (0.52, 0.345, 0.265), (0.47, 0.305, 0.235), 0.58, scale=130, strength=0.05, rough2=0.52)
LIP = material('lip', (0.32, 0.1, 0.1), (0.27, 0.08, 0.085), 0.4, strength=0.0)
EYE = material('eye', (0.5, 0.52, 0.55), (0.44, 0.46, 0.5), 0.2, strength=0.0)
IRIS = material('iris', (0.05, 0.22, 0.5), (0.03, 0.14, 0.36), 0.15, strength=0.0, glow=0.25)
BROW = material('brow', (0.05, 0.045, 0.06), (0.03, 0.03, 0.04), 0.8, strength=0.1)
# Tóc không ăn màu nhuộm (lưới body và armorbit_hair) nên lớp lót được sẫm hẳn: bóng tối giữa các lọn mới làm ra khối.
HAIR_D = material('hair_dark', (0.15, 0.125, 0.15), (0.1, 0.085, 0.11), 0.66, scale=34, strength=0.4, rough2=0.62)
HAIR = material('hair', (0.4, 0.365, 0.36), (0.31, 0.28, 0.29), 0.6, scale=34, strength=0.4, edge=(0.56, 0.52, 0.5), edge_amt=0.55, rough2=0.54)
HAIR_L = material('hair_light', (0.54, 0.495, 0.46), (0.43, 0.39, 0.37), 0.56, scale=34, strength=0.4, edge=(0.66, 0.62, 0.58), edge_amt=0.55, rough2=0.5)
ASH = (HAIR_D, HAIR, HAIR_L)


def hair_set(name, *tones):
    return tuple(material(f'{name}{i}', t, tuple(x * 0.72 for x in t), 0.62 - i * 0.04, scale=34, strength=0.4, edge=tuple(min(0.95, x * 1.7 + 0.03) for x in t), edge_amt=0.5, rough2=0.54 - i * 0.02) for i, t in enumerate(tones))


# Tóc là lưới riêng `armorbit_hair*` nên không ăn màu nhuộm: mỗi bộ một màu tóc thật, tách khỏi áo.
RAVEN = hair_set('raven', (0.01, 0.009, 0.014), (0.026, 0.024, 0.036), (0.06, 0.056, 0.08))
COPPER = hair_set('copper', (0.09, 0.02, 0.009), (0.34, 0.095, 0.035), (0.56, 0.22, 0.085))
LILAC = hair_set('lilac', (0.15, 0.12, 0.25), (0.42, 0.38, 0.56), (0.66, 0.62, 0.78))
STRAW = hair_set('straw', (0.14, 0.09, 0.045), (0.4, 0.29, 0.15), (0.6, 0.48, 0.28))
SNOW = hair_set('snow', (0.3, 0.3, 0.34), (0.66, 0.66, 0.7), (0.84, 0.84, 0.86))
BOOT = material('boot', (0.06, 0.038, 0.03), (0.036, 0.022, 0.018), 0.55, bump='hammer', scale=60, strength=0.4, edge=(0.24, 0.16, 0.11), edge_amt=0.7, rough2=0.62)
NIGHT = material('night', (0.022, 0.012, 0.055), (0.036, 0.02, 0.085), 0.9, edge=(0.18, 0.12, 0.3), edge_amt=0.35, **FABRIC)
DUSK = material('dusk', (0.085, 0.032, 0.17), (0.12, 0.05, 0.22), 0.9, edge=(0.34, 0.2, 0.5), edge_amt=0.35, **FABRIC)
PLUME = material('plume', (0.17, 0.165, 0.17), (0.08, 0.078, 0.085), 0.9, bump='crack', scale=40, strength=0.5, edge=(0.32, 0.31, 0.32), edge_amt=0.6, rough2=0.94)
OLDGOLD = material('oldgold', (0.46, 0.29, 0.1), (0.27, 0.15, 0.05), 0.3, 1.0, bump='hammer', scale=50, strength=0.3, edge=(0.82, 0.6, 0.28), edge_amt=0.8, rough2=0.44)
GLOVE = material('glove', (0.04, 0.03, 0.034), (0.022, 0.017, 0.021), 0.52, bump='hammer', scale=60, strength=0.35, edge=(0.17, 0.13, 0.13), edge_amt=0.5, rough2=0.62)
# Pha lê xám trung tính: màu là do phần phát sáng nhuộm theo từng bộ.
CRYSTAL = material('crystal', (0.16, 0.18, 0.2), (0.07, 0.08, 0.1), 0.18, strength=0.0, glow=0.5)
RUNE = material('rune', (0.3, 0.32, 0.34), (0.3, 0.32, 0.34), 0.4, strength=0.0, glow=0.9)
SOOT = material('soot', (0.05, 0.047, 0.048), (0.022, 0.021, 0.023), 0.5, 1.0, bump='hammer', scale=40, strength=0.5, edge=(0.4, 0.37, 0.35), edge_amt=0.7, rough2=0.66)
# Vải và gỗ sáng quá ngưỡng nhuộm: giữ màu mộc giữa bộ đã nhuộm.
CANVAS = material('canvas', (0.5, 0.42, 0.3), (0.42, 0.35, 0.25), 0.95, **FABRIC)
FUR = material('fur', (0.56, 0.53, 0.5), (0.47, 0.44, 0.42), 0.92, scale=34, strength=0.5, rough2=0.96)
OAK = material('oak', (0.52, 0.43, 0.32), (0.44, 0.36, 0.26), 0.8, bump='crack', scale=20, strength=0.5, rough2=0.9)
VEIL = material('veil', (0.03, 0.055, 0.15), (0.045, 0.08, 0.19), 0.94, edge=(0.2, 0.28, 0.45), edge_amt=0.35, **FABRIC)
BANNER = material('banner', (0.04, 0.12, 0.25), (0.055, 0.15, 0.3), 0.94, edge=(0.18, 0.3, 0.5), edge_amt=0.35, **FABRIC)
CINDER = material('cinder', (0.075, 0.066, 0.064), (0.03, 0.027, 0.028), 0.82, bump='crack', scale=26, strength=0.6, edge=(0.26, 0.23, 0.21), edge_amt=0.7, rough2=0.92)
CUFF = material('cuff', (0.17, 0.095, 0.055), (0.1, 0.055, 0.033), 0.62, bump='hammer', scale=60, strength=0.35, edge=(0.36, 0.23, 0.14), edge_amt=0.7, rough2=0.7)
EMB_S = material('stitch_silver', (0.1, 0.108, 0.14), (0.075, 0.082, 0.115), 0.84, **FABRIC)
EMB_G = material('stitch_gold', (0.17, 0.095, 0.05), (0.13, 0.07, 0.045), 0.84, **FABRIC)
STITCH = {'silver': EMB_S, 'oldgold': EMB_G}


class Paint:
    """Vẽ thêm lên vật liệu đã có, theo tọa độ lúc nghỉ: nếp vải, sợi tóc, chỉ thêu, má hồng."""

    def __init__(self, m):
        self.p, self.nt = lib.PASSES[m.name], m.node_tree
        self.xyz = next(n for n in self.nt.nodes if n.type == 'TEX_COORD').outputs['Object']

    def node(self, kind, *ins, **props):
        n = self.nt.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        for i, v in enumerate(ins):
            if hasattr(v, 'node'):
                self.nt.links.new(v, n.inputs[i])
            elif v is not None:
                n.inputs[i].default_value = v
        return n.outputs

    def op(self, kind, a, b=None):
        return self.node('ShaderNodeMath', a, b, operation=kind)[0]

    def noise(self, scale, stretch=(1, 1, 1), detail=3):
        v = self.node('ShaderNodeVectorMath', self.xyz, stretch, operation='MULTIPLY')[0]
        n = self.nt.nodes.new('ShaderNodeTexNoise')
        self.nt.links.new(v, n.inputs['Vector'])
        n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = scale, detail
        return n.outputs[0]

    def ramp(self, src, a, b, lo=0.0, hi=1.0):
        return self.node('ShaderNodeMapRange', src, a, b, lo, hi)[0]

    def dim(self, k):
        self.p['color'] = self.node('ShaderNodeMixRGB', 1.0, self.p['color'], k, blend_type='MULTIPLY')[0]

    def over(self, fac, rgb, key='color'):
        self.p[key] = self.node('ShaderNodeMixRGB', fac, self.p[key], (*rgb, 1))[0]

    def near(self, at, r):
        """1 ở điểm `at`, tắt dần ra tới bán kính r."""
        return self.ramp(self.node('ShaderNodeVectorMath', self.xyz, tuple(C(at)), operation='DISTANCE')[1], 0, r, 1, 0)

    def bump(self, h, strength, deep):
        b = next(n for n in self.nt.nodes if n.type == 'BUMP')
        self.nt.links.new(h, b.inputs['Height'])
        b.inputs['Strength'].default_value, b.inputs['Distance'].default_value = strength, deep

    def part(self, i):
        return self.node('ShaderNodeSeparateXYZ', self.xyz)[i]


for m in (NAVY, AZURE, ICE, LINEN, NIGHT, DUSK, CANVAS, VEIL, BANNER):  # nếp dài đổ dọc, gấu thấm bẩn
    t = Paint(m)
    fold = t.noise(26, (1, 1, 0.045))  # nếp mảnh chạy suốt chiều dài; nếp ngắn thành đốm sáng tối trông như lụa bóng
    t.dim(t.ramp(fold, 0.36, 0.6, *((0.8, 1.05) if m in (ICE, CANVAS) else (0.58, 1.14))))  # vải trắng mà tối quá ngưỡng nhuộm thì loang màu bộ
    t.dim(t.ramp(t.part(2), 0.12, 0.75, 0.82 if m in (ICE, CANVAS) else 0.55, 1.0))
    # Dệt thô: sợi dọc và sợi ngang to nhỏ không đều, chỗ sờn lộ sợi mộc bạc màu. Sợi mộc đủ sáng để không ăn màu nhuộm nên vải hết trơn một màu.
    warp, weft = t.noise(48, (1, 1, 0.1), 1), t.noise(48, (0.12, 0.12, 1), 1)
    knit = t.op('MAXIMUM', warp, weft)
    t.dim(t.ramp(knit, 0.46, 0.66, *((0.85, 1.08) if m in (ICE, CANVAS) else (0.6, 1.3))))
    worn = t.op('MULTIPLY', t.ramp(knit, 0.58, 0.68), t.ramp(t.noise(4.5), 0.48, 0.64))
    t.over(t.op('MULTIPLY', worn, 0.5), (0.3, 0.29, 0.29))
    # Mắt dệt đan ô: sợi dọc nổi thì sợi ngang chìm, so le từng ô; nhiễu nhẹ cho sợi không thẳng tắp như in.
    wob = t.op('MULTIPLY', t.noise(9, detail=1), 9)
    round_ = t.op('ADD', t.op('MULTIPLY', t.op('ARCTAN2', t.part(0), t.part(1)), 82), wob)
    mesh = t.op('MULTIPLY', t.op('SINE', round_), t.op('SINE', t.op('ADD', t.op('MULTIPLY', t.part(2), 390), wob)))
    t.dim(t.ramp(mesh, -0.75, 0.75, *((0.86, 1.06) if m in (ICE, CANVAS) else (0.68, 1.22))))
    t.bump(t.op('ADD', t.op('ADD', t.op('MULTIPLY', knit, 0.35), fold), t.op('MULTIPLY', mesh, 0.06)), 1.0, 0.1)
for m in (*ASH, *RAVEN, *COPPER, *LILAC, *STRAW, *SNOW, FUR):  # từng sợi chạy dọc lọn
    t = Paint(m)
    line, lump, hair = t.noise(75, (1, 1, 0.05), 2), t.noise(26, (1, 1, 0.07), 1), t.noise(210, (1, 1, 0.022), 1)
    t.dim(t.ramp(line, 0.38, 0.62, 0.62, 1.16))
    t.dim(t.ramp(hair, 0.36, 0.62, 0.66, 1.18))  # từng sợi
    t.dim(t.ramp(lump, 0.36, 0.54, 0.5, 1.06))  # khe tối giữa các lọn con
    t.bump(t.op('ADD', line, lump), 1.0, 0.07)
for m, thread in ((EMB_S, (0.42, 0.44, 0.5)), (EMB_G, (0.6, 0.42, 0.17))):  # hàng thoi thêu nối nhau
    t = Paint(m)
    turn = t.op('MULTIPLY', t.op('ARCTAN2', t.part(0), t.part(1)), 14 / math.pi)
    tri = lambda x: t.op('ABSOLUTE', t.op('SUBTRACT', t.op('FRACT', x), 0.5))
    d = t.op('ADD', tri(turn), tri(t.op('MULTIPLY', t.part(2), 17)))
    line = t.op('MAXIMUM', t.ramp(t.op('ABSOLUTE', t.op('SUBTRACT', d, 0.5)), 0.05, 0.1, 1, 0), t.ramp(d, 0.12, 0.2, 1, 0))
    t.over(line, thread)
    t.bump(line, 0.7, 0.02)
def tri(t, x):
    """Răng cưa 0 tới 0,5 theo `x`."""
    return t.op('ABSOLUTE', t.op('SUBTRACT', t.op('FRACT', x), 0.5))


def vein(t, scale, wide, stretch=(1, 1, 1), detail=2):
    """1 trên đường mạch ngoằn ngoèo, 0 ở ngoài."""
    return t.ramp(t.op('ABSOLUTE', t.op('SUBTRACT', t.noise(scale, stretch, detail), 0.5)), 0.0, wide, 1, 0)


t = Paint(NIGHT)  # gấm: ô trám lồng nhau, chấm giữa ô, dệt chìm cùng sắc
turn, tall = t.op('MULTIPLY', t.op('ARCTAN2', t.part(0), t.part(1)), 9 / math.pi), t.op('MULTIPLY', t.part(2), 8)
d = t.op('ADD', tri(t, turn), tri(t, tall))
t.over(t.op('MULTIPLY', t.op('MAXIMUM', t.ramp(t.op('ABSOLUTE', t.op('SUBTRACT', d, 0.5)), 0.03, 0.06, 1, 0), t.op('MAXIMUM', t.ramp(d, 0.1, 0.14, 1, 0), t.ramp(d, 0.86, 0.9))), 0.55), (0.12, 0.075, 0.24))
t = Paint(VEIL)  # sương giá kết trên mạng: gân dương xỉ dày ở gấu, thưa dần lên trên, vụn tuyết li ti
t.over(t.op('MULTIPLY', t.op('MAXIMUM', vein(t, 11, 0.016), t.op('MULTIPLY', vein(t, 30, 0.02), 0.7)), t.ramp(t.part(2), 0.2, 1.7, 0.75, 0.22)), (0.42, 0.5, 0.62))
t.over(t.ramp(t.noise(120, detail=0), 0.72, 0.76), (0.6, 0.66, 0.75))
t = Paint(BANNER)  # cờ trận: vân chữ V dệt nối nhau và sọc ngang sẫm
turn = t.op('ADD', t.op('MULTIPLY', t.part(2), 9), t.op('MULTIPLY', tri(t, t.op('MULTIPLY', t.part(0), 5)), 1.6))
t.over(t.op('MULTIPLY', t.ramp(tri(t, turn), 0.09, 0.13, 1, 0), 0.7), (0.3, 0.31, 0.33))
t.dim(t.ramp(tri(t, t.op('ADD', turn, 0.5)), 0.08, 0.12, 0.5, 1))
t = Paint(OAK)  # ván ghép dọc: khe đen, thớ dài, rêu bám
t.dim(t.ramp(t.noise(40, (1, 1, 0.05), 2), 0.36, 0.62, 0.55, 1.15))
t.dim(t.ramp(tri(t, t.op('MULTIPLY', t.op('ADD', t.part(0), t.op('MULTIPLY', t.part(2), 0.07)), 9.5)), 0.02, 0.05, 0.22, 1))
t.over(t.op('MULTIPLY', t.ramp(t.noise(9, detail=4), 0.58, 0.72), 0.5), (0.16, 0.2, 0.09))
t = Paint(CINDER)  # than nguội còn mạch lửa bên trong
hot = t.op('MULTIPLY', vein(t, 9, 0.018), t.ramp(t.noise(4), 0.46, 0.6))
t.dim(t.ramp(vein(t, 17, 0.03), 0, 1, 1, 0.35))
t.over(hot, (0.3, 0.32, 0.34))
t.p['glow'] = t.op('MULTIPLY', hot, 0.95)
t.bump(t.op('SUBTRACT', t.noise(26), t.op('MULTIPLY', hot, 0.6)), 1.0, 0.03)
for m in (BOOT, LEATHER, GLOVE, CUFF):  # da rạn: nếp gập đen, mặt sờn bạc
    t = Paint(m)
    t.dim(t.ramp(vein(t, 24, 0.03, (1, 1, 1.8)), 0, 1, 1.05, 0.45))
    t.dim(t.ramp(t.noise(110, detail=2), 0.35, 0.65, 0.72, 1.2))
    t.over(t.op('MULTIPLY', t.ramp(t.noise(6), 0.56, 0.7), 0.35), (0.2, 0.14, 0.1))
for m in (SILVER, OLDGOLD, SOOT):  # vết xước mảnh sáng theo hai chiều, cặn xỉn ở chỗ trũng
    t = Paint(m)
    t.dim(t.ramp(t.noise(8, detail=4), 0.36, 0.6, 0.5, 1.1))
    t.over(t.op('MULTIPLY', t.op('MAXIMUM', vein(t, 34, 0.007, (1, 1, 0.14), 0), vein(t, 34, 0.007, (0.16, 0.16, 1), 0)), 0.6), (0.62, 0.62, 0.64) if m is not OLDGOLD else (0.8, 0.62, 0.32))
for m in (SILVER, OLDGOLD):  # nét chạm chìm, đen trong khe
    t = Paint(m)
    t.dim(t.ramp(t.op('ABSOLUTE', t.op('SUBTRACT', t.noise(26, detail=1), 0.5)), 0.0, 0.035, 0.42, 1.0))
t = Paint(SKIN)
t.over(t.op('MULTIPLY', t.near((0, 0.12, 1.72), 0.13), 0.75), (0.66, 0.46, 0.36))  # vá bóng tóc và bóng mũ nướng lên mặt: mặt phải là chỗ sáng nhất
for k in (1, -1):
    t.over(t.op('MULTIPLY', t.near((k * 0.052, 0.105, 1.69), 0.042), 0.55), (0.56, 0.21, 0.19))
    t.over(t.op('MULTIPLY', t.near((k * 0.036, 0.112, 1.737), 0.028), 0.6), (0.2, 0.12, 0.15))
t.over(t.op('MULTIPLY', t.near((0, 0.145, 1.695), 0.022), 0.3), (0.55, 0.24, 0.2))
t = Paint(CRYSTAL)  # mặt cắt sáng tối lệch nhau, không thành cục sáng đều
t.p['glow'] = t.ramp(t.noise(22, (1, 1, 0.5), 1), 0.35, 0.65, 0.16, 0.85)

clamp = lambda x: max(0.0, min(1.0, x))
gauss = lambda x, s: math.exp(-(x / s) ** 2)


def outward(part, flip=False):
    """Quay mặt vải ra ngoài trục thân; mặt lộn sẽ nướng AO từ phía trong thành đen."""
    s = 0
    for f in part.faces:
        a, b, c = (part.verts[i] for i in f[:3])
        s += (b - a).cross(c - a).dot(a * V((1, 1, 0)))
    if (s < 0) != flip:
        part.faces = [tuple(reversed(f)) for f in part.faces]
    return part


def strip(fn, wt, mat, nu, nv, u0=0.0, u1=1.0, v0=0.0, v1=1.0, off=0.007):
    """Dải viền nằm sát ngoài một mặt vải, chia lưới trùng với mặt đó nên không lún."""
    def g(u, v):
        p = V(fn(u0 + (u1 - u0) * u, v0 + (v1 - v0) * v))
        return p + (p * V((1, 1, 0))).normalized() * off
    return outward(grid(nu, nv, g, mat, lambda u, v, p: wt(u0 + (u1 - u0) * u, v0 + (v1 - v0) * v, p)))


# ---------- thân ----------
def legs_slim():
    leg = [curve([(0.085, 0, 0.96), (0.105, 0.012, 0.78), (0.115, 0.03, 0.51)], [0.094, 0.082, 0.056], GLOVE, W_LEG, seg=10, n=6),
           curve([(0.115, 0.03, 0.53), (0.121, -0.014, 0.36), (0.125, -0.015, 0.13)], [0.056, 0.06, 0.042], GLOVE, W_LEG, seg=10, n=6)]
    boot = blob([curve([(0.119, 0.014, 0.47), (0.121, -0.012, 0.33), (0.125, -0.012, 0.08)], [0.066, 0.068, 0.048], BOOT, 'hips'),
                 ball((0.13, 0.05, 0.05), (0.044, 0.105, 0.044), BOOT, 'hips'), ball((0.133, 0.14, 0.034), (0.032, 0.075, 0.028), BOOT, 'hips')], BOOT, W_FOOT, voxel=0.013, smooth=3, tris=420)
    cuff = [curve([(0.119, 0.014, 0.44), (0.118, 0.018, 0.485)], [0.069, 0.08], BOOT, 'shin_R', seg=12, n=1),
            curve([(0.118, 0.018, 0.48), (0.118, 0.018, 0.496)], [0.083, 0.083], SILVER, 'shin_R', seg=12, n=1)]
    for z, y in ((0.36, 0.055), (0.27, 0.05), (0.18, 0.045)):  # đai ống giày
        cuff.append(curve([(0.121, -0.012, z - 0.009), (0.122, -0.012, z + 0.009)], [0.072 - (0.36 - z) * 0.07] * 2, SILVER, 'shin_R', seg=10, n=1))
    return both(leg + [boot] + cuff)


def arms_bare():
    """Tay trần, bao da nâu chỉ ôm cẳng tay; áo nào có ống thì phủ ra ngoài."""
    hand = arms()[7:13]
    for p in hand:
        p.mat = SKIN
    upper = curve([(0.165, -0.01, 1.462), (0.23, -0.012, 1.425), (0.31, -0.022, 1.355), (0.4, -0.02, 1.27)], [0.058, 0.056, 0.048, 0.04], SKIN, W_ARM, seg=10, n=8)
    fore = curve([(0.375, -0.02, 1.295), (0.45, -0.008, 1.22), (0.52, 0.004, 1.15), (0.585, 0.01, 1.085)], [0.045, 0.049, 0.041, 0.034], CUFF, W_ARM, seg=10, n=8)
    return both([upper, fore]) + hand + open_hand()


def sleeve(mat, trim, long=0.18, flare=0.05, drop=0.17, under=None):
    """Ống tay áo: vai tới khuỷu ôm vừa, từ khuỷu loe ra, mép dưới rủ nhọn."""
    out = [curve([(0.15, -0.01, 1.475), (0.24, -0.013, 1.42), (0.32, -0.02, 1.345), (0.4, -0.02, 1.27)], [0.077, 0.069, 0.075, 0.062, 0.071, 0.057, 0.067, 0.056, 0.068], mat, W_ARM, seg=10, n=12, section=lambda a: 1 + 0.07 * math.sin(a * 3 + 0.6))]  # vải dồn thành khoanh từ vai xuống khuỷu
    a, b = SEGS['fore_R']
    d = (b - a).normalized()
    hang = C((-0.7, 0, -0.7))  # phía dưới cẳng tay, nơi vải rủ xuống
    hang = (hang - d * hang.dot(d)).normalized()
    s = d.cross(hang).normalized()

    def bell(u, v, off=0.0):
        th = u * 2 * math.pi
        low = max(0, math.cos(th))
        r = 0.064 + flare * v ** 1.6 + off
        return a + d * (0.01 + v * long) + (hang * math.cos(th) + s * math.sin(th)) * r * (1 + 0.16 * math.cos(th * 6) * v) + hang * drop * v ** 1.8 * low ** 3 + d * 0.02 * v * low
    out.append(grid(20, 6, bell, mat, 'sleeve_R', closed=True))
    out.append(grid(20, 1, lambda u, v: bell(u, 0.76 + 0.2 * v, 0.006), STITCH[trim.name], 'sleeve_R', closed=True))
    out.append(grid(20, 1, lambda u, v: bell(u, 0.95 + 0.055 * v, 0.009), trim, 'sleeve_R', closed=True))
    if under:  # lớp lót sáng màu thò ra trong ống tay
        out.append(grid(14, 3, lambda u, v: bell(u, 0.55 + 0.6 * v, -0.018), under, 'sleeve_R', closed=True))
    out.append(ball((0.4, -0.022, 1.27), (0.072, 0.07, 0.072), mat, {'arm_R': 0.5, 'fore_R': 0.5}, seg=10, rings=6))
    e = V(SEGS['arm_R'][0]).lerp(SEGS['arm_R'][1], 0.6)
    ad = (SEGS['arm_R'][1] - SEGS['arm_R'][0]).normalized()
    out.append(tube([e - ad * 0.014, e, e + ad * 0.014], [0.069, 0.075, 0.069], trim, 'arm_R', seg=10, n=2))
    return both(out)


def bracers(trim):
    a, b = SEGS['fore_R']
    d = (b - a).normalized()
    out = [tube([a + d * 0.045, a + d * 0.075], [0.056, 0.053], trim, 'fore_R', seg=10, n=1), tube([b - d * 0.05, b - d * 0.015], [0.044, 0.048], trim, 'fore_R', seg=10, n=1)]
    out.append(ellipsoid(a + d * 0.13 + C((0.035, 0, 0.035)), (0.016, 0.016, 0.022), CRYSTAL, 'fore_R', seg=6, rings=4))
    return both(out)


def open_hand():
    """Tay trái xòe để dẫn phép."""
    h, t = SEGS['hand_L']
    y = (t - h).normalized()
    ax = C((0, 1, 0))
    ax = (ax - y * ax.dot(y)).normalized()
    n = ax.cross(y).normalized()
    if n.dot(C((1, 0, 0))) < 0:
        n = -n  # lòng bàn tay quay vào thân
    out = [ellipsoid(h + y * 0.045, (0.017, 0.04, 0.05), SKIN, 'hand_L', seg=8, rings=6, rot=Matrix((n, ax, y)).transposed())]
    for i in range(4):
        k = i - 1.5
        r = h + y * 0.08 + ax * k * 0.02
        L = 0.085 - abs(i - 2) * 0.01
        out.append(tube([r, r + y * L * 0.5 + ax * k * 0.007 + n * 0.004, r + y * L + ax * k * 0.013 + n * 0.018], [0.0115, 0.0105, 0.005], SKIN, 'hand_L', seg=5, n=3))
    out.append(tube([h + y * 0.025 + ax * 0.03, h + y * 0.055 + ax * 0.062 + n * 0.012, h + y * 0.09 + ax * 0.072 + n * 0.02], [0.014, 0.012, 0.006], SKIN, 'hand_L', seg=5, n=3))
    return out


HC = (0, 0.03, 1.735)  # tâm đầu


def face():
    """Mặt người: trán tròn, hốc mắt, sống mũi thon, gò má, môi, cằm nhỏ."""
    def fn(u, v):
        x, h = u * 2 - 1, v  # h: 0 trán, 1 cằm
        az = x * 1.45
        jaw = 1 - 0.46 * clamp((h - 0.5) / 0.5) ** 1.8
        z = 0.092 - 0.212 * h
        r = 0.086 * jaw
        dep = 0.1 - 0.012 * clamp((h - 0.62) / 0.38) ** 2 - 0.02 * clamp((0.25 - h) / 0.25) ** 2
        f = dep * max(0, math.cos(az)) ** 0.75
        f -= 0.013 * gauss(abs(x) - 0.36, 0.16) * gauss(h - 0.45, 0.06)  # hốc mắt
        f += 0.021 * gauss(x, 0.085 + 0.05 * clamp((h - 0.5) / 0.15)) * (clamp((h - 0.4) / 0.22) if h < 0.625 else clamp((0.69 - h) / 0.06))
        f += 0.005 * gauss(abs(x) - 0.34, 0.24) * gauss(h - 0.37, 0.04) + 0.006 * gauss(abs(x) - 0.5, 0.15) * gauss(h - 0.6, 0.08)
        f += 0.007 * gauss(x, 0.2) * gauss(h - 0.785, 0.04) + 0.009 * gauss(x, 0.24) * gauss(h - 0.945, 0.05)
        return C((math.sin(az) * r, HC[1] + f, HC[2] + z))
    at = lambda x, h, f=0.0: fn(0.5 + x / 2, h) + C((0, f, 0))
    out = [grid(24, 22, fn, SKIN, 'head'), curve([(0, 0.0, 1.47), (0, 0.004, 1.56), (0, 0.022, 1.66)], [0.075, 0.05, 0.052], SKIN, W_TORSO, seg=12, n=5)]
    for k in (1, -1):
        out.append(tube([at(k * x, h, 0.0015) for x, h in ((0.17, 0.468), (0.36, 0.455), (0.56, 0.44))], [0.003, 0.0125, 0.002], EYE, 'head', seg=8, n=8, flat=0.55))
        out.append(ellipsoid(at(k * 0.36, 0.453, 0.0065), (0.0085, 0.005, 0.0105), IRIS, 'head', seg=8, rings=6))
        out.append(ellipsoid(at(k * 0.36, 0.453, 0.0095), (0.0038, 0.0035, 0.005), BROW, 'head', seg=6, rings=4))
        # Mí trên đậm và đuôi mắt xếch: nét đọc được từ máy quay của game.
        out.append(tube([at(k * x, h, 0.005) for x, h in ((0.15, 0.452), (0.27, 0.412), (0.42, 0.405), (0.64, 0.425))], [0.002, 0.0052, 0.0055, 0.0015], BROW, 'head', seg=5, n=8))
        out.append(tube([at(k * x, h, 0.004) for x, h in ((0.15, 0.332), (0.36, 0.305), (0.64, 0.345))], [0.0035, 0.0055, 0.0015], BROW, 'head', seg=5, n=8))
        out.append(ellipsoid(C((k * 0.087, 0.035, 1.725)), (0.012, 0.022, 0.032), SKIN, 'head', seg=8, rings=6))
    out.append(tube([at(x, 0.772 - 0.012 * gauss(abs(x) - 0.08, 0.06), 0.002) for x in (-0.2, -0.08, 0, 0.08, 0.2)], [0.0015, 0.0055, 0.0045, 0.0055, 0.0015], LIP, 'head', seg=6, n=10, flat=0.8))
    out.append(tube([at(x, 0.805, 0.002) for x in (-0.17, 0, 0.17)], [0.0015, 0.0075, 0.0015], LIP, 'head', seg=6, n=8, flat=0.8))
    # Ấn trăng nhỏ giữa trán.
    out.append(tube([at(x, 0.2 + 0.7 * x * x, 0.002) for x in (-0.12, 0, 0.12)], [0.001, 0.0038, 0.001], IRIS, 'head', seg=4, n=6))
    return out


# ---------- tóc ----------
def blend(j, f):
    """Đốt j và đốt kề nó, liền mạch qua khớp: vải cong đều cả đoạn chứ không gãy ở khớp."""
    if f > 0.5 and j < 2:
        return (j, 1.5 - f), (j + 1, f - 0.5)
    if f < 0.5 and j > 0:
        return (j, 0.5 + f), (j - 1, 0.5 - f)
    return ((j, 1),)


def cape_w(p):
    """Trọng số chuỗi áo choàng cho mọi thứ rủ sau lưng (tóc, áo choàng) để bay cùng nhau."""
    if p.z > 1.62:
        return {'head': 1.0}
    if p.z > 1.44:
        k = (p.z - 1.44) / 0.18
        return {'chest': 1 - k, 'head': k}
    x = max(0, min(2.999, (CAPE_Z[0] - p.z) / 0.36))
    j, f = int(x), x - int(x)
    top = 1 - clamp(x / 0.55) ** 1.5  # vải ôm vai rồi mới rủ dần, không gập ở một đường
    near = sorted((abs(c * (1 + x * 0.15) + p.x), i) for i, c in enumerate(CAPE))[:2]
    s = near[1][0] / max(1e-6, near[0][0] + near[1][0])
    out = {'chest': top} if top else {}
    for (_, i), w in zip(near, (s, 1 - s)):
        for jj, ww in blend(j, f):
            if w * ww * (1 - top) > 0.01:
                out[f'cape{i}_{jj}'] = w * ww * (1 - top)
    return dict(sorted(out.items(), key=lambda kv: -kv[1])[:4])


cape_w.by_point = True


def skullcap(mat=HAIR, nu=20, nv=6):
    """Nền tóc ôm sọ, rẽ ngôi giữa, chừa mặt."""
    def cap(u, v):
        a = (u - 0.5) * 2 * math.pi  # 0 = sau gáy
        front = clamp((abs(a) - 1.7) / 0.75)
        t = v * (2.2 - 1.2 * front)
        w = 1 + 0.03 * math.sin(a * 13 + v * 2) * clamp(v * 3)
        part = -0.012 * gauss(math.sin(t) * math.sin(a), 0.12) * clamp(math.cos(a + math.pi))
        return C((math.sin(a) * math.sin(t) * 0.1 * w, HC[1] - 0.012 - math.cos(a) * math.sin(t) * 0.12 * w, HC[2] + 0.005 + math.cos(t) * 0.126 * w + part))
    return outward(grid(nu, nv, cap, mat, 'head', closed=True))


def front(p):
    k = clamp((p.z - 1.5) / 0.14)
    return {'head': k, 'chest': 1 - k}


front.by_point = True


ridged = lambda a: 1 + 0.13 * math.cos(3 * a)  # lọn có gờ và rãnh dọc, không trơn như ống


def lock(pts, rad, mat, w, seg=6, n=8, tuft=True, **k):
    """Lọn tóc: không bị `thrift` bớt đốt, ngọn tưa thành hai món tóc con tách sang hai bên."""
    main = lib.tube([C(p) for p in pts], rad, mat, w, seg=seg, n=n, **k)
    if not tuft or rad[-1] > 0.004 or len(pts) < 3:
        return main
    line = lib.bezier([C(p) for p in pts], 10)
    along = (line[10] - line[7]).normalized()
    side = along.cross(V((0, 1, 0)) if abs(along.y) < 0.8 else V((1, 0, 0))).normalized()
    r = max(rad) * 0.42
    for e, at in ((1, 6), (-1, 7)):
        a = line[at]
        b = line[10] + side * e * r * 2.4 - along * r * (1 + e)
        wisp = lib.tube([a, a.lerp(b, 0.5) + side * e * r * 0.9, b], [r * 0.8, r * 0.75, 0.001], mat, w, seg=3, n=3)
        base = len(main.verts)
        main.verts += wisp.verts
        main.weights += wisp.weights
        main.faces += [tuple(i + base for i in f) for f in wisp.faces]
    return main


def on(phi, beta, r=1.03):
    """Điểm trên sọ: phi lệch sang bên, beta từ trán (dương) vòng qua đỉnh ra gáy (âm)."""
    p, b = math.radians(phi), math.radians(beta)
    return (math.sin(p) * 0.1 * r, 0.018 + math.cos(p) * math.sin(b) * 0.12 * r, 1.74 + math.cos(p) * math.cos(b) * 0.126 * r)


def locks_front(mats=ASH, long=1.0, keep=(0, 1, 2, 3, 4), cap=True):
    """Mái rẽ ngôi ôm hai bên mặt: lọn dày uốn sóng, lọn sẫm nằm dưới làm bóng. `long` co giãn phần dưới gò má, `keep` chọn lọn."""
    out = [skullcap(mats[1])] if cap else []
    low, mid, high = mats
    for k, lean in ((1, 0.0), (-1, 0.03)):
        rows = ((low, [(0.01, 0.075, 1.85), (0.08, 0.06, 1.8), (0.1, 0.04, 1.71), (0.104, 0.05, 1.6), (0.1, 0.095, 1.47), (0.092, 0.12, 1.3 - lean)], [0.006, 0.026, 0.03, 0.03, 0.026, 0.002]),
                (mid, [(0.012, 0.1, 1.858), (0.064, 0.106, 1.806), (0.102, 0.08, 1.71), (0.094, 0.092, 1.6), (0.108, 0.136, 1.47), (0.086, 0.158, 1.33 + lean), (0.1, 0.148, 1.2 + lean)], [0.006, 0.021, 0.022, 0.023, 0.026, 0.018, 0.001]),
                (mid, [(0.01, 0.07, 1.87), (0.086, 0.06, 1.826), (0.12, 0.016, 1.72), (0.12, 0.014, 1.6), (0.142, 0.05, 1.46), (0.122, 0.092, 1.32 - lean), (0.138, 0.08, 1.2 - lean)], [0.006, 0.023, 0.025, 0.025, 0.026, 0.017, 0.001]),
                (high, [(0.012, 0.09, 1.868), (0.078, 0.09, 1.82), (0.116, 0.05, 1.71), (0.112, 0.056, 1.59), (0.13, 0.108, 1.45), (0.108, 0.132, 1.3 + lean), (0.12, 0.118, 1.16 + lean)], [0.004, 0.014, 0.016, 0.017, 0.018, 0.012, 0.001]),
                (high, [(0.008, 0.112, 1.852), (0.046, 0.128, 1.81), (0.082, 0.112, 1.75), (0.092, 0.106, 1.67 - lean)], [0.004, 0.012, 0.011, 0.001]))
        for i in keep:
            mat, pts, rad = rows[i]
            out.append(lock([(k * x, y if z > 1.6 else 0.06 + (y - 0.06) * min(1, long), z if z > 1.68 else 1.68 - (1.68 - z) * long) for x, y, z in pts], rad, mat, front, seg=6, n=8 if len(pts) > 4 else 5, flat=0.8, section=ridged))
    return out


def comb(mats, to=None, n=6, start=48):
    """Tóc chải từ ngôi giữa qua đỉnh đầu: đổ xuống gáy, hoặc gom hết về điểm `to(k)` của búi hay gốc bím."""
    out = []
    for k in (1, -1):
        for i in range(n):
            phi = 6 + i * 72 / (n - 1)
            way = [on(k * (phi + 4 * math.sin(m * 1.7 + i * 2.1)) * (1 - 0.12 * m if to else 1), b, 1.03 + 0.03 * (i % 2)) for m, b in enumerate((start - i * 2.4, 15, -20, -58) if to else (start - i * 2.4, 15, -20, -58, -95))]
            low = way[-1]
            end = [to(k)] if to else [(low[0] * 0.9, low[1] - 0.035, 1.56 - 0.03 * (i % 3))]
            out.append(lock(way + end, [0.007, 0.024, 0.027, 0.026, 0.012 if to else 0.003], mats[1 + (i + (k > 0)) % 2], cape_w, seg=6, n=7, tuft=False, flat=0.6, up=(k, 0, 0) if i > n / 2 else (0, 0, 1), section=ridged))
    return out


def hair_back(mats=ASH, hem=0.98, wavy=1.0, counts=(5, 7, 6), wide=1.0):
    """Tóc xõa: lót sẫm lộ ra giữa các lọn dày, mỗi lọn uốn sóng lệch nhịp nhau; `wavy` 0 là tóc suôn."""
    out = comb(mats)
    # Lớp lót bẹt sẫm, lọn to, lọn nhỏ vắt trên cùng: ba tầng sâu nông khác nhau nên có bóng đổ thật.
    for mat, n, span, rad, deep, low, flat in ((mats[0], counts[0], 0.12, 0.056, 0.0, hem + 0.06, 0.4), (mats[1], counts[1], 0.16, 0.034, 0.03, hem, 0.85), (mats[2], counts[2], 0.135, 0.023, 0.058, hem + 0.08, 0.9)):
        for i in range(n):
            x = i / (n - 1) * 2 - 1
            span_i = span * wide
            L = low + 0.15 * abs(x) ** 1.5 + 0.09 * wavy * math.sin(i * 2.3 + n)
            wave, r = 0.024 * wavy * math.sin(i * 1.9 + n), rad * (0.8 + 0.35 * math.sin(i * 2.7 + n) ** 2)
            d = deep + 0.012 * math.sin(i * 3.1)
            at = lambda t: 1.46 - (1.46 - L) * t
            out.append(lock([(x * 0.08, -0.08 + abs(x) * 0.045, 1.78 - abs(x) * 0.07), (x * 0.105, -0.13 + abs(x) * 0.05 - d * 0.5, 1.62), (x * span_i * 0.85 + wave * 0.6, -0.185 - d, 1.46), (x * span_i - wave, -0.225 - d, at(0.3)), (x * span_i + wave * 1.2, -0.245 - d, at(0.6)), (x * span_i * 0.86 - wave * 0.8, -0.262 - d, at(0.83)), (x * span_i * 0.8 + wave * 0.9, -0.275 - d, L)],
                             [0.004, r * 0.75, r, r, r * 0.86, r * 0.5, 0.001], mat, cape_w, seg=6, n=10, tuft=mat is mats[2] or i in (0, n - 1), flat=flat, up=(0, 1, 0), section=ridged))
    return out


def braid(pts, r, mats, w=cape_w, twist=2.2, n=14, ring=None):
    """Bím ba lọn đan qua lại; `ring` là chất của vòng khóa ở đầu và cuối bím."""
    line = [V(p) for p in pts]

    def mid(t):
        x = t * (len(line) - 1)
        i = min(int(x), len(line) - 2)
        return line[i].lerp(line[i + 1], x - i)
    out = []
    for s in range(3):
        way = []
        for i in range(n + 1):
            t = i / n
            a = t * twist * 2 * math.pi + s * 2.0944
            way.append(tuple(mid(t) + V((math.sin(a), 0.45 * math.sin(2 * a), 0)) * r * 0.62 * (1 - 0.45 * t)))
        out.append(lock(way, [r * 0.62, r * 0.66, r * 0.5, r * 0.34], mats[(1, 2, 1)[s]], w, seg=4, n=n))
    end = line[-1]
    out.append(lock([tuple(end + V((0, 0, 0.02))), tuple(end - V((0, 0, r * 1.6))), tuple(end - V((0, -r * 0.4, r * 3.6)))], [r * 0.4, r * 0.75, 0.001], mats[2], w, seg=6, n=4, section=ridged))
    if ring:
        for t, k in ((0.03, 0.95), (0.52, 0.86), (0.98, 0.62)):
            q = mid(t)
            out.append(curve([tuple(q + V((0, 0, 0.014))), tuple(q - V((0, 0, 0.014)))], [r * k * 1.25] * 2, ring, w, seg=7, n=1))
    return out


def nape_locks(mats, n, low, flare=0.03, jag=0.03, r=0.026, tip=None):
    """Tóc cắt ngắn ngang gáy: lọn ngắn dày ôm nửa sau đầu."""
    out = []
    for i in range(n):
        a = math.radians(98 + 164 * i / (n - 1))
        s, c = math.sin(a), math.cos(a)
        z = low + jag * math.sin(i * 2.9) + 0.03 * abs(s)
        p = lambda k, zz: (s * (0.1 + k), HC[1] - 0.012 + c * (0.12 + k), zz)
        out.append(lock([p(0.0, 1.79), p(0.012, 1.69), p(0.012 + flare * 0.4, (1.69 + z) / 2), p(flare, z)], [0.012, r, r * 0.95, 0.002], mats[1 + i % 2], front, seg=6, n=5, flat=0.7, up=(s, c, 0), section=ridged))
        if tip and i % 2:
            out.append(lock([p(flare * 0.7, z + 0.035), p(flare + 0.004, z - 0.004)], [0.009, 0.001], tip, front, seg=4, n=1))
    return out


# Kiểu tóc của từng bộ: dáng sau lưng phải khác nhau ngay từ bóng đen.
def hair_king():
    """Búi cao cuộn hai vòng, trâm vàng cài chéo, ba lọn xoăn buông sau gáy."""
    bun = (0, -0.135, 1.86)
    out = locks_front(RAVEN, 0.62, (0, 1, 4)) + comb(RAVEN, lambda k: (k * 0.02, -0.12, 1.85), n=6)
    out.append(ball((0, -0.155, 1.86), (0.062, 0.05, 0.062), RAVEN[0], 'head', seg=8, rings=5))
    coil = [(math.sin(a) * (0.082 - a * 0.0038), -0.15 - a * 0.0042, 1.86 + math.cos(a) * (0.08 - a * 0.0038)) for a in [i * 0.62 for i in range(21)]]
    out.append(lock(coil, [0.026, 0.032, 0.03, 0.024], RAVEN[1], 'head', seg=6, n=22, section=ridged))
    for k in (1, -1):
        out.append(curve([(k * 0.17, -0.19, 1.95), (-k * 0.15, -0.17, 1.78)], [0.007, 0.005], OLDGOLD, 'head', seg=6, n=1))
        out.append(ball((k * 0.178, -0.192, 1.955), (0.018, 0.018, 0.022), RUNE, 'head', seg=6, rings=4))
    for x, low in ((-0.06, 1.3), (0.0, 1.2), (0.06, 1.33)):
        out.append(lock([(x * 0.8, -0.1, 1.68), (x + 0.02, -0.165, 1.58), (x - 0.022, -0.21, 1.48), (x + 0.02, -0.235, 1.39), (x, -0.25, low)], [0.012, 0.022, 0.021, 0.017, 0.001], RAVEN[2 if x else 1], cape_w, seg=6, n=12, section=ridged))
    return out


def hair_blood():
    """Tóc đen suôn dài quá hông."""
    return locks_front(RAVEN, 1.25, (0, 1, 2, 4)) + hair_back(RAVEN, 0.86, 0.3, (4, 6, 5), 0.8)


def hair_legion():
    """Cắt ngang gáy gọn dưới vành mũ trụ."""
    return locks_front(SNOW, 0.5, (0, 2), cap=False) + nape_locks(SNOW, 9, 1.5, 0.022, 0.012, 0.03)


def hair_marrow():
    """Hai bím dày buông sau lưng, khóa bằng vòng xương."""
    root = lambda k: (k * 0.075, -0.1, 1.64)
    out = locks_front(SNOW, 0.8, (0, 1, 4)) + comb(SNOW, root, n=5)
    for k in (1, -1):
        out += braid([root(k), (k * 0.115, -0.2, 1.52), (k * 0.14, -0.27, 1.38), (k * 0.15, -0.3, 1.2), (k * 0.14, -0.31, 1.0), (k * 0.13, -0.32, 0.84)], 0.05, SNOW, twist=2.6, n=18, ring=BONE)
    return out


def hair_myth():
    """Tóc bồng bềnh như dưới nước: từng lọn dài tỏa ra rồi quăn ngược lên."""
    out = locks_front(LILAC, 0.85, (0, 1, 4)) + comb(LILAC, n=5)
    for i in range(11):
        x = i / 10 * 2 - 1
        far, low = 0.3 + 0.1 * math.sin(i * 2.3), 1.42 - 0.34 * (1 - abs(x)) - 0.08 * (i % 2)
        out.append(lock([(x * 0.07, -0.08, 1.76), (x * 0.13, -0.17, 1.62), (x * 0.2 + 0.02 * math.sin(i * 1.7), -0.24, (1.62 + low) / 2), (x * far, -0.3, low), (x * (far + 0.09), -0.38, low + 0.02), (x * (far + 0.07), -0.4, low + 0.12)], [0.012, 0.03, 0.032, 0.026, 0.015, 0.001], LILAC[i % 3], cape_w, seg=6, n=11, flat=0.85, section=ridged))
    return out


def hair_ember():
    """Cắt lởm chởm sát gáy, ngọn còn cháy đỏ."""
    return locks_front(COPPER, 0.42, (0, 1, 2, 4), cap=False) + nape_locks(COPPER, 11, 1.55, 0.062, 0.035, 0.026, RUNE)


def hair_plague():
    """Bím lệch vắt qua vai trái ra trước ngực."""
    return locks_front(STRAW, 0.45, (0, 2), cap=False) + braid([(-0.09, -0.07, 1.68), (-0.15, -0.05, 1.54), (-0.165, 0.09, 1.46), (-0.13, 0.185, 1.32), (-0.115, 0.2, 1.16), (-0.12, 0.2, 1.02)], 0.042, STRAW, front, twist=2.4, n=16, ring=OLDGOLD)


# ---------- áo ----------
PROF = [(1.0, 0.15, 0.12), (1.09, 0.122, 0.098), (1.18, 0.13, 0.104), (1.28, 0.152, 0.122), (1.38, 0.165, 0.12), (1.46, 0.155, 0.098), (1.51, 0.09, 0.078), (1.56, 0.06, 0.064), (1.64, 0.056, 0.06)]


def bust(a, z, off=0.0):
    k = next((i for i in range(len(PROF) - 2) if z <= PROF[i + 1][0]), len(PROF) - 2)
    t = clamp((z - PROF[k][0]) / (PROF[k + 1][0] - PROF[k][0]))
    rx, ry = (PROF[k][i] + (PROF[k + 1][i] - PROF[k][i]) * t for i in (1, 2))
    front = max(0, math.cos(a))
    y = math.cos(a) * ry + 0.024 * front ** 2 * gauss(z - 1.33, 0.075)
    return C((math.sin(a) * (rx + off), y + math.cos(a) * off, z))


def robe_torso(cloth=AZURE, trim=SILVER, top=1.64, gorgeted=True):
    w = lambda u, v, p: W_TORSO(p)
    out = [grid(20, 15, lambda u, v: bust(u * 2 * math.pi, 1.0 + (top - 1.0) * v, 0.0 if top > 1.5 else 0.004), cloth, w, closed=True)]
    # Yếm bạc chạm hình chữ V và đai nhọn trước bụng.
    def gorget(u, v):
        a = (u - 0.5) * 2.5
        low = 1.4 - 0.15 * (1 - abs(u * 2 - 1)) ** 1.3
        return bust(a, 1.53 - v * (1.53 - low), 0.012)
    if gorgeted:
        out.append(grid(16, 5, gorget, trim, w))
        out.append(tube([gorget(i / 16, 1.0) for i in range(17)], [0.007, 0.007], trim, w, seg=4, n=22))
        for e in (0.2, 0.36, 0.64, 0.8):  # gân nổi tỏa từ cổ, chia yếm thành từng múi
            out.append(tube([gorget(e + (0.5 - e) * 0.35 * v, v) for v in (0.05, 0.5, 0.97)], [0.0045, 0.0035], trim, w, seg=4, n=5))
    out.append(ellipsoid(bust(0, 1.375, 0.02), (0.022, 0.014, 0.034), CRYSTAL, 'chest', seg=6, rings=4))

    for k in (1, -1):  # hai đường chỉ bạc chạy từ yếm xuống đai
        out.append(tube([bust(k * a, z, 0.004) for a, z in ((0.75, 1.43), (0.55, 1.3), (0.34, 1.14))], [0.006, 0.006], trim, w, seg=4, n=6))
    zt = min(top, 1.585)
    out.append(tube([bust(i / 14 * 6.2832, zt, 0.004) for i in range(15)], [0.007, 0.007], trim, 'neck' if zt > 1.5 else w, seg=5, n=14))
    return out


def waist(deg, z, off=0.03):
    """Điểm trên eo, dùng chung cho mọi thắt lưng."""
    return bust(math.radians(deg), z, off) if z > 1.1 else layer(deg, z, off + 0.085)


def belt(mat, trim, up=0.055, low=0.06, dip=0.13, top=1.125, tilt=0.0):
    """Đai ôm eo: `up`, `dip` là mũi nhọn vểnh lên và chúc xuống trước bụng, `tilt` lệch hông."""
    w = lambda u, v, p: W_TORSO(p)

    def fn(u, v):
        a = u * 2 * math.pi
        f = max(0, math.cos(a)) ** 6
        return waist(u * 360, top + up * f + tilt * math.sin(a) - v * (low + dip * f))
    out = [grid(20, 3, fn, mat, w, closed=True)]
    return out + [tube([fn(i / 20, e) for i in range(21)], [0.0075, 0.0075], trim, w, seg=4, n=30) for e in (0.0, 1.0)]


def cord(mat, a0, a1, z0, z1, sag, r=0.012, grow=0.115, n=12, w='hips'):
    """Dây hay xích võng quanh hông từ góc a0 tới a1."""
    return tube([layer(a0 + (a1 - a0) * i / 6, z0 + (z1 - z0) * i / 6 - sag * math.sin(i / 6 * math.pi), grow) for i in range(7)], [r, r], mat, w, seg=5, n=n)


def pend(deg, z, grow, drop, r, mat, tip=None):
    """Vật treo dưới đai, đung đưa theo tà."""
    a, b = layer(deg, z, grow), layer(deg, z - drop, grow + 0.012)
    out = [tube([a, (a + b) / 2, b], [r * 0.4, r * 0.4], mat, lambda u, v, p: skirt_weights(deg, p.z), seg=4, n=2)]
    if tip:
        out.append(ellipsoid(b, (r, r, r * 1.5), tip, skirt_weights(deg, z - drop), seg=6, rings=4))
    return out


def layer(deg, z, grow):
    """Mặt nền chung của mọi lớp váy: eo thắt, xòe dần theo chuỗi xương; grow tách các lớp."""
    a = math.radians(deg)
    if z > 0.98:
        k = (z - 0.98) / 0.12
        g = grow * (0.6 - 0.35 * k)
        return C((math.sin(a) * (0.175 - 0.052 * k + g), math.cos(a) * (0.14 - 0.042 * k + g), z))
    return C(coat_point(deg, z, grow * (0.6 + 0.4 * clamp((0.98 - z) / 0.2))))


def coat_w(deg, z):
    """Như kit.coat_weights nhưng chuyển đốt liền mạch."""
    if z > 0.98:
        return coat_weights(deg, z)
    (d0, i0), (d1, i1) = sorted((abs((a - deg + 180) % 360 - 180), i) for i, a in enumerate(COAT))[:2]
    side = d1 / max(1e-6, d0 + d1)
    x = max(0, min(2.999, (COAT_Z[0] - z) / 0.26))
    top = (1 - clamp(x / 0.6)) * 0.75
    out = {f'coat{i}_{j}': w * ww * (1 - top) for i, w in ((i0, side), (i1, 1 - side)) for j, ww in blend(int(x), x - int(x))}
    if top:
        out['hips'] = top
    return out


def skirt_weights(deg, z):
    """Chuỗi vải cộng thêm chân: dưới gối vải đi theo cẳng chân nên chân không đâm thủng váy giữa hai chuỗi."""
    out = coat_w(deg, z)
    a = math.radians(deg)
    c = math.cos(a)
    f = 0.5 * clamp((c - 0.05) / 0.5) if c > 0 else 0.75 * clamp((-c - 0.2) / 0.5)
    f *= clamp((0.98 - z) / 0.2) * (1 - 0.2 * clamp((0.5 - z) / 0.4))
    f *= 1 - 0.75 * clamp((c - 0.75) / 0.2) * clamp((0.84 - z) / 0.22)  # vạt giữa vắt qua đùi rồi rủ thẳng xuống, không chìa ra như tấm ván
    if f < 0.02:
        return out
    k = clamp(0.5 + math.sin(a) * 1.6)
    low = clamp((0.58 - z) / 0.14)
    out = {n: w * (1 - f) for n, w in out.items()}
    for s, side in (('R', k), ('L', 1 - k)):
        out[f'thigh_{s}'], out[f'shin_{s}'] = f * side * (1 - low), f * side * low
    return dict(sorted(((n, w) for n, w in out.items() if w > 0.01), key=lambda kv: -kv[1])[:4])


def skirt(mat, a0, a1, hem, grow, folds, depth=0.02, nu=28, nv=8, trim=0.0, sides=0.0, metal=SILVER):
    """Một lớp váy theo các chuỗi xương vạt áo; hem(u) là cao độ gấu.

    Mọi lớp chung các hàng lưới cách nhau 0,1 m (chỉ hàng cuối theo gấu) nên khi uốn không lún vào nhau.
    """
    def at(u, z):
        deg = a0 + (a1 - a0) * u
        a = math.radians(deg)
        fold = 1.5 * depth * (math.sin(a * folds) + 0.5 * math.sin(a * folds * 1.7 + 1.3)) * clamp((1.02 - z) / 0.42)  # nếp lớn chen nếp nhỏ
        return layer(deg, z, grow) + C((math.sin(a) * fold, math.cos(a) * fold, 0))

    def fn(u, v):
        j = min(int(v * nv + 1e-6), nv - 1)
        z0, z1 = 1.1 - j * 0.1, hem(u) if j == nv - 1 else 1.0 - j * 0.1
        return at(u, z0 + (z1 - z0) * (v * nv - j))
    wt = lambda u, v, p: skirt_weights(a0 + (a1 - a0) * u, p.z)
    out = [outward(grid(nu, nv, fn, mat, wt))]
    if trim:
        out.append(strip(lambda u, v: at(u, hem(u) + trim * 1.5 * (1 - v)), wt, STITCH[metal.name], nu, 1))
        out.append(strip(lambda u, v: at(u, hem(u) + 0.013 * (1 - v)), wt, metal, nu, 1, off=0.011))
    if sides:
        for e in (0, 1):
            out.append(strip(fn, wt, STITCH[metal.name], 1, nv, u0=e, u1=abs(e - sides), off=0.012))
    return out


zig = lambda n, hi, lo: lambda u: hi - (hi - lo) * (1 - abs((u * n) % 1 * 2 - 1))
swept = lambda low, high: lambda u: low + (high - low) * abs(u * 2 - 1) ** 2.4  # gấu dài sau, vén dần ra trước


def panel(mat, metal, low, wide=17, seal=RUNE, grow=0.04):
    """Vạt giữa nhọn đuôi, mang ấn chú phát sáng."""
    out = skirt(mat, -wide, wide, lambda u: low + 0.14 * abs(u * 2 - 1), grow, 17, 0.008, nu=8, nv=8, trim=0.04, sides=1 / 6, metal=metal)
    for i, s in enumerate((1.0, 0.8, 0.8)):
        z = 0.86 - i * 0.12
        if z < low + 0.14:
            break
        p = layer(0, z, grow) + C((0, 0.009, 0))
        out.append(Part([p + C((dx * s, 0, dz * s)) for dx, dz in ((0, 0.042), (0.017, 0), (0, -0.042), (-0.017, 0))], [(0, 1, 2, 3)], seal, skirt_weights(0, z)))
    return out


def ribbon(mat, deg, half, low, grow, metal=None, seal=None, tip=0.05, nv=7):
    """Một dải vải hẹp nhọn đuôi rủ từ đai."""
    return skirt(mat, deg - half, deg + half, lambda u: low + tip * abs(u * 2 - 1), grow, 0, 0, nu=2, nv=nv, trim=0.03 if metal else 0, metal=metal or SILVER)


def robe_start():
    # Áo đi đường: tà vải mộc sáng xẻ trước, vén hai bên nên thấy giày và cẳng chân; lớp ngoài xanh.
    out = skirt(LINEN, 42, 318, swept(0.33, 0.6), 0.02, 9, 0.026, nu=30, nv=8, trim=0.05, sides=1 / 30)
    out += skirt(AZURE, 56, 304, zig(5, 0.86, 0.72), 0.05, 6, 0.012, nu=30, nv=4, trim=0.035)
    return out + panel(AZURE, SILVER, 0.5, 20) + belt(LEATHER, OLDGOLD)


def robe_grave():
    # Canh Mộ: vải liệm xé quét đất, từng dải băng quấn rủ quanh, xích sắt võng hai vòng treo chìa khóa mộ.
    ragged = lambda u: 0.13 + 0.09 * abs((u * 15) % 1 * 2 - 1) + 0.05 * math.sin(u * 29) ** 2
    torn = lambda base, n, deep: lambda u: base + deep * abs((u * n) % 1 * 2 - 1) + 0.05 * math.sin(u * 17 + n) ** 2
    out = skirt(NAVY, 16, 344, ragged, 0.02, 13, 0.036, nu=45, nv=9)
    out += skirt(AZURE, 34, 326, torn(0.42, 11, 0.13), 0.055, 9, 0.022, nu=33, nv=7)
    out += skirt(NAVY, 52, 308, torn(0.72, 8, 0.1), 0.085, 7, 0.016, nu=24, nv=4)
    for i, (d, low) in enumerate(((-9, 0.3), (12, 0.42), (62, 0.3), (118, 0.22), (150, 0.34), (205, 0.24), (248, 0.36), (292, 0.44))):
        out += ribbon(CANVAS if i % 2 else AZURE, d, 7, low, 0.09 if 30 < d < 330 else 0.05, tip=0.06)
    for a0, a1, z0, z1 in ((60, 215, 0.93, 0.62), (145, 310, 0.6, 0.9)):  # băng liệm quấn chéo quanh hông
        out.append(tube([layer(a0 + (a1 - a0) * i / 8, z0 + (z1 - z0) * i / 8, 0.105) for i in range(9)], [0.024, 0.024], CANVAS, lambda u, v, p, a0=a0, a1=a1: skirt_weights(a0 + (a1 - a0) * v, p.z), seg=4, n=12, flat=0.35))
    for z, sag, a0 in ((1.03, 0.1, 20), (1.0, 0.2, -70)):
        out.append(cord(SILVER, a0, a0 + 200, z, z, sag, 0.013, 0.13, 16))
    for d, drop in ((34, 0.16), (48, 0.24), (62, 0.14)):  # chùm chìa khóa
        out += pend(d, 0.93, 0.15, drop, 0.018, SILVER, SILVER)
    return out + belt(CANVAS, SILVER, 0.0, 0.09, 0.0, 1.13)


def robe_blood():
    # Huyết Nguyệt: tà cánh dơi, trước vén tới đùi, sau kéo lê thành sáu mũi nhọn; đai trăng khuyết.
    bat = lambda u: 0.1 + 0.62 * abs(u * 2 - 1) ** 1.5 + 0.17 * math.sin((u * 6) % 1 * math.pi) ** 0.8
    out = skirt(NAVY, 26, 334, bat, 0.05, 6, 0.03, nu=48, nv=9, trim=0.03)
    out += skirt(AZURE, 70, 290, lambda u: 0.5 + 0.12 * math.sin((u * 5) % 1 * math.pi) ** 0.8, 0.075, 6, 0.014, nu=30, nv=6)
    for d in (45, 97, 150, 210, 263, 315):  # nan cánh nổi chạy xuống từng mũi
        u = (d - 26) / 308
        out.append(tube([layer(d, z, 0.075) for z in (0.98, 0.72, max(0.5, bat(u) + 0.08), bat(u) + 0.02)], [0.011, 0.008, 0.003], SILVER, lambda uu, vv, p, d=d: skirt_weights(d, p.z), seg=4, n=6))
    moon = [layer(math.degrees(0.42 * math.sin(a)), 1.03 - 0.1 * math.cos(a), 0.14) for a in [math.radians(x) for x in range(-125, 126, 25)]]
    out.append(tube(moon, [0.002, 0.018, 0.026, 0.018, 0.002], SILVER, 'hips', seg=6, n=16))
    out.append(ellipsoid(layer(0, 1.03, 0.14), (0.026, 0.018, 0.034), CRYSTAL, 'hips', seg=6, rings=4))
    return out + belt(BOOT, SILVER, 0.02, 0.07, 0.03, 1.12)


def robe_marrow():
    # Tủy Lạnh: váy lông ba tầng tới gối, xương sườn ôm hông, tà xương sống rủ trước.
    out = skirt(NAVY, 60, 300, lambda u: 0.36 + 0.06 * abs((u * 9) % 1 * 2 - 1), 0.0, 8, 0.02, nu=27, nv=7)
    for hem, grow, n in ((0.5, 0.03, 14), (0.68, 0.055, 12), (0.85, 0.08, 10)):
        out += skirt(PLUME, 14, 346, lambda u, h=hem, n=n: h + 0.12 * abs((u * n) % 1 * 2 - 1) ** 0.7, grow, 9, 0.014, nu=n * 3, nv=3 + int((0.9 - hem) * 6))
    for k in (1, -1):
        for i in range(3):
            z = 1.05 - i * 0.075
            out.append(tube([layer(k * d, z + dz, 0.13 + 0.01 * i) for d, dz in ((172, 0.03), (110, 0.01), (60, -0.04), (24 + i * 7, -0.1))], [0.02, 0.018, 0.015, 0.001], BONE, 'hips', seg=5, n=9))
    for i in range(6):  # đốt sống nối nhau thành tà giữa
        z = 0.98 - i * 0.085
        out.append(ellipsoid(layer(0, z, 0.11), (0.036 - i * 0.003, 0.024, 0.034), BONE, skirt_weights(0, z), seg=6, rings=4))
    return out + belt(LEATHER, BONE, 0.0, 0.07, 0.0, 1.13)


def robe_plague():
    # Thầy thuốc: áo khoác da dài thẳng, tạp dề da trước, túi thuốc và lọ sáng treo hai đai chéo.
    out = skirt(CANVAS, 40, 320, lambda u: 0.12 + 0.07 * abs((u * 13) % 1 * 2 - 1), 0.0, 12, 0.03, nu=39, nv=9)  # váy lót vải thô lòi dưới gấu
    split = lambda u: 0.22 + 0.2 * gauss(u - 0.5, 0.05)  # đuôi áo xẻ giữa
    out += skirt(BOOT, 24, 336, split, 0.035, 11, 0.034, nu=48, nv=8, trim=0.03, sides=1 / 48, metal=OLDGOLD)
    out += skirt(LEATHER, 60, 300, lambda u: 0.62 + 0.07 * abs((u * 9) % 1 * 2 - 1), 0.075, 9, 0.022, nu=36, nv=5, trim=0.022, metal=OLDGOLD)
    out += skirt(BOOT, 74, 286, zig(7, 0.86, 0.77), 0.105, 7, 0.012, nu=28, nv=3, trim=0.022, metal=OLDGOLD)
    for k in (1, -1):  # hai hàng cúc và đai cài chạy dọc đường xẻ sau
        for i in range(5):
            z = 0.7 - i * 0.09
            out.append(ellipsoid(layer(180 + k * 11, z, 0.1), (0.016, 0.012, 0.016), OLDGOLD, skirt_weights(180 + k * 11, z), seg=5, rings=3))
    for d, drop in ((140, 0.22), (158, 0.3), (203, 0.26), (222, 0.18)):
        out += pend(d, 0.93, 0.15, drop, 0.026, OLDGOLD, RUNE if d in (158, 222) else WOOD)
    out += skirt(LEATHER, -22, 22, lambda u: 0.4 - 0.05 * math.sin(u * math.pi), 0.03, 0, 0, nu=8, nv=7)
    for z in (0.86, 0.7):
        out.append(cord(OLDGOLD, -20, 20, z, z, 0.015, 0.006, 0.045, 6, lambda u, v, p: skirt_weights(0, p.z)))
    for d, z, s in ((52, 0.88, 1.0), (308, 0.9, 1.15), (282, 0.84, 0.8)):
        out.append(bevel_box(layer(d, z, 0.13), (0.09 * s, 0.08 * s, 0.12 * s), LEATHER, skirt_weights(d, z), rot=rot('Z', -d), b=0.3))
        out.append(ellipsoid(layer(d, z + 0.01, 0.175), (0.012, 0.012, 0.014), OLDGOLD, skirt_weights(d, z), seg=5, rings=3))
    for d in (72, 86, 100):
        out += pend(d, 0.98, 0.13, 0.12, 0.024, OLDGOLD, RUNE)
    out.append(cord(LEATHER, -60, 130, 1.12, 0.96, 0.04, 0.02, 0.115, 14))
    return out + belt(LEATHER, OLDGOLD, 0.0, 0.085, 0.0, 1.14)


def robe_frost():
    # Nữ tu: váy chuông kín chạm đất, khăn tế trắng dài trước sau, dây thừng thắt nút, nhũ băng viền gấu.
    out = skirt(NAVY, 12, 348, lambda u: 0.1, 0.045, 8, 0.03, nu=40, nv=9, trim=0.05)
    for d in (0, 180):
        out += skirt(ICE, d - 17, d + 17, lambda u: 0.17, 0.08, 0, 0, nu=6, nv=9, trim=0.05)
    out.append(cord(ICE, -30, 330, 1.05, 1.05, 0.0, 0.019, 0.1, 20))
    for d, drop in ((22, 0.4), (30, 0.5)):
        out += pend(d, 1.04, 0.13, drop, 0.03, ICE, ICE)
    for i in range(11):  # nhũ băng mọc ngược quanh gấu
        d = 28 + i * 30.4
        a, b = layer(d, 0.13, 0.075), layer(d + 3, 0.3 + 0.1 * (i % 3), 0.1)
        out.append(tube([a, a.lerp(b, 0.35), b], [0.02, 0.026, 0.001], CRYSTAL, skirt_weights(d, 0.16), seg=5, n=3))
    return out


def robe_ember():
    # Vua Lò Nung: giáp váy sắt ba hàng phiến xếp ngói, khe than hồng, trong là váy da cháy sém.
    out = skirt(CINDER, 48, 312, lambda u: 0.3 + 0.08 * abs((u * 8) % 1 * 2 - 1), 0.0, 8, 0.02, nu=24, nv=7)
    for i, (z, n) in enumerate(((1.04, 9), (0.89, 9), (0.74, 8))):
        for k in range(n):
            d = 22 + (k + (0.5 if i % 2 else 0.0)) * 316 / n + 12
            if d > 338:
                continue
            hw = 150 / n

            def plate(u, v, d=d, z=z, hw=hw, i=i):
                x = u * 2 - 1
                return layer(d + x * hw, z - 0.19 * v - 0.03 * (1 - x * x) * v, 0.1 + 0.03 * v - 0.012 * i - 0.018 * x * x)
            out.append(outward(grid(3, 2, plate, SOOT, lambda u, v, p, d=d: skirt_weights(d, p.z))))
        out.append(cord(RUNE, 20, 340, z - 0.155, z - 0.155, 0.0, 0.009, 0.088 - 0.012 * i, 22, lambda u, v, p: skirt_weights(20 + 320 * v, p.z)))
    out += skirt(LEATHER, -20, 20, lambda u: 0.52 + 0.05 * abs((u * 3) % 1 * 2 - 1), 0.05, 0, 0, nu=9, nv=6, trim=0.03, metal=OLDGOLD)
    out.append(bevel_box(layer(0, 1.04, 0.15), (0.15, 0.04, 0.12), SOOT, 'hips', b=0.25))
    out.append(ellipsoid(layer(0, 1.04, 0.178), (0.03, 0.014, 0.03), RUNE, 'hips', seg=6, rings=4))
    return out + belt(BOOT, OLDGOLD, 0.0, 0.08, 0.0, 1.13)


def robe_legion():
    # Quân đoàn: váy lính bằng dải da bịt thép tới gối, vạt cờ hẹp trước, áo choàng ngắn lệch một bên hông.
    out = skirt(NAVY, 0, 360, lambda u: 0.62, 0.0, 9, 0.014, nu=28, nv=5)
    for i in range(14):
        d = 13 + i * 25.7
        low = 0.56 + 0.02 * (i % 2)
        out += skirt(BOOT, d - 9, d + 9, lambda u, l=low: l + 0.02 * abs(u * 2 - 1), 0.04, 0, 0, nu=2, nv=5)
        out.append(ellipsoid(layer(d, low + 0.04, 0.05), (0.03, 0.014, 0.036), SILVER, skirt_weights(d, low), seg=6, rings=4))
    out += skirt(AZURE, 100, 250, lambda u: 0.26 + 0.34 * u, 0.075, 7, 0.024, nu=20, nv=8, trim=0.04, metal=OLDGOLD)
    out += ribbon(AZURE, 0, 9, 0.36, 0.06, OLDGOLD)
    out.append(ellipsoid(layer(0, 1.05, 0.13), (0.06, 0.022, 0.06), OLDGOLD, 'hips', seg=10, rings=5))
    out.append(ellipsoid(layer(0, 1.05, 0.15), (0.024, 0.016, 0.03), CRYSTAL, 'hips', seg=6, rings=4))
    return out + belt(SILVER, OLDGOLD, 0.0, 0.09, 0.0, 1.13)


def robe_king():
    # Áo chầu: ba lớp dài quét đất, xẻ cao hai bên vạt giữa để lúc chạy vẫn thấy chân.
    out = skirt(NIGHT, 30, 330, lambda u: 0.14 + 0.34 * abs(u * 2 - 1) ** 2.2, 0.035, 11, 0.03, nu=38, nv=9, trim=0.07, sides=1 / 32, metal=OLDGOLD)
    out += skirt(DUSK, 44, 316, zig(7, 0.66, 0.46), 0.062, 7, 0.012, nu=42, nv=6, trim=0.04, metal=OLDGOLD)
    out += skirt(NIGHT, 60, 300, zig(5, 0.86, 0.74), 0.084, 5, 0.008, nu=30, nv=3, trim=0.03, metal=OLDGOLD)
    return out + panel(DUSK, OLDGOLD, 0.2, 16) + belt(BOOT, OLDGOLD)


def robe_myth():
    # Thần đã chết: váy bó hẹp tới gối, mười xúc tu dài ngắn đầu vuốt vàng quăn lên, đai hình con mắt.
    out = skirt(NIGHT, 0, 360, lambda u: 0.4 + 0.05 * math.sin(u * 40) ** 2, -0.02, 6, 0.012, nu=26, nv=7)
    for i in range(11):
        d = 14 + i * 33.2 if i < 10 else 0
        low, k = 0.12 + 0.13 * ((i * 7) % 4) / 3, 1 if i % 2 else -1
        way = [layer(d, 1.02, 0.1), layer(d + 4 * k, 0.8, 0.07), layer(d - 5 * k, 0.55, 0.075), layer(d + 6 * k, low + 0.14, 0.09), layer(d + 9 * k, low, 0.16), layer(d + 5 * k, low + 0.05, 0.26)]
        out.append(tube(way, [0.03, 0.042, 0.036, 0.026, 0.016, 0.001], DUSK if i % 3 else NIGHT, lambda u, v, p, d=d: skirt_weights(d, p.z), seg=6, n=12, section=lambda a: 1 + 0.12 * math.cos(3 * a)))
        out.append(tube([way[3], way[4], way[5]], [0.029, 0.02, 0.001], OLDGOLD, skirt_weights(d, low), seg=5, n=4))
    lid = lambda s: [layer(x, 1.05 + s * 0.065 * (1 - (x / 34) ** 2), 0.14) for x in range(-34, 35, 17)]
    out += [tube(lid(s), [0.004, 0.02, 0.004], OLDGOLD, 'hips', seg=5, n=10) for s in (1, -1)]
    out.append(ellipsoid(layer(0, 1.05, 0.13), (0.045, 0.02, 0.045), RUNE, 'hips', seg=8, rings=5))
    return out + belt(NIGHT, OLDGOLD, 0.03, 0.08, 0.05, 1.13)


def mantle(mat, trim, hem=0.3, width=1.0, tails=0.16, nv=9):
    """Áo choàng lưng, gấu hai đuôi, viền kim loại."""
    def fn(u, v):
        x = u * 2 - 1
        low = hem + tails * gauss(x, 0.22) + 0.12 * abs(x) ** 3
        z = 1.47 - v * (1.47 - low)
        w = (0.15 + 0.15 * v ** 0.8) * width
        back = -0.125 - 0.3 * v ** 0.8 + 0.08 * x * x * (1 - v * 0.6)
        return C((x * w, back + (0.05 * math.sin(x * 11) + 0.02 * math.sin(x * 23 + 1)) * v ** 0.7, z))
    wt = lambda u, v, p: cape_w(p) if p.z < 1.44 else {'chest': 1.0}
    out = [outward(grid(24, nv, fn, mat, wt)), strip(fn, wt, STITCH[trim.name], 24, 1, v0=0.92, v1=1.0), strip(fn, wt, trim, 24, 1, v0=0.985, v1=1.004, off=0.011)]
    return out + [strip(fn, wt, STITCH[trim.name], 1, nv, u0=e, u1=abs(e - 0.06)) for e in (0, 1)]


def collar(cloth=NAVY, lining=ICE, trim=SILVER, tall=1.0):
    """Cổ áo cao: hai cánh loe hai bên, chừa lưng cho tóc."""
    def fn(u, v, off=0.0):
        a = math.radians(42 + 116 * u)
        tip = 0.09 + 0.2 * math.sin(clamp(u * 1.25) * math.pi / 2) * (1 - 0.45 * clamp((u - 0.75) / 0.25) ** 2)
        r = 0.088 + 0.115 * v ** 1.4 + off
        return C((math.sin(a) * (r + 0.012), math.cos(a) * r - 0.012, 1.485 + tip * v * tall))
    w = lambda u, v, p: {'chest': 1.0} if p.z < 1.52 else {'chest': 0.75, 'neck': 0.25}
    side = [outward(grid(10, 5, fn, cloth, w)), outward(grid(10, 5, lambda u, v: fn(u, v, -0.008), lining, w), flip=True)]
    side.append(tube([fn(0, x / 5, -0.004) for x in range(6)] + [fn(x / 10, 1, -0.004) for x in range(1, 11)] + [fn(1, 1 - x / 5, -0.004) for x in range(1, 5)], [0.0085, 0.0085], trim, lambda u, v, p: w(u, v, p), seg=4, n=22))
    return both(side)


def petal(root, tip, width, lift, mat, w, rim=SILVER):
    """Phiến giáp vai hình cánh hoa: gốc bầu, mũi nhọn, có sống giữa."""
    a, b = C(root), C(tip)
    d = b - a
    s = d.cross(V((0, 0, 1))).normalized()
    n = s.cross(d).normalized()

    def fn(u, v):
        x = u * 2 - 1
        wd = width * (math.sin(math.pi * (0.2 + 0.8 * v)) ** 0.75 if v < 0.999 else 0)
        return a + d * v + s * x * wd + n * (lift * math.sin(v * math.pi * 0.8) - abs(x) ** 1.15 * wd * 0.75)
    out = [grid(6, 6, fn, mat, w)]
    if rim:
        out.append(tube([fn(0, x / 6) for x in range(7)] + [fn(1, 1 - x / 6) for x in range(1, 7)], [0.0065, 0.0065], rim, w, seg=4, n=16))
    return out


CLAV = {'clav_R': 0.6, 'arm_R': 0.4}


def shoulders_start():
    p = petal((0.12, -0.01, 1.45), (0.33, -0.03, 1.36), 0.082, 0.06, AZURE, CLAV)
    p += petal((0.1, -0.01, 1.485), (0.27, -0.03, 1.47), 0.07, 0.045, SILVER, 'clav_R', rim=None)
    return both(p)


def shoulders_king():
    p = petal((0.13, -0.01, 1.4), (0.38, -0.03, 1.29), 0.09, 0.075, DUSK, 'arm_R', rim=OLDGOLD)
    p += petal((0.12, -0.01, 1.455), (0.41, -0.03, 1.44), 0.1, 0.075, NIGHT, CLAV, rim=OLDGOLD)
    p += petal((0.1, -0.01, 1.5), (0.43, -0.05, 1.63), 0.095, 0.05, OLDGOLD, 'clav_R', rim=OLDGOLD)
    p.append(ball((0.165, 0.055, 1.515), (0.024, 0.024, 0.03), CRYSTAL, 'clav_R', seg=6, rings=4))
    return both(p)


def circlet():
    ring = lambda deg: (math.sin(math.radians(deg)) * 0.106, HC[1] - 0.006 + math.cos(math.radians(deg)) * 0.122, 1.806 + 0.012 * math.cos(math.radians(deg)))
    out = [tube([C(ring(i * 30)) for i in range(13)], [0.0065, 0.0065], SILVER, 'head', seg=5, n=24), ellipsoid(C(ring(0)) + C((0, 0.006, -0.008)), (0.011, 0.008, 0.02), CRYSTAL, 'head', seg=6, rings=4)]
    # Trâm trăng cài sau gáy.
    out.append(tube([C((math.sin(a) * 0.075, -0.112 - 0.01 * math.cos(a), 1.79 - math.cos(a) * 0.075)) for a in [math.radians(x) for x in range(-125, 126, 25)]], [0.002, 0.011, 0.015, 0.011, 0.002], SILVER, 'head', seg=5, n=16, flat=0.6))
    return out


# ---------- mảnh rời: mũ, vai, lưng của từng trang phục ----------
def shard(base, tip, r, w, mat=None):
    """Gai pha lê: phình ở phần ba dưới, đầu nhọn."""
    a, b = V(base), V(tip)
    return curve([tuple(a), tuple(a.lerp(b, 0.35)), tuple(b)], [r * 0.7, r, 0.001], mat or CRYSTAL, w, seg=5, n=3)


def sheet(fn, nu, nv, mat, w, back=None, thick=0.012):
    """Tấm vải hai mặt: mặt sau lùi vào `thick` theo trục trước sau để ánh sáng không xuyên."""
    return [grid(nu, nv, fn, mat, w), grid(nu, nv, lambda u, v: V(fn(1 - u, v)) + C((0, -thick, 0)), back or mat, w)]


def ragged_cowl(mat, spread, drop, teeth, w=None):
    """Khăn vai gấu xé: mỗi múi dài ngắn khác nhau."""
    ws = w or seg_weights(arm, SEGS, ['neck', 'chest', 'clav_R', 'clav_L'], 3)

    def fn(u, v):
        a = u * 2 * math.pi
        torn = 0.09 * abs((u * teeth) % 1 * 2 - 1) * (0.6 + 0.4 * math.sin(u * 23)) * v ** 3
        rx, ry = 0.095 + (spread - 0.095) * v ** 0.75, 0.095 + (spread * 0.66 - 0.095) * v ** 0.8
        fold = 1 + 0.05 * math.sin(a * 9) * v
        return C((math.sin(a) * rx * fold, math.cos(a) * ry * fold - 0.01, 1.6 - (1.6 - drop) * v ** 1.5 + torn))
    return outward(grid(teeth * 4, 6, fn, mat, lambda u, v, p: ws(p), closed=True))


def rim_ring(rx, ry, z, r, mat, tilt=0.0, n=20):
    return tube([C((math.sin(a) * rx, HC[1] - 0.005 + math.cos(a) * ry, z + tilt * math.cos(a))) for a in [i / 16 * 2 * math.pi for i in range(17)]], [r, r], mat, 'head', seg=5, n=n)


def loft_hood(rows, mat, w, nu=20, nv=11, peak=0.0, back=0.05, folds=0.02, inner=SHADOW):
    """Mũ vải ôm sọ: mỗi hàng là một vòng nằm chéo nối điểm đỉnh với điểm cổ trên mặt cắt dọc, ((y, z) trên, (y, z) dưới, nửa bề ngang).

    Hàng đầu là vành quanh mặt, `back` kéo hai bên vành lùi ra sau để nhìn ngang còn thấy mặt; hàng cuối là chóp.
    """
    keys = [V((*a, r)) for a, _, r in rows], [V((*b, 0)) for _, b, _ in rows]

    def on(line, v):  # đường cong trơn qua các hàng
        x = clamp(v) * (len(line) - 1)
        i = min(int(x), len(line) - 2)
        f, p = x - i, [line[max(0, min(len(line) - 1, i + k))] for k in (-1, 0, 1, 2)]
        return p[1] + (p[2] - p[0]) * f * 0.5 + (p[0] * 2 - p[1] * 5 + p[2] * 4 - p[3]) * f * f * 0.5 + (p[1] * 3 - p[0] - p[2] * 3 + p[3]) * f ** 3 * 0.5

    def fn(u, v, off=0.0):
        a = u * 2 * math.pi
        s, c = math.sin(a), math.cos(a)
        top, low = on(keys[0], v), on(keys[1], v)
        mid, half = (top + low) / 2, (top - low) / 2
        rx = max(0.002, top.z * (1 + folds * math.sin(a * 7 + v * 5) * clamp(v * 4)) * (1 - 0.14 * max(0, -c)) - off)
        y = mid.x + half.x * c - back * s * s * (1 - v) ** 2.5
        z = mid.y + half.y * c + peak * max(0, c) ** 8 * math.sin(math.pi * clamp(0.12 + v * 0.9)) - off * c
        return C((s * rx, y, z))
    lining = grid(nu, 3, lambda u, v: fn(u, v * 0.3, 0.012), inner, w, closed=True)
    return [outward(grid(nu, nv, fn, mat, w, closed=True)), outward(lining, flip=True)], fn


def nape(p):
    """Mũ theo đầu, chân mũ ở cổ mềm dần theo thân."""
    k = clamp((p.z - 1.5) / 0.14)
    return {'head': 0.4 + 0.6 * k, 'chest': 0.6 - 0.6 * k}


nape.by_point = True


def grave_hood():
    """Canh Mộ: mũ trùm vòm tròn, chóp nhọn rủ sau gáy, hai lớp khăn vai rách."""
    out, fn = loft_hood([((0.14, 1.885), (0.105, 1.545), 0.122), ((0.095, 1.92), (0.06, 1.525), 0.143), ((0.01, 1.945), (0.0, 1.51), 0.153), ((-0.08, 1.93), (-0.06, 1.51), 0.148), ((-0.16, 1.875), (-0.105, 1.54), 0.126),
                         ((-0.225, 1.8), (-0.15, 1.59), 0.092), ((-0.255, 1.72), (-0.2, 1.62), 0.05), ((-0.262, 1.62), (-0.25, 1.6), 0.003)], NAVY, nape, peak=0.04, back=0.085)
    out.append(tube([V(fn(i / 24, 0.0)) for i in range(25)], [0.012, 0.012], EMB_S, 'head', seg=5, n=30))
    return out + [ragged_cowl(NAVY, 0.31, 1.27, 11), ragged_cowl(CANVAS, 0.25, 1.38, 9)]


def coffin():
    """Nắp quan tài đeo chéo lưng, thò cao hơn vai, khắc dấu thập phát sáng."""
    shape = [(-0.1, 0.0), (0.1, 0.0), (0.19, 0.66), (0.115, 0.98), (-0.115, 0.98), (-0.19, 0.66)]
    m, at = rot('Y', -4), C((-0.06, -0.3, 0.62))  # chóp quá đầu, chân ngang gối: đeo ngay giữa lưng, chỉ ngả nhẹ
    put = lambda x, y, z: at + m @ C((x * 1.22, y - 0.03 * z, z * 1.3))
    n = len(shape)
    verts = [put(x * k, y, 0.49 + (z - 0.49) * k) for y, k in ((0.0, 1.0), (-0.05, 1.0), (-0.085, 0.8)) for x, z in shape]
    faces = [tuple(range(n)), tuple(reversed(range(2 * n, 3 * n)))] + [(r * n + i, r * n + n + i, r * n + n + (i + 1) % n, r * n + (i + 1) % n) for r in (0, 1) for i in range(n)]
    out = [Part(verts, faces, OAK, 'chest')]
    for z, w in ((0.2, 0.135), (0.66, 0.2)):
        out.append(tube([put(-w, 0.004, z), put(-w, -0.06, z), put(-w * 0.75, -0.095, z), put(w * 0.75, -0.095, z), put(w, -0.06, z), put(w, 0.004, z)], [0.016, 0.016], SILVER, 'chest', seg=5, n=10))
    for a, b in (((0, 0.28), (0, 0.86)), ((-0.075, 0.7), (0.075, 0.7))):
        out.append(tube([put(a[0], -0.092, a[1]), put(b[0], -0.092, b[1])], [0.013, 0.013], RUNE, 'chest', seg=4, n=2))
    for z in (0.12, 0.45, 0.8):  # ván ghép và đinh
        out.append(tube([put(-0.1 - 0.08 * clamp(z / 0.66), -0.078, z), put(0.1 + 0.08 * clamp(z / 0.66), -0.078, z)], [0.005, 0.005], SHADOW, 'chest', seg=3, n=1))
    for x, z in ((-0.13, 0.66), (0.13, 0.66), (-0.09, 0.2), (0.09, 0.2)):
        out.append(ball(tuple(C(put(x, -0.1, z))), (0.018, 0.018, 0.018), SILVER, 'chest', seg=6, rings=3))
    for i in range(7):  # dải liệm quấn quanh thân quan, đầu thừa buông xuống
        x = -0.17 + 0.055 * i
        if i in (0, 2, 5):
            out.append(tube([put(x, -0.098, 0.31), put(x * 1.05, -0.105, 0.12), put(x * 1.1, -0.085, -0.1 - 0.05 * (i % 3))], [0.02, 0.022, 0.004], CANVAS, 'chest', seg=4, n=4, flat=0.3))
    out.append(tube([put(-0.165, 0.004, 0.36), put(-0.16, -0.075, 0.35), put(0, -0.1, 0.32), put(0.16, -0.075, 0.29), put(0.165, 0.004, 0.28)], [0.026, 0.026], CANVAS, 'chest', seg=4, n=8, flat=0.4))
    # Dây da quàng ngực.
    out.append(tube([C(p) for p in ((-0.17, -0.13, 1.42), (-0.1, 0.085, 1.45), (0.02, 0.155, 1.3), (0.13, 0.1, 1.13), (0.12, -0.12, 1.08))], [0.017, 0.017], BOOT, W_TORSO, seg=5, n=12, flat=0.5))
    return out


def blood_horns():
    """Huyết Nguyệt: đôi sừng lớn vút lên cong vào nhau thành vầng trăng."""
    horn = [curve([(0.075, 0.06, 1.83), (0.2, 0.05, 1.9), (0.3, 0.02, 2.05), (0.27, -0.01, 2.22), (0.15, -0.02, 2.33)], [0.04, 0.043, 0.036, 0.024, 0.001], SOOT, 'head', seg=7, n=14, section=lambda a: 1 + 0.12 * abs(math.sin(a * 2)))]
    for i, (x, z) in enumerate(((0.145, 1.865), (0.25, 1.95), (0.3, 2.06))):
        horn.append(curve([(x - 0.012, 0.045 - i * 0.01, z - 0.008), (x + 0.008, 0.04 - i * 0.01, z + 0.01)], [0.047 - i * 0.003] * 2, SILVER, 'head', seg=8, n=1))
    band = rim_ring(0.108, 0.126, 1.812, 0.013, SILVER, 0.012)
    return both(horn) + [band, shard((0, 0.128, 1.79), (0, 0.15, 1.92), 0.02, 'head')]


def bat_collar():
    """Cổ áo cánh dơi: hai tấm vải nan nhọn vút qua vai, thân choàng đuôi én."""
    tips = [(0.1, 0.02, 1.86), (0.34, -0.1, 1.98), (0.55, -0.2, 1.76), (0.5, -0.24, 1.5)]
    root = [(0.09, 0.04, 1.5), (0.12, -0.03, 1.48), (0.15, -0.08, 1.46), (0.16, -0.11, 1.42)]

    def fn(u, v):
        x = min(u * 3, 2.999)
        i, f = int(x), x - int(x)
        a, b = V(root[i]).lerp(root[i + 1], f), V(tips[i]).lerp(tips[i + 1], f)
        sag = 1 - 0.3 * math.sin(f * math.pi)  # mép lượn vào giữa hai nan
        p = a.lerp(b, v * sag)
        return C((p.x, p.y - 0.05 * math.sin(v * math.pi), p.z))
    wing = sheet(fn, 12, 4, NAVY, 'chest', back=AZURE)
    for a, b in zip(root, tips):
        mid = V(a).lerp(b, 0.5) + V((0, -0.05, 0))
        wing.append(curve([a, tuple(mid), b], [0.015, 0.012, 0.002], SILVER, 'chest', seg=5, n=6))
    return both(wing + petal((0.12, -0.01, 1.47), (0.36, -0.03, 1.38), 0.085, 0.06, SILVER, CLAV, rim=None)) + mantle(NAVY, SILVER, hem=0.3, width=0.85, tails=0.42, nv=9)


def legion_helm():
    """Quân Đoàn Câm: mũ trụ kín miệng, mào ngựa lớn chạy dọc đầu."""
    def dome(u, v):
        a, t = u * 2 * math.pi, 0.02 + v * 1.62
        low = 0.05 * clamp((v - 0.75) * 4) * clamp(-math.cos(a) * 2)
        return C((math.sin(a) * math.sin(t) * 0.122, HC[1] - 0.008 + math.cos(a) * math.sin(t) * 0.142, HC[2] + 0.02 + math.cos(t) * 0.132 - low))
    out = [outward(grid(18, 6, dome, SILVER, 'head', closed=True)), rim_ring(0.125, 0.145, 1.752, 0.011, OLDGOLD)]

    def jaw(u, v):  # tấm che miệng, chừa mắt
        a = (u - 0.5) * 3.3
        k = 0.055 * gauss(a, 0.5) * v
        return C((math.sin(a) * (0.114 - 0.03 * v), HC[1] + math.cos(a) * (0.128 - 0.022 * v) + k, 1.712 - 0.018 * gauss(a, 0.35) - 0.115 * v + 0.03 * abs(math.sin(a)) * v))
    out.append(outward(grid(14, 3, jaw, SILVER, 'head')))
    for x in (-0.03, 0, 0.03):
        out.append(curve([(x, 0.172 - abs(x) * 0.3, 1.675), (x * 0.9, 0.178 - abs(x) * 0.3, 1.635)], [0.004, 0.004], SOOT, 'head', seg=4, n=1))
    out.append(curve([(0, 0.142, 1.86), (0, 0.158, 1.76), (0, 0.168, 1.7)], [0.012, 0.012, 0.006], OLDGOLD, 'head', seg=5, n=4))

    # Mào lông ngựa: từng túm dày ngả ra sau, đuôi mào đổ xuống gáy.
    ring = lambda deg, r: (HC[1] - 0.008 + math.sin(math.radians(deg)) * r * 1.08, HC[2] + 0.02 + math.cos(math.radians(deg)) * r)
    out.append(tube([C((0, *ring(58 - i * 18, 0.143))) for i in range(11)], [0.019, 0.019], OLDGOLD, 'head', seg=5, n=16))
    for i in range(15):
        t, long = 54 - i * 12.2, 0.1 + 0.055 * math.sin((i + 2) / 17 * math.pi) + 0.012 * (i % 2)
        out.append(curve([(0, *ring(t, 0.14)), (0.008 * (1 if i % 2 else -1), *ring(t - 5, 0.14 + long * 0.55)), (0, *ring(t - 19, 0.14 + long))], [0.022, 0.03, 0.003], AZURE if i % 3 == 1 else ICE, 'head', seg=4, n=3, flat=0.62, up=(1, 0, 0)))
    for i, (x, low) in enumerate(((-0.03, 1.36), (0.0, 1.27), (0.03, 1.34))):
        out.append(curve([(x * 0.4, *ring(-112, 0.15)), (x, -0.215, 1.62), (x * 1.3, -0.25, 1.5), (x * 0.7, -0.27, low)], [0.022, 0.028, 0.022, 0.002], AZURE if i == 1 else ICE, cape_w, seg=4, n=6, flat=0.7))
    return out


def legion_plates():
    """Vai giáp ba phiến vuông xếp ngói."""
    out = []
    for i, (x, z, wide) in enumerate(((0.13, 1.51, 0.15), (0.2, 1.46, 0.145), (0.26, 1.39, 0.125))):
        def lame(u, v, x=x, z=z, wide=wide):
            a = (u - 0.5) * 2
            return C((x + 0.115 * v ** 0.8, -0.01 + a * wide * (0.85 + 0.15 * v), z - 0.075 * v ** 2 - 0.05 * a * a + 0.035 * math.sin(v * math.pi)))
        w = {'clav_R': 1 - i * 0.35, 'arm_R': i * 0.35} if i else 'clav_R'
        out.append(outward(grid(8, 4, lame, SILVER, w)))
        out.append(tube([lame(k / 8, 1.0) for k in range(9)], [0.009, 0.009], OLDGOLD, w, seg=5, n=10))
    return both(out)


def banners():
    """Giáp lưng ba phiến xếp ngói và hai lá cờ hiệu cắm sau lưng."""
    out = []
    for i, (z, wide) in enumerate(((1.44, 1.05), (1.33, 0.95), (1.22, 0.85))):
        lame = lambda u, v, z=z, wide=wide: bust(math.pi + (u - 0.5) * 2 * wide, z - 0.115 * v - 0.03 * (1 - abs(u * 2 - 1)) * v, 0.014 + 0.012 * v)
        out.append(outward(grid(10, 3, lame, SILVER, lambda u, v, p: W_TORSO(p))))
        out.append(tube([lame(k / 10, 1.0) for k in range(11)], [0.007, 0.007], OLDGOLD, lambda u, v, p: W_TORSO(p), seg=4, n=12))
    for k, tall in ((1, 0.0), (-1, -0.12)):
        foot, top = V((k * 0.1, -0.17, 1.12)), V((k * 0.34, -0.3, 2.42 + tall))
        out.append(curve([tuple(foot), tuple(top)], [0.014, 0.011], WOOD, 'chest', seg=6, n=4))
        out.append(shard(tuple(top), tuple(top + V((k * 0.02, -0.01, 0.16))), 0.024, 'chest', OLDGOLD))
        a = top + V((k * -0.02, 0, -0.06))

        def flag(u, v, a=a, k=k):
            cut = 0.12 * abs(u * 2 - 1) if v > 0.99 else 0
            return C((a.x + k * (0.02 + 0.25 * u) - k * 0.1 * v * (1 - u), a.y - 0.03 * math.sin(u * 5 + v * 4), a.z - v * 0.62 - cut * -1 + 0.03 * u))
        out += sheet(flag, 6, 6, BANNER, 'chest', back=NAVY)
        out.append(curve([(a.x - k * 0.03, a.y, a.z + 0.012), (a.x + k * 0.29, a.y, a.z + 0.045)], [0.012, 0.01], OLDGOLD, 'chest', seg=5, n=2))
        mid = V(flag(0.5, 0.42))
        for s in (0.016, -0.028):
            out.append(Part([mid + C((dx, s, dz)) for dx, dz in ((0, 0.12), (0.055, 0), (0, -0.12), (-0.055, 0))], [(0, 1, 2, 3)], RUNE, 'chest'))
    return out


def antlers():
    """Tủy Lạnh: sọ hươu đội đầu, đôi gạc sáu nhánh."""
    out = skull((0, 0.07, 1.93), 0.1, 'head', eyes=RUNE, tris=420, pitch=22, jaw=False)
    out.append(ellipsoid(C((0, 0.175, 1.85)), (0.036, 0.075, 0.034), BONE, 'head', seg=8, rings=6, rot=rot('X', 28)))
    # Gạc vuốt ra sau và lên cao, giữ hẹp để không lẫn vào trượng.
    horn = [curve([(0.05, 0.0, 1.98), (0.14, -0.08, 2.07), (0.25, -0.2, 2.17), (0.28, -0.26, 2.36), (0.2, -0.22, 2.54)], [0.024, 0.021, 0.018, 0.012, 0.001], BONE, 'head', seg=6, n=12)]
    for a, b, c in (((0.14, -0.08, 2.07), (0.17, 0.03, 2.15), (0.14, 0.09, 2.26)), ((0.21, -0.15, 2.13), (0.2, -0.12, 2.27), (0.14, -0.08, 2.38)), ((0.28, -0.25, 2.3), (0.33, -0.36, 2.36), (0.33, -0.42, 2.47)), ((0.25, -0.2, 2.18), (0.31, -0.32, 2.2), (0.33, -0.42, 2.27))):
        horn.append(curve([a, b, c], [0.014, 0.011, 0.001], BONE, 'head', seg=5, n=5))
    return out + both(horn)


def bone_mantle():
    """Khoác lông dày, xương sườn ôm vai, gai sống lưng."""
    ws = seg_weights(arm, SEGS, ['chest', 'clav_R', 'clav_L', 'arm_R', 'arm_L'], 4)
    out = [ragged_cowl(FUR, 0.3, 1.31, 13, ws), ragged_cowl(PLUME, 0.235, 1.42, 11, ws)]
    rib = []
    for i in range(3):
        rib.append(curve([(0.1, -0.13 + i * 0.075, 1.52), (0.24, -0.15 + i * 0.1, 1.56 - i * 0.012), (0.34 + i * 0.012, -0.11 + i * 0.09, 1.46), (0.33, -0.06 + i * 0.07, 1.33)], [0.019, 0.021, 0.017, 0.001], BONE, CLAV, seg=5, n=8, flat=0.7))
    for i in range(5):
        z = 1.52 - i * 0.1
        out.append(curve([(0, -0.15 - i * 0.012, z), (0, -0.27 - i * 0.012, z + 0.05), (0, -0.36 + i * 0.012, z + 0.15 - i * 0.01)], [0.03, 0.02, 0.001], BONE, 'chest' if i < 3 else 'spine', seg=5, n=4))
    return out + both(rib)


def broken_halo():
    """Da Của Thần Đã Chết: mặt nạ một mắt, hào quang vỡ thành mảnh lơ lửng sau đầu."""
    def mask(u, v):
        a = (u - 0.5) * 2.7
        return C((math.sin(a) * 0.106, HC[1] + 0.012 + math.cos(a) * (0.118 + 0.008 * math.sin(v * math.pi)), 1.83 - 0.115 * v + 0.022 * gauss(a, 0.5) * (1 - v) * 2 - 0.02 * abs(a) * v))
    out = [outward(grid(14, 4, mask, OLDGOLD, 'head'))]
    out.append(tube([C((x, 0.166 - abs(x) * 0.35, 1.782)) for x in (-0.05, 0, 0.05)], [0.002, 0.021, 0.002], RUNE, 'head', seg=6, n=6, flat=0.6))
    for i in range(9):  # chín mảnh, thiếu một khúc bên trái
        if i == 6:
            continue
        a0 = math.radians(-128 + i * 32)
        pts = [C((math.sin(a) * 0.37, -0.15, 1.84 + math.cos(a) * 0.37)) for a in (a0 - 0.2, a0, a0 + 0.2)]
        out.append(tube(pts, [0.008, 0.032, 0.008], OLDGOLD, 'head', seg=5, n=4, flat=0.6))
        r0, r1 = 0.42, 0.56 + 0.1 * (i % 2)
        out.append(shard((math.sin(a0) * r0, -0.15, 1.84 + math.cos(a0) * r0), (math.sin(a0) * r1, -0.17, 1.84 + math.cos(a0) * r1), 0.022, 'head', RUNE if i % 2 else OLDGOLD))
    return out


def god_limbs():
    """Ba đôi tay xương mảnh mọc sau lưng, đầu là móng."""
    limb = []
    for i, (elbow, wrist, tip) in enumerate((((0.4, -0.28, 1.78), (0.68, -0.14, 1.86), (0.8, 0.1, 1.74)), ((0.46, -0.32, 1.46), (0.8, -0.2, 1.42), (0.92, 0.04, 1.22)), ((0.36, -0.34, 1.16), (0.64, -0.3, 0.98), (0.7, -0.1, 0.76)))):
        limb.append(curve([(0.06, -0.14, 1.44 - i * 0.1), elbow, wrist, tip], [0.034, 0.024, 0.027, 0.001], DUSK if i == 1 else NIGHT, 'chest', seg=6, n=12))
        limb.append(ball(elbow, (0.034, 0.034, 0.034), OLDGOLD, 'chest', seg=6, rings=4))
        limb.append(curve([wrist, tuple((V(wrist) + V(tip)) / 2 + V((0.07, 0, 0.05))), tuple(V(tip) + V((0.08, 0.04, 0.08)))], [0.02, 0.013, 0.001], OLDGOLD, 'chest', seg=5, n=4))
    limb += petal((0.1, -0.01, 1.5), (0.34, -0.04, 1.5), 0.09, 0.06, NIGHT, CLAV, rim=OLDGOLD)
    return both(limb)


def plague_mask():
    """Thầy Thuốc Dịch Hạch: mỏ quạ dài, mắt kính sáng, mũ vành phẳng rộng."""
    def shell(u, v):
        a = (u - 0.5) * 3.4
        k = gauss(a, 0.42) * gauss(v - 0.62, 0.3)
        return C((math.sin(a) * (0.108 - 0.025 * v), HC[1] + 0.008 + math.cos(a) * (0.122 - 0.02 * v) + 0.03 * k, 1.84 - 0.225 * v))
    out = [outward(grid(16, 6, shell, LEATHER, 'head'))]
    out.append(curve([(0, 0.12, 1.715), (0, 0.24, 1.712), (0, 0.36, 1.66), (0, 0.45, 1.56)], [0.056, 0.047, 0.03, 0.003], LEATHER, 'head', seg=8, n=10, section=lambda a: 1 + 0.1 * abs(math.cos(a))))
    for t, r in (((0, 0.175, 1.716), 0.056), ((0, 0.28, 1.698), 0.045)):
        out.append(curve([t, (0, t[1] + 0.014, t[2] - 0.003)], [r, r], OLDGOLD, 'head', seg=8, n=1))
    lens = [ball((0.049, 0.142, 1.752), (0.026, 0.016, 0.026), RUNE, 'head', seg=8, rings=5)]
    lens.append(tube([C((0.049 + math.sin(a) * 0.029, 0.15, 1.752 + math.cos(a) * 0.029)) for a in [i / 8 * 2 * math.pi for i in range(9)]], [0.007, 0.007], OLDGOLD, 'head', seg=4, n=10))
    out += both(lens)
    tilt = rot('X', -13)
    at = lambda p: C((0, -0.02, 1.838)) + tilt @ C(p)

    def brim(u, v):
        a = u * 2 * math.pi
        r = 0.1 + (0.2 - 0.03 * max(0, math.cos(a))) * v
        return at((math.sin(a) * r, math.cos(a) * r, 0.055 * v * v * math.sin(a) ** 2 - 0.05 * v * v * math.cos(a) ** 2 - 0.008 * math.sin(a * 5 + 1) * v))  # hai bên vểnh, trước sau sụp
    out += [grid(28, 3, brim, BOOT, 'head', closed=True), tube([V(brim(i / 28, 1)) for i in range(29)], [0.009, 0.009], EMB_G, 'head', seg=4, n=36)]
    dome = [(0.123, -0.02), (0.115, 0.07), (0.109, 0.15), (0.106, 0.195), (0.092, 0.212), (0.055, 0.2), (0.001, 0.188)]  # chóp mũ, đỉnh lõm

    def top(u, v):
        a, i = u * 2 * math.pi, round(v * 6)
        r, z = dome[i]
        return at((math.sin(a) * r, math.cos(a) * r * (1.06 if i < 4 else 1) - 0.07 * max(0, z), z))
    out.append(outward(grid(16, 6, top, BOOT, 'head', closed=True)))
    out.append(tube([at((0, 0, 0.005)), at((0, 0, 0.045))], [0.125, 0.12], EMB_G, 'head', seg=16, n=1))
    return out


def plague_pack():
    """Áo khoác vai da, giá bình thuốc sau lưng: ba bình sáng cao thấp."""
    ws = seg_weights(arm, SEGS, ['neck', 'chest', 'clav_R', 'clav_L'], 3)
    out = [ragged_cowl(BOOT, 0.3, 1.24, 10), ragged_cowl(CANVAS, 0.22, 1.42, 9)]
    for i in range(16):  # lông quạ viền giữa hai lớp khăn vai
        a = math.radians(35 + i * 290 / 15)
        s, c = math.sin(a), math.cos(a)
        p = lambda r, z: (s * r, c * r * 0.68 - 0.01, z)
        out.append(curve([p(0.18, 1.46), p(0.27, 1.385), p(0.325, 1.27 - 0.03 * (i % 2))], [0.014, 0.034, 0.001], PLUME, ws, seg=4, n=4, flat=0.35, up=(s, c, 0.6)))
    out.append(bevel_box(C((0, -0.22, 1.2)), (0.36, 0.13, 0.2), LEATHER, 'chest', b=0.25))
    for x in (-0.11, 0.11):  # đai da và khóa giữ giá thuốc
        out.append(tube([C((x, -0.15, 1.31)), C((x, -0.292, 1.305)), C((x, -0.297, 1.1)), C((x, -0.16, 1.09))], [0.02, 0.02], BOOT, 'chest', seg=4, n=6, flat=0.35))
        out.append(bevel_box(C((x, -0.302, 1.2)), (0.05, 0.018, 0.045), OLDGOLD, 'chest', b=0.3))
    for x, z, r in ((-0.13, 1.5, 0.062), (0.02, 1.64, 0.08), (0.155, 1.47, 0.055)):
        y = -0.25
        out.append(ball((x, y, z), (r, r, r * 1.15), CRYSTAL, 'chest', seg=8, rings=6))
        out.append(curve([(x, y, z + r), (x, y, z + r + 0.07)], [0.022, 0.026], OLDGOLD, 'chest', seg=6, n=1))
        out.append(curve([(x, y, 1.28), (x, y, z - r * 0.8)], [0.02, 0.034], OLDGOLD, 'chest', seg=6, n=2))
        out.append(curve([(x - r * 1.05, y, z), (x, y - r * 1.05, z), (x + r * 1.05, y, z)], [0.007, 0.007], OLDGOLD, 'chest', seg=4, n=6))
    out.append(curve([(0.02, -0.25, 1.79), (0.12, -0.3, 1.86), (0.2, -0.27, 1.72), (0.16, -0.25, 1.58)], [0.012, 0.012], BOOT, 'chest', seg=5, n=10))
    return out


def forge_crown():
    """Vua Lò Nung: mũ sắt hở mặt, bảy lưỡi lửa sắt lõi than hồng."""
    def cap(u, v):
        a, t = u * 2 * math.pi, 0.02 + v * 1.3
        return C((math.sin(a) * math.sin(t) * 0.118, HC[1] - 0.012 + math.cos(a) * math.sin(t) * 0.136, HC[2] + 0.018 + math.cos(t) * 0.128))
    out = [outward(grid(16, 5, cap, SOOT, 'head', closed=True)), rim_ring(0.12, 0.137, 1.79, 0.019, SOOT, 0.01), rim_ring(0.126, 0.143, 1.79, 0.008, RUNE, 0.01)]
    for i, (deg, h) in enumerate(((0, 0.36), (42, 0.28), (-42, 0.28), (88, 0.34), (-88, 0.34), (140, 0.26), (-140, 0.26))):
        a = math.radians(deg)
        s, c = math.sin(a), math.cos(a)
        at = lambda r, z, b=0.0: (s * r + c * b, HC[1] - 0.012 + c * r * 1.12 - s * b, 1.79 + z)
        k = 1 if i % 2 else -1
        out.append(curve([at(0.118, 0), at(0.15, h * 0.35, 0.03 * k), at(0.15, h * 0.7, -0.025 * k), at(0.19, h, 0.03 * k)], [0.034, 0.04, 0.026, 0.001], SOOT, 'head', seg=5, n=8, flat=0.5, up=(c, -s, 0)))
        out.append(curve([at(0.14, 0.03), at(0.168, h * 0.35, 0.03 * k), at(0.163, h * 0.66, -0.022 * k)], [0.004, 0.016, 0.001], RUNE, 'head', seg=4, n=6))
    return out


def anvils():
    """Vai là đe sắt có sừng, khe nứt đỏ."""
    r = rot('Y', 14)
    w = 'clav_R'
    out = [outward(grid(12, 6, lambda u, v: C((0.13 + 0.25 * v ** 0.85, -0.015 + math.sin((u - 0.5) * 2.7) * (0.125 - 0.02 * v), 1.475 + 0.09 * math.cos((u - 0.5) * 2.7) * (1 - 0.35 * v) - 0.075 * v * v)), SOOT, w)),
           *(tube([C((0.13 + 0.25 * v ** 0.85, -0.015 + math.sin(a) * (0.128 - 0.02 * v), 1.479 + 0.09 * math.cos(a) * (1 - 0.35 * v) - 0.075 * v * v)) for a in [(i / 8 - 0.5) * 2.7 for i in range(9)]], [0.01, 0.01], m, w, seg=5, n=12) for v, m in ((0.05, OLDGOLD), (0.5, SOOT), (1.0, OLDGOLD))),
           curve([(0.34, -0.015, 1.525), (0.45, -0.015, 1.535), (0.55, -0.02, 1.6)], [0.06, 0.044, 0.002], SOOT, w, seg=7, n=5)]
    out.append(curve([(0.17, 0.055, 1.555), (0.25, 0.062, 1.528), (0.34, 0.05, 1.482)], [0.003, 0.011, 0.003], RUNE, w, seg=4, n=5))
    return both(out)


def chimneys():
    """Hai ống khói lò sau lưng, miệng còn hồng."""
    out = [ball((0, -0.215, 1.27), (0.185, 0.1, 0.19), CINDER, 'chest', seg=16, rings=10)]
    for z, r in ((1.17, 0.168), (1.37, 0.168)):  # đai đồng ôm bụng lò
        out.append(tube([C((math.sin(a) * r, -0.215 + math.cos(a) * r * 0.56, z)) for a in [i / 14 * 2 * math.pi for i in range(15)]], [0.012, 0.012], OLDGOLD, 'chest', seg=5, n=18))
    out.append(ball((0, -0.29, 1.27), (0.135, 0.028, 0.115), SOOT, 'chest', seg=14, rings=6))
    for i in range(3):
        out.append(bevel_box(C(((i - 1) * 0.085, -0.303, 1.27)), (0.042, 0.03, 0.15 - 0.04 * abs(i - 1)), RUNE, 'chest', b=0.3))
    for x, top in ((0.13, 2.08), (-0.13, 1.93)):
        lean = 0.35 if x > 0 else -0.35
        end = x + lean * (top - 1.35)
        out.append(curve([(x, -0.23, 1.34), (x + lean * 0.3, -0.27, 1.64), (end, -0.3, top)], [0.052, 0.05, 0.055], SOOT, 'chest', seg=9, n=5))
        for z, r in ((1.5, 0.062), (top - 0.03, 0.074)):
            k = (z - 1.34) / (top - 1.34)
            px = x + (end - x) * k
            out.append(curve([(px, -0.235 - 0.065 * k, z - 0.02), (px + 0.01 * (1 if x > 0 else -1), -0.237 - 0.065 * k, z + 0.02)], [r, r], OLDGOLD, 'chest', seg=9, n=1))
        out.append(ball((end, -0.3, top + 0.004), (0.046, 0.046, 0.03), RUNE, 'chest', seg=8, rings=4))
    return out


def cornette():
    """Nữ Tu Băng Giá: mũ vải hồ trắng ôm sọ, hai cánh cuộn thuôn nhọn vút ra hai bên, mạng dài phủ lưng."""
    out, rim = loft_hood([((0.1, 1.872), (0.06, 1.575), 0.112), ((0.055, 1.898), (0.03, 1.555), 0.128), ((0.0, 1.908), (-0.01, 1.55), 0.134), ((-0.08, 1.885), (-0.07, 1.565), 0.124), ((-0.14, 1.82), (-0.115, 1.62), 0.09), ((-0.165, 1.74), (-0.16, 1.72), 0.004)], ICE, nape, nu=24, nv=9, back=0.085, folds=0.012, inner=VEIL)
    for v, r, m in ((0.0, 0.011, SILVER), (0.09, 0.007, AZURE)):  # mép mũ viền bạc và chỉ xanh
        out.append(tube([V(rim(i / 24, v, -0.003)) for i in range(25)], [r, r], m, nape, seg=5, n=30))

    def wing(u, v, off=0.0):  # hai cánh vải hồ bắt từ đỉnh đầu, vút chéo lên và ra sau: nhìn ngang vẫn thấy trọn mặt
        x = 0.012 + 0.3 * v
        z = 1.9 + 0.035 * math.sin(v * math.pi) + 0.08 * v ** 1.7
        deep = 0.105 * (1 - v) ** 0.55 + 0.018
        y = -0.015 - 0.1 * v ** 1.4 + (0.5 - u) * 2 * deep
        curl = 0.032 * (abs(u - 0.5) * 2) ** 3 * (1 - 0.4 * v)  # hai mép cuộn lên như vải hồ
        roll = 0.007 * math.sin(u * math.pi * 5)
        return C((x, y, z + curl + roll * (1 - v) + off))
    side = [outward(grid(9, 9, wing, ICE, 'head')), outward(grid(9, 9, lambda u, v: wing(u, v, -0.014), ICE, 'head'), flip=True)]
    for u in (0, 1):  # viền bạc bịt hai mép tấm vải
        side.append(tube([V(wing(u, i / 8, -0.007)) for i in range(9)], [0.01, 0.009], SILVER, 'head', seg=5, n=10))
    side.append(tube([V(wing(i / 4, 1, -0.007)) for i in range(5)], [0.009, 0.009], SILVER, 'head', seg=5, n=6))
    for i, (u, v) in enumerate(((0.15, 0.97), (0.5, 0.99), (0.85, 0.97))):  # nhũ băng rủ dưới mút cánh
        q = V(wing(u, v, -0.014))
        side.append(shard((-q.x, -q.y, q.z), (-q.x, -q.y, q.z - 0.1 - 0.03 * (i % 2)), 0.013, 'head'))
    out += both(side)
    out.append(rim_ring(0.119, 0.137, 1.835, 0.011, SILVER, 0.012))
    ws = seg_weights(arm, SEGS, ['neck', 'chest', 'clav_R', 'clav_L'], 3)

    def bib(u, v):
        a = u * 2 * math.pi
        return C((math.sin(a) * (0.08 + 0.15 * v ** 0.8), math.cos(a) * (0.082 + 0.085 * v ** 0.8) - 0.005, 1.63 - 0.24 * v ** 1.4 + 0.014 * math.sin(a * 8) * v))
    out.append(outward(grid(28, 5, bib, ICE, lambda u, v, p: ws(p), closed=True)))

    def veil(u, v):
        x = u * 2 - 1
        z = 1.9 - v * (1.9 - 0.5 - 0.16 * x * x)
        wide = 0.075 + 0.205 * v ** 0.6
        return C((x * wide, -0.105 - 0.25 * v ** 0.42 + 0.1 * x * x * (1 - v * 0.6) * min(1, v * 4) + 0.022 * math.sin(x * 12) * v, z))
    wt = lambda u, v, p: cape_w(p)
    out += [outward(grid(18, 12, veil, VEIL, wt)), strip(veil, wt, EMB_S, 18, 1, v0=0.94, v1=1.0)]

    def over(u, v):  # lớp mạng ngắn phủ ngoài, gấu nhọn
        x = u * 2 - 1
        p = V(veil(0.5 + x * 0.47, v * 0.5))
        return p + C((0, -0.022 - 0.012 * math.cos(x * 15) * v, -0.075 * (1 - abs(x)) * v))
    out += [outward(grid(16, 7, over, AZURE, wt)), strip(over, wt, SILVER, 16, 1, v0=0.96, v1=1.0), strip(over, wt, EMB_S, 16, 1, v0=0.82, v1=0.86)]
    out.append(shard((0, 0.125, 1.87), (0, 0.15, 2.0), 0.022, 'head'))
    return out


def ice_shoulders():
    """Cụm băng mọc trên vai."""
    out = []
    for i, (x, y, dx, dy, h, r) in enumerate(((0.17, 0.0, 0.1, 0.0, 0.27, 0.034), (0.22, 0.05, 0.16, 0.06, 0.2, 0.027), (0.22, -0.06, 0.17, -0.08, 0.22, 0.028), (0.27, 0.0, 0.2, 0.0, 0.15, 0.025), (0.13, -0.06, 0.02, -0.06, 0.17, 0.022))):
        z = 1.5 - (x - 0.13) * 0.55
        out.append(shard((x, y, z - 0.03), (x + dx, y + dy, z + h), r, CLAV if i in (1, 2, 3) else 'clav_R'))
    out += petal((0.1, -0.01, 1.49), (0.33, -0.03, 1.41), 0.09, 0.055, SILVER, CLAV, rim=None)
    return both(out)


def crown(metal=OLDGOLD):
    ring = lambda deg, r=0.0: (math.sin(math.radians(deg)) * (0.106 + r), HC[1] - 0.004 + math.cos(math.radians(deg)) * (0.124 + r), 1.812 + 0.016 * math.cos(math.radians(deg)))
    out = [tube([C(ring(i * 30, 0.004)) for i in range(13)], [0.009, 0.009], metal, 'head', seg=5, n=24)]
    for deg, h in ((0, 0.27), (24, 0.19), (-24, 0.19), (48, 0.14), (-48, 0.14), (72, 0.1), (-72, 0.1)):
        b = ring(deg, 0.004)
        out.append(spike(b, (b[0] * 1.18, b[1] + 0.012, b[2] + h), 0.0105, metal, 'head', seg=4, n=2))
    out.append(ellipsoid(C(ring(0, 0.012)), (0.013, 0.01, 0.022), CRYSTAL, 'head', seg=6, rings=4))
    # Trăng khuyết sau đầu, hai sừng hướng lên.
    n, c = 22, (0, -0.14, 1.93)
    P = [[], [], [], []]
    for i in range(n + 1):
        x = i / n * 2 - 1
        a = math.radians(x * 148)
        th = 0.06 * (1 - abs(x) ** 2.2) + 0.001
        for lst, r, y in zip(P, (0.23, 0.23 - th * 0.5, 0.23 - th, 0.23 - th * 0.5), (0, 0.011, 0, -0.011)):
            y = y * (1 - abs(x) ** 4)
            lst.append(C((math.sin(a) * r, c[1] + y - 0.02 * math.cos(a) * -1, c[2] - math.cos(a) * r)))
    verts = [p for i in range(n + 1) for p in (P[0][i], P[1][i], P[2][i], P[3][i])]
    out.append(Part(verts, [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(n) for j in range(4)], metal, 'head'))
    # Mép trong của trăng phát sáng.
    out.append(tube([V(P[2][i]) for i in range(2, n - 1, 2)], [0.002, 0.0055, 0.002], RUNE, 'head', seg=4, n=18))
    return out


# ---------- trượng ----------
def aside(parts, dx):
    """Dời đầu trượng theo mút cán uốn của `bent`."""
    d = wp((dx, 0, 0)) - wp((0, 0, 0))
    # Pha lê lệch trục thì xương xoay sẽ kéo nó chạy vòng: gắn thẳng vào trượng.
    return [Part([p + d for p in q.verts], q.faces, q.mat, 'weapon') for q in parts]


def gem(z, h, r, w, x=0.0, y=0.0):
    """Tinh thể lục giác hai đầu nhọn."""
    k = [(0, 0.001), (0.26, 1), (0.66, 0.86), (1, 0.001)]
    return grid(6, 3, lambda u, v: wp((x + math.sin(u * 6.2832) * r * k[round(v * 3)][1], y + math.cos(u * 6.2832) * r * k[round(v * 3)][1], z - h + 2 * h * k[round(v * 3)][0])), CRYSTAL, w, closed=True)


def pole(mat, trim, top=0.78, rings=(-0.95, -0.2, 0.17, 0.55)):
    out = [shaft([(0, 0, -1.03), (0, 0, -0.4), (0, 0, 0.3), (0, 0, top)], [0.015, 0.018, 0.018, 0.022], mat, seg=7, n=8)]
    for z in rings:
        out.append(shaft([(0, 0, z - 0.013), (0, 0, z), (0, 0, z + 0.013)], [0.02, 0.026, 0.02], trim, seg=7, n=2))
    out.append(shaft([(0, 0, -0.98), (0, 0, -1.1)], [0.022, 0.003], trim, seg=5, n=1))
    return out


def bent(mat, trim, dx, rings=(-0.95, -0.2, 0.17)):
    """Cán uốn tự nhiên: thẳng ở chỗ nắm, ngả dần ra ngoài rồi dựng đứng lại dưới đầu trượng nên đầu trượng không chạm mũ mà cũng không gập góc."""
    line = [(0, 0, -1.03), (0, 0, -0.4), (0, 0, 0.1), (dx * 0.1, 0, 0.32), (dx * 0.5, 0, 0.52), (dx * 0.92, 0, 0.7), (dx, 0, 0.88)]
    out = [lib.tube([wp(p) for p in line], [0.015, 0.018, 0.018, 0.019, 0.021, 0.022, 0.024], mat, 'weapon', seg=8, n=18)]
    for z in rings:
        out.append(shaft([(0, 0, z - 0.013), (0, 0, z), (0, 0, z + 0.013)], [0.02, 0.026, 0.02], trim, seg=7, n=2))
    for z in (0.74, 0.8):
        out.append(shaft([(dx * 0.985, 0, z - 0.013), (dx * 0.99, 0, z), (dx, 0, z + 0.013)], [0.024, 0.032, 0.024], trim, seg=7, n=2))
    out.append(shaft([(0, 0, -0.98), (0, 0, -1.1)], [0.022, 0.003], trim, seg=5, n=1))
    return out


def head_claw():
    """Gậy gỗ đẽo tay, ba rễ quắp một viên pha lê thô."""
    out = []
    for i in range(3):
        a = i / 3 * 6.2832 + 0.4
        s, c = math.sin(a), math.cos(a)
        out.append(shaft([(0, 0, 0.8), (s * 0.055, c * 0.055, 0.88), (s * 0.075, c * 0.075, 1.0), (s * 0.03, c * 0.03, 1.12)], [0.022, 0.018, 0.012, 0.002], WOOD, seg=6, n=8))
    out += [shaft([(math.sin(t * 1.1) * 0.022, math.cos(t * 1.1) * 0.022, 0.26 + t * 0.022) for t in range(10)], [0.007, 0.007], BOOT, seg=4, n=22)]
    return out + [gem(1.03, 0.115, 0.045, 'crystal')]


def bars(z0, z1, r, mat, n=4, thick=0.008):
    """Lồng nan ôm quanh trục trượng."""
    return [shaft([(0, 0, z1), (math.sin(a) * r, math.cos(a) * r, z1 - (z1 - z0) * 0.25), (math.sin(a) * r, math.cos(a) * r, z0 + (z1 - z0) * 0.2), (0, 0, z0)], [thick, thick], mat, seg=4, n=8) for a in [i / n * 6.2832 for i in range(n)]]


def head_lantern():
    """Gậy móc của người canh mộ, đèn lồng treo dưới móc."""
    hook = [(0, 0, 0.84), (0, -0.02, 1.05), (0, 0.03, 1.32), (0, 0.19, 1.46), (0, 0.33, 1.38), (0, 0.33, 1.27)]
    out = [shaft(hook, [0.022, 0.024, 0.022, 0.018, 0.014, 0.008], SILVER, seg=6, n=18)]
    at = lambda parts: [Part([p + C((0, 0.33, 0)) for p in q.verts], q.faces, q.mat, q.weights) for q in parts]
    lamp = bars(0.93, 1.25, 0.085, SILVER, 6, 0.0085) + [shaft([(0, 0, 1.17), (0, 0, 1.26)], [0.1, 0.012], SILVER, seg=8, n=1), shaft([(0, 0, 0.93), (0, 0, 0.965)], [0.075, 0.085], SILVER, seg=8, n=1)]
    lamp.append(gem(1.07, 0.09, 0.052, 'weapon'))
    return out + at(lamp)


def head_sickle():
    """Trăng khuyết sắc như lưỡi liềm, viên huyết ngọc ngậm giữa."""
    out = [Part(p.verts, p.faces, p.mat, p.weights) for p in blade([(0, -0.1, 0.8), (0, -0.3, 1.05), (0, -0.2, 1.42), (0, 0.16, 1.58), (0, 0.46, 1.42)], [(0, 0.06, 0.86), (0, -0.12, 1.06), (0, -0.05, 1.3), (0, 0.17, 1.41), (0, 0.46, 1.42)], 0.05, SILVER, n=18, edge=RUNE)]
    out.append(shaft([(0, 0, 0.8), (0, 0.06, 0.92), (0, 0.05, 1.04)], [0.024, 0.02, 0.006], SOOT, seg=6, n=5))
    out.append(shaft([(0, -0.24, 1.0), (0, -0.4, 1.06)], [0.02, 0.001], SILVER, seg=5, n=1))
    return out + [gem(1.17, 0.09, 0.042, 'crystal', 0, 0.05)]


def head_halberd():
    """Kích của quân đoàn: mũi giáo dài, lưỡi rìu, móc sau."""
    out = blade([(0, 0.03, 1.2), (0, 0.14, 1.3), (0, 0.26, 1.36), (0, 0.33, 1.38)], [(0, 0.03, 0.92), (0, 0.16, 0.86), (0, 0.27, 0.86), (0, 0.33, 0.9)], 0.04, SILVER, n=8)
    out.append(shaft([(0, 0, 1.15), (0, 0, 1.3), (0, 0, 1.78)], [0.026, 0.05, 0.001], SILVER, seg=4, n=5))
    out.append(shaft([(0, -0.02, 1.08), (0, -0.16, 1.1), (0, -0.27, 0.98)], [0.036, 0.022, 0.001], SILVER, seg=5, n=5))
    out.append(shaft([(0, 0, 0.8), (0, 0, 1.2)], [0.032, 0.036], OLDGOLD, seg=8, n=2))
    for k in (1, -1):
        out.append(grid(3, 4, lambda u, v: wp((k * 0.022, 0.0 + (u - 0.5) * 0.07 - 0.07 * v, 0.8 - 0.36 * v + 0.04 * abs(u * 2 - 1) * v)), AZURE, 'weapon'))
    return out + [gem(1.06, 0.07, 0.05, 'crystal')]


def head_skull():
    """Trượng xương: sọ ngậm pha lê, sườn xòe hai bên."""
    out = skull(tuple(V((0.625, 0.015, 1.045)) + V((0, 0.03, 1.02))), 0.1, 'weapon', eyes=RUNE, tris=360, jaw=False)
    for i in range(4):
        z = 0.52 + i * 0.09
        out.append(shaft([(0, 0, z - 0.03), (0, 0, z), (0, 0, z + 0.03)], [0.02, 0.034, 0.02], BONE, seg=6, n=2))
    for k in (1, -1):
        for i, (r, h) in enumerate(((0.2, 1.42), (0.27, 1.18), (0.2, 0.93))):
            out.append(shaft([(0, 0, 0.84 + 0.05 * (2 - i) * 0.5), (0, k * r * 0.8, 0.86 + (h - 0.9) * 0.3), (0, k * r, h - 0.1), (0, k * r * 0.72, h + 0.06)], [0.019, 0.019, 0.014, 0.001], BONE, seg=5, n=8))
    return out + [gem(1.27, 0.13, 0.048, 'crystal')]


def head_moon():
    """Vầng trăng lớn ôm pha lê, tia nhỏ dựng quanh vành."""
    out = [shaft([(math.sin(t * 0.9) * 0.021, math.cos(t * 0.9) * 0.021, 0.2 + t * 0.022) for t in range(16)], [0.005, 0.005], OLDGOLD, seg=3, n=26)]
    for k in (1, -1):
        out.append(shaft([(0, 0, 0.74), (0, k * 0.13, 0.8), (0, k * 0.23, 0.98), (0, k * 0.21, 1.22), (0, k * 0.08, 1.45)], [0.022, 0.027, 0.028, 0.019, 0.002], OLDGOLD, seg=6, n=14))
        for y, z, dy, dz in ((0.17, 0.86, 0.08, -0.03), (0.235, 1.0, 0.11, 0.02), (0.225, 1.16, 0.1, 0.08)):
            out.append(shaft([(0, k * y, z), (0, k * (y + dy), z + dz)], [0.013, 0.001], OLDGOLD, seg=5, n=2))
        out.append(shaft([(0, 0, 0.75), (k * 0.07, 0, 0.8), (k * 0.1, 0, 0.92), (k * 0.075, 0, 1.03)], [0.014, 0.014, 0.011, 0.002], OLDGOLD, seg=5, n=6))
    return out + [gem(1.1, 0.2, 0.068, 'crystal')]


def head_eye():
    """Vành gai hình con mắt dựng đứng, con ngươi pha lê lơ lửng."""
    out = []
    for k in (1, -1):
        out.append(shaft([(0, 0, 0.76), (0, k * 0.17, 0.95), (0, k * 0.2, 1.12), (0, k * 0.15, 1.3), (0, 0, 1.54)], [0.022, 0.03, 0.032, 0.026, 0.002], OLDGOLD, seg=6, n=12))
        for i, (y, z) in enumerate(((0.12, 0.88), (0.19, 1.02), (0.2, 1.17), (0.14, 1.33))):
            out.append(shaft([(0, k * y, z), (0, k * (y + 0.13), z + (i - 1.5) * 0.075)], [0.018, 0.001], NIGHT, seg=5, n=2))
        out.append(shaft([(0, k * 0.17, 1.12), (0, k * 0.09, 1.12)], [0.014, 0.001], RUNE, seg=4, n=1))
    out.append(shaft([(0, 0, 1.0), (0, 0, 1.12), (0, 0, 1.24)], [0.03, 0.085, 0.03], CRYSTAL, seg=8, n=6))
    return out + [gem(1.12, 0.16, 0.03, 'crystal')]


def head_flask():
    """Bình thuốc cầu trong móng đồng, hai cánh quạ xòe dưới cổ bình."""
    out = bars(0.8, 1.27, 0.125, OLDGOLD, 4, 0.011)
    out.append(ellipsoid(wp((0, 0, 1.04)), (0.108, 0.108, 0.115), CRYSTAL, 'weapon', seg=10, rings=7))
    out += [shaft([(0, 0, 1.13), (0, 0, 1.3)], [0.03, 0.036], OLDGOLD, seg=7, n=1), shaft([(0, 0, 1.29), (0, 0, 1.36)], [0.03, 0.02], WOOD, seg=6, n=1)]
    for k in (1, -1):
        for i in range(4):
            a = 0.2 + i * 0.3
            y, z, r = k * math.cos(a), math.sin(a), 0.25 - i * 0.025
            out.append(shaft([(0, 0, 0.76), (0, y * r * 0.55, 0.77 + z * r * 0.5), (0, y * r, 0.76 + z * r)], [0.012, 0.028, 0.001], PLUME if i % 2 else BOOT, seg=4, n=4, flat=0.4, up=(1, 0, 0)))
    return out + [gem(1.03, 0.07, 0.03, 'crystal')]


def head_hammer():
    """Búa rèn hai đầu, khe than cháy giữa khối sắt."""
    out = [bevel_box(wp((0, 0, 1.08)), (0.14, 0.3, 0.18), CINDER, 'weapon', b=0.3)]
    for k in (1, -1):
        out.append(bevel_box(wp((0, k * 0.2, 1.08)), (0.2, 0.11, 0.245), SOOT, 'weapon', b=0.36))
        out.append(bevel_box(wp((0, k * 0.135, 1.08)), (0.165, 0.022, 0.215), RUNE, 'weapon', b=0.1))
        out.append(shaft([(k * 0.074, 0.0, 1.0), (k * 0.082, 0.03, 1.08), (k * 0.074, -0.02, 1.17)], [0.004, 0.014, 0.003], RUNE, seg=4, n=4))
    out.append(shaft([(0, 0, 0.8), (0, 0, 0.98)], [0.03, 0.045], OLDGOLD, seg=8, n=2))
    out.append(shaft([(0, 0, 1.17), (0, 0, 1.25), (0, 0, 1.42)], [0.03, 0.046, 0.001], SOOT, seg=5, n=3))
    return out + [gem(1.1, 0.05, 0.03, 'crystal')]


def head_flake():
    """Bông tuyết sáu cánh bằng băng, lõi pha lê."""
    out = []
    for i in range(6):
        a = i / 6 * 6.2832
        s, c = math.sin(a), math.cos(a)
        p = lambda r, side=0.0: (0, s * r + c * side, 1.12 + c * r - s * side)
        out.append(shaft([p(0.03), p(0.16), p(0.32)], [0.016, 0.024, 0.001], CRYSTAL, seg=4, n=3))
        for k in (1, -1):
            out.append(shaft([p(0.15), p(0.235, 0.075 * k)], [0.015, 0.001], SILVER, seg=4, n=1))
        b = a + 6.2832 / 12
        out.append(shaft([(0, math.sin(a) * 0.12, 1.12 + math.cos(a) * 0.12), (0, math.sin(b) * 0.085, 1.12 + math.cos(b) * 0.085), (0, math.sin(a + 1.0472) * 0.12, 1.12 + math.cos(a + 1.0472) * 0.12)], [0.009, 0.009], SILVER, seg=4, n=2))
    return out + [gem(1.12, 0.075, 0.05, 'crystal')]


def small_verts(path):
    """Pháp tuyến 12 byte về 4, tọa độ 12 byte về 8 (KHR_mesh_quantization): lưới chiếm hơn nửa file. Tọa độ chia cho một cỡ chung, phép nhân lại nằm trong ma trận nghỉ của xương nên game không phải biết."""
    raw = open(path, 'rb').read()
    n = int.from_bytes(raw[12:16], 'little')
    g, data = json.loads(raw[20:20 + n]), raw[28 + n:]
    views = [data[v['byteOffset']:v['byteOffset'] + v['byteLength']] for v in g['bufferViews']]
    for i in {p['attributes']['NORMAL'] for m in g['meshes'] for p in m['primitives']}:
        a = g['accessors'][i]
        x = np.frombuffer(views[a['bufferView']], np.float32).reshape(-1, 3)
        y = np.zeros((len(x), 4), np.int8)
        y[:, :3] = np.rint(x.clip(-1, 1) * 127)
        views[a['bufferView']] = y.tobytes()
        g['bufferViews'][a['bufferView']]['byteStride'] = 4
        a.update(componentType=5120, normalized=True)
    spots = [g['accessors'][i] for i in {p['attributes']['POSITION'] for m in g['meshes'] for p in m['primitives']}]
    size = max(abs(x) for a in spots for x in (*a['min'], *a['max']))
    for a in spots:
        q = np.rint(np.frombuffer(views[a['bufferView']], np.float32).reshape(-1, 3) / size * 32767).astype(np.int16)
        views[a['bufferView']] = np.pad(q, ((0, 0), (0, 1))).tobytes()  # sai số dưới 0,1 mm
        g['bufferViews'][a['bufferView']]['byteStride'] = 8
        a.update(componentType=5122, normalized=True, min=q.min(0).tolist(), max=q.max(0).tolist())
    for i in {x['inverseBindMatrices'] for x in g['skins']}:
        m = np.frombuffer(views[g['accessors'][i]['bufferView']], np.float32).reshape(-1, 4, 4).copy()
        m[:, :3] *= size
        views[g['accessors'][i]['bufferView']] = m.tobytes()
        for k in ('min', 'max'):
            g['accessors'][i].pop(k, None)
    # Đầu trượng dời khỏi cán thì cần `blades` riêng, mà game tìm `blades` theo số của bộ: thêm nút trỏ vào đúng lưới cũ, không tốn thêm đỉnh nào.
    for new, old in ALIAS.items():
        i = next(i for i, x in enumerate(g['nodes']) if x.get('name') == f'armor{old}')
        g['nodes'].append({**g['nodes'][i], 'name': f'armor{new}'})
        next(x['children'] if 'children' in x else x['nodes'] for x in g['nodes'] + g['scenes'] if i in x.get('children', x.get('nodes', ()))).append(len(g['nodes']) - 1)
    for k in ('extensionsUsed', 'extensionsRequired'):
        g[k] = sorted({*g.get(k, []), 'KHR_mesh_quantization'})
    out = b''
    for v, b in zip(g['bufferViews'], views):
        v['byteOffset'], v['byteLength'] = len(out), len(b)
        out += b + bytes(-len(b) % 4)
    g['buffers'][0]['byteLength'] = len(out)
    js = json.dumps(g, separators=(',', ':'), ensure_ascii=False).encode()
    js += b' ' * (-len(js) % 4)
    word = lambda x: x.to_bytes(4, 'little')
    open(path, 'wb').write(raw[:8] + word(28 + len(js) + len(out)) + word(len(js)) + b'JSON' + js + word(len(out)) + b'BIN\0' + out)


def slim_export(path):
    """Như lib.export nhưng bỏ kênh của xương không có khung khóa và nén ảnh thêm, để file nằm trong hạn mức."""
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
        export_force_sampling=True, export_frame_range=False, export_optimize_animation_size=True,
        export_optimize_animation_keep_anim_armature=False,
        export_image_format='WEBP', export_image_quality=42, export_tangents=False,
        export_influence_nb=4, export_def_bones=False, export_morph=False,
        export_extras=False, export_cameras=False, export_lights=False)
    lib.pack(path)  # trọng số, UV, góc xoay về số nguyên
    small_verts(path)


lib.export = slim_export
body = legs_slim() + arms_bare() + face()
SUITS = {
    0: (robe_torso() + sleeve(AZURE, SILVER, 0.16, 0.035, 0.1, under=LINEN), pole(WOOD, SILVER, 0.86, (-0.2, 0.17, 0.72))),
    1: (robe_torso(NAVY) + sleeve(NAVY, SILVER, 0.2, 0.06, 0.24, under=ICE), pole(GLOVE, SILVER, 0.86)),
    2: (robe_torso(NAVY, OLDGOLD, top=1.44, gorgeted=False) + bracers(OLDGOLD), pole(WOOD, OLDGOLD, 0.86)),
    3: (robe_torso(DUSK, OLDGOLD) + sleeve(NIGHT, OLDGOLD, 0.21, 0.07, 0.26, under=ICE), pole(GLOVE, OLDGOLD, 0.8)),
}
LEAN = {'plague': 0.24, 'frost': 0.16, 'marrow': 0.15}  # mút cán cong lệch ra ngoài mũ
SUITS |= {4: ([], bent(WOOD, OLDGOLD, LEAN['plague'])), 5: ([], bent(WOOD, SILVER, LEAN['frost'])), 6: ([], bent(GLOVE, BONE, LEAN['marrow']))}
ALIAS = {4: 0, 5: 0, 6: 1}  # plague, frost, marrow: áo mượn của 0, 0, 1, cán cong riêng
# Mảnh rời của từng trang phục: (thân áo để nướng cùng, phần đội, khoác, váy và thắt lưng, đầu trượng). Ghép với `suits`, `bits` ở src/entities/defs/sorceress.js.
BITS = {
    'hair': (0, locks_front() + hair_back(), []),
    'tang': (0, robe_start() + shoulders_start() + circlet() + mantle(NAVY, SILVER, hem=0.72, width=0.85, tails=0.0, nv=7), head_claw()),
    'king': (3, robe_king() + collar(NIGHT, DUSK, OLDGOLD, 1.25) + shoulders_king() + crown() + mantle(NIGHT, OLDGOLD, hem=0.12, width=1.2), head_moon()),
    'grave': (1, robe_grave() + grave_hood() + coffin(), head_lantern()),
    'blood': (1, robe_blood() + blood_horns() + bat_collar(), head_sickle()),
    'legion': (2, robe_legion() + legion_helm() + legion_plates() + banners(), head_halberd()),
    'marrow': (1, robe_marrow() + antlers() + bone_mantle(), aside(head_skull(), LEAN['marrow'])),
    'myth': (3, robe_myth() + broken_halo() + god_limbs(), head_eye()),
    'plague': (0, robe_plague() + plague_mask() + plague_pack(), aside(head_flask(), LEAN['plague'])),
    'ember': (2, robe_ember() + forge_crown() + anvils() + chimneys(), head_hammer()),
    'frost': (0, robe_frost() + cornette() + ice_shoulders(), aside(head_flake(), LEAN['frost'])),
}
# Tóc của bộ nào là lưới `armorbit_hair_<bộ>`: game miễn nhuộm cho mọi lưới có tên bắt đầu bằng `armorbit_hair`.
BITS |= {f'hair_{x}': (BITS[x][0], parts, []) for x, parts in (
    ('king', hair_king()), ('grave', locks_front(SNOW, 1.1, (0, 1, 4), cap=False)), ('blood', hair_blood()), ('legion', hair_legion()), ('marrow', hair_marrow()), ('myth', hair_myth()),
    ('plague', hair_plague()), ('ember', hair_ember()), ('frost', locks_front(SNOW, 1.15, (0, 1, 2, 3), cap=False) + nape_locks(SNOW, 9, 1.5, 0.03, 0.03, 0.026)))}


def solid(parts):
    """Khối kín bị lộn mặt (thể tích có dấu âm) thì lật lại, nếu không AO nướng từ bên trong ra màu tối."""
    for p in parts:
        edges = {}
        for f in p.faces:
            for i, j in zip(f, f[1:] + f[:1]):
                k = tuple(sorted(tuple(round(x, 5) for x in p.verts[n]) for n in (i, j)))
                if k[0] != k[1]:
                    edges[k] = edges.get(k, 0) + 1
        if sum((V(a) - V(b)).length for (a, b), n in edges.items() if n != 2) > 0.05:
            continue  # vải hở, đã có outward() lo; mũi nhọn chưa bịt thì vẫn coi là kín
        c = sum(p.verts, V()) / len(p.verts)
        vol = sum((p.verts[f[0]] - c).dot((p.verts[f[i]] - c).cross(p.verts[f[i + 1]] - c)) for f in p.faces for i in range(1, len(f) - 1))
        if vol < 0:
            p.faces = [tuple(reversed(f)) for f in p.faces]
            print('LẬT', p.mat.name, len(p.faces))
    return parts



def soften_trims(o):
    """Cạnh gắt giữa hai mặt bé (viền, dây, đinh) không ai thấy mà mỗi cạnh lại tách thêm đỉnh: cho trơn."""
    small = {}
    for f in o.data.polygons:
        for k in f.edge_keys:
            small[k] = small.get(k, True) and f.area < 3.5e-4
    for e in o.data.edges:
        if e.use_edge_sharp and small.get(e.key):
            e.use_edge_sharp = False


def finish_suits():
    """Như kit.finish nhưng các bộ không được che nhau khi nướng AO."""
    meshes, suit = {'body': solid(body)}, {'body': None}
    for n, (armor, weapon) in SUITS.items():
        for slot, parts in (('armor', armor), ('weapon', weapon)):
            if parts:
                meshes[f'{slot}{n}'], suit[f'{slot}{n}'] = solid(parts), n
    for x, (n, armor, weapon) in BITS.items():
        for slot, parts in (('armor', armor), ('weapon', weapon)):
            if parts:
                meshes[f'{slot}bit_{x}'], suit[f'{slot}bit_{x}'] = solid(parts), n
    objs = {n: new_obj(n, p, arm) for n, p in meshes.items()}
    for o in objs.values():
        sharpen(o, 180 if 'hair' in o.name else 47)  # tóc trơn hẳn, không gãy mặt; ống tám cạnh thành trơn: vừa mượt vừa khỏi tách đỉnh, nhẹ tệp
        soften_trims(o)
    print('TRIS', {n: sum(len(p.vertices) - 2 for p in o.data.polygons) for n, o in objs.items()})
    if SIZE:
        # Thân nướng một mình, thân áo nướng với thân và trượng của nó, mảnh nào nướng với thân áo đi cùng và chính nó.
        owner = lambda x: 'tang' if x.endswith('bit_hair') else x.split('_')[-1]  # tóc và áo của cùng một bộ đổ bóng lên nhau
        seen = lambda a, b: b in (a, 'body') or (a != 'body' and suit[b] == suit[a] if 'bit_' not in b else 'bit_' in a and owner(a) == owner(b))
        hide = {o: [x for m, x in objs.items() if not seen(n, m)] for n, o in objs.items()}
        # Cả lớp chung một atlas nên cần rộng hơn cỡ build.sh giao; ảnh nhám và pháp tuyến ít chi tiết thì thu lại.
        lib.pack_atlas(list(objs.values()), lib.bake(list(objs.values()), SIZE * 3 // 2, hide))
        for name in ('orm', 'normal', 'glow'):
            img = bpy.data.images[name]
            img.scale(SIZE * 5 // 8, SIZE * 5 // 8)
            img.pack()
    bone = arm.data.bones['weapon'].matrix_local.inverted()
    print('NEO', {n: [[round(x, 3) for x in bone @ wp((dx, 0, z))] for z in (0.8, 1.38)] for n, dx in LEAN.items()})
    make_clips(arm)
    lib.export(OUT)
    print('XONG', OUT, os.path.getsize(OUT) // 1024, 'KB')


finish_suits()
