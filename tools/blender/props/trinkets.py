"""Gói trinkets: đồ tay trái, dây chuyền, nhẫn, ngọc, nguyên liệu. Mỗi loại một hàm nhận bậc 0..2, bậc cao đổi khối chứ không chỉ đổi màu; tên riêng thì hàm riêng."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from _items import *


def tint(hex_, k=1.0):
    """Mã màu của game ra màu tuyến tính của Blender, nhân độ sáng k."""
    return tuple(min(1, k * (int(hex_[i:i + 2], 16) / 255) ** 2.2) for i in (1, 3, 5))


def crystal(name, hex_, glow=0.06):
    body = tuple(c ** 1.35 for c in tint(hex_))  # đậm hơn mã màu một chút, bù phần ánh trắng của đèn
    return M(name, body, tuple(0.88 * c for c in body), rough=0.08, wear=1.0, edge=tuple(0.5 + 0.5 * c for c in tint(hex_)), glow=tint(hex_, glow), vary=1.3, bump=0.001, radius=0.012)


def facets(p):
    """Tách mỗi mặt thành một chóp kín về tâm, để mỗi giác đậm nhạt khác nhau như đá cắt."""
    mid = sum(p.v, V()) / len(p.v)
    return [Piece([p.v[i] for i in f] + [mid], [tuple(range(len(f)))] + [(k, len(f), (k + 1) % len(f)) for k in range(len(f))], p.mat) for f in p.f]


WHITE = M('white', (0.95, 0.94, 0.9), (0.84, 0.82, 0.77), 'plain', rough=0.9, edge=(1, 1, 1), wear=0.4, bump=0.003, vary=0.06, glow=(0.05, 0.05, 0.05))
PAGE = M('page', (0.86, 0.8, 0.66), (0.72, 0.62, 0.46), 'plain', rough=0.9, edge=(1, 0.97, 0.88), wear=0.4, bump=0.004, vary=0.1)
WAX = M('wax', (0.85, 0.74, 0.52), (0.68, 0.52, 0.32), rough=0.5, edge=(1, 0.92, 0.75), wear=0.4, bump=0.006, vary=0.15)
ROCK = M('rock', (0.33, 0.32, 0.34), (0.17, 0.165, 0.19), 'stone', rough=0.8, edge=(0.66, 0.64, 0.64), wear=0.8, bump=0.02, vary=0.2)
BLOOD = M('blood', (0.42, 0.012, 0.02), (0.16, 0.0, 0.01), rough=0.1, wear=0.8, edge=(1, 0.35, 0.3), glow=(0.14, 0.0, 0.004), vary=0.3)
SMOKE = M('smoke', (0.42, 0.42, 0.5), (0.25, 0.25, 0.32), rough=0.95, edge=(0.7, 0.7, 0.78), wear=0.4, bump=0.006, vary=0.2, glow=(0.03, 0.03, 0.045))
GLASS = M('glass', (0.5, 0.68, 0.8), (0.32, 0.5, 0.66), rough=0.05, wear=1.0, edge=(0.95, 1, 1), glow=(0.03, 0.06, 0.09), vary=0.1, bump=0.001)
TEAR = M('tear', (0.08, 0.42, 1.0), (0.03, 0.2, 0.75), rough=0.06, wear=0.9, edge=(0.8, 0.95, 1), glow=(0.02, 0.14, 0.45), vary=0.1, bump=0.001)
BRONZE = M('bronze', (0.4, 0.2, 0.09), (0.19, 0.1, 0.055), 'metal', rough=0.36, metal=0.9, edge=(0.95, 0.66, 0.38), wear=0.9, bump=0.006, radius=0.012)


def flame(c, h, r, mat=IRIS):
    x, y, z = c
    return tube([(x, y, z), (x + r * 0.3, y + h * 0.3, z), (x - r * 0.25, y + h * 0.65, z), (x + r * 0.1, y + h, z)], [r * 0.6, r, r * 0.55, 0.003], mat, seg=14, n=20)


def candle(x, y, z, h, r=0.055, fire=IRIS):
    return [lathe([(r * 1.35, 0), (r * 1.1, h * 0.15), (r, h * 0.8), (r * 0.85, h)], WAX, (x, y, z), 12, caps=(True, True)), tube([(x + r * 0.9, y + h * 0.9, z + r * 0.4), (x + r * 1.05, y + h * 0.6, z + r * 0.5), (x + r, y + h * 0.35, z + r * 0.5)], [r * 0.2, r * 0.3, r * 0.35], WAX), flame((x, y + h, z), r * 3.6, r * 0.85, fire)]


def horn(s, pts, r, mat=BONEI):
    """Sừng thuôn bên s qua các điểm (x, y, z)."""
    return tube([(s * x, y, z) for x, y, z in pts], [r, r * 0.9, r * 0.65, 0.004], mat, seg=9, n=16)


# ---------- dây, mắt xích ----------

def even(fn, n, closed=True):
    """n điểm cách đều trên đường fn(0..1)."""
    pts = [V(fn(i / 240)) for i in range(241)]
    run = [0.0]
    for a, b in zip(pts, pts[1:]):
        run.append(run[-1] + (b - a).length)
    want = [run[-1] * i / (n if closed else n - 1) for i in range(n)]
    return [pts[min(range(241), key=lambda k: abs(run[k] - w))] for w in want]


def links(pts, mat, t=0.026, closed=True):
    """Xích mắt to nối các điểm, mắt ngửa mắt nghiêng xen kẽ."""
    out = []
    for i, a in enumerate(pts if closed else pts[:-1]):
        b = pts[(i + 1) % len(pts)]
        d = (b - a).normalized()
        up = V((0, 0, 1)) if i % 2 == 0 else d.cross(V((0, 0, 1))).normalized()
        up = (up - d * up.dot(d)).normalized()
        m, long = Matrix((d, up, d.cross(up))).transposed(), (b - a).length / 2 + t * 0.7
        o = ring((0, 0, 0), t * 1.75, t, mat, seg=14, n=6)
        out.append(o.move(lambda v: m @ V((v.x * long / (t * 2.75) * 1.05, v.y, v.z)) + (a + b) / 2))
    return out


def neck(w, bot, top, pinch=0.6, z=-0.05):
    """Đường vòng dây đeo: đáy ở (0, bot), đỉnh ở top, nửa bề ngang w; pinch thắt nhọn phía mặt dây."""
    def f(t):
        a = t * 2 * PI
        return V((w * math.sin(a) * math.sin(a / 2) ** pinch if a < 2 * PI else 0, bot + (top - bot) * (1 - math.cos(a)) / 2, z))
    return f


def cord(f, r, mat=CORD):
    """Dây bện hai tao theo đường f."""
    pts = even(f, 28)
    out = []
    for q in (0, PI):
        p = []
        for i in range(57):
            a, b = pts[(i // 2) % 28], pts[(i // 2 + 1) % 28]
            c, d = (a + b) / 2 if i % 2 else a, (b - a).normalized()
            n = d.cross(V((0, 0, 1)))
            p.append(c + (n * math.cos(i * 0.9 + q) + V((0, 0, 1)) * math.sin(i * 0.9 + q)) * r * 0.6)
        out.append(tube(p, [r, r], mat, seg=6, n=112))
    return out


def bail(y, mat, r=0.06):
    """Khuyên nối mặt dây với dây."""
    return [ring((0, y, 0), r, r * 0.42, mat, (PI / 2, 0.5, 0), 18, 7)]


# ---------- đồ tay trái ----------

def tome(w, h, d, mat, trim, clasp=True):
    """Sách đóng dựng đứng, bìa trước +Z, gáy bên -X."""
    o = [box((0, 0, s * d / 2), (w, h, 0.045), mat, b=0.014) for s in (1, -1)]
    o += [box((0.0, 0, 0), (w * 0.93, h * 0.93, d * 0.9), PAGE, b=0.01), tube([(-w / 2, -h / 2, 0), (-w / 2, 0, 0), (-w / 2, h / 2, 0)], [d * 0.57] * 3, mat, seg=14, n=6, flat=1.0).move(lambda v: (-w / 2 + (v.x + w / 2) * 0.55, v.y, v.z))]
    o += [tube([(-w / 2 + 0.02, y, d * 0.6), (-w / 2 - d * 0.42, y, d * 0.3), (-w / 2 - d * 0.42, y, -d * 0.3), (-w / 2 + 0.02, y, -d * 0.6)], [0.03] * 4, trim, seg=7, n=12) for y in (-h * 0.3, 0, h * 0.3)]
    for y in range(9):  # mép giấy lộ từng tập
        o.append(box((w * 0.466, 0, (y / 8 - 0.5) * d * 0.82), (0.012, h * 0.92, d * 0.045), PAGE, j=0.004))
    return o


def corners(w, h, z, mat, s=0.13):
    out = []
    for x in (1, -1):
        for y in (1, -1):
            out += [box((x * (w / 2 - s / 2 + 0.012), y * (h / 2 - s / 2 + 0.012), z), (s, s, 0.05), mat, b=0.018), ball((x * (w / 2 - s / 2), y * (h / 2 - s / 2), z + 0.03), 0.032, mat, 10, 6)]
    return out


def face(z):
    """Mặt người khâu miệng nổi trên bìa da."""
    o = [ball((0, 0.02, z - 0.02), (0.2, 0.28, 0.09), HIDE, 20, 14), ball((0, 0.12, z + 0.055), (0.17, 0.035, 0.04), HIDE, 14, 8), tube([(0, 0.12, z + 0.06), (0, 0.02, z + 0.1), (0, -0.03, z + 0.09)], [0.025, 0.035, 0.045], HIDE)]
    o += both(lambda s: [ball((s * 0.085, 0.065, z + 0.055), (0.055, 0.03, 0.03), VOID, 12, 8)])
    return o + [tube([(-0.1, -0.13, z + 0.045), (0, -0.115, z + 0.07), (0.1, -0.13, z + 0.045)], [0.014] * 3, VOID)] + [tube([(x, -0.085, z + 0.06), (x + 0.008, -0.125, z + 0.085), (x, -0.165, z + 0.05)], [0.011] * 3, CORD, seg=5, n=5) for x in (-0.075, -0.025, 0.025, 0.075)]


def skinbook(t):
    if t == 0:  # sổ da mỏng khâu vá, buộc dây chéo
        o = tome(0.62, 0.84, 0.13, HIDE, LEATHER) + stitch((-0.2, -0.28, 0.09), (0.02, 0.3, 0.09), 7) + stitch((0.05, -0.1, 0.09), (0.25, 0.02, 0.09), 3)
        o += [box((0.17, 0.25, 0.1), (0.21, 0.23, 0.03), GODHIDE, (0, 0, 0.12), b=0.01)] + [tube([(0.17 + x * 0.075, 0.25 + y * 0.085, 0.112), (0.17 + x * 0.1, 0.25 + y * 0.11, 0.13), (0.17 + x * 0.13, 0.25 + y * 0.14, 0.09)], [0.013] * 3, CORD, seg=5, n=5) for x, y in ((1, 1), (-1, 1), (1, -1), (-1, -1), (0, -1), (-1, 0))]
        return o + [tube([(0.02, -0.41, 0.0), (0.06, -0.5, 0.02), (0.01, -0.62, 0.03)], [0.03, 0.032, 0.012], LEATHER, flat=0.4)]
    if t == 1:  # sách dày góc sắt, mặt người khâu miệng, khóa cài
        o = tome(0.72, 0.92, 0.27, HIDE, IRONI) + corners(0.72, 0.92, 0.15, IRONI) + face(0.16)
        o += [box((0.37, y, 0), (0.06, 0.1, 0.36), LEATHER, b=0.012) for y in (0.2, -0.2)] + [box((0.32, y, 0.18), (0.12, 0.12, 0.05), GOLDI, b=0.015) for y in (0.2, -0.2)]
        return o + [tube([(x, -0.44, 0.02), (x + 0.03, -0.58, 0.04), (x - 0.02, -0.7 + 0.1 * abs(x), 0.05)], [0.04, 0.04, 0.03], BLOOD, flat=0.25) for x in (-0.06, 0.12)]
    # bàn tay xương ôm bìa, gáy gai sống lưng, mắt giữa bìa
    o = tome(0.7, 0.88, 0.25, HIDE, GOLDI) + corners(0.7, 0.88, 0.14, GOLDI, 0.15)
    o += [ball((-0.02, 0.02, 0.15), (0.15, 0.105, 0.09), EYE, 20, 14), ball((-0.02, 0.02, 0.2), (0.07, 0.07, 0.055), IRIS, 16, 10), ball((-0.02, 0.02, 0.245), (0.018, 0.05, 0.02), VOID, 8, 6), ring((-0.02, 0.02, 0.15), 0.16, 0.035, HIDE, (PI / 2, 0, 0), 28, 8, flat=0.75)]
    for y, out in ((0.3, 0.64), (0.09, 0.7), (-0.12, 0.68), (-0.32, 0.6)):
        o += bone((out - 0.12, y * 1.15, -0.02), (0.36, y, 0.2), 0.042) + bone((0.36, y, 0.2), (0.16, y * 0.85, 0.2), 0.036) + [spike((0.17, y * 0.85, 0.2), (0.09, y * 0.8, 0.22), (0.03, y * 0.7, 0.17), 0.036, GOLDI)]
    o += [spike((-0.45, y, 0), (-0.58, y + 0.05, 0), (-0.72 + abs(y) * 0.2, y + 0.16, 0), 0.075, BONEI) for y in (-0.36, -0.12, 0.12, 0.36)]
    return o + both(lambda s: [horn(s, ((0.16, 0.42, 0), (0.22, 0.56, 0), (0.34, 0.64, 0), (0.33, 0.8, 0)), 0.07)])


def lampbody(y0, y1, r, n, mat, trim, belly=1.15, bar=0.03, fire=SOUL):
    """Lồng đèn: n nan to quanh ngọn hồn đặc, đáy và nắp."""
    m = (y0 + y1) / 2
    o = round_(n, lambda c, s, i: tube([(c * r, y0, s * r), (c * r * belly, m, s * r * belly), (c * r, y1, s * r)], [bar] * 3, mat, seg=6, n=8), PI / n)
    h = y1 - y0
    o += [flame((0, y0 + h * 0.02, 0), h * 0.92, r * 0.55, fire), flame((r * 0.42, y0, r * 0.3), h * 0.62, r * 0.26, fire), flame((-r * 0.42, y0, r * 0.25), h * 0.5, r * 0.26, fire)]
    return o + [lathe([(r * 1.12, y - 0.03), (r * 1.2, y), (r * 1.12, y + 0.03)], trim, seg=n * 4 if n > 4 else 4, caps=(True, True), turn=PI / 4 if n == 4 else 0) for y in (y0, y1)]


def soullamp(t):
    if t == 0:  # đèn hộp vuông thấp, quai vòng
        o = lampbody(-0.32, 0.2, 0.3, 4, RUST, RUST, belly=1.0, bar=0.042)
        o += [lathe([(0.38, 0.2), (0.2, 0.36), (0.09, 0.4), (0.09, 0.46)], RUST, seg=4, turn=PI / 4, caps=(True, True)), lathe([(0.37, -0.43), (0.36, -0.33)], RUST, seg=4, turn=PI / 4, caps=(True, True))]
        return o + [tube([(-0.12, 0.42, 0), (-0.17, 0.62, 0), (0, 0.74, 0), (0.17, 0.62, 0), (0.12, 0.42, 0)], [0.032] * 5, IRONI, seg=7, n=18)]
    if t == 1:  # lồng sáu cạnh cao, mái nhọn, chóp rủ
        o = lampbody(-0.34, 0.26, 0.28, 6, IRONI, GOLDI, belly=1.3, bar=0.034)
        o += [lathe([(0.38, 0.27), (0.22, 0.4), (0.12, 0.6), (0.05, 0.68), (0.05, 0.72)], IRONI, seg=6, caps=(True, True)), lathe([(0.01, -0.72), (0.06, -0.6), (0.05, -0.52), (0.19, -0.44), (0.31, -0.35)], IRONI, seg=6, caps=(True, True))]
        return o + [ring((0, 0.8, 0), 0.085, 0.032, GOLDI, (PI / 2, 0, 0), 22, 8)] + round_(6, lambda c, s, i: spike((c * 0.34, 0.29, s * 0.34), (c * 0.46, 0.33, s * 0.46), (c * 0.5, 0.47, s * 0.5), 0.042, GOLDI))
    # sọ gánh đèn: lồng mọc trên hàm sọ, bốn sừng ôm lên thành mái
    o = lampbody(-0.18, 0.34, 0.27, 6, GOLDI, GOLDI, belly=1.3, bar=0.032) + at(bigskull(0.27, jaw=False), (0, -0.42, 0.02))
    o += [ball((s * 0.064, -0.412, 0.145), 0.03, SOUL, 8, 6) for s in (1, -1)]
    o += both(lambda s: [horn(s, ((0.2, -0.36, 0), (0.62, -0.34, 0), (0.72, 0.16, 0), (0.5, 0.52, 0)), 0.085), horn(s, ((0.12, 0.38, 0), (0.36, 0.44, 0), (0.44, 0.68, 0), (0.3, 0.88, 0)), 0.07)])
    return o + [lathe([(0.35, 0.35), (0.22, 0.45), (0.1, 0.52), (0.07, 0.62)], IRONI, seg=12, caps=(True, True)), ring((0, 0.7, 0), 0.09, 0.034, GOLDI, (PI / 2, 0, 0), 22, 8)]


def altar_skull(t):
    if t == 0:  # sọ trần, một cây nến trên đỉnh, sáp chảy
        o = at(bigskull(0.42, jaw=False), (0, -0.05, 0)) + candle(0.02, 0.27, -0.03, 0.17, 0.085)
        return o + [ball((0.02, 0.27, -0.03), (0.17, 0.05, 0.16), WAX, 14, 8)] + [tube([(x, 0.27, z), (x * 1.5, 0.2, z * 1.5), (x * 1.6, y, z * 1.6)], [0.035, 0.032, 0.036], WAX, seg=7) for x, y, z in ((-0.12, 0.05, 0.13), (0.1, 0.09, 0.15), (0.17, 0.0, 0.02))]
    if t == 1:  # sọ có hàm, sừng dê, ba nến, mắt cháy
        o = at(bigskull(0.42), (0, -0.05, 0)) + [ball((s * 0.098, -0.035, 0.19), 0.045, IRIS, 10, 8) for s in (1, -1)]
        o += both(lambda s: [horn(s, ((0.2, 0.14, 0), (0.5, 0.16, -0.02), (0.6, 0.42, -0.04), (0.5, 0.68, 0.02)), 0.095, BLACK), ring((s * 0.27, 0.145, 0), 0.1, 0.028, GOLDI, (0, 0, PI / 2), 18, 6)])
        return o + candle(0, 0.29, -0.03, 0.16, 0.055) + candle(-0.13, 0.24, 0.02, 0.09, 0.048) + candle(0.13, 0.24, 0.0, 0.1, 0.048)
    # chồng sọ trên đế vàng, vành nến lửa, xương bắt chéo
    o = at(bigskull(0.34), (0, 0.2, 0.0)) + [ball((s * 0.08, 0.21, 0.155), 0.036, IRIS, 10, 8) for s in (1, -1)]
    o += both(lambda s: at(bigskull(0.25, jaw=False), (s * 0.27, -0.27, 0.05), yaw=s * 0.4)) + [lathe([(0.46, -0.58), (0.5, -0.55), (0.42, -0.49), (0.44, -0.44), (0.4, -0.42)], GOLDI, seg=32, squash=0.7, caps=(True, True))]
    o += [p for s in (1, -1) for p in bone((s * 0.62, -0.1, -0.14), (-s * 0.5, -0.5, -0.14), 0.06)]
    return o + band_at(0.24, 0.43, 0.045, GOLDI) + [q for x, h in ((-0.21, 0.09), (-0.08, 0.16), (0.08, 0.16), (0.21, 0.09)) for q in candle(x, 0.46, 0.04 - abs(x) * 0.3, h, 0.044)]


def band_at(r, y, h, mat):
    return at(band(r, h, mat, None), (0, y, -0.02))


def smoke(x, y, h, r=0.05, turn=1):
    """Khói đặc cuộn lên."""
    return tube([(x + turn * 0.075 * math.sin(k * 6.5), y + h * k, 0.02 * math.cos(k * 6.5)) for k in [i / 12 for i in range(13)]], [r * 0.6, r, r * 1.15, r * 0.8, 0.004], SMOKE, seg=14, n=40)


def censer(t):
    if t == 0:  # bát đồng treo ba dây xích
        o = [lathe([(0.1, -0.52), (0.13, -0.5), (0.09, -0.44), (0.28, -0.34), (0.35, -0.2), (0.33, -0.08), (0.36, -0.05)], RUST, seg=30, caps=(True, False)), ball((0, -0.09, 0), (0.31, 0.07, 0.31), COAL, 18, 8)]
        o += round_(3, lambda c, s, i: links(even(lambda k: (c * 0.34 * (1 - k), -0.06 + 0.66 * k, s * 0.34 * (1 - k)), 7, False), IRONI, 0.024, False), 0.5)
        return o + [ring((0, 0.67, 0), 0.075, 0.03, IRONI, (PI / 2, 0, 0), 20, 7), smoke(0.02, -0.06, 0.42, 0.055)]
    if t == 1:  # đỉnh ba chân, hai quai đứng, nắp thủng có núm, khói
        o = [lathe([(0.12, -0.34), (0.3, -0.27), (0.38, -0.1), (0.35, 0.05), (0.39, 0.09)], BRONZE, seg=32, caps=(True, True)), lathe([(0.35, 0.09), (0.29, 0.2), (0.12, 0.29), (0.05, 0.31)], BRONZE, seg=32, caps=(True, True)), ball((0, 0.36, 0), 0.07, GOLDI, 14, 9), ring((0, 0.08, 0), 0.385, 0.03, GOLDI), ring((0, -0.12, 0), 0.38, 0.022, GOLDI)]
        o += round_(3, lambda c, s, i: tube([(c * 0.26, -0.24, s * 0.26), (c * 0.38, -0.4, s * 0.38), (c * 0.31, -0.55, s * 0.31), (c * 0.38, -0.66, s * 0.38)], [0.085, 0.065, 0.045, 0.06], BRONZE, seg=9, n=12))
        o += both(lambda s: [tube([(s * 0.36, 0.0, 0), (s * 0.54, 0.06, 0), (s * 0.55, 0.3, 0), (s * 0.4, 0.3, 0), (s * 0.37, 0.12, 0)], [0.042] * 5, BRONZE, seg=8, n=18)])
        return o + round_(8, lambda c, s, i: ball((c * 0.27, 0.19, s * 0.27), (0.04, 0.045, 0.04), IRIS, 8, 6)) + [smoke(0.12, 0.26, 0.42, 0.055, -1), smoke(-0.12, 0.26, 0.34, 0.05)]
    # tháp hương hai tầng mái cong, đầu lâu giữa, chuông rủ
    o = [lathe([(0.34, -0.62), (0.38, -0.58), (0.24, -0.48), (0.2, -0.4)], BRONZE, seg=32, caps=(True, True)), lathe([(0.2, -0.42), (0.33, -0.34), (0.37, -0.2), (0.32, -0.06)], BRONZE, seg=32, caps=(True, True)), lathe([(0.17, 0.05), (0.17, 0.26)], IRIS, seg=16), ring((0, -0.2, 0), 0.375, 0.026, GOLDI)]
    for y, r, h in ((-0.06, 0.6, 0.18), (0.27, 0.44, 0.2)):
        o += [lathe([(r * 0.86, y), (r * 0.6, y + h * 0.35), (r * 0.36, y + h)], BRONZE, seg=6, caps=(True, True))]
        o += round_(6, lambda c, s, i: tube([(c * r * 0.4, y + h * 0.85, s * r * 0.4), (c * r * 0.75, y + h * 0.22, s * r * 0.75), (c * r * 1.05, y + h * 0.25, s * r * 1.05), (c * r * 1.2, y + h * 0.85, s * r * 1.2)], [0.03, 0.036, 0.034, 0.004], GOLDI, seg=6, n=12), PI / 6 - PI / 2)
    o += round_(6, lambda c, s, i: tube([(c * 0.2, 0.08, s * 0.2), (c * 0.2, 0.18, s * 0.2), (c * 0.2, 0.28, s * 0.2)], [0.034] * 3, BRONZE, seg=6))
    return o + [lathe([(0.12, 0.46), (0.06, 0.54), (0.09, 0.6), (0.04, 0.68), (0.004, 0.84)], GOLDI, seg=14, caps=(True, True))] + skull((0, -0.2, 0.37), 0.13)


def leaves(tilt=0.32):
    """Hai chồng giấy cong mở ra từ gáy: [bìa và giấy], mặt +Z."""
    o = []
    for s in (1, -1):
        page = lambda u, v: V((s * (0.02 + u * 0.57), (v - 0.5) * 0.84, 0.11 + math.sin(u * PI * 0.8) * 0.12 + u * tilt * 0.4))
        o += [sheet(12, 2, lambda u, v: page(u if s > 0 else 1 - u, v), WHITE, thick=0.1)]
        o += [box((s * 0.31, 0, 0.05), (0.63, 0.95, 0.045), GHOST, (0, -s * 0.24, 0), b=0.014)]
    return o


def wordless():
    """Sách mở trang trắng trơn, vài tờ bay lên, gáy bạc."""
    o = leaves() + [tube([(0, -0.47, 0.0), (0, 0, 0.0), (0, 0.47, 0.0)], [0.06] * 3, SILVER, seg=10)]
    for s, a, up in ((1, 0.75, 0.05), (-1, 1.0, 0.1)):  # tờ giấy đang lật
        o.append(sheet(10, 2, lambda u, v: (s * math.cos(a - u * 0.35) * u * 0.56, (v - 0.5) * 0.8 + up * u + 0.12 * u * u, 0.12 + math.sin(a - u * 0.35) * u * 0.46), WHITE, thick=0.016))
    o += [box((s * x, y, 0.09), (0.12, 0.12, 0.07), SILVER, b=0.02) for s in (1, -1) for x, y in ((0.56, 0.42), (0.56, -0.42))]
    return o + [tube([(0.02, -0.4, 0.14), (0.05, -0.56, 0.16), (0.0, -0.74, 0.1)], [0.045, 0.045, 0.03], BLACK, flat=0.25)]


def ferryman():
    """Cán chèo cong như cổ thiên nga, móc treo chiếc đèn chài tròn."""
    o = [tube([(-0.42, -0.72, 0), (-0.44, -0.2, 0), (-0.42, 0.45, 0), (-0.22, 0.82, 0), (0.12, 0.84, 0), (0.26, 0.62, 0)], [0.078, 0.072, 0.068, 0.066, 0.06, 0.04], WOODI, seg=10, n=34, j=0.01)]
    o += wrap((-0.435, -0.25, 0), (-0.43, 0.1, 0), 0.078, CORD, 6, 0.028) + [ball((0.26, 0.6, 0), 0.05, IRONI, 10, 7), ring((0.26, 0.5, 0), 0.065, 0.026, IRONI, (PI / 2, 0, 0), 18, 7)]
    lamp = lampbody(-0.24, 0.16, 0.2, 6, IRONI, IRONI, belly=1.55, bar=0.03, fire=SOUL)
    lamp += [lathe([(0.33, 0.17), (0.2, 0.27), (0.07, 0.33), (0.05, 0.38)], IRONI, seg=20, caps=(True, True)), lathe([(0.15, -0.36), (0.28, -0.32), (0.25, -0.24)], IRONI, seg=20, caps=(True, True))]
    return o + at(lamp, (0.26, -0.11, 0), scale=1.45) + [spike((-0.42, -0.68, 0), (-0.42, -0.8, 0), (-0.42, -0.92, 0), 0.1, IRONI)]


def lifedeath():
    """Sổ dày nửa đen nửa trắng, xích quấn chữ thập, ổ khóa đầu lâu giữa bìa."""
    w, h, d = 0.74, 0.92, 0.3
    o = tome(w, h, d, BLACK, SILVER) + [box((0.19, 0, 0.158), (0.35, h * 0.985, 0.045), PAGE, b=0.012)]
    z = 0.21
    for a, b in (((-0.5, 0.36), (0.44, -0.4)), ((-0.5, -0.36), (0.44, 0.4))):
        o += links(even(lambda k: (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, z - 0.1 * max(0, abs(k - 0.5) * 2 - 0.8) * 5), 9, False), IRONI, 0.036, False)
    o += [p for y in (0.38, -0.38) for p in links([V((0.42, y, z - 0.05)), V((0.42, y * 0.98, 0.05)), V((0.42, y, -0.12))], IRONI, 0.036, False)]
    # đầu xích đứt buông thõng dưới gáy
    o += links(even(lambda k: (-0.2 + 0.1 * math.sin(k * 4), -0.44 - 0.4 * k, 0.12), 5, False), IRONI, 0.036, False) + links(even(lambda k: (0.24 - 0.06 * math.sin(k * 4), -0.44 - 0.27 * k, 0.12), 4, False), IRONI, 0.036, False)
    o += [box((0, -0.03, z + 0.05), (0.27, 0.25, 0.1), GOLDI, b=0.03), tube([(-0.085, 0.08, z + 0.05), (-0.09, 0.2, z + 0.05), (0, 0.27, z + 0.05), (0.09, 0.2, z + 0.05), (0.085, 0.08, z + 0.05)], [0.032] * 5, GOLDI, seg=8, n=16)]
    return o + skull((0, -0.02, z + 0.09), 0.1)


BOOK, LAMP = dict(view=(0.15, 0.5, 0), tris=440), dict(view=(0.14, 0.35, 0), tris=480)
tiers('Sách Da Người', skinbook, **BOOK)
tiers('Đèn Hồn', soullamp, **LAMP)
tiers('Sọ Tế', altar_skull, view=(0.12, 0.35, 0), tris=480)
tiers('Lư Hương Tang', censer, view=(0.2, 0.3, 0), tris=480)
item('Kinh Không Lời', wordless, view=(0.5, 0.25, 0), tris=360)
item('Đèn Của Người Lái Đò', ferryman, view=(0.1, 0.2, 0), tris=440)
item('Sổ Sinh Tử', lifedeath, view=(0.12, -0.42, 0), tris=560)


# ---------- dây chuyền: mặt dây to hướng +Z, dây vòng phía trên ----------

def fang(p, d, long, r, mat=BONEI, bend=0.25):
    """Răng nanh từ p theo hướng d, cong sang bên."""
    p, d = V(p), V(d).normalized()
    side = V((-d.y, d.x, 0)) * bend * long
    return [tube([p, p + d * long * 0.4 + side * 0.45, p + d * long * 0.75 + side * 0.4, p + d * long], [r * 0.8, r, r * 0.6, 0.004], mat, seg=10, n=12, flat=0.8)]


def tooth(t):
    if t == 0:  # một chiếc nanh to trên dây gai, buộc dây da
        return cord(neck(0.3, 0.02, 0.72, 0.9), 0.034) + fang((0, 0.0, 0), (-0.05, -1, 0), 0.86, 0.15, bend=0.3) + wrap((0, 0.02, 0), (0.02, -0.17, 0), 0.13, LEATHER, 4, 0.032)
    if t == 1:  # ba nanh xòe dưới đai sắt
        o = links(even(neck(0.36, 0.04, 0.68, 0.5), 18), IRONI, 0.03)
        o += [tube([(-0.36, 0.0, 0), (-0.18, -0.06, 0.04), (0, -0.08, 0.05), (0.18, -0.06, 0.04), (0.36, 0.0, 0)], [0.05, 0.085, 0.1, 0.085, 0.05], IRONI, seg=9, n=18)] + bail(0.05, IRONI, 0.07)
        return o + fang((0, -0.08, 0.02), (0, -1, 0), 0.68, 0.115, bend=0.12) + both(lambda s: fang((s * 0.25, -0.05, 0.01), (s * 0.35, -1, 0), 0.5, 0.09, bend=-s * 0.25)) + [ball((x, -0.07 + abs(x) * 0.12, 0.12 - abs(x) * 0.12), 0.05, GOLDI, 10, 7) for x in (-0.25, 0, 0.25)]
    # vòng răng quái: chín nanh chĩa ra quanh cổ, răng máu giữa
    f = lambda k: V((0.44 * math.sin(k * 2 * PI), 0.12 - 0.4 * math.cos(k * 2 * PI), 0))
    o = [tube([f(i / 24) for i in range(25)], [0.052, 0.052], LEATHER, seg=8, n=60)]
    for i in range(-4, 5):
        k = i * 0.083
        p, c = f(k), V((0, 0.12, 0))
        d = (p - c).normalized()
        o += fang(p, (d.x, d.y - 0.25, 0), 0.46 - 0.05 * abs(i) if i else 0.6, 0.085 if i else 0.1, RUBY if i == 0 else BONEI, bend=0.18 * (-1 if i > 0 else 1) if i else 0) + [ring(p + d * 0.02, 0.075, 0.026, GOLDI, V((0, 1, 0)).rotation_difference(d).to_matrix(), 14, 6)]
    return o


def drop(c, r, h, mat, seg=20, squash=0.8):
    """Giọt nước nhọn đầu trên; c là tâm bầu."""
    return lathe([(0.004, -r), (r * 0.6, -r * 0.82), (r * 0.95, -r * 0.35), (r, 0), (r * 0.86, r * 0.45), (r * 0.5, h * 0.55), (r * 0.18, h * 0.82), (0.004, h)], mat, c, seg, squash=squash, caps=(False, False))


def soulchain(t):
    if t == 0:  # hồn thạch thô buộc trong lồng dây sắt
        o = cord(neck(0.36, 0.0, 0.66, 0.4), 0.032, LEATHER) + [gem((0, -0.32, 0), 0.2, 0.36, SOUL, 6)]
        o += [tube([(s * 0.03, 0.04, 0.03 * q), (s * 0.23, -0.24, 0.11 * q), (s * 0.16, -0.48, 0.1 * q), (0, -0.7, 0)], [0.026] * 4, RUST, seg=6, n=14) for s in (1, -1) for q in (1, -1)]
        return o + [ring((0, -0.3, 0), 0.225, 0.026, RUST, (0.15, 0, 0.1), 24, 6), ball((0, 0.02, 0), 0.06, RUST, 10, 7)]
    if t == 1:  # đôi cánh bạc dang ôm giọt hồn
        o = links(even(neck(0.3, 0.12, 0.72, 0.6), 16), SILVER, 0.029) + [drop((0, -0.3, 0.06), 0.18, 0.4, SOUL), ball((0, 0.1, 0.05), 0.07, SILVER, 12, 8), ring((0, -0.3, 0.04), 0.205, 0.032, SILVER, (PI / 2, 0, 0), 28, 8)]
        return o + both(lambda s: [tube([(s * 0.12, -0.05 - k * 0.1, 0), (s * (0.36 - k * 0.03), 0.06 - k * 0.15, 0.02), (s * (0.62 - k * 0.09), 0.22 - k * 0.2, 0)], [0.05, 0.068, 0.006], SILVER, seg=7, n=10, flat=0.45) for k in range(4)])
    # sao vàng tám cánh, hồn cầu giữa, ba tinh thể rủ
    o = links(even(neck(0.44, 0.2, 0.74, 0.25), 18), GOLDI, 0.031) + [ball((0, -0.12, 0.04), 0.17, SOUL, 22, 14), ring((0, -0.12, 0.02), 0.2, 0.045, GOLDI, (PI / 2, 0, 0), 32, 8)]
    o += [spike((math.sin(a) * 0.2, -0.12 + math.cos(a) * 0.2, 0), (math.sin(a) * 0.3, -0.12 + math.cos(a) * 0.3, 0.02), (math.sin(a) * n, -0.12 + math.cos(a) * n, 0), 0.075, GOLDI) for i in range(8) for a, n in [(i * PI / 4, 0.36 if i % 2 else 0.5)] if i != 4]
    return o + [q for x, y, h in ((0, -0.5, 0.26), (0.24, -0.4, 0.18), (-0.24, -0.4, 0.18)) for q in (gem((x, y - h, 0.02), h * 0.36, h, SOUL), ball((x, y + 0.02, 0.02), 0.05, GOLDI, 10, 7))]


def medal(t):
    if t == 0:  # đĩa tròn gỉ, thập giá nổi, dây da
        o = [tube([(s * 0.05, 0.04, -0.03), (s * 0.2, 0.4, -0.03), (s * 0.16, 0.74, -0.03), (0, 0.8, -0.03)], [0.034] * 4, LEATHER, seg=7, n=16) for s in (1, -1)]
        o += [cyl((0, -0.34, 0), 0.36, 0.08, RUST, 32, (PI / 2, 0, 0)), ring((0, -0.34, 0.03), 0.34, 0.042, RUST, (PI / 2, 0, 0), 36, 8), box((0, -0.34, 0.06), (0.09, 0.46, 0.06), IRONI, b=0.02), box((0, -0.27, 0.06), (0.34, 0.09, 0.06), IRONI, b=0.02)]
        return o + bail(0.07, RUST, 0.075)
    if t == 1:  # chữ thập loe bốn cánh, ngọc đỏ tâm
        o = links(even(neck(0.33, 0.16, 0.76, 0.8), 16), IRONI, 0.03) + bail(0.16, GOLDI, 0.07)
        for i in range(4):
            a = i * PI / 2
            turn = R(0, 0, a)
            arm = [(0.07, 0.1), (0.24, 0.43), (0, 0.36), (-0.24, 0.43), (-0.07, 0.1)]
            n = len(arm)
            vs = [turn @ V((x, y, z)) + V((0, -0.28, 0)) for z in (-0.05, 0.05) for x, y in arm]
            o += [Piece(vs, [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(k, (k + 1) % n, (k + 1) % n + n, k + n) for k in range(n)], BLACK), tube([turn @ V((x, y, 0.045)) + V((0, -0.28, 0)) for x, y in ((0.08, 0.1), (0.24, 0.43), (0, 0.36), (-0.24, 0.43), (-0.08, 0.1))], [0.026] * 5, SILVER, seg=6, n=20)]
        return o + [ball((0, -0.28, 0.02), (0.14, 0.14, 0.08), SILVER, 18, 10), gem((0, -0.28, 0.08), 0.09, 0.08, BLOOD, 8, (PI / 2, 0, 0))]
    # mặt trời đen mười hai tia, đầu lâu nổi giữa, tua rủ
    o = links(even(neck(0.52, 0.14, 0.72, 0.2), 20), GOLDI, 0.031) + [cyl((0, -0.22, 0), 0.31, 0.08, BLACK, 32, (PI / 2, 0, 0)), ring((0, -0.22, 0.03), 0.3, 0.045, GOLDI, (PI / 2, 0, 0), 36, 8)]
    o += [spike((math.sin(a) * 0.3, -0.22 + math.cos(a) * 0.3, 0), (math.sin(a) * 0.4, -0.22 + math.cos(a) * 0.4, 0.01), (math.sin(a) * n, -0.22 + math.cos(a) * n, 0), 0.06, GOLDI) for i in range(12) for a, n in [(i * PI / 6, 0.58 if i % 2 == 0 else 0.47)] if i]
    return o + skull((0, -0.2, 0.08), 0.24, 900) + [ball((s * 0.052, -0.193, 0.19), 0.024, IRIS, 8, 6) for s in (1, -1)]


def vert(c, d, s, mat=BONEI, z=(0, 0, 1)):
    """Đốt sống: thân trụ dọc hướng d, hai mấu ngang và gai chĩa về z."""
    d, z = V(d).normalized(), V(z)
    x = d.cross(z).normalized()
    m = Matrix((x, d, x.cross(d))).transposed()
    o = [lathe([(0.3, -0.3), (0.42, -0.26), (0.32, 0), (0.42, 0.26), (0.3, 0.3)], mat, seg=14, caps=(True, True)), spike((0, 0.05, 0.2), (0, 0, 0.6), (0, -0.2, 0.95), 0.2, mat)]
    o += both(lambda k: [tube([(k * 0.25, 0.08, 0), (k * 0.62, 0.12, 0.03), (k * 0.88, -0.04, 0.0)], [0.17, 0.14, 0.11], mat, seg=7, n=6)])
    return at(o, c, scale=s, rot=m)


def spinechain(t):
    if t == 0:  # vòng đốt sống xỏ dây, không mặt dây
        f = lambda k: V((0.42 * math.sin(k * 2 * PI), -0.52 * math.cos(k * 2 * PI), 0))
        pts = even(f, 12)
        return [tube([f(i / 24) for i in range(25)], [0.03, 0.03], LEATHER, seg=6, n=48)] + [q for i, p in enumerate(pts) for q in vert(p, pts[(i + 1) % 12] - pts[i - 1], 0.25 if i else 0.31)]
    if t == 1:  # một khúc sống lưng thẳng, sườn cụt, rủ dưới xích
        o = links(even(neck(0.3, 0.2, 0.86, 0.7), 16), IRONI, 0.03) + bail(0.2, IRONI, 0.07)
        for i in range(6):
            o += vert((0, 0.02 - i * 0.165, 0.02 * math.sin(i)), (0, 1, 0), 0.25 - i * 0.022)
        return o + both(lambda s: [tube([(s * 0.08, -0.02 - k * 0.165, 0), (s * (0.36 - k * 0.05), 0.0 - k * 0.165, 0.05), (s * (0.42 - k * 0.07), -0.2 - k * 0.16, 0.1)], [0.05, 0.045, 0.006], BONEI, seg=7, n=10) for k in range(3)]) + [spike((0, -0.9, 0), (0.02, -1.02, 0.02), (-0.03, -1.16, 0), 0.07, BONEI)]
    # cung đốt sống nặng hai vai, gai dựng quanh, sọ lớn làm mặt
    f = lambda k: V((0.56 * math.sin((k - 0.5) * 4.7), 0.18 - 0.42 * math.cos((k - 0.5) * 4.7), 0))
    o = [q for i in range(11) for k in [i / 10] for q in vert(f(k), f(k + 0.02) - f(k - 0.02), 0.27)]
    o += [spike(f(k), f(k) + d * 0.24, f(k) + d * 0.42 + V((0, 0.05, 0)), 0.065, GOLDI) for k in (0.08, 0.2, 0.32, 0.68, 0.8, 0.92) for d in [(f(k) - V((0, 0.18, 0))).normalized()]]
    return o + links(even(lambda k: f(1) * (1 - k) + f(0) * k + V((0, 0.2 * math.sin(k * PI), -0.03)), 9, False), GOLDI, 0.03, False) + at(bigskull(0.3), (0, -0.42, 0.14)) + [ball((s * 0.071, -0.408, 0.278), 0.032, IRIS, 8, 6) for s in (1, -1)]


def stone_heart():
    """Trái tim người hóa đá, nứt lộ lõi đỏ, mạch máu cụt phía trên, xích quấn."""
    o = [sculpt([ball((0.13, -0.16, 0), (0.25, 0.25, 0.19), ROCK, 16, 10), ball((-0.14, -0.13, 0), (0.24, 0.24, 0.18), ROCK, 16, 10), tube([(0, -0.16, 0), (0.0, -0.42, 0.02), (-0.06, -0.68, 0)], [0.34, 0.24, 0.05], ROCK, seg=14, n=8, flat=0.62), tube([(0.06, -0.02, 0), (0.1, 0.16, 0), (-0.04, 0.26, 0), (-0.2, 0.2, 0)], [0.11, 0.1, 0.085, 0.08], ROCK, seg=12), tube([(-0.12, 0.0, 0.03), (-0.2, 0.16, 0.03)], [0.09, 0.075], ROCK, seg=10), tube([(0.24, -0.04, 0), (0.36, 0.1, 0)], [0.085, 0.07], ROCK, seg=10)], ROCK, voxel=0.024, smooth=2, tris=2600)]
    crack = [(0.12, 0.02, 0.17), (0.03, -0.1, 0.205), (0.1, -0.2, 0.205), (-0.02, -0.32, 0.19), (0.03, -0.44, 0.155), (-0.04, -0.56, 0.1)]
    o += [tube(crack, [0.012, 0.032, 0.026, 0.034, 0.024, 0.008], WOUND, seg=6, n=20), tube([(0.03, -0.1, 0.205), (-0.12, -0.13, 0.19), (-0.2, -0.05, 0.15)], [0.024, 0.018, 0.005], WOUND, seg=6), tube([(-0.02, -0.32, 0.19), (0.14, -0.36, 0.16), (0.2, -0.3, 0.12)], [0.024, 0.018, 0.005], WOUND, seg=6)]
    return o + links(even(neck(0.4, 0.2, 0.84, 0.3), 17), IRONI, 0.032)


def trapped_cry():
    """Lọ thủy tinh bầu giọt lệ, nước mắt xanh bên trong, đai bạc, nút gỗ, giọt rơi dưới đáy."""
    o = [lathe([(0.05, -0.62), (0.2, -0.57), (0.3, -0.42), (0.315, -0.3), (0.3, -0.2)], TEAR, seg=26, squash=0.8), lathe([(0.3, -0.2), (0.25, -0.08), (0.12, 0.03), (0.09, 0.12), (0.12, 0.15)], GLASS, seg=26, squash=0.8), cyl((0, 0.19, 0), 0.085, 0.12, WOODI, 14, r2=0.1), ring((0, 0.11, 0), 0.115, 0.03, SILVER, seg=20, n=7, flat=0.85), ring((0, 0.3, 0), 0.07, 0.028, SILVER, (PI / 2, 0, 0), 18, 7)]
    # đai bạc bốn nan ôm lọ, mặt khóc há miệng
    o += round_(4, lambda c, s, i: tube([(c * 0.12, 0.1, s * 0.1), (c * 0.31, -0.12, s * 0.25), (c * 0.335, -0.36, s * 0.27), (c * 0.06, -0.65, s * 0.05)], [0.026] * 4, SILVER, seg=6, n=16), PI / 4)
    o += [ball((0, -0.26, 0.2), (0.15, 0.19, 0.075), GLASS, 18, 12), ball((0, -0.36, 0.265), (0.05, 0.07, 0.025), VOID, 12, 8)] + both(lambda s: [ball((s * 0.06, -0.2, 0.262), (0.036, 0.022, 0.02), VOID, 10, 6, (0, 0, s * -0.35)), drop((s * 0.075, -0.29, 0.262), 0.026, 0.06, TEAR, 10)])
    o += [ball((0, -0.66, 0), 0.055, SILVER, 12, 8), drop((0, -0.86, 0), 0.085, 0.19, TEAR)]
    return at(o, (0, -0.11, 0), scale=1.35) + links(even(neck(0.33, 0.3, 0.82, 0.5), 15), SILVER, 0.031)


def malgrath_soul():
    """Lồng sắt tím hình chuông nhốt cái sọ rực hồn, sừng và móc xích."""
    o = links(even(neck(0.5, 0.36, 0.8, 0.1), 17), NIGHT, 0.034) + at(bigskull(0.27), (0, -0.2, 0.02))
    for p in o[-20:]:
        if p.mat is BONEI:
            p.mat = SOUL
    o += round_(6, lambda c, s, i: tube([(c * 0.08, 0.2, s * 0.08), (c * 0.33, 0.06, s * 0.3), (c * 0.38, -0.25, s * 0.35), (c * 0.33, -0.52, s * 0.3)], [0.034] * 4, NIGHT, seg=7, n=14), PI / 6)
    o += [ring((0, -0.52, 0), 0.34, 0.045, NIGHT, seg=32, n=8, flat=0.92), lathe([(0.02, 0.36), (0.09, 0.3), (0.16, 0.2), (0.24, 0.13)], NIGHT, seg=16, caps=(True, True)), cyl((0, -0.54, 0), 0.32, 0.05, NIGHT, 28)]
    o += round_(6, lambda c, s, i: spike((c * 0.33, -0.54, s * 0.3), (c * 0.36, -0.68, s * 0.33), (c * 0.28, -0.84, s * 0.26), 0.06, NIGHT), PI / 6)
    return o + both(lambda s: [horn(s, ((0.14, 0.2, 0), (0.4, 0.2, 0), (0.58, 0.02, 0), (0.62, -0.26, 0.04)), 0.075, NIGHT)]) + [gem((0, 0.2, 0.17), 0.06, 0.1, VIOLET)]


NECK = dict(view=(0.06, 0.28, 0), tris=370)
tiers('Bùa Răng', tooth, **NECK)
tiers('Dây Chuyền Hồn', soulchain, **NECK)
tiers('Mề Đay Tang', medal, **NECK)
tiers('Chuỗi Đốt Sống', spinechain, view=(0.06, 0.28, 0), tris=480)
item('Trái Tim Hóa Đá', stone_heart, **NECK)
item('Tiếng Khóc Bị Nhốt', trapped_cry, **NECK)
item('Linh Hồn Của Malgrath', malgrath_soul, view=(0.06, 0.28, 0), tris=520)


# ---------- nhẫn: đứng, lỗ hướng +Z, mặt nhẫn ở đỉnh ----------

def hoopz(r, t, mat, wide=1.6, z=0.0, rot=(0, 0, 0), y=0.0):
    """Vành nhẫn quanh trục Z; wide là bề bản so với độ dày."""
    return [ring((0, y, z), r, t, mat, R(*rot) @ R(PI / 2, 0, 0), 40, 10, wide)]


def crest(p, y=0.36, lean=0.75, z=0.02):
    """Đặt khối mặt nhẫn (dựng hướng +Z, tâm ở gốc) lên đỉnh vành, ngả ra sau."""
    return at(p, (0, y, z), rot=R(-lean, 0, 0))


def arcz(a0, a1, r, n=9):
    """Các điểm trên cung quanh trục Z, góc 0 ở đỉnh."""
    return [V((math.sin(a) * r, math.cos(a) * r, 0)) for a in [a0 + (a1 - a0) * i / (n - 1) for i in range(n)]]


def signet(t):
    if t == 0:  # đĩa tròn trơn khắc chữ thập
        return hoopz(0.3, 0.07, RUST, 1.7) + crest([cyl((0, 0, 0.03), 0.24, 0.1, RUST, 28, (PI / 2, 0, 0)), ring((0, 0, 0.08), 0.215, 0.035, RUST, (PI / 2, 0, 0), 30, 7), box((0, 0, 0.09), (0.05, 0.28, 0.04), IRONI, b=0.012), box((0, 0.03, 0.09), (0.2, 0.05, 0.04), IRONI, b=0.012)], 0.38)
    if t == 1:  # ấn vuông to, đầu lâu nổi
        o = hoopz(0.29, 0.085, IRONI, 1.9) + both(lambda s: [ball((s * 0.24, 0.2, 0.02), (0.09, 0.15, 0.14), IRONI, 12, 8, (0, 0, s * -0.7))])
        return o + crest([box((0, 0, 0.02), (0.56, 0.56, 0.13), IRONI, b=0.03)] + [box(c, s, GOLDI, b=0.018) for c, s in (((0, 0.25, 0.09), (0.58, 0.07, 0.07)), ((0, -0.25, 0.09), (0.58, 0.07, 0.07)), ((0.25, 0, 0.09), (0.07, 0.58, 0.07)), ((-0.25, 0, 0.09), (0.07, 0.58, 0.07)))] + skull((0, 0.02, 0.1), 0.2, 800), 0.42)
    # khiên vua vàng năm mũi, ngọc đỏ, cánh hai vai
    o = hoopz(0.28, 0.075, GOLDI, 2.0) + crest([lathe([(0.24, -0.05), (0.27, 0), (0.22, 0.07)], GOLDI, seg=24, rot=(PI / 2, 0, 0), caps=(True, True)), gem((0, 0, 0.09), 0.17, 0.13, RUBY, 8, (PI / 2, 0, 0))] + [spike((math.sin(a) * 0.2, math.cos(a) * 0.2, 0), (math.sin(a) * 0.34, math.cos(a) * 0.36, 0.02), (math.sin(a) * 0.4, math.cos(a) * h, 0.0), 0.075, GOLDI) for a, h in ((-1.25, 0.62), (-0.62, 0.62), (0, 0.66), (0.62, 0.62), (1.25, 0.62))], 0.4, 0.35)
    return o + both(lambda s: [tube([(s * 0.25, 0.12 - k * 0.12, 0), (s * (0.42 - k * 0.02), 0.2 - k * 0.12, 0), (s * (0.6 - k * 0.07), 0.38 - k * 0.17, -0.03)], [0.05, 0.06, 0.004], GOLDI, seg=7, n=9, flat=0.6) for k in range(2)])


def knuckle_ring(t):
    if t == 0:  # một khúc xương uốn vòng, hai đầu khớp chồng nhau
        o = [tube([p + V((0, 0, (i / 12 - 0.5) * 0.16)) for i, p in enumerate(arcz(0.42, 2 * PI - 0.42, 0.3, 13))], [0.095, 0.075, 0.075, 0.075, 0.095], BONEI, seg=10, n=36)]
        return o + [ball((s * (0.13 + dx), 0.3 + dy, -s * 0.08), 0.1, BONEI, 12, 9) for s in (1, -1) for dx, dy in ((0.0, 0.075), (-0.035, -0.05))]
    if t == 1:  # năm đốt ngón ghép vòng ngũ giác, đinh sắt ở khớp
        p = [V((math.sin(a) * 0.36, math.cos(a) * 0.36, 0)) for a in [i / 5 * 2 * PI + PI / 5 for i in range(5)]]
        o = [q for i in range(5) for q in bone(p[i].lerp(p[(i + 1) % 5], 0.12), p[i].lerp(p[(i + 1) % 5], 0.88), 0.066)] + [ball(q, 0.055, IRONI, 10, 8) for q in p]
        return o + skull((0, 0.38, 0.09), 0.2, 800)
    # ngón tay xương cuộn thành vành, ba vuốt vểnh lên
    a = arcz(-0.5, 5.2, 0.3, 6)
    o = [q for i in range(5) for q in bone(a[i], a[i + 1], 0.07)] + [spike(a[5], a[5] + V((-0.1, 0.2, 0)), a[5] + V((-0.02, 0.36, 0.02)), 0.07, IRONI)]
    for x, h, lean in ((-0.14, 0.62, -0.28), (0.02, 0.78, 0.0), (0.18, 0.6, 0.3)):
        b = V((x, 0.3, 0.03))
        k = V((x + lean * 0.45, 0.3 + h * 0.5, 0.1))
        o += bone(b, k, 0.056) + [spike(k, k + V((lean * 0.3, h * 0.28, 0.02)), k + V((-lean * 0.2, h * 0.62, -0.02)), 0.06, IRONI)]
    return o + [ring((0.02, 0.32, 0.02), 0.2, 0.045, GOLDI, (0.0, 0, 0), 24, 8, flat=0.7)]


def bloodhoop(t):
    if t == 0:  # vành sắt mảnh, một hòn huyết thạch thô cặp bốn chấu
        return hoopz(0.33, 0.052, IRONI, 1.3) + [rock((0, 0.45, 0), (0.2, 0.19, 0.17), BLOOD, R(0.2, 0.4, 0.3))] + [spike((x, 0.31, z), (x * 1.75, 0.44, z * 1.75), (x * 1.0, 0.61, z * 1.0), 0.04, IRONI) for x in (0.1, -0.1) for z in (0.08, -0.08)]
    if t == 1:  # vòng đá: mười viên khảm chĩa ra kín vành
        o = hoopz(0.31, 0.075, IRONI, 1.9)
        for i in range(10):
            a = i / 10 * 2 * PI
            d = V((math.sin(a), math.cos(a), 0))
            turn = V((0, 1, 0)).rotation_difference(d).to_matrix() if i != 5 else R(0, 0, PI)
            o += [gem(d * 0.41, 0.1, 0.13, BLOOD, 6, turn), ring(d * 0.37, 0.095, 0.026, GOLDI, turn, 14, 6)]
        return o
    # hai vành bắt chéo, cụm tinh thể máu mọc lên
    o = hoopz(0.31, 0.055, IRONI, 1.4, rot=(0, 0.42, 0)) + hoopz(0.31, 0.055, GOLDI, 1.4, rot=(0, -0.42, 0)) + [ball((0, 0.34, 0), (0.2, 0.085, 0.18), IRONI, 16, 9)]
    for x, h, r, z in ((0, 0.62, 0.1, 0.02), (0.17, 0.44, 0.08, 0.05), (-0.17, 0.48, 0.085, 0.02), (0.29, 0.28, 0.06, 0), (-0.3, 0.26, 0.06, 0.02), (0.05, 0.34, 0.07, 0.13)):
        d = V((x * 1.5, 1, z * 1.5)).normalized()
        o.append(lathe([(r * 0.8, 0), (r, h * 0.62), (0.004, h)], BLOOD, (x * 0.5, 0.33, z), 6, V((0, 1, 0)).rotation_difference(d).to_matrix(), caps=(True, False)))
    return o


def plate(pts, z0, z1, mat):
    """Tấm phẳng theo đường bao pts (x, y) ngược chiều kim đồng hồ."""
    n = len(pts)
    return Piece([(x, y, z) for z in (z0, z1) for x, y in pts], [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(k, (k + 1) % n, (k + 1) % n + n, k + n) for k in range(n)], mat)


COFFIN = [(-0.12, -0.36), (0.12, -0.36), (0.22, 0.16), (0.12, 0.36), (-0.12, 0.36), (-0.22, 0.16)]


def funeral(t):
    if t == 0:  # mặt cỗ quan tài đen dọc theo ngón
        return hoopz(0.29, 0.07, BLACK, 1.7) + crest([plate(COFFIN, -0.03, 0.09, WOODI), plate([(x * 0.76, y * 0.82) for x, y in COFFIN], 0.08, 0.13, WOODI), box((0, 0.05, 0.14), (0.05, 0.34, 0.03), SILVER, b=0.01), box((0, 0.11, 0.14), (0.17, 0.05, 0.03), SILVER, b=0.01)], 0.44, 0.3)
    if t == 1:  # bia mộ thập giá đứng trên vành, dây leo gai
        o = hoopz(0.29, 0.075, BLACK, 1.7) + [box((0, 0.4, 0), (0.34, 0.1, 0.24), SILVER, b=0.025), box((0, 0.76, 0), (0.12, 0.66, 0.11), SILVER, b=0.025), box((0, 0.83, 0), (0.44, 0.12, 0.11), SILVER, b=0.025), ring((0, 0.83, 0), 0.16, 0.032, SILVER, (PI / 2, 0, 0), 26, 7), gem((0, 0.83, 0.07), 0.065, 0.07, VIOLET, 8, (PI / 2, 0, 0))]
        return o + hoopz(0.36, 0.02, SILVER, 1.2, z=0.09) + hoopz(0.36, 0.02, SILVER, 1.2, z=-0.09)
    # thiên thần tang: đầu lâu trùm khăn giữa đôi cánh đen cụp quanh vành
    o = hoopz(0.28, 0.075, BLACK, 1.8) + skull((0, 0.42, 0.12), 0.21, 800) + [ball((0, 0.44, -0.03), (0.21, 0.24, 0.17), BLACK, 18, 12), spike((0, 0.6, -0.04), (0, 0.74, -0.06), (0, 0.86, -0.12), 0.12, BLACK)]
    return o + both(lambda s: [tube([(s * 0.13, 0.4 - k * 0.07, -0.03), (s * (0.46 - k * 0.01), 0.52 - k * 0.12, 0), (s * (0.62 - k * 0.03), 0.3 - k * 0.16, 0.02), (s * (0.54 - k * 0.04), 0.02 - k * 0.15, 0.02)], [0.05, 0.075, 0.07, 0.004], SILVER if k == 0 else BLACK, seg=7, n=14, flat=0.55) for k in range(4)])


def abyss_eye():
    """Con mắt to choán cả mặt nhẫn, xúc tu quấn làm vành."""
    o = hoopz(0.27, 0.075, NIGHT, 1.7)
    o += crest([ball((0, 0, 0), 0.29, EYE, 28, 18), ball((0, 0, 0.17), (0.17, 0.17, 0.14), VIOLET, 22, 14), ball((0, 0, 0.27), (0.045, 0.12, 0.05), VOID, 12, 10)] + [tube([(math.cos(a) * 0.32, k * math.sin(a) * 0.2 + k * 0.05, 0.17 - 0.1 * abs(math.cos(a))) for a in [i / 6 * PI for i in range(7)]], [0.035, 0.06, 0.07, 0.075, 0.07, 0.06, 0.035], NIGHT, seg=8, n=18) for k in (1, -1)], 0.47, 0.35)
    for s in (1, -1):
        o += [tube([(s * 0.22, 0.24 - k * 0.14, 0), (s * (0.42 - k * 0.02), 0.26 - k * 0.2, 0.03), (s * (0.5 - k * 0.05), 0.08 - k * 0.16, 0.08), (s * (0.38 - k * 0.06), 0.02 - k * 0.14, 0.12)], [0.07, 0.055, 0.04, 0.006], NIGHT, seg=8, n=14) for k in range(2)]
    return o


def blood_oath():
    """Vành gai siết, giọt máu lớn đọng dưới đáy và một giọt ở đỉnh."""
    o = [tube([p * (1 + 0.05 * math.sin(i * 2.1 + q)) + V((0, 0, 0.06 * math.cos(i * 1.57 + q))) for i, p in enumerate(arcz(0, 2 * PI, 0.31, 25))], [0.07, 0.07], IRONI, seg=10, n=72) for q in (0, PI)]
    o += [spike(d * 0.33, d * 0.47, d * 0.62 + V((d.y, -d.x, 0)) * 0.08, 0.07, IRONI) for a in (0.75, 1.35, 1.95, -0.75, -1.35, -1.95) for d in [V((math.sin(a), math.cos(a), 0))]]
    o += [ring((0, -0.39, 0), 0.12, 0.045, GOLDI, seg=20, n=8), drop((0, -0.64, 0), 0.22, 0.32, RUBY, 36, 0.85)]
    return o + [drop((0, 0.4, 0.02), 0.15, 0.29, RUBY, 36, 0.85)] + both(lambda s: [spike((s * 0.1, 0.31, 0.02), (s * 0.2, 0.42, 0.04), (s * 0.13, 0.58, 0.04), 0.045, GOLDI)])


def last_circle():
    """Rắn cắn đuôi: thân dày có vảy lưng, đầu to ngậm chóp đuôi, mắt đỏ."""
    a = arcz(0.35, 2 * PI - 0.05, 0.42, 17)
    o = [tube(a, [0.105, 0.12, 0.115, 0.1, 0.075, 0.045], GOLDI, seg=12, n=60)]
    o += [spike(d * 0.51, d * 0.58 + e * 0.05, d * 0.64 + e * 0.13, 0.05, IRONI) for i in range(12) for q in [0.75 + i * 0.36] for d, e in [(V((math.sin(q), math.cos(q), 0)), V((math.cos(q), -math.sin(q), 0)))]]
    o += [ring(V((math.sin(q) * 0.42, math.cos(q) * 0.42, 0)), 0.122 - i * 0.0035, 0.016, IRONI, R(0, 0, -q - PI / 2), 16, 5) for i in range(10) for q in [0.95 + i * 0.36]]
    # đầu rắn nằm ở đỉnh, mõm quay về bên trái ngậm đuôi
    head = [ball((0.02, 0.05, 0), (0.17, 0.105, 0.15), GOLDI, 16, 10), ball((-0.15, 0.045, 0), (0.14, 0.065, 0.105), GOLDI, 14, 9), ball((-0.09, -0.075, 0), (0.18, 0.04, 0.095), GOLDI, 14, 8, (0, 0, 0.25))]
    head += both(lambda s: [ball((-0.03, 0.1, s * 0.11), 0.045, RUBY, 10, 8), spike((0.1, 0.1, s * 0.09), (0.22, 0.19, s * 0.12), (0.36, 0.22, s * 0.12), 0.05, IRONI), spike((-0.2, 0.01, s * 0.06), (-0.21, -0.05, s * 0.06), (-0.2, -0.11, s * 0.055), 0.022, BONEI)])
    return o + at(head, (0.08, 0.45, 0), rot=R(0, 0, -0.12), scale=1.15)


RING = dict(view=(0.22, 0.5, 0), tris=290)
tiers('Nhẫn Ấn', signet, **RING)
tiers('Nhẫn Đốt Ngón', knuckle_ring, view=(0.12, 0.35, 0), tris=360)
tiers('Vòng Huyết Thạch', bloodhoop, **RING)
tiers('Nhẫn Tang Lễ', funeral, view=(0.15, 0.4, 0), tris=290)
item('Con Mắt Vực Thẳm', abyss_eye, view=(0.12, 0.3, 0), tris=320)
item('Lời Thề Máu', blood_oath, view=(0.1, 0.4, 0), tris=360)
item('Vòng Tròn Cuối Cùng', last_circle, view=(0.12, 0.25, 0), tris=440)


# ---------- ngọc: năm kiểu cắt, màu theo src/loot/gems.js ----------

def facet(outline, mat, crown=0.13, pavilion=0.3, table=0.6):
    """Viên cắt giác: bàn ngọc phẳng ở +Z, thắt lưng theo outline, đáy nhọn; mỗi giác một mặt phẳng riêng."""
    n = len(outline)
    lay = [(1.0, -0.02), (1.0, 0.03), ((1 + table) / 2, crown * 0.72), (table, crown)]
    vs = [(x * k, y * k, z) for k, z in lay for x, y in outline] + [(0, 0, -pavilion)]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(3) for i in range(n)]
    return facets(Piece(vs, f + [tuple(range(3 * n, 4 * n))] + [(i, 4 * n, (i + 1) % n) for i in range(n)], mat))


def poly(n, r, turn=0.0, sx=1.0, sy=1.0):
    return [(math.cos(i / n * 2 * PI + turn) * r * sx, math.sin(i / n * 2 * PI + turn) * r * sy) for i in range(n)]


def ruby():
    """Giác cúc nhìn nghiêng: vai rộng, đáy nhọn."""
    p = facet(poly(10, 0.5), M_RUBY, crown=0.2, pavilion=0.58, table=0.58)
    return at(p, rot=R(-PI / 2, 0, 0))


def pear():
    return facet([(math.sin(a) * 0.36 * (1 - 0.42 * max(0, math.cos(a)) ** 1.5), math.cos(a) * (0.62 if math.cos(a) > 0 else 0.4)) for a in [-i / 14 * 2 * PI for i in range(14)]], M_SAPPHIRE, crown=0.2, pavilion=0.3, table=0.55)


def step():
    x, y, c = 0.36, 0.52, 0.13
    return facet([(x, -y + c), (x, y - c), (x - c, y), (-x + c, y), (-x, y - c), (-x, -y + c), (-x + c, -y), (x - c, -y)], M_EMERALD, crown=0.2, pavilion=0.26, table=0.62)


def trillion():
    pts = []
    for i in range(3):
        a, b = PI / 2 + i * 2 * PI / 3, PI / 2 + (i + 1) * 2 * PI / 3
        for k in (0.07, 0.36, 0.64, 0.93):
            q = V((math.cos(a), math.sin(a))) * (1 - k) + V((math.cos(b), math.sin(b))) * k
            q = q * (0.52 * (1 + 0.62 * k * (1 - k)))
            pts.append((q.x, q.y))
    return facet(pts, M_TOPAZ, crown=0.2, pavilion=0.3, table=0.5)


def spindle():
    """Thoi dài hai đầu nhọn, sáu mặt."""
    return facets(lathe([(0.004, -0.64), (0.25, -0.26), (0.33, -0.04), (0.33, 0.06), (0.25, 0.26), (0.004, 0.64)], M_ONYX, seg=6, caps=(False, False), turn=0.3))


M_RUBY, M_SAPPHIRE, M_EMERALD, M_TOPAZ, M_ONYX = (crystal(k, h) for k, h in (('g_ruby', '#ff4a4a'), ('g_sapphire', '#5aa0ff'), ('g_emerald', '#4fe08a'), ('g_topaz', '#ffc23d'), ('g_onyx', '#a88cc8')))
item('gem-ruby', ruby, view=(0.45, 0.15, 0), tris=200)
item('gem-sapphire', pear, view=(0.25, 0.35, 0), tris=200)
item('gem-emerald', step, view=(0.25, 0.4, 0), roll=-0.2, tris=200)
item('gem-topaz', trillion, view=(0.25, 0.35, 0), tris=200)
item('gem-onyx', spindle, view=(0.15, 0.1, 0), roll=-0.45, tris=200)


# ---------- nguyên liệu, màu theo src/rpg/materials.js ----------

VIOLETC = M('hexcloth', tint('#c78bff', 0.75), tint('#c78bff', 0.3), 'cloth', rough=0.85, edge=(0.85, 0.65, 1), wear=0.6, bump=0.01, vary=0.15, glow=tint('#c78bff', 0.06))
FALLEN = M('fallen', tint('#9fb4d0', 0.6), tint('#9fb4d0', 0.3), 'plain', rough=0.42, metal=0.85, edge=(0.85, 0.93, 1), wear=0.9, bump=0.006, radius=0.014)
SPIRIT = crystal('spirit', '#4dffc0', 0.22)


def scraps():
    """Đống xương gãy: ba khúc chéo nhau, mảnh vỡ và một đốt sống."""
    o = bone((-0.5, -0.18, 0.05), (0.42, 0.12, -0.05), 0.095) + bone((0.44, -0.2, 0.12), (-0.28, 0.3, 0.02), 0.085)
    # khúc gãy đầu nhọn
    o += [tube([(0.02, -0.22, 0.2), (0.08, 0.12, 0.17), (0.16, 0.5, 0.1)], [0.085, 0.07, 0.012], BONEI, seg=8, n=8), ball((-0.03, -0.24, 0.2), 0.1, BONEI, 10, 7), ball((0.07, -0.25, 0.21), 0.09, BONEI, 10, 7)]
    return o + vert((-0.2, -0.26, 0.24), (0.8, 0.2, 0.3), 0.17) + [rock((x, y, z), 0.09, BONEI) for x, y, z in ((0.28, -0.3, 0.26), (0.5, -0.3, 0.0), (-0.45, -0.32, 0.12))]


def bolt():
    """Súc vải cuộn, đầu vải rách buông xuống, dây vàng buộc ngang."""
    def f(u, v):  # xoắn ốc rồi thả thõng
        a = v * 5.2 * PI
        if v < 0.72:
            r = 0.07 + 0.2 * v / 0.72
            p = V((0, math.sin(a) * r, math.cos(a) * r))
        else:
            k = (v - 0.72) / 0.28
            a = 0.72 * 5.2 * PI
            p = V((0, math.sin(a) * 0.27 - k * 0.52 - 0.16 * k * abs(math.sin(u * 11)) * k, math.cos(a) * 0.27 + 0.1 * math.sin(k * 5) + 0.12 * k))
        return p + V(((u - 0.5) * 0.92, 0, 0))
    o = [sheet(22, 90, f, VIOLETC, thick=0.03, loc=lambda u, v: (v * 4, u * 2, 0)), tube([(-0.4, 0, 0), (0.4, 0, 0)], [0.258, 0.258], VIOLETC, seg=30, n=4)]
    return o + [ring((x, 0, 0), 0.278, 0.036, GOLDI, (0, 0, PI / 2), 28, 7) for x in (-0.2, 0.2)]


def ingots():
    """Ba thỏi thép xếp chồng, thỏi trên cùng nứt lộ vệt lửa xanh."""
    def bar(c, yaw):
        p = Piece([(x * a, y, z * b) for y, a, b in ((-0.1, 0.42, 0.16), (0.1, 0.34, 0.105)) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3), (7, 6, 5, 4)] + [(k, k + 4, (k + 1) % 4 + 4, (k + 1) % 4) for k in range(4)], FALLEN)
        return at([p, box((0, 0.095, 0), (0.36, 0.03, 0.1), IRONI, b=0.01)], c, yaw=yaw)
    o = bar((0, -0.12, 0.17), 0.0) + bar((0.03, -0.12, -0.2), 0.08) + bar((0.0, 0.09, 0.0), 0.62)
    return o + at([tube([(0.02, -0.09, 0.165), (0.06, -0.01, 0.145), (0.0, 0.05, 0.13), (0.05, 0.115, 0.09), (0.0, 0.12, -0.02), (0.05, 0.11, -0.1)], [0.012, 0.024, 0.02, 0.026, 0.022, 0.006], VIOLET, seg=6, n=18)], (0, 0.09, 0), yaw=0.62)


def soulstone():
    """Chùm tinh thể hồn mọc trên tảng đá đen, một khối lớn giữa."""
    o = [rock((0, -0.34, 0), (0.36, 0.16, 0.28), ROCK, R(0, 0.5, 0))]
    for x, h, r, z in ((0.0, 0.86, 0.15, 0.0), (0.2, 0.56, 0.11, 0.06), (-0.2, 0.62, 0.11, 0.03), (0.31, 0.34, 0.08, 0.02), (-0.33, 0.34, 0.08, 0.06), (0.05, 0.38, 0.09, 0.2), (-0.1, 0.3, 0.075, 0.2)):
        d = V((x * 1.15, 1, z * 1.2)).normalized()
        o += facets(lathe([(r * 0.8, 0), (r, h * 0.68), (0.004, h)], SPIRIT, (x * 0.7, -0.33, z), 6, V((0, 1, 0)).rotation_difference(d).to_matrix(), caps=(True, False), turn=h * 5))
    return o


item('mat-bone', scraps, view=(0.35, 0.3, 0), tris=360)
item('mat-cloth', bolt, view=(0.3, 0.5, 0), tris=300)
item('mat-steel', ingots, view=(0.45, 0.4, 0), tris=240)
item('mat-soul', soulstone, view=(0.15, 0.3, 0), tris=260)

assert ONLY or list(ITEMS) == list(SLOT), 'thiếu món hoặc sai thứ tự'
finish_items()
