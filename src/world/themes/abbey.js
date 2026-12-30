import * as THREE from 'three';
import { DARK, IRON, SHAPE, flat } from '../props.js';
import { GOLD, OAK, SPIRE, sub, tone } from '../townProps.js';
import { baked, grass, limb, meadow, pose } from '../wildProps.js';

// Tu Viện Đổ Nát: phế tích lộ thiên trong ánh nến trắng ngà, bóng xám tím; khác hẳn đêm lam của Hoang Dã. Vật trong bãi xây thấp và thẳng hàng; phần cao vút chỉ đứng trên vách xa camera để không che người.
const LIME = [1.36, 1.24, 1.08], VERDIGRIS = [0.5, 0.86, 0.72], WAX = [2.6, 2.3, 1.8], EARTH = [0.24, 0.29, 0.2];
const GLASS = [[0.07, 0.2, 0.8], [0.07, 0.2, 0.8], [0.12, 0.34, 0.75], [0.5, 0.32, 0.08], [0.05, 0.36, 0.3]]; // không dùng đỏ, để dành cho vùng cảnh báo
const GHOST = 0xffdca8;

const DRUM = flat(new THREE.CylinderGeometry(1, 1, 1, 10));
const lathe = (points) => flat(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 18));
const BELL = lathe([[1.12, 0], [1.05, 0.14], [0.84, 0.5], [0.7, 1.05], [0.6, 1.4], [0.34, 1.62], [0, 1.68]]);
const BELL_IN = lathe([[0, 1.5], [0.56, 1.3], [0.76, 0.5], [1.12, 0]]);

// Đai chuông phải rỗng, đĩa đặc sẽ bịt miệng chuông.
const BANDS = [lathe([[1.06, 0.2], [1.02, 0.3]]), lathe([[0.75, 1.02], [0.73, 1.12]])];

const LIFT = new THREE.Matrix4();
/** Như `sub` nhưng có nâng độ cao. */
const raise = (b, rng, extra, x, y, z, draw) => sub(b, extra, x, z, 0, () => {
  for (const k of [b, extra.glow]) k.frame.multiply(LIFT.makeTranslation(0, y, 0));
  draw();
});

function candle(b, rng, extra, x, y, z, h) {
  b.add(SHAPE.stick, [x, y + h / 2, z], [0.05, h, 0.05], WAX, null, false);
  const p = new THREE.Vector3(x, y + h + 0.02, z).applyMatrix4(b.frame);
  extra.flames.push({ x: p.x, y: p.y, z: p.z, scale: 0.2, phase: rng.range(0, 6.28) });
}

/** Khung vòm nhọn rỗng trên mặt z = 0; `ribs` số thanh còn lại ở nửa phải, đủ là 4. */
function lancet(b, x, y, w, spring, t, color, ribs = 4) {
  for (const s of [-1, 1]) {
    b.add(SHAPE.box, [x + s * (w + t) / 2, y + spring / 2, 0], [t, spring, t * 1.5], color);
    for (let i = 0; i < (s < 0 ? 4 : ribs); i++) {
      const a = ((i + 0.5) / 4) * (Math.PI / 3), r = w + t / 2;
      b.add(SHAPE.box, [x + s * (Math.cos(a) * r - w / 2), y + spring + Math.sin(a) * r, 0], [t, (r * Math.PI) / 12 + 0.04, t * 1.5], color, [0, 0, s * a], false);
    }
  }
}

/** Tường đá xếp hàng dọc trục x; `height(x)` cho đỉnh gãy, `open(x, y)` chừa lỗ cửa. */
function masonry(b, rng, len, thick, height, open = () => false) {
  const n = Math.round(len / 0.7), wide = len / n;
  for (let r = 0; r < 20; r++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * wide - len / 2, y = 0.2 + r * 0.4;
    if (y + 0.2 > height(x) || open(x, y)) continue;
    b.add(SHAPE.box, [x, y, rng.range(-0.03, 0.03)], [wide * (r % 2 ? 0.97 : 0.9), 0.39, thick], tone(LIME, rng.range(0.66, 0.92)));
  }
}

function shards(b, rng, extra, x, y, w, h, n) {
  for (let i = 0; i < n; i++) extra.glow.add(SHAPE.box, [x + rng.range(-0.5, 0.5) * w, y + rng.range(-0.5, 0.5) * h, 0], [rng.range(0.12, 0.24), rng.range(0.14, 0.3), 0.02], tone(rng.pick(GLASS), rng.range(0.4, 0.9)), [0, 0, rng.range(-0.5, 0.5)], false);
}

function slabs(b, rng, n, reach) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + rng.range(-0.5, 0.5), r = reach * rng.range(0.5, 1), s = rng.range(0.28, 0.6);
    b.add(SHAPE.box, [Math.cos(a) * r, 0.05, Math.sin(a) * r], [s, 0.11, s * rng.range(0.6, 1)], tone(LIME, rng.range(0.55, 0.85)), [rng.range(-0.16, 0.16), a, rng.range(-0.16, 0.16)], false);
  }
}

/** Hồi lang: ba nhịp vòm nhọn trên bệ thấp, nhìn xuyên qua được. */
function arcade(b, rng, extra) {
  b.add(SHAPE.box, [0, 0.2, 0], [5.7, 0.4, 0.9], tone(LIME, 0.7));
  const broken = rng.int(0, 2);
  for (let i = 0; i < 4; i++) {
    const x = -2.4 + i * 1.6;
    for (const z of [-0.2, 0.2]) b.add(SHAPE.stick, [x, 0.8, z], [0.09, 0.86, 0.09], LIME, null, false);
    b.add(SHAPE.box, [x, 0.45, 0], [0.42, 0.12, 0.7], LIME).add(SHAPE.box, [x, 1.28, 0], [0.46, 0.14, 0.72], tone(LIME, 0.85), null, false);
  }
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) for (let k = 0; k < (i !== broken ? 4 : s < 0 ? 2 : 1); k++) {
    const a = ((k + 0.5) / 4) * (Math.PI / 3), r = 1.27;
    b.add(SHAPE.box, [-1.6 + i * 1.6 + s * (Math.cos(a) * r - 0.6), 1.33 + Math.sin(a) * r * 0.86, 0], [0.2, 0.38, 0.42], tone(LIME, rng.range(0.8, 1)), [0, 0, s * a], false);
  }
  sub(b, extra, -1.6 + broken * 1.6, 0.65, 0, () => slabs(b, rng, 4, 0.4));
}

/** Tường gãy thoai thoải với một ô cửa sổ thủng. */
function wall(b, rng, extra) {
  const s = rng.pick([-1, 1]), jag = rng.range(0, 6);
  masonry(b, rng, 5.6, 0.6, (x) => Math.min(2.45, 1.75 + s * x * 0.32 + 0.35 * Math.sin(x * 3 + jag)), (x, y) => Math.abs(x - s * 1.4) < 0.5 && y > 0.7 && y < 1.9);
  b.add(SHAPE.taper, [s * 2.55, 0.9, 0.4], [0.6, 1.8, 0.7], tone(LIME, 0.75));
  sub(b, extra, -s * 1.8, 0.6, 0, () => slabs(b, rng, 5, 0.5));
}

function column(b, rng) {
  const n = rng.int(2, 5), c = tone(LIME, rng.range(0.85, 1.05));
  b.add(SHAPE.box, [0, 0.14, 0], [1.3, 0.28, 1.3], tone(LIME, 0.65)).add(DRUM, [0, 0.38, 0], [0.5, 0.2, 0.5], c);
  for (let i = 0; i < n; i++) b.add(DRUM, [rng.range(-0.03, 0.03), 0.72 + i * 0.5, rng.range(-0.03, 0.03)], [0.35, 0.48, 0.35], tone(c, rng.range(0.85, 1.05)), [0, i, 0]);
  b.add(SHAPE.rocks[n % 3], [0, 0.48 + n * 0.5, 0], [0.32, 0.18, 0.32], c, [0.2, n, 0.1], false);
  slabs(b, rng, 2, 0.75);
}

function fallen(b, rng) {
  let x = -2.4;
  for (let i = 0; i < 5; i++) {
    const len = rng.range(0.7, 1), z = rng.range(-0.18, 0.18);
    b.add(DRUM, [x + len / 2, 0.4, z], [0.42, len * 0.95, 0.42], tone(LIME, rng.range(0.7, 1)), [0, rng.range(-0.14, 0.14), Math.PI / 2]);
    x += len + rng.range(0.02, 0.14);
  }
  b.add(SHAPE.taper, [-2.62, 0.44, 0], [0.86, 0.4, 0.86], tone(LIME, 0.8), [0, 0, 1.4]);
}

/** Thiên thần quỳ gục trên bệ, cánh khép. */
function angel(b, rng, extra) {
  const c = tone(LIME, 1.15), yaw = rng.pick([0, Math.PI / 2]);
  b.add(SHAPE.box, [0, 0.12, 0], [1.5, 0.24, 1.5], tone(LIME, 0.6)).add(SHAPE.box, [0, 0.5, 0], [1.1, 0.56, 1.1], tone(LIME, 0.8)).add(SHAPE.box, [0, 0.82, 0], [1.24, 0.1, 1.24], c, null, false);
  sub(b, extra, 0, 0, yaw, () => {
    b.add(SHAPE.cone, [0, 1.08, 0.02], [0.44, 0.46, 0.48], c, null, false).add(SHAPE.cone, [0, 1.5, 0], [0.29, 0.6, 0.23], c, [0.28, 0, 0], false).add(SHAPE.ball, [0, 1.76, 0.08], [0.32, 0.13, 0.19], c, null, false);
    if (rng.chance(0.7)) b.add(SHAPE.ball, [0, 1.92, 0.24], [0.15, 0.18, 0.16], c, [0.5, 0, 0], false);
    for (const s of [-1, 1]) {
      b.add(SHAPE.stick, [s * 0.2, 1.56, 0.3], [0.065, 0.46, 0.065], c, [1.0, 0, s * 0.5], false);
      for (let i = 0; i < 4; i++) b.add(SHAPE.taper, [s * (0.13 + i * 0.12), 1.7 - i * 0.1, -0.2 - i * 0.025], [0.22, 1.25 - i * 0.2, 0.09], tone(c, 0.95 - i * 0.07), [Math.PI - 0.1, 0, s * (0.04 + i * 0.05)], false);
    }
  });
}

function pew(b, rng) {
  const c = tone(OAK, 0.8), tilt = rng.chance(0.4) ? 0.12 : 0;
  for (const z of [-0.5, 0.55]) {
    const x = rng.range(-0.15, 0.15), len = rng.range(2.3, 3.2), rot = [0, rng.range(-0.12, 0.12), z > 0 ? tilt : 0];
    b.add(SHAPE.box, [x, 0.46, z], [len, 0.08, 0.42], tone(c, 1.2), rot).add(SHAPE.box, [x, 0.8, z - 0.24], [len, 0.42, 0.07], c, rot);
    for (const s of [-1, 1]) b.add(SHAPE.box, [x + s * len / 2, 0.5, z - 0.03], [0.1, 1, 0.56], tone(c, 0.8), rot);
  }
}

// Builder chỉ nhận góc theo thứ tự XYZ, nên đổi sẵn từ YXZ.
const TIPPED = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.45, Math.PI / 4, 0, 'YXZ'))).toArray().slice(0, 3);
/** Quả chuông rơi nằm nghiêng trên nền vỡ, miệng quay về camera. */
function bell(b, rng, extra) {
  const at = (y, r = 0) => [0.62 - Math.SQRT1_2 * y * 0.95, 1.08 + y * 0.12 + r, 0.62 - Math.SQRT1_2 * y * 0.95];
  b.add(SHAPE.box, [0, 0.1, 0], [3.5, 0.2, 3.5], tone(LIME, 0.6));
  b.add(BELL, at(0), [1, 1, 1], VERDIGRIS, TIPPED).add(BELL_IN, at(0), [0.97, 1, 0.97], [0.07, 0.09, 0.09], TIPPED, false);
  for (const band of BANDS) b.add(band, at(0), [1, 1, 1], tone(VERDIGRIS, 1.4), TIPPED);
  b.add(SHAPE.ball, at(-0.12, -0.5), [0.2, 0.2, 0.2], IRON, null, false);
  // Xà treo gãy và chân tháp chuông.
  b.add(SHAPE.box, [-0.9, 0.4, 1.1], [0.26, 0.26, 2.2], OAK, [0.12, 0.5, 0.2]);
  for (const [x, z, h] of [[-1.45, -1.45, 2.2], [1.45, -1.45, 1.2], [-1.45, 1.45, 0.7]]) for (let y = 0.4; y < h; y += 0.4) b.add(SHAPE.box, [x, y, z], [0.68, 0.39, 0.68], tone(LIME, rng.range(0.7, 0.95)), [0, rng.range(-0.05, 0.05), 0]);
  sub(b, extra, 1.1, 1.2, 0, () => slabs(b, rng, 5, 0.6));
}

/** Góc hậu cung còn hai bức tường với cửa kính vỡ, mở về phía camera. */
function apse(b, rng, extra) {
  b.add(SHAPE.box, [0, 0.07, 0], [3.8, 0.14, 3.8], tone(LIME, 0.62));
  for (const yaw of [0, Math.PI / 2]) sub(b, extra, yaw ? -1.5 : 0.15, yaw ? -0.15 : -1.5, yaw, () => {
    const s = yaw ? 1 : -1;
    masonry(b, rng, 3.3, 0.55, (x) => 2.42 - Math.max(0, -s * -x - 0.7) * 0.9, (x, y) => Math.abs(x) < 0.7 && y > 0.7);
    lancet(b, 0, 0.75, 0.86, 0.72, 0.15, tone(LIME, 1.1));
    b.add(SHAPE.box, [0, 1.4, 0], [0.05, 1.3, 0.06], DARK, null, false);
    shards(b, rng, extra, 0, 1.3, 0.66, 0.9, 11);
  });
  raise(b, rng, extra, -0.6, 0.14, -0.6, () => { for (let i = 0; i < 6; i++) candle(b, rng, extra, Math.cos(i * 2.4) * 0.12 * i ** 0.6, 0, Math.sin(i * 2.4) * 0.12 * i ** 0.6, rng.range(0.15, 0.45)); });
  sub(b, extra, 1, 0.9, 0, () => slabs(b, rng, 4, 0.6));
}

/** Bàn thờ chính: ba bậc, mặt đá nứt đôi, bộ ba khung thánh còn ánh kính. */
function altar(b, rng, extra) {
  for (let i = 0; i < 3; i++) b.add(SHAPE.box, [0, 0.1 + i * 0.2, -i * 0.15], [3.8 - i * 0.6, 0.2, 3.6 - i * 0.6], tone(LIME, 0.6 + i * 0.12));
  b.add(SHAPE.box, [0, 0.95, -0.2], [1.8, 0.7, 0.8], LIME);
  for (const s of [-1, 1]) b.add(SHAPE.box, [s * 0.52, 1.34, -0.2], [1.02, 0.12, 1], tone(LIME, 1.15), [0, 0, s * 0.05], false);
  sub(b, extra, 0, -1.0, 0, () => {
    for (const [x, w, h] of [[-0.85, 0.5, 0.6], [0, 0.62, 0.68], [0.85, 0.5, 0.6]]) {
      lancet(b, x, 0.6, w, h + 0.35, 0.1, tone(GOLD, 0.45), x > 0.5 ? 2 : 4);
      shards(b, rng, extra, x, 1.25, w * 0.7, 0.8, 7);
    }
  });
  raise(b, rng, extra, 0, 1.4, -0.2, () => { for (const x of [-0.8, -0.6, 0.55, 0.78]) candle(b, rng, extra, x, 0, rng.range(-0.2, 0.2), rng.range(0.15, 0.45)); });
}

function candelabra(b, rng, extra) {
  const c = tone(IRON, 1.6);
  b.add(DRUM, [0, 0.08, 0], [0.5, 0.16, 0.5], DARK).add(SHAPE.stick, [0, 0.85, 0], [0.05, 1.5, 0.05], c).add(DRUM, [0, 1.2, 0], [0.5, 0.05, 0.5], c, null, false).add(DRUM, [0, 1.62, 0], [0.24, 0.05, 0.24], c, null, false);
  for (let i = 0; i < 7; i++) candle(b, rng, extra, Math.cos(i * 0.9) * 0.42, 1.22, Math.sin(i * 0.9) * 0.42, rng.range(0.12, 0.3));
  for (let i = 0; i < 3; i++) candle(b, rng, extra, Math.cos(i * 2.1) * 0.15, 1.64, Math.sin(i * 2.1) * 0.15, rng.range(0.15, 0.32));
}

function candlebank(b, rng, extra) {
  for (let i = 0; i < 3; i++) b.add(SHAPE.box, [0, 0.15 + i * 0.28, -i * 0.2], [1.6 - i * 0.2, 0.3, 1.2 - i * 0.4], tone(LIME, 0.65 + i * 0.12));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) if (rng.chance(0.8)) candle(b, rng, extra, (i - 2) * 0.28 + rng.range(-0.06, 0.06), 0.3 + r * 0.28, 0.42 - r * 0.36, rng.range(0.1, 0.36));
}

/** Thánh tích: mảnh pha lê lạnh trong lồng sắt. */
function relic(b, rng, extra) {
  b.add(SHAPE.box, [0, 0.12, 0], [1.3, 0.24, 1.3], tone(LIME, 0.6)).add(SHAPE.taper, [0, 0.55, 0], [0.8, 0.66, 0.8], LIME).add(SHAPE.box, [0, 0.93, 0], [0.86, 0.1, 0.86], tone(LIME, 1.1), null, false);
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(SHAPE.box, [x * 0.32, 1.35, z * 0.32], [0.05, 0.8, 0.05], tone(GOLD, 0.5), null, false);
  b.add(SPIRE, [0, 1.95, 0], [0.5, 0.42, 0.5], tone(GOLD, 0.4), null, false);
  extra.glow.add(SPIRE, [0, 1.48, 0], [0.17, 0.4, 0.17], [0.75, 1.35, 2.6], null, false).add(SPIRE, [0, 1.16, 0], [0.17, 0.26, 0.17], [0.5, 1, 2.3], [Math.PI, 0, 0], false);
}

/** Bóng tu viện trên vách: tường cửa sổ cao, nhịp cột hoặc tháp nhọn, luôn quay mặt về camera. */
function skyline(b, rng) {
  const [x, y, z] = b.frame.elements.slice(12), kind = rng.int(0, 2), c = tone(LIME, 0.72);
  b.at(x, y - 0.6, z, Math.PI / 4 + rng.range(-0.12, 0.12));
  if (b.prop(['da_cua', 'da_tru1', 'da_tru0'][kind], [0, 0, 0], 0, [1, 1, 1], tone(LIME, 1.15))) {
    b.prop('cliff_block3', [0, 0.25, 0.1], 0, [kind ? 0.8 : 1.5, 1.2, 1], tone(LIME, 0.85)); // móng ăn vào vách, không hở chân chỗ dốc
    return;
  }
  // Móng cắm sâu vào sườn vách để không hở chân chỗ dốc.
  if (kind === 1) for (const s of [-1, 1]) b.add(DRUM, [s * 1.1, -2, 0], [0.55, 4.2, 0.55], c, null, false);
  else b.add(SHAPE.box, [0, -1.8, 0], [kind ? 2 : 3.4, 3.8, kind ? 2 : 0.8], c, null, false);
  if (kind === 0) {
    lancet(b, 0, 1, 1.5, 2.6, 0.32, c, rng.int(1, 4));
    b.add(SHAPE.box, [0, 2.4, 0], [0.12, 3.2, 0.14], c, null, false).add(SHAPE.box, [0, 0.6, 0], [3.4, 1.2, 0.8], c);
    for (const s of [-1, 1]) for (let i = 0, n = s < 0 ? 8 : rng.int(3, 7); i < n; i++) b.add(SHAPE.box, [s * 1.45, 1.4 + i * 0.52, 0], [0.8, 0.5, 0.7], tone(c, rng.range(0.8, 1.15)));
  } else if (kind === 1) {
    for (const s of [-1, 1]) for (let i = 0, n = s < 0 ? 5 : rng.int(2, 5); i < n; i++) b.add(DRUM, [s * 1.1, 0.5 + i * 0.95, 0], [0.42, 0.93, 0.42], tone(c, rng.range(0.85, 1.15)));
    b.add(SHAPE.box, [-1.1, 5, 0], [1.2, 0.35, 1], c, null, false);
  } else {
    b.add(SHAPE.taper, [0, 1.6, 0], [1.5, 3.2, 1.5], c).add(SHAPE.box, [0, 3.3, 0], [1.3, 0.25, 1.3], tone(c, 1.2), null, false).add(SHAPE.box, [0, 4, 0], [0.8, 1.3, 0.8], c, null, false).add(SPIRE, [0, 5.7, 0], [0.62, 2.2, 0.62], tone(c, 0.8), null, false);
  }
}

// Mảng gạch bong lộ đất, cỏ mọc giữa; mặt đất phải thấp hơn vùng cảnh báo (y = 0.07).
function patch(b, rng) {
  for (let i = 0; i < 5; i++) b.add(DRUM, [rng.range(-0.75, 0.75), 0.01 + i * 0.003, rng.range(-0.75, 0.75)], [rng.range(0.25, 0.8), 0.03, rng.range(0.2, 0.55)], tone(EARTH, rng.range(0.8, 1.1)), [0, rng.range(0, 6), 0], false);
  slabs(b, rng, 3, 1.1);
  for (let i = 0; i < 2; i++) grass(b, rng, [0.6, 0.86, 0.46]);
}

/** Pha lê lạnh trên bệ con: đèn của cổng tu viện. */
function wisp(b, extra, x, y, z) {
  b.add(SHAPE.taper, [x, y - 0.32, z], [0.34, 0.24, 0.34], tone(LIME, 0.9), [Math.PI, 0, 0], false).add(DRUM, [x, y - 0.18, z], [0.2, 0.05, 0.2], tone(GOLD, 0.5), null, false);
  extra.glow.add(SPIRE, [x, y + 0.08, z], [0.1, 0.3, 0.1], [0.9, 1.6, 3], null, false).add(SPIRE, [x, y - 0.12, z], [0.1, 0.14, 0.1], [0.6, 1.2, 2.6], [Math.PI, 0, 0], false);
}

/** Một bên cổng: trụ đá xếp có cột con và tượng trong hốc, cuốn nhọn hai lớp; bên phải đã gãy. */
function archGate(b, rng, extra, { side: s }) {
  const whole = s < 0, H = whole ? 4.9 : 3.5, X = s * 0.45, c = tone(LIME, 0.95);
  b.add(SHAPE.box, [X, 0.22, 0], [2.7, 0.44, 2.3], tone(LIME, 0.6)).add(SHAPE.box, [X, 0.54, 0], [2.4, 0.22, 2.0], tone(LIME, 0.78));
  sub(b, extra, X, 0, 0, () => {
    for (let r = 0; r < 14; r++) for (let i = 0; i < 3; i++) {
      const y = 0.85 + r * 0.42, w = 0.66, x = (i - 1) * w + (r % 2 ? 0.08 : -0.08);
      if (y > H + (whole ? 0.2 : (i - 1) * s * 0.7 + rng.range(-0.3, 0.3))) continue;
      b.add(SHAPE.box, [x, y, rng.range(-0.02, 0.02)], [w * 0.97, 0.4, 1.45], tone(c, rng.range(0.78, 1.04)));
    }
    for (const x of [-1.05, 1.05]) for (const z of [0.72]) { b.add(SHAPE.stick, [x, 0.65 + (H - 1) / 2, z], [0.12, H - 1, 0.12], tone(LIME, 1.1)); b.add(SHAPE.taper, [x, H - 0.35, z], [0.4, 0.28, 0.4], LIME, [Math.PI, 0, 0], false); }
  });
  // Hốc tượng trên mặt trước, vòm nhọn con và cửa kính vỡ phía trên.
  sub(b, extra, X, 0.76, 0, () => {
    b.add(SHAPE.box, [0, 1.75, -0.02], [0.72, 1.7, 0.06], [0.1, 0.11, 0.14], null, false);
    lancet(b, 0, 0.95, 0.72, 1.15, 0.12, tone(LIME, 1.15), whole ? 4 : 3);
    b.add(SHAPE.box, [0, 0.92, 0.12], [1.0, 0.14, 0.4], LIME, null, false).add(SHAPE.cone, [0, 1.42, 0.1], [0.2, 0.9, 0.15], tone(LIME, 1.2), null, false).add(SHAPE.ball, [0, 1.87, 0.1], [0.24, 0.12, 0.14], tone(LIME, 1.2), null, false);
    if (whole) { b.add(SHAPE.ball, [0, 2.06, 0.13], [0.11, 0.14, 0.12], tone(LIME, 1.2), null, false); shards(b, rng, extra, 0, 3.6, 0.7, 0.8, 9); b.add(SHAPE.box, [0, 3.6, -0.02], [1.0, 1.2, 0.05], [0.07, 0.08, 0.12], null, false); lancet(b, 0, 3.0, 0.9, 0.6, 0.11, tone(LIME, 1.1)); }
  });
  // Cuốn nhọn: lớp ngoài dày, gờ trong sáng hơn.
  const w = 3.7;
  for (let i = 0; i < (whole ? 7 : 3); i++) for (const [t, d, k] of [[0.6, 1.2, 0.95], [0.2, 0.7, 1.25]]) {
    const a = ((i + 0.5) / 7) * (Math.PI / 3), r = w + (t > 0.5 ? 0.32 : -0.06);
    b.add(SHAPE.box, [-s * 3 + s * (Math.cos(a) * r - w / 2), 2.8 + Math.sin(a) * r, 0], [t, 0.62, d], tone(c, k * rng.range(0.88, 1.05)), [0, 0, s * a], false);
  }
  if (whole) { b.add(SHAPE.box, [X, H + 0.45, 0], [2.4, 0.26, 1.8], tone(LIME, 0.8), null, false).add(SHAPE.taper, [X, H + 0.9, 0], [1.1, 0.7, 1.1], c, null, false).add(SPIRE, [X, H + 1.6, 0], [0.42, 1.2, 0.42], tone(c, 0.85), null, false); }
  else for (const [x, z, k] of [[1.5, 1.2, 0.5], [0.3, 1.3, 0.38], [1.9, 0.5, 0.42]]) b.add(SHAPE.box, [s * x, k * 0.4, z], [k * 1.4, k, k], tone(c, rng.range(0.7, 0.95)), [0.3, x, 0.2]);
  // Bệ pha lê khớp với đuốc cổng khai trong wild.js: (-s·0,35; 2,5; 1,35).
  b.add(SHAPE.box, [-s * 0.35, 2.12, 1.05], [0.3, 0.18, 0.7], tone(LIME, 0.9), null, false);
  wisp(b, extra, -s * 0.35, 2.55, 1.35);
  sub(b, extra, s * 1.2, 1.15, 0, () => grass(b, rng, [0.6, 0.86, 0.46]));
}

/** Lối đi phụ: khung cửa sổ gothic đứng trơ, một bên cuốn đã rụng. */
function archRing(b, rng, extra) {
  lancet(b, 0, 0.2, 3.35, 2.15, 0.36, tone(LIME, 0.95), 3);
  for (const s of [-1, 1]) {
    b.add(SHAPE.box, [s * 1.86, 0.13, 0], [0.8, 0.26, 0.9], tone(LIME, 0.65)).add(SHAPE.box, [s * 1.86, 2.36, 0], [0.58, 0.16, 0.7], tone(LIME, 1.15), null, false);
    b.add(SHAPE.stick, [s * 1.86, 1.25, 0.32], [0.1, 2.1, 0.1], tone(LIME, 1.15));
  }
  sub(b, extra, 2.1, 0.8, 0, () => slabs(b, rng, 4, 0.4));
}

/** Tháp chuông gãy: ruột tháp phơi ra, quả chuông lớn còn treo nghiêng trên xà, chóp tháp nằm vỡ bên cạnh. */
function belfry(b, rng, extra) {
  const c = tone(LIME, 0.95);
  b.add(SHAPE.box, [0, -0.06, 0.2], [8.6, 0.2, 7.2], tone(LIME, 0.5), null, false).add(SHAPE.box, [0, 0.2, -0.2], [5.4, 0.3, 5.0], tone(LIME, 0.66));
  // Tường hậu cao có cửa sổ kính vỡ, hai tường bên tụt dần về phía người xem.
  sub(b, extra, 0, -2.1, 0, () => {
    masonry(b, rng, 4.9, 0.7, (x) => 5.6 - Math.max(0, x) * 0.8 + 0.3 * Math.sin(x * 4), (x, y) => Math.abs(x) < 0.75 && y > 1.7 && y < 4.3);
    pose(b, extra, [0, 0, 0.12], [0, 0, 0], 1, () => { lancet(b, 0, 1.6, 1.25, 1.5, 0.2, tone(LIME, 1.15)); b.add(SHAPE.box, [0, 2.7, 0], [0.07, 2.2, 0.08], DARK, null, false); shards(b, rng, extra, 0, 2.6, 1.0, 1.6, 24); });
  });
  for (const s of [-1, 1]) sub(b, extra, s * 2.15, -0.1, Math.PI / 2, () => masonry(b, rng, 4.0, 0.62, (x) => (s < 0 ? 4.5 : 3.3) + x * 0.95 + 0.35 * Math.sin(x * 5 + s), (x, y) => Math.abs(x + 0.2) < 0.55 && y > 0.9 && y < 2.3));
  for (const s of [-1, 1]) for (let y = 0.5; y < (s < 0 ? 4.0 : 2.4); y += 0.42) b.add(SHAPE.box, [s * 2.15, y, 1.95], [0.95, 0.4, 0.95], tone(c, rng.range(0.78, 1.02)), [0, rng.range(-0.04, 0.04), 0]);
  // Xà gỗ chéo và quả chuông nghiêng.
  limb(b, [-2.3, 4.1, 1.7], [2.2, 4.35, -1.6], 0.2, tone(OAK, 0.9)); limb(b, [-2.2, 4.0, -1.5], [0.5, 4.15, 0.3], 0.15, tone(OAK, 0.75));
  b.add(SHAPE.box, [-0.05, 3.85, 0.1], [0.5, 0.5, 0.5], IRON, [0, 0.6, 0.1], false);
  pose(b, extra, [0.42, 1.72, 0.75], [0.42, 0, 0.32], 1.18, () => {
    if (b.prop('canh_bell')) return;
    b.add(BELL, [0, 0, 0], [1, 1, 1], VERDIGRIS, null, false).add(BELL_IN, [0, 0, 0], [0.97, 1, 0.97], [0.05, 0.07, 0.08], null, false);
    for (const band of BANDS) b.add(band, [0, 0, 0], [1.01, 1, 1.01], tone(VERDIGRIS, 1.5), null, false);
    b.add(SHAPE.ball, [0, 0.02, 0], [0.2, 0.24, 0.2], IRON, null, false).add(SHAPE.stick, [0, 0.7, 0], [0.04, 1.4, 0.04], IRON, null, false).add(SHAPE.rib, [0, 1.75, 0], [0.24, 0.26, 0.9], tone(IRON, 1.6), null, false);
  });
  limb(b, [1.0, 0.2, 1.8], [0.7, 1.5, 1.1], 0.03, OAK);
  // Chóp tháp rơi nằm bên phải, thánh giá gãy.
  pose(b, extra, [4.0, 0.75, 1.5], [0.15, 0.5, -1.35], 1, () => { b.add(SPIRE, [0, 1.0, 0], [0.95, 3.0, 0.95], tone(LIME, 0.62), null, false).add(SHAPE.box, [0, -0.55, 0], [1.8, 0.3, 1.8], c, null, false).add(SHAPE.box, [0, 2.75, 0], [0.1, 0.8, 0.1], tone(GOLD, 0.6), null, false).add(SHAPE.box, [0, 2.85, 0], [0.5, 0.1, 0.1], tone(GOLD, 0.6), null, false); });
  for (const [x, z, n] of [[-3.4, 1.8, 8], [3.0, 3.0, 9], [-1.2, 3.1, 8], [0.9, 3.5, 6]]) sub(b, extra, x, z, 0, () => slabs(b, rng, n, 0.9));
  for (const [x, z] of [[-3.6, 0.4], [-2.9, 3.0], [1.9, 3.7], [4.2, 2.9]]) sub(b, extra, x, z, 0, () => grass(b, rng, [0.6, 0.86, 0.46]));
  for (let i = 0; i < 16; i++) candle(b, rng, extra, -1.5 + (i % 8) * 0.42 + rng.range(-0.1, 0.1), 0.35, 2.05 + (i >> 3) * 0.28, rng.range(0.12, 0.42));
}

const along = (draw) => (b, rng, extra, o) => (o.h > 1 ? sub(b, extra, 0, 0, Math.PI / 2, () => draw(b, rng, extra)) : draw(b, rng, extra));
const arcades = along(baked(arcade, ['abbey_arcade0', 'abbey_arcade1'], { spin: 0, k: [1, 1] })), walls = along(baked(wall, ['abbey_wall0', 'abbey_wall1'], { spin: 0, k: [1, 1] })), drums = along(baked(fallen, ['abbey_fallen0', 'abbey_fallen1'], { spin: 0.04, k: [0.96, 1] }));
const LAWN = [0.3, 0.42, 0.22], IVY = [0.17, 0.29, 0.15], HAY = [0.46, 0.48, 0.32];
const long = (top) => [{ w: 3, top }, { h: 3, top }]; // cùng vật, nằm theo hai trục
const [arcadeX, arcadeZ] = long(2.5), [wallX, wallZ] = long(2.5), [fallenX, fallenZ] = long(0.95);

export default {
  ground: 'stone',
  path: [1.62, 1.56, 1.42],
  mist: [0.2, 0.17, 0.19, 0.7],
  sea: [[0.036, 0.029, 0.04], [0.17, 0.142, 0.165]],
  shaft: [1, 0.84, 0.6],
  // Trời như có nghìn ngọn nến thắp sau sương: sáng ngà, bóng xám tím. Đèn người chơi dịu để đá không ngả cam như trong Hầm Mộ.
  mood: { fog: 0x201820, density: 0.0095, sky: 0xc4a4a8, ground: 0x50423e, ambient: 1, moon: 0xffd8a4, moonPower: 2.7, lamp: 130 },
  props: {
    arcadeX, arcadeZ, wallX, wallZ, fallenX, fallenZ,
    column: { top: 3.2, slim: true }, angel: { top: 2.45 }, pew: { w: 2, top: 1.3 },
    bell: { w: 2, h: 2, top: 2.45 }, apse: { w: 2, h: 2, top: 2.5 }, altar: { w: 2, h: 2, top: 2.45 },
    candelabra: { top: 2.1, slim: true, lights: [[0, 1.5, 0, 1.2, { flame: false }]] },
    candlebank: { top: 1.3, lights: [[0, 0.9, 0.1, 1.2, { flame: false }]] },
    relic: { top: 2.2, lights: [[0, 1.4, 0, 0.7, { flame: false, halo: false, color: GHOST }]] },
  },
  gate: { post: archGate, ring: archRing, light: { color: GHOST, flame: false } },
  landmark: { r: 4.8, high: 6, draw: belfry, lights: [[0.4, 0.4, 0.8, 1.1, { color: GHOST, flame: false }], [-1.0, 0.5, 2.9, 0.7, { flame: false, halo: false }]] },
  make: {
    arcadeX: arcades, arcadeZ: arcades, wallX: walls, wallZ: walls, fallenX: drums, fallenZ: drums, candelabra, candlebank, relic,
    column: baked(column, ['abbey_column0', 'abbey_column1', 'abbey_column2'], { spin: 0.1 }), angel: baked(angel, ['abbey_angel0', 'abbey_angel1', 'abbey_angel2'], { k: [0.98, 1] }),
    pew: baked(pew, ['abbey_pew0', 'abbey_pew1'], { spin: 0.06 }), bell: baked(bell, ['abbey_bell0'], { spin: 0, k: [1, 1] }),
    apse: baked(apse, ['abbey_apse0'], { spin: 0, k: [1, 1], plus: (b, rng, extra) => raise(b, rng, extra, -0.6, 0.14, -0.6, () => { for (let i = 0; i < 6; i++) candle(b, rng, extra, Math.cos(i * 2.4) * 0.12 * i ** 0.6, 0, Math.sin(i * 2.4) * 0.12 * i ** 0.6, rng.range(0.15, 0.45)); }) }),
    altar: baked(altar, ['abbey_altar0'], { spin: 0, k: [1, 1], plus: (b, rng, extra) => raise(b, rng, extra, 0, 1.36, -0.2, () => { for (const x of [-0.8, -0.6, 0.55, 0.78]) candle(b, rng, extra, x, 0, rng.range(-0.2, 0.2), rng.range(0.15, 0.45)); }) }),
  },
  moss: [0.085, 0.11, 0.05, 0.5],
  pebble: 'abbey_pebble',
  dress: meadow,
  scatter: {
    patch,
    slab: (b, rng) => slabs(b, rng, rng.int(3, 6), 0.8),
    glass: (b, rng, extra) => { for (let i = 0; i < 6; i++) extra.glow.add(SHAPE.box, [rng.range(-0.4, 0.4), 0.03, rng.range(-0.4, 0.4)], [rng.range(0.06, 0.16), 0.015, rng.range(0.05, 0.12)], tone(rng.pick(GLASS), rng.range(0.25, 0.6)), [0, rng.range(0, 6), 0], false); },
  },
  biomes: {
    cloister: {
      names: ['Sân Chuông Câm', 'Vườn Hồi Lang', 'Hiên Khổ Tu', 'Lối Rêu Phong'], label: '#a8c9b4',
      big: ['bell'], fire: 'candelabra', edge: ['arcadeX', 'arcadeZ', 'column', 'column', 'fallenX'], stray: ['arcadeX', 'arcadeZ', 'column', 'column', 'wallX', 'wallZ', 'fallenZ'], density: 0.1,
      soil: [0.8, 0.75, 0.58], cliff: [0.92, 0.82, 0.72], straw: [0.6, 0.86, 0.46],
      lush: 0.5, plants: [['mat', IVY, 1.3], ['tuft', LAWN], ['tall', HAY], ['bush', IVY]],
      litter: 0.44, small: ['patch', 'patch', 'patch', 'slab'], rimChance: 0.12, rim: skyline,
    },
    nave: {
      names: ['Nhà Nguyện Sập', 'Hàng Ghế Vắng', 'Gác Kính Vỡ', 'Bục Giảng Câm'], label: '#efdcb8',
      big: ['apse'], fire: 'candlebank', edge: ['pew', 'pew', 'column', 'column', 'fallenX', 'fallenZ'], stray: ['column', 'column', 'wallX', 'wallZ', 'fallenX', 'pew', 'angel'], density: 0.1,
      soil: [0.94, 0.8, 0.7], cliff: [1, 0.88, 0.78], straw: [0.56, 0.52, 0.44],
      lush: 0.36, plants: [['tuft', LAWN], ['mat', IVY, 1.2], ['tall', HAY]],
      litter: 0.46, small: ['slab', 'slab', 'patch', 'patch', 'patch', 'glass', 'candles'], rimChance: 0.16, rim: skyline,
    },
    sanctum: {
      names: ['Điện Thánh Lạnh', 'Bàn Thờ Cuối', 'Sân Thiên Thần Gục', 'Kho Thánh Tích'], label: '#d9c2e0',
      big: ['altar', 'apse'], fire: 'relic', edge: ['angel', 'angel', 'column', 'column', 'wallX'], stray: ['angel', 'column', 'column', 'wallX', 'wallZ', 'arcadeX', 'fallenZ'], density: 0.1,
      soil: [0.72, 0.56, 0.56], cliff: [0.9, 0.75, 0.76], straw: [0.5, 0.45, 0.46],
      lush: 0.3, plants: [['mat', [0.18, 0.27, 0.24], 1.2], ['tuft', [0.32, 0.4, 0.36]], ['thorn', [0.2, 0.2, 0.22]]],
      litter: 0.36, small: ['slab', 'slab', 'patch', 'patch', 'glass', 'candles', 'bones'], rimChance: 0.2, rim: skyline,
    },
  },
};
