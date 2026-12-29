"""Đồ nghề hình vật phẩm: tên 217 món, vật liệu, chụp ảnh túi đồ, ghi bóng, giảm lưới và nướng GLB cho đồ rơi.

Mặt trước món hướng +Z, Y lên, như mọi đạo cụ. `python3 tools/blender/props/_items.py` (không cần Blender) ghi lại bốn bảng mã src/loot/sheets/*.js.
"""
import math
import os
import re
import sys
import unicodedata

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
TIERS = ['Gỉ Sét', 'của Bóng Đêm', 'của Kẻ Bất Tử']
# gói -> [(ô đồ, loại thường ra ba bậc, tên riêng)]
NAMES = {
    'gear': [
        ('helm', ['Mũ Trùm Tang', 'Mặt Nạ Sọ', 'Vương Miện Gai', 'Mũ Sắt Mộ Địa'], ['Vương Miện Rỗng', 'Mắt Thứ Ba Của Nữ Tu', 'Vương Miện Đêm Vô Tận']),
        ('armor', ['Áo Choàng Tang', 'Giáp Xương Sườn', 'Pháp Bào Mộ Địa', 'Giáp Da Người Chết'], ['Tấm Liệm Vua Chết', 'Lồng Ngực Kẻ Khổng Lồ', 'Da Của Thần Đã Chết']),
        ('gloves', ['Găng Đốt Ngón', 'Găng Liệm', 'Vuốt Xương', 'Găng Kẻ Đào Mộ'], ['Bàn Tay Kẻ Treo Cổ', 'Móng Của Bầy Quạ', 'Đôi Tay Nặn Ra Xương']),
        ('boots', ['Giày Tang', 'Ủng Bùn Mộ', 'Giày Ống Xương', 'Ủng Kẻ Gác Đêm'], ['Bước Chân Không Bóng', 'Ủng Người Đưa Tang', 'Bước Qua Cõi Âm']),
    ],
    'trinkets': [
        ('offhand', ['Sách Da Người', 'Đèn Hồn', 'Sọ Tế', 'Lư Hương Tang'], ['Kinh Không Lời', 'Đèn Của Người Lái Đò', 'Sổ Sinh Tử']),
        ('amulet', ['Bùa Răng', 'Dây Chuyền Hồn', 'Mề Đay Tang', 'Chuỗi Đốt Sống'], ['Trái Tim Hóa Đá', 'Tiếng Khóc Bị Nhốt', 'Linh Hồn Của Malgrath']),
        ('ring', ['Nhẫn Ấn', 'Nhẫn Đốt Ngón', 'Vòng Huyết Thạch', 'Nhẫn Tang Lễ'], ['Con Mắt Vực Thẳm', 'Lời Thề Máu', 'Vòng Tròn Cuối Cùng']),
        ('gem', [], ['gem-ruby', 'gem-sapphire', 'gem-emerald', 'gem-topaz', 'gem-onyx']),
        ('mat', [], ['mat-bone', 'mat-cloth', 'mat-steel', 'mat-soul']),
    ],
    'arms': [
        ('weapon', ['Lưỡi Hái', 'Liềm Xương', 'Quyền Trượng Sọ', 'Đại Hái'], ['Lời Nguyền Của Malgrath', 'Vầng Trăng Tàn', 'Nguyệt Thực, Lưỡi Hái Đầu Tiên']),
        ('weapon', ['Rìu Chiến', 'Rìu Hai Lưỡi', 'Búa Phá Cổng', 'Đại Phủ'], ['Răng Hàm Của Núi', 'Góa Phụ Phương Bắc', 'Vết Nứt Đầu Tiên, Rìu Chẻ Trời']),
        ('weapon', ['Trượng Pha Lê', 'Trượng Tro', 'Quyền Trượng Bão', 'Gậy Tiên Tri'], ['Kẻ Đếm Mùa Đông', 'Que Diêm Cuối Cùng', 'Ba Lời Đầu Tiên']),
        ('weapon', ['Trường Kiếm', 'Chùy Thánh', 'Kiếm Hành Lễ', 'Búa Phán Quyết'], ['Lời Thề Của Aldric', 'Chuông Sớm', 'Bình Minh, Cây Chùy Đầu Tiên']),
        ('weapon', ['Cung Săn', 'Cung Xương', 'Trường Cung', 'Cung Trận'], ['Tiếng Khóc Của Rừng', 'Đường Chân Trời', 'Khởi Nguyên, Cây Cung Bắn Rơi Vì Sao']),
    ],
    'relics': [
        ('weapon', [], ['Đại Hái Canh Mộ', 'Lưỡi Hái Huyết Nguyệt', 'Cột Sống Malgrath']),
        ('offhand', [], ['Tù Và Không Tiếng', 'Ống Tủy Đông', 'Bọc Trứng Chưa Nở', 'Chuông Nguyện Câm', 'Đèn Hiệu Cầu Tàu Số Chín']),
        ('helm', [], ['Mũ Trụ Quân Đoàn', 'Mặt Nạ Sương Cốt', 'Vương Miện Chúa Tể Hài Cốt', 'Mặt Nạ Khóc Của Isolde', 'Mũ Ba Góc Của Vorr']),
        ('armor', [], ['Áo Choàng Canh Mộ', 'Huyết Bào', 'Lõi Lò Nung', 'Áo Tơi Người Chèo']),
        ('gloves', [], ['Găng Người Cầm Cờ', 'Vuốt Tủy Lạnh', 'Nắm Đấm Than Hồng']),
        ('boots', [], ['Ủng Hành Quân Đêm', 'Giày Băng Mộ']),
        ('amulet', [], ['Thẻ Bài Vô Danh', 'Đốt Sống Buốt', 'Dây Rốn Đầm Lầy', 'Ba Đồng Dưới Lưỡi']),
        ('ring', [], ['Nhẫn Canh Mộ', 'Mắt Huyết Nguyệt']),
    ],
}


def code(name):
    """Mã hình của một tên món; src/loot/art.js tính cùng một cách."""
    s = unicodedata.normalize('NFD', name.lower().replace('đ', 'd'))
    return re.sub('[^a-z0-9]+', '-', ''.join(c for c in s if not unicodedata.combining(c))).strip('-')


def entries(pack):
    """[(mã, ô đồ)] theo thứ tự ô trong ảnh."""
    return [(code(n), slot) for slot, bases, own in NAMES[pack] for n in [f'{b} {t}' for b in bases for t in TIERS] + own]


def grid_of(n):
    cols = math.ceil(math.sqrt(n))
    return cols, math.ceil(n / cols)


def write_sheet(pack):
    list_ = entries(pack)
    cols, rows = grid_of(len(list_))
    lines = lambda k: ''.join('    ' + ', '.join(f"'{x[k]}'" for x in list_[i:i + 6]) + ',\n' for i in range(0, len(list_), 6))
    with open(f'{ROOT}/src/loot/sheets/{pack}.js', 'w') as f:
        f.write(f"// Tệp sinh tự động bởi tools/blender/props/_items.py, đừng sửa tay.\nexport default {{\n  src: 'items/{pack}.webp', cols: {cols}, rows: {rows},\n  ids: [\n{lines(0)}  ],\n  slots: [\n{lines(1)}  ],\n}};\n")


if __name__ == '__main__':
    for p in NAMES:
        write_sheet(p)
    sys.exit()

# ---------- từ đây cần Blender ----------
import json
import time
import bmesh
import bpy
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
import _kit
from _kit import *
_kit.ONLY = None  # lọc ở item(), theo một phần của mã

PACK = os.path.basename(OUT)[:-4]
TRY = os.environ.get('TRY')  # thư mục xem thử: chụp các món trong ONLY (một phần của mã) vào đó, thêm MESH=1 thì nướng cả lưới vào đó; không đụng tệp của game
assert TRY or not ONLY, 'ONLY chỉ để xem thử: đặt thêm TRY=<thư mục> để không ghi đè tệp của game'
if TRY:
    OUT = os.path.join(TRY, PACK + '.glb')
CELL = 192
# Cạnh dài nhất của món rơi theo ô đồ, xấp xỉ hình dựng bằng code trước đây; gốc tọa độ ở giữa khung bao.
SPAN = {'weapon': 1.45, 'offhand': 0.95, 'helm': 0.7, 'armor': 0.85, 'gloves': 0.65, 'boots': 0.65, 'amulet': 0.75, 'ring': 0.55, 'gem': 0.35, 'mat': 0.4}


# ---------- vật liệu, khối nhỏ dùng chung ----------

def M(name, a, b, kind='flat', **k):
    return material('i_' + name, a, b, kind, grime=0.01, **k)  # chút bẩn đủ bật bóng khe, không bám đất


WOODI = M('wood', (0.2, 0.11, 0.06), (0.07, 0.035, 0.02), 'wood', rough=0.6, edge=(0.5, 0.32, 0.18), wear=0.6, bump=0.01)
GOLDI = M('gold', (0.75, 0.47, 0.15), (0.45, 0.24, 0.06), rough=0.28, metal=1.0, edge=(1, 0.82, 0.45), wear=0.8, bump=0.004, radius=0.012)
IRONI = M('iron', (0.17, 0.165, 0.18), (0.09, 0.085, 0.1), 'metal', rough=0.36, metal=0.9, edge=(0.6, 0.6, 0.64), wear=0.9, bump=0.006, radius=0.012)
RUST = M('rust', (0.2, 0.13, 0.095), (0.12, 0.06, 0.035), 'metal', rough=0.6, metal=0.6, edge=(0.55, 0.42, 0.33), wear=0.8, bump=0.012, radius=0.012)
SILVER = M('silver', (0.5, 0.52, 0.57), (0.28, 0.29, 0.33), rough=0.28, metal=0.95, edge=(0.9, 0.92, 0.97), wear=0.8, bump=0.004, radius=0.012)
BONEI = M('bone', (0.78, 0.68, 0.5), (0.52, 0.4, 0.26), 'bone', rough=0.5, edge=(0.95, 0.88, 0.7), wear=0.5, bump=0.008, radius=0.012, vary=0.25)
LEATHER = M('leather', (0.125, 0.058, 0.032), (0.05, 0.022, 0.014), 'plain', rough=0.55, edge=(0.5, 0.3, 0.17), wear=0.7, bump=0.012, radius=0.014)
CLOTHI = M('cloth', (0.085, 0.055, 0.105), (0.035, 0.022, 0.05), 'cloth', rough=0.9, edge=(0.34, 0.26, 0.38), wear=0.5, bump=0.01, vary=0.2)
RUBY = M('ruby', (0.75, 0.03, 0.03), (0.35, 0.0, 0.01), rough=0.08, wear=0.8, edge=(1, 0.5, 0.4), glow=(0.35, 0.01, 0.01), vary=0.2)
EYE = M('eye', (0.85, 0.72, 0.45), (0.7, 0.35, 0.14), rough=0.12, wear=0)
IRIS = M('iris', (1, 0.3, 0.03), (0.8, 0.1, 0.0), rough=0.1, wear=0, glow=(1.0, 0.24, 0.02))


def ring(c, r, t, mat, rot=(0, 0, 0), seg=40, n=10, sq=1.0, flat=1.0):
    """Vòng dày t quanh trục Y; sq kéo dày theo Y, flat bóp dẹt theo Z."""
    return lathe([(r + math.cos(i / n * 2 * PI) * t, math.sin(i / n * 2 * PI) * t * sq) for i in range(n + 1)], mat, c, seg, rot, caps=(False, False), squash=flat)


def gem(c, r, h, mat, seg=6, rot=(0, 0, 0)):
    return lathe([(0.002, -h), (r, -h * 0.25), (r * 0.92, h * 0.25), (0.002, h)], mat, c, seg, rot, caps=(False, False))


def spike(a, b, c, r, mat, seg=7):
    return tube([a, b, c], [r, r * 0.72, r * 0.08], mat, seg=seg, n=7)


def wrap(p0, p1, r, mat, turns, t, flat=1.0, lean=0.12):
    """Dây quấn từ p0 tới p1; r là số hoặc hàm theo 0..1."""
    p0, p1 = V(p0), V(p1)
    return [ring(p0.lerp(p1, i / turns), r(i / turns) if callable(r) else r, t, mat, rot=(ri(-lean, lean), 0, ri(-lean, lean)), seg=18, n=6, flat=flat) for i in range(turns + 1)]


def both(fn):
    """fn(1) và fn(-1): hai bên trái phải."""
    return [p for s in (1, -1) for p in fn(s)]


CREAM = M('cream', (0.62, 0.54, 0.4), (0.4, 0.32, 0.22), 'cloth', rough=0.92, edge=(0.85, 0.78, 0.62), wear=0.4, bump=0.012, vary=0.25)
GRAVE = M('grave', (0.06, 0.12, 0.105), (0.025, 0.055, 0.05), 'cloth', rough=0.88, edge=(0.25, 0.4, 0.34), wear=0.5, bump=0.01, vary=0.2)
HIDE = M('hide', (0.42, 0.26, 0.17), (0.24, 0.13, 0.085), 'plain', rough=0.6, edge=(0.7, 0.5, 0.36), wear=0.6, bump=0.014, vary=0.25)
GODHIDE = M('godhide', (0.5, 0.42, 0.44), (0.28, 0.2, 0.25), 'plain', rough=0.45, edge=(0.85, 0.75, 0.7), wear=0.6, bump=0.012, vary=0.2)
MUD = M('mud', (0.15, 0.115, 0.06), (0.07, 0.055, 0.03), 'plain', rough=0.75, edge=(0.34, 0.28, 0.17), wear=0.5, bump=0.03, vary=0.3)
BLACK = M('black', (0.045, 0.042, 0.055), (0.018, 0.017, 0.024), 'plain', rough=0.38, edge=(0.3, 0.29, 0.36), wear=0.8, bump=0.008, radius=0.014)
NIGHT = M('night', (0.06, 0.045, 0.1), (0.025, 0.02, 0.05), rough=0.24, metal=0.85, edge=(0.6, 0.48, 0.95), wear=1.0, bump=0.004, radius=0.016)
CORD = M('cord', (0.5, 0.37, 0.2), (0.27, 0.18, 0.09), 'straw', rough=0.9, edge=(0.7, 0.56, 0.35), wear=0.4, bump=0.012)
VIOLET = M('violet', (0.5, 0.12, 0.95), (0.3, 0.05, 0.7), rough=0.1, wear=0.8, edge=(0.9, 0.7, 1), glow=(0.3, 0.05, 0.65))
SOUL = M('soul', (0.25, 0.95, 0.65), (0.08, 0.6, 0.45), rough=0.3, wear=0.6, edge=(0.85, 1, 0.92), glow=(0.06, 0.5, 0.3), vary=0.3)
GHOST = M('ghost', (0.6, 0.72, 0.85), (0.36, 0.46, 0.62), 'cloth', rough=0.8, edge=(0.95, 0.98, 1), wear=0.6, bump=0.008, glow=(0.03, 0.05, 0.09))
WOUND = M('wound', (1.0, 0.25, 0.08), (0.8, 0.05, 0.05), rough=0.2, wear=0, glow=(0.95, 0.16, 0.03))


def skull(c, s, tris=600, **k):
    return at(skull_piece((0, 0, 0), s, tris=tris, mat=BONEI, **k), c)


def round_(n, fn, turn=0.0):
    """fn(cos, sin, i) quanh trục Y, i = 0 ở mặt trước."""
    out = []
    for i in range(n):
        a = i / n * 2 * PI + PI / 2 + turn
        p = fn(math.cos(a), math.sin(a), i)
        out += p if isinstance(p, list) else [p]
    return out


def bone(a, b, r, mat=BONEI, up=(0, 0, 1)):
    """Xương ống hai đầu phình."""
    a, b = V(a), V(b)
    side = (b - a).cross(V(up)).normalized() * r * 0.75
    return [tube([a, a.lerp(b, 0.5), b], [r, r * 0.7, r], mat, seg=8, n=6)] + [ball(p + side * k, r * 1.25, mat, 8, 6) for p in (a, b) for k in (1, -1)]


def bigskull(s=0.5, jaw=True):
    """Sọ lớn làm mặt nạ: hốc mắt sâu, gò má, hai hàng răng; s là nửa bề cao."""
    e = lambda p, q: ball(V(p) * s, tuple(x * s for x in q), BONEI, seg=16, rings=10)
    core = [e((0, 0.26, -0.1), (0.64, 0.62, 0.76)), e((0, -0.1, 0.3), (0.44, 0.42, 0.36)), e((0, 0.24, 0.47), (0.5, 0.12, 0.2)), e((0, -0.4, 0.42), (0.27, 0.16, 0.22))]
    core += both(lambda k: [e((k * 0.4, -0.12, 0.34), (0.17, 0.12, 0.26)), e((k * 0.23, 0.23, 0.56), (0.24, 0.09, 0.13))])
    if jaw:
        core += [e((0, -0.86, 0.38), (0.25, 0.12, 0.22))] + both(lambda k: [tube([V(p) * s for p in ((k * 0.42, -0.2, 0.1), (k * 0.4, -0.62, 0.14), (k * 0.2, -0.86, 0.4))], [0.09 * s, 0.1 * s, 0.1 * s], BONEI)])
    cut = both(lambda k: [e((k * 0.235, 0.03, 0.72), (0.185, 0.17, 0.42)), e((k * 0.42, -0.42, 0.42), (0.13, 0.17, 0.3))]) + [e((0, -0.22, 0.85), (0.085, 0.13, 0.3))]
    o = [sculpt(core, BONEI, voxel=0.05 * s, smooth=2, tris=3600, cut=cut), e((0, 0.0, 0.12), (0.4, 0.36, 0.34))]
    o[1].mat = VOID
    for y, h in ((-0.56, 0.13), (-0.72, 0.11)) if jaw else ((-0.56, 0.15),):
        o += [box(V((x * 0.085, y, 0.6 - 0.02 * x * x)) * s, (0.075 * s, h * s, 0.09 * s), BONEI, (0, x * 0.16, 0), j=0.004, b=0.008) for x in range(-2, 3)]
    return o


def folds(y, r, mat, n=3):
    """Vải quấn cổ."""
    return [ring((0, y - i * 0.055, 0), r + i * 0.035, 0.045, mat, (0.12, i, 0.05 * (-1) ** i), 36, 8, 0.8) for i in range(n)]


def band(r, h, mat, trim, seg=48):
    """Vành vương miện."""
    return [lathe([(r - 0.04, -h), (r, -h + 0.01), (r - 0.02, 0), (r, h - 0.01), (r - 0.04, h), (r - 0.06, 0), (r - 0.04, -h)], mat, seg=seg, caps=(False, False))] + ([ring((0, y, 0), r, 0.02, trim, seg=seg) for y in (-h, h)] if trim else [])


def stitch(a, b, n, w=0.05, mat=CORD):
    """Đường khâu chữ thập dọc từ a tới b."""
    a, b = V(a), V(b)
    side = (b - a).cross(V((0, 0, 1))).normalized() * w
    return [tube([a, a.lerp(b, 0.5), b], [0.012] * 3, VOID, seg=5)] + [tube([p - side + d, p + V((0, 0, 0.02)), p + side - d], [0.013] * 3, mat, seg=5, n=4) for i in range(n) for p in [a.lerp(b, (i + 0.5) / n)] for d in [(b - a).normalized() * ri(-0.02, 0.02)]]


# ---------- thân áo ----------

def torso(mat, w=1.0, hem=-0.62):
    return [lathe([(0.27 * w, hem), (0.265 * w, -0.5), (0.25 * w, -0.3), (0.3 * w, -0.05), (0.345 * w, 0.18), (0.33 * w, 0.34), (0.2 * w, 0.44), (0.14 * w, 0.47)], mat, seg=36, squash=0.66, caps=(True, False)), ball((0, 0.43, 0), (0.13 * w, 0.05, 0.09), VOID, 16, 8)]


def plates(s, n, mats, w=0.17, tilt=0.35, x=0.36):
    """Tấm vai xếp lớp."""
    return [ball((s * (x + k * 0.06), 0.35 - k * 0.09, 0), (w - k * 0.012, 0.075, w * 1.12 - k * 0.015), mats[min(k, len(mats) - 1)], 18, 10, (0, 0, -s * (tilt + k * 0.22))) for k in range(n)]


def skirt(mat, y=-0.6, n=9, h=0.34, r=0.29, ragged=0.0):
    out = []
    for i in range(n):
        a, k = (i / (n - 1) - 0.5) * 2.6, h * (1 + ragged * ri(-1, 1))
        out.append(box((math.sin(a) * r, y + (h - k) / 2, math.cos(a) * r * 0.69), (0.94 / n, k, 0.022), mat, (0, a, 0), j=0.008, b=0.008))
    return out


def belt(y=-0.38, w=1.0, mat=LEATHER):
    return [lathe([(0.285 * w, y - 0.04), (0.3 * w, y), (0.29 * w, y + 0.05)], mat, seg=36, squash=0.7, caps=(False, False))]


def drape(ys, rs, mat, gap=0.35, fold=0.07, n=11, ragged=0.0, squash=0.68):
    """Áo choàng: tấm vải bọc quanh, hở phía trước gap radian mỗi bên; ys, rs từ gấu lên cổ."""
    def f(u, v):
        a = (u - 0.5) * 2 * (PI - gap)
        r = lib.lerp_list(rs, v) * (1 + fold * math.sin(a * n + v * 2) * (1 - v) + fold * 0.4 * math.sin(a * 5))
        return V((math.sin(a) * r, lib.lerp_list(ys, v) - ragged * (1 - v) ** 5 * abs(math.sin(a * 4.3 + 1)) * (1 + 0.6 * math.sin(a * 11)), -math.cos(a) * r * squash))
    return f, [sheet(90, 22, f, mat, thick=0.026, loc=lambda u, v: (v, u * 3, 0))]


def edges(f, r, mat):
    return [tube([f(e, i / 12) + V((0, 0, 0.012)) for i in range(13)], [r] * 13, mat, seg=6, n=30) for e in (0, 1)]


# ---------- bàn tay: một chiếc, ngón chĩa lên, mu bàn tay ra trước ----------

ROOTS = [(-0.165, 0.2, 0.36), (-0.058, 0.245, 0.43), (0.05, 0.235, 0.4), (0.15, 0.18, 0.31)]  # chân ngón: x, y, dài; ngón cái riêng


def fingers(long=1.0, spread=1.0, curl=0.08):
    """Đường tim năm ngón: [[gốc, giữa, đầu]], ngón cái cuối cùng."""
    out = []
    for x, y, n in ROOTS:
        a, n = x * 1.5 * spread, n * long
        out.append([V((x, y, 0)), V((x + math.sin(a) * n * 0.5, y + math.cos(a) * n * 0.5, curl * 0.7)), V((x + math.sin(a) * n, y + math.cos(a) * n * (1 - curl), curl * 0.4))])
    out.append([V((0.15, -0.12, 0.03)), V((0.3 + 0.03 * spread, 0.02, 0.08)), V((0.35 + 0.05 * spread, 0.2 * long, 0.06))])
    return out


def glove(mat, r=0.06, long=1.0, spread=1.0, curl=0.08, tip=0.8, tris=2200):
    """Bàn tay liền khối bọc da hay vải."""
    parts = [ball((-0.005, 0.03, 0), (0.215, 0.27, 0.095), mat, 18, 12), tube([(0, -0.1, 0), (0, -0.25, 0), (0, -0.36, 0)], [0.15, 0.125, 0.135], mat, seg=14, n=6, flat=0.7)]
    for i, f in enumerate(fingers(long, spread, curl)):
        k = r * (1.18 if i == 4 else 1)
        parts += [tube(f, [k * 1.05, k, k * tip], mat, seg=10, n=8), ball(f[2], k * tip, mat, 10, 8)]
    return [sculpt(parts, mat, voxel=0.018, smooth=3, tris=tris)]


def skeleton_hand(long=1.0, spread=1.0, curl=0.08, r=0.036):
    """Bàn tay xương: đốt ngón rời, năm xương bàn."""
    o = []
    for f in fingers(long, spread, curl):
        wrist = V((f[0].x * 0.35, -0.24, 0))
        o += bone(wrist, f[0], r * 0.95) + bone(f[0], f[1], r) + bone(f[1], f[2], r * 0.85)
    return o + [ball((x, -0.27, 0.01), (0.05, 0.045, 0.05), BONEI, 8, 6) for x in (-0.075, 0, 0.075)]


def cuff(y0, y1, r0, r1, mat, trim=None, flat=0.72, seg=30):
    """Ống tay từ y0 (cổ tay) xuống y1 (miệng ống, ở dưới)."""
    o = [lathe([(r1 * 0.9, y1 + 0.02), (r1, y1), ((r0 + r1) / 2 * 0.97, (y0 + y1) / 2), (r0, y0), (r0 * 0.9, y0 + 0.02)], mat, seg=seg, squash=flat, caps=(True, True))]
    return o + ([ring((0, y, 0), q, 0.022, trim, seg=seg, n=7, flat=flat) for y, q in ((y1, r1), (y0, r0))] if trim else [])


def claws(tips, size, mat, r=0.05, up=0.35, bend=0.5):
    """Vuốt cong nối tiếp đầu ngón."""
    o = []
    for f in tips:
        d = (f[2] - f[1]).normalized()
        o.append(spike(f[2] - d * 0.03, f[2] + d * size * 0.55 + V((0, 0, size * up)), f[2] + d * size + V((0, 0, -size * bend * 0.3)) + V((-d.y, d.x, 0)) * size * bend * (-1 if d.x > 0 else 1) * -0.4, r, mat))
    return o


# ---------- giày: một đôi, mũi hướng +Z ----------

def boot(mat, h=0.7, r=0.13, top=0.16, foot=0.34, toe=0.0, w=0.105, tris=1500, heel=0.0):
    """Một chiếc: ống cao h, bán kính cổ chân r, miệng top; toe vểnh mũi; heel nâng gót."""
    parts = [tube([(0, 0.12 + heel, -0.05), (0, 0.12 + (h - 0.12) * 0.45, -0.05), (0, h, -0.06)], [r, r * 1.02, top], mat, seg=16, n=10), ball((0, 0.1 + heel, -0.06), (w * 1.12, 0.12, 0.14), mat, 14, 10)]
    parts.append(tube([(0, 0.13 + heel * 0.7, -0.02), (0, 0.095 + heel * 0.2, foot * 0.55), (0, 0.075, foot)], [w * 1.15, w * 1.1, w * 0.82], mat, seg=14, n=8, flat=0.8))
    parts.append(ball((0, 0.075, foot), (w * 0.85, 0.07, 0.09), mat, 12, 8))
    if toe:
        parts.append(tube([(0, 0.07, foot), (0, 0.09 + toe * 0.2, foot + 0.16), (0, 0.09 + toe, foot + 0.16 + toe * 0.25)], [w * 0.72, w * 0.45, 0.012], mat, seg=10, n=8))
    o = [sculpt(parts, mat, voxel=0.02, smooth=3, tris=tris)]
    # đế dẹt: ống bóp theo X nên dựng nghiêng rồi xoay nằm xuống
    o += [tube([(0, 0, -0.17), (0, 0, foot * 0.4), (0, 0, foot + 0.05)], [w * 0.95, w * 1.08, w * 0.7], BLACK, seg=12, n=8, flat=0.42).move(lambda v: (-v.y, v.x + 0.025, v.z))]
    if heel:
        o.append(box((0, heel / 2 + 0.01, -0.1), (w * 1.6, heel + 0.05, 0.14), BLACK, b=0.02))
    return o + [ball((0, h + 0.004, -0.06), (top * 0.88, 0.02, top * 0.88), VOID, 16, 6), ring((0, h, -0.06), top * 0.96, 0.022, mat, seg=26, n=8)]


def pair(build, gap=0.19, step=0.16):
    """build(s) dựng chiếc bên s; chiếc trong lùi lại để thấy cả hai."""
    return at(build(1), (gap, 0, step / 2), yaw=0.06) + at(build(-1), (-gap, 0, -step / 2), yaw=-0.06)


def hoop(y, r, mat, t=0.024, **k):
    """Đai quanh ống giày."""
    return ring((0, y, -0.055), r, t, mat, seg=26, n=7, **k)


def buckle(y, r, mat, side=0.0):
    return [hoop(y, r, LEATHER, 0.022, sq=1.6), box((side, y, r - 0.03), (0.09, 0.085, 0.04), mat, b=0.012)]


SHOE = dict(view=(0.22, 0.85, 0))  # góc chụp chung của giày


# ---------- dựng món ----------

ITEMS = {}  # mã -> (lưới nét, ô đồ, góc chụp, số tam giác khi rơi)
SLOT = dict(entries(PACK))


def item(name, build, view=(0, 0, 0), roll=0.0, tris=380):
    """build() -> các khối; view là góc xoay (x, y, z) khi chụp, roll xoay trên mặt ảnh."""
    c = code(name)
    assert c in SLOT, f'«{name}» không có trong gói {PACK}'
    if ONLY and not any(k in c for k in ONLY.split(',')):
        return
    rng.seed(c)  # dựng riêng một món hay cả gói đều ra cùng một hình
    add('net_' + c, build())
    outward(PROPS[-1][0].data)
    ITEMS[c] = (PROPS.pop()[0], SLOT[c], (view, roll), tris)


def outward(me, close=False):
    """Quay mọi mặt ra ngoài (khối cầu của lib quay vào trong, nướng sẽ ra đen); close: bịt lỗ, vì gộp khối làm mất hẳn mặt hở."""
    b = bmesh.new()
    b.from_mesh(me)
    if close:
        bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5)
        bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary], sides=0)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(me)
    b.free()


def tiers(base, build, **k):
    """Ba bậc của một loại: build(bậc 0..2)."""
    for t, tail in enumerate(TIERS):
        item(f'{base} {tail}', lambda: build(t), **k)


def output(m):
    return next(x for x in m.node_tree.nodes if x.type == 'OUTPUT_MATERIAL').inputs['Surface']


def bsdf(m):
    return next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')


def studio():
    """Đèn, máy quay và nối màu thủ tục vào BSDF để chụp thẳng, chưa cần nướng."""
    s = bpy.context.scene
    for m in {m for o, *_ in ITEMS.values() for m in o.data.materials}:
        b, p = bsdf(m), lib.PASSES[m.name]
        for n in m.node_tree.nodes:
            if n.type == 'AMBIENT_OCCLUSION':
                n.only_local = True  # lưới rơi nằm trùng chỗ khi nướng, không được che tối lưới nét
        for key, sock in (('color', 'Base Color'), ('rough', 'Roughness'), ('metal', 'Metallic'), ('glow', 'Emission Color')):
            v, i = p[key], b.inputs[sock]
            if hasattr(v, 'node'):
                m.node_tree.links.new(v, i)
            else:
                i.default_value = v[0] if key == 'metal' else v
        b.inputs['Emission Strength'].default_value = 1.0
    for loc, power, size, color in (((-2.2, -2.6, 3.0), 210, 1.3, (1, 0.9, 0.76)), ((2.8, 1.4, 1.6), 260, 1.0, (0.5, 0.68, 1)), ((2.0, -3, -0.6), 40, 2.5, (1, 0.75, 0.6)), ((-2.4, 2, 0.4), 120, 1.0, (1, 0.7, 0.45))):
        l = bpy.data.lights.new('l', 'AREA')
        l.energy, l.size, l.color = power, size, color
        o = bpy.data.objects.new('l', l)
        bpy.context.collection.objects.link(o)
        o.location, o.rotation_euler = loc, (-V(loc)).to_track_quat('-Z', 'Y').to_euler()
    w = s.world = bpy.data.worlds.new('w')
    w.use_nodes = True
    bg = next(x for x in w.node_tree.nodes if x.type == 'BACKGROUND')
    bg.inputs[0].default_value, bg.inputs[1].default_value = (0.32, 0.34, 0.42, 1), 0.55
    cam = s.camera = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    bpy.context.collection.objects.link(cam)
    cam.data.type, cam.location, cam.rotation_euler = 'ORTHO', (0, -6, 0), (PI / 2, 0, 0)
    r = s.render
    r.resolution_x = r.resolution_y = CELL
    r.film_transparent = True
    r.image_settings.file_format, r.image_settings.color_mode = 'PNG', 'RGBA'
    s.cycles.samples, s.cycles.use_denoising = 40, True
    s.view_settings.view_transform, s.view_settings.look, s.view_settings.exposure = 'Standard', 'None', 0.25


C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))


def shoot(folder):
    """Chụp từng món vừa khung; trả {mã: ảnh RGBA, dòng đầu ở trên}."""
    s, out = bpy.context.scene, {}
    os.makedirs(folder, exist_ok=True)
    for o, *_ in ITEMS.values():
        o.hide_render = True
    for c, (o, _, ((x, y, z), roll), _) in ITEMS.items():
        o.hide_render = False
        o.matrix_world = (C @ R(0, 0, roll) @ R(x, y, z) @ C.transposed()).to_4x4()
        v = np.array([o.matrix_world @ p.co for p in o.data.vertices])
        lo, hi = v.min(0), v.max(0)
        s.camera.location.x, s.camera.location.z = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2
        s.camera.data.ortho_scale = max(hi[0] - lo[0], hi[2] - lo[2]) * 1.05
        s.render.filepath = f'{folder}/{c}.png'
        bpy.ops.render.render(write_still=True)
        o.hide_render = True
        o.matrix_world = Matrix()
        img = bpy.data.images.load(s.render.filepath)
        px = np.empty(CELL * CELL * 4, np.float32)
        img.pixels.foreach_get(px)
        bpy.data.images.remove(img)
        out[c] = px.reshape(CELL, CELL, 4)[::-1]
    return out


def mask(px):
    """Bóng 32×32 canh giữa, phóng vừa khung giữ tỉ lệ; 256 chữ số hex, dòng trên trước."""
    a = px[:, :, 3] > 0.5
    big = np.pad(a, CELL)
    ys, xs = (np.where(big.any(k))[0] for k in (1, 0))
    box_ = np.array([ys[0], ys[-1] + 1, xs[0], xs[-1] + 1], float)
    for _ in range(4):  # nét mảnh ở rìa rụng khi thu nhỏ: canh lại theo chính phần còn thấy
        side = max(box_[1] - box_[0], box_[3] - box_[2])
        y0, x0 = (box_[0] + box_[1] - side) / 2, (box_[2] + box_[3] - side) / 2
        step = (np.arange(128) + 0.5) / 128 * side
        bits = big[np.ix_((y0 + step).astype(int), (x0 + step).astype(int))].reshape(32, 4, 32, 4).mean((1, 3)) >= 0.5
        ys, xs = np.where(bits.any(1))[0], np.where(bits.any(0))[0]
        box_ = np.array([y0 + ys[0] * side / 32, y0 + (ys[-1] + 1) * side / 32, x0 + xs[0] * side / 32, x0 + (xs[-1] + 1) * side / 32])
    return np.packbits(bits).tobytes().hex()


def closest(masks_):
    """Các cặp cùng ô đồ, giống nhau nhất trước, kể cả với món đã ghi bóng ở mọi gói: [(tỉ lệ lệch, a, b)]."""
    slots, saved = {c: s for p in NAMES for c, s in entries(p)}, {}
    for p in NAMES:
        path = f'{ROOT}/tools/blender/masks/{p}.json'
        if os.path.exists(path):
            saved.update(json.load(open(path)))
    bits, out = {c: int(m, 16) for c, m in {**saved, **masks_}.items()}, []
    order = [*masks_, *(c for c in bits if c not in masks_)]
    for i, a in enumerate(masks_):
        for b in order[i + 1:]:
            if slots[a] == slots[b]:
                out.append(((bits[a] ^ bits[b]).bit_count() / (bits[a] | bits[b]).bit_count(), a, b))
    return sorted(out)


def lighten(c):
    """Lưới rơi: gộp mọi khối thành một da liền rồi giảm tam giác."""
    high, _, _, tris = ITEMS[c]
    o = bpy.data.objects.new('item_' + c, high.data.copy())
    bpy.context.collection.objects.link(o)
    outward(o.data, close=True)
    m = o.modifiers.new('r', 'REMESH')
    m.mode, m.voxel_size = 'VOXEL', max(high.dimensions) / 110
    dg = bpy.context.evaluated_depsgraph_get()
    n = sum(len(p.vertices) - 2 for p in o.evaluated_get(dg).data.polygons)
    m = o.modifiers.new('d', 'DECIMATE')
    m.ratio = tris / n
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    o.modifiers.clear()
    me.validate()
    o.data = me
    me.materials.clear()
    me.materials.append(BLANK)
    lib.sharpen(o, 60)
    return o


BLANK = bpy.data.materials.new('blank')
BLANK.use_nodes = True


def bake_drops():
    """Nướng màu từ lưới nét xuống lưới rơi, mỗi lượt cho cả gói; các món xếp cách nhau để không dính bóng sang nhau."""
    s = bpy.context.scene
    lows = []
    for i, (c, (high, *_)) in enumerate(ITEMS.items()):
        low = lighten(c)
        low.location = high.location = (i % 8 * 5, i // 8 * 5, 0)
        high.hide_render = False
        lows.append(low)
    PROPS[:] = [(o, 1 / max(o.dimensions), None) for o in lows]  # món nào cũng được phần vân như nhau
    unwrap()
    bpy.ops.object.select_all(action='DESELECT')
    for o in lows:
        o.select_set(True)
    bpy.context.view_layer.objects.active = lows[0]
    bpy.ops.object.duplicate()
    bpy.ops.object.join()
    target = bpy.context.view_layer.objects.active
    for o in lows:
        o.hide_render = True
    for o, *_ in ITEMS.values():
        o.select_set(True)
    s.cycles.samples, s.render.bake.margin = 14, 4
    images, mats = {}, {m for o, *_ in ITEMS.values() for m in o.data.materials}
    slot = BLANK.node_tree.nodes.new('ShaderNodeTexImage')
    BLANK.node_tree.nodes.active = slot
    for kind in ('color', 'rough', 'metal', 'glow', 'normal'):
        img = images[kind] = slot.image = bpy.data.images.new(kind, SIZE, SIZE)
        img.colorspace_settings.name = 'sRGB' if kind in ('color', 'glow') else 'Non-Color'
        for m in mats:
            src = bsdf(m).outputs[0]
            if kind != 'normal':
                em, val = m.node_tree.nodes.new('ShaderNodeEmission'), lib.PASSES[m.name][kind]
                if hasattr(val, 'node'):
                    m.node_tree.links.new(val, em.inputs['Color'])
                else:
                    em.inputs['Color'].default_value = val
                src = em.outputs[0]
            m.node_tree.links.new(src, output(m))
        bpy.ops.object.bake(type='NORMAL' if kind == 'normal' else 'EMIT', use_clear=True, use_selected_to_active=True, cage_extrusion=0.06, max_ray_distance=0.16)
        print('NƯỚNG', kind, flush=True)
    for o in [target] + [o for o, *_ in ITEMS.values()] + [o for o in bpy.data.objects if o.type in ('LIGHT', 'CAMERA')]:
        bpy.data.objects.remove(o)
    for o, (_, slot_, _, _) in zip(lows, list(ITEMS.values())):
        v = np.array([p.co for p in o.data.vertices])
        lo, hi = v.min(0), v.max(0)
        o.location, o.hide_render = (0, 0, 0), False
        o.data.transform(Matrix.Scale(SPAN[slot_] / float((hi - lo).max()), 4) @ Matrix.Translation(-V((lo + hi) / 2)))
    return lows, images


def finish_items():
    """Chụp, ghi ảnh gói và bóng; rồi nướng lưới rơi thành GLB."""
    t0 = time.time()
    studio()
    photos = shoot(TRY or os.path.join(bpy.app.tempdir, 'anh'))
    masks_ = {c: mask(p) for c, p in photos.items()}
    print('CHỤP', len(photos), 'món', round(time.time() - t0), 's')
    for k, a, b in closest(masks_)[:12]:
        print(f'  LỆCH {k * 100:.1f}% {a} | {b}')
    if TRY and not os.environ.get('MESH'):
        return
    if not TRY:
        assert list(ITEMS) == list(SLOT), f'thiếu hoặc sai thứ tự: {set(SLOT) - set(ITEMS)}'
        cols, rows = grid_of(len(SLOT))
        page = np.zeros((rows * CELL, cols * CELL, 4), np.float32)
        for i, c in enumerate(SLOT):
            y, x = i // cols * CELL, i % cols * CELL
            page[y:y + CELL, x:x + CELL] = photos[c]
        img = bpy.data.images.new('page', cols * CELL, rows * CELL, alpha=True)
        img.pixels.foreach_set(page[::-1].ravel())
        img.file_format = 'WEBP'
        img.save(filepath=f'{ROOT}/public/items/{PACK}.webp', quality=86)
        with open(f'{ROOT}/tools/blender/masks/{PACK}.json', 'w') as f:
            f.write(json.dumps(masks_, indent=0) + '\n')
        write_sheet(PACK)
    lows, images = bake_drops()
    n = [sum(len(p.vertices) - 2 for p in o.data.polygons) for o in lows]
    print('TAM GIÁC tối đa', max(n), 'trung bình', round(sum(n) / len(n)))
    lib.pack_atlas(lows, images)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_image_format='WEBP', export_image_quality=82,
                              export_tangents=False, export_extras=False, export_cameras=False, export_lights=False, export_attributes=False)
    pack(OUT)
    shrink(OUT)
    print('XONG', OUT, os.path.getsize(OUT) // 1024, 'KB', round(time.time() - t0), 's')
