"""Canh Mộ: người gác nghĩa địa. Mũ nỉ rộng vành phủ rêu, áo khoác dạ hai tầng vai, bia mộ nứt làm giáp vai, đèn hồn bên hông, xẻng-hái."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _a import *

GREEN = (0.045, 0.09, 0.016)
LODEN = material('loden', (0.085, 0.115, 0.04), (0.045, 0.066, 0.028), 0.93, bump='weave', scale=40, strength=0.45, edge=(0.24, 0.24, 0.12), edge_amt=0.7)
muddy(patches(creased(LODEN, 13, (0.012, 0.02, 0.008), 0.98), 6, 0.55, 0.64, (0.05, 0.1, 0.015)), 0.46, (0.085, 0.06, 0.036), 0.3)  # rêu loang, bùn mộ bám nửa váy
PATCH = material('patch', (0.17, 0.125, 0.075), (0.1, 0.075, 0.045), 0.95, bump='weave', scale=60, strength=0.5, edge=(0.34, 0.27, 0.17), edge_amt=0.7)
EARTH = material('earth', (0.075, 0.05, 0.03), (0.042, 0.03, 0.02), 0.94, bump='weave', scale=48, strength=0.4, edge=(0.22, 0.16, 0.09), edge_amt=0.6)
MOSS = material('moss', GREEN, (0.022, 0.046, 0.01), 0.98, scale=70, strength=0.6, edge=(0.085, 0.15, 0.035), edge_amt=0.7)
TOMB = patches(material('tomb', (0.17, 0.18, 0.165), (0.09, 0.105, 0.09), 0.88, bump='crack', scale=12, strength=0.8, edge=(0.36, 0.38, 0.33), edge_amt=0.8), 9, 0.54, 0.62, GREEN)
FELT = patches(material('felt', (0.06, 0.042, 0.028), (0.035, 0.026, 0.019), 0.95, bump='weave', scale=48, strength=0.4, edge=(0.17, 0.13, 0.08), edge_amt=0.6), 7, 0.53, 0.6, GREEN)
ROPEY = material('ropey', (0.4, 0.33, 0.21), (0.28, 0.22, 0.13), 0.95, strength=0.2)
RUST = material('rust', (0.17, 0.13, 0.1), (0.13, 0.065, 0.03), 0.6, 0.75, bump='hammer', scale=40, strength=0.4, edge=(0.5, 0.42, 0.34), edge_amt=0.8)
SPADE = material('spade', (0.36, 0.37, 0.36), (0.2, 0.19, 0.17), 0.36, 0.95, bump='crack', scale=18, strength=0.25, edge=(0.8, 0.82, 0.78), edge_amt=0.8)
scuffed(RUST, (0.4, 0.35, 0.28), (0.12, 0.05, 0.022), 0.9)
scuffed(SPADE, (0.6, 0.6, 0.57), (0.13, 0.085, 0.05), 0.8)
ASHWOOD = material('ashwood', (0.36, 0.26, 0.16), (0.22, 0.15, 0.09), 0.8, bump='crack', scale=20, strength=0.5)
SOUL = material('soul', (0.6, 0.9, 0.4), (0.5, 0.8, 0.3), 0.4, strength=0.0, glow=1.0)
WAX = material('wax', (0.62, 0.58, 0.42), (0.5, 0.45, 0.3), 0.5, strength=0.1)


def hat():
    # (bán kính, cao, dạt ra sau): từ chóp xẹp xuống tới mép vành
    prof = [(0.004, 1.985, -0.2), (0.05, 2.01, -0.165), (0.095, 2.01, -0.09), (0.12, 1.955, -0.03), (0.13, 1.88, 0.0), (0.137, 1.835, 0.005), (0.19, 1.832, 0.0), (0.265, 1.825, 0.0), (0.335, 1.8, 0.0)]

    def fn(u, v):
        i = round(v * (len(prof) - 1))
        r, z, back = prof[i]
        a = u * 2 * math.pi
        s, c = math.sin(a), math.cos(a)
        brim = max(0, (i - 5) / 3)
        if brim:  # trước mặt vành ngắn và hất lên cho lộ mặt; hai bên và sau gáy rủ xuống
            f = max(0, c) ** 2
            r = 0.137 + (r - 0.137) * (1 - 0.72 * f) + (0.02 * math.sin(a * 5 + 1) + 0.014 * math.sin(a * 11)) * brim ** 2
            z += brim * (0.085 * f - 0.05 * max(0, -c) ** 2 + 0.022 * math.sin(a * 3 + 0.6))
        else:
            r *= 1 + 0.05 * math.sin(a * 3 + i)
        return C((s * r, c * r * 1.08 + back + 0.025, z + (0.012 * math.sin(a * 2 + i * 2) if i in (2, 3) else 0)))
    out = [grid(28, len(prof) - 1, fn, FELT, 'head', closed=True)]
    band = [C((math.sin(a) * 0.142, math.cos(a) * 0.153 + 0.026, 1.862)) for a in [i / 14 * 2 * math.pi for i in range(15)]]
    out.append(tube(band, [0.017, 0.017], RUST, 'head', seg=6, n=20, flat=0.5))
    out.append(lump((0.05, -0.1, 2.0), (0.055, 0.055, 0.035), MOSS, 'head'))
    for i, deg in enumerate((68, 84, 104, 128, 160, 182, 206, 232, 262, 280, 296)):  # rêu rủ dưới mép
        p, l = fn(deg / 360, 1), 0.07 + 0.075 * abs(math.sin(i * 2.1))
        out.append(tube([p, p + V((0.006, 0.006, -l * 0.5)), p + V((-0.004, 0, -l))], [0.015, 0.011, 0.002], MOSS, 'head', seg=4, n=3))
    return out


def collar():
    """Cổ áo dựng che gáy, hở trước mặt."""
    def fn(u, v):
        a = math.radians(48 + 264 * u)
        high = 0.1 + 0.1 * max(0, -math.cos(a))
        return C((math.sin(a) * (0.115 + 0.06 * v), math.cos(a) * (0.115 + 0.055 * v) - 0.01, 1.54 + high * v))
    return [grid(18, 4, fn, LODEN, 'neck')]


def stone(top, wide, high, chip):
    """Viền bia mộ: chân thẳng, đỉnh vòm, một góc bị vỡ."""
    pts = [(-wide, 0), (wide, 0), (wide * 1.02, high * 0.62)]
    pts += [(wide * math.cos(a), high * 0.62 + top * math.sin(a)) for a in [math.radians(x) for x in range(20, 180, 20)]]
    pts.append((-wide * 1.02, high * 0.62))
    return [(x, z) if not (x < chip and z > high * 0.62) else (x * 0.72, high * 0.62 + (z - high * 0.62) * 0.35 + 0.02 * math.sin(x * 90)) for x, z in pts]


def lantern(p, w):
    r, f, z = p
    c = lambda dr, df, dz: (r + dr, f + df, z + dz)
    out = [ball(c(0, 0, 0), (0.036, 0.036, 0.052), SOUL, w, seg=8, rings=6),
           curve([c(0, 0, -0.082), c(0, 0, -0.06)], [0.06, 0.054], RUST, w, seg=6, n=1),
           curve([c(0, 0, 0.066), c(0, 0, 0.085), c(0, 0, 0.13)], [0.066, 0.05, 0.012], RUST, w, seg=6, n=3)]
    for i in range(6):
        a = i / 6 * 6.2832
        out.append(curve([c(math.sin(a) * 0.05, math.cos(a) * 0.05, -0.07), c(math.sin(a) * 0.058, math.cos(a) * 0.058, 0), c(math.sin(a) * 0.05, math.cos(a) * 0.05, 0.07)], [0.007, 0.007], RUST, w, seg=4, n=2))
    ring = [c(math.sin(a) * 0.026, 0, 0.15 + math.cos(a) * 0.026) for a in [i / 8 * 6.2832 for i in range(9)]]
    return out + [curve(ring, [0.006, 0.006], RUST, w, seg=4, n=8)]


def candle(p, h, w):
    r, f, z = p
    return [curve([(r, f, z - 0.02), (r, f, z + h)], [0.021, 0.016], WAX, w, seg=7, n=2), spike((r, f, z + h - 0.004), (r, f, z + h + 0.06), 0.014, SOUL, w, bend=(0.004, 0, 0), seg=5, n=3)]


armor = [torso(LEATHER), *hat(), *collar(), *belt(LEATHER, RUST, 0.03), pouch(0.17, 0.08, 0.96, 1.1), pouch(0.06, 0.155, 0.98, 0.7)]
armor += [cowl(LODEN, 0.335, 1.22, 0.05), cowl(EARTH, 0.27, 1.36, 0.03)]
armor += pleat(coat(LODEN, 24, 178, 0.13, 0.14, 0.05, folds=9, nu=32, nv=9, trim=EARTH) + coat(LODEN, 182, 336, 0.13, 0.14, 0.05, folds=9, nu=32, nv=9, trim=EARTH), 13, 0.022, 0.98, 0.08)
for a, z, q, t in ((84, 0.56, (0.17, 0.19), 8), (112, 0.38, (0.13, 0.13), -12), (258, 0.42, (0.17, 0.16), -9), (232, 0.64, (0.13, 0.14), 10), (160, 0.5, (0.12, 0.17), 5)):
    armor += patch(a, z, q, 0.05, PATCH, ROPEY, t, 13, 0.022, 0.98)
armor += coat(EARTH, -40, 40, 0.34, 0.1, 0.014, nu=12, nv=7)
armor += both(sleeve(LODEN, 0.022, EARTH, 0.016) + [curve([(0.52, 0.0, 1.15), (0.555, 0.004, 1.115)], [0.088, 0.09], LEATHER, 'fore_R', seg=12, n=1)])
# Khăn đay quấn cổ
armor += [curve([(math.sin(a) * 0.112, math.cos(a) * 0.112 - 0.005, 1.565 + 0.012 * math.sin(a * 2 + k)) for a in [i / 10 * 6.2832 for i in range(11)]], [0.032, 0.032], WRAP, 'neck', seg=6, n=16) for k in (0, 2)]

# Vai phải: tấm bia nguyên có thánh giá. Vai trái: hai mảnh vỡ. Đặt lùi sau khớp vai để tay giơ lên không xuyên qua.
R, L = 'clav_R', 'clav_L'
k = dict(yaw=-24, pitch=12, roll=27)
slate = at((0.275, -0.06, 1.43), **k)
armor += slab(stone(0.14, 0.14, 0.43, -0.06), 0.07, TOMB, R, (0.275, -0.06, 1.43), **k)
cross = lambda x, z, w, h: [(x - w, z - h), (x + w, z - h), (x + w, z + h), (x - w, z + h)]
for q in (cross(0.015, 0.26, 0.016, 0.11), cross(0.015, 0.295, 0.066, 0.016)):
    armor += slab(q, 0.09, RUST, R, (0.275, -0.06, 1.43), bevel=0.004, **k)
armor += [lump(pt(slate((x, 0, z))), r, MOSS, R) for x, z, r in ((0.05, 0.4, (0.07, 0.05, 0.026)), (-0.11, 0.29, (0.035, 0.05, 0.04)), (0.12, 0.05, (0.04, 0.05, 0.03)))]
k = dict(yaw=30, pitch=12, roll=-26)
frag = at((-0.265, -0.05, 1.44), **k)
armor += slab([(-0.13, 0), (0.12, 0), (0.125, 0.12), (0.06, 0.19), (0.035, 0.155), (-0.035, 0.29), (-0.09, 0.32), (-0.135, 0.21)], 0.068, TOMB, L, (-0.265, -0.05, 1.44), **k)
armor += slab([(-0.08, 0), (0.075, 0.01), (0.06, 0.12), (0.0, 0.17), (-0.07, 0.1)], 0.05, TOMB, L, (-0.265, 0.06, 1.45), yaw=48, pitch=-4, roll=-40)
armor += [lump(pt(frag((-0.07, 0, 0.29))), (0.045, 0.04, 0.022), MOSS, L), lump(pt(frag((0.08, 0.01, 0.11))), (0.035, 0.04, 0.024), MOSS, L)]
armor += candle((-0.17, 0.045, 1.53), 0.075, L) + candle((-0.215, 0.075, 1.52), 0.045, L) + candle((-0.135, 0.09, 1.51), 0.04, L)

# Bia cõng sau lưng, khắc vòng hồn
k = dict(yaw=180, pitch=7)
armor += slab(stone(0.16, 0.165, 0.52, -0.08), 0.07, TOMB, 'chest', (0.02, -0.245, 1.1), bevel=0.016, **k)
grave = at((0.02, -0.245, 1.1), **k)
armor += [tube([grave((math.sin(a) * 0.075, 0.038, 0.33 + math.cos(a) * 0.075)) for a in [i / 12 * 6.2832 for i in range(13)]], [0.009, 0.009], SOUL, 'chest', seg=5, n=16)]
armor += [tube([grave((x0, 0.038, z0)), grave((x1, 0.038, z1))], [0.009, 0.009], SOUL, 'chest', seg=5, n=1) for x0, z0, x1, z1 in ((0, 0.4, 0, 0.13), (-0.05, 0.2, 0.05, 0.2))]
armor += [lump(pt(grave((x, 0.01, z))), r, MOSS, 'chest') for x, z, r in ((0.09, 0.47, (0.07, 0.05, 0.03)), (-0.14, 0.02, (0.06, 0.05, 0.05)), (0.13, 0.05, (0.05, 0.05, 0.07)))]
# Xích chéo ngực giữ bia, xích hông treo đèn
W_BODY = lambda u, v, p: W_TORSO(p)
armor += chain([(0.17, 0.12, 1.42), (0.05, 0.215, 1.33), (-0.08, 0.2, 1.2), (-0.17, 0.09, 1.07)], RUST, W_BODY, 0.024)
armor += chain([(0.19, -0.13, 1.42), (0.05, -0.305, 1.32), (-0.1, -0.27, 1.2), (-0.17, -0.07, 1.07)], RUST, W_BODY, 0.024)
W_LAMP = pinned(285, 0.74)
armor += chain([(-0.2, 0.06, 1.05), (-0.275, 0.075, 0.99), (-0.3, 0.08, 0.92)], RUST, 'hips', 0.018)
armor += lantern((-0.31, 0.085, 0.77), W_LAMP)
armor += chain([(-0.19, 0.08, 1.03), (-0.13, 0.225, 0.9), (0.02, 0.265, 0.86), (0.14, 0.2, 0.95), (0.17, 0.1, 1.03)], RUST, 'hips', 0.019)

weapon = pole(ASHWOOD, LEATHER, 0.024, 1.1)
weapon += [shaft([(0, 0, 0.9), (0, 0, 1.2)], [0.04, 0.032], RUST, seg=8, n=2), bevel_box(wp((0, 0.03, 1.05)), (0.07, 0.12, 0.1), RUST, 'weapon')]
weapon += [shaft([(0, 0, z), (0, 0, z + 0.022)], [0.046, 0.046], SPADE, seg=8, n=1) for z in (0.9, 0.97)]
# Xẻng: lòng máng, mũi nhọn, sống giữa
spade = lambda u, v: wp(((u - 0.5) * 2 * 0.125 * (1 if v < 0.55 else max(0.02, 1 - ((v - 0.55) / 0.45) ** 1.7)), 0.05 * (1 - 4 * (u - 0.5) ** 2) - 0.03 * v, 1.17 + 0.36 * v))
weapon += [grid(8, 8, lambda u, v: spade(1 - u, v), SPADE, 'weapon'), grid(8, 8, lambda u, v: spade(u, v) - C((0, 0.014, 0)), SPADE, 'weapon')]
weapon += [shaft([(0, 0.045, 1.14), (0, 0.052, 1.3), (0, 0.035, 1.42)], [0.026, 0.017, 0.004], RUST, seg=6, n=4)]
weapon += cleaver([(0, 0.04, 1.1), (0, 0.45, 1.2), (0, 0.88, 1.03), (0, 1.16, 0.62)], [(0, 0.04, 0.94), (0, 0.42, 1.02), (0, 0.8, 0.86), (0, 1.15, 0.6)], 0.042, SPADE, SPADE, n=16, jag=0.18, ends=(1, 0.3))
weapon += [slab([(-0.014, -0.022), (0.014, -0.022), (0.014, 0.022), (-0.014, 0.022)], 0.05, SOUL, 'weapon', (0, f, u), bevel=0.003, **{**IN_BLADE, 'roll': r})[i] for f, u, r in ((0.24, 1.1, 40), (0.42, 1.115, 50), (0.6, 1.085, 62)) for i in (0, 1)]
weapon += [shaft([(0, 0, -0.96), (0, 0, -1.0), (0, 0, -1.12)], [0.03, 0.03, 0.004], RUST, seg=6, n=3)]
finish_outfit(armor, weapon, 82)
