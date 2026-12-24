"""NguyệtDạ, Phù Thủy băng: áo chùng xanh chàm nhiều lớp, mặt nạ bạc, vương miện trăng khuyết. Chạy: npm run models"""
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
SILVER = material('silver', (0.66, 0.69, 0.76), (0.4, 0.43, 0.52), 0.3, 0.9, bump='hammer', scale=50, strength=0.15, edge=(0.95, 0.97, 1), edge_amt=0.8, rough2=0.42)
MASK = material('mask', (0.62, 0.66, 0.75), (0.56, 0.6, 0.7), 0.36, 0.35, scale=150, strength=0.03, rough2=0.42)
HAIR = material('hair', (0.5, 0.58, 0.76), (0.33, 0.4, 0.58), 0.5, bump='grain', scale=40, strength=0.2, edge=(0.9, 0.94, 1), edge_amt=0.5)
GLOVE = material('glove', (0.02, 0.03, 0.075), (0.012, 0.02, 0.05), 0.55, bump='hammer', scale=60, strength=0.3, edge=(0.07, 0.1, 0.18), edge_amt=0.35)
CRYSTAL = material('crystal', (0.5, 0.78, 1.0), (0.3, 0.6, 0.95), 0.15, strength=0.0, glow=0.35)
# Khuỷu áo khuất trong ống tay lúc nghỉ nhưng lộ ra khi gập: nướng gần như không có AO để khỏi thành vệt đen.
ELBOW = material('elbow', (0.012, 0.022, 0.095), (0.02, 0.036, 0.14), 0.82, bump='weave', scale=45, strength=0.25)
next(n for n in ELBOW.node_tree.nodes if n.type == 'AMBIENT_OCCLUSION').inputs['Distance'].default_value = 0.004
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
    # Đùi luôn nằm trong váy kín nên không dựng, khỏi đâm qua vải.
    leg = [curve([(0.114, 0.026, 0.6), (0.115, 0.03, 0.51), (0.12, -0.01, 0.3), (0.125, -0.015, 0.13)], [0.05, 0.056, 0.056, 0.044], GLOVE, W_LEG, seg=8, n=6)]
    boot = blob([curve([(0.12, 0, 0.3), (0.123, -0.018, 0.2), (0.125, -0.012, 0.08)], [0.062, 0.056, 0.048], SILVER, 'hips'),
                 ball((0.13, 0.05, 0.05), (0.042, 0.1, 0.042), SILVER, 'hips'), ball((0.133, 0.14, 0.034), (0.03, 0.07, 0.027), SILVER, 'hips')], SILVER, W_FOOT, voxel=0.013, smooth=3, tris=330)
    return both(leg + [boot])


def arms_robed():
    kit_arms = arms()
    sleeve, fore, hand = kit_arms[0], kit_arms[1], kit_arms[7:13]
    sleeve.mat, fore.mat = NAVY, ICE
    for p in hand:
        p.mat = GLOVE
    a, b = SEGS['fore_R']
    d = (b - a).normalized()
    hang = C((-0.7, 0, -0.7))  # phía dưới cẳng tay, nơi vải rủ xuống
    hang = (hang - d * hang.dot(d)).normalized()
    s = d.cross(hang).normalized()

    def bell(u, v):
        """Ống tay loe, mép dưới rủ dài và nhọn."""
        th = u * 2 * math.pi
        low = max(0, math.cos(th))
        r = 0.066 + 0.05 * v ** 1.6
        return a + d * (0.01 + v * 0.18) + (hang * math.cos(th) + s * math.sin(th)) * r * (1 + 0.05 * math.cos(th * 6) * v) + hang * 0.17 * v ** 1.8 * low ** 3 + d * 0.02 * v * low
    bells = [grid(16, 7, bell, NAVY, 'sleeve_R', closed=True)]
    bells.append(grid(16, 1, lambda u, v: bell(u, 0.86 + 0.145 * v) + (hang * math.cos(u * 6.2832) + s * math.sin(u * 6.2832)) * 0.006, SILVER, 'sleeve_R', closed=True))
    bells.append(ball((0.4, -0.022, 1.27), (0.072, 0.07, 0.072), ELBOW, {'arm_R': 0.5, 'fore_R': 0.5}, seg=10, rings=6))
    # Nẹp bạc ở bắp tay và cổ tay.
    e = V(SEGS['arm_R'][0]).lerp(SEGS['arm_R'][1], 0.55)
    ad = (SEGS['arm_R'][1] - SEGS['arm_R'][0]).normalized()
    bells.append(tube([e - ad * 0.014, e, e + ad * 0.014], [0.071, 0.077, 0.071], SILVER, 'arm_R', seg=10, n=2))
    bells.append(tube([b - d * 0.05, b - d * 0.02, b + d * 0.004], [0.05, 0.045, 0.05], SILVER, 'fore_R', seg=9, n=2))
    return both([sleeve, fore] + bells) + hand + open_hand()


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


def mask():
    """Mặt nạ bạc trọn mặt: sống mũi, gờ mày, gò má, môi khép; khe mắt sáng."""
    def fn(u, v):
        x, h = u * 2 - 1, v  # h: 0 trán, 1 cằm
        az = x * 1.36
        jaw = 1 - 0.5 * clamp((h - 0.52) / 0.48) ** 1.7
        z = 0.085 - 0.215 * h
        r = 0.083 * jaw
        dep = 0.102 - 0.018 * clamp((h - 0.6) / 0.4) ** 2 - 0.018 * clamp((0.25 - h) / 0.25) ** 2
        ey = gauss(abs(x) - 0.4, 0.17) * gauss(h - 0.43, 0.075)
        f = dep * math.cos(az) ** 0.8
        f += 0.023 * gauss(x, 0.13) * (clamp((h - 0.36) / 0.24) if h < 0.6 else clamp((0.7 - h) / 0.1))
        f += 0.007 * gauss(abs(x) - 0.38, 0.3) * gauss(h - 0.32, 0.05) - 0.014 * ey
        f += 0.007 * gauss(abs(x) - 0.5, 0.16) * gauss(h - 0.58, 0.1)
        f += 0.008 * gauss(x, 0.2) * (gauss(h - 0.755, 0.028) + gauss(h - 0.815, 0.028)) + 0.008 * gauss(x, 0.22) * gauss(h - 0.94, 0.06)
        return C((math.sin(az) * r, HC[1] + f, HC[2] + z))
    out = [grid(22, 20, fn, MASK, 'head')]
    for k in (1, -1):
        # Khe mắt hình lá, đuôi xếch lên.
        pts = [fn(0.5 + k * x / 2, h) + C((0, 0.004, 0)) for x, h in ((0.22, 0.455), (0.42, 0.435), (0.64, 0.4))]
        out.append(tube(pts, [0.003, 0.0095, 0.002], RUNE, 'head', seg=6, n=6, flat=0.8))
        # Vạch chạm dưới mắt như giọt băng.
        out.append(tube([fn(0.5 + k * 0.2, 0.52) + C((0, 0.001, 0)), fn(0.5 + k * 0.19, 0.6) + C((0, 0.001, 0)), fn(0.5 + k * 0.17, 0.72) + C((0, 0.001, 0))], [0.005, 0.0045, 0.001], NAVY, 'head', seg=4, n=4))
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


def hair():
    def cap(u, v):
        """Chỏm tóc ôm sọ, rẽ ngôi giữa, chừa mặt."""
        a = (u - 0.5) * 2 * math.pi  # 0 = sau gáy
        face = clamp((abs(a) - 1.75) / 0.75)
        t = v * (2.15 - 1.34 * face)  # tóc trước dừng dưới vành vương miện
        rx, ry, rz = 0.1, 0.122, 0.128
        w = 1 + 0.035 * math.sin(a * 13 + v * 2) * clamp(v * 3)
        part = -0.012 * gauss(math.sin(t) * math.sin(a), 0.12) * clamp(math.cos(a + math.pi))
        return C((math.sin(a) * math.sin(t) * rx * w, HC[1] - 0.012 - math.cos(a) * math.sin(t) * ry * w, HC[2] + 0.005 + math.cos(t) * rz * w + part))
    out = [grid(28, 8, cap, HAIR, 'head', closed=True)]
    # Suối tóc sau lưng: các lọn dẹt gối nhau, lọn giữa dài nhất.
    for i, x in enumerate((-3, 3, -2, 2, -1, 1, 0)):
        L = 0.98 + abs(x) * 0.075 + (0.03 if i % 2 else 0)
        k = 0.012 * (i % 3)
        out.append(tube([C(p) for p in [(x * 0.024, -0.07 + abs(x) * 0.012, 1.82 - abs(x) * 0.012), (x * 0.034, -0.13 + abs(x) * 0.012, 1.63), (x * 0.041, -0.2 - k, 1.45), (x * 0.044, -0.25 - k, 1.45 - (1.45 - L) * 0.5), (x * 0.036 + 0.01 * math.sin(i * 2.1), -0.285 - k, L)]],
                        [0.006, 0.036, 0.04, 0.034, 0.003], HAIR, cape_w, seg=6, n=10, flat=0.6, up=(0, 1, 0)))

    def front(p):
        k = clamp((p.z - 1.5) / 0.14)
        return {'head': k, 'chest': 1 - k}
    front.by_point = True
    # Hai lọn mai ôm mặt nạ rồi buông trước ngực.
    locks = [curve([(0.066, 0.088, 1.815), (0.1, 0.065, 1.7), (0.098, 0.088, 1.58), (0.09, 0.148, 1.44), (0.088, 0.166, 1.3), (0.07, 0.15, 1.16)], [0.003, 0.022, 0.023, 0.024, 0.02, 0.002], HAIR, front, seg=6, n=12, flat=0.6)]
    return out + both(locks)


# ---------- áo ----------
PROF = [(1.0, 0.15, 0.12), (1.09, 0.122, 0.098), (1.18, 0.13, 0.104), (1.28, 0.152, 0.122), (1.38, 0.165, 0.12), (1.46, 0.155, 0.098), (1.51, 0.09, 0.078), (1.56, 0.06, 0.064), (1.64, 0.056, 0.06)]


def bust(a, z, off=0.0):
    k = next((i for i in range(len(PROF) - 2) if z <= PROF[i + 1][0]), len(PROF) - 2)
    t = clamp((z - PROF[k][0]) / (PROF[k + 1][0] - PROF[k][0]))
    rx, ry = (PROF[k][i] + (PROF[k + 1][i] - PROF[k][i]) * t for i in (1, 2))
    front = max(0, math.cos(a))
    y = math.cos(a) * ry + 0.024 * front ** 2 * gauss(z - 1.33, 0.075)
    return C((math.sin(a) * (rx + off), y + math.cos(a) * off, z))


def robe_torso():
    w = lambda u, v, p: W_TORSO(p)
    out = [grid(20, 15, lambda u, v: bust(u * 2 * math.pi, 1.0 + 0.64 * v), AZURE, w, closed=True)]
    # Yếm bạc chạm hình chữ V và đai nhọn trước bụng.
    def gorget(u, v):
        a = (u - 0.5) * 2.5
        low = 1.4 - 0.15 * (1 - abs(u * 2 - 1)) ** 1.3
        return bust(a, 1.53 - v * (1.53 - low), 0.012)
    out.append(grid(16, 5, gorget, SILVER, w))
    out.append(ellipsoid(bust(0, 1.375, 0.02), (0.022, 0.014, 0.034), CRYSTAL, 'chest', seg=6, rings=4))

    def girdle(u, v):
        a = u * 2 * math.pi
        f = max(0, math.cos(a)) ** 6
        z = 1.125 + 0.055 * f - v * (0.06 + 0.13 * f)
        return bust(a, z, 0.03) if z > 1.1 else layer(math.degrees(a), z, 0.115)
    out.append(grid(20, 3, girdle, SILVER, w, closed=True))
    for k in (1, -1):  # hai đường chỉ bạc chạy từ yếm xuống đai
        out.append(tube([bust(k * a, z, 0.004) for a, z in ((0.75, 1.43), (0.55, 1.3), (0.34, 1.14))], [0.006, 0.006], SILVER, w, seg=4, n=6))
    out.append(tube([bust(i / 14 * 6.2832, 1.585, 0.004) for i in range(15)], [0.007, 0.007], SILVER, 'neck', seg=5, n=14))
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


def skirt(mat, a0, a1, hem, grow, folds, depth=0.02, nu=28, nv=8, trim=0.0, sides=0.0):
    """Một lớp váy theo các chuỗi xương vạt áo; hem(u) là cao độ gấu.

    Mọi lớp chung các hàng lưới cách nhau 0,1 m (chỉ hàng cuối theo gấu) nên khi uốn không lún vào nhau.
    """
    def at(u, z):
        deg = a0 + (a1 - a0) * u
        a = math.radians(deg)
        fold = depth * math.sin(a * folds) * clamp((1.0 - z) / 0.5)
        return layer(deg, z, grow) + C((math.sin(a) * fold, math.cos(a) * fold, 0))

    def fn(u, v):
        j = min(int(v * nv + 1e-6), nv - 1)
        z0, z1 = 1.1 - j * 0.1, hem(u) if j == nv - 1 else 1.0 - j * 0.1
        return at(u, z0 + (z1 - z0) * (v * nv - j))
    wt = lambda u, v, p: skirt_weights(a0 + (a1 - a0) * u, p.z)
    out = [outward(grid(nu, nv, fn, mat, wt))]
    if trim:
        out.append(strip(lambda u, v: at(u, hem(u) + trim * (1 - v)), wt, SILVER, nu, 1))
    if sides:
        for e in (0, 1):
            out.append(strip(fn, wt, SILVER, 1, nv, u0=e, u1=abs(e - sides), off=0.012))
    return out


def robe():
    swept = lambda u: 0.06 + 0.13 * abs(u * 2 - 1) ** 3
    zig = lambda n, hi, lo: lambda u: hi - (hi - lo) * (1 - abs((u * n) % 1 * 2 - 1))
    # Lớp băng chỉ lộ ở khe trước; cột lưới trùng với vạt giữa (17/3 độ mỗi cột).
    out = skirt(ICE, -17 / 3 * 11, 17 / 3 * 11, lambda u: 0.11, -0.012, 15, 0.005, nu=22, nv=10, trim=0.05)
    out += skirt(NAVY, 34, 326, swept, 0.03, 10, 0.018, nu=36, nv=9, trim=0.06, sides=1 / 36)
    out += skirt(AZURE, 48, 312, zig(6, 0.76, 0.56), 0.055, 6, 0.008, nu=36, nv=4, trim=0.045)
    # Vạt giữa nhọn đuôi, mang ấn chú phát sáng.
    out += skirt(NAVY, -17, 17, lambda u: 0.34 - 0.14 * (1 - abs(u * 2 - 1)), 0.04, 0, 0, nu=6, nv=8, trim=0.045, sides=1 / 6)
    for i, s in enumerate((1.0, 0.8, 0.8, 1.0)):
        z = 0.86 - i * 0.135
        p = layer(0, z, 0.04) + C((0, 0.009, 0))
        d = [p + C((dx * s, 0, dz * s)) for dx, dz in ((0, 0.042), (0.017, 0), (0, -0.042), (-0.017, 0))]
        out.append(Part(d, [(0, 1, 2, 3)], RUNE, skirt_weights(0, z)))
    return out


def mantle():
    """Áo choàng lưng hai đuôi, viền bạc."""
    def fn(u, v):
        x = u * 2 - 1
        hem = 0.3 + 0.16 * gauss(x, 0.22) + 0.12 * abs(x) ** 3
        z = 1.47 - v * (1.47 - hem)
        w = 0.15 + 0.15 * v ** 0.8
        back = -0.125 - 0.3 * v ** 0.8 + 0.08 * x * x * (1 - v * 0.6)
        return C((x * w, back + 0.02 * math.sin(x * 11) * v, z))
    wt = lambda u, v, p: cape_w(p) if p.z < 1.44 else {'chest': 1.0}
    out = [outward(grid(16, 9, fn, NAVY, wt))]
    back = lambda f: lambda u, v: V(f(u, v))
    out += [strip(back(fn), wt, SILVER, 16, 1, v0=0.955, v1=1.004)]
    out += [strip(back(fn), wt, SILVER, 1, 9, u0=e, u1=abs(e - 0.045)) for e in (0, 1)]
    return out


def collar():
    """Cổ áo cao: hai cánh loe hai bên, chừa lưng cho tóc."""
    def fn(u, v, off=0.0):
        a = math.radians(42 + 116 * u)
        tip = 0.09 + 0.2 * math.sin(clamp(u * 1.25) * math.pi / 2) * (1 - 0.45 * clamp((u - 0.75) / 0.25) ** 2)
        r = 0.088 + 0.115 * v ** 1.4 + off
        return C((math.sin(a) * (r + 0.012), math.cos(a) * r - 0.012, 1.485 + tip * v))
    w = lambda u, v, p: {'chest': 1.0} if p.z < 1.52 else {'chest': 0.75, 'neck': 0.25}
    side = [outward(grid(10, 5, fn, NAVY, w)), outward(grid(10, 5, lambda u, v: fn(u, v, -0.008), ICE, w), flip=True)]
    side.append(tube([fn(0, x / 5, -0.004) for x in range(6)] + [fn(x / 10, 1, -0.004) for x in range(1, 11)] + [fn(1, 1 - x / 5, -0.004) for x in range(1, 5)], [0.0085, 0.0085], SILVER, lambda u, v, p: w(u, v, p), seg=4, n=22))
    return both(side)


def petal(root, tip, width, lift, mat, w, rim=True):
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
        out.append(tube([fn(0, x / 6) for x in range(7)] + [fn(1, 1 - x / 6) for x in range(1, 7)], [0.0065, 0.0065], SILVER, w, seg=4, n=16))
    return out


def shoulders():
    p = petal((0.13, -0.01, 1.4), (0.36, -0.03, 1.3), 0.085, 0.075, AZURE, 'arm_R')
    p += petal((0.12, -0.01, 1.455), (0.35, -0.03, 1.42), 0.09, 0.07, NAVY, {'clav_R': 0.6, 'arm_R': 0.4})
    p += petal((0.1, -0.01, 1.5), (0.335, -0.035, 1.56), 0.085, 0.045, SILVER, 'clav_R', rim=False)
    p.append(ball((0.165, 0.055, 1.515), (0.02, 0.02, 0.024), CRYSTAL, 'clav_R', seg=6, rings=4))
    return both(p)


def crown():
    ring = lambda deg, r=0.0: (math.sin(math.radians(deg)) * (0.099 + r), HC[1] - 0.004 + math.cos(math.radians(deg)) * (0.114 + r), 1.812 + 0.016 * math.cos(math.radians(deg)))
    out = [tube([C(ring(i * 30, 0.004)) for i in range(13)], [0.009, 0.009], SILVER, 'head', seg=5, n=24)]
    for deg, h in ((0, 0.15), (26, 0.095), (-26, 0.095), (52, 0.07), (-52, 0.07)):
        b = ring(deg, 0.004)
        out.append(spike(b, (b[0] * 1.18, b[1] + 0.012, b[2] + h), 0.0105, SILVER, 'head', seg=4, n=2))
    out.append(ellipsoid(C(ring(0, 0.012)), (0.013, 0.01, 0.022), CRYSTAL, 'head', seg=6, rings=4))
    # Trăng khuyết sau đầu, hai sừng hướng lên.
    n, c = 22, (0, -0.125, 1.89)
    P = [[], [], [], []]
    for i in range(n + 1):
        x = i / n * 2 - 1
        a = math.radians(x * 148)
        th = 0.05 * (1 - abs(x) ** 2.2) + 0.001
        for lst, r, y in zip(P, (0.165, 0.165 - th * 0.5, 0.165 - th, 0.165 - th * 0.5), (0, 0.011, 0, -0.011)):
            y = y * (1 - abs(x) ** 4)
            lst.append(C((math.sin(a) * r, c[1] + y - 0.02 * math.cos(a) * -1, c[2] - math.cos(a) * r)))
    verts = [p for i in range(n + 1) for p in (P[0][i], P[1][i], P[2][i], P[3][i])]
    out.append(Part(verts, [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(n) for j in range(4)], SILVER, 'head'))
    # Mép trong của trăng phát sáng.
    out.append(tube([V(P[2][i]) for i in range(2, n - 1, 2)], [0.002, 0.0055, 0.002], RUNE, 'head', seg=4, n=18))
    return out


# ---------- trượng ----------
def gem(z, h, r, w, x=0.0, y=0.0):
    """Tinh thể lục giác hai đầu nhọn."""
    k = [(0, 0.001), (0.26, 1), (0.66, 0.86), (1, 0.001)]
    return grid(6, 3, lambda u, v: wp((x + math.sin(u * 6.2832) * r * k[round(v * 3)][1], y + math.cos(u * 6.2832) * r * k[round(v * 3)][1], z - h + 2 * h * k[round(v * 3)][0])), CRYSTAL, w, closed=True)


def staff():
    out = [shaft([(0, 0, -1.03), (0, 0, -0.4), (0, 0, 0.3), (0, 0, 0.78)], [0.015, 0.018, 0.018, 0.022], GLOVE, seg=7, n=6)]
    for z, r, h in ((-0.95, 0.026, 0.02), (-0.2, 0.026, 0.012), (0.17, 0.026, 0.012), (0.55, 0.027, 0.014), (0.74, 0.036, 0.03)):
        out.append(shaft([(0, 0, z - h), (0, 0, z), (0, 0, z + h)], [r * 0.75, r, r * 0.75], SILVER, seg=7, n=2))
    out.append(shaft([(0, 0, -0.98), (0, 0, -1.1)], [0.022, 0.003], SILVER, seg=5, n=1))
    helix = [(math.sin(t * 0.9) * 0.021, math.cos(t * 0.9) * 0.021, 0.2 + t * 0.022) for t in range(16)]
    out.append(shaft(helix, [0.005, 0.005], SILVER, seg=3, n=26))
    # Hai nhánh lớn thành vầng trăng ôm pha lê, hai nhánh nhỏ thẳng góc.
    for k in (1, -1):
        out.append(shaft([(0, 0, 0.74), (0, k * 0.1, 0.8), (0, k * 0.17, 0.96), (0, k * 0.15, 1.14), (0, k * 0.055, 1.33)], [0.02, 0.022, 0.021, 0.015, 0.002], SILVER, seg=6, n=12))
        out.append(shaft([(0, k * 0.155, 0.9), (0, k * 0.215, 0.95), (0, k * 0.26, 1.06)], [0.013, 0.01, 0.002], SILVER, seg=5, n=4))
        out.append(shaft([(0, 0, 0.75), (k * 0.07, 0, 0.8), (k * 0.1, 0, 0.92), (k * 0.075, 0, 1.03)], [0.014, 0.014, 0.011, 0.002], SILVER, seg=5, n=6))
    out.append(gem(1.05, 0.165, 0.058, 'crystal'))
    for i in range(3):
        a = i / 3 * 6.2832
        out.append(gem(1.03 + 0.05 * math.sin(a), 0.045, 0.015, 'crystal', math.sin(a) * 0.1, math.cos(a) * 0.1))
    return out


def slim_export(path):
    """Như lib.export nhưng bỏ kênh của xương không có khung khóa và nén ảnh thêm, để file nằm trong hạn mức."""
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS',
        export_force_sampling=True, export_frame_range=False, export_optimize_animation_size=True,
        export_optimize_animation_keep_anim_armature=False,
        export_image_format='JPEG', export_image_quality=80, export_tangents=False,
        export_influence_nb=4, export_def_bones=False, export_morph=False,
        export_extras=False, export_cameras=False, export_lights=False)


lib.export = slim_export
body = legs_slim() + arms_robed() + mask() + hair()
armor0 = robe_torso() + robe() + mantle() + collar() + shoulders() + crown()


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


finish({'body': solid(body), 'armor0': solid(armor0), 'weapon0': solid(staff())}, make_clips)
