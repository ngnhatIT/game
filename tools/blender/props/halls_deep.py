"""Hầm phụ lửa và băng: Xưởng Đúc Bỏ Hoang (foundry), Hang Gió Khóc (icehall)."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _halls import *

# ---------- Xưởng Đúc ----------
SOOT = material('soot', (0.2, 0.125, 0.09), (0.1, 0.07, 0.058), 'brick', 0.9, edge=(0.38, 0.28, 0.21), wear=0.45, crack=0.4, bump=0.028, brick=(0.5, 0.2), grime=1.0)
BASE = material('forgebase', (0.13, 0.115, 0.11), (0.07, 0.064, 0.064), edge=(0.32, 0.29, 0.27), wear=0.6, crack=0.5, bump=0.026)
RUST = material('rustiron', (0.12, 0.075, 0.052), (0.065, 0.052, 0.048), 'metal', 0.6, 0.4, edge=(0.42, 0.33, 0.27), wear=0.75, bump=0.008, radius=0.014, grime=0.4)
MOLTEN = material('molten', (1.0, 0.36, 0.05), (1.0, 0.62, 0.16), 'flat', 0.4, wear=0, bump=0.01, grime=0, vary=0, glow=(1.0, 0.4, 0.07))
SAND = material('sand', (0.24, 0.18, 0.13), (0.14, 0.105, 0.08), 'plaster', 0.95, wear=0.2, bump=0.012, grime=0.4)
INGOT = material('ingot', (0.42, 0.25, 0.1), (0.24, 0.14, 0.065), 'metal', 0.4, 0.6, edge=(0.8, 0.55, 0.28), wear=0.7, bump=0.005, radius=0.012, grime=0.3)


def rivets(x0, x1, y, z, n, r=0.035):
    return [ball((x0 + (x1 - x0) * i / max(1, n - 1), y, z), (r, r, r * 0.7), RUST, seg=6, rings=4) for i in range(n)]


def strap(y, z=0.2, h=0.2):
    return [box((0, y, z), (2.0, h, 0.09), RUST, j=0.004, b=0.012, skip='z')] + rivets(-0.85, 0.85, y, z + 0.05, 5)


def forge_wall(k):
    out = back(SOOT, d=0.2) + [box((0, 0.26, 0.24), (2.0, 0.52, 0.2), BASE, j=0.015, b=0.04, skip='z')] + strap(1.45) + strap(3.1)
    out += [box((-1.0, 1.7, 0.26), (0.34, 3.4, 0.24), SOOT, skip='z'), box((-1.0, 0.3, 0.32), (0.46, 0.6, 0.3), BASE, j=0.01, b=0.03, skip='z')] + [box((-1.0, y, 0.4), (0.4, 0.13, 0.06), RUST, b=0.01) for y in (1.1, 2.3)]
    if k == 1:  # ống dẫn gió
        out += [tube([(0.35, 3.4, 0.34), (0.35, 2.4, 0.36), (0.35, 1.0, 0.38), (0.36, 0.0, 0.42)], [0.17, 0.16, 0.16, 0.17], RUST, seg=10, n=6)] + [lathe([(0.17, y - 0.06), (0.22, y - 0.04), (0.22, y + 0.04), (0.17, y + 0.06)], RUST, (0.35, 0, 0.36), 10, caps=(False, False)) for y in (2.7, 1.9, 0.75)]
        out += many([lathe([(0.1, -0.02), (0.13, 0), (0.1, 0.02), (0.08, 0), (0.1, -0.02)], INGOT, seg=12, caps=(False, False)), box((0, 0, 0), (0.2, 0.02, 0.03), INGOT), box((0, 0, 0), (0.03, 0.02, 0.2), INGOT)], (0.35, 1.3, 0.58), rot=R(HALF, 0, 0))
    return out


def furnace_mouth():
    """Miệng lò vòm gạch, than còn đỏ sau song sắt."""
    out = back(SOOT, d=0.2) + [box((0, 0.3, 0.3), (2.0, 0.6, 0.32), BASE, j=0.015, b=0.04, skip='z'), plate(0.55, 0.62, 1.35, 1.95, 0.215, COAL)]
    for i in range(11):
        a = i / 10 * PI
        out.append(box((math.cos(a) * 0.68, 1.35 + math.sin(a) * 0.68, 0.3), (0.3, 0.19, 0.26), SOOT, (0, 0, a), j=0.01, b=0.02))
    out += [box((s * 0.68, 0.97, 0.3), (0.3, 0.75, 0.26), SOOT, b=0.02) for s in (-1, 1)] + [tube([(x, 0.6, 0.38), (x, 1.2, 0.4), (x, 1.98 - abs(x) * 0.6, 0.38)], [0.028] * 3, RUST, seg=5, n=2) for x in (-0.36, -0.12, 0.12, 0.36)]
    out += [box((0, 1.1, 0.4), (1.2, 0.07, 0.05), RUST)] + strap(2.45) + strap(3.1)
    out += [rough(ball((0, 0.66, 0.42), (0.48, 0.13, 0.16), COAL, seg=12, rings=6), 0.04)] + [rock((ri(-0.6, 0.6), 0.66, ri(0.38, 0.5)), 0.07, COAL) for _ in range(6)]
    return out


def hooks():
    """Dàn móc và xích, khuôn chuông treo lửng."""
    out = forge_wall(0) + [box((0.1, 2.95, 0.5), (1.6, 0.14, 0.14), RUST, b=0.02)] + [box((x, 2.95, 0.35), (0.12, 0.12, 0.34), RUST) for x in (-0.5, 0.75)]
    for x, y in ((-0.45, 1.75), (0.15, 1.35), (0.7, 2.0)):
        out += chain((x, 2.9, 0.52), (x, y + 0.15, 0.52), RUST, 0.055)
        out.append(tube([(x, y + 0.16, 0.52), (x, y, 0.5), (x + 0.02, y - 0.13, 0.55), (x, y - 0.1, 0.66), (x, y, 0.68)], [0.028, 0.03, 0.03, 0.022, 0.008], RUST, seg=5, n=8))
    return out + many([lathe([(0.3, 0), (0.27, 0.06), (0.2, 0.22), (0.17, 0.42), (0.1, 0.52), (0.05, 0.56)], INGOT, seg=14)], (0.15, 0.66, 0.54))


def tap():
    """Miệng rót: đầu thú sắt nhổ dòng kim loại xuống máng."""
    out = back(SOOT, d=0.2) + strap(2.75) + [box((0, 1.35, 0.26), (1.35, 2.7, 0.2), RUST, j=0.01, b=0.03, skip='z')]
    b = [ball((0, 1.65, 0.4), (0.5, 0.46, 0.34), RUST), ball((0, 1.45, 0.66), (0.33, 0.24, 0.3), RUST), ball((0, 1.98, 0.5), (0.52, 0.12, 0.2), RUST)]
    for s in (-1, 1):
        b += [tube([(s * 0.35, 1.95, 0.4), (s * 0.7, 2.2, 0.42), (s * 0.68, 2.52, 0.5), (s * 0.5, 2.6, 0.6)], [0.13, 0.11, 0.07, 0.02], RUST, seg=7, n=8), ball((s * 0.36, 1.45, 0.52), (0.18, 0.26, 0.2), RUST)]
    out.append(sculpt(b, RUST, voxel=0.04, smooth=1, tris=900, cut=[ball((0, 1.38, 0.92), (0.24, 0.16, 0.34), RUST)] + [ball((s * 0.24, 1.76, 0.72), (0.11, 0.08, 0.14), RUST) for s in (-1, 1)]))
    out += [ball((s * 0.24, 1.75, 0.6), (0.09, 0.06, 0.05), MOLTEN, seg=8, rings=5) for s in (-1, 1)]
    out += [tube([(0, 1.36, 0.6), (0, 1.36, 0.85), (0, 1.1, 1.0), (0, 0.5, 1.03), (0, 0.02, 1.03)], [0.13, 0.15, 0.13, 0.12, 0.2], MOLTEN, seg=8, n=12), lathe([(0.42, 0.05), (0.2, 0.12), (0.1, 0.13)], MOLTEN, (0, 0, 1.03), 12)]
    return out


def forge_low():
    return back(SOOT, 1.0) + [box((0, 0.2, 0.2), (2.0, 0.4, 0.16), BASE, j=0.01, b=0.03, skip='z')] + strap(0.82)


def forge_cap(k):
    if k == 0:
        return [box((0, 0, 0), (1.03, 0.24, 1.03), BASE, j=0.015, b=0.04, skip='y')]
    if k == 1:  # tấm sắt đinh tán
        return [box((0, -0.03, 0), (1.03, 0.2, 1.03), BASE, skip='y'), box((0, 0.09, 0), (0.98, 0.06, 0.98), RUST, (0.01, 0, 0.02), j=0.01, b=0.012)] + [ball((x, 0.13, z), (0.04, 0.03, 0.04), RUST, seg=6, rings=4) for x in (-0.38, 0.38) for z in (-0.38, 0, 0.38)]
    return [box((0, -0.03, 0), (1.03, 0.22, 1.03), BASE, j=0.015, b=0.03, skip='y'), tube([(-0.55, 0.16, 0.1), (0, 0.16, 0.1), (0.55, 0.16, 0.1)], [0.11] * 3, RUST, seg=8, n=2), rock((0.2, 0.12, -0.3), 0.14, SOOT)]


def stack(k):
    """Ống khói lò: gạch tròn đai sắt, khe còn ánh lửa."""
    h = 3.6 if k == 0 else 1.7
    out = [box((0, 0.3, 0), (1.62, 0.6, 1.62), BASE, j=0.02, b=0.06, skip='y'), lathe([(0.72, 0.6), (0.66, 1.0), (0.58, h)], SOOT, seg=16, caps=(False, True))]
    for y in ([0.85, 1.9, 2.9, 3.5] if k == 0 else [0.85, 1.55]):
        q = 0.72 - (y - 0.6) * 0.045
        out.append(lathe([(q - 0.03, y - 0.08), (q + 0.02, y - 0.07), (q + 0.02, y + 0.07), (q - 0.03, y + 0.08)], RUST, seg=16, caps=(False, False)))
    for a in (0, HALF, PI, -HALF):
        out += at([plate(0.2, 1.1, 1.35, 1.55, 0.655, COAL), arch_line(0.24, 1.08, 1.35, 1.6, 0.66, 0.05, RUST, seg=5, n=10), box((0, 1.05, 0.68), (0.56, 0.08, 0.14), RUST, b=0.01)] if k == 0 else [], yaw=a + PI / 4)
    if k:
        out += [box((math.cos(i * 0.7) * 0.46, h + ri(0.02, 0.2), math.sin(i * 0.7) * 0.46), (0.34, 0.2, 0.2), SOOT, (0, -i * 0.7, 0), j=0.02, b=0.02) for i in range(8)] + [rough(ball((0, h, 0), (0.42, 0.12, 0.42), COAL, seg=12, rings=5), 0.04)]
        out += [box((ri(-0.9, 0.9), 0.08, s * ri(0.82, 0.95)), (0.38, 0.17, 0.2), SOOT, (0, ri(0, 3), ri(-0.2, 0.2)), j=0.01) for s in (-1, 1) for _ in range(2)]
    return out


def mold(k):
    """Hộp khuôn cát: kiếm hoặc chuông, kim loại còn sáng trong lòng khuôn."""
    out = [box((0, 0.14, 0), (1.9, 0.28, 1.2), BASE, j=0.015, b=0.04, skip='y'), box((0, 0.46, 0), (1.62, 0.44, 0.94), SAND)]
    out += [box((s * 0.84, 0.48, 0), (0.1, 0.5, 1.1), RUST, b=0.015) for s in (-1, 1)] + [box((0, 0.48, s * 0.5), (1.78, 0.5, 0.1), RUST, b=0.015) for s in (-1, 1)] + [r for s in (-1, 1) for r in rivets(-0.7, 0.7, 0.5, s * 0.56, 6)]
    if k == 0:
        y = 0.69
        out += [Piece([(-0.72, y, 0), (-0.45, y, 0.085), (0.32, y, 0.085), (0.32, y, -0.085), (-0.45, y, -0.085)], [(0, 1, 2, 3, 4)], MOLTEN), box((0.35, y - 0.02, 0), (0.09, 0.05, 0.46), MOLTEN, skip='y'), box((0.52, y - 0.02, 0), (0.28, 0.05, 0.075), MOLTEN, skip='y'), cyl((0.7, y - 0.02, 0), 0.075, 0.05, MOLTEN, 10)]
    else:
        out += many([lathe([(0.46, 0), (0.42, 0.07), (0.32, 0.26), (0.28, 0.5), (0.17, 0.66), (0.08, 0.7)], INGOT, seg=16)], (0.1, 0.8, 0.05), rot=R(0.0, 0, 1.35)) + [cyl((-0.42, 0.7, 0), 0.24, 0.03, MOLTEN, 14)]
    return out


def crucible():
    """Nồi nấu trên kiềng, kim loại sôi; mặt chảy cao 1,1."""
    out = [lathe([(0.66, 0), (0.64, 0.12), (0.5, 0.18)], BASE, seg=8), lathe([(0.2, 0.3), (0.42, 0.42), (0.55, 0.72), (0.56, 1.0), (0.64, 1.06), (0.64, 1.14), (0.54, 1.14), (0.5, 1.02)], RUST, seg=16, caps=(True, False)), lathe([(0.52, 1.07), (0.3, 1.09), (0.05, 1.08)], MOLTEN, seg=14)]
    for i in range(3):
        a = i * 2.094 + 0.4
        q = lambda r, y: (math.cos(a) * r, y, math.sin(a) * r)
        out += [tube([q(0.6, 0.1), q(0.66, 0.5), q(0.62, 0.86)], [0.06, 0.05, 0.045], RUST, seg=6, n=5)]
    out += [tube([(0.52, 1.1, 0.24), (0.66, 1.02, 0.3), (0.68, 0.8, 0.31), (0.66, 0.6, 0.3)], [0.07, 0.07, 0.05, 0.015], MOLTEN, seg=6, n=7)]
    return out + [rock((math.cos(i * 1.9) * 0.42, 0.22, math.sin(i * 1.9) * 0.42), 0.1, COAL) for i in range(7)]


def forge_torch():
    """Rọ sắt đựng than, gốc ở ngọn lửa."""
    out = [box((0, -0.3, -0.19), (0.3, 0.7, 0.1), RUST, b=0.015), tube([(0, -0.55, -0.16), (0, -0.55, 0.0), (0, -0.32, 0.06)], [0.045, 0.04, 0.04], RUST, seg=6, n=5)] + rivets(-0.09, 0.09, -0.05, -0.13, 2)
    for i in range(8):
        a = i * PI / 4
        out.append(tube([(math.cos(a) * 0.08, -0.32, 0.06 + math.sin(a) * 0.08), (math.cos(a) * 0.17, -0.18, 0.06 + math.sin(a) * 0.17), (math.cos(a) * 0.19, 0.02, 0.06 + math.sin(a) * 0.19)], [0.016] * 3, RUST, seg=4, n=4))
    return out + [lathe([(0.19, -0.02), (0.215, 0), (0.19, 0.02)], RUST, (0, 0, 0.06), 12, caps=(False, False)), rough(ball((0, -0.12, 0.06), (0.15, 0.14, 0.15), COAL, seg=9, rings=6), 0.03)]


def trough(k):
    """Máng gang đặt chìm: hai gờ thấp dọc trục Z, lòng để code đổ kim loại; bản hai có nắp ghi bắc ngang."""
    out = [box((s * 0.52, 0.05, 0), (0.17, 0.13, 2.02), RUST, j=0.006, b=0.025, skip='y') for s in (-1, 1)] + [box((s * 0.64, 0.02, 0), (0.12, 0.06, 2.02), BASE, skip='y') for s in (-1, 1)]
    out += [ball((s * 0.52, 0.115, z), (0.035, 0.025, 0.035), RUST, seg=6, rings=4) for s in (-1, 1) for z in (-0.7, 0, 0.7)]
    if k:
        out += [box((0, 0.125, z), (1.16, 0.05, 0.075), RUST, b=0.01) for z in (-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6)] + [box((x, 0.12, 0), (0.07, 0.04, 1.36), RUST) for x in (-0.25, 0.25)]
    return out


def ingots():
    out = []
    for x, y, z, a in ((-0.16, 0, 0, 0.1), (0.16, 0, 0.02, 0.0), (0.0, 0.14, 0.0, 0.2), (0.5, 0, 0.35, 0.9)):
        out += at([Piece([(sx * (0.13 - t * 0.03), 0.01 + t * 0.13, sz * (0.27 - t * 0.04)) for t in (0, 1) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0), (7, 6, 5, 4)], INGOT)], (x, y, z), a)
    return out


def slag():
    return [rock((math.cos(i * 2.4) * 0.16 * math.sqrt(i), 0.07, math.sin(i * 2.4) * 0.16 * math.sqrt(i)), ri(0.09, 0.2), COAL if i in (0, 4) else BASE) for i in range(9)]


def loose_chain():
    pts = [V((math.cos(i * 0.7) * (0.12 + i * 0.05), 0.04, math.sin(i * 0.7) * (0.12 + i * 0.05))) for i in range(12)]
    out = []
    for a, b in zip(pts, pts[1:]):
        out += chain(a, b, RUST, 0.055)
    return out + [lathe([(0.17, 0), (0.17, 0.08), (0.1, 0.1)], RUST, (0.62, 0, 0.35), 10)]


def blast():
    """Lò cao: thân gạch đai sắt, miệng rực, gàu khổng lồ đang nghiêng rót, ống khói đôi."""
    out = [box((0, 1.9, -0.4), (7.2, 3.8, 1.6), BASE, skip='y'), lathe([(2.0, 3.0), (2.25, 4.2), (2.1, 5.6), (1.5, 6.9), (1.15, 7.6), (1.35, 7.9)], SOOT, (0, 0, -0.5), 24, caps=(False, False)), lathe([(1.2, 7.75), (0.1, 7.7)], COAL, (0, 0, -0.5), 16)]
    for y, q in ((3.5, 2.12), (4.5, 2.25), (5.5, 2.13), (6.6, 1.65), (7.5, 1.24)):
        out.append(lathe([(q - 0.04, y - 0.14), (q + 0.07, y - 0.12), (q + 0.07, y + 0.12), (q - 0.04, y + 0.14)], RUST, (0, 0, -0.5), 24, caps=(False, False)))
        out += [ball((math.cos(a) * (q + 0.08), y, -0.5 + math.sin(a) * (q + 0.08)), 0.06, RUST, seg=6, rings=4) for a in [i * PI / 9 for i in range(10)]]
    # Miệng lò
    out += many([plate(0.75, 3.35, 4.35, 5.15, 0, COAL), arch_line(0.88, 3.3, 4.35, 5.35, 0.05, 0.17, RUST, seg=7)], (0, 0, 1.8)) + [tube([(x, 3.4, 1.95), (x, 4.2, 2.0), (x, 5.0 - abs(x) * 0.5, 1.95)], [0.05] * 3, RUST, seg=5, n=2) for x in (-0.4, 0, 0.4)]
    # Ống khói phụ, ống gió
    for s, h in ((-1, 8.6), (1, 7.2)):
        out += [lathe([(0.62, 3.5), (0.52, h - 0.4), (0.62, h - 0.3), (0.62, h)], SOOT, (s * 2.95, 0, -0.7), 14, caps=(False, True))] + [lathe([(0.6, y - 0.1), (0.64, y), (0.58, y + 0.1)], RUST, (s * 2.95, 0, -0.7), 14, caps=(False, False)) for y in (4.4, 5.8)]
        out.append(tube([(s * 2.9, 4.9, -0.4), (s * 2.6, 4.9, 0.5), (s * 1.9, 4.7, 0.9), (s * 1.5, 4.5, 0.9)], [0.24, 0.24, 0.22, 0.2], RUST, seg=9, n=9))
    # Gàu rót
    pot = [lathe([(0.35, 0), (0.75, 0.16), (0.95, 0.75), (0.98, 1.15), (1.08, 1.22), (1.08, 1.34), (0.94, 1.34), (0.9, 1.15)], RUST, seg=18, caps=(True, False)), lathe([(0.9, 1.22), (0.05, 1.24)], MOLTEN, seg=16)] + [lathe([(0.12, -0.2), (0.14, 0.2)], RUST, (s * 1.05, 0.85, 0), 8, (0, 0, HALF), caps=(True, True)) for s in (-1, 1)]
    out += many(pot, (2.35, 4.0, 1.25), rot=R(0.45, 0, 0.45))
    out += [tube([(1.55, 5.15, 1.85), (1.3, 5.05, 2.05), (1.22, 4.2, 2.1), (1.22, 3.2, 2.1)], [0.2, 0.17, 0.12, 0.13], MOLTEN, seg=8, n=12), box((1.22, 3.35, 2.0), (1.0, 0.16, 0.8), RUST, b=0.02)]
    out += chain((1.75, 7.9, 1.1), (1.55, 5.0, 1.0), RUST, 0.12) + chain((2.95, 7.6, 1.2), (3.2, 4.9, 1.3), RUST, 0.12) + [box((2.3, 7.95, 0.7), (2.4, 0.26, 0.26), RUST, (0, 0.2, 0), b=0.03)]
    out += [box((0, 3.75, 1.2), (6.6, 0.18, 0.9), RUST, j=0.01, b=0.03)] + rivets(-3, 3, 3.76, 1.68, 13, 0.06)
    return out


# ---------- Hang Gió Khóc ----------
ICE = material('ice', (0.2, 0.42, 0.55), (0.075, 0.22, 0.34), 'slate', 0.2, edge=(0.72, 0.88, 0.96), wear=0.9, crack=0.7, bump=0.014, grime=0, vary=0.25, glow=(0.004, 0.022, 0.036), scale=0.6, radius=0.04)
DEEP = material('deepice', (0.05, 0.16, 0.26), (0.022, 0.085, 0.16), 'slate', 0.18, edge=(0.4, 0.62, 0.74), wear=0.5, crack=0.8, bump=0.012, grime=0, vary=0.2, glow=(0.004, 0.026, 0.044), scale=0.6)
PIPE = material('icepipe', (0.3, 0.56, 0.68), (0.14, 0.34, 0.47), 'slate', 0.18, edge=(0.8, 0.94, 1.0), wear=0.9, crack=0.3, bump=0.01, grime=0, vary=0.2, glow=(0.03, 0.15, 0.22), scale=0.6)
SNOW = material('snowcap', (0.4, 0.49, 0.6), (0.3, 0.39, 0.51), 'flat', 0.95, wear=0, bump=0.02, vary=0.1, grime=0)
FROZEN = material('frozen', (0.05, 0.075, 0.11), (0.025, 0.04, 0.065), 'cloth', 0.5, edge=(0.26, 0.4, 0.5), wear=0.6, bump=0.01, vary=0.4, grime=0)
FACE = material('face', (0.5, 0.62, 0.68), (0.36, 0.48, 0.56), 'flat', 0.4, wear=0.2, bump=0.006, grime=0)


def crystal(c, r, h, lean=(0, 0, 0), mat=ICE, seg=6):
    p = lathe([(r * 0.95, -0.12), (r, h * 0.32), (r * 0.82, h * 0.76), (r * 0.36, h * 0.94), (0.001, h)], mat, c, seg, lean, caps=(False, False), turn=ri(0, 3))
    return rough(p, r * 0.16, 1.5)


def drips(y, z, n=9, x0=-1.0, x1=1.0, long=(0.25, 0.8), r=0.05):
    return [lathe([(r * 0.12, -l), (r * 0.55, -l * 0.5), (r * ri(0.8, 1.3), 0.04)], ICE, (x0 + (x1 - x0) * (i + 0.5) / n + ri(-0.05, 0.05), y, z + ri(-0.05, 0.05)), 5, caps=(False, False)) for i in range(n) for l in (ri(*long),)]


def ice_wall(k):
    """Vách băng dựng: các phiến lục giác lệch nhau, nhũ rủ từ mép."""
    out = back(DEEP)
    x = -1.0
    while x < 0.96:
        w = ri(0.3, 0.5)
        h, d = ri(2.5, 3.42), ri(0.18, 0.42)
        out.append(rough(box((x + w / 2, h / 2, 0.1 + d / 2), (w * 1.05, h, d), ICE if ri(0, 1) < 0.62 else DEEP, (0, ri(-0.35, 0.35), ri(-0.03, 0.03)), j=0.04, b=0.07), 0.03, 1.2))
        x += w
    out += drips(3.3, 0.42, 8)
    out += [crystal((ri(-0.9, 0.9), 0, 0.42), ri(0.09, 0.16), ri(0.4, 0.95), (ri(0.05, 0.3), 0, ri(-0.3, 0.3))) for _ in range(3 + k * 2)]
    return out + [ball((ri(-0.5, 0.5), 0, 0.4), (0.9, 0.2, 0.32), SNOW, seg=12, rings=6, j=0.06)]


def captive(k):
    """Người đông cứng đứng trong hốc băng: tay áp vào mặt băng, miệng mở."""
    out = back(DEEP)
    for s in (-1, 1):  # hai mép hốc
        out += [rough(box((s * 0.84, 1.7, 0.36), (0.36, 3.4, 0.5), ICE, (0, -s * 0.3, s * 0.02), j=0.05, b=0.08), 0.03, 1.2), crystal((s * 0.62, 0, 0.6), 0.14, 0.9 + 0.4 * (s > 0), (0.1, 0, -s * 0.12))]
    out.append(rough(box((0, 3.12, 0.38), (1.6, 0.62, 0.46), ICE, j=0.05, b=0.08), 0.03, 1.2))
    lean = -0.08 if k else 0.1
    p = lambda x, y, z: (x + lean * (y - 0.9), y, z)
    b = [lathe([(0.36, 0.15), (0.3, 0.5), (0.22, 1.0), (0.25, 1.4), (0.15, 1.62)], FROZEN, p(0, 0, 0.36), 16, squash=0.6, caps=(True, True)), ball(p(0, 1.52, 0.36), (0.28, 0.14, 0.15), FROZEN)]
    if k == 0:  # đập tay vào băng
        b += [tube([p(-0.25, 1.5, 0.36), p(-0.45, 1.75, 0.45), p(-0.36, 2.1, 0.56)], [0.09, 0.08, 0.06], FROZEN, seg=7, n=5), tube([p(0.25, 1.5, 0.36), p(0.42, 1.3, 0.48), p(0.3, 1.62, 0.6)], [0.09, 0.08, 0.06], FROZEN, seg=7, n=5)]
        hands = [p(-0.34, 2.18, 0.58), p(0.29, 1.7, 0.62)]
    else:  # ôm đứa bé
        b += [tube([p(s * 0.25, 1.5, 0.36), p(s * 0.34, 1.15, 0.46), p(-s * 0.05, 1.12, 0.6)], [0.09, 0.09, 0.06], FROZEN, seg=7, n=5) for s in (-1, 1)] + [ball(p(0.02, 1.2, 0.54), (0.2, 0.26, 0.14), FROZEN)]
        hands = [p(0.12, 1.1, 0.62)]
        out += [ball(p(0.08, 1.46, 0.56), (0.1, 0.11, 0.1), FACE, seg=9, rings=7)]
    out.append(sculpt(b, FROZEN, voxel=0.035, smooth=1, tris=620))
    head = [ball(p(0, 1.86, 0.42), (0.135, 0.18, 0.15), FACE, seg=12, rings=9), ball(p(0, 1.92, 0.34), (0.165, 0.19, 0.15), FROZEN, seg=10, rings=7), ball(p(0, 1.78, 0.55), (0.035, 0.05, 0.03), VOID, seg=6, rings=4)] + [ball(p(s * 0.055, 1.9, 0.55), (0.026, 0.018, 0.02), VOID, seg=6, rings=4) for s in (-1, 1)]
    out += head + [ball(h, (0.055, 0.09, 0.025), FACE, seg=8, rings=5) for h in hands]
    return out + drips(2.86, 0.55, 3, -0.68, -0.38, (0.2, 0.5)) + drips(2.86, 0.55, 3, 0.38, 0.68, (0.2, 0.5)) + [ball((0, 0.0, 0.45), (0.95, 0.13, 0.34), SNOW, seg=12, rings=6, j=0.05)]


def ice_low():
    out = back(DEEP, 1.0)
    for i in range(5):
        out.append(rough(box((-0.8 + i * 0.4, 0.45, 0.24), (0.44, ri(0.75, 1.0), ri(0.2, 0.36)), ICE, (0, ri(-0.3, 0.3), 0), j=0.03, b=0.05), 0.03, 1.2))
    return out


def ice_cap(k):
    out = [rough(box((0, -0.03, 0), (1.05, 0.24, 1.05), DEEP if k == 1 else ICE, j=0.03, b=0.05, skip='y'), 0.03, 1.5)]
    if k == 0:
        out.append(ball((0, 0.05, 0), (0.6, 0.16, 0.58), SNOW, seg=12, rings=6, j=0.06))
    if k == 1:
        out += [crystal((ri(-0.3, 0.3), 0, ri(-0.3, 0.3)), ri(0.07, 0.13), ri(0.25, 0.55), (ri(-0.4, 0.4), 0, ri(-0.4, 0.4))) for _ in range(4)]
    if k == 2:
        out.append(ball((0.12, 0.05, -0.1), (0.5, 0.13, 0.42), SNOW, seg=12, rings=6, j=0.05))
    return out


def ice_pillar(k):
    """Cột băng thắt eo: nhũ trên và măng dưới chạm nhau; bản hai gãy, còn chùm mũi nhọn."""
    if k == 0:
        out = [rough(lathe([(0.86, -0.05), (0.7, 0.3), (0.42, 0.95), (0.3, 1.75), (0.36, 2.5), (0.62, 3.3), (0.9, 3.75)], ICE, seg=14, shape=lambda a, y: 1 + 0.13 * math.sin(a * 5 + y) + 0.06 * math.sin(a * 9)), 0.05, 1.4)]
        for i in range(9):
            a, q = i * 0.7, 0.66
            out.append(many(drips(0, 0, 1, 0, 0, (0.5, 1.2), 0.08), (math.cos(a) * q, 3.4, math.sin(a) * q))[0])
        out += [crystal((math.cos(a) * 0.62, 0, math.sin(a) * 0.62), 0.15, ri(0.5, 1.0), (math.sin(a) * 0.3, 0, -math.cos(a) * 0.3)) for a in (0.3, 1.5, 2.6, 3.9, 5.2)]
    else:
        out = [crystal((0, 0, 0), 0.36, 2.6, (0.04, 0, -0.06), seg=6), crystal((0.36, 0, 0.2), 0.26, 1.8, (0.1, 0, -0.2)), crystal((-0.34, 0, 0.22), 0.25, 1.5, (0.18, 0, 0.24), DEEP), crystal((-0.1, 0, -0.4), 0.25, 1.9, (-0.2, 0, 0.05), DEEP)]
        out += [crystal((math.cos(a) * 0.62, 0, math.sin(a) * 0.62), 0.14, ri(0.45, 0.8), (math.sin(a) * 0.5, 0, -math.cos(a) * 0.5)) for a in (0.9, 2.2, 3.4, 4.4, 5.8)]
    return out + [ball((0, -0.02, 0), (0.98, 0.2, 0.98), SNOW, seg=16, rings=6, j=0.05)]


def bier(k):
    """Khối băng nằm, trong có người khoanh tay; hoặc sáu mũi giáo cắm quanh mộ tuyết."""
    if k == 0:
        out = [rough(box((0, 0.3, 0), (1.85, 0.6, 1.05), ICE, j=0.05, b=0.1, skip='y'), 0.03, 1.2)]
        b = [ball((-0.62, 0.66, 0), (0.13, 0.12, 0.11), FROZEN), ball((-0.28, 0.62, 0), (0.28, 0.13, 0.2), FROZEN), ball((0.1, 0.6, 0), (0.28, 0.11, 0.17), FROZEN)] + [tube([(0.1, 0.62, s * 0.08), (0.4, 0.62, s * 0.09), (0.72, 0.64, s * 0.08)], [0.09, 0.08, 0.06], FROZEN) for s in (-1, 1)]
        out += [sculpt(b, FROZEN, voxel=0.03, tris=420), ball((-0.64, 0.75, 0), (0.09, 0.06, 0.08), FACE, seg=8, rings=5)]
        return out + [crystal((x, 0, z), 0.13, ri(0.7, 1.15), (z * 0.4, 0, -x * 0.25)) for x, z in ((-0.85, -0.45), (0.85, -0.42), (0.9, 0.4), (-0.3, -0.56), (0.35, -0.55))] + [ball((0, 0, 0), (1.0, 0.16, 0.72), SNOW, seg=14, rings=5, j=0.05)]
    out = [ball((0, 0.05, 0), (0.95, 0.42, 0.62), SNOW, seg=16, rings=7, j=0.07)]
    for x, z, t in ((-0.7, -0.3, 0.1), (-0.25, -0.42, -0.08), (0.3, -0.4, 0.06), (0.74, -0.2, -0.12)):
        out += [tube([(x, 0, z), (x + t, 0.8, z), (x + t * 1.8, 1.5, z)], [0.03, 0.028, 0.026], FROZEN, seg=5, n=3), lathe([(0.02, 0), (0.06, 0.08), (0.001, 0.34)], ICE, (x + t * 1.8, 1.48, z), 4)]
    return out + many(drips(0, 0, 4, -0.5, 0.5, (0.2, 0.4)), (0, 0.9, -0.38)) + [box((0.1, 0.42, 0.15), (0.46, 0.05, 0.6), FROZEN, (0.3, 0.4, 0.1), b=0.02)]


def ice_bowl():
    """Bàn tay băng nâng ngọn lửa lạnh."""
    out = [ball((0, 0, 0), (0.75, 0.18, 0.75), SNOW, seg=14, rings=5, j=0.05), rough(lathe([(0.34, 0), (0.2, 0.35), (0.22, 0.62), (0.36, 0.84), (0.3, 0.92)], ICE, seg=10), 0.03, 2)]
    for i in range(5):
        a = i * 1.257 + 0.3
        q = lambda r, y: (math.cos(a) * r, y, math.sin(a) * r)
        out.append(tube([q(0.24, 0.72), q(0.5, 0.92), q(0.55, 1.2), q(0.4, 1.42)], [0.12, 0.1, 0.075, 0.02], ICE, seg=6, n=8))
    return out + [crystal((math.cos(a) * 0.45, 0, math.sin(a) * 0.45), 0.1, 0.45, (math.sin(a) * 0.4, 0, -math.cos(a) * 0.4)) for a in (0.8, 2.4, 4, 5.5)]


def ice_torch():
    out = [rough(lathe([(0.03, -0.75), (0.13, -0.4), (0.2, -0.12), (0.15, -0.05)], ICE, (0, 0, -0.03), 8), 0.02, 3)]
    return out + [crystal((x, -0.3, z), 0.055, 0.42, (z * 2, 0, -x * 2)) for x, z in ((-0.14, 0), (0.14, 0), (0, 0.12), (-0.1, 0.1), (0.1, 0.1))] + [box((0, -0.35, -0.2), (0.4, 0.5, 0.14), DEEP, j=0.03, b=0.04)]


def ice_shards():
    return [crystal((math.cos(i * 2.4) * 0.15 * math.sqrt(i), 0, math.sin(i * 2.4) * 0.15 * math.sqrt(i)), ri(0.05, 0.12), ri(0.15, 0.5), (ri(-0.7, 0.7), 0, ri(-0.7, 0.7)), ICE if i % 3 else DEEP) for i in range(8)]


def drift():
    return [ball((0, 0, 0), (0.75, 0.14, 0.5), SNOW, seg=14, rings=5, j=0.05), ball((0.4, 0, 0.25), (0.4, 0.09, 0.36), SNOW, seg=10, rings=5, j=0.04)]


def organ():
    """Đàn ống băng: gió lùa qua hàng ống thành tiếng khóc; người chơi đàn đông cứng trước phím."""
    out = [rough(box((0, 2.2, -0.3), (7.2, 4.4, 1.5), DEEP, j=0.08, b=0.15, skip='y'), 0.06, 0.8)]
    n = 17
    for i in range(n):
        x = (i - (n - 1) / 2) * 0.43
        k = abs(i - (n - 1) / 2) / ((n - 1) / 2)
        h = 5.2 + 3.6 * (0.25 + 0.75 * abs(math.cos(k * PI * 1.0))) * (1 - k * 0.25) + ri(-0.1, 0.1)
        z = 0.45 - 0.5 * k * k
        r = 0.2 - 0.03 * (i % 2)
        out += [lathe([(r * 0.5, 3.6), (r, 4.1), (r, h - 0.05), (r * 1.18, h), (r * 0.9, h + 0.05), (r * 0.8, h - 0.15)], PIPE if i % 2 else ICE, (x, 0, z), 9, caps=(False, True)), box((x, 4.45, z + r * 0.9), (r * 1.0, 0.22, 0.09), VOID)]
        out += many(drips(0, 0, 2, -0.1, 0.1, (0.2, 0.5), 0.045), (x, 4.32, z + r))
    # Cánh băng hai bên
    for s in (-1, 1):
        for i in range(6):
            out.append(tube([(s * 3.6, 3.4 + i * 0.35, 0), (s * (4.2 + i * 0.12), 5.4 + i * 0.5, 0.1), (s * (4.0 + i * 0.3), 7.0 + i * 0.42, 0.2)], [0.26, 0.2, 0.02], PIPE if i % 2 else ICE, seg=5, n=6, j=0.04))
    # Bàn phím, người đàn
    out += [rough(box((0, 3.6, 1.05), (3.0, 0.5, 0.9), ICE, j=0.03, b=0.06), 0.03, 1.2), box((0, 3.92, 1.2), (2.4, 0.08, 0.5), SNOW, (0.15, 0, 0), b=0.02)] + [box((-1.05 + i * 0.3, 3.97, 1.24), (0.12, 0.06, 0.3), VOID, (0.15, 0, 0)) for i in range(8)]
    b = [ball((0, 3.75, 1.95), (0.42, 0.3, 0.36), FROZEN), lathe([(0.4, 3.6), (0.3, 4.2), (0.33, 4.62), (0.15, 4.85)], FROZEN, (0, 0, 1.9), 16, squash=0.7, caps=(True, True)), ball((0, 5.02, 1.72), (0.19, 0.23, 0.2), FROZEN)] + [tube([(s * 0.3, 4.6, 1.85), (s * 0.55, 4.2, 1.6), (s * 0.5, 4.05, 1.25)], [0.11, 0.09, 0.05], FROZEN, seg=7, n=5) for s in (-1, 1)]
    out.append(sculpt(b, FROZEN, voxel=0.05, tris=600))
    out += [ball((x, 3.42, 1.0), (1.6, 0.3, 0.9), SNOW, seg=14, rings=6, j=0.08) for x in (-2.2, 2.2)] + drips(3.45, 1.45, 14, -2.6, 2.6, (0.3, 0.9), 0.07)
    return out


for k in range(2):
    add('hall_foundry_wall%d' % k, forge_wall(k), 0.9)
    add('hall_foundry_pillar%d' % k, stack(k), 0.85)
    add('hall_foundry_sarcophagus%d' % k, mold(k), 0.9)
    add('hall_foundry_trough%d' % k, trough(k), 0.8)
    add('hall_icehall_wall%d' % k, ice_wall(k), 0.85)
    add('hall_icehall_art%d' % k, captive(k), 1.0)
    add('hall_icehall_pillar%d' % k, ice_pillar(k), 0.9)
    add('hall_icehall_sarcophagus%d' % k, bier(k), 0.9)
for k in range(3):
    add('hall_foundry_cap%d' % k, forge_cap(k), 0.9)
    add('hall_icehall_cap%d' % k, ice_cap(k), 0.9)
add('hall_foundry_art0', furnace_mouth(), 0.9)
add('hall_foundry_art1', hooks(), 0.9)
add('hall_foundry_spout', tap(), 1.0)
add('hall_foundry_low', forge_low(), 0.6)
add('hall_foundry_brazier', crucible(), 1.0)
add('hall_foundry_torch', forge_torch(), 1.1)
add('hall_foundry_ingot', ingots(), 1.0)
add('hall_foundry_slag', slag(), 0.9)
add('hall_foundry_chain', loose_chain(), 0.9)
add('hall_foundry_mark', blast(), 0.42)
add('hall_icehall_low', ice_low(), 0.6)
add('hall_icehall_brazier', ice_bowl(), 0.9)
add('hall_icehall_torch', ice_torch(), 1.0)
add('hall_icehall_shards', ice_shards(), 0.9)
add('hall_icehall_drift', drift(), 0.7)
add('hall_icehall_mark', organ(), 0.42)
done()
