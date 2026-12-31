"""Huyết Nguyệt: quý tộc máu, cổ áo quạt dựng cao, trăng lưỡi liềm treo sau lưng, hái trăng khuyết."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _a import *

CRIMSON = material('crimson', (0.3, 0.008, 0.016), (0.17, 0.004, 0.012), 0.72, bump='weave', scale=50, strength=0.25, edge=(0.6, 0.06, 0.06), edge_amt=0.5)
creased(CRIMSON, 14, (0.05, 0.002, 0.006), 1.35)
WINE = material('wine', (0.05, 0.004, 0.01), (0.03, 0.003, 0.008), 0.8, bump='weave', scale=50, strength=0.25, edge=(0.2, 0.02, 0.03), edge_amt=0.5)
PLATE = material('plate', (0.1, 0.012, 0.02), (0.05, 0.008, 0.014), 0.3, 0.85, bump='hammer', scale=40, strength=0.12, edge=(0.7, 0.2, 0.16), edge_amt=0.8)
OLDGOLD = material('oldgold', (0.6, 0.33, 0.1), (0.34, 0.16, 0.045), 0.36, 1.0, bump='hammer', scale=50, strength=0.22, edge=(1, 0.75, 0.4), edge_amt=0.7)
HAIR = material('hair', (0.17, 0.155, 0.17), (0.08, 0.07, 0.08), 0.55, bump='crack', scale=40, strength=0.5)
MOON = material('moon', (0.6, 0.014, 0.018), (0.32, 0.005, 0.012), 0.55, 0.9, bump='crack', scale=14, strength=0.6, glow=0.24)  # kim loại để thuốc nhuộm không ăn vào trăng
BLOODSTEEL = material('bloodsteel', (0.27, 0.02, 0.03), (0.12, 0.008, 0.016), 0.34, 1.0, bump='crack', scale=22, strength=0.15, edge=(0.9, 0.5, 0.45), edge_amt=0.7, rough2=0.38)
RIM = material('rim', (0.9, 0.08, 0.06), (0.9, 0.08, 0.06), 0.4, strength=0.0, glow=1.0)

scuffed(PLATE, (0.26, 0.07, 0.06), (0.012, 0.006, 0.008), 0.7)
for _z in (1.38, 1.22):
    plated(PLATE, _z, (0.012, 0.002, 0.004), (0.5, 0.28, 0.1), 9)
panels(CRIMSON, 0.205, (0.045, 0.003, 0.009))  # hai tà ngoài màu rượu, đường may chỉ vàng
_trang = [[(0.15 * math.sin(a), 0.93 - 0.15 * math.cos(a)) for a in [math.radians(x) for x in range(-130, 131, 13)]], [(0.12 * math.sin(a), 0.97 - 0.125 * math.cos(a)) for a in [math.radians(x) for x in range(-120, 121, 12)]], [(0, 1.02), (-0.03, 0.95), (0, 0.915), (0.03, 0.95), (0, 1.02)]]
_trang += [[(s * 0.02 * k, 0.74 - 0.075 * k), (s * (0.02 * k + 0.05), 0.72 - 0.075 * k), (s * (0.02 * k + 0.035), 0.75 - 0.075 * k)] for s in (1, -1) for k in range(4)] + [[(0, 0.76), (0, 0.38)]]
stitched(CRIMSON, _trang, 0.006, (0.55, 0.3, 0.08), (-0.2, 0.2), (0.3, 1.15))
muddy(CRIMSON, 0.34, (0.035, 0.014, 0.012), 0.25)
muddy(creased(WINE, 11, (0.008, 0.001, 0.002), 1.0), 0.3, (0.045, 0.028, 0.022), 0.25)


def crescent(at, R, r, d, thick, mat, w, n=28, rim=RIM):
    """Trăng khuyết: phần đĩa R nằm ngoài đĩa r lệch lên d. at(x, y, z) đưa mặt phẳng trăng (y hướng về miệng khuyết) ra không gian."""
    y = (R * R - r * r + d * d) / (2 * d)
    a0, b0 = math.acos(-y / R), math.acos(-(y - d) / r)
    verts, line = [], []
    for i in range(n + 1):
        s = i / n * 2 - 1
        o = V((R * math.sin(s * a0), -R * math.cos(s * a0)))
        q = V((r * math.sin(s * b0), d - r * math.cos(s * b0)))
        t = thick * (1 - s * s) ** 0.6 + 0.004
        m = o.lerp(q, 0.4)
        verts += [at(*o, 0), at(*m, t), at(*q, 0), at(*m, -t)]
        line.append(at(*o.lerp(q, 0.97), 0))
    faces = [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(n) for j in range(4)]
    return [Part(verts, faces, mat, w), tube(line, [0.003, 0.011, 0.011, 0.003], rim, w, seg=5, n=n)]


def sleeve(mat, grow):
    return curve([(0.17, -0.01, 1.47), (0.28, -0.015, 1.385), (0.4, -0.02, 1.27)], [0.085 + grow, 0.072 + grow, 0.064 + grow], mat, W_ARM, seg=12, n=7)


def cloak(hem, points, width, mat, trim):
    """Áo choàng của kit, mép dưới cắt thành cánh dơi và viền theo đúng đường cắt."""
    nu, nv = 30, 12
    c = cape(mat, hem, 0.0, width, nu=nu, nv=nv)[0]
    for k, p in enumerate(c.verts):
        u, v = (k % (nu + 1)) / nu, (k // (nu + 1)) / nv
        p.z += 0.13 * abs(math.sin(u * math.pi * points)) ** 0.8 * v ** 3
        p.y += 0.03 * v ** 0.7 * math.cos(u * math.pi * points * 2)  # sống mỗi cánh nổi thành nếp
        p.y += 0.05 * v * math.cos(u * math.pi * points * 2)
        p.y -= 0.1 * abs(u * 2 - 1) ** 3 * v  # hai mép ôm về trước
    last = nv * (nu + 1)
    row = lambda k, drop: [c.verts[last + i] + V((0, 0, drop)) for i in range(nu + 1)]
    hemline = Part(row(0, 0.028) + row(0, -0.004), [(i, i + 1, i + nu + 2, i + nu + 1) for i in range(nu)], trim, c.weights[last:] * 2)
    for p in hemline.verts:
        p.y += 0.007
    sides = []
    for e in (0, nu):
        q = [c.verts[j * (nu + 1) + e] for j in range(nv + 1)]
        ws = [c.weights[j * (nu + 1) + e] for j in range(nv + 1)]
        t = tube(q, [0.011, 0.011], trim, 'chest', seg=5, n=nv)
        t.weights = [ws[min(nv, i // 5)] for i in range(len(t.verts))]
        sides.append(t)
    return [c, hemline] + sides


armor = [torso(WINE)] + both([sleeve(CRIMSON, 0.012)])
# Giáp ngực: tấm thắt eo úp sát, viền vàng, giọt máu giữa ngực.


def chest(u, v):
    a = (u * 2 - 1) * (1.5 - 0.35 * v)
    z = 1.45 - 0.36 * v - 0.05 * (1 - abs(u * 2 - 1)) * v
    k = 0.2 - 0.045 * math.sin(v * 2.6) + 0.012 * v
    return C((math.sin(a) * k, math.cos(a) * (0.158 + 0.02 * math.sin(v * 2.2)) + 0.014 * max(0, 1 - abs(u * 2 - 1) * 5), z))


armor += [grid(16, 8, chest, PLATE, lambda u, v, p: W_TORSO(p))]
for u in (0.0, 0.5, 1.0):
    armor.append(tube([chest(u, j / 6) for j in range(7)], [0.009, 0.009], OLDGOLD, W_TORSO, seg=5, n=8))
armor += [tube([chest(i / 12, v) for i in range(13)], [0.011, 0.011], OLDGOLD, W_TORSO, seg=5, n=16) for v in (0.0, 1.0)]
armor += [tube([chest(0.5 + k * x, y) for x, y in ((0.03, 0.75), (0.17, 0.5), (0.3, 0.42), (0.4, 0.1))], [0.007, 0.006], OLDGOLD, W_TORSO, seg=5, n=10) for k in (1, -1)]
armor += [ball((0, 0.2, 1.33), (0.026, 0.018, 0.045), RIM, 'chest', seg=8, rings=6)]
armor += belt(OLDGOLD, OLDGOLD, 0.014)

# Áo đuôi tôm: hai vạt trước vén cao, dải thêu giữa; phần sau nhường cho áo choàng.
armor += coat(WINE, 34, 176, 0.2, 0.05, 0.022, trim=OLDGOLD) + coat(WINE, 184, 326, 0.2, 0.05, 0.022, trim=OLDGOLD)
armor += coat(CRIMSON, -17, 17, 0.36, 0.02, 0.014, nu=8, nv=8, trim=OLDGOLD)
armor += cloak(0.05, 5, 1.55, CRIMSON, OLDGOLD)


# Cổ áo quạt: hở trước, xòe cao sau gáy, năm múi nhọn.
def collar(u, v, grow=0.0):
    a = math.radians(48 + 264 * u)
    back = 0.5 - 0.5 * math.cos(a)
    lift = 0.12 + 0.36 * back ** 0.8 + 0.055 * abs(math.cos(u * math.pi * 5)) * v
    k = 0.115 + 0.13 * v ** 1.4 + grow
    return C((math.sin(a) * k * 1.12, math.cos(a) * k - 0.015 - 0.03 * v, 1.47 + lift * v))


armor += [grid(30, 6, collar, CRIMSON, 'chest'), grid(30, 6, lambda u, v: collar(u, v, 0.012), WINE, 'chest')]
armor += [tube([collar(i / 30, 1.0, 0.006) for i in range(31)], [0.01, 0.01], OLDGOLD, 'chest', seg=5, n=45)]
armor += [tube([collar(u, v / 4, -0.004) for v in range(5)], [0.006, 0.007], OLDGOLD, 'chest', seg=4, n=5) for u in (0.1, 0.3, 0.5, 0.7, 0.9)]

# Vai: hai phiến mỏng vểnh nhọn như cánh.
vai = []
for i in range(2):
    def wing(u, v, i=i):
        a = (u * 2 - 1) * 1.45
        r = 0.105 + 0.09 * v + i * 0.012
        return C((0.17 + i * 0.035 + math.cos(a) * r * 1.05, -0.01 + math.sin(a) * r * 1.15, 1.56 - i * 0.055 - 0.075 * v + 0.15 * v * v * max(0, 1 - abs(u * 2 - 1) * 1.7)))
    w = 'clav_R' if i == 0 else 'arm_R'
    vai += [grid(14, 4, wing, PLATE, w), tube([wing(x / 14, 1.0) for x in range(15)], [0.008, 0.008], OLDGOLD, w, seg=5, n=18)]
vai += [ball((0.19, 0.0, 1.535), (0.1, 0.11, 0.045), PLATE, 'clav_R', seg=12, rings=6)]
# Bao tay loe, vuốt chìa ở khuỷu.
vai += [curve([(0.405, -0.022, 1.265), (0.48, 0, 1.19), (0.57, 0.01, 1.1)], [0.086, 0.066, 0.054], PLATE, 'fore_R', seg=10, n=5),
        curve([(0.4, -0.022, 1.27), (0.412, -0.02, 1.258)], [0.09, 0.09], OLDGOLD, 'fore_R', seg=10, n=1), curve([(0.565, 0.01, 1.105), (0.577, 0.01, 1.093)], [0.058, 0.058], OLDGOLD, 'fore_R', seg=10, n=1),
        spike((0.42, -0.07, 1.27), (0.47, -0.22, 1.36), 0.02, OLDGOLD, 'fore_R')]
armor += both(vai)

# Đầu trần: tóc bạc vuốt ngược, vương miện trăng, mắt đỏ.
toc = [ball((0, -0.012, 1.752), (0.098, 0.112, 0.105), HAIR, 'head', seg=14, rings=9)]
for i in range(7):
    a = (i - 3) / 3
    toc.append(curve([(a * 0.06, 0.07 - 0.03 * abs(a), 1.825 - 0.03 * a * a), (a * 0.092, -0.03, 1.855 - 0.05 * a * a), (a * 0.09, -0.12, 1.77 - 0.03 * a * a), (a * 0.075, -0.13, 1.63), (a * 0.09, -0.125, 1.52 + 0.03 * abs(a))], [0.022, 0.03, 0.032, 0.026, 0.004], HAIR, 'head', seg=6, n=9, flat=0.6))
armor += toc
armor += [ball((k * 0.0275, 0.11, 1.7276), (0.0145, 0.0115, 0.0135), RIM, 'head', seg=8, rings=5) for k in (1, -1)]
armor += [curve([(math.sin(a) * 0.106, math.cos(a) * 0.118 - 0.008, 1.81 + 0.012 * math.cos(a)) for a in [math.radians(x) for x in range(-110, 111, 22)]], [0.01, 0.013, 0.01], OLDGOLD, 'head', seg=6, n=18, flat=0.7)]
armor += crescent(lambda x, y, z: C((x, 0.115 + z - 0.15 * (y + 0.07), 1.925 + y)), 0.115, 0.1, 0.05, 0.018, OLDGOLD, 'head', n=16)[:1]

# Trăng máu treo sau vai, ngả nhẹ ra sau.
armor += crescent(lambda x, y, z: C((x, -0.36 + z - 0.22 * y, 1.8 + y)), 0.5, 0.42, 0.17, 0.035, MOON, 'chest', n=36)
armor += crescent(lambda x, y, z: C((x, -0.36 + z - 0.22 * y, 1.8 + y)), 0.525, 0.5, 0.045, 0.012, OLDGOLD, 'chest', n=36)[:1]
armor += [curve([(0, -0.12, 1.4), (0, -0.25, 1.36), (0, -0.3, 1.36)], [0.018, 0.013], OLDGOLD, 'chest', seg=6, n=5)]

# ---------- vũ khí ----------
weapon = [shaft([(0, -0.02, -1.0), (0, 0.02, -0.45), (0, -0.01, 0.1), (0, -0.04, 0.6), (0, 0, 1.24)], [0.017, 0.021, 0.02, 0.022, 0.026], PLATE, seg=8, n=18)]
weapon += [shaft([(math.sin(k * 0.9) * 0.022, math.cos(k * 0.9) * 0.022 - 0.035 * math.sin((0.25 + k * 0.045) / 1.1 * 3.14), 0.25 + k * 0.045) for k in range(18)], [0.006, 0.006], OLDGOLD, seg=4, n=40)]
weapon += [shaft([(0, y, z), (0, y, z + 0.03)], [0.034, 0.034], OLDGOLD, seg=8, n=1) for y, z in ((-0.02, 0.2), (0.0, 1.04), (0.02, -0.62))]
turn = math.radians(5)  # miệng trăng úp xuống, sừng trước là mũi hái
face = lambda x, y, z: wp((z, 0.46 + x * math.cos(turn) + y * math.sin(turn), 1.02 + x * math.sin(turn) - y * math.cos(turn)))
weapon += crescent(face, 0.56, 0.5, 0.18, 0.026, BLOODSTEEL, 'weapon', n=36)
weapon += crescent(face, 0.585, 0.56, 0.045, 0.018, OLDGOLD, 'weapon', n=36)[:1]
weapon += [ball((0.625, 0.015, 2.22), (0.042, 0.06, 0.06), OLDGOLD, 'weapon', seg=10, rings=7), shaft([(0, -0.02, -0.98), (0, -0.02, -1.08), (0, -0.02, -1.24)], [0.028, 0.024, 0.002], OLDGOLD, seg=6, n=4)]
finish_outfit(armor, weapon)
