"""Gói gear: mũ, giáp, găng, giày. Mỗi loại một hàm nhận bậc 0..2, bậc cao thêm và đổi khối chứ không chỉ đổi màu; tên riêng thì hàm riêng."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _items import *


# ---------- mũ ----------

def cowl(wide, tall, mat, trim, flare=0.5, tip=0.07, ragged=0.0):
    """Khăn trùm hở mặt, hai mép viền trim."""
    def f(u, v):
        a = (u - 0.5) * 2 * 2.62
        r = 0.335 * wide * (1 - 0.30 * v ** 3) * (1 + flare * max(0, 0.2 - v) / 0.2)
        k = 1 + 0.035 * math.sin(a * 7 + v * 5) * (1 - v) + 0.02 * math.sin(a * 13)
        top = math.sqrt(max(0, 1 - max(0, v - 0.45) ** 2 / 0.3026))
        drop = ragged * (1 - v) ** 6 * (0.5 + 0.5 * math.sin(a * 9)) * (1 + 0.5 * math.sin(a * 4))
        return V((math.sin(a) * r * k * (top * 0.93 + 0.02), -0.3 + v * 0.98 * tall + 0.08 * math.cos(a) * v - drop, -math.cos(a) * r * k * (top * 1.1 + 0.04) + tip * v * v))
    return [sheet(44, 26, f, mat, thick=0.028, loc=lambda u, v: (v, u * 2, 0)), ball((0, 0.4 * tall - 0.24, tip * 0.3 - 0.05), (0.24 * wide, 0.36 * tall, 0.21), VOID, 20, 14)] + \
        [tube([f(e, i / 12) + V((0, 0, 0.008)) for i in range(13)], [0.024] * 13, trim, seg=7, n=34) for e in (0, 1)]


def hood(t):
    if t == 0:
        return cowl(1.05, 0.72, CLOTHI, LEATHER, flare=0.75, tip=-0.12, ragged=0.3)
    if t == 1:
        return cowl(0.95, 1.12, CLOTHI, GOLDI) + folds(-0.24, 0.35, CLOTHI) + skull((0, -0.24, 0.4), 0.095) + both(lambda s: [spike((s * 0.1, -0.24, 0.38), (s * 0.2, -0.2, 0.36), (s * 0.3, -0.1, 0.29), 0.026, GOLDI)])
    o = cowl(0.95, 0.98, CLOTHI, GOLDI) + folds(-0.24, 0.38, CLOTHI, 4) + skull((0, -0.26, 0.44), 0.12)
    o += both(lambda s: [tube([(s * 0.24, 0.3, 0.05), (s * 0.5, 0.36, 0.02), (s * 0.62, 0.6, 0), (s * 0.5, 0.86, 0.04)], [0.075, 0.07, 0.048, 0.004], BONEI, seg=9, n=16)] + [ring((s * (0.3 + i * 0.07), 0.315 + i * 0.012, 0.04), 0.076 - i * 0.004, 0.014, GOLDI, (0, 0, PI / 2 - 0.2 * s), 14, 6) for i in range(2)])
    return o + round_(7, lambda c, s, i: spike((c * 0.42, -0.36, s * 0.42), (c * 0.56, -0.33, s * 0.56), (c * 0.68, -0.2, s * 0.66), 0.045, BONEI), 0.45)


def mask(t):
    o = bigskull(jaw=t > 0)
    if t == 0:  # mặt nạ trần, dây da buông hai bên
        o += [ring((0, 0.13, -0.06), 0.33, 0.03, LEATHER, (0.1, 0, 0), 30, 6, 1.6, 1.2)]
        return o + both(lambda s: [tube([(s * 0.31, 0.12, 0.05), (s * 0.4, -0.1, 0.06), (s * 0.33, -0.36, 0.08), (s * 0.4, -0.56, 0.05)], [0.03, 0.03, 0.028, 0.012], LEATHER, seg=6, n=12, flat=0.5), ball((s * 0.31, 0.12, 0.07), 0.05, RUST, 10, 6)])
    o += [ball((s * 0.117, 0.015, 0.21), 0.038, IRIS, 10, 8) for s in (1, -1)]
    if t == 1:  # sừng dê và răng nanh
        o += both(lambda s: [tube([(s * 0.2, 0.3, 0.06), (s * 0.3, 0.5, 0.02), (s * 0.27, 0.72, -0.04), (s * 0.36, 0.9, -0.06)], [0.085, 0.07, 0.045, 0.004], IRONI, seg=9, n=14), spike((s * 0.13, -0.42, 0.24), (s * 0.2, -0.32, 0.36), (s * 0.17, -0.14, 0.38), 0.035, BONEI)])
        return o + [tube([(-0.27, 0.13, 0.24), (0, 0.17, 0.36), (0.27, 0.13, 0.24)], [0.03, 0.05, 0.03], IRONI, seg=7, n=12)]
    # sừng cừu xoắn, mào gai và hàm sắt
    o += both(lambda s: [tube([(s * 0.22, 0.28, 0), (s * 0.46, 0.44, -0.04), (s * 0.68, 0.24, 0), (s * 0.64, -0.08, 0.08), (s * 0.44, -0.12, 0.14), (s * 0.42, 0.06, 0.18)], [0.12, 0.115, 0.095, 0.07, 0.045, 0.006], IRONI, seg=10, n=26), spike((s * 0.09, -0.42, 0.24), (s * 0.13, -0.56, 0.28), (s * 0.08, -0.72, 0.26), 0.045, GOLDI)])
    o += [spike((x * 0.085, 0.36 - 0.02 * x * x, 0.18), (x * 0.1, 0.52 - 0.03 * x * x, 0.18), (x * 0.13, 0.76 - 0.075 * x * x, 0.1), 0.04, GOLDI) for x in range(-2, 3)]
    return o + [tube([(-0.29, 0.13, 0.2), (-0.12, 0.13, 0.35), (0, 0.22, 0.37), (0.12, 0.13, 0.35), (0.29, 0.13, 0.2)], [0.03, 0.04, 0.05, 0.04, 0.03], GOLDI, seg=7, n=18)]


def crown(t):
    if t == 0:  # vành sắt gỉ đóng bảy cái đinh cong queo
        return band(0.42, 0.1, RUST, None) + round_(7, lambda c, s, i: [tube([(c * 0.42, -0.06, s * 0.42), (c * 0.44, 0.16, s * 0.44), (c * (0.4 + ri(-0.05, 0.12)), 0.32 + ri(-0.05, 0.12), s * 0.42)], [0.04, 0.036, 0.004], RUST, seg=6, n=7), ball((c * 0.43, -0.03, s * 0.43), 0.055, IRONI, 8, 5)])
    if t == 1:
        def thorn(c, s, i):
            h = (0.62, 0.4, 0.46)[i % 3]
            p = [tube([(c * 0.39, 0.06, s * 0.39), (c * 0.5, 0.06 + h * 0.4, s * 0.5), (c * 0.49, 0.06 + h * 0.75, s * 0.49), (c * 0.4, 0.08 + h, s * 0.4)], [0.05, 0.042, 0.027, 0.003], IRONI, seg=7, n=12, flat=0.8), spike((c * 0.47, 0.05 + h * 0.38, s * 0.47), (c * 0.57, 0.08 + h * 0.42, s * 0.57), (c * 0.62, 0.16 + h * 0.5, s * 0.62), 0.02, IRONI)]
            return p + ([ball((c * 0.425, 0, s * 0.425), 0.07, GOLDI, 14, 8), gem((c * 0.475, 0, s * 0.475), 0.05, 0.075, RUBY)] if i % 3 == 0 else [])
        vine = [tube([(math.cos(a) * r, 0.045 * math.cos(a * 6 + q * PI), math.sin(a) * r) for a in [i / 36 * 2 * PI for i in range(37)] for r in [0.44 + 0.03 * math.sin(a * 6 + q * PI)]], [0.016] * 37, IRONI, seg=6, n=110) for q in range(2)]
        return band(0.42, 0.12, IRONI, GOLDI) + round_(12, thorn) + vine
    # hai tầng gai: trên vươn cao, dưới chĩa ngang; bốn sọ nhỏ
    o = band(0.4, 0.15, IRONI, GOLDI)
    o += round_(8, lambda c, s, i: [tube([(c * 0.37, 0.1, s * 0.37), (c * 0.44, 0.45, s * 0.44), (c * 0.34, 0.72, s * 0.34), (c * 0.42, 1.1 - 0.22 * (i % 2), s * 0.42)], [0.06, 0.055, 0.04, 0.003], IRONI, seg=7, n=14, flat=0.7), spike((c * 0.43, 0.42, s * 0.43), (c * 0.56, 0.5, s * 0.56), (c * 0.6, 0.66, s * 0.6), 0.03, IRONI)])
    o += round_(8, lambda c, s, i: spike((c * 0.4, -0.02, s * 0.4), (c * 0.58, -0.04, s * 0.58), (c * 0.76, 0.08, s * 0.76), 0.05, GOLDI), PI / 8)
    return o + round_(4, lambda c, s, i: at(skull_piece((0, 0, 0), 0.13, tris=350, mat=BONEI, yaw=math.atan2(c, s)), (c * 0.43, 0.02, s * 0.43))) + round_(4, lambda c, s, i: gem((c * 0.44, 0, s * 0.44), 0.05, 0.1, RUBY), PI / 4)


def ironhelm(t):
    if t == 0:  # mũ vành rộng, sống mũi, quai da
        o = [lathe([(0.58, -0.1), (0.6, -0.08), (0.4, 0.02), (0.35, 0.06), (0.345, 0.2), (0.27, 0.36), (0.12, 0.45), (0.01, 0.47)], RUST, seg=36), lathe([(0.3, -0.12), (0.56, -0.11)], RUST, seg=36, caps=(False, False)), ball((0, -0.12, 0), (0.29, 0.3, 0.27), VOID, 18, 12)]
        o += [ring((0, 0.05, 0), 0.36, 0.025, IRONI), tube([(0, 0.42, 0.17), (0, 0.2, 0.37), (0, -0.05, 0.42), (0, -0.28, 0.36)], [0.035, 0.045, 0.045, 0.04], IRONI, seg=6, n=12, flat=0.6)]
        return o + [tube([(-0.32, -0.06, 0.08), (-0.27, -0.36, 0.14), (0, -0.5, 0.18), (0.27, -0.36, 0.14), (0.32, -0.06, 0.08)], [0.03] * 5, LEATHER, seg=6, n=16, flat=0.5)]
    if t == 1:  # mũ thùng, nẹp chữ thập
        o = [lathe([(0.3, -0.52), (0.35, -0.5), (0.37, -0.1), (0.36, 0.3), (0.31, 0.42), (0.02, 0.45)], IRONI, seg=32, squash=1.05)]
        o += both(lambda s: [tube([(s * 0.05, 0.07, 0.355), (s * 0.18, 0.07, 0.32), (s * 0.29, 0.07, 0.235)], [0.032] * 3, VOID, seg=6, n=8)])
        o += [tube([(0, 0.44, 0.2), (0, 0.32, 0.37), (0, -0.1, 0.4), (0, -0.5, 0.37)], [0.035, 0.04, 0.045, 0.03], GOLDI, seg=6, n=12, flat=0.6), tube([(-0.36, 0.15, 0.1), (-0.2, 0.17, 0.33), (0, 0.18, 0.4), (0.2, 0.17, 0.33), (0.36, 0.15, 0.1)], [0.035] * 5, GOLDI, seg=6, n=18)]
        o += [ball((s * x, y, 0.395 - 0.35 * x), 0.018, VOID, 6, 4) for s in (1, -1) for x in (0.09, 0.15, 0.21) for y in (-0.12, -0.2, -0.28)]
        return o + [ring((0, y, 0), 0.365 if y > 0 else 0.35, 0.022, IRONI, seg=32) for y in (0.32, -0.49)]
    # mũ kín mõm nhọn, hai sừng lớn, mào lưng
    o = [lathe([(0.4, -0.5), (0.42, -0.46), (0.31, -0.3), (0.34, -0.1), (0.36, 0.1), (0.32, 0.3), (0.2, 0.43), (0.02, 0.48)], IRONI, seg=32, shape=lambda a, y: 1 + 0.28 * max(0, math.sin(a)) ** 8 * max(0, 1 - abs(y + 0.08) * 2.4))]
    o += both(lambda s: [tube([(s * 0.05, 0.06, 0.4), (s * 0.16, 0.1, 0.325), (s * 0.28, 0.17, 0.225)], [0.03, 0.045, 0.012], VOID, seg=6, n=8), ball((s * 0.14, 0.095, 0.355), (0.04, 0.018, 0.025), IRIS, 8, 6), tube([(s * 0.3, 0.2, 0), (s * 0.55, 0.22, 0.03), (s * 0.7, 0.48, 0.05), (s * 0.6, 0.85, 0.02)], [0.1, 0.09, 0.06, 0.004], BONEI, seg=10, n=18), ring((s * 0.36, 0.2, 0), 0.098, 0.025, GOLDI, (0, 0, PI / 2), 18, 6)])
    o += [spike((0, 0.42 - k * 0.05, 0.18 - k * 0.12), (0, 0.6 - k * 0.04, 0.14 - k * 0.13), (0, 0.78 - k * 0.07, 0.0 - k * 0.15), 0.055, GOLDI) for k in range(3)]
    return o + [ring((0, -0.48, 0), 0.41, 0.028, GOLDI, seg=32), tube([(0, 0.44, 0.16), (0, 0.24, 0.35), (0, -0.05, 0.45), (0, -0.3, 0.34)], [0.03, 0.04, 0.035, 0.02], GOLDI, seg=6, n=12)]


def hollow_crown():
    o = at(bigskull(), (0, -0.18, 0))
    n = len(o)
    o += band(0.4, 0.09, GOLDI, GOLDI) + round_(8, lambda c, s, i: [tube([(c * 0.39, 0.04, s * 0.39), (c * 0.46, 0.25, s * 0.46), (c * 0.52, 0.5 - 0.14 * (i % 2), s * 0.52)], [0.075, 0.05, 0.012], GOLDI, seg=6, n=8, flat=0.45), ball((c * 0.52, 0.53 - 0.14 * (i % 2), s * 0.52), 0.042, GOLDI, 10, 7)])
    for p in o[n:]:
        p.move(lambda v: R(-0.12, 0, 0.1) @ v + V((0, 0.2, -0.02)))
    return o + round_(4, lambda c, s, i: gem((c * 0.43, 0.2 + c * 0.04, s * 0.43), 0.05, 0.07, RUBY)) + [ball((s * 0.117, -0.165, 0.22), 0.035, SOUL, 8, 6) for s in (1, -1)]


def third_eye():
    o = cowl(1.05, 0.9, BLACK, CREAM, flare=0.2, tip=-0.05)
    # mạng đen phủ vai, yếm trắng trước ngực, vải trắng ôm trán
    o += [lathe([(0.62, -0.78), (0.52, -0.55), (0.4, -0.3), (0.34, -0.12)], BLACK, seg=60, shape=lambda a, y: 1 + 0.07 * math.sin(a * 9) * max(0, -y), squash=0.75, caps=(False, False))]
    o += [lathe([(0.45, -0.62), (0.44, -0.5), (0.34, -0.25), (0.26, -0.2)], CREAM, c=(0, 0, 0.1), seg=40, squash=0.85)]
    o += [tube([(-0.25, 0.02, 0.27), (-0.2, 0.33, 0.27), (0, 0.44, 0.27), (0.2, 0.33, 0.27), (0.25, 0.02, 0.27)], [0.05, 0.075, 0.09, 0.075, 0.05], CREAM, seg=8, n=20, flat=0.6)]
    o += [ball((0, 0.4, 0.33), (0.21, 0.165, 0.13), EYE, 24, 16), ball((0, 0.4, 0.405), (0.108, 0.108, 0.08), IRIS, 18, 12), ball((0, 0.4, 0.465), (0.026, 0.08, 0.035), VOID, 10, 8), ring((0, 0.4, 0.34), 0.2, 0.034, GOLDI, (PI / 2, 0, 0), 30, 8)]
    return o + [spike((math.sin(a) * 0.2, 0.4 + math.cos(a) * 0.19, 0.34), (math.sin(a) * 0.29, 0.4 + math.cos(a) * 0.29, 0.35), (math.sin(a) * 0.37, 0.4 + math.cos(a) * 0.42, 0.31), 0.032, GOLDI) for a in (-1.1, -0.7, -0.33, 0, 0.33, 0.7, 1.1)]


def endless_night():
    o = band(0.38, 0.13, NIGHT, NIGHT)
    o += round_(9, lambda c, s, i: [tube([(c * 0.36, 0.05, s * 0.36), (c * 0.42, 0.5, s * 0.42), (c * 0.5, 1.05 - 0.3 * (i % 2), s * 0.5)], [0.1, 0.075, 0.004], NIGHT, seg=4, n=10, flat=0.4), gem((c * 0.4, 0.0, s * 0.4), 0.045, 0.1, VIOLET)])
    # trăng khuyết ôm một ngôi sao tím ở trước trán
    o += [tube([(math.sin(a) * 0.27, 0.42 - math.cos(a) * 0.27, 0.5) for a in (-2.5, -1.7, -0.85, 0, 0.85, 1.7, 2.5)], [0.004, 0.04, 0.062, 0.072, 0.062, 0.04, 0.004], SILVER, seg=8, n=30, flat=0.7)]
    return o + [gem((0, 0.46, 0.5), 0.085, 0.19, VIOLET, 4)] + both(lambda s: [spike((s * 0.38, -0.02, 0.05), (s * 0.58, 0.06, 0.04), (s * 0.7, 0.36, 0), 0.05, NIGHT)])


tiers('Mũ Trùm Tang', hood, view=(0.12, 0.45, 0))
tiers('Mặt Nạ Sọ', mask, view=(0.1, 0.3, 0), tris=460)
tiers('Vương Miện Gai', crown, view=(0.42, 0.2, 0), tris=540)
tiers('Mũ Sắt Mộ Địa', ironhelm, view=(0.12, 0.45, 0))
item('Vương Miện Rỗng', hollow_crown, view=(0.16, 0.3, 0), tris=540)
item('Mắt Thứ Ba Của Nữ Tu', third_eye, view=(0.08, 0.2, 0), tris=460)
item('Vương Miện Đêm Vô Tận', endless_night, view=(0.25, 0.15, 0), tris=500)


# ---------- giáp ----------

def cloak(t):
    inside = [lathe([(0.3, -0.62), (0.26, -0.2), (0.26, 0.2), (0.12, 0.42)], VOID, seg=20, squash=0.55, caps=(True, True))]
    if t == 0:  # áo choàng ngắn rách gấu, buộc dây
        f, o = drape([-0.4, -0.1, 0.2, 0.38, 0.46], [0.5, 0.45, 0.4, 0.3, 0.15], CLOTHI, gap=0.3, ragged=0.35)
        o += at(inside, (0, 0.06, 0), scale=0.8) + folds(0.5, 0.15, CLOTHI, 2)
        return o + [ball((0, 0.4, 0.2), 0.05, LEATHER, 10, 7)] + both(lambda s: [tube([(s * 0.02, 0.4, 0.22), (s * 0.09, 0.26, 0.25), (s * 0.06, 0.08, 0.27)], [0.018] * 3, LEATHER, seg=5)])
    if t == 1:  # dài chấm đất, cổ đứng, khóa sọ
        f, o = drape([-0.85, -0.4, 0.1, 0.34, 0.46], [0.56, 0.44, 0.37, 0.33, 0.16], CLOTHI, gap=0.4)
        o += inside + edges(f, 0.022, GOLDI)
        g, collar = drape([0.38, 0.55, 0.78], [0.17, 0.25, 0.36], CLOTHI, gap=0.75, fold=0.02)
        return o + collar + edges(g, 0.018, GOLDI) + skull((0, 0.34, 0.24), 0.1) + both(lambda s: [tube([(s * 0.07, 0.35, 0.24), (s * 0.17, 0.32, 0.23), (s * 0.27, 0.36, 0.17)], [0.018] * 3, GOLDI, seg=6)])
    # xẻ đuôi nhọn, vai lông gai, cổ nan xương
    f, o = drape([-0.75, -0.35, 0.1, 0.34, 0.46], [0.74, 0.5, 0.4, 0.36, 0.16], CLOTHI, gap=0.55, fold=0.1, n=8, ragged=0.22)
    o += inside + edges(f, 0.024, GOLDI) + skull((0, 0.32, 0.26), 0.13)
    o += both(lambda s: plates(s, 2, [IRONI], w=0.2) + [spike((s * (0.3 + k * 0.05), 0.4 - k * 0.04, 0.1 - k * 0.07), (s * (0.42 + k * 0.09), 0.56 - k * 0.08, 0.1 - k * 0.07), (s * (0.5 + k * 0.13), 0.78 - k * 0.15, 0.06 - k * 0.07), 0.05, BONEI) for k in range(4)])
    return o + both(lambda s: [spike((s * (0.05 + k * 0.05), 0.42, -0.1 + k * 0.03), (s * (0.08 + k * 0.08), 0.62, -0.14 + k * 0.03), (s * (0.08 + k * 0.1), 0.88 - k * 0.09, -0.08 + k * 0.05), 0.04, BONEI) for k in range(3)])


def ribs(t):
    o = torso(LEATHER)
    o.append(tube([(0, -0.22, 0.2), (0, 0.0, 0.235), (0, 0.2, 0.25), (0, 0.36, 0.2)], [0.022, 0.042, 0.05, 0.034], BONEI, seg=8, n=14, flat=0.6))
    for i in range((4, 6, 6)[t]):
        y, w = 0.31 - i * (0.125 if t == 0 else 0.092), [0.27, 0.33, 0.345, 0.335, 0.31, 0.275][i]
        o += both(lambda s: [tube([(s * 0.025, y - 0.02, 0.235 - abs(i - 2) * 0.006), (s * w * 0.55, y - 0.055, 0.235), (s * w * 0.97, y, 0.1), (s * w * 0.98, y + 0.06, -0.06)], [0.027, 0.034, 0.031, 0.02], BONEI, seg=8, n=16, flat=0.75)])
    if t == 0:  # áo cộc không vai, dây chéo
        return o + belt() + both(lambda s: [ring((s * 0.31, 0.27, 0), 0.115, 0.03, LEATHER, (0, 0, PI / 2 + s * 0.25), 24, 6)]) + skirt(LEATHER, y=-0.55, n=6, h=0.2, ragged=0.35)
    if t == 1:
        o += both(lambda s: plates(s, 3, [BONEI, LEATHER]) + [spike((s * (0.33 + k * 0.06), 0.4 - k * 0.03, 0.07 - k * 0.07), (s * (0.4 + k * 0.07), 0.54 - k * 0.05, 0.07 - k * 0.07), (s * (0.42 + k * 0.1), 0.68 - k * 0.09, 0.05 - k * 0.07), 0.036, BONEI) for k in range(3)])
        return o + belt() + skull((0, -0.37, 0.2), 0.09) + skirt(LEATHER)
    # vai là hai cái sọ, cánh sườn xòe sau lưng, tà bằng xương ống
    o += both(lambda s: plates(s, 2, [LEATHER], x=0.4) + at(skull_piece((0, 0, 0), 0.19, tris=700, mat=BONEI), (s * 0.44, 0.4, 0.06), yaw=s * 0.35))
    o += both(lambda s: [tube([(s * 0.12, 0.3 - k * 0.12, -0.2), (s * (0.5 + k * 0.04), 0.5 - k * 0.2, -0.24), (s * (0.76 - k * 0.03), 0.86 - k * 0.3, -0.14)], [0.045, 0.045, 0.004], BONEI, seg=7, n=12) for k in range(3)])
    o += belt() + skull((0, -0.37, 0.22), 0.12)
    return o + [p for i in range(7) for a in [(i / 6 - 0.5) * 2.5] for p in bone((math.sin(a) * 0.28, -0.44, math.cos(a) * 0.2), (math.sin(a) * 0.33, -0.76 + 0.12 * abs(i - 3) / 3, math.cos(a) * 0.23), 0.032)]


def robe(t):
    hem = (0.4, 0.46, 0.58)[t]
    o = [lathe([(hem, -0.85), (hem * 0.86, -0.55), (0.27, -0.12), (0.3, 0.12), (0.3, 0.3), (0.2, 0.42), (0.13, 0.46)], GRAVE, seg=64, squash=0.7, shape=lambda a, y: 1 + 0.09 * math.sin(a * 10) * max(0, -y - 0.1), caps=(True, False)), ball((0, 0.44, 0), (0.12, 0.05, 0.085), VOID, 16, 8)]
    # tay áo: bậc càng cao càng loe và dang rộng
    path = [((0.24, 0.33), (0.4, 0.05), (0.43, -0.3)), ((0.24, 0.33), (0.5, 0.12), (0.66, -0.16)), ((0.24, 0.33), (0.6, 0.26), (0.86, 0.12))][t]
    wide = [(0.115, 0.1, 0.12), (0.12, 0.13, 0.21), (0.12, 0.17, 0.3)][t]

    def sleeve(s):
        p = [V((s * x, y, 0.02 * i)) for i, (x, y) in enumerate(path)]
        d = (p[2] - p[1]).normalized()
        turn = V((0, 1, 0)).rotation_difference(d).to_matrix()
        return [tube(p, wide, GRAVE, seg=16, n=12, flat=0.75), ring(p[2], wide[2], 0.022, GOLDI if t else CREAM, turn, 28, 7, flat=0.8), ball(p[2] + d * 0.004, (wide[2] * 0.92, 0.025, wide[2] * 0.72), VOID, 16, 8, turn)]
    o += both(sleeve) + belt(-0.14, 0.97, CORD if t == 0 else GOLDI)
    if t == 0:
        return o + folds(0.44, 0.13, GRAVE, 2) + both(lambda s: [tube([(s * 0.03, -0.16, 0.21), (s * 0.06, -0.35, 0.27), (s * 0.05, -0.58, 0.33)], [0.02, 0.018, 0.026], CORD, seg=6)])
    # khăn lễ trước ngực
    o += both(lambda s: [sheet(3, 16, lambda u, v: (s * (0.05 + u * 0.09 + 0.03 * v), 0.42 - 1.15 * v, 0.195 + 0.08 * math.sin(min(1, v * 2.2) * PI / 2) - 0.1 * max(0, 0.7 - abs(v - 0.45) * 3) + 0.2 * hem * v * v), CREAM, thick=0.02)])
    if t == 1:
        return o + [ring((0, 0.46, 0), 0.14, 0.03, GOLDI, seg=24, flat=0.75), ball((0, -0.14, 0.22), 0.06, GOLDI, 12, 8)]
    # cổ quạt vàng và mặt trời sọ
    o += [tube([(math.sin(a) * 0.12, 0.42, -0.06 - 0.05 * math.cos(a)), (math.sin(a) * 0.26, 0.42 + math.cos(a) * 0.22, -0.12), (math.sin(a) * 0.36, 0.42 + math.cos(a) * 0.44, -0.08)], [0.05, 0.06, 0.012], GOLDI, seg=6, n=8, flat=0.5) for a in (-1.25, -0.83, -0.42, 0, 0.42, 0.83, 1.25)]
    return o + skull((0, -0.13, 0.24), 0.1) + both(lambda s: [ball((s * 0.3, 0.36, 0.02), (0.13, 0.06, 0.14), GOLDI, 14, 8, (0, 0, -s * 0.5))])


def hide(t):
    o = torso(HIDE, 1.05) + stitch((-0.05, -0.3, 0.19), (0.03, 0.34, 0.2), 7) + stitch((0.13, 0.02, 0.215), (0.28, 0.22, 0.155), 3)
    if t == 0:  # áo cộc, gấu rách
        return o + skirt(HIDE, y=-0.6, n=7, h=0.22, ragged=0.6, r=0.285) + both(lambda s: [ring((s * 0.32, 0.27, 0), 0.12, 0.035, HIDE, (0, 0, PI / 2 + s * 0.25), 24, 7)]) + [ring((0, 0.45, 0), 0.15, 0.03, CORD, seg=24, flat=0.7)]
    o += belt(-0.36, 1.03) + [box((0, -0.36, 0.215), (0.12, 0.1, 0.03), GOLDI if t > 1 else IRONI, b=0.02)]
    if t == 1:  # ba lớp vai, đai chéo, túi hông
        o += both(lambda s: plates(s, 3, [HIDE, LEATHER, HIDE], w=0.2, tilt=0.5) + [box((s * 0.27, -0.46, 0.12), (0.14, 0.15, 0.1), LEATHER, (0, s * 0.8, 0), b=0.03)])
        return o + skirt(LEATHER, n=6, h=0.3) + [tube([(-0.3, 0.32, 0.12), (-0.08, 0.1, 0.255), (0.15, -0.14, 0.21), (0.27, -0.32, 0.1)], [0.04] * 4, LEATHER, seg=6, n=14, flat=0.4), ball((-0.05, 0.07, 0.265), 0.045, IRONI, 10, 7)]
    # áo dài xẻ tà, tay áo cụt, gai xương dọc vai, cổ cao
    f, coat = drape([-0.95, -0.6, -0.34], [0.56, 0.4, 0.29], HIDE, gap=0.6, fold=0.08, n=7, ragged=0.12)
    g, collar = drape([0.38, 0.52, 0.7], [0.17, 0.22, 0.27], HIDE, gap=0.9, fold=0.02)
    o += coat + collar + edges(f, 0.02, CORD)
    return o + both(lambda s: [tube([(s * 0.26, 0.33, 0), (s * 0.42, 0.18, 0.01), (s * 0.5, -0.02, 0.03)], [0.13, 0.125, 0.135], HIDE, seg=14, n=8), ring((s * 0.5, -0.02, 0.03), 0.13, 0.03, CORD, (0, 0, s * 0.42), 20, 6)] + [spike((s * (0.2 + k * 0.09), 0.44 - k * 0.075, 0.03), (s * (0.27 + k * 0.12), 0.58 - k * 0.09, 0.03), (s * (0.36 + k * 0.15), 0.7 - k * 0.13, 0.02), 0.045, BONEI) for k in range(4)])


def shroud():
    """Thân quấn vải liệm bó lại dần xuống chân, dây chuyền vua còn trên cổ."""
    r = lambda y: lib.lerp_list([0.1, 0.17, 0.23, 0.28, 0.33, 0.36, 0.3, 0.15], (y + 0.9) / 1.4)
    o = [lathe([(r(y), y) for y in [-0.9 + i * 0.1 for i in range(15)]], CREAM, seg=36, squash=0.68, caps=(True, True))]
    o += [ring((0, y, 0), r(y) + 0.004, 0.04, CREAM, (0.16 * (-1) ** i, 0, 0.22 * (-1) ** i + ri(-0.08, 0.08)), 36, 7, 1.2, 0.7) for i, y in enumerate([-0.8 + k * 0.105 for k in range(11)])]
    o += [ball((0, 0.5, 0.01), (0.12, 0.05, 0.085), VOID, 14, 8), ring((0, 0.48, 0.01), 0.14, 0.035, CREAM, seg=24, flat=0.75)]
    o += [p for y in (-0.55, -0.18) for p in (ring((0, y, 0), r(y) + 0.035, 0.024, CORD, (0.03, 0, 0.04), 36, 6, flat=0.71), ring((0, y - 0.05, 0), r(y) + 0.03, 0.024, CORD, (-0.03, 0, -0.03), 36, 6, flat=0.71))]
    # hai dải vải bung ra bay lên
    o += [sheet(3, 16, lambda u, v: (s * (0.22 + 0.42 * v + 0.05 * math.sin(v * 8)), y0 - 0.3 * v + 0.16 * math.sin(v * 5 + s) + (u - 0.5) * 0.11, 0.12 + 0.06 * math.sin(v * 7)), CREAM, thick=0.018) for s, y0 in ((1, -0.05), (-1, 0.22), (1, -0.42))]
    chain = [(math.sin(a) * 0.29, 0.26 - math.cos(a) * 0.2, 0.17 + 0.1 * math.cos(a)) for a in [(i / 8 - 0.5) * 3.0 for i in range(9)]]
    return o + [ball(p, (0.055, 0.055, 0.03), GOLDI, 12, 7) for p in chain] + [gem((0, -0.04, 0.3), 0.06, 0.1, RUBY)]


def giant_ribs():
    """Chỉ có xương, nhìn xuyên được: lồng sườn to với trái tim còn cháy bên trong."""
    o = [ball((0, 0.52 - i * 0.12, -0.2 + 0.03 * math.sin(i)), (0.07, 0.055, 0.07), BONEI, 10, 7) for i in range(11)]
    o += [tube([(0, 0.42, 0.2), (0, 0.15, 0.29), (0, -0.12, 0.27)], [0.075, 0.065, 0.03], BONEI, seg=8, n=8, flat=0.5)]
    for i in range(6):
        y, w, front = 0.42 - i * 0.135, (0.34, 0.46, 0.52, 0.52, 0.47, 0.38)[i], (0.04, 0.04, 0.05, 0.09, 0.2, 0.28)[i]
        o += both(lambda s: [tube([(s * 0.05, y + 0.06, -0.2), (s * w * 0.75, y + 0.08, -0.2), (s * w, y - 0.03, 0.02), (s * w * 0.72, y - 0.13, 0.22), (s * front, y - 0.11 + (0.05 if i > 3 else 0), 0.29 - i * 0.008)], [0.042, 0.05, 0.05, 0.042, 0.034 if i < 4 else 0.008], BONEI, seg=8, n=20)])
    o += both(lambda s: bone((s * 0.06, 0.5, 0.17), (s * 0.48, 0.6, 0.02), 0.045) + [ball((s * 0.5, 0.5, -0.04), (0.13, 0.14, 0.12), BONEI, 12, 8), tube([(s * 0.05, -0.66, -0.16), (s * 0.3, -0.62, -0.06), (s * 0.34, -0.78, 0.08), (s * 0.12, -0.92, 0.12)], [0.07, 0.085, 0.06, 0.035], BONEI, seg=8, n=14, flat=0.7)])
    return o + [ball((0.03, 0.08, 0.02), (0.15, 0.18, 0.13), WOUND, 16, 12, (0, 0, 0.4)), tube([(0.02, 0.22, 0.02), (0.05, 0.34, 0.0), (-0.04, 0.42, -0.08)], [0.05, 0.04, 0.03], WOUND, seg=7)]


def god_skin():
    """Bộ da lột còn nguyên, vết chém sáng rực giữa ngực."""
    o = torso(GODHIDE, 1.08)
    cutx = lambda v: 0.17 - 0.36 * v + 0.03 * math.sin(v * 9)
    line = [(cutx(v), 0.33 - 0.62 * v, 0.215 + 0.035 * math.sin(v * PI) - 0.05 * abs(cutx(v))) for v in [i / 8 for i in range(9)]]
    o += [tube(line, [0.006, 0.04, 0.06, 0.07, 0.075, 0.066, 0.05, 0.032, 0.005], WOUND, seg=8, n=24, flat=0.6)]
    o += both(lambda s: [tube([(x + s * w, y + s * w * 0.5, z + 0.004) for (x, y, z), w in zip(line, (0.0, 0.05, 0.075, 0.09, 0.095, 0.085, 0.065, 0.04, 0.0))], [0.012, 0.03, 0.034, 0.036, 0.036, 0.034, 0.03, 0.024, 0.01], GODHIDE, seg=7, n=24)])
    o += [tube([(x, y, z), (x + s * 0.12, y + d, z - 0.01), (x + s * 0.2, y + d * 2.2, z - 0.09)], [0.016, 0.012, 0.003], WOUND, seg=5) for i, s, d in ((2, 1, 0.05), (4, 1, -0.06), (6, 1, -0.05), (3, -1, 0.06), (5, -1, -0.02)) for x, y, z in [line[i]]]
    # da hai cánh tay buông rũ, vạt da rách như cánh
    o += both(lambda s: [sheet(8, 14, lambda u, v: (s * (0.27 + 0.42 * v ** 0.7 + 0.04 * math.sin(u * 6)), 0.4 - 0.12 * v - u * (0.2 + 0.62 * v * (0.75 + 0.25 * math.sin(v * 13))), 0.06 * math.cos(u * 4 + v * 3) - 0.05), GODHIDE, thick=0.025), ball((s * 0.3, 0.36, 0), (0.15, 0.09, 0.15), GOLDI, 14, 8, (0, 0, -s * 0.45))])
    o += both(lambda s: [spike((s * (0.24 + k * 0.08), 0.42 - k * 0.04, -0.02), (s * (0.3 + k * 0.12), 0.58 - k * 0.06, -0.04), (s * (0.28 + k * 0.18), 0.78 - k * 0.12, -0.02), 0.036, GOLDI) for k in range(3)])
    return o + belt(-0.36, 1.05, GOLDI) + skirt(GODHIDE, y=-0.62, n=7, h=0.42, ragged=0.35)


tiers('Áo Choàng Tang', cloak, view=(0.1, 0.35, 0), tris=440)
tiers('Giáp Xương Sườn', ribs, view=(0.08, 0.3, 0), tris=460)
tiers('Pháp Bào Mộ Địa', robe, view=(0.1, 0.2, 0))
tiers('Giáp Da Người Chết', hide, view=(0.08, -0.3, 0))
item('Tấm Liệm Vua Chết', shroud, view=(0.06, 0.2, 0))
item('Lồng Ngực Kẻ Khổng Lồ', giant_ribs, view=(0.05, 0.4, 0), tris=660)
item('Da Của Thần Đã Chết', god_skin, view=(0.06, 0.15, 0))


# ---------- găng ----------

def knuckle(t):
    if t == 0:  # găng hở ngón, bốn đốt xương khâu trên mu
        o = glove(LEATHER, r=0.062, long=0.55, tip=1.0) + cuff(-0.3, -0.44, 0.14, 0.15, LEATHER)
        return o + [ball((x, y - 0.03, 0.085), (0.05, 0.05, 0.045), BONEI, 10, 8) for x, y, _ in ROOTS] + wrap((0, -0.3, 0), (0, -0.4, 0), 0.142, CORD, 2, 0.016, 0.74)
    fs = fingers(1.0, 1.0)
    if t == 1:  # đủ ngón, đốt xương bọc từng lóng, ống loe
        o = glove(LEATHER, r=0.056) + cuff(-0.3, -0.62, 0.14, 0.24, LEATHER, IRONI)
        o += [spike((x, y - 0.06, 0.07), (x, y - 0.03, 0.17), (x, y + 0.08, 0.2), 0.05, BONEI) for x, y, _ in ROOTS]
        return o + [ring(f[0].lerp(f[1], k), 0.062, 0.02, BONEI, (0, 0, -(f[1] - f[0]).angle(V((0, 1, 0))) * (1 if f[1].x > f[0].x else -1)), 14, 7) for f in fs[:4] for k in (0.45, 0.95)] + skull((0, -0.03, 0.12), 0.1)
    # nắm đấm: ngón gập, gai xương to trên đốt và dọc ống tay
    o = [sculpt([ball((0, 0.02, 0), (0.25, 0.25, 0.13), LEATHER, 16, 12), tube([(0, -0.1, 0), (0, -0.36, 0)], [0.16, 0.14], LEATHER, seg=14)] + [ball((x * 1.15, 0.2 - 0.6 * x * x, 0.07), (0.075, 0.09, 0.13), LEATHER, 10, 8) for x, _, _ in ROOTS] + [tube([(0.2, -0.12, 0.08), (0.27, 0.02, 0.14), (0.1, 0.05, 0.2)], [0.075, 0.07, 0.06], LEATHER)], LEATHER, voxel=0.018, tris=2200)]
    o += cuff(-0.3, -0.7, 0.16, 0.24, LEATHER, GOLDI) + [ring((0, 0.13, 0), 0.25, 0.03, GOLDI, (0.1, 0, 0), 30, 7, 1.8, 0.72)]
    o += [spike((x * 1.2, 0.24 - 0.6 * x * x, 0.05), (x * 1.5, 0.42 - x * x, 0.07), (x * 1.9, 0.64 - 2.4 * x * x, 0.02), 0.07, BONEI) for x, _, _ in ROOTS]
    return o + both(lambda s: [spike((s * (0.16 + k * 0.03), -0.36 - k * 0.12, 0), (s * (0.29 + k * 0.03), -0.32 - k * 0.12, 0), (s * (0.38 + k * 0.03), -0.18 - k * 0.12, 0), 0.05, BONEI) for k in range(3)]) + skull((0, -0.48, 0.16), 0.11)


def tail(p, d, n, w=0.08, wave=5.0):
    """Đuôi vải bay ra từ p theo hướng d."""
    p, d = V(p), V(d)
    side = V((-d.y, d.x, 0)).normalized() * w
    return sheet(2, 14, lambda u, v: p + d * v + side * ((u - 0.5) * (1 - 0.3 * v) + 0.7 * math.sin(v * wave + n)) + V((0, 0, 0.05 * math.sin(v * 6))), CREAM, thick=0.016)


def bandaged(t):
    if t == 0:  # quấn như bao tay, một đuôi vải thõng
        o = [sculpt([ball((-0.01, 0.12, 0), (0.22, 0.36, 0.1), CREAM, 18, 14), tube([(0, -0.1, 0), (0, -0.42, 0)], [0.15, 0.14], CREAM, seg=14, flat=0.75), tube([(0.13, -0.12, 0.02), (0.29, 0.0, 0.04), (0.31, 0.16, 0.03)], [0.085, 0.08, 0.06], CREAM)], CREAM, voxel=0.02, tris=1800)]
        o += [ring((-0.01, -0.36 + i * 0.075, 0), lib.lerp_list([0.15, 0.145, 0.2, 0.23, 0.23, 0.17], i / 10), 0.027, CREAM, (0, 0, 0.25 * (-1) ** i), 26, 6, 1.4, 0.55) for i in range(11)]
        return o + [tail((-0.1, -0.35, 0.09), (-0.16, -0.4, 0), 1)]
    fs = fingers(1.05, 1.0 if t == 1 else 1.25)
    o = glove(CREAM, r=0.05, long=1.05, spread=1.0 if t == 1 else 1.25, tris=1600)
    o += [q for i, f in enumerate(fs) for a, b in ((f[0], f[1]), (f[1], f[2])) for q in wrap(a, b, 0.05, CREAM, 3, 0.016)]
    o += [ring((-0.005, -0.12 + i * 0.075, 0), 0.215 if i > 0 else 0.18, 0.026, CREAM, (0, 0, 0.3 * (-1) ** i), 26, 6, 1.4, 0.5) for i in range(5)]
    if t == 1:  # quấn tới khuỷu, hai đuôi bay hai bên
        o += cuff(-0.25, -0.74, 0.13, 0.18, CREAM) + wrap((0, -0.26, 0), (0, -0.72, 0), lambda k: 0.135 + 0.045 * k, CREAM, 6, 0.026, 0.74, 0.2)
        return o + [tail((-0.15, -0.5, 0.05), (-0.36, 0.12, 0), 0), tail((0.15, -0.66, 0.05), (0.4, -0.06, 0), 2)]
    # tay áo liệm rộng xòe, nẹp vàng, ấn sọ
    o += [lathe([(0.4, -0.78), (0.3, -0.58), (0.19, -0.38), (0.14, -0.24)], CREAM, seg=60, squash=0.62, shape=lambda a, y: 1 + 0.28 * max(0, -y - 0.3) * math.sin(a * 9), caps=(True, True))]
    o += [ring((0, y, 0), q, 0.03, GOLDI, (0, 0, 0), 28, 8, 1.3, 0.72) for y, q in ((-0.24, 0.15), (-0.32, 0.17))]
    return o + skull((0, 0.0, 0.12), 0.11) + [spike((x, y - 0.03, 0.05), (x, y + 0.02, 0.13), (x, y + 0.12, 0.13), 0.03, GOLDI) for x, y, _ in ROOTS]


def bone_claw(t):
    if t == 0:  # bàn tay xương trần, vuốt ngắn, buộc dây
        fs = fingers(0.9, 0.9)
        return skeleton_hand(0.9, 0.9) + claws(fs, 0.14, BONEI, 0.036) + wrap((0, -0.32, 0), (0, -0.48, 0), 0.11, LEATHER, 3, 0.034, 0.7) + [bone_ for x in (-0.05, 0.05) for bone_ in bone((x, -0.26, 0), (x * 1.3, -0.62, 0), 0.04)]
    if t == 1:  # vuốt sắt dài cong, ống tay ghép xương
        fs = fingers(1.0, 1.2)
        o = skeleton_hand(1.0, 1.2, r=0.042) + claws(fs, 0.36, IRONI, 0.055) + cuff(-0.28, -0.64, 0.11, 0.17, LEATHER, IRONI)
        return o + [p for i in range(5) for x in [(i - 2) * 0.07] for p in bone((x, -0.32, 0.12 - 0.3 * abs(x)), (x * 1.3, -0.6, 0.14 - 0.3 * abs(x)), 0.026)]
    # xòe rộng, vuốt máu, gai khuỷu và sọ thú trên cổ tay
    fs = fingers(1.0, 2.1)
    o = skeleton_hand(1.0, 2.1, r=0.048) + claws(fs, 0.34, RUBY, 0.05, bend=0.9) + cuff(-0.28, -0.6, 0.12, 0.19, IRONI, GOLDI) + skull((0, -0.24, 0.12), 0.17)
    return o + both(lambda s: [tube([(s * 0.13, -0.4 - k * 0.13, 0), (s * (0.34 - k * 0.04), -0.42 - k * 0.13, 0.02), (s * (0.46 - k * 0.06), -0.66 - k * 0.12, 0)], [0.055, 0.05, 0.004], BONEI, seg=8, n=10) for k in range(2)])


def digger(t):
    if t == 0:  # găng lao động xòe ngón, cổ lộn, mu lấm bùn
        o = glove(LEATHER, r=0.055, long=0.92, spread=1.9, tip=1.0) + cuff(-0.28, -0.46, 0.16, 0.2, HIDE) + [ring((0, -0.44, 0), 0.21, 0.05, HIDE, seg=30, n=9, flat=0.76)]
        return o + stitch((-0.13, -0.1, 0.09), (0.1, -0.05, 0.1), 5, 0.035) + [ball(p, (0.055, 0.045, 0.03), MUD, 8, 6, j=0.012) for p in ((-0.15, 0.02, 0.06), (-0.12, 0.1, 0.075), (-0.17, 0.33, 0.06), (0.03, -0.2, 0.08))]
    o = glove(LEATHER, r=0.069, long=(0.86, 0.8)[t - 1], spread=0.9, tip=0.92)
    if t == 1:  # ống da loe rất rộng, nẹp sắt trên mu
        o += [lathe([(0.36, -0.72), (0.34, -0.7), (0.2, -0.42), (0.15, -0.26)], HIDE, seg=36, squash=0.68, caps=(True, True)), ring((0, -0.71, 0), 0.355, 0.03, LEATHER, seg=36, n=8, flat=0.68)]
        o += [box((0, 0.02, 0.1), (0.3, 0.26, 0.035), IRONI, (0.05, 0, 0), b=0.015)] + [ball((x, y, 0.125), 0.022, GOLDI, 8, 6) for x in (-0.12, 0.12) for y in (-0.08, 0.12)]
        return o + [ring((0, -0.3, 0), 0.165, 0.03, LEATHER, seg=28, n=7, flat=0.72), box((0.02, -0.3, 0.125), (0.1, 0.09, 0.03), IRONI, b=0.015)]
    # bốn lưỡi xẻng sắt nối ngón, giáp ống xếp lớp, cán đinh
    fs = fingers(0.8, 0.9)
    for f in fs:
        d = (f[2] - f[1]).normalized()
        turn = V((0, 1, 0)).rotation_difference(d).to_matrix()
        o.append(lathe([(0.075, -0.1), (0.1, 0.02), (0.09, 0.14), (0.012, 0.3)], IRONI, f[2], 10, turn, squash=0.32, caps=(True, True)))
    o += [lathe([(0.17 + k * 0.045 + 0.06, -0.42 - k * 0.14), (0.15 + k * 0.045, -0.24 - k * 0.14)], IRONI if k % 2 == 0 else RUST, seg=30, squash=0.7, caps=(True, True)) for k in range(3)]
    o += [box((0, 0.02, 0.1), (0.33, 0.27, 0.04), RUST, (0.05, 0, 0), b=0.018), ball((0, 0.03, 0.12), (0.07, 0.07, 0.05), GOLDI, 12, 8)]
    return o + both(lambda s: [spike((s * 0.2, -0.34 - k * 0.14, 0), (s * (0.34 + k * 0.03), -0.3 - k * 0.14, 0), (s * (0.44 + k * 0.05), -0.36 - k * 0.14, 0), 0.05, IRONI) for k in range(3)])


def hanged_hand():
    """Bàn tay co quắp quấn thừng, thòng lọng treo bên cổ tay."""
    o = glove(GODHIDE, r=0.05, long=0.95, spread=1.3, curl=0.3)
    o += wrap((0, -0.16, 0), (0, -0.66, 0), lambda k: 0.15 + 0.015 * math.sin(k * 9), CORD, 9, 0.034, 0.74, 0.08)
    o += [tube([(-0.2, -0.06, 0.08), (0, 0.06, 0.125), (0.19, 0.12, 0.06)], [0.032] * 3, CORD, n=12), tube([(-0.2, 0.1, 0.06), (0, 0.02, 0.13), (0.2, -0.08, 0.06)], [0.032] * 3, CORD, n=12)]
    # thòng lọng: nút quấn rồi vòng dây
    o += [tube([(-0.12, -0.52, 0.1), (-0.3, -0.42, 0.12), (-0.42, -0.28, 0.08), (-0.43, -0.12, 0.05)], [0.03] * 4, CORD, n=14)]
    o += wrap((-0.43, -0.13, 0.05), (-0.43, 0.05, 0.05), 0.036, CORD, 5, 0.024) + [tube([(-0.43 + 0.13 * math.sin(a), 0.24 - 0.19 * math.cos(a), 0.05) for a in [i / 12 * 2 * PI for i in range(13)]], [0.028] * 13, CORD, n=36)]
    return o + [tube([(0.12, -0.6, 0.1), (0.24, -0.66, 0.1), (0.27, -0.82, 0.06)], [0.03, 0.03, 0.036], CORD)]


def crow_claws():
    """Da đen có vảy, vuốt quạ dài, chùm lông xòe quanh ống tay."""
    fs = fingers(0.85, 1.5, 0.12)
    o = glove(BLACK, r=0.05, long=0.85, spread=1.5, curl=0.12) + claws(fs, 0.3, IRONI, 0.055, up=0.3, bend=0.8)
    o += [ring(f[0].lerp(f[2], k), 0.054, 0.014, SILVER, (0, 0, -f[0].x * 2.4), 12, 6) for f in fs[:4] for k in (0.3, 0.6)]
    for row, (n, y, long) in enumerate(((9, -0.42, 0.42), (7, -0.34, 0.32), (5, -0.27, 0.22))):
        for i in range(n):
            a = (i / (n - 1) - 0.5) * 2.7
            d = V((math.sin(a), -math.cos(a) * 0.9, 0))
            base = V((math.sin(a) * 0.08, y, 0.03 + row * 0.035))
            o.append(tube([base, base + d * long * 0.55 + V((0, 0, 0.03)), base + d * long], [0.035, 0.062, 0.006], BLACK, seg=7, n=8, flat=0.28))
    return o + [ring((0, -0.27, 0), 0.14, 0.03, SILVER, seg=26, n=8, flat=0.72), ball((0, 0.02, 0.09), (0.075, 0.075, 0.05), VIOLET, 14, 9), ring((0, 0.02, 0.095), 0.08, 0.02, SILVER, (PI / 2, 0, 0), 22, 7)]


def bone_shaper():
    """Hai bàn tay xương nâng một cái sọ đang thành hình giữa ánh hồn."""
    def half(s):
        o = []
        for i, (z, h) in enumerate(((-0.13, 0.42), (-0.05, 0.52), (0.04, 0.5), (0.12, 0.4))):
            p = [V((s * 0.24, -0.38, z * 0.7)), V((s * 0.42, -0.1, z)), V((s * (0.44 - i * 0.012), 0.1 + h * 0.2, z * 1.4)), V((s * 0.32, h * 0.62 + 0.06, z * 1.5))]
            o += bone(p[0], p[1], 0.036) + bone(p[1], p[2], 0.038) + bone(p[2], p[3], 0.032) + [spike(p[3], p[3] + V((-s * 0.07, 0.08, 0)), p[3] + V((-s * 0.13, 0.1, 0)), 0.03, GOLDI)]
        o += bone((s * 0.24, -0.36, 0.1), (s * 0.3, -0.12, 0.24), 0.036) + bone((s * 0.3, -0.12, 0.24), (s * 0.2, 0.04, 0.27), 0.032)
        o += [ring((s * (0.21 - k * 0.012), -0.42 - k * 0.075, 0), 0.105 + k * 0.012, 0.04, GOLDI if k % 2 == 0 else BONEI, (0, 0, -s * 0.18), 20, 8, flat=0.85) for k in range(4)]
        return o + [spike((s * 0.3, -0.5 - k * 0.1, 0), (s * (0.42 + k * 0.02), -0.48 - k * 0.1, 0), (s * (0.52 + k * 0.03), -0.36 - k * 0.1, 0), 0.04, BONEI) for k in range(2)]
    o = both(half) + skull((0, 0.12, 0.02), 0.24, 900) + [ball((s * 0.052, 0.128, 0.13), 0.024, SOUL, 8, 6) for s in (1, -1)]
    return o + [tube([(x, -0.44, 0), (x * 2.6, -0.26, 0.04), (x * 1.2, -0.02 + h, 0.02)], [0.03, 0.085 - abs(x) * 0.6, 0.004], SOUL, seg=8, n=10) for x, h in ((0, 0.02), (0.045, 0.1), (-0.045, 0.08))]


tiers('Găng Đốt Ngón', knuckle, view=(0.1, -0.35, 0), roll=-0.12)
tiers('Găng Liệm', bandaged, view=(0.05, -0.25, 0), roll=-0.12)
tiers('Vuốt Xương', bone_claw, view=(0.05, -0.25, 0), roll=-0.12, tris=540)
tiers('Găng Kẻ Đào Mộ', digger, view=(0.08, -0.3, 0), roll=-0.12)
item('Bàn Tay Kẻ Treo Cổ', hanged_hand, view=(0.05, -0.2, 0), roll=-0.1, tris=500)
item('Móng Của Bầy Quạ', crow_claws, view=(0.05, -0.2, 0), roll=-0.12, tris=540)
item('Đôi Tay Nặn Ra Xương', bone_shaper, view=(0.1, 0.2, 0), tris=660)


# ---------- giày ----------

def mourner(t):
    if t == 0:  # giày vải thấp cổ, dây buộc
        return pair(lambda s: boot(CLOTHI, 0.24, 0.125, 0.135, 0.34) + [tube([(-0.09, 0.2, 0.1), (0, 0.2 - 0.0, 0.15), (0.09, 0.2, 0.1)], [0.02] * 3, CREAM, seg=6), hoop(0.24, 0.13, LEATHER, 0.026)] + [tube([(x, 0.2, 0.15), (x * 2.6, 0.15, 0.2), (x * 3, 0.06, 0.22)], [0.016] * 3, CREAM, seg=5) for x in (-0.03, 0.03)])
    if t == 1:  # cổ lửng xếp nếp, mũi nhọn, nơ tang
        return pair(lambda s: boot(CLOTHI, 0.5, 0.115, 0.15, 0.36, toe=0.05) + [hoop(0.3 + k * 0.055, 0.128 + k * 0.004, CLOTHI, 0.03) for k in range(3)] + [hoop(0.5, 0.155, GOLDI), ball((0, 0.4, 0.09), 0.04, GOLDI, 10, 7)] + [tube([(0, 0.4, 0.09), (x * 0.13, 0.47, 0.11), (x * 0.15, 0.36, 0.11), (0, 0.4, 0.09)], [0.026, 0.045, 0.04, 0.02], CREAM, seg=6, n=12, flat=0.5) for x in (1, -1)])
    # mũi cong vút có chuông, cổ cánh nhọn, sọ nhỏ
    return pair(lambda s: boot(CLOTHI, 0.62, 0.115, 0.16, 0.36, toe=0.24, heel=0.06) + [ball((0, 0.35, 0.58), 0.045, GOLDI, 10, 8), hoop(0.3, 0.125, GOLDI)] + skull((0, 0.32, 0.1), 0.075, 350) + [spike((math.cos(a) * 0.14, 0.56, -0.06 + math.sin(a) * 0.14), (math.cos(a) * 0.2, 0.68, -0.06 + math.sin(a) * 0.2), (math.cos(a) * 0.29, 0.8, -0.06 + math.sin(a) * 0.29), 0.065, CLOTHI) for a in [i / 7 * 2 * PI for i in range(7)]] + [hoop(0.58, 0.16, GOLDI)], step=0.2)


def muddy(t):
    splash = lambda n, y: [ball((ri(-0.1, 0.1), ri(0.03, y), ri(-0.05, 0.36)), (0.05, 0.04, 0.055), MUD, 8, 6, j=0.015) for _ in range(n)]
    if t == 0:  # ủng thấp miệng rộng xệ nếp, màu bùn, đứng giữa vũng bùn
        return pair(lambda s: boot(MUD, 0.44, 0.15, 0.215, 0.34, w=0.125) + [hoop(0.26 + k * 0.07, 0.165 + k * 0.016, MUD, 0.036) for k in range(2)] + splash(8, 0.14) + [ball((0, 0.02, 0.1), (0.21, 0.05, 0.4), MUD, 16, 8, j=0.04)], gap=0.24)
    if t == 1:  # miệng lộn rộng, hai đai
        return pair(lambda s: boot(LEATHER, 0.7, 0.13, 0.17, 0.34, w=0.115) + [lathe([(0.2, 0.5), (0.215, 0.52), (0.19, 0.7), (0.16, 0.73)], MUD, c=(0, 0, -0.06), seg=26, caps=(True, False))] + buckle(0.34, 0.138, IRONI) + buckle(0.2, 0.142, IRONI) + splash(5, 0.09))
    # ủng lội cao quá gối, rễ cây bám quanh, đinh đế
    return pair(lambda s: boot(LEATHER, 1.0, 0.13, 0.19, 0.34, w=0.12) + [tube([(math.cos(a) * 0.15, 0.03, 0.02 + math.sin(a) * 0.16), (math.cos(a + 0.9) * 0.155, 0.3, -0.05 + math.sin(a + 0.9) * 0.155), (math.cos(a + 1.8) * 0.165, 0.6, -0.055 + math.sin(a + 1.8) * 0.165), (math.cos(a + 2.4) * 0.26, 0.86, -0.055 + math.sin(a + 2.4) * 0.26)], [0.045, 0.038, 0.03, 0.005], WOODI, seg=7, n=16, j=0.008) for a in (0.3, 1.9, 3.4, 5.0)] + buckle(0.72, 0.168, IRONI) + [ball((0, 0.86, 0.1), (0.13, 0.13, 0.07), IRONI, 14, 9)] + [spike((x, 0.05, 0.38), (x * 1.3, 0.05, 0.47), (x * 1.5, 0.1, 0.54), 0.036, IRONI) for x in (-0.06, 0, 0.06)], gap=0.21)


def shins(t):
    if t == 0:  # dép da, hai xương ống buộc dọc ống chân
        return pair(lambda s: boot(LEATHER, 0.3, 0.11, 0.12, 0.34) + [p for x in (-0.065, 0.065) for p in bone((x, 0.17, 0.08), (x * 1.1, 0.68, 0.03), 0.045)] + [hoop(y, 0.13, CORD, 0.022, flat=1.15) for y in (0.26, 0.31)] + [tube([(-0.12, 0.52, 0), (0, 0.53, 0.09), (0.12, 0.52, 0)], [0.024] * 3, CORD, seg=6)])
    if t == 1:  # ống ghép kín bằng xương dài, đầu xương nhô lên miệng
        return pair(lambda s: boot(LEATHER, 0.62, 0.11, 0.13, 0.34) + [p for i in range(7) for a in [i / 7 * 2 * PI + PI / 2] for p in bone((math.cos(a) * 0.125, 0.18, -0.05 + math.sin(a) * 0.125), (math.cos(a) * 0.165, 0.76 + 0.06 * (i % 2), -0.055 + math.sin(a) * 0.165), 0.036)] + [hoop(0.3, 0.155, LEATHER), hoop(0.6, 0.175, LEATHER)] + [tube([(x, 0.13, 0.08), (x * 1.2, 0.12, 0.26), (x * 0.9, 0.05, 0.42)], [0.026, 0.03, 0.02], BONEI, seg=6) for x in (-0.07, 0, 0.07)])
    # sọ che gối, nan sườn xòe ra ngoài, ngón vuốt
    return pair(lambda s: boot(LEATHER, 0.72, 0.115, 0.14, 0.34) + at(skull_piece((0, 0, 0), 0.17, tris=700, mat=BONEI), (0, 0.76, 0.08)) + bone((0, 0.18, 0.09), (0, 0.6, 0.1), 0.05) + [tube([(s * 0.08, 0.26 + k * 0.13, 0.04), (s * (0.24 + k * 0.03), 0.32 + k * 0.14, -0.02), (s * (0.3 + k * 0.05), 0.5 + k * 0.17, -0.12)], [0.036, 0.036, 0.004], BONEI, seg=7, n=9) for k in range(4)] + [spike((x, 0.09, 0.32), (x * 1.5, 0.12, 0.46), (x * 1.8, 0.02, 0.56), 0.042, BONEI) for x in (-0.075, 0, 0.075)] + [hoop(0.24, 0.13, GOLDI)], gap=0.21)


def warden(t):
    def sabaton(n, tip):
        return [ball((0, 0.1 - 0.008 * k, 0.05 + k * (0.3 / n)), (0.128 - k * 0.006, 0.085 - k * 0.006, 0.09), IRONI, 14, 8) for k in range(n + 1)] + [spike((0, 0.07, 0.35), (0, 0.06, 0.35 + tip * 0.6), (0, 0.05 + tip * 0.2, 0.37 + tip), 0.085, IRONI)]
    if t == 0:  # ủng da ốp mũi sắt và một tấm ống chân
        return pair(lambda s: boot(BLACK, 0.66, 0.105, 0.13, 0.34) + [ball((0, 0.085, 0.33), (0.115, 0.085, 0.12), RUST, 14, 9), sheet(8, 8, lambda u, v: (math.sin((u - 0.5) * 2.5) * (0.135 + 0.03 * v), 0.2 + (0.36 + 0.24 * math.sin(u * PI) ** 2) * v, -0.055 + math.cos((u - 0.5) * 2.5) * (0.14 + 0.035 * v)), RUST, thick=0.022), hoop(0.27, 0.132, LEATHER), hoop(0.5, 0.15, LEATHER)])
    greave = lambda h, top: [lathe([(0.13, 0.14), (0.125, 0.22), (0.15, h * 0.65), (top, h)], IRONI, c=(0, 0, -0.055), seg=26, shape=lambda a, y: 1 + 0.12 * max(0, math.sin(a)) ** 10, caps=(True, False))]
    if t == 1:  # giáp ống kín, chỏm gối nhọn
        return pair(lambda s: boot(LEATHER, 0.66, 0.11, 0.14, 0.34) + greave(0.64, 0.17) + sabaton(4, 0.1) + [hoop(0.64, 0.175, GOLDI), hoop(0.2, 0.135, GOLDI), lathe([(0.02, 0.92), (0.07, 0.8), (0.1, 0.68), (0.06, 0.58)], IRONI, c=(0, 0, 0.07), seg=12, squash=0.6, caps=(True, True))])
    # cao tới đùi, cánh thép hai bên gối, mũi kiếm, đèn canh nhỏ bên hông
    return pair(lambda s: boot(LEATHER, 0.86, 0.11, 0.15, 0.34) + greave(0.86, 0.2) + sabaton(4, 0.26) + [hoop(0.86, 0.205, GOLDI), hoop(0.54, 0.17, GOLDI), ball((0, 0.7, 0.13), (0.11, 0.12, 0.08), GOLDI, 14, 9), ball((0, 0.7, 0.2), 0.04, IRIS, 10, 7)] + [tube([(s * 0.13, 0.62 + k * 0.05, 0.02), (s * (0.28 - k * 0.02), 0.7 + k * 0.08, -0.04), (s * (0.4 - k * 0.06), 0.86 + k * 0.12, -0.14)], [0.04, 0.06, 0.004], IRONI, seg=6, n=8, flat=0.35) for k in range(3)] + [spike((0, 0.2, -0.16), (0, 0.24, -0.28), (0, 0.34, -0.38), 0.04, GOLDI)], gap=0.21)


def no_shadow():
    """Giày vải mỏng, dải lụa ở gót trôi ngược như làn khói."""
    def one(s):
        o = boot(GHOST, 0.3, 0.105, 0.12, 0.34, toe=0.07, w=0.09) + [ring((0, 0.17 + k * 0.07, -0.05 + 0.02 * k), 0.118, 0.02, GHOST, (0.3 * (-1) ** k, 0, 0), 24, 6, 1.4) for k in range(3)] + [gem((0, 0.2, 0.15), 0.035, 0.06, SOUL)]
        return o + [sheet(3, 18, lambda u, v: (s * (0.04 + 0.16 * v + 0.03 * k) + 0.05 * math.sin(v * 7 + k), 0.28 - k * 0.06 + (0.62 - k * 0.2) * v ** 1.3 + (u - 0.5) * 0.12 * (1 - v ** 3), -0.16 - 0.4 * v + 0.05 * math.sin(v * 9 + k * 2)), GHOST, thick=0.014) for k in range(3)]
    return pair(one, gap=0.18, step=0.24)


def undertaker():
    """Ủng đen cao, miệng loe rất rộng, khóa bạc và cựa."""
    def one(s):
        o = boot(BLACK, 0.74, 0.115, 0.16, 0.36, w=0.1, heel=0.09) + [lathe([(0.15, 0.66), (0.17, 0.74), (0.27, 0.98), (0.285, 1.0), (0.26, 0.99), (0.15, 0.76)], BLACK, c=(0, 0, -0.06), seg=30, caps=(False, False)), ball((0, 0.8, -0.06), (0.16, 0.03, 0.16), VOID, 16, 6), hoop(1.0, 0.28, SILVER, 0.018)]
        o += [q for y, r in ((0.26, 0.125), (0.42, 0.128), (0.58, 0.142)) for q in buckle(y, r, SILVER)]
        return o + [ring((0, 0.17, -0.06), 0.13, 0.018, SILVER, seg=24, n=6, flat=1.2), ring((0, 0.18, -0.29), 0.06, 0.014, SILVER, (0, 0, PI / 2), 14, 6)] + [spike((0, 0.18 + math.cos(a) * 0.05, -0.29 + math.sin(a) * 0.05), (0, 0.18 + math.cos(a) * 0.09, -0.29 + math.sin(a) * 0.09), (0, 0.18 + math.cos(a) * 0.12, -0.29 + math.sin(a) * 0.12), 0.018, SILVER, 5) for a in [i / 7 * 2 * PI for i in range(7)]]
    return pair(one, gap=0.24, step=0.22)


def beyond():
    """Giày đêm có cánh hồn mọc ở cổ chân, lửa hồn dưới đế."""
    def one(s):
        o = boot(NIGHT, 0.6, 0.115, 0.15, 0.36, toe=0.12, heel=0.05) + [hoop(0.6, 0.158, GOLDI), hoop(0.27, 0.13, GOLDI), gem((0, 0.44, 0.11), 0.045, 0.1, SOUL)]
        o += [tube([(s * 0.11, 0.28 + k * 0.045, -0.08), (s * (0.2 + k * 0.02), 0.44 + k * 0.1, -0.24 + k * 0.01), (s * (0.27 + k * 0.03), 0.52 + k * 0.17, -0.52 + k * 0.06)], [0.03, 0.062, 0.006], SOUL, seg=6, n=10, flat=0.35) for k in range(5)]
        return o + [spike((x, 0.03, z), (x * 1.4, -0.06, z - 0.04), (x * 1.2, -0.17, z - 0.12), 0.05, SOUL) for x, z in ((0.05, 0.3), (-0.05, 0.16), (0.05, 0.02), (0, -0.12))]
    return pair(one, gap=0.2, step=0.26)


tiers('Giày Tang', mourner, **SHOE)
tiers('Ủng Bùn Mộ', muddy, **SHOE)
tiers('Giày Ống Xương', shins, **SHOE, tris=540)
tiers('Ủng Kẻ Gác Đêm', warden, **SHOE)
item('Bước Chân Không Bóng', no_shadow, **SHOE, tris=460)
item('Ủng Người Đưa Tang', undertaker, **SHOE, tris=460)
item('Bước Qua Cõi Âm', beyond, **SHOE, tris=560)

finish_items()
