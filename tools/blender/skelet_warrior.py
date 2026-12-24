"""Lính Xương (type `skeleton`): kiếm gỉ mẻ lưỡi, khiên ván vỡ, vài mảnh giáp sót lại.

Tên file khác tên type vì skeleton.py đã là bộ xương dùng chung.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from skelet_body import *
from skelet_clips import WARRIOR, make_clips

PLANK = material('plank', (0.2, 0.125, 0.075), (0.1, 0.06, 0.04), 0.85, bump='crack', scale=20, strength=0.6, edge=(0.45, 0.33, 0.22), edge_amt=0.6)
EDGE = material('edge', (0.36, 0.33, 0.31), (0.24, 0.1, 0.045), 0.5, 0.75, bump='crack', scale=22, strength=0.3, edge=(0.85, 0.82, 0.78), edge_amt=0.7)

body = head() + trunk() + arm_bones() + leg_bones() + both(fist())

# ---------- mảnh giáp ----------
armor = []


def dome(c, r, mat, w, tilt=0, seg=9, rings=3, sweep=(0, 360), cover=95):
    """Vỏ chỏm cầu; vành dưới răng cưa vì đã vỡ."""
    m = rot('Y', tilt)

    def fn(u, v):
        a, b = math.radians(sweep[0] + (sweep[1] - sweep[0]) * u), math.radians(cover) * v
        k = 1 + (0.07 * (round(u * seg) % 2) if v == 1 else 0)
        return C(c) + m @ V((r[0] * math.sin(b) * math.cos(a) * k, r[1] * math.sin(b) * math.sin(a) * k, r[2] * math.cos(b)))
    return solid(grid(seg, rings, fn, mat, w))


# Vai phải: hai lớp bọc sắt và một gai; vai trái để trần cho lệch dáng.
armor += [dome((0.225, -0.01, 1.465), (0.125, 0.125, 0.105), RUST, 'clav_R', 28, seg=10), dome((0.262, -0.01, 1.42), (0.12, 0.118, 0.09), RUST, 'clav_R', 40, seg=10)]
armor += [solid(spike((0.24, -0.01, 1.55), (0.32, -0.02, 1.7), 0.028, RUST, 'clav_R', seg=5, n=2))]
# Vành sắt gãy quanh trán, chừa đỉnh sọ màu ngà.
armor += [solid(tube([C((math.sin(a) * 0.113, 0.012 + math.cos(a) * 0.14, 1.79 + 0.012 * math.cos(a))) for a in [math.radians(x) for x in range(-150, 131, 28)]], [0.017, 0.017], RUST, 'head', seg=5, n=11, flat=0.7))]
armor += [solid(spike((0, 0.15, 1.8), (0, 0.155, 1.9), 0.022, RUST, 'head', seg=4, n=2))]
# Dây da chéo ngực, thắt lưng, khố xanh ngọc cùng màu chủ.
armor += [tube([C(p) for p in ((-0.14, 0.05, 1.5), (-0.08, 0.15, 1.42), (0.06, 0.175, 1.3), (0.17, 0.07, 1.19), (0.1, -0.09, 1.17), (-0.08, -0.15, 1.32), (-0.14, -0.06, 1.48))], [0.022, 0.022], LEATHER, 'chest', seg=5, n=12, flat=0.45)]
armor += [ring(0.165, 0.115, 1.0, 0.028, LEATHER, 'hips'), solid(ball((0, 0.12, 1.0), (0.05, 0.025, 0.045), RUST, 'hips', seg=6, rings=4))]
armor += [strip(0, 85, 1.0, 0.5, skirt_w), strip(180, 110, 1.0, 0.42, skirt_w), strip(98, 45, 1.0, 0.7, skirt_w, nu=3, nv=3), strip(262, 45, 1.0, 0.66, skirt_w, nu=3, nv=3)]
a, b = J['fore_R']
armor += [curve([a.lerp(b, 0.3), a.lerp(b, 0.85)], [0.058, 0.05, 0.044], RUST, 'fore_R', seg=7, n=2)]
armor += [grid(5, 3, lambda u, v: C((-0.12 + math.sin((u - 0.5) * 2.8) * (0.066 - v * 0.012), 0.0 + math.cos((u - 0.5) * 2.8) * (0.075 - v * 0.018), 0.48 - v * 0.31 - 0.05 * abs(u - 0.5))), RUST, 'shin_L')]

# ---------- khiên: ván gỗ gãy lệch nhau, bám mu bàn tay trái ----------
mir = lambda p: V((-p.x, p.y, p.z))
SO, SY, SN, SU = mir(W0 + Y * 0.02 + BACK * 0.075), mir(Y), mir(BACK), FWD
sp = lambda x, y, n: SO + SY * x + SU * y + SN * n  # x ngang khiên, y lên, n ra trước
R = 0.31
curveN = lambda x, y: 0.05 * (1 - (x * x + y * y) / R ** 2)
weapon = []
TOP = [1.0, 0.98, 1.0, 0.52, 0.3]  # hai ván bên phải gãy cụt
for i in range(5):
    x0, x1 = -0.3 + i * 0.12 + 0.004, -0.3 + (i + 1) * 0.12 - 0.004
    h = lambda x: math.sqrt(max(0.004, R * R - x * x))
    front = [(x0, -h(x0)), (x1, -h(x1)), (x1, h(x1) * TOP[i]), ((x0 + x1) / 2, h((x0 + x1) / 2) * TOP[i] + (0.0 if TOP[i] > 0.9 else -0.07)), (x0, h(x0) * TOP[i] + (0 if TOP[i] > 0.9 else 0.04))]
    vs = [sp(x, y, curveN(x, y) + d) for d in (0.012, -0.012) for x, y in front]
    n = len(front)
    weapon += [solid(Part(vs, [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(k, k + n, (k + 1) % n + n, (k + 1) % n) for k in range(n)], PLANK, 'hand_L'))]
arc = [math.radians(d) for d in range(78, 391, 24)]
weapon += [solid(tube([sp(math.cos(t) * R, math.sin(t) * R, 0.004) for t in arc], [0.021, 0.021], RUST, 'hand_L', seg=5, n=15))]
weapon += [solid(tube([sp(0, 0, 0.045), sp(0, 0, 0.075), sp(0, 0, 0.115)], [0.085, 0.07, 0.03], RUST, 'hand_L', seg=8, n=2)), solid(ellipsoid(sp(0, 0, 0.118), (0.03, 0.03, 0.03), SOUL, 'hand_L', seg=6, rings=4))]
weapon += [solid(tube([sp(-0.27, y, curveN(0.27, y) + 0.014), sp(0, y, curveN(0, y) + 0.022), sp(x, y, curveN(x, y) + 0.014)], [0.016, 0.016], RUST, 'hand_L', seg=4, n=3)) for y, x in ((-0.15, 0.25), (0.13, 0.12))]

# ---------- kiếm gỉ ----------
#        cao   sống   lưỡi (hướng trước); vài đốt thụt vào là vết mẻ
BLADE = [(0.09, -0.036, 0.04), (0.24, -0.036, 0.046), (0.34, -0.037, 0.05), (0.38, -0.037, 0.022), (0.43, -0.038, 0.056), (0.6, -0.036, 0.066), (0.64, -0.034, 0.036), (0.7, -0.03, 0.074), (0.84, -0.012, 0.07), (0.98, 0.045, 0.05)]
n = len(BLADE)
weapon += [solid(Part([wp(p) for u, s, e in BLADE for p in ((0, s, u), (0.02, s * 0.6 + e * 0.4, u), (0, e, u), (-0.02, s * 0.6 + e * 0.4, u))],
                      [(i * 4 + k, i * 4 + (k + 1) % 4, i * 4 + 4 + (k + 1) % 4, i * 4 + 4 + k) for i in range(n - 1) for k in range(4)] + [(3, 2, 1, 0), tuple(range(n * 4 - 4, n * 4))], EDGE, 'weapon'))]
weapon += [solid(shaft(p, r, m, seg=s, n=k)) for p, r, m, s, k in (
    ([(0, -0.1, 0.1), (0, 0, 0.075), (0, 0.11, 0.1)], [0.017, 0.024, 0.017], RUST, 5, 2), ([(0, 0, -0.1), (0, 0, 0.08)], [0.019, 0.019], LEATHER, 5, 1), ([(0, 0, -0.145), (0, 0, -0.12), (0, 0, -0.095)], [0.012, 0.032, 0.014], RUST, 6, 2))]

finish({'body': body, 'armor0': armor, 'weapon0': weapon}, lambda arm: make_clips(arm, WARRIOR))
