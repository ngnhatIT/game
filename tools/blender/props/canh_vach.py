"""Khối vách đá cho mọi vùng ngoài trời, chuông Tu Viện, khung cổng theo nhóm hầm và vật cản của xác tàu, hầm băng, Khe Nứt.

Khối vách: gốc ở mép trên, thân thòng xuống y = -3,4, mặt nứt quay +Z; đá xám trung tính để level tô màu vùng.
Khung cổng: lòng trống ít nhất |x| = 1,6 và cao 4,15 cho vòng xoáy, chân y = 0.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
import bmesh
from _halls import *

CRAG = material('crag', (0.3, 0.29, 0.28), (0.17, 0.165, 0.165), 'slate', 0.92, edge=(0.56, 0.54, 0.51), wear=0.75, crack=0.28, bump=0.075, vary=0.55, grime=0.0, radius=0.06, scale=0.75)
BRONZE = material('bellbronze', (0.2, 0.125, 0.05), (0.09, 0.06, 0.03), 'metal', 0.42, 0.65, edge=(0.72, 0.5, 0.22), wear=0.9, bump=0.006, radius=0.02, grime=0.35)
PATINA = material('patina', (0.1, 0.2, 0.155), (0.13, 0.1, 0.05), 'metal', 0.7, 0.3, edge=(0.6, 0.44, 0.22), wear=0.7, bump=0.01, radius=0.02, grime=0.4)
HULL = material('archhull', (0.24, 0.15, 0.085), (0.1, 0.062, 0.038), 'wood', 0.75, edge=(0.46, 0.33, 0.2), wear=0.6, bump=0.016, vary=0.6)
LAMPLIT = material('archlamp', (0.9, 0.55, 0.2), (0.8, 0.45, 0.15), 'flat', 0.4, wear=0, bump=0.002, grime=0, glow=(1.0, 0.56, 0.18))
ICE = material('archice', (0.2, 0.42, 0.55), (0.075, 0.22, 0.34), 'slate', 0.2, edge=(0.72, 0.88, 0.96), wear=0.9, crack=0.5, bump=0.014, grime=0, vary=0.3, glow=(0.006, 0.03, 0.05), radius=0.03)
SNOW = material('archsnow', (0.5, 0.6, 0.72), (0.36, 0.46, 0.6), 'flat', 0.95, wear=0, bump=0.02, vary=0.1, grime=0)
RUST = material('archrust', (0.13, 0.085, 0.06), (0.07, 0.055, 0.05), 'metal', 0.55, 0.45, edge=(0.5, 0.4, 0.32), wear=0.8, bump=0.008, radius=0.014, grime=0.4)
HOT = material('archhot', (1.0, 0.36, 0.05), (1.0, 0.62, 0.16), 'flat', 0.4, wear=0, bump=0.01, grime=0, vary=0, glow=(1.0, 0.36, 0.06))
PALE = material('archlace', (0.72, 0.66, 0.66), (0.55, 0.49, 0.51), 'cloth', 0.6, edge=(0.95, 0.9, 0.9), wear=0.4, bump=0.006, vary=0.2, grime=0.3, glow=(0.03, 0.02, 0.022))
ROSE = material('archrose', (0.5, 0.03, 0.05), (0.3, 0.012, 0.03), 'cloth', 0.7, edge=(0.8, 0.2, 0.2), wear=0.4, bump=0.006, vary=0.4, grime=0.2)
RIFT = material('voidrock', (0.095, 0.075, 0.13), (0.045, 0.035, 0.07), 'slate', 0.5, edge=(0.4, 0.3, 0.55), wear=0.8, crack=0.5, bump=0.03, vary=0.3, grime=0.2, radius=0.03)
VEIN = material('voidglow', (0.6, 0.25, 1.0), (0.4, 0.12, 0.8), 'flat', 0.3, wear=0, bump=0.002, vary=0.2, grime=0, glow=(0.5, 0.16, 1.0))


def chunk(c, s, mat, cuts=5, rot=None, deep=0.8, back=True):
    """Tảng đá nứt: hộp bị chẻ vài nhát nên cạnh thẳng, góc vỡ, không tròn như cuội."""
    m = bmesh.new()
    bmesh.ops.create_cube(m, size=1)
    for _ in range(cuts):
        n = V((ri(-1, 1), ri(-0.75, 1), ri(-0.4, 1.2))).normalized()
        d = sum(abs(x) for x in n) * 0.5 * ri(deep, 0.94)
        bmesh.ops.bisect_plane(m, geom=m.verts[:] + m.edges[:] + m.faces[:], plane_co=n * d, plane_no=n, clear_outer=True)
        bmesh.ops.holes_fill(m, edges=[e for e in m.edges if e.is_boundary], sides=0)
    bmesh.ops.recalc_face_normals(m, faces=m.faces[:])
    m.verts.index_update()
    m.normal_update()
    keep = lambda n: n.z > -0.4 and n.y > -0.75  # back=False: bỏ mặt lưng và mặt đáy chìm trong sườn đất
    r = rot or R(ri(-0.07, 0.07), ri(-0.16, 0.16), ri(-0.06, 0.06))
    out = Piece([V(c) + r @ V((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2])) for v in m.verts], [tuple(v.index for v in f.verts) for f in m.faces if back or keep(r @ f.normal)], mat)
    m.free()
    return out


def cliff(k):
    """Vách nứt dọc: vài trụ đá cao thấp thụt thò, tảng cạnh lấn vào nhau; thớ đá nghiêng cùng một chiều. Hai bên thấp dần để khối nọ lồng vào khối kia."""
    lean, out, x = (0.1, -0.13, 0.05)[k], [], -1.45
    for w, top, z, cut in [[(0.75, -0.95, -0.05, 1.3), (1.15, 0, 0.1, 1.9), (0.62, -0.4, 0.2, 0.9), (0.6, -1.25, 0.0, 1.5)], [(1.25, -0.12, 0.05, 1.3), (0.6, -1.05, 0.28, 1.0), (0.95, 0, -0.1, 2.1)], [(0.6, -0.5, 0.05, 1.0), (0.6, -1.3, 0.25, 1.2), (0.7, -0.25, 0.0, 1.6), (0.9, 0, -0.1, 1.1)]][k]:
        y, n = top, 0
        while y > -3.3:
            h = min(cut * ri(0.8, 1.25), y + 3.6)
            c = V((x + w / 2 + lean * (y - h / 2) * -0.4, y - h / 2, z + n * 0.16 + ri(-0.08, 0.14) - 0.1))
            out.append(chunk(c, (w * ri(1.12, 1.35), h * 1.08, ri(1.05, 1.4)), CRAG, 7, R(ri(-0.06, 0.1), ri(-0.35, 0.35), lean + ri(-0.07, 0.07)), 0.62, False))
            y, n = y - h, n + 1
        x += w
    # Phiến mỏng tróc ra trước mặt, mảnh vỡ kẹt trên bậc
    out += [chunk((ri(-1.1, 1.1), ri(-2.4, -1.2), ri(0.62, 0.78)), (ri(0.35, 0.6), ri(0.9, 1.5), 0.34), CRAG, 5, R(0.12, ri(-0.3, 0.3), lean), 0.6, False) for _ in range(2)]
    return out + [chunk((ri(-1.1, 1.1), ri(-1.5, -0.5), ri(0.5, 0.72)), [ri(0.18, 0.4) for _ in range(3)], CRAG, 4, R(ri(0, 3), ri(0, 3), 0), 0.6) for _ in range(3)]


def rubble():
    """Đống đá lở dưới chân vách: to ở trong, vụn ở ngoài."""
    out = []
    for x, z, s in ((-0.55, -0.25, 0.62), (0.2, -0.35, 0.78), (0.8, -0.1, 0.5), (-0.1, 0.2, 0.42), (-0.95, 0.15, 0.32), (0.5, 0.38, 0.3), (-0.5, 0.48, 0.24), (0.95, 0.42, 0.2), (0.1, 0.62, 0.18)):
        out.append(chunk((x, s * 0.3, z), (s * 1.2, s * 0.85, s), CRAG, 5 if s > 0.3 else 3, R(ri(-0.4, 0.4), ri(0, 3), ri(-0.4, 0.4))))
    return out


def bell():
    """Chuông đồng: vai tròn, eo thắt, môi loe dày; gờ nổi, hàng chữ thánh, sọ nhỏ, quai vương miện, quả lắc. Gốc ở miệng chuông."""
    prof = [(1.02, 0), (1.12, 0.03), (1.13, 0.1), (1.03, 0.22), (0.9, 0.42), (0.79, 0.7), (0.71, 1.0), (0.66, 1.25), (0.63, 1.42), (0.56, 1.56), (0.4, 1.66), (0.2, 1.7)]
    out = [lathe(prof, BRONZE, seg=22, caps=(False, True)), lathe([(1.02, 0), (0.86, 0.3), (0.6, 1.2), (0.05, 1.5)][::-1], VOID, seg=20, caps=(False, False))]
    for y, r, t in ((0.24, 1.035, 0.035), (0.62, 0.835, 0.02), (1.08, 0.705, 0.02), (1.46, 0.63, 0.035)):
        out.append(lathe([(r - 0.02, y - t), (r + t, y), (r - 0.03, y + t)], PATINA, seg=22, caps=(False, False)))
    for i in range(12):  # chữ nổi quanh vai
        a = i * PI / 6
        out.append(box((math.sin(a) * 0.68, 1.31, math.cos(a) * 0.68), (0.09 if i % 3 else 0.16, 0.13, 0.05), PATINA, (0, a, 0)))
    for i in range(4):  # bốn thánh giá trên thân
        a = PI / 4 + i * PI / 2
        d, q = V((math.sin(a), 0, math.cos(a))), R(-0.13, 0, 0)
        out += [box(d * 0.76 + V((0, 0.86, 0)), (0.07, 0.36, 0.06), PATINA, R(0, a, 0) @ q, b=0.012), box(d * 0.755 + V((0, 0.93, 0)), (0.22, 0.07, 0.06), PATINA, R(0, a, 0) @ q, b=0.012)]
    for i in range(3):  # quai vương miện
        a = i * PI / 3
        x, z = math.cos(a) * 0.27, math.sin(a) * 0.27
        out.append(tube([(x, 1.64, z), (x * 1.1, 1.86, z * 1.1), (0, 2.02, 0), (-x * 1.1, 1.86, -z * 1.1), (-x, 1.64, -z)], [0.06] * 5, BRONZE, seg=7, n=10))
    out += [tube([(0, 1.4, 0), (0.05, 0.6, 0.05), (0.1, 0.05, 0.1)], [0.05, 0.05, 0.07], IRON, seg=7, n=3), ball((0.11, -0.05, 0.11), (0.2, 0.24, 0.2), IRON, 10, 7)]
    out += [box((0, 2.12, 0), (2.5, 0.3, 0.34), OAK, j=0.012, b=0.04)] + [box((s * 0.42, 2.0, 0), (0.12, 0.62, 0.42), IRON, b=0.02) for s in (-1, 1)] + [cyl((s * 1.33, 2.12, 0), 0.09, 0.3, IRON, 8, (0, 0, HALF)) for s in (-1, 1)]
    return out


# ---------- khung cổng ----------

def ship():
    """Hai sườn tàu gãy chụm đầu, xà ngang buộc thừng, đèn bão."""
    out = []
    for s in (-1, 1):
        pts = [(s * 1.95, -0.1, 0), (s * 2.25, 1.3, 0), (s * 2.1, 2.7, 0), (s * 1.5, 3.95, 0), (s * 0.35, 4.75, 0)]
        for z, r in ((-0.2, 0.19), (0.17, 0.21)):
            out.append(tube([(x, y, z) for x, y, _ in pts], [r, r * 1.05, r, r * 0.9, r * 0.75], HULL, seg=6, n=12, flat=0.8, j=0.012))
        for i in range(6):  # ván vỏ còn bám ngoài sườn
            t = 0.35 + i * 0.52
            x = s * (2.3 + 0.14 * math.sin(t * 1.2) - max(0, t - 2.0) * 0.22)
            out.append(box((x, t, ri(-0.08, 0.08)), (0.09, 0.44, ri(0.8, 1.35)), HULL, (ri(-0.05, 0.05), 0, s * (0.16 - t * 0.13)), j=0.02, b=0.015))
        out += [box((s * 2.0, 0.1, 0), (0.72, 0.24, 0.85), OAK, j=0.02, b=0.03)]
        out += [lathe([(0.27, y - 0.045), (0.3, y), (0.27, y + 0.045)], ROPE, (s * 2.2, 0, 0), 9, caps=(False, False), squash=1.3) for y in (1.55, 1.65, 1.75)]
    out += [box((0, 4.62, -0.02), (1.9, 0.22, 0.4), OAK, (0, 0, 0.03), j=0.02, b=0.03), tube([(-1.75, 3.6, 0.22), (-0.9, 4.28, 0.3), (0.2, 4.35, 0.3), (1.6, 3.75, 0.2)], [0.03] * 4, ROPE, seg=5, n=12)]
    return out + many(lantern((0, 0, 0), 1.0, IRON, LAMPLIT), (2.1, 3.0, 0.42)) + chain((2.0, 3.6, 0.2), (2.1, 3.26, 0.42), IRON, 0.07)


def spike(p, d, l, r, mat, seg=6):
    """Tinh thể sáu cạnh vát ngọn."""
    q = V((0, 1, 0)).rotation_difference(V(d).normalized()).to_matrix()
    return lathe([(r * 0.85, 0), (r, l * 0.35), (r * 0.8, l * 0.78), (0.01, l)], mat, p, seg, q, turn=ri(0, 1), caps=(False, False))


def frozen():
    """Hai chùm băng nhọn mọc chéo ôm lấy cổng, chân đọng tuyết."""
    out = []
    for s in (-1, 1):
        for x, z, dx, l, r in ((1.9, 0, -0.02, 3.3, 0.3), (2.15, 0.18, 0.1, 2.5, 0.25), (1.95, -0.25, 0.04, 2.9, 0.22), (2.4, -0.1, 0.3, 1.6, 0.2), (2.05, 0.4, 0.12, 1.1, 0.16), (1.75, 0.35, 0.02, 0.7, 0.11), (2.5, 0.3, 0.45, 0.8, 0.12)):
            out.append(spike((s * x, -0.1, z), (s * dx, 1, z * 0.15), l * (1 if s > 0 else 0.93), r, ICE))
        for i, (a, l, r) in enumerate(((0.2, 1.5, 0.26), (0.62, 1.5, 0.25), (1.02, 1.5, 0.22), (1.35, 1.1, 0.17))):  # vòm chắp từng nhọn
            c = V((s * math.cos(a) * 1.98, 2.35 + math.sin(a) * 2.2, ri(-0.08, 0.08)))
            d = V((-s * math.sin(a + 0.28), math.cos(a + 0.28), 0))
            out += [spike(c - d * l * 0.45, d, l, r, ICE), spike(c, (s * math.cos(a), math.sin(a) + 0.4, ri(-0.3, 0.3)), l * 0.55, r * 0.55, ICE)]
        out += [ball((s * 2.05, 0.02, 0.05), (0.75, 0.2, 0.7), SNOW, 10, 6, j=0.05)]
        out += [tube([(s * x, y, 0.1), (s * x, y - l, 0.1)], [0.05, 0.006], ICE, seg=5, n=2) for x, y, l in ((1.72, 3.2, 0.5), (1.2, 4.15, 0.28), (0.6, 4.55, 0.4))]
    return out


def forge():
    """Khung thép tán đinh, bánh răng trên đỉnh, khe lò đỏ trong trụ, xích rủ."""
    out = []
    for s in (-1, 1):
        x = s * 2.0
        out += [box((x, 0.15, 0), (0.95, 0.3, 0.95), RUST, j=0.015, b=0.03), box((x, 2.0, 0), (0.5, 3.5, 0.46), IRON, b=0.03)]
        out += [box((x + s2 * 0.24, 2.0, z * 0.24), (0.1, 3.5, 0.1), RUST, skip='yY') for s2 in (-1, 1) for z in (-1, 1)]
        out += [box((x, y, 0), (0.66, 0.16, 0.62), RUST, b=0.02) for y in (0.75, 1.95, 3.15)]
        out += [box((x, y, 0.225), (0.13, 0.7, 0.03), HOT) for y in (1.35, 2.55)]
        out += [box((x + a * 0.2, y, 0.325), (0.07, 0.07, 0.05), STEEL, skip='z') for y in (0.75, 1.95, 3.15) for a in (-1, 1)]
        out += [box((s * 1.72, 4.0, 0), (0.24, 1.25, 0.34), RUST, (0, 0, s * 0.72), b=0.02)]
        out += chain((s * 1.35, 4.4, 0.3), (s * 2.3, 2.1, 0.42), IRON, 0.11, 0.25)
    out += [box((0, 4.5, 0), (4.3, 0.42, 0.5), IRON, b=0.03), box((0, 4.73, 0), (4.7, 0.1, 0.66), RUST, b=0.015), box((0, 4.28, 0), (4.4, 0.08, 0.62), RUST, b=0.015)]
    out += [cyl((0, 4.75, 0.05), 0.62, 0.3, RUST, 16, (HALF, 0, 0)), cyl((0, 4.75, 0.22), 0.3, 0.12, HOT, 12, (HALF, 0, 0)), cyl((0, 4.75, 0.27), 0.14, 0.14, IRON, 8, (HALF, 0, 0))]
    return out + [box((math.sin(i * PI / 5) * 0.68, 4.75 + math.cos(i * PI / 5) * 0.68, 0.05), (0.2, 0.22, 0.28), RUST, (0, 0, -i * PI / 5), b=0.02) for i in range(10)]


def bones():
    """Hai ngà khổng lồ, chân là đống sọ, đỉnh là sọ thú."""
    out, small = [], [skull_piece((0, 0, 0), 0.2, tris=60) for _ in range(1)][0]
    for s in (-1, 1):
        out += [tube([(s * 2.25, -0.2, 0), (s * 2.4, 1.4, 0.05), (s * 2.15, 2.9, 0), (s * 1.35, 4.2, -0.02), (s * 0.2, 4.7, 0)], [0.32, 0.29, 0.23, 0.16, 0.06], BONE, seg=8, n=12, j=0.02)]
        for t, y in ((2.42, 1.1), (2.4, 1.75), (2.2, 2.6)):
            out.append(tube([(s * t, y, 0), (s * (t + 0.3), y + 0.12, 0.05), (s * (t + 0.5), y + 0.5, 0.1)], [0.1, 0.07, 0.015], BONE, seg=6, n=5))
        out += [lathe([(0.31, y - 0.05), (0.35, y), (0.31, y + 0.05)], ROPE, (s * 2.39, 0, 0.03), 9, caps=(False, False)) for y in (1.35, 1.46)]
        for x, y, z, w in ((1.95, 0.15, 0.42, 0.3), (2.4, 0.15, 0.5, -0.2), (2.75, 0.14, 0.15, 0.9), (2.2, 0.48, 0.32, 0.1)):
            out += many(small, (s * x, y, z), s * w, ri(0.9, 1.1))
        out += [tube([(s * 1.7, 0.08, 0.72), (s * 2.3, 0.1, 0.85)], [0.05, 0.05], BONE, seg=6, n=2)]
    head = skull_piece((0, 0, 0), 0.46, tris=300)
    return out + many(head, (0, 4.62, 0.2), 0, 1.0) + [tube([(s * 0.3, 4.85, 0.1), (s * 0.85, 5.15, 0.05), (s * 0.95, 5.65, 0.1)], [0.13, 0.09, 0.015], BONE, seg=7, n=8) for s in (-1, 1)]


def wedding():
    """Vòm hoa cưới bằng sắt uốn: ren rủ hai bên, hoa hồng khô, nơ."""
    out = []
    for z in (-0.24, 0.24):
        out.append(arch_line(1.92, 0.0, 2.5, 4.55, z, 0.055, IRON, 5, 20))
    P = lambda t: V((-math.cos(t * PI) * 1.93, 2.45 + math.sin(t * PI) * 2.12, 0))
    for i in range(1, 12):
        p = P(i / 12)
        out.append(tube([p + V((0, 0, -0.24)), p + V((0, 0, 0.24))], [0.03, 0.03], IRON, seg=5, n=1))
    for s in (-1, 1):
        out += [box((s * 1.92, 0.1, 0), (0.55, 0.2, 0.8), DARK, j=0.01, b=0.03)] + [tube([(s * 1.92, y, -0.24), (s * 1.92, y + 0.4, 0.24)], [0.028] * 2, IRON, seg=5, n=1) for y in (0.4, 0.95, 1.5, 2.05)]
        def veil(u, v, s=s):  # ren vén sang bên, túm giữa, xòe dưới
            w = 0.16 + 0.34 * abs(v - 0.42) ** 0.8
            return (s * (2.02 + (u - 0.3) * w * 1.5), 3.75 - v * 3.62, 0.3 + 0.11 * math.sin(u * 17 + v * 2) * (0.4 + v))
        out.append(sheet(12, 6, veil, PALE, 0.02, loc=lambda u, v: (u * 2, v * 5, 0)))
        out += [tube([(s * 1.85, 2.25, 0.42), (s * 2.1, 2.2, 0.48), (s * 2.3, 2.28, 0.4)], [0.06, 0.09, 0.06], ROSE, seg=6, n=5)]
    for i in range(17):  # hoa trên vòm, dày ở đỉnh
        t = 0.08 + 0.84 * i / 16
        p, k = P(t), ri(0.13, 0.2) * (1.25 if abs(t - 0.5) < 0.17 else 0.9)
        p = p + V((ri(-0.05, 0.05), ri(0, 0.1), ri(0.12, 0.3)))
        out += [lathe([(k * 0.45, -k * 0.4), (k, 0), (k * 0.85, k * 0.45), (k * 0.35, k * 0.3)], ROSE if i % 3 else PALE, p, 7, R(ri(0.7, 1.2), 0, ri(-0.5, 0.5)), shape=lambda a, y: 1 + 0.16 * math.sin(a * 4))]
    return out


def tear():
    """Khung Khe Nứt: những phiến đá hư không vỡ rời, lơ lửng thành vòng, mạch tím chạy trong khe."""
    out = []
    for s in (-1, 1):
        out += [chunk((s * 2.1, 0.35, 0), (0.95, 0.9, 1.0), RIFT, 5), chunk((s * 2.25, 1.25, 0.05), (0.62, 0.95, 0.66), RIFT, 5), box((s * 2.18, 0.83, 0.02), (0.42, 0.1, 0.46), VEIN)]
        out += [chunk((s * 2.7, 0.2, 0.35), (0.4, 0.42, 0.4), RIFT, 4), spike((s * 1.75, -0.1, 0.45), (s * 0.15, 1, 0.2), 0.8, 0.12, VEIN, 5), spike((s * 2.6, -0.1, -0.35), (s * 0.35, 1, 0), 1.2, 0.17, VEIN, 5)]
    for i in range(9):
        a = -0.12 + (PI + 0.24) * i / 8
        k = 1 + 0.12 * (i % 2)
        c = V((math.cos(a) * 2.16 * k, 2.35 + math.sin(a) * 2.35 * k, ri(-0.1, 0.1)))
        out.append(chunk(c, (0.62, ri(0.62, 0.85), 0.6), RIFT, 5, R(0, 0, a) @ R(ri(-0.2, 0.2), ri(-0.2, 0.2), ri(-0.15, 0.15))))
        if i < 8:
            b = a + (PI + 0.24) / 16
            out.append(spike(V((math.cos(b) * 2.1, 2.35 + math.sin(b) * 2.3, 0)) - V((-math.sin(b), math.cos(b), 0)) * 0.2, (-math.sin(b), math.cos(b), 0), 0.42, 0.1, VEIN, 4))
    return out + [chunk((ri(-2.8, 2.8), ri(3.6, 5.6), ri(-0.5, 0.3)), [ri(0.12, 0.24)] * 3, RIFT, 3) for _ in range(5)]


# ---------- vật cản ----------

def cargo():
    """Đống hàng đổ: hai thùng gỗ, thùng tròn, lưới thừng, một thùng vỡ lộ vàng."""
    out = []
    for c, s, y in (((-0.35, 0.42, -0.2), 0.84, 0.12), ((0.42, 0.33, -0.35), 0.66, -0.2), ((-0.28, 1.12, -0.24), 0.56, 0.5)):
        q, o = R(0, y, 0), V(c)
        out.append(box(o, (s * 0.92, s * 0.92, s * 0.92), HULL, q))
        for a in (-1, 1):
            out += [box(o + q @ V((a * s * 0.44, 0, s * 0.45)), (s * 0.14, s, s * 0.09), OAK, q, j=0.008), box(o + q @ V((s * 0.45, 0, a * s * 0.44)), (s * 0.09, s, s * 0.14), OAK, q, j=0.008)]
            out += [box(o + q @ V((0, a * s * 0.44, s * 0.45)), (s, s * 0.14, s * 0.09), OAK, q, j=0.008), box(o + q @ V((s * 0.45, a * s * 0.44, 0)), (s * 0.09, s * 0.14, s), OAK, q, j=0.008)]
        out.append(box(o + q @ V((0, 0, s * 0.46)), (s * 0.13, s * 1.1, s * 0.05), OAK, q @ R(0, 0, 0.78), b=0.01))
    keg = [lathe([(0.24, -0.4), (0.32, -0.15), (0.33, 0.1), (0.25, 0.4)], HULL, seg=12)] + [lathe([(r, y - 0.03), (r + 0.015, y), (r, y + 0.03)], IRON, seg=12, caps=(False, False)) for r, y in ((0.29, -0.26), (0.335, 0.0), (0.295, 0.26))]
    out += many(keg, (0.5, 0.33, 0.45), 0.5, rot=R(0, 0.5, 0) @ R(HALF, 0, 0)) + many(keg, (-0.62, 0.4, 0.6))
    return out + [tube([(-0.8, 0.9, 0.2), (-0.35, 0.95, 0.35), (0.1, 0.7, 0.2), (0.55, 0.72, 0.05), (0.85, 0.05, 0.3)], [0.035] * 5, ROPE, seg=5, n=14)]


def crystals():
    """Cụm băng nhọn, chân đọng tuyết."""
    out = [spike((-0.1, -0.15, -0.1), (0.06, 1, 0.02), 2.5, 0.62, ICE)]
    for x, z, dx, dz, l, r in ((0.5, 0.15, 0.4, 0.15, 1.7, 0.26), (-0.6, 0.1, -0.45, 0.1, 1.5, 0.24), (0.3, -0.5, 0.25, -0.35, 1.9, 0.24), (-0.4, -0.45, -0.3, -0.3, 1.3, 0.2), (0.15, 0.55, 0.12, 0.45, 1.0, 0.19), (-0.4, 0.5, -0.35, 0.4, 0.7, 0.14), (0.7, 0.45, 0.6, 0.4, 0.65, 0.12)):
        out.append(spike((x, -0.12, z), (dx, 1, dz), l, r, ICE))
    return out + [ball((0, -0.02, 0), (0.95, 0.17, 0.92), SNOW, 12, 6, j=0.06)]


def shards():
    """Trụ hư không: đá tím mọc chéo, mạch sáng trong khe, mảnh vỡ lơ lửng trên đầu."""
    out = [chunk((0.0, 0.7, -0.1), (0.95, 1.7, 0.85), RIFT, 6, R(0.05, 0.3, 0.1)), chunk((0.12, 1.95, -0.1), (0.62, 0.8, 0.6), RIFT, 6, R(-0.1, 0.6, -0.12)), box((0.06, 1.55, -0.1), (0.44, 0.09, 0.42), VEIN, (0, 0.4, 0.05))]
    out += [chunk((x, h * 0.42, z), (w, h, w), RIFT, 5, R(z * 0.35, ri(0, 3), -x * 0.4)) for x, z, w, h in ((0.65, 0.2, 0.42, 1.0), (-0.6, 0.25, 0.45, 0.85), (0.1, 0.62, 0.38, 0.55), (-0.3, -0.65, 0.42, 1.1))]
    out += [spike((x, -0.1, z), (x * 0.5, 1, z * 0.5), l, r, VEIN, 5) for x, z, l, r in ((0.42, 0.5, 0.8, 0.1), (-0.35, 0.55, 0.65, 0.09), (0.75, -0.3, 0.9, 0.11))]
    return out + [chunk((x, y, z), (s, s * 1.3, s), RIFT, 4, R(ri(0, 2), ri(0, 2), 0)) for x, y, z, s in ((-0.35, 2.3, 0.1, 0.2), (0.3, 2.75, -0.05, 0.24), (0.0, 3.05, 0.1, 0.13))]


for k in range(3):
    add('cliff_block%d' % k, cliff(k), 0.62)
add('cliff_rubble', rubble(), 0.6)
add('canh_bell', bell(), 0.8)
for name, draw in (('tau', ship), ('bang', frozen), ('sat', forge), ('xuong', bones), ('cuoi', wedding), ('vuc', tear)):
    add('canh_cong_' + name, draw(), 0.62)
add('canh_hang', cargo(), 0.75)
add('canh_bang', crystals(), 0.65)
add('canh_vun', shards(), 0.65)
done(48)  # gói chung nhiều vùng: nén mạnh hơn cho nhẹ
