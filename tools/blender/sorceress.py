"""NguyệtDạ, Phù Thủy. Bốn hình áo và trượng: 0 áo khởi đầu, 1 áo trùm lông vũ, 2 mũ rộng vành tà ngắn, 3 áo chầu trăng khuyết. Chạy: npm run models -- sorceress"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
import skeleton
# Pha lê có xương riêng để xoay và nhấp nhô giữa các nhánh trượng.
skeleton.JOINTS['crystal'] = ('weapon', (0.625, 0.015, 2.075), (0.625, 0.015, 2.275))
# Ống tay loe có xương riêng để luôn rủ xuống dù cẳng tay xoay hướng nào.
for s in 'RL':
    skeleton.JOINTS[f'sleeve_{s}'] = (f'fore_{s}', *skeleton.JOINTS[f'fore_{s}'][1:])
for n in ('crystal', 'sleeve_R', 'sleeve_L'):
    skeleton.SEGS[n] = tuple(skeleton.C(p) for p in skeleton.JOINTS[n][1:])
from kit import *
from sorceress_clips import make_clips

NAVY = material('navy', (0.012, 0.022, 0.095), (0.02, 0.036, 0.14), 0.82, bump='weave', scale=45, strength=0.25, edge=(0.12, 0.19, 0.4), edge_amt=0.35)
AZURE = material('azure', (0.026, 0.075, 0.22), (0.038, 0.11, 0.29), 0.75, bump='weave', scale=45, strength=0.25, edge=(0.2, 0.34, 0.58), edge_amt=0.4)
ICE = material('ice', (0.3, 0.42, 0.58), (0.2, 0.31, 0.48), 0.8, bump='weave', scale=50, strength=0.25)
SILVER = material('silver', (0.3, 0.33, 0.39), (0.15, 0.17, 0.22), 0.46, 0.85, bump='hammer', scale=50, strength=0.25, edge=(0.62, 0.66, 0.74), edge_amt=0.7, rough2=0.62)
SKIN = material('skin', (0.5, 0.3, 0.215), (0.44, 0.24, 0.17), 0.6, scale=130, strength=0.05, rough2=0.5)
LIP = material('lip', (0.3, 0.06, 0.06), (0.24, 0.045, 0.05), 0.4, strength=0.0)
EYE = material('eye', (0.5, 0.52, 0.55), (0.44, 0.46, 0.5), 0.2, strength=0.0)
IRIS = material('iris', (0.05, 0.22, 0.5), (0.03, 0.14, 0.36), 0.15, strength=0.0, glow=0.25)
BROW = material('brow', (0.05, 0.045, 0.06), (0.03, 0.03, 0.04), 0.8, strength=0.1)
HAIR = material('hair', (0.21, 0.225, 0.31), (0.1, 0.108, 0.165), 0.55, 0.3, bump='crack', scale=34, strength=0.5, edge=(0.36, 0.39, 0.5), edge_amt=0.6)
BOOT = material('boot', (0.075, 0.045, 0.034), (0.04, 0.025, 0.02), 0.6, bump='hammer', scale=60, strength=0.35, edge=(0.26, 0.16, 0.1), edge_amt=0.7)
NIGHT = material('night', (0.03, 0.012, 0.075), (0.045, 0.02, 0.11), 0.7, bump='weave', scale=45, strength=0.3, edge=(0.2, 0.13, 0.36), edge_amt=0.35)
DUSK = material('dusk', (0.085, 0.032, 0.17), (0.12, 0.05, 0.22), 0.7, bump='weave', scale=45, strength=0.3, edge=(0.34, 0.2, 0.5), edge_amt=0.35)
PLUME = material('plume', (0.13, 0.145, 0.19), (0.07, 0.08, 0.115), 0.7, 0.3, bump='crack', scale=40, strength=0.5, edge=(0.3, 0.33, 0.4), edge_amt=0.6)
OLDGOLD = material('oldgold', (0.42, 0.26, 0.09), (0.25, 0.14, 0.045), 0.42, 0.9, bump='hammer', scale=50, strength=0.25, edge=(0.72, 0.52, 0.24), edge_amt=0.7, rough2=0.58)
GLOVE = material('glove', (0.034, 0.027, 0.034), (0.02, 0.016, 0.022), 0.5, bump='hammer', scale=60, strength=0.3, edge=(0.15, 0.12, 0.13), edge_amt=0.5)
CRYSTAL = material('crystal', (0.5, 0.78, 1.0), (0.3, 0.6, 0.95), 0.15, strength=0.0, glow=0.35)
RUNE = material('rune', (0.7, 0.88, 1.0), (0.7, 0.88, 1.0), 0.4, strength=0.0, glow=1.0)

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
    """Tay trần tới khuỷu, găng da ôm cẳng tay; áo nào có ống thì phủ ra ngoài."""
    hand = arms()[7:13]
    for p in hand:
        p.mat = GLOVE
    upper = curve([(0.165, -0.01, 1.462), (0.23, -0.012, 1.425), (0.31, -0.022, 1.355), (0.4, -0.02, 1.27)], [0.058, 0.056, 0.048, 0.04], SKIN, W_ARM, seg=10, n=8)
    fore = curve([(0.375, -0.02, 1.295), (0.45, -0.008, 1.22), (0.52, 0.004, 1.15), (0.585, 0.01, 1.085)], [0.045, 0.049, 0.041, 0.032], GLOVE, W_ARM, seg=10, n=8)
    return both([upper, fore]) + hand + open_hand()


def sleeve(mat, trim, long=0.18, flare=0.05, drop=0.17, under=None):
    """Ống tay áo: vai tới khuỷu ôm vừa, từ khuỷu loe ra, mép dưới rủ nhọn."""
    out = [curve([(0.15, -0.01, 1.475), (0.24, -0.013, 1.42), (0.32, -0.02, 1.345), (0.4, -0.02, 1.27)], [0.075, 0.07, 0.06, 0.064], mat, W_ARM, seg=12, n=8, section=lambda a: 1 + 0.05 * math.sin(a * 4))]
    a, b = SEGS['fore_R']
    d = (b - a).normalized()
    hang = C((-0.7, 0, -0.7))  # phía dưới cẳng tay, nơi vải rủ xuống
    hang = (hang - d * hang.dot(d)).normalized()
    s = d.cross(hang).normalized()

    def bell(u, v, off=0.0):
        th = u * 2 * math.pi
        low = max(0, math.cos(th))
        r = 0.064 + flare * v ** 1.6 + off
        return a + d * (0.01 + v * long) + (hang * math.cos(th) + s * math.sin(th)) * r * (1 + 0.07 * math.cos(th * 6) * v) + hang * drop * v ** 1.8 * low ** 3 + d * 0.02 * v * low
    out.append(grid(18, 7, bell, mat, 'sleeve_R', closed=True))
    out.append(grid(18, 1, lambda u, v: bell(u, 0.86 + 0.145 * v, 0.006), trim, 'sleeve_R', closed=True))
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
    out = [ellipsoid(h + y * 0.045, (0.017, 0.04, 0.05), GLOVE, 'hand_L', seg=8, rings=6, rot=Matrix((n, ax, y)).transposed())]
    for i in range(4):
        k = i - 1.5
        r = h + y * 0.08 + ax * k * 0.02
        L = 0.085 - abs(i - 2) * 0.01
        out.append(tube([r, r + y * L * 0.5 + ax * k * 0.007 + n * 0.004, r + y * L + ax * k * 0.013 + n * 0.018], [0.0115, 0.0105, 0.005], GLOVE, 'hand_L', seg=5, n=3))
    out.append(tube([h + y * 0.025 + ax * 0.03, h + y * 0.055 + ax * 0.062 + n * 0.012, h + y * 0.09 + ax * 0.072 + n * 0.02], [0.014, 0.012, 0.006], GLOVE, 'hand_L', seg=5, n=3))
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
    out = [grid(26, 24, fn, SKIN, 'head'), curve([(0, 0.0, 1.47), (0, 0.004, 1.56), (0, 0.022, 1.66)], [0.075, 0.05, 0.052], SKIN, W_TORSO, seg=12, n=5)]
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
def cape_w(p):
    """Trọng số chuỗi áo choàng cho mọi thứ rủ sau lưng (tóc, áo choàng) để bay cùng nhau."""
    if p.z > 1.62:
        return {'head': 1.0}
    if p.z > 1.44:
        k = (p.z - 1.44) / 0.18
        return {'chest': 1 - k, 'head': k}
    x = max(0, min(2.999, (CAPE_Z[0] - p.z) / 0.36))
    j, f = int(x), x - int(x)
    top = max(0, 1 - x * 3)
    near = sorted((abs(c * (1 + x * 0.15) + p.x), i) for i, c in enumerate(CAPE))[:2]
    s = near[1][0] / max(1e-6, near[0][0] + near[1][0])
    out = {'chest': top} if top else {}
    for (_, i), w in zip(near, (s, 1 - s)):
        up = max(0, f - 0.5) if j < 2 else 0
        for jj, ww in ((j, 1 - up), (j + 1, up)):
            if w * ww * (1 - top) > 0.01:
                out[f'cape{i}_{jj}'] = w * ww * (1 - top)
    return dict(sorted(out.items(), key=lambda kv: -kv[1])[:4])


cape_w.by_point = True


def skullcap():
    """Nền tóc ôm sọ, rẽ ngôi giữa, chừa mặt."""
    def cap(u, v):
        a = (u - 0.5) * 2 * math.pi  # 0 = sau gáy
        front = clamp((abs(a) - 1.7) / 0.75)
        t = v * (2.2 - 1.2 * front)
        w = 1 + 0.03 * math.sin(a * 13 + v * 2) * clamp(v * 3)
        part = -0.012 * gauss(math.sin(t) * math.sin(a), 0.12) * clamp(math.cos(a + math.pi))
        return C((math.sin(a) * math.sin(t) * 0.1 * w, HC[1] - 0.012 - math.cos(a) * math.sin(t) * 0.12 * w, HC[2] + 0.005 + math.cos(t) * 0.126 * w + part))
    return outward(grid(28, 8, cap, HAIR, 'head', closed=True))


def front(p):
    k = clamp((p.z - 1.5) / 0.14)
    return {'head': k, 'chest': 1 - k}


front.by_point = True


def locks_front():
    """Lọn mái rẽ ngôi ôm hai bên mặt, dài ngắn lệch nhau."""
    out = [skullcap()]
    for k, lean in ((1, 0.0), (-1, 0.03)):
        for pts, rad in (
            ([(0.012, 0.105, 1.852), (0.06, 0.112, 1.8), (0.096, 0.082, 1.71), (0.098, 0.082, 1.6), (0.088, 0.132, 1.48), (0.1, 0.158, 1.34 + lean), (0.076, 0.148, 1.2 + lean)], [0.006, 0.021, 0.022, 0.021, 0.024, 0.018, 0.002]),
            ([(0.01, 0.085, 1.862), (0.075, 0.075, 1.818), (0.108, 0.035, 1.72), (0.112, 0.03, 1.6), (0.12, 0.062, 1.47), (0.115, 0.1, 1.36 - lean)], [0.006, 0.026, 0.026, 0.024, 0.02, 0.002]),
            ([(0.008, 0.112, 1.846), (0.045, 0.128, 1.808), (0.078, 0.112, 1.75), (0.088, 0.108, 1.69 - lean)], [0.004, 0.012, 0.011, 0.001])):
            out.append(curve([(k * x, y, z) for x, y, z in pts], rad, HAIR, front, seg=6, n=11, flat=0.55))
    return out


def hair_back(wild=1.0, hem=0.98):
    """Chùm tóc chải từ ngôi giữa qua đỉnh đầu rồi đổ xuống lưng: ba tầng lọn lệch hướng, ngọn chẻ."""
    out = []
    def on(phi, beta, r=1.03):
        """Điểm trên sọ: phi lệch sang bên, beta từ trán (dương) vòng qua đỉnh ra gáy (âm)."""
        p, b = math.radians(phi), math.radians(beta)
        return (math.sin(p) * 0.1 * r, 0.018 + math.cos(p) * math.sin(b) * 0.12 * r, 1.74 + math.cos(p) * math.cos(b) * 0.126 * r)
    for k in (1, -1):  # tóc chải ngược từ trán qua đỉnh ra gáy, gợn lệch nhau: nhìn từ sau thấy đường chải chứ không thấy quả cầu
        for i in range(6):
            phi = 6 + i * 13.5
            way = [on(k * (phi + 4 * math.sin(n * 1.7 + i * 2.1)), b, 1.02 + 0.03 * math.sin(n * 2 + i)) for n, b in enumerate((48 - i * 3, 15, -20, -58, -95))]
            low = way[-1]
            out.append(curve(way + [(low[0] * 0.9, low[1] - 0.035, 1.58 - 0.03 * (i % 3))], [0.008, 0.0185, 0.021, 0.022, 0.021, 0.003], HAIR, cape_w, seg=5, n=10, flat=0.42, up=(k, 0, 0) if i > 3 else (0, 0, 1)))
    for i, x in enumerate((-4, 4, -3, 3, -2, 2, -1, 1, 0, -2.5, 2.5)):
        top = i >= 9  # hai lọn trên cùng ngắn, vắt chéo
        L = (1.24 if top else hem) + abs(x) * 0.06 + 0.05 * math.sin(i * 2.3) * wild
        kk = 0.014 * (i % 3) + (0.03 if top else 0)
        sway = 0.03 * math.sin(i * 1.9 + 0.6) * wild
        out.append(curve([(x * 0.018, -0.085 + abs(x) * 0.012, 1.8 - abs(x) * 0.02), (x * 0.026, -0.135 + abs(x) * 0.013, 1.63), (x * 0.033 + sway, -0.195 - kk, 1.46), (x * 0.037 - sway, -0.24 - kk, 1.45 - (1.45 - L) * 0.45), (x * 0.03 + sway * 1.4, -0.272 - kk, L)],
                         [0.006, 0.03, 0.034, 0.028, 0.002], HAIR, cape_w, seg=6, n=9, flat=0.55, up=(0, 1, 0)))
    return out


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
    out.append(ellipsoid(bust(0, 1.375, 0.02), (0.022, 0.014, 0.034), CRYSTAL, 'chest', seg=6, rings=4))

    def girdle(u, v):
        a = u * 2 * math.pi
        f = max(0, math.cos(a)) ** 6
        z = 1.125 + 0.055 * f - v * (0.06 + 0.13 * f)
        return bust(a, z, 0.03) if z > 1.1 else layer(math.degrees(a), z, 0.115)
    out.append(grid(20, 3, girdle, trim, w, closed=True))
    for k in (1, -1):  # hai đường chỉ bạc chạy từ yếm xuống đai
        out.append(tube([bust(k * a, z, 0.004) for a, z in ((0.75, 1.43), (0.55, 1.3), (0.34, 1.14))], [0.006, 0.006], trim, w, seg=4, n=6))
    zt = min(top, 1.585)
    out.append(tube([bust(i / 14 * 6.2832, zt, 0.004) for i in range(15)], [0.007, 0.007], trim, 'neck' if zt > 1.5 else w, seg=5, n=14))
    return out


def layer(deg, z, grow):
    """Mặt nền chung của mọi lớp váy: eo thắt, xòe dần theo chuỗi xương; grow tách các lớp."""
    a = math.radians(deg)
    if z > 0.98:
        k = (z - 0.98) / 0.12
        g = grow * (0.6 - 0.35 * k)
        return C((math.sin(a) * (0.175 - 0.052 * k + g), math.cos(a) * (0.14 - 0.042 * k + g), z))
    return C(coat_point(deg, z, grow * (0.6 + 0.4 * clamp((0.98 - z) / 0.2))))


def skirt_weights(deg, z):
    """Chuỗi vải cộng thêm chân: dưới gối vải đi theo cẳng chân nên chân không đâm thủng váy giữa hai chuỗi."""
    out = coat_weights(deg, z)
    a = math.radians(deg)
    c = math.cos(a)
    f = 0.9 * clamp((c - 0.05) / 0.5) if c > 0 else 0.75 * clamp((-c - 0.2) / 0.5)
    f *= clamp((0.98 - z) / 0.2) * (1 - 0.2 * clamp((0.5 - z) / 0.4))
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
        fold = depth * (math.sin(a * folds) + 0.5 * math.sin(a * folds * 1.7 + 1.3)) * clamp((1.02 - z) / 0.42)  # nếp lớn chen nếp nhỏ
        return layer(deg, z, grow) + C((math.sin(a) * fold, math.cos(a) * fold, 0))

    def fn(u, v):
        j = min(int(v * nv + 1e-6), nv - 1)
        z0, z1 = 1.1 - j * 0.1, hem(u) if j == nv - 1 else 1.0 - j * 0.1
        return at(u, z0 + (z1 - z0) * (v * nv - j))
    wt = lambda u, v, p: skirt_weights(a0 + (a1 - a0) * u, p.z)
    out = [outward(grid(nu, nv, fn, mat, wt))]
    if trim:
        out.append(strip(lambda u, v: at(u, hem(u) + trim * (1 - v)), wt, metal, nu, 1))
    if sides:
        for e in (0, 1):
            out.append(strip(fn, wt, metal, 1, nv, u0=e, u1=abs(e - sides), off=0.012))
    return out


zig = lambda n, hi, lo: lambda u: hi - (hi - lo) * (1 - abs((u * n) % 1 * 2 - 1))
swept = lambda low, high: lambda u: low + (high - low) * abs(u * 2 - 1) ** 2.4  # gấu dài sau, vén dần ra trước


def panel(mat, metal, low, wide=17, seal=RUNE, grow=0.04):
    """Vạt giữa nhọn đuôi, mang ấn chú phát sáng."""
    out = skirt(mat, -wide, wide, lambda u: low + 0.14 * abs(u * 2 - 1), grow, 0, 0, nu=6, nv=8, trim=0.04, sides=1 / 6, metal=metal)
    for i, s in enumerate((1.0, 0.8, 0.8)):
        z = 0.86 - i * 0.12
        if z < low + 0.14:
            break
        p = layer(0, z, grow) + C((0, 0.009, 0))
        out.append(Part([p + C((dx * s, 0, dz * s)) for dx, dz in ((0, 0.042), (0.017, 0), (0, -0.042), (-0.017, 0))], [(0, 1, 2, 3)], seal, skirt_weights(0, z)))
    return out


def robe_start():
    # Áo đi đường: tà xẻ trước, vén hai bên nên thấy giày và cẳng chân.
    out = skirt(NAVY, 42, 318, swept(0.33, 0.6), 0.02, 9, 0.02, nu=34, nv=8, trim=0.05, sides=1 / 34)
    out += skirt(AZURE, 56, 304, zig(5, 0.86, 0.72), 0.05, 6, 0.01, nu=30, nv=4, trim=0.035)
    return out + panel(AZURE, SILVER, 0.5, 20)


def robe_feather():
    # Áo trùm: tà lệch, dài một bên, hở hẳn chân phải; gấu xẻ như đuôi chim.
    ragged = lambda u: 0.24 + 0.3 * clamp((u - 0.55) / 0.45) + 0.07 * abs((u * 13) % 1 * 2 - 1)
    out = skirt(NAVY, 70, 385, ragged, 0.02, 11, 0.022, nu=52, nv=10)
    for i, (hem, grow) in enumerate(((0.52, 0.045), (0.72, 0.065))):  # hai tầng vải lông
        n = 11 - i
        out += skirt(AZURE if i else NAVY, 78, 372, lambda u, h=hem, n=n: h + 0.13 * abs((u * n) % 1 * 2 - 1) ** 0.8 + 0.12 * u, grow, 8, 0.008, nu=44, nv=5, trim=0.02)
    return out


def robe_witch():
    # Tà đuôi én: trước ngắn trên gối, sau dài; chân đi giày cao lộ hết.
    out = skirt(NAVY, 30, 330, lambda u: 0.24 + 0.44 * abs(u * 2 - 1) ** 1.3, 0.03, 9, 0.026, nu=36, nv=9, trim=0.035, sides=1 / 36, metal=OLDGOLD)
    out += skirt(AZURE, -46, 46, zig(3, 0.74, 0.6), 0.012, 9, 0.012, nu=18, nv=5, trim=0.03, metal=OLDGOLD)
    # Đai lệch hông và túi bùa.
    out += [tube([layer(d, 0.985 + 0.05 * math.sin(math.radians(d + 40)), 0.075) for d in range(0, 361, 24)], [0.02, 0.02], BOOT, 'hips', seg=6, n=26, flat=0.6)]
    out += [bevel_box(layer(96, 0.88, 0.1), (0.06, 0.08, 0.1), BOOT, skirt_weights(96, 0.88), b=0.3), ellipsoid(layer(-20, 1.0, 0.1), (0.03, 0.02, 0.034), CRYSTAL, 'hips', seg=6, rings=4)]
    return out


def robe_king():
    # Áo chầu: ba lớp dài quét đất, xẻ cao hai bên vạt giữa để lúc chạy vẫn thấy chân.
    out = skirt(NIGHT, 30, 330, lambda u: 0.14 + 0.34 * abs(u * 2 - 1) ** 2.2, 0.035, 11, 0.024, nu=40, nv=10, trim=0.07, sides=1 / 32, metal=OLDGOLD)
    out += skirt(DUSK, 44, 316, zig(7, 0.66, 0.46), 0.062, 7, 0.01, nu=42, nv=6, trim=0.04, metal=OLDGOLD)
    out += skirt(NIGHT, 60, 300, zig(5, 0.86, 0.74), 0.084, 5, 0.006, nu=30, nv=3, trim=0.03, metal=OLDGOLD)
    return out + panel(DUSK, OLDGOLD, 0.2, 16)


def mantle(mat, trim, hem=0.3, width=1.0, tails=0.16, nv=9):
    """Áo choàng lưng, gấu hai đuôi, viền kim loại."""
    def fn(u, v):
        x = u * 2 - 1
        low = hem + tails * gauss(x, 0.22) + 0.12 * abs(x) ** 3
        z = 1.47 - v * (1.47 - low)
        w = (0.15 + 0.15 * v ** 0.8) * width
        back = -0.125 - 0.3 * v ** 0.8 + 0.08 * x * x * (1 - v * 0.6)
        return C((x * w, back + (0.024 * math.sin(x * 11) + 0.01 * math.sin(x * 23 + 1)) * v, z))
    wt = lambda u, v, p: cape_w(p) if p.z < 1.44 else {'chest': 1.0}
    out = [outward(grid(20, nv, fn, mat, wt)), strip(fn, wt, trim, 20, 1, v0=0.955, v1=1.004)]
    return out + [strip(fn, wt, trim, 1, nv, u0=e, u1=abs(e - 0.045)) for e in (0, 1)]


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


def shoulders_feather():
    """Khăn vai kết lông vũ: ba hàng lông gối nhau, hàng dưới dài và xòe."""
    out = [cowl(NAVY, spread=0.23, drop=1.37, tatter=0.0, nu=28)]
    out[0] = outward(out[0])
    ws = seg_weights(arm, SEGS, ['chest', 'clav_R', 'clav_L', 'arm_R', 'arm_L'], 4)
    for row, (n, z, rad, L, mat) in enumerate(((20, 1.4, 0.225, 0.2, NAVY), (17, 1.45, 0.19, 0.24, PLUME), (13, 1.505, 0.14, 0.17, AZURE))):
        for i in range(n):
            a = (i + 0.5 * (row % 2)) / n * 2 * math.pi
            long = L * (1 + 0.22 * math.sin(i * 2.7 + row))
            wide = 1 + 0.35 * abs(math.sin(a))  # hai vai xòe rộng hơn ngực và lưng
            root = (math.sin(a) * rad, math.cos(a) * rad * 0.62 - 0.01, z)
            tip = (math.sin(a) * (rad + long * 0.62 * wide), math.cos(a) * (rad * 0.62 + long * 0.5) - 0.02, z - long * (0.95 - 0.35 * abs(math.sin(a))))
            out += petal(root, tip, 0.036, 0.02, mat, ws, rim=None)
    return out


def shoulders_witch():
    """Tay phồng xẻ múi, một bên đeo phiến giáp vàng."""
    out = both([curve([(0.15, -0.01, 1.47), (0.2, -0.012, 1.455), (0.265, -0.016, 1.4), (0.3, -0.018, 1.365)], [0.055, 0.1, 0.092, 0.052], AZURE, W_ARM, seg=16, n=8, section=lambda a: 1 + 0.1 * abs(math.sin(a * 4))),
                curve([(0.29, -0.017, 1.373), (0.312, -0.018, 1.352)], [0.056, 0.056], OLDGOLD, 'arm_R', seg=12, n=1)])
    out += petal((-0.1, -0.01, 1.5), (-0.36, -0.03, 1.45), 0.1, 0.08, OLDGOLD, {'clav_L': 0.6, 'arm_L': 0.4}, rim=OLDGOLD)
    return out + petal((-0.12, -0.01, 1.45), (-0.38, -0.03, 1.35), 0.09, 0.07, OLDGOLD, {'clav_L': 0.4, 'arm_L': 0.6}, rim=OLDGOLD)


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


def deep_hood():
    out = hood(NAVY, peak=0.09, inner=SHADOW)
    outward(out[0])
    # Viền bạc quanh miệng mũ, giọt pha lê giữa trán, hai chùm lông mang tai.
    rim = [C((math.sin(a) * 0.12, 0.118 + 0.03 * max(0, -math.cos(a)), 1.735 + math.cos(a) * 0.16 + 0.045 * max(0, math.cos(a)) ** 6)) for a in [i / 24 * 2 * math.pi for i in range(25)]]
    out.append(tube(rim, [0.009, 0.009], SILVER, 'head', seg=5, n=32))
    out.append(ellipsoid(C((0, 0.128, 1.925)), (0.014, 0.012, 0.026), CRYSTAL, 'head', seg=6, rings=4))
    side = []
    for i in range(4):
        side += petal((0.13, 0.02 - i * 0.03, 1.8 - i * 0.02), (0.2 + i * 0.012, -0.1 - i * 0.045, 1.99 - i * 0.07), 0.024, 0.012, SILVER if i % 2 else AZURE, 'head', rim=None)
    return out + both(side)


def witch_hat():
    """Mũ rộng vành ngả ra sau cho máy quay còn thấy mặt, chóp gãy, đai vàng cài pha lê."""
    tilt = rot('X', -16)  # góc âm: ngả ra sau
    at = lambda p: C((0, -0.02, 1.832)) + tilt @ C(p)

    def brim(u, v):
        a = u * 2 * math.pi
        c, s = math.cos(a), math.sin(a)
        far = 0.35 - 0.18 * max(0, c) ** 1.2  # trước ngắn, hai bên và sau rộng
        r = 0.1 + (far - 0.1) * v
        return at((s * r, c * (r + 0.012), 0.035 * v * v * (0.6 + 1.4 * max(0, c)) - 0.06 * v ** 2 * max(0, -c) + 0.018 * v * math.sin(a * 3 + 0.5)))
    out = [grid(36, 5, brim, NAVY, 'head', closed=True), tube([V(brim(i / 36, 1)) for i in range(37)], [0.008, 0.008], OLDGOLD, 'head', seg=4, n=54)]
    out.append(tube([at(p) for p in ((0, 0, -0.03), (0, 0, 0.05), (0, -0.02, 0.17), (0.02, -0.08, 0.28), (0.05, -0.19, 0.34), (0.06, -0.29, 0.29))], [0.118, 0.108, 0.078, 0.052, 0.028, 0.004], NAVY, 'head', seg=16, n=16, section=lambda a: 1 + 0.03 * math.sin(a * 5)))
    out.append(tube([at((0, 0, 0.004)), at((0, -0.003, 0.05))], [0.119, 0.113], OLDGOLD, 'head', seg=18, n=1))
    out.append(ellipsoid(at((0, 0.124, 0.03)), (0.018, 0.012, 0.026), CRYSTAL, 'head', seg=6, rings=4))
    out += [petal_free for petal_free in petal(tuple((0.09, -0.02, 1.87)), (0.24, -0.26, 2.06), 0.034, 0.03, AZURE, 'head', rim=None)]
    out.append(ellipsoid(at((0.06, -0.3, 0.27)), (0.014, 0.014, 0.024), CRYSTAL, 'head', seg=6, rings=4))
    return out


def crown(metal=OLDGOLD):
    ring = lambda deg, r=0.0: (math.sin(math.radians(deg)) * (0.106 + r), HC[1] - 0.004 + math.cos(math.radians(deg)) * (0.124 + r), 1.812 + 0.016 * math.cos(math.radians(deg)))
    out = [tube([C(ring(i * 30, 0.004)) for i in range(13)], [0.009, 0.009], metal, 'head', seg=5, n=24)]
    for deg, h in ((0, 0.21), (24, 0.14), (-24, 0.14), (48, 0.1), (-48, 0.1), (72, 0.07), (-72, 0.07)):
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


def staff_start():
    """Gậy gỗ đẽo tay, ba rễ quắp một viên pha lê thô."""
    out = pole(WOOD, SILVER, 0.86, (-0.2, 0.17, 0.72))
    for i in range(3):
        a = i / 3 * 6.2832 + 0.4
        s, c = math.sin(a), math.cos(a)
        out.append(shaft([(0, 0, 0.8), (s * 0.055, c * 0.055, 0.88), (s * 0.075, c * 0.075, 1.0), (s * 0.03, c * 0.03, 1.12)], [0.022, 0.018, 0.012, 0.002], WOOD, seg=6, n=8))
    out += [shaft([(math.sin(t * 1.1) * 0.022, math.cos(t * 1.1) * 0.022, 0.26 + t * 0.022) for t in range(10)], [0.007, 0.007], BOOT, seg=4, n=22)]
    return out + [gem(1.03, 0.115, 0.045, 'crystal')]


def staff_crook():
    """Gậy móc của người chăn chiên, đèn pha lê treo trong vòng xoắn."""
    out = pole(GLOVE, SILVER, 0.9)
    hook = [(0, 0, 0.86)] + [(0, 0.17 * math.cos(math.radians(d)) * k, 1.1 + 0.19 * math.sin(math.radians(d)) * k) for d, k in ((215, 1.12), (180, 1.05), (135, 1.02), (90, 1), (45, 1), (0, 0.98), (-45, 0.86), (-85, 0.62))]
    out.append(shaft(hook, [0.022, 0.024, 0.022, 0.018, 0.014, 0.004], SILVER, seg=7, n=30))
    for d in (150, 110, 70, 30):  # lông thép dựng trên lưng móc
        a = math.radians(d)
        out.append(shaft([(0, 0.17 * math.cos(a), 1.1 + 0.19 * math.sin(a)), (0, 0.25 * math.cos(a + 0.18), 1.1 + 0.29 * math.sin(a + 0.18))], [0.013, 0.001], SILVER, seg=5, n=2))
    for x, y in ((0.05, 0), (-0.05, 0), (0, 0.05), (0, -0.05)):
        out.append(shaft([(0, 0, 1.22), (x, y, 1.17), (x, y, 1.04), (0, 0, 0.99)], [0.006, 0.006], SILVER, seg=4, n=8))
    return out + [gem(1.105, 0.075, 0.034, 'crystal')]


def staff_fork():
    """Chạc ba nhọn như móng rồng, mảnh pha lê bay vòng quanh lõi."""
    out = pole(WOOD, OLDGOLD, 0.78)
    for i, h in enumerate((1.46, 1.3, 1.3)):
        a = i / 3 * 6.2832
        s, c = math.sin(a), math.cos(a)
        out.append(shaft([(0, 0, 0.74), (s * 0.1, c * 0.1, 0.8), (s * 0.15, c * 0.15, 0.95), (s * 0.12, c * 0.12, h - 0.2), (s * 0.17, c * 0.17, h)], [0.024, 0.026, 0.024, 0.016, 0.001], OLDGOLD, seg=6, n=12))
        out.append(shaft([(s * 0.148, c * 0.148, 0.93), (s * 0.23, c * 0.23, 0.92), (s * 0.27, c * 0.27, 1.0)], [0.014, 0.01, 0.001], OLDGOLD, seg=5, n=4))
    out.append(gem(1.06, 0.12, 0.05, 'crystal'))
    for i in range(6):
        a = i / 6 * 6.2832
        out.append(gem(1.06 + 0.09 * math.sin(a * 2), 0.05, 0.017, 'crystal', math.sin(a) * 0.1, math.cos(a) * 0.1))
    return out


def staff_moon():
    out = pole(GLOVE, OLDGOLD)
    out.append(shaft([(math.sin(t * 0.9) * 0.021, math.cos(t * 0.9) * 0.021, 0.2 + t * 0.022) for t in range(16)], [0.005, 0.005], OLDGOLD, seg=3, n=26))
    # Vầng trăng lớn ôm pha lê, tia nhỏ dựng quanh vành.
    for k in (1, -1):
        out.append(shaft([(0, 0, 0.74), (0, k * 0.13, 0.8), (0, k * 0.23, 0.98), (0, k * 0.21, 1.22), (0, k * 0.08, 1.45)], [0.022, 0.027, 0.028, 0.019, 0.002], OLDGOLD, seg=6, n=14))
        for y, z, dy, dz in ((0.17, 0.86, 0.08, -0.03), (0.235, 1.0, 0.11, 0.02), (0.225, 1.16, 0.1, 0.08)):
            out.append(shaft([(0, k * y, z), (0, k * (y + dy), z + dz)], [0.013, 0.001], OLDGOLD, seg=5, n=2))
        out.append(shaft([(0, 0, 0.75), (k * 0.07, 0, 0.8), (k * 0.1, 0, 0.92), (k * 0.075, 0, 1.03)], [0.014, 0.014, 0.011, 0.002], OLDGOLD, seg=5, n=6))
    out.append(gem(1.1, 0.2, 0.068, 'crystal'))
    for i in range(3):
        a = i / 3 * 6.2832
        out.append(gem(1.08 + 0.05 * math.sin(a), 0.05, 0.018, 'crystal', math.sin(a) * 0.13, math.cos(a) * 0.13))
    return out


def slim_export(path):
    """Như lib.export nhưng bỏ kênh của xương không có khung khóa và nén ảnh thêm, để file nằm trong hạn mức."""
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
        export_force_sampling=True, export_frame_range=False, export_optimize_animation_size=True,
        export_optimize_animation_keep_anim_armature=False,
        export_image_format='JPEG', export_image_quality=70, export_tangents=False,
        export_influence_nb=4, export_def_bones=False, export_morph=False,
        export_extras=False, export_cameras=False, export_lights=False)
    lib.pack(path)  # trọng số, UV, góc xoay về số nguyên


lib.export = slim_export
body = legs_slim() + arms_bare() + face() + locks_front()
SUITS = {
    0: (robe_torso() + robe_start() + mantle(NAVY, SILVER, hem=0.72, width=0.85, tails=0.0, nv=7) + sleeve(NAVY, SILVER, 0.16, 0.035, 0.1) + shoulders_start() + circlet() + hair_back(), staff_start()),
    1: (robe_torso(NAVY) + robe_feather() + sleeve(NAVY, SILVER, 0.2, 0.06, 0.24, under=ICE) + shoulders_feather() + deep_hood(), staff_crook()),
    2: (robe_torso(NAVY, OLDGOLD, top=1.44, gorgeted=False) + robe_witch() + mantle(NAVY, OLDGOLD, hem=0.5, width=0.7, tails=0.3, nv=8) + bracers(OLDGOLD) + shoulders_witch() + witch_hat() + hair_back(1.6, 1.08), staff_fork()),
    3: (robe_torso(DUSK, OLDGOLD) + robe_king() + mantle(NIGHT, OLDGOLD, hem=0.12, width=1.2) + sleeve(NIGHT, OLDGOLD, 0.21, 0.07, 0.26, under=ICE) + collar(NIGHT, DUSK, OLDGOLD, 1.25) + shoulders_king() + crown() + hair_back(0.8, 0.92), staff_moon()),
}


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



def finish_suits():
    """Như kit.finish nhưng bốn bộ không được che nhau khi nướng AO."""
    meshes = {'body': solid(body)}
    for n, (armor, weapon) in SUITS.items():
        meshes[f'armor{n}'], meshes[f'weapon{n}'] = solid(armor), solid(weapon)
    objs = {n: new_obj(n, p, arm) for n, p in meshes.items()}
    for o in objs.values():
        sharpen(o)
    print('TRIS', {n: sum(len(p.vertices) - 2 for p in o.data.polygons) for n, o in objs.items()})
    if SIZE:
        seen = lambda a, b: a == b or b == 'body' or (a != 'body' and a[-1] == b[-1])  # body nướng một mình, bộ nào nướng với thân và trượng của bộ đó
        hide = {o: [x for m, x in objs.items() if not seen(n, m)] for n, o in objs.items()}
        # Bốn bộ chung một atlas nên cần rộng hơn cỡ build.sh giao.
        lib.pack_atlas(list(objs.values()), lib.bake(list(objs.values()), SIZE * 5 // 4, hide))
    make_clips(arm)
    lib.export(OUT)
    print('XONG', OUT, os.path.getsize(OUT) // 1024, 'KB')


finish_suits()
