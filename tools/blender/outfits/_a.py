"""Đồ nghề chung của các bộ Canh Mộ, Quân Đoàn Câm, Vua Lò Nung, Nữ Tu Băng Giá. Tọa độ đầu vào luôn là (phải, trước, lên)."""
import os
import sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from kit import *

ZERO = V((0, 0, 0))


def soak(images):
    """Loang màu ra chỗ trống của atlas: để đen thì nhìn xa mipmap ám đen các mảnh hẹp như cán vũ khí."""
    n = images['color'].size[0]

    def read(img):
        a = np.empty(n * n * 4, dtype=np.float32)
        img.pixels.foreach_get(a)
        return a.reshape(n, n, 4)
    drawn = read(images['rough'])[..., 0] > 0  # độ nhám không bao giờ bằng 0
    for k in ('color', 'rough', 'metal'):
        full = read(images[k])
        level, w = full[..., :3] * drawn[..., None], drawn.astype(np.float32)
        stack = []
        while len(w) > 1 and len(w) % 2 == 0:  # thu nhỏ dần, chỉ cộng điểm đã vẽ
            stack.append((level, w))
            half = lambda x: x[::2, ::2] + x[1::2, ::2] + x[::2, 1::2] + x[1::2, 1::2]
            level, w = half(level), half(w)
        out = level / np.maximum(w, 1e-6)[..., None]
        for level, w in reversed(stack):
            big = out.repeat(2, 0).repeat(2, 1)
            out = np.where(w[..., None] > 0, level / np.maximum(w, 1e-6)[..., None], big)
        full[..., :3] = out
        images[k].pixels.foreach_set(full.ravel())
    return images


_pack = lib.pack_atlas
lib.pack_atlas = lambda objs, images: _pack(objs, soak(images))
IN_BLADE = {'yaw': 90, 'o': O}  # dựng phiến trong mặt phẳng lưỡi: x là ra trước, z là dọc cán


def at(p, yaw=0, pitch=0, roll=0, o=ZERO):
    """Hệ riêng của một món: xoay rồi đặt vào điểm p."""
    m = rot('Z', yaw) @ rot('X', pitch) @ rot('Y', roll)
    return lambda q: o + C(V(p) + m @ V(q))


def outward(*parts):
    """Lật mặt nếu khối đang quay vào trong; mặt quay ngược bị nướng bóng khe thành đen."""
    vs = [v for p in parts for v in p.verts]
    c, vol = sum(vs, V()) / len(vs), 0
    for p in parts:
        for f in p.faces:
            for i in range(1, len(f) - 1):
                vol += (p.verts[f[0]] - c).dot((p.verts[f[i]] - c).cross(p.verts[f[i + 1]] - c))
    if vol < 0:
        for p in parts:
            p.faces = [tuple(reversed(f)) for f in p.faces]
    return list(parts)


def lump(c, r, mat, w, seg=8, rings=5, turn=0, jitter=0.0):
    """Cục tròn (rêu, than); jitter > 0 làm thành tảng đá đẽo góc."""
    p = ellipsoid(C(c), r, mat, w, seg=seg, rings=rings, rot=rot('Z', -turn))
    if jitter:
        o, ids = C(c), {}
        for i, v in enumerate(p.verts):  # hai cực trùng đỉnh phải lệch như nhau
            key = ids.setdefault(tuple(round(x, 4) for x in v), len(ids))
            p.verts[i] = o + (v - o) * (1 + jitter * math.sin(key * 7.31 + c[0] * 40 + c[2] * 23))
    return outward(p)[0]


def lathe(prof, mat, w, p=(0, 0, 0), seg=14, wobble=0.0, square=1.0, sy=1.0, **k):
    """Khối tiện từ các cặp (bán kính, cao); square < 1 bo thành hộp, sy ép theo chiều trước sau."""
    put, pw = at(p, **k), lambda x: math.copysign(abs(x) ** square, x)

    def fn(u, v):
        i, a = round(v * (len(prof) - 1)), u * 2 * math.pi
        r, z = prof[i]
        r *= 1 + wobble * math.sin(a * 5 + i * 1.7)
        return put((pw(math.sin(a)) * r, pw(math.cos(a)) * r * sy, z))
    return grid(seg, len(prof) - 1, fn, mat, w, closed=True)


def cape_weights(u, v, p):
    """Như vải của kit.cape, tính tại điểm p; phần trên vai đi theo ngực."""
    if p.z > 1.44:
        return {'chest': 1.0}
    x = max(0, min(2.999, (CAPE_Z[0] - p.z) / 0.36))
    j, top, out = int(x), max(0, 1 - x * 3), {}
    f = max(0, x - j - 0.5)
    (d0, i0), (d1, i1) = sorted((abs(c * (1 + x * 0.15) + p.x), i) for i, c in enumerate(CAPE))[:2]
    for i, w in ((i0, d1 / max(1e-6, d0 + d1)), (i1, d0 / max(1e-6, d0 + d1))):
        for jj, ww in ((j, 1 - f), (min(2, j + 1), f)):
            out[f'cape{i}_{jj}'] = out.get(f'cape{i}_{jj}', 0) + w * ww * (1 - top) + 1e-6
    if top:
        out['chest'] = top
    return dict(sorted(out.items(), key=lambda kv: -kv[1])[:4])


def tasset(a0, a1, z0, z1, grow, mat, trim=None, point=0.0):
    """Phiến giáp hông nằm trên mặt vạt áo, đi theo vải."""
    fn = lambda u, v: C(coat_point(a0 + (a1 - a0) * u, z0 + (z1 - z0) * v - point * v * (1 - abs(2 * u - 1)), grow + 0.02 * (1 - (2 * u - 1) ** 2)))
    w = pinned((a0 + a1) / 2, (z0 + z1) / 2)
    out = [grid(4, 3, fn, mat, w)]
    if trim:
        edge = [fn(0, i / 3) for i in range(4)] + [fn(i / 4, 1) for i in range(1, 5)] + [fn(1, 1 - i / 3) for i in range(1, 4)]
        out.append(tube(edge, [0.0085, 0.0085], trim, w, seg=5, n=18))
    return out


def slab(outline, thick, mat, w, p=(0, 0, 0), bevel=0.012, face=None, **k):
    """Phiến dày vát cạnh từ đường viền (x, z); mặt trước hướng +y. `face`: vật liệu riêng cho mặt trước."""
    put, n = at(p, **k), len(outline)
    cx, cz = (sum(q[i] for q in outline) / n for i in (0, 1))
    size = max(math.hypot(x - cx, z - cz) for x, z in outline)
    s, h = 1 - bevel / size * 1.4, thick / 2
    rings = [(s, h), (1, h - min(bevel, h * 0.8)), (1, -h + min(bevel, h * 0.8)), (s, -h)]
    verts = [put((cx + (x - cx) * a, y, cz + (z - cz) * a)) for a, y in rings for x, z in outline]
    faces = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(3) for i in range(n)]
    out = [Part(verts, faces + [tuple(range(3 * n, 4 * n))], mat, w)]
    out.append(Part(verts[:n], [tuple(reversed(range(n)))], face or mat, w))
    return outward(*out)


def crystal(base, tip, r, mat, w, seg=6, waist=0.68, o=ZERO, twist=0.0):
    """Tinh thể: lăng trụ phình nhẹ, vót nhọn ở `waist` phần chiều dài."""
    a, b = o + C(base), o + C(tip)
    d = (b - a).normalized()
    s = d.cross(V((0.31, 0.2, 0.93))).normalized()
    t = d.cross(s)
    ring = lambda k, q: [a.lerp(b, k) + (s * math.cos(i / seg * 6.2832 + twist) + t * math.sin(i / seg * 6.2832 + twist)) * r * q * (1 + 0.22 * math.sin(i * 2.4 + r * 90)) for i in range(seg)]
    verts = ring(0, 0.72) + ring(waist, 1.0) + [b]
    faces = [(i, (i + 1) % seg, seg + (i + 1) % seg, seg + i) for i in range(seg)] + [(seg + i, seg + (i + 1) % seg, 2 * seg) for i in range(seg)]
    return outward(Part(verts, faces, mat, w))[0]


def chain(pts, mat, w, size=0.02, gap=1.5):
    """Dây xích qua các điểm; w là tên xương, dict, hoặc hàm (u, v, điểm)."""
    rough = lib.bezier([C(p) for p in pts], 60)
    length = sum((b - a).length for a, b in zip(rough, rough[1:]))
    n = max(2, round(length / (size * gap)))
    path, out = lib.bezier([C(p) for p in pts], n * 2), []
    for i in range(n):
        c, d = path[i * 2 + 1], (path[i * 2 + 2] - path[i * 2]).normalized()
        side = d.cross(V((0.2, 0.1, 1)) if abs(d.z) < 0.9 else V((1, 0, 0))).normalized()
        if i % 2:
            side = d.cross(side)
        ring = [c + d * math.cos(a) * size * 1.05 + side * math.sin(a) * size * 0.62 for a in [k / 6 * 6.2832 for k in range(7)]]
        out.append(tube(ring, [size * 0.24] * 2, mat, w if isinstance(w, (str, dict)) else w(0, 0, c), seg=4, n=6))
    return out


def hang(u, v, p):
    """Trọng số theo vạt áo tại chính điểm p: mọi thứ đeo dưới thắt lưng đều đi theo vải."""
    return coat_weights(math.degrees(math.atan2(-p.x, -p.y)), p.z)


def pinned(deg, z):
    """Trọng số cứng cho cả món treo ở góc `deg`, cao `z`."""
    return coat_weights(deg, z)


def sleeve(mat, grow=0.014, lower=None, cuff=0.0):
    """Tay áo trùm hẳn tay áo tím của thân; `lower` phủ luôn cẳng tay, `cuff` là độ loe ở cổ tay."""
    g = grow
    out = [curve([(0.16, -0.01, 1.475), (0.28, -0.015, 1.385), (0.41, -0.02, 1.262)], [0.088 + g, 0.074 + g, 0.066 + g], mat, W_ARM, seg=12, n=6)]
    if lower:
        t = curve([(0.375, -0.02, 1.295), (0.47, -0.002, 1.2), (0.572, 0.008, 1.098)], [0.064 + g, 0.06 + g + cuff * 0.35, 0.05 + g + cuff], lower, W_ARM, seg=12, n=6)
        t.faces = t.faces[:-1]  # miệng ống hở
        out.append(t)
    return out


def dome(c, r, tilt, mat, w, trim=None, square=1.0, reach=1.3, seg=16, rim=0.009):
    """Phiến vai: chỏm úp nghiêng ra ngoài `tilt` độ; square < 1 làm vuông vức."""
    k, c = math.radians(tilt), V(c)
    pw = lambda x: math.copysign(abs(x) ** square, x)

    def fn(u, v):
        a, b = u * 2 * math.pi, v * reach
        x, y, z = math.sin(b) * pw(math.cos(a)) * r[0], math.sin(b) * pw(math.sin(a)) * r[1], math.cos(b) * r[2]
        return C((c.x + x * math.cos(k) + z * math.sin(k), c.y + y, c.z + z * math.cos(k) - x * math.sin(k)))
    out = outward(grid(seg, 5, fn, mat, w, closed=True))
    if trim:
        out.append(tube([fn(i / seg, 1.0) for i in range(seg + 1)], [rim, rim], trim, w, seg=5, n=seg + 4))
    return out


def cleaver(back, edge, thick, mat, hot, n=14, jag=0.0, ends=(1.0, 1.0)):
    """Lưỡi rìu, đại đao: từ sống `back` tới mép sắc `edge`, dải mép dùng vật liệu `hot`. `ends`: bề dày ở hai đầu."""
    a, b = lib.bezier([V(p) for p in back], n), lib.bezier([V(p) for p in edge], n)
    ks = [(0, 1.0), (0.45, 0.85), (0.8, 0.45), (1, 0.0)]

    def P(i, k, wide, side):
        q, t = a[i].lerp(b[i], k), thick * (ends[0] + (ends[1] - ends[0]) * i / n)
        if k == 1 and i % 2:
            q = q.lerp(a[i], jag)
        return O + C((side * t * wide * 0.5, q.y, q.z))
    loop = [(k, wide, 1) for k, wide in ks] + [(k, wide, -1) for k, wide in reversed(ks[:-1])]
    verts, m = [P(i, *x) for i in range(n + 1) for x in loop], len(loop)
    quad = lambda i, j: (i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j)
    cap = [tuple(range(m)), tuple(reversed(range(n * m, n * m + m)))]
    return outward(Part(verts, [quad(i, j) for i in range(n) for j in range(m) if j not in (2, 3)] + cap, mat, 'weapon'),
            Part(verts, [quad(i, j) for i in range(n) for j in (2, 3)], hot, 'weapon'))


def pole(mat, wrap, r=0.022, top=1.08, bottom=-1.0, grips=((-0.52, 6), (-0.02, 6))):
    """Cán thẳng quấn dây ở hai chỗ tay nắm."""
    out = [shaft([(0, 0, bottom), (0, 0, 0), (0, 0, top)], [r, r, r * 1.15], mat, seg=8, n=8)]
    for z0, n in grips:
        out += [shaft([(math.sin(x) * (r + 0.002), math.cos(x) * (r + 0.002), z0 - 0.07 + i * 0.026 + 0.004 * x / 6.28) for x in [q / 6 * 6.283 for q in range(7)]], [0.008, 0.008], wrap, seg=4, n=6) for i in range(n)]
    return out


# ---------- vật liệu có hoa văn sáng ----------
def _nodes(m):
    nt = m.node_tree
    return nt, next(n for n in nt.nodes if n.type == 'TEX_COORD').outputs['Object']


def paint(m, mask, color, glow):
    """Sơn `color` và phát sáng `glow` ở nơi mask = 1."""
    nt, _ = _nodes(m)
    base, was = lib.PASSES[m.name], {}
    for k, val in (('color', (*color, 1)), ('glow', (glow,) * 3 + (1,))):
        x = nt.nodes.new('ShaderNodeMixRGB')
        for sock, v in ((x.inputs[0], mask), (x.inputs[1], base[k]), (x.inputs[2], val)):
            if hasattr(v, 'node'):
                nt.links.new(v, sock)
            else:
                sock.default_value = v
        was[k] = x.outputs[0]
    lib.PASSES[m.name] = {**base, **was}
    return m


def ramp(m, src, a, b):
    nt, _ = _nodes(m)
    r = nt.nodes.new('ShaderNodeMapRange')
    r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = a, b
    nt.links.new(src, r.inputs['Value'])
    return r.outputs['Result']


def cracks(m, scale, width, color, glow, wobble=0.12, bare=0.0):
    """Khe nứt sáng: đường biên của các ô Voronoi, bẻ cong bằng nhiễu. `bare` > 0: chừa từng mảng nguội không nứt."""
    nt, co = _nodes(m)
    nz, add, vo = (nt.nodes.new(t) for t in ('ShaderNodeTexNoise', 'ShaderNodeVectorMath', 'ShaderNodeTexVoronoi'))
    nz.inputs['Scale'].default_value = 7
    mul = nt.nodes.new('ShaderNodeVectorMath')
    mul.operation, mul.inputs[1].default_value = 'SCALE', (0, 0, 0)
    mul.inputs['Scale'].default_value = wobble
    nt.links.new(co, nz.inputs['Vector'])
    nt.links.new(nz.outputs['Color'], mul.inputs[0])
    nt.links.new(co, add.inputs[0])
    nt.links.new(mul.outputs[0], add.inputs[1])
    vo.feature = 'DISTANCE_TO_EDGE'
    vo.inputs['Scale'].default_value = scale
    nt.links.new(add.outputs[0], vo.inputs['Vector'])
    mask = ramp(m, vo.outputs['Distance'], width, width * 0.25)
    if bare:
        big, mul = nt.nodes.new('ShaderNodeTexNoise'), nt.nodes.new('ShaderNodeMath')
        big.inputs['Scale'].default_value, big.inputs['Detail'].default_value, mul.operation = 6, 1, 'MULTIPLY'
        nt.links.new(co, big.inputs['Vector'])
        nt.links.new(ramp(m, big.outputs[0], bare, bare + 0.1), mul.inputs[0])
        nt.links.new(mask, mul.inputs[1])
        mask = mul.outputs[0]
    return paint(m, mask, color, glow)


def patches(m, scale, lo, hi, color):
    """Loang từng mảng `color` (rêu bám) theo nhiễu."""
    nt, co = _nodes(m)
    n = nt.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = scale, 7
    nt.links.new(co, n.inputs['Vector'])
    return paint(m, ramp(m, n.outputs[0], lo, hi), color, 0.0)


def fade(m, axis, a, b, color, glow):
    """Chuyển dần sang `color` khi tọa độ Blender theo trục ('X', 'Y', 'Z') đi từ a tới b."""
    nt, co = _nodes(m)
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(co, sep.inputs[0])
    return paint(m, ramp(m, sep.outputs[axis], a, b), color, glow)


# ---------- chất vải: nếp, viền thêu, gấu bẩn, miếng vá ----------
def _calc(m, op, a, b=0.0, c=0.0):
    nt, _ = _nodes(m)
    x = nt.nodes.new('ShaderNodeMath')
    x.operation = op
    for sock, v in zip(x.inputs, (a, b, c)):
        if hasattr(v, 'node'):
            nt.links.new(v, sock)
        else:
            sock.default_value = v
    return x.outputs[0]


def _where(m):
    """Góc quanh thân (0 ở giữa lưng) và độ cao."""
    nt, co = _nodes(m)
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(co, sep.inputs[0])
    return _calc(m, 'ARCTAN2', sep.outputs['X'], sep.outputs['Y']), sep.outputs['Z']


def _noise(m, scale, detail=5):
    nt, co = _nodes(m)
    n = nt.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = scale, detail
    nt.links.new(co, n.inputs['Vector'])
    return n.outputs[0]


def pleat(parts, n, depth, top=1.0, tear=0.0):
    """Đẩy các tấm vải thành nếp lớn dọc thân, càng gần gấu càng sâu; cùng góc với `creased` nên bóng sơn rơi đúng lòng nếp. `tear`: gấu rách thêm chừng ấy mét."""
    for p in parts:
        low = min(v.z for v in p.verts)
        for v in p.verts:
            k = max(0.0, min(1.0, (top - v.z) / (top - low)))
            a, r = math.atan2(v.x, v.y), math.hypot(v.x, v.y)
            s = 1 - depth * k ** 0.7 * math.cos(n * a) / max(r, 1e-3)
            v.x, v.y = v.x * s, v.y * s
            v.z += tear * k ** 5 * (0.5 + 0.5 * math.sin(a * 23 + 3 * math.sin(a * 9)))
    return parts


def creased(m, n, color, top=1.0, amount=1.0):
    """Lòng nếp ngả sang `color`, đậm dần từ `top` xuống."""
    a, z = _where(m)
    wave = _calc(m, 'ADD', _calc(m, 'COSINE', _calc(m, 'MULTIPLY', a, n)), _calc(m, 'MULTIPLY', _noise(m, 6), 0.5))
    return paint(m, _calc(m, 'MULTIPLY', _calc(m, 'MULTIPLY', ramp(m, wave, 0.35, 1.25), ramp(m, z, top, top - 0.3)), amount), color, 0.0)


def braid(m, z0, wide, color, waves=0, high=0.0, glow=0.0):
    """Đường thêu chạy ngang thân ở độ cao z0, lượn răng cưa `waves` nhịp cao `high`."""
    a, z = _where(m)
    y = _calc(m, 'SUBTRACT', z, z0)
    if waves:
        y = _calc(m, 'SUBTRACT', y, _calc(m, 'MULTIPLY', _calc(m, 'SUBTRACT', _calc(m, 'PINGPONG', _calc(m, 'MULTIPLY', a, waves / 3.14159), 1.0), 0.5), high * 2))
    return paint(m, ramp(m, _calc(m, 'ABSOLUTE', y), wide, wide * 0.6), color, glow)


def muddy(m, top, color, reach=0.3):
    """Bùn thấm từ gấu lên, mép loang lổ."""
    _, z = _where(m)
    h = _calc(m, 'ADD', z, _calc(m, 'MULTIPLY', _calc(m, 'SUBTRACT', _noise(m, 9, 7), 0.5), reach * 1.6))
    return paint(m, _calc(m, 'MULTIPLY', ramp(m, h, top, top - reach), 0.85), color, 0.0)


def patch(deg, z, size, grow, mat, thread, turn=0.0, n=0, depth=0.0, top=1.0, low=0.1):
    """Miếng vá khâu lên vạt áo ở góc `deg` (0 là trước mặt), nằm theo mặt vải và nếp của `pleat`; mũi khâu thô quanh mép."""
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))

    def on(x, y, out=0.0):
        x, y = x * c - y * s, x * s + y * c
        d, h = deg + math.degrees(x / 0.3), z + y
        p = V(C(coat_point(d, h, grow + 0.018 * math.sin(math.radians(d) * 9) * max(0, 1.02 - h) * 2.4 + 0.008 + out)))
        return pleat([Part([p, V((0, 1, low))], [], mat, 'hips')], n, depth, top)[0].verts[0] if n else p
    w = lambda u, v, p: coat_weights(math.degrees(math.atan2(-p.x, -p.y)), p.z)
    out = [grid(4, 4, lambda u, v: on((u - 0.5) * size[0] * (1 + 0.12 * math.sin(v * 5)), (0.5 - v) * size[1] * (1 + 0.1 * math.sin(u * 7))), mat, w)]
    for i in range(12):
        k, e = i % 3 / 3 - 0.33, i // 3
        x, y = [(k, 0.5), (0.5, k), (k, -0.5), (-0.5, k)][e]
        dx, dy = [(0.0, 1), (1, 0.0)][e % 2]
        q = [on(x * size[0] + dx * t, y * size[1] + dy * t, 0.004) for t in (-0.014, 0.014)]
        side = V((0, 0, 0.004)) if e % 2 else V((0.004, 0, 0))
        out.append(Part([q[0] - side, q[0] + side, q[1] + side, q[1] - side], [(0, 1, 2, 3)], thread, w(0, 0, q[0])))
    return out


def carve(m, mask, depth):
    """Khắc `mask` xuống bề mặt (depth âm thì nổi lên): thêm một lớp bump chồng lên vân sẵn có."""
    nt, _ = _nodes(m)
    sock = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Normal']
    b = nt.nodes.new('ShaderNodeBump')
    b.inputs['Strength'].default_value, b.inputs['Distance'].default_value, b.invert = min(1.0, abs(depth)), 0.012, depth > 0
    nt.links.new(sock.links[0].from_socket, b.inputs['Normal'])
    nt.links.new(mask, b.inputs['Height'])
    nt.links.new(b.outputs['Normal'], sock)
    return m


def scuffed(m, light, dark, wear=1.0):
    """Kim loại đã qua trận: xước dài hai chiều, vết móp, cáu bẩn từng mảng làm mặt xỉn đi."""
    nt, co = _nodes(m)
    for turn, stretch, lo in (((0.5, 0.3, 0.9), (42, 42, 2.4), 0.66), ((0.2, 0.9, -0.7), (30, 30, 1.8), 0.68)):
        mp, n = nt.nodes.new('ShaderNodeMapping'), nt.nodes.new('ShaderNodeTexNoise')
        mp.inputs['Rotation'].default_value, mp.inputs['Scale'].default_value = turn, stretch
        n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = 1.6, 2
        nt.links.new(co, mp.inputs['Vector'])
        nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
        cut = _calc(m, 'MULTIPLY', ramp(m, n.outputs[0], lo, lo + 0.05), ramp(m, _noise(m, 5, 2), 0.42, 0.58))
        carve(m, cut, 0.45)
        paint(m, _calc(m, 'MULTIPLY', cut, 0.75 * wear), light, 0.0)
    grime = _calc(m, 'MULTIPLY', ramp(m, _noise(m, 8, 7), 0.5, 0.66), 0.8 * wear)
    paint(m, grime, dark, 0.0)
    dull = nt.nodes.new('ShaderNodeMixRGB')
    nt.links.new(grime, dull.inputs[0])
    nt.links.new(lib.PASSES[m.name]['rough'], dull.inputs[1])
    dull.inputs[2].default_value = (0.78, 0.78, 0.78, 1)
    lib.PASSES[m.name] = {**lib.PASSES[m.name], 'rough': dull.outputs[0]}
    return carve(m, ramp(m, _noise(m, 11, 1), 0.6, 0.72), 0.6)


def plated(m, z0, dark, light, studs=0):
    """Đường ghép tấm ở độ cao z0: rãnh tối, mép dưới sáng, kèm một hàng đinh tán."""
    a, z = _where(m)
    y = _calc(m, 'SUBTRACT', z, z0)
    seam = ramp(m, _calc(m, 'ABSOLUTE', y), 0.006, 0.0025)
    carve(m, seam, 1.0)
    paint(m, seam, dark, 0.0)
    if studs:
        along = _calc(m, 'MULTIPLY', _calc(m, 'SUBTRACT', _calc(m, 'PINGPONG', _calc(m, 'MULTIPLY', a, studs / 3.14159), 1.0), 0.5), 0.42 / studs * 2)
        r = _calc(m, 'SQRT', _calc(m, 'ADD', _calc(m, 'POWER', along, 2.0), _calc(m, 'POWER', _calc(m, 'ADD', y, 0.02), 2.0)))
        dot = ramp(m, r, 0.0085, 0.006)
        paint(m, ramp(m, r, 0.013, 0.009), dark, 0.0)
        carve(m, dot, -1.0)
        paint(m, dot, light, 0.0)
    return m


def panels(m, half, color, seam=(0.5, 0.28, 0.08)):
    """Áo choàng ghép ba tà: ngoài `half` mét tính từ sống lưng đổi sang `color`, giữa hai tà là đường chỉ khâu."""
    nt, co = _nodes(m)
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(co, sep.inputs[0])
    x, back = _calc(m, 'ABSOLUTE', sep.outputs['X']), ramp(m, sep.outputs['Y'], 0.14, 0.16)
    paint(m, _calc(m, 'MULTIPLY', ramp(m, x, half - 0.002, half + 0.002), back), color, 0.0)
    line = _calc(m, 'MULTIPLY', ramp(m, _calc(m, 'ABSOLUTE', _calc(m, 'SUBTRACT', x, half)), 0.007, 0.004), back)
    carve(m, line, 0.8)
    return paint(m, _calc(m, 'MULTIPLY', line, ramp(m, _calc(m, 'SINE', _calc(m, 'MULTIPLY', sep.outputs['Z'], 260.0)), -0.2, 0.3)), seam, 0.0)


def stitched(m, lines, wide, color, x=(-0.2, 0.2), z=(0.55, 1.3), glow=0.0, size=1024):
    """Thêu các nét (ngang, cao) lên lưng vải `m`: vẽ thành ảnh rồi chiếu từ sau tới, nướng thẳng vào màu vải."""
    gx, gz = np.meshgrid(np.linspace(*x, size), np.linspace(*z, size))
    near, along = np.full(gx.shape, 9.0), np.zeros(gx.shape)
    for line in lines:
        for (ax, az), (bx, bz) in zip(line, line[1:]):
            dx, dz = bx - ax, bz - az
            t = np.clip(((gx - ax) * dx + (gz - az) * dz) / (dx * dx + dz * dz), 0, 1)
            d = np.hypot(gx - ax - dx * t, gz - az - dz * t)
            along = np.where(d < near, t * math.hypot(dx, dz), along)
            near = np.minimum(near, d)
    mask = np.clip((wide - near) / 0.0015, 0, 1) * (0.72 + 0.28 * np.sin(along * 900 + near * 500))  # mũi chỉ nghiêng
    img = lib.bpy.data.images.new(m.name + '_theu', size, size, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    img.pixels.foreach_set(np.repeat(mask[..., None], 4, 2).astype(np.float32).ravel())
    img.pack()
    nt, co = _nodes(m)
    sep, join, tex = (nt.nodes.new(t) for t in ('ShaderNodeSeparateXYZ', 'ShaderNodeCombineXYZ', 'ShaderNodeTexImage'))
    nt.links.new(co, sep.inputs[0])
    nt.links.new(ramp(m, sep.outputs['X'], -x[0], -x[1]), join.inputs['X'])
    nt.links.new(ramp(m, sep.outputs['Z'], *z), join.inputs['Y'])
    tex.image, tex.extension = img, 'CLIP'
    nt.links.new(join.outputs[0], tex.inputs[0])
    return paint(m, _calc(m, 'MULTIPLY', tex.outputs['Color'], ramp(m, sep.outputs['Y'], 0.1, 0.12)), color, glow)


def sewn(cloth, lines, r, mat, out=0.006):
    """Chỉ nổi may sát mặt sau của tấm `cloth`; mỗi đường là các điểm (ngang, cao), trọng số lấy theo vải ngay dưới nó."""
    def near(x, z):
        return sorted(((v.x + x) ** 2 + (v.z - z) ** 2, i) for i, v in enumerate(cloth.verts))[:4]
    parts = []
    for line in lines:
        pts = []
        for x, z in line:
            hit = near(x, z)
            k = [1 / (d + 1e-5) for d, _ in hit]
            pts.append(V((-x, sum(q * cloth.verts[i].y for q, (_, i) in zip(k, hit)) / sum(k) + out, z)))
        t = tube(pts, [r, r], mat, 'chest', seg=3, n=len(line) - 1, flat=0.6)
        t.weights = [cloth.weights[near(-v.x, v.z)[0][1]] for v in t.verts]
        parts.append(t)
    return parts
