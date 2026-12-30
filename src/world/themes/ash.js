import { IRON, SHAPE, skull } from '../props.js';
import { sub, tone } from '../townProps.js';
import { baked, boulder, meadow, branch, flakes, limb, plume, pose, roots, skullOn } from '../wildProps.js';

const CHAR = [0.2, 0.19, 0.2], ASHWOOD = [0.62, 0.59, 0.58], BASALT = [0.36, 0.39, 0.48];
// Than ngả cam và tối hơn hẳn viền cảnh báo đỏ của quái để không lẫn vào nhau.
const COAL = [0.72, 0.17, 0.02], DULL = [0.38, 0.075, 0.01];

/** Đường than ngoằn ngoèo quanh trục X, nằm sát đất. */
function seam(b, rng, extra, half, w) {
  let p = [-half, 0.03, rng.range(-0.15, 0.15)];
  for (let n = Math.ceil(half * 3), i = 1; i <= n; i++) {
    const q = [-half + (i / n) * half * 2, 0.03, rng.range(-0.28, 0.28)], len = Math.hypot(q[0] - p[0], q[2] - p[2]), yaw = -Math.atan2(q[2] - p[2], q[0] - p[0]);
    const mid = [(p[0] + q[0]) / 2, 0.02, (p[2] + q[2]) / 2], thin = Math.sin(((i - 0.5) / n) * Math.PI);
    b.add(SHAPE.box, mid, [len + 0.12, 0.03, w * (1.2 + 2 * thin)], [0.05, 0.045, 0.05], [0, yaw, 0], false);
    extra.glow.add(SHAPE.box, [mid[0], 0.036, mid[2]], [len + 0.04, 0.012, w * thin], tone(COAL, rng.range(0.25, 0.95)), [0, yaw, 0], false);
    p = q;
  }
}

/** Cây cháy: thân đen gãy ngọn, cành cụt, còn vệt than âm ỉ trong thớ gỗ. */
function burntTree(b, rng, extra, o = {}) {
  const size = o.size ?? rng.range(0.85, 1.15), lean = rng.range(0, 6.28), lx = Math.cos(lean) * 0.2 * size, lz = Math.sin(lean) * 0.2 * size, color = tone(CHAR, rng.range(0.8, 1.25));
  let p = [0, -0.1, 0], r = 0.32 * size;
  for (let i = 0; i < 4; i++) {
    const q = [p[0] + lx + rng.range(-0.14, 0.14), p[1] + 1.05 * size, p[2] + lz + rng.range(-0.14, 0.14)];
    limb(b, p, q, r, i > 2 ? ASHWOOD : color, i === 0);
    for (let k = extra && i < 2 ? rng.int(1, 4) : 0; k > 0; k--) {
      const a = rng.range(-0.6, 2.2), t = rng.range(0.15, 0.7), at = (u, w) => [p[0] + (q[0] - p[0]) * u + Math.cos(a + w) * r * 0.82, p[1] + 1.05 * size * u, p[2] + (q[2] - p[2]) * u + Math.sin(a + w) * r * 0.82];
      limb(extra.glow, at(t, 0), at(t + rng.range(0.1, 0.24), 0.25), 0.022, tone(COAL, rng.range(0.5, 1.1)));
    }
    r *= 0.74;
    p = q;
    if (i) { const a = rng.range(0, 6.28); for (const s of [0, 2.7]) branch(b, rng, p, [Math.cos(a + s) * 0.85, 0.5, Math.sin(a + s) * 0.85], rng.range(0.55, 0.95) * size, r * 0.6, 1, color); }
  }
  for (let i = 0; i < 3; i++) limb(b, p, [p[0] + rng.range(-0.2, 0.2), p[1] + rng.range(0.3, 0.7) * size, p[2] + rng.range(-0.2, 0.2)], r * 0.6, ASHWOOD);
  roots(b, rng, 4, 0.9 * size, color);
}

/** Gốc cháy rỗng ruột: vành gỗ nhọn, than đỏ bên trong. */
function snag(b, rng, extra) {
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785, x = Math.cos(a), z = Math.sin(a);
    limb(b, [x * 0.46, -0.05, z * 0.46], [x * 0.36, rng.range(0.55, 1.35), z * 0.36], 0.2, i % 3 ? CHAR : ASHWOOD, true);
  }
  extra.glow.add(SHAPE.stick, [0, 0.4, 0], [0.3, 0.04, 0.3], COAL, null, false);
  roots(b, rng, 5, 0.95, CHAR);
}

function burntLog(b, rng, extra) {
  const t = rng.range(-0.3, 0.3);
  limb(b, [-1.7, 0.3, t], [0.1, 0.32, 0], 0.34, CHAR, true);
  limb(b, [0.35, 0.3, 0.05], [1.7, 0.2, -t], 0.29, CHAR, true);
  extra.glow.add(SHAPE.stick, [0.13, 0.32, 0], [0.22, 0.04, 0.22], COAL, [0, 0, Math.PI / 2], false);
  for (const x of [-1.1, -0.4, 0.9]) branch(b, rng, [x, 0.4, 0], [0.3, 0.7, x > 0 ? 0.5 : -0.5], 0.45, 0.08, 1, ASHWOOD);
}

/** Cụm đá cột sáu cạnh; đỉnh thấp dần về phía camera. */
function columns(b, rng, R, high) {
  const s = 0.36, c = tone(BASALT, rng.range(0.85, 1.1));
  for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
    const x = (i + (j & 1) / 2) * s * 1.76, z = j * s * 1.53, d = Math.hypot(x, z) / R;
    if (d > 1 || rng.chance(d * 0.25)) continue;
    const h = Math.max(0.18, high * (1 - 0.62 * d * d) * rng.range(0.72, 1) - (x + z) * 0.16);
    b.add(SHAPE.stick, [x, h / 2, z], [s, h, s], tone(c, rng.range(0.8, 1.2)), [rng.range(-0.03, 0.03), 0, rng.range(-0.03, 0.03)]);
  }
}

/** Khe nứt: phiến đá vênh hai bờ, lòng khe còn than. */
function fissure(b, rng, extra) {
  seam(b, rng, extra, 1.6, 0.17);
  for (let i = 0; i < 12; i++) {
    const s = i % 2 ? 1 : -1, x = -1.45 + (i >> 1) * 0.58, k = rng.range(0.7, 1.15);
    b.add(SHAPE.box, [x, 0.12 * k, s * 0.58], [0.56, 0.24 * k, 0.42], tone(BASALT, rng.range(0.8, 1.2)), [s * rng.range(0.25, 0.6), rng.range(-0.25, 0.25), rng.range(-0.12, 0.12)]);
  }
}

function emberpit(b, rng, extra) {
  for (let i = 0; i < 9; i++) { const a = i * 0.698; b.add(SHAPE.rocks[i % 3], [Math.cos(a) * 0.7, 0.1, Math.sin(a) * 0.7], [0.22, rng.range(0.14, 0.24), 0.18], tone(BASALT, rng.range(0.5, 0.8)), [a, a * 2, 0]); }
  extra.glow.add(SHAPE.stick, [0, 0.07, 0], [0.55, 0.05, 0.55], COAL, null, false);
  for (let i = 0; i < 5; i++) { const a = i * 1.257; limb(b, [Math.cos(a) * 0.6, 0.08, Math.sin(a) * 0.6], [-Math.cos(a) * 0.1, 0.42, -Math.sin(a) * 0.1], 0.08, CHAR); }
}

/** Giàn thiêu: củi xếp chéo từng lớp quanh cột trói, lửa còn cháy trong lõi. */
function pyre(b, rng, extra) {
  for (let y = 0; y < 5; y++) {
    const half = 1.62 - y * 0.17;
    for (let i = 0; i < 4; i++) {
      const o = (i / 3 - 0.5) * half * 1.7, h = 0.16 + y * 0.25, e = rng.range(-0.1, 0.1), c = tone(rng.chance(0.25) ? ASHWOOD : CHAR, rng.range(0.8, 1.3));
      if (y % 2) limb(b, [o, h, -half + e], [o + e, h, half], 0.14, c); else limb(b, [-half + e, h, o], [half, h, o + e], 0.14, c);
    }
  }
  // Than vụn trong lõi: cục to nhỏ, sáng tối khác nhau.
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, r = 0.3 * Math.sqrt(i), k = rng.range(0.16, 0.34);
    extra.glow.add(SHAPE.rocks[i % 3], [Math.cos(a) * r, 0.14 + (1.2 - r) * 0.5, Math.sin(a) * r], [k, k * 0.6, k], tone(i % 3 ? DULL : COAL, rng.range(0.3, 1.1)), [a, i, 0], false);
  }
  limb(b, [0, 0, 0], [0.04, 2.4, 0], 0.13, CHAR);
  limb(b, [-0.55, 1.95, 0], [0.6, 2.02, 0], 0.08, CHAR);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.add(SHAPE.box, [s * 0.5, 1.85 - i * 0.13, 0], [i % 2 ? 0.03 : 0.08, 0.13, i % 2 ? 0.08 : 0.03], tone(IRON, 2), null, false);
  skullOn(b, rng, extra, 0.02, 1.7, 0.16);
}

/** Cọc trói bị cháy, hoặc giá treo lồng sắt có sọ. */
function gibbet(b, rng, extra) {
  const cage = rng.chance(0.45), iron = tone(IRON, 1.7);
  limb(b, [0, -0.1, 0], [0.06, 2.8, 0], 0.12, CHAR, true);
  if (cage) {
    limb(b, [0, 2.6, 0], [0.8, 2.7, 0], 0.07, CHAR);
    b.add(SHAPE.box, [0.68, 2.5, 0], [0.04, 0.4, 0.04], iron, null, false);
    for (const y of [1.45, 2.3]) b.add(SHAPE.stick, [0.68, y, 0], [0.26, 0.04, 0.26], iron, null, false);
    for (let i = 0; i < 6; i++) b.add(SHAPE.box, [0.68 + Math.cos(i * 1.047) * 0.25, 1.88, Math.sin(i * 1.047) * 0.25], [0.03, 0.85, 0.03], iron, null, false);
    skullOn(b, rng, extra, 0.68, 1.47, 0);
  } else {
    for (const y of [0.8, 1.5]) b.add(SHAPE.stick, [0.03, y, 0], [0.17, 0.08, 0.17], iron, [0.15, 0, 0.1], false);
    for (let i = 0; i < 6; i++) { const a = i * 1.047; limb(b, [Math.cos(a) * 0.75, 0.02, Math.sin(a) * 0.75], [Math.cos(a) * 0.12, 0.6, Math.sin(a) * 0.12], 0.07, i % 3 ? CHAR : ASHWOOD, true); }
    skull(b, rng, 0.4, 0.6);
  }
}

/** Xỉ than: mảnh vụn sẫm, dẹt để không che vùng cảnh báo vẽ sát đất. */
const cinders = (b, rng) => {
  for (let i = rng.int(8, 16); i > 0; i--) {
    const a = rng.range(0, 6.28), r = 0.9 * Math.sqrt(rng.next()), k = rng.range(0.06, 0.2);
    b.add(SHAPE.box, [Math.cos(a) * r, 0.02, Math.sin(a) * r], [k, 0.06, k * 0.7], tone(CHAR, rng.range(0.7, 2.2)), [rng.range(-0.3, 0.3), a, rng.range(-0.3, 0.3)], false);
  }
};
const sticks = (b, rng) => {
  for (let i = rng.int(4, 8); i > 0; i--) { const x = rng.range(-0.6, 0.6), z = rng.range(-0.6, 0.6), a = rng.range(0, 6.28), l = rng.range(0.2, 0.5); limb(b, [x, 0.03, z], [x + Math.cos(a) * l, rng.range(0.03, 0.16), z + Math.sin(a) * l], 0.035, rng.chance(0.3) ? ASHWOOD : CHAR); }
};
/** Vỏ đất nứt: phiến sẫm ghép sát, dẹt. */
const crust = (b, rng) => flakes(b, rng, rng.int(7, 12), 1.3, [0.22, 0.5], [BASALT, CHAR]);
/** Gợn tro: gờ thấp nhạt màu, cùng một hướng gió. */
const drift = (b, rng) => {
  const yaw = -Math.atan2(b.frame.elements[8], b.frame.elements[0]) + 0.6;
  for (let i = rng.int(2, 5); i > 0; i--) b.add(SHAPE.rocks[i % 3], [rng.range(-0.9, 0.9), 0, rng.range(-0.9, 0.9)], [rng.range(0.7, 1.3), 0.1, 0.2], tone(ASHWOOD, rng.range(0.75, 1.1)), [0, yaw, 0], false);
};

/** Cột bazan sáu cạnh, nghiêng được, có khe than chạy dọc mặt trước. */
function prism(b, rng, extra, x, z, h, r, [lx, lz] = [0, 0], hot = 0) {
  const c = tone(BASALT, rng.range(0.8, 1.15));
  b.add(SHAPE.stick, [x + lx * h / 2, h / 2 - 0.1, z + lz * h / 2], [r, h, r], c, [lz, 0, -lx]);
  b.add(SHAPE.stick, [x + lx * h, h - 0.08, z + lz * h], [r * 0.86, 0.08, r * 0.86], tone(c, 1.5), [lz, 0, -lx], false);
  for (let i = 0, y = h * 0.12; i < hot; i++) { // khe gãy khúc
    const len = h * rng.range(0.1, 0.17), a = rng.range(-0.35, 0.35);
    extra.glow.add(SHAPE.box, [x + lx * (y + len / 2) + a * 0.16, y + len / 2, z + lz * (y + len / 2) + r * 0.88], [rng.range(0.025, 0.06), len * 1.06, 0.03], tone(COAL, rng.range(1.0, 2.6)), [lz, 0, a - lx], false);
    y += len * 1.02;
  }
}

/** Một bên cổng: cụm cột bazan chụm lại như nanh, nứt lộ lửa, xiềng vắt ngang. */
function basaltGate(b, rng, extra, { side: s }) {
  const k = s < 0 ? 1 : 0.5; // cụm bên phải đứng trước miệng cổng khi nhìn từ camera nên phải lùn
  for (const [x, z, h, r, lx, lz, hot] of [[-0.85, 0.15, 5.6, 0.5, -0.2, 0, 6], [-0.05, -0.45, 6.2, 0.55, -0.1, 0, 0], [0.2, 0.6, 4.3, 0.48, -0.06, 0.02, 5], [0.95, -0.1, 4.9, 0.52, 0.02, 0, 4], [1.2, 0.85, 2.6, 0.42, 0.06, 0.04, 3], [1.65, 0.1, 3.3, 0.38, 0.1, 0, 0], [-0.6, 0.95, 1.6, 0.36, -0.06, 0.08, 2], [-1.25, -0.6, 3.6, 0.36, -0.16, 0, 0], [0.55, 1.15, 0.9, 0.3, 0, 0.1, 0]]) prism(b, rng, extra, s * x, z, h * k, r, [s * lx, lz], hot);
  // Nanh đá vươn qua miệng cổng.
  if (s < 0) for (const [p, q, r] of [[[-1.6, 4.5, 0], [-2.55, 5.4, 0], 0.4], [[-2.45, 5.3, 0], [-3.05, 5.5, 0], 0.22]]) limb(b, [s * p[0], p[1] * k, p[2]], [s * q[0], q[1] * k, q[2]], r, tone(BASALT, 1.05));
  // Chậu lửa khớp với đuốc cổng khai trong wild.js: (-s·0,35; 2,5; 1,35).
  limb(b, [-s * 0.35, 1.7, 0.5], [-s * 0.35, 2.25, 1.35], 0.09, IRON);
  b.add(SHAPE.bowl, [-s * 0.35, 2.36, 1.35], [0.27, 0.22, 0.27], tone(IRON, 1.4), null, false);
  extra.glow.add(SHAPE.stick, [-s * 0.35, 2.47, 1.35], [0.2, 0.03, 0.2], COAL, null, false);
  for (let i = 0; i < 9; i++) { const t = i / 8; b.add(SHAPE.box, [s * (-0.9 + t * 1.9), (s < 0 ? 3.1 : 1.9) - Math.sin(t * Math.PI) * 0.75, 1.02 - t * 0.1], [i % 2 ? 0.06 : 0.2, 0.17, i % 2 ? 0.2 : 0.06], tone(IRON, 1.9), [0, 0, (0.5 - t) * 1.6 * s], false); }
  for (let i = 0; i < 6; i++) b.add(rng.pick(SHAPE.rocks), [s * rng.range(-1.2, 1.8), 0.1, rng.range(0.9, 1.5)], [0.26, 0.2, 0.22], tone(BASALT, rng.range(0.7, 1.1)), [i, i * 2, 0]);
}

/** Lối đi phụ: hai hàng nanh bazan uốn quanh miệng cổng. */
function basaltRing(b, rng, extra) {
  for (const s of [-1, 1]) {
    prism(b, rng, extra, s * 2.0, 0, 2.7, 0.32, [s * 0.04, 0], 5);
    prism(b, rng, extra, s * 2.45, 0.2, 1.4, 0.26, [s * 0.1, 0]);
    prism(b, rng, extra, s * 2.0, -0.35, 1.9, 0.24, [s * 0.05, -0.06]);
    for (let i = 0; i < 4; i++) { const a = 0.35 + i * 0.32, r = 2.12, c = Math.cos(a) * s, y = Math.sin(a); limb(b, [c * r, 2.35 + y * r, 0], [c * (r + 0.75 - i * 0.05), 2.35 + y * (r + 0.75), 0], 0.23, tone(BASALT, rng.range(0.85, 1.2))); limb(b, [c * r + s * 0.05, 2.25 + y * r, 0], [Math.cos(a + 0.36) * s * r, 2.3 + Math.sin(a + 0.36) * r, 0], 0.2, tone(BASALT, 0.8)); }
  }
}

/** Tượng khổng lồ đổ sấp trong dòng dung nham đã đóng vỏ: đầu đội mũ gai, bàn tay còn với lên. */
function fallenGiant(b, rng, extra) {
  const HUSK = [0.72, 0.7, 0.74];
  const ROCK = tone(BASALT, 1.7), shade = (k = 1) => tone(ROCK, k * rng.range(0.85, 1.12));
  // Vỏ dung nham: phiến sẫm ghép khít trên nền than âm ỉ.
  extra.glow.add(SHAPE.stick, [0, -0.09, 0], [5.4, 0.04, 4.6], tone(COAL, 0.55), null, false);
  for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
    const x = (i + (j & 1) / 2) * 1.02 + rng.range(-0.12, 0.12), z = j * 0.88 + rng.range(-0.1, 0.1), e = Math.hypot(x / 5.4, z / 4.6);
    if (e > 1.02) continue;
    b.add(SHAPE.stick, [x, -0.04 + rng.range(0, 0.06), z], [rng.range(0.5, 0.57), 0.14, rng.range(0.5, 0.57)], tone(CHAR, rng.range(0.8, 1.5)), [rng.range(-0.05, 0.05), rng.range(0, 1), rng.range(-0.05, 0.05)], false);
  }
  const crack = (x, y, z, len, a, k = 1.6) => { for (let i = 0; i < 4; i++) extra.glow.add(SHAPE.box, [x + Math.cos(a) * len * (i - 1.5) / 4, y + Math.sin(a) * len * (i - 1.5) / 4, z], [len / 3.6, rng.range(0.025, 0.055), 0.03], tone(COAL, k * rng.range(0.6, 1.2)), [0, 0, a + (i % 2 ? 0.45 : -0.45)], false); };
  // Đầu: nằm nghiêng, mặt quay về người xem.
  pose(b, extra, [-1.75, 0.95, 2.0], [-0.55, 0.35, 0.62], 1.18, () => {
    if (b.prop('da_dau', undefined, 0, 1, HUSK)) {
      for (const s of [-1, 1]) extra.glow.add(SHAPE.ball, [s * 0.36, 0.19, 0.76], [0.13, 0.05, 0.07], tone(COAL, 2.6), null, false);
      return;
    }
    b.add(SHAPE.ball, [0, 0.25, -0.15], [0.95, 1.05, 0.95], shade(), null, false).add(SHAPE.taper, [0, -0.3, 0.32], [1.25, 1.25, 0.95], shade(1.05), [Math.PI, 0, 0], false)
      .add(SHAPE.box, [0, 0.33, 0.72], [1.5, 0.26, 0.4], shade(1.15), [0.15, 0, 0], false).add(SHAPE.taper, [0, -0.08, 0.95], [0.3, 0.72, 0.36], shade(1.2), [-0.12, 0, 0], false)
      .add(SHAPE.box, [0, -0.56, 0.82], [0.62, 0.09, 0.2], [0.05, 0.045, 0.05], null, false).add(SHAPE.box, [0, -0.45, 0.84], [0.7, 0.12, 0.2], shade(1.1), null, false).add(SHAPE.box, [0, -0.7, 0.8], [0.6, 0.15, 0.22], shade(1.1), null, false);
    for (const s of [-1, 1]) {
      b.add(SHAPE.box, [s * 0.4, 0.08, 0.78], [0.42, 0.2, 0.16], [0.04, 0.035, 0.04], null, false).add(SHAPE.ball, [s * 0.62, -0.2, 0.55], [0.3, 0.42, 0.32], shade(), null, false);
      extra.glow.add(SHAPE.box, [s * 0.4, 0.06, 0.85], [0.26, 0.06, 0.05], tone(COAL, 3), null, false);
    }
    // Mũ miện gai, gãy mất vài chiếc.
    b.add(SHAPE.cyl, [0, 0.72, -0.12], [1.02, 0.26, 1.02], shade(0.8), null, false);
    for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.35, h = i % 4 === 2 ? 0.25 : rng.range(0.7, 1.05); b.add(SHAPE.taper, [Math.cos(a) * 0.95, 0.85 + h / 2, -0.12 + Math.sin(a) * 0.95], [0.26, h, 0.26], shade(0.9), [Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18], false); }
    crack(0.5, 0.45, 0.93, 1.0, 1.1); crack(-0.3, -0.35, 0.92, 0.7, -0.7);
  });
  // Vai và ngực chìm nửa người.
  pose(b, extra, [0.5, 0.35, -0.9], [-1.05, 0.25, 0.3], 1.25, () => {
    if (b.prop('da_nguc', undefined, 0, 1, HUSK)) return;
    b.add(SHAPE.taper, [0, 0.2, 0], [2.5, 2.2, 1.5], shade(0.95), [Math.PI, 0, 0], false).add(SHAPE.box, [0, 0.55, 0.62], [1.7, 0.16, 0.3], shade(1.1), null, false).add(SHAPE.box, [0, 0.1, 0.68], [0.2, 1.4, 0.24], shade(1.1), null, false);
    for (const s of [-1, 1]) { b.add(SHAPE.ball, [s * 1.45, 1.05, 0], [0.72, 0.62, 0.72], shade(), null, false).add(SHAPE.cyl, [s * 1.45, 0.9, 0], [0.76, 0.16, 0.76], shade(0.75), [0, 0, s * 0.4], false); for (const i of [-1, 0, 1]) b.add(SHAPE.taper, [s * (1.5 + i * 0.3), 1.72 - Math.abs(i) * 0.15, 0], [0.2, 0.6, 0.2], shade(0.85), [0, 0, -s * i * 0.4], false); }
    crack(0.3, 0.2, 0.8, 1.5, 0.9); crack(-0.6, -0.1, 0.8, 1.0, -0.5);
  });
  // Cánh tay chống từ dưới vỏ nham, năm ngón xòe.
  pose(b, extra, [2.75, -0.2, 1.5], [0.22, -0.35, -0.2], 1.12, () => {
    if (b.prop('da_tay', undefined, 0, 1, HUSK)) return;
    b.add(SHAPE.cone, [0, 0.9, 0], [0.52, 1.9, 0.5], shade(), null, false).add(SHAPE.cyl, [0, 1.75, 0], [0.5, 0.26, 0.5], shade(0.75), null, false).add(SHAPE.cyl, [0, 0.55, 0], [0.62, 0.16, 0.6], shade(0.75), null, false)
      .add(SHAPE.box, [0, 2.25, 0], [0.92, 0.85, 0.4], shade(1.05), null, false);
    for (let i = 0; i < 4; i++) { const x = -0.35 + i * 0.235, h = [0.5, 0.62, 0.6, 0.45][i]; limb(b, [x, 2.6, 0], [x * 1.2, 2.65 + h, 0.12], 0.13, shade()); if (i !== 2) limb(b, [x * 1.2, 2.62 + h, 0.12], [x * 1.25, 2.72 + h * 1.5, 0.45], 0.11, shade()); }
    limb(b, [-0.42, 2.0, 0.05], [-0.8, 2.4, 0.2], 0.15, shade()); limb(b, [-0.8, 2.38, 0.2], [-0.82, 2.75, 0.42], 0.12, shade());
    crack(0.1, 1.2, 0.47, 1.1, 1.4); crack(-0.1, 2.25, 0.22, 0.6, 0.4);
  });
  for (let i = 0; i < 12; i++) { const a = i * 0.524 + 0.2, k = rng.range(0.3, 0.65); b.add(rng.pick(SHAPE.rocks), [Math.cos(a) * 4.6, k * 0.35, Math.sin(a) * 3.9], [k, k * 0.8, k], tone(BASALT, rng.range(0.7, 1.1)), [a, a * 2, 0]); }
}

const charred = baked(burntTree, ['ash_tree0', 'ash_tree1', 'ash_tree2'], { spin: 3.14, k: [0.92, 1.08] });
const STUBBLE = [0.3, 0.27, 0.25], PALE = [0.5, 0.46, 0.42], BURNT = [0.12, 0.105, 0.105];

export default {
  ground: 'soil',
  path: [1.08, 1.1, 1.16], // tro bị giẫm nhạt, không gần trắng kẻo nuốt vùng cảnh báo
  mist: [0.12, 0.112, 0.112, 0.55],
  sea: [[0.026, 0.012, 0.009], [0.15, 0.062, 0.03]], // vực còn hắt ánh than; ngoài chỗ đứng nên không lẫn với cảnh báo
  shaft: [0.8, 0.7, 0.62],
  // Khổng Lồ Tro ngã: khói tan bớt, trời hé (đổi lúc nào xem omens.js).
  after: { fog: 0x3a3c46, density: 0.007, sky: 0xa8bcdc, ground: 0x565048, ambient: 1.25, moon: 0xffcf8c, moonPower: 2.8, lamp: 120 },
  mood: { fog: 0x1b1614, density: 0.0115, sky: 0xb0b0b8, ground: 0x4a4442, ambient: 1.1, moon: 0xf4e2d4, moonPower: 2.3, lamp: 200 },
  props: {
    burntTree: { top: 5.5, slim: true }, snag: { top: 1.4 }, burntLog: { w: 2, top: 1.3 }, boulder: { top: 1.5 },
    basalt: { top: 1.5 }, colonnade: { w: 2, h: 2, top: 2.4 }, fissure: { w: 2, top: 0.5 },
    emberpit: { top: 0.5, lights: [[0, 0.2, 0, 1.3]] },
    pyre: { w: 2, h: 2, top: 2.4, lights: [[0, 1.2, 0, 1.7]] }, gibbet: { top: 2.8, slim: true },
  },
  gate: { post: basaltGate, ring: basaltRing, light: { color: 0xff6a22 } },
  landmark: { r: 4.6, high: 5, draw: fallenGiant, lights: [[-0.6, 0.2, 3.4, 1.0, { color: 0xff5a18, flame: false }], [2.4, 0.2, -0.2, 0.8, { color: 0xff5a18, flame: false }]] },
  make: {
    burntTree: charred, emberpit,
    snag: baked(snag, ['ash_snag0', 'ash_snag1'], { spin: 3.14 }), burntLog: baked(burntLog, ['ash_log0', 'ash_wagon0', 'ash_wagon0'], { spin: 0.08 }),
    boulder: baked(boulder, ['ash_rock0', 'ash_rock1', 'ash_skull0'], { spin: 0.5 }), fissure: baked(fissure, ['ash_fissure0'], { spin: 0.08 }),
    pyre: baked(pyre, ['ash_pyre0'], { spin: 0.1, k: [1, 1] }), gibbet: baked(gibbet, ['ash_gibbet0', 'ash_gibbet1'], { spin: 0.5 }),
    basalt: baked((b, rng) => columns(b, rng, 0.85, 1.4), ['ash_basalt0', 'ash_basalt1']),
    colonnade: baked((b, rng) => columns(b, rng, 1.65, 2.2), ['ash_colon0', 'ash_ribs0', 'ash_colon1', 'ash_ribs0'], { k: [0.95, 1] }),
  },
  pebble: 'ash_pebble',
  dress: meadow,
  // Vật rải nằm cả trong lòng bãi nên không được phát sáng: vệt sáng trên đất ở đây luôn là đòn của quái.
  scatter: { cinders, sticks, crust, drift, plume: (b, rng) => plume(b, rng, [0.3, 0.27, 0.25], [0.62, 0.55, 0.5]) },
  biomes: {
    scorch: {
      names: ['Hố Thân Rỗng', 'Rừng Than Đứng', 'Dốc Bụi Xám', 'Trảng Cành Cháy'], label: '#cfc6bd',
      big: ['colonnade'], fire: 'emberpit', edge: ['burntTree', 'snag', 'burntTree', 'burntLog', 'burntTree'], stray: ['burntTree', 'burntTree', 'burntTree', 'burntTree', 'burntTree', 'snag', 'burntLog', 'boulder'], density: 0.26,
      soil: [0.52, 0.56, 0.64], cliff: [0.52, 0.54, 0.6], straw: [0.3, 0.27, 0.25],
      lush: 0.42, plants: [['tall', PALE], ['thorn', BURNT], ['tuft', STUBBLE]],
      litter: 0.5, small: ['cinders', 'cinders', 'sticks', 'sticks', 'drift', 'drift', 'crust', 'rubble'],
      rimChance: 0.5, rim: (b, rng) => charred(b, rng, null, { size: rng.range(0.8, 1.35) }),
    },
    rift: {
      names: ['Khe Than Thở', 'Bậc Đá Cột', 'Miệng Lò Câm', 'Sống Lưng Đất Nứt'], label: '#e0a56c',
      big: ['colonnade'], fire: 'emberpit', edge: ['basalt', 'basalt', 'fissure', 'boulder'], stray: ['fissure', 'fissure', 'basalt', 'basalt', 'colonnade', 'burntTree'], density: 0.13,
      soil: [0.3, 0.33, 0.4], cliff: [0.36, 0.38, 0.45], straw: [0.2, 0.19, 0.19],
      lush: 0.24, plants: [['thorn', BURNT], ['tuft', BURNT]],
      litter: 0.55, small: ['crust', 'crust', 'crust', 'rubble', 'cinders', 'sticks', 'bones'],
      rimChance: 0.35, rim: (b, rng) => baked(() => columns(b, rng, 1.1, rng.range(1.8, 3.4)), ['ash_basalt0', 'ash_basalt1'], { spin: 0.4, k: [1.3, 2.1] })(b, rng),
    },
    pyres: {
      names: ['Giàn Thiêu Mười Hai', 'Bãi Xiềng Nóng', 'Cọc Lời Thề', 'Đồi Không Mộ'], label: '#e58f6a',
      big: ['pyre'], fire: 'emberpit', edge: ['gibbet', 'gibbet', 'snag', 'boulder'], stray: ['gibbet', 'gibbet', 'gibbet', 'burntTree', 'burntLog', 'boulder', 'fissure'], density: 0.09,
      soil: [0.72, 0.75, 0.82], cliff: [0.6, 0.6, 0.65], straw: [0.3, 0.26, 0.23],
      lush: 0.3, plants: [['tuft', STUBBLE], ['tall', PALE], ['thorn', BURNT]],
      litter: 0.5, small: ['cinders', 'cinders', 'sticks', 'sticks', 'drift', 'drift', 'rubble', 'bones', 'skeleton'],
      rimChance: 0.3, rim: (b, rng) => charred(b, rng, null, { size: rng.range(0.8, 1.2) }),
    },
  },
};
