"""Nướng nền sáu hầm: npm run models -- ground_halls. Gạch nhà thờ, gạch xưởng đúc, khảm đầu xương, băng nứt, ván tàu, đá đen.

Dùng nguyên bộ dựng và chụp của ground.py. Thử nhanh: HALLS=deck SIZE=512 npm run models -- ground_halls
"""
import os
import sys
import bpy
import numpy as np

os.environ['GROUND'] = ''  # chỉ mượn hàm, không nướng lại năm chất cũ
sys.path.insert(0, os.path.dirname(__file__))
import ground
from ground import Ground, fbm, voronoi, step, mix, rgb, SIZE

ground.MEAN['slate'] = 0.13
G01 = (np.arange(SIZE) + 0.5) / SIZE


def cells(nx, ny, shift=0.0, warp=0.0):
    """Lưới viên nx x ny, hàng lẻ lệch `shift`: (số viên, khoảng cách tới mép tính theo cạnh ngắn, x, y trong viên, hàng, cột)."""
    x = (G01[None, :] * nx + fbm(3, 1.3, 40) * warp) % nx
    y = (G01[:, None] * ny + fbm(3, 1.3, 40) * warp) % ny
    row = y.astype(int) % ny
    x = (x + (row % 2) * shift) % nx
    col = x.astype(int) % nx
    lx, ly = x - np.floor(x), y - np.floor(y)
    k = ny / nx  # viên dài thì mép dọc tính theo cùng đơn vị với mép ngang
    e = np.minimum(np.minimum(lx, 1 - lx) * k, np.minimum(ly, 1 - ly))
    return row * nx + col, e, lx, ly, row, col


def lay(e, who, n, joint, bevel, lift, tilt, lx, ly):
    """Mặt viên lát: nhô khỏi mạch, nghiêng lệch nhau."""
    top = step(joint, joint + bevel, e - np.maximum(fbm(8, 0.9) - 1.1, 0) * 0.06)
    t = ground.R.normal(0, tilt, (n, 3))[who]
    return top, (lift + t[..., 0] + t[..., 1] * (lx - 0.5) * 2 + t[..., 2] * (ly - 0.5) * 2) * top


def tile():
    """Gạch hoa nhà thờ: ô đen ô trắng xen nhau, vỡ, rêu bám mạch."""
    n = 8
    who, e, lx, ly, row, col = cells(n, n, 0, 0.014)
    R = ground.R
    top, h = lay(e, who, n * n, 0.02, 0.035, 0.07, 0.006, lx, ly)
    f1, f2, plate, m = voronoi(100, fbm(4, 1.2) * 0.012, fbm(4, 1.2) * 0.012)
    broken = (R.random(n * n) < 0.4)[who]
    crack = np.where(broken, step(0.004, 0.0008, f2 - f1), 0)
    gone = np.where(broken, (R.random(m) < 0.13)[plate], False) * 1.0
    mid, fine, vein = fbm(5, 1), fbm(70, 0.3), step(0.06, 0.0, np.abs(fbm(4, 1.1, 60)))
    dark = ((row + col) % 2)[..., None]
    face = np.where(dark, rgb(0.06, 0.085, 0.08), rgb(0.42, 0.42, 0.36)) * (R.uniform(0.8, 1.15, n * n)[who] * (1 + 0.1 * mid))[..., None]
    face = mix(face, np.where(dark, rgb(0.2, 0.24, 0.21), rgb(0.25, 0.27, 0.24)), vein * 0.5)
    # Hoa văn: vòng và chấm khảm giữa ô sáng
    q = np.hypot(lx - 0.5, ly - 0.5)
    ring = step(0.03, 0.012, np.abs(q - 0.3)) + step(0.1, 0.07, q)
    face = mix(face, np.where(dark, rgb(0.3, 0.28, 0.18), rgb(0.1, 0.13, 0.12)), np.clip(ring, 0, 1) * 0.75)
    grout = rgb(0.075, 0.085, 0.05) * (1 + 0.2 * fine[..., None])
    top = top * (1 - gone)
    h = h * (1 - gone) + mid * 0.004 + fine * 0.0012 - crack * 0.03
    colr = mix(grout, mix(face, grout, crack * 0.9), top)
    colr = mix(colr, rgb(0.09, 0.125, 0.05), step(0.9, 2.0, fbm(3, 1) + step(0.2, 0, e)) * 0.7)
    g = Ground(8.0, h, colr, 0.95 - 0.55 * top)
    for _ in range(300):
        g.stone(0.012 + 0.016 * R.pareto(2.6), rgb(0.2, 0.2, 0.17), sharp=R.random() < 0.5)
    return g


def paver():
    """Gạch chịu lửa ám khói, lát so le, vài viên cháy sém, vảy kim loại rơi vãi."""
    nx, ny = 7, 16
    who, e, lx, ly, _, _ = cells(nx, ny, 0.5, 0.022)
    R, n = ground.R, nx * ny
    top, h = lay(e, who, n, 0.045, 0.09, 0.055, 0.008, lx, ly)
    mid, fine, pit = fbm(5, 1), fbm(70, 0.3), np.maximum(fbm(40, 0.4) - 1.0, 0)
    soot = step(-0.3, 1.4, fbm(2, 1.2))
    hue = R.random(n)[who][..., None]
    face = mix(rgb(0.25, 0.2, 0.17), rgb(0.33, 0.22, 0.16), hue[..., 0]) * (R.uniform(0.65, 1.25, n)[who] * (1 + 0.12 * mid + 0.08 * fine))[..., None]
    face = mix(face, rgb(0.42, 0.36, 0.3), step(0.2, 0.1, e) * 0.35)
    face = mix(face, rgb(0.06, 0.055, 0.055), np.clip(soot * 0.75 + pit * 0.3, 0, 0.9))
    colr = mix(rgb(0.05, 0.046, 0.045), face, top)
    g = Ground(8.0, h - pit * 0.008 * top + fine * 0.0014, colr, 0.92 - 0.2 * top - 0.15 * soot * top)
    for _ in range(420):  # xỉ
        g.stone(0.012 + 0.02 * R.pareto(2.4), rgb(0.045, 0.042, 0.045), 0.55, sharp=1)
    for _ in range(90):
        g.stone(R.uniform(0.012, 0.03), rgb(0.4, 0.33, 0.25), 0.35, sharp=1)
    return g


def knuckle():
    """Nền hầm cốt: phiến đá viền quanh từng ô khảm đầu xương ống."""
    n = 4
    who, e, lx, ly, row, col = cells(n, n, 0, 0.012)
    R = ground.R
    border = step(0.13, 0.115, e)
    f1, f2, k, m = voronoi(2500)
    dome = np.sqrt(np.clip(1 - (f1 / 0.0125) ** 2, 0, 1))
    joint = step(0.0, 0.012, e) * step(0.005, 0.012, np.abs(e - 0.122)) * np.where(e < 0.122, step(0.0, 0.012, np.minimum(np.abs(lx - 0.5), np.abs(ly - 0.5))), 1)
    mid, fine = fbm(5, 1), fbm(70, 0.3)
    bone = mix(rgb(0.2, 0.15, 0.1), rgb(0.62, 0.54, 0.41) * R.uniform(0.7, 1.12, m)[k][..., None], step(0.1, 0.6, dome))
    bone = mix(bone, rgb(0.16, 0.115, 0.075), step(0.004, 0.0018, f1) * 0.7)  # lỗ tủy
    slab = rgb(0.29, 0.285, 0.28) * (R.uniform(0.85, 1.12, n * n)[who] * (1 + 0.13 * mid + 0.09 * fine))[..., None]
    colr = mix(bone, slab * (0.3 + 0.7 * joint[..., None]), border)
    dust = step(0.7, 2.0, fbm(3, 1.1))
    colr = mix(colr, rgb(0.4, 0.37, 0.32), dust * 0.6)
    h = np.where(border > 0.5, 0.05 * joint + mid * 0.004, 0.012 + dome * 0.032) + fine * 0.001
    g = Ground(8.0, h + dust * 0.012, colr, 0.8 - 0.12 * dome)
    for _ in range(160):
        g.stone(0.012 + 0.016 * R.pareto(2.6), rgb(0.5, 0.44, 0.34), sharp=R.random() < 0.6)
    return g


def ice():
    """Băng già: trong xanh sẫm, vết nứt trắng nhiều tầng, bọt khí, tuyết phủ mỏng."""
    w = lambda k=0.016: fbm(3, 1.2) * k
    a1, a2, big, m = voronoi(16, w(), w())
    b1, b2, small, k = voronoi(81, w(), w())
    c1, c2, _, _ = voronoi(400, w(0.008), w(0.008))
    R = ground.R
    mid, fine, soft = fbm(4, 1.1), fbm(60, 0.35), fbm(2, 1.3, 14)
    main, thin = step(0.0075, 0.0, a2 - a1), step(0.003, 0.0, b2 - b1) * step(-0.5, 0.6, mid)
    halo = step(0.05, 0.0, a2 - a1) + 0.5 * step(0.02, 0.0, b2 - b1)
    deep = mix(rgb(0.04, 0.13, 0.2), rgb(0.12, 0.27, 0.36), step(-1.6, 1.8, soft + mid * 0.4)) * (R.uniform(0.85, 1.15, m)[big])[..., None]
    deep = mix(deep, rgb(0.27, 0.45, 0.54), np.clip(halo * 0.45, 0, 0.6))
    bubbles = step(0.0042, 0.0028, c1) * step(0.2, 1.2, fbm(3, 1))
    deep = mix(deep, rgb(0.6, 0.76, 0.82), np.clip(main + thin * 0.75 + bubbles * 0.7, 0, 0.95))
    snow = step(0.75, 1.5, fbm(3, 1.1) + fine * 0.12)
    colr = mix(deep, rgb(0.62, 0.7, 0.78) * (1 + 0.05 * fine[..., None]), snow * 0.9)
    h = R.normal(0, 0.006, m)[big] + soft * 0.006 - main * 0.03 - thin * 0.008 + snow * 0.03 + fine * 0.0008
    g = Ground(8.0, h, colr, 0.3 + 0.55 * snow + 0.3 * main)
    for _ in range(150):
        g.stone(R.uniform(0.015, 0.05), rgb(0.6, 0.75, 0.83), 0.3, sharp=1, sink=0.3)
    return g


def deck():
    """Ván sàn tàu: thớ gỗ, mạch hắc ín, đinh, vài tấm mục."""
    nx, ny = 2, 18
    R, n = ground.R, nx * ny
    y = G01[:, None] * ny + fbm(3, 1.4, 12) * 0.012
    row = y.astype(int) % ny
    x = (G01[None, :] * nx + R.random(ny)[row]) % nx
    col = x.astype(int) % nx
    who, lx, ly = row * nx + col, x - np.floor(x), y - np.floor(y)
    e = np.minimum(np.minimum(lx, 1 - lx) * ny / nx, np.minimum(ly, 1 - ly))
    e = e - np.maximum(fbm(9, 0.8, 200, (0.4, 1.5)) - 1.1, 0) * 0.07
    top = step(0.02, 0.07, e)
    # Thớ dọc ván, mỗi tấm một đoạn khác nhau
    grain, slow = fbm(5, 0.6, 1e9, (6, 0.35)), fbm(2, 1.0, 1e9, (5, 0.4))
    off = R.integers(0, SIZE, n)[who]
    grain, slow = grain[(np.arange(SIZE)[:, None] + off) % SIZE, np.arange(SIZE)[None, :]], slow[(np.arange(SIZE)[:, None] + off) % SIZE, np.arange(SIZE)[None, :]]
    tone = R.uniform(0.62, 1.3, n)[who]
    wood = mix(rgb(0.16, 0.1, 0.062), rgb(0.36, 0.25, 0.16), step(-1.5, 1.6, grain + slow * 0.6)) * tone[..., None]
    wood = mix(wood, rgb(0.33, 0.31, 0.26) * tone[..., None], step(0.2, 1.6, fbm(3, 1)) * 0.5)  # bạc muối
    rot = (R.random(n) < 0.16)[who] * step(0.1, 0.9, fbm(6, 0.9))
    wood = mix(wood, rgb(0.055, 0.045, 0.035), rot * 0.8)
    nail = np.zeros((SIZE, SIZE))
    for u in (0.02, 0.98):
        for v in (0.28, 0.72):
            nail = np.maximum(nail, step(0.012, 0.007, np.hypot((lx - u), (ly - v) * nx / ny)))
    wood = mix(wood, rgb(0.05, 0.035, 0.03), nail)
    colr = mix(rgb(0.022, 0.018, 0.016), wood, top)
    h = (0.05 + R.normal(0, 0.006, n)[who] + 0.012 * np.sqrt(np.clip(e, 0, 0.3)) + grain * 0.0035 - rot * 0.03 + nail * 0.004) * top
    g = Ground(6.0, h, colr, 0.86 - 0.16 * top + 0.1 * rot)
    for _ in range(120):
        g.stone(0.01 + 0.012 * R.pareto(2.6), rgb(0.3, 0.27, 0.2), sharp=1)
    return g


def slate():
    """Bờ đá đen: phiến nứt dài xếp lớp, sỏi tròn ướt."""
    w = lambda: fbm(3, 1.1, 1e9, (0.6, 1.3)) * 0.028
    a1, a2, big, m = voronoi(36, w(), w())
    b1, b2, small, k = voronoi(196, w(), w())
    R = ground.R
    mid, fine, layer = fbm(5, 1), fbm(70, 0.3), fbm(3, 0.8, 1e9, (0.4, 2.6))
    gap, thin = step(0.0, 0.016, a2 - a1), step(0.0, 0.005, b2 - b1)
    h = (0.05 + R.normal(0, 0.018, m)[big] + np.floor(layer * 2) / 2 * 0.006 + R.normal(0, 0.003, k)[small]) * gap - (1 - thin) * 0.008 + mid * 0.004 + fine * 0.0012
    face = rgb(0.12, 0.125, 0.145) * (R.uniform(0.6, 1.3, m)[big] * R.uniform(0.9, 1.1, k)[small] * (1 + 0.14 * mid + 0.12 * fine))[..., None]
    face = mix(face, rgb(0.27, 0.28, 0.31), step(0.03, 0.014, a2 - a1) * step(-0.4, 1.0, fbm(8, 0.8)) * 0.6)
    colr = mix(rgb(0.02, 0.02, 0.026), face, gap * (0.5 + 0.5 * thin))
    g = Ground(8.0, h, colr, 0.75 - 0.25 * gap)
    for _ in range(900):
        p = g.spot()
        if g.at(*p) < 0.03 or R.random() < 0.12:
            g.stone(0.02 + 0.022 * R.pareto(2.5), rgb(0.1, 0.105, 0.125) * R.uniform(0.6, 1.8), 0.4, at=p, sink=0.35)
    return g


for name in os.environ.get('HALLS', 'tile paver knuckle ice deck slate').split():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ground.BALL = ground.ball()
    ground.R = np.random.default_rng(sum(map(ord, name)))
    ground.render(name, globals()[name]())
