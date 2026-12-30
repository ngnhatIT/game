import * as THREE from 'three';
import { makeRng } from '../core/rng.js';
import { CELL } from '../core/config.js';
import { cellAt, toCell, toWorld } from './dungeon.js';
import { BONE, Builder, DARK, DECOR, EMBER, IRON, SHAPE, STONE, WOOD, flat, skull } from './props.js';
import { dressEntrance } from './entrance.js';
import { prop, tend } from './propModels.js';
import { SPIRE, OAK, PRISM, sheet, sub, tone } from './townProps.js';

// Đồ vật và bờ vách của hoang dã. Hàm vẽ nhận (b, rng, extra, o) như TOWN.

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const TWIG = flat(new THREE.CylinderGeometry(0.62, 1, 1, 5, 1, true));
const STEM = flat(new THREE.CylinderGeometry(0.94, 1, 1, 6, 1, true));
const BARK = [0.62, 0.55, 0.52], MOSS = [0.5, 0.62, 0.34], BLOOD = [0.42, 0.03, 0.025], SOOT = [0.1, 0.07, 0.09];

const UP = new THREE.Vector3(0, 1, 0), DIR = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
/** Đoạn cành thuôn từ p tới q. */
export function limb(b, p, q, r, color, ao = false, shape = TWIG) {
  DIR.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  const len = DIR.length();
  E.setFromQuaternion(Q.setFromUnitVectors(UP, DIR.divideScalar(len)));
  b.add(shape, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], [r, len * 1.04, r], color, [E.x, E.y, E.z], ao);
}

export function branch(b, rng, p, dir, len, r, depth, color) {
  const q = p.map((v, i) => v + dir[i] * len);
  limb(b, p, q, r, color, depth > 2);
  if (depth === 0) return;
  for (let i = depth > 2 ? 1 : 2; i > 0; i--) {
    const bend = [0, 1, 2].map((k) => dir[k] + rng.range(-0.75, 0.75) + (k === 1 ? 0.12 : 0)), l = Math.hypot(...bend);
    branch(b, rng, q, bend.map((v) => v / l), len * rng.range(0.6, 0.85), r * 0.62, depth - 1, color);
  }
}

/** Thân xoắn nhiều sợi chạy theo `path` [x, y, z, bán kính]: rễ, gốc cổ thụ, sừng. */
export function braid(b, path, color, { strands = 3, twist = 5, steps = 4 } = {}) {
  const curve = new THREE.CatmullRomCurve3(path.map(([x, y, z]) => new THREE.Vector3(x, y, z))), n = (path.length - 1) * steps;
  const at = (i, s) => {
    const t = i / n, c = curve.getPoint(t), f = t * (path.length - 1), k = Math.min(path.length - 2, Math.floor(f)), r = path[k][3] + (path[k + 1][3] - path[k][3]) * (f - k);
    const a = (s / strands) * 6.2832 + t * twist;
    return [c.x + Math.cos(a) * r * 0.5, c.y + Math.sin(a * 2) * r * 0.12, c.z + Math.sin(a) * r * 0.5, r * 0.62];
  };
  for (let s = 0; s < strands; s++) for (let i = 0; i < n; i++) { const p = at(i, s); limb(b, p, at(i + 1, s), p[3], tone(color, 0.8 + 0.4 * ((s * 0.37) % 1)), path[0][1] < 0.5 && i < steps, STEM); }
}

export function deadTree(b, rng, extra, o = {}) {
  const color = tone(BARK, rng.range(0.75, 1.1)), size = o.size ?? rng.range(0.85, 1.15);
  let p = [0, -0.1, 0], r = 0.3 * size;
  for (let i = 0; i < 4; i++) {
    const q = [p[0] + rng.range(-0.28, 0.28) * size, p[1] + (i ? 0.95 : 1.05) * size, p[2] + rng.range(-0.28, 0.28) * size];
    limb(b, p, q, r, color, i === 0);
    r *= 0.76;
    p = q;
    if (i < 1) continue;
    const a = rng.range(0, 6.28);
    for (const s of [0, 2.6]) branch(b, rng, p, [Math.cos(a + s) * 0.8, 0.6, Math.sin(a + s) * 0.8], rng.range(0.7, 1.05) * size, r * 0.62, 2, color);
  }
  roots(b, rng, 5, 0.95 * size, color);
}

export function roots(b, rng, n, reach, color) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + rng.range(-0.3, 0.3), x = Math.cos(a), z = Math.sin(a), k = reach * rng.range(0.75, 1.15);
    limb(b, [x * 0.12, 0.42, z * 0.12], [x * k * 0.55, 0.1, z * k * 0.55], 0.12, color, true);
    limb(b, [x * k * 0.55, 0.12, z * k * 0.55], [x * k + z * 0.2, -0.05, z * k - x * 0.2], 0.075, color, true);
  }
}

/** Nấm phát sáng nhạt: mũ nằm ở lưới tự sáng. */
export function fungus(b, rng, extra, n = rng.int(3, 7)) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = 0.13 * Math.sqrt(i) + 0.05, h = rng.range(0.08, 0.26), w = h * rng.range(0.42, 0.62), x = Math.cos(a) * r, z = Math.sin(a) * r;
    b.add(SHAPE.stick, [x, h / 2, z], [0.022, h, 0.022], [1.5, 1.8, 1.6], null, false);
    extra.glow.add(SHAPE.cone, [x, h, z], [w * 0.8, w * 0.6, w * 0.8], tone([0.05, 0.27, 0.2], rng.range(0.5, 1.3)), null, false);
  }
}

function stump(b, rng, extra) {
  const color = tone(BARK, 1.05);
  b.add(SHAPE.cone, [0, 0.3, 0], [0.5, 0.66, 0.46], color).add(SHAPE.cyl, [0, 0.64, 0], [0.33, 0.02, 0.31], [1.5, 1.12, 0.75], null, false);
  for (let i = 0; i < 5; i++) limb(b, [Math.cos(i * 1.3) * 0.33, 0.5, Math.sin(i * 1.3) * 0.33], [Math.cos(i * 1.3) * 0.35, rng.range(0.72, 1), Math.sin(i * 1.3) * 0.35], 0.09, color);
  roots(b, rng, 6, 1, color);
  sub(b, extra, 0.55, 0.45, 0, () => fungus(b, rng, extra));
}

function log(b, rng, extra) {
  const y = 0.34, color = tone(BARK, 1.1), tilt = rng.range(-0.25, 0.25);
  limb(b, [-1.7, y, tilt], [1.6, y * 0.8, -tilt], 0.36, color, true);
  b.add(SHAPE.cyl, [-1.72, y, tilt], [0.3, 0.02, 0.3], [1.35, 1, 0.68], [0, 0, Math.PI / 2], false);
  for (let i = 0; i < 4; i++) {
    const x = -0.9 + i * 0.6, s = i % 2 ? 1 : -1;
    branch(b, rng, [x, y + 0.1, 0], [0.3, 0.6, s * 0.6], 0.42, 0.08, 1, color);
    sub(b, extra, x, s * 0.42, 0, () => fungus(b, rng, extra, 3));
  }
  b.add(SHAPE.ball, [0.1, y + 0.18, 0], [0.7, 0.2, 0.27], MOSS, null, false);
}

export function boulder(b, rng, extra, o = {}) {
  const k = o.size ?? 1, c = tone(STONE, rng.range(0.72, 0.95));
  b.add(rng.pick(SHAPE.rocks), [0, 0.42 * k, 0], [0.92 * k, rng.range(0.7, 0.95) * k, 0.84 * k], c, [0.2, rng.range(0, 6.28), 0.15]);
  for (let i = 0; i < 3; i++) {
    const a = rng.range(0, 6.28), s = rng.range(0.2, 0.42) * k;
    b.add(rng.pick(SHAPE.rocks), [Math.cos(a) * 0.85 * k, s * 0.5, Math.sin(a) * 0.85 * k], [s, s * 0.8, s], c, [a, a * 2, 0]);
  }
}

function crag(b, rng, extra) {
  const c = tone(STONE, 0.85);
  for (const [x, z, w, h] of [[-0.5, -0.5, 1.15, 1.7], [0.75, -0.55, 0.85, 1.15], [-0.65, 0.8, 0.85, 0.85], [0.65, 0.7, 0.8, 0.6]]) {
    b.add(rng.pick(SHAPE.rocks), [x, h * 0.42, z], [w, h * 0.68, w], tone(c, rng.range(0.85, 1.1)), [rng.range(-0.2, 0.2), rng.range(0, 6.28), rng.range(-0.2, 0.2)]);
  }
  b.add(SHAPE.ball, [-0.55, 1.42, -0.4], [0.6, 0.28, 0.55], MOSS, null, false);
  for (const [x, z] of [[1.5, 0.6], [0.2, 1.65]]) sub(b, extra, x, z, 0, () => fungus(b, rng, extra));
}

export function headstone(b, rng, x, z, k = 1) {
  const c = tone(STONE, rng.range(0.85, 1.15)), h = rng.range(0.75, 1.05) * k, lean = rng.range(-0.16, 0.16), yaw = rng.range(-0.15, 0.15), kind = rng.int(0, 2);
  b.add(SHAPE.box, [x, 0.08, z], [0.95 * k, 0.16, 0.42 * k], DARK);
  if (kind === 2) b.add(SHAPE.box, [x, h * 0.62, z], [0.2 * k, h * 1.2, 0.16], c, [0, yaw, lean]).add(SHAPE.box, [x, h * 0.85, z], [0.72 * k, 0.19, 0.17], c, [0, yaw, lean], false);
  else {
    b.add(SHAPE.box, [x, h / 2, z], [0.72 * k, h, 0.2], c, [0, yaw, lean]);
    if (kind) b.add(SHAPE.cyl, [x - Math.sin(lean) * h * 0.5, h, z], [0.36 * k, 0.2, 0.36 * k], c, [Math.PI / 2, 0, lean], false);
    b.add(SHAPE.box, [x, h * 0.62, z + 0.11], [0.4 * k, 0.05, 0.02], DARK, [0, yaw, lean], false).add(SHAPE.box, [x, h * 0.45, z + 0.11], [0.3 * k, 0.05, 0.02], DARK, [0, yaw, lean], false);
  }
}

function tomb(b, rng, extra) {
  headstone(b, rng, 0, -0.5, 1.1);
  b.add(SHAPE.ball, [0, 0.02, 0.35], [0.5, 0.2, 0.82], [0.62, 0.55, 0.5]);
  if (rng.chance(0.4)) sub(b, extra, rng.range(-0.5, 0.5), 0.95, 0, () => DECOR.candles(b, rng, extra.flames));
  else sub(b, extra, 0.3, 0.3, 0, () => grass(b, rng, [0.62, 0.66, 0.6]));
}

function fence(b, rng) {
  for (const x of [-1.75, 1.75]) b.add(SHAPE.box, [x, 0.5, 0], [0.36, 1, 0.36], STONE).add(SHAPE.taper, [x, 1.06, 0], [0.46, 0.14, 0.46], DARK, null, false);
  const iron = tone(IRON, 2.2);
  for (const y of [0.3, 0.8]) b.add(SHAPE.box, [-0.25, y, 0], [2.7, 0.05, 0.05], iron, [0, 0, y > 0.5 ? -0.05 : 0], false);
  for (let i = 0; i < 9; i++) if (!rng.chance(0.2)) {
    const x = -1.45 + i * 0.36, lean = rng.range(-0.1, 0.1) + (i > 6 ? 0.35 : 0);
    b.add(SHAPE.box, [x, 0.5, 0], [0.045, 0.95, 0.045], iron, [lean, 0, lean], false).add(SPIRE, [x - lean, 1.02, lean], [0.05, 0.16, 0.05], iron, null, false);
  }
}

/** Lăng nhỏ: mái thấp để không che người đứng sau, cửa tối có nến hai bên. */
function mausoleum(b, rng, extra) {
  const c = tone(STONE, 1.05);
  b.add(SHAPE.box, [0, 0.12, 0], [3.8, 0.24, 3.8], DARK).add(SHAPE.box, [0, 0.95, -0.2], [2.9, 1.5, 2.9], c)
    .add(PRISM, [0, 1.72, -0.15], [3.4, 0.7, 3.3], tone(DARK, 1.1), null, false).add(SHAPE.box, [0, 1.7, -0.15], [3.5, 0.16, 3.4], c, null, false);
  for (const x of [-1.25, -0.62, 0.62, 1.25]) b.add(SHAPE.cyl, [x, 0.95, 1.42], [0.13, 1.4, 0.13], c);
  b.add(SHAPE.box, [0, 0.85, 1.27], [0.86, 1.24, 0.02], [0.02, 0.02, 0.03], null, false).add(SHAPE.box, [0.34, 0.8, 1.5], [0.72, 1.18, 0.09], tone(DARK, 0.8), [0, 0.75, 0]);
  b.add(SHAPE.box, [0, 2.0, 1.52], [0.09, 0.34, 0.06], c, null, false).add(SHAPE.box, [0, 2.04, 1.52], [0.26, 0.08, 0.06], c, null, false);
  for (const x of [1]) sub(b, extra, 1.46, -0.2, Math.PI / 2 * x, () => { for (const i of [-0.8, 0, 0.8]) b.add(SHAPE.box, [i, 0.95, 0], [0.5, 1, 0.06], tone(DARK, 0.75), null, false); });
  for (const s of [-1, 1]) sub(b, extra, s * 1.0, 1.66, 0, () => { b.frame.multiply(new THREE.Matrix4().makeTranslation(0, 0.22, 0)); DECOR.candles(b, rng, extra.flames); });
}

function ruin(b, rng) {
  for (let y = 0; y < 5; y++) for (let i = 0; i < 5; i++) {
    if (y > 1 && i > 6 - y - rng.int(0, 1)) continue;
    b.add(SHAPE.box, [-1.45 + i * 0.7 + (y % 2) * 0.2, 0.19 + y * 0.37, rng.range(-0.04, 0.04)], [0.66, 0.35, 0.6], tone(STONE, rng.range(0.72, 1.02)), [0, rng.range(-0.05, 0.05), 0]);
  }
  for (let i = 0; i < 5; i++) b.add(rng.pick(SHAPE.rocks), [rng.range(0.2, 1.7), 0.12, rng.range(0.4, 0.9)], [0.25, 0.18, 0.22], STONE, [i, i * 2, 0]);
}

function redTent(b, rng, extra) {
  const R = 1.72, H = 2.4, sides = 6, open = 0.5, trim = [0.24, 0.155, 0.06];
  b.add(SHAPE.stick, [0, 1.3, 0], [0.06, 2.65, 0.06], OAK, null, false);
  skullOn(b, rng, extra, 0, 2.55, 0);
  // Cửa lều quay về camera.
  sheet(extra.cloth, 24, 7, (u, v) => {
    const a = Math.PI / 4 + open * (0.35 + v * 0.65) + u * (Math.PI * 2 - open * 2 * (0.35 + v * 0.65)), fold = 1 - 0.09 * Math.abs(Math.sin((a * sides) / 2));
    const r = 0.07 + (R - 0.07) * v ** 0.8 * fold, stripe = Math.floor(u * 12) % 4 === 0;
    return [Math.cos(a) * r, H * (1 - v ** 1.12), Math.sin(a) * r, 0.3 * v * (1 - v), v > 0.86 || u < 0.03 || u > 0.97 ? trim : tone(stripe ? SOOT : BLOOD, 1.1 - v * 0.25)];
  });
  extra.glow.add(SHAPE.cyl, [0, 0.03, 0], [0.9, 0.01, 0.9], [0.02, 0.006, 0.03], null, false);
  for (let i = 0; i < sides; i++) {
    const a = Math.PI / 4 + ((i + 0.5) / sides) * 6.283;
    b.add(SHAPE.stick, [Math.cos(a) * 1.85, 0.12, Math.sin(a) * 1.85], [0.04, 0.34, 0.04], OAK, [Math.sin(a) * -0.4, 0, Math.cos(a) * 0.4]);
  }
}

const LIFT = new THREE.Matrix4();
export function skullOn(b, rng, extra, x, y, z) {
  sub(b, extra, x, z, 0.6, () => { b.frame.multiply(LIFT.makeTranslation(0, y, 0)); skull(b, rng, 0, 0); });
}

/** Cọc tế: cọc nhọn chụm lại cắm sọ, hoặc cột treo cờ rách. */
function stake(b, rng, extra) {
  if (rng.chance(0.4)) {
    limb(b, [0, 0, 0], [0.05, 2.75, 0], 0.09, OAK);
    b.add(SHAPE.stick, [0.05, 2.35, 0], [0.04, 1.1, 0.04], OAK, [0, 0, Math.PI / 2], false);
    sheet(extra.cloth, 6, 8, (u, v) => [0.05 + (u - 0.5) * 0.85, 2.32 - v * (1.35 + 0.3 * Math.sin(u * 23)), 0.05, v * 0.8, Math.abs(Math.hypot((u - 0.5) * 0.85, (v - 0.42) * 1.4) - 0.24) < 0.07 ? [0.75, 0.6, 0.45] : BLOOD]);
    skullOn(b, rng, extra, 0.05, 2.7, 0);
  } else {
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + rng.range(-0.2, 0.2), h = rng.range(1.2, 2.3), x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5, top = [x * 1.75, h, z * 1.75];
      limb(b, [x * 0.7, -0.1, z * 0.7], top, 0.1, tone(OAK, 0.9), true);
      b.add(SPIRE, [top[0], h + 0.1, top[2]], [0.07, 0.34, 0.07], [1.1, 0.75, 0.5], null, false);
      if (i % 2) skullOn(b, rng, extra, top[0], h - 0.05, top[2]);
    }
  }
  sub(b, extra, 0.2, 0.7, 0, () => DECOR.bones(b, rng));
}

function witchfire(b, rng, extra) {
  b.add(SHAPE.cyl, [0, 0.1, 0], [0.72, 0.2, 0.72], DARK);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.5, x = Math.cos(a), z = Math.sin(a);
    limb(b, [x * 0.62, 0.1, z * 0.62], [x * 0.38, 0.95, z * 0.38], 0.075, tone(IRON, 1.5), true);
    limb(b, [x * 0.5, 0.9, z * 0.5], [x * 0.74, 1.5, z * 0.74], 0.07, tone(IRON, 1.5));
  }
  b.add(SHAPE.bowl, [0, 0.95, 0], [0.62, 0.34, 0.62], IRON, null, false);
  extra.glow.add(SHAPE.cyl, [0, 1.1, 0], [0.52, 0.03, 0.52], [1.2, 0.3, 2.6], null, false);
}

function gatePost(b, rng, extra, o) {
  const s = o.side, c = tone(STONE, 1.05);
  // Trụ xây lệch khỏi lòng cổng để chừa chỗ cho cổng xoáy rộng 3, cao 4.
  b.add(SHAPE.box, [s * 0.35, 0.3, 0], [2.7, 0.6, 2.2], DARK);
  const rows = s < 0 ? 11 : 9;
  for (let i = 0; i < rows; i++) b.add(SHAPE.box, [s * 0.35 + rng.range(-0.04, 0.04), 0.85 + i * 0.52, rng.range(-0.04, 0.04)], [i % 2 ? 2.1 : 2.2, 0.5, i % 2 ? 1.6 : 1.7], tone(c, rng.range(0.82, 1.08)), [0, rng.range(-0.015, 0.015), 0]);
  for (let i = 0; i < 3; i++) b.add(rng.pick(SHAPE.rocks), [s * 0.35 + rng.range(-0.8, 0.8), 0.75 + rows * 0.52, rng.range(-0.4, 0.4)], [0.42, 0.3, 0.4], c, [i, i * 2, 0], false);
  for (const y of [1.9, 3.6]) b.add(SHAPE.box, [s * 0.35, y, 0], [2.36, 0.16, 1.85], DARK, null, false);
  // Vòm nhọn: nửa trái còn nguyên, nửa phải gãy.
  const w = 3.7;
  for (let i = 0; i < (s < 0 ? 7 : 4); i++) {
    const a = ((i + 0.5) / 7) * (Math.PI / 3), r = w + 0.25;
    b.add(SHAPE.box, [-s * 3 + s * (Math.cos(a) * r - w / 2), 2.9 + Math.sin(a) * r, 0], [0.62, 0.62, 1.3], tone(c, rng.range(0.85, 1.05)), [0, 0, s * a], false);
  }
  // Đuốc trên trụ, khớp với `lights` trong wild.js.
  b.add(SHAPE.stick, [-s * 0.35, 2.12, 1.2], [0.05, 0.8, 0.05], WOOD, [0.3, 0, 0], false).add(SHAPE.bowl, [-s * 0.35, 2.45, 1.33], [0.15, 0.2, 0.15], IRON, null, false)
    .add(SHAPE.ball, [-s * 0.35, 2.55, 1.33], [0.11, 0.08, 0.11], EMBER, null, false).add(SHAPE.box, [-s * 0.35, 2.0, 0.95], [0.2, 0.5, 0.16], IRON, null, false);
  // Cờ Valdrak rách
  sheet(extra.cloth, 8, 12, (u, v) => [s * 0.75 + (u - 0.5) * 0.95, 4.1 - v * (1.9 + 0.35 * Math.sin(u * 17 + s)), 0.98, v * 0.6, Math.abs(u - 0.5) > 0.4 || v < 0.06 ? [0.26, 0.16, 0.05] : [0.15, 0.016, 0.014]]);
}

export const WILD = { deadTree, stump, log, boulder, crag, tomb, fence, mausoleum, ruin, redTent, stake, witchfire, gatePost };

/** Vật cản dùng đạo cụ nướng sẵn, chọn ngẫu nhiên trong `names`; chưa nạp được thì vẽ bằng `draw`. `spin`: độ xoay tối đa, `k`: cỡ, `plus`: phần đi kèm (nước, nến, lửa). */
export const baked = (draw, names, { spin = 0.12, k = [0.94, 1.04], plus } = {}) => (b, rng, extra, o) => {
  if (!prop(names[0])) return draw(b, rng, extra, o);
  const shade = rng.range(0.82, 1.12);
  b.prop(rng.pick(names), [0, 0, 0], rng.range(-spin, spin), o?.size ?? rng.range(...k), [shade, shade, shade]);
  if (extra) plus?.(b, rng, extra, o);
};

/** Vòng tế trên nền đất: nét rune phẳng tự sáng. */
export function sigil(glow, rng, { x, z, r }) {
  const y = 0.025;
  glow.at(x, 0, z);
  // Nét vẽ tay bằng tro: chia khúc, đậm nhạt và đứt quãng.
  const line = (ax, az, bx, bz, w) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 0.5), yaw = -Math.atan2(bz - az, bx - ax);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, k = rng.range(0.35, 1.1);
      if (!rng.chance(0.12)) glow.add(SHAPE.box, [ax + (bx - ax) * t, y, az + (bz - az) * t], [(len / n) * 1.05, 0.01, w * rng.range(0.6, 1.2)], [0.3 * k, 0.018 * k, 0.045 * k], [0, yaw + rng.range(-0.05, 0.05), 0], false);
    }
  };
  for (const k of [1, 0.88, 0.42]) for (let i = 0; i < 40; i++) {
    if (k === 1 && i % 8 === 0) continue;
    const a = (i / 40) * 6.2832, e = ((i + 1.04) / 40) * 6.2832, q = r * k;
    line(Math.cos(a) * q, Math.sin(a) * q, Math.cos(e) * q, Math.sin(e) * q, k === 1 ? 0.1 : 0.05);
  }
  for (let i = 0; i < 7; i++) {
    const p = (n) => [(Math.cos((n / 7) * 6.2832) * r * 0.88), (Math.sin((n / 7) * 6.2832) * r * 0.88)];
    line(...p(i), ...p(i + 3), 0.05);
  }
}

/** Trường độ cao của phần đất ngoài ô đi được: vách đá phía xa camera, vực sương phía gần camera. */
export function cliffs(d) {
  const PAD = 8, S = d.size * CELL + PAD * 2 + 1, H = new Float32Array(S * S), D = new Float32Array(S * S), R = 6;
  const noise = (x, z) => Math.sin(x * 0.47 + 1.7 * Math.sin(z * 0.31)) * Math.sin(z * 0.53 + 1.3 * Math.sin(x * 0.27));
  const land = (x, z) => cellAt(d, toCell(x), toCell(z)) > 0;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = i - PAD, z = j - PAD, cx = toCell(x), cz = toCell(z);
    let best = R * CELL, nx = 0, nz = 0;
    for (let v = cz - R; v <= cz + R; v++) for (let u = cx - R; u <= cx + R; u++) {
      if (!cellAt(d, u, v)) continue;
      const q = Math.hypot(Math.max(u * CELL - x, 0, x - (u + 1) * CELL), Math.max(v * CELL - z, 0, z - (v + 1) * CELL));
      best = Math.min(best, q);
      const ox = x - toWorld(u), oz = z - toWorld(v), w = 1 / (1 + (ox * ox + oz * oz) ** 1.5);
      nx += ox * w; nz += oz * w;
    }
    D[j * S + i] = best;
    if (best <= 0) continue;
    const n = noise(x, z), facing = ((nx + nz) * Math.SQRT1_2) / (Math.hypot(nx, nz) || 1), near = d.theme?.shelf ? 1 : smooth(-0.3, 0.35, facing); // `shelf`: đất ven biển, bốn bề đều thoải xuống nước
    let rise = (3.5 + 1.7 * n) * smooth(0, 2.4 + n * 0.5, best);
    rise += 0.6 * Math.sin(x * 2.1 + z * 1.3) * Math.sin(z * 1.9 - x * 0.7) * smooth(0, 1.5, best);
    rise += (Math.round(rise / 1.2) * 1.2 - rise) * 0.55 - 11 * smooth(7, 12, best);
    const drop = -8 * smooth(0.2, 4.5 + n, best) + 0.35 * smooth(0, 0.8, best) * (1 + n);
    // Không vượt quá tia nhìn từ người chơi đứng phía (-X, -Z) lên camera.
    let cap = Infinity;
    for (let k = 0; k < 12 && cap === Infinity; k += 0.3) if (land(x - k * Math.SQRT1_2, z - k * Math.SQRT1_2)) cap = 0.15 + k * 0.8;
    H[j * S + i] = Math.min(rise + (drop - rise) * near, cap);
  }
  const at = (F, x, z) => {
    const u = Math.min(S - 1.001, Math.max(0, x + PAD)), v = Math.min(S - 1.001, Math.max(0, z + PAD)), i = Math.floor(u), j = Math.floor(v), k = j * S + i, a = u - i, b = v - j;
    return (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + S] * (1 - a) + F[k + S + 1] * a) * b;
  };
  return { S, PAD, H, D, at, height: (x, z) => at(H, x, z), distance: (x, z) => at(D, x, z) };
}

const POSE = new THREE.Matrix4(), TURN = new THREE.Quaternion(), TILT = new THREE.Euler(), SPOT = new THREE.Vector3(), SIZE = new THREE.Vector3();
/** Vẽ một cụm trong tư thế nghiêng ngả, phóng `k` lần. */
export function pose(b, extra, [x, y, z], [rx, ry, rz], k, draw) {
  const all = [b, extra.cloth, extra.glow], saved = all.map((o) => o.frame.clone()), m = POSE.compose(SPOT.set(x, y, z), TURN.setFromEuler(TILT.set(rx, ry, rz)), SIZE.setScalar(k)).clone();
  for (const o of all) o.frame.multiply(m);
  draw();
  all.forEach((o, i) => o.frame.copy(saved[i]));
}

const SITES = new WeakMap();
/** Chỗ đứng của vật mốc lớn (`theme.landmark {r, high}`): hõm vách xa camera, sát mép đất và gần đường mòn. Nằm trọn ngoài ô đi được nên không cản ai, không che ai. */
export function landmarkSite(d) {
  const l = d.wild && d.theme.landmark;
  if (!l) return null;
  if (SITES.has(d)) return SITES.get(d);
  const { r, high } = l, h = Math.SQRT1_2, walk = (x, z) => cellAt(d, toCell(x), toCell(z)) > 0, near = Math.ceil((r + 2) / CELL);
  // `road`: ưu tiên chỗ mà người đi trên đường mòn thấy trọn trong khung hình. `trailAt` bão hòa ở vài đơn vị nên không so được chỗ xa.
  const road = [], seen = (x, z) => road.filter((p) => { const u = x - p.x, v = z - p.z, ahead = -(u + v) * h; return Math.abs(u - v) * h < 12 && ahead > 0 && ahead < 10; }).length;
  if (l.road) for (let z = 0; z < d.size; z++) for (let x = 0; x < d.size; x++) if (cellAt(d, x, z) === 1 && d.trailAt(toWorld(x), toWorld(z)) < 1.5) road.push({ x: toWorld(x), z: toWorld(z) });
  let best = null;
  for (let cz = -2; cz < d.size; cz++) for (let cx = -2; cx < d.size; cx++) {
    if (cellAt(d, cx, cz)) continue;
    const x = toWorld(cx), z = toWorld(cz);
    // Trước mặt phải là đất đi được, sau lưng thì không. Đất ven biển không có vách nên ưu tiên đứng lệch hai bên màn hình: vật cao mới lọt trọn khung.
    const front = (d.theme.shelf ? [[h, -h], [-h, h], [h, h]] : [[h, h]]).find(([u, v]) => [1.6, 2.6, 3.6].some((k) => walk(x + (r + k) * u, z + (r + k) * v)));
    if (!front || d.exits.some((e) => Math.hypot(toWorld(e.x) - x, toWorld(e.z) - z) < r + 8)) continue;
    let gap = Infinity, clear = true;
    for (let j = -near; j <= near; j++) for (let i = -near; i <= near; i++) if (cellAt(d, cx + i, cz + j)) gap = Math.min(gap, Math.hypot(Math.max(Math.abs(i) * CELL - 1, 0), Math.max(Math.abs(j) * CELL - 1, 0)));
    if (gap < r || gap > r + 2.2) continue;
    for (let k = 0; clear && k <= r + high; k++) for (let s = -r; s <= r; s += r / 2) if (walk(x - (k - s) * h, z - (k + s) * h)) clear = false;
    if (!clear) continue;
    const fx = x + (r + 3) * front[0], fz = z + (r + 3) * front[1];
    const camp = Math.min(...d.rooms.slice(1).map((c) => Math.hypot(Math.max(c.x * CELL - fx, 0, fx - (c.x + c.w) * CELL), Math.max(c.z * CELL - fz, 0, fz - (c.z + c.h) * CELL))));
    const score = d.trailAt(fx, fz) + camp * 0.3 + (d.theme.shelf && front[0] === front[1] ? 8 : 0) - Math.min(seen(x, z), 24);
    if (!best || score < best.score) best = { x, z, r, high, score };
  }
  SITES.set(d, best);
  return best;
}

/** Có ô đi được nằm sau điểm này theo hướng nhìn của máy quay: vật cao ở đó sẽ che người chơi. */
const hides = (d, x, z) => {
  for (let k = 0.5; k < 9; k += 0.5) if (cellAt(d, toCell(x - k * Math.SQRT1_2), toCell(z - k * Math.SQRT1_2))) return true;
  return false;
};

/** Cao nhất được bao nhiêu ở (x, z) mà không che ô đi được nào phía sau, theo hướng nhìn của máy quay. */
export function ceiling(d, x, z) {
  for (let k = 0; k < 13; k += 0.5) if (cellAt(d, toCell(x - k * Math.SQRT1_2), toCell(z - k * Math.SQRT1_2))) return k * 0.8;
  return 11;
}

/** Ốp khối đá nứt lên sườn dốc và rải đá lở dưới chân: khối nào cũng quay mặt xuống dốc, đỉnh ngang mặt vách nên không che thêm ai. Chuỗi ngẫu nhiên riêng. */
function clad(chunk, d, { S, PAD, D, at }, H, site, seed) {
  if (!prop('cliff_block0')) return;
  const rng = makeRng(seed * 31 + 7), tall = (x, z) => at(H, x, z), gates = d.exits ?? [];
  for (let j = 0; j * 1.55 < S; j++) for (let i = 0; i * 1.75 < S; i++) {
    const x = (i + (j % 2) / 2) * 1.75 - PAD + rng.range(-0.45, 0.45), z = j * 1.55 - PAD + rng.range(-0.45, 0.45), pick = rng.int(0, 3), k = rng.range(0.85, 1.45), turn = rng.range(-0.3, 0.3), shade = rng.range(0.82, 1.14), lift = rng.range(-0.1, 0.3), fall = rng.next();
    const q = at(D, x, z), y = tall(x, z);
    if (q < 0.4 || q > 5.5 || y < -4.4) continue;
    const gx = tall(x + 0.7, z) - tall(x - 0.7, z), gz = tall(x, z + 0.7) - tall(x, z - 0.7), slope = Math.hypot(gx, gz) / 1.4;
    if (slope < 0.22 || gates.some((e) => Math.hypot(toWorld(e.x) - x, toWorld(e.z) - z) < 2.6)) continue;
    const up = y > 0.1; // vách dựng lên, hay bờ vực đổ xuống
    if (up && q < 0.8 * k) continue;
    const low = up && hides(d, x, z); // sườn phía máy quay: hạ hẳn đỉnh khối xuống dưới mặt dốc, chỉ để lộ mặt nứt
    if (site && Math.hypot(x - site.x, z - site.z) < site.r * 0.8) continue;
    const { cliff } = d.theme.biomes[d.biomeAt(x, z)], tint = cliff.map((c) => c * shade), b = chunk(x, z).trim.at(x, 0, z, Math.atan2(-gx, -gz) + turn);
    b.prop(`cliff_block${pick}`, [0, low ? y - 0.5 : up ? y + lift : Math.min(y + lift, -0.14), 0], 0, [k, k * (up ? 1.1 : 1), k], tint);
    if (up && !low && q < 2.2 && fall < 0.55) b.at(x - (gx / slope / 1.4) * (q - 0.55), 0, z - (gz / slope / 1.4) * (q - 0.55), turn * 9).prop('cliff_rubble', [0, -0.08, 0], 0, 0.5 + fall, tint);
  }
}

/** Dựng bờ vách, rừng dày trên vách và đá tảng men theo mép; mọi thứ gộp vào chunk. */
export function buildBorder(chunkAt, d, seed) {
  const rng = makeRng(seed), field = cliffs(d), { S, PAD, D } = field, H = field.H.slice(), site = landmarkSite(d), lim = d.size - 1;
  const chunk = (x, z) => chunkAt(Math.min(lim, Math.max(0, toCell(x))), Math.min(lim, Math.max(0, toCell(z))));
  // Khoét hõm cho vật mốc; cây và đá bên dưới vẫn gieo theo vách gốc để chuỗi ngẫu nhiên không đổi.
  if (site) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const k = j * S + i, u = i - PAD - site.x, v = j - PAD - site.z, front = (u + v) * Math.SQRT1_2, wide = (u - v) * Math.SQRT1_2;
    // Trước mặt thì hạ hết tới mép đất để không còn mỏm đá nào che.
    const w = D[k] > 0 ? smooth(site.r + 1.4, site.r * 0.82, Math.hypot(wide, front > 0 ? Math.max(0, front - site.r - 3) : front)) : 0;
    H[k] += ((d.theme.landmark.floor ?? -0.12) - H[k]) * w;
  }
  const jitter = Float32Array.from({ length: S * S * 2 }, () => rng.range(-0.34, 0.34));
  const vert = (i, j) => { const k = j * S + i, w = Math.min(1, D[k]); return [i - PAD + jitter[k * 2] * w, H[k], j - PAD + jitter[k * 2 + 1] * w, D[k], H[j * S + Math.min(S - 1, i + 1)] - H[j * S + Math.max(0, i - 1)], H[Math.min(S - 1, j + 1) * S + i] - H[Math.max(0, j - 1) * S + i]]; };
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  const tri = (out, p, q, r, tint) => {
    a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).cross(b.set(r[0] - p[0], r[1] - p[1], r[2] - p[2])).normalize();
    const ax = Math.abs(a.x), ay = Math.abs(a.y), az = Math.abs(a.z), k = 1 / 5;
    for (const v of [p, q, r]) {
      const [s, t] = ay > ax && ay > az ? [v[0], v[2]] : ax > az ? [v[2], v[1]] : [v[0], v[1]];
      const shade = (0.55 + 0.45 * smooth(0, 2.2, v[3])) * (1 - 0.92 * smooth(-0.4, -5, v[1])) * (v[1] < 0 ? 1 : 1 + v[1] * 0.05);
      // Pháp tuyến theo độ dốc chung, chỉ pha chút mặt phẳng của tam giác: sườn đá liền khối, không lộ lưới.
      b.set(-v[4] / 2, 1, -v[5] / 2).normalize().lerp(a, 0.25).normalize();
      out.i.push(out.vertex(v[0], v[1], v[2], b.x, b.y, b.z, s * k, t * k, tint[0] * shade, tint[1] * shade, tint[2] * shade));
    }
  };
  for (let j = 0; j + 1 < S; j++) for (let i = 0; i + 1 < S; i++) {
    const x = i - PAD + 0.5, z = j - PAD + 0.5;
    if (cellAt(d, toCell(x), toCell(z))) continue;
    const p = [vert(i, j), vert(i, j + 1), vert(i + 1, j), vert(i + 1, j + 1)];
    if (p.every((v) => v[1] < -5.5)) continue;
    const out = chunk(x, z).wall, tint = d.theme.biomes[d.biomeAt(x, z)].cliff;
    if ((i + j) % 2) { tri(out, p[0], p[1], p[2], tint); tri(out, p[2], p[1], p[3], tint); } else { tri(out, p[0], p[1], p[3], tint); tri(out, p[0], p[3], p[2], tint); }
  }

  const post = d.gate && { x: toWorld(d.gate.x), z: toWorld(d.gate.z) };
  for (let z = -2; z < d.size + 2; z++) for (let x = -2; x < d.size + 2; x++) {
    if (cellAt(d, x, z)) continue;
    const px = toWorld(x) + rng.range(-0.7, 0.7), pz = toWorld(z) + rng.range(-0.7, 0.7), y = field.height(px, pz), q = field.distance(px, pz), out = chunk(px, pz).trim, biome = d.theme.biomes[d.biomeAt(px, pz)];
    if (post && Math.abs(px - post.x) < 4 && pz < post.z && pz > post.z - 4) continue;
    // Đá vụn nằm vắt qua mép để giấu đường nối thẳng giữa nền và vách.
    for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (cellAt(d, x + u, z + v)) for (let i = 0; i < 3; i++) {
      const s = 0.18 + 0.5 * rng.next() ** 2, side = rng.range(-1, 1), into = 0.98 - s * rng.range(0.1, 0.7);
      out.at(toWorld(x) + u * into + v * side, -0.05, toWorld(z) + v * into + u * side, rng.range(0, 6.28));
      const kind = rng.int(0, 2), shape = SHAPE.rocks[kind], color = tone(biome.cliff, rng.range(0.75, 1.2)), pebble = `${d.theme.pebble}${kind % 2}`;
      if (prop('da_cuoi0')) out.prop(`da_cuoi${kind % 2}`, [0, 0, 0], 0, [s * 1.35, s * 1.1, s * 1.2], color);
      else if (prop(pebble)) out.prop(pebble, [0, 0, 0], 0, [s * 1.35, s * 1.1, s * 1.2]);
      else out.add(shape, [0, s * 0.35, 0], [s * 1.25, s * 0.85, s], color, [rng.range(-0.3, 0.3), 0, rng.range(-0.3, 0.3)]);
    }
    // Cây chỉ mọc trên vách phía xa camera: tia nhìn của người chơi không đi qua đó.
    if (y < 1.5 || q > 10) continue;
    if (hides(d, px, pz) || !rng.chance(biome.rimChance)) continue;
    const tree = site && Math.hypot(px - site.x, pz - site.z) < site.r + 2 ? new Builder() : out;
    tree.at(px, y - 0.1, pz, rng.range(0, 6.28));
    const steep = Math.hypot(field.height(px + 0.7, pz) - field.height(px - 0.7, pz), field.height(px, pz + 0.7) - field.height(px, pz - 0.7)) > 0.8;
    biome.rim(tree, rng, steep);
  }
  clad(chunk, d, field, H, site, seed);
  dressEntrance(d, (x, z) => chunk(x, z).trim, (x, z) => field.at(H, x, z));
}

const BLADE = flat(new THREE.ConeGeometry(1, 1, 3, 1, true));
export const LEAF = flat(new THREE.CircleGeometry(1, 5).rotateX(-Math.PI / 2)); // năm tam giác, rải dày được
/** Bụi cỏ khô: lá chỉ ba mặt nên rải dày được. */
export function grass(b, rng, straw) {
  for (let i = rng.int(16, 30); i > 0; i--) {
    const h = rng.range(0.16, 0.52), a = rng.range(0, 6.28), r = 0.85 * Math.sqrt(rng.next());
    b.add(BLADE, [Math.cos(a) * r, h * 0.42, Math.sin(a) * r], [0.03, h, 0.03], tone(straw, rng.range(0.6, 1.3)), [rng.range(-0.5, 0.5), 0, rng.range(-0.5, 0.5)], false);
  }
}

/** Bụi cỏ bông: lá cao hơn, ngọn nhạt bắt ánh trăng nên đọc được trên nền đất tối. */
export function plume(b, rng, straw, tip) {
  for (let i = rng.int(12, 20); i > 0; i--) {
    const h = rng.range(0.35, 0.8), a = rng.range(0, 6.28), r = 0.55 * Math.sqrt(rng.next()), x = Math.cos(a) * r, z = Math.sin(a) * r, lx = Math.cos(a) * h * 0.3, lz = Math.sin(a) * h * 0.3;
    b.add(BLADE, [x + lx / 2, h / 2, z + lz / 2], [0.028, h * 1.05, 0.028], tone(straw, rng.range(0.7, 1.3)), [lz / h, 0, -lx / h], false);
    if (i % 2) b.add(BLADE, [x + lx * 1.12, h + 0.06, z + lz * 1.12], [0.04, 0.2, 0.04], tone(tip, rng.range(0.7, 1.1)), [lz * 0.8, 0, -lx * 0.8], false);
  }
}

/** Mảnh dẹt rải sát đất (lá rụng, phiến đá nứt): không che vùng cảnh báo. */
export function flakes(b, rng, n, reach, [min, max], colors) {
  for (; n > 0; n--) {
    const a = rng.range(0, 6.28), r = reach * Math.sqrt(rng.next()), k = rng.range(min, max);
    b.add(LEAF, [Math.cos(a) * r, 0.02 + (n % 4) * 0.006, Math.sin(a) * r], [k, 1, k * rng.range(0.5, 0.9)], tone(rng.pick(colors), rng.range(0.7, 1.25)), [rng.range(-0.06, 0.06), a * 3, 0], false);
  }
}

/** Chi tiết nhỏ trên đất theo miền: cỏ khô, rễ, nấm, xương, nến. */
export function scatterWild(d, rng, free, chunkAt, extra) {
  for (const c of free) {
    const x = toWorld(c.x) + rng.range(-0.8, 0.8), z = toWorld(c.z) + rng.range(-0.8, 0.8), biome = d.theme.biomes[d.biomeAt(x, z)];
    if (!rng.chance(biome.litter) || d.trailAt(x, z) < 1.7) continue;
    const kind = rng.pick(biome.small), b = chunkAt(toCell(x), toCell(z)).trim.at(x, 0, z, rng.range(0, 6.28));
    extra.glow.frame.copy(b.frame);
    if (d.theme.scatter[kind]) d.theme.scatter[kind](b, rng, extra);
    else if (kind === 'fungus') fungus(b, rng, extra);
    else if (kind === 'roots') roots(b, rng, rng.int(3, 5), 1.1, tone(BARK, 0.9));
    else if (kind === 'stone') headstone(b, rng, 0, 0, 0.6);
    else if (kind === 'ash') for (let i = 0; i < 5; i++) b.add(SHAPE.rocks[i % 3], [rng.range(-0.5, 0.5), 0.03, rng.range(-0.5, 0.5)], [0.2, 0.06, 0.16], SOOT, [i, i, 0], false);
    else if (kind === 'tuft') grass(b, rng, biome.straw);
    else DECOR[kind](b, rng, extra.flames);
  }
}

// ---------- cỏ và bụi thấp ----------
/** Bụi lá cong: mỗi lá ba tam giác. `out` độ ngả, `drop` độ rủ của ngọn. */
export function sward({ n, h: [low, high], w, reach, out, drop = 0, heads = 0 }, seed) {
  const rng = makeRng(seed), p = [], c = [], index = [];
  const put = (x, y, z, k) => { p.push(x, y, z); c.push(k, k, k); return p.length / 3 - 1; };
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + rng.range(-0.4, 0.4), r = reach * Math.sqrt((i + 0.5) / n), h = rng.range(low, high) * (1.1 - (r / reach) * 0.35), l = h * out * rng.range(0.5, 1.2), x = Math.cos(a), z = Math.sin(a), ww = w * rng.range(0.7, 1.2), t = rng.range(0, 3.14), sx = Math.cos(t) * ww, sz = Math.sin(t) * ww;
    const at = (u, y) => [x * (r + l * u), h * y, z * (r + l * u)], [mx, my, mz] = at(0.4, 0.62), [ex, ey, ez] = at(1, 1 - drop);
    const [q0, q1, q2, q3, q4] = [put(x * r - sx, 0, z * r - sz, 0.3), put(x * r + sx, 0, z * r + sz, 0.3), put(mx - sx * 0.8, my, mz - sz * 0.8, 0.75), put(mx + sx * 0.8, my, mz + sz * 0.8, 0.75), put(ex, ey, ez, 1.25)];
    index.push(q0, q1, q2, q2, q1, q3, q2, q3, q4);
    if (i % 3 < heads) { const y = ey - 0.02; index.push(put(ex - ww * 1.6, y, ez, 1.7), put(ex + ww * 1.6, y, ez, 1.7), put(ex + x * 0.05, y + 0.2, ez + z * 0.05, 1.9)); }
  }
  return grow(p, c, index);
}

/** Bụi cành mảnh có lá con hình thoi. */
function shrub({ n, h: [low, high], leaf, stems = 6 }, seed) {
  const rng = makeRng(seed), p = [], c = [], index = [];
  const put = (x, y, z, k) => { p.push(x, y, z); c.push(k, k, k); return p.length / 3 - 1; };
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, h = rng.range(low, high), l = h * rng.range(0.5, 1.1), x = Math.cos(a), z = Math.sin(a);
    index.push(put(-z * 0.018, 0, x * 0.018, 0.3), put(z * 0.018, 0, -x * 0.018, 0.3), put(x * l, h, z * l, 0.7));
    for (let j = 1; j <= stems; j++) {
      const t = (j + 0.5) / (stems + 0.5), b = a + (j % 2 ? 1.1 : -1.1) + rng.range(-0.3, 0.3), k = leaf * rng.range(0.6, 1.2), cx = x * l * t, cy = h * t ** 0.8, cz = z * l * t, ux = Math.cos(b) * k, uz = Math.sin(b) * k, lift = rng.range(-0.2, 0.5) * k, lit = 0.45 + 0.75 * t;
      const [q0, q1, q2, q3] = [put(cx, cy, cz, lit * 0.6), put(cx + ux * 0.5 - uz * 0.3, cy + lift, cz + uz * 0.5 + ux * 0.3, lit), put(cx + ux * 0.5 + uz * 0.3, cy + lift * 0.6, cz + uz * 0.5 - ux * 0.3, lit), put(cx + ux, cy + lift * 0.7, cz + uz, lit * 1.2)];
      index.push(q0, q1, q2, q2, q1, q3);
    }
  }
  return grow(p, c, index);
}

function grow(p, c, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  // Pháp tuyến ngửa hết lên trời: bụi cỏ ăn sáng đều như mặt đất, không lốm đốm.
  g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g.setIndex(index);
}

const PLANTS = {
  tuft: () => sward({ n: 34, h: [0.18, 0.5], w: 0.015, reach: 0.5, out: 0.55, drop: 0.12 }, 1),
  tall: () => sward({ n: 24, h: [0.4, 0.85], w: 0.013, reach: 0.38, out: 0.38, drop: 0.08, heads: 1 }, 2),
  fern: () => sward({ n: 13, h: [0.3, 0.5], w: 0.055, reach: 0.12, out: 1.5, drop: 0.5 }, 3),
  bush: () => shrub({ n: 17, h: [0.25, 0.6], leaf: 0.085, stems: 8 }, 4),
  thorn: () => shrub({ n: 17, h: [0.3, 0.7], leaf: 0.13, stems: 4 }, 5),
  mat: () => shrub({ n: 15, h: [0.05, 0.16], leaf: 0.14 }, 6),
};

/** Cỏ đung đưa theo gió và rạp ra khi người chơi lội qua. */
export function plantMaterial(uniforms) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => 'plant';
  m.onBeforeCompile = (s) => {
    for (const k of ['uTime', 'uBake', 'uSpan', 'uFocus']) s.uniforms[k] = uniforms[k];
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec3 uFocus; varying vec3 vWorld;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWorld = (instanceMatrix * vec4(position, 1.0)).xyz;
        vec3 root = instanceMatrix[3].xyz; float gust = uTime * 1.3 + root.x * 0.35 + root.z * 0.5;
        vec2 away = vWorld.xz - uFocus.xz, bend = vec2(sin(gust) + 0.4 * sin(gust * 2.7 + position.x * 6.0), 0.6 * cos(gust * 0.8 + 1.0)) * 0.13;
        bend += away / max(length(away), 0.05) * 0.75 * smoothstep(1.25, 0.2, length(away));
        transformed += transpose(mat3(instanceMatrix)) * vec3(bend.x, -0.35 * length(bend), bend.y) / dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz) * vWorld.y;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld; uniform sampler2D uBake; uniform float uSpan;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);') // mặt sau lá không lật pháp tuyến
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * texture2D(uBake, vWorld.xz / uSpan).rgb;');
  };
  return m;
}

/** Thảm thực vật thấp theo `biome.plants` [[loại, màu, cỡ], ...] và `biome.lush`: mọc thành cụm quanh chân vật cản, men mép vách và theo mảng ẩm; chừa đường mòn, bãi quái, vòng tế và mặt băng. */
export function meadow(scene, d, uniforms) {
  const rng = makeRng(d.start.cx * 977 + d.start.cz * 31 + 5), beds = new Map(), half = CELL / 2;
  const open = (x, z) => {
    if (cellAt(d, toCell(x), toCell(z)) !== 1 || d.slick?.(x, z) || d.exits.some((e) => Math.hypot(toWorld(e.x) - x, toWorld(e.z) - z) < 3.5)) return 0;
    if (d.arena && Math.hypot(d.arena.x - x, d.arena.z - z) < d.arena.radius) return 0;
    if (d.sigils.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 0.6)) return 0;
    const inside = Math.max(0, ...d.rooms.map((r) => Math.min(x - r.x * CELL, z - r.z * CELL, (r.x + r.w) * CELL - x, (r.z + r.h) * CELL - z)));
    return smooth(1.9, 3.4, d.trailAt(x, z)) * (1 - 0.9 * smooth(0.5, 3, inside));
  };
  const plant = (x, z, k) => {
    const { plants } = d.theme.biomes[d.biomeAt(x, z)];
    // Mỗi mảng đất một loài chủ đạo, lác đác loài khác chen vào.
    const wave = 0.5 + 0.5 * Math.sin(x * 0.21 + 2 * Math.sin(z * 0.13)) * Math.sin(z * 0.24 + 1.3), i = Math.min(plants.length - 1, Math.floor(wave * plants.length));
    const [kind, color, size = 1] = rng.chance(0.75) ? plants[i] : rng.pick(plants), bed = beds.get(kind) ?? beds.set(kind, []).get(kind);
    bed.push({ x, z, s: size * k * rng.range(0.75, 1.25), color: tone(color, rng.range(0.45, 0.95)) });
  };
  for (let cz = 0; cz < d.size; cz++) for (let cx = 0; cx < d.size; cx++) {
    if (cellAt(d, cx, cz) !== 1) continue;
    const wx = toWorld(cx), wz = toWorld(cz), { lush } = d.theme.biomes[d.biomeAt(wx, wz)];
    const damp = smooth(0.05, 0.6, Math.sin(wx * 0.33 + 1.6 * Math.sin(wz * 0.19)) * Math.sin(wz * 0.29 + 1.1 * Math.sin(wx * 0.23)));
    // Sát vách và sát chân vật cản luôn rậm hơn chỗ trống.
    const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([i, j]) => cellAt(d, cx + i, cz + j) !== 1);
    for (let i = 0; i < 7; i++) {
      const x = wx + rng.range(-1, 1), z = wz + rng.range(-1, 1);
      if (rng.chance(lush * (0.03 + 0.97 * damp) * open(x, z))) plant(x, z, 0.7 + 0.5 * damp);
    }
    for (const [i, j] of side) for (let n = 0; n < 3; n++) {
      const t = rng.range(-1, 1), x = wx + i * half * rng.range(0.55, 0.95) + j * t, z = wz + j * half * rng.range(0.55, 0.95) + i * t;
      if (rng.chance((0.3 + lush * 0.7) * open(x, z))) plant(x, z, 0.95);
    }
  }
  const m = plantMaterial(uniforms), pose = new THREE.Object3D(), color = new THREE.Color();
  for (const [kind, list] of beds) {
    const mesh = new THREE.InstancedMesh(PLANTS[kind](), m, list.length);
    list.forEach((o, i) => {
      pose.position.set(o.x, 0, o.z);
      pose.rotation.y = i * 2.4;
      pose.scale.setScalar(o.s);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
      mesh.setColorAt(i, color.setRGB(...o.color));
    });
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    tend(mesh, uniforms);
    m.addEventListener('dispose', () => mesh.dispose());
    scene.add(mesh);
  }
}
