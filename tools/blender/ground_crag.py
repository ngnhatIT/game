"""Nướng vân đá vách, chiếu theo ba trục thế giới trong propModels.js: npm run models -- ground_crag. Nhìn thẳng vào mặt vách, trục dọc của ảnh là trục Y của game."""
import os
os.environ['GROUND'] = ''
os.environ.setdefault('SIZE', '512')
import sys
sys.path.insert(0, os.path.dirname(__file__))
import bpy
import numpy as np
import ground
from ground import SIZE, Ground, fbm, mix, rgb, step, voronoi


def facets(cells, tilt, warp):
    """Mặt đá chẻ: mỗi ô một mặt phẳng nghiêng riêng, mép ô gãy gọn."""
    g = (np.arange(SIZE) + 0.5) / SIZE
    wx, wy = fbm(3, 1.0, 30) * warp, fbm(3, 1.0, 30) * warp
    f1, f2, who, n = voronoi(cells, wx, wy)
    a, b = ground.R.normal(0, tilt, n)[who], ground.R.normal(0, tilt, n)[who]
    side = int(round(cells ** 0.5))
    u, v = np.meshgrid(g, g)
    # Tọa độ trong ô, tự khép ở mép ảnh
    fold = lambda t: (t * side) % 1 - 0.5
    return fold(u + wx) * a + fold(v + wy) * b + ground.R.normal(0, tilt * 0.5, n)[who], f2 - f1


def crag():
    big, mid, grit = fbm(2, 1.2, 14), fbm(9, 0.8), fbm(60, 0.1)
    y = np.arange(SIZE)[:, None] / SIZE
    # Thớ nằm ngang: dày mỏng xen nhau, lượn theo nhiễu lớn
    bend = fbm(1, 1.6, 6) * 0.03
    lay = np.sin((y + bend) * 6.28318 * 5) * 0.5 + np.sin((y + bend * 1.4) * 6.28318 * 13 + 1.3) * 0.35
    ledge = step(0.35, 0.75, lay)
    f_big, e_big = facets(16, 0.13, 0.016)
    f_small, e_small = facets(100, 0.035, 0.009)
    _, crack, _, _ = (lambda r: (r[0], r[1] - r[0], r[2], r[3]))(voronoi(9, fbm(2, 1.0, 40) * 0.03, fbm(2, 1.0, 40) * 0.03))
    split = step(0.013, 0.0, crack) * step(-0.5, 0.5, big)
    pit = step(1.5, 2.6, fbm(26, 0.5))
    h = f_big + f_small + ledge * 0.045 + big * 0.03 + mid * 0.012 + grit * 0.0045 - split * 0.11 - pit * 0.03
    tone = np.clip(0.5 + 0.22 * lay + 0.2 * big + 0.12 * mid, 0, 1)
    col = mix(rgb(0.13, 0.128, 0.13), rgb(0.3, 0.29, 0.272), tone) * (1 + 0.1 * grit[..., None])
    lip = step(0.03, 0.004, np.minimum(e_big, e_small * 1.6)) * step(-0.6, 0.9, mid)  # cạnh sứt sáng hơn mặt cũ
    col = mix(col, rgb(0.42, 0.405, 0.38), lip * 0.5)
    col = mix(col, rgb(0.045, 0.042, 0.042), np.maximum(split, pit * 0.7) * 0.85)
    return Ground(4.0, h, col, 0.82 + 0.1 * mid * 0.5)


bpy.ops.wm.read_factory_settings(use_empty=True)
ground.BALL = ground.ball()
ground.R = np.random.default_rng(41)
ground.MEAN['crag'] = 0.19
ground.render('crag', crag())
