"""Hiệp Sĩ Sa Ngã: giáp sắt đen nứt lộ than hồng, sừng gãy, đại kiếm răng cưa."""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from itertools import accumulate
import bmesh
import skeleton

# Vai rộng, tay dài và dày, chân dang hơn người thường; chuỗi áo choàng dời ra sau lưng giáp.
over = {'neck': ((0, -0.01, 1.5), (0, 0.03, 1.57)), 'head': ((0, 0.03, 1.57), (0, 0.04, 1.83)), 'weapon': ((0.695, 0.015, 1.0), (0.695, 0.015, 1.3))}
for s, k in (('R', 1), ('L', -1)):
    j = [(0.05 * k, 0, 1.46), (0.25 * k, -0.01, 1.47), (0.46 * k, -0.02, 1.24), (0.66 * k, 0.01, 1.035), (0.73 * k, 0.02, 0.965)]
    over |= {f'{n}_{s}': (j[i], j[i + 1]) for i, n in enumerate(('clav', 'arm', 'fore', 'hand'))}
    j = [(0.13 * k, 0, 0.94), (0.15 * k, 0.03, 0.51), (0.16 * k, -0.02, 0.1), (0.175 * k, 0.14, 0.03)]
    over |= {f'{n}_{s}': (j[i], j[i + 1]) for i, n in enumerate(('thigh', 'shin', 'foot'))}
CX, CY = 1.35, -0.08
over |= {n: tuple((p[0] * CX, p[1] + CY, p[2]) for p in (h, t)) for n, (_, h, t) in skeleton.JOINTS.items() if n.startswith('cape')}
skeleton.reshape(over)
from kit import *
from knight_clips import make_clips


# ---------- vật liệu ----------
def cracked(m, scale=6.5, width=0.05, lo=0.5, hi=0.6):
    """Vết nứt than hồng: đường biên voronoi méo, chỉ hiện theo mảng; nướng vào cả màu, lõm và phát sáng."""
    nt = m.node_tree
    N, L = nt.nodes, nt.links

    def node(kind, links=(), **vals):
        n = N.new(kind)
        for k, v in vals.items():
            n.inputs[k].default_value = v
        for sock, src in links:
            L.new(src, n.inputs[sock])
        return n
    tc = N.new('ShaderNodeTexCoord').outputs['Object']
    warp = node('ShaderNodeTexNoise', [('Vector', tc)], Scale=9, Detail=4)
    mv = N.new('ShaderNodeVectorMath')
    mv.operation = 'MULTIPLY_ADD'
    L.new(warp.outputs['Color'], mv.inputs[0])
    mv.inputs[1].default_value = (0.09,) * 3
    L.new(tc, mv.inputs[2])
    vo = N.new('ShaderNodeTexVoronoi')
    vo.feature = 'DISTANCE_TO_EDGE'
    vo.inputs['Scale'].default_value = scale
    L.new(mv.outputs[0], vo.inputs['Vector'])
    area = node('ShaderNodeMapRange', [('Value', node('ShaderNodeTexNoise', [('Vector', tc)], Scale=3.2, Detail=3).outputs[0])], **{'From Min': lo, 'From Max': hi})

    def line(w):
        r = node('ShaderNodeMapRange', [('Value', vo.outputs[0])], **{'From Min': w, 'From Max': w * 0.25})
        x = N.new('ShaderNodeMath')
        x.operation = 'MULTIPLY'
        L.new(r.outputs[0], x.inputs[0])
        L.new(area.outputs[0], x.inputs[1])
        return x.outputs[0]
    core, halo = line(width), line(width * 2.4)
    p = PASSES[m.name]
    for fac, col in ((halo, (0.015, 0.01, 0.01, 1)), (core, (0.9, 0.3, 0.08, 1))):
        x = N.new('ShaderNodeMixRGB')
        L.new(fac, x.inputs[0])
        L.new(p['color'], x.inputs[1])
        x.inputs[2].default_value = col
        p['color'] = x.outputs[0]
    p['glow'] = core
    bsdf = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    old = bsdf.inputs['Normal'].links[0].from_socket
    b = node('ShaderNodeBump', [('Height', halo), ('Normal', old)], Strength=0.8, Distance=0.012)
    b.invert = True
    L.new(b.outputs['Normal'], bsdf.inputs['Normal'])
    return m


PASSES = lib.PASSES
BLACK = cracked(material('k_black', (0.085, 0.08, 0.09), (0.05, 0.045, 0.055), 0.5, 0.8, bump='hammer', scale=34, strength=0.22, edge=(0.15, 0.135, 0.14), edge_amt=0.4, rough2=0.4))
TRIM = material('k_trim', (0.15, 0.135, 0.135), (0.09, 0.075, 0.075), 0.46, 0.9, bump='hammer', scale=40, strength=0.2, edge=(0.3, 0.27, 0.245), edge_amt=0.7, rough2=0.36)
MAIL = material('k_mail', (0.04, 0.036, 0.04), (0.02, 0.018, 0.022), 0.75, 0.4, bump='weave', scale=60, strength=0.4)
RAG = material('k_rag', (0.2, 0.018, 0.02), (0.07, 0.008, 0.012), 0.92, bump='weave', scale=45, strength=0.3, edge=(0.32, 0.07, 0.05), edge_amt=0.5)
HORN = material('k_horn', (0.42, 0.34, 0.25), (0.2, 0.15, 0.11), 0.6, bump='crack', scale=18, strength=0.4, edge=(0.75, 0.66, 0.5), edge_amt=0.7)
SAW = material('k_saw', (0.4, 0.39, 0.42), (0.22, 0.2, 0.22), 0.34, 0.95, bump='crack', scale=16, strength=0.15, edge=(0.85, 0.82, 0.8), edge_amt=0.9, rough2=0.5)
EMBER = material('k_ember', (1.0, 0.42, 0.12), (0.85, 0.25, 0.06), 0.6, strength=0.1, glow=1.0)


# ---------- khối cơ bản ----------
def shell(nu, nv, fn, mat, w, lip=0.014, closed=False):
    """Tấm giáp có bề dày thật ở mép: mặt ngoài cộng viền gập vào trong."""
    g = grid(nu, nv, fn, mat, w, closed)
    cols, mid = nu if closed else nu + 1, sum(g.verts, V()) / len(g.verts)
    nor = [V() for _ in g.verts]
    for f in g.faces:
        p = [g.verts[i] for i in f]
        n = (p[2] - p[0]).cross(p[3] - p[1])
        for i in f:
            nor[i] += n
    sign = 1 if sum(n.dot(v - mid) for n, v in zip(nor, g.verts)) > 0 else -1
    last = nv * cols
    if closed:
        loops = [[i % cols for i in range(cols + 1)], [last + i % cols for i in range(cols + 1)]]
    else:
        loops = [list(range(cols)) + [j * cols + nu for j in range(1, nv + 1)] + [last + i for i in range(nu - 1, -1, -1)] + [j * cols for j in range(nv - 1, -1, -1)]]
    for lp in loops:
        inner = {}
        for i in lp:
            if i not in inner:
                inner[i] = len(g.verts)
                g.verts.append(g.verts[i] - nor[i].normalized() * sign * lip)
                g.weights.append(g.weights[i])
        g.faces += [(a, inner[a], inner[b], b) for a, b in zip(lp, lp[1:])]
    return g


def facet(p):
    """Tách đỉnh theo từng mặt: cạnh nào cũng gắt như đẽo."""
    return Part([p.verts[i] for f in p.faces for i in f], [tuple(range(o - len(f), o)) for f, o in zip(p.faces, accumulate(len(f) for f in p.faces))], p.mat, [p.weights[i] for f in p.faces for i in f])


def loft(rings, mat, w, cap=(True, True)):
    """Nối các vòng điểm cùng số đỉnh (đã ở hệ Blender)."""
    n = len(rings[0])
    verts = [p for r in rings for p in r]
    faces = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(rings) - 1) for i in range(n)]
    faces += [tuple(range(n))] * cap[0] + [tuple(range((len(rings) - 1) * n, len(rings) * n))] * cap[1]
    return Part(verts, faces, mat, [w(p) for p in verts] if callable(w) else w)


# Tiết diện thân giáp đẽo cạnh, có sống ngực: (phải, trước) nửa bên phải, từ trước ra sau.
HALF = [(0, 1.12), (0.5, 0.88), (0.9, 0.42), (1, -0.1), (0.8, -0.66), (0.36, -0.92)]
SECT = HALF + [(0, -0.84)] + [(-x, y) for x, y in reversed(HALF[1:])]


def ring(z, rx, ry, cy=0.0, sect=SECT, dip=0.0):
    return [C((x * rx, y * ry + cy, z - dip * max(0, y))) for x, y in sect]


def bone_plate(bone, t0, t1, r0, r1, half, mat, nu=6, nv=3, ref=(0, 1, 0), ridge=0.14, flare=0.0, off=0.0, w=None, point=0.0):
    """Tấm ốp quanh một xương: half = nửa góc ôm, sống nổi giữa tấm, flare = loe ở đầu dưới."""
    a, b = SEGS[bone]
    d = b - a
    f = C(ref)
    f = (f - d * f.dot(d) / d.length_squared).normalized()
    s = d.normalized().cross(f)

    def fn(u, v):
        x = u * 2 - 1
        ang = math.radians(half) * x + math.radians(off)
        r = r0 + (r1 - r0) * v + flare * v ** 3
        r *= 1 + ridge * max(0, 1 - abs(x) * 2.6)
        return a + d * (t0 + (t1 - t0) * v - point * (1 - abs(x)) * (1 - v)) + (f * math.cos(ang) + s * math.sin(ang)) * r
    return shell(nu, nv, fn, mat, w or bone)


# ---------- thân ----------
def leg():
    w = W_LEG
    a, b, c = SEGS['thigh_R'][0], SEGS['shin_R'][0], SEGS['shin_R'][1]
    out = [tube([a + V((0, 0, 0.04)), a.lerp(b, 0.5), b, b.lerp(c, 0.45), c], [0.105, 0.1, 0.075, 0.078, 0.055], MAIL, lambda u, v, p: w(p), seg=8, n=8)]
    out += [bone_plate('thigh_R', 0.2, 0.86, 0.108, 0.096, 112, BLACK, nu=6, off=-20, ridge=0.16),
            bone_plate('thigh_R', 0.68, 0.98, 0.106, 0.092, 85, TRIM, nv=1),
            bone_plate('shin_R', 0.14, 0.94, 0.104, 0.07, 150, BLACK, nu=6, nv=3, flare=0.026, point=0.14, ridge=0.32)]
    k = SEGS['shin_R'][0]
    out.append(bone_plate('shin_R', -0.13, 0.17, 0.096, 0.1, 95, BLACK, nu=6, nv=2, ridge=0.42))
    out.append(tube([k + C((0, 0.12, 0.01)), k + C((0.01, 0.18, 0.04)), k + C((0.015, 0.23, 0.11))], [0.03, 0.02, 0.002], TRIM, 'shin_R', seg=5, n=3))
    # Ủng sắt mũi nhọn, các phiến xếp bậc.
    o, ax = C((0.16, -0.02, 0)), C((0.09, 1, 0)).normalized()
    side = C((1, -0.09, 0)).normalized()
    rows = []
    for f, wd, h in [(-0.085, 0.045, 0.09), (-0.05, 0.062, 0.15), (0.03, 0.066, 0.15), (0.075, 0.07, 0.105), (0.08, 0.074, 0.118), (0.135, 0.076, 0.078), (0.14, 0.078, 0.09), (0.2, 0.062, 0.05), (0.205, 0.062, 0.058), (0.285, 0.012, 0.022)]:
        rows.append([o + ax * f + side * (x * wd) + V((0, 0, z * h)) for x, z in ((-1, 0.0), (-0.96, 0.5), (-0.45, 0.92), (0, 1.06), (0.45, 0.92), (0.96, 0.5), (1, 0.0))])
    return out + [loft(rows, BLACK, 'foot_R')]


def arm_parts():
    a, b, c = SEGS['arm_R'][0], SEGS['fore_R'][0], SEGS['fore_R'][1]
    out_ref = (1, 0, 1)
    out = [tube([a.lerp(b, -0.15), a.lerp(b, 0.5), b, b.lerp(c, 0.5), c], [0.085, 0.082, 0.066, 0.064, 0.045], MAIL, lambda u, v, p: W_ARM(p), seg=8, n=8)]
    out += [bone_plate('arm_R', 0.3, 0.84, 0.1, 0.09, 130, BLACK, nu=8, ref=out_ref, nv=2),
            bone_plate('fore_R', 0.1, 0.66, 0.098, 0.076, 165, BLACK, nu=8, ref=out_ref, ridge=0.16, point=0.16),
            bone_plate('fore_R', 0.58, 0.99, 0.072, 0.07, 170, TRIM, nu=8, nv=2, ref=out_ref, ridge=0.05, flare=0.02),
            bone_plate('fore_R', -0.13, 0.14, 0.086, 0.09, 100, TRIM, nu=6, nv=2, ref=out_ref, ridge=0.4)]
    n = C((1, -0.3, 1)).normalized()
    out.append(tube([b + n * 0.1, b + n * 0.16 + V((0, 0.02, 0)), b + n * 0.23 + V((0, 0.05, 0.02))], [0.028, 0.02, 0.002], TRIM, 'fore_R', seg=5, n=3))
    # Găng sắt nắm quanh trục hướng trước.
    y = (SEGS['hand_R'][1] - SEGS['hand_R'][0]).normalized()
    ax = C((0, 1, 0))
    side = y.cross(ax).normalized()
    m = Matrix((side, y, ax)).transposed()
    grip = c + y * 0.055
    out.append(bevel_box(c + y * 0.045 - side * 0.045, (0.032, 0.09, 0.112), BLACK, 'hand_R', rot=m, b=0.3))
    for i in range(4):
        f = grip + ax * ((i - 1.5) * 0.027)
        out.append(tube([f + (y * math.cos(t) - side * math.sin(t)) * 0.04 for t in (1.9, 0.9, -0.2, -1.3, -2.2)], [0.0175, 0.0175, 0.015, 0.012], TRIM, 'hand_R', seg=5, n=5))
    out.append(tube([c + y * 0.015 + ax * 0.045 - side * 0.01, grip + ax * 0.066 + side * 0.012, grip + ax * 0.03 + side * 0.045], [0.02, 0.018, 0.012], TRIM, 'hand_R', seg=5, n=3))
    return out


def arc(x0, x1, n):
    return [x0 + (x1 - x0) * i / n for i in range(n + 1)]


# ---------- mũ trụ ----------
HEAD_H = [(0, 1.1), (0.52, 0.9), (0.93, 0.4), (1, -0.2), (0.7, -0.82)]
HEAD_S = HEAD_H + [(0, -1.02)] + [(-x, y) for x, y in reversed(HEAD_H[1:])]


def hring(z, k, vee=0.0, fwd=0.0):
    """Vòng mũ; vee kéo giữa mặt xuống thành khe mắt giận dữ."""
    return [C((x * 0.118 * k, y * 0.14 * k + 0.045 + fwd * max(0, y), z - vee * max(0, y) ** 3)) for x, y in HEAD_S]


def helm():
    out = [facet(loft([hring(1.722, 0.9, 0.03), hring(1.716, 1.12, 0.034, 0.01), hring(1.752, 1.1, 0.024, 0.008), hring(1.757, 1.0, 0.016), hring(1.822, 0.97), hring(1.862, 0.72), hring(1.88, 0.3)], BLACK, 'head', cap=(False, True))),
           facet(loft([hring(1.694, 0.9, 0.034), hring(1.69, 1.03, 0.036), hring(1.625, 1.04, 0.02, 0.012), hring(1.565, 0.76, 0.02, 0.016), hring(1.56, 0.66, 0.02, 0.012)], BLACK, 'head', cap=(False, False))),
           loft([hring(1.65, 0.86), hring(1.735, 0.86)], EMBER, 'head', cap=(False, False)),
           # nửa sau gáy che khe
           shell(6, 1, lambda u, v: C((math.sin(math.radians(80 + u * 200)) * 0.126, math.cos(math.radians(80 + u * 200)) * 0.15 + 0.045, 1.745 - v * 0.09)), TRIM, 'head')]
    # Sống mũi và mào gai.
    out.append(loft([[C((x * w, y + f, z)) for x, y in ((-1, 0), (0, 0.022), (1, 0), (0, -0.03))] for z, w, f in ((1.835, 0.01, 0.16), (1.745, 0.021, 0.218), (1.675, 0.017, 0.215), (1.625, 0.003, 0.212))], TRIM, 'head'))
    for f, z, h in ((0.12, 1.85, 0.08), (0.04, 1.875, 0.12), (-0.04, 1.86, 0.11), (-0.09, 1.8, 0.09)):
        out.append(loft([[C((x * 0.013, f + y * 0.045, z - 0.02)) for x, y in ((-1, 0), (0, 1), (1, 0), (0, -1))], [C((x * 0.002, f - 0.06 + y * 0.004, z + h)) for x, y in ((-1, 0), (0, 1), (1, 0), (0, -1))]], TRIM, 'head'))
    # Khe thở rực than.
    for k in (1, -1):
        for i in range(3):
            x, y = 0.026 + i * 0.017, 0.21 - i * 0.0105
            p = [C((k * (x + dx), y - dx * 0.55 + dy, z)) for dx, dy, z in ((0, 0.001, 1.65), (0.008, 0.001, 1.654), (0.007, -0.021, 1.59), (0.001, -0.021, 1.588))]
            out.append(Part(p, [(0, 1, 2, 3)], EMBER, 'head'))
    # Sừng phải nguyên, sừng trái gãy ngang còn cháy.
    full = [(0.1, 0.03, 1.79), (0.215, 0.03, 1.81), (0.315, 0.06, 1.91), (0.33, 0.13, 2.05), (0.27, 0.2, 2.15)]
    out.append(curve(full, [0.046, 0.044, 0.035, 0.021, 0.002], HORN, 'head', seg=7, n=9))
    out.append(curve([(-x, y, z) for x, y, z in full[:3]], [0.046, 0.044, 0.036], HORN, 'head', seg=7, n=5))
    e, d = C((-0.315, 0.06, 1.91)), C((-0.07, 0.03, 0.1)).normalized()
    out += [tube([e - d * 0.004, e + d * 0.006], [0.028, 0.02], EMBER, 'head', seg=6, n=1)]
    for i in range(4):
        q = (d.cross(V((0, 1, 0))).normalized() * math.cos(i * 1.6) + d.cross(V((1, 0, 0))).normalized() * math.sin(i * 1.6)) * 0.03
        out.append(tube([e + q - d * 0.01, e + q * 0.9 + d * (0.03 + 0.012 * (i % 2))], [0.012, 0.001], HORN, 'head', seg=4, n=1))
    for k in (1, -1):
        for x, z, r in ((0.135, 1.793, 0.05), (0.18, 1.8, 0.05)):
            c = C((k * x, 0.03, z))
            out.append(tube([c - V((0.009, 0, 0)), c + V((0.009, 0, 0))], [r, r], TRIM, 'head', seg=7, n=1))
    return out


body = both(leg() + arm_parts()) + helm()
body.append(loft([ring(0.88, 0.13, 0.1), ring(0.97, 0.175, 0.135), ring(1.08, 0.16, 0.125), ring(1.2, 0.17, 0.135), ring(1.32, 0.18, 0.14)], MAIL, W_TORSO))
body.append(tube([C((0, -0.01, 1.48)), C((0, 0.03, 1.6))], [0.085, 0.08], MAIL, 'neck', seg=8, n=1))

# ---------- giáp thân ----------
CUIRASS = [(1.2, 0.182, 0.15, 0), (1.215, 0.202, 0.168, 0), (1.3, 0.24, 0.195, 0.01), (1.39, 0.268, 0.205, 0.012), (1.46, 0.262, 0.185, 0), (1.52, 0.2, 0.145, -0.01), (1.545, 0.15, 0.12, -0.01)]


def chest_pt(x, z, lift=0.0):
    """Điểm trên mặt trước giáp ngực tại (phải, cao)."""
    i = next(i for i in range(len(CUIRASS) - 1) if z <= CUIRASS[i + 1][0])
    a, b = CUIRASS[i], CUIRASS[i + 1]
    _, rx, ry, cy = (p + (q - p) * (z - a[0]) / (b[0] - a[0]) for p, q in zip(a, b))
    n = abs(x) / rx
    j = next(j for j in range(len(HALF) - 1) if n <= HALF[j + 1][0])
    (x0, y0), (x1, y1) = HALF[j], HALF[j + 1]
    return C((x, (y0 + (y1 - y0) * (n - x0) / (x1 - x0)) * ry + cy + lift, z))


def wound(path, width):
    """Vết toác trên ngực: dải than lộ và mảnh giáp vểnh hai bên."""
    out, n = [], len(path) - 1
    pts = [chest_pt(x, z, 0.004) for x, z in path]
    rim = []
    for i, p in enumerate(pts):
        d = (pts[min(n, i + 1)] - pts[max(0, i - 1)]).normalized()
        s = d.cross(C((0, 1, 0))).normalized() * width * math.sin((i + 0.35) / (n + 0.7) * math.pi)
        rim += [p + s, p - s]
    out.append(Part(rim, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(n)], EMBER, 'chest'))
    for i in range(n):
        for k in (0, 1):
            a, b = rim[i * 2 + k], rim[i * 2 + 2 + k]
            o = (a + b) / 2 + (a - pts[i]).normalized() * 0.024
            top = (a + b) / 2 + C((0, 0.01 + 0.006 * ((i + k) % 2), 0.002))
            out.append(Part([a, b, o, top], [(0, 1, 3), (1, 2, 3), (2, 0, 3)], BLACK, 'chest'))
    return out


armor0 = [facet(loft([ring(*r) for r in CUIRASS], BLACK, 'chest', cap=(False, False)))]
armor0 += wound([(-0.17, 1.44), (-0.11, 1.405), (-0.09, 1.36), (-0.03, 1.345), (0.0, 1.29), (0.06, 1.265), (0.075, 1.225)], 0.017)
armor0 += wound([(-0.09, 1.36), (-0.115, 1.31), (-0.1, 1.265)], 0.011) + wound([(-0.02, 1.34), (0.045, 1.365), (0.085, 1.41)], 0.011)
# Cổ giáp loe, trước thấp sau cao.
armor0.append(shell(12, 2, lambda u, v: C((math.sin(u * 6.2832) * (0.15 + 0.035 * v), math.cos(u * 6.2832) * (0.14 + 0.03 * v) - 0.005, 1.5 + 0.1 * v - 0.035 * v * math.cos(u * 6.2832))), TRIM, 'chest', closed=True))
# Bụng: ba phiến úp chồng, uốn theo cột sống.
for i, (z, w) in enumerate(((1.24, {'spine': 0.5, 'chest': 0.5}), (1.175, {'spine': 1.0}), (1.11, {'spine': 0.5, 'hips': 0.5}))):
    armor0.append(shell(12, 1, lambda u, v, z=z, i=i: ring(z - 0.085 * v, 0.168 + 0.026 * v + 0.006 * i, 0.138 + 0.024 * v + 0.004 * i, dip=0.03)[round(u * 12) % 12], BLACK if i % 2 == 0 else TRIM, w, closed=True))
armor0 += [loft([ring(1.05, 0.192, 0.158), ring(1.04, 0.206, 0.172), ring(0.985, 0.212, 0.178), ring(0.975, 0.198, 0.162)], LEATHER, 'hips', cap=(False, False))]
armor0 += skull((0, 0.195, 1.02), 0.062, 'hips', tris=240, jaw=False, eyes=EMBER)[:3]


def tasset(deg, half, z0, z1, mat, grow, nv=2):
    """Phiến che hông, đung đưa theo chuỗi vải."""
    def fn(u, v):
        x = u * 2 - 1
        z = z0 - (z0 - z1) * v - 0.035 * (1 - abs(x)) * v
        g = grow + 0.022 * (1 - abs(x)) + 0.012 * v
        return C(coat_point(deg + x * half, z, g))
    return shell(4, nv, fn, mat, lambda u, v, p: coat_weights(deg + (u * 2 - 1) * half, min(p.z, 0.98)))


for deg, half, low in ((48, 21, 0.6), (92, 20, 0.64), (136, 21, 0.68)):
    for d in (deg, 360 - deg):
        armor0 += [tasset(d, half, 0.83, low, BLACK, 0.04), tasset(d, half + 2, 0.99, 0.79, TRIM if deg == 92 else BLACK, 0.052, 1)]
armor0 += coat(RAG, 104, 256, 0.3, 0.26, 0.004, folds=9, nu=18, nv=7, top=1.0) + coat(RAG, -19, 19, 0.3, 0.16, 0.012, nu=7, nv=7, top=1.0)

# Áo choàng: xẻ rách dọc từ gấu lên.
cp = cape(RAG, 0.1, 0.4, 1.0, nu=20, nv=10)[0]
cut = {3: 5, 7: 7, 11: 4, 12: 8, 16: 6}
cp.faces = [f for i, f in enumerate(cp.faces) if i // 20 < cut.get(i % 20, 99)]
armor0.append(Part([V((v.x * CX, v.y - CY, v.z)) for v in cp.verts], cp.faces, cp.mat, cp.weights))
armor0 += both([bevel_box(C((0.2, -0.155, 1.5)), (0.09, 0.09, 0.05), TRIM, 'chest', b=0.3)])


# ---------- giáp vai ----------
def pauldron(size, n, broken=False):
    out = []
    for i in range(n):
        c, tilt, k = V((0.255 + i * 0.052, -0.012, 1.49 - i * 0.062)), math.radians(12 + i * 22), size * (1 - i * 0.09)
        w = 'clav_R' if i == 0 else {'clav_R': 0.35, 'arm_R': 0.65} if i == 1 else 'arm_R'

        def dome(u, v, r=1.0, c=c, tilt=tilt, k=k):
            a, b = u * 2 * math.pi + math.pi / 8, v * 1.2
            if broken and i == n - 1 and v == 1:
                b *= 0.78 + 0.2 * (round(u * 8) % 3)  # mép vỡ lởm chởm
            x, y, z = math.sin(b) * math.cos(a) * 0.145 * k * r, math.sin(b) * math.sin(a) * 0.17 * k * r, math.cos(b) * 0.1 * k * r
            z += 0.02 * k * v * v  # vành hất
            return C((c.x + x * math.cos(tilt) + z * math.sin(tilt), c.y + y, c.z + z * math.cos(tilt) - x * math.sin(tilt)))
        out.append(facet(shell(8, 3, dome, BLACK if i % 2 == 0 else TRIM, w, lip=0.02, closed=True)))
        if i:  # than đỏ hắt qua khe giữa các phiến
            out.append(grid(8, 1, lambda u, v: dome(u, 0.62 + 0.3 * v, 0.93) + V((0, 0, 0.012)), EMBER, w, closed=True))
    return out


right = pauldron(1.18, 4)
for b, t, r in (((0.25, 0.01, 1.61), (0.29, -0.03, 1.93), 0.04), ((0.33, 0.0, 1.59), (0.47, -0.04, 1.85), 0.036), ((0.39, 0, 1.53), (0.61, -0.03, 1.7), 0.032)):
    right.append(spike(b, t, r, TRIM, 'clav_R', bend=(0.03, 0, -0.01), seg=5, n=4))
left = pauldron(0.92, 3, broken=True) + [spike((0.29, 0, 1.58), (0.36, -0.03, 1.76), 0.034, TRIM, 'clav_R', seg=5, n=3)]
armor0 += right + [p.mirrored() for p in left]


# ---------- đại kiếm ----------
def w3(r, f, u):
    return SEGS['weapon'][0] + C((r, f, u))


def sword():
    z0, z1, teeth = 0.2, 1.72, 11
    step = (z1 - z0 - 0.2) / teeth
    rows = []
    for i in range(teeth):
        z = z0 + i * step
        base = 0.098 - 0.022 * i / teeth
        nick = 0.036 if i == 7 else 0.0  # lưỡi mẻ một miếng
        rows += [(z, base * 0.82, base * 0.8 - nick), (z + 0.014, base * 1.24, base * 1.2 - nick)]
    rows += [(z1 - 0.2, 0.068, 0.064), (z1 - 0.186, 0.094, 0.09), (z1 - 0.06, 0.036, 0.04), (z1, 0.004, 0.004)]
    out = []
    for z, fr, bk in rows:
        k = min(1, (z1 - z) / 0.25)
        core, t = 0.055 * k + 0.002, 0.021 * (0.35 + 0.65 * k)
        half = [(0, fr), (t * 0.8, min(core, fr * 0.8)), (t, 0.02 * k), (t * 0.45, 0), (t, -0.02 * k), (t * 0.8, -min(core, bk * 0.8)), (0, -bk)]
        out.append([w3(x, f, z) for x, f in half] + [w3(-x, f, z) for x, f in reversed(half[1:-1])])
    parts = [loft(out, SAW, 'weapon')]
    for s in (1, -1):  # than chảy trong rãnh kiếm
        e = [w3(s * 0.0125, (0.011 if i % 2 else 0.006) * k + 0.004 * math.sin(i * 2.1), 0.24 + i * 0.075) for i in range(17) for k in (1, -1)]
        parts.append(Part(e, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(16)], EMBER, 'weapon'))
    parts += [tube([w3(0, 0, -0.4), w3(0, 0, 0.16)], [0.023, 0.026], LEATHER, 'weapon', seg=7, n=1)]
    parts += [tube([w3(0, 0, z), w3(0, 0, z + 0.016)], [0.03, 0.03], TRIM, 'weapon', seg=7, n=1) for z in (-0.38, -0.14, 0.1)]
    parts += [bevel_box(w3(0, 0, 0.18), (0.075, 0.15, 0.1), BLACK, 'weapon', b=0.3)]
    for k in (1, -1):
        parts += [tube([w3(0, k * 0.05, 0.17), w3(0, k * 0.17, 0.17), w3(0, k * 0.27, 0.25), w3(0, k * 0.3, 0.36)], [0.04, 0.034, 0.024, 0.002], TRIM, 'weapon', seg=6, n=6, flat=0.75),
                  tube([w3(0, k * 0.15, 0.16), w3(0, k * 0.19, 0.09)], [0.02, 0.001], TRIM, 'weapon', seg=5, n=1),
                  ellipsoid(w3(k * 0.036, 0, 0.18), (0.014, 0.026, 0.026), EMBER, 'weapon', seg=6, rings=4)]
    parts += [ellipsoid(w3(0, 0, -0.43), (0.036, 0.045, 0.036), BLACK, 'weapon', seg=6, rings=4), tube([w3(0, 0, -0.45), w3(0, 0, -0.53)], [0.022, 0.001], TRIM, 'weapon', seg=5, n=1)]
    return parts


def outward(p):
    """Quay mọi mặt ra ngoài để AO và pháp tuyến nướng đúng phía."""
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in p.verts]
    for f in p.faces:
        try:
            bm.faces.new([vs[i] for i in f])
        except ValueError:
            pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.verts.index_update()
    p.faces = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    return p


def export(path):
    """Như lib.export, nhẹ hơn: bỏ kênh hoạt ảnh của xương không đặt khóa, ảnh nhám/kim loại còn một nửa, JPEG 80."""
    orm = bpy.data.images.get('orm')
    if orm:
        orm.scale(SIZE // 2, SIZE // 2)
        orm.pack()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
        export_force_sampling=True, export_frame_range=False, export_optimize_animation_size=True,
        export_optimize_animation_keep_anim_armature=False,
        export_image_format='JPEG', export_image_quality=80, export_tangents=False,
        export_influence_nb=4, export_def_bones=False, export_morph=False,
        export_extras=False, export_cameras=False, export_lights=False)


lib.export = export
finish({n: [outward(p) for p in ps] for n, ps in {'body': body, 'armor0': armor0, 'weapon0': sword()}.items()}, make_clips)
