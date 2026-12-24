import * as THREE from 'three';
import { BONE, DECOR, EMBER, IRON, SHAPE, flat } from '../props.js';
import { OAK, PLANK, PRISM, ROPE, SPIRE, sheet, sub, tone } from '../townProps.js';
import { branch, grass, limb, roots, skullOn } from '../wildProps.js';

const REED = flat(new THREE.ConeGeometry(1, 1, 3, 1, true)), PAD = flat(new THREE.CircleGeometry(1, 7, 0, 5.7).rotateX(-Math.PI / 2));
const BARK = [0.5, 0.52, 0.42], ROT = [0.34, 0.33, 0.27], MOSS = [0.38, 0.46, 0.2], HANG = [0.17, 0.21, 0.11], THATCH = [0.72, 0.62, 0.36], CAP = [0.62, 0.36, 0.42];
const LIME = [0.5, 1.5, 0.35], TEAL = [0.12, 1.35, 1.05];
const P = new THREE.Vector3();

/** Mặt nước đen nằm sát đất, dưới vùng cảnh báo (0,05); mép xa camera hắt trời nên trông ướt. */
function water(b, rng, extra, rx, rz = rx) {
  const g = extra.glow, n = 18, y = rng.range(0.012, 0.022), wob = rng.range(0, 6.28), rings = [];
  for (const k of [0, 0.55, 0.9, 1]) {
    const ring = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832, r = k * (0.83 + 0.1 * Math.sin(a * 2 + wob) + 0.05 * Math.sin(a * 5 - wob * 2) + 0.02 * Math.sin(a * 9));
      const x = Math.cos(a) * r * rx, z = Math.sin(a) * r * rz;
      P.set(x, y, z).applyMatrix4(g.frame);
      const sky = Math.max(0, -(P.x - g.frame.elements[12] + P.z - g.frame.elements[14]) / (rx + rz)) ** 1.5, edge = k === 1 ? 1 : 0;
      ring.push(g.vertex(P.x, P.y, P.z, 0, 1, 0, 0, 0, 0.006 + sky * 0.045 + edge * 0.022, 0.011 + sky * 0.068 + edge * 0.024, 0.008 + sky * 0.056 + edge * 0.004));
    }
    rings.push(ring);
  }
  for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, [p, q] = [rings[k], rings[k + 1]];
    if (k) g.i.push(p[i], p[j], q[i]);
    g.i.push(p[j], q[j], q[i]);
  }
  for (let i = rng.int(0, 2 + Math.round(rx * 3)); i > 0; i--) {
    const a = rng.range(0, 6.28), r = rng.range(0.3, 0.8), s = rng.range(0.05, 0.14);
    b.add(PAD, [Math.cos(a) * r * rx, 0.03, Math.sin(a) * r * rz], [s, 1, s], tone(MOSS, rng.range(0.6, 1.15)), [0, a * 3, 0], false);
  }
}

/** Lau và cỏ nến. */
function reeds(b, rng, n, spread, inner = 0) {
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, 6.28), r = inner + (spread - inner) * Math.sqrt(rng.next()), x = Math.cos(a) * r, z = Math.sin(a) * r, h = rng.range(0.5, 1.15), lean = rng.range(-0.18, 0.18);
    b.add(REED, [x, h / 2, z], [0.035, h, 0.035], tone([0.5, 0.62, 0.27], rng.range(0.7, 1.3)), [lean, 0, lean], false);
    if (i % 4 === 0) b.add(SHAPE.stick, [x - lean * h * 0.4, h * 0.95, z + lean * h * 0.4], [0.035, 0.2, 0.035], [0.5, 0.28, 0.14], [lean, 0, lean], false);
  }
}

/** Rêu rủ: có gió khi gắn vào lưới vải, cây trên vách không có lưới vải thì dùng sợi cứng. */
function moss(b, rng, extra, [x, y, z], len) {
  if (!extra) return limb(b, [x, y - len, z], [x, y, z], 0.05, HANG);
  for (let i = 0; i < 3; i++) {
    const c = tone(HANG, rng.range(0.6, 1.2)), a = rng.range(0, 3.14), dx = Math.cos(a) * 0.14, dz = Math.sin(a) * 0.14, l = len * rng.range(0.6, 1), ox = rng.range(-0.16, 0.16), oz = rng.range(-0.16, 0.16);
    sheet(extra.cloth, 1, 3, (u, v) => { const w = (u - 0.5) * (1.1 - v); return [x + ox + dx * w, y - v * l, z + oz + dz * w, v * 0.9, tone(c, 1.15 - v * 0.4)]; });
  }
}

/** Cây rễ cà kheo, cành oằn xuống nước. */
function willow(b, rng, extra, o = {}) {
  const k = o.size ?? rng.range(0.85, 1.1), color = tone(BARK, rng.range(0.75, 1.1)), turn = rng.range(0, 6.28);
  if (extra) water(b, rng, extra, 0.95);
  for (let i = 0; i < 6; i++) {
    const a = turn + i * 1.047 + rng.range(-0.25, 0.25), x = Math.cos(a), z = Math.sin(a), r = rng.range(0.7, 0.92) * k;
    limb(b, [x * r * 0.75, 0.6 * k, z * r * 0.75], [x * 0.08, 1.35 * k, z * 0.08], 0.085 * k, color);
    limb(b, [x * r, -0.05, z * r], [x * r * 0.72, 0.64 * k, z * r * 0.72], 0.075 * k, color, true);
  }
  let p = [0, 1.15 * k, 0], r = 0.24 * k;
  for (let i = 0; i < 3; i++) {
    const q = [p[0] + rng.range(-0.3, 0.3) * k, p[1] + 1.1 * k, p[2] + rng.range(-0.3, 0.3) * k];
    limb(b, p, q, r, color);
    p = q;
    r *= 0.75;
    for (let j = 0; j < 2; j++) {
      const a = turn + i * 2 + j * 3.14 + rng.range(-0.4, 0.4), x = Math.cos(a), z = Math.sin(a), out = rng.range(0.7, 1.05) * k;
      const m = [p[0] + x * out, p[1] + 0.5 * k, p[2] + z * out], e = [p[0] + x * out * 1.9, p[1] - rng.range(0, 0.35) * k, p[2] + z * out * 1.9];
      limb(b, p, m, r * 0.6, color);
      limb(b, m, e, r * 0.36, color);
      moss(b, rng, extra, m, rng.range(0.6, 1.1));
      moss(b, rng, extra, [(m[0] + e[0]) / 2, (m[1] + e[1]) / 2, (m[2] + e[2]) / 2], rng.range(0.7, 1.3));
      moss(b, rng, extra, e, rng.range(0.5, 1));
    }
  }
}

/** Cây chết đuối: thân trụi thẳng đứng, gốc phình, đứng giữa vũng nước. */
function drowned(b, rng, extra, o = {}) {
  const k = o.size ?? rng.range(0.85, 1.15), color = tone(ROT, rng.range(0.9, 1.5)), lean = rng.range(-0.35, 0.35), top = [lean, 4.6 * k, -lean];
  if (extra) water(b, rng, extra, 0.95);
  limb(b, [0, 0.9 * k, 0], top, 0.2 * k, color);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + rng.range(-0.2, 0.2), x = Math.cos(a) * 0.52 * k, z = Math.sin(a) * 0.52 * k;
    limb(b, [x, -0.1, z], [x * 0.18, rng.range(1.1, 1.7) * k, z * 0.18], 0.17 * k, color, true);
  }
  for (let i = 0; i < 6; i++) {
    const t = 0.38 + i * 0.1, a = i * 2.4 + lean * 9;
    branch(b, rng, [top[0] * t, 0.9 + top[1] * t * 0.95, top[2] * t], [Math.cos(a) * 0.95, 0.2, Math.sin(a) * 0.95], rng.range(0.35, 0.8) * k, 0.055 * k, 1, color);
  }
}

/** Gốc rễ thở nhô khỏi bùn. */
function knees(b, rng, extra) {
  water(b, rng, extra, 0.9);
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4, r = 0.24 * Math.sqrt(i), h = rng.range(0.35, 1);
    b.add(SPIRE, [Math.cos(a) * r, h * 0.45, Math.sin(a) * r], [0.16, h, 0.16], tone(BARK, rng.range(0.9, 1.4)), [rng.range(-0.12, 0.12), 0, rng.range(-0.12, 0.12)]);
  }
}

function pool(b, rng, extra) {
  water(b, rng, extra, 1.9);
  for (let i = 0; i < 3; i++) sub(b, extra, Math.cos(i * 2.2 + 2) * 1.35, Math.sin(i * 2.2 + 2) * 1.35, 0, () => reeds(b, rng, 9, 0.4));
  limb(b, [-0.9, -0.1, 0.3], [0.7, 0.45, -0.4], 0.13, tone(ROT, 1.3), true);
  branch(b, rng, [0.4, 0.35, -0.28], [0.3, 0.8, 0.4], 0.4, 0.06, 1, tone(ROT, 1.3));
}

const plank = (b, rng, x, y, z, len) => b.add(SHAPE.box, [x, y, z], [0.3, 0.06, len], tone(PLANK, rng.range(0.42, 0.75)), [rng.range(-0.03, 0.03), rng.range(-0.08, 0.08), rng.range(-0.05, 0.05)], false);

/** Cầu ván gãy, dài hai ô. */
function pier(b, rng, extra) {
  water(b, rng, extra, 1.9, 0.95);
  const gap = rng.int(4, 7);
  for (const s of [-1, 1]) {
    for (const x of [-1.6, -0.2, 1.5]) limb(b, [x, -0.1, s * 0.62], [x + rng.range(-0.08, 0.08), rng.range(0.6, 0.95), s * 0.64], 0.085, OAK, true);
    b.add(SHAPE.box, [-0.05, 0.3, s * 0.48], [3.3, 0.09, 0.1], tone(OAK, 0.8), null, false);
  }
  for (let i = 0; i < 10; i++) if (i !== gap && i !== gap + 1) plank(b, rng, -1.58 + i * 0.35, 0.38, 0, rng.range(1.15, 1.4));
  b.add(SHAPE.box, [-1.58 + gap * 0.35, 0.16, 0.2], [0.28, 0.06, 1.2], tone(PLANK, 0.6), [0.5, 0.4, 0.2], false);
  limb(b, [-1.6, 0.66, 0.64], [-0.2, 0.62, 0.64], 0.025, ROPE);
}

/** Xuồng chìm mũi. */
function boat(b, rng, extra) {
  water(b, rng, extra, 1.9, 0.95);
  const wide = (t) => 0.62 * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.6)), lift = (t) => 0.42 + t * 0.2 + t * t * 0.12;
  sheet(extra.cloth, 12, 6, (u, v) => {
    const t = u * 2 - 1, a = v * Math.PI, w = wide(t);
    return [t * 1.55, lift(t) - Math.sin(a) * 0.42, Math.cos(a) * w, 0, tone([0.2, 0.13, 0.075], Math.floor(v * 6) % 2 ? 0.75 : 1.1)];
  });
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const p = -1 + i / 3, q = p + 1 / 3;
    limb(b, [p * 1.55, lift(p), s * wide(p)], [q * 1.55, lift(q), s * wide(q)], 0.05, tone(PLANK, 0.8));
  }
  for (const t of [-0.35, 0.4]) b.add(SHAPE.box, [t * 1.55, lift(t) - 0.06, 0], [0.26, 0.05, wide(t) * 1.9], tone(PLANK, 0.7), null, false);
  limb(b, [-0.5, 0.35, 0.1], [0.9, 0.85, 0.75], 0.035, PLANK);
}

/** Chòi trên cọc, mái thấp để không che người đứng sau. */
function hut(b, rng, extra) {
  water(b, rng, extra, 1.85);
  for (const x of [-1.3, 1.3]) for (const z of [-1.3, 0, 1.3]) limb(b, [x * 1.05, -0.1, z], [x, 0.75, z], 0.1, OAK, true);
  for (let i = 0; i < 9; i++) plank(b, rng, -1.4 + i * 0.35, 0.66, 0, 3.3);
  b.add(SHAPE.box, [0, 1.12, -0.35], [2.3, 0.9, 2], tone(OAK, 0.62));
  for (let i = 0; i < 8; i++) if (i < 3 || i > 4) b.add(SHAPE.box, [-1.08 + i * 0.31, 1.12, 0.67], [0.27, rng.range(0.82, 0.95), 0.05], tone(PLANK, rng.range(0.5, 0.8)), null, false);
  b.add(SHAPE.box, [0.02, 1.06, 0.66], [0.56, 0.78, 0.02], [0.02, 0.02, 0.02], null, false);
  extra.glow.add(SHAPE.box, [0.02, 1.2, 0.675], [0.1, 0.36, 0.01], [1.5, 0.55, 0.12], null, false);
  b.add(PRISM, [0, 1.52, -0.25], [3.1, 0.88, 2.7], tone(THATCH, 0.6), null, false);
  // Rơm lợp thành từng lớp lệch nhau, thủng vài chỗ.
  for (const s of [-1, 1]) for (let row = 0; row < 3; row++) for (let i = 0; i < 8; i++) if (!rng.chance(0.14)) {
    b.add(SHAPE.box, [s * (1.4 - row * 0.5), 1.66 + row * 0.28, -1.5 + i * 0.36], [0.68, 0.07, 0.4], tone(THATCH, rng.range(0.55, 1.1)), [0, rng.range(-0.1, 0.1), -s * 0.52], false);
  }
  for (const x of [-0.24, 0.24]) limb(b, [x, 0, 1.85], [x, 0.7, 1.6], 0.045, OAK);
  for (const y of [0.22, 0.46]) b.add(SHAPE.box, [0, y, 1.77 - y * 0.2], [0.56, 0.05, 0.1], PLANK, null, false);
  sub(b, extra, -1.35, 1.35, 0, () => skullOn(b, rng, extra, 0, 0.7, 0));
}

/** Đèn bến: cọc nghiêng treo lồng đèn, ngọn lửa ấm duy nhất của đầm. */
function lantern(b, rng, extra) {
  limb(b, [-0.35, -0.1, 0], [-0.2, 2.3, 0], 0.09, OAK, true);
  limb(b, [-0.24, 2.05, 0], [0.4, 2.25, 0], 0.045, OAK);
  limb(b, [0.35, 1.75, 0], [0.35, 2.24, 0], 0.015, ROPE);
  for (const y of [1.28, 1.74]) b.add(SHAPE.box, [0.35, y, 0], [0.36, 0.06, 0.36], IRON, null, false);
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(SHAPE.box, [0.35 + x * 0.15, 1.5, z * 0.15], [0.03, 0.44, 0.03], IRON, null, false);
  b.add(SHAPE.ball, [0.35, 1.38, 0], [0.09, 0.07, 0.09], EMBER, null, false);
  reeds(b, rng, 10, 0.7, 0.3);
}

/** Lồng sắt treo xác trên cọc cong. */
function cage(b, rng, extra) {
  limb(b, [-0.55, -0.1, 0], [-0.45, 2.5, 0], 0.11, ROT, true);
  limb(b, [-0.47, 2.4, 0], [0.35, 2.75, 0], 0.07, ROT);
  limb(b, [0.3, 2.05, 0], [0.3, 2.72, 0], 0.018, IRON);
  const rust = [0.75, 0.42, 0.24];
  for (let i = 0; i < 7; i++) {
    const a = i * 0.898, x = Math.cos(a) * 0.32, z = Math.sin(a) * 0.32;
    limb(b, [0.3 + x, 0.95, z], [0.3 + x, 1.75, z], 0.022, rust);
    limb(b, [0.3 + x, 1.75, z], [0.3, 2.08, 0], 0.022, rust);
  }
  for (const y of [0.95, 1.4]) b.add(SHAPE.stick, [0.3, y, 0], [0.35, 0.035, 0.35], y < 1 ? rust : tone(BONE, 0.4), null, false);
  skullOn(b, rng, extra, 0.3, 0.97, 0);
  sub(b, extra, 0.1, 0.6, 0, () => DECOR.bones(b, rng));
}

/** Nấm lớn: mũ sẫm, viền và đốm tự sáng. */
function shroom(b, rng, extra, x, z, h, r, glow) {
  const lean = rng.range(-0.18, 0.18), top = [x + lean, h - r * 0.42, z - lean * 0.5];
  limb(b, [x, -0.05, z], top, r * 0.24, [1.05, 1.0, 0.8], true);
  b.add(SHAPE.cone, [top[0], top[1] + r * 0.14, top[2]], [r, r * 0.26, r], CAP, [lean, 0, lean], false)
    .add(SHAPE.ball, [top[0], top[1] + r * 0.2, top[2]], [r * 0.78, r * 0.36, r * 0.78], tone(CAP, 1.15), [lean, 0, lean], false);
  extra.glow.add(SHAPE.stick, [top[0], top[1] + r * 0.01, top[2]], [r * 1.03, r * 0.05, r * 1.03], tone(glow, 0.55), [lean, 0, lean], false);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4 + lean * 20, q = r * (0.25 + i * 0.075), s = r * rng.range(0.06, 0.13);
    extra.glow.add(PAD, [top[0] + Math.cos(a) * q, top[1] + r * (0.58 - i * 0.035), top[2] + Math.sin(a) * q], [s, 1, s], glow, [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35], false);
  }
}

function lure(b, rng, extra) {
  shroom(b, rng, extra, -0.1, -0.15, 1.9, 0.72, TEAL);
  shroom(b, rng, extra, 0.5, 0.45, 0.95, 0.38, TEAL);
  shroom(b, rng, extra, -0.6, 0.5, 0.65, 0.27, TEAL);
}

function sporeling(b, rng, extra) {
  shroom(b, rng, extra, 0, -0.1, rng.range(0.9, 1.35), rng.range(0.4, 0.55), tone(TEAL, 0.6));
  shroom(b, rng, extra, 0.45, 0.4, rng.range(0.4, 0.7), 0.24, tone(TEAL, 0.6));
}

/** Ổ nấm chúa trên gò mục. */
function colony(b, rng, extra) {
  b.add(SHAPE.rocks[1], [0, 0.05, -0.2], [1.75, 0.5, 1.6], tone(ROT, 1.2));
  shroom(b, rng, extra, -0.45, -0.5, 2.4, 1.15, TEAL);
  shroom(b, rng, extra, 0.95, -0.35, 1.65, 0.7, TEAL);
  shroom(b, rng, extra, 0.35, 0.95, 1.15, 0.52, TEAL);
  shroom(b, rng, extra, -1.1, 0.9, 0.85, 0.4, TEAL);
  for (const [x, z] of [[1.4, 0.8], [-0.4, 1.5]]) sub(b, extra, x, z, 0, () => spores(b, rng, extra));
}

/** Gốc cổ thụ rỗng: vành gỗ lởm chởm, lòng gốc sáng xanh. */
function hollow(b, rng, extra) {
  const color = tone(BARK, 0.95);
  for (let i = 0; i < 13; i++) {
    const a = 1.15 + i * 0.405, x = Math.cos(a), z = Math.sin(a), h = i % 12 ? rng.range(1.3, 2.35) : 0.9;
    limb(b, [x * 1.25, -0.1, z * 1.25], [x * 0.98, h, z * 0.98], 0.36, tone(color, rng.range(0.75, 1.15)), true);
  }
  roots(b, rng, 9, 1.85, color);
  extra.glow.add(PAD, [0, 0.12, 0], [0.95, 1, 0.95], tone(LIME, 0.01), null, false);
  for (let i = 0; i < 9; i++) shelf(b, rng, extra, 1.0 + i * 0.52, 1.28, rng.range(0.3, 1.5));
  b.add(SHAPE.ball, [-0.8, 1.75, -0.65], [0.55, 0.2, 0.5], MOSS, null, false);
  skullOn(b, rng, extra, 0.25, 0.32, 0.55);
}

const shelf = (b, rng, extra, a, r, y) => extra.glow.add(SHAPE.stick, [Math.cos(a) * r, y, Math.sin(a) * r], [rng.range(0.09, 0.19), 0.04, rng.range(0.07, 0.14)], tone(LIME, rng.range(0.1, 0.42)), [0, a, 0], false);

/** Gốc gãy bám nấm lân tinh: nguồn sáng của rừng chết đuối. */
function rotLight(b, rng, extra) {
  for (let i = 0; i < 7; i++) {
    const a = i * 0.898, x = Math.cos(a), z = Math.sin(a);
    limb(b, [x * 0.42, -0.1, z * 0.42], [x * 0.26, rng.range(0.8, 1.7), z * 0.26], 0.17, tone(ROT, rng.range(1, 1.5)), true);
  }
  roots(b, rng, 5, 0.9, ROT);
  for (let i = 0; i < 9; i++) shelf(b, rng, extra, i * 2.4, 0.46 - i * 0.012, 0.25 + i * 0.13);
}

/** Nấm lân tinh nhỏ mọc cụm. */
function spores(b, rng, extra) {
  for (let i = rng.int(4, 8); i > 0; i--) {
    const a = i * 2.4, r = 0.15 * Math.sqrt(i), h = rng.range(0.1, 0.32), s = h * rng.range(0.35, 0.55), x = Math.cos(a) * r, z = Math.sin(a) * r;
    b.add(REED, [x, h / 2, z], [0.03, h * 1.2, 0.03], [1.3, 1.3, 1], null, false);
    extra.glow.add(SPIRE, [x, h, z], [s, s * 0.7, s], tone(TEAL, rng.range(0.12, 0.42)), [0, a, 0], false);
  }
}

// Đèn thật nằm cao hơn `y` 1,3 nên hạ `y` xuống để ánh sáng tỏa từ dưới mũ nấm.
const glowing = (y, scale, color) => [[0, y, 0, scale, { color, halo: false, flame: false }]];
const rim = (tree) => (b, rng) => tree(b, rng, null, { size: rng.range(0.9, 1.35) });

// Đầm Lầy Sương Độc: xóm bến chìm, rừng chết đuối, vườn nấm lân tinh.
export default {
  ground: 'soil',
  path: [1.62, 1.26, 0.74],
  mist: [0.09, 0.13, 0.095, 0.95],
  sea: [[0.006, 0.018, 0.012], [0.045, 0.085, 0.05]],
  shaft: [0.6, 0.72, 0.4],
  mood: { fog: 0x0a140f, density: 0.0125, sky: 0xa2bfa6, ground: 0x363e2e, ambient: 1.1, moon: 0xd4e2c2, moonPower: 2.1, lamp: 200 },
  props: {
    willow: { top: 6, slim: true }, drowned: { top: 6, slim: true }, cage: { top: 2.8, slim: true },
    knees: { top: 1 }, pool: { w: 2, h: 2, top: 1.2 }, pier: { w: 2, top: 1 }, boat: { w: 2, top: 1 }, sporeling: { top: 1.4 },
    hut: { w: 2, h: 2, top: 2.45 }, hollow: { w: 2, h: 2, top: 2.4 }, colony: { w: 2, h: 2, top: 2.45 },
    lantern: { top: 2.3, slim: true, lights: [[0.35, 1.42, 0, 0.7]] },
    rotLight: { top: 1.7, lights: glowing(0.4, 0.6, 0xa6e86a) },
    lure: { top: 2, lights: glowing(0.2, 1.1, 0x35ffd0) },
  },
  make: { willow, drowned, cage, knees, pool, pier, boat, sporeling, hut, hollow, colony, lantern, rotLight, lure },
  scatter: {
    puddle: (b, rng, extra) => water(b, rng, extra, rng.range(0.5, 0.8), rng.range(0.4, 0.65)),
    reeds: (b, rng) => reeds(b, rng, rng.int(9, 16), 0.6),
    sedge: (b, rng) => grass(b, rng, [0.36, 0.58, 0.2]),
    spores,
    planks(b, rng) { for (let i = rng.int(3, 5); i > 0; i--) b.add(SHAPE.box, [i * 0.34 - 1, 0.005, rng.range(-0.1, 0.1)], [0.28, 0.05, rng.range(0.9, 1.3)], tone(PLANK, rng.range(0.32, 0.6)), [0, rng.range(-0.25, 0.25), 0], false); },
  },
  biomes: {
    landing: {
      names: ['Bến Đò Chìm', 'Cầu Ván Mục', 'Lạch Lau Đen', 'Xóm Không Đèn'], label: '#c9c48a',
      big: ['hut'], fire: 'lantern', edge: ['pier', 'willow', 'boat', 'knees', 'willow'], stray: ['willow', 'willow', 'pool', 'pier', 'boat', 'knees'], density: 0.13,
      soil: [0.4, 0.46, 0.22], cliff: [0.5, 0.56, 0.38], straw: [0.42, 0.52, 0.2],
      litter: 0.5, small: ['reeds', 'reeds', 'reeds', 'sedge', 'sedge', 'sedge', 'puddle', 'puddle', 'planks'],
      rimChance: 0.4, rim: rim(willow),
    },
    drowned: {
      names: ['Rừng Rễ Treo', 'Vũng Xác Trôi', 'Hàng Cây Chết Đuối', 'Hốc Đỉa Già'], label: '#9fd08c',
      big: ['hollow'], fire: 'rotLight', edge: ['drowned', 'drowned', 'knees', 'cage', 'willow'], stray: ['drowned', 'drowned', 'drowned', 'pool', 'knees', 'willow'], density: 0.15,
      soil: [0.28, 0.37, 0.24], cliff: [0.42, 0.52, 0.42], straw: [0.32, 0.44, 0.22],
      litter: 0.5, small: ['puddle', 'puddle', 'puddle', 'sedge', 'sedge', 'roots', 'bones'],
      rimChance: 0.45, rim: rim(drowned),
    },
    spore: {
      names: ['Vườn Bào Tử', 'Ổ Nấm Lân', 'Đầm Ma Trơi', 'Lòng Chảo Độc'], label: '#79dcc4',
      big: ['colony'], fire: 'lure', edge: ['sporeling', 'sporeling', 'drowned', 'knees'], stray: ['sporeling', 'sporeling', 'drowned', 'pool', 'lure'], density: 0.1,
      soil: [0.3, 0.36, 0.37], cliff: [0.46, 0.5, 0.56], straw: [0.3, 0.46, 0.36],
      litter: 0.42, small: ['spores', 'spores', 'spores', 'sedge', 'puddle', 'puddle', 'skeleton'],
      rimChance: 0.35, rim: rim(drowned),
    },
  },
};
