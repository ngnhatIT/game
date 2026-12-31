"""Nữ Chiến Binh: bốn hình giáp cung (0 thợ săn khăn vàng nghệ, 1 áo da xương thú, 2 giáp vảy, 3 Nữ Thần Săn), các mảnh rời làm nên bóng dáng từng bộ trang phục; tóc nâu đỏ tết dài, ống tên và lao sau lưng, cung ở tay phải. Chạy: npm run models -- amazon"""
import json
import math
import os
import sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import skeleton

# Vai hẹp hơn khung chung cho ra dáng nữ; bàn tay giữ nguyên chỗ nên vũ khí không lệch.
skeleton.reshape({f'clav_{s}': ((0.035 * k, 0, 1.455), (0.166 * k, -0.01, 1.462)) for s, k in (('R', 1), ('L', -1))}
                 | {f'arm_{s}': ((0.166 * k, -0.01, 1.462), (0.40 * k, -0.02, 1.27)) for s, k in (('R', 1), ('L', -1))})
# Dây cung, mũi tên và hai cánh cung có xương riêng để kéo căng rồi bật; ngọn lao đeo sau lưng, clip nào đâm hay ném mới vào tay.
skeleton.JOINTS['nock'] = ('weapon', (0.625, -0.16, 1.045), (0.625, -0.06, 1.045))
skeleton.JOINTS['arrow'] = ('weapon', (0.625, -0.16, 1.045), (0.625, -0.06, 1.045))
skeleton.JOINTS['bend_U'] = ('weapon', (0.625, 0.03, 1.165), (0.625, 0.03, 1.265))
skeleton.JOINTS['bend_D'] = ('weapon', (0.625, 0.03, 0.925), (0.625, 0.03, 0.825))
skeleton.JOINTS['lance'] = ('chest', (-0.625, 0.015, 1.045), (-0.625, 0.115, 1.045))
for n in ('nock', 'arrow', 'lance', 'bend_U', 'bend_D'):
    skeleton.SEGS[n] = tuple(skeleton.C(p) for p in skeleton.JOINTS[n][1:])

from kit import *
from amazon_clips import make_clips

SKIN = material('skin', (0.43, 0.215, 0.135), (0.38, 0.185, 0.114), 0.55, scale=900, strength=0.05, rough2=0.48)
LIP = material('lip', (0.4, 0.125, 0.1), (0.35, 0.1, 0.085), 0.42, strength=0.0)
EYE = material('eye', (0.6, 0.57, 0.52), (0.55, 0.52, 0.47), 0.3, strength=0.0)
INK = material('ink', (0.022, 0.014, 0.01), (0.016, 0.01, 0.008), 0.5, strength=0.0)
HAIR = material('hair', (0.105, 0.026, 0.011), (0.055, 0.014, 0.007), 0.42, bump='grain', scale=42, strength=0.25, edge=(0.26, 0.075, 0.026), edge_amt=0.5)
MOSS = material('moss', (0.035, 0.085, 0.034), (0.055, 0.125, 0.05), 0.9, bump='weave', scale=45, strength=0.35, edge=(0.2, 0.34, 0.14), edge_amt=0.5)
EMERALD = material('emerald', (0.008, 0.085, 0.06), (0.014, 0.13, 0.09), 0.72, bump='weave', scale=50, strength=0.3, edge=(0.1, 0.36, 0.26), edge_amt=0.45)
LINEN = material('linen', (0.36, 0.31, 0.22), (0.27, 0.225, 0.155), 0.92, bump='weave', scale=60, strength=0.35)
TAN = material('tan', (0.115, 0.046, 0.02), (0.072, 0.029, 0.013), 0.58, bump='hammer', scale=55, strength=0.35, edge=(0.27, 0.135, 0.062), edge_amt=0.7)
HIDE = material('hide', (0.07, 0.037, 0.023), (0.043, 0.024, 0.016), 0.66, bump='hammer', scale=60, strength=0.35, edge=(0.26, 0.15, 0.085), edge_amt=0.8)
PLATE = material('plate', (0.36, 0.375, 0.4), (0.23, 0.24, 0.265), 0.4, 0.95, bump='hammer', scale=46, strength=0.22, edge=(0.78, 0.8, 0.84), edge_amt=0.85, rough2=0.3)
DUSK = material('dusk', (0.115, 0.115, 0.135), (0.065, 0.064, 0.08), 0.52, 0.92, bump='hammer', scale=40, strength=0.28, edge=(0.6, 0.6, 0.68), edge_amt=0.9, rough2=0.3)
BRONZE = material('bronze', (0.48, 0.25, 0.095), (0.31, 0.15, 0.055), 0.4, 0.95, bump='hammer', scale=46, strength=0.25, edge=(0.85, 0.56, 0.28), edge_amt=0.8, rough2=0.46)
AURUM = material('aurum', (0.56, 0.33, 0.095), (0.36, 0.19, 0.052), 0.42, 0.95, bump='hammer', scale=50, strength=0.25, edge=(0.84, 0.6, 0.28), edge_amt=0.7, rough2=0.34)
YEW = material('yew', (0.2, 0.056, 0.018), (0.12, 0.031, 0.011), 0.42, bump='crack', scale=20, strength=0.25, edge=(0.42, 0.17, 0.06), edge_amt=0.6)
FUR = material('fur', (0.3, 0.235, 0.165), (0.15, 0.108, 0.072), 0.95, bump='crack', scale=34, strength=0.6, edge=(0.6, 0.52, 0.4), edge_amt=0.6)
HORN = material('horn', (0.34, 0.28, 0.19), (0.22, 0.17, 0.11), 0.6, bump='crack', scale=16, strength=0.45, edge=(0.56, 0.5, 0.38), edge_amt=0.7)
DRAB = material('drab', (0.062, 0.07, 0.052), (0.092, 0.1, 0.074), 0.92, bump='weave', scale=45, strength=0.4, edge=(0.26, 0.28, 0.21), edge_amt=0.5)
WINE = material('wine', (0.082, 0.032, 0.04), (0.052, 0.02, 0.027), 0.85, bump='weave', scale=48, strength=0.35, edge=(0.3, 0.14, 0.15), edge_amt=0.5)
FEATHER = material('feather', (0.7, 0.66, 0.56), (0.48, 0.43, 0.34), 0.85, bump='weave', scale=70, strength=0.35)
CORD = material('cord', (0.78, 0.7, 0.54), (0.7, 0.62, 0.46), 0.7, strength=0.1, glow=0.2)
LEAF = material('leaf', (0.72, 0.9, 0.42), (0.72, 0.9, 0.42), 0.4, strength=0.0, glow=1.0)
SAFFRON = material('saffron', (0.8, 0.4, 0.045), (0.6, 0.25, 0.022), 0.88, bump='weave', scale=60, strength=0.45, edge=(0.95, 0.62, 0.16), edge_amt=0.6)
IVORY = material('ivory', (0.6, 0.51, 0.35), (0.46, 0.375, 0.24), 0.9, bump='weave', scale=60, strength=0.4, edge=(0.85, 0.78, 0.6), edge_amt=0.5)
SAGE = material('sage', (0.05, 0.19, 0.085), (0.075, 0.25, 0.11), 0.88, bump='weave', scale=48, strength=0.35, edge=(0.3, 0.55, 0.26), edge_amt=0.5)
RUSSET = material('russet', (0.2, 0.05, 0.016), (0.135, 0.033, 0.011), 0.5, bump='hammer', scale=55, strength=0.35, edge=(0.5, 0.2, 0.08), edge_amt=0.8)
VEIL = material('veil', (0.66, 0.72, 0.78), (0.46, 0.54, 0.62), 0.88, bump='weave', scale=60, strength=0.4, edge=(0.88, 0.92, 0.95), edge_amt=0.5)
RIME = material('rime', (0.5, 0.74, 0.86), (0.3, 0.54, 0.72), 0.2, bump='crack', scale=18, strength=0.3, edge=(0.95, 1.0, 1.0), edge_amt=0.8, glow=0.3)
THREAD = material('thread', (0.62, 0.48, 0.28), (0.52, 0.39, 0.22), 0.85, strength=0.0)
PALE = material('pale', (0.6, 0.45, 0.26), (0.5, 0.36, 0.2), 0.6, strength=0.1)
GLINT = material('glint', (0.8, 0.86, 0.74), (0.7, 0.78, 0.66), 0.25, strength=0.0, glow=0.4)
GEM = material('gem', (0.42, 0.8, 0.36), (0.26, 0.6, 0.26), 0.18, strength=0.0, glow=0.5)
SMOCK = material('smock', (0.42, 0.36, 0.25), (0.27, 0.22, 0.14), 0.92, bump='weave', scale=60, strength=0.4)
BEAK = material('beak', (0.5, 0.43, 0.31), (0.36, 0.29, 0.19), 0.6, bump='hammer', scale=60, strength=0.3, edge=(0.8, 0.72, 0.55), edge_amt=0.7)
PITCH = material('pitch', (0.034, 0.026, 0.024), (0.02, 0.016, 0.016), 0.45, bump='hammer', scale=60, strength=0.35, edge=(0.2, 0.14, 0.1), edge_amt=0.8)



def shade(m, low, high, z0, z1, spots=None, amt=0.0):
    """Thêm sắc độ lên màu đã có: nhân `low` ở cao độ z0 tới `high` ở z1; `spots` loang từng mảng lớn (máu dưới da, bùn ở gấu áo)."""
    nt, src = m.node_tree, lib.PASSES[m.name]['color']
    node, link = nt.nodes.new, nt.links.new
    tc, sep, ramp = node('ShaderNodeTexCoord'), node('ShaderNodeSeparateXYZ'), node('ShaderNodeMapRange')
    link(tc.outputs['Object'], sep.inputs[0])
    link(sep.outputs[2], ramp.inputs['Value'])
    ramp.inputs['From Min'].default_value, ramp.inputs['From Max'].default_value = z0, z1
    grad, out = node('ShaderNodeMixRGB'), node('ShaderNodeMixRGB')
    link(ramp.outputs['Result'], grad.inputs[0])
    grad.inputs[1].default_value, grad.inputs[2].default_value = (*low, 1), (*high, 1)
    out.blend_type, out.inputs[0].default_value = 'MULTIPLY', 1
    link(src, out.inputs[1]), link(grad.outputs[0], out.inputs[2])
    if spots:
        n, r, x = node('ShaderNodeTexNoise'), node('ShaderNodeMapRange'), node('ShaderNodeMixRGB')
        n.inputs['Scale'].default_value = 11
        link(tc.outputs['Object'], n.inputs['Vector']), link(n.outputs[0], r.inputs['Value'])
        r.inputs['From Min'].default_value, r.inputs['From Max'].default_value, r.inputs['To Max'].default_value = 0.42, 0.68, amt
        link(r.outputs['Result'], x.inputs[0]), link(out.outputs[0], x.inputs[1])
        x.inputs[2].default_value = (*spots, 1)
        out = x
    lib.PASSES[m.name]['color'] = out.outputs[0]


shade(SKIN, (0.82, 0.72, 0.7), (1.08, 1.04, 1.02), 1.05, 1.45, (0.42, 0.145, 0.085), 0.55)
for m in (MOSS, DRAB, WINE, EMERALD, SAGE):
    shade(m, (0.55, 0.5, 0.46), (1.25, 1.25, 1.2), 0.55, 1.35)
shade(SAFFRON, (0.62, 0.5, 0.5), (1.05, 1.05, 1.05), 0.75, 1.5)
shade(TAN, (0.6, 0.56, 0.54), (1.3, 1.25, 1.2), 0.05, 1.3, (0.19, 0.085, 0.036), 0.6)
shade(HIDE, (0.7, 0.66, 0.62), (1.25, 1.22, 1.18), 0.3, 1.3, (0.11, 0.055, 0.032), 0.5)



def craft(m, seams=0, hide=0.0, cloth=0.0, lattice=None, scars=0.0):
    """Tay nghề nướng thẳng vào màu, độ nhám và pháp tuyến, không tốn tam giác. `seams`: số đường may dọc quanh thân, hai hàng chỉ hai bên;
    `hide`: nếp nứt của da thuộc; `cloth`: sợi dệt; `scars`: vết xước; `lattice` (bước dọc, số múi, màu nhân): hoa văn thêu hình thoi. Một điểm ảnh chừng 2,4 mm nên nét nào cũng từ 4 mm trở lên."""
    nt = m.node_tree
    node, link = nt.nodes.new, nt.links.new

    def f(op, a, b=0.0, c=0.0):
        n = node('ShaderNodeMath')
        n.operation = op
        for sock, v in zip(n.inputs, (a, b, c)):
            if hasattr(v, 'node'):
                link(v, sock)
            else:
                sock.default_value = v
        return n.outputs[0]
    less = lambda a, b: f('LESS_THAN', a, b)
    near = lambda a, r: f('SUBTRACT', 1, f('SMOOTH_MIN', 1, f('DIVIDE', a, r), 0.2))  # 1 ở giữa nét, tắt dần ra mép
    tc, sep = node('ShaderNodeTexCoord'), node('ShaderNodeSeparateXYZ')
    link(tc.outputs['Object'], sep.inputs[0])
    x, y, z = sep.outputs
    state = {'c': lib.PASSES[m.name]['color'], 'r': lib.PASSES[m.name]['rough'], 'h': 0.0}

    def paint(mask, tint, rough=1.0, height=0.0):
        """Nhân màu và độ nhám ở chỗ `mask`, nâng hay hạ mặt vải."""
        for k, v in (('c', tint), ('r', (rough,) * 3)):
            n = node('ShaderNodeMixRGB')
            n.blend_type = 'MULTIPLY'
            link(mask, n.inputs[0])
            if hasattr(state[k], 'node'):
                link(state[k], n.inputs[1])
            else:
                n.inputs[1].default_value = state[k]
            n.inputs[2].default_value = (*v, 1)
            state[k] = n.outputs[0]
        state['h'] = f('MULTIPLY_ADD', mask, height, state['h'])

    def noise(scale, stretch=(1, 1, 1), detail=3):
        mp, n = node('ShaderNodeMapping'), node('ShaderNodeTexNoise')
        mp.inputs['Scale'].default_value = stretch
        n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = scale, detail
        link(tc.outputs['Object'], mp.inputs['Vector']), link(mp.outputs['Vector'], n.inputs['Vector'])
        return n.outputs[0]
    turn, far = f('ARCTAN2', x, y), f('SQRT', f('ADD', f('MULTIPLY', x, x), f('MULTIPLY', y, y)))
    if cloth:
        k = 640.0
        warp = f('MULTIPLY', f('SINE', f('MULTIPLY', f('ADD', x, y), k)), f('SINE', f('MULTIPLY', z, k)))
        paint(f('MULTIPLY', f('GREATER_THAN', warp, 0.0), cloth), (0.62, 0.6, 0.58), 1.0, -0.25)
        paint(near(f('ABSOLUTE', f('SUBTRACT', noise(26, (1, 1, 0.3)), 0.5)), 0.03), (1.0 + cloth * 0.8,) * 3)
    if hide:
        vo = node('ShaderNodeTexVoronoi')
        vo.feature = 'DISTANCE_TO_EDGE'
        vo.inputs['Scale'].default_value = 34
        link(tc.outputs['Object'], vo.inputs['Vector'])
        crack = f('MULTIPLY', near(vo.outputs['Distance'], 0.13), f('MULTIPLY', f('GREATER_THAN', noise(7), 0.44), hide))
        paint(crack, (0.42, 0.38, 0.36), 1.25, -0.6)
        paint(f('MULTIPLY', f('GREATER_THAN', noise(5, detail=2), 0.55), hide * 0.5), (1.5, 1.35, 1.2), 0.75)
    if scars:
        for stretch in ((3.2, 1, 0.35), (0.5, 1, 3.0)):
            cut = f('MULTIPLY', near(f('ABSOLUTE', f('SUBTRACT', noise(13, stretch, 1), 0.5)), 0.016), f('GREATER_THAN', noise(9, stretch, 1), 0.53))
            paint(f('MULTIPLY', cut, scars), (2.3, 2.1, 1.9), 0.7, -0.5)
    if lattice:
        step, count, tint = lattice
        tri = lambda k: f('ABSOLUTE', f('SUBTRACT', f('FRACT', f('ADD', f('MULTIPLY', turn, count / math.tau), f('MULTIPLY', z, k / step))), 0.5))
        low = less(z, 1.62)
        for k in (1, -1):
            paint(f('MULTIPLY', low, near(tri(k), 0.075)), tint, 0.7, 0.35)
    if seams:
        gap = f('MULTIPLY', f('ABSOLUTE', f('SUBTRACT', f('FRACT', f('ADD', f('MULTIPLY', turn, seams / math.tau), 0.5)), 0.5)), f('MULTIPLY', far, math.tau / seams))
        limb = f('MULTIPLY', less(0.21, f('ABSOLUTE', x)), less(1.0, z))
        body = f('MULTIPLY', f('SUBTRACT', 1, limb), less(0.05, far))
        paint(f('MULTIPLY', body, less(gap, 0.0035)), (0.35, 0.32, 0.32), 1.2, -1.0)
        dash = f('MULTIPLY', less(f('ABSOLUTE', f('SUBTRACT', gap, 0.0105)), 0.0032), less(f('FRACT', f('MULTIPLY', z, 42)), 0.58))
        paint(f('MULTIPLY', body, dash), (2.7, 2.3, 1.7), 0.9, 0.7)
    lib.PASSES[m.name].update(color=state['c'], rough=state['r'])
    bump, tip = next(n for n in nt.nodes if n.type == 'BUMP'), node('ShaderNodeBump')
    tip.inputs['Strength'].default_value, tip.inputs['Distance'].default_value = 0.55, 0.004
    link(state['h'], tip.inputs['Height']), link(bump.outputs['Normal'], tip.inputs['Normal'])
    link(tip.outputs['Normal'], next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Normal'])


shade(SMOCK, (0.55, 0.5, 0.42), (1.2, 1.2, 1.15), 0.45, 1.0, (0.13, 0.085, 0.035), 0.75)
for m in (TAN, HIDE, RUSSET, PITCH, BEAK):
    craft(m, seams=0 if m in (TAN, BEAK) else 7, hide=0.9, scars=0.55 if m is not BEAK else 0.0)
craft(DRAB, seams=6, cloth=0.8), craft(IVORY, seams=9, cloth=0.6), craft(LINEN, cloth=0.8), craft(SMOCK, seams=0, cloth=0.8), craft(SAFFRON, cloth=0.7)
craft(SAGE, seams=6, cloth=0.6), craft(MOSS, cloth=0.6)
craft(WINE, seams=8, cloth=0.5, lattice=(0.11, 16, (1.9, 1.45, 1.1)))
craft(EMERALD, seams=8, cloth=0.4, lattice=(0.12, 14, (3.4, 2.1, 1.1)))
craft(VEIL, seams=8, cloth=0.35, lattice=(0.14, 12, (0.55, 0.78, 0.98)))
for m in (PLATE, DUSK, BRONZE, AURUM):
    craft(m, scars=0.7)

clamp = lambda x: max(0.0, min(1.0, x))
gauss = lambda x, s: math.exp(-(x / s) ** 2)
TAU = math.tau


def outward(part, flip=False):
    """Quay mặt vải ra ngoài trục thân; mặt lộn sẽ nướng AO từ phía trong thành đen."""
    s = 0
    for f in part.faces:
        a, b, c = (part.verts[i] for i in f[:3])
        s += (b - a).cross(c - a).dot(a * V((1, 1, 0)))
    if (s < 0) != flip:
        part.faces = [tuple(reversed(f)) for f in part.faces]
    return part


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
            continue  # vải hở đã có outward() lo
        c = sum(p.verts, V()) / len(p.verts)
        if sum((p.verts[f[0]] - c).dot((p.verts[f[i]] - c).cross(p.verts[f[i + 1]] - c)) for f in p.faces for i in range(1, len(f) - 1)) < 0:
            p.faces = [tuple(reversed(f)) for f in p.faces]
    return parts


# ---------- thân ----------
def shank(deg, h, off=0.0):
    """Mặt cẳng chân phải: h 0 dưới gối tới 1 mắt cá. Bắp phình ra sau và cao hơn ở phía ngoài, ống quyển thẳng phía trước, cổ chân thắt."""
    a = math.radians(deg)
    k = clamp(h + 0.05 * math.sin(a))
    side, front, back = (lib.lerp_list(t, k) for t in ((0.055, 0.0635, 0.062, 0.051, 0.0415, 0.045), (0.058, 0.053, 0.048, 0.0435, 0.041, 0.047), (0.05, 0.075, 0.077, 0.057, 0.042, 0.049)))
    mid = lib.lerp_list((0.034, 0.012, -0.006, -0.014, -0.015, -0.014), h)
    return C((0.115 + 0.01 * h + math.sin(a) * (side + off), mid + math.cos(a) * ((front if math.cos(a) > 0 else back) + off), 0.5 - 0.4 * h))


def stitches(fn, count, w, mat=None, size=0.0032, fill=0.5):
    """Đường chỉ khâu: fn(t, off) là điểm trên mặt da, mỗi mũi chỉ một miếng dẹt."""
    verts, faces = [], []
    for i in range(count):
        a, b = fn((i + 0.5 - fill / 2) / count, 0.0025), fn((i + 0.5 + fill / 2) / count, 0.0025)
        n = fn((i + 0.5) / count, 0.02) - fn((i + 0.5) / count, 0.0)
        s = (b - a).cross(n).normalized() * size
        verts += [a - s, b - s, b + s, a + s]
        faces.append(tuple(range(i * 4, i * 4 + 4)))
    return Part(verts, faces, mat or THREAD, [w(v) for v in verts] if callable(w) else w)


def legs_fit():
    lean = V((0, 0, 1)).rotation_difference(C((0.02, 0.03, -0.43)).normalized()).to_matrix()
    leg = [curve([(0.085, 0, 0.99), (0.108, 0.014, 0.76), (0.115, 0.034, 0.52)], [0.096, 0.076, 0.048], HIDE, 'hips', seg=12),
           curve([(0.115, 0.034, 0.54), (0.118, 0.006, 0.42)], [0.05, 0.05], HIDE, 'hips', seg=12),
           ellipsoid(C((0.112, 0.052, 0.7)), (0.056, 0.042, 0.15), HIDE, 'hips', rot=lean), ellipsoid(C((0.09, 0.05, 0.615)), (0.03, 0.03, 0.06), HIDE, 'hips', rot=lean),
           ellipsoid(C((0.108, -0.034, 0.7)), (0.05, 0.044, 0.15), HIDE, 'hips', rot=lean), ball((0.116, 0.064, 0.52), (0.035, 0.028, 0.042), HIDE, 'hips')]
    trousers = blob([ball((0, -0.012, 0.99), (0.152, 0.112, 0.11), HIDE, 'hips')] + both(leg), HIDE, W_LEG, voxel=0.017, smooth=4, tris=1000)
    # Ủng da mềm ôm bắp, nhăn ở cổ chân; mũi giày, gót, đế tách lớp.
    crease = lambda h: 0.0045 * math.sin(h * 52) * clamp((h - 0.62) / 0.2)
    boot = [outward(grid(14, 11, lambda u, v: shank(u * 360, 0.05 + 0.95 * v, 0.004 + crease(v)), TAN, lambda u, v, p: W_FOOT(p), closed=True)),
            blob([curve([(0.125, -0.014, 0.15), (0.125, -0.014, 0.06)], [0.047, 0.05], TAN, 'hips', seg=12), ball((0.125, -0.036, 0.05), (0.042, 0.05, 0.045), TAN, 'hips'),
                  curve([(0.126, 0.0, 0.1), (0.13, 0.06, 0.068), (0.134, 0.13, 0.038)], [0.046, 0.045, 0.032], TAN, 'hips', seg=12), ball((0.134, 0.138, 0.032), (0.039, 0.058, 0.03), TAN, 'hips')], TAN, W_FOOT, voxel=0.0125, smooth=3, tris=400),
            ball((0.131, 0.05, 0.012), (0.05, 0.145, 0.013), INK, 'foot_R', seg=12, rings=4),
            outward(grid(14, 2, lambda u, v: shank(u * 360, 0.02 + 0.13 * v + 0.02 * math.cos(math.radians(u * 720)), 0.021 - 0.009 * v), HIDE, 'shin_R', closed=True)),
            stitches(lambda t, off: shank(100, 0.2 + 0.7 * t, 0.004 + off), 11, 'shin_R'), stitches(lambda t, off: shank(-100, 0.2 + 0.7 * t, 0.004 + off), 11, 'shin_R')]
    return [trousers] + both(boot)


def arms_fit():
    kit_arms = arms()
    hands = kit_arms[7:13] + kit_arms[20:26]
    for i, p in enumerate(hands):
        p.mat = HIDE if i % 6 == 0 else SKIN  # găng hở ngón
    along = lambda a, b: V((0, 0, 1)).rotation_difference((C(b) - C(a)).normalized()).to_matrix()
    up_, low = along((0.166, -0.01, 1.462), (0.4, -0.02, 1.27)), along((0.4, -0.02, 1.27), (0.59, 0.01, 1.08))
    m = lambda c, r, rot_: ellipsoid(C(c), r, SKIN, 'hips', rot=rot_)
    # Vai tròn, bắp trước, bắp sau, hai bó cơ cẳng tay; khuỷu và cổ tay thắt lại.
    arm_ = blob([curve([(0.148, -0.01, 1.46), (0.272, -0.015, 1.38), (0.395, -0.02, 1.275)], [0.054, 0.041, 0.036], SKIN, 'hips', seg=12, n=7),
                 curve([(0.39, -0.02, 1.28), (0.48, 0, 1.19), (0.59, 0.01, 1.08)], [0.036, 0.035, 0.025], SKIN, 'hips', seg=10, n=6),
                 m((0.19, -0.008, 1.45), (0.052, 0.058, 0.066), up_), m((0.288, 0.012, 1.372), (0.036, 0.034, 0.07), up_), m((0.268, -0.042, 1.384), (0.034, 0.032, 0.088), up_),
                 m((0.437, 0.006, 1.255), (0.033, 0.036, 0.075), low), m((0.436, -0.022, 1.222), (0.032, 0.032, 0.078), low), m((0.402, -0.044, 1.262), (0.018, 0.016, 0.022), up_)],
                SKIN, W_ARM, voxel=0.0105, smooth=3, tris=540)
    return both([arm_]) + hands


def sleeves(mat):
    """Tay áo thuộc về từng bộ giáp để ăn thuốc nhuộm cùng váy: phồng ở vai, nhăn rồi thắt nẹp."""
    path = [C(p) for p in ((0.135, -0.01, 1.466), (0.225, -0.013, 1.412), (0.302, -0.016, 1.35))]
    return both([tube(path, [0.074, 0.083, 0.072, 0.077, 0.067, 0.068], mat, W_ARM, seg=14, n=10, section=lambda th: 1.01 + 0.035 * math.sin(th * 5)),
                 tube([path[2] + (path[1] - path[2]) * 0.1, path[2], path[2] - (path[1] - path[2]) * 0.1], [0.068, 0.072, 0.066], HIDE, W_ARM, seg=12, n=2)])


HC = (0, 0.03, 1.735)  # tâm đầu


def face_at(x, h):
    """Mặt nạ da: x -1..1 ngang mặt, h 0 trán tới 1 cằm."""
    az = x * 1.42
    jaw = 1 - 0.52 * clamp((h - 0.5) / 0.5) ** 1.6
    z = 0.092 - 0.216 * h
    dep = 0.103 - 0.02 * clamp((h - 0.62) / 0.38) ** 2 - 0.022 * clamp((0.3 - h) / 0.3) ** 2
    f = dep * max(0, math.cos(az)) ** 0.8
    f += 0.0165 * gauss(x, 0.08) * (clamp((h - 0.36) / 0.25) if h < 0.61 else clamp((0.7 - h) / 0.09))  # sống mũi
    f += 0.002 * gauss(abs(x) - 0.36, 0.28) * gauss(h - 0.335, 0.05) - 0.0125 * gauss(abs(x) - 0.38, 0.17) * gauss(h - 0.445, 0.065)  # gờ mày, hốc mắt
    f += 0.006 * gauss(abs(x) - 0.52, 0.2) * gauss(h - 0.59, 0.11)  # gò má
    f += 0.006 * gauss(x, 0.2) * gauss(h - 0.785, 0.05) + 0.008 * gauss(x, 0.2) * gauss(h - 0.94, 0.06)
    return C((math.sin(az) * 0.084 * jaw, HC[1] + f, HC[2] + z))


def face():
    front = lambda d: C((0, d, 0))
    out = [grid(28, 26, lambda u, v: face_at(u * 2 - 1, v), SKIN, 'head'),
           ellipsoid(C((0, 0.012, 1.727)), (0.079, 0.088, 0.108), SKIN, 'head', seg=14, rings=10),
           curve([(0, 0.0, 1.47), (0, 0.002, 1.56), (0, 0.016, 1.665)], [0.056, 0.042, 0.044], SKIN, seg_weights(arm, SEGS, ['chest', 'neck', 'head'], 5), seg=12, n=6)]
    for k in (1, -1):
        at = lambda x, h, d=0.0: face_at(k * x, h) + front(d)
        out.append(tube([at(0.17, 0.46, 0.001), at(0.38, 0.448, 0.0055), at(0.6, 0.438, 0.001)], [0.002, 0.0115, 0.002], EYE, 'head', seg=6, n=6, flat=0.75))
        out.append(ellipsoid(at(0.38, 0.447, 0.013), (0.0074, 0.0044, 0.0092), GEM_IRIS, 'head', seg=7, rings=5))
        out.append(ellipsoid(at(0.38, 0.447, 0.0168), (0.0038, 0.0022, 0.0046), INK, 'head', seg=5, rings=4))
        out.append(tube([at(0.13, 0.456, 0.002), at(0.34, 0.394, 0.0072), at(0.55, 0.398, 0.0045), at(0.76, 0.42, 0.0015)], [0.0012, 0.0036, 0.0044, 0.0008], INK, 'head', seg=4, n=7))  # viền mi
        out.append(tube([at(0.15, 0.325, 0.0015), at(0.42, 0.293, 0.0025), at(0.7, 0.33, 0.001)], [0.003, 0.0036, 0.0008], BROW, 'head', seg=4, n=6, flat=0.6))
        out.append(tube([at(0.5, 0.56, 0.001), at(0.68, 0.6, 0.001)], [0.0045, 0.0035], WARPAINT, 'head', seg=4, n=3, flat=0.35))  # vạch vẽ mặt
    lip = lambda h, r: tube([face_at(x, h + abs(x) * 0.02) + front(0.001) for x in (-0.24, -0.1, 0, 0.1, 0.24)], [0.001, r, r * 0.85, r, 0.001], LIP, 'head', seg=5, n=8, flat=0.75)
    return out + [lip(0.762, 0.0062), lip(0.806, 0.0078)]


GEM_IRIS = material('iris', (0.1, 0.24, 0.1), (0.07, 0.18, 0.08), 0.2, strength=0.0)
BROW = material('brow', (0.06, 0.018, 0.009), (0.05, 0.014, 0.008), 0.7, strength=0.0)
WARPAINT = material('warpaint', (0.03, 0.12, 0.07), (0.03, 0.1, 0.06), 0.8, strength=0.0)


def back_w(p):
    """Áo choàng ghim chặt vào lưng tới ngang eo để không quất xuyên ống tên, từ đó mới buông theo chuỗi vải."""
    k = clamp((1.2 - p.z) / 0.24)
    if k <= 0:
        return {'chest': 1.0}
    x = max(0, min(2.999, (CAPE_Z[0] - p.z) / 0.36))
    j, f = int(x), x - int(x)
    near = sorted((abs(c * (1 + x * 0.15) + p.x), i) for i, c in enumerate(CAPE))[:2]
    s = near[1][0] / max(1e-6, near[0][0] + near[1][0])
    out = {'chest': 1 - k}
    for (_, i), w in zip(near, (s, 1 - s)):
        more = max(0, f - 0.5) if j < 2 else 0
        for jj, ww in ((j, 1 - more), (j + 1, more)):
            if w * ww * k > 0.01:
                out[f'cape{i}_{jj}'] = w * ww * k
    return dict(sorted(((n, w) for n, w in out.items() if w > 0.01), key=lambda kv: -kv[1])[:4])


back_w.by_point = True


def braid_w(p):
    if p.z > 1.6:
        k = clamp((p.z - 1.6) / 0.08)
        return {'head': 0.35 + 0.65 * k, 'chest': 0.65 * (1 - k)} if k < 1 else {'head': 1.0}
    if p.z > 1.44:
        k = (p.z - 1.44) / 0.16 * 0.35
        return {'chest': 1 - k, 'head': k}
    k = clamp((1.44 - p.z) / 0.3)
    x = max(0, min(2.999, (CAPE_Z[0] - p.z) / 0.36))
    j, f = int(x), x - int(x)
    more = max(0, f - 0.5) if j < 2 else 0
    return {n: w for n, w in {'chest': 1 - k, f'cape2_{j}': k * (1 - more), f'cape2_{min(2, j + 1)}': k * more}.items() if w > 0.005} if more else {'chest': 1 - k + 1e-3, f'cape2_{j}': k + 1e-3}


braid_w.by_point = True


def plait(path, width, turns, mat, w, n=44, seg=6, r=None):
    """Bím ba lọn đan nhau theo đường cong; thuôn dần về đuôi."""
    p = lib.bezier([C(q) for q in path], n)
    out = []
    for k in range(3):
        pts = []
        for i, c in enumerate(p):
            t = (p[min(i + 1, n)] - p[max(i - 1, 0)]).normalized()
            side = t.cross(V((0, 1, 0)))
            side = side.normalized() if side.length > 0.05 else V((1, 0, 0))
            up = t.cross(side).normalized()
            a, thin = i / n * turns * TAU + k * TAU / 3, 1 - 0.5 * i / n
            pts.append(c + (side * math.sin(a) + up * math.sin(a * 2) * 0.42) * width * thin)
        out.append(tube(pts, [(r or width * 0.86), (r or width * 0.86) * 0.8, (r or width * 0.86) * 0.52], mat, w, seg=seg, n=n))
    return out


def hair():
    def cap(u, v):
        """Tóc chải ngược ôm sọ, dồn về gáy."""
        a = (u - 0.5) * TAU  # 0 = sau gáy
        front = clamp((abs(a) - 1.7) / 0.8)
        t = v * (2.2 - 1.32 * front)
        ridge = 1 + 0.03 * math.sin(a * 15 + v * 3) * clamp(v * 3)
        return C((math.sin(a) * math.sin(t) * 0.097 * ridge, HC[1] - 0.014 - math.cos(a) * math.sin(t) * 0.121 * ridge, HC[2] + 0.004 + math.cos(t) * 0.13 * ridge - 0.012 * gauss(math.sin(t) * math.sin(a), 0.1) * clamp(-math.cos(a))))
    out = [outward(grid(22, 7, cap, HAIR, 'head', closed=True)), ball((0.0, -0.1, 1.655), (0.05, 0.045, 0.055), HAIR, 'head', seg=9, rings=6)]

    def on(a, t, lift):  # điểm trên mặt tóc: a 0 sau gáy tới pi trước trán, t góc từ đỉnh đầu
        p = cap(a / TAU + 0.5, t / (2.2 - 1.32 * clamp((abs(a) - 1.7) / 0.8)))
        c = C((0, HC[1] - 0.014, HC[2]))
        return c + (p - c) * (1 + lift)
    # Lọn chồng lên nhau, chải từ đường ngôi lệch vòng qua tai rồi dồn về gáy.
    for i in range(13):
        k = i / 12
        for e in (1, -1):
            j = 0.5 + 0.5 * math.sin(i * 7.3 + e * 2.1)
            a0, t0 = e * (3.02 - 1.9 * k) + 0.16, 0.8 - 0.55 * k
            a1, t1 = e * (0.12 + 0.5 * j), 2.02 - 0.12 * j
            mid = [(a0 + (a1 - a0) * f, t0 + (t1 - t0) * f ** 0.8 + 0.22 * math.sin(f * math.pi) * (1 - k)) for f in (0.3, 0.65)]
            out.append(tube([on(a0, t0, 0.0)] + [on(a, t, 0.045 + 0.05 * j) for a, t in mid] + [on(a1, t1, 0.02)], [0.006, 0.019 + 0.005 * j, 0.018, 0.006], HAIR, 'head', seg=4, n=6, flat=0.62))
    # Tóc mái vắt sang một bên, lọn buông hai bên má.
    for x0, x1, z1, w in ((0.03, 0.074, 1.765, 0.013), (0.012, 0.06, 1.79, 0.012), (0.0, -0.05, 1.795, 0.012), (0.01, -0.078, 1.77, 0.013)):
        out.append(curve([(x0, 0.082, 1.852), ((x0 + x1) / 2, 0.128, 1.83), (x1, 0.118 - abs(x1) * 0.35, z1)], [0.005, w, 0.001], HAIR, 'head', seg=4, n=6, flat=0.55))
    for k, low, w in ((1, 1.585, 0.0115), (-1, 1.62, 0.0125), (1, 1.655, 0.009), (-1, 1.67, 0.009)):
        d = 0.012 if w < 0.01 else 0
        out.append(curve([(k * (0.066 - d), 0.09 + d, 1.825), (k * (0.095 - d), 0.08 + d, 1.755), (k * (0.09 - d), 0.078 + d, 1.68), (k * 0.076, 0.094 + d, low)], [0.004, w, w * 0.85, 0.001], HAIR, 'head', seg=5, n=8, flat=0.6))
    return out


def braid():
    """Bím của hai bộ để hở gáy; mảnh tên `hair` không ăn màu nhuộm."""
    # Bím lớn vắt sang phải lưng để chừa chỗ cho ống tên, đan không đều, vài sợi tuột.
    path = [(0.0, -0.115, 1.665), (0.04, -0.175, 1.55), (0.085, -0.215, 1.38), (0.095, -0.24, 1.18), (0.085, -0.255, 1.0), (0.08, -0.262, 0.9)]
    out = plait(path, 0.039, 4.6, HAIR, braid_w, n=27, seg=5)
    out += [curve([(0.08, -0.262, 0.905), (0.084, -0.268, 0.85), (0.075, -0.262, 0.75)], [0.02, 0.032, 0.002], HAIR, braid_w, seg=7, n=5)]
    for x, y, z, dx in ((0.03, -0.2, 1.52, -0.035), (0.1, -0.245, 1.34, 0.04), (0.08, -0.27, 1.14, -0.03)):
        out.append(curve([(x, y, z), (x + dx, y - 0.02, z - 0.05), (x + dx * 1.2, y - 0.012, z - 0.13)], [0.007, 0.006, 0.001], HAIR, braid_w, seg=4, n=4))
    for z, r in ((1.615, 0.05), (1.26, 0.046), (0.905, 0.027)):
        x, y = {1.615: (0.018, -0.138), 1.26: (0.092, -0.231), 0.905: (0.08, -0.262)}[z]
        out.append(tube([C((x, y + s * 0.004, z + s * 0.014)) for s in (1, 0, -1)], [r, r], PLATE, braid_w, seg=8, n=1))
    return out


# ---------- áo ----------
PROF = [(1.0, 0.158, 0.122), (1.09, 0.11, 0.09), (1.18, 0.116, 0.096), (1.28, 0.141, 0.119), (1.38, 0.153, 0.119), (1.46, 0.138, 0.097), (1.51, 0.082, 0.077), (1.56, 0.057, 0.06)]


def bust(a, z, off=0.0):
    k = next((i for i in range(len(PROF) - 2) if z <= PROF[i + 1][0]), len(PROF) - 2)
    t = clamp((z - PROF[k][0]) / (PROF[k + 1][0] - PROF[k][0]))
    rx, ry = (PROF[k][i] + (PROF[k + 1][i] - PROF[k][i]) * t for i in (1, 2))
    front = max(0, math.cos(a))
    return C((math.sin(a) * (rx + off), math.cos(a) * (ry + off) + 0.026 * front ** 2 * gauss(z - 1.33, 0.08), z))


W_T = lambda u, v, p: W_TORSO(p)


def layer(deg, z, grow):
    """Mặt nền chung của các lớp váy: eo thắt, xòe dần theo chuỗi xương; grow tách các lớp."""
    a = math.radians(deg)
    if z > 0.98:
        k = (z - 0.98) / 0.12
        g = grow * (0.6 - 0.35 * k)
        return C((math.sin(a) * (0.175 - 0.045 * k + g), math.cos(a) * (0.14 - 0.036 * k + g), z))
    return C(coat_point(deg, z, grow * (0.6 + 0.4 * clamp((0.98 - z) / 0.2))))


def skirt_weights(deg, z):
    """Chuỗi vải cộng thêm chân để đùi không đâm thủng váy giữa hai chuỗi."""
    out = coat_weights(deg, z)
    a = math.radians(deg)
    c = math.cos(a)
    f = (0.97 * clamp((c + 0.05) / 0.45) if c > -0.05 else 0.7 * clamp((-c - 0.2) / 0.5)) * clamp((1.0 - z) / 0.14)
    if f < 0.02:
        return out
    k = clamp(0.5 + math.sin(a) * 1.6)
    out = {n: w * (1 - f) for n, w in out.items()}
    out['thigh_R'], out['thigh_L'] = f * k, f * (1 - k)
    return dict(sorted(((n, w) for n, w in out.items() if w > 0.01), key=lambda kv: -kv[1])[:4])


def skirt(mat, hem, grow, folds=9, depth=0.019, nu=44, nv=5):
    def fn(u, v):
        deg, h = u * 360, hem(u)
        z, a = 1.08 - v * (1.08 - h), math.radians(deg)
        # Nếp chính xen nếp phụ, sâu dần về gấu, chỗ dồn chỗ thưa.
        fold = depth * (math.sin(a * folds + 0.7 * math.sin(a * 2)) + 0.5 * math.sin(a * (folds * 2 + 1) + 1.3)) * clamp((1.02 - z) / 0.32)
        return layer(deg, z, grow) + C((math.sin(a) * fold, math.cos(a) * fold, 0))
    return outward(grid(nu, nv, fn, mat, lambda u, v, p: skirt_weights(u * 360, p.z), closed=True))


def tassets(mat, trim, count, hem, grow, width, start=0, top=1.03, stud=None, tip=0.05, sewn=False):
    """Váy vạt da: các dải rủ quanh hông, mút nhọn, bịt kim loại."""
    out = []
    for i in range(count):
        deg = start + i * 360 / count
        low = hem(deg)

        def fn(u, v, off=0.0, z0=top, z1=low):
            x = u * 2 - 1
            z = z0 - v * (z0 - z1) + (tip * abs(x) if v == 1 else 0)
            return layer(deg + x * width, z, grow + off - 0.012 * x * x)
        wt = lambda u, v, p, d=deg: skirt_weights(d + (u * 2 - 1) * width, p.z)
        out.append(outward(grid(2, 5, fn, mat, wt)))
        out.append(outward(grid(2, 1, lambda u, v, f=fn, z=low: f(u, v, 0.007, z + 0.075, z - 0.004), trim, wt)))
        if sewn:
            out += [stitches(lambda t, off, f=fn, e=e: f(e, 0.12 + 0.68 * t, 0.002 + off), 5, lambda p, d=deg, e=e: skirt_weights(d + (e * 2 - 1) * width, p.z)) for e in (0.12, 0.88)]
        if stud:
            for z in (top - 0.1, (top + low) / 2):
                out.append(ellipsoid(layer(deg, z, grow + 0.006), (0.013, 0.013, 0.013), stud, skirt_weights(deg, z), seg=6, rings=4))
    return out


def short_cape(mat, hem, trim=None, spread=0.05, nu=16, nv=9, tatter=0.0, side=(-1, 1)):
    """`side`: khoảng ngang của tấm áo, -1 vai trái tới 1 vai phải."""
    def fn(u, v):
        x = side[0] + (side[1] - side[0]) * u
        low = hem(x) + tatter * abs(math.sin(u * 23 + math.sin(u * 9) * 3))
        z = 1.505 - v * (1.505 - low)
        return C((x * (0.15 + spread * v ** 0.8), -0.115 - 0.13 * v ** 0.75 + 0.07 * x * x * (1 - v * 0.6) + (0.024 * math.sin(x * 11) + 0.01 * math.sin(x * 23 + 1)) * v, z + 0.012 * (1 - v) * (1 - x * x)))
    wt = lambda u, v, p: back_w(p)
    out = [outward(grid(nu, nv, fn, mat, wt))]
    if trim:
        push = lambda p: V(p) + C((0, -0.006, 0))
        out.append(outward(grid(nu, 1, lambda u, v: push(fn(u, 0.945 + 0.058 * v)), trim, wt)))
        out += [outward(grid(1, nv, lambda u, v, e=e: push(fn(abs(e - u * 0.045), v)), trim, wt)) for e in (0, 1)]
    return out


def mantle(mat, drop, tatter=0.0, nu=28, spread=0.2):
    """Cổ áo choàng phủ vai."""
    def fn(u, v):
        a = u * TAU
        rx, ry = 0.075 + (spread - 0.075) * v ** 0.7, 0.078 + 0.07 * v ** 0.8
        t = tatter * v * math.sin(u * 40 + math.sin(u * 9) * 3)
        rx, ry = rx + 0.009 * v * math.sin(a * 11), ry + 0.009 * v * math.sin(a * 11)
        return C((math.sin(a) * rx, math.cos(a) * ry - 0.012, 1.575 - (1.575 - drop - 0.035 * abs(math.cos(a))) * v ** 1.6 + t + 0.008 * math.sin(a * 9) * v))
    w = seg_weights(arm, SEGS, ['neck', 'chest', 'clav_R', 'clav_L'], 4)
    return outward(grid(nu, 5, fn, mat, lambda u, v, p: w(p), closed=True))


def lames(count, mat, trim, size, w0='clav_R', w1='arm_R', gem=None):
    """Giáp vai phiến úp chồng nhau."""
    out = []
    for i in range(count):
        c, tilt, k = V((0.172 + i * 0.034, -0.012, 1.46 - i * 0.046)), math.radians(14 + i * 22), size * (1 - i * 0.07)

        def dome(u, v, c=c, tilt=tilt, k=k):
            a, b = u * TAU, v * 1.3
            x, y, z = math.sin(b) * math.cos(a) * 0.1 * k, math.sin(b) * math.sin(a) * 0.118 * k, math.cos(b) * 0.082 * k
            return C((c.x + x * math.cos(tilt) + z * math.sin(tilt), c.y + y, c.z + z * math.cos(tilt) - x * math.sin(tilt)))
        w = w0 if i == 0 else w1
        out.append(outward(grid(14, 5, dome, mat, w, closed=True)))
        out.append(tube([dome(x / 14, 1.0) for x in range(15)], [0.0078, 0.0078], trim, w, seg=5, n=18))
    return out


def plume(root, tip, width, mat, w, bend=(0, 0, 0), ridge=0.35):
    """Một phiến lông vũ: gốc bầu, mút nhọn, có sống giữa; bend uốn cong ở giữa."""
    a, b = C(root), C(tip)
    d, m = b - a, C(bend)
    s = d.cross(C((0, 1, 0)) if abs(d.normalized().dot(C((0, 1, 0)))) < 0.8 else V((0, 0, 1))).normalized()
    n = s.cross(d).normalized()

    def fn(u, v):
        x = u * 4 - 1 if u < 0.6 else 3 - u * 4  # vòng quanh hai mặt: mỏng nhưng kín
        wd = width * (math.sin(math.pi * (0.16 + 0.84 * v)) ** 0.7 if v < 0.999 else 0)
        return a + d * v + m * math.sin(v * math.pi) + s * x * wd - n * (abs(x) * wd * ridge + (0.004 if u > 0.6 and wd else 0))
    return grid(4, 4, fn, mat, w)


def wing(root, dirs, length, width, mat, w, bend=(0, 0, 0)):
    """Cánh: các phiến xòe quạt, phiến sau ngắn dần."""
    return [plume(tuple(r + i * o for r, o in zip(root, (0.004, -0.006, -0.012))), tuple(r + c * length * (1 - i * 0.13) for r, c in zip(root, d)), width * (1 - i * 0.05), mat, w, bend) for i, d in enumerate(dirs)]


def bracer(mat, trim, r=0.0):
    """Ống tay da ôm cẳng tay, ốp một phiến `mat` phía ngoài, đai và chỉ khâu phía trong."""
    a, b = SEGS['fore_R']
    d = (b - a).normalized()
    out_ = C((0.7, 0, 0.7))
    out_ = (out_ - d * out_.dot(d)).normalized()
    side = d.cross(out_)

    def at(t, deg, off=0.0):
        g, q = math.radians(deg), lib.lerp_list((0.047, 0.05, 0.048, 0.042, 0.036, 0.034), t) + r + off
        return a.lerp(b, 0.08 + 0.86 * t) + (out_ * math.cos(g) + side * math.sin(g) * 0.94) * q
    shell = lambda u, v, off=0.0: at(0.02 + v * (0.9 + 0.08 * (1 - abs(u * 2 - 1))) , (u * 2 - 1) * (82 - 20 * v), 0.0105 + 0.006 * gauss(u - 0.5, 0.09) + off)
    out = [grid(10, 4, lambda u, v: at(v, u * 360, 0.0015 * math.sin(v * 25)), HIDE, 'fore_R', closed=True), grid(8, 5, shell, mat, 'fore_R')]
    out += [tube([shell(u / 8, e, 0.002) for u in range(9)], [0.0055, 0.0055], trim, 'fore_R', seg=4, n=8) for e in (0, 1)]
    out += [tube([at(t, 75 + 210 * i / 6, 0.007) for i in range(7)], [0.0085, 0.0085], TAN, 'fore_R', seg=4, n=6, flat=0.6) for t in (0.25, 0.75)]
    return out + [stitches(lambda t, off, e=e: at(0.08 + 0.84 * t, e, 0.004 + off), 8, 'fore_R') for e in (165, 195)]


def greave(mat, trim, knee):
    """Ốp ống chân theo đúng bắp chân, loe ra phủ mu giày, đai quấn sau; thêm ba phiến trên mu bàn chân nối liền tới mũi."""
    def shell(u, v, off=0.0):
        x = u * 2 - 1
        h = -0.03 * (1 - x * x) + 0.05 * x * x + v * (0.86 + 0.06 * (1 - x * x))
        return shank(x * (112 - 34 * v), max(0, h), 0.0125 + 0.007 * gauss(x, 0.16) + off + 0.012 * clamp((v - 0.8) / 0.2) * (1 - abs(x))) + C((0, 0, max(0, -h) * 0.4))
    out = [grid(10, 7, shell, mat, 'shin_R')]
    out += [tube([shell(u / 10, e, 0.002) for u in range(11)], [0.0065, 0.0065], trim, 'shin_R', seg=4, n=10) for e in (0, 1)]
    out.append(tube([shell(0.5, v / 6, 0.002) for v in range(7)], [0.0075, 0.004], trim, 'shin_R', seg=4, n=7))
    out += [tube([shank(100 + 160 * i / 7, h, 0.01) for i in range(8)], [0.0105, 0.0105], HIDE, 'shin_R', seg=4, n=8, flat=0.55) for h in (0.26, 0.58)]
    ridge = [V((0.127, 0.034, 0.118)), V((0.1295, 0.075, 0.09)), V((0.132, 0.112, 0.066)), V((0.1345, 0.15, 0.046))]
    for i in range(3):
        p, q, k = ridge[i], ridge[i + 1], 0.052 - i * 0.004
        out.append(grid(6, 1, lambda u, v, p=p, q=q, k=k: C((lambda c, g: (c.x + math.sin(g) * k * (1 + 0.05 * v), c.y - 0.012 * (1 - v) - 0.02 * abs(math.sin(g)), c.z - (1 - math.cos(g)) * k * 1.1 + 0.005 * v))(p.lerp(q, v), (u * 2 - 1) * 1.35)), mat, 'foot_R'))
    return out + knee


def boots(mat, cuff, trim, tip=0.0, straps=(0.3, 0.6), top=0.02):
    """Ủng cao riêng của từng bộ trùm ngoài ủng da: ống, cổ gập, đế, mũi vểnh `tip`, đai khóa."""
    wide, high = (0.004, 0.044, 0.0535, 0.0535, 0.051, 0.0475, 0.04, 0.003), (0.03, 0.12, 0.162, 0.143, 0.118, 0.094, 0.072, 0.02)

    def foot(u, v):
        a, y = (u * 1.24 - 0.12) * math.pi, -0.098 + 0.308 * v
        w, h = lib.lerp_list(wide, v), lib.lerp_list(high, v)
        return C((0.125 + 0.03 * clamp(y / 0.14) * 0.33 + w * math.cos(a), y, max(0.004, 0.012 + (h - 0.012) * math.sin(a)) + tip * clamp((v - 0.7) / 0.3) ** 1.5))
    leg = lambda u, v, off=0.0: shank(u * 360, top + (0.98 - top) * v, 0.0085 + 0.003 * math.sin(v * 40) * clamp((v - 0.55) / 0.2) + off)
    out = [outward(grid(12, 6, leg, mat, 'shin_R', closed=True)), grid(10, 6, foot, mat, lambda u, v, p: W_FOOT(p)),
           outward(grid(12, 1, lambda u, v: leg(u, -0.02 + 0.17 * v + 0.03 * math.cos(u * TAU * 2) * v, 0.02 - 0.007 * v), cuff, 'shin_R', closed=True))]
    out += [tube([leg(i / 10, h, 0.004) for i in range(11)], [0.0105, 0.0105], trim, 'shin_R', seg=3, n=10, flat=0.55) for h in straps]
    out += [ball(tuple(leg(0.0, h, 0.012) * V((-1, -1, 1))), (0.015, 0.008, 0.013), BRONZE, 'shin_R', seg=6, rings=4) for h in straps]
    return solid(out)


def long_sleeve(mat, cuff, flare=0.0, tight=0.0, seg=10):
    """Tay áo dài tới cổ tay, nhăn ở khuỷu; `flare` loe rộng ở cổ tay."""
    path = [(0.29, -0.016, 1.36), (0.4, -0.02, 1.272), (0.5, -0.004, 1.17), (0.578, 0.008, 1.092)]
    r = [0.062 - tight, 0.056 - tight, 0.057 - tight, 0.053 - tight + flare * 0.35, 0.047 + flare]
    out = [curve(path, r, mat, W_ARM, seg=seg, n=9, section=lambda th: 1 + 0.04 * math.sin(th * 4))]
    out[0].faces = out[0].faces[:-2]
    a, b = V(path[2]), V(path[3])
    return out + [curve([tuple(a.lerp(b, 0.66)), tuple(a.lerp(b, 1.02))], [0.051 + flare * 0.8, 0.054 + flare * 1.08], cuff, 'fore_R', seg=seg, n=1)]


def cord_ring(t, r, mat, bone='fore_R', wide=0.008):
    """Vòng ôm ngang cẳng tay hay bắp tay ở phần `t` dọc xương."""
    a, b = SEGS[bone]
    d, c = (b - a).normalized(), a.lerp(b, t)
    s_ = d.cross(V((0, 1, 0))).normalized()
    e = d.cross(s_)
    return tube([c + (s_ * math.cos(q) + e * math.sin(q)) * r for q in [i / 10 * TAU for i in range(11)]], [wide, wide], mat, bone, seg=3, n=10)


Q0, Q1 = V((-0.02, -0.275, 1.03)), V((-0.185, -0.225, 1.53))


SQUARE = lambda th: 0.86 / max(abs(math.cos(th)), abs(math.sin(th))) ** 0.8
LOOSE = ((0, 0, 0.26), (-0.038, 0.012, 0.22), (0.036, 0.02, 0.24), (0.006, -0.04, 0.19), (-0.026, 0.038, 0.28), (0.03, -0.024, 0.29), (-0.036, -0.026, 0.25))


def quiver(shell, trim, shaft_mat, fletch, glow=None, at=(Q0, Q1), sag=(0, 0, 0), r=(0.046, 0.058, 0.07), w='chest', bands=(0.02, 0.3, 0.7, 0.98), spots=LOOSE, splay=1.0, section=None, seg=12):
    """Ống tên từ đáy tới miệng `at`; `sag` uốn cong thân, `section` đổi mặt cắt. `spots`: từng mũi (lệch ngang, lệch sâu, phần thò ra), `splay` độ xòe."""
    q0, q1 = V(at[0]), V(at[1])
    mid = q0.lerp(q1, 0.5) + V(sag)
    up_ = (q1 - mid).normalized()
    a_ = up_.cross(V((0, 1, 0))).normalized()
    b_ = a_.cross(up_).normalized()
    spine_ = lib.bezier([q0, mid, q1], 40)
    on = lambda t: spine_[round(clamp(t) * 40)]
    wide = lambda t: lib.lerp_list(r, t)
    kw = {'section': section} if section else {}
    out = [curve([q0, mid, q1], list(r), shell, w, seg=seg, n=6 if any(sag) else 4, **kw)]
    for t in bands:
        g = wide(t) * 1.1
        out.append(curve([on(t - 0.035), on(t + 0.035)], [g, g], trim, w, seg=seg, n=1, **kw))
    for i, (x, y, l) in enumerate(spots):
        s = q1 - up_ * 0.02 + a_ * x + b_ * y
        d = (up_ + a_ * x * 2.2 * splay + b_ * y * 2 * splay).normalized()
        out.append(curve([s, s + d * l], [0.0085, 0.0085], shaft_mat, w, seg=3, n=1))
        side = V((1, 0, 0)).cross(d).normalized()
        for q in (side, d.cross(side).normalized()):
            p0, p1 = s + d * l * 0.45, s + d * (l - 0.012)
            out.append(Part([C(p) for p in (p0 - q * 0.004, p0 + q * 0.004, p1 + q * 0.03, p1 + d * 0.016, p1 - q * 0.03)], [(0, 1, 2, 3, 4)], fletch[i % len(fletch)], w))
        if glow:
            out.append(ellipsoid(C(s + d * (l + 0.008)), (0.011, 0.011, 0.014), glow, w, seg=4, rings=2))
    return out


def baldric(mat, buckle, off=0.022):
    """Đai chéo từ vai trái xuống hông phải, giữ ống tên."""
    pts = [bust(a, z, off) for a, z in ((-2.2, 1.44), (-1.0, 1.475), (-0.45, 1.4), (0.1, 1.28), (0.65, 1.16), (1.4, 1.08), (2.3, 1.06))]
    b = tube(pts, [0.02, 0.02], mat, W_T, seg=6, n=26, flat=0.35, up=(0, 1, 0))
    return [b, ellipsoid(bust(0.02, 1.3, off + 0.012), (0.028, 0.012, 0.028), buckle, 'chest', seg=8, rings=5)]


def scarf(mat):
    """Khăn quàng hai vòng vặn quanh cổ, một đuôi dài bay theo áo choàng, một đuôi ngắn trước ngực."""
    ring_w = seg_weights(arm, SEGS, ['neck', 'chest'], 4)
    out = []
    for r, z, k, ph in ((0.092, 1.525, 0.04, 0.0), (0.118, 1.488, 0.043, 2.0)):
        pts = [C((math.sin(a) * r * 1.16, math.cos(a) * r - 0.008, z + 0.016 * math.sin(a * 2 + ph) - 0.03 * max(0, math.cos(a)))) for a in [i / 16 * TAU for i in range(17)]]
        out.append(tube(pts, [k, k * 1.12, k * 0.94, k * 1.1, k], mat, lambda u, v, p: ring_w(p), seg=8, n=18, flat=0.85, section=lambda th, ph=ph: 1 + 0.13 * math.sin(th * 4 + ph)))

    def tail(root, tip, w0, w1, wave, weights, nv):
        def fn(u, v):
            x, p = u * 2 - 1, V(root).lerp(V(tip), v)
            z = p.z + (0.03 * abs(math.sin(u * 14)) if v == 1 else 0)
            return C((p.x + x * (w0 + (w1 - w0) * v), p.y + wave * math.sin(x * 4.5 + v * 5) * (0.4 + v), z))
        return outward(grid(5, nv, fn, mat, weights))
    out.append(tail((0.13, -0.135, 1.48), (0.21, -0.275, 0.66), 0.035, 0.085, 0.014, lambda u, v, p: back_w(p), 11))
    out.append(tail((0.03, -0.15, 1.47), (-0.02, -0.29, 0.86), 0.03, 0.07, 0.014, lambda u, v, p: back_w(p), 9))
    out.append(tail((-0.07, 0.125, 1.47), (-0.095, 0.165, 1.2), 0.03, 0.052, 0.008, lambda u, v, p: W_TORSO(p), 5))
    return out


# ---------- giáp Thường: áo da thợ săn ----------
def armor_common():
    out = [outward(grid(20, 8, lambda u, v: bust(u * TAU, 1.0 + 0.555 * v, 0.004), IVORY, W_T, closed=True))] + sleeves(IVORY)
    # Áo da bó, mép trên cong ngang ngực, có đường nẹp dọc.
    top = lambda a: 1.455 - 0.035 * max(0, math.cos(a)) ** 2 - 0.02 * max(0, -math.cos(a))
    out.append(outward(grid(28, 9, lambda u, v: bust(u * TAU, 1.02 + (top(u * TAU) - 1.02) * v, 0.013), RUSSET, W_T, closed=True)))
    out.append(tube([bust(i / 28 * TAU, top(i / 28 * TAU), 0.014) for i in range(29)], [0.0085, 0.0085], BRONZE, W_T, seg=5, n=36))
    # Giáp ngực đồng: một tấm cong, sống giữa, ba gờ chạm.
    plate = lambda off: lambda u, v: bust((u - 0.5) * 2.3, (1.415 - 0.03 * math.cos((u - 0.5) * 6.28)) - v * (0.115 + 0.075 * (1 - abs(u * 2 - 1)) ** 1.2), 0.02 + off + 0.006 * gauss(u - 0.5, 0.05))
    out.append(outward(grid(20, 6, plate(0), PLATE, W_T)))
    out.append(tube([plate(0.001)(u / 20, 1) for u in range(21)], [0.008, 0.008], HIDE, W_T, seg=5, n=26))
    for k in (0.32, 0.62):
        out.append(tube([plate(0.002)(0.08 + u / 14 * 0.84, k) for u in range(15)], [0.002, 0.006, 0.002], BRONZE, W_T, seg=4, n=18))
    for a, z in ((0.0, 1.2), (0.0, 1.15), (0.0, 1.1)):  # dây buộc trước bụng
        out.append(tube([bust(a - 0.2, z + 0.012, 0.016), bust(a, z, 0.022), bust(a + 0.2, z + 0.012, 0.016)], [0.0055, 0.0055], HIDE, W_T, seg=4, n=4))
        out.append(tube([bust(a + 0.2, z - 0.012, 0.016), bust(a, z, 0.022), bust(a - 0.2, z - 0.012, 0.016)], [0.0055, 0.0055], HIDE, W_T, seg=4, n=4))
    out += baldric(HIDE, BRONZE)
    out += belt(HIDE, BRONZE, -0.02) + [pouch(0.15, 0.05, 0.985, 0.85), pouch(-0.165, -0.02, 0.99, 0.7)]
    out.append(skirt(IVORY, lambda u: 0.6 + 0.02 * math.sin(u * 50), 0.006))
    out += tassets(RUSSET, BRONZE, 11, lambda d: 0.7 - 0.02 * math.cos(math.radians(d) * 2), 0.032, 14.5, start=16, stud=BRONZE, sewn=True)
    out += short_cape(SAGE, lambda x: 0.66 - 0.05 * (1 - x * x), trim=IVORY)
    out += scarf(SAFFRON)
    out += both([stitches(lambda t, off: bust(0.42 + 0.1 * t, 1.06 + 0.13 * t, 0.013 + off), 7, W_TORSO), stitches(lambda t, off: bust(2.2, 1.06 + 0.34 * t, 0.013 + off), 12, W_TORSO)])
    out += lames(3, PLATE, BRONZE, 0.86)
    out += [p.mirrored() for p in lames(2, RUSSET, BRONZE, 0.78)]
    out += both(bracer(TAN, PLATE))
    out += both(greave(PLATE, TAN, [ball((0.117, 0.092, 0.505), (0.043, 0.027, 0.048), PLATE, 'shin_R', seg=10, rings=6)]))
    out += quiver(TAN, BRONZE, YEW, [FEATHER, MOSS])
    # Vòng trán thép có mũi nhọn giữa.
    ring = lambda deg, r=0.0: (math.sin(math.radians(deg)) * (0.091 + r), HC[1] - 0.012 + math.cos(math.radians(deg)) * (0.115 + r), 1.806 - 0.002 * math.cos(math.radians(deg)))
    out.append(tube([C(ring(i * 24, 0.003)) for i in range(16)], [0.0085, 0.0085], PLATE, 'head', seg=5, n=26, flat=0.8))
    out += [plume((-0.086, 0.0, 1.8), tip, w, m, 'head', (-0.02, 0.0, 0.02), 0.5) for tip, w, m in (((-0.17, -0.13, 2.09), 0.034, FEATHER), ((-0.2, -0.15, 1.97), 0.031, SAFFRON), ((-0.19, -0.17, 1.86), 0.028, FEATHER))]
    out += [plume((0, 0.139, 1.79), (0, 0.134, 1.862), 0.017, PLATE, 'head'), ellipsoid(C((0, 0.145, 1.81)), (0.009, 0.007, 0.012), GEM, 'head', seg=6, rings=4)]
    return out


# ---------- giáp 1: áo lót da, ống tên và ống tay xương; ngực, vai, tà đều là mảnh của từng bộ ----------
def fringe(at, count, r, w, mat=None, seed=0.0):
    """Viền lông thú: chùm nhọn quanh đường khép kín at(a) -> (gốc, mút)."""
    out = []
    for i in range(count):
        a = (i + 0.4 * math.sin(i * 5.1 + seed)) / count * TAU
        p, q = at(a, 0.8 + 0.35 * math.sin(i * 3.7 + seed))
        out.append(tube([p, p.lerp(q, 0.5) + V((0, 0, 0.012)), q], [r, r * 0.8, 0.002], mat or FUR, w, seg=4, n=2, flat=0.7))
    return out


def armor_wild():
    out = [outward(grid(20, 8, lambda u, v: bust(u * TAU, 1.0 + 0.555 * v, 0.004), DRAB, W_T, closed=True))] + sleeves(DRAB)
    top = lambda a: 1.44 - 0.03 * max(0, math.cos(a)) ** 2
    out.append(outward(grid(26, 8, lambda u, v: bust(u * TAU, 1.02 + (top(u * TAU) - 1.02) * v, 0.014), HIDE, W_T, closed=True)))
    return out


def rigging():
    """Đai chéo, thắt lưng và túi của hai bộ không mặc áo khoác ngoài; bộ có áo ngoài mà để đai này thì đai chọc qua vải."""
    return baldric(TAN, HORN, 0.03) + belt(TAN, HORN, -0.018) + [pouch(0.16, 0.03, 0.985, 0.9), pouch(-0.15, 0.06, 0.985, 0.75), pouch(0.1, -0.15, 0.985, 0.85), pouch(-0.05, -0.16, 0.985, 0.7)]


def nape(mat, off=0.012):
    """Khăn quấn kín cổ và gáy, nhăn ba nếp."""
    w = seg_weights(arm, SEGS, ['chest', 'neck', 'head'], 5)
    return outward(grid(18, 5, lambda u, v: bust(u * TAU, 1.475 + 0.115 * v, off + 0.013 * math.sin(v * 9.5 + 2 * math.sin(u * TAU)) + 0.01 * (1 - v)) + C((0, 0.03 * v ** 2, 0)), mat, lambda u, v, p: w(p), closed=True))


def ruff():
    out = rigging() + limbs_wild() + [nape(WRAP)]
    out += both([tube([bust(k, z, off) for k, z, off in ((2.95, 1.42, 0.022), (2.5, 1.4, 0.038), (2.25, 1.3, 0.036), (2.7, 1.22, 0.028), (2.98, 1.3, 0.022))], [0.01, 0.017, 0.015, 0.013, 0.01], HORN, W_T, seg=5, n=10)])  # hai xương bả vai
    ring_w = seg_weights(arm, SEGS, ['neck', 'chest', 'clav_R', 'clav_L'], 4)
    for rx, ry, z, dz, n, sd in ((0.125, 0.115, 1.515, 0.1, 20, 0), (0.175, 0.135, 1.475, 0.115, 24, 2)):
        out += fringe(lambda a, l, rx=rx, ry=ry, z=z, dz=dz: (C((math.sin(a) * rx, math.cos(a) * ry - 0.012, z)), C((math.sin(a) * (rx + 0.05 * l), math.cos(a) * (ry + 0.045 * l) - 0.012, z - dz * l))), n, 0.029, ring_w, seed=sd)
    return out


def limbs_wild():
    out = both(bracer(WRAP, TAN) + [tube([V(p) for p in ((SEGS['fore_R'][0].lerp(SEGS['fore_R'][1], t) + C((0.04 + x, 0.03 * y, 0.05))) for t in (0.15, 0.5, 0.88))], [0.006, 0.015, 0.005], HORN, 'fore_R', seg=5, n=5) for x, y in ((0, 0), (0.0, 1))])
    leg = greave(HIDE, HORN, [ball((0.117, 0.09, 0.505), (0.04, 0.028, 0.05), HORN, 'shin_R', seg=9, rings=6)])
    leg += fringe(lambda a, l: (C((0.117 + math.sin(a) * 0.07, 0.012 + math.cos(a) * 0.072, 0.475)), C((0.117 + math.sin(a) * 0.094, 0.008 + math.cos(a) * 0.096, 0.475 - 0.085 * l))), 11, 0.023, 'shin_R', seed=1)
    return out + both(leg)


def cowl_hood(mat, inner, rim, tail=0.15, droop=0.13, lift=0.0):
    """Mũ trùm là vòm cong cả hai trục: miệng mũ tròn hơi chếch quanh mặt, chóp mềm rủ sau gáy, gáy thu về cổ. Trả về (mảnh, hàm mặt mũ)."""
    def at(u, v, off=0.0):
        a, t = u * TAU, 1.06 + (math.pi - 1.06) * v
        s_, c_ = math.sin(a), math.cos(a)
        d = V((math.sin(t) * s_, math.cos(t), math.sin(t) * c_))  # phải, trước, lên
        k = 1 + off / 0.15 + 0.022 * math.sin(a * 5 + v * 4) * math.sin(v * math.pi)
        tip = math.exp(-((d - V((0, -0.94, 0.34))).length / 0.52) ** 2)
        x, f, z = d.x * 0.134 * k * (1 - 0.16 * max(0, -c_) * v), 0.008 + d.y * 0.16 * k, 1.748 + d.z * 0.168 * k
        f += (0.045 * c_ - 0.045 * s_ * s_) * (1 - v) ** 2 - tail * tip  # hai bên miệng mũ lõm về sau, nhìn ngang thấy nửa mặt
        z += (0.022 + lift) * max(0, c_) ** 5 * (1 - v) + tip * (0.03 - droop * tip)
        return C((x, f, z))
    low = lambda u, v, p: {'head': 1.0} if p.z > 1.64 else {'head': 0.6, 'neck': 0.4}
    out = [outward(grid(24, 11, lambda u, v: at(u, v), mat, low, closed=True)), outward(grid(24, 3, lambda u, v: at(u, v * 0.4, -0.012), inner, low, closed=True), flip=True)]
    # Khăn cổ: từ trong gáy mũ thắt lại rồi tỏa xuống vai.
    R = ((0.1, 0.1, 1.67), (0.082, 0.085, 1.605), (0.1, 0.098, 1.56), (0.15, 0.122, 1.515), (0.2, 0.142, 1.45))
    drape = lambda u, v: C((math.sin(u * TAU) * (R[round(v * 4)][0] + 0.006 * v * math.sin(u * TAU * 7)), math.cos(u * TAU) * R[round(v * 4)][1] - 0.008, R[round(v * 4)][2] - 0.03 * v * abs(math.cos(u * TAU))))
    around = seg_weights(arm, SEGS, ['neck', 'chest', 'clav_R', 'clav_L'], 4)
    out.append(outward(grid(22, 4, drape, mat, lambda u, v, p: around(p), closed=True)))
    return out + [tube([at(i / 24, 0.0, -0.004) for i in range(25)], [0.0125, 0.0125], rim, 'head', seg=6, n=30)], at


def spur():
    """Vai trái đỡ bằng xương bả và gai, vai phải để trống cho tay cầm cung."""
    pad = lames(2, HORN, TAN, 0.84) + [spike((0.2, -0.02 + y, 1.5), (0.29 + x, -0.05 + y * 2.2, 1.63 - abs(y)), 0.017, HORN, 'clav_R', (0.02, 0, -0.01), seg=5, n=4) for x, y in ((0, 0), (0.02, 0.055), (0.0, -0.055))]
    return [p.mirrored() for p in pad]


def stag():
    out = spur()
    hood, at = cowl_hood(DRAB, SHADOW, FUR, 0.17, 0.17, 0.012)
    out += hood + [tube([at(0.0, 0.04 + 0.88 * i / 8, 0.004) for i in range(9)], [0.008, 0.008], MOSS, 'head', seg=4, n=12)]
    out += [stitches(lambda t, off, e=e: at(e, 0.08 + 0.8 * t, 0.003 + off), 11, 'head', LINEN, size=0.0045) for e in (0.028, -0.028)]
    out += [plume(tuple(at(0.09 * k, v, 0.004) * V((-1, -1, 1))), tuple((at(0.15 * k, v + 0.26, 0.02) + V((0, 0, -0.03))) * V((-1, -1, 1))), 0.04, m, 'head', (0, -0.03, 0.02), 0.25) for k, v, m in ((1, 0.42, SAGE), (-1, 0.42, MOSS), (1, 0.62, MOSS), (-1, 0.62, SAGE))]
    horn = lambda pts, rad, n=7: curve(pts, rad, HORN, 'head', seg=6, n=n)
    out += both([horn([(0.098, 0.03, 1.87), (0.17, 0.015, 1.955), (0.225, -0.05, 2.06), (0.2, -0.06, 2.2), (0.14, -0.02, 2.29)], [0.023, 0.019, 0.016, 0.011, 0.002], 10),
                 horn([(0.16, 0.017, 1.945), (0.185, 0.09, 1.985), (0.175, 0.13, 2.06)], [0.014, 0.01, 0.002], 5), horn([(0.222, -0.045, 2.05), (0.285, -0.02, 2.11), (0.3, 0.0, 2.2)], [0.013, 0.01, 0.002], 5),
                 horn([(0.205, -0.06, 2.17), (0.255, -0.09, 2.23), (0.262, -0.1, 2.31)], [0.01, 0.008, 0.002], 4), ball((0.1, 0.03, 1.868), (0.03, 0.03, 0.022), TAN, 'head', seg=8, rings=4)])
    return out


# ---------- giáp 2: nữ tướng, mũ mào, giáp vảy, một vai lớn, nửa áo choàng ----------
def armor_war():
    out = [outward(grid(20, 8, lambda u, v: bust(u * TAU, 1.0 + 0.555 * v, 0.004), WINE, W_T, closed=True))] + sleeves(WINE)
    out.append(outward(grid(20, 2, lambda u, v: bust(u * TAU, 1.5 + v * 0.055, 0.02 + 0.012 * v), DUSK, W_T, closed=True)))  # cổ thép
    out += baldric(HIDE, PLATE, 0.034) + belt(HIDE, PLATE, -0.012) + [ellipsoid(C((0, 0.152, 1.05)), (0.036, 0.014, 0.036), PLATE, 'hips', seg=9, rings=5)]
    out.append(skirt(WINE, lambda u: 0.57 + 0.05 * abs(math.sin(u * 28)), 0.006, folds=13, depth=0.026))
    out += tassets(DUSK, PLATE, 9, lambda d: 0.74, 0.036, 17.5, start=20, stud=PLATE, tip=0.045)
    out += tassets(HIDE, PLATE, 9, lambda d: 0.65, 0.022, 12, start=0)
    return out


def limbs_war():
    out = []
    out += both(bracer(DUSK, PLATE, 0.003)) + [p.mirrored() for p in wing((0.47, -0.045, 1.215), [(-0.1, -0.5, 0.85), (0.1, -0.6, 0.62)], 0.13, 0.024, PLATE, 'fore_R')]
    out += both(greave(DUSK, PLATE, [ball((0.117, 0.092, 0.51), (0.046, 0.03, 0.055), DUSK, 'shin_R', seg=9, rings=6), spike((0.117, 0.115, 0.52), (0.117, 0.18, 0.6), 0.019, PLATE, 'shin_R', seg=5, n=3)]))
    return out


def edge(at, n, r, mat):
    """Gờ nổi chạy theo đường at(0..1) trên giáp ngực."""
    return tube([at(i / n) for i in range(n + 1)], [r, r], mat, W_T, seg=5, n=n)


def moon_mail():
    """Huyết Nguyệt: áo vảy, vầng trăng khuyết lớn ôm ngực, hai vai phiến."""
    out = lames(2, DUSK, PLATE, 0.82)
    for i in range(7):  # hàng vảy chồng nhau từ dưới lên
        z0 = 1.07 + i * 0.05
        out.append(outward(grid(40, 1, lambda u, v, z0=z0: bust(u * TAU, z0 + 0.052 - v * (0.05 + 0.022 * abs(math.sin(u * 20 * math.pi))), 0.014 + 0.013 * v), DUSK if i % 2 else PLATE, W_T, closed=True)))
    span = lambda x: 1.465 - 0.2 * (1 - x * x) ** 0.5  # bụng trăng võng xuống ức, hai sừng vểnh lên vai
    horn = lambda u, v: bust((u * 2 - 1) * 1.2, span(u * 2 - 1) + v * 0.092 * (1 - (u * 2 - 1) ** 2) ** 0.8, 0.036 + 0.012 * math.sin(v * math.pi))
    return out + [outward(grid(18, 3, horn, PLATE, W_T)), edge(lambda t: horn(t, 0), 16, 0.008, DUSK), edge(lambda t: horn(0.12 + 0.76 * t, 0.55) + C((0, 0.006, 0)), 14, 0.0065, LEAF)]


def legion_bands():
    """Quân Đoàn Câm: giáp đai thép ngang chồng nhau, nẹp giữa có đinh tán, hai quai vai."""
    out = []
    for i in range(6):
        z0 = 1.05 + i * 0.066
        out.append(outward(grid(22, 2, lambda u, v, z0=z0: bust(u * TAU, z0 + 0.074 * (1 - v), 0.018 + 0.02 * v - 0.012 * v * v), PLATE if i % 2 else DUSK, W_T, closed=True)))
    strap = lambda u, v, x: bust(x + (u - 0.5) * 0.2, 1.05 + 0.41 * v, 0.043)
    out += [outward(grid(1, 6, lambda u, v: strap(u, v, 0.0), DUSK, W_T))] + [outward(grid(1, 4, lambda u, v, k=k: strap(u, 0.55 + 0.45 * v, k * 0.72), HIDE, W_T)) for k in (1, -1)]
    return out + [ellipsoid(bust(0, 1.085 + i * 0.066, 0.045), (0.013, 0.009, 0.013), PLATE, 'chest' if i > 2 else 'spine', seg=6, rings=3) for i in range(6)]


def furnace():
    """Vua Lò Nung: yếm da thợ rèn, cửa lò thép giữa ngực với bốn khe than đỏ sau song sắt."""
    out = [outward(grid(22, 6, lambda u, v: bust(u * TAU, 1.02 + 0.44 * v, 0.018), HIDE, W_T, closed=True))]
    door = lambda x, y, off=0.0: bust(x * 0.74, 1.325 + y * 0.115, 0.042 + off)
    out.append(outward(grid(8, 4, lambda u, v: door(u * 2 - 1, v * 2 - 1), DUSK, W_T)))
    ring_ = [(math.copysign(abs(math.cos(a)) ** 0.45, math.cos(a)), math.copysign(abs(math.sin(a)) ** 0.45, math.sin(a))) for a in (i / 20 * TAU for i in range(21))]
    out.append(tube([door(x, y) for x, y in ring_], [0.0135, 0.0135], PLATE, W_T, seg=5, n=24))
    for y in (-0.6, -0.2, 0.2, 0.6):
        out.append(tube([door(x, y, 0.004) for x in (-0.72, 0, 0.72)], [0.0135, 0.0135], LEAF, W_T, seg=4, n=5, flat=0.8))
    out += [tube([door(x, y, 0.014) for y in (-0.9, 0, 0.9)], [0.008, 0.008], DUSK, W_T, seg=4, n=3) for x in (-0.36, 0, 0.36)]
    return out + [ellipsoid(door(x, y, 0.008), (0.013, 0.01, 0.013), PLATE, 'chest', seg=6, rings=3) for x in (-0.93, 0.93) for y in (-0.93, 0.93)]


def idol():
    """Da Của Thần: lồng xương sườn thần chết kẹp ngoài da áo, giữa ức mở một con mắt lớn."""
    out = [outward(grid(20, 5, lambda u, v: bust(u * TAU, 1.02 + 0.44 * v, 0.012 + 0.004 * math.sin(u * 50)), WINE, W_T, closed=True))]
    for i in range(4):
        z = 1.42 - i * 0.082
        for k in (1, -1):
            out.append(tube([bust(k * a, z + dz, off) for a, dz, off in ((2.5, 0.03, 0.02), (1.5, 0.035, 0.042), (0.8, -0.01, 0.05), (0.26, -0.045, 0.03))], [0.008, 0.017, 0.016, 0.003], HORN, W_T, seg=5, n=8))
    c = bust(0, 1.325, 0.03)
    out += [ellipsoid(c, (0.062, 0.022, 0.042), HORN, 'chest', seg=12, rings=6), ellipsoid(c + C((0, 0.012, 0)), (0.046, 0.02, 0.028), LEAF, 'chest', seg=10, rings=6), ellipsoid(c + C((0, 0.03, 0)), (0.008, 0.006, 0.024), INK, 'chest', seg=6, rings=4)]
    return out


def casque():
    """Mũ trụ hở mặt: vòm, vành trán, hai má thép. Mào, sừng, mặt nạ là mảnh của từng bộ."""
    out = []

    def dome(u, v):
        a = (u - 0.5) * TAU
        t = v * (2.0 - 0.98 * clamp((abs(a) - 1.75) / 0.55))
        return C((math.sin(a) * math.sin(t) * 0.119, HC[1] - 0.014 - math.cos(a) * math.sin(t) * 0.144, HC[2] + 0.006 + math.cos(t) * 0.15))
    out.append(outward(grid(22, 6, dome, DUSK, 'head', closed=True)))
    out.append(tube([dome(u / 22, 1) for u in range(23)], [0.0095, 0.0095], PLATE, 'head', seg=5, n=26))
    out.append(plume((0, 0.142, 1.84), (0, 0.146, 1.745), 0.014, PLATE, 'head'))
    out.append(tube([dome(0.5 if i > 3 else 0.0, (i - 3.5) / 5.2 if i > 3 else (3.5 - i) / 4) for i in range(9)], [0.007, 0.0125, 0.011, 0.007], PLATE, 'head', seg=5, n=18))
    out += [tube([dome(0.5 + e, v) for v in (0.25, 0.55, 0.98)], [0.004, 0.008, 0.005], PLATE, 'head', seg=4, n=6) for e in (0.13, -0.13)]
    for i in range(3):  # ba phiến che gáy chồng nhau
        guard = lambda u, v, i=i: C((math.sin((u - 0.5) * 2.7) * (0.104 + 0.012 * i + 0.014 * v), -0.012 - math.cos((u - 0.5) * 2.7) * (0.118 + 0.016 * i + 0.016 * v), 1.70 - 0.042 * i - 0.056 * v))
        out += [outward(grid(10, 1, guard, DUSK, 'head' if i < 2 else 'neck')), tube([guard(u / 8, 1) for u in range(9)], [0.006, 0.006], PLATE, 'head' if i < 2 else 'neck', seg=4, n=9)]
    out += both([plume((0.11, 0.05, 1.81), (0.082, 0.098, 1.635), 0.036, DUSK, 'head', (0.012, 0.012, 0)), ellipsoid(C((0.122, 0.03, 1.8)), (0.012, 0.022, 0.022), PLATE, 'head', seg=8, rings=5)])
    return out


# ---------- giáp Huyền Thoại: Nữ Thần Săn ----------
def armor_legend():
    out = [outward(grid(20, 8, lambda u, v: bust(u * TAU, 1.0 + 0.555 * v, 0.004), EMERALD, W_T, closed=True))] + sleeves(EMERALD)
    top = lambda a: 1.462 - 0.03 * max(0, math.cos(a)) ** 2
    out.append(outward(grid(26, 8, lambda u, v: bust(u * TAU, 1.1 + (top(u * TAU) - 1.1) * v, 0.016), AURUM, W_T, closed=True)))
    out.append(tube([bust(i / 32 * TAU, top(i / 32 * TAU), 0.018) for i in range(33)], [0.01, 0.01], BRONZE, W_T, seg=5, n=40))
    # Đôi cánh chạm nổi trên giáp ngực, viên ngọc lá ở giữa.
    for k in (1, -1):
        for i in range(4):
            pts = [bust(k * a, z, 0.021) for a, z in ((0.1, 1.315 - i * 0.02), (0.5, 1.36 - i * 0.032), (1.0 - i * 0.1, 1.415 - i * 0.045))]
            out.append(tube(pts, [0.012, 0.013, 0.001], BRONZE if i % 2 else AURUM, W_T, seg=5, n=8, flat=0.6))
    out.append(ellipsoid(bust(0, 1.315, 0.03), (0.026, 0.016, 0.036), GEM, 'chest', seg=8, rings=6))
    out += [plume(tuple(-c for c in bust(0, 1.29, 0.02)[:2]) + (1.27,), tuple(-c for c in bust(0, 1.15, 0.03)[:2]) + (1.13,), 0.03, AURUM, 'spine')]
    out += baldric(HIDE, GEM, 0.027)
    out += belt(AURUM, AURUM, 0.0) + [ellipsoid(C((0, 0.162, 1.05)), (0.026, 0.014, 0.026), GEM, 'hips', seg=8, rings=5)]
    out.append(skirt(EMERALD, lambda u: 0.56 + 0.05 * abs(math.sin(u * TAU * 2)), 0.006))
    out += tassets(HIDE, AURUM, 10, lambda d: 0.64, 0.03, 15, start=18)
    out += tassets(AURUM, BRONZE, 8, lambda d: 0.79, 0.05, 14, start=22.5, tip=0.06)
    # Vạt giữa dài mang ấn lá phát sáng.
    flap = lambda off: lambda u, v: layer((u * 2 - 1) * 15, 1.02 - v * (0.56 - 0.08 * (1 - abs(u * 2 - 1))), 0.062 + off)
    fw = lambda u, v, p: skirt_weights((u * 2 - 1) * 15, p.z)
    out.append(outward(grid(4, 8, flap(0), EMERALD, fw)))
    out.append(outward(grid(4, 1, lambda u, v: flap(0.006)(u, 0.93 + 0.075 * v), AURUM, fw)))
    out += [outward(grid(1, 8, lambda u, v, e=e: flap(0.006)(abs(e - u * 0.12), v), AURUM, fw)) for e in (0, 1)]
    for i in range(3):
        z, p = 0.88 - i * 0.125, layer(0, 0.88 - i * 0.125, 0.074)
        out.append(Part([p + C((dx, 0, dz)) for dx, dz in ((0, 0.04), (0.016, 0), (0, -0.04), (-0.016, 0))], [(0, 1, 2, 3)], LEAF, skirt_weights(0, z)))
    out += short_cape(EMERALD, lambda x: 0.5 + 0.17 * gauss(x, 0.2) - 0.06 * (1 - x * x), trim=AURUM, spread=0.09)
    out.append(mantle(EMERALD, 1.43))
    pad = lames(3, AURUM, BRONZE, 0.96)
    pad += wing((0.2, -0.035, 1.5), [(0.42, -0.42, 0.95), (0.62, -0.46, 0.72), (0.78, -0.48, 0.46), (0.86, -0.46, 0.2)], 0.3, 0.034, AURUM, 'clav_R', (0.02, 0, 0.035))
    pad.append(ellipsoid(C((0.21, 0.066, 1.485)), (0.018, 0.014, 0.022), GEM, 'clav_R', seg=7, rings=5))
    out += both(pad)
    arm_ = bracer(AURUM, BRONZE, 0.003)
    arm_ += wing((0.47, -0.045, 1.215), [(-0.1, -0.5, 0.85), (0.1, -0.6, 0.62)], 0.15, 0.02, AURUM, 'fore_R')
    out += both(arm_)
    knee = [ball((0.117, 0.092, 0.51), (0.047, 0.03, 0.056), AURUM, 'shin_R', seg=10, rings=6), ellipsoid(C((0.117, 0.122, 0.51)), (0.012, 0.008, 0.017), GEM, 'shin_R', seg=6, rings=4)]
    knee += wing((0.19, 0.0, 0.46), [(0.3, -0.5, 0.9), (0.42, -0.62, 0.62), (0.45, -0.7, 0.3)], 0.14, 0.022, AURUM, 'shin_R')
    out += both(greave(AURUM, BRONZE, knee))
    # Hai ống mảnh bắt chéo sau lưng; tóc vấn cao trong lồng vàng, thả ba lông dài.
    for k in (1, -1):
        out += quiver(EMERALD, AURUM, AURUM, [FEATHER], LEAF, at=((0.12 * k, -0.27 - 0.03 * k, 1.04), (-0.17 * k, -0.24 - 0.03 * k, 1.5)), r=(0.03, 0.038, 0.05), bands=(0.03, 0.5, 0.97), spots=LOOSE[:5], splay=1.7)
    out += [ball((0.0, -0.135, 1.72), (0.066, 0.056, 0.066), HAIR, 'head', seg=10, rings=7)]
    out += [tube([C((math.sin(b) * math.cos(a) * 0.07, -0.137 + math.sin(b) * math.sin(a) * 0.06, 1.72 + math.cos(b) * 0.07)) for b in [i / 12 * TAU for i in range(13)]], [0.0065, 0.0065], AURUM, 'head', seg=4, n=14) for a in (0.0, 1.05, 2.1)]
    out += [plume((x * 0.3, -0.19, 1.69), (x, -0.3 - 0.02 * abs(x), z), 0.034, m, 'head', (x * 0.4, -0.05, 0.02), 0.4) for x, z, m in ((0.0, 1.27, FEATHER), (0.1, 1.36, AURUM), (-0.1, 1.36, AURUM))]
    # Mũ cánh: vành trán ôm hai bên thái dương, cánh vút ra sau.
    ring = lambda deg, r=0.0, dz=0.0: C((math.sin(math.radians(deg)) * (0.11 + r), HC[1] - 0.01 + math.cos(math.radians(deg)) * (0.131 + r), 1.802 + dz + 0.012 * math.cos(math.radians(deg))))
    brow = lambda u, v: ring((u * 2 - 1) * 112, 0.006 - 0.012 * (v - 0.5) ** 2, -0.02 + v * (0.045 + 0.05 * gauss(u * 2 - 1, 0.22)))
    out.append(outward(grid(20, 3, brow, AURUM, 'head')))
    out += [tube([brow(u / 20, e) for u in range(21)], [0.0055, 0.0055], BRONZE, 'head', seg=5, n=26) for e in (0, 1)]
    out.append(ellipsoid(ring(0, 0.009, 0.012), (0.013, 0.009, 0.019), GEM, 'head', seg=7, rings=5))
    helm = wing((0.114, 0.03, 1.81), [(0.3, -0.62, 0.86), (0.34, -0.8, 0.62), (0.36, -0.92, 0.36), (0.34, -0.95, 0.1)], 0.27, 0.029, AURUM, 'head', (0.03, 0, 0.02))
    helm += [plume((0.108, 0.055, 1.79), (0.09, 0.088, 1.66), 0.021, AURUM, 'head', (0.008, 0.01, 0))]  # che má
    helm.append(ellipsoid(C((0.122, 0.032, 1.805)), (0.011, 0.02, 0.02), BRONZE, 'head', seg=8, rings=5))
    return out + both(helm)


# ---------- mảnh rời: mỗi bộ trang phục một bóng đen ----------
def crescent(c, r, width, thick, mat, w, frame, span=125, n=16):
    """Lưỡi trăng khuyết quanh tâm c, bụng quay về -v; `frame(u, v, t)` đổi tọa độ phẳng của trăng ra (phải, trước, lên)."""
    def fn(u, v):
        t = (v * 2 - 1) * span
        q = math.radians(t - 90)
        wd = width * math.cos(math.radians(t / span * 90)) ** 0.75 if 0 < v < 1 else 0.001
        rr, side = ((r, 0), (r - wd * 0.4, 1), (r - wd, 0), (r - wd * 0.4, -1))[round(u * 4) % 4]
        d = frame(math.cos(q) * rr, math.sin(q) * rr, side * thick * wd / width)
        return C(tuple(a + b for a, b in zip(c, d)))
    return grid(4, n, fn, mat, w, closed=True)


def shards(list_, mat, w):
    """Chùm tinh thể: mỗi thỏi (gốc, mút, cỡ) là khối năm cạnh có vai rồi mới nhọn."""
    out = []
    for a, b, r in list_:
        a, b = C(a), C(b)
        out.append(tube([a, a.lerp(b, 0.35), a.lerp(b, 0.68), b], [r * 0.75, r, r * 0.92, 0.001], mat, w, seg=5, n=3, flat=0.8))
    return out


def cloak():
    """Áo choàng dài rách gấu."""
    bark = rigging() + quiver(WOOD, TAN, WOOD, [SAGE, MOSS, FEATHER], at=((0.17, -0.29, 0.98), (-0.2, -0.25, 1.46)), r=(0.05, 0.056, 0.064), w='chest', bands=(0.12, 0.8), splay=1.8, section=lambda th: 1 + 0.07 * math.sin(th * 5))
    return short_cape(DRAB, lambda x: 0.36 + 0.05 * math.cos(x * 5), spread=0.15, tatter=0.13, nu=22, nv=12) + bark


def skull_helm():
    """Tủy Lạnh: đội sọ linh dương, sừng dài vuốt ngược ra sau, xương sườn ôm vai, gai cột sống dọc lưng."""
    out = [outward(grid(18, 6, lambda u, v: C((math.sin(u * TAU) * math.sin(v * 1.62) * 0.112, 0.006 + math.cos(u * TAU) * math.sin(v * 1.62) * 0.14, 1.775 + math.cos(v * 1.62) * 0.128)), HORN, 'head', closed=True)),
           curve([(0, 0.09, 1.862), (0, 0.19, 1.848), (0, 0.285, 1.79), (0, 0.33, 1.755)], [0.078, 0.062, 0.04, 0.022], HORN, 'head', seg=9, n=6, flat=0.72)]
    horn = [curve([(0.05, 0.02, 1.885), (0.085, -0.05, 2.0), (0.115, -0.19, 2.13), (0.12, -0.36, 2.2), (0.1, -0.5, 2.19)], [0.027, 0.025, 0.021, 0.014, 0.002], HORN, 'head', seg=7, n=12, section=lambda th: 1 + 0.08 * math.sin(th * 3)),
            ellipsoid(C((0.062, 0.118, 1.872)), (0.02, 0.016, 0.017), INK, 'head', seg=8, rings=5), ellipsoid(C((0.066, 0.128, 1.873)), (0.0095, 0.008, 0.0095), LEAF, 'head', seg=6, rings=4),
            curve([(0.03, 0.1, 1.9), (0.075, 0.115, 1.897), (0.098, 0.07, 1.868)], [0.008, 0.013, 0.006], HORN, 'head', seg=5, n=5)]
    horn += [spike((0.055 - i * 0.011, 0.13 + i * 0.05, 1.822 - i * 0.014), (0.06 - i * 0.011, 0.14 + i * 0.05, 1.775 - i * 0.016), 0.0085, BONE, 'head', seg=3, n=1) for i in range(4)]
    horn += [curve([(0.04, -0.15, 1.4 + z), (0.17 + x, -0.19, 1.5 + z), (0.27 + x, -0.1, 1.575 + z * 0.6), (0.3 + x, 0.04, 1.51 + z)], [0.015, 0.018, 0.014, 0.002], HORN, 'clav_R', seg=6, n=8) for x, z in ((-0.02, 0.05), (0.02, -0.01), (0.04, -0.075))]
    out += both(horn)
    return out + [spike((0.0, -0.13 - 0.012 * i, 1.5 - i * 0.085), (0.0, -0.235 - 0.01 * i, 1.53 - i * 0.085), 0.022, HORN, 'chest' if i < 3 else 'spine', seg=5, n=3) for i in range(6)]


def bow_skull():
    """Đốt sống bọc dọc cánh cung, gai chĩa ra trước."""
    out = []
    for k in (1, -1):
        for i, (f, u) in enumerate(((0.075, 0.17), (0.13, 0.26), (0.15, 0.35), (0.125, 0.45), (0.1, 0.54), (0.05, 0.63), (-0.03, 0.71))):
            r = 0.044 - i * 0.003
            out += [ellipsoid(wp((0, f, u * k)), (r * 0.8, r, r * 0.72), HORN, 'weapon', seg=5, rings=3), curve_w([(0, f + 0.02, u * k), (0, f + 0.09, (u + 0.02) * k), (0, f + 0.16 - i * 0.01, (u + 0.075) * k)], [0.016, 0.011, 0.001], HORN)]
    return out


def doctor():
    """Thầy Thuốc Dịch Hạch: mũ rộng vành chóp cao, mặt nạ mỏ quạ kính sáng, áo tơi vai, lọ thuốc đeo hông."""
    up_ = lambda u: max(0, math.cos(u * TAU)) ** 1.5  # vành trước bẻ ngược lên như mũ ba góc, camera nhìn xuống vẫn thấy mặt nạ
    brim = lambda u, v: C((math.sin(u * TAU) * (0.1 + 0.2 * v), 0.012 + math.cos(u * TAU) * (0.115 + 0.19 * v * (1 - 0.72 * up_(u))), 1.862 - 0.045 * v ** 2 * (1 - up_(u)) + 0.13 * up_(u) * v ** 1.4 + 0.018 * math.sin(u * TAU * 2 + 0.6) * v))
    out = [outward(grid(26, 3, brim, PITCH, 'head', closed=True)), tube([brim(i / 26, 1) for i in range(27)], [0.0075, 0.0075], TAN, 'head', seg=5, n=30),
           curve([(0, 0.012, 1.84), (0, 0.006, 1.94), (0.006, -0.012, 2.04), (0.02, -0.05, 2.12)], [0.114, 0.104, 0.088, 0.06], PITCH, 'head', seg=14, n=5),
           tube([C((math.sin(a) * 0.113, 0.01 + math.cos(a) * 0.114, 1.892)) for a in [i / 14 * TAU for i in range(15)]], [0.013, 0.013], SAFFRON, 'head', seg=5, n=18),
           plume((0.105, -0.02, 1.9), (0.19, -0.25, 2.12), 0.034, FEATHER, 'head', (0.03, 0, 0.03), 0.5)]
    out += [curve([(0, 0.085, 1.7), (0, 0.17, 1.705), (0, 0.27, 1.675), (0, 0.37, 1.6)], [0.06, 0.05, 0.03, 0.003], BEAK, 'head', seg=9, n=8, flat=0.9),
            grid(12, 6, lambda u, v: face_at(u * 2 - 1, 0.36 + 0.64 * v) + C((math.sin((u * 2 - 1) * 1.4) * 0.008, 0.011, 0)), BEAK, 'head')]
    out += both([stitches(lambda t, off: C((0.03 - 0.018 * t, 0.17 + 0.16 * t, 1.745 - 0.055 * t + off)), 6, 'head', INK, size=0.004)])
    # Khăn trùm gáy phủ xuống vai, tráp thuốc đeo lưng với hai quai, ba lọ cài nắp.
    veil_ = lambda u, v: C((math.sin((u - 0.5) * 3.5) * (0.108 - 0.012 * v + 0.05 * v ** 3), -0.004 - math.cos((u - 0.5) * 3.5) * (0.125 - 0.02 * v + 0.05 * v ** 3), 1.86 - 0.36 * v + 0.007 * math.sin(u * 30) * v))
    out += [outward(grid(16, 6, veil_, SMOCK, lambda u, v, p: {'head': 1.0} if v < 0.45 else {'head': 0.5, 'neck': 0.5} if v < 0.7 else {'neck': 0.4, 'chest': 0.6})), nape(SMOCK, 0.018)]
    out += [bevel_box(C((0.0, -0.205, 1.24)), (0.21, 0.1, 0.19), TAN, 'chest', b=0.18), bevel_box(C((0.0, -0.21, 1.345)), (0.222, 0.112, 0.04), PITCH, 'chest', b=0.2)]
    out += [bevel_box(C((x, -0.258, 1.24)), (0.026, 0.012, 0.2), PITCH, 'chest', b=0.2) for x in (-0.06, 0.06)] + [bevel_box(C((x, -0.265, 1.29)), (0.036, 0.012, 0.03), BRONZE, 'chest', b=0.2) for x in (-0.06, 0.06)]
    for x, m in ((-0.065, GEM), (0.0, SAFFRON), (0.065, GEM)):
        out += [curve([(x, -0.21, 1.35), (x, -0.21, 1.42), (x, -0.21, 1.45)], [0.025, 0.025, 0.011], m, 'chest', seg=7, n=3), ball((x, -0.21, 1.46), (0.013, 0.013, 0.014), TAN, 'chest', seg=6, rings=4)]
    out += both([tube([bust(a, z, 0.034) for a, z in ((2.75, 1.33), (2.2, 1.44), (1.2, 1.47), (0.75, 1.38), (0.9, 1.22), (1.7, 1.14), (2.6, 1.16))], [0.015, 0.015], PITCH, W_T, seg=5, n=20, flat=0.45)])
    out += both([tube([C((0.036 + math.cos(a) * 0.021, 0.143 - 0.007 * math.cos(a), 1.742 + math.sin(a) * 0.021)) for a in [i / 8 * TAU for i in range(9)]], [0.0065, 0.0065], BRONZE, 'head', seg=5, n=10), ellipsoid(C((0.036, 0.139, 1.742)), (0.018, 0.009, 0.018), LEAF, 'head', seg=8, rings=5)])
    out += [mantle(HIDE, 1.37, 0.01, spread=0.25), tube([bust(a, 1.5, 0.036) for a in [i / 12 * TAU for i in range(13)]], [0.021, 0.021], TAN, 'chest', seg=6, n=16)]
    for deg in (38, 62, 300, 325):
        p = layer(deg, 0.965, 0.07)
        out += [ellipsoid(p, (0.024, 0.024, 0.034), GEM, 'hips', seg=8, rings=6), ellipsoid(p + V((0, 0, 0.038)), (0.012, 0.012, 0.016), TAN, 'hips', seg=6, rings=4)]
    return out


def bow_doctor():
    """Lọ độc kẹp hai cánh, kim tiêm dài ở hai mút."""
    out = []
    for k in (1, -1):
        for f, u in ((0.2, 0.3), (0.17, 0.5)):
            out += [ellipsoid(wp((0, f, u * k)), (0.033, 0.033, 0.055), GEM, 'weapon', seg=8, rings=6), shaft([(0, f - 0.07, (u + 0.045) * k), (0, f, (u + 0.055) * k)], [0.012, 0.015], BRONZE, seg=6, n=2), shaft([(0, f - 0.07, (u - 0.045) * k), (0, f, (u - 0.055) * k)], [0.012, 0.015], BRONZE, seg=6, n=2)]
        out += [shaft([(0, -0.06, 0.82 * k), (0, 0.0, 0.93 * k)], [0.021, 0.024], BRONZE, seg=7, n=2), shaft([(0, 0.0, 0.93 * k), (0, 0.13, 1.14 * k)], [0.009, 0.001], PLATE, seg=5, n=2)]
    return out


def nun():
    """Nữ Tu Băng Giá: khăn trùm trắng buông dài sau lưng, vành hào quang bằng thỏi băng, vai kết băng."""
    out, at = cowl_hood(VEIL, VEIL, RIME, 0.07, 0.12)
    # Sống mũ kết băng, nếp vải ép chạy từ trán ra gáy, chuỗi giọt băng ngang sau đầu.
    out += [tube([at(0.0, 0.05 + 0.9 * i / 9, 0.004) for i in range(10)], [0.013, 0.01, 0.007], RIME, 'head', seg=5, n=14)]
    out += [tube([at(e, 0.06 + 0.84 * i / 8, 0.002) for i in range(9)], [0.008, 0.01, 0.003], VEIL, 'head', seg=5, n=10, flat=0.7) for e in (0.1, -0.1, 0.2, -0.2, 0.31, -0.31)]
    out += [tube([at(-0.42 + i * 0.07, 0.5, 0.005) for i in range(13)], [0.0095, 0.0095], PLATE, 'head', seg=4, n=16)]
    for i in range(7):
        p = at(-0.3 + i * 0.1, 0.52, 0.012)
        out.append(tube([p, p + V((0, 0.012, -0.035)), p + V((0, 0.018, -0.095 + 0.012 * abs(i - 3)))], [0.007, 0.014, 0.001], RIME, 'head', seg=5, n=3))
    out += short_cape(VEIL, lambda x: 0.4 - 0.08 * (1 - x * x), trim=RIME, spread=0.17, tatter=0.03, nu=20, nv=11)
    out.append(mantle(VEIL, 1.36, 0.008, nu=32, spread=0.24))
    # Hoa tuyết lớn thêu giữa lưng áo choàng.
    for i in range(6):
        a, c = i * TAU / 6, C((0, -0.2, 1.17))
        d, q = V((math.sin(a), 0, math.cos(a))), V((math.cos(a), 0, -math.sin(a)))
        lay = lambda p: V((p.x, p.y + (1.17 - p.z) * 0.12, p.z))
        out.append(tube([lay(c), lay(c + d * 0.06), lay(c + d * 0.12)], [0.006, 0.0085, 0.002], RIME, lambda u, v, p: back_w(p), seg=4, n=2))
        out += [tube([lay(c + d * 0.065), lay(c + d * 0.095 + q * 0.032 * k)], [0.0065, 0.002], RIME, lambda u, v, p: back_w(p), seg=4, n=1) for k in (1, -1)]
    out += quiver(RIME, PLATE, PLATE, [VEIL, RIME], at=((-0.17, -0.42, 0.6), (-0.27, -0.2, 1.08)), sag=(0, -0.03, 0), r=(0.012, 0.045, 0.06), w='hips', bands=(0.55, 0.95), spots=LOOSE[:5], seg=6)
    out += [tube([at(-0.3 + i * 0.06, 0.13, 0.004) for i in range(11)], [0.0095, 0.0095], PLATE, 'head', seg=5, n=16)]
    fan = []
    for i in range(11):
        a, l = math.radians(-100 + i * 20), (0.3 if i == 5 else 0.23 if i % 2 else 0.14)
        s_, c_ = math.sin(a), math.cos(a)
        fan.append(((s_ * 0.148, -0.03 - 0.03 * abs(s_), 1.79 + c_ * 0.142), (s_ * (0.165 + l), -0.06 - 0.17 * abs(s_), 1.79 + c_ * (0.155 + l)), 0.024 if i % 2 else 0.018))
    out += shards(fan, RIME, 'head')
    out += [tube([C((math.sin(a) * 0.164, -0.035 - 0.045 * abs(math.sin(a)), 1.79 + math.cos(a) * 0.156)) for a in [-1.95 + i * 0.39 for i in range(11)]], [0.01, 0.01], LEAF, 'head', seg=5, n=16)]
    side = shards([((0.19, -0.02, 1.48), (0.27, -0.05, 1.68), 0.028), ((0.22, 0.03, 1.46), (0.34, 0.05, 1.6), 0.024), ((0.23, -0.06, 1.45), (0.37, -0.12, 1.55), 0.022), ((0.25, 0.0, 1.43), (0.39, 0.0, 1.46), 0.018)], RIME, 'clav_R')
    return out + both(side)


def bow_nun():
    out = []
    for k in (1, -1):
        out += [p for p in shards_w([((0, 0.09, 0.2), (0.02, 0.24, 0.3), 0.024), ((0, 0.14, 0.32), (-0.015, 0.33, 0.47), 0.03), ((0, 0.13, 0.44), (0.02, 0.27, 0.62), 0.024), ((0, 0.07, 0.6), (0, 0.2, 0.8), 0.02), ((0, -0.08, 0.8), (0, 0.04, 1.12), 0.026), ((0, -0.07, 0.8), (0.02, -0.14, 1.0), 0.016)], k)]
    return out


def moon():
    """Huyết Nguyệt: trăng khuyết lớn trên đỉnh mũ, cổ áo cánh dơi, vai trái gai."""
    flat = lambda u, v, t: (u, t + 2.6 * u * u, v)  # hai sừng trăng uốn ra trước nên nhìn ngang vẫn ra trăng
    out = short_cape(WINE, lambda x: 0.46 + 0.16 * (x + 1), trim=PLATE, spread=0.13, side=(-1.12, 0.18), nu=14)
    out += quiver(DUSK, PLATE, WOOD, [WINE, FEATHER], at=((-0.13, -0.5, 0.78), (-0.27, -0.2, 1.1)), sag=(-0.05, -0.03, -0.1), r=(0.004, 0.055, 0.068), w='hips', bands=(0.4, 0.95), seg=9)
    out += moon_mail() + [crescent((0, -0.005, 2.1), 0.215, 0.1, 0.02, PLATE, 'head', flat), crescent((0, -0.005, 2.1), 0.185, 0.034, 0.032, LEAF, 'head', flat, span=112),
           curve([(0, 0.0, 1.86), (0, -0.005, 1.93)], [0.034, 0.024], DUSK, 'head', seg=8, n=2), plume((0, 0.142, 1.86), (0, 0.15, 1.71), 0.017, PLATE, 'head')]
    # Cổ dựng cánh dơi: năm nan nhọn, màng lõm giữa các nan.
    def collar(u, v):
        x = u * 2 - 1
        a, scallop = math.pi + x * 1.75, 0.5 + 0.5 * abs(math.cos(u * math.pi * 4))
        h, r = v * (0.13 + 0.17 * scallop) * (1 - 0.25 * abs(x)), 0.125 + 0.15 * v
        return C((math.sin(a) * r * 1.15, math.cos(a) * r - 0.01, 1.485 + h))
    out.append(outward(grid(24, 3, collar, WINE, 'chest')))
    out += [tube([collar(i / 4, v / 3) + C((0, -0.004, 0)) for v in range(4)], [0.009, 0.003], PLATE, 'chest', seg=5, n=4) for i in range(5)]
    big = lames(4, DUSK, PLATE, 1.22) + [spike((0.215 + i * 0.036, 0.0, 1.55 - i * 0.05), (0.275 + i * 0.08, -0.01, 1.7 - i * 0.075), 0.022, PLATE, 'clav_R' if i == 0 else 'arm_R', seg=5, n=3) for i in range(3)]
    return out + [p.mirrored() for p in big]


def bow_moon():
    """Hai trăng khuyết ôm hai mút cung, một vầng nhỏ trước báng."""
    out = [crescent((0.625, 0.015 + 0.17, 1.045), 0.1, 0.05, 0.014, PLATE, 'weapon', lambda u, v, t: (t, -v, u), n=12)]
    for k in (1, -1):
        turn = lambda u, v, t, k=k: (t, -v * 0.8 + u * 0.6, (u * 0.8 + v * 0.6) * k)
        out += [crescent((0.625, 0.015 + 0.08, 1.045 + 0.72 * k), 0.17, 0.075, 0.016, PLATE, 'weapon', turn, n=14), crescent((0.625, 0.015 + 0.08, 1.045 + 0.72 * k), 0.145, 0.024, 0.024, LEAF, 'weapon', turn, span=110, n=10)]
    return out


def legate():
    """Quân Đoàn Câm: mào ngang, mặt nạ thép không miệng, hai khiên vai vuông, cờ hiệu dựng sau lưng."""
    out = short_cape(WINE, lambda x: 0.6, trim=PLATE, spread=0.05, side=(-1, 1), nu=12)
    rows = [(x, y, 0.17) for y in (-0.024, 0.024) for x in (-0.06, -0.02, 0.02, 0.06)]
    out += quiver(DUSK, PLATE, YEW, [WINE], at=((-0.06, -0.31, 1.04), (-0.06, -0.25, 1.5)), r=(0.085, 0.085, 0.085), bands=(0.05, 0.5, 0.95), spots=rows, splay=0.0, section=lambda th: SQUARE(th) * (1.15 - 0.55 * abs(math.sin(th))), seg=16)
    out += legion_bands() + [grid(14, 7, lambda u, v: face_at(u * 2 - 1, 0.5 + 0.52 * v) + C((math.sin((u * 2 - 1) * 1.4) * 0.01, 0.012 + 0.004 * gauss(u - 0.5, 0.05), 0)), PLATE, 'head'),
           plume((0, 0.142, 1.86), (0, 0.158, 1.7), 0.018, PLATE, 'head')]
    rail = []
    for i in range(15):
        a = math.radians(-98 + i * 14)
        s_, c_, l = math.sin(a), math.cos(a), 0.15 + 0.05 * math.cos(a)
        rail.append(C((s_ * 0.125, -0.012, 1.742 + c_ * 0.158)))
        out.append(curve([(s_ * 0.12, -0.012, 1.74 + c_ * 0.155), (s_ * (0.12 + l * 0.6), -0.016 - 0.05 * abs(s_), 1.74 + c_ * (0.155 + l * 0.6)), (s_ * (0.12 + l * 1.1), -0.022 - 0.012 * (-1) ** i - 0.12 * abs(s_), 1.74 + c_ * (0.155 + l * 1.1))], [0.018, 0.034, 0.012], WINE, 'head', seg=5, n=3))
    out.append(tube(rail, [0.017, 0.017], PLATE, 'head', seg=6, n=18))

    def tower(u, v, off=0.0):
        x, y = u * 2 - 1, v * 2 - 1
        return C((0.232 + 0.045 * (1 - x * x) + off, x * 0.125 - 0.012, 1.475 - y * 0.125 + (0.022 if v == 0 else 0) * (1 - abs(x))))
    edge = [tower(u, 0, 0.003) for u in (0, 0.25, 0.5, 0.75, 1)] + [tower(1, 1, 0.003)] + [tower(u, 1, 0.003) for u in (0.75, 0.5, 0.25, 0)] + [tower(0, 0, 0.003)]
    out += both([outward(grid(6, 4, tower, DUSK, 'clav_R')), tube(edge, [0.0095, 0.0095], PLATE, 'clav_R', seg=5, n=26), ellipsoid(tower(0.5, 0.5, 0.006), (0.014, 0.034, 0.034), PLATE, 'clav_R', seg=8, rings=5)])
    # Cờ: cán sau vai phải, lá cờ rủ có dấu sáng.
    X, Y = 0.15, -0.2
    out += [curve([(X, Y, 1.15), (X, Y - 0.02, 1.7), (X, Y - 0.035, 2.42)], [0.0125, 0.0125], YEW, 'chest', seg=6, n=3), curve([(X, Y - 0.035, 2.4), (X, Y - 0.035, 2.47), (X, Y - 0.035, 2.56)], [0.014, 0.03, 0.001], PLATE, 'chest', seg=4, n=3),
            curve([(X - 0.15, Y - 0.035, 2.34), (X + 0.15, Y - 0.035, 2.34)], [0.01, 0.01], YEW, 'chest', seg=5, n=1)]
    flag = lambda u, v, off=0.0: C((X + (u * 2 - 1) * 0.135, Y - 0.045 - 0.03 * v + 0.014 * math.sin(u * 7 + v * 4) * v - off, 2.33 - v * (0.5 - 0.11 * (1 - abs(u * 2 - 1)))))
    out.append(outward(grid(6, 7, flag, WINE, 'chest')))
    for off in (0.006, -0.006):
        out.append(tube([flag(0.5 + 0.24 * math.sin(a), 0.42 + 0.17 * math.cos(a), off) for a in [i / 10 * TAU for i in range(11)]], [0.0075, 0.0075], LEAF, 'chest', seg=4, n=12))
    return out


def bow_legate():
    """Lưỡi thép dọc lưng cung vút về mút."""
    out = []
    for k in (1, -1):
        for f0, u0, l in ((0.125, 0.3, 0.2), (0.115, 0.44, 0.17), (0.09, 0.57, 0.14)):
            out.append(plume((0.625, 0.015 + f0, 1.045 + u0 * k), (0.625, 0.015 + f0 + l * 0.55, 1.045 + (u0 + l) * k), 0.03, PLATE, 'weapon', (0, 0.012, 0), 0.5))
        out.append(plume((0.625, 0.015 - 0.09, 1.045 + 0.9 * k), (0.625, 0.015 + 0.03, 1.045 + 1.2 * k), 0.034, PLATE, 'weapon', (0, -0.03, 0), 0.5))
    return out


def forge():
    """Vua Lò Nung: vương miện lò có lưỡi lửa, vai đe thép khe nung đỏ, hai ống khói sau lưng."""
    out = furnace()
    for i in range(9):
        a = i / 9 * TAU
        s_, c_, l = math.sin(a), math.cos(a), 0.2 if i % 3 == 0 else 0.13
        out.append(curve([(s_ * 0.112, 0.016 + c_ * 0.135, 1.825), (s_ * 0.142, 0.016 + c_ * 0.165, 1.9), (s_ * 0.13, 0.016 + c_ * 0.152, 1.93 + l)], [0.024, 0.021, 0.002], DUSK, 'head', seg=5, n=4))
        b = a + TAU / 18
        s_, c_ = math.sin(b), math.cos(b)
        out.append(curve([(s_ * 0.085, 0.014 + c_ * 0.105, 1.84), (s_ * 0.108, 0.014 + c_ * 0.128, 1.93), (s_ * 0.07, 0.01 + c_ * 0.085, 2.0), (s_ * 0.08, c_ * 0.09, 2.08)], [0.017, 0.026, 0.017, 0.001], LEAF, 'head', seg=5, n=5))
    out.append(tube([C((math.sin(a) * 0.118, 0.016 + math.cos(a) * 0.142, 1.832)) for a in [i / 16 * TAU for i in range(17)]], [0.017, 0.017], PLATE, 'head', seg=4, n=16))
    # Vai là nửa nồi nung úp: vòm tròn đinh tán, ba khe than cong theo vòm, vành thép, mỏ đe chĩa ngang.
    m = rot('Y', 16)
    on = lambda a, t, k=1.0: C((0.232, -0.01, 1.46)) + m @ C((math.sin(t) * math.sin(a) * 0.132 * k, math.sin(t) * math.cos(a) * 0.14 * k, math.cos(t) * 0.125 * k))
    side = [outward(grid(14, 5, lambda u, v: on(u * TAU, v * 1.62), DUSK, 'clav_R', closed=True)), tube([on(i / 14 * TAU, 1.58) for i in range(15)], [0.0145, 0.0145], PLATE, 'clav_R', seg=4, n=12), tube([on(i / 12 * TAU, 0.42, 1.01) for i in range(13)], [0.009, 0.009], PLATE, 'clav_R', seg=3, n=10)]
    side += [tube([on(a, t, 1.005) for t in (0.62, 0.95, 1.3)], [0.004, 0.0125, 0.004], LEAF, 'clav_R', seg=4, n=4) for a in [i / 7 * TAU for i in range(7)]]
    side += [ellipsoid(on((i + 0.5) / 7 * TAU, 1.36, 1.02), (0.012,) * 3, PLATE, 'clav_R', seg=5, rings=3) for i in range(7)] + [spike((0.345, -0.01, 1.47), (0.475, -0.01, 1.51), 0.042, DUSK, 'clav_R', (0, 0, 0.02), seg=7, n=3)]
    side += [curve([(0.12, -0.19, 1.3), (0.135, -0.225, 1.55), (0.165, -0.265, 1.78)], [0.045, 0.043, 0.047], DUSK, 'chest', seg=9, n=4), curve([(0.158, -0.255, 1.735), (0.168, -0.268, 1.79), (0.172, -0.274, 1.815)], [0.056, 0.058, 0.05], PLATE, 'chest', seg=9, n=2),
             curve([(0.168, -0.268, 1.78), (0.178, -0.29, 1.88), (0.17, -0.31, 1.97)], [0.038, 0.032, 0.001], LEAF, 'chest', seg=6, n=4)]
    return out + both(side)


def bow_forge():
    """Khe nung dọc cánh cung, đầu búa ở hai mút, than hồng trước báng."""
    out = []
    for k in (1, -1):
        out += [shaft([(0, 0.06, 0.2 * k), (0, 0.15, 0.31 * k), (0, 0.135, 0.46 * k), (0, 0.09, 0.64 * k)], [0.012, 0.017, 0.016, 0.01], LEAF, seg=5, n=8),
                bevel_box(wp((0, -0.05, 0.88 * k)), (0.085, 0.18, 0.11), DUSK, 'weapon', b=0.2), shaft([(0, 0.04, 0.88 * k), (0, 0.06, 0.88 * k)], [0.05, 0.05], PLATE, seg=8, n=1),
                shaft([(0, 0.15, 0.26 * k), (0, 0.21, 0.32 * k), (0, 0.2, 0.42 * k)], [0.026, 0.022, 0.002], DUSK, seg=5, n=4)]
    return out


def god():
    """Da Của Thần Đã Chết: sừng cừu cuộn, vành hào quang gãy sau đầu, mắt mọc trên vai và trán."""
    out = short_cape(WINE, lambda x: 0.5 + 0.14 * math.sin(x * 4), spread=0.12, tatter=0.17, nu=18, nv=6)
    out += quiver(HORN, DUSK, HORN, [WINE, HORN], LEAF, at=((0.17, -0.4, 0.86), (-0.16, -0.24, 1.5)), sag=(0.06, -0.09, -0.06), r=(0.002, 0.05, 0.078), bands=(0.45, 0.75, 0.96), splay=1.6, seg=9, section=lambda th: 1 + 0.06 * math.sin(th * 4))
    out += idol() + [outward(grid(18, 5, lambda u, v: C((math.sin(u * TAU) * math.sin(v * 1.35) * 0.11, 0.012 + math.cos(u * TAU) * math.sin(v * 1.35) * 0.136, 1.762 + math.cos(v * 1.35) * 0.128)), DUSK, 'head', closed=True)),
           curve([(0, 0.13, 1.86), (0, 0.162, 1.835), (0, 0.15, 1.79)], [0.014, 0.022, 0.004], HORN, 'head', seg=6, n=4), ellipsoid(C((0, 0.146, 1.822)), (0.024, 0.015, 0.014), LEAF, 'head', seg=8, rings=5)]
    out += [nape(WINE, 0.016)]
    for i in range(6):  # sống lưng thần chết bám từ gáy xuống lưng mũ
        a = 0.35 + i * 0.27
        p = C((0, 0.012 - math.sin(a) * 0.142, 1.762 + math.cos(a) * 0.134))
        out += [ellipsoid(p, (0.024, 0.016, 0.02), HORN, 'head', seg=6, rings=4), tube([p + V((x, 0.012, 0.004)) for x in (-0.055, 0, 0.055)], [0.002, 0.012, 0.002], HORN, 'head', seg=4, n=4)]
    spiral = []
    for i in range(12):
        a, k = i * 0.62 - 0.7, i / 11
        spiral.append((0.1 + 0.15 * k ** 0.8, -0.03 - math.cos(a) * 0.12 * (1 - 0.45 * k) + 0.02, 1.79 + math.sin(a) * 0.125 * (1 - 0.4 * k)))
    out += both([curve(spiral, [0.046, 0.045, 0.039, 0.029, 0.016, 0.002], HORN, 'head', seg=7, n=17, section=lambda th: 1 + 0.06 * math.sin(th * 4))])
    # Vành gãy: mười tia xương so le, vòng sáng hở một quãng.
    halo_ = lambda a, r: C((math.sin(a) * r, -0.13 - 0.55 * (r * math.sin(a)) ** 2, 1.86 + math.cos(a) * r))
    for i in range(11):
        a, l = math.radians(-125 + i * 25), 0.2 if i % 2 else 0.1
        out.append(tube([halo_(a, 0.235), halo_(a, 0.265 + l * 0.4), halo_(a, 0.27 + l)], [0.012, 0.021, 0.001], HORN, 'head', seg=4, n=3))
    out += [tube([halo_(math.radians(d0 + (d1 - d0) * i / 8), 0.24) for i in range(9)], [0.012, 0.012], LEAF, 'head', seg=5, n=12) for d0, d1 in ((-130, 38), (58, 130))]
    eyes = [ellipsoid(C((0.215, -0.012, 1.465)), (0.1, 0.1, 0.082), DUSK, 'clav_R', seg=12, rings=7)]
    for x, y, z, r in ((0.27, 0.055, 1.5, 0.024), (0.215, 0.05, 1.53, 0.018), (0.3, -0.01, 1.485, 0.018), (0.25, -0.03, 1.545, 0.022)):
        eyes += [ellipsoid(C((x, y, z)), (r * 1.35,) * 3, HORN, 'clav_R', seg=6, rings=4), ellipsoid(C((x + 0.008, y + 0.007, z + 0.008)), (r * 1.1,) * 3, LEAF, 'clav_R', seg=6, rings=4)]
    eyes += [curve([(0.22, -0.07, 1.5), (0.29, -0.13, 1.62), (0.27, -0.17, 1.76), (0.33, -0.16, 1.86)], [0.028, 0.022, 0.013, 0.001], DUSK, 'clav_R', seg=6, n=7), curve([(0.27, -0.05, 1.47), (0.38, -0.1, 1.55), (0.4, -0.13, 1.68)], [0.022, 0.016, 0.001], DUSK, 'clav_R', seg=6, n=5)]
    return out + both(eyes)


# ---------- thân dưới riêng của bốn bộ xương thú ----------
def gown(mat, d0, d1, top, hem, grow, folds=9, depth=0.016, nu=30, nv=8, slim=0.0):
    """Tà quanh hông từ góc d0 tới d1 (0 là trước mặt), chừa khe hở; `hem(u)`: cao độ gấu; `slim`: bó bớt về gấu."""
    def fn(u, v):
        deg = d0 + (d1 - d0) * u
        z, a = top - v * (top - hem(u)), math.radians(deg)
        fold = depth * (math.sin(a * folds + 0.7 * math.sin(a * 2)) + 0.4 * math.sin(a * (folds * 2 + 1))) * clamp((1.0 - z) / 0.35)
        return layer(deg, z, grow - slim * v) + C((math.sin(a) * fold, math.cos(a) * fold, 0))
    return outward(grid(nu, nv, fn, mat, lambda u, v, p: skirt_weights(d0 + (d1 - d0) * u, p.z)))


def leaf(deg, z, long, width, grow, mat):
    """Một chiếc lá to úp trên tà: cuống hẹp, bụng phình, mút nhọn vểnh ra."""
    fn = lambda u, v: layer(deg + (u * 2 - 1) * width * (math.sin(math.pi * (0.14 + 0.86 * v)) ** 0.8 if v < 1 else 0), z - v * long, grow + 0.02 * v + 0.03 * v ** 3 - 0.014 * abs(u * 2 - 1))
    return outward(grid(2, 4, fn, mat, lambda u, v, p: skirt_weights(deg, p.z)))


def thicket():
    """Canh Mộ: áo lá dài chấm gót, rách te tua, ba tầng lá chồng nhau, xẻ trước; vai phủ lá, ngực cài một nhánh gạc."""
    out = [gown(DRAB, 16, 344, 1.06, lambda u: 0.2 + 0.13 * abs(math.sin(u * 31 + 2 * math.sin(u * 9))), 0.028, folds=8, nu=32)]
    for row, (z, long, n, w) in enumerate(((0.62, 0.36, 10, 17), (0.84, 0.32, 10, 16), (1.03, 0.29, 9, 16))):
        for i in range(n):
            deg = 24 + (i + 0.5 * (row % 2)) * 312 / (n - 0.5)
            out.append(leaf(deg, z + 0.03 * math.sin(i * 2.7 + row), long * (0.85 + 0.25 * math.sin(i * 4.1 + row * 2)), w, 0.05 + row * 0.006, (MOSS, SAGE, DRAB)[(i * 2 + row) % 3]))
    # Tay quấn vỏ cây, cổ tay và ủng kết lá.
    arm_ = bracer(WOOD, MOSS) + [plume(tuple(SEGS['fore_R'][0].lerp(SEGS['fore_R'][1], t) * V((-1, -1, 1))), (x, y, z), 0.036, m, 'fore_R', (0.02, 0, 0.02), 0.25) for t, x, y, z, m in ((0.3, 0.4, -0.12, 1.36, SAGE), (0.42, 0.49, 0.09, 1.33, MOSS), (0.55, 0.46, -0.13, 1.27, MOSS))]
    foot = boots(WOOD, MOSS, WRAP, 0.012, (0.32, 0.5, 0.68))
    for i in range(7):
        a = i / 7 * TAU
        foot.append(plume((0.117 + math.sin(a) * 0.06, 0.012 + math.cos(a) * 0.066, 0.47), (0.117 + math.sin(a) * 0.125, 0.008 + math.cos(a) * 0.125, 0.345), 0.042, (MOSS, SAGE)[i % 2], 'shin_R', (math.sin(a) * 0.02, math.cos(a) * 0.02, 0.02), 0.2))
    out += both(arm_ + foot)
    out.append(mantle(DRAB, 1.43, 0.014))
    for i in range(11):  # lá phủ vai
        a = i / 11 * TAU + 0.2
        s_, c_ = math.sin(a), math.cos(a)
        out.append(plume((s_ * 0.11, c_ * 0.095 - 0.01, 1.53), (s_ * 0.27, c_ * 0.2 - 0.012, 1.36 - 0.03 * (i % 2)), 0.062, (SAGE, MOSS)[i % 2], 'chest' if abs(s_) < 0.6 else 'clav_R' if s_ > 0 else 'clav_L', (s_ * 0.03, c_ * 0.03, 0.035), 0.25))
    out += both([curve([bust(0.02, 1.2, 0.02), bust(0.3, 1.3, 0.03), bust(0.75, 1.37, 0.028)], [0.014, 0.012, 0.003], HORN, 'chest', seg=5, n=6), curve([bust(0.24, 1.28, 0.028), bust(0.2, 1.37, 0.034)], [0.01, 0.002], HORN, 'chest', seg=4, n=3)])
    return out


def spine():
    """Tủy Lạnh: bảy dải da đóng đốt sống rủ quanh hông, xương chậu làm đai, lồng sườn ốp ngực."""
    # Bốn vạt da xẻ làm nền, đốt sống đóng thẳng lên dải da nên không còn lơ lửng.
    out = [gown(HIDE, d - 50, d + 50, 1.06, lambda u: 0.4 + 0.1 * abs(math.sin(u * 13)) + 0.12 * (u * 2 - 1) ** 2, 0.004 + 0.012 * (i % 2), folds=12, depth=0.022, nu=16, nv=5, slim=0.05) for i, d in enumerate((0, 90, 180, 270))]
    for i in range(6):
        z, k = 1.42 - i * 0.052, 1.0 - i * 0.1
        out.append(tube([bust(x * k, z - 0.02 * math.cos(x * 1.4), 0.024 + 0.006 * (abs(x) < 0.1)) for x in (-1.15, -0.55, 0, 0.55, 1.15)], [0.004, 0.0135, 0.009, 0.0135, 0.004], HORN, W_T, seg=4, n=8))
    out.append(tube([bust(0, z, 0.03) for z in (1.44, 1.3, 1.13)], [0.011, 0.011], HORN, W_T, seg=4, n=3))
    for i, (deg, low) in enumerate(((26, 0.5), (82, 0.62), (140, 0.52), (180, 0.3), (220, 0.52), (278, 0.62), (334, 0.5))):
        at = lambda h, x=0.0, g=0.0: layer(deg + x, 1.02 - (1.02 - low) * h, 0.034 - 0.05 * h * (1.02 - low) / 0.6 + g)
        wt = lambda u, v, p, d=deg: skirt_weights(d, p.z)
        out.append(outward(grid(2, 6, lambda u, v: at(v, (u * 2 - 1) * 9 * (1 - 0.3 * v)), TAN, wt)))
        n = 5 if low < 0.4 else 4
        for j in range(n):
            h, r_ = (j + 0.6) / n, 0.046 - 0.02 * j / n
            c, w1 = at(h, 0, 0.006), skirt_weights(deg, 1.02 - (1.02 - low) * h)
            side = (layer(deg + 6, 0.9, 0.05) - layer(deg - 6, 0.9, 0.05)).normalized()
            out.append(tube([c - side * r_ * 1.9 + V((0, 0, r_ * 0.7)), c - side * r_ * 0.8, c, c + side * r_ * 0.8, c + side * r_ * 1.9 + V((0, 0, r_ * 0.7))], [0.002, r_ * 0.62, r_ * 0.86, r_ * 0.62, 0.002], HORN, w1, seg=5, n=4))
            out.append(spike(tuple(at(h) * V((-1, -1, 1))), tuple(at(h + 0.09, 0, 0.06) * V((-1, -1, 1))), r_ * 0.45, HORN, w1, seg=4, n=1))
    # Túi xương sau thắt lưng, tên xòe như đuôi công.
    out += quiver(HORN, TAN, WOOD, [FUR, FEATHER], at=((0.0, -0.21, 0.98), (0.0, -0.26, 1.12)), r=(0.05, 0.075, 0.085), w='hips', bands=(0.15, 0.9), spots=[(x, 0.0, 0.4 - abs(x) * 1.6) for x in (-0.075, -0.05, -0.025, 0.0, 0.025, 0.05, 0.075)], splay=4.2, seg=10)
    hip = [curve([(0.02, 0.15, 1.0), (0.1, 0.165, 1.06), (0.19, 0.08, 1.09), (0.18, 0.0, 1.02), (0.12, 0.11, 0.94), (0.03, 0.155, 0.95)], [0.016, 0.03, 0.026, 0.02, 0.022, 0.012], HORN, 'hips', seg=5, n=9)]
    return out + both(hip)


def longcoat():
    """Thầy Thuốc Dịch Hạch: áo khoác da xẻ bốn đường, vạt sau đuôi én, khoác thêm một tầng ngắn ngang hông; ve bẻ, khuy đồng, tạp dề trắng loang, tráp tên vuông bên hông."""
    out = [skirt(WINE, lambda u: 0.52 + 0.03 * math.sin(u * 44), 0.0, folds=11, depth=0.022, nu=33, nv=2)]
    # Mỗi vạt một nếp riêng, mép vạt nọ đè vạt kia nên đường xẻ hở ra khi bước.
    tail = lambda deep, far: lambda u: 0.5 - deep * (u if far else 1 - u) ** 1.3 + 0.02 * math.sin(u * 17)
    for d0, d1, hem, grow, folds in ((126, 186, tail(0.36, True), 0.03, 15), (174, 234, tail(0.36, False), 0.04, 15), (20, 70, tail(0.22, False), 0.034, 13), (290, 340, tail(0.22, True), 0.034, 13), (64, 130, lambda u: 0.46 + 0.05 * math.sin(u * 9), 0.018, 11), (230, 296, lambda u: 0.46 + 0.05 * math.cos(u * 9), 0.018, 11)):
        out.append(gown(HIDE, d0, d1, 1.06, hem, grow, folds=folds, depth=0.022, nu=9, nv=5, slim=0.07))
        rim = lambda e, d0=d0, d1=d1, hem=hem, grow=grow: lambda u, v: layer(d0 + (d1 - d0) * abs(e - u * 0.09), 1.0 - v * (1.0 - hem(abs(e - u * 0.09))), grow + 0.007 - 0.07 * v)
        if grow > 0.02:
            out += [outward(grid(1, 6, rim(e), TAN, lambda u, v, p, d=(d1 if e else d0): skirt_weights(d, p.z))) for e in (0, 1)]
    out.append(gown(TAN, 34, 326, 1.07, lambda u: 0.76 + 0.045 * math.sin(u * 47), 0.05, folds=13, depth=0.02, nu=36, nv=2))
    out += panel(0, 19, 1.02, lambda x: 0.46 + 0.05 * abs(x), 0.022, SMOCK, TAN, 4, 5)
    out += [outward(grid(4, 3, lambda u, v: layer((u * 2 - 1) * 10, 0.8 - 0.13 * v, 0.04 + 0.006 * math.sin(u * math.pi)), TAN, lambda u, v, p: skirt_weights(0, p.z)))]  # túi yếm
    out += [stitches(lambda t, off, e=e: layer(e, 0.98 - 0.46 * t, 0.028 + 0.012 * t + off), 9, lambda p: skirt_weights(0, p.z), INK) for e in (-14, 14)]
    out += [stitches(lambda t, off: layer(-9 + 18 * t, 0.785, 0.044 + off), 5, lambda p: skirt_weights(0, p.z)), curve([tuple(layer(5, z, 0.05) * V((-1, -1, 1))) for z in (0.76, 0.83, 0.89)], [0.006, 0.006, 0.011], PLATE, skirt_weights(0, 0.8), seg=4, n=3)]
    out += both(long_sleeve(HIDE, TAN, 0.022) + [ball(tuple(SEGS['fore_R'][0].lerp(SEGS['fore_R'][1], 0.8 + 0.09 * i) * V((-1, -1, 1)) + V((0.06, 0.035, 0.035))), 0.009, BRONZE, 'fore_R', seg=5, rings=3) for i in range(2)]
                + boots(PITCH, TAN, TAN, 0.02, (0.24, 0.42, 0.6)))
    out += belt(PITCH, BRONZE, -0.002)
    # Thân áo khép chéo, ve bẻ rộng, hai hàng khuy.
    out.append(outward(grid(24, 6, lambda u, v: bust(u * TAU, 1.02 + 0.44 * v, 0.024), HIDE, W_T, closed=True)))
    for k in (1, -1):
        out.append(outward(grid(2, 4, lambda u, v, k=k: bust(k * (0.1 + 0.5 * u * v + 0.12 * v), 1.2 + 0.27 * v, 0.036 + 0.006 * u), TAN, W_T), flip=False))
        out += [ellipsoid(bust(k * 0.3, 1.07 + 0.06 * j, 0.03), (0.0125, 0.009, 0.0125), BRONZE, 'spine' if j < 2 else 'chest', seg=6, rings=3) for j in range(3)]
    out += [ellipsoid(layer(s_ * 26, z, 0.062), (0.014, 0.012, 0.014), BRONZE, skirt_weights(s_ * 26, z), seg=6, rings=3) for s_ in (1, -1) for z in (0.92, 0.8)]
    out.append(bevel_box(C((0.235, 0.05, 0.86)), (0.06, 0.12, 0.13), TAN, 'hips', b=0.2))
    rows = [(x, y, 0.2) for y in (-0.03, 0.03) for x in (-0.045, 0.0, 0.045)]
    out += quiver(TAN, BRONZE, YEW, [VEIL, SAFFRON], at=((-0.24, -0.3, 0.66), (-0.27, -0.16, 1.08)), r=(0.07, 0.074, 0.08), w='hips', bands=(0.04, 0.5, 0.96), spots=rows, splay=0.0, section=SQUARE, seg=16)
    return out


def icicles():
    """Nữ Tu Băng Giá: áo dòng trắng xanh dài, gấu thành mũi khăn nhọn, thỏi băng treo quanh gấu và hông; ngực trơn cài hoa tuyết."""
    peak = lambda u, n: abs(((u * n) % 1) * 2 - 1)
    out = [skirt(VEIL, lambda u: 0.24 + 0.2 * peak(u, 8), 0.02, folds=8, depth=0.02, nu=48, nv=6), skirt(RIME, lambda u: 0.62 + 0.17 * peak(u + 0.0625, 8), 0.05, folds=8, depth=0.012, nu=48, nv=3)]
    for i in range(16):
        deg = i * 22.5 
        z, l = (0.7, 0.4) if i % 2 == 0 else (0.86, 0.26)
        a, b, w = layer(deg, z, 0.075), layer(deg, z - l, 0.1), skirt_weights(deg, z - l * 0.4)
        out.append(tube([a, a.lerp(b, 0.25), a.lerp(b, 0.6), b], [0.014, 0.03, 0.022, 0.001], RIME, w, seg=5, n=3, flat=0.8))
    out.append(outward(grid(26, 8, lambda u, v: bust(u * TAU, 1.0 + 0.5 * v, 0.034), VEIL, W_T, closed=True)))
    for i in range(6):  # hoa tuyết sáu cánh trước ngực
        a = i * TAU / 6
        c = bust(0, 1.32, 0.05)
        out.append(tube([c, c + V((math.sin(a) * 0.045, -0.006, math.cos(a) * 0.045)), c + V((math.sin(a) * 0.085, 0.004, math.cos(a) * 0.085))], [0.008, 0.015, 0.001], RIME, 'chest', seg=4, n=2))
    out.append(ellipsoid(bust(0, 1.32, 0.056), (0.018, 0.012, 0.018), LEAF, 'chest', seg=6, rings=4))
    out += [tube([bust(x, 1.13 - 0.05 * math.cos(x * 1.2) * k, 0.042) for x in (-1.3, -0.6, 0, 0.6, 1.3)], [0.005, 0.009, 0.005], PLATE, W_T, seg=4, n=10) for k in (0, 1)]
    out.append(tube([bust(i / 16 * TAU, 1.06, 0.045) for i in range(17)], [0.015, 0.015], PLATE, W_T, seg=5, n=22, flat=0.6))
    # Tay thụng, vòng băng ở cổ tay, ủng trắng mũi cong.
    arm_ = long_sleeve(VEIL, RIME, 0.045) + [cord_ring(0.12, 0.062, RIME, 'fore_R', 0.01), cord_ring(0.9, 0.045, PLATE, 'fore_R', 0.007)]
    return out + both(arm_ + boots(VEIL, RIME, PLATE, 0.045, (0.34, 0.62)))


# ---------- tà và giáp chân riêng của bốn bộ giáp vảy ----------
def panel(deg, width, z0, low, grow, mat, trim, nu=6, nv=6):
    """Một vạt rủ quanh hông; `low(x)`: cao độ gấu theo bề ngang -1 tới 1. Viền gấu ốp `trim`."""
    fn = lambda u, v, off=0.0: layer(deg + (u * 2 - 1) * width, z0 - v * (z0 - low(u * 2 - 1)), grow + off + 0.02 * v)
    wt = lambda u, v, p: skirt_weights(deg + (u * 2 - 1) * width, p.z)
    return [outward(grid(nu, nv, fn, mat, wt)), outward(grid(nu, 1, lambda u, v: fn(u, 0.9 + 0.105 * v, 0.007), trim, wt))]


def moonhem():
    """Huyết Nguyệt: bốn vạt dài tới bắp chân, gấu khoét hình trăng khuyết; hai lưỡi trăng trên ống quyển."""
    out = limbs_war()
    for deg, low in ((34, 0.3), (-34, 0.3), (146, 0.24), (-146, 0.24)):
        out += panel(deg, 21, 1.0, lambda x, low=low: low + 0.17 * (1 - x * x), 0.046, WINE, PLATE)
    return out + both([crescent((0.117, 0.125, 0.4), 0.105, 0.05, 0.016, PLATE, 'shin_R', lambda u, v, t: (u, t, v), n=8)])


def phalanx():
    """Quân Đoàn Câm: hai tầng dải da bịt thép thẳng hàng, phiến khiên có sống úp ngoài, khiên con ốp gối."""
    out = tassets(HIDE, PLATE, 13, lambda d: 0.43, 0.03, 10.5, start=0, tip=0.05) + tassets(DUSK, PLATE, 8, lambda d: 0.62, 0.05, 17, start=22.5, tip=0.07)
    for i in range(8):
        deg = 22.5 + i * 45
        out.append(tube([layer(deg, z, 0.058) for z in (1.02, 0.84, 0.66)], [0.012, 0.016, 0.006], PLATE, skirt_weights(deg, 0.84), seg=4, n=3))
    # Tay bọc đai thép chồng tới cổ tay, ủng lính đóng đinh, năm đai quấn.
    a, b = SEGS['fore_R']
    band = lambda t, r0, r1, m: tube([a.lerp(b, t), a.lerp(b, t + 0.2)], [r0, r1], m, 'fore_R', seg=10, n=1)
    arm_ = [band(0.02 + 0.17 * i, 0.055 - 0.004 * i, 0.062 - 0.004 * i, DUSK if i % 2 else PLATE) for i in range(5)] + [ball((0.402, -0.055, 1.265), (0.04, 0.034, 0.045), PLATE, 'fore_R', seg=8, rings=5)]
    out += both(arm_ + boots(PITCH, HIDE, PLATE, 0.0, (0.2, 0.36, 0.52, 0.68)))
    return out + both([bevel_box(C((0.117, 0.12, 0.47)), (0.13, 0.03, 0.2), DUSK, 'shin_R', b=0.2), bevel_box(C((0.117, 0.138, 0.47)), (0.03, 0.02, 0.17), PLATE, 'shin_R', b=0.2)])


def ribs():
    """Da Của Thần: xương sườn thần chết xòe quanh hông thay váy, gai sừng mọc ngược ở bắp chân."""
    out = []
    for i in range(8):
        deg = 24 + i * 45
        wt = skirt_weights(deg, 0.72)
        out.append(curve([layer(deg, 0.99, 0.03), layer(deg, 0.84, 0.13), layer(deg + 7, 0.64, 0.12), layer(deg + 16, 0.44, 0.02)], [0.024, 0.026, 0.02, 0.002], HORN, wt, seg=5, n=5))
    # Tay quấn vải tang, sừng xoắn quanh cẳng tay, ủng da rắn có vuốt.
    a, b = SEGS['fore_R']
    d = (b - a).normalized()
    s_ = d.cross(V((0, 1, 0))).normalized()
    e = d.cross(s_)
    coil = [a.lerp(b, 0.05 + 0.85 * i / 14) + (s_ * math.cos(i * 0.95) + e * math.sin(i * 0.95)) * (0.057 - 0.0009 * i) for i in range(15)]
    arm_ = long_sleeve(WINE, HORN, 0.0, 0.006, 10) + [tube(coil, [0.006, 0.015, 0.013, 0.002], HORN, 'fore_R', seg=5, n=22)]
    foot = boots(WINE, HORN, HORN, 0.0, (0.5,)) + [spike((0.139 + x, 0.17 - abs(x) * 0.6, 0.045), (0.143 + x * 1.5, 0.255 - abs(x), 0.012), 0.014, HORN, 'foot_R', (0, 0, 0.022), seg=5, n=3) for x in (-0.026, 0, 0.026)]
    out += both(arm_ + foot)
    return out + both([curve([(0.13, -0.05, 0.4), (0.17, -0.13, 0.47), (0.17, -0.17, 0.6)], [0.024, 0.018, 0.001], HORN, 'shin_R', seg=5, n=4), curve([(0.117, 0.08, 0.42), (0.12, 0.15, 0.48), (0.12, 0.16, 0.6)], [0.026, 0.02, 0.001], HORN, 'shin_R', seg=5, n=4)])


def apron():
    """Vua Lò Nung: tạp dề thợ rèn dài quá gối, khe than đỏ trên thép, đe con đeo hai hông, ủng nung."""
    burnt = lambda low, tilt: lambda u: low + tilt * u + 0.045 * abs(math.sin(u * 11)) + 0.025 * math.sin(u * 29)
    strips = ((-44, -8, burnt(0.36, 0.14), 0.04), (8, 44, burnt(0.5, -0.14), 0.04), (-17, 17, burnt(0.24, 0.05), 0.056), (138, 184, burnt(0.42, -0.14), 0.042), (176, 222, burnt(0.26, 0.16), 0.052))
    out = []
    for d0, d1, hem, grow in strips:  # vạt da chồng nhau, mỗi vạt nếp riêng; gấu cháy còn đỏ than
        out.append(gown(HIDE, d0, d1, 1.02, hem, grow, folds=17, depth=0.02, nu=9, nv=4, slim=0.05))
        out.append(tube([layer(d0 + (d1 - d0) * u, hem(u) + 0.012, grow - 0.046) for u in [i / 7 for i in range(8)]], [0.004, 0.012, 0.006, 0.013, 0.004], LEAF, lambda u, v, p: skirt_weights(math.degrees(math.atan2(-p.x, -p.y)), p.z), seg=3, n=6))
    out += tassets(DUSK, PLATE, 7, lambda d: 0.78, 0.062, 21, start=0, stud=PLATE, tip=0.05)
    out += quiver(DUSK, PLATE, DUSK, [RUSSET], LEAF, at=((0.17, -0.33, 0.8), (-0.17, -0.32, 1.2)), r=(0.056, 0.062, 0.066), w='hips', bands=(0.04, 0.35, 0.65, 0.96), splay=0.8, seg=8)
    out += baldric(PITCH, PLATE, 0.04)
    # Lồng than tròn có quai bên hông, găng thợ rèn loe miệng, khuỷu bọc thép.
    side = [curve([(0.262, -0.01, 0.8), (0.262, -0.01, 0.84), (0.262, -0.01, 0.9), (0.262, -0.01, 0.94)], [0.036, 0.052, 0.05, 0.024], DUSK, 'hips', seg=9, n=5), curve([(0.262, -0.05, 0.92), (0.262, -0.01, 0.995), (0.262, 0.03, 0.92)], [0.007, 0.007], PLATE, 'hips', seg=4, n=5)]
    side += [curve([(0.262 + math.sin(q) * 0.05, -0.01 + math.cos(q) * 0.05, z) for z in (0.835, 0.87, 0.905)], [0.004, 0.0105, 0.004], LEAF, 'hips', seg=4, n=2) for q in (0.2, 0.95, 1.7, 2.45)]
    a, b = SEGS['fore_R']
    side += [tube([a.lerp(b, t) for t in (0.1, 0.3, 0.7, 0.98)], [0.077, 0.058, 0.05, 0.047], HIDE, 'fore_R', seg=12, n=6), cord_ring(0.12, 0.076, PLATE, 'fore_R', 0.0095), cord_ring(0.62, 0.052, PLATE, 'fore_R', 0.009), cord_ring(0.42, 0.0555, LEAF, 'fore_R', 0.0055),
             ball((0.402, -0.052, 1.262), (0.042, 0.036, 0.046), DUSK, 'fore_R', seg=8, rings=5)] + boots(HIDE, DUSK, PLATE, 0.0, (0.86,))
    side += [curve([(0.139, 0.1, 0.092), (0.141, 0.15, 0.078), (0.142, 0.2, 0.03)], [0.045, 0.047, 0.03], DUSK, 'foot_R', seg=8, n=3)]
    side += [tube([shank(d, h, 0.014) for d in range(-90, 91, 30)], [0.012, 0.012], m, 'shin_R', seg=4, n=6) for h, m in ((0.3, LEAF), (0.5, LEAF), (0.7, LEAF))]
    return out + both(side)


def bow_god():
    """Sừng xoắn mọc ra từ hai cánh, một con mắt mở ở giữa."""
    out = [ellipsoid(wp((0, 0.05, 0.16)), (0.034, 0.034, 0.045), HORN, 'weapon', seg=8, rings=6), ellipsoid(wp((0, 0.075, 0.16)), (0.024, 0.02, 0.03), LEAF, 'weapon', seg=8, rings=5)]
    for k in (1, -1):
        for f, u, l in ((0.13, 0.33, 1.0), (0.08, 0.62, 0.8)):
            pts = [(0.012 * math.cos(i * 1.1), f + 0.05 * i * l + 0.02 * math.sin(i * 1.4), (u + 0.12 * l * math.sin(i * 0.62)) * k) for i in range(6)]
            out.append(shaft(pts, [0.03, 0.024, 0.017, 0.001], HORN, seg=6, n=9))
        out.append(shaft([(0, -0.08, 0.86 * k), (0, -0.02, 1.0 * k), (0, 0.1, 1.05 * k), (0, 0.13, 0.96 * k)], [0.024, 0.021, 0.013, 0.001], HORN, seg=6, n=8))
    return out


def bow_stag():
    """Nhánh gạc chĩa ra trước cánh cung."""
    out = []
    for k in (1, -1):
        for (f0, u0), (f1, u1), (f2, u2), r in (((0.12, 0.25), (0.2, 0.25), (0.27, 0.31), 0.018), ((0.15, 0.37), (0.24, 0.42), (0.28, 0.52), 0.017), ((0.1, 0.55), (0.18, 0.62), (0.19, 0.72), 0.014)):
            out.append(shaft([(0, f0, u0 * k), (0.008, f1, u1 * k), (0, f2, u2 * k)], [r, r * 0.8, 0.002], HORN, seg=6, n=5))
    return out


def curve_w(pts, radii, mat):
    return shaft(pts, radii, mat, seg=5, n=3)


def shards_w(list_, k):
    """Thỏi băng gắn trên cung, k lật lên hay xuống."""
    at = lambda p: (0.625 + p[0], 0.015 + p[1], 1.045 + p[2] * k)
    return shards([(at(a), at(b), r) for a, b, r in list_], RIME, 'weapon')


# ---------- cung, tên, lao ----------
def string(limb, mat, r):
    out = []
    for k in (1, -1):
        tip, mid = wp((0, limb[-2][1] - 0.012, limb[-2][2] * k)), wp((0, -0.16, 0))
        end = 'bend_U' if k > 0 else 'bend_D'
        out.append(tube([tip, tip.lerp(mid, 0.5), mid], [r, r], mat, lambda u, v, p, end=end: {end: 1.0} if v < 0.1 else {'nock': 1.0} if v > 0.9 else {end: 1 - v, 'nock': v}, seg=4, n=2))
    return out


def arrow(fletch):
    S = lambda f, x=0, u=0: wp((x, -0.16 + f, u))
    out = [tube([S(0), S(0.8)], [0.0105, 0.0105], PALE, 'arrow', seg=6, n=1), tube([S(0.76), S(0.8), S(0.83), S(0.98)], [0.012, 0.018, 0.04, 0.001], GLINT, 'arrow', seg=4, n=5)]
    return out + [Part([S(0.02, x * 0.006, u * 0.006), S(0.19, x * 0.006, u * 0.006), S(0.15, x * 0.046, u * 0.046), S(-0.01, x * 0.05, u * 0.05)], [(0, 1, 2, 3)], fletch, 'arrow') for x, u in ((1, 0), (-0.5, 0.87), (-0.5, -0.87))]


L = lambda f, x=0, u=0: C((-0.625 + x, 0.015 + f, 1.045 + u))  # tọa độ trên ngọn lao: f dọc cán


def lance(shaft_mat, trim, ribbon):
    """Cán lao; mũi lao là việc của `spear` hoặc mảnh của từng bộ."""
    out = [tube([L(-0.7), L(0), L(0.66)], [0.016, 0.0225, 0.019], shaft_mat, 'lance', seg=7, n=4)]
    out += [tube([L(f - 0.016), L(f), L(f + 0.016)], [r * 0.85, r, r * 0.85], trim, 'lance', seg=8, n=2) for f, r in ((-0.52, 0.029), (-0.1, 0.03), (0.1, 0.03), (0.62, 0.037))]
    for x, u in ((1, 0), (-0.5, 0.87), (-0.5, -0.87)):
        out.append(Part([L(-0.54, x * 0.012, u * 0.012), L(-0.7, x * 0.012, u * 0.012), L(-0.74, x * 0.05, u * 0.05), L(-0.6, x * 0.046, u * 0.046)], [(0, 1, 2, 3)], ribbon, 'lance'))
    return out


def spear(head, prof=((0.64, 0.018), (0.71, 0.062), (0.79, 0.054), (0.89, 0.034), (1.04, 0.0))):
    """Mũi lao hai mặt có sống, viền theo `prof` (dọc cán, nửa bề rộng)."""
    verts = [q for f, w in prof for q in (L(f, 0, w * 1.3), L(f, 0.026 * (w > 0), 0), L(f, 0, -w * 1.3), L(f, -0.026 * (w > 0), 0))]
    return [Part(verts, [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(len(prof) - 1) for j in range(4)], head, 'lance')]


def prong(pts, radii, mat, seg=5, n=4):
    return curve([(-0.625 + x, 0.015 + f, 1.045 + u) for f, x, u in pts], [k * 1.3 for k in radii], mat, 'lance', seg=seg, n=n)


def heads(which):
    """Mũi lao từng bộ: gạc chĩa đôi, cột sống ngạnh, ống tiêm, chùm băng, trăng khuyết, lao quân đoàn, mũi than, sừng xoắn."""
    two = (1, -1)
    if which == 'stag':
        return [prong([(0.62, 0, 0), (0.74, 0, 0.09 * k), (0.88, 0, 0.12 * k), (1.06, 0, 0.06 * k)], [0.024, 0.02, 0.014, 0.001], HORN, n=6) for k in two] + [prong([(0.8, 0, 0.11 * k), (0.86, 0, 0.2 * k)], [0.012, 0.001], HORN, 4, 2) for k in two] + [plume(tuple(L(0.6) * V((-1, -1, 1))), tuple(L(0.46, 0.03 * k, -0.12) * V((-1, -1, 1))), 0.03, SAGE, 'lance') for k in two]
    if which == 'skull':
        out = [prong([(0.62, 0, 0), (0.85, 0, 0), (1.16, 0, 0)], [0.026, 0.018, 0.001], HORN)]
        return out + [prong([(0.66 + i * 0.09, 0, 0), (0.64 + i * 0.09, 0, (0.09 - 0.016 * i) * k), (0.6 + i * 0.09, 0, (0.125 - 0.02 * i) * k)], [0.02, 0.014, 0.001], HORN, 4, 3) for i in range(4) for k in two]
    if which == 'doctor':
        return [prong([(0.62, 0, 0), (0.65, 0, 0)], [0.05, 0.05], BRONZE, 8, 1), prong([(0.65, 0, 0), (0.82, 0, 0)], [0.04, 0.04], GEM, 8, 1), prong([(0.82, 0, 0), (0.86, 0, 0)], [0.05, 0.03], BRONZE, 8, 1), prong([(0.86, 0, 0), (1.16, 0, 0)], [0.012, 0.001], PLATE, 5, 1)] + [prong([(0.64, 0, 0.045 * k), (0.84, 0, 0.045 * k)], [0.007, 0.007], BRONZE, 4, 1) for k in two]
    if which == 'nun':
        return [prong([(0.6, 0, 0), (0.76, x, u), (1.0 - 0.6 * (abs(x) + abs(u)), x * 1.6, u * 1.6), (1.18 - 1.6 * (abs(x) + abs(u)), x * 2.4, u * 2.4)], [0.02, 0.04 if not (x or u) else 0.026, 0.024, 0.001], RIME, 5, 3) for x, u in ((0, 0), (0, 0.05), (0, -0.05), (0.04, 0), (-0.04, 0))]
    flat = lambda c, r, w, thick, mat, span=125, turn=1, n=12: crescent((-0.625, 0.015 + c, 1.045), r, w, thick, mat, 'lance', lambda u, v, t: (t, v * turn, u), span, n)
    if which == 'moon':  # lưỡi trăng ôm mũi nhọn
        return spear(PLATE, ((0.62, 0.016), (0.74, 0.03), (0.98, 0.018), (1.14, 0.0))) + [flat(0.84, 0.17, 0.075, 0.016, PLATE), flat(0.84, 0.15, 0.024, 0.022, LEAF, 105, n=8)]
    if which == 'legate':  # lao quân đoàn: cổ sắt dài, chùy cân, mũi tháp ngạnh
        return [prong([(0.62, 0, 0), (0.7, 0, 0)], [0.036, 0.036], DUSK, 6, 1), prong([(0.7, 0, 0), (1.0, 0, 0)], [0.013, 0.011], PLATE, 6, 1)] + spear(PLATE, ((0.95, 0.045), (0.99, 0.04), (1.2, 0.0)))
    if which == 'forge':  # mũi rộng còn đỏ khe than, đầu búa phía sau
        return spear(DUSK, ((0.62, 0.02), (0.7, 0.085), (0.9, 0.095), (0.98, 0.06), (1.1, 0.0))) + [prong([(0.68, 0, 0), (0.84, 0, 0), (1.0, 0, 0)], [0.021, 0.024, 0.006], LEAF, 5, 3), bevel_box(L(0.63), (0.07, 0.07, 0.15), DUSK, 'lance', b=0.2)]
    # Da Của Thần: ba sừng xoắn chụm quanh con mắt
    twist = lambda i, f: ((0.045 + 0.02 * math.sin(f * 3.1)) * (1 - f) * math.cos(i * 2.094 + f * 3.4), (0.05 + 0.055 * math.sin(f * 3.1)) * (1 - f * 0.9) * math.sin(i * 2.094 + f * 3.4))
    return [prong([(0.62 + 0.52 * f, *twist(i, f)) for f in (0, 0.3, 0.6, 1)], [0.022, 0.022, 0.014, 0.001], HORN, 5, 7) for i in range(3)] + [prong([(0.72, 0, 0), (0.77, 0, 0), (0.82, 0, 0)], [0.012, 0.032, 0.012], LEAF, 7, 2)]


def flex(parts):
    """Cánh cung cong theo hai xương bend: gốc cánh ghim vào tay cầm, càng ra xa càng theo xương."""
    for p in parts:
        if set(p.weights[0]) == {'weapon'}:
            p.weights = []
            for v in p.verts:
                k = clamp((abs(v.z - 1.045) - 0.1) / 0.3)
                k, n = k * k * (3 - 2 * k), 'bend_U' if v.z > 1.045 else 'bend_D'
                p.weights.append({'weapon': 1 - k, n: k} if 0.01 < k < 0.99 else {n: 1.0} if k >= 0.99 else {'weapon': 1.0})
    return parts


def grip(mat, trim):
    out = [shaft([(0, -0.004, -0.09), (0, 0.0, 0), (0, -0.004, 0.09)], [0.031, 0.027, 0.031], mat, seg=8, n=4)]
    return out + [shaft([(0, 0, z - 0.012), (0, 0, z), (0, 0, z + 0.012)], [0.035, 0.041, 0.035], trim, seg=8, n=2) for z in (-0.1, 0.1)]


def bow_common():
    limb = [(0, 0.0, 0.0), (0, 0.02, 0.12), (0, 0.085, 0.36), (0, 0.045, 0.62), (0, -0.09, 0.8), (0, -0.06, 0.92)]
    out = grip(LINEN, BRONZE) + string(limb, CORD, 0.0075)
    for k in (1, -1):
        out.append(shaft([(x, f, u * k) for x, f, u in limb], [0.03, 0.038, 0.04, 0.032, 0.021, 0.006], YEW, seg=8, n=16, flat=1.05))
        out.append(shaft([(x, f + 0.016, u * k) for x, f, u in limb[1:5]], [0.012, 0.021, 0.018, 0.006], TAN, seg=5, n=10))  # lớp gân ốp lưng cung
        for i, r in ((0.3, 0.043), (0.56, 0.037)):
            f = 0.075 if i < 0.5 else 0.06
            out.append(shaft([(0, f, (i - 0.03) * k), (0, f + 0.004, i * k), (0, f, (i + 0.03) * k)], [r * 1.0, r * 1.1, r * 1.0], LINEN, seg=8, n=2))
        out.append(shaft([(0, -0.072, 0.775 * k), (0, -0.094, 0.815 * k), (0, -0.062, 0.93 * k), (0, -0.035, 0.97 * k)], [0.023, 0.025, 0.015, 0.001], BRONZE, seg=7, n=5))
    return flex(out) + arrow(FEATHER) + lance(YEW, BRONZE, SAFFRON) + spear(STEEL)


def bow_wild():
    """Cung sừng: hai cánh xương uốn gắt, quấn vải, lông thú ở báng. Nhánh gạc, lọ độc, pha lê là mảnh của từng bộ."""
    limb = [(0, 0.0, 0.0), (0, 0.05, 0.13), (0, 0.15, 0.33), (0, 0.09, 0.58), (0, -0.1, 0.76), (0, -0.02, 0.92)]
    out = grip(TAN, FUR) + string(limb, CORD, 0.0075)
    for k in (1, -1):
        out.append(shaft([(x, f, u * k) for x, f, u in limb], [0.034, 0.045, 0.044, 0.035, 0.024, 0.006], HORN, seg=8, n=16, flat=1.05))
        for u, f in ((0.17, 0.08), (0.46, 0.13)):
            out.append(shaft([(0, f, (u - 0.035) * k), (0, f + 0.006, u * k), (0, f, (u + 0.035) * k)], [0.047, 0.052, 0.045], WRAP if u > 0.3 else FUR, seg=8, n=2))
        for x in (-0.018, 0.018):  # lông chim buộc ở cánh cung
            out.append(plume((0.625 + x, 0.015 + 0.1, 1.045 + 0.5 * k), (0.625 + x * 3, 0.015 + 0.04, 1.045 + 0.5 * k - 0.17), 0.02, FEATHER, 'weapon'))
    return flex(out) + arrow(FEATHER) + lance(WOOD, WRAP, FUR)


def bow_war():
    """Cung thép đen: cánh dẹt gãy khúc. Lưỡi thép, trăng khuyết, sừng, khe lửa là mảnh của từng bộ."""
    limb = [(0, 0.0, 0.0), (0, 0.01, 0.14), (0, 0.13, 0.3), (0, 0.075, 0.66), (0, -0.085, 0.84), (0, -0.09, 1.0)]
    out = grip(HIDE, PLATE) + string(limb, CORD, 0.0075)
    for k in (1, -1):
        out.append(shaft([(x, f, u * k) for x, f, u in limb], [0.031, 0.04, 0.046, 0.036, 0.024, 0.007], DUSK, seg=6, n=16, flat=0.95))
        out.append(shaft([(0, 0.05, 0.17 * k), (0, 0.075, 0.2 * k), (0, 0.1, 0.24 * k)], [0.049, 0.055, 0.049], PLATE, seg=8, n=2))
    return flex(out) + arrow(FEATHER) + lance(HIDE, PLATE, WINE)


def bow_legend():
    limb = [(0, 0.0, 0.0), (0, 0.03, 0.14), (0, 0.125, 0.4), (0, 0.075, 0.7), (0, -0.1, 0.92), (0, -0.06, 1.07)]
    out = grip(EMERALD, AURUM) + string(limb, LEAF, 0.008)
    curve_ = lib.bezier([V(p) for p in limb], 24)
    at = lambda t: curve_[round(t * 24)]
    for k in (1, -1):
        out.append(shaft([(x, f, u * k) for x, f, u in limb], [0.033, 0.042, 0.042, 0.033, 0.023, 0.006], AURUM, seg=7, n=16, flat=1.05))
        out.append(shaft([(x, f - 0.017, u * k) for x, f, u in limb[1:5]], [0.01, 0.024, 0.02, 0.006], LEAF, seg=5, n=14))  # mạch sáng dọc bụng cung
        # Cánh cung: phiến lông vàng xòe ra trước, ngắn dần về mút.
        for i, t in enumerate((0.2, 0.31, 0.42, 0.53, 0.64)):
            p, l = at(t), 0.24 - i * 0.026
            a, b = (0.625, 0.015 + p.y, 1.045 + p.z * k), (0.625, 0.015 + p.y + l * 0.62, 1.045 + (p.z + l * 0.86) * k)
            for s in (1, -1):
                out.append(plume((a[0] + s * 0.012, a[1], a[2]), (b[0] + s * 0.03, b[1], b[2]), 0.034, AURUM, 'weapon', (0, 0.02, 0), 0.5))
        out.append(ellipsoid(wp((0, 0.03, 0.14 * k)), (0.03, 0.022, 0.03), GEM, 'weapon', seg=8, rings=5))
        out.append(shaft([(0, -0.08, 0.89 * k), (0, -0.108, 0.94 * k), (0, -0.05, 1.09 * k), (0, 0.02, 1.15 * k)], [0.02, 0.021, 0.013, 0.001], BRONZE, seg=7, n=6))
    return flex(out) + arrow(FEATHER) + lance(AURUM, BRONZE, EMERALD) + spear(AURUM)


def slim_normals(path):
    """Pháp tuyến về 8 bit, vị trí về 16 bit (KHR_mesh_quantization, GLTFLoader đọc sẵn): bốn bộ giáp cung cùng mười mảnh rời vẫn nằm trong hạn mức."""
    raw = open(path, 'rb').read()
    n = int.from_bytes(raw[12:16], 'little')
    g, data = json.loads(raw[20:20 + n]), raw[28 + n:]
    for m in g['meshes']:
        for i in {p['attributes']['NORMAL'] for p in m['primitives']}:
            a = g['accessors'][i]
            v = g['bufferViews'][a['bufferView']]
            x = np.frombuffer(data, np.float32, a['count'] * 3, v['byteOffset']).reshape(-1, 3)
            v['small'] = np.pad(np.rint(x * 127).clip(-127, 127).astype(np.int8), ((0, 0), (0, 1))).tobytes()
            v['byteStride'] = 4
            a.update(componentType=5120, normalized=True)
            a.pop('min', None), a.pop('max', None)
    # Lưới có xương bỏ qua ma trận của nút, nên tỉ lệ giải nén đặt vào ma trận nghỉ ngược của từng xương.
    spots = sorted({p['attributes']['POSITION'] for m in g['meshes'] for p in m['primitives']})
    read = lambda a, n: np.frombuffer(data, np.float32, a['count'] * n, g['bufferViews'][a['bufferView']]['byteOffset'])
    top = float(max(abs(read(g['accessors'][i], 3)).max() for i in spots))
    for i in spots:
        a = g['accessors'][i]
        v = g['bufferViews'][a['bufferView']]
        q = np.rint(read(a, 3).reshape(-1, 3) / top * 32767).astype(np.int16)
        v['small'], v['byteStride'] = np.pad(q, ((0, 0), (0, 1))).tobytes(), 8
        a.update(componentType=5122, normalized=True, min=[int(x) for x in q.min(0)], max=[int(x) for x in q.max(0)])
    for i in {k['inverseBindMatrices'] for k in g['skins']}:
        a = g['accessors'][i]
        inv = read(a, 16).reshape(-1, 4, 4).copy()  # glTF xếp theo cột: ba hàng đầu ở đây là ba cột xoay
        inv[:, :3, :] *= top
        g['bufferViews'][a['bufferView']]['small'] = inv.tobytes()
        a.pop('min', None), a.pop('max', None)
    out = b''
    for v in g['bufferViews']:
        b = v.pop('small', None) or data[v['byteOffset']:v['byteOffset'] + v['byteLength']]
        v['byteOffset'], v['byteLength'] = len(out), len(b)
        out += b + bytes(-len(b) % 4)
    g['buffers'][0]['byteLength'] = len(out)
    for k in ('extensionsUsed', 'extensionsRequired'):
        g[k] = sorted({*g.get(k, []), 'KHR_mesh_quantization'})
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


def slim_export(path):
    """Như lib.export nhưng bỏ kênh của xương không có khung khóa và nén ảnh thêm, để file nằm trong hạn mức."""
    seen = None
    for name in ('color', 'orm', 'normal', 'glow'):
        img = bpy.data.images.get(name)
        if img and img.size[0] >= 1024:
            a = np.array(img.pixels[:], np.float32).reshape(img.size[1], img.size[0], 4)
            seen = a[..., :3].max(-1) > 0 if seen is None else seen
            a[..., :3] = flood(a[..., :3], seen)
            img.pixels[:] = a.ravel()
            img.pack()
    for name, k in (('orm', 8 / 3), ('glow', 4)):  # nhám, kim loại và phát sáng không cần nét như màu
        img = bpy.data.images.get(name)
        if img and img.size[0] >= 1024:
            img.scale(int(img.size[0] / k), int(img.size[0] / k))
            img.pack()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
        export_force_sampling=True, export_frame_range=False, export_optimize_animation_size=True,
        export_optimize_animation_keep_anim_armature=False,
        export_image_format='WEBP', export_image_quality=50, export_tangents=False,
        export_influence_nb=4, export_def_bones=False, export_morph=False,
        export_extras=False, export_cameras=False, export_lights=False)
    lib.pack(path)
    slim_normals(path)


def build(meshes, host):
    """Như kit.finish nhưng cho nhiều bộ và mảnh rời. `host`: mảnh nào đi với giáp số mấy; lưới không bao giờ hiện cùng nhau thì không che nhau khi nướng."""
    objs = {n: new_obj(n, solid(p), arm) for n, p in meshes.items()}
    for n, o in objs.items():  # dây và ống năm cạnh gấp 72 độ mỗi mặt: vải, da để 76 cho tròn và khỏi tách đỉnh; vũ khí giữ cạnh gắt
        sharpen(o, 52 if n.startswith('weapon') else 76)
    tris = {n: sum(len(p.vertices) - 2 for p in o.data.polygons) for n, o in objs.items()}
    print('TRIS', tris, 'TỔNG', sum(tris.values()))
    for suit, (n, bits) in SUITS.items():
        print('BỘ', suit, tris['body'] + tris[f'armor{n}'] + tris[f'weapon{n}'] + sum(tris.get(f'{slot}bit_{x}', 0) for x in bits for slot in ('armor', 'weapon')))
    if SIZE:
        def seen(n):  # những lưới còn hiện khi nướng n
            if n == 'body':
                return {n}
            i = host[n.split('_')[1]] if 'bit_' in n else n[-1]
            return {n, 'body', f'armor{i}'} | ({f'weapon{i}'} if n.startswith('weapon') else set())
        hide = {o: [x for m, x in objs.items() if m not in seen(n)] for n, o in objs.items()}
        lib.pack_atlas(list(objs.values()), lib.bake(list(objs.values()), SIZE, hide))
    make_clips(arm)
    slim_export(OUT)
    print('XONG', OUT, os.path.getsize(OUT) // 1024, 'KB')


# Phải khớp `suits` và `bits` trong src/entities/defs/amazon.js.
SUITS = {'tang': (0, ['hair']), 'king': (3, []), 'grave': (1, ['cloak', 'thicket', 'stag']), 'marrow': (1, ['ruff', 'spine', 'skull']), 'plague': (1, ['longcoat', 'doctor']), 'frost': (1, ['icicles', 'nun']),
         'blood': (2, ['casque', 'moon', 'moonhem', 'hair']), 'legion': (2, ['casque', 'legate', 'phalanx']), 'ember': (2, ['casque', 'forge', 'apron']), 'myth': (2, ['god', 'ribs'])}
HOST = {x: n for n, bits in SUITS.values() for x in bits}
build({'body': legs_fit() + arms_fit() + face() + hair(), 'armor0': armor_common(), 'armor1': armor_wild(), 'armor2': armor_war(), 'armor3': armor_legend(),
       'weapon0': bow_common(), 'weapon1': bow_wild(), 'weapon2': bow_war(), 'weapon3': bow_legend()}
      | {f'armorbit_{n}': f() for n, f in dict(hair=braid, cloak=cloak, ruff=ruff, stag=stag, skull=skull_helm, doctor=doctor, nun=nun, casque=casque, moon=moon, legate=legate, forge=forge, god=god, moonhem=moonhem, phalanx=phalanx, apron=apron, ribs=ribs, thicket=thicket, spine=spine, longcoat=longcoat, icicles=icicles).items()}
      | {f'weaponbit_{n}': flex(f()) + heads(n) for n, f in dict(stag=bow_stag, skull=bow_skull, doctor=bow_doctor, nun=bow_nun, moon=bow_moon, legate=bow_legate, forge=bow_forge, god=bow_god).items()}, HOST)
