"""Bộ dựng hình dùng chung cho mọi nhân vật: vật liệu, chi, vải, sọ, lưỡi vũ khí.

Import file này là dựng cảnh trống và bộ xương; muốn đổi tỉ lệ thì gọi skeleton.reshape() TRƯỚC khi import.
"""
import math
import os
import sys
import bpy
from mathutils import Matrix, Vector as V
import lib
from lib import Part, blob, bevel_box, ellipsoid, grid, material, new_obj, seg_weights, sharpen, tube
from skeleton import CAPE, CAPE_Z, COAT, COAT_Z, C, SEGS, build_armature, coat_point

args = sys.argv[sys.argv.index('--') + 1:]
OUT, SIZE = args[0], int(args[1]) if len(args) > 1 else 2048

lib.reset()
arm = build_armature()

CLOTH = material('cloth', (0.045, 0.03, 0.06), (0.09, 0.05, 0.11), 0.92, bump='weave', scale=45, strength=0.35, edge=(0.2, 0.15, 0.22), edge_amt=0.6)
CLOTH_K = material('cloth_king', (0.012, 0.045, 0.04), (0.02, 0.085, 0.07), 0.85, bump='weave', scale=45, strength=0.35, edge=(0.12, 0.3, 0.25), edge_amt=0.6)
LINING = material('lining', (0.16, 0.02, 0.03), (0.08, 0.01, 0.02), 0.9, bump='weave', scale=50, strength=0.3)
SHADOW = material('shadow', (0.004, 0.004, 0.006), (0.004, 0.004, 0.006), 1.0, strength=0.0)
LEATHER = material('leather', (0.10, 0.055, 0.032), (0.055, 0.03, 0.02), 0.62, bump='hammer', scale=60, strength=0.35, edge=(0.34, 0.21, 0.12), edge_amt=0.8)
WRAP = material('wrap', (0.32, 0.27, 0.2), (0.2, 0.16, 0.12), 0.95, bump='weave', scale=70, strength=0.5)
BONE = material('bone', (0.62, 0.53, 0.38), (0.46, 0.36, 0.23), 0.55, bump='crack', scale=16, strength=0.45, edge=(0.9, 0.84, 0.68), edge_amt=0.8)
IRON = material('iron', (0.2, 0.2, 0.23), (0.11, 0.1, 0.12), 0.48, 0.9, bump='hammer', scale=42, strength=0.3, edge=(0.62, 0.62, 0.66), edge_amt=0.9, rough2=0.3)
STEEL = material('steel', (0.55, 0.57, 0.62), (0.36, 0.37, 0.42), 0.26, 1.0, bump='crack', scale=22, strength=0.12, rough2=0.4)
GOLD = material('gold', (0.78, 0.5, 0.17), (0.5, 0.27, 0.08), 0.34, 1.0, bump='hammer', scale=50, strength=0.25, edge=(1, 0.82, 0.45), edge_amt=0.7)
WOOD = material('wood', (0.09, 0.055, 0.035), (0.045, 0.028, 0.02), 0.75, bump='crack', scale=20, strength=0.5)
GLOW = material('glow', (0.55, 0.85, 0.75), (0.55, 0.85, 0.75), 0.4, strength=0.0, glow=1.0)
GLOW_S = material('glow_soft', (0.1, 0.25, 0.2), (0.05, 0.12, 0.1), 0.5, strength=0.2, glow=0.32)

rot = lambda axis, deg: Matrix.Rotation(math.radians(deg), 3, axis)


def both(parts):
    return parts + [p.mirrored() for p in parts]


def pt(p):
    return C(p)


def curve(pts, radii, mat, w, **k):
    return tube([C(p) for p in pts], radii, mat, w, **k)


def ball(c, r, mat, w, **k):
    r = r if isinstance(r, tuple) else (r, r, r)
    return ellipsoid(C(c), r, mat, w, **k)


def spike(base, tip, r, mat, w, bend=(0, 0, 0), seg=6, n=5):
    mid = tuple((a + b) / 2 + c for a, b, c in zip(base, tip, bend))
    return curve([base, mid, tip], [r, r * 0.72, 0.002], mat, w, seg=seg, n=n)


def skull(c, s, w, eyes=GLOW, tris=700, pitch=0, yaw=0, jaw=True, horns=False):
    """Sọ người: khối hợp nhất, khoét hốc mắt mũi thật."""
    m = rot('Z', -yaw) @ rot('X', pitch)
    at = lambda p: C(c) + m @ (C(p) * s)
    e = lambda p, r: ellipsoid(at(p), tuple(x * s for x in r), BONE, w, rot=m)
    core = [e((0, -0.12, 0.18), (0.62, 0.78, 0.66)), e((0, 0.32, -0.12), (0.47, 0.36, 0.42)), e((0, 0.5, 0.2), (0.5, 0.2, 0.13)),
            e((0.36, 0.36, -0.1), (0.17, 0.24, 0.13)), e((-0.36, 0.36, -0.1), (0.17, 0.24, 0.13)), e((0, 0.46, -0.42), (0.3, 0.24, 0.2))]
    if jaw:
        core += [e((0, 0.4, -0.72), (0.27, 0.26, 0.13)), e((0.32, 0.12, -0.55), (0.09, 0.2, 0.26)), e((-0.32, 0.12, -0.55), (0.09, 0.2, 0.26))]
    cut = [e((k * 0.215, 0.7, 0.03), (0.165, 0.4, 0.15)) for k in (1, -1)] + [e((0, 0.8, -0.24), (0.08, 0.28, 0.13))]
    out = [blob(core, BONE, w, voxel=0.055 * s, smooth=4, tris=tris, cut=cut)]
    for k in (1, -1):
        out.append(e((k * 0.215, 0.5, 0.02), (0.095, 0.075, 0.09)))
        out[-1].mat = eyes
    for i in range(6):
        x = (i - 2.5) * 0.085
        out.append(tube([at((x, 0.66 - abs(x) * 0.5, -0.5)), at((x, 0.67 - abs(x) * 0.5, -0.64))], [0.042 * s, 0.028 * s], BONE, w, seg=5, n=1))
    if horns:
        for k in (1, -1):
            out.append(tube([at((k * 0.45, 0.05, 0.55)), at((k * 1.0, 0.0, 0.95)), at((k * 1.15, 0.2, 1.6)), at((k * 0.85, 0.45, 2.1))], [0.2 * s, 0.17 * s, 0.1 * s, 0.01 * s], BONE, w, seg=7, n=8))
    return out


# ---------- thân ----------
W_LEG = seg_weights(arm, SEGS, ['hips', 'thigh_R', 'thigh_L', 'shin_R', 'shin_L'], 6)
W_FOOT = seg_weights(arm, SEGS, ['shin_R', 'foot_R'], 6)
W_ARM = seg_weights(arm, SEGS, ['chest', 'clav_R', 'arm_R', 'fore_R'], 6)
W_TORSO = seg_weights(arm, SEGS, ['hips', 'spine', 'chest', 'neck'], 5)


def legs():
    j = [
        ball((0, 0, 0.98), (0.155, 0.115, 0.12), LEATHER, 'hips'),
        curve([(0.09, 0, 0.98), (0.11, 0.02, 0.74), (0.115, 0.035, 0.52)], [0.1, 0.088, 0.062], LEATHER, 'hips', seg=12),
        curve([(0.115, 0.035, 0.54), (0.12, -0.01, 0.34), (0.125, -0.01, 0.12)], [0.062, 0.066, 0.045], LEATHER, 'hips', seg=12),
    ]
    trousers = blob(j[:1] + both(j[1:]), LEATHER, W_LEG, voxel=0.02, smooth=5, tris=1500)
    boot = blob([
        curve([(0.12, 0, 0.42), (0.122, -0.02, 0.25), (0.125, -0.015, 0.09)], [0.082, 0.072, 0.058], IRON, 'hips', seg=12),
        ball((0.13, 0.05, 0.055), (0.052, 0.115, 0.05), IRON, 'hips'), ball((0.133, 0.13, 0.04), (0.047, 0.07, 0.036), IRON, 'hips'),
    ], LEATHER, W_FOOT, voxel=0.013, smooth=4, tris=800)
    plates = [
        grid(8, 5, lambda u, v: C((0.12 + math.sin((u - 0.5) * 2.6) * (0.088 - v * 0.012), 0.012 + math.cos((u - 0.5) * 2.6) * (0.094 - v * 0.02), 0.47 - v * 0.3 - (abs(u - 0.5) * 0.09 * (1 - v)))), IRON, 'shin_R'),
        ball((0.118, 0.085, 0.51), (0.058, 0.04, 0.066), IRON, 'shin_R', seg=10, rings=6),
        spike((0.118, 0.11, 0.53), (0.118, 0.19, 0.6), 0.022, BONE, 'shin_R'),
    ]
    return [trousers] + both([boot] + plates)


def arms():
    sleeve = curve([(0.17, -0.01, 1.47), (0.28, -0.015, 1.385), (0.4, -0.02, 1.27)], [0.085, 0.07, 0.062], CLOTH, W_ARM, seg=12, n=7)
    fore = curve([(0.38, -0.02, 1.29), (0.48, 0, 1.19), (0.58, 0.01, 1.09)], [0.056, 0.052, 0.036], WRAP, W_ARM, seg=10, n=7)
    wraps = []
    for i in range(5):
        t = 0.2 + i * 0.16
        a, b = V(SEGS['fore_R'][0]), V(SEGS['fore_R'][1])
        d = (b - a).normalized()
        c = a.lerp(b, t)
        s = d.cross(V((0, 1, 0))).normalized()
        q = d.cross(s)
        r = 0.055 - t * 0.014
        wraps.append(tube([c + (s * math.cos(k / 8 * 6.283) + q * math.sin(k / 8 * 6.283)) * r + d * (0.012 * math.sin(k / 8 * 6.283 + i)) for k in range(9)], [0.011, 0.011], WRAP, 'fore_R', seg=5, n=12))
    # Bàn tay nắm quanh trục hướng trước.
    y = (SEGS['hand_R'][1] - SEGS['hand_R'][0]).normalized()
    w0 = SEGS['hand_R'][0]
    ax = C((0, 1, 0))
    side = y.cross(ax).normalized()
    grip = w0 + y * 0.055
    hand = [ellipsoid(w0 + y * 0.03 - side * 0.018, (0.03, 0.042, 0.04), LEATHER, 'hand_R', seg=8, rings=6)]
    for i in range(4):
        f = grip + ax * ((i - 1.5) * 0.023)
        ring = [f + (y * math.cos(a) - side * math.sin(a)) * 0.034 for a in (2.4, 1.2, 0.2, -1.0, -2.1)]
        hand.append(tube(ring, [0.0135, 0.0135, 0.012, 0.01], LEATHER, 'hand_R', seg=6, n=6))
    hand.append(tube([w0 + y * 0.02 + ax * 0.03, grip + ax * 0.055 + side * 0.012, grip + ax * 0.03 + side * 0.036 + y * 0.014], [0.015, 0.014, 0.01], LEATHER, 'hand_R', seg=6, n=4))
    return both([sleeve, fore] + wraps + hand)


# ---------- vải ----------
def coat_weights(deg, z):
    """Hai chuỗi xương gần nhất theo góc, nội suy theo chiều cao."""
    if z > 0.98:
        k = min(1, (z - 0.98) / 0.14)
        return {'hips': 1 - k, 'spine': k} if k > 0 else {'hips': 1.0}
    near = sorted((abs((a - deg + 180) % 360 - 180), i) for i, a in enumerate(COAT))[:2]
    (d0, i0), (d1, i1) = near
    side = d1 / max(1e-6, d0 + d1)
    out = {}
    x = max(0, min(2.999, (COAT_Z[0] - z) / 0.26))
    j, f = int(x), x - int(x)
    top = max(0, 1 - x * 2.2) * 0.75
    for i, w in ((i0, side), (i1, 1 - side)):
        for jj, ww in ((j, 1 - max(0, f - 0.5)), (min(2, j + 1), max(0, f - 0.5))):
            out[f'coat{i}_{jj}'] = out.get(f'coat{i}_{jj}', 0) + w * ww * (1 - top)
    if top:
        out['hips'] = top
    top4 = sorted(out.items(), key=lambda kv: -kv[1])[:4]
    return dict(top4)


def coat(mat, a0, a1, hem, tatter, grow=0.0, folds=9, trim=None, nu=30, nv=11, top=1.13):
    def fn(u, v):
        deg = a0 + (a1 - a0) * u
        torn = tatter * (0.5 + 0.5 * math.sin(u * 41 + math.sin(u * 17) * 3)) * (0.4 + 0.6 * abs(math.sin(u * 7.3)))
        z = top - v * (top - hem - torn)
        g = grow + 0.018 * math.sin(math.radians(deg) * folds) * max(0, 1.02 - z) * 2.4
        if z > 0.98:
            k = (z - 0.98) / 0.15
            a = math.radians(deg)
            return C((math.sin(a) * (0.175 + grow - 0.012 * k), math.cos(a) * (0.14 + grow - 0.01 * k), z))
        return C(coat_point(deg, z, g))
    wt = lambda u, v, p: coat_weights(a0 + (a1 - a0) * u, p.z)
    out = [grid(nu, nv, fn, mat, wt)]
    if trim:
        for e in (0.0, 1.0):
            out.append(grid(1, nv, lambda u, v: V(fn(abs(e - u * 0.055), v)) * 1 + C((0, 0, 0)) + (V(fn(abs(e - u * 0.055), v)) * V((1, 1, 0))).normalized() * 0.006, trim, wt_edge(a0, a1, e)))
    return out


def wt_edge(a0, a1, e):
    return lambda u, v, p: coat_weights(a0 + (a1 - a0) * abs(e - u * 0.055), p.z)


def cape(mat, hem, tatter, width=1.0, nu=18, nv=12, trim=None):
    def fn(u, v):
        x = u * 2 - 1
        torn = tatter * (0.5 + 0.5 * math.sin(u * 37 + math.sin(u * 11) * 4))
        z = 1.5 - v * (1.5 - hem - torn)
        w = (0.2 + 0.13 * v) * width
        back = -0.15 - 0.22 * v ** 0.8 + 0.09 * x * x * (1 - v * 0.6)
        fold = 0.022 * math.sin(x * 13) * v
        return C((x * w, back + fold, z + 0.03 * (1 - v) * (1 - x * x)))

    def wt(u, v, p):
        r = -p.x
        z = p.z
        if z > 1.44:
            return {'chest': 1.0}
        x = max(0, min(2.999, (CAPE_Z[0] - z) / 0.36))
        j, f = int(x), x - int(x)
        top = max(0, 1 - x * 3)
        near = sorted((abs(c * (1 + x * 0.15) - r), i) for i, c in enumerate(CAPE))[:2]
        s = near[1][0] / max(1e-6, near[0][0] + near[1][0])
        out = {}
        for (_, i), w in zip(near, (s, 1 - s)):
            out[f'cape{i}_{j}'] = w * (1 - max(0, f - 0.5)) * (1 - top)
            if f > 0.5 and j < 2:
                out[f'cape{i}_{j+1}'] = w * (f - 0.5) * (1 - top)
        if top:
            out['chest'] = top
        return dict(sorted(out.items(), key=lambda kv: -kv[1])[:4])
    out = [grid(nu, nv, fn, mat, wt)]
    if trim:
        for e in (0.0, 1.0):
            out.append(grid(1, nv, lambda u, v: V(fn(abs(e - u * 0.07), v)) + C((0, -0.006, 0)), trim, lambda u, v, p: wt(u, v, p)))
    return out


def torso(mat):
    prof = [(1.02, 0.155, 0.12), (1.1, 0.142, 0.112), (1.2, 0.152, 0.12), (1.32, 0.178, 0.132), (1.42, 0.178, 0.125), (1.49, 0.12, 0.095), (1.55, 0.07, 0.07)]

    def fn(u, v):
        x = v * (len(prof) - 1)
        k = min(int(x), len(prof) - 2)
        z, rx, ry = (a + (b - a) * (x - k) for a, b in zip(prof[k], prof[k + 1]))
        a = u * 2 * math.pi
        return C((math.sin(a) * rx, math.cos(a) * ry, z))
    return grid(20, 14, fn, mat, lambda u, v, p: W_TORSO(p), closed=True)


def hood(mat, peak=0.0, inner=SHADOW):
    """Mũ trùm: vành trước nhọn đỉnh, phồng sau gáy, đuôi rủ."""
    #      f      rx     ru    u     nhọn
    R = [(0.055, 0.098, 0.13, 1.735, 0.02), (0.115, 0.118, 0.158, 1.735, 0.045), (0.135, 0.132, 0.175, 1.735, 0.06), (0.12, 0.143, 0.182, 1.737, 0.055),
         (0.05, 0.158, 0.188, 1.74, 0.035), (-0.04, 0.162, 0.186, 1.742, 0.03), (-0.12, 0.14, 0.165, 1.745, 0.045 + peak * 0.3), (-0.19, 0.095, 0.115, 1.76, 0.05 + peak * 0.7), (-0.25, 0.045, 0.055, 1.775 + peak * 0.2, 0.03 + peak * 0.6), (-0.3, 0.008, 0.01, 1.76 + peak * 0.4, 0)]

    def fn(u, v):
        f, rx, ru, c, pk = R[round(v * (len(R) - 1))]
        a = u * 2 * math.pi
        s, k = math.sin(a), math.cos(a)
        up = max(0, k)
        low = max(0, -k)
        return C((s * rx * (1 - 0.12 * low), f + 0.03 * low * (1 if f > 0.05 else 0), c + k * ru + pk * up ** 6 + 0.006 * math.sin(a * 9)))
    g = grid(24, len(R) - 1, fn, mat, 'head', closed=True)
    n = 24 * 1
    lin = Part(g.verts, g.faces[:n], inner, g.weights)
    g.faces = g.faces[n:]
    return [g, lin]


def cowl(mat, spread=0.27, drop=1.33, tatter=0.04, nu=36):
    """Khăn choàng vai nối mũ với thân."""
    def fn(u, v):
        a = u * 2 * math.pi
        rx = 0.1 + (spread - 0.1) * v ** 0.75
        ry = 0.1 + (0.185 - 0.1) * v ** 0.8
        t = tatter * v * math.sin(u * 40 + math.sin(u * 9) * 3)
        return C((math.sin(a) * rx, math.cos(a) * ry - 0.01, 1.62 - (1.62 - drop) * v ** 1.5 + t + 0.012 * math.sin(a * 8) * (1 - v)))
    w = seg_weights(arm, SEGS, ['neck', 'chest', 'clav_R', 'clav_L'], 3)
    return grid(nu, 7, fn, mat, lambda u, v, p: w(p), closed=True)


def belt(mat, buckle, r=0.0):
    ring = [C((math.sin(a) * (0.168 + r), math.cos(a) * (0.135 + r), 1.05 + 0.006 * math.sin(a * 2))) for a in [i / 16 * 2 * math.pi for i in range(17)]]
    b = tube(ring, [0.026, 0.026], mat, 'hips', seg=6, n=24, flat=0.5)
    return [b, bevel_box(C((0, 0.142 + r, 1.05)), (0.07, 0.022, 0.06), buckle, 'hips')]


def pouch(r, f, u, s=1.0):
    return bevel_box(C((r, f, u)), (0.075 * s, 0.045 * s, 0.085 * s), LEATHER, 'hips', b=0.3)


def rib_cage(mat, w, h=1.4, step=0.052, n=5, grow=0.0):
    out = [curve([(0, 0.15 + grow, h + 0.05), (0, 0.158 + grow, h - 0.1), (0, 0.145 + grow, h - 0.2)], [0.02, 0.018, 0.008], mat, w, seg=6, n=6, flat=0.6)]
    half = []
    for i in range(n):
        z, k = h + 0.02 - i * step, 1 - i * 0.035
        half.append(curve([(0.012, 0.155 + grow, z), (0.08 * k, 0.16 + grow, z + 0.012), (0.155 * k + grow, 0.085, z + 0.028), (0.172 * k + grow, -0.03, z + 0.05), (0.12 * k, -0.12 - grow, z + 0.06)], [0.013, 0.0145, 0.0135, 0.012, 0.008], mat, w, seg=6, n=10))
    return out + both(half)


# ---------- lưỡi hái ----------
O = C((0.625, 0.015, 1.045))


def wp(p):
    return O + C(p)


def shaft(pts, radii, mat, **k):
    return tube([wp(p) for p in pts], radii, mat, 'weapon', **k)


def blade(outer, inner, thick, mat, n=16, edge=None, jag=0.0):
    """Lưỡi cong tiết diện thoi: sống dày phía ngoài, mép sắc phía trong."""
    a, b = lib.bezier([V(p) for p in outer], n), lib.bezier([V(p) for p in inner], n)
    out = []

    def P(i, k, side):
        q = a[i].lerp(b[i], k)
        t = thick * (1 - i / n * 0.7)
        w = {0: 0.55, 0.22: 1.0, 0.72: 0.55, 1: 0.0}[k]
        z = q.z + (jag * (0.5 if i % 2 else -0.5) if k == 0 else 0)
        return O + C((side * t * w * 0.5, q.y, z))
    ks = [0, 0.22, 0.72, 1]
    loop = [(k, 1) for k in ks] + [(k, -1) for k in reversed(ks[:-1])]
    verts = [P(i, k, s) for i in range(n + 1) for k, s in loop]
    m = len(loop)
    faces = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n) for j in range(m)]
    part = Part(verts, faces, mat, 'weapon')
    if edge:  # dải sáng dọc mép
        for s in (1, -1):
            e = [O + C((s * (thick * (1 - i / n * 0.7) * 0.5 * (0.55 if k else 0.12) + 0.0035), a[i].lerp(b[i], 0.72 if k else 0.94).y, a[i].lerp(b[i], 0.72 if k else 0.94).z)) for i in range(1, n) for k in (0, 1)]
            out.append(Part(e, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(n - 2)], edge, 'weapon'))
    return [part] + out


def finish(meshes, clips, quality=88):
    """meshes: {tên: [Part]}, tên là body, armor0, armor3, weapon0, weapon3; clips(arm) đặt khung khóa."""
    objs = {n: new_obj(n, p, arm) for n, p in meshes.items()}
    for o in objs.values():
        sharpen(o)
    print('TRIS', {n: sum(len(p.vertices) - 2 for p in o.data.polygons) for n, o in objs.items()})
    if SIZE:
        # Hai bậc trang phục không bao giờ hiện cùng lúc nên không được che nhau khi nướng AO.
        other = {'armor0': ['armor3'], 'armor3': ['armor0'], 'weapon0': ['weapon3'], 'weapon3': ['weapon0'], 'body': ['armor0', 'armor3'] if 'armor3' in objs else []}
        hide = {o: [objs[x] for x in other.get(n, []) if x in objs] for n, o in objs.items()}
        lib.pack_atlas(list(objs.values()), lib.bake(list(objs.values()), SIZE, hide))
    clips(arm)
    lib.export(OUT, *([quality] if quality != 88 else []))  # vài model thay lib.export bằng bản chỉ nhận đường dẫn
    print('XONG', OUT, os.path.getsize(OUT) // 1024, 'KB')


def finish_outfit(armor, weapon, quality=88):
    """Trang phục rời của Tử Linh Sư: chỉ xuất `armorX` và `weaponX` trên đúng bộ xương gốc; thân chỉ có mặt để đổ bóng lúc nướng."""
    objs = [new_obj(n, p, arm) for n, p in (('armorX', armor), ('weaponX', weapon))]  # có chữ X vì xương đã tên là weapon
    body = new_obj('body', legs() + arms() + skull((0, 0.045, 1.725), 0.128, 'head', tris=900), arm)
    for o in objs:
        sharpen(o)
    print('TRIS', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs})
    if SIZE:
        lib.pack_atlas(objs, lib.bake(objs, SIZE, {}))
    bpy.data.objects.remove(body)
    lib.export(OUT, *([quality] if quality != 88 else []))  # vài model thay lib.export bằng bản chỉ nhận đường dẫn
    print('XONG', OUT, os.path.getsize(OUT) // 1024, 'KB')
