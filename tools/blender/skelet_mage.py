"""Pháp Sư Xương (type `skelmage`): áo choàng rách, trượng sọ, lửa hồn trong lòng tay trái."""
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from skelet_body import *
from skelet_clips import MAGE, make_clips

SK = (0, 0.03, 1.735)
body = head(at=SK) + trunk(pelvis=False) + arm_bones() + leg_bones(robe=True) + fist()
# Vương miện gai xương: nhìn từ trên xuống phân biệt ngay với lính cầm kiếm.
body += [solid(spike((math.sin(a) * 0.1, 0.01 + math.cos(a) * 0.125, 1.83), (math.sin(a) * 0.175, 0.0 + math.cos(a) * 0.19, 1.83 + h), 0.024, IVORY, 'head', seg=5, n=2))
         for a, h in ((math.radians(d), 0.26 - 0.1 * abs(d) / 140) for d in (-140, -84, -28, 28, 84, 140))]

# Tay trái xòe ngón nâng lửa.
claw = [solid(ellipsoid(W0 + Y * 0.035, (0.03, 0.045, 0.045), IVORY, 'hand_R', seg=6, rings=4))]
for i in range(4):
    b = W0 + Y * 0.06 + FWD * (i - 1.5) * 0.026
    claw.append(solid(tube([b, b + Y * 0.06 + FWD * (i - 1.5) * 0.014 + BACK * 0.006, b + Y * 0.11 + FWD * (i - 1.5) * 0.02 - BACK * 0.045], [0.016, 0.014, 0.005], IVORY, 'hand_R', seg=5, n=3)))
claw.append(solid(tube([W0 + Y * 0.02 + FWD * 0.03, W0 + Y * 0.05 + FWD * 0.08 - BACK * 0.02, W0 + Y * 0.09 + FWD * 0.085 - BACK * 0.05], [0.016, 0.014, 0.005], IVORY, 'hand_R', seg=5, n=2)))
body += [p.mirrored() for p in claw]

# ---------- áo choàng rách ----------
W_ROBE = seg_weights(arm, SEGS, ['hips', 'spine', 'chest'], 4)


def leg_w(u, v, p):
    """Vạt dài: hông, đùi rồi ống chân cùng bên."""
    side = 0.5 - 0.5 * max(-1, min(1, p.x / 0.09))
    k, low = min(1, max(0, 0.98 - p.z) * 3.2) * 0.9, max(0, min(1, (0.56 - p.z) * 4)) * 0.8
    out = {'hips': 1 - k}
    for s, x in (('R', side), ('L', 1 - side)):
        out |= {f'thigh_{s}': k * x * (1 - low) + 1e-4, f'shin_{s}': k * x * low + 1e-4}
    return dict(sorted(out.items(), key=lambda kv: -kv[1])[:4])


def vest(u, v):
    """Thân áo mở phanh trước ngực để hở xương sườn và lõi hồn."""
    prof = [(1.5, 0.15, 0.115), (1.4, 0.205, 0.15), (1.25, 0.19, 0.15), (1.1, 0.165, 0.135), (1.0, 0.17, 0.135)]
    z, rx, ry = prof[round(v * 4)]
    gap = [0.95, 0.85, 0.7, 0.45, 0.2][round(v * 4)]
    a = gap + u * (2 * math.pi - 2 * gap)
    return C((math.sin(a) * rx, math.cos(a) * ry - 0.01, z))


armor = [grid(14, 4, vest, TEAL, lambda u, v, p: W_ROBE(p))]
for d, w, hem in ((-24, 44, 0.3), (24, 44, 0.24), (75, 62, 0.16), (128, 60, 0.1), (180, 60, 0.14), (232, 60, 0.08), (285, 62, 0.2)):
    armor.append(strip(d, w, 1.02, hem, leg_w, 0.172, 0.14, 0.13, nu=4, nv=6, mat=TEAL, rag=0.11))


def collar(u, v):
    """Cổ áo cao dựng sau gáy, xòe thành vai rách."""
    a = 0.75 + u * (2 * math.pi - 1.5)
    back = 0.5 - 0.5 * math.cos(a)
    rx, ry, z = [(0.2, 0.2, 1.6 + 0.16 * back), (0.13, 0.13, 1.555), (0.245, 0.18, 1.54), (0.325, 0.225, 1.38)][round(v * 3)]
    return C((math.sin(a) * rx, math.cos(a) * ry - 0.02, z - (0.07 * (round(u * 16) % 2) if v == 1 else -0.03 * (round(u * 16) % 2) if v == 0 else 0)))


W_COLLAR = seg_weights(arm, SEGS, ['chest', 'clav_R', 'clav_L'], 3)
armor.append(grid(16, 3, collar, TEAL, lambda u, v, p: W_COLLAR(p) if v > 0.5 else {'chest': 1.0}))


def sleeve():
    """Ống tay áo cụt, miệng loe rách để lộ cẳng tay xương."""
    a, b = J['arm_R']
    d = C(b - a).normalized()
    s = d.cross(FWD).normalized()
    f = s.cross(d)

    def fn(u, v):
        t, r = [(0.02, 0.07), (0.5, 0.07), (1.12, 0.115)][round(v * 2)]
        x = u * 2 * math.pi
        rag = 0.05 * (round(u * 10) % 2) if v == 1 else 0
        return C(a.lerp(b, t)) + (s * math.cos(x) + f * math.sin(x)) * r + d * rag
    return solid(grid(10, 2, fn, TEAL, 'arm_R', closed=True))


armor += both([sleeve()])
armor += [ring(0.185, 0.152, 1.03, 0.026, LEATHER, 'hips', n=11), solid(ball((0, 0.15, 1.03), (0.045, 0.025, 0.045), GOLD, 'hips', seg=6, rings=4))]

# ---------- trượng sọ ----------
weapon = [solid(shaft([(0, 0, -0.95), (0.012, 0.014, -0.45), (-0.008, -0.01, 0.05), (0.012, 0.012, 0.5), (0, 0, 0.92)], [0.018, 0.024, 0.023, 0.026, 0.034], WOOD, seg=5, n=8))]
weapon += [solid(shaft([(0, 0, z - 0.025), (0, 0, z), (0, 0, z + 0.025)], [0.026, 0.046, 0.026], IVORY, seg=6, n=2)) for z in (-0.3, 0.3, 0.52, 0.74)]
at = (skeleton.JOINTS['weapon'][1][0], skeleton.JOINTS['weapon'][1][1] + 0.02, skeleton.JOINTS['weapon'][1][2] + 1.03)
weapon += [solid(skull(at, 0.135, 'weapon', tris=220)[0])]
weapon += [solid(ball((at[0] + k * 0.03, at[1] + 0.07, at[2] + 0.004), 0.021, SOUL, 'weapon', seg=6, rings=3)) for k in (1, -1)]
weapon += [solid(shaft([(k * 0.03, -0.02, 0.86), (k * 0.17, -0.02, 0.98), (k * 0.2, 0, 1.18), (k * 0.1, 0.01, 1.36)], [0.026, 0.028, 0.02, 0.002], IVORY, seg=5, n=5)) for k in (1, -1)]
o = V(skeleton.JOINTS['weapon'][1])
weapon += [flame(o + V((x, y, 1.1)), o + V((x * 1.6, y * 1.6 - 0.03, 1.1 + h)), r, 'weapon', m) for x, y, h, r, m in ((0, 0, 0.36, 0.06, SOUL), (0.05, 0.03, 0.22, 0.04, SOUL_S), (-0.05, -0.02, 0.25, 0.04, SOUL_S))]

# Lửa hồn mọc từ lòng bàn tay trái, cứng theo bàn tay; rig đã nhấp nháy ánh sáng nên khỏi cần xương riêng.
palm = W0 + Y * 0.07 - BACK * 0.06
for q, h, r, m in ((V((0, 0, 0)), 0.3, 0.07, SOUL), (Y * 0.035 + FWD * 0.03, 0.2, 0.045, SOUL_S), (Y * -0.03 - FWD * 0.035, 0.22, 0.045, SOUL_S)):
    b = palm + q
    weapon.append(solid(tube([b, b - BACK * h * 0.3 + FWD * 0.012, b - BACK * h * 0.65 - FWD * 0.014, b - BACK * h], [r * 0.6, r, r * 0.55, 0.001], m, 'hand_R', seg=5, n=4)).mirrored())

finish({'body': body, 'armor0': armor, 'weapon0': weapon}, lambda arm: make_clips(arm, MAGE))
