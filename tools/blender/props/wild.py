"""Hoang Dã Valdrak: cổ thụ khô rễ nổi, đá phủ rêu, bia mộ, hàng rào gãy, bù nhìn, lăng mộ, lều tà giáo."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _ngoai import *

MOSS = ((0.075, 0.11, 0.03), (0.13, 0.15, 0.05))
STONE = surf('stone', (0.25, 0.25, 0.265), (0.16, 0.165, 0.18), edge=(0.46, 0.46, 0.46), top=(*MOSS, 0.75), cracks=1.6)
SLAB = surf('slab', (0.3, 0.3, 0.31), (0.2, 0.2, 0.22), scale=9, edge=(0.55, 0.54, 0.52), top=(*MOSS, 0.95), cracks=2.2, bevel=0.02)
SLATE = surf('slate', (0.17, 0.175, 0.2), (0.095, 0.1, 0.12), scale=10, edge=(0.42, 0.42, 0.44), top=(*MOSS, 1.12), cracks=1.6, bevel=0.015)
BARK = surf('bark', (0.17, 0.135, 0.115), (0.085, 0.066, 0.06), scale=9, strength=1.0, edge=(0.32, 0.26, 0.21), wear=0.6, top=(*MOSS, 1.0))
HEART = surf('heart', (0.42, 0.28, 0.15), (0.25, 0.15, 0.08), scale=12, strength=0.6, dirt=0)
WOOD = surf('plank', (0.2, 0.145, 0.1), (0.11, 0.08, 0.06), scale=10, strength=0.9, edge=(0.4, 0.31, 0.22), top=(*MOSS, 1.15), bevel=0.012)
IRON = surf('rust', (0.1, 0.075, 0.065), (0.17, 0.08, 0.04), 0.7, 0.5, bump='grain', scale=18, strength=0.5, edge=(0.34, 0.27, 0.22), bevel=0.01)
SOIL = surf('mound', (0.12, 0.09, 0.065), (0.075, 0.058, 0.045), 0.95, bump='hammer', scale=7, strength=1.0, top=((0.09, 0.1, 0.04), (0.14, 0.12, 0.06), 0.95), dirt=0)
BONE = surf('bonew', (0.56, 0.48, 0.35), (0.38, 0.3, 0.2), 0.6, scale=14, strength=0.5, edge=(0.8, 0.74, 0.6))
SACK = surf('sack', (0.3, 0.23, 0.14), (0.18, 0.13, 0.085), 0.95, bump='weave', scale=26, strength=0.6, dirt=0.2)
RED = surf('red', (0.23, 0.022, 0.018), (0.11, 0.012, 0.014), 0.95, bump='weave', scale=26, strength=0.5, dirt=0.7)
DARK = surf('dark', (0.05, 0.04, 0.05), (0.025, 0.02, 0.026), 0.95, bump='weave', scale=26, strength=0.5, dirt=0.2)
VOID = surf('void', (0.008, 0.008, 0.012), (0.004, 0.004, 0.006), 1.0, strength=0.0, dirt=0)
kit.BONE = BONE
skull = lambda c, s, yaw=0, pitch=0: kit.skull((-c[0], -c[1], c[2]), s, 'r', eyes=VOID, tris=240, jaw=False, yaw=yaw, pitch=pitch)


def tree(seed, h, r, n, reach=0.95):
    rng = random.Random(seed)
    parts, path = [], None
    body, path = trunk(rng, h, r, BARK, lean=0.42, roots=7, reach=reach, arch=0.42, tris=820)
    parts.append(body)
    for i in range(n):
        t = 0.52 + 0.48 * i / (n - 1)
        a, k = i * 2.4 + rng.uniform(-0.4, 0.4), min(4, int(t * 5))
        p = path[k].lerp(path[k + 1], t * 5 - k)
        parts += bough(rng, p, (math.cos(a), math.sin(a), rng.uniform(0.25, 0.8)), h * rng.uniform(0.24, 0.34) * (1.25 - t * 0.45), r * (0.62 - 0.25 * t), BARK, 2, bend=0.95)
    # Hốc cây.
    parts.append(ellipsoid(path[2] + V((0.02, -r * 0.88, -0.1)), (r * 0.4, r * 0.26, r * 0.8), VOID, 'r', seg=8, rings=6))
    return parts


def stump(rng):
    body, _ = trunk(rng, 0.75, 0.46, BARK, lean=0.05, roots=7, reach=0.98, arch=0.25, tris=620, flare=1.35)
    out = [body, lathe([(0.42, 0.7), (0.36, 0.735), (0.2, 0.72), (0.001, 0.72)], HEART, seg=14)]
    for i in range(6):
        a = rng.uniform(0, TAU)
        out.append(pole((math.cos(a) * 0.33, math.sin(a) * 0.33, 0.55), (math.cos(a) * 0.37, math.sin(a) * 0.37, rng.uniform(0.8, 0.9)), 0.09, 0.012, BARK, seg=4, n=2))
    return out


def log(rng):
    path = [(-1.75, 0.08, 0.33), (-0.6, -0.06, 0.38), (0.6, 0.05, 0.35), (1.7, -0.05, 0.3)]
    body = blob([tube(path, [0.36, 0.38, 0.33, 0.3], BARK, 'r', seg=18, n=14, section=ridged(6, 0.09))] + [pole((x, 0, 0.45), (x + 0.12, y, z), 0.13, 0.08, BARK, seg=8) for x, y, z in ((-0.9, -0.42, 0.62), (0.45, 0.4, 0.75), (1.0, -0.32, 0.8))], BARK, 'r', voxel=0.045, smooth=2, tris=620)
    out = [body, tube([(-1.77, 0.08, 0.33), (-1.72, 0.08, 0.33)], [0.24, 0.3], HEART, 'r', seg=12, n=1)]
    for x, y, z in ((0.57, 0.4, 0.75), (1.12, -0.32, 0.78)):
        out += bough(rng, (x, y, z), (0.6, y, 0.3), 0.25, 0.05, BARK, 1)
    return out


def crag(rng, spec):
    return [rock(rng, (x, y, h * 0.36), (w, w * rng.uniform(0.8, 1), h * 0.68), STONE, tris=320, planes=18, turn=rng.uniform(0, 6)) for x, y, w, h in spec]


def boulder(rng, k):
    out = [rock(rng, (0, 0, 0.34 * k), (0.85 * k, 0.76 * k, 0.86 * k), STONE, tris=380, planes=17)]
    for i in range(4):
        a, s = i * 1.7 + rng.uniform(-0.4, 0.4), rng.uniform(0.16, 0.34) * k
        out.append(rock(rng, (math.cos(a) * 0.82 * k, math.sin(a) * 0.82 * k, s * 0.4), (s, s * 0.9, s * 0.8), STONE, tris=70, planes=9))
    return out


def mound(rng, y=-0.42):
    def fn(u, v):
        a, k = u * TAU, v
        x, z = math.cos(a) * 0.5 * k, 0.24 * (1 - k * k) - 0.03
        p = V((x, y + math.sin(a) * 0.8 * k, z))
        p.z += 0.05 * fbm(p, 3) * (1 - k)
        return p
    g = grid(14, 5, fn, SOIL, 'r', closed=True)
    g.faces = [tuple(reversed(f)) for f in g.faces]
    return [g] + [rock(rng, (rng.uniform(-0.5, 0.5), y - rng.uniform(0.1, 0.8), 0.05), (0.09, 0.08, 0.07), STONE, tris=40, planes=7) for _ in range(3)]


def plate(rng, pts, y, thick, mat, turn=None, c=(0, 0, 0)):
    """Tấm phẳng theo đường viền [(x, z)] trong mặt đứng."""
    n = len(pts)
    m = turn or Matrix.Identity(3)
    verts = [V(c) + m @ V((x, y + s * thick / 2, z)) for s in (-1, 1) for x, z in pts]
    faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [((i + 1) % n, i, n + i, n + (i + 1) % n) for i in range(n)]
    return Part(verts, faces, mat, 'r')


def grave(rng, kind):
    lean = rot3(rng.uniform(-0.12, 0.05), rng.uniform(-0.13, 0.13), rng.uniform(-0.1, 0.1))
    out = mound(rng) + [block(rng, (0, 0.25, 0.08), (0.98, 0.44, 0.24), STONE)]
    B = (0, 0.25, 0.12)
    if kind == 0:  # bia vòm, chữ khắc
        arc = [(math.cos(a) * 0.36, 0.78 + math.sin(a) * 0.36) for a in [math.pi * i / 10 for i in range(11)]]
        inner = [(x * 0.78, 0.12 + (z - 0.0) * 0.86) for x, z in arc]
        out += [plate(rng, [(0.36, 0)] + arc + [(-0.36, 0)], 0, 0.18, SLAB, lean, B), plate(rng, [(0.27, 0.2)] + inner + [(-0.27, 0.2)], -0.1, 0.03, STONE, lean, B)]
        out += [block(rng, V(B) + lean @ V((0, -0.12, z)), (w, 0.02, 0.045), VOID, lean, chip=0, b=0.05) for z, w in ((0.78, 0.3), (0.64, 0.38), (0.5, 0.24))]
    elif kind == 1:  # thập tự vòng kiểu cổ
        bar = lambda c, s: block(rng, V(B) + lean @ V(c), s, SLAB, lean, chip=0.1)
        ring = [V(B) + lean @ V((math.cos(TAU * i / 16) * 0.27, 0, 0.88 + math.sin(TAU * i / 16) * 0.27)) for i in range(17)]
        out += [bar((0, 0, 0.6), (0.2, 0.17, 1.24)), bar((0, 0, 0.88), (0.8, 0.16, 0.19)), tube(ring, [0.055, 0.055], SLAB, 'r', seg=5, n=20), bar((0, 0, 0.14), (0.36, 0.26, 0.3))]
    elif kind == 2:  # bia gãy đôi, nửa trên gục trước mộ
        out += [plate(rng, [(0.38, 0), (0.38, 0.42), (0.16, 0.56), (0.02, 0.44), (-0.2, 0.62), (-0.38, 0.5), (-0.38, 0)], 0, 0.19, SLAB, lean, B)]
        out += [plate(rng, [(0.38, 0), (0.38, 0.3), (0.2, 0.52), (-0.2, 0.52), (-0.38, 0.3), (-0.36, 0.04), (-0.1, 0.12), (0.1, -0.05)], 0, 0.17, SLAB, rot3(1.18, 0.1, 0.35), (0.12, -0.02, 0.26))]
        out += skull((-0.3, -0.75, 0.16), 0.13, yaw=30, pitch=-20)
    else:  # trụ vuông vát nhọn
        out += [block(rng, V(B) + lean @ V((0, 0, 0.2)), (0.62, 0.5, 0.26), STONE, lean)]
        top = lathe([(0.3, 0.3), (0.21, 1.02), (0.27, 1.05), (0.27, 1.11), (0.001, 1.26)], SLAB, seg=4, c=B, turn=lean @ Rz(math.pi / 4))
        out += [top]
    return out


def fence(rng, gone):
    out = []
    for x in (-1.72, 1.72):
        out += [block(rng, (x, 0, 0.4), (0.42, 0.42, 0.9), STONE, chip=0.18), block(rng, (x, 0, 0.9), (0.54, 0.54, 0.12), SLAB)]
    sag = lambda x: -0.12 * math.exp(-((x - gone) * 1.4) ** 2)
    for z in (0.26, 0.74):
        for a, b in ((-1.52, gone - 0.3), (gone + 0.42, 1.52)):
            out.append(pole((a, 0, z), (b, 0.05, z + sag(b) * 1.5), 0.026, 0.026, IRON, seg=4, n=2))
    for i in range(12):
        x = -1.38 + i * 0.25
        if abs(x - gone) < 0.28:
            continue
        l = 0.55 * math.exp(-((x - gone) * 1.6) ** 2) * (1 if x > gone else -1)
        top = V((x + l * 0.5 + rng.uniform(-0.03, 0.03), rng.uniform(-0.05, 0.05) - abs(l) * 0.5, 0.92 + sag(x)))
        out.append(pole((x, 0, 0), top, 0.021, 0.019, IRON, seg=4, n=2))
        out.append(lathe([(0.02, 0), (0.05, 0.05), (0.001, 0.17)], IRON, seg=4, c=top - V((0, 0, 0.02))))
    out.append(pole((gone - 0.1, -0.55, 0.04), (gone + 0.75, -0.4, 0.05), 0.021, 0.021, IRON, seg=4, n=2))
    return out


def scarecrow(rng, kind):
    out = [pole((0, 0, -0.1), (0.05, 0, 2.3), 0.07, 0.055, WOOD, n=4, bow=0.05, rng=rng), pole((-0.72, 0.02, 1.72), (0.74, -0.02, 1.86), 0.045, 0.038, WOOD, n=4, bow=0.05, rng=rng)]
    cloth = SACK if kind else DARK
    coat = [(0.36, 0.62), (0.33, 0.95), (0.23, 1.25), (0.27, 1.55), (0.25, 1.8), (0.1, 1.92)]
    body = lathe(coat, cloth, seg=18, fold=0.13, folds=5, squash=0.7, c=(0.03, 0, 0))
    for v in body.verts:  # gấu áo rách
        if v.z < 0.7:
            v.z += 0.22 * math.sin(math.atan2(v.y, v.x) * 7 + kind * 2)
    out.append(body)
    for s in (-1, 1):
        out.append(tube([(s * 0.1, 0, 1.82), (s * 0.4, 0, 1.78 + s * 0.04), (s * 0.68, -0.02, 1.76 + s * 0.05)], [0.14, 0.12, 0.13], cloth, 'r', seg=8, n=4, flat=0.8))
        for _ in range(5):  # rơm thò ống tay
            out.append(pole((s * 0.64, 0, 1.76 + s * 0.05), (s * rng.uniform(0.78, 0.92), rng.uniform(-0.12, 0.12), 1.7 + rng.uniform(-0.16, 0.1)), 0.016, 0.004, HEART, seg=3, n=1))
        out += moss_strips(rng, [(s * 0.5, 0, 1.68)], cloth, 2, (0.3, 0.55))
    if kind:  # đầu bao tải buộc cổ, mũ rộng vành
        out += [ellipsoid((0.05, -0.03, 2.1), (0.17, 0.17, 0.21), SACK, 'r', seg=12, rings=8), tube([V((0.05 + math.cos(a) * 0.11, math.sin(a) * 0.11, 1.93)) for a in [TAU * i / 10 for i in range(11)]], [0.03, 0.03], WOOD, 'r', seg=4, n=10)]
        for s in (-1, 1):
            out.append(ellipsoid((0.05 + s * 0.07, -0.18, 2.12), (0.036, 0.02, 0.045), VOID, 'r', seg=6, rings=4))
        out.append(block(rng, (0.05, -0.19, 2.0), (0.16, 0.02, 0.03), VOID, chip=0))
        out.append(lathe([(0.4, 2.2), (0.36, 2.23), (0.19, 2.25), (0.15, 2.45), (0.001, 2.62)], DARK, seg=14, fold=0.05, folds=3, c=(0.05, 0, 0), turn=rot3(0.05, 0, 0)))
    else:  # sọ hươu
        out += skull((0.05, -0.05, 2.18), 0.2, pitch=-8)
        for s in (-1, 1):
            out += [tube([(0.05 + s * 0.1, 0, 2.28), (0.05 + s * 0.3, 0.04, 2.42), (0.05 + s * 0.36, 0, 2.7)], [0.032, 0.026, 0.006], BONE, 'r', seg=5, n=5), pole((0.05 + s * 0.28, 0.03, 2.41), (0.05 + s * 0.46, -0.05, 2.55), 0.02, 0.004, BONE, seg=4, n=2)]
    out += [rock(rng, (math.cos(a) * 0.24, math.sin(a) * 0.24, 0.05), (0.15, 0.13, 0.12), STONE, tris=44, planes=8) for a in (0.3, 1.8, 3.2, 4.8)]
    return out


def tomb(rng):
    out = [block(rng, (0, 0, 0.1), (3.86, 3.86, 0.24), STONE, chip=0.2, b=0.2), block(rng, (0, 0, 0.27), (3.4, 3.4, 0.16), SLAB, chip=0.2)]
    for row in range(4):  # tường đá xây
        z = 0.52 + row * 0.33
        for s in (-1, 1):
            for i in range(4):
                w = 0.68
                out.append(block(rng, (s * 1.28, (i - 1.5) * w + 0.12 + (row % 2) * 0.05, z), (0.36, w * 0.99, 0.32), SLAB, chip=0.07))
                if s < 0 or abs(i - 1.5) > 1:
                    out.append(block(rng, ((i - 1.5) * w, 1.36 if s < 0 else -0.98, z), (w * 0.99, 0.36, 0.32), SLAB, chip=0.07))
    out += [block(rng, (0, -0.86, 0.95), (1.3, 0.1, 1.3), VOID, chip=0)]
    for x in (-1.2, -0.7, 0.7, 1.2):
        out += [lathe([(0.2, 0.35), (0.2, 0.45), (0.13, 0.5), (0.125, 1.55), (0.19, 1.64), (0.19, 1.72)], SLAB, seg=10, c=(x, -1.42, 0))]
    out += [block(rng, (0, -0.02, 1.82), (3.24, 3.3, 0.2), STONE, chip=0.1)]
    # Mái dốc hai phía lợp đá phiến, một góc sập lộ xà; đỉnh nóc xếp đá, bốn góc có chóp.
    roof = [(-1.5, 1.9), (1.5, 1.9), (0, 2.3)]
    out += [plate(rng, roof, 0.0, 2.9, VOID), plate(rng, [(x * 1.06, z + 0.05) for x, z in roof], -1.5, 0.16, SLAB)]
    tilt = math.atan2(0.42, 1.5)
    for s in (-1, 1):
        for row in range(5):
            u, y = 0.17 + row * 0.33, -1.42
            while y < 1.4:
                w = min(rng.uniform(0.34, 0.6), 1.5 - y)
                gone = s > 0 and (u - 1.5) ** 2 + (y + 0.75) ** 2 < 0.62  # góc sập gần máy quay
                if not gone and rng.random() > 0.04:
                    slip = rng.uniform(-0.02, 0.05)
                    out.append(block(rng, (s * (1.6 - u + slip), y + w / 2, 1.93 + u * 0.28 + 0.045), (0.42, w * 0.97, 0.075), SLATE, rot3(rng.uniform(-0.02, 0.02), s * (tilt - 0.09), rng.uniform(-0.05, 0.05)), chip=0.12))
                y += w
    for i in range(5):
        out.append(block(rng, (rng.uniform(-0.02, 0.02), -1.22 + i * 0.6, 2.36), (0.3, 0.57, 0.15), SLAB, rot3(0, 0, rng.uniform(-0.05, 0.05)), chip=0.16))
    out += [pole((0.35, y, 2.2), (1.55, y + 0.05, 1.93), 0.06, 0.05, WOOD, seg=6, n=2) for y in (-1.05, -0.7, -0.35)]
    for x in (-1.52, 1.52):
        for y in (-1.52, 1.52):
            out += [block(rng, (x, y, 2.0), (0.32, 0.32, 0.2), SLAB, chip=0.12), lathe([(0.13, 2.08), (0.15, 2.16), (0.05, 2.3), (0.001, 2.4)], SLAB, seg=8, c=(x, y, 0))]
    out += [block(rng, (x, y, 1.98), (0.36, w, 0.07), SLATE, rot3(0.1, 0.14, a), chip=0.15) for x, y, w, a in ((1.1, -1.55, 0.3, 0.7), (1.62, -0.85, 0.26, 0.2))]
    out += skull((0, -1.74, 2.04), 0.13)
    door = Rz(0.75)  # cánh cửa hé
    out += [block(rng, V((0.45, -1.1, 0.98)) + door @ V((-0.36, 0, 0)), (0.78, 0.09, 1.25), WOOD, door), block(rng, V((0.45, -1.1, 1.25)) + door @ V((-0.36, -0.06, 0)), (0.74, 0.03, 0.08), IRON, door), block(rng, V((0.45, -1.1, 0.68)) + door @ V((-0.36, -0.06, 0)), (0.74, 0.03, 0.08), IRON, door)]
    return out


def ruin(rng):
    out = []
    for row in range(5):
        for i in range(6):
            if row > 1 and i > 6.4 - row * 1.15 + rng.uniform(-0.4, 0.4):
                continue
            out.append(block(rng, (-1.5 + i * 0.6 + (row % 2) * 0.14, rng.uniform(-0.03, 0.03), 0.17 + row * 0.35), (0.585, 0.56, 0.34), STONE, rot3(0, 0, rng.uniform(-0.04, 0.04)), chip=0.16))
    for _ in range(5):
        out.append(block(rng, (rng.uniform(0.3, 1.7), -rng.uniform(0.45, 0.85), 0.11), (0.42, 0.3, 0.24), STONE, rot3(rng.uniform(-0.4, 0.4), rng.uniform(-0.3, 0.3), rng.uniform(0, 3)), chip=0.2))
    return out


def tent(rng):
    R, H, S = 1.74, 2.3, 7

    def fn(u, v):
        a = -math.pi / 4 + 0.62 * (0.3 + 0.7 * v) + u * (TAU - 1.24 * (0.3 + 0.7 * v))  # cửa quay về camera
        fold = 1 - 0.12 * abs(math.sin(a * S / 2)) * v
        r = 0.08 + (R - 0.08) * v ** 0.78 * fold
        return V((math.cos(a) * r, math.sin(a) * r, H * (1 - v ** 1.15) - 0.05 * math.sin(a * 11) * v + 0.02))
    skin = grid(42, 8, fn, RED, 'r')
    strip = [Part(skin.verts, [f for i, f in enumerate(skin.faces) if (i % 42 // 3) % 4 != 1], RED, 'r'), Part(skin.verts, [f for i, f in enumerate(skin.faces) if (i % 42 // 3) % 4 == 1], DARK, 'r')]
    inner = Part([v * 0.985 for v in skin.verts], [tuple(reversed(f)) for f in skin.faces], DARK, 'r')
    out = strip + [inner, pole((0, 0, 0), (0.03, 0, 2.42), 0.05, 0.04, WOOD)]
    for i in range(S):
        a = -math.pi / 4 + (i + 0.5) * TAU / S
        d = V((math.cos(a), math.sin(a), 0))
        out += [pole(d * 1.9 + V((0, 0, -0.05)), d * 1.98 + V((0, 0, 0.3)), 0.045, 0.035, WOOD, seg=5, n=1), pole(d * 1.95 + V((0, 0, 0.24)), d * 1.35 + V((0, 0, 0.75)), 0.012, 0.012, SACK, seg=3, n=1)]
    out += skull((0.95, -1.35, 0.12), 0.14, yaw=20) + skull((1.45, -0.95, 0.12), 0.13, yaw=60)
    out += [ellipsoid((0.15, 0.1, 0.1), (0.7, 0.5, 0.14), SACK, 'r', seg=10, rings=6)]
    return out


def coffin(rng):
    out = [block(rng, (0, 0, 0.1), (1.9, 1.26, 0.2), STONE, chip=0.2), block(rng, (0, 0, 0.5), (1.64, 0.92, 0.66), SLAB, chip=0.08)]
    for x in (-0.72, -0.24, 0.24, 0.72):
        out += [block(rng, (x, s * 0.47, 0.5), (0.13, 0.08, 0.58), STONE, chip=0.05) for s in (-1, 1)]
    lid = rot3(0.05, 0.03, 0.17)
    out += [block(rng, (0.05, -0.2, 0.9), (1.8, 1.02, 0.16), STONE, lid, chip=0.2), block(rng, (0.05, 0.12, 0.84), (1.45, 0.6, 0.03), VOID, chip=0)]
    out += [block(rng, V((0.1, -0.2, 1.0)) + lid @ V((0, 0, 0)), (1.1, 0.09, 0.06), SLAB, lid), block(rng, V((0.1, -0.2, 1.0)) + lid @ V((-0.3, 0, 0)), (0.1, 0.42, 0.06), SLAB, lid)]
    return out


R = random.Random
finish({
    'wild_tree0': tree(11, 3.5, 0.36, 8), 'wild_tree1': tree(29, 3.1, 0.42, 8), 'wild_tree2': tree(47, 3.8, 0.31, 7, 0.88),
    'wild_stump0': stump(R(3)), 'wild_log0': log(R(5)),
    'wild_rock0': boulder(R(1), 1.0), 'wild_rock1': boulder(R(8), 0.9), 'wild_rock2': boulder(R(21), 1.05),
    'wild_crag0': crag(R(4), [(-0.5, 0.55, 1.15, 1.9), (0.75, 0.6, 0.85, 1.3), (-0.7, -0.75, 0.85, 0.95), (0.7, -0.7, 0.75, 0.6)]),
    'wild_crag1': crag(R(14), [(0.45, 0.55, 1.2, 1.7), (-0.75, 0.5, 0.95, 2.0), (0.6, -0.8, 0.85, 0.75), (-0.8, -0.8, 0.7, 0.55)]),
    **{f'wild_grave{k}': grave(R(60 + k), k) for k in range(4)},
    'wild_fence0': fence(R(2), 0.55), 'wild_fence1': fence(R(6), -0.7),
    'wild_scare0': scarecrow(R(7), 1), 'wild_scare1': scarecrow(R(9), 0),
    'wild_tomb0': tomb(R(10)), 'wild_ruin0': ruin(R(12)), 'wild_tent0': tent(R(13)), 'wild_coffin0': coffin(R(15)),
    **pebbles('wild', STONE),
})
