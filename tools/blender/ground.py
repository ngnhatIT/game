"""Nướng vân mặt đất ra public/textures: npm run models -- ground. Đất rễ cây, đá lát, tro nứt, bùn, tuyết, muối nứt, đá bến cảng, ván cầu tàu, cát san hô.

Mỗi chất hai ảnh WebP lặp được: <tên>.webp = màu + độ cao (alpha), <tên>-n.webp = pháp tuyến x, y + độ nhám.
Mặt đất là lưới cao thấp thật cùng đá, rễ, lá rải lên, chụp thẳng từ trên xuống; chín bản kề nhau nên mép tự khớp.
Thử nhanh: GROUND=soil SIZE=512 npm run models -- ground
"""
import os
import sys
import tempfile
import bpy
import numpy as np

SIZE = int(os.environ.get('SIZE', 1024))
ONLY = os.environ.get('GROUND', 'soil flag ash mud snow salt quay deck reef').split()
OUT = 'public/textures'
MEAN = {'ash': 0.125, 'quay': 0.15}  # độ sáng trung bình (tuyến tính), còn lại 0.19 để màu đỉnh của từng miền nhuộm lên như nhau; tro tối hơn kẻo nuốt vùng cảnh báo
R = None


# ---------- trường cao thấp lặp được ----------

def fbm(lo, beta=1.0, hi=1e9, stretch=(1, 1)):
    """Nhiễu từ phổ tần nên tự lặp; trả về trung bình 0, độ lệch 1."""
    f = np.fft.fftfreq(SIZE, 1 / SIZE)
    k = np.hypot(f[None, :] * stretch[0], f[:, None] * stretch[1])
    amp = np.where((k >= lo) & (k <= hi), 1 / np.maximum(k, 1) ** (beta + 1), 0)
    n = np.fft.ifft2(np.fft.fft2(R.standard_normal((SIZE, SIZE))) * amp).real
    return n / n.std()


def voronoi(cells, wx=0, wy=0):
    """F1, F2 (đơn vị: một lần lặp) và số ô của điểm gần nhất."""
    g = (np.arange(SIZE) + 0.5) / SIZE
    x, y = g[None, :] + wx, g[:, None] + wy
    f1, f2, who = np.full((SIZE, SIZE), 9.0), np.full((SIZE, SIZE), 9.0), np.zeros((SIZE, SIZE), int)
    side = int(round(cells ** 0.5))
    pts = [((i + R.uniform(0.08, 0.92)) / side, (j + R.uniform(0.08, 0.92)) / side) for i in range(side) for j in range(side)]
    for n, (px, py) in enumerate(pts):
        d = np.hypot((x - px + 0.5) % 1 - 0.5, (y - py + 0.5) % 1 - 0.5)
        near = d < f1
        f2 = np.where(near, f1, np.minimum(f2, d))
        f1 = np.where(near, d, f1)
        who[near] = n
    return f1, f2, who, len(pts)


def step(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, k):
    return a + (b - a) * np.asarray(k)[..., None]


def rgb(*c):
    return np.array(c, float)


# ---------- lưới ----------

class Ground:
    def __init__(self, span, h, col, rough):
        self.span, self.h = span, h
        self.v, self.f, self.c, self.n = [], [], [], 0
        g = np.arange(SIZE + 1) / SIZE * span
        x, y = np.meshgrid(g, g)
        wrap = lambda a: np.concatenate([np.concatenate([a, a[:, :1]], 1), np.concatenate([a[:1], a[:1, :1]], 1)], 0)
        i = np.arange(SIZE * (SIZE + 1)).reshape(SIZE, SIZE + 1)[:, :-1].ravel()
        self.put(np.stack([x, y, wrap(h)], -1).reshape(-1, 3), np.stack([i, i + 1, i + SIZE + 2, i + SIZE + 1], -1),
                 np.concatenate([wrap(col), wrap(rough)[..., None]], -1).reshape(-1, 4))

    def put(self, v, f, c):
        self.v.append(v), self.f.append(f + self.n), self.c.append(np.broadcast_to(c, (len(v), 4)))
        self.n += len(v)

    def at(self, x, y):
        k = SIZE / self.span
        return self.h[(np.asarray(y) * k).astype(int) % SIZE, (np.asarray(x) * k).astype(int) % SIZE]

    def spot(self):
        return R.uniform(0, self.span, 2)

    def stone(self, r, col, rough=0.8, sink=0.35, flat=0.65, sharp=0.0, at=None):
        x, y, r = *(self.spot() if at is None else at), min(r, 0.2 if sharp else 0.12)
        v = BALL[0].copy()
        for _ in range(14 if sharp else 8):  # gọt vài mặt cho ra hòn đá thay vì hòn bi
            d = R.standard_normal(3)
            d /= np.linalg.norm(d)
            over = np.maximum(v @ d - R.uniform(0.45, 0.85), 0)
            v -= over[:, None] * d * (1 if sharp else 0.75)
        v *= [r * R.uniform(0.75, 1.3), r * R.uniform(0.75, 1.1), r * flat]
        a = R.uniform(0, 6.28)
        v = v @ np.array([[np.cos(a), np.sin(a), 0], [-np.sin(a), np.cos(a), 0], [0, 0, 1]])
        v += [x, y, self.at(x, y) + r * flat * (1 - 2 * sink)]
        self.put(v, BALL[1], np.array([*(np.array(col) * R.uniform(0.75, 1.25)), rough]))

    def tube(self, pts, rad, col, rough=0.85, ring=7, rise=0.2):
        """Ống bám mặt đất: rễ, cành khô."""
        pts, rad = np.array(pts), np.array(rad)
        t = np.gradient(pts, axis=0)
        t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9
        side = np.stack([-t[:, 1], t[:, 0]], -1)
        a = np.arange(ring) / ring * 6.2832
        z = self.at(pts[:, 0], pts[:, 1])
        z = np.convolve(np.pad(z, 3, 'edge'), np.ones(7) / 7, 'valid') + rad * rise
        knot = 1 + 0.16 * np.sin(np.arange(len(pts)) * 1.7 + R.uniform(0, 6))[:, None] * np.cos(a * 2 + 1)[None]
        v = np.empty((len(pts), ring, 3))
        v[..., :2] = pts[:, None] + side[:, None] * (np.cos(a)[None] * rad[:, None] * knot)[..., None]
        v[..., 2] = z[:, None] + np.sin(a)[None] * rad[:, None] * knot
        i = np.arange((len(pts) - 1) * ring).reshape(-1, ring)
        j = np.roll(i, -1, 1)
        streak = (0.8 + 0.4 * R.random((len(pts), ring)))[..., None] * np.array(col)
        self.put(v.reshape(-1, 3), np.stack([i, j, j + ring, i + ring], -1).reshape(-1, 4), np.concatenate([streak, np.full((*streak.shape[:2], 1), rough)], -1).reshape(-1, 4))

    def root(self, r, length, col, yaw=None, at=None, depth=0):
        p, a = np.array(self.spot() if at is None else at), R.uniform(0, 6.28) if yaw is None else yaw
        n, pts, turn = int(length / 0.05), [], 0.0
        for i in range(n):
            turn = turn * 0.85 + R.normal(0, 0.07)
            a += turn * 0.5
            pts.append(p)
            p = p + 0.05 * np.array([np.cos(a), np.sin(a)])
            if depth < 2 and i > 4 and R.random() < 0.05:
                self.root(r * (1 - i / n) * 0.6, length * 0.45, col, a + R.choice([-1, 1]) * R.uniform(0.4, 0.9), p, depth + 1)
        k = np.arange(n) / n
        self.tube(pts, r * (1 - k * 0.85), col, rise=0.25 - 0.9 * k ** 3, ring=10)

    def twig(self, length, r, col):
        p, a, pts = self.spot(), R.uniform(0, 6.28), []
        for i in range(9):
            pts.append(p)
            a += R.normal(0, 0.16)
            p = p + length / 9 * np.array([np.cos(a), np.sin(a)])
        self.tube(pts, r * np.linspace(1, 0.45, 9), col, ring=6, rise=1.1)

    def leaf(self, size, col):
        x, y = self.spot()
        t, s = np.meshgrid(np.linspace(0, 1, 7), np.linspace(-1, 1, 5))
        wide = np.abs(np.sin(t * 3.1416)) ** 0.8 * (1 - t * 0.35) * 0.36
        curl, a = R.uniform(-0.25, 0.45), R.uniform(0, 6.28)
        u, w = (t - 0.5) * size, s * wide * size
        z = self.at(x, y) + 0.012 + size * (0.22 * s ** 2 * curl + curl * (t - 0.5) ** 2 + 0.05 * np.abs(s) * wide)
        v = np.stack([x + u * np.cos(a) - w * np.sin(a), y + u * np.sin(a) + w * np.cos(a), z], -1).reshape(-1, 3)
        i = (np.arange(4)[:, None] * 7 + np.arange(6)).ravel()
        c = np.array(col) * R.uniform(0.6, 1.3) * (0.8 + 0.3 * np.abs(s))[..., None]
        self.put(v, np.stack([i, i + 1, i + 8, i + 7], -1), np.concatenate([c, np.full((5, 7, 1), 0.7)], -1).reshape(-1, 4))

    def build(self):
        v, f, c = np.concatenate(self.v), [np.asarray(x) for x in self.f], np.concatenate(self.c)
        me = bpy.data.meshes.new('ground')
        loops = np.concatenate([x.ravel() for x in f])
        sizes = np.concatenate([np.full(len(x), x.shape[1]) for x in f])
        me.vertices.add(len(v)), me.loops.add(len(loops)), me.polygons.add(len(sizes))
        me.vertices.foreach_set('co', v.ravel())
        me.loops.foreach_set('vertex_index', loops)
        me.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(sizes)[:-1]]))
        me.update(calc_edges=True)
        me.shade_smooth()
        me.attributes.new('paint', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', c.astype(np.float32).ravel())
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                o = bpy.data.objects.new('ground', me)
                o.location = (i * self.span, j * self.span, 0)
                bpy.context.collection.objects.link(o)


BALL = None


def ball():
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1)
    o = bpy.context.object
    v = np.array([x.co for x in o.data.vertices])
    f = np.array([tuple(p.vertices) for p in o.data.polygons])
    bpy.data.objects.remove(o)
    return v, f


# ---------- chụp từ trên xuống ----------

def material(kind, lo, hi):
    m = bpy.data.materials.new(kind)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    N.clear()
    out, em = N.new('ShaderNodeOutputMaterial'), N.new('ShaderNodeEmission')
    L.new(em.outputs[0], out.inputs['Surface'])

    def math(op, a, b):
        n = N.new('ShaderNodeVectorMath')
        n.operation = op
        for s, x in zip(n.inputs, (a, b)):
            if hasattr(x, 'node'):
                L.new(x, s)
            else:
                s.default_value = x
        return n.outputs[0]
    if kind in ('color', 'rough'):
        p = N.new('ShaderNodeAttribute')
        p.attribute_name = 'paint'
        if kind == 'rough':
            src = p.outputs['Alpha']
        else:
            # Khe hở tối đi hai cỡ: kẽ quanh sỏi và vùng trũng.
            src = p.outputs['Color']
            for dist, floor in ((0.05, 0.3), (0.3, 0.45)):
                ao = N.new('ShaderNodeAmbientOcclusion')
                ao.samples, ao.inputs['Distance'].default_value = 16, dist
                src = math('MULTIPLY', src, math('ADD', math('MULTIPLY', ao.outputs['AO'], (1 - floor,) * 3), (floor,) * 3))
    else:
        g = N.new('ShaderNodeNewGeometry')
        if kind == 'normal':
            src = math('ADD', math('MULTIPLY', g.outputs['Normal'], (0.5,) * 3), (0.5,) * 3)
        else:
            src = math('MULTIPLY', math('SUBTRACT', g.outputs['Position'], (0, 0, lo)), (0, 0, 1 / (hi - lo)))
    L.new(src, em.inputs['Color'])
    return m


def shoot(kind, lo=0, hi=1):
    s = bpy.context.scene
    bpy.context.view_layer.material_override = material(kind, lo, hi)
    s.cycles.samples = 48 if kind == 'color' else 16
    s.render.filepath = os.path.join(tempfile.mkdtemp(), 'x.exr')
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(s.render.filepath)
    px = np.empty(SIZE * SIZE * 4, np.float32)
    img.pixels.foreach_get(px)
    return px.reshape(SIZE, SIZE, 4)[..., :3]


def save(name, rgb_, alpha=None):
    px = np.ones((SIZE, SIZE, 4), np.float32)
    px[..., :3] = np.clip(rgb_, 0, 1)
    if alpha is not None:
        px[..., 3] = alpha
    img = bpy.data.images.new(name, SIZE, SIZE, alpha=alpha is not None)
    img.alpha_mode = 'CHANNEL_PACKED'
    img.pixels.foreach_set(px.ravel())
    img.file_format = 'WEBP'
    path = f'{OUT}/{name}.webp'
    img.save(filepath=path, quality=86)
    print(path, os.path.getsize(path) // 1024, 'KB')


def render(name, g):
    g.build()
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.use_denoising = False
    s.render.resolution_x = s.render.resolution_y = SIZE
    s.render.image_settings.file_format, s.render.image_settings.color_depth = 'OPEN_EXR', '32'
    s.view_settings.view_transform = 'Raw'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.type, cam.data.ortho_scale = 'ORTHO', g.span
    cam.location = (g.span / 2, g.span / 2, 10)
    bpy.context.collection.objects.link(cam)
    s.camera = cam
    color, normal, rough = shoot('color'), shoot('normal'), shoot('rough')
    height = shoot('height', -2, 2)[..., 2]
    color *= MEAN.get(name, 0.19) / (color @ [0.2126, 0.7152, 0.0722]).mean()
    lo, hi = np.percentile(height, [0.5, 99.5])
    height = np.clip((height - lo) / (hi - lo), 0, 1)
    srgb = np.where(color < 0.0031308, color * 12.92, 1.055 * np.maximum(color, 1e-6) ** (1 / 2.4) - 0.055)
    # Alpha nén không mất mát nên chỉ giữ 40 bậc; không để về 0 vì WebP bỏ màu ở chỗ trong suốt.
    save(name, srgb, np.round(height * 40) / 40 * 0.9 + 0.1)
    save(name + '-n', np.stack([normal[..., 0], normal[..., 1], rough[..., 0]], -1))


# ---------- từng chất ----------

def soil():
    wx, wy = fbm(3, 1.2) * 0.012, fbm(3, 1.2) * 0.012
    f1, f2, _, _ = voronoi(420, wx, wy)
    big, mid, fine = fbm(2, 1.2, 12), fbm(8, 0.8), fbm(60, 0.3)
    clod = step(0.0, 0.03, f2 - f1) * np.maximum(0.5 + 0.5 * fbm(5, 1), 0)
    h = big * 0.045 + clod * 0.035 + mid * 0.016 + fine * 0.004
    col = mix(rgb(0.1, 0.086, 0.07), rgb(0.22, 0.2, 0.17), step(-1.8, 2.0, mid + big * 0.25 + clod))
    col = mix(col, rgb(0.13, 0.15, 0.075), step(0.5, 1.7, fbm(3, 1) + fine * 0.3) * 0.75)  # rêu
    g = Ground(6.0, h, col, 0.93 - 0.1 * step(0, 2, mid))
    for _ in range(7):
        g.root(R.uniform(0.05, 0.1), R.uniform(2.2, 4.2), rgb(0.17, 0.125, 0.085))
    for _ in range(520):
        g.stone(0.018 + 0.03 * R.pareto(2.4), rgb(0.2, 0.195, 0.185), sink=R.uniform(0.25, 0.6)) if R.random() < 0.8 else g.stone(R.uniform(0.02, 0.05), rgb(0.25, 0.23, 0.19), sharp=1)
    for _ in range(26):
        g.stone(R.uniform(0.09, 0.2), rgb(0.18, 0.18, 0.175), sink=R.uniform(0.35, 0.6), flat=0.5, sharp=1)
    for _ in range(46):
        g.twig(R.uniform(0.2, 0.7), R.uniform(0.008, 0.017), rgb(0.19, 0.14, 0.09))
    for _ in range(170):
        g.leaf(R.uniform(0.1, 0.2), [rgb(0.25, 0.13, 0.05), rgb(0.2, 0.15, 0.07), rgb(0.13, 0.085, 0.05)][R.integers(3)])
    return g


def slabs(cells=8):
    """Xếp phiến 1 hoặc 2 ô cho kín vòng lặp; trả về số phiến và khoảng cách tới mép ở mỗi điểm (đơn vị ô)."""
    owner, blocks = -np.ones((cells, cells), int), []
    for y in range(cells):
        for x in range(cells):
            if owner[y, x] >= 0:
                continue
            w, h = [(2, 2), (2, 1), (1, 2), (1, 1), (2, 1)][R.integers(5)]
            ys, xs = np.meshgrid((y + np.arange(h)) % cells, (x + np.arange(w)) % cells)
            if (owner[ys, xs] >= 0).any():
                w = h = 1
                ys, xs = y, x
            owner[ys, xs] = len(blocks)
            blocks.append((x, y, w, h))
    return owner, np.array(blocks)


def flag():
    n = 9
    owner, blocks = slabs(n)
    g01 = (np.arange(SIZE) + 0.5) / SIZE * n
    x = (g01[None, :] + fbm(2, 1.5, 20) * 0.03 + fbm(20, 0.6) * 0.012) % n
    y = (g01[:, None] + fbm(2, 1.5, 20) * 0.03 + fbm(20, 0.6) * 0.012) % n
    who = owner[y.astype(int) % n, x.astype(int) % n]
    b = blocks[who]
    lx, ly = (x - b[..., 0]) % n, (y - b[..., 1]) % n
    w, d = b[..., 2], b[..., 3]
    qx, qy = np.minimum(lx, w - lx), np.minimum(ly, d - ly)
    rough_edge = fbm(6, 0.9)
    e = np.where((qx < 0.16) & (qy < 0.16), 0.16 - np.hypot(0.16 - qx, 0.16 - qy), np.minimum(qx, qy))
    e = e - np.maximum(rough_edge - 0.9, 0) * 0.11 - 0.022
    top = step(0, 0.07, e)
    tilt = R.normal(0, 0.012, (len(blocks), 3))[who]
    f1, f2, plate, m = voronoi(64, fbm(4, 1.2) * 0.012, fbm(4, 1.2) * 0.012)
    cracked = (R.random(len(blocks)) < 0.38)[who]
    crack = np.where(cracked, step(0.0042, 0.0008, f2 - f1), 0)
    pit, mid, fine = np.maximum(fbm(40, 0.4) - 1.1, 0), fbm(5, 1), fbm(70, 0.3)
    drop = np.where(cracked, R.normal(0, 0.007, m)[plate], 0)
    stone = 0.1 + tilt[..., 0] * 2 + tilt[..., 1] * (lx - w / 2) * 1.6 + tilt[..., 2] * (ly - d / 2) * 1.6 + drop + mid * 0.006 - pit * 0.012 + fine * 0.0016 - crack * 0.04
    dirt = 0.012 + fbm(10, 0.8) * 0.01 + fine * 0.003
    h = dirt + (stone - dirt) * top
    tone = R.uniform(0.72, 1.25, len(blocks))[who] * np.where(cracked, R.uniform(0.9, 1.1, m)[plate], 1)
    warm = R.uniform(-1, 1, len(blocks))[who][..., None] * rgb(0.012, 0, -0.012)
    face = (rgb(0.2, 0.195, 0.188) + warm) * (tone * (1 + 0.13 * mid + 0.1 * fine))[..., None]
    face = mix(face, rgb(0.33, 0.32, 0.3), step(0.13, 0.05, e) * step(-0.6, 1.2, rough_edge) * 0.55)  # gờ mòn sáng
    face = mix(face, rgb(0.07, 0.066, 0.06), np.clip(crack + pit * 0.4, 0, 0.9))
    face = mix(face, rgb(0.12, 0.14, 0.075), step(0.9, 2.2, fbm(4, 1) + step(0.3, 0, e)) * 0.6)
    col = mix(rgb(0.12, 0.105, 0.085) * (1 + 0.25 * fine[..., None]), face, top)
    g = Ground(8.0, h, col, 0.95 - 0.33 * top + 0.1 * np.clip(mid * 0.5, -1, 1))
    for _ in range(900):
        p = g.spot()
        if g.at(*p) < 0.05 or R.random() < 0.07:
            g.stone(0.012 + 0.014 * R.pareto(2.6), rgb(0.2, 0.19, 0.175), at=p, sharp=R.random() < 0.4)
    for _ in range(20):
        g.stone(R.uniform(0.04, 0.09), rgb(0.22, 0.215, 0.205), sharp=1, sink=0.15, flat=0.45)
    return g


def ash():
    warp = lambda: fbm(3, 1.1) * 0.014 + fbm(24, 0.6) * 0.0016
    a1, a2, big, m = voronoi(49, warp(), warp())
    b1, b2, small, k = voronoi(400, warp(), warp())
    drift, mid, fine = step(-0.1, 1.3, fbm(2, 1.3)), fbm(8, 0.8), fbm(70, 0.3)
    wide, thin = step(0.0, 0.017, a2 - a1), step(0.0, 0.007, b2 - b1)
    curl = step(0.05, 0.0, a2 - a1) * 0.02
    plates = (0.03 + R.normal(0, 0.012, m)[big] + curl) * wide + (R.normal(0, 0.005, k)[small] + 0.018) * thin * wide - 0.07 * (1 - wide)
    dust = 0.02 + fbm(2, 1.5, 30) * 0.022 + fbm(18, 0.9, 200, (1, 2.6)) * 0.0035
    h = plates + mid * 0.004
    h = h + (np.maximum(dust, h * 0.55) - h) * drift + fine * 0.0012
    cake = rgb(0.17, 0.165, 0.165) * (R.uniform(0.75, 1.2, m)[big] * R.uniform(0.9, 1.1, k)[small] * (1 + 0.1 * mid))[..., None]
    cake = mix(rgb(0.028, 0.025, 0.025), cake, (0.45 + 0.55 * thin) * wide)
    col = mix(cake, rgb(0.27, 0.265, 0.265) * (1 + 0.06 * fine[..., None]), drift * 0.85)
    g = Ground(7.0, h, col, 0.96 - 0.16 * (1 - drift) * wide)
    for _ in range(420):
        g.stone(0.014 + 0.022 * R.pareto(2.4), rgb(0.05, 0.047, 0.047) if R.random() < 0.6 else rgb(0.19, 0.185, 0.18), sharp=1, sink=R.uniform(0.2, 0.5))
    for _ in range(34):
        g.stone(R.uniform(0.08, 0.17), rgb(0.12, 0.115, 0.12), sharp=1, sink=R.uniform(0.35, 0.55), flat=0.55)
    for _ in range(50):
        g.twig(R.uniform(0.15, 0.5), R.uniform(0.01, 0.024), rgb(0.035, 0.032, 0.032))
    return g


def mud():
    big, mid, fine = fbm(2, 1.3, 14), fbm(7, 1.0), fbm(50, 0.5)
    h = big * 0.04 + mid * 0.014
    s, g01 = 7.0, (np.arange(SIZE) + 0.5) / SIZE * 7.0
    for _ in range(16):  # vết giày: từng dãy bước chân, mép bùn trồi lên
        p, a = R.uniform(0, s, 2), R.uniform(0, 6.28)
        for i in range(R.integers(3, 7)):
            a += R.normal(0, 0.12)
            p = p + 0.62 * np.array([np.cos(a), np.sin(a)])
            c = p + (0.13 if i % 2 else -0.13) * np.array([-np.sin(a), np.cos(a)])
            dx, dy = (g01[None, :] - c[0] + s / 2) % s - s / 2, (g01[:, None] - c[1] + s / 2) % s - s / 2
            u, w = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a)
            q = np.hypot(u / 0.17, w / (0.075 + 0.02 * np.tanh(u * 12)))
            h = h - 0.035 * step(1.15, 0.75, q) + 0.014 * np.exp(-((q - 1.35) / 0.25) ** 2)
    level = -0.035
    flat = step(level + 0.03, level, h)
    h = np.where(h < level, level + (h - level) * 0.15, h) + fine * 0.0022 * (1 - flat)
    col = mix(rgb(0.2, 0.172, 0.135), rgb(0.1, 0.087, 0.07), step(0.06, -0.05, h + mid * 0.01))
    col = mix(col, rgb(0.14, 0.15, 0.08), step(0.9, 2, fbm(3, 1)) * 0.5) * (1 + 0.08 * fine[..., None])
    g = Ground(s, h, col, 0.78 - 0.4 * flat - 0.12 * step(0.02, -0.03, h))
    for _ in range(260):
        g.stone(0.016 + 0.026 * R.pareto(2.6), rgb(0.21, 0.205, 0.19), 0.6, sink=R.uniform(0.35, 0.65))
    for _ in range(14):
        g.stone(R.uniform(0.08, 0.16), rgb(0.19, 0.19, 0.18), 0.6, sink=0.55, flat=0.5)
    for _ in range(80):
        g.leaf(R.uniform(0.09, 0.18), rgb(0.17, 0.12, 0.06))
    for _ in range(60):
        g.twig(R.uniform(0.15, 0.6), R.uniform(0.007, 0.014), rgb(0.16, 0.13, 0.08))
    return g


def snow():
    # Sóng gió: dải dài một phía dốc, phía kia thoải.
    w = fbm(3, 1.0, 60, (0.45, 1.5))
    lip = np.maximum(w, 0.15 * w)
    soft, fine = fbm(2, 1.4, 12), fbm(60, 0.35)
    f1, f2, plate, m = voronoi(300, fbm(4, 1) * 0.01, fbm(4, 1) * 0.01)
    crust = step(0.6, 1.3, fbm(3, 1.1))
    h = soft * 0.03 + lip * 0.021 + fine * 0.0014 + crust * (step(0, 0.008, f2 - f1) * 0.022 + R.normal(0, 0.007, m)[plate])
    col = mix(rgb(0.72, 0.76, 0.84), rgb(0.86, 0.88, 0.92), step(-1, 1.2, lip)) * (1 + 0.03 * fine[..., None])
    g = Ground(8.0, h, col, 0.85 - 0.2 * crust)
    for _ in range(60):
        g.stone(0.02 + 0.03 * R.pareto(2.6), rgb(0.3, 0.31, 0.34), sharp=1, sink=0.4)
    for _ in range(110):  # cục tuyết vỡ
        g.stone(R.uniform(0.02, 0.07), rgb(0.86, 0.88, 0.93), 0.85, sink=0.4)
    for _ in range(70):
        g.twig(R.uniform(0.1, 0.35), 0.007, rgb(0.24, 0.21, 0.18))
    return g


def comb(cols, rows, jitter, wx=0, wy=0):
    """Như voronoi nhưng điểm xếp so le thành tổ ong; `rows` chẵn thì khép kín vòng lặp."""
    g = (np.arange(SIZE) + 0.5) / SIZE
    x, y = g[None, :] + wx, g[:, None] + wy
    f1, f2, who = np.full((SIZE, SIZE), 9.0), np.full((SIZE, SIZE), 9.0), np.zeros((SIZE, SIZE), int)
    for n in range(cols * rows):
        j, i = divmod(n, cols)
        px, py = (i + (j % 2) / 2 + R.uniform(-jitter, jitter)) / cols, (j + R.uniform(-jitter, jitter)) / rows
        d = np.hypot((x - px + 0.5) % 1 - 0.5, (y - py + 0.5) % 1 - 0.5)
        near = d < f1
        f2 = np.where(near, f1, np.minimum(f2, d))
        f1 = np.where(near, d, f1)
        who[near] = n
    return f1, f2, who, cols * rows


def salt():
    # Mặt ruộng muối: mảng sáu cạnh, muối đùn thành gờ trắng dọc đường nứt.
    f1, f2, who, m = comb(6, 6, 0.13, fbm(4, 1.1) * 0.006, fbm(4, 1.1) * 0.006)
    s1, s2, _, _ = voronoi(900, fbm(6, 1) * 0.004, fbm(6, 1) * 0.004)
    e, mid, fine, big = f2 - f1, fbm(7, 0.8), fbm(70, 0.3), fbm(2, 1.3, 12)
    ridge = step(0.05, 0.012, e + mid * 0.004) * (0.75 + 0.25 * np.clip(mid, -1, 1))
    split = step(0.007, 0.001, e) * step(-0.9, 0.3, fbm(5, 0.9))
    skin = step(0.0, 0.006, s2 - s1) * step(0.2, 1.1, fbm(3, 1))
    h = R.normal(0, 0.008, m)[who] + ridge * 0.05 - split * 0.05 + skin * 0.009 + mid * 0.004 + fine * 0.0016 + big * 0.012
    plate = rgb(0.5, 0.47, 0.47) * (R.uniform(0.86, 1.12, m)[who] * (1 + 0.07 * mid + 0.05 * fine))[..., None]
    col = mix(plate, rgb(0.62, 0.6, 0.6), skin * 0.6)
    col = mix(col, rgb(0.86, 0.85, 0.85), ridge * 0.9)
    col = mix(col, rgb(0.17, 0.13, 0.13), split * 0.85)
    g = Ground(8.0, h, col, 0.82 - 0.22 * ridge)
    for _ in range(950):  # hạt muối thô bám trên gờ
        p = g.spot()
        k = (p / g.span * SIZE).astype(int) % SIZE
        if ridge[k[1], k[0]] > 0.4 or R.random() < 0.1:
            g.stone(0.012 + 0.012 * R.pareto(2.6), rgb(0.85, 0.84, 0.84), 0.5, at=p, sharp=1, sink=0.3)
    for _ in range(26):
        g.stone(R.uniform(0.02, 0.05), rgb(0.3, 0.26, 0.25), sharp=1, sink=0.4)
    return g


def quay():
    # Đá cuội lát bến, mặt mòn bóng, cát và rong đọng trong kẽ.
    f1, f2, who, m = comb(14, 16, 0.2, fbm(3, 1.2) * 0.008, fbm(3, 1.2) * 0.008)
    e, mid, fine = f2 - f1, fbm(6, 0.9), fbm(70, 0.35)
    top = step(0.004, 0.03, e)
    dome = np.sqrt(np.clip(1 - (f1 * 17) ** 2, 0, 1))
    lost = (R.random(m) < 0.07)[who]
    sand = 0.018 + mid * 0.009 + fine * 0.002
    stone = 0.035 + dome * 0.05 + R.normal(0, 0.009, m)[who] + fine * 0.0016 + mid * 0.004
    h = np.where(lost, sand, sand + (stone - sand) * top)
    top = np.where(lost, 0, top)
    face = rgb(0.17, 0.185, 0.2) * (R.uniform(0.6, 1.35, m)[who] * (1 + 0.1 * mid + 0.1 * fine))[..., None]
    face = mix(face, rgb(0.26, 0.21, 0.17), (R.random(m) < 0.16)[who] * 0.6)
    bed = mix(rgb(0.13, 0.115, 0.09), rgb(0.06, 0.085, 0.05), step(0.1, 1.4, fbm(4, 1)))
    g = Ground(7.0, h, mix(bed, face, top), 0.9 - 0.5 * top)
    for _ in range(420):
        p = g.spot()
        if g.at(*p) < 0.04:
            g.stone(0.012 + 0.013 * R.pareto(2.6), [rgb(0.2, 0.19, 0.17), rgb(0.42, 0.38, 0.32)][int(R.random() < 0.2)], 0.6, at=p)
    for _ in range(60):
        g.twig(R.uniform(0.12, 0.4), R.uniform(0.005, 0.01), rgb(0.26, 0.2, 0.11))
    for _ in range(26):
        g.leaf(R.uniform(0.09, 0.17), rgb(0.06, 0.09, 0.045))
    return g


def deck():
    # Ván cầu tàu: thớ chạy ngang ảnh, hở khe, đầu đinh hai bên.
    n, span = 14, 6.0
    g01 = (np.arange(SIZE) + 0.5) / SIZE
    y = (g01[:, None] + fbm(2, 1.6, 10) * 0.0012) % 1 * n
    who, ly = y.astype(int) % n, y % 1
    lift, tilt = R.normal(0, 0.012, n), R.normal(0, 0.012, n)
    grain = np.zeros((SIZE, SIZE))
    for layer in (fbm(6, 0.5, 400, (9, 1)), fbm(2, 0.9, 90, (10, 1))):
        grain += layer * 0.5
    edge = np.minimum(ly, 1 - ly) + np.maximum(fbm(9, 0.8) - 1.2, 0) * -0.05
    top, crack = step(0.02, 0.07, edge), step(1.35, 1.9, fbm(3, 0.7, 200, (14, 1)))
    knot, _, _, _ = voronoi(36)
    eye = step(0.016, 0.005, knot)
    h = (0.1 + lift[who] + tilt[who] * (ly - 0.5) * 2 + grain * 0.006 - crack * 0.02 - eye * 0.006) * top
    tone = R.uniform(0.6, 1.3, n)[who]
    wood = mix(rgb(0.25, 0.215, 0.18), rgb(0.13, 0.1, 0.075), step(-1, 1.6, grain)) * tone[..., None]
    wood = mix(wood, rgb(0.31, 0.3, 0.28), (R.random(n) < 0.35)[who] * 0.5)
    wood = mix(wood, rgb(0.05, 0.035, 0.025), np.clip(crack * 0.8 + eye * 0.7, 0, 0.9))
    g = Ground(span, h, mix(rgb(0.012, 0.011, 0.01), wood, top), 0.72 - 0.2 * step(0, 1.5, fbm(3, 1)))
    for i in range(n):
        for x in (0.18, 0.82, 0.5):
            for s in (0.27, 0.73):
                g.stone(0.026, rgb(0.05, 0.035, 0.03), 0.45, sink=0.35, flat=0.5, at=((x + R.normal(0, 0.004)) * span, (i + s) / n * span))
    return g


def reef():
    # Cát ướt gợn sóng, vỏ sò và mẩu san hô gãy.
    w = fbm(5, 1.0, 40, (0.7, 1.7))
    ripple = 0.5 + 0.5 * np.sin(fbm(2, 1.5, 9) * 7 + w * 0.7 + np.arange(SIZE)[:, None] / SIZE * 6.28318 * 13)
    big, mid, fine = fbm(2, 1.3, 12), fbm(8, 0.8), fbm(80, 0.2)
    calm = step(0.9, -0.3, fbm(3, 1.1))
    h = big * 0.03 + ripple ** 1.5 * 0.026 * calm + mid * 0.005 + fine * 0.0022
    col = mix(rgb(0.17, 0.155, 0.15), rgb(0.27, 0.25, 0.235), step(0.1, 0.9, ripple * calm + 0.25 * mid)) * (1 + 0.09 * fine[..., None])
    g = Ground(7.0, h, col, 0.62 + 0.2 * step(-1, 1, big))
    pale = [rgb(0.55, 0.47, 0.43), rgb(0.42, 0.3, 0.32), rgb(0.3, 0.33, 0.36)]
    for _ in range(330):
        g.stone(0.012 + 0.016 * R.pareto(2.6), pale[R.integers(3)], 0.6, sink=0.4)
    for _ in range(60):  # vỏ sò
        g.stone(R.uniform(0.035, 0.07), pale[0], 0.45, sink=0.5, flat=0.35)
    for _ in range(80):
        p, a = g.spot(), R.uniform(0, 6.28)
        g.root(R.uniform(0.014, 0.026), R.uniform(0.3, 0.6), pale[R.integers(3)], a, p, 1)
    return g


os.makedirs(OUT, exist_ok=True)
for name in ONLY:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    BALL = ball()
    R = np.random.default_rng(sum(map(ord, name)))
    render(name, globals()[name]())
