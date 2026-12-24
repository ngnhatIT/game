"""Thánh Kỵ: giáp tấm bạc viền vàng, áo khoác trắng ngà thêu vàng, áo choàng xanh, kiếm và khiên lớn."""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
from paladin_clips import SHIELD, make_clips

SILVER = material('silver', (0.36, 0.375, 0.41), (0.22, 0.235, 0.275), 0.36, 0.6, bump='hammer', scale=34, strength=0.22, edge=(0.95, 0.95, 0.98), edge_amt=0.8, rough2=0.5)
GILT = material('gilt', (0.8, 0.5, 0.15), (0.55, 0.3, 0.08), 0.38, 0.65, bump='hammer', scale=50, strength=0.2, edge=(1, 0.84, 0.48), edge_amt=0.8)
IVORY = material('ivory', (0.5, 0.44, 0.33), (0.35, 0.29, 0.2), 0.9, bump='weave', scale=48, strength=0.35, edge=(0.85, 0.8, 0.68), edge_amt=0.5)
ROYAL = material('royal', (0.03, 0.085, 0.3), (0.02, 0.05, 0.19), 0.85, bump='weave', scale=45, strength=0.35, edge=(0.16, 0.28, 0.6), edge_amt=0.6)
ENAMEL = material('enamel', (0.035, 0.1, 0.36), (0.022, 0.06, 0.22), 0.42, 0.3, bump='crack', scale=14, strength=0.25, edge=(0.6, 0.64, 0.75), edge_amt=0.7)
MAIL = material('mail', (0.13, 0.13, 0.15), (0.07, 0.07, 0.085), 0.6, 0.6, bump='hammer', scale=110, strength=0.8)
BLADE = material('blade', (0.5, 0.52, 0.57), (0.34, 0.36, 0.42), 0.32, 0.55, bump='crack', scale=22, strength=0.12, edge=(1, 1, 1), edge_amt=0.6, rough2=0.42)
LIGHT = material('light', (1, 0.8, 0.42), (1, 0.8, 0.42), 0.4, strength=0.0, glow=1.0)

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

    def sab(u, v):  # giày thép: bốn lá xếp bậc, mũi nhọn
        f = -0.085 + 0.31 * v
        w = 0.056 * (1 - max(0, v - 0.55) * 1.75) * (0.8 + 0.2 * min(1, v * 5))
        h = (0.105 if v < 0.3 else 0.105 - (v - 0.3) * 0.115) + (0.006 if round(v * 8) % 2 else 0)
        a = (u - 0.5) * pi
        return C((0.13 + 0.012 * v + sin(a) * w, f, 0.004 + cos(a) ** 0.7 * h if abs(u - 0.5) < 0.499 else 0.004))
    out.append(grid(6, 8, sab, SILVER, 'foot_R'))
    return out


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


# ---------- áo khoác thêu ----------
def edge_band(a0, a1, hem, wide, grow, mat, folds, nu):
    """Dải thêu vàng sát gấu áo, bám đúng nếp của coat()."""
    def fn(u, v):
        deg, z = a0 + (a1 - a0) * u, hem + 0.02 + wide * v
        g = grow + 0.018 * sin(rad(deg) * folds) * (1.02 - z) * 2.4 + 0.006
        return C(coat_point(deg, z, g))
    return grid(nu, 1, fn, mat, lambda u, v, p: coat_weights(a0 + (a1 - a0) * u, p.z))


for a0, a1 in ((30, 176), (184, 330)):
    armor0 += coat(IVORY, a0, a1, 0.3, 0.0, 0.026, nu=18, nv=7, trim=GILT)
    armor0.append(edge_band(a0, a1, 0.3, 0.045, 0.026, GILT, 9, 18))
armor0 += coat(IVORY, -23, 23, 0.36, 0.0, 0.03, nu=6, nv=7, folds=4, trim=GILT)
armor0.append(edge_band(-23, 23, 0.36, 0.05, 0.03, GILT, 4, 6))


def on_tabard(x, y, h):
    z = 0.68 + y
    deg = math.degrees(x / 0.28)
    return C(coat_point(deg, z, 0.034 + 0.018 * sin(rad(deg) * 4) * (1.02 - z) * 2.4 + h))


tab_w = lambda p: coat_weights(math.degrees(math.atan2(-p.x, -p.y)), p.z)
armor0 += sunburst(on_tabard, 0.105, tab_w, gem=0.0)
for k in (1, -1):  # hoa thêu hình thoi hai vạt bên
    for i in range(3):
        a, z = 45 * k, 0.84 - i * 0.16
        q = lambda dx, dz: C(coat_point(a + dx * 120, z + dz, 0.034 + 0.018 * sin(rad(a + dx * 120) * 9) * (1.02 - z) * 2.4))
        armor0.append(Part([q(0, 0.05), q(0.045, 0), q(0, -0.05), q(-0.045, 0)], [(0, 1, 2, 3)], GILT, [coat_weights(a, z)] * 4))
# Tấm hông thép phủ lên áo khoác.
for a in (62, 104):
    def tas(u, v, a=a):
        deg, z = a + (u - 0.5) * (40 - 8 * v), 1.03 - v * 0.23 - 0.035 * v * (1 - abs(u - 0.5) * 2)
        return C(coat_point(deg, z, 0.045 + 0.01 * (round(v * 3) % 2)))
    wt = lambda u, v, p, a=a: coat_weights(a, min(p.z, 0.97))
    armor0 += both([grid(4, 3, tas, SILVER, wt), tube([tas(i / 6, 1) for i in range(7)], [0.009, 0.009], GILT, coat_weights(a, 0.79), seg=4, n=6)])
armor0 += belt(LEATHER, GILT, 0.034)
armor0 += cape(ROYAL, 0.16, 0.05, 1.2, nu=16, nv=10, trim=GILT)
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


def crest(u, v):  # mào lông xanh chạy từ trán ra sau gáy
    t = v
    f, z, h, w = [(0.13, 1.85, 0.03, 0.012), (0.09, 1.905, 0.055, 0.02), (0.0, 1.925, 0.075, 0.026), (-0.1, 1.9, 0.09, 0.03), (-0.155, 1.82, 0.1, 0.032), (-0.175, 1.71, 0.1, 0.028), (-0.18, 1.6, 0.06, 0.014)][round(t * 6)]
    n = V((0, [0.9, 0.55, 0.05, -0.5, -0.85, -1, -1][round(t * 6)], [0.45, 0.85, 1, 0.87, 0.5, 0.1, -0.3][round(t * 6)])).normalized()
    a = u * 2 * pi
    k = 0.5 + 0.5 * cos(a)
    return C((sin(a) * w * (0.55 + 0.45 * k), f + n.y * h * k, z + n.z * h * k))


helmet += [grid(8, 6, crest, ROYAL, 'head', closed=True), curve([(0, 0.145, 1.84), (0, 0.075, 1.918), (0, -0.04, 1.93), (0, -0.13, 1.86), (0, -0.155, 1.76)], [0.02, 0.026, 0.028, 0.026, 0.018], GILT, 'head', seg=5, n=8)]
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


def export(path):
    """Như lib.export nhưng bỏ kênh hoạt ảnh đứng yên (xương vải, tỉ lệ) và nén ảnh mạnh hơn chút cho đủ hạn mức."""
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_animation_mode='ACTIONS', export_frame_range=False,
        export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=False,
        export_image_format='JPEG', export_image_quality=80)


lib.export = export
_bake = lib.bake
# Chân nướng khi áo khoác bỏ ra, nếu không đùi và gối thò khỏi vạt áo sẽ đen bẩn.
lib.bake = lambda objs, size, hide: _bake(objs, size, {**hide, objs[0]: [objs[1]]})
finish({'body': outward([trousers] + both(leg()) + both(arm_parts())), 'armor0': outward(armor0), 'weapon0': outward(sword() + shield)}, make_clips)
