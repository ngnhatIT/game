import { IRON, SHAPE, skull } from '../props.js';
import { sub, tone } from '../townProps.js';
import { boulder, branch, flakes, limb, plume, roots, skullOn } from '../wildProps.js';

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

export default {
  ground: 'soil',
  path: [1.08, 1.1, 1.16], // tro bị giẫm nhạt, không gần trắng kẻo nuốt vùng cảnh báo
  mist: [0.12, 0.112, 0.112, 0.55],
  sea: [[0.026, 0.012, 0.009], [0.15, 0.062, 0.03]], // vực còn hắt ánh than; ngoài chỗ đứng nên không lẫn với cảnh báo
  shaft: [0.8, 0.7, 0.62],
  mood: { fog: 0x1b1614, density: 0.0115, sky: 0xb0b0b8, ground: 0x4a4442, ambient: 1.1, moon: 0xf4e2d4, moonPower: 2.3, lamp: 200 },
  props: {
    burntTree: { top: 5.5, slim: true }, snag: { top: 1.4 }, burntLog: { w: 2, top: 1.3 }, boulder: { top: 1.5 },
    basalt: { top: 1.5 }, colonnade: { w: 2, h: 2, top: 2.4 }, fissure: { w: 2, top: 0.5 },
    emberpit: { top: 0.5, lights: [[0, 0.2, 0, 1.3]] },
    pyre: { w: 2, h: 2, top: 2.4, lights: [[0, 1.2, 0, 1.7]] }, gibbet: { top: 2.8, slim: true },
  },
  make: {
    burntTree, snag, burntLog, boulder, fissure, emberpit, pyre, gibbet,
    basalt: (b, rng) => columns(b, rng, 0.85, 1.4),
    colonnade: (b, rng) => columns(b, rng, 1.65, 2.2),
  },
  // Vật rải nằm cả trong lòng bãi nên không được phát sáng: vệt sáng trên đất ở đây luôn là đòn của quái.
  scatter: { cinders, sticks, crust, drift, plume: (b, rng) => plume(b, rng, [0.3, 0.27, 0.25], [0.62, 0.55, 0.5]) },
  biomes: {
    scorch: {
      names: ['Hố Thân Rỗng', 'Rừng Than Đứng', 'Dốc Bụi Xám', 'Trảng Cành Cháy'], label: '#cfc6bd',
      big: ['colonnade'], fire: 'emberpit', edge: ['burntTree', 'snag', 'burntTree', 'burntLog', 'burntTree'], stray: ['burntTree', 'burntTree', 'burntTree', 'burntTree', 'burntTree', 'snag', 'burntLog', 'boulder'], density: 0.26,
      soil: [0.52, 0.56, 0.64], cliff: [0.52, 0.54, 0.6], straw: [0.3, 0.27, 0.25],
      litter: 0.62, small: ['cinders', 'cinders', 'sticks', 'sticks', 'drift', 'drift', 'plume', 'plume', 'crust', 'rubble'],
      rimChance: 0.5, rim: (b, rng) => burntTree(b, rng, null, { size: rng.range(0.8, 1.35) }),
    },
    rift: {
      names: ['Khe Than Thở', 'Bậc Đá Cột', 'Miệng Lò Câm', 'Sống Lưng Đất Nứt'], label: '#e0a56c',
      big: ['colonnade'], fire: 'emberpit', edge: ['basalt', 'basalt', 'fissure', 'boulder'], stray: ['fissure', 'fissure', 'basalt', 'basalt', 'colonnade', 'burntTree'], density: 0.13,
      soil: [0.3, 0.33, 0.4], cliff: [0.36, 0.38, 0.45], straw: [0.2, 0.19, 0.19],
      litter: 0.55, small: ['crust', 'crust', 'crust', 'rubble', 'cinders', 'sticks', 'bones'],
      rimChance: 0.35, rim: (b, rng) => columns(b, rng, 1.1, rng.range(1.8, 3.4)),
    },
    pyres: {
      names: ['Giàn Thiêu Mười Hai', 'Bãi Xiềng Nóng', 'Cọc Lời Thề', 'Đồi Không Mộ'], label: '#e58f6a',
      big: ['pyre'], fire: 'emberpit', edge: ['gibbet', 'gibbet', 'snag', 'boulder'], stray: ['gibbet', 'gibbet', 'gibbet', 'burntTree', 'burntLog', 'boulder', 'fissure'], density: 0.09,
      soil: [0.72, 0.75, 0.82], cliff: [0.6, 0.6, 0.65], straw: [0.3, 0.26, 0.23],
      litter: 0.55, small: ['cinders', 'cinders', 'sticks', 'sticks', 'drift', 'drift', 'plume', 'rubble', 'bones', 'skeleton'],
      rimChance: 0.3, rim: (b, rng) => burntTree(b, rng, null, { size: rng.range(0.8, 1.2) }),
    },
  },
};
