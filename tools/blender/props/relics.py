"""Gói relics: 16 món đồ bộ và 12 món riêng của boss. Cùng bộ thì chung nét màu, khớp `color` ở src/rpg/sets.js."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _items import *

# Canh Mộ: lục rêu và đá mộ. Huyết Nguyệt: đỏ máu. Quân Đoàn Câm: đồng xanh. Tủy Lạnh: băng.
SPIRIT = M('spirit', (0.35, 0.95, 0.25), (0.12, 0.6, 0.1), rough=0.12, wear=0.7, edge=(0.85, 1, 0.75), glow=(0.13, 0.5, 0.06), vary=0.2)
SHROUD = M('shroud', (0.1, 0.17, 0.065), (0.045, 0.08, 0.03), 'cloth', rough=0.9, edge=(0.36, 0.5, 0.25), wear=0.5, bump=0.01, vary=0.2)
SLAB = M('slab', (0.3, 0.32, 0.28), (0.18, 0.2, 0.165), 'stone', rough=0.85, edge=(0.6, 0.63, 0.54), wear=0.7, bump=0.014)
SCARLET = M('scarlet', (0.42, 0.018, 0.03), (0.2, 0.008, 0.016), 'cloth', rough=0.82, edge=(0.85, 0.24, 0.24), wear=0.5, bump=0.01, vary=0.2)
MOON = M('moon', (0.95, 0.09, 0.13), (0.5, 0.01, 0.04), rough=0.16, metal=0.3, wear=0.9, edge=(1, 0.66, 0.6), glow=(0.35, 0.012, 0.03), vary=0.2)
VERDI = M('verdi', (0.1, 0.36, 0.35), (0.05, 0.19, 0.2), 'metal', rough=0.4, metal=0.7, edge=(0.75, 0.62, 0.36), wear=1.0, bump=0.007, radius=0.014)
TEAL = M('teal', (0.03, 0.34, 0.34), (0.015, 0.17, 0.18), 'cloth', rough=0.85, edge=(0.35, 0.85, 0.82), wear=0.5, bump=0.01, vary=0.2)
ICE = M('ice', (0.4, 0.68, 1.0), (0.18, 0.42, 0.9), rough=0.08, wear=0.9, edge=(0.92, 0.98, 1), glow=(0.07, 0.2, 0.46), vary=0.3)
COLDBONE = M('coldbone', (0.62, 0.7, 0.8), (0.36, 0.45, 0.6), 'bone', rough=0.45, edge=(0.93, 0.97, 1), wear=0.6, bump=0.008, radius=0.012, vary=0.25)
BRONZE = M('bronze', (0.42, 0.24, 0.1), (0.22, 0.11, 0.045), 'metal', rough=0.38, metal=0.85, edge=(0.9, 0.66, 0.36), wear=0.9, bump=0.006, radius=0.012)
PORCELAIN = M('porcelain', (0.8, 0.77, 0.74), (0.66, 0.62, 0.62), rough=0.2, edge=(1, 0.98, 0.94), wear=0.3, bump=0.003, vary=0.1)
BASALT = M('basalt', (0.075, 0.066, 0.066), (0.035, 0.03, 0.032), 'stone', rough=0.8, edge=(0.3, 0.25, 0.23), wear=0.7, bump=0.018, vary=0.4)
LAVA = M('lava', (1.0, 0.36, 0.03), (0.95, 0.12, 0.0), rough=0.4, wear=0, glow=(1.0, 0.24, 0.015), vary=0.3)
VINE = M('vine', (0.17, 0.2, 0.07), (0.09, 0.085, 0.035), 'wood', rough=0.5, edge=(0.45, 0.5, 0.22), wear=0.6, bump=0.014, vary=0.3)
EGG = M('egg', (0.66, 0.62, 0.3), (0.36, 0.42, 0.13), rough=0.14, edge=(0.95, 0.95, 0.6), wear=0.5, bump=0.006, glow=(0.09, 0.11, 0.015), vary=0.35)


def turn_to(d):
    """Phép xoay đưa trục Y về hướng d."""
    return V((0, 1, 0)).rotation_difference(V(d).normalized()).to_matrix()


def blade(pts, widths, mat, flat=0.13, n=30):
    """Lưỡi dẹt uốn theo pts trong mặt XY; widths là nửa bề rộng."""
    return tube(pts, widths, mat, seg=8, n=n, flat=flat)


def arc(c, r, a0, a1, n, z=0.0):
    """Các điểm trên cung tròn, góc tính từ đỉnh theo chiều kim đồng hồ."""
    return [(c[0] + math.sin(a) * r, c[1] + math.cos(a) * r, z) for a in [a0 + (a1 - a0) * i / (n - 1) for i in range(n)]]


def crystal(p, d, h, r, mat=ICE, seg=6):
    """Tinh thể sáu cạnh mọc từ p theo hướng d."""
    return lathe([(r * 0.8, -h * 0.1), (r, h * 0.45), (r * 0.72, h * 0.72), (0.003, h)], mat, p, seg, turn_to(d), caps=(True, False))


def vertebra(p, s, m=None, mat=BONEI):
    """Đốt sống: thân tròn, gai sau chĩa ra trước mặt, hai mỏm ngang."""
    m = m or R()
    o = [lathe([(0.8, -0.42), (1.0, -0.36), (0.78, 0), (1.0, 0.36), (0.8, 0.42)], mat, seg=14, caps=(True, True)), tube([(0, 0.1, 0.6), (0, 0, 1.3), (0, -0.35, 1.9)], [0.42, 0.34, 0.12], mat, seg=7, n=6)]
    o += both(lambda k: [tube([(k * 0.6, 0.05, 0.1), (k * 1.2, 0.12, 0.05), (k * 1.65, 0.36, -0.1)], [0.42, 0.34, 0.2], mat, seg=7, n=6)])
    return at(o, p, scale=s, rot=m)


def chain(path, mat, r=0.036, t=0.011):
    """Dây xích dọc theo đường gấp khúc path."""
    o = []
    for i, (a, b) in enumerate(zip(path, path[1:])):
        a, b = V(a), V(b)
        d = (b - a).normalized()
        o.append(ring((a + b) / 2, (b - a).length * 0.62 if r is None else r, t, mat, turn_to(V((0, 0, 1)) if i % 2 else d.cross(V((0, 0, 1)))), seg=12, n=6))
    return o


def loop(w=0.42, h=0.55, y=0.35, n=33, z=0.0):
    """Đường dây đeo cổ hình giọt nước, hai đầu gặp nhau ở đáy (0, y - h)."""
    return [(math.sin(a) * w * (0.62 + 0.38 * math.cos(a * 0.5) ** 2) * (1 if abs(a) < PI else 0), y + math.cos(a) * h * (0.75 if abs(a) < PI / 2 else 1), z) for a in [-PI + i / (n - 1) * 2 * PI for i in range(n)]]


# ---------- vũ khí ----------

def grave_scythe():
    """Đại hái của người canh mộ: đuôi cán là lưỡi xẻng, đầu cán cắm thập giá đá."""
    o = [tube([(0, -0.95, 0), (0.05, -0.3, 0), (-0.03, 0.35, 0), (0, 0.98, 0)], [0.042, 0.048, 0.045, 0.048], WOODI, seg=9, n=20, j=0.008)]
    o += wrap((0.04, -0.3, 0), (0.0, 0.05, 0), 0.05, LEATHER, 7, 0.02) + [tube([(0.03, -0.1, 0), (-0.14, -0.08, 0), (-0.22, -0.12, 0)], [0.034, 0.032, 0.036], WOODI)]
    o += [blade([(-0.03, 0.86, 0), (0.3, 0.98, 0), (0.68, 0.84, 0), (0.92, 0.5, 0), (0.98, 0.18, 0)], [0.12, 0.15, 0.125, 0.075, 0.004], IRONI), tube([(0.02, 0.94, 0.02), (0.32, 1.09, 0.02), (0.72, 0.94, 0.015), (0.95, 0.56, 0.01)], [0.02, 0.022, 0.018, 0.006], SPIRIT, seg=6, n=22)]
    o += [gem((x, y, 0.035), 0.026, 0.05, SPIRIT) for x, y in ((0.2, 0.93), (0.42, 0.93), (0.62, 0.83))]
    # xẻng
    o += [lathe([(0.012, -0.5), (0.1, -0.34), (0.165, -0.12), (0.17, 0.02), (0.05, 0.08)], IRONI, (0, -1.02, 0), 14, squash=0.2, caps=(True, True)), ring((0, -0.92, 0), 0.052, 0.02, SPIRIT, seg=16, n=6)]
    # thập giá đá
    o += [box((0, 1.18, 0), (0.1, 0.42, 0.09), SLAB, b=0.02, j=0.006), box((0, 1.22, 0), (0.3, 0.095, 0.085), SLAB, b=0.02, j=0.006), ring((0, 1.22, 0), 0.105, 0.022, SLAB, (PI / 2, 0, 0), 20, 6)]
    return o + [ring((0, y, 0), 0.056, 0.024, IRONI, seg=16, n=6) for y in (0.8, 0.96)]


def moon_scythe():
    """Lưỡi hái gần khép thành vầng trăng máu, giọt máu treo ở mũi."""
    o = [tube([(-0.1, -1.0, 0), (-0.02, -0.5, 0), (-0.1, 0.0, 0), (-0.05, 0.3, 0)], [0.03, 0.044, 0.042, 0.05], BLACK, seg=9, n=20)]
    o += [blade(arc((0.24, 0.62), 0.42, -2.35, 2.5, 13), [0.03, 0.085, 0.125, 0.15, 0.165, 0.17, 0.165, 0.15, 0.13, 0.105, 0.075, 0.04, 0.004], MOON, 0.16, 48)]
    o += [tube(arc((0.24, 0.62), 0.55, -2.0, 1.6, 11, 0.012), [0.008] + [0.02] * 9 + [0.006], GOLDI, seg=6, n=36)]
    o += [spike((0.24 + math.sin(a) * 0.55, 0.62 + math.cos(a) * 0.55, 0), (0.24 + math.sin(a + 0.08) * 0.66, 0.62 + math.cos(a + 0.08) * 0.66, 0), (0.24 + math.sin(a + 0.24) * 0.75, 0.62 + math.cos(a + 0.24) * 0.75, 0), 0.035, GOLDI) for a in (-1.4, -0.75, -0.1, 0.55)]
    o += [lathe([(0.003, 0.15), (0.03, 0.06), (0.048, -0.01), (0.034, -0.052), (0.003, -0.066)][::-1], RUBY, (0.42, 0.1, 0), 12, caps=(False, False)), ball((-0.06, 0.32, 0.02), (0.075, 0.075, 0.06), GOLDI, 14, 9), ball((-0.06, 0.32, 0.07), 0.04, RUBY, 12, 8)]
    o += wrap((-0.04, -0.52, 0), (-0.07, -0.2, 0), 0.046, SCARLET, 7, 0.02) + [lathe([(0.003, -0.2), (0.05, -0.06), (0.036, 0.04)], GOLDI, (-0.1, -1.0, 0), 8)]
    return o + [sheet(3, 12, lambda u, v: (-0.08 - 0.3 * v + 0.03 * math.sin(v * 8), 0.16 - 0.34 * v + (u - 0.5) * 0.11 + 0.06 * math.sin(v * 6), 0.03 * math.sin(v * 9)), SCARLET, thick=0.014)]


def spine_staff():
    """Cột sống của Malgrath bẻ làm gậy: đốt nhỏ dần xuống đuôi, sọ sừng ở đầu, hai nan sườn còn dính."""
    o, n = [], 13
    line = lambda k: V((0.1 * math.sin(k * 4.4), 0.52 - 1.62 * k, 0))
    for i in range(n):
        k = i / (n - 1)
        o += vertebra(line(k), 0.11 - 0.055 * k, R(0, 0.5, 0) @ R(0, 0, 0.42 * math.cos(k * 4.4)))
    o += [tube([line(k / 8) for k in range(9)], [0.05, 0.05, 0.046, 0.042, 0.038, 0.032, 0.026, 0.02, 0.014], WOUND, seg=8, n=26)]
    o += skull((0.02, 0.84, 0.03), 0.3, 1100) + [ball((s * 0.064 + 0.02, 0.85, 0.17), 0.03, IRIS, 8, 6) for s in (1, -1)]
    o += both(lambda s: [tube([(0.02 + s * 0.16, 0.96, 0), (s * 0.38, 1.02, -0.02), (s * 0.46, 1.26, 0), (s * 0.3, 1.44, 0.03)], [0.06, 0.055, 0.036, 0.004], IRONI, seg=9, n=16), tube([(s * 0.06, 0.36, 0), (s * 0.34, 0.4, 0.05), (s * 0.42, 0.16, 0.14), (s * 0.24, 0.0, 0.2)], [0.032, 0.034, 0.028, 0.006], BONEI, seg=7, n=16)])
    return o + [spike((x * 0.07 + 0.02, 1.08, 0.04), (x * 0.09 + 0.02, 1.2, 0.03), (x * 0.1 + 0.02, 1.34 - abs(x) * 0.06, 0.0), 0.034, GOLDI) for x in (-1, 0, 1)] + [ring((0.02, 1.07, 0.0), 0.15, 0.028, GOLDI, seg=24, n=7)]


# ---------- tay trái ----------

def silent_horn():
    """Tù và sừng đai đồng xanh, miệng bị song sắt khóa kín."""
    path = [(-0.62, 0.42, 0), (-0.5, 0.05, 0), (-0.12, -0.24, 0.02), (0.3, -0.12, 0.06), (0.5, 0.3, 0.12)]
    radii = [0.035, 0.07, 0.115, 0.165, 0.24]
    p = [V(q) for q in lib.bezier(path, 40)]
    o = [tube(path, radii, BONEI, seg=20, n=34)]
    for k in (3, 14, 25, 33):
        o.append(ring(p[k], lib.lerp_list(radii, k / 40) + 0.004, 0.034, VERDI, turn_to(p[k + 1] - p[k - 1]), 24, 8, 1.4))
    d = (p[40] - p[38]).normalized()
    m = turn_to(d)
    o += [ring(p[40], 0.245, 0.035, VERDI, m, 32, 8), ball(p[40] + d * 0.004, (0.225, 0.02, 0.225), VOID, 20, 8, m)]
    o += [tube([p[40] + m @ V((x, 0.03, z)) for x, z in ((a * 0.24, b * 0.24), (0, 0), (-a * 0.24, -b * 0.24))], [0.026] * 3, IRONI, seg=6) for a, b in ((1, 0), (0, 1))] + [box(p[40] + d * 0.05, (0.12, 0.05, 0.14), IRONI, m, b=0.015)]
    o += [lathe([(0.03, -0.05), (0.06, 0.0), (0.045, 0.06)], VERDI, p[0], 14, turn_to(p[0] - p[2]))]
    strap = [p[3], (-0.36, 0.56, -0.04), (0.02, 0.5, -0.06), p[33]]
    o += [tube(strap, [0.022] * 4, TEAL, seg=6, n=24, flat=0.5)]
    return o + [sheet(2, 10, lambda u, v: p[14] + V((-0.05 + u * 0.13 + 0.03 * math.sin(v * 5), -0.08 - 0.38 * v * (1 - 0.25 * abs(u - 0.5)), 0.09)), TEAL, thick=0.016)]


def marrow_tube():
    """Ống xương gãy hai đầu, tủy băng sáng trào ra và kết tinh."""
    tilt = R(0, 0, -0.28)
    o = [tube([(0, -0.5, 0), (0, -0.2, 0), (0, 0.15, 0), (0, 0.46, 0)], [0.165, 0.125, 0.125, 0.17], COLDBONE, seg=20, n=18)]
    o += both(lambda s: [ball((s * 0.12, -0.55, 0), (0.135, 0.12, 0.14), COLDBONE, 14, 10)])
    # vết nứt dọc thân lộ tủy
    o += [tube([(0.03, 0.36, 0.15), (-0.03, 0.16, 0.122), (0.035, -0.04, 0.118), (-0.02, -0.26, 0.128)], [0.012, 0.045, 0.045, 0.01], ICE, seg=7, n=16, flat=0.8)]
    o += [ball((0, 0.47, 0), (0.15, 0.07, 0.15), ICE, 16, 8)] + [crystal((x, 0.47, z), (x * 2.4, 1, z * 1.6), h, r) for x, z, h, r in ((0, 0, 0.52, 0.075), (0.09, 0.05, 0.36, 0.055), (-0.1, 0.03, 0.4, 0.055), (0.02, -0.1, 0.32, 0.05), (-0.03, 0.12, 0.26, 0.045))]
    o += [spike((x, 0.42, 0.13 * z), (x * 1.3, 0.58, 0.15 * z), (x * 1.2, 0.66, 0.15 * z), 0.05, COLDBONE) for x, z in ((0.15, 0.3), (-0.15, 0.3), (0.06, 1), (-0.08, 1))]
    o += [spike((x, -0.6, z), (x * 1.05, -0.74, z), (x * 1.05, -0.9 + abs(x), z), 0.04, ICE) for x, z in ((0.12, 0.06), (-0.12, 0.06), (0.02, 0.05), (-0.05, -0.02))]
    o += [ring((0, y, 0), 0.135, 0.026, SILVER, seg=26, n=8, sq=1.4) for y in (-0.33, 0.27)]
    return at(o, rot=tilt)


def egg_sac():
    """Chùm trứng nhớt trong màng gân, treo ở cuống dây leo."""
    o = [ball(c, r, EGG, 16, 12) for c, r in (((0, -0.12, 0.1), (0.25, 0.3, 0.24)), ((-0.24, 0.1, 0.02), (0.19, 0.23, 0.19)), ((0.23, 0.13, 0.03), (0.2, 0.23, 0.19)), ((0.0, 0.3, 0.02), (0.17, 0.2, 0.17)), ((-0.21, -0.27, 0.0), (0.16, 0.19, 0.16)), ((0.22, -0.26, 0.02), (0.17, 0.2, 0.16)))]
    o += [ball(c, r, VOID, 10, 8) for c, r in (((0.03, -0.1, 0.325), (0.045, 0.085, 0.02)), ((-0.25, 0.12, 0.2), (0.03, 0.06, 0.016)), ((0.25, 0.15, 0.21), (0.03, 0.06, 0.016)))]
    # gân ôm quanh
    o += [tube([(0.02, 0.6, 0), (x * 0.8, 0.42, 0.14), (x * 1.5, 0.05, 0.22), (x * 0.9, -0.3, 0.24), (x * 0.2, -0.54, 0.05)], [0.045, 0.034, 0.026, 0.024, 0.012], VINE, seg=6, n=26, j=0.012) for x in (-0.27, -0.09, 0.1, 0.27)]
    o += [tube([(0.02, 0.5, 0), (-0.03, 0.66, 0.02), (0.07, 0.78, 0), (0.2, 0.8, 0.02), (0.22, 0.7, 0.03)], [0.085, 0.06, 0.045, 0.035, 0.008], VINE, seg=8, n=20)]
    return o + [spike((x, y, z), (x * 1.15, y - 0.13, z), (x * 1.0, y - h, z), 0.03, EGG) for x, y, z, h in ((-0.2, -0.42, 0.02, 0.28), (0.04, -0.4, 0.12, 0.36), (0.22, -0.43, 0.02, 0.22))]


def mute_bell():
    """Chuông cầm tay của tu viện, quả lắc bị quấn vải và xích quanh miệng."""
    o = [lathe([(0.37, -0.42), (0.39, -0.38), (0.3, -0.24), (0.245, -0.02), (0.22, 0.12), (0.13, 0.22), (0.05, 0.25)], BRONZE, seg=36)]
    o += [ring((0, y, 0), r, 0.02, GOLDI, seg=36, n=7) for y, r in ((-0.37, 0.385), (-0.2, 0.29), (0.08, 0.232))] + [ball((0, -0.42, 0), (0.34, 0.02, 0.34), VOID, 20, 6)]
    o += [ball((0, -0.52, 0.02), (0.13, 0.13, 0.13), CREAM, 14, 10)] + [ring((0, -0.52, 0.02), 0.125, 0.025, CREAM, (a, 0, b), 22, 6) for a, b in ((0.3, 0.5), (-0.4, -0.4), (1.2, 0.2))]
    # tay cầm và thập giá
    o += [tube([(0, 0.22, 0), (0, 0.36, 0), (0, 0.52, 0), (0, 0.62, 0)], [0.045, 0.06, 0.045, 0.05], WOODI, seg=10, n=12), ring((0, 0.27, 0), 0.055, 0.025, GOLDI, seg=18, n=7), ring((0, 0.62, 0), 0.052, 0.024, GOLDI, seg=18, n=7)]
    o += [box((0, 0.8, 0), (0.06, 0.32, 0.05), GOLDI, b=0.014), box((0, 0.84, 0), (0.22, 0.06, 0.05), GOLDI, b=0.014)]
    o += [gem((0, 0.84, 0.035), 0.035, 0.05, VIOLET)] + both(lambda s: [ball((s * 0.09, -0.06, 0.225), (0.028, 0.05, 0.02), VOID, 8, 6), tube([(s * 0.09, -0.1, 0.24), (s * 0.1, -0.2, 0.275), (s * 0.11, -0.3, 0.325)], [0.012, 0.018, 0.02], SILVER, seg=6)])
    path = [(math.cos(a) * 0.33, -0.27 - 0.1 * math.sin(a * 1.0), math.sin(a) * 0.33) for a in [i / 26 * 2 * PI for i in range(27)]]
    return at(o + chain(path, IRONI, 0.05, 0.014), rot=R(0, 0, -0.2))


# ---------- mũ ----------

def legion_helm():
    """Mũ trụ quân đoàn: mào lông ngang màu đồng xanh, che má, không có mặt."""
    o = [lathe([(0.37, -0.12), (0.385, -0.08), (0.36, 0.02), (0.345, 0.18), (0.26, 0.36), (0.1, 0.45), (0.01, 0.46)], VERDI, seg=34), ball((0, -0.12, 0.01), (0.3, 0.36, 0.28), VOID, 18, 12)]
    o += [ring((0, -0.07, 0), 0.385, 0.026, GOLDI, seg=34, n=7), tube([(-0.36, 0.02, 0.12), (-0.2, 0.08, 0.33), (0, 0.13, 0.4), (0.2, 0.08, 0.33), (0.36, 0.02, 0.12)], [0.026, 0.04, 0.05, 0.04, 0.026], GOLDI, seg=7, n=22)]
    # che má và gáy
    o += both(lambda s: [sheet(6, 10, lambda u, v: (s * (0.355 - 0.17 * u - 0.1 * v * v), -0.08 - 0.5 * v * (1 - 0.35 * abs(u - 0.4)), 0.1 + 0.24 * u + 0.04 * v), VERDI, thick=0.03), ball((s * 0.31, -0.02, 0.22), 0.04, GOLDI, 10, 7)])
    o += [sheet(12, 5, lambda u, v: (math.sin((u - 0.5) * 2.6) * (0.35 + 0.14 * v), -0.1 - 0.26 * v, -math.cos((u - 0.5) * 2.6) * (0.33 + 0.16 * v)), VERDI, thick=0.025)]
    # mào ngang
    o += [tube(arc((0, 0.2), 0.32, -1.35, 1.35, 9), [0.04] * 9, GOLDI, seg=6, n=26)]
    n = 21
    return o + [tube([V((math.sin(a) * 0.32, 0.2 + math.cos(a) * 0.32, 0)), V((math.sin(a) * 0.47, 0.2 + math.cos(a) * 0.47, 0.03 * (-1) ** i)), V((math.sin(a * 1.04) * 0.64, 0.2 + math.cos(a * 1.04) * 0.64, 0))], [0.04, 0.06, 0.022], TEAL, seg=6, n=6) for i in range(n) for a in [(i / (n - 1) - 0.5) * 2.7]]


def frost_mask():
    """Nửa mặt sọ phủ sương, vương miện tinh thể mọc từ trán, nhũ băng thay hàm dưới."""
    o = [p for p in bigskull(jaw=False)]
    for p in o:
        if p.mat is BONEI:
            p.mat = COLDBONE
    o += [ball((s * 0.117, 0.015, 0.2), 0.042, ICE, 10, 8) for s in (1, -1)]
    o += [crystal((math.sin(a) * 0.27, 0.22 + math.cos(a) * 0.12, 0.12 - abs(a) * 0.06), (math.sin(a) * 1.1, math.cos(a) + 0.12, 0.05), h, r) for a, h, r in ((0, 0.62, 0.085), (0.48, 0.46, 0.07), (-0.5, 0.5, 0.07), (0.95, 0.4, 0.06), (-1.0, 0.36, 0.062), (1.45, 0.3, 0.05), (-1.5, 0.32, 0.05))]
    o += [spike((x, -0.3 + abs(x) * 0.5, 0.25 - abs(x) * 0.5), (x * 1.05, -0.45, 0.25 - abs(x) * 0.5), (x * 1.0, -0.74 + abs(x) * 0.9 + 0.08 * (i % 2), 0.22 - abs(x) * 0.4), 0.034, ICE) for i, x in enumerate((-0.23, -0.15, -0.07, 0.01, 0.09, 0.17, 0.24))]
    return o


def bone_king_crown():
    """Vương miện ghép bằng xương: vành là xương ống nối vòng, chĩa lên là bàn tay và xương đùi, sọ chúa ở giữa."""
    ang = lambda i, n: i / n * 2 * PI + PI / 2
    o = [p for i in range(8) for a, b in [(ang(i, 8), ang(i + 1, 8))] for y in (-0.08, 0.08) for p in bone((math.cos(a) * 0.42, y, math.sin(a) * 0.42), (math.cos(b) * 0.42, y, math.sin(b) * 0.42), 0.045, up=(0, 1, 0))]
    o += [p for i in range(1, 8) for a in [ang(i, 8)] for h in [0.66 - 0.2 * (i % 2)] for p in bone((math.cos(a) * 0.42, 0.06, math.sin(a) * 0.42), (math.cos(a) * 0.54, h, math.sin(a) * 0.54), 0.05)]
    o += [spike((math.cos(a) * 0.5, 0.3, math.sin(a) * 0.5), (math.cos(a) * 0.62, 0.36, math.sin(a) * 0.62), (math.cos(a) * 0.68, 0.52, math.sin(a) * 0.68), 0.036, BONEI) for i in range(8) for a in [ang(i + 0.5, 8)]]
    o += at(bigskull(0.3), (0, 0.16, 0.42)) + [ball((s * 0.07, 0.17, 0.55), 0.026, WOUND, 8, 6) for s in (1, -1)]
    # bàn tay xương xòe trên đỉnh sọ
    for x, h in ((-0.17, 0.3), (-0.09, 0.42), (0.0, 0.47), (0.09, 0.42), (0.17, 0.3)):
        o += bone((x * 0.4, 0.38, 0.36), (x * 0.95, 0.38 + h * 0.55, 0.36), 0.026) + [spike((x * 0.95, 0.38 + h * 0.55, 0.36), (x * 1.3, 0.38 + h * 0.85, 0.39), (x * 1.35, 0.4 + h * 1.2, 0.42), 0.03, BONEI)]
    return o + [ring((0, 0, 0), 0.385, 0.05, IRONI, seg=40, n=7, sq=1.8)]


def weeping_mask():
    """Mặt nạ sứ nhắm mắt, nước mắt bạc chảy dài, vầng hào quang gai sau đầu."""
    e = lambda p, r: ball(p, r, PORCELAIN, seg=20, rings=14)
    face = [e((0, 0.06, 0), (0.29, 0.37, 0.2)), e((0, -0.2, 0.03), (0.19, 0.2, 0.17)), tube([(0, 0.12, 0.17), (0, 0.0, 0.235), (0, -0.045, 0.24)], [0.032, 0.038, 0.05], PORCELAIN, seg=8), e((0, -0.165, 0.18), (0.065, 0.026, 0.04)), e((0, -0.2, 0.175), (0.052, 0.024, 0.036)), e((0, -0.31, 0.12), (0.075, 0.06, 0.07))]
    face += both(lambda s: [e((s * 0.15, -0.05, 0.11), (0.1, 0.09, 0.09)), tube([(s * 0.04, 0.15, 0.2), (s * 0.12, 0.175, 0.19), (s * 0.215, 0.12, 0.13)], [0.02, 0.026, 0.014], PORCELAIN, seg=7)])
    cut = both(lambda s: [ball((s * 0.12, 0.065, 0.21), (0.068, 0.034, 0.09), PORCELAIN, 14, 10)])
    o = [sculpt(face, PORCELAIN, voxel=0.014, smooth=3, tris=3600, cut=cut), ball((0, 0.03, -0.02), (0.24, 0.3, 0.17), VOID, 16, 12)]
    o += both(lambda s: [tube([(s * 0.12, 0.05, 0.195), (s * 0.135, -0.06, 0.212), (s * 0.13, -0.2, 0.185), (s * 0.12, -0.36, 0.17)], [0.018, 0.022, 0.024, 0.02], SILVER, seg=7, n=16), lathe([(0.003, -0.065), (0.036, -0.03), (0.04, 0.005), (0.003, 0.1)], SILVER, (s * 0.12, -0.44, 0.17), 10, caps=(False, False)), tube([(s * 0.05, 0.05, 0.2), (s * 0.12, 0.028, 0.215), (s * 0.19, 0.06, 0.165)], [0.012] * 3, BLACK, seg=5)])
    # khăn đen và hào quang
    o += [tube(arc((0, 0.04), 0.34, -2.3, 2.3, 11, -0.03), [0.03, 0.07, 0.08] + [0.075] * 5 + [0.08, 0.07, 0.03], BLACK, seg=9, n=36)]
    o += [ring((0, 0.12, -0.1), 0.5, 0.026, GOLDI, (PI / 2, 0, 0), 44, 8)]
    return o + [spike((math.sin(a) * 0.5, 0.12 + math.cos(a) * 0.5, -0.1), (math.sin(a) * 0.58, 0.12 + math.cos(a) * 0.58, -0.1), (math.sin(a) * h, 0.12 + math.cos(a) * h, -0.1), 0.036, GOLDI) for i in range(13) for a in [(i / 12 - 0.5) * 4.2] for h in [0.78 - 0.1 * (i % 2)]]


# ---------- giáp ----------

def grave_cloak():
    """Áo choàng lục có mũ trùm đội sẵn, hai vai là bia mộ, đèn hồn đeo ở thắt lưng."""
    f, o = drape([-0.85, -0.45, 0.05, 0.26, 0.38], [0.6, 0.47, 0.4, 0.36, 0.2], SHROUD, gap=0.42, fold=0.08, ragged=0.16)
    o += [lathe([(0.33, -0.72), (0.28, -0.2), (0.27, 0.15), (0.14, 0.34)], VOID, seg=20, squash=0.55, caps=(True, True))] + edges(f, 0.024, LEATHER)
    hood = lambda u, v: V((math.sin((u - 0.5) * 4.7) * 0.27 * (1 - 0.5 * v ** 3), 0.28 + 0.62 * v, -math.cos((u - 0.5) * 4.7) * 0.25 * (1 - 0.62 * v ** 3) - 0.03))
    o += [sheet(30, 16, hood, SHROUD, thick=0.03, loc=lambda u, v: (v, u * 2, 0)), ball((0, 0.54, -0.05), (0.2, 0.26, 0.17), VOID, 16, 12)] + edges(hood, 0.024, LEATHER) + folds(0.36, 0.2, SHROUD, 2)

    def slab(s):
        m = R(0, s * 0.3, -s * 0.24)
        p = [box((0, 0.0, 0), (0.24, 0.3, 0.09), SLAB, b=0.02, j=0.008), cyl((0, 0.15, 0), 0.12, 0.09, SLAB, 18, (PI / 2, 0, 0)), box((0, 0.12, 0.05), (0.03, 0.17, 0.02), SPIRIT), box((0, 0.145, 0.05), (0.11, 0.03, 0.02), SPIRIT)]
        return at(p, (s * 0.385, 0.34, 0.06), rot=m)
    o += both(slab) + [tube([(-0.32, -0.02, 0.24), (0, -0.09, 0.31), (0.32, -0.02, 0.24)], [0.03] * 3, LEATHER, seg=6)]
    o += [ring((0.0, -0.15, 0.32), 0.05, 0.014, IRONI, (PI / 2, 0, 0), 16, 6), lathe([(0.09, -0.12), (0.1, -0.1), (0.075, 0.09), (0.02, 0.15)], SPIRIT, (0, -0.34, 0.32), 8)]
    return o + [ring((0, y, 0.32), r, 0.018, IRONI, seg=8, n=6) for y, r in ((-0.45, 0.1), (-0.24, 0.075))] + [tube([(math.cos(a) * 0.1, -0.45, 0.32 + math.sin(a) * 0.1), (math.cos(a) * 0.095, -0.34, 0.32 + math.sin(a) * 0.095), (math.cos(a) * 0.075, -0.24, 0.32 + math.sin(a) * 0.075)], [0.014] * 3, IRONI, seg=5) for a in (0.4, 1.57, 2.74, 4.7)]


def blood_robe():
    """Huyết bào: tay dài thướt tha, đuôi áo xòe nhọn, cổ dựng ôm vầng trăng khuyết."""
    f, o = drape([-0.92, -0.5, -0.1, 0.2, 0.36, 0.45], [0.72, 0.44, 0.29, 0.32, 0.3, 0.15], SCARLET, gap=0.16, fold=0.09, n=9, ragged=0.16)
    o += torso(BLACK, 0.9, -0.7) + edges(f, 0.022, GOLDI)
    g, collar = drape([0.38, 0.58, 0.86], [0.17, 0.29, 0.44], SCARLET, gap=1.0, fold=0.03)
    o += collar + edges(g, 0.02, GOLDI) + belt(-0.12, 1.02, GOLDI)
    # tay áo xẻ dài như cánh dơi
    o += both(lambda s: [tube([(s * 0.24, 0.32, 0), (s * 0.44, 0.12, 0.02), (s * 0.58, -0.14, 0.06)], [0.115, 0.12, 0.15], SCARLET, seg=14, n=10, flat=0.75), sheet(8, 12, lambda u, v: (s * (0.46 + 0.24 * u + 0.05 * math.sin(v * 4)), -0.02 - 0.12 * u - 0.6 * v * (0.35 + 0.65 * abs(math.sin(u * 4.6 + 0.5))), 0.05 + 0.03 * math.sin(u * 9)), SCARLET, thick=0.022)])
    o += [tube(arc((0, 0.17), 0.12, -2.5, 2.5, 7, 0.27), [0.004, 0.024, 0.036, 0.04, 0.036, 0.024, 0.004], GOLDI, seg=7, n=24), ball((0, 0.18, 0.26), (0.06, 0.06, 0.04), MOON, 14, 9)]
    return o + both(lambda s: [tube([(s * 0.03, -0.14, 0.24), (s * 0.07, -0.42, 0.33), (s * 0.05, -0.72, 0.42)], [0.026, 0.024, 0.03], GOLDI, seg=6, flat=0.5)])


def furnace():
    """Giáp là cái lò: cửa lò rực than giữa ngực, ống khói trên vai."""
    o = [lathe([(0.27, -0.6), (0.3, -0.55), (0.29, -0.34), (0.38, -0.05), (0.42, 0.18), (0.36, 0.36), (0.2, 0.45), (0.15, 0.47)], BASALT, seg=32, squash=0.74, caps=(True, False)), ball((0, 0.44, 0), (0.14, 0.05, 0.1), VOID, 16, 8)]
    o += [ball((0, 0.05, 0.25), (0.2, 0.21, 0.09), LAVA, 20, 12), ring((0, 0.05, 0.305), 0.205, 0.04, IRONI, (PI / 2, 0, 0), 30, 8)]
    o += [tube([(x, 0.05 - h, 0.33), (x, 0.05, 0.36), (x, 0.05 + h, 0.33)], [0.02] * 3, IRONI, seg=6) for x, h in ((-0.12, 0.15), (-0.04, 0.19), (0.04, 0.19), (0.12, 0.15))]
    o += [ball((math.sin(a) * 0.205, 0.05 + math.cos(a) * 0.205, 0.335), 0.024, BRONZE, 8, 6) for a in [i / 8 * 2 * PI + 0.2 for i in range(8)]]
    # khe nứt lan từ cửa lò
    o += [tube([V((x0, y0, 0.29)), V((x1, y1, z1)), V((x2, y2, z2))], [0.02, 0.016, 0.004], LAVA, seg=5, n=8, j=0.012) for x0, y0, x1, y1, z1, x2, y2, z2 in ((-0.1, -0.16, -0.14, -0.3, 0.215, -0.08, -0.46, 0.205), (0.1, -0.15, 0.17, -0.26, 0.2, 0.15, -0.42, 0.185), (0.16, 0.2, 0.26, 0.28, 0.2, 0.27, 0.36, 0.1), (-0.16, 0.2, -0.27, 0.26, 0.2, -0.3, 0.33, 0.1))]

    def side(s):
        p = [ball((s * 0.43, 0.32, 0), (0.2, 0.13, 0.21), BASALT, 16, 10, (0, 0, -s * 0.4)), ring((s * 0.45, 0.26, 0), 0.19, 0.026, BRONZE, (0, 0, -s * 0.4), 26, 7)]
        for x, h, r in ((0.36, 0.34, 0.066), (0.52, 0.22, 0.054)):
            p += [cyl((s * x, 0.42 + h / 2, -0.05), r, h, IRONI, 14), ring((s * x, 0.42 + h, -0.05), r, 0.022, BRONZE, seg=16, n=6), ball((s * x, 0.42 + h, -0.05), (r * 0.85, 0.02, r * 0.85), LAVA, 10, 6), spike((s * x, 0.42 + h, -0.05), (s * x + 0.03, 0.5 + h, -0.05), (s * x - 0.01, 0.62 + h, -0.05), r * 0.72, LAVA)]
        return p
    o += both(side) + belt(-0.4, 1.12, BRONZE)
    return o + [box((math.sin(a) * 0.32, -0.66, math.cos(a) * 0.25), (0.16, 0.3, 0.04), BASALT, (0.1, a, 0), b=0.015, j=0.008) for a in (-1.2, -0.6, 0, 0.6, 1.2)]


# ---------- găng ----------

def standard_bearer():
    """Găng sắt nắm chặt cán cờ, lá cờ đồng xanh rách bay."""
    fist = [ball((0, 0.02, 0), (0.17, 0.17, 0.13), LEATHER, 16, 12), tube([(0, -0.08, 0), (0, -0.36, 0)], [0.13, 0.12], LEATHER, seg=14)]
    fist += [tube([(-0.16, 0.1 - i * 0.075, 0.03), (-0.03, 0.115 - i * 0.078, 0.17), (0.13, 0.09 - i * 0.075, 0.09)], [0.046, 0.05, 0.044], LEATHER, seg=9) for i in range(4)] + [tube([(0.16, -0.08, 0.02), (0.14, 0.1, 0.12), (-0.02, 0.17, 0.16)], [0.055, 0.052, 0.045], LEATHER, seg=9)]
    o = [sculpt(fist, LEATHER, voxel=0.016, smooth=2, tris=2400)]
    o += [ball((-0.04, 0.115 - i * 0.078, 0.2), (0.075, 0.04, 0.036), VERDI, 10, 7) for i in range(4)]
    o += cuff(-0.2, -0.6, 0.145, 0.23, VERDI, GOLDI) + [ring((0, -0.38, 0), 0.19, 0.022, GOLDI, seg=28, n=7, flat=0.72), gem((0, -0.36, 0.145), 0.045, 0.08, TEAL)]
    o = at(o, scale=1.75)  # găng là vật chính, cờ chỉ là thứ nó cầm
    m = R(0, 0, 0.2)
    pole = [cyl((0, 0.32, 0.09), 0.04, 1.5, WOODI, 10, caps=(True, True)), lathe([(0.03, -0.06), (0.075, 0.03), (0.05, 0.12), (0.003, 0.3)], GOLDI, (0, 1.08, 0.09), 8, squash=0.45), ring((0, 1.03, 0.09), 0.042, 0.02, GOLDI, seg=14, n=6)]
    pole += [tube([(-0.05, 0.94, 0.09), (0.25, 0.95, 0.09), (0.56, 0.94, 0.09)], [0.026] * 3, WOODI, seg=7)]
    pole += [sheet(12, 14, lambda u, v: (0.03 + 0.5 * u + 0.05 * v * math.sin(v * 4), 0.93 - v * (0.56 - 0.2 * abs(math.sin(u * PI * 2.0)) * (1 if v > 0.5 else 0.6)), 0.1 + 0.035 * math.sin(u * 7 + v * 4) * v), TEAL, thick=0.02)]
    pole += skull((0.28, 0.72, 0.15), 0.09, 350)
    return o + at(pole, rot=m)


def marrow_claws():
    """Bàn tay xương lạnh, mỗi ngón một vuốt băng dài, cụm tinh thể ở cổ tay."""
    fs = fingers(0.85, 1.7)
    o = skeleton_hand(0.85, 1.7, r=0.042)
    for p in o:
        p.mat = COLDBONE
    for f in fs:
        d = (f[2] - f[1]).normalized()
        o.append(crystal(f[2] - d * 0.02, d + V((0, 0, 0.12)), 0.42, 0.055, seg=5))
    o += cuff(-0.27, -0.56, 0.12, 0.17, SILVER, ICE) + [ball((0, 0.0, 0.05), (0.075, 0.09, 0.05), ICE, 12, 8)]
    return o + both(lambda s: [crystal((s * 0.12, -0.36 - k * 0.09, 0.02), (s, 0.75 - k * 0.65, 0.12), 0.34 - k * 0.05, 0.052) for k in range(3)])


def ember_fist():
    """Nắm đấm đá núi lửa, than rực trong khe, lửa liếm trên đốt ngón."""
    xs = (-0.26, -0.09, 0.08, 0.245)
    fist = [ball((0, 0.0, -0.02), (0.33, 0.27, 0.19), BASALT, 18, 12), tube([(0, -0.12, 0), (0, -0.42, 0)], [0.19, 0.16], BASALT, seg=14)]
    o = [sculpt(fist, BASALT, voxel=0.022, smooth=2, tris=1600)]
    # bốn ngón gập và ngón cái đè ngang, khe giữa các ngón là than rực
    o += [ball((0, 0.02, 0.1), (0.31, 0.2, 0.12), LAVA, 18, 10)]
    for x in xs:
        y = 0.15 - 0.5 * x * x
        o += [box((x, y, 0.1), (0.15, 0.17, 0.24), BASALT, (0.25, 0, -x * 0.35), j=0.012, b=0.045), box((x * 0.98, y - 0.165, 0.18), (0.145, 0.17, 0.13), BASALT, (-0.1, 0, -x * 0.2), j=0.012, b=0.04)]
    o += [tube([(0.3, -0.2, 0.06), (0.27, -0.12, 0.2), (0.06, -0.13, 0.3), (-0.06, -0.12, 0.29)], [0.095, 0.09, 0.082, 0.06], BASALT, seg=8, n=10, j=0.012)]
    # vết nứt trên cổ tay, còng sắt
    o += [tube([(x, -0.22, 0.16), (x * 0.4 + 0.03, -0.32, 0.168), (x * 1.2, -0.44, 0.165)], [0.02, 0.022, 0.006], LAVA, seg=6, n=10, j=0.012) for x in (-0.1, 0.07)]
    o += cuff(-0.4, -0.62, 0.18, 0.25, IRONI, BRONZE, flat=0.85) + [ball((math.sin(a) * 0.215, -0.52, math.cos(a) * 0.185), 0.03, LAVA, 8, 6) for a in (-1.0, -0.35, 0.35, 1.0)]
    return o + [tube([(x, 0.2, 0.04), (x * 1.15 + 0.04, 0.34, 0.02), (x * 1.05 - 0.03, 0.34 + h * 0.6, 0.02), (x * 1.2 + 0.02, 0.34 + h, 0.0)], [0.075, 0.066, 0.034, 0.004], LAVA, seg=8, n=14) for x, h in ((-0.25, 0.14), (-0.09, 0.32), (0.08, 0.22), (0.24, 0.12))]


# ---------- giày ----------

def march_boots():
    """Ủng hành quân: đai chéo đồng xanh, tà vải ngắn quanh miệng, đinh đế, cánh nhỏ của lính truyền tin."""
    def one(s):
        o = boot(BLACK, 0.6, 0.12, 0.15, 0.34, w=0.115) + [hoop(0.6, 0.165, GOLDI, 0.028)]
        o += [box((math.cos(a) * 0.185, 0.47, -0.06 + math.sin(a) * 0.185), (0.1, 0.24, 0.022), TEAL, (0.0, PI / 2 - a, 0), b=0.008, j=0.006) for a in [i / 9 * 2 * PI for i in range(9)]]
        o += [hoop(0.22 + k * 0.075, 0.132, VERDI, 0.022, sq=1.5) for k in range(2)] + [tube([(x, 0.14, 0.12), (-x * 0.3, 0.13, 0.24), (-x, 0.07, 0.36)], [0.024, 0.026, 0.022], VERDI, seg=6, flat=0.7) for x in (0.1, -0.1)]
        o += [lathe([(0.032, 0), (0.02, -0.05), (0.004, -0.085)][::-1], IRONI, (x, 0.0, z), 7) for x, z in ((0.06, 0.32), (-0.06, 0.32), (0.07, 0.12), (-0.07, 0.12), (0, -0.12))]
        return o + [tube([(s * 0.13, 0.62, -0.05), (s * (0.2 + k * 0.05), 0.74 + k * 0.02, -0.1 - k * 0.03), (s * (0.2 + k * 0.1), 0.98 - k * 0.1, -0.18 - k * 0.07)], [0.03, 0.055, 0.006], VERDI, seg=6, n=8, flat=0.35) for k in range(3)] + [ball((0, 0.6, 0.11), 0.05, GOLDI, 12, 8)]
    return pair(one, gap=0.22, step=0.2)


def ice_boots():
    """Giày đóng băng: cụm băng ở gấu, tinh thể vươn lên quanh miệng, mũi là mảnh băng nhọn."""
    def one(s):
        o = boot(COLDBONE, 0.42, 0.12, 0.15, 0.33, w=0.11) + [hoop(0.42, 0.16, SILVER, 0.026), hoop(0.25, 0.13, SILVER, 0.02)]
        o += [crystal((math.cos(a) * 0.14, 0.36, -0.06 + math.sin(a) * 0.14), (math.cos(a) * 0.5, 1, math.sin(a) * 0.5), 0.34 + 0.18 * (i % 2), 0.06) for i, a in enumerate([k / 7 * 2 * PI + 0.3 for k in range(7)])]
        o += [crystal((0, 0.07, 0.33), (0, 0.16, 1), 0.3, 0.075), crystal((0.06, 0.05, 0.28), (0.6, 0.3, 1), 0.2, 0.05), crystal((-0.06, 0.05, 0.28), (-0.6, 0.3, 1), 0.2, 0.05)]
        return o + [crystal((x, 0.0, z), (x * 5, 0.75, (z - 0.1) * 2.2), 0.2, 0.05) for x, z in ((0.1, 0.12), (-0.1, 0.12), (0.1, -0.08), (-0.1, -0.08), (0.0, -0.16))]
    return pair(one, gap=0.2, step=0.22)


# ---------- dây chuyền, nhẫn ----------

def nameless_tags():
    """Ba thẻ bài kim loại trên dây xích, mặt thẻ bị cạo trắng."""
    o = chain(loop(0.4, 0.5, 0.36, 41), SILVER, 0.034, 0.011) + [ring((0, -0.17, 0), 0.05, 0.016, SILVER, (PI / 2, 0, 0), 18, 7)]

    def tag(x, y, a, z):
        p = [box((0, -0.2, 0), (0.22, 0.34, 0.032), VERDI, b=0.012), ring((0, -0.055, 0.0), 0.03, 0.012, GOLDI, (PI / 2, 0, 0), 14, 6)]
        p += both(lambda s: [cyl((s * 0.0, -0.2 + s * 0.17, 0), 0.11, 0.032, VERDI, 18, (PI / 2, 0, 0), squash=0.45)])
        p += [box((0, -0.15 - k * 0.06, 0.018), (0.14 - 0.03 * k, 0.018, 0.012), BLACK, (0, 0, ri(-0.15, 0.15))) for k in range(3)] + [tube([(-0.09, -0.32, 0.02), (0, -0.2, 0.022), (0.08, -0.1, 0.02)], [0.008] * 3, SILVER, seg=5)]
        return at(p, (x, y, z), rot=R(0, 0, a))
    return o + tag(-0.06, -0.16, -1.05, -0.02) + tag(0.06, -0.16, 1.05, 0.0) + tag(0, -0.21, 0.02, 0.05)


def cold_spine():
    """Vòng đốt sống băng: đốt nhỏ dần lên gáy, giữa là đốt lớn ôm tinh thể."""
    path = [V(p) for p in loop(0.45, 0.52, 0.3, 21)]
    o = [tube(path, [0.02] * 21, SILVER, seg=6, n=60)]
    for i in range(2, 19):
        d = path[i + 1] - path[i - 1]
        k = abs(i - 10) / 8
        o += vertebra(path[i], 0.05 + 0.024 * k, turn_to(d), COLDBONE)
    o += vertebra((0, -0.26, 0.02), 0.115, R(), COLDBONE)
    return o + [crystal((x, -0.34, 0.03), (x * 5, -1, 0.05), h, 0.05) for x, h in ((0, 0.46), (0.07, 0.3), (-0.07, 0.3))] + [ball((0, -0.26, 0.13), 0.05, ICE, 10, 8)]


def bog_cord():
    """Dây rốn đầm lầy: hai sợi dây leo xoắn vào nhau, đầu buông là bọc bùn còn sáng."""
    base = loop(0.42, 0.46, 0.36, 41)
    o = [tube([V(p) + V((math.cos(i * 0.9 + q) * 0.034, math.sin(i * 0.9 + q) * 0.034, math.sin(i * 0.9 + q) * 0.034)) for i, p in enumerate(base)], [0.036 if q else 0.044] * 41, m, seg=7, n=120) for q, m in ((0, VINE), (PI, MUD))]
    o += [tube([(0, -0.08, 0.02), (0.06, -0.24, 0.05), (-0.05, -0.38, 0.05), (0.0, -0.5, 0.03)], [0.055, 0.05, 0.055, 0.075], VINE, seg=9, n=18, j=0.012)]
    o += [ball((0, -0.64, 0.03), (0.15, 0.18, 0.14), EGG, 16, 12)] + [tube([(x * 0.3, -0.46, 0.06), (x * 1.5, -0.6, 0.16 - abs(x) * 0.6), (x * 0.5, -0.86, 0.06)], [0.034, 0.026, 0.008], VINE, seg=6, n=12) for x in (-0.13, -0.03, 0.08, 0.14)]
    leaf = lambda p, d: tube([V(p), V(p) + V(d) * 0.5 + V((0, 0, 0.03)), V(p) + V(d)], [0.012, 0.055, 0.004], SHROUD, seg=6, n=8, flat=0.25)
    return o + [leaf((0.4, 0.42, 0.03), (0.17, 0.1, 0)), leaf((-0.4, 0.3, 0.03), (-0.18, -0.02, 0)), leaf((0.26, 0.04, 0.04), (0.16, -0.12, 0)), leaf((-0.22, 0.02, 0.04), (-0.13, -0.15, 0)), leaf((-0.2, 0.68, 0.03), (-0.1, 0.15, 0))]


def warden_ring():
    """Nhẫn đá có tấm bia nhỏ dựng trên mặt, dấu thập giá sáng lục, rêu bò quanh."""
    o = [ring((0, -0.12, 0), 0.34, 0.07, SLAB, (PI / 2, 0, 0), 44, 10, 1.4), ring((0, -0.12, 0.075), 0.345, 0.018, IRONI, (PI / 2, 0, 0), 44, 6), ring((0, -0.12, -0.075), 0.345, 0.018, IRONI, (PI / 2, 0, 0), 44, 6)]
    o += [box((0, 0.27, 0), (0.42, 0.09, 0.26), SLAB, b=0.02, j=0.006), box((0, 0.45, 0), (0.3, 0.32, 0.12), SLAB, b=0.02, j=0.006), cyl((0, 0.6, 0), 0.15, 0.12, SLAB, 22, (PI / 2, 0, 0))]
    o += [box((0, 0.51, 0.065), (0.045, 0.28, 0.03), SPIRIT), box((0, 0.56, 0.065), (0.17, 0.045, 0.03), SPIRIT)]
    o += [tube([(-0.36, 0.0, 0.09), (-0.24, 0.24, 0.13), (-0.12, 0.36, 0.09), (-0.17, 0.56, 0.08), (-0.05, 0.75, 0.05)], [0.024, 0.024, 0.02, 0.016, 0.005], VINE, seg=6, n=24)]
    return o + both(lambda s: [spike((s * 0.2, 0.27, 0.06), (s * 0.3, 0.38, 0.06), (s * 0.3, 0.54, 0.03), 0.036, IRONI)])


def moon_eye():
    """Nhẫn vàng đen: trăng khuyết đỏ ôm con mắt máu."""
    o = [ring((0, -0.2, 0), 0.32, 0.05, BLACK, (PI / 2, 0, 0), 44, 10, 1.5), ring((0, -0.2, 0.06), 0.335, 0.018, GOLDI, (PI / 2, 0, 0), 44, 6), ring((0, -0.2, -0.06), 0.335, 0.018, GOLDI, (PI / 2, 0, 0), 44, 6)]
    o += [tube([(math.sin(a) * 0.3, 0.42 - math.cos(a) * 0.3, 0.02) for a in (-2.7, -1.9, -1.0, 0, 1.0, 1.9, 2.7)], [0.004, 0.05, 0.085, 0.1, 0.085, 0.05, 0.004], MOON, seg=10, n=36, flat=0.7)]
    o += [ball((0, 0.46, 0.03), (0.17, 0.17, 0.15), EYE, 22, 14), ball((0, 0.46, 0.115), (0.098, 0.098, 0.085), RUBY, 18, 12), ball((0, 0.46, 0.185), (0.024, 0.075, 0.03), VOID, 10, 8)]
    return o + both(lambda s: [tube([(s * 0.3, -0.12, 0.02), (s * 0.4, 0.06, 0.03), (s * 0.3, 0.2, 0.05)], [0.012, 0.045, 0.02], GOLDI, seg=7, n=12)]) + [lathe([(0.003, -0.09), (0.036, -0.045), (0.04, -0.01), (0.003, 0.08)], RUBY, (0, 0.08, 0.13), 10, caps=(False, False))]


# ---------- Hồi Hai: đồ của Vorr và Người Lái Đò ----------
FELT = M('felt', (0.035, 0.085, 0.1), (0.014, 0.036, 0.045), 'cloth', rough=0.7, edge=(0.22, 0.4, 0.42), wear=0.6, bump=0.01, vary=0.25)
WEEDI = M('weed', (0.09, 0.2, 0.07), (0.035, 0.09, 0.03), rough=0.25, edge=(0.4, 0.55, 0.2), wear=0.5, bump=0.01, vary=0.3)
SHELLI = M('shell', (0.66, 0.62, 0.52), (0.4, 0.37, 0.32), 'stone', rough=0.7, edge=(0.95, 0.92, 0.82), wear=0.7, bump=0.01, vary=0.3)
LAMPI = M('lampglow', (1.0, 0.75, 0.32), (1.0, 0.5, 0.12), rough=0.12, wear=0.2, edge=(1, 0.95, 0.75), glow=(0.9, 0.45, 0.1), vary=0.2)
BRASSI = M('seabrass', (0.5, 0.34, 0.12), (0.13, 0.27, 0.22), 'metal', rough=0.34, metal=0.85, edge=(1, 0.8, 0.45), wear=1.0, bump=0.008, radius=0.012)
CAPE = M('cape', (0.46, 0.33, 0.14), (0.2, 0.13, 0.055), 'straw', rough=0.95, edge=(0.78, 0.62, 0.34), wear=0.5, bump=0.02, vary=0.35)


def barnacles(points, r=0.035):
    """Hà biển bám: nón cụt miệng tối."""
    return [q for i, (p, d) in enumerate(points) for s in [r * (0.7 + 0.5 * (i * 7 % 5) / 4)] for q in (lathe([(s, 0), (s * 0.62, s * 0.8), (s * 0.4, s * 0.84)], SHELLI, p, 9, turn_to(d), caps=(True, False)), ball(V(p) + V(d).normalized() * s * 0.7, s * 0.4, VOID, 7, 5))]


def tricorn():
    """Mũ ba góc sũng nước: vành viền đồng, rong vắt qua, hà bám một bên."""
    brim = lambda u, v: V((math.sin(u * 2 * PI) * (0.27 + v * (0.27 + 0.11 * math.cos(u * 6 * PI))), -0.1 + v ** 1.5 * 0.36 * (0.5 - 0.5 * math.cos(u * 6 * PI)) - 0.07 * v * (0.5 + 0.5 * math.cos(u * 6 * PI)), math.cos(u * 2 * PI) * (0.27 + v * (0.27 + 0.11 * math.cos(u * 6 * PI)))))
    o = [lathe([(0.285, -0.12), (0.28, 0.0), (0.26, 0.13), (0.19, 0.22), (0.08, 0.26), (0.003, 0.265)], FELT, seg=32), sheet(72, 8, brim, FELT, thick=0.03), ring((0, -0.055, 0), 0.287, 0.026, LEATHER, seg=36, n=7, sq=1.4)]
    o += [tube([brim(i / 48, 1) for i in range(49)], [0.021] * 49, GOLDI, seg=7, n=96)]
    o += [lathe([(0.075, 0), (0.07, 0.022), (0.03, 0.03), (0.003, 0.03)], BRASSI, brim(1 / 6 + 0.02, 0.72) + V((0.03, 0.02, 0.05)), 18, turn_to((0.75, 0.1, 0.65)))]
    # rong vắt từ chóp xuống trước trán
    o += [tube([(x * 0.4, 0.25, 0.04), (x, 0.17, 0.24), (x * 1.3, 0.0, 0.38), (x * 1.4, -0.16, 0.56), (x * 1.2, -0.16 - h, 0.55)], [0.02, 0.034, 0.03, 0.036, 0.006], WEEDI, seg=6, n=24, flat=0.4) for x, h in ((-0.14, 0.3), (-0.05, 0.2), (0.07, 0.34))]
    return o + barnacles([((-0.2, 0.1, 0.17), (-1, 0.4, 0.8)), ((-0.25, 0.02, 0.12), (-1, 0.2, 0.5)), ((-0.17, 0.02, 0.23), (-0.6, 0.2, 1)), ((-0.14, 0.17, 0.16), (-0.6, 0.8, 0.7)), ((-0.24, 0.09, 0.07), (-1, 0.4, 0.2))], 0.042)


def pier_lamp():
    """Đèn hiệu cầu tàu: chụp đồng ám xanh, bốn thanh chắn, ngọn lửa vẫn cháy sau kính."""
    o = [lathe([(0.24, -0.5), (0.27, -0.47), (0.25, -0.4), (0.2, -0.36)], BRASSI, seg=28, caps=(True, True)), lathe([(0.17, -0.36), (0.2, -0.1), (0.19, 0.14), (0.15, 0.24)], LAMPI, seg=26)]
    o += [lathe([(0.25, 0.22), (0.26, 0.26), (0.16, 0.36), (0.12, 0.38), (0.12, 0.46), (0.15, 0.48), (0.04, 0.55), (0.003, 0.55)], BRASSI, seg=28), ring((0, 0.68, 0), 0.13, 0.022, IRONI, (PI / 2, 0, 0), 28, 8)]
    o += round_(6, lambda c, s, i: tube([(c * 0.235, -0.42, s * 0.235), (c * 0.25, -0.08, s * 0.25), (c * 0.235, 0.24, s * 0.235)], [0.017] * 3, IRONI, seg=6, n=10), 0.3)
    o += [ring((0, y, 0), 0.25, 0.018, BRASSI, seg=32, n=7) for y in (-0.2, 0.06)]
    # con số chín bằng đồng treo trước kính
    o += [ring((0, 0.0, 0.285), 0.062, 0.017, GOLDI, (PI / 2, 0, 0), 22, 7), tube([(0.062, 0.0, 0.285), (0.058, -0.1, 0.288), (-0.01, -0.17, 0.286)], [0.017, 0.017, 0.01], GOLDI, seg=7, n=12)]
    o += [tube([(-0.2, 0.3, 0.14), (-0.27, 0.12, 0.13), (-0.25, -0.14, 0.12), (-0.29, -0.34, 0.1)], [0.02, 0.034, 0.028, 0.005], WEEDI, seg=6, n=18, flat=0.4)]
    return at(o + barnacles([((0.2, -0.45, 0.17), (0.8, 0, 0.6)), ((0.13, -0.45, 0.23), (0.4, 0.1, 1)), ((0.25, -0.44, 0.07), (1, 0.2, 0.2)), ((0.17, 0.3, 0.12), (0.6, 0.8, 0.5))], 0.045), rot=R(0, 0, 0.14))


def straw_cape():
    """Áo tơi lá ba tầng, cổ quấn thừng, một bên vai sờn hẳn."""
    o = [ball((0, 0.42, 0), (0.13, 0.05, 0.1), VOID, 16, 8)]
    for y, r0, r1, n, h in ((-0.12, 0.3, 0.44, 46, 0.55), (0.14, 0.27, 0.45, 40, 0.42), (0.38, 0.15, 0.43, 34, 0.32)):  # tầng dưới dựng trước để tầng trên phủ ra ngoài
        o += drape([y - h * 0.86, y - h * 0.4, y], [r1, (r0 + r1) / 2 + 0.03, r0], CAPE, gap=0.16, fold=0.05, ragged=0.05, squash=0.72)[1]
        for i in range(n):
            a, q = (i + 0.5) / n * 2 * PI + ri(-0.03, 0.03), h * ri(0.9, 1.14)
            f = lambda r, yy: V((math.sin(a) * r, yy, math.cos(a) * r * 0.72))
            o.append(tube([f(r0 + 0.01, y), f((r0 + r1) / 2 + 0.055, y - q * 0.42), f(r1 + 0.03, y - q)], [0.02, 0.026, 0.006], CAPE, seg=5, n=8, flat=0.5))
    o += folds(0.42, 0.13, CORD, 3) + [tube([(x, 0.34, 0.15), (x * 1.8, 0.18, 0.31), (x * 1.3, -0.04, 0.4)], [0.02, 0.02, 0.012], CORD, seg=7, n=14) for x in (-0.03, 0.035)]
    return o + [ball((s * 0.045, -0.06, 0.4), 0.034, CORD, 9, 7) for s in (-1, 1)]


def three_coins():
    """Ba đồng xu lỗ vuông xâu chỉ đỏ, mòn nhẵn vì nằm lâu dưới lưỡi."""
    o = [tube(loop(0.38, 0.5, 0.36, 41), [0.017] * 41, SCARLET, seg=7, n=110), ball((0, -0.13, 0.02), (0.05, 0.045, 0.045), SCARLET, 12, 8)]

    def coin(x, y, z, a, mat):
        p = [cyl((0, 0, 0), 0.165, 0.03, mat, 34, (PI / 2, 0, 0)), box((0, 0, 0.004), (0.075, 0.075, 0.034), VOID)]
        p += [ring((0, 0, k * 0.014), 0.155, 0.014, mat, (PI / 2, 0, 0), 36, 7) for k in (1, -1)] + [box((sx * 0.046, sy * 0.046, 0.018), (0.016 if sx else 0.108, 0.016 if sy else 0.108, 0.014), mat) for sx, sy in ((1, 0), (-1, 0), (0, 1), (0, -1))]
        p += [box((math.sin(k * PI / 2) * 0.105, math.cos(k * PI / 2) * 0.105, 0.018), (0.042, 0.016, 0.01), mat, (0, 0, k * 0.8)) for k in range(4)] + [box((math.sin(k * PI / 2) * 0.105, math.cos(k * PI / 2) * 0.105 - 0.022, 0.018), (0.016, 0.04, 0.01), mat, (0, 0, k * 0.8)) for k in range(4)]
        return at(p, (x, y, z), rot=R(0.05, 0.12, a))
    o += [tube([(0, -0.13, 0.02), (x * 0.6, -0.24, 0.05), (x, y + 0.03, 0.05)], [0.013] * 3, SCARLET, seg=6, n=10) for x, y in ((-0.2, -0.36), (0.2, -0.36), (0, -0.55))]
    o += coin(-0.2, -0.38, 0.0, 0.25, BRASSI) + coin(0.2, -0.38, 0.015, -0.2, GOLDI) + coin(0, -0.58, 0.05, 0.05, GOLDI)
    return o + [tube([(x, -0.72, 0.05), (x * 2, -0.86, 0.06), (x * 3, -1.0, 0.04)], [0.011, 0.013, 0.004], SCARLET, seg=5, n=8) for x in (-0.03, 0, 0.03)]


item('Đại Hái Canh Mộ', grave_scythe, view=(0, 0.3, 0), roll=-0.5, tris=440)
item('Lưỡi Hái Huyết Nguyệt', moon_scythe, view=(0, 0.25, 0), roll=-0.35, tris=440)
item('Cột Sống Malgrath', spine_staff, view=(0, 0.3, 0), roll=-0.62, tris=580)
item('Tù Và Không Tiếng', silent_horn, view=(0.1, -0.35, 0), tris=415)
item('Ống Tủy Đông', marrow_tube, view=(0.1, 0.2, 0))
item('Bọc Trứng Chưa Nở', egg_sac, view=(0.1, 0.25, 0))
item('Chuông Nguyện Câm', mute_bell, view=(0.18, 0.2, 0), tris=415)
item('Đèn Hiệu Cầu Tàu Số Chín', pier_lamp, view=(0.12, 0.25, 0), tris=450)
item('Mũ Trụ Quân Đoàn', legion_helm, view=(0.1, 0.42, 0), tris=415)
item('Mặt Nạ Sương Cốt', frost_mask, view=(0.08, -0.28, 0), tris=450)
item('Vương Miện Chúa Tể Hài Cốt', bone_king_crown, view=(0.3, 0.2, 0), tris=680)
item('Mặt Nạ Khóc Của Isolde', weeping_mask, view=(0.03, 0.22, 0), tris=450)
item('Mũ Ba Góc Của Vorr', tricorn, view=(0.24, 0.35, 0), tris=450)
item('Áo Choàng Canh Mộ', grave_cloak, view=(0.1, 0.3, 0), tris=450)
item('Huyết Bào', blood_robe, view=(0.08, 0.18, 0), tris=440)
item('Lõi Lò Nung', furnace, view=(0.1, 0.25, 0), tris=450)
item('Áo Tơi Người Chèo', straw_cape, view=(0.08, 0.2, 0), tris=450)
item('Găng Người Cầm Cờ', standard_bearer, view=(0.06, -0.15, 0))
item('Vuốt Tủy Lạnh', marrow_claws, view=(0.05, -0.25, 0), roll=0.1, tris=490)
item('Nắm Đấm Than Hồng', ember_fist, view=(0.12, -0.35, 0), roll=-0.1)
item('Ủng Hành Quân Đêm', march_boots, **SHOE, tris=415)
item('Giày Băng Mộ', ice_boots, **SHOE, tris=450)
item('Thẻ Bài Vô Danh', nameless_tags, view=(0.05, 0.25, 0), tris=415)
item('Đốt Sống Buốt', cold_spine, view=(0.1, 0.2, 0), tris=580)
item('Dây Rốn Đầm Lầy', bog_cord, view=(0.05, 0.2, 0), tris=415)
item('Ba Đồng Dưới Lưỡi', three_coins, view=(0.05, 0.25, 0), tris=450)
item('Nhẫn Canh Mộ', warden_ring, view=(0.1, 0.42, 0))
item('Mắt Huyết Nguyệt', moon_eye, view=(0.1, 0.42, 0))

finish_items()
