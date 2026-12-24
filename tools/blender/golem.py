"""Golem Xương: lực sĩ ghép từ hàng trăm khúc xương, lõi hồn xanh trong lồng sườn. Chạy: npm run models -- golem

Mỗi mảnh bám cứng đúng một xương, nhờ vậy clip dead và revive tách rời được từng khối mà lưới không bị kéo dãn.
"""
import math
import os
import random
import sys
from types import SimpleNamespace
sys.path.insert(0, os.path.dirname(__file__))
import skeleton

for n in [n for n in skeleton.JOINTS if n.startswith(('coat', 'cape'))]:
    del skeleton.JOINTS[n], skeleton.SEGS[n]
BODY = {'hips': ((0, -0.02, 0.7), (0, -0.03, 0.84)), 'spine': ((0, -0.03, 0.84), (0, -0.05, 1.0)), 'chest': ((0, -0.05, 1.0), (0, 0, 1.38)),
        'neck': ((0, 0.08, 1.36), (0, 0.2, 1.4)), 'head': ((0, 0.2, 1.4), (0, 0.45, 1.42)), 'weapon': ((0.6, 0.06, 0.6), (0.615, 0.08, 0.35))}
# Các khối phụ chỉ đi theo cha, trừ lúc tan rã và ráp lại.
EXTRA = {'jaw': ('head', (0, 0.24, 1.36), (0, 0.46, 1.27)), 'core': ('chest', (0, 0.07, 1.08), (0, 0.07, 1.2)), 'hump': ('chest', (0, -0.16, 1.34), (0, -0.2, 1.55))}
for s, k in (('R', 1), ('L', -1)):
    BODY |= {f'clav_{s}': ((0.14 * k, 0, 1.33), (0.38 * k, 0, 1.36)), f'arm_{s}': ((0.38 * k, 0, 1.36), (0.56 * k, -0.05, 1.0)),
             f'fore_{s}': ((0.56 * k, -0.05, 1.0), (0.6 * k, 0.06, 0.6)), f'hand_{s}': ((0.6 * k, 0.06, 0.6), (0.62 * k, 0.09, 0.4)),
             f'thigh_{s}': ((0.17 * k, 0, 0.68), (0.22 * k, 0.07, 0.4)), f'shin_{s}': ((0.22 * k, 0.07, 0.4), (0.23 * k, -0.02, 0.12)),
             f'foot_{s}': ((0.23 * k, -0.02, 0.12), (0.25 * k, 0.16, 0.04))}
    EXTRA |= {f'rib_{s}': ('chest', (0.05 * k, -0.17, 1.2), (0.28 * k, 0, 1.2)), f'pad_{s}': (f'clav_{s}', (0.38 * k, 0, 1.42), (0.5 * k, 0, 1.6)),
              f'guard_{s}': (f'fore_{s}', (0.6 * k, -0.05, 0.95), (0.68 * k, 0.04, 0.65))}
for n, (parent, h, t) in EXTRA.items():
    skeleton.JOINTS[n] = (parent, h, t)
    BODY[n] = (h, t)
skeleton.reshape(BODY)

import golem_clips
import kit
from kit import *
from pack import pack
import bmesh
kit.sharpen = lambda o: None  # mịn hết: đầu xương trông tròn và bớt đỉnh trùng

# Game nhân màu 1,7 lần và thêm viền sáng nên xương phải nướng sẫm hơn mắt muốn thấy.
PALE = material('pale', (0.42, 0.37, 0.26), (0.3, 0.25, 0.165), 0.66, bump='crack', scale=13, strength=0.5, edge=(0.6, 0.55, 0.42), edge_amt=0.7)
OLD = material('old_bone', (0.19, 0.15, 0.095), (0.11, 0.085, 0.052), 0.7, bump='crack', scale=14, strength=0.5, edge=(0.36, 0.31, 0.21), edge_amt=0.7)
SINEW = material('sinew', (0.03, 0.07, 0.055), (0.015, 0.03, 0.028), 0.75, bump='crack', scale=14, strength=0.5, glow=0.12)
SOUL = material('soul', (0.12, 0.5, 0.34), (0.08, 0.4, 0.26), 0.5, strength=0.0, glow=0.62)
WISP = material('wisp', (0.05, 0.2, 0.14), (0.03, 0.12, 0.09), 0.6, strength=0.1, glow=0.42)

rnd = random.Random(7)


def bone(a, b, r, w, mat=None, bend=(0, 0, 0), seg=5):
    """Một khúc xương ống: hai đầu phình, thân thắt."""
    a, b = V(a), V(b)
    return curve([a, a.lerp(b, 0.5) + V(bend), b], [r * 1.45, r * 0.85, r * 1.4], mat or rnd.choice((PALE, OLD, OLD)), w, seg=seg, n=2)


def bundle(a, b, ra, rb, n, r, w, twist=0.5, arc=(0, 360), bulge=0.0, mat=None):
    """Bó xương quấn quanh trục a-b; arc giới hạn cung (độ, 0 = phía ngoài thân, 90 = trước)."""
    a, b = V(a), V(b)
    d = (b - a).normalized()
    x = (V((1, 0, 0)) - d * d.x).normalized()
    y = (V((0, 1, 0)) - d * d.y - x * x.y).normalized()
    out = []
    for i in range(n):
        th = math.radians(arc[0] + (arc[1] - arc[0]) * (i + 0.5) / n) + rnd.uniform(-0.12, 0.12)
        at = lambda k, R: a.lerp(b, k) + (x * math.cos(th + twist * k) + y * math.sin(th + twist * k)) * R
        k0, k1 = rnd.uniform(-0.05, 0.08), rnd.uniform(0.92, 1.05)
        mid = at(0.5, (ra + rb) / 2 + bulge)
        p, q = at(k0, ra), at(k1, rb)
        out.append(bone(p, q, r * rnd.uniform(0.85, 1.15), w, mat, bend=mid - (p + q) / 2))
    return out


_s = skull((0, 0, 0), 1.0, 'chest', tris=100)
LEAN = [_s[0]] + [ellipsoid(C((k * 0.23, 0.55, 0.03)), (0.14, 0.12, 0.13), SOUL, 'chest', seg=5, rings=3) for k in (1, -1)]


def trophy(c, s, w, yaw=0, pitch=0, roll=0, mat=OLD):
    m = Matrix.Translation(C(c)) @ (rot('Z', -yaw) @ rot('X', pitch) @ rot('Y', -roll)).to_4x4() @ Matrix.Scale(s, 4)
    return [Part([m @ v for v in p.verts], p.faces, mat if p.mat is BONE else p.mat, w) for p in LEAN]


# ---------- sọ thú: mõm dài, nanh lợn lòi, sừng cụt quặp sau ----------
def beast(c, s):
    at = lambda p: C(c) + C(p) * s
    e = lambda p, r, m=None, w='head': ellipsoid(at(p), tuple(x * s for x in r), PALE, w, rot=m)
    core = [e((0, -0.1, 0.1), (0.62, 0.66, 0.46)), e((0, 0.55, -0.08), (0.36, 0.6, 0.3)), e((0, 1.05, -0.14), (0.27, 0.3, 0.23)), e((0, 0.2, 0.42), (0.13, 0.62, 0.16))]
    cut = [e((k * 0.12, 1.32, -0.02), (0.085, 0.24, 0.12)) for k in (1, -1)]
    for k in (1, -1):
        core += [e((k * 0.38, 0.4, 0.24), (0.27, 0.26, 0.12), rot('Y', k * 22)), e((k * 0.56, 0.22, -0.16), (0.13, 0.46, 0.13))]
        cut.append(e((k * 0.43, 0.6, 0.06), (0.2, 0.3, 0.15), rot('Y', k * 22)))
    out = [blob(core, PALE, 'head', voxel=0.05 * s, smooth=3, tris=560, cut=cut)]
    out.append(blob([e((0, 0.98, -0.52), (0.22, 0.2, 0.11), w='jaw')] + [tube([at((k * 0.5, 0.0, -0.3)), at((k * 0.42, 0.45, -0.56)), at((k * 0.16, 1.0, -0.53))], [0.15 * s, 0.14 * s, 0.12 * s], PALE, 'jaw', seg=8, n=6) for k in (1, -1)],
                    PALE, 'jaw', voxel=0.05 * s, smooth=2, tris=180))
    for k in (1, -1):
        out.append(ellipsoid(at((k * 0.36, 0.42, 0.05)), (0.14 * s, 0.12 * s, 0.1 * s), SOUL, 'head', seg=7, rings=5))
        out.append(tube([at((k * 0.2, 0.95, -0.5)), at((k * 0.44, 1.18, -0.3)), at((k * 0.5, 1.16, 0.28))], [0.11 * s, 0.09 * s, 0.006 * s], PALE, 'jaw', seg=6, n=4))
        out.append(tube([at((k * 0.5, -0.1, 0.32)), at((k * 0.92, -0.34, 0.46)), at((k * 1.12, -0.12, 0.1)), at((k * 1.05, 0.3, -0.06))], [0.2 * s, 0.17 * s, 0.11 * s, 0.006 * s], OLD, 'head', seg=6, n=6))
        for f, h in ((1.18, 0.26), (0.92, 0.15), (0.7, 0.14)):
            out.append(tube([at((k * 0.2, f, -0.28)), at((k * 0.21, f + 0.03, -0.32 - h))], [0.06 * s, 0.008 * s], PALE, 'head', seg=4, n=1))
    return out


body = beast((0, 0.3, 1.47), 0.225)
body += [curve([(0, 0.0, 1.32), (0, 0.12, 1.38), (0, 0.24, 1.44)], [0.12, 0.1, 0.08], SINEW, 'neck', seg=7, n=3)]
body += bundle((0, 0.03, 1.37), (0, 0.2, 1.43), 0.12, 0.09, 5, 0.03, 'neck', arc=(0, 360))

# ---------- thân ----------
body += [curve([(0, -0.12, 0.98), (0, -0.14, 1.16), (0, -0.1, 1.34)], [0.09, 0.13, 0.17], SINEW, 'chest', seg=8, n=4),
         curve([(0, -0.03, 0.7), (0, -0.04, 0.86)], [0.13, 0.085], SINEW, 'hips', seg=7, n=1), curve([(0, -0.04, 0.82), (0, -0.09, 1.02)], [0.085, 0.09], SINEW, 'spine', seg=7, n=1)]
for i in range(8):  # đốt sống và gai lưng
    k = i / 7
    z, f, w = 0.76 + i * 0.075, -0.1 - 0.13 * math.sin(k * math.pi * 0.6), 'hips' if i < 1 else 'spine' if i < 4 else 'chest'
    body += [ball((0, f, z), (0.065, 0.06, 0.036), OLD, w, seg=6, rings=4), spike((0, f - 0.03, z), (0, f - 0.13 - 0.08 * k, z + 0.03 + 0.05 * k), 0.03, PALE, w, seg=4, n=2)]
for i in range(4):  # bụng: xương ống xếp chéo quanh eo
    for k in (1, -1):
        body.append(bone((k * 0.16, -0.03 + rnd.uniform(-0.03, 0.03), 0.8 + i * 0.045), (-k * 0.06, 0.09 - i * 0.012, 0.84 + i * 0.05), 0.024, 'hips' if i < 2 else 'spine', bend=(k * 0.04, 0.06, 0)))


def ribs():
    out = []
    for i, k in enumerate((0.86, 1.0, 1.06, 1.02, 0.9)):
        z = 1.36 - i * 0.082
        out.append(curve([(0.05, -0.2, z + 0.02), (0.22 * k, -0.2, z + 0.03), (0.34 * k, -0.02, z), (0.29 * k, 0.17, z - 0.04), (0.13 + 0.01 * i, 0.25 * (0.72 + 0.28 * k), z - 0.055)],
                         [0.034, 0.036, 0.038, 0.034, 0.012], PALE if i % 2 == 0 else OLD, 'rib_R', seg=5, n=5))
    out.append(bone((0.03, 0.18, 1.36), (0.37, 0.05, 1.4), 0.036, 'rib_R', PALE, bend=(0, 0.05, 0.02)))
    return out


# Lõi hồn: hạt sáng bọc trong lưỡi lửa, lộ giữa hai hàng sườn.
CORE = (0, 0.07, 1.13)
body += [ball(CORE, (0.115, 0.105, 0.13), SOUL, 'core', seg=10, rings=7)]
for i in range(6):
    a = i / 6 * 2 * math.pi
    x, y = math.cos(a), math.sin(a)
    body.append(curve([(x * 0.07, CORE[1] + y * 0.06, 1.03), (x * 0.145, CORE[1] + y * 0.12, 1.14), (x * 0.07, CORE[1] + y * 0.06, 1.27 + 0.03 * (i % 3))], [0.026, 0.034, 0.002], WISP, 'core', seg=4, n=3))

# Gù lưng: đống xương và sọ, chỗ cao nhất của thân.
body += [ball((0, -0.13, 1.42), (0.23, 0.16, 0.11), SINEW, 'hump', seg=9, rings=5)]
for i in range(11):
    a = -1.35 + 2.7 * i / 10
    p = V((math.sin(a) * 0.23, -0.1 - 0.09 * math.cos(a * 2), 1.43 + 0.1 * math.cos(a)))
    q = p + V((rnd.uniform(-0.16, 0.16), -0.16 if i % 2 else 0.17, rnd.uniform(-0.04, 0.05)))
    body.append(bone(p - (q - p) * 0.4, q, 0.03, 'hump'))
body += trophy((0.09, -0.02, 1.58), 0.095, 'hump', yaw=18, pitch=-10) + trophy((-0.11, -0.08, 1.57), 0.09, 'hump', yaw=-40, roll=14, mat=PALE)
for x, y, h in ((-0.17, -0.2, 0.25), (-0.03, -0.24, 0.34), (0.14, -0.21, 0.29)):
    body.append(spike((x, y, 1.45), (x * 1.6, y - 0.13, 1.47 + h), 0.05, PALE, 'hump', bend=(0, -0.05, 0.03), seg=5, n=4))

for x, y, h in ((0.0, -0.1, 0.2), (0.12, -0.13, 0.15), (-0.1, -0.17, 0.16)):  # lửa hồn rỉ qua gù lưng: từ camera trên cao vẫn thấy phe mình
    body.append(curve([(x, y, 1.5), (x * 1.3, y - 0.02, 1.57 + h * 0.4), (x * 0.8, y - 0.06, 1.57 + h)], [0.055, 0.06, 0.002], WISP, 'hump', seg=5, n=3))

# Khung chậu.
body += [blob([ball((0, -0.05, 0.72), (0.09, 0.07, 0.08), OLD, 'hips')] + both([ball((0.13, 0.0, 0.76), (0.12, 0.09, 0.08), OLD, 'hips', rot=rot('Y', -20)), ball((0.17, 0, 0.67), (0.075, 0.075, 0.065), OLD, 'hips')]), OLD, 'hips', voxel=0.02, smooth=3, tris=180)]
body += trophy((0, 0.13, 0.74), 0.095, 'hips', mat=PALE)


# ---------- chi ----------
def leg():
    hip, knee, ankle = (V(SEGS[n][0]) for n in ('thigh_R', 'shin_R', 'foot_R'))
    hip, knee, ankle = (V((-p.x, -p.y, p.z)) for p in (hip, knee, ankle))
    out = [curve([hip, knee], [0.1, 0.07], SINEW, 'thigh_R', seg=6, n=1), curve([knee, ankle], [0.07, 0.06], SINEW, 'shin_R', seg=6, n=1)]
    out += bundle(hip, knee, 0.095, 0.075, 6, 0.038, 'thigh_R', bulge=0.03) + bundle(knee, ankle, 0.07, 0.085, 6, 0.036, 'shin_R', twist=-0.4, bulge=0.015)
    out += trophy((0.225, 0.13, 0.42), 0.085, 'shin_R', yaw=8, pitch=-8)
    out += [ball((0.235, 0.01, 0.085), (0.1, 0.12, 0.075), OLD, 'foot_R', seg=8, rings=5)]
    for i in range(3):
        x = 0.17 + i * 0.068
        out.append(curve([(x, 0.06, 0.09), (x * 1.04 - 0.005, 0.17, 0.075), (x * 1.1 - 0.015, 0.27 - abs(i - 1) * 0.03, 0.02)], [0.045, 0.043, 0.006], PALE, 'foot_R', seg=5, n=3))
    out.append(spike((0.235, -0.06, 0.08), (0.24, -0.18, 0.025), 0.04, OLD, 'foot_R', seg=5, n=2))
    return out


def arm_parts(spiky):
    pts = [SEGS[n][0] for n in ('arm_R', 'fore_R', 'hand_R')]
    sh, el, wr = (V((-p.x, -p.y, p.z)) for p in pts)
    out = [curve([(0.12, -0.02, 1.33), sh], [0.1, 0.12], SINEW, 'clav_R', seg=6, n=1), curve([sh, el], [0.1, 0.075], SINEW, 'arm_R', seg=6, n=1), curve([el, wr], [0.08, 0.11], SINEW, 'fore_R', seg=7, n=1)]
    out += bundle(sh, el, 0.105, 0.08, 6, 0.04, 'arm_R', bulge=0.03)
    out += [ball(el, (0.085, 0.085, 0.08), OLD, 'fore_R', seg=7, rings=5), spike(el + V((0.02, -0.05, 0)), el + V((0.06, -0.24, 0.08)), 0.045, PALE, 'fore_R', seg=5, n=3)]
    # Cẳng tay phình to dần về nắm đấm: lớp trong bám cẳng tay, lớp ngoài là khối giáp rời.
    out += bundle(el, wr, 0.085, 0.125, 6, 0.042, 'fore_R', twist=0.35, arc=(120, 330), bulge=0.02)
    out += bundle(el + V((0.01, 0, -0.02)), wr, 0.1, 0.15, 5, 0.046, 'guard_R', twist=0.2, arc=(-50, 125), bulge=0.03)
    # Nắm đấm.
    y, ax = (SEGS['hand_R'][1] - SEGS['hand_R'][0]).normalized(), C((0, 1, 0))
    back = y.cross(ax).normalized()
    if back.x > 0:
        back = -back  # mu bàn tay hướng ra ngoài
    P = lambda a, b, c: SEGS['hand_R'][0] + y * a + back * b + ax * c
    out.append(ellipsoid(P(0.1, 0, 0), (0.09, 0.14, 0.1), SINEW, 'hand_R', seg=8, rings=5))
    for i in range(4):
        c = (i - 1.5) * 0.082
        out.append(tube([P(0.0, 0.11, c * 0.8), P(0.14, 0.13, c), P(0.25, 0.06, c), P(0.24, -0.06, c), P(0.13, -0.09, c * 0.95)], [0.045, 0.055, 0.056, 0.05, 0.036], PALE if i % 2 else OLD, 'hand_R', seg=5, n=4))
        out.append(tube([P(0.19, 0.11, c), P(0.27, 0.19, c * 1.1)], [0.034, 0.004], PALE, 'hand_R', seg=4, n=1))
    out.append(tube([P(0.03, -0.03, 0.13), P(0.13, -0.09, 0.18), P(0.21, -0.12, 0.09)], [0.045, 0.045, 0.028], PALE, 'hand_R', seg=5, n=3))
    # Vai: gò xương quá khổ.
    out.append(ball((0.42, 0, 1.44), (0.16, 0.17, 0.1), SINEW, 'pad_R', seg=8, rings=5, rot=rot('Y', 18)))
    for i in range(12):  # lợp như ngói từ đỉnh vai xuống mép
        a = i / 12 * 2 * math.pi + rnd.uniform(-0.2, 0.2)
        at = lambda a, R, z: V((0.42 + math.cos(a) * R, math.sin(a) * R * 1.1, z - 0.3 * math.cos(a) * R))
        z = 0.035 * (i % 2)
        out.append(bone(at(a, 0.06, 1.55 + z), at(a + rnd.uniform(0.2, 0.95), rnd.uniform(0.19, 0.25), 1.39 + z), 0.042, 'pad_R', bend=V((math.cos(a), math.sin(a), 1)) * 0.035))
    if spiky:
        for b, t, r in (((0.36, -0.08, 1.52), (0.42, -0.2, 1.84), 0.055), ((0.47, 0.0, 1.52), (0.63, -0.05, 1.79), 0.055), ((0.54, 0.06, 1.44), (0.77, 0.08, 1.58), 0.048), ((0.5, -0.13, 1.45), (0.68, -0.27, 1.6), 0.045)):
            out.append(spike(b, t, r, PALE, 'pad_R', bend=(0.05, 0, -0.03), seg=5, n=4))
        out += trophy((0.42, 0.1, 1.57), 0.125, 'pad_R', yaw=22, pitch=-8)
    else:
        out += trophy((0.4, 0.02, 1.6), 0.13, 'pad_R', yaw=14, pitch=-14, mat=PALE) + trophy((0.53, 0.05, 1.52), 0.115, 'pad_R', yaw=62, roll=-10)
        out.append(spike((0.56, -0.08, 1.44), (0.76, -0.16, 1.62), 0.045, PALE, 'pad_R', bend=(0.05, 0, -0.03), seg=5, n=4))
    return out


body += ribs() + leg() + arm_parts(True) + [p.mirrored() for p in ribs() + leg() + arm_parts(False)]


def tidy(p):
    """Trải UV theo lưới ống, gộp đỉnh trùng ở cực ellipsoid, rồi lật mảnh có mặt quay vào trong kẻo AO nướng ra đen."""
    first, users = {}, {}
    same = [first.setdefault(tuple(round(x, 6) for x in v), i) for i, v in enumerate(p.verts)]
    for i in same:
        users[i] = users.get(i, 0) + 1
    keep = sorted(set(same))
    cols = max(p.faces[0]) - 1
    if len(p.faces) > 1 and set(p.faces[0]) == {0, 1, cols, cols + 1} and set(p.faces[1]) == {1, 2, cols + 1, cols + 2}:
        rows = [p.verts[k:k + cols] for k in range(0, len(p.verts), cols)]
        mid = [sum(r, V()) / cols for r in rows]
        wide = sum((r[k] - r[k - 1]).length for r in rows for k in range(cols)) / len(rows) / cols
        high = sum((a - b).length for a, b in zip(mid, mid[1:])) / (len(rows) - 1)

        def corner(k, f):
            u = cols / 2 if users[same[k]] > 1 else cols if k % cols == 0 and len(f) == 4 and any(x % cols == cols - 1 for x in f) else k % cols
            return u * wide, k // cols * high
        p.uv = [[corner(k, f) for k in f] for f in p.faces]
    else:
        p.uv = [None] * len(p.faces)  # khối remesh: để smart_project lo
    faces = []
    for f, uv in zip(p.faces, p.uv):
        at = dict(zip((keep.index(same[k]) for k in f), uv or f))
        if len(at) > 2:
            faces.append((tuple(at), uv and list(at.values())))
    q = Part([p.verts[i] for i in keep], [f for f, _ in faces], p.mat, [p.weights[i] for i in keep])
    q.uv = [uv for _, uv in faces]
    c = sum(q.verts, V()) / len(q.verts)
    if sum((q.verts[f[0]] - c).dot((q.verts[f[i]] - c).cross(q.verts[f[i + 1]] - c)) for f in q.faces for i in range(1, len(f) - 1)) < 0:
        q.faces = [tuple(reversed(f)) for f in q.faces]
        q.uv = [uv and uv[::-1] for uv in q.uv]
    return q


def unwrap(**k):
    """Thay smart_project trong lib.bake: ống xương chỉ một đường chỉ dọc nên số đỉnh còn khoảng một nửa."""
    bm = bmesh.from_edit_mesh(bpy.context.object.data)
    todo = [uv for p in body for uv in p.uv]
    for f, uv in zip(bm.faces, todo, strict=True):
        f.select_set(uv is None)
    bm.select_flush_mode()
    bmesh.update_edit_mesh(bpy.context.object.data)
    bpy.ops.uv.smart_project(**k)
    bm = bmesh.from_edit_mesh(bpy.context.object.data)
    layer = bm.loops.layers.uv.active
    for f, uv in zip(bm.faces, todo, strict=True):
        for loop, xy in zip(f.loops, uv or ()):
            loop[layer].uv = xy
    bmesh.update_edit_mesh(bpy.context.object.data)
    bpy.ops.mesh.select_all(action='SELECT')


def export(path):
    """Như lib.export nhưng bỏ kênh hoạt ảnh đứng yên, các ảnh phụ thu nhỏ."""
    for k, d in (('orm', 4), ('glow', 2), ('normal', 2)) if SIZE else ():
        bpy.data.images[k].scale(SIZE // d, SIZE // d)
        bpy.data.images[k].pack()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_animation_mode='ACTIONS', export_frame_range=False,
        export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=False,
        export_image_format='JPEG', export_image_quality=75)
    pack(path)


print('XƯƠNG', len(body), 'mảnh')
for p in body:
    (name, _), = p.weights[0].items()
    golem_clips.CHUNKS.setdefault(name, []).extend(p.verts)
bpy.context.scene.render.fps = golem_clips.FPS
uv = bpy.ops.uv
lib.bpy = SimpleNamespace(context=bpy.context, data=bpy.data, ops=SimpleNamespace(
    object=bpy.ops.object, mesh=bpy.ops.mesh,
    uv=SimpleNamespace(smart_project=unwrap, select_all=uv.select_all, average_islands_scale=uv.average_islands_scale, pack_islands=uv.pack_islands)))
body = [tidy(p) for p in body]
lib.export = export
finish({'body': body}, golem_clips.make_clips)
