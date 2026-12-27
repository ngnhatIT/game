"""Nữ Chiến Binh: giáp da viền đồng, tóc tết dài màu mật, áo choàng ngắn xanh rêu, ống tên sau vai trái, cung ở tay phải. Chạy: npm run models -- amazon"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
import skeleton

# Dây cung và mũi tên có xương riêng để kéo được dây; ngọn lao nằm sẵn trong nắm tay trái, clip nào ném mới cho hiện.
skeleton.JOINTS['nock'] = ('weapon', (0.625, -0.16, 1.045), (0.625, -0.06, 1.045))
skeleton.JOINTS['arrow'] = ('weapon', (0.625, -0.16, 1.045), (0.625, -0.06, 1.045))
skeleton.JOINTS['lance'] = ('hand_L', (-0.625, 0.015, 1.045), (-0.625, 0.115, 1.045))
for n in ('nock', 'arrow', 'lance'):
    skeleton.SEGS[n] = tuple(skeleton.C(p) for p in skeleton.JOINTS[n][1:])

from kit import *
from amazon_clips import make_clips

SKIN = material('skin', (0.6, 0.36, 0.24), (0.54, 0.31, 0.205), 0.55, scale=90, strength=0.05, rough2=0.48)
LIP = material('lip', (0.42, 0.13, 0.11), (0.38, 0.11, 0.1), 0.42, strength=0.0)
EYE = material('eye', (0.8, 0.78, 0.72), (0.76, 0.74, 0.68), 0.25, strength=0.0)
INK = material('ink', (0.03, 0.022, 0.016), (0.02, 0.016, 0.012), 0.5, strength=0.0)
HAIR = material('hair', (0.56, 0.27, 0.085), (0.38, 0.165, 0.05), 0.46, bump='grain', scale=42, strength=0.25, edge=(0.95, 0.62, 0.28), edge_amt=0.55)
MOSS = material('moss', (0.032, 0.075, 0.03), (0.05, 0.11, 0.045), 0.9, bump='weave', scale=45, strength=0.35, edge=(0.2, 0.32, 0.14), edge_amt=0.5)
EMERALD = material('emerald', (0.008, 0.085, 0.06), (0.014, 0.13, 0.09), 0.72, bump='weave', scale=50, strength=0.3, edge=(0.1, 0.36, 0.26), edge_amt=0.45)
TAN = material('tan', (0.27, 0.135, 0.06), (0.17, 0.08, 0.036), 0.6, bump='hammer', scale=55, strength=0.35, edge=(0.6, 0.38, 0.2), edge_amt=0.8)
HIDE = material('hide', (0.12, 0.062, 0.034), (0.075, 0.04, 0.024), 0.66, bump='hammer', scale=60, strength=0.35, edge=(0.38, 0.23, 0.12), edge_amt=0.8)
BRONZE = material('bronze', (0.6, 0.33, 0.13), (0.4, 0.2, 0.075), 0.36, 0.95, bump='hammer', scale=46, strength=0.25, edge=(1, 0.7, 0.36), edge_amt=0.85, rough2=0.46)
FEATHER = material('feather', (0.74, 0.7, 0.6), (0.5, 0.45, 0.36), 0.85, bump='weave', scale=70, strength=0.35)
CORD = material('cord', (0.7, 0.62, 0.46), (0.6, 0.52, 0.38), 0.7, strength=0.1, glow=0.06)
LEAF = material('leaf', (0.72, 0.9, 0.42), (0.72, 0.9, 0.42), 0.4, strength=0.0, glow=1.0)
GEM = material('gem', (0.42, 0.8, 0.36), (0.26, 0.6, 0.26), 0.18, strength=0.0, glow=0.5)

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
def legs_fit():
    leg = [curve([(0.085, 0, 0.99), (0.108, 0.018, 0.76), (0.115, 0.034, 0.52)], [0.1, 0.087, 0.057], HIDE, 'hips', seg=12),
           curve([(0.115, 0.034, 0.54), (0.12, -0.016, 0.34), (0.125, -0.014, 0.12)], [0.057, 0.061, 0.04], HIDE, 'hips', seg=12)]
    trousers = blob([ball((0, -0.012, 0.99), (0.152, 0.112, 0.11), HIDE, 'hips')] + both(leg), HIDE, W_LEG, voxel=0.019, smooth=5, tris=1200)
    boot = blob([curve([(0.117, 0.018, 0.47), (0.121, -0.018, 0.3), (0.125, -0.014, 0.09)], [0.073, 0.071, 0.05], TAN, 'hips', seg=12),
                 ball((0.13, 0.045, 0.05), (0.043, 0.105, 0.045), TAN, 'hips'), ball((0.133, 0.13, 0.035), (0.037, 0.07, 0.03), TAN, 'hips')], TAN, W_FOOT, voxel=0.013, smooth=4, tris=650)
    cuff = curve([(0.1165, 0.02, 0.495), (0.117, 0.016, 0.47), (0.118, 0.01, 0.44)], [0.079, 0.086, 0.077], HIDE, 'shin_R', seg=12, n=2)
    return [trousers] + both([boot, cuff])


def arms_fit():
    kit_arms = arms()
    hands = kit_arms[7:13] + kit_arms[20:26]
    for i, p in enumerate(hands):
        p.mat = HIDE if i % 6 == 0 else SKIN  # găng hở ngón
    a, b = SEGS['fore_R']
    d = (b - a).normalized()
    fore = curve([(0.385, -0.02, 1.285), (0.48, 0, 1.19), (0.585, 0.01, 1.085)], [0.05, 0.047, 0.033], SKIN, W_ARM, seg=10, n=6)
    upper = curve([(0.17, -0.01, 1.468), (0.28, -0.015, 1.385), (0.395, -0.02, 1.275)], [0.066, 0.056, 0.049], SKIN, W_ARM, seg=12, n=7)
    sleeve = curve([(0.155, -0.01, 1.475), (0.24, -0.013, 1.417), (0.315, -0.016, 1.35)], [0.074, 0.067, 0.066], MOSS, W_ARM, seg=12, n=6)
    return both([upper, fore, sleeve]) + hands


HC = (0, 0.03, 1.735)  # tâm đầu


def face_at(x, h):
    """Mặt nạ da: x -1..1 ngang mặt, h 0 trán tới 1 cằm."""
    az = x * 1.42
    jaw = 1 - 0.52 * clamp((h - 0.5) / 0.5) ** 1.6
    z = 0.092 - 0.216 * h
    dep = 0.103 - 0.02 * clamp((h - 0.62) / 0.38) ** 2 - 0.022 * clamp((0.3 - h) / 0.3) ** 2
    f = dep * max(0, math.cos(az)) ** 0.8
    f += 0.02 * gauss(x, 0.095) * (clamp((h - 0.36) / 0.25) if h < 0.61 else clamp((0.7 - h) / 0.09))  # sống mũi
    f += 0.005 * gauss(abs(x) - 0.36, 0.28) * gauss(h - 0.335, 0.05) - 0.0125 * gauss(abs(x) - 0.38, 0.17) * gauss(h - 0.445, 0.065)  # gờ mày, hốc mắt
    f += 0.006 * gauss(abs(x) - 0.52, 0.2) * gauss(h - 0.59, 0.11)  # gò má
    f += 0.006 * gauss(x, 0.2) * gauss(h - 0.785, 0.05) + 0.008 * gauss(x, 0.2) * gauss(h - 0.94, 0.06)
    return C((math.sin(az) * 0.084 * jaw, HC[1] + f, HC[2] + z))


def face():
    front = lambda d: C((0, d, 0))
    out = [grid(28, 26, lambda u, v: face_at(u * 2 - 1, v), SKIN, 'head'),
           ellipsoid(C((0, 0.012, 1.727)), (0.079, 0.088, 0.108), SKIN, 'head', seg=14, rings=10),
           curve([(0, 0.0, 1.47), (0, 0.002, 1.56), (0, 0.016, 1.665)], [0.062, 0.049, 0.048], SKIN, seg_weights(arm, SEGS, ['chest', 'neck', 'head'], 5), seg=12, n=6)]
    for k in (1, -1):
        at = lambda x, h, d=0.0: face_at(k * x, h) + front(d)
        out.append(tube([at(0.2, 0.455, 0.001), at(0.39, 0.445, 0.005), at(0.58, 0.44, 0.001)], [0.002, 0.0085, 0.002], EYE, 'head', seg=6, n=6, flat=0.75))
        out.append(ellipsoid(at(0.38, 0.447, 0.0095), (0.0052, 0.0042, 0.0064), GEM_IRIS, 'head', seg=7, rings=5))
        out.append(ellipsoid(at(0.38, 0.447, 0.0128), (0.0026, 0.0022, 0.003), INK, 'head', seg=5, rings=4))
        out.append(tube([at(0.16, 0.452, 0.002), at(0.36, 0.408, 0.0065), at(0.54, 0.412, 0.004), at(0.7, 0.44, 0.0015)], [0.001, 0.0033, 0.0036, 0.0008], INK, 'head', seg=4, n=7))  # viền mi
        out.append(tube([at(0.13, 0.355, 0.0015), at(0.36, 0.318, 0.0025), at(0.62, 0.34, 0.001)], [0.0025, 0.0045, 0.001], BROW, 'head', seg=4, n=6, flat=0.6))
        out.append(tube([at(0.5, 0.56, 0.001), at(0.68, 0.6, 0.001)], [0.0045, 0.0035], WARPAINT, 'head', seg=4, n=3, flat=0.35))  # hai vạch vẽ mặt
        out.append(tube([at(0.46, 0.605, 0.001), at(0.64, 0.65, 0.001)], [0.0045, 0.0035], WARPAINT, 'head', seg=4, n=3, flat=0.35))
    lip = lambda h, r: tube([face_at(x, h + abs(x) * 0.02) + front(0.001) for x in (-0.24, -0.1, 0, 0.1, 0.24)], [0.001, r, r * 0.85, r, 0.001], LIP, 'head', seg=5, n=8, flat=0.75)
    return out + [lip(0.765, 0.0048), lip(0.806, 0.0058)]


GEM_IRIS = material('iris', (0.1, 0.24, 0.1), (0.07, 0.18, 0.08), 0.2, strength=0.0)
BROW = material('brow', (0.24, 0.1, 0.035), (0.2, 0.08, 0.03), 0.7, strength=0.0)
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
    out = [outward(grid(34, 9, cap, HAIR, 'head', closed=True))]
    out += [ball((0.0, -0.1, 1.655), (0.05, 0.045, 0.055), HAIR, 'head', seg=10, rings=7)]
    # Bím lớn vắt sang phải lưng để chừa chỗ cho ống tên.
    out += plait([(0.0, -0.115, 1.665), (0.04, -0.175, 1.55), (0.085, -0.215, 1.38), (0.095, -0.24, 1.18), (0.085, -0.255, 1.0), (0.08, -0.262, 0.9)], 0.037, 4.2, HAIR, braid_w)
    out += [curve([(0.08, -0.262, 0.905), (0.082, -0.266, 0.86), (0.075, -0.262, 0.77)], [0.02, 0.03, 0.002], HAIR, braid_w, seg=8, n=5)]
    for z, r in ((1.615, 0.05), (0.905, 0.026)):
        out.append(tube([C((0.018 if z > 1.5 else 0.08, (-0.138 if z > 1.5 else -0.262) + s * 0.006, z + s * 0.014)) for s in (1, 0, -1)], [r * 0.92, r, r * 0.92], BRONZE, braid_w, seg=10, n=2))
    side = plait([(0.07, 0.088, 1.812), (0.1, 0.035, 1.778), (0.098, -0.045, 1.72), (0.04, -0.115, 1.67)], 0.0115, 4, HAIR, 'head', n=16, seg=5)
    lock = curve([(0.068, 0.092, 1.81), (0.088, 0.088, 1.74), (0.084, 0.09, 1.66), (0.07, 0.1, 1.59)], [0.003, 0.011, 0.01, 0.001], HAIR, 'head', seg=5, n=8, flat=0.6)
    return out + both(side + [lock])


# ---------- áo ----------
PROF = [(1.0, 0.152, 0.12), (1.09, 0.117, 0.094), (1.18, 0.123, 0.1), (1.28, 0.15, 0.121), (1.38, 0.166, 0.121), (1.46, 0.156, 0.1), (1.51, 0.092, 0.08), (1.56, 0.064, 0.066)]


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


def skirt(mat, hem, grow, folds=9, depth=0.012, nu=36, nv=6):
    def fn(u, v):
        deg, h = u * 360, hem(u)
        z, a = 1.08 - v * (1.08 - h), math.radians(deg)
        fold = depth * math.sin(a * folds) * clamp((1.0 - z) / 0.4)
        return layer(deg, z, grow) + C((math.sin(a) * fold, math.cos(a) * fold, 0))
    return outward(grid(nu, nv, fn, mat, lambda u, v, p: skirt_weights(u * 360, p.z), closed=True))


def tassets(mat, trim, count, hem, grow, width, start=0, top=1.03, stud=None, tip=0.05):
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
        if stud:
            for z in (top - 0.1, (top + low) / 2):
                out.append(ellipsoid(layer(deg, z, grow + 0.006), (0.013, 0.013, 0.013), stud, skirt_weights(deg, z), seg=6, rings=4))
    return out


def short_cape(mat, hem, trim=None, spread=0.05, nu=18, nv=11, tatter=0.0):
    def fn(u, v):
        x = u * 2 - 1
        low = hem(x) + tatter * abs(math.sin(u * 23 + math.sin(u * 9) * 3))
        z = 1.505 - v * (1.505 - low)
        return C((x * (0.165 + spread * v ** 0.8), -0.115 - 0.13 * v ** 0.75 + 0.07 * x * x * (1 - v * 0.6) + 0.016 * math.sin(x * 11) * v, z + 0.012 * (1 - v) * (1 - x * x)))
    wt = lambda u, v, p: back_w(p)
    out = [outward(grid(nu, nv, fn, mat, wt))]
    if trim:
        push = lambda p: V(p) + C((0, -0.006, 0))
        out.append(outward(grid(nu, 1, lambda u, v: push(fn(u, 0.945 + 0.058 * v)), trim, wt)))
        out += [outward(grid(1, nv, lambda u, v, e=e: push(fn(abs(e - u * 0.045), v)), trim, wt)) for e in (0, 1)]
    return out


def mantle(mat, drop, tatter=0.0, nu=32, spread=0.225):
    """Cổ áo choàng phủ vai."""
    def fn(u, v):
        a = u * TAU
        rx, ry = 0.075 + (spread - 0.075) * v ** 0.7, 0.078 + 0.07 * v ** 0.8
        t = tatter * v * math.sin(u * 40 + math.sin(u * 9) * 3)
        return C((math.sin(a) * rx, math.cos(a) * ry - 0.012, 1.575 - (1.575 - drop - 0.035 * abs(math.cos(a))) * v ** 1.6 + t + 0.008 * math.sin(a * 9) * v))
    w = seg_weights(arm, SEGS, ['neck', 'chest', 'clav_R', 'clav_L'], 4)
    return outward(grid(nu, 6, fn, mat, lambda u, v, p: w(p), closed=True))


def lames(count, mat, trim, size, w0='clav_R', w1='arm_R', gem=None):
    """Giáp vai phiến úp chồng nhau."""
    out = []
    for i in range(count):
        c, tilt, k = V((0.2 + i * 0.03, -0.012, 1.468 - i * 0.046)), math.radians(14 + i * 22), size * (1 - i * 0.07)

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
    return grid(4, 5, fn, mat, w)


def wing(root, dirs, length, width, mat, w, bend=(0, 0, 0)):
    """Cánh: các phiến xòe quạt, phiến sau ngắn dần."""
    return [plume(tuple(r + i * o for r, o in zip(root, (0.004, -0.006, -0.012))), tuple(r + c * length * (1 - i * 0.13) for r, c in zip(root, d)), width * (1 - i * 0.05), mat, w, bend) for i, d in enumerate(dirs)]


def bracer(mat, trim, r=0.0):
    a, b = SEGS['fore_R']
    at = lambda t: a.lerp(b, t)
    out = [tube([at(0.12), at(0.5), at(0.92)], [0.06 + r, 0.055 + r, 0.043 + r], mat, 'fore_R', seg=12, n=4)]
    return out + [tube([at(t - 0.035), at(t), at(t + 0.035)], [q * 0.93, q, q * 0.93], trim, 'fore_R', seg=12, n=2) for t, q in ((0.13, 0.066 + r), (0.9, 0.049 + r))]


def greave(mat, trim, knee):
    shell = lambda off: lambda u, v: C((0.12 + math.sin((u - 0.5) * 2.5) * (0.082 - v * 0.014 + off), 0.006 + math.cos((u - 0.5) * 2.5) * (0.09 - v * 0.024 + off), 0.475 - v * 0.33 + 0.05 * (1 - abs(u * 2 - 1)) * (1 - v) ** 2))
    out = [grid(8, 5, shell(0), mat, 'shin_R'), tube([shell(0.002)(u / 8, 0) for u in range(9)], [0.007, 0.007], trim, 'shin_R', seg=5, n=12), tube([shell(0.002)(u / 8, 1) for u in range(9)], [0.006, 0.006], trim, 'shin_R', seg=5, n=12)]
    out.append(tube([shell(0.004)(0.5, v / 4) for v in range(5)], [0.008, 0.004], trim, 'shin_R', seg=5, n=6))
    return out + knee


Q0, Q1 = V((-0.02, -0.275, 1.03)), V((-0.185, -0.225, 1.53))


def quiver(shell, trim, shaft_mat, fletch, glow=None):
    up_ = (Q1 - Q0).normalized()
    out = [curve([Q0, Q0.lerp(Q1, 0.5), Q1], [0.046, 0.058, 0.07], shell, 'chest', seg=12, n=4)]
    for t, r in ((0.02, 0.05), (0.3, 0.058), (0.7, 0.068), (0.98, 0.076)):
        out.append(curve([Q0.lerp(Q1, t - 0.022), Q0.lerp(Q1, t), Q0.lerp(Q1, t + 0.022)], [r * 0.95, r, r * 0.95], trim, 'chest', seg=12, n=2))
    for i, (x, y, l) in enumerate(((0, 0, 0.26), (-0.038, 0.012, 0.22), (0.036, 0.02, 0.24), (0.006, -0.04, 0.19), (-0.026, 0.038, 0.28), (0.03, -0.024, 0.29), (-0.036, -0.026, 0.25))):
        s = Q1 + V((x, y, -0.02))
        d = (up_ + V((x * 2.2, y * 2, 0))).normalized()
        out.append(curve([s, s + d * l], [0.0065, 0.0065], shaft_mat, 'chest', seg=5, n=1))
        side = V((1, 0, 0)).cross(d).normalized()
        for q in (side, d.cross(side).normalized()):
            p0, p1 = s + d * l * 0.45, s + d * (l - 0.012)
            out.append(Part([C(p) for p in (p0 - q * 0.004, p0 + q * 0.004, p1 + q * 0.027, p1 + d * 0.016, p1 - q * 0.027)], [(0, 1, 2, 3, 4)], fletch[i % len(fletch)], 'chest'))
        if glow:
            out.append(ellipsoid(C(s + d * (l + 0.008)), (0.009, 0.009, 0.012), glow, 'chest', seg=6, rings=4))
    return out


def baldric(mat, buckle, off=0.022):
    """Đai chéo từ vai trái xuống hông phải, giữ ống tên."""
    pts = [bust(a, z, off) for a, z in ((-2.2, 1.44), (-1.0, 1.475), (-0.45, 1.4), (0.1, 1.28), (0.65, 1.16), (1.4, 1.08), (2.3, 1.06))]
    b = tube(pts, [0.02, 0.02], mat, W_T, seg=6, n=26, flat=0.35, up=(0, 1, 0))
    return [b, ellipsoid(bust(0.02, 1.3, off + 0.012), (0.028, 0.012, 0.028), buckle, 'chest', seg=8, rings=5)]


# ---------- giáp Thường: áo da thợ săn ----------
def armor_common():
    out = [outward(grid(24, 12, lambda u, v: bust(u * TAU, 1.0 + 0.555 * v, 0.004), MOSS, W_T, closed=True))]
    # Áo da bó, mép trên cong ngang ngực, có đường nẹp dọc.
    top = lambda a: 1.455 - 0.035 * max(0, math.cos(a)) ** 2 - 0.02 * max(0, -math.cos(a))
    out.append(outward(grid(28, 9, lambda u, v: bust(u * TAU, 1.02 + (top(u * TAU) - 1.02) * v, 0.013), TAN, W_T, closed=True)))
    out.append(tube([bust(i / 28 * TAU, top(i / 28 * TAU), 0.014) for i in range(29)], [0.0085, 0.0085], BRONZE, W_T, seg=5, n=36))
    # Giáp ngực đồng: một tấm cong, sống giữa, ba gờ chạm.
    plate = lambda off: lambda u, v: bust((u - 0.5) * 2.3, (1.415 - 0.03 * math.cos((u - 0.5) * 6.28)) - v * (0.115 + 0.075 * (1 - abs(u * 2 - 1)) ** 1.2), 0.02 + off + 0.006 * gauss(u - 0.5, 0.05))
    out.append(outward(grid(20, 6, plate(0), BRONZE, W_T)))
    out.append(tube([plate(0.001)(u / 20, 1) for u in range(21)], [0.008, 0.008], HIDE, W_T, seg=5, n=26))
    for k in (0.32, 0.62):
        out.append(tube([plate(0.002)(0.08 + u / 14 * 0.84, k) for u in range(15)], [0.002, 0.006, 0.002], BRONZE, W_T, seg=4, n=18))
    for a, z in ((0.0, 1.2), (0.0, 1.15), (0.0, 1.1)):  # dây buộc trước bụng
        out.append(tube([bust(a - 0.2, z + 0.012, 0.016), bust(a, z, 0.022), bust(a + 0.2, z + 0.012, 0.016)], [0.0055, 0.0055], HIDE, W_T, seg=4, n=4))
        out.append(tube([bust(a + 0.2, z - 0.012, 0.016), bust(a, z, 0.022), bust(a - 0.2, z - 0.012, 0.016)], [0.0055, 0.0055], HIDE, W_T, seg=4, n=4))
    out += baldric(HIDE, BRONZE)
    out += belt(HIDE, BRONZE, -0.012) + [pouch(0.15, 0.05, 0.985, 0.85), pouch(-0.165, -0.02, 0.99, 0.7)]
    out.append(skirt(MOSS, lambda u: 0.63 + 0.02 * math.sin(u * 50), 0.006))
    out += tassets(TAN, BRONZE, 12, lambda d: 0.7 - 0.02 * math.cos(math.radians(d) * 2), 0.032, 13.5, start=15, stud=BRONZE)
    out += short_cape(MOSS, lambda x: 0.7 - 0.05 * (1 - x * x), tatter=0.05)
    out.append(mantle(MOSS, 1.42, 0.012))
    out.append(ellipsoid(C((0.085, 0.108, 1.475)), (0.02, 0.012, 0.02), BRONZE, 'chest', seg=8, rings=5))
    out += lames(3, TAN, BRONZE, 1.0)
    out += [p.mirrored() for p in lames(2, TAN, BRONZE, 0.86)]
    out += both(bracer(TAN, BRONZE))
    out += both(greave(BRONZE, HIDE, [ball((0.117, 0.092, 0.505), (0.045, 0.028, 0.05), BRONZE, 'shin_R', seg=10, rings=6)]))
    out += quiver(TAN, BRONZE, WOOD, [FEATHER, MOSS])
    # Vòng trán đồng có mũi nhọn giữa.
    ring = lambda deg, r=0.0: (math.sin(math.radians(deg)) * (0.098 + r), HC[1] - 0.01 + math.cos(math.radians(deg)) * (0.121 + r), 1.806 + 0.012 * math.cos(math.radians(deg)))
    out.append(tube([C(ring(i * 24, 0.003)) for i in range(16)], [0.0085, 0.0085], BRONZE, 'head', seg=5, n=30, flat=0.8))
    out += [plume((0, 0.112, 1.8), (0, 0.112, 1.872), 0.017, BRONZE, 'head'), ellipsoid(C((0, 0.119, 1.822)), (0.009, 0.007, 0.012), GEM, 'head', seg=6, rings=4)]
    return out


# ---------- giáp Huyền Thoại: Nữ Thần Săn ----------
def armor_legend():
    out = [outward(grid(24, 12, lambda u, v: bust(u * TAU, 1.0 + 0.555 * v, 0.004), EMERALD, W_T, closed=True))]
    top = lambda a: 1.462 - 0.03 * max(0, math.cos(a)) ** 2
    out.append(outward(grid(32, 10, lambda u, v: bust(u * TAU, 1.1 + (top(u * TAU) - 1.1) * v, 0.016), GOLD, W_T, closed=True)))
    out.append(tube([bust(i / 32 * TAU, top(i / 32 * TAU), 0.018) for i in range(33)], [0.01, 0.01], BRONZE, W_T, seg=5, n=40))
    # Đôi cánh chạm nổi trên giáp ngực, viên ngọc lá ở giữa.
    for k in (1, -1):
        for i in range(4):
            pts = [bust(k * a, z, 0.021) for a, z in ((0.1, 1.315 - i * 0.02), (0.5, 1.36 - i * 0.032), (1.0 - i * 0.1, 1.415 - i * 0.045))]
            out.append(tube(pts, [0.012, 0.013, 0.001], BRONZE if i % 2 else GOLD, W_T, seg=5, n=8, flat=0.6))
    out.append(ellipsoid(bust(0, 1.315, 0.03), (0.026, 0.016, 0.036), GEM, 'chest', seg=8, rings=6))
    out += [plume(tuple(-c for c in bust(0, 1.29, 0.02)[:2]) + (1.27,), tuple(-c for c in bust(0, 1.15, 0.03)[:2]) + (1.13,), 0.03, GOLD, 'spine')]
    out += baldric(HIDE, GEM, 0.027)
    out += belt(GOLD, GOLD, 0.0) + [ellipsoid(C((0, 0.162, 1.05)), (0.026, 0.014, 0.026), GEM, 'hips', seg=8, rings=5)]
    out.append(skirt(EMERALD, lambda u: 0.56 + 0.05 * abs(math.sin(u * TAU * 2)), 0.006))
    out += tassets(HIDE, GOLD, 10, lambda d: 0.64, 0.03, 15, start=18)
    out += tassets(GOLD, BRONZE, 8, lambda d: 0.79, 0.05, 14, start=22.5, tip=0.06)
    # Vạt giữa dài mang ấn lá phát sáng.
    flap = lambda off: lambda u, v: layer((u * 2 - 1) * 15, 1.02 - v * (0.56 - 0.08 * (1 - abs(u * 2 - 1))), 0.062 + off)
    fw = lambda u, v, p: skirt_weights((u * 2 - 1) * 15, p.z)
    out.append(outward(grid(4, 8, flap(0), EMERALD, fw)))
    out.append(outward(grid(4, 1, lambda u, v: flap(0.006)(u, 0.93 + 0.075 * v), GOLD, fw)))
    out += [outward(grid(1, 8, lambda u, v, e=e: flap(0.006)(abs(e - u * 0.12), v), GOLD, fw)) for e in (0, 1)]
    for i in range(3):
        z, p = 0.88 - i * 0.125, layer(0, 0.88 - i * 0.125, 0.074)
        out.append(Part([p + C((dx, 0, dz)) for dx, dz in ((0, 0.04), (0.016, 0), (0, -0.04), (-0.016, 0))], [(0, 1, 2, 3)], LEAF, skirt_weights(0, z)))
    out += short_cape(EMERALD, lambda x: 0.5 + 0.17 * gauss(x, 0.2) - 0.06 * (1 - x * x), trim=GOLD, spread=0.09)
    out.append(mantle(EMERALD, 1.43))
    pad = lames(3, GOLD, BRONZE, 1.1)
    pad += wing((0.225, -0.035, 1.51), [(0.42, -0.42, 0.95), (0.62, -0.46, 0.72), (0.78, -0.48, 0.46), (0.86, -0.46, 0.2)], 0.3, 0.034, GOLD, 'clav_R', (0.02, 0, 0.035))
    pad.append(ellipsoid(C((0.235, 0.07, 1.5)), (0.018, 0.014, 0.022), GEM, 'clav_R', seg=7, rings=5))
    out += both(pad)
    arm_ = bracer(GOLD, BRONZE, 0.003)
    arm_ += wing((0.47, -0.045, 1.215), [(-0.1, -0.5, 0.85), (0.1, -0.6, 0.62)], 0.15, 0.02, GOLD, 'fore_R')
    out += both(arm_)
    knee = [ball((0.117, 0.092, 0.51), (0.047, 0.03, 0.056), GOLD, 'shin_R', seg=10, rings=6), ellipsoid(C((0.117, 0.122, 0.51)), (0.012, 0.008, 0.017), GEM, 'shin_R', seg=6, rings=4)]
    knee += wing((0.19, 0.0, 0.46), [(0.3, -0.5, 0.9), (0.42, -0.62, 0.62), (0.45, -0.7, 0.3)], 0.14, 0.022, GOLD, 'shin_R')
    out += both(greave(GOLD, BRONZE, knee))
    out += quiver(EMERALD, GOLD, GOLD, [FEATHER], LEAF)
    # Mũ cánh: vành trán ôm hai bên thái dương, cánh vút ra sau.
    ring = lambda deg, r=0.0, dz=0.0: C((math.sin(math.radians(deg)) * (0.1 + r), HC[1] - 0.01 + math.cos(math.radians(deg)) * (0.123 + r), 1.802 + dz + 0.012 * math.cos(math.radians(deg))))
    brow = lambda u, v: ring((u * 2 - 1) * 112, 0.006 - 0.012 * (v - 0.5) ** 2, -0.02 + v * (0.045 + 0.05 * gauss(u * 2 - 1, 0.22)))
    out.append(outward(grid(20, 3, brow, GOLD, 'head')))
    out += [tube([brow(u / 20, e) for u in range(21)], [0.0055, 0.0055], BRONZE, 'head', seg=5, n=26) for e in (0, 1)]
    out.append(ellipsoid(ring(0, 0.009, 0.012), (0.013, 0.009, 0.019), GEM, 'head', seg=7, rings=5))
    helm = wing((0.102, 0.03, 1.81), [(0.3, -0.62, 0.86), (0.34, -0.8, 0.62), (0.36, -0.92, 0.36), (0.34, -0.95, 0.1)], 0.27, 0.029, GOLD, 'head', (0.03, 0, 0.02))
    helm += [plume((0.098, 0.055, 1.79), (0.082, 0.085, 1.66), 0.021, GOLD, 'head', (0.008, 0.01, 0))]  # che má
    helm.append(ellipsoid(C((0.11, 0.032, 1.805)), (0.011, 0.02, 0.02), BRONZE, 'head', seg=8, rings=5))
    return out + both(helm)


# ---------- cung, tên, lao ----------
def string(limb, mat, r):
    out = []
    for k in (1, -1):
        tip, mid = wp((0, limb[-2][1] - 0.012, limb[-2][2] * k)), wp((0, -0.16, 0))
        out.append(tube([tip, tip.lerp(mid, 0.5), mid], [r, r], mat, lambda u, v, p: {'weapon': 1.0} if v < 0.1 else {'nock': 1.0} if v > 0.9 else {'weapon': 1 - v, 'nock': v}, seg=4, n=2))
    return out


def arrow(shaft_mat, head, fletch):
    S = lambda f, x=0, u=0: wp((x, -0.16 + f, u))
    out = [tube([S(0), S(0.76)], [0.0072, 0.0072], shaft_mat, 'arrow', seg=6, n=1), tube([S(0.73), S(0.765), S(0.79), S(0.89)], [0.008, 0.012, 0.026, 0.001], head, 'arrow', seg=4, n=5)]
    return out + [Part([S(0.02, x * 0.006, u * 0.006), S(0.19, x * 0.006, u * 0.006), S(0.15, x * 0.032, u * 0.032), S(0.0, x * 0.036, u * 0.036)], [(0, 1, 2, 3)], fletch, 'arrow') for x, u in ((1, 0), (-0.5, 0.87), (-0.5, -0.87))]


def lance(shaft_mat, head, trim, ribbon):
    L = lambda f, x=0, u=0: C((-0.625 + x, 0.015 + f, 1.045 + u))
    out = [tube([L(-0.78), L(0), L(0.78)], [0.011, 0.0155, 0.013], shaft_mat, 'lance', seg=7, n=4)]
    out += [tube([L(f - 0.016), L(f), L(f + 0.016)], [r * 0.85, r, r * 0.85], trim, 'lance', seg=8, n=2) for f, r in ((-0.6, 0.02), (-0.1, 0.021), (0.1, 0.021), (0.74, 0.024))]
    # Mũi lá dài hai mặt, có sống.
    prof = [(0.76, 0.016), (0.83, 0.05), (0.9, 0.044), (1.0, 0.028), (1.14, 0.0)]
    verts = [q for f, w in prof for q in (L(f, 0, w), L(f, 0.011 * (w > 0), 0), L(f, 0, -w), L(f, -0.011 * (w > 0), 0))]
    out.append(Part(verts, [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(4) for j in range(4)], head, 'lance'))
    for x, u in ((1, 0), (-0.5, 0.87), (-0.5, -0.87)):
        out.append(Part([L(-0.62, x * 0.012, u * 0.012), L(-0.78, x * 0.012, u * 0.012), L(-0.82, x * 0.05, u * 0.05), L(-0.68, x * 0.046, u * 0.046)], [(0, 1, 2, 3)], ribbon, 'lance'))
    return out


def grip(mat, trim):
    out = [shaft([(0, -0.004, -0.09), (0, 0.0, 0), (0, -0.004, 0.09)], [0.024, 0.021, 0.024], mat, seg=8, n=4)]
    return out + [shaft([(0, 0, z - 0.012), (0, 0, z), (0, 0, z + 0.012)], [0.026, 0.03, 0.026], trim, seg=8, n=2) for z in (-0.1, 0.1)]


def bow_common():
    limb = [(0, 0.0, 0.0), (0, 0.02, 0.12), (0, 0.085, 0.36), (0, 0.045, 0.62), (0, -0.09, 0.8), (0, -0.06, 0.92)]
    out = grip(HIDE, BRONZE) + string(limb, CORD, 0.0038)
    for k in (1, -1):
        out.append(shaft([(x, f, u * k) for x, f, u in limb], [0.021, 0.025, 0.026, 0.021, 0.014, 0.004], WOOD, seg=8, n=16, flat=0.75))
        out.append(shaft([(x, f + 0.016, u * k) for x, f, u in limb[1:5]], [0.008, 0.013, 0.011, 0.004], TAN, seg=5, n=10))  # lớp gân ốp lưng cung
        for i, r in ((0.3, 0.031), (0.56, 0.027)):
            f = 0.075 if i < 0.5 else 0.06
            out.append(shaft([(0, f, (i - 0.03) * k), (0, f + 0.004, i * k), (0, f, (i + 0.03) * k)], [r * 0.9, r, r * 0.9], HIDE, seg=8, n=2))
        out.append(shaft([(0, -0.072, 0.775 * k), (0, -0.094, 0.815 * k), (0, -0.062, 0.93 * k), (0, -0.035, 0.97 * k)], [0.016, 0.017, 0.01, 0.001], BRONZE, seg=7, n=5))
    return out + arrow(WOOD, STEEL, FEATHER) + lance(WOOD, STEEL, BRONZE, MOSS)


def bow_legend():
    limb = [(0, 0.0, 0.0), (0, 0.03, 0.14), (0, 0.125, 0.4), (0, 0.075, 0.7), (0, -0.1, 0.92), (0, -0.06, 1.07)]
    out = grip(EMERALD, GOLD) + string(limb, LEAF, 0.0058)
    curve_ = lib.bezier([V(p) for p in limb], 24)
    at = lambda t: curve_[round(t * 24)]
    for k in (1, -1):
        out.append(shaft([(x, f, u * k) for x, f, u in limb], [0.026, 0.032, 0.032, 0.025, 0.017, 0.004], GOLD, seg=8, n=20, flat=0.75))
        out.append(shaft([(x, f - 0.017, u * k) for x, f, u in limb[1:5]], [0.006, 0.011, 0.01, 0.004], LEAF, seg=5, n=14))  # mạch sáng dọc bụng cung
        # Cánh cung: phiến lông vàng xòe ra trước, ngắn dần về mút.
        for i, t in enumerate((0.2, 0.29, 0.38, 0.47, 0.56, 0.65)):
            p, l = at(t), 0.24 - i * 0.026
            a, b = (0.625, 0.015 + p.y, 1.045 + p.z * k), (0.625, 0.015 + p.y + l * 0.62, 1.045 + (p.z + l * 0.86) * k)
            for s in (1, -1):
                out.append(plume((a[0] + s * 0.012, a[1], a[2]), (b[0] + s * 0.03, b[1], b[2]), 0.034, GOLD, 'weapon', (0, 0.02, 0), 0.5))
        out.append(ellipsoid(wp((0, 0.03, 0.14 * k)), (0.03, 0.022, 0.03), GEM, 'weapon', seg=8, rings=5))
        out.append(shaft([(0, -0.08, 0.89 * k), (0, -0.108, 0.94 * k), (0, -0.05, 1.09 * k), (0, 0.02, 1.15 * k)], [0.02, 0.021, 0.013, 0.001], BRONZE, seg=7, n=6))
    return out + arrow(GOLD, LEAF, FEATHER) + lance(GOLD, LEAF, BRONZE, EMERALD)


def slim_export(path):
    """Như lib.export nhưng bỏ kênh của xương không có khung khóa và nén ảnh thêm, để file nằm trong hạn mức."""
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
        export_force_sampling=True, export_frame_range=False, export_optimize_animation_size=True,
        export_optimize_animation_keep_anim_armature=False,
        export_image_format='JPEG', export_image_quality=82, export_tangents=False,
        export_influence_nb=4, export_def_bones=False, export_morph=False,
        export_extras=False, export_cameras=False, export_lights=False)
    lib.pack(path)


lib.export = slim_export
finish({'body': solid(legs_fit() + arms_fit() + face() + hair()), 'armor0': solid(armor_common()), 'armor3': solid(armor_legend()), 'weapon0': solid(bow_common()), 'weapon3': solid(bow_legend())}, make_clips)
