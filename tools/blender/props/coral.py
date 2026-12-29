"""Rừng Người Chờ: người đứng đợi lâu quá hóa san hô, cây san hô phát sáng, quạt biển, ống biển, trai khổng lồ, hành lý phủ san hô, tượng mẹ bế con."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _bien import *

HUES = {'rose': ((0.36, 0.15, 0.2), (0.2, 0.085, 0.13), (1.0, 0.3, 0.52)), 'violet': ((0.23, 0.16, 0.36), (0.125, 0.09, 0.22), (0.55, 0.32, 1.0)), 'teal': ((0.12, 0.29, 0.29), (0.065, 0.17, 0.18), (0.12, 0.95, 0.8))}
CORAL, TIP = {}, {}
for name, (a, b, g) in HUES.items():
    CORAL[name] = surf('coral_' + name, a, b, 0.75, scale=16, strength=1.1, edge=tuple(min(1, x * 1.9) for x in a), bevel=0.012, dirt=0.6, glow=(tuple(x * 0.16 for x in g), 0.56, 5))
    TIP[name] = surf('tip_' + name, tuple(min(1, x * 2.1) for x in a), a, 0.55, scale=14, strength=0.5, dirt=0, bevel=0.01, glow=(tuple(x * 0.8 for x in g), 0.22, 6))
SKIN = surf('skin', (0.34, 0.28, 0.29), (0.21, 0.17, 0.195), 0.8, scale=15, strength=1.2, edge=(0.56, 0.48, 0.48), bevel=0.015, dirt=0.7, top=((0.3, 0.19, 0.24), (0.21, 0.14, 0.2), 0.75), glow=((0.035, 0.1, 0.1), 0.62, 6))
REEF = surf('reef', (0.17, 0.15, 0.18), (0.09, 0.08, 0.11), 0.85, scale=8, strength=1.2, edge=(0.32, 0.28, 0.32), cracks=1.8, top=((0.2, 0.12, 0.17), (0.12, 0.1, 0.16), 0.7))
CASE = surf('case', (0.17, 0.115, 0.08), (0.09, 0.062, 0.048), 0.7, scale=9, strength=0.8, edge=(0.34, 0.26, 0.19), bevel=0.012, top=((0.2, 0.12, 0.16), (0.13, 0.09, 0.13), 0.85))
SHELL = surf('shell', (0.38, 0.33, 0.33), (0.24, 0.2, 0.23), 0.5, scale=6, strength=0.8, edge=(0.6, 0.54, 0.54), dirt=0.7)
FLESH = surf('flesh', (0.2, 0.34, 0.4), (0.26, 0.16, 0.36), 0.35, scale=5, strength=0.5, dirt=0.2, glow=((0.05, 0.3, 0.28), 0.5, 5))
PEARL = surf('pearl', (0.4, 0.75, 0.7), (0.3, 0.6, 0.6), 0.2, strength=0.05, dirt=0, glow=((0.35, 1.0, 0.86), 0.05, 2))
ROPE = surf('strap', (0.2, 0.16, 0.12), (0.12, 0.1, 0.08), 0.9, bump='weave', scale=30, strength=0.6)


def sprig(rng, p, d, length, r, hue, depth=2, spread=0.5, seg=4):
    """San hô sừng hươu: nhánh mập chĩa lên, chẻ đôi nhiều lần, chồi cụt bên thân, chỉ chót nhánh phát sáng."""
    p, d = V(p), V(d).normalized()
    q = p + (d + V((rng.uniform(-0.15, 0.15), rng.uniform(-0.15, 0.15), 0))).normalized() * length
    if not depth:
        e = p.lerp(q, 0.72)
        return [pole(p, e, r, r * 0.82, CORAL[hue], seg=seg, n=1), pole(e, q, r * 0.84, r * 0.5, TIP[hue], seg=seg, n=1), ellipsoid(q, (r * 0.5, r * 0.5, r * 0.5), TIP[hue], 'r', seg=seg, rings=3)]
    out, a = [pole(p, q, r, r * 0.76, CORAL[hue], seg=seg + (depth > 1), n=1)], rng.uniform(0, TAU)
    side = lambda t, k: (d + V((math.cos(t) * k, math.sin(t) * k, 0.22))).normalized()
    for i in range(2):
        out += sprig(rng, p.lerp(q, 0.97), side(a + math.pi * i, spread * rng.uniform(0.75, 1.3)), length * rng.uniform(0.72, 0.95), r * 0.74, hue, depth - 1, spread, seg)
    if depth > 1 or rng.random() < 0.4:
        out += sprig(rng, p.lerp(q, rng.uniform(0.35, 0.7)), side(a + 1.6, 0.9), length * 0.42, r * 0.62, hue, 0, spread, seg)
    return out


def body(rng, h, hue, *, bow=0.12, girth=1.0, arms='down', skirt=True, growth=5, hat=False, veil=False):
    """Một người đứng quay mặt về -Y, đã hóa san hô: còn thấy vai, đầu cúi, nếp áo."""
    P = lambda x, y, z: V((x * h * girth, y * h, z * h))
    parts = [tube([P(0, 0, -0.03), P(0, 0.01, 0.22), P(0, 0, 0.5), P(0, -bow * 0.12, 0.74), P(0, -bow * 0.25, 0.83)], [h * k * girth for k in ((0.17, 0.145, 0.105, 0.125, 0.055) if skirt else (0.115, 0.11, 0.105, 0.13, 0.055))], SKIN, 'r', seg=22, n=14, flat=0.74, section=ridged(8, 0.09 if skirt else 0.04, rng.uniform(0, 6)))]
    parts += [tube([P(0, -bow * 0.25, 0.8), P(0, -bow * 0.42, 0.88)], [h * 0.036, h * 0.034], SKIN, 'r', seg=8, n=3), ellipsoid(P(0, -bow * 0.55 - 0.012, 0.94), (h * 0.066, h * 0.076, h * 0.088), SKIN, 'r', rot=rot3(bow * 1.6, 0, 0)), ellipsoid(P(0, -0.01, 0.77), (h * 0.165 * girth, h * 0.078, h * 0.045), SKIN, 'r')]
    for s in (-1, 1):
        a, b, c = {'down': (P(s * 0.17, 0, 0.6), P(s * 0.18, -0.02, 0.45), None), 'hold': (P(s * 0.17, -0.03, 0.6), P(s * 0.05, -0.15, 0.58), None), 'case': (P(s * 0.18, 0, 0.6), P(s * 0.2, -0.02, 0.43), None), 'lift': (P(s * 0.2, -0.04, 0.68), P(s * 0.17, -0.12, 0.84), None)}[arms]
        parts.append(tube([P(s * 0.13, 0, 0.77), a, b], [h * 0.045, h * 0.04, h * 0.028], SKIN, 'r', seg=8, n=6))
    if hat:
        parts += [lathe([(h * 0.13, 0), (h * 0.125, h * 0.012), (h * 0.075, h * 0.02), (h * 0.07, h * 0.075), (0.001, h * 0.085)], SKIN, seg=14, c=P(0, -bow * 0.55, 0.985), turn=rot3(bow, 0, 0))]
    if veil:  # khăn trùm rủ sau gáy
        parts.append(tube([P(0, -bow * 0.5, 1.02), P(0, 0.05 - bow * 0.3, 0.95), P(0, 0.085, 0.76), P(0, 0.1, 0.55)], [h * 0.045, h * 0.07, h * 0.1, h * 0.06], SKIN, 'r', seg=12, n=7, flat=0.4))
    out = [blob(parts, SKIN, 'r', voxel=0.022, smooth=1, tris=900)]
    for i in range(growth):  # san hô mọc từ vai, lưng, đỉnh đầu
        a = rng.uniform(0.2, 2.9)
        at = [P(0.1, 0.02, 0.8), P(-0.12, 0.02, 0.79), P(0.02, 0.06, 0.74), P(0.06, 0.07, 0.62), P(-0.08, 0.07, 0.5), P(0.13, 0.02, 0.35)][i % 6]
        out += sprig(rng, at, (math.cos(a) * 0.7, 0.45, 0.6 if i < 3 else 0.35), h * rng.uniform(0.09, 0.15), h * 0.02, hue, 1)
    for i in range(4):
        a = rng.uniform(0, TAU)
        out.append(ellipsoid(polar(a, h * 0.15 * girth, h * rng.uniform(0.02, 0.2)), (0.05, 0.05, 0.045), TIP[hue] if i % 3 == 0 else SKIN, 'r', seg=5, rings=3))
    return out


def base(rng, hue, r=0.62):
    out = [mound(rng, r, r * 0.95, 0.16, REEF)]
    for i in range(3):
        a = rng.uniform(0, TAU)
        out += sprig(rng, polar(a, r * 0.8), (math.cos(a) * 0.3, math.sin(a) * 0.3, 1), 0.17, 0.026, hue, 1)
    return out


def bag(rng, c, s, a, mat=CASE):
    t = Rz(a)
    out = [block(rng, V(c) + V((0, 0, s[2] / 2)), s, mat, t, chip=0.05)] + [block(rng, V(c) + t @ V((k * s[0] * 0.28, 0, s[2] / 2)), (0.045, s[1] * 1.05, s[2] * 1.03), ROPE, t, chip=0.0) for k in (-1, 1)]
    return out + [tube([V(c) + t @ V((x, 0, s[2] + z)) for x, z in ((-0.09, 0), (-0.06, 0.06), (0.06, 0.06), (0.09, 0))], [0.018, 0.018], ROPE, 'r', seg=5, n=6)]


def person(kind, hue):
    rng = R(30 + kind)
    if kind == 0:  # người đàn ông đội mũ, tay xách va li
        return body(rng, 1.86, hue, bow=0.08, arms='case', skirt=False, hat=True, growth=4) + bag(rng, (0.42, -0.06, 0.12), (0.42, 0.17, 0.5), 1.4) + base(rng, hue)
    if kind == 1:  # người mẹ ẵm con
        babe = [ellipsoid((0.02, -0.27, 0.98), (0.2, 0.1, 0.095), SKIN, 'r', rot=rot3(0, 0.35, 0)), ellipsoid((0.2, -0.27, 1.09), (0.07, 0.075, 0.075), SKIN, 'r')]
        return body(rng, 1.72, hue, bow=0.16, arms='hold', girth=1.08, veil=True) + [blob(babe, SKIN, 'r', voxel=0.025, smooth=2, tris=220)] + base(rng, hue)
    if kind == 2:  # đứa trẻ
        return body(rng, 1.12, hue, bow=0.02, arms='down', girth=1.12, growth=3) + base(rng, hue, 0.45)
    if kind == 3:  # cụ già chống gậy
        return body(rng, 1.55, hue, bow=0.3, arms='hold', girth=1.12, growth=6) + [pole((0.05, -0.42, 0), (0.05, -0.26, 1.0), 0.03, 0.035, CASE, seg=6, n=2)] + base(rng, hue)
    return put(body(rng, 1.78, hue, bow=0.12, arms='down', growth=4, veil=True), (-0.3, 0.05, 0)) + put(body(R(77), 1.05, hue, bow=-0.05, arms='down', girth=1.1, growth=2), (0.3, -0.05, 0)) + base(rng, hue, 0.75)


def tree(seed, h, hue):
    rng = R(seed)
    out = []
    for i in range(4):
        a = TAU * i / 4 + rng.uniform(-0.4, 0.4)
        out += sprig(rng, polar(a, 0.12, -0.05), (math.cos(a) * 0.45, math.sin(a) * 0.45, 1), h * 0.25, 0.15 - 0.012 * i, hue, 3, 0.46, 5)
    return out + [mound(rng, 0.85, 0.8, 0.26, REEF)] + sprig(rng, (0.6, -0.4, 0), (0.3, -0.2, 1), 0.28, 0.04, hue, 1)


def fan(seed, hue, k=1.0):
    """Quạt biển: lưới gân mọc trong một mặt phẳng."""
    rng, out = R(seed), []

    def grow(p, a, l, r, depth):
        q = p + V((math.sin(a) * l, rng.uniform(-0.03, 0.03), math.cos(a) * l))
        out.append(pole(p, q, r, r * 0.75, CORAL[hue] if depth > 1 else TIP[hue], seg=5 if depth > 2 else 3, n=1))
        if depth:
            for s in (-1, 1):
                grow(q, a + s * rng.uniform(0.2, 0.42), l * rng.uniform(0.78, 0.95), r * 0.68, depth - 1)
    for a in (-0.42, 0.05, 0.5):
        grow(V((a * 0.2, 0, -0.05)), a, 0.36 * k, 0.055 * k, 5)
    return turned(out, rot3(-0.12, 0, 0.0)) + [mound(rng, 0.7, 0.5, 0.2, REEF)]


def brain(seed, hue):
    rng = R(seed)
    off = V((rng.uniform(0, 30), 0, 0))

    def fn(u, v):
        a, b = u * TAU, v * math.pi * 0.56
        d = V((math.sin(b) * math.cos(a), math.sin(b) * math.sin(a), math.cos(b)))
        groove = abs(math.sin(9 * noise.noise(d * 1.5 + off) + 3 * noise.noise(d * 3.1 + off)))
        return V((d.x * 0.82, d.y * 0.76, d.z * 0.8 + 0.1)) * (0.93 + 0.1 * groove)
    out = [reduce(grid(64, 28, fn, CORAL[hue], 'r', closed=True), 900)]
    for i in range(6):
        a = 0.6 + i * 1.05
        out += sprig(rng, polar(a, 0.78), (math.cos(a) * 0.5, math.sin(a) * 0.5, 1), 0.2, 0.035, hue, 1)
    return out + [mound(rng, 1.12, 1.05, 0.16, REEF)]


def tubes(seed, hue):
    rng, out = R(seed), []
    for i in range(8):
        a, k = i * 2.4, math.sqrt(i / 7)
        h, r = (1.7 - 0.95 * k) * rng.uniform(0.85, 1.1), rng.uniform(0.12, 0.17)
        t = rot3(math.sin(a) * -0.24 * k, math.cos(a) * 0.24 * k, 0)
        out += [lathe([(r * 0.7, -0.1), (r * 0.85, h * 0.4), (r, h * 0.85), (r * 1.15, h), (r * 0.85, h + 0.02)], CORAL[hue], seg=11, fold=0.05, folds=5, c=polar(a, 0.48 * k), turn=t), lathe([(r * 0.86, h + 0.02), (r * 0.6, h - 0.12), (0.001, h - 0.18)], TIP[hue], seg=11, c=polar(a, 0.48 * k), turn=t)]
    return out + [mound(rng, 0.95, 0.9, 0.22, REEF)]


def arch(rng):
    """Khối san hô 2x2 có vòm rỗng, cây và quạt mọc trên lưng."""
    parts = [tube([(-1.35, 0.35, -0.2), (-1.15, 0.4, 0.9), (-0.2, 0.55, 1.55), (0.85, 0.45, 1.0), (1.25, 0.2, -0.2)], [0.62, 0.5, 0.42, 0.45, 0.6], REEF, 'r', seg=12, n=14, section=ridged(4, 0.14)), ellipsoid((-0.6, -0.55, 0.1), (0.7, 0.5, 0.42), REEF, 'r'), ellipsoid((0.9, 1.0, 0.2), (0.7, 0.5, 0.6), REEF, 'r')]
    out = [blob(parts, REEF, 'r', voxel=0.05, smooth=2, tris=1100)]
    for p, d, l, hue, n in (((-1.0, 0.35, 1.2), (-0.4, -0.2, 1), 0.36, 'rose', 2), ((-0.1, 0.5, 1.75), (0.1, -0.1, 1), 0.22, 'violet', 2), ((0.95, 0.35, 1.15), (0.5, -0.2, 1), 0.36, 'teal', 2), ((-0.7, -0.75, 0.4), (-0.2, -0.4, 1), 0.3, 'teal', 2), ((0.5, 0.9, 0.7), (0.2, 0.2, 1), 0.36, 'rose', 2)):
        out += sprig(rng, p, d, l, 0.07, hue, n)
    return out + put(tubes(3, 'violet')[:-1], (1.25, -0.75, 0), None, 0.55) + [mound(rng, 2.0, 1.7, 0.18, REEF)]


def clam(rng):
    """Trai khổng lồ há miệng, ngọc sáng thay cho lửa trại."""
    out = []

    def valve(turn, at, lift):
        for inner in (0, 1):
            def fn(u, v):
                a, k = u * TAU, 0.94 if inner else 1.0
                wave = math.cos(a * 11)
                return V(at) + turn @ (V((math.cos(a) * v * (0.84 + 0.07 * wave * v) * k, math.sin(a) * v * (0.66 + 0.06 * wave * v) * k - 0.6, lift * (0.34 * v * v + 0.05 * wave * v ** 3 + (0.045 if inner else 0)))))
            g = grid(44, 5, fn, FLESH if inner else SHELL, 'r', closed=True)
            if (lift < 0) != bool(inner):
                g.faces = [tuple(reversed(f)) for f in g.faces]
            out.append(g)
    valve(rot3(), (0, 0.5, 0.1), 1)
    valve(rot3(-1.0), (0, 0.5, 0.5), -1)
    return out + [ellipsoid((0, -0.06, 0.4), (0.23, 0.23, 0.23), PEARL, 'r', seg=14, rings=9), mound(rng, 0.95, 0.9, 0.18, REEF)] + sprig(rng, (0.8, 0.4, 0), (0.3, 0, 1), 0.2, 0.04, 'teal', 2) + sprig(rng, (-0.8, 0.4, 0), (-0.3, 0, 1), 0.18, 0.035, 'rose', 1)


def luggage(rng):
    """Hành lý để lại: rương, va li, đèn tắt, một chiếc giày."""
    out = bag(rng, (-0.28, 0.25, 0), (0.95, 0.55, 0.52), 0.12) + bag(rng, (-0.22, 0.24, 0.53), (0.6, 0.36, 0.24), 0.5) + bag(rng, (0.6, 0.05, 0), (0.22, 0.5, 0.46), 0.25) + bag(rng, (0.05, -0.5, 0), (0.5, 0.34, 0.18), -0.4)
    out += [ellipsoid((-0.62, -0.55, 0.06), (0.07, 0.15, 0.06), CASE, 'r', seg=9, rings=6), lathe([(0.05, 0), (0.06, 0.1)], CASE, seg=8, c=(-0.62, -0.47, 0.06))]
    for p in ((-0.6, 0.3, 0.5), (0.65, 0.2, 0.45), (-0.05, 0.3, 0.76), (0.2, -0.55, 0.16)):
        out += sprig(rng, p, (rng.uniform(-0.4, 0.4), -0.1, 1), 0.17, 0.03, rng.choice(('teal', 'violet', 'rose')), 1)
    return out + [mound(rng, 1.0, 0.92, 0.12, REEF)]


def mother(rng):
    """Vật mốc, dựng cỡ 1/2,6: người mẹ khổng lồ một tay bế con, một tay giơ đèn, gạc san hô trên đầu."""
    h = 2.55
    P = lambda x, y, z: V((x * h, y * h, z * h))
    parts = [tube([P(0, 0.02, -0.05), P(0.01, 0.02, 0.2), P(0, 0, 0.46), P(0, -0.02, 0.7), P(0, -0.04, 0.8)], [h * k for k in (0.3, 0.22, 0.13, 0.13, 0.055)], SKIN, 'r', seg=40, n=22, flat=0.8, section=ridged(11, 0.1, 1.0))]
    parts += [ellipsoid(P(0, -0.02, 0.735), (h * 0.155, h * 0.08, h * 0.055), SKIN, 'r'), tube([P(0, -0.03, 0.77), P(-0.012, -0.06, 0.84)], [h * 0.045, h * 0.045], SKIN, 'r', seg=9, n=3), ellipsoid(P(-0.02, -0.085, 0.895), (h * 0.062, h * 0.074, h * 0.083), SKIN, 'r', rot=rot3(0.35, 0.12, 0))]
    parts += [tube([P(-0.13, -0.01, 0.74), P(-0.19, -0.07, 0.6), P(-0.03, -0.17, 0.56)], [h * 0.05, h * 0.045, h * 0.035], SKIN, 'r', seg=9, n=8), ellipsoid(P(-0.06, -0.16, 0.63), (h * 0.095, h * 0.06, h * 0.07), SKIN, 'r'), ellipsoid(P(-0.11, -0.17, 0.715), (h * 0.045, h * 0.048, h * 0.05), SKIN, 'r')]
    parts += [tube([P(0.13, -0.01, 0.74), P(0.24, -0.05, 0.78), P(0.27, -0.09, 0.95)], [h * 0.05, h * 0.04, h * 0.03], SKIN, 'r', seg=9, n=8)]
    veil = tube([P(0, 0.02, 0.97), P(0, 0.09, 0.82), P(0, 0.13, 0.5), P(0, 0.2, 0.05)], [h * 0.05, h * 0.1, h * 0.14, h * 0.2], SKIN, 'r', seg=22, n=12, flat=0.35, section=ridged(9, 0.08))
    out = [blob(parts + [veil], SKIN, 'r', voxel=0.034, smooth=2, tris=3600)]
    out += [lathe([(0.1, -0.12), (0.15, 0), (0.1, 0.13), (0.03, 0.2)], PEARL, seg=12, c=P(0.27, -0.09, 1.02))]
    for i, (x, dx) in enumerate(((-0.03, -0.5), (0.02, 0.1), (0.05, 0.55), (-0.05, -0.15))):
        out += sprig(rng, P(x, -0.04, 0.965), (dx, 0.25 - 0.1 * i, 1), 0.26, 0.05, ('rose', 'violet', 'teal', 'rose')[i], 3)
    for x, y, z, hue in ((-0.14, 0.02, 0.76, 'teal'), (0.12, 0.03, 0.76, 'violet'), (0.13, 0.1, 0.45, 'rose'), (-0.14, 0.1, 0.35, 'violet'), (0.22, -0.06, 0.12, 'teal'), (-0.22, -0.08, 0.1, 'rose'), (0.05, -0.25, 0.02, 'violet')):
        out += sprig(rng, P(x, y, z), (x * 4, -0.2, 0.7), 0.24, 0.036, hue, 2)
    return out + [mound(rng, 1.55, 1.4, 0.3, REEF)] + [rock(rng, polar(a, 1.25, 0.05), (0.4, 0.34, 0.24), REEF, tris=80, planes=9) for a in (0.3, 1.5, 2.8, 4.0, 5.3)]


finish({
    **{f'coral_person{k}': person(k, hue) for k, hue in enumerate(('teal', 'rose', 'violet', 'teal', 'rose'))},
    'coral_tree0': tree(3, 3.9, 'rose'), 'coral_tree1': tree(8, 3.4, 'violet'), 'coral_tree2': tree(14, 4.1, 'teal'),
    'coral_fan0': fan(5, 'violet'), 'coral_fan1': fan(6, 'rose', 0.85), 'coral_brain0': brain(4, 'teal'), 'coral_tube0': tubes(9, 'rose'), 'coral_arch0': arch(R(10)),
    'coral_clam0': clam(R(11)), 'coral_bag0': luggage(R(12)), 'coral_mother0': mother(R(13)),
    **pebbles('coral', REEF),
})
