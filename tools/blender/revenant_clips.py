"""Động tác của Lữ Khách Chết Cóng: lê bước sau khiên băng, vặn người lấy đà thật lâu rồi quét cùi băng ngang tầm gối. Đòn chạm ở t = 0.45."""
import math
import brute_clips
from skeleton import DEFAULT, Solver, _rot, sample, track

SCALE, STRIDE = 1.3, 1.82  # phải trùng src/entities/defs/revenant.js; STRIDE * SCALE bằng của Đồ Tể vì dùng chung bước chân
# srot: hướng của khiên theo hệ nhân vật (ngả, xoay phải, nghiêng phải); 0 là dựng đứng, mặt ra trước.
B = {**DEFAULT, 'hips': (0, -0.02, 0.83), 'hrot': (5, -10, 0), 'spine': (12, -6, 0), 'head': (8, 0, 0),
     'w': (0.52, 0.12, 0.86), 'dir': (0.3, 0.45, -0.8), 'edge': (0, 1, 0.4), 'er': (1, -0.5, -0.2), 'lh': (-0.2, 0.5, 1.02), 'lpalm': (0, 0, -1), 'el': (-1, -0.2, -0.4), 'srot': (-6, -8, 2),
     'fr': (0.25, -0.16, 0.12), 'fl': (-0.24, 0.16, 0.12), 'fry': 24, 'fly': -10, 'kr': (0.5, 1, 0), 'kl': (-0.5, 1, 0)}


class ShieldSolver(Solver):
    def solve(self, P):
        G = super().solve(P)
        self.place(G, 'shield', _rot(*P['srot']) @ self.rest['shield'].to_3x3())
        return G


def keys(*ks, first=()):
    tr = track(B, [(0, 'lin', dict(first)), *ks])
    return lambda t: sample(tr, t)


def idle(t):
    s, c = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi)
    shiver = 0.6 * math.sin(t * 40 * math.pi)  # run cầm cập, rất khẽ
    return {**B, 'hips': (0.012 * s, -0.02, 0.825 + 0.01 * c), 'spine': (13 - 3 * c, -6 + shiver, 1.5 * s), 'head': (9 + 3 * c, 6 * s, shiver * 2), 'w': (0.52, 0.12, 0.86 + 0.02 * c), 'lh': (-0.2, 0.5, 1.02 + 0.02 * c), 'srot': (-6 + 2 * c, -8, 2 + 1.5 * s)}


def run(t):
    s, c = math.sin(t * 2 * math.pi), math.cos(t * 2 * math.pi)
    legs = brute_clips.run(t)
    return {**B, **{k: legs[k] for k in ('hips', 'fr', 'fl', 'frp', 'flp', 'fry', 'fly')}, 'hrot': (10, -8 + 5 * c, 5 * s), 'spine': (17, -6 - 7 * c, -6 * s), 'head': (12, 0, 3 * s),
            'w': (0.52, 0.08 - 0.12 * c, 0.84), 'dir': (0.3, 0.35 - 0.3 * c, -0.85), 'lh': (-0.16, 0.54, 1.03 + 0.025 * s), 'srot': (-3, -6 + 3 * c, 3 * s)}


attack = keys(
    (0.16, 'io', {'hips': (0, -0.05, 0.78), 'hrot': (6, 14, 0), 'spine': (12, 20, 4), 'head': (6, -8, 0), 'w': (0.66, -0.12, 1.1), 'dir': (0.8, -0.5, 0.1), 'edge': (0, 0.3, 1), 'er': (0.8, -1, 0)}),
    (0.32, 'out', {'hips': (0.02, -0.1, 0.8), 'hrot': (0, 30, 0), 'spine': (4, 40, 8), 'head': (0, -10, 0), 'w': (0.62, -0.34, 1.42), 'dir': (0.45, -0.75, 0.5), 'lh': (-0.34, 0.46, 1.0), 'srot': (-4, -28, 4), 'fl': (-0.26, 0.26, 0.12)}),
    (0.39, 'lin', {'spine': (3, 45, 9), 'w': (0.6, -0.38, 1.46)}),
    (0.45, 'in', {'hips': (0, 0.08, 0.7), 'hrot': (16, -20, 0), 'spine': (24, -30, -6), 'head': (6, -6, 0), 'w': (0.24, 0.66, 0.86), 'dir': (0.05, 1, -0.22), 'edge': (-1, 0, 0), 'lh': (-0.5, 0.34, 1.02), 'srot': (-8, -50, -8), 'fr': (0.27, -0.24, 0.14), 'frp': -14}),
    (0.56, 'out', {'hrot': (14, -40, 0), 'spine': (22, -48, -8), 'w': (-0.16, 0.6, 0.82), 'dir': (-0.75, 0.65, -0.15), 'lh': (-0.56, 0.2, 1.0), 'srot': (-6, -70, -10)}),
    (0.74, 'io', {'hips': (0, 0.02, 0.72), 'hrot': (16, -32, 0), 'spine': (28, -38, -4), 'head': (14, -8, 4), 'dir': (-0.5, 0.7, -0.5)}),
    (1, 'io', B))
# Khiên vỡ cũng diễn động tác này: bật ngửa, hai tay văng ra.
hurt = keys((0.25, 'out', {'hips': (0.02, -0.12, 0.8), 'hrot': (-6, -20, 0), 'spine': (-14, -16, -4), 'head': (-16, -16, -8), 'lh': (-0.6, 0.28, 1.16), 'srot': (-20, -44, -14), 'w': (0.66, 0.06, 1.0), 'dir': (0.8, 0.1, -0.5)}), (1, 'io', B))
# Đông cứng rồi đổ sấp nguyên khối đè lên khiên.
dead = keys(
    (0.18, 'out', {'hips': (0, -0.08, 0.84), 'hrot': (-8, 0, 0), 'spine': (-14, 0, 4), 'head': (-24, 8, 8), 'lh': (-0.5, 0.34, 1.2), 'srot': (-16, -30, -10), 'w': (0.64, 0.05, 1.05), 'dir': (0.8, 0, -0.4)}),
    (0.32, 'lin', {'head': (-22, 12, 12)}),
    (0.66, 'in', {'hips': (0, 0.1, 0.3), 'hrot': (78, 0, 8), 'spine': (6, 0, 4), 'head': (70, 26, 0), 'fr': (0.27, -0.64, 0.12), 'frp': -70, 'fl': (-0.26, -0.6, 0.12), 'flp': -70, 'lh': (-0.42, 0.84, 0.2), 'srot': (80, -20, 0), 'w': (0.6, 0.78, 0.16), 'dir': (0.75, 0.6, -0.02), 'el': (-1, 0, 0.4), 'er': (1, 0, 0.4)}),
    (0.72, 'out', {'hips': (0, 0.1, 0.34), 'hrot': (75, 0, 7)}),
    (0.8, 'in', {'hips': (0, 0.1, 0.29), 'hrot': (79, 0, 8)}),
    (1, 'io', {}))
spawn = keys(
    (0.35, 'out', {'lift': -1.1, 'hrot': (20, 0, 0), 'spine': (26, 0, 0)}),
    (0.8, 'io', {'lift': -0.05, 'hips': (0, -0.06, 0.66), 'hrot': (22, 0, 0), 'spine': (22, 0, 0), 'head': (20, 0, 0)}),
    (1, 'io', B), first={'lift': -2.6})

CLIPS = {'idle': (60, idle), 'run': (24, run), 'attack': (40, attack), 'hurt': (12, hurt), 'dead': (32, dead), 'spawn': (30, spawn)}


def make_clips(arm):
    s = ShieldSolver(arm)
    for name, (frames, fn) in CLIPS.items():
        s.clip(name, frames, fn)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
