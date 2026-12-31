"""Nướng nền ba tầng Hầm Mộ và Bến Đò: npm run models -- ground_crypt. Gạch xương cá xen bia nằm, cuội cống và nắp tròn, vảy đá cẩn xương, bè ván hở nước.

Thử nhanh: CRYPT=raft SIZE=512 npm run models -- ground_crypt
"""
import os
import sys
import bpy
import numpy as np

os.environ['GROUND'] = os.environ['HALLS'] = ''  # chỉ mượn hàm, không nướng lại nền cũ
sys.path.insert(0, os.path.dirname(__file__))
import ground
from ground_halls import G01, Ground, fbm, voronoi, step, mix, rgb, SIZE

ground.MEAN.update(parish=0.16, sluice=0.13, marrow=0.115, raft=0.15)
X, Y = np.meshgrid(G01, G01)


def parish():
    """Gạch xương cá của nhà nguyện, xen những tấm bia nằm khắc thánh giá."""
    n, R = 32, ground.R
    x, y = (X * n + fbm(4, 1.2, 60) * 0.035) % n, (Y * n + fbm(4, 1.2, 60) * 0.035) % n
    i, j = x.astype(int) % n, y.astype(int) % n
    k = (i - j) % 4
    i0, j0 = np.where(k == 1, i - 1, i) % n, np.where(k == 2, j - 1, j) % n
    lx, ly = (x - i0) % n, (y - j0) % n
    lie = k < 2  # viên nằm ngang
    e = np.minimum(np.minimum(lx, (np.where(lie, 2, 1) - lx)), np.minimum(ly, np.where(lie, 1, 2) - ly))
    who = j0 * n + i0
    mid, fine = fbm(5, 1), fbm(70, 0.3)
    top = step(0.05, 0.16, e - np.maximum(fbm(9, 0.8) - 1.0, 0) * 0.1)
    gone = (R.random(n * n) < 0.05)[who]
    h = top * (0.05 + R.normal(0, 0.009, n * n)[who]) * (1 - gone)
    clay = mix(rgb(0.36, 0.17, 0.1), rgb(0.22, 0.13, 0.1), R.random(n * n)[who]) * (R.uniform(0.65, 1.3, n * n)[who] * (1 + 0.12 * mid + 0.1 * fine))[..., None]
    colr = mix(rgb(0.1, 0.075, 0.055), clay, top * (1 - gone))
    rough = 0.92 - 0.14 * top
    # Bia nằm: (góc, rộng, dài) theo mét trên ô lặp 8 m
    for a, b, w, d in ((0.5, 0.75, 1.25, 2.25), (4.25, 0.25, 2.25, 1.25), (2.5, 3.25, 1.25, 2.25), (5.75, 2.75, 1.25, 2.25), (0.25, 5.0, 2.25, 1.25), (4.25, 6.0, 2.25, 1.25)):
        u, v = (X * 8 - a) % 8, (Y * 8 - b) % 8
        inside = (u < w) & (v < d)
        p, q, W, L = (u, v, w, d) if d > w else (v, u, d, w)
        edge = np.minimum(np.minimum(p, W - p), np.minimum(q, L - q))
        slab = step(0.015, 0.05, edge)
        c = W / 2
        groove = step(0.018, 0.006, np.abs(edge - 0.11))
        cross = ((np.abs(p - c) < 0.06) & (q > L * 0.42) & (q < L * 0.88)) | ((np.abs(q - L * 0.74) < 0.06) & (np.abs(p - c) < 0.24))
        line = step(0.022, 0.012, np.abs((q - L * 0.12) % 0.13 - 0.065)) * (np.abs(p - c) < 0.34) * (q > L * 0.12) * (q < L * 0.36) * step(-0.6, 0.4, fbm(30, 0.5))
        cut = np.clip(groove + line * 0.8, 0, 1)
        bend = q - L * R.uniform(0.35, 0.6) + (p - c) * R.uniform(-0.5, 0.5) + fbm(6, 1) * 0.05
        crack = step(0.016, 0.004, np.abs(bend))
        stone = rgb(0.47, 0.445, 0.4) * (R.uniform(0.75, 1.1) * (1 + 0.16 * mid + 0.13 * fine))[..., None]
        stone = mix(stone, rgb(0.14, 0.125, 0.11), np.clip(cut * 0.75 + crack * 0.9, 0, 1))
        stone = mix(stone, rgb(0.66, 0.62, 0.54), cross * 0.55)
        put = inside * 1.0
        colr = mix(colr, mix(rgb(0.05, 0.045, 0.04), stone, slab), put)
        h = np.where(inside, slab * (0.066 - cut * 0.018 - crack * 0.03 + cross * 0.016 + (bend > 0) * 0.008), h)
        rough = np.where(inside, 0.8, rough)
    wax = step(1.75, 2.0, fbm(7, 1.0))  # sáp nến chảy khô
    colr = mix(colr, rgb(0.62, 0.52, 0.36), wax * 0.75)
    g = Ground(8.0, h + mid * 0.004 + fine * 0.0014 + wax * 0.008, colr, rough - wax * 0.3)
    for _ in range(420):
        g.stone(0.012 + 0.016 * R.pareto(2.5), rgb(0.27, 0.15, 0.1), sharp=R.random() < 0.6)
    return g


def sluice():
    """Đáy cống: cuội tròn to, nắp cống tròn có song, rêu trơn."""
    R = ground.R
    w = lambda: fbm(4, 1.2, 60) * 0.006
    f1, f2, who, m = voronoi(484, w(), w())
    mid, fine = fbm(5, 1), fbm(70, 0.3)
    gap = f2 - f1
    dome = np.sqrt(np.clip(gap / 0.03, 0, 1))
    size = R.uniform(0.6, 1.25, m)[who]
    h = dome * 0.085 * size + mid * 0.004
    colr = mix(rgb(0.045, 0.05, 0.035), rgb(0.3, 0.31, 0.29) * (R.uniform(0.55, 1.35, m)[who] * (1 + 0.12 * mid + 0.12 * fine))[..., None], step(0.15, 0.75, dome))
    rough = 0.75 - 0.4 * dome
    for cx, cy, r in ((2.1, 2.3, 0.95), (6.2, 5.6, 0.8), (6.4, 1.3, 0.5)):
        dx, dy = (X * 8 - cx + 4) % 8 - 4, (Y * 8 - cy + 4) % 8 - 4
        q = np.hypot(dx, dy)
        inside, a = q < r + 0.2, np.arctan2(dy, dx)
        kerb = step(0.2, 0.17, np.abs(q - r - 0.02)) * (q > r)
        cut = step(0.02, 0.05, np.abs((a * 10 / 6.2832) % 1 - 0.5) * 6.2832 / 10 * q)
        bar = np.maximum(step(0.05, 0.035, np.abs((dx + dy * 0.35) % 0.21 - 0.105)), np.maximum(step(0.07, 0.05, np.abs(q - r + 0.05)), step(0.05, 0.035, np.abs(q - r * 0.5)))) * (q <= r)
        iron = mix(rgb(0.13, 0.115, 0.1), rgb(0.24, 0.12, 0.055), step(-0.2, 1.2, fbm(9, 0.8)))
        hole = mix(rgb(0.004, 0.005, 0.005), iron, bar)
        ring = mix(rgb(0.05, 0.05, 0.045), rgb(0.33, 0.33, 0.3) * (1 + 0.15 * fine[..., None]), cut)
        colr = mix(colr, np.where((q > r)[..., None], ring, hole), inside * 1.0)
        h = np.where(inside, np.where(q > r, 0.09 * kerb * (0.6 + 0.4 * cut), -0.08 + bar * 0.15), h)
        rough = np.where(inside, 0.6, rough)
    moss = step(0.2, 1.3, fbm(3, 1.1) + 0.35 * fbm(20, 0.7))
    colr = mix(colr, rgb(0.07, 0.115, 0.035) * (1 + 0.25 * fine[..., None]), moss * 0.7)
    g = Ground(8.0, h + fine * 0.0012, colr, rough)
    for _ in range(260):
        g.stone(0.014 + 0.02 * R.pareto(2.5), rgb(0.24, 0.25, 0.22), 0.45, sink=0.3)
    return g


def marrow():
    """Nền cung điện: vảy đá đen xếp lớp, viền và nan quạt cẩn xương."""
    R, nx = ground.R, 2
    x, y = X * nx * 1.0, Y * 4.0  # một vảy rộng 4 m, hàng sau lùi một mét
    warp = fbm(4, 1.2, 50) * 0.006
    x, y = x + warp, y + fbm(4, 1.2, 50) * 0.012
    done, h, tone, line = np.zeros((SIZE, SIZE), bool), np.zeros((SIZE, SIZE)), np.ones((SIZE, SIZE)), np.zeros((SIZE, SIZE))
    base = np.floor(y * 2)
    for back in (0, 1, 2):  # vảy hàng dưới đè lên hàng trên
        row = base - back
        cx = np.floor(x - 0.5 * (row % 2)) + 0.5 + 0.5 * (row % 2)
        dx, dy = (x - cx) * 2.0, y - row / 2
        q, a = np.hypot(dx, dy), np.arctan2(dx, dy)
        hit = (q < 1.0) & ~done
        t = R.uniform(0.7, 1.35, (8, nx))[(row % 8).astype(int), np.floor(cx % nx).astype(int) % nx]
        rim = step(0.05, 0.038, np.abs(q - 0.93)) + step(0.016, 0.01, np.abs(q - 0.84)) * 0.8
        fan = step(0.016, 0.009, np.abs((a / 0.22 + 0.5) % 1 - 0.5) * 0.22 * q) * (q > 0.3) * (q < 0.8) * 0.5  # nan quạt chỉ là vết khắc mờ, viền vảy mới là nét chính
        wear = step(-1.3, 0.2, fbm(6, 1.0))
        h = np.where(hit, 0.05 + 0.035 * q, h)
        tone, line, done = np.where(hit, t, tone), np.where(hit, np.clip(rim + fan, 0, 1) * wear, line), done | hit
    mid, fine = fbm(5, 1), fbm(70, 0.3)
    c1, c2, _, _ = voronoi(64, fbm(4, 1.2) * 0.014, fbm(4, 1.2) * 0.014)
    crack = step(0.0055, 0.001, c2 - c1) * step(-0.2, 0.8, fbm(3, 1.1))
    face = rgb(0.075, 0.066, 0.088) * (tone * (1 + 0.16 * mid + 0.12 * fine))[..., None]
    bone = rgb(0.3, 0.26, 0.215) * (1 + 0.14 * mid + 0.14 * fine)[..., None]
    colr = mix(mix(face, bone, line), rgb(0.01, 0.008, 0.012), crack * 0.9)
    colr = mix(colr, rgb(0.012, 0.01, 0.014), (~done) * 1.0)
    dust = step(0.9, 2.2, fbm(3, 1.1))
    colr = mix(colr, rgb(0.3, 0.27, 0.24), dust * 0.5)
    g = Ground(8.0, h + line * 0.012 - crack * 0.03 + mid * 0.003 + fine * 0.001, colr, 0.42 + 0.25 * line + 0.3 * dust)
    for _ in range(260):
        g.stone(0.012 + 0.018 * R.pareto(2.5), rgb(0.5, 0.44, 0.34), sharp=R.random() < 0.7)
    return g


def raft():
    """Bè ván ghép: mỗi bè một chiều ván, khe giữa các bè và chỗ mất ván thấp hẳn xuống để level.js khoét thấy nước."""
    R, span = ground.R, 8.0
    x, y = X * span, Y * span
    HOLE = -0.16
    h, colr = np.full((SIZE, SIZE), HOLE), np.zeros((SIZE, SIZE, 3)) + rgb(0.02, 0.018, 0.018)
    mid, fine = fbm(5, 1), fbm(70, 0.3)
    wob = fbm(6, 1.1, 40) * 0.012
    # Năm bè xếp chong chóng nên ô lặp không lộ hàng lối: (x, y, rộng, dài, ván nằm dọc trục x?)
    for a, b, w, d, along in ((0, 0, 4.8, 3.0, 0), (4.8, 0, 3.2, 4.6, 1), (3.0, 4.6, 5.0, 3.4, 0), (0, 3.0, 3.0, 5.0, 1), (3.0, 3.0, 1.8, 1.6, 0)):
        u, v = (x - a) % span, (y - b) % span
        long, wide, p, q = (w, d, u, v) if along else (d, w, v, u)  # p dọc thớ, q ngang qua các tấm
        n = int(round((wide - 0.16) / 0.33))
        s = (q - 0.08) / (wide - 0.16) * n
        k = np.clip(np.floor(s), 0, n - 1).astype(int)
        ends = R.uniform(0.02, 0.17, (n, 2))
        lost = R.random(n) < 0.08
        snap = np.where(lost, R.uniform(0.25, 0.75, n), 9)  # tấm gãy cụt một đầu
        ls = s - np.floor(s)
        e = np.minimum(np.minimum(ls, 1 - ls) * 0.33, np.minimum(p - ends[k, 0], long - ends[k, 1] - p)) + wob
        e = np.minimum(e, snap[k] * long - p + fbm(20, 0.6) * 0.03)
        inside = (u < w) & (v < d) & (q > 0.08) & (q < wide - 0.08)
        top = step(0.014, 0.03, e) * inside
        grain = fbm(5, 0.6, 1e9, (0.35, 6) if along else (6, 0.35))
        tone = R.uniform(0.6, 1.35, n)[k]
        wood = mix(rgb(0.17, 0.125, 0.09), rgb(0.36, 0.29, 0.22), step(-1.5, 1.6, grain)) * tone[..., None]
        wood = mix(wood, rgb(0.33, 0.33, 0.31) * tone[..., None], step(0.0, 1.6, fbm(3, 1)) * 0.6)  # bạc vì nước
        wood = mix(wood, rgb(0.06, 0.075, 0.045), step(0.6, 1.9, fbm(4, 1)) * 0.6)
        nail = np.maximum(step(0.03, 0.02, np.hypot(p - 0.42, (ls - 0.5) * 0.33)), step(0.03, 0.02, np.hypot(p - long + 0.42, (ls - 0.5) * 0.33)))
        wood = mix(wood, rgb(0.035, 0.03, 0.03), nail)
        # Xà đỡ dưới ván: thấy qua chỗ mất tấm
        beam = (np.minimum(np.abs(p - 0.42), np.abs(p - long + 0.42)) < 0.13) & inside & (top < 0.5)
        h = np.where(beam, 0.0, h)
        colr = np.where(beam[..., None], rgb(0.09, 0.07, 0.055) * (1 + 0.2 * fine[..., None]), colr)
        lift = 0.07 + R.normal(0, 0.008, n)[k] + grain * 0.0035 + nail * 0.004 - step(0.07, 0.02, e) * 0.012
        h, colr = np.where(top > 0.5, lift, h), np.where((top > 0.5)[..., None], wood, colr)
    return Ground(span, h, colr, 0.72 + 0.08 * mid)


for name in os.environ.get('CRYPT', 'parish sluice marrow raft').split():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ground.BALL = ground.ball()
    ground.R = np.random.default_rng(sum(map(ord, name)))
    ground.render(name, globals()[name]())
