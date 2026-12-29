"""Cảng Chuông Chìm: thùng hàng, thùng phuy, giàn lưới, cột buồm gãy, cần trục, xuồng trên giá, chuông đồng rơi, đèn bão, cọc bến, phao chuông, tàu đắm."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _bien import *

WEED = ((0.045, 0.085, 0.04), (0.025, 0.05, 0.028))
WOOD = surf('wood', (0.2, 0.15, 0.105), (0.095, 0.068, 0.05), 0.62, scale=10, strength=1.0, edge=(0.38, 0.31, 0.23), bevel=0.012, top=(*WEED, 1.12))
DARKW = surf('darkw', (0.105, 0.08, 0.062), (0.05, 0.04, 0.034), 0.55, scale=11, strength=1.0, edge=(0.27, 0.22, 0.17), bevel=0.012, top=(*WEED, 1.05))
PAINT = surf('paint', (0.07, 0.15, 0.17), (0.1, 0.09, 0.075), 0.6, scale=8, strength=0.9, edge=(0.3, 0.29, 0.25), bevel=0.012)
PILE = surf('pile', (0.1, 0.082, 0.066), (0.05, 0.043, 0.038), 0.5, scale=9, strength=1.1, edge=(0.28, 0.24, 0.19), bevel=0.015, top=(*WEED, 0.95), dirt=0.8)
IRON = surf('iron', (0.095, 0.075, 0.062), (0.06, 0.056, 0.06), 0.5, 0.55, bump='grain', scale=16, strength=0.6, edge=(0.36, 0.28, 0.21), bevel=0.012)
BRONZE = surf('bronze', (0.27, 0.185, 0.075), (0.08, 0.17, 0.14), 0.42, 0.6, bump='grain', scale=7, strength=0.5, edge=(0.6, 0.46, 0.22), bevel=0.012, dirt=0.3)
ROPE = surf('rope', (0.3, 0.24, 0.15), (0.18, 0.14, 0.09), 0.95, bump='weave', scale=36, strength=0.9, dirt=0.3)
CLOTH = surf('cloth', (0.34, 0.32, 0.27), (0.2, 0.19, 0.165), 0.95, bump='weave', scale=22, strength=0.7, dirt=0.3)
TARP = surf('tarp', (0.075, 0.12, 0.13), (0.045, 0.075, 0.085), 0.55, bump='weave', scale=22, strength=0.5, dirt=0.3, edge=(0.2, 0.26, 0.26))
STONE = surf('stone', (0.15, 0.165, 0.175), (0.085, 0.095, 0.105), 0.55, edge=(0.33, 0.35, 0.36), top=(*WEED, 0.7), cracks=1.4)
GLASS = surf('glass', (0.6, 0.36, 0.1), (0.5, 0.26, 0.06), 0.3, strength=0.1, dirt=0, glow=((1.0, 0.48, 0.12), 0.02, 2))
PANE = surf('pane', (0.17, 0.17, 0.13), (0.1, 0.11, 0.1), 0.2, strength=0.1, dirt=0)


def crate(rng, c, s, a, mat=WOOD, tilt=None):
    t = (tilt or Matrix.Identity(3)) @ Rz(a)
    C, h = V(c), s / 2
    out = [block(rng, C, (s * 0.94, s * 0.94, s * 0.94), mat, t, chip=0.03, b=0.03)]
    for ax, ay in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        f = Rz(math.atan2(ay, ax))
        for z in (-1, 1):
            out.append(block(rng, C + t @ f @ V((h * 0.97, 0, z * h * 0.84)), (0.05, s, s * 0.16), DARKW, t @ f, chip=0.06, b=0.15))
        for y in (-1, 1):
            out.append(block(rng, C + t @ f @ V((h * 0.96, y * h * 0.84, 0)), (0.045, s * 0.16, s * 0.7), DARKW, t @ f, chip=0.06, b=0.15))
    return out


def barrel(c, r, h, turn=None, open_=False):
    prof = [(r * 0.8, 0), (r * 0.93, h * 0.2), (r, h * 0.5), (r * 0.93, h * 0.8), (r * 0.8, h)]
    staves = lambda p, k=1.0: [(a * k, b) for a, b in p]
    out = [lathe(prof, WOOD, seg=16, fold=0.012, folds=16)]
    for z, k in ((0.1, 0.89), (0.3, 0.975), (0.7, 0.975), (0.9, 0.89)):
        out.append(lathe([(r * k + 0.012, h * z - 0.03), (r * k + 0.022, h * z), (r * k + 0.012, h * z + 0.03)], IRON, seg=16))
    out.append(lathe([(r * 0.8, h - 0.06 if not open_ else h * 0.55), (0.001, h - 0.055 if not open_ else h * 0.55)], DARKW, seg=16))
    return put(out, c, turn)


def crates(rng, kind):
    if kind == 0:
        out = crate(rng, (-0.36, 0.3, 0.44), 0.88, 0.08) + crate(rng, (0.5, -0.25, 0.32), 0.64, -0.3) + crate(rng, (-0.32, 0.28, 1.2), 0.62, 0.5, PAINT)
        return out + [coil((-0.5, -0.62, 0.05), 0.26, 0.035, ROPE), block(rng, (0.45, 0.62, 0.05), (0.8, 0.16, 0.05), WOOD, Rz(0.7), chip=0.3)]
    out = crate(rng, (-0.3, 0.12, 0.5), 1.0, -0.12, PAINT) + crate(rng, (0.62, 0.45, 0.3), 0.58, 0.4)

    def drape(u, v):  # bạt phủ, mép rủ
        x, y = (u - 0.5) * 1.5, (v - 0.5) * 1.5
        over = max(0, abs(x) - 0.53, abs(y) - 0.53)
        return V((-0.3, 0.12, 0)) + Rz(-0.12) @ V((x - math.copysign(max(0, abs(x) - 0.53) * 0.75, x), y - math.copysign(max(0, abs(y) - 0.53) * 0.75, y), 1.04 + 0.02 * math.sin(x * 9 + y * 5) - over * (2.0 + 0.6 * math.sin(x * 8 - y * 7))))
    out.append(grid(12, 12, drape, TARP, 'r'))
    return out + [rope([(-0.85, 0.12, 0.3), (-0.8, 0.12, 1.02), (-0.3, 0.14, 1.09), (0.2, 0.12, 1.02), (0.24, 0.1, 0.3)], 0.022, ROPE)] + barrel((0.58, -0.45, 0), 0.24, 0.55)


def barrels(rng, kind):
    out = barrel((-0.36, 0.3, 0), 0.36, 0.95) + barrel((0.42, 0.42, 0), 0.34, 0.9, rot3(0.03, 0.04, 1), kind == 1)
    if kind == 0:
        return out + barrel((-0.42, -0.55, 0.34), 0.34, 0.9, rot3(0, math.pi / 2, 0.15)) + barrel((0.02, 0.36, 0.95), 0.27, 0.6, rot3(0, 0.02, 0.4))
    return out + [coil((-0.05, -0.42, 0.06), 0.36, 0.045, ROPE), pole((0.5, 0.45, 0.4), (0.75, 0.1, 1.5), 0.025, 0.02, DARKW, seg=5, n=2)]


def net(rng):
    """Giàn phơi lưới, phao gỗ, cá khô."""
    out = [pole((s * 1.65, 0.05, -0.1), (s * 1.58, 0, 2.2), 0.07, 0.05, DARKW, seg=7, n=2, bow=0.03, rng=rng) for s in (-1, 1)] + [pole((-1.78, 0, 2.02), (1.78, 0, 2.1), 0.05, 0.045, DARKW, seg=6, n=2)]
    nu, nv = 17, 9
    def P(i, j):
        u, v = i / nu, j / nv
        return V((-1.5 + 3.0 * u, -0.05 - 0.42 * v ** 1.6 + 0.06 * math.sin(u * 9), 2.03 - v * (1.72 + 0.18 * math.sin(u * 5 + 1)) - 0.14 * math.sin(u * math.pi) * (1 - v)))
    for i in range(nu):
        for j in range(nv):
            if (i in (11, 12) and 3 < j < 7) or rng.random() < 0.03:
                continue
            a, b, c, d = P(i, j), P(i + 1, j + 1), P(i + 1, j), P(i, j + 1)
            for p, q in ((a, b), (c, d)):
                e = V((0.011, 0, 0.011))
                out.append(Part([p - e, p + e, q + e, q - e], [(0, 1, 2, 3)], ROPE, 'r'))
    out += [ellipsoid(P(i, nv) + V((0, -0.02, 0.02)), (0.075, 0.075, 0.09), PAINT, 'r', seg=8, rings=6) for i in range(0, nu + 1, 3)]
    return out + [ellipsoid((-0.9 + i * 0.35, 0.42, 0.09), (0.3, 0.26, 0.13), ROPE, 'r', seg=9, rings=6) for i in range(3)] + [rope([(1.6, 0, 1.9), (1.9, -0.25, 0.9), (1.8, -0.4, 0.02)], 0.02, ROPE)]


def mast(rng):
    lean = V((0.34, 0.1, 0))
    top = lean + V((0, 0, 5.5))
    out = [tube([(0, 0, -0.2), lean * 0.4 + V((0, 0, 2.6)), top], [0.17, 0.14, 0.08], DARKW, 'r', seg=9, n=8)]
    yd = [lean * 0.8 + V((-1.15, 0.18, 4.35)), lean * 0.8 + V((1.05, -0.2, 4.6))]
    out += [pole(yd[0], yd[1], 0.05, 0.05, DARKW, seg=6, n=3), sail(yd[0] + V((0.1, -0.05, 0)), yd[1] - V((0.1, 0.05, 0)), 1.9, CLOTH, rng, torn=0.62)]
    out += [lathe([(0.14, -0.12), (0.36, 0), (0.38, 0.3)], WOOD, seg=12, c=lean * 0.93 + V((0, 0, 4.95)))]
    for a in (0.7, 2.6, 4.4):
        out.append(rope([top - V((0, 0, 0.4)), polar(a, 0.5, 2.4) + lean * 0.4, polar(a, 0.88, 0.03)], 0.016, ROPE, 4, 4))
    out += [block(rng, polar(a, 0.34, 0.12), (0.5, 0.34, 0.26), STONE, Rz(a), chip=0.2) for a in (0.2, 1.4, 2.7, 3.9, 5.2)]
    return out


def crane(rng):
    out = [block(rng, (0, 0.3, 0.12), (1.9, 1.9, 0.24), DARKW, chip=0.06)]
    out += [pole((s * 0.7, 0.3 + q * 0.7, 0.2), (0, 0.3, 2.5), 0.09, 0.07, DARKW, seg=6, n=2) for s in (-1, 1) for q in (-1, 1)]
    out += [pole((0, 0.3, 0.2), (0, 0.3, 3.3), 0.14, 0.11, WOOD, seg=8, n=2), pole((-0.95, 0.75, 2.3), (1.5, -0.7, 4.35), 0.11, 0.07, WOOD, seg=7, n=3), pole((-0.95, 0.75, 2.3), (0, 0.3, 3.3), 0.03, 0.03, IRON, seg=5, n=1), pole((0, 0.3, 3.3), (1.45, -0.67, 4.3), 0.022, 0.022, ROPE, seg=4, n=1)]
    out += [block(rng, (-0.85, 0.7, 2.25), (0.5, 0.5, 0.5), STONE, rot3(0.1, 0.2, 0.5), chip=0.14)]
    out += wheel(rng, 0.4, DARKW, IRON, rot3(math.pi / 2, 0, 0.3), (0.05, -0.02, 1.15), 6)
    out += [rope([(1.5, -0.7, 4.3), (1.5, -0.7, 3.0), (1.5, -0.7, 1.9)], 0.02, ROPE, 4, 3), tube([(1.5, -0.7, 1.95), (1.6, -0.7, 1.8), (1.5, -0.7, 1.68), (1.42, -0.7, 1.76)], [0.035, 0.03], IRON, 'r', seg=6, n=7)]
    return out + crate(rng, (1.42, 1.25, 0.35), 0.7, 0.2) + [coil((-1.2, -0.9, 0.05), 0.34, 0.045, ROPE)]


def skiff(rng):
    body = hull(rng, 1.6, 0.6, 0.6, PAINT, DARKW, strakes=5, ribs=6, gone=0.08, n=9, r=0.035)
    out = turned(body, rot3(math.pi - 0.12, 0, 0.06), (0, 0, 1.22))
    for x in (-0.85, 0.85):
        out += [pole((x, s * 0.62, -0.05), (x, -s * 0.12, 0.72), 0.055, 0.045, DARKW, seg=6, n=1) for s in (-1, 1)] + [pole((x, -0.66, 0.56), (x, 0.66, 0.56), 0.05, 0.05, DARKW, seg=6, n=1)]
    return out + barrel((0.1, -0.62, 0), 0.22, 0.42, open_=True) + [pole((-1.6, -0.8, 0.04), (0.6, -0.85, 0.05), 0.03, 0.026, WOOD, seg=5, n=1)]


BELL = [(0.6, 0), (0.57, 0.05), (0.5, 0.17), (0.41, 0.4), (0.36, 0.68), (0.33, 0.84), (0.24, 0.96), (0.09, 1.02), (0.001, 1.03)]


def bell(c, k, turn=None):
    out = [lathe(BELL, BRONZE, seg=24), lathe([(0.5, 0.02), (0.4, 0.3), (0.3, 0.8)], IRON, seg=16)]
    out += [lathe([(r + 0.012, z - 0.022), (r + 0.03, z), (r + 0.012, z + 0.022)], BRONZE, seg=24) for r, z in ((0.475, 0.24), (0.355, 0.7), (0.57, 0.05))]
    out += [tube([V((math.cos(a) * 0.11, 0, 1.06 + math.sin(a) * 0.12)) for a in (-0.4, 0.5, 1.57, 2.6, 3.54)], [0.035, 0.035], BRONZE, 'r', seg=6, n=7), pole((0, 0, 0.7), (0.06, 0, -0.03), 0.03, 0.03, IRON, seg=5, n=1), ellipsoid((0.06, 0, -0.03), (0.09, 0.09, 0.09), IRON, 'r', seg=8, rings=6)]
    return put(out, c, turn, k)


def fallen(rng):
    """Chuông rơi khỏi giá, nằm nghiêng giữa gỗ gãy."""
    out = bell((0.14, 0.12, 0.42), 1.02, rot3(1.0, 0.5, 0.2))
    out += [pole((-0.85, 0.5, -0.1), (-0.72, 0.42, 1.55), 0.09, 0.07, DARKW, seg=7, n=2), pole((-0.75, 0.45, 1.4), (0.85, 0.72, 0.62), 0.08, 0.06, DARKW, seg=7, n=2), pole((-0.95, -0.55, 0.06), (0.6, -0.85, 0.08), 0.07, 0.06, WOOD, seg=6, n=2)]
    return out + [ellipsoid(polar(a, 0.7, 0.02), (0.3, 0.26, 0.1), STONE, 'r', seg=8, rings=5) for a in (0.2, 3.5, 5.0)]


def bollard(rng):
    out = [lathe([(0.34, 0), (0.3, 0.08), (0.23, 0.2), (0.21, 0.52), (0.33, 0.62), (0.34, 0.74), (0.2, 0.82), (0.001, 0.84)], IRON, seg=16)]
    out += [tube([polar(TAU * i / 8, 0.26 + 0.01 * (i % 2), 0.26 + 0.045 * i / 8 + 0.075 * k) for i in range(9)], [0.045, 0.045], ROPE, 'r', seg=6, n=16) for k in range(3)]
    return out + [rope([(0.24, 0, 0.4), (0.6, -0.3, 0.12), (0.85, 0.1, 0.05), (0.5, 0.6, 0.05), (-0.2, 0.72, 0.05)], 0.045, ROPE, 6, 14)]


def lantern(c, k, glass):
    out = [lathe([(0.15, -0.2), (0.17, -0.17), (0.12, -0.12)], IRON, seg=8), lathe([(0.1, -0.13), (0.135, 0), (0.1, 0.14)], glass, seg=10), lathe([(0.17, 0.13), (0.09, 0.22), (0.04, 0.24), (0.03, 0.29)], IRON, seg=8)]
    out += [pole(polar(a, 0.15, -0.17), polar(a, 0.14, 0.15), 0.013, 0.013, IRON, seg=4, n=1) for a in (0.8, 2.4, 3.9, 5.5)]
    return put(out, c, None, k)


def pier_lamp(rng):
    out = [pole((0, 0, -0.2), (0.03, 0, 2.62), 0.085, 0.06, DARKW, seg=8, n=3, bow=0.03, rng=rng), pole((0.02, 0, 2.5), (0.52, 0, 2.52), 0.035, 0.03, DARKW, seg=6, n=1), pole((0.02, 0, 2.1), (0.36, 0, 2.5), 0.025, 0.025, DARKW, seg=5, n=1)]
    out += lantern((0.44, 0, 2.12), 1.25, PANE) + [pole((0.44, 0, 2.45), (0.44, 0, 2.52), 0.012, 0.012, IRON, seg=4, n=1)]
    return out + [tube([polar(TAU * i / 8, 0.1, 0.75 + 0.05 * k + 0.05 * i / 8) for i in range(9)], [0.028, 0.028], ROPE, 'r', seg=5, n=14) for k in range(3)] + [block(rng, polar(a, 0.2, 0.05), (0.3, 0.2, 0.16), STONE, Rz(a), chip=0.2) for a in (0.4, 2.4, 4.6)]


def storm_lamp(rng):
    out = [pole(polar(a, 0.62, -0.05), polar(a + 0.2, 0.08, 1.75), 0.05, 0.035, DARKW, seg=6, n=2) for a in (0.5, 2.6, 4.7)]
    out += lantern((0, 0, 1.12), 1.75, GLASS) + [pole((0, 0, 1.55), (0, 0, 1.72), 0.014, 0.014, IRON, seg=4, n=1)]
    return out + barrel((0.55, 0.55, 0), 0.22, 0.45) + [coil((-0.2, -0.3, 0.04), 0.24, 0.035, ROPE)]


def shed(rng):
    """Lều dân chài: vách ván xô lệch, mái lợp bạt, cửa hé."""
    out = []
    for i in range(12):
        x = -1.5 + i * 0.273
        if i in (7, 8):
            continue
        out.append(block(rng, (x, -0.95, 0.85 + rng.uniform(-0.04, 0.04)), (0.25, 0.06, 1.7), WOOD, rot3(0, rng.uniform(-0.03, 0.03), 0), chip=0.2))
    for s in (-1, 1):
        out += [block(rng, (s * 1.62, -0.8 + i * 0.29, 0.95), (0.06, 0.27, 1.9 + (0.28 - abs(i - 3) * 0.12)), PAINT if s > 0 else WOOD, rot3(rng.uniform(-0.02, 0.02), 0, 0), chip=0.16) for i in range(7)]
    out += [block(rng, (0, 0.98, 0.95), (3.2, 0.08, 1.9), DARKW, chip=0.05), block(rng, (0.6, -0.72, 0.82), (0.55, 0.05, 1.6), DARKW, rot3(0, 0, -0.7), chip=0.08), block(rng, (0.53, -0.6, 0.8), (0.6, 0.3, 1.6), surf('void', (0.01, 0.012, 0.015), (0.006, 0.007, 0.01), 1.0, strength=0.0, dirt=0), chip=0)]
    for s in (-1, 1):
        for i in range(9):
            out.append(block(rng, (-1.72 + i * 0.43, s * 0.58, 2.08 + 0.02 * math.sin(i * 2)), (0.42, 1.32, 0.05), WOOD if (i + s) % 3 else DARKW, rot3(s * -0.36, 0, rng.uniform(-0.03, 0.03)), chip=0.14))
    out.append(grid(8, 6, lambda u, v: V((-1.45 + u * 1.6, -0.02 - v * 1.32, 2.37 - v * 0.52 + 0.02 * math.sin(u * 14 + v * 5) - (0.14 if v == 1 else 0) * abs(math.sin(u * 9)))), TARP, 'r'))
    out += [pole((-1.75, -1.35, -0.05), (-1.7, -1.3, 1.62), 0.05, 0.045, DARKW, seg=6, n=1)] + lantern((-1.2, -1.12, 1.35), 0.95, PANE)
    return out + barrel((-0.75, -1.35, 0), 0.25, 0.6) + crate(rng, (1.35, -1.4, 0.24), 0.46, 0.3) + [ellipsoid((-0.1, -1.3, 0.1), (0.4, 0.28, 0.13), ROPE, 'r', seg=10, rings=6)]


def pile(rng, kind):
    out = [tube([(0, 0, -2.4), (0, 0, -0.5), (rng.uniform(-0.05, 0.05), rng.uniform(-0.05, 0.05), 0.5 + 0.2 * kind)], [0.2, 0.19, 0.17], PILE, 'r', seg=9, n=4), lathe([(0.175, 0), (0.12, 0.03), (0.001, 0.035)], WOOD, seg=9, c=(0, 0, 0.5 + 0.2 * kind))]
    if kind:
        out += [tube([(0.36, 0.05, -2.4), (0.34, 0.05, 0.26)], [0.17, 0.15], PILE, 'r', seg=8, n=3), lathe([(0.155, 0), (0.001, 0.02)], WOOD, seg=8, c=(0.34, 0.05, 0.26))]
        out += [tube([V((0.17, 0.02, 0.02 + 0.07 * k)) + V((math.cos(a) * 0.4, math.sin(a) * 0.24, 0)) for a in (0, 0.8, 1.57, 2.4, 3.14, 4, 4.7, 5.5, 6.28)], [0.035, 0.035], ROPE, 'r', seg=5, n=14) for k in range(3)]
    return out


def buoy(rng):
    """Phao chuông: thân sắt, lồng treo chuông, rong bám ngang mực nước."""
    out = [lathe([(0.2, -0.8), (0.75, -0.3), (0.86, 0.05), (0.8, 0.28), (0.5, 0.42), (0.001, 0.46)], PAINT, seg=18), lathe([(0.87, 0.02), (0.92, 0.1), (0.86, 0.18)], IRON, seg=18)]
    out += [pole(polar(a, 0.56, 0.36), polar(a, 0.2, 2.0), 0.04, 0.035, IRON, seg=6, n=1) for a in (0.5, 2.07, 3.64, 5.2)] + [lathe([(0.3, 1.97), (0.34, 2.02), (0.1, 2.12), (0.03, 2.3)], IRON, seg=10)]
    out += bell((0, 0, 1.02), 0.62) + [tube([polar(TAU * i / 10, 0.42, 1.0) for i in range(11)], [0.02, 0.02], IRON, 'r', seg=5, n=20)]
    return out + moss_strips(rng, [polar(i * 0.7, 0.84, 0.05) for i in range(9)], ROPE, 1, (0.3, 0.5))


def sunk(rng):
    """Cột buồm tàu chìm nhô khỏi mặt nước."""
    top = V((0.9, 0.2, 4.4))
    out = [tube([(-0.4, 0, -2.0), (0.3, 0.1, 1.6), top], [0.2, 0.16, 0.08], DARKW, 'r', seg=9, n=7), lathe([(0.2, -0.16), (0.46, 0), (0.48, 0.36)], WOOD, seg=12, c=(0.62, 0.15, 3.1), turn=rot3(0, 0.18, 0))]
    a, b = V((-1.1, 0.5, 2.35)), V((1.75, -0.35, 1.85))
    out += [pole(a, b, 0.07, 0.05, DARKW, seg=6, n=3), sail(a + V((0.2, -0.06, 0)), b - V((0.5, 0.02, 0)), 1.7, CLOTH, rng, torn=0.7)]
    return out + [rope([top - V((0, 0, 0.3)), (s * 1.0 + 0.3, s * 0.9, 1.4), (s * 1.9, s * 1.5, -0.6)], 0.02, ROPE, 4, 5) for s in (-1, 1)]


def ship(rng):
    """Con tàu ba buồm mắc bên cầu cảng, dựng cỡ 1/2,4: nghiêng mạn, buồm rách."""
    L, B, D = 1.8, 0.62, 0.85
    body = hull(rng, L, B, D, DARKW, WOOD, strakes=9, ribs=12, gone=0.06, n=16, r=0.03, keep=lambda u, v, s: not (s < 0 and 0.1 < u < 0.45 and 0.25 < v < 0.75))
    def plank(z, u0, u1, w, mat):
        return grid(10, 1, lambda u, v: V((L * (u0 + (u1 - u0) * u), (v - 0.5) * 2 * w * max(0.05, 1 - abs(u0 + (u1 - u0) * u) ** 3) ** 0.7, z + 0.09 * (u0 + (u1 - u0) * u) ** 2)), mat, 'r')
    body += [plank(0.8, -0.95, 0.9, 0.58, WOOD), plank(1.16, -1.0, -0.5, 0.56, WOOD), plank(0.98, 0.62, 0.93, 0.5, WOOD)]
    for s in (-1, 1):
        body += [block(rng, (-1.36, s * 0.5, 1.03), (0.9, 0.04, 0.42), DARKW, rot3(0, 0, s * -0.06), chip=0.04), rope([hull_point(L, B, D, u, 1.14, s) + V((0, 0, 0.1)) for u in (-0.95, -0.5, 0, 0.5, 0.92)], 0.022, WOOD, 5, 10)]
        body += [block(rng, hull_point(L, B, D, u, 0.72, s) + V((0, s * 0.02, 0)), (0.12, 0.05, 0.1), PAINT, chip=0) for u in (-0.6, -0.36, -0.12, 0.55)]
    body += [block(rng, (-1.8, 0, 0.98), (0.05, 0.9, 0.62), PAINT, rot3(0, -0.12, 0), chip=0.04)] + [block(rng, (-1.84, y, 1.05), (0.05, 0.16, 0.18), GLASS, rot3(0, -0.12, 0), chip=0) for y in (-0.26, 0, 0.26)]
    body += [pole((1.72, 0, 1.1), (2.35, 0, 1.45), 0.045, 0.02, WOOD, seg=6, n=2)]
    for x, h, wide in ((-1.1, 1.9, 0.62), (-0.1, 2.55, 0.85), (0.95, 2.2, 0.7)):
        body.append(pole((x, 0, 0.3), (x - 0.06, 0, 0.8 + h), 0.055, 0.025, DARKW, seg=7, n=3))
        for k, (f, w) in enumerate(((0.55, 1.0), (0.86, 0.68))):
            z, half = 0.8 + h * f, wide * w * 0.62
            a, b = V((x - half, -0.1, z - 0.04)), V((x + half, -0.06, z + 0.05))
            body += [pole(a, b, 0.024, 0.018, DARKW, seg=5, n=2), sail(a + V((0.03, -0.02, 0)), b - V((0.03, 0.02, 0)), h * (0.42 if k == 0 else 0.27), CLOTH, rng, 10, 7, -0.16, 0.55)]
        body += [rope([(x - 0.06, 0, 0.75 + h * 0.9), (x - 0.03, s * 0.3, 1.2 + h * 0.3), (x + 0.12 * s, s * 0.56, 0.88)], 0.009, ROPE, 3, 4) for s in (-1, 1)]
    body += [rope([(-0.16, 0, 3.3), (0.4, 0, 3.05), (0.89, 0, 2.95)], 0.008, ROPE, 3, 5), rope([(0.89, 0, 2.95), (1.6, 0, 2.1), (2.3, 0, 1.45)], 0.008, ROPE, 3, 5)] + lantern((-1.75, 0, 1.5), 0.55, GLASS)
    return turned(body, rot3(0.2, -0.07, 0.1), (0, 0.1, -0.52))


finish({
    'harbor_crate0': crates(R(1), 0), 'harbor_crate1': crates(R(2), 1), 'harbor_barrel0': barrels(R(3), 0), 'harbor_barrel1': barrels(R(4), 1),
    'harbor_net0': net(R(5)), 'harbor_mast0': mast(R(6)), 'harbor_crane0': crane(R(7)), 'harbor_skiff0': skiff(R(8)), 'harbor_bell0': fallen(R(9)), 'harbor_bollard0': bollard(R(10)),
    'harbor_lamp0': pier_lamp(R(11)), 'harbor_storm0': storm_lamp(R(12)), 'harbor_shed0': shed(R(13)), 'harbor_pile0': pile(R(14), 0), 'harbor_pile1': pile(R(15), 1),
    'harbor_buoy0': buoy(R(16)), 'harbor_sunk0': sunk(R(17)), 'harbor_ship0': ship(R(18)),
    **pebbles('harbor', STONE),
})
