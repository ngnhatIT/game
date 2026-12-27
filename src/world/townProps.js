import * as THREE from 'three';
import { DARK, DECOR, EMBER, IRON, SHAPE, STONE, WOOD, flat, skull } from './props.js';

// Đồ vật của thành. Mỗi hàm nhận (b, rng, extra, o): b và extra.cloth, extra.glow đã đặt gốc ở tâm vật.

export const PRISM = (() => {
  const g = new THREE.BufferGeometry(), a = [-0.5, 0, 0.5], b = [0.5, 0, 0.5], c = [0, 1, 0.5], d = [-0.5, 0, -0.5], e = [0.5, 0, -0.5], f = [0, 1, -0.5];
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, e, d, f, b, e, f, b, f, c, d, a, c, d, c, f].flat(), 3));
  return flat(g);
})();
export const SPIRE = flat(new THREE.ConeGeometry(1, 1, 8));
const TOWER = flat(new THREE.CylinderGeometry(1, 1, 1, 8));

export const OAK = [0.62, 0.38, 0.22], PLANK = [0.85, 0.56, 0.33], STEEL = [1.5, 1.6, 1.75], GOLD = [2.2, 1.45, 0.5], ROPE = [1.3, 1.0, 0.62];
const PLASTER = [[1.75, 1.42, 1.02], [1.5, 1.08, 0.78], [1.45, 1.34, 1.14]], SLATE = [[0.62, 0.58, 0.72], [0.95, 0.46, 0.32], [0.5, 0.6, 0.62]];
const E = Math.PI / 2;
const HUES = [[1.06, 1, 0.94], [1, 0.95, 0.9], [0.92, 0.97, 1.02]]; // nhuộm nhẹ nhà nướng sẵn để hai nhà cùng lưới không giống hệt
const PANE = [2.6, 1.2, 0.36], CLARET = [0.34, 0.035, 0.03], CREAM = [0.55, 0.45, 0.31], VIOLET = [0.17, 0.05, 0.27], GILT = [0.6, 0.36, 0.1];
export const tone = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const T = new THREE.Matrix4(), V = [0, 1, 2, 3].map(() => new THREE.Vector3());

/** Vẽ trong hệ tọa độ con đặt tại (x, z), quay yaw; áp cho cả ba bộ gom hình. */
export function sub(b, extra, x, z, yaw, draw) {
  const all = [b, extra.cloth, extra.glow], saved = all.map((k) => k.frame.clone());
  T.makeRotationY(yaw).setPosition(x, 0, z);
  const local = T.clone();
  for (const k of all) k.frame.multiply(local);
  draw();
  all.forEach((k, i) => k.frame.copy(saved[i]));
}

/** Tấm vải nu x nv ô; point(u, v) trả [x, y, z, độ tự do theo gió, màu]. */
export function sheet(cloth, nu, nv, point) {
  const at = (i, j) => point(i / nu, j / nv), place = (v, p) => v.set(p[0], p[1], p[2]).applyMatrix4(cloth.frame);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const q = [at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1)];
    q.forEach((p, k) => place(V[k], p));
    const e1 = V[2].clone().sub(V[1]), e2 = V[3].clone().sub(V[0]), n = e2.cross(e1).normalize();
    const color = point((i + 0.5) / nu, (j + 0.5) / nv)[4], first = cloth.p.length / 3;
    q.forEach((p, k) => cloth.vertex(V[k].x, V[k].y, V[k].z, n.x, n.y, n.z, 0, p[3], ...color));
    cloth.i.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  }
}

const archHalf = (w, y) => Math.sqrt(Math.max(w * w - y * y, 0)) - w / 2;

/** Vòm nhọn gothic trên mặt phẳng z=0: khung đá, và ô sáng hoặc cánh cửa bên trong. */
function arch(b, x, y, w, h, frame, fill, z = 0, thick = 0.16) {
  const spring = h - w * 0.866;
  for (const s of [-1, 1]) {
    b.add(SHAPE.box, [x + s * (w / 2 + thick / 2), y + spring / 2, z], [thick, spring, thick * 1.5], frame, null, false);
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) / 4) * Math.PI / 3, r = w + thick / 2;
      b.add(SHAPE.box, [x + s * (Math.cos(a) * r - w / 2), y + spring + Math.sin(a) * r, z], [thick, (r * Math.PI) / 12 + 0.03, thick * 1.5], frame, [0, 0, s * a], false);
    }
  }
  fill(x, y + spring / 2, w, spring);
  for (let i = 0; i < 5; i++) {
    const lo = (i / 5) * w * 0.866;
    fill(x, y + spring + lo + w * 0.0866, archHalf(w, lo) * 2, w * 0.1732 + 0.002);
  }
}

function lancet(b, extra, x, y, w, h, color = PANE, frame = STONE) {
  arch(b, x, y, w, h, frame, (px, py, sx, sy) => extra.glow.add(SHAPE.box, [px, py, 0.01], [sx, sy, 0.02], color, null, false));
  b.add(SHAPE.box, [x, y + h * 0.46, 0.04], [0.05, h * 0.9, 0.05], IRON, null, false)
    .add(SHAPE.box, [x, y + h * 0.36, 0.04], [w, 0.05, 0.05], IRON, null, false)
    .add(SHAPE.box, [x, y - 0.07, 0.07], [w + 0.45, 0.14, 0.3], frame, null, false);
}

function squareWindow(b, extra, x, y, w, h, lit) {
  if (lit) extra.glow.add(SHAPE.box, [x, y, 0.02], [w, h, 0.02], PANE, null, false);
  else b.add(SHAPE.box, [x, y, 0.02], [w, h, 0.02], [0.12, 0.12, 0.17], null, false);
  for (const k of [-0.5, 0, 0.5]) {
    b.add(SHAPE.box, [x + k * w, y, 0.05], [k ? 0.11 : 0.05, h + 0.12, 0.09], OAK, null, false)
      .add(SHAPE.box, [x, y + k * h, 0.05], [w + 0.12, k ? 0.11 : 0.05, 0.09], OAK, null, false);
  }
  for (const s of [-1, 1]) b.add(SHAPE.box, [x + s * (w / 2 + 0.24), y, 0.1], [0.36, h + 0.08, 0.05], tone(CLARET, 2.2), [0, s * -0.25, 0], false);
}

function door(b, x, w, h, frame) {
  arch(b, x, 0, w, h, frame, (px, py, sx, sy) => b.add(SHAPE.box, [px, py, 0.02], [sx, sy, 0.06], tone(OAK, 0.8), null, false), 0.05, 0.22);
  for (let i = 1; i < 4; i++) b.add(SHAPE.box, [x + (i / 4 - 0.5) * w, h * 0.42, 0.06], [0.03, h * 0.82, 0.03], IRON, null, false);
  for (const y of [0.45, h * 0.6]) b.add(SHAPE.box, [x, y, 0.07], [w, 0.09, 0.03], IRON, null, false);
  b.add(SHAPE.ball, [x + w * 0.32, h * 0.42, 0.12], [0.06, 0.06, 0.06], GOLD, null, false)
    .add(SHAPE.box, [x, 0.07, 0.3], [w + 0.5, 0.14, 0.6], STONE);
}

/** Mái dốc sống dọc trục z; chỉ mái phía `side` lợp ngói vì mái kia khuất camera. */
function roof(b, rng, half, eave, pitch, depth, side, color, over = 0.4) {
  const run = half + over, top = eave + half * Math.tan(pitch), len = run / Math.cos(pitch), cs = Math.cos(pitch), sn = Math.sin(pitch);
  for (const s of [-1, 1]) {
    b.add(SHAPE.box, [s * run / 2, top - (run / 2) * Math.tan(pitch), 0], [len, 0.16, depth], tone(color, 0.55), [0, 0, -s * pitch], false);
    // Diềm gỗ chạy theo mép đầu hồi.
    b.add(SHAPE.box, [s * run / 2, top - (run / 2) * Math.tan(pitch) + 0.02, depth / 2], [len, 0.3, 0.12], OAK, [0, 0, -s * pitch], false);
  }
  const rows = Math.round(len / 0.52), cols = Math.round(depth / 0.6), step = len / rows, wide = depth / cols;
  for (let r = 0; r < rows; r++) for (let c = 0; c <= cols; c++) {
    if (rng.chance(0.025)) continue;
    const d = (r + 0.55) * step, off = 0.13 + rng.range(0, 0.03), shift = r % 2 ? 0 : 0.5;
    const z = Math.max(-0.5, Math.min(0.5, (c + shift - 0.5) / cols)) * (depth - wide * 0.5);
    b.add(SHAPE.box, [side * (d * cs + off * sn), top - d * sn + off * cs, z], [step * 1.28, 0.06, wide * rng.range(0.88, 0.97)],
      tone(color, rng.range(0.78, 1.22)), [0, rng.range(-0.03, 0.03), -side * (pitch - 0.07)], false);
  }
  for (let c = 0; c < cols; c++) b.add(SHAPE.box, [0, top + 0.1, ((c + 0.5) / cols - 0.5) * depth], [0.42, 0.18, wide * 0.94], tone(color, rng.range(0.8, 1.1)), [0, 0, Math.PI / 4], false);
  return top;
}

/** Khung gỗ lộ trên mặt tường z=0 dài `len`, từ y0 tới y1. */
function timber(b, len, y0, y1) {
  const n = Math.max(2, Math.round(len / 1.9)), gap = len / n, mid = y1 - y0;
  for (const y of [y0, y1 - 0.09]) b.add(SHAPE.box, [0, y, 0.05], [len + 0.1, 0.2, 0.14], OAK, null, false);
  for (let i = 0; i <= n; i++) b.add(SHAPE.box, [(i / n - 0.5) * len, (y0 + y1) / 2, 0.05], [0.18, mid, 0.13], OAK, null, false);
  for (const s of [-1, 1]) {
    b.add(SHAPE.box, [s * (len - gap) / 2, (y0 + y1) / 2, 0.03], [0.13, Math.hypot(gap, mid) * 0.94, 0.1], OAK, [0, 0, s * Math.atan2(gap, mid)], false);
  }
}

function house(b, rng, extra, o) {
  const long = o.yaw ? o.w : o.h, wide = o.yaw ? o.h : o.w;
  const W = wide * 2 - 0.5, D = long * 2 - 0.5, eave = 3.1, pitch = 0.9, rise = (W / 2) * Math.tan(pitch);
  const side = o.yaw ? -1 : 1, wall = PLASTER[o.tone], cx = side * W * 0.24, cz = -D * 0.28;
  if (!o.plain) {
    const p = V[0].set(cx, eave + rise + 1.15, cz).applyMatrix4(b.frame);
    extra.smokes.push({ x: p.x, y: p.y, z: p.z, scale: 0.9 });
  }
  if (b.prop(o.plain ? 'house_d' : o.yaw ? 'house_c' : o.w === 3 ? 'house_b' : 'house_a', undefined, 0, 1, HUES[o.tone])) return;
  b.add(SHAPE.box, [0, 0.5, 0], [W + 0.16, 1, D + 0.16], tone(STONE, 0.95))
    .add(SHAPE.box, [0, (eave + 1) / 2, 0], [W, eave - 1, D], wall, null, false)
    .add(PRISM, [0, eave, 0], [W, rise, D], wall, null, false);
  // Đá góc nhà
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.add(SHAPE.box, [s * W / 2, 0.18 + i * 0.32, D / 2], [i % 2 ? 0.5 : 0.72, 0.28, 0.34], DARK);

  sub(b, extra, 0, D / 2, 0, () => {
    timber(b, W, 1.06, eave);
    if (o.plain) return; // mặt này đã có lò rèn che
    const dx = rng.pick([-1, 1]) * W * 0.2;
    door(b, dx, 1.15, 2.35, STONE);
    squareWindow(b, extra, -dx * 1.15, 1.95, 0.95, 0.95, true);
    b.add(SHAPE.box, [0, eave + rise * 0.42, 0.05], [W * 0.56, 0.17, 0.13], OAK, null, false)
      .add(SHAPE.box, [0, eave + rise * 0.7, 0.05], [0.17, rise * 0.56, 0.13], OAK, null, false);
    lancet(b, extra, 0, eave + 0.45, 0.62, 1.15, PANE, OAK);
  });
  sub(b, extra, side * W / 2, 0, side * Math.PI / 2, () => {
    timber(b, D, 1.06, eave);
    const n = Math.max(1, Math.floor(D / 3.6));
    for (let i = 0; i < n; i++) squareWindow(b, extra, ((i + 0.5) / n - 0.5) * D, 2.0, 0.9, 0.9, rng.chance(0.7));
  });
  const top = roof(b, rng, W / 2, eave, pitch, D + 0.8, side, SLATE[o.tone]);
  if (o.plain) return;
  b.add(SHAPE.box, [cx, top - 0.6, cz], [0.8, 3.2, 0.8], DARK, null, false).add(SHAPE.box, [cx, top + 1.0, cz], [1.0, 0.2, 1.0], STONE, null, false);
}

function chapel(b, rng, extra) {
  if (b.prop('chapel')) return;
  // Gian chính lệch +x, tháp chuông bên trái mặt tiền.
  const cx = 2, W = 7.4, D = 10.6, eave = 4.4, pitch = 1.0, rise = (W / 2) * Math.tan(pitch), front = D / 2 + 0.5;
  b.add(SHAPE.box, [0.2, 0.2, 0], [11.4, 0.4, 11.8], DARK);
  sub(b, extra, cx, 0.5, 0, () => {
    b.add(SHAPE.box, [0, eave / 2, 0], [W, eave, D], tone(STONE, 1.05)).add(PRISM, [0, eave, 0], [W, rise, D], tone(STONE, 1.05), null, false);
    roof(b, rng, W / 2, eave, pitch, D + 0.5, 1, SLATE[0], 0.25);
  });
  sub(b, extra, cx, front, 0, () => {
    b.add(SHAPE.box, [0, 0.3, 0.45], [3.6, 0.2, 0.9], STONE);
    // Ba lớp vòm lùi dần tạo chiều sâu cho cửa.
    for (let i = 0; i < 2; i++) arch(b, 0, 0.3, 2.1 + i * 0.5, 3.3 + i * 0.5, i ? DARK : STONE, () => {}, 0.24 + i * 0.12, 0.24);
    door(b, 0, 1.9, 3.3, STONE);
    // Cửa sổ hoa hồng
    const y = eave + 1.45;
    extra.glow.add(SHAPE.cyl, [0, y, 0.03], [1.0, 0.04, 1.0], [1.5, 0.5, 0.2], [Math.PI / 2, 0, 0], false);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, glass = [[0.35, 0.5, 2.4], [2.2, 0.25, 0.2]][i % 2];
      extra.glow.add(SHAPE.ball, [Math.cos(a) * 0.62, y + Math.sin(a) * 0.62, 0.07], [0.21, 0.21, 0.02], glass, null, false);
      b.add(SHAPE.box, [Math.cos(a + 0.39) * 0.52, y + Math.sin(a + 0.39) * 0.52, 0.09], [1.0, 0.07, 0.1], STONE, [0, 0, a + 0.39], false)
        .add(SHAPE.box, [Math.cos(a) * 1.1, y + Math.sin(a) * 1.1, 0.06], [0.22, 0.95, 0.24], STONE, [0, 0, a], false);
    }
    for (const s of [-1, 1]) {
      lancet(b, extra, s * 2.45, 1.3, 0.7, 2.3, [0.5, 0.45, 2.2]);
      b.add(SHAPE.box, [s * 3.7, 2.5, 0.1], [0.7, 5, 0.9], STONE).add(SPIRE, [s * 3.7, 5.9, 0.1], [0.42, 1.8, 0.42], DARK, null, false);
    }
    b.add(SHAPE.box, [0, eave + rise + 0.75, -0.1], [0.14, 1.3, 0.14], GOLD, null, false).add(SHAPE.box, [0, eave + rise + 0.95, -0.1], [0.75, 0.14, 0.14], GOLD, null, false);
  });
  sub(b, extra, cx + W / 2, 0.5, Math.PI / 2, () => {
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 2.6;
      if (i < 3) lancet(b, extra, x + 1.3, 1.25, 0.85, 2.7, [[0.45, 0.5, 2.3], PANE, [1.9, 0.3, 0.25]][i]);
      b.add(SHAPE.taper, [x, 1.7, 0.1], [0.62, 3.4, 0.5], STONE);
    }
  });
  sub(b, extra, -3.7, 3.4, 0, () => {
    b.add(SHAPE.box, [0, 4, 0], [3.5, 8, 3.5], tone(STONE, 0.95));
    for (const y of [0.5, 4.3, 7.8]) b.add(SHAPE.box, [0, y, 0], [3.8, 0.28, 3.8], DARK, null, false);
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(SPIRE, [x * 1.6, 8.9, z * 1.6], [0.35, 1.9, 0.35], DARK, null, false);
    b.add(SPIRE, [0, 10.4, 0], [2.2, 5, 2.2], SLATE[0], null, false);
    for (const yaw of [0, Math.PI / 2]) {
      sub(b, extra, yaw ? 1.76 : 0, yaw ? 0 : 1.76, yaw, () => { lancet(b, extra, 0, 1.5, 0.8, 2.2); lancet(b, extra, 0, 5.0, 1.1, 2.4, [1.2, 0.6, 0.2]); });
    }
  });
}

/** Cờ hiệu Valdrak: nền đỏ sẫm viền vàng, con mắt canh hầm mộ ở giữa. */
function valdrakCloth(u, v) {
  const x = Math.abs(u - 0.5);
  if (x > 0.42 || v < 0.05 || v > 0.93) return GILT;
  const r = x / 0.3 + Math.abs(v - 0.42) / 0.17;
  return r < 0.3 || (r > 0.62 && r < 1) || (v > 0.66 && v < 0.84 && x < 0.04) ? CREAM : CLARET;
}

function gate(b, rng, extra) {
  for (const s of [-1, 1]) sheet(extra.cloth, 15, 20, (u, v) => {
    const tail = v === 1 ? 0.35 * Math.abs(u - 0.5) * 2 : 0;
    return [s * 3.85 + (u - 0.5) * 1.1, 4.3 - v * 2.5 - tail, 1.12 + 0.05 * Math.sin(u * 9 + v * 4) * v, v * 0.5, valdrakCloth(u, v)];
  });
  if (b.prop('gate')) return;
  const w = 4, h = 5.2, spring = h - w * 0.866, wall = tone(STONE, 1.05);
  // Tường quanh vòm xây theo hàng để lộ đúng hình vòm nhọn.
  for (let i = 0; i < 12; i++) {
    const y = i * 0.55, lo = Math.max(0, y - spring + 0.1), gap = y > h ? 0 : lo < w * 0.866 ? archHalf(w, lo) + 0.12 : 0;
    if (!gap) { b.add(SHAPE.box, [0, y + 0.275, -0.1], [5.8, 0.56, 1.6], wall); continue; }
    for (const s of [-1, 1]) b.add(SHAPE.box, [s * (gap + 2.9) / 2, y + 0.275, -0.1], [2.9 - gap, 0.56, 1.6], tone(wall, rng.range(0.9, 1.08)));
  }
  // Cánh cổng gỗ bọc sắt khép kín phía trong, song sắt kéo lên nửa chừng.
  arch(b, 0, 0, w, h, STONE, (x, y, sx, sy) => b.add(SHAPE.box, [x, y, -0.62], [sx, sy, 0.16], tone(OAK, 0.75), null, false), 0.74, 0.3);
  for (let i = -3; i <= 3; i++) {
    b.add(SHAPE.box, [i * 0.52, 1.9, -0.52], [i ? 0.05 : 0.12, 3.8, 0.05], IRON, null, false)
      .add(SHAPE.box, [i * 0.56, 3.9, 0.1], [0.1, 2.5, 0.1], tone(IRON, 1.6), null, false)
      .add(SPIRE, [i * 0.56, 2.52, 0.1], [0.1, 0.3, 0.1], tone(IRON, 1.6), [Math.PI, 0, 0], false);
  }
  for (const y of [0.6, 1.8, 3.0]) b.add(SHAPE.box, [0, y, -0.5], [3.9, 0.16, 0.08], tone(IRON, 1.5), null, false);
  for (const y of [3.2, 4.0]) b.add(SHAPE.box, [0, y, 0.1], [3.8, 0.1, 0.12], tone(IRON, 1.6), null, false);
  for (const s of [-1, 1]) {
    b.add(SHAPE.stick, [s * 0.35, 1.7, -0.42], [0.16, 0.05, 0.16], GOLD, [Math.PI / 2, 0, 0], false);
    // Tháp canh hai bên
    b.add(TOWER, [s * 3.85, 0.3, 0], [1.2, 0.6, 1.2], DARK).add(TOWER, [s * 3.85, 3.8, 0], [1.02, 7.6, 1.02], STONE)
      .add(TOWER, [s * 3.85, 4.6, 0], [1.1, 0.2, 1.1], DARK, null, false)
      .add(TOWER, [s * 3.85, 7.7, 0], [1.3, 0.5, 1.3], DARK, null, false).add(SPIRE, [s * 3.85, 9.6, 0], [1.4, 3.4, 1.4], SLATE[0], null, false);
    for (let i = 0; i < 5; i++) b.add(SHAPE.box, [s * 3.85 + (i - 2) * 0.05, 1.2 + i * 0.7, 0.96], [0.42, 0.22, 0.12], tone(STONE, rng.range(0.7, 0.9)), null, false);
    b.add(SHAPE.stick, [s * 3.85, 4.35, 1.12], [0.05, 1.4, 0.05], GOLD, [0, 0, Math.PI / 2], false);
  }
  b.add(SHAPE.box, [0, 6.75, -0.1], [6.2, 0.3, 1.9], DARK, null, false);
  for (let i = -2; i <= 2; i++) b.add(SHAPE.box, [i * 1.25, 7.25, 0.6], [0.7, 0.75, 0.4], STONE, null, false);
  // Khiên huy hiệu trên đỉnh vòm
  b.add(SHAPE.box, [0, 5.95, 0.82], [0.95, 0.85, 0.16], tone(CLARET, 3), null, false)
    .add(PRISM, [0, 5.53, 0.82], [0.95, 0.5, 0.16], tone(CLARET, 3), [Math.PI, 0, 0], false).add(SHAPE.box, [0, 5.9, 0.92], [0.3, 0.6, 0.06], GOLD, null, false);
}

function blade(b, x, y, z, len, lean = 0) {
  const c = Math.cos(lean), s = Math.sin(lean), at = (d) => [x + s * d, y + c * d, z], rot = [0, 0, -lean];
  b.add(SHAPE.box, at(len / 2), [0.1, len, 0.035], STEEL, rot, false).add(SHAPE.box, at(len), [0.34, 0.06, 0.08], GOLD, rot, false)
    .add(SHAPE.stick, at(len + 0.15), [0.028, 0.28, 0.028], WOOD, rot, false).add(SHAPE.ball, at(len + 0.31), [0.05, 0.05, 0.05], GOLD, rot, false);
}

function barrel(b, x, z, h = 1.05, y = 0) {
  if (b.prop('barrel', [x, y, z], x * 9 + z * 5, [1, h / 1.05, 1])) return;
  for (const [k, r] of [[0.17, 0.35], [0.5, 0.41], [0.83, 0.35]]) b.add(SHAPE.cyl, [x, y + k * h, z], [r, h * 0.34, r], k === 0.5 ? PLANK : tone(PLANK, 0.85));
  for (const k of [0.32, 0.68]) b.add(SHAPE.cyl, [x, y + k * h, z], [0.425, 0.07, 0.425], tone(IRON, 1.4));
  b.add(SHAPE.cyl, [x, y + h, z], [0.3, 0.02, 0.3], tone(OAK, 0.7), null, false);
}

function crate(b, x, y, z, s, yaw) {
  if (b.prop('crate', [x, y, z], yaw, s)) return;
  b.add(SHAPE.box, [x, y + s / 2, z], [s * 0.94, s * 0.94, s * 0.94], tone(PLANK, 0.75), [0, yaw, 0]);
  for (const k of [0.06, 0.94]) b.add(SHAPE.box, [x, y + k * s, z], [s, s * 0.12, s], OAK, [0, yaw, 0]);
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    const px = (i * s * 0.45), pz = (j * s * 0.45), c = Math.cos(yaw), n = Math.sin(yaw);
    b.add(SHAPE.box, [x + px * c + pz * n, y + s / 2, z - px * n + pz * c], [s * 0.13, s, s * 0.13], OAK, [0, yaw, 0]);
  }
}

function forge(b, rng, extra) {
  if (b.prop('forge')) return;
  b.add(SHAPE.box, [0, 0.03, 0], [5.9, 0.06, 7.9], tone(DARK, 0.8), null, false);
  // Lò: bệ đá, giường than đỏ, chụp khói và ống khói.
  b.add(SHAPE.box, [-1.9, 0.48, -1.5], [1.9, 0.96, 2.5], STONE).add(SHAPE.box, [-1.9, 0.98, -1.5], [2.05, 0.12, 2.65], DARK);
  extra.glow.add(SHAPE.cyl, [-1.75, 1.05, -1.5], [0.72, 0.03, 0.85], [4.2, 1.0, 0.12], null, false);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, r = 0.2 * Math.sqrt(i);
    b.add(SHAPE.rocks[i % 3], [-1.75 + Math.cos(a) * r, 1.08, -1.5 + Math.sin(a) * r], [0.13, 0.09, 0.13], i % 2 ? EMBER : IRON, [a, a, 0], false);
  }
  for (const z of [-2.7, -0.3]) b.add(SHAPE.box, [-2.5, 1.7, z], [0.45, 1.5, 0.35], STONE);
  b.add(SHAPE.box, [-2.75, 1.7, -1.5], [0.25, 1.6, 2.4], DARK).add(SHAPE.taper, [-2.3, 2.9, -1.5], [1.7, 1.1, 2.7], STONE, null, false)
    .add(SHAPE.box, [-2.3, 4.2, -1.5], [0.95, 2.2, 0.95], DARK, null, false).add(SHAPE.box, [-2.3, 5.3, -1.5], [1.2, 0.2, 1.2], STONE, null, false);
  // Ống bễ
  for (let i = 0; i < 6; i++) b.add(SHAPE.taper, [-2.0, 0.85 + i * 0.07, 0.35 + i * 0.02], [0.95 - i * 0.03, 0.06, 1.2], i % 2 ? tone(WOOD, 0.8) : [0.95, 0.5, 0.28], [0.08, 0, 0]);
  b.add(SHAPE.box, [-2.0, 0.42, 0.45], [0.7, 0.84, 0.8], OAK).add(SHAPE.stick, [-1.3, 1.5, 0.7], [0.035, 1.4, 0.035], OAK, [0, 0, 1.1], false);
  // Mái che ngắn nửa sau để camera vẫn thấy lò.
  for (const z of [0.6, 3.7]) b.add(SHAPE.box, [-0.9, 1.4, z], [0.2, 2.8, 0.2], OAK);
  b.add(SHAPE.box, [-0.9, 2.85, 2.15], [0.22, 0.22, 3.7], OAK, null, false);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) {
    b.add(SHAPE.box, [-2.8 + i * 0.62, 3.55 - i * 0.2, 0.4 + j * 0.55], [0.72, 0.06, 0.52], tone(SLATE[2], rng.range(0.75, 1.2)), [0, 0, -0.28], false);
  }
  // Đe với phôi đang nung
  b.add(SHAPE.cone, [0.35, 0.3, -0.6], [0.45, 0.6, 0.45], OAK).add(SHAPE.box, [0.35, 0.66, -0.6], [0.5, 0.12, 0.36], tone(STEEL, 0.4))
    .add(SHAPE.box, [0.35, 0.78, -0.6], [0.3, 0.16, 0.22], tone(STEEL, 0.4)).add(SHAPE.box, [0.35, 0.94, -0.6], [0.86, 0.17, 0.34], tone(STEEL, 0.65), null, false)
    .add(SPIRE, [0.98, 0.95, -0.6], [0.13, 0.5, 0.15], tone(STEEL, 0.65), [0, 0, -Math.PI / 2], false);
  extra.glow.add(SHAPE.box, [0.3, 1.05, -0.6], [0.8, 0.04, 0.1], [4.5, 1.3, 0.2], [0, 0.25, 0], false);
  b.add(SHAPE.stick, [0.55, 1.09, -0.25], [0.03, 0.6, 0.03], WOOD, [Math.PI / 2, 0, 0.5], false).add(SHAPE.box, [0.42, 1.12, -0.48], [0.16, 0.14, 0.28], tone(STEEL, 0.5), [0, 0.5, 0], false);
  // Thùng tôi thép
  barrel(b, -0.2, 1.35, 0.85);
  extra.glow.add(SHAPE.cyl, [-0.2, 0.87, 1.35], [0.3, 0.02, 0.3], [0.05, 0.09, 0.11], null, false);
  // Giá vũ khí quay mặt về quảng trường
  for (const x of [-0.5, 2.6]) b.add(SHAPE.box, [x, 0.85, -3.5], [0.16, 1.7, 0.3], OAK);
  for (const y of [0.35, 1.25]) b.add(SHAPE.box, [1.05, y, -3.42], [3.2, 0.13, 0.16], PLANK);
  for (let i = 0; i < 4; i++) blade(b, -0.15 + i * 0.42, 0.18, -3.25, 1.15 + (i % 2) * 0.25, 0.06 * (i % 2 ? 1 : -1));
  for (const x of [1.7, 2.2]) {
    b.add(SHAPE.stick, [x, 0.95, -3.25], [0.035, 1.8, 0.035], WOOD, null, false)
      .add(SHAPE.taper, [x + 0.17, 1.7, -3.25], [0.42, 0.34, 0.05], STEEL, [0, 0, Math.PI / 2], false);
  }
  b.add(SHAPE.cyl, [2.75, 0.5, -3.0], [0.45, 0.07, 0.45], tone(CLARET, 3.2), [Math.PI / 2 - 0.25, 0, 0]).add(SHAPE.ball, [2.75, 0.52, -2.94], [0.14, 0.14, 0.1], GOLD);
  // Giá treo giáp
  b.add(SHAPE.stick, [2.0, 0.7, 2.7], [0.05, 1.4, 0.05], OAK).add(SHAPE.box, [2.0, 0.04, 2.7], [0.7, 0.08, 0.7], OAK)
    .add(SHAPE.taper, [2.0, 1.22, 2.7], [0.62, 0.7, 0.42], tone(STEEL, 0.75), [Math.PI, 0, 0], false).add(SHAPE.ball, [2.0, 1.83, 2.7], [0.17, 0.21, 0.19], STEEL, null, false)
    .add(SHAPE.box, [2.0, 1.81, 2.86], [0.24, 0.04, 0.08], [0.06, 0.06, 0.06], null, false);
  for (const s of [-1, 1]) b.add(SHAPE.ball, [2.0 + s * 0.36, 1.5, 2.7], [0.19, 0.14, 0.2], STEEL, null, false);
  // Đá mài
  b.add(SHAPE.cyl, [2.1, 0.68, 0.9], [0.5, 0.18, 0.5], tone(STONE, 1.2), [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) b.add(SHAPE.box, [2.1, 0.36, 0.9 + s * 0.2], [0.85, 0.1, 0.08], OAK, [0, 0, s * 0.6]).add(SHAPE.box, [2.1, 0.36, 0.9 + s * 0.2], [0.14, 0.72, 0.08], OAK);
}

function stall(b, rng, extra, o) {
  const dye = [CLARET, [0.05, 0.14, 0.17]][o.hue];
  const fringe = (y, z) => sheet(extra.cloth, 24, 2, (u, v) => [(u - 0.5) * 5.7, y - v * (0.26 + 0.1 * Math.abs(Math.sin(u * Math.PI * 6))), z, v * 0.5, Math.floor(u * 12) % 2 ? CREAM : dye]);
  if (b.prop(o.goods === 'potions' ? 'stall_potion' : 'stall_food')) { fringe(2.38, 0.74); return; }
  for (const x of [-2.6, 2.6]) b.add(SHAPE.box, [x, 1.5, -1.6], [0.16, 3.0, 0.16], OAK).add(SHAPE.box, [x, 1.18, 0.5], [0.14, 2.36, 0.14], OAK);
  // Mái bạt sọc võng giữa, diềm răng cưa đung đưa.
  const canopy = (u, v) => {
    const sag = 0.16 * Math.sin(v * Math.PI) + 0.06 * Math.sin(u * Math.PI * 6) ** 2;
    return [(u - 0.5) * 5.7, 2.98 - v * 0.62 - sag, -1.75 + v * 2.45, 0.25 * Math.sin(v * Math.PI), Math.floor(u * 12) % 2 ? CREAM : dye];
  };
  sheet(extra.cloth, 24, 6, canopy);
  fringe(2.36, 0.72);
  // Quầy thò ra trước mái nên hàng hóa luôn thấy được.
  b.add(SHAPE.box, [0, 0.45, 1.2], [5.3, 0.9, 0.9], tone(PLANK, 0.8)).add(SHAPE.box, [0, 0.94, 1.25], [5.6, 0.1, 1.25], PLANK, null, false);
  for (let i = -3; i <= 3; i++) b.add(SHAPE.box, [i * 0.86, 0.45, 1.67], [0.07, 0.9, 0.05], OAK);
  b.add(SHAPE.box, [0, 1.4, -1.6], [5.0, 0.08, 0.5], PLANK, null, false).add(SHAPE.box, [0, 0.7, -1.6], [5.0, 1.4, 0.2], tone(OAK, 0.7));
  if (o.goods === 'potions') {
    const dyes = [[2.6, 0.12, 0.1], [0.2, 0.5, 2.6], [0.3, 2.0, 0.6], [1.7, 0.3, 2.2]];
    for (let i = 0; i < 11; i++) {
      const x = -2.5 + i * 0.26, z = 1.0 + (i % 2) * 0.32, r = rng.range(0.09, 0.13);
      extra.glow.add(SHAPE.ball, [x, 1.08, z], [r, r, r], tone(dyes[i % 4], 0.45), null, false);
      b.add(SHAPE.stick, [x, 1.08 + r * 1.35, z], [0.035, 0.13, 0.035], [2.2, 2.2, 2], null, false).add(SHAPE.stick, [x, 1.17 + r * 1.35, z], [0.045, 0.05, 0.045], WOOD, null, false);
    }
    // Hộp nhung bày nhẫn
    b.add(SHAPE.box, [1.05, 1.03, 1.3], [1.0, 0.1, 0.7], tone(VIOLET, 3), null, false);
    for (let i = 0; i < 6; i++) b.add(SHAPE.rib, [0.72 + (i % 3) * 0.33, 1.1, 1.14 + Math.floor(i / 3) * 0.32], [0.08, 0.08, 0.3], GOLD, null, false);
    b.add(SHAPE.box, [2.1, 1.16, 1.25], [0.7, 0.36, 0.5], OAK, null, false).add(SHAPE.box, [2.1, 1.36, 1.04], [0.74, 0.1, 0.5], OAK, [-0.9, 0, 0], false);
    for (let i = 0; i < 10; i++) b.add(SHAPE.stick, [1.85 + (i % 5) * 0.12, 1.36, 1.2 + (i % 2) * 0.16], [0.07, 0.03, 0.07], GOLD, [i, 0, 0.3], false);
  } else {
    const food = [[2.2, 0.22, 0.12], [2.4, 1.0, 0.15], [0.7, 1.2, 0.3], [2.1, 1.5, 0.7]];
    for (let k = 0; k < 4; k++) {
      const x = -1.95 + k * 1.3;
      b.add(SHAPE.box, [x, 1.06, 1.3], [1.05, 0.16, 0.85], WOOD, null, false);
      for (let i = 0; i < 14; i++) {
        const r = 0.1 + (k % 2) * 0.02;
        b.add(SHAPE.ball, [x - 0.36 + (i % 4) * 0.24 + rng.range(-0.03, 0.03), 1.17 + (i > 11 ? 0.12 : 0), 1.02 + (Math.floor(i / 4) % 3) * 0.26], [r, r * 0.9, r * (k === 3 ? 1.6 : 1)], tone(food[k], rng.range(0.7, 1.1)), null, false);
      }
    }
  }
  for (let i = 0; i < 7; i++) b.add(SHAPE.cone, [-2.1 + i * 0.7, 1.6, -1.6], [0.14, 0.34, 0.14], rng.pick([[1.5, 0.75, 0.45], [0.7, 0.8, 0.9], [1.3, 1.1, 0.7]]), null, false);
  // Lồng đèn giấy treo dưới mép mái
  for (const x of [-1.9, 1.9]) {
    b.add(SHAPE.stick, [x, 2.2, 0.62], [0.015, 0.3, 0.015], ROPE, null, false);
    extra.glow.add(SHAPE.ball, [x, 1.92, 0.62], [0.15, 0.19, 0.15], [2.6, 0.95, 0.2], null, false);
  }
}

function tent(b, rng, extra) {
  // Dây bùa giăng giữa hai cọc sọ
  for (let i = 0; i < 6; i++) {
    const x = 0.45 + i * 0.36;
    sheet(extra.cloth, 3, 5, (u, v) => [x + (u - 0.5) * 0.2, 2.1 - v * 0.62, -2.48, v * 0.8, u > 0.3 && u < 0.7 && v > 0.15 && v < 0.85 && (v * 5 | 0) % 2 ? CLARET : [0.62, 0.47, 0.2]]);
  }
  for (const [x, z] of [[2.5, -0.9], [1.35, 1.35], [2.6, 1.0], [1.5, -1.5]]) sub(b, extra, x, z, 0, () => DECOR.candles(b, rng, extra.flames));
  if (b.prop('tent')) return;
  for (const [x, z] of [[2.5, -2.5], [-0.2, 2.75]]) {
    b.add(SHAPE.stick, [x, 1.15, z], [0.06, 2.3, 0.06], OAK);
    sub(b, extra, x, z, 0.6, () => { b.frame.multiply(T.makeTranslation(0, 2.2, 0)); skull(b, rng, 0, 0); });
  }
  b.add(SHAPE.stick, [1.35, 2.12, -2.5], [0.02, 2.3, 0.02], ROPE, [0, 0, Math.PI / 2], false);
  const R = 2.25, cx = -0.6, open = 0.42;
  const folds = (a) => 1 + 0.035 * Math.sin(a * 12), hem = (v) => v > 0.88;
  b.add(SHAPE.cyl, [cx, 0.04, 0], [2.6, 0.08, 2.6], tone(VIOLET, 1.6), null, false).add(SHAPE.stick, [cx, 2, 0], [0.07, 4.2, 0.07], OAK, null, false)
    .add(SHAPE.ball, [cx, 4.2, 0], [0.16, 0.2, 0.16], GOLD, null, false);
  extra.glow.add(SHAPE.cyl, [cx, 0.09, 0], [1.7, 0.01, 1.7], [0.24, 0.09, 0.3], null, false);
  sheet(extra.cloth, 36, 5, (u, v) => {
    const a = open + u * (Math.PI * 2 - open * 2), r = R * folds(a) * (1 + v * 0.05), edge = u < 0.03 || u > 0.97;
    return [cx + Math.cos(a) * r, 2 - v * 2, Math.sin(a) * r, 0.15 * v * (1 - v) * 4, edge || hem(v) ? GILT : Math.floor(u * 18) % 3 ? VIOLET : tone(VIOLET, 0.55)];
  });
  const cone = (u, v) => {
    const a = u * Math.PI * 2, r = 0.08 + (R + 0.35) * v * folds(a);
    return [cx + Math.cos(a) * r, 4.05 - 2.05 * v ** 0.72, Math.sin(a) * r, 0.12 * v, v > 0.86 ? GILT : Math.floor(u * 18) % 3 ? VIOLET : tone(VIOLET, 0.55)];
  };
  sheet(extra.cloth, 36, 8, cone);
  sheet(extra.cloth, 36, 1, (u, v) => { const p = cone(u, 1); return [p[0], p[1] - v * (0.2 + 0.12 * Math.abs(Math.sin(u * Math.PI * 18))), p[2], v * 0.5, GILT]; });
  // Bàn quả cầu trước cửa lều
  b.add(SHAPE.cyl, [1.9, 0.4, 0.1], [0.5, 0.8, 0.5], tone(VIOLET, 3)).add(SHAPE.cyl, [1.9, 0.82, 0.1], [0.62, 0.06, 0.62], tone(GILT, 2), null, false)
    .add(SHAPE.cone, [1.9, 0.9, 0.1], [0.16, 0.12, 0.16], GOLD, null, false);
  extra.glow.add(SHAPE.ball, [1.9, 1.13, 0.1], [0.21, 0.21, 0.21], [1.5, 0.7, 3.2], null, false);
  // Vạc thuốc
  for (let i = 0; i < 3; i++) b.add(SHAPE.stick, [2.1 + Math.cos(i * 2.1) * 0.35, 0.16, 2.1 + Math.sin(i * 2.1) * 0.35], [0.05, 0.32, 0.05], IRON);
  b.add(SHAPE.ball, [2.1, 0.52, 2.1], [0.52, 0.42, 0.52], tone(IRON, 1.3)).add(SHAPE.cyl, [2.1, 0.84, 2.1], [0.48, 0.09, 0.48], tone(IRON, 1.7), null, false);
  extra.glow.add(SHAPE.cyl, [2.1, 0.95, 2.1], [0.42, 0.01, 0.42], [0.25, 1.5, 0.45], null, false);
  for (let i = 0; i < 5; i++) extra.glow.add(SHAPE.ball, [2.1 + Math.cos(i * 2.4) * 0.22, 0.95, 2.1 + Math.sin(i * 2.4) * 0.22], [0.07, 0.05, 0.07], [0.5, 2.4, 0.8], null, false);
}

function well(b, rng, extra) {
  if (b.prop('well')) return;
  for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) {
    const a = ((i + r * 0.5) / 12) * Math.PI * 2;
    b.add(SHAPE.box, [Math.cos(a) * 0.82, 0.16 + r * 0.3, Math.sin(a) * 0.82], [0.32, 0.28, 0.42], tone(STONE, rng.range(0.82, 1.15)), [0, -a, 0]);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.add(SHAPE.box, [Math.cos(a) * 0.82, 1.0, Math.sin(a) * 0.82], [0.44, 0.12, 0.48], DARK, [0, -a, 0], false);
  }
  extra.glow.add(SHAPE.cyl, [0, 0.62, 0], [0.7, 0.01, 0.7], [0.012, 0.03, 0.045], null, false);
  for (const s of [-1, 1]) b.add(SHAPE.box, [s * 0.86, 1.5, 0], [0.13, 1.9, 0.13], OAK).add(SHAPE.box, [s * 0.95, 0.35, 0], [0.22, 0.7, 0.24], OAK);
  b.add(SHAPE.stick, [0, 1.75, 0], [0.08, 1.9, 0.08], PLANK, [0, 0, Math.PI / 2], false).add(SHAPE.cyl, [0, 1.75, 0], [0.13, 0.7, 0.13], ROPE, [0, 0, Math.PI / 2], false)
    .add(SHAPE.stick, [0.1, 1.4, 0.12], [0.015, 0.75, 0.015], ROPE, null, false).add(SHAPE.bowl, [0.1, 0.98, 0.12], [0.17, 0.26, 0.17], OAK, null, false)
    .add(SHAPE.stick, [1.05, 1.6, 0], [0.025, 0.34, 0.025], IRON, null, false);
  // Mái nhỏ hẹp để không che người đứng sau giếng
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    b.add(SHAPE.box, [(i - 2) * 0.44, 2.42, s * 0.24], [0.42, 0.05, 0.62], tone(SLATE[1], rng.range(0.8, 1.2)), [s * 0.7, 0, 0], false);
  }
}

function statue(b, rng, extra) {
  for (const s of [-1, 1]) sub(b, extra, s * 0.68, 0.78, 0, () => DECOR.candles(b, rng, extra.flames));
  if (b.prop('guardian')) return;
  const S = tone(STONE, 1.25);
  b.add(SHAPE.box, [0, 0.14, 0], [1.85, 0.28, 1.85], DARK).add(SHAPE.box, [0, 0.4, 0], [1.5, 0.28, 1.5], STONE).add(SHAPE.taper, [0, 0.95, 0], [1.25, 0.85, 1.25], STONE)
    .add(SHAPE.box, [0, 1.42, 0], [1.1, 0.14, 1.1], DARK, null, false).add(SHAPE.box, [0, 0.95, 0.57], [0.6, 0.34, 0.06], GOLD, [-0.15, 0, 0], false);
  // Người gác cổng trùm mũ, hai tay tì kiếm.
  b.add(SHAPE.fluted, [0, 2.0, 0], [0.42, 1.1, 0.34], S, null, false).add(SHAPE.cone, [0, 2.7, 0], [0.36, 0.55, 0.28], S, null, false)
    .add(SHAPE.ball, [0, 2.95, 0], [0.46, 0.2, 0.28], S, null, false).add(SHAPE.ball, [0, 3.28, 0], [0.23, 0.29, 0.26], S, null, false)
    .add(SPIRE, [0, 3.48, -0.05], [0.2, 0.36, 0.22], S, [-0.25, 0, 0], false).add(SHAPE.ball, [0, 3.24, 0.17], [0.14, 0.19, 0.1], [0.08, 0.08, 0.1], null, false)
    .add(SHAPE.box, [0, 2.25, -0.27], [0.85, 1.5, 0.08], tone(S, 0.8), [0.1, 0, 0], false);
  for (const s of [-1, 1]) {
    b.add(SHAPE.ball, [s * 0.42, 3.0, 0], [0.2, 0.17, 0.22], DARK, null, false)
      .add(SHAPE.stick, [s * 0.36, 2.76, 0.16], [0.1, 0.5, 0.1], S, [-0.7, 0, s * 0.15], false).add(SHAPE.stick, [s * 0.17, 2.56, 0.36], [0.08, 0.42, 0.08], S, [-0.5, 0, s * -1.1], false);
  }
  b.add(SHAPE.box, [0, 1.95, 0.42], [0.13, 0.95, 0.05], tone(STEEL, 0.8), null, false).add(SHAPE.box, [0, 2.44, 0.42], [0.52, 0.09, 0.1], GOLD, null, false)
    .add(SHAPE.stick, [0, 2.63, 0.42], [0.04, 0.34, 0.04], DARK, null, false).add(SHAPE.ball, [0, 2.83, 0.42], [0.07, 0.07, 0.07], GOLD, null, false);
}

function lantern(b, rng, extra) {
  if (b.prop('lantern')) return;
  b.add(SHAPE.taper, [0, 0.18, 0], [0.5, 0.36, 0.5], DARK).add(SHAPE.stick, [0, 1.6, 0], [0.065, 2.9, 0.065], IRON).add(SPIRE, [0, 3.2, 0], [0.1, 0.34, 0.1], IRON, null, false)
    .add(SHAPE.box, [0.24, 2.88, 0], [0.55, 0.06, 0.06], IRON, null, false).add(SHAPE.box, [0.18, 2.68, 0], [0.4, 0.05, 0.05], IRON, [0, 0, 0.8], false)
    .add(SPIRE, [0.45, 2.68, 0], [0.26, 0.22, 0.26], IRON, null, false).add(SHAPE.box, [0.45, 2.14, 0], [0.32, 0.06, 0.32], IRON, null, false);
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(SHAPE.box, [0.45 + x * 0.14, 2.37, z * 0.14], [0.035, 0.46, 0.035], IRON, null, false);
  extra.glow.add(SHAPE.box, [0.45, 2.36, 0], [0.2, 0.36, 0.2], [2.4, 1.0, 0.25], null, false);
}

function cart(b, rng) {
  if (b.prop('cart')) return;
  const bed = [0, 0, 0.06];
  for (let i = 0; i < 5; i++) b.add(SHAPE.box, [-0.1, 0.72, (i - 2) * 0.24], [2.5, 0.08, 0.22], tone(PLANK, rng.range(0.75, 1.1)), bed);
  for (const s of [-1, 1]) {
    for (const y of [0.92, 1.14]) b.add(SHAPE.box, [-0.1, y, s * 0.62], [2.5, 0.16, 0.06], PLANK, bed);
    for (const x of [-1.2, 0, 1.0]) b.add(SHAPE.box, [x, 0.98, s * 0.66], [0.1, 0.62, 0.08], OAK);
    b.add(SHAPE.stick, [1.55, 0.66, s * 0.42], [0.045, 0.9, 0.045], OAK, [0, 0, Math.PI / 2 - 0.25]);
    // Bánh xe nan hoa
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      b.add(SHAPE.box, [-0.35 + Math.cos(a) * 0.55, 0.6 + Math.sin(a) * 0.55, s * 0.8], [0.11, 0.32, 0.1], OAK, [0, 0, a], false);
      if (i % 2) b.add(SHAPE.box, [-0.35 + Math.cos(a) * 0.28, 0.6 + Math.sin(a) * 0.28, s * 0.8], [0.5, 0.05, 0.05], PLANK, [0, 0, a], false);
    }
    b.add(SHAPE.cyl, [-0.35, 0.6, s * 0.82], [0.12, 0.2, 0.12], IRON, [Math.PI / 2, 0, 0], false);
  }
  for (let i = 0; i < 6; i++) b.add(SHAPE.ball, [-0.95 + (i % 3) * 0.68, 0.98 + (i > 2 ? 0.1 : 0), (i % 2 - 0.5) * 0.5], [0.4, 0.27, 0.32], tone([1.35, 1.05, 0.7], rng.range(0.8, 1.1)), [0, i, 0.1], false);
}

const barrels = (b, rng) => {
  barrel(b, -0.42, -0.38, rng.range(0.95, 1.15));
  barrel(b, 0.45, -0.3);
  barrel(b, -0.05, 0.45, 0.85);
};

function crates(b, rng) {
  crate(b, -0.38, 0, -0.35, 0.85, rng.range(-0.15, 0.15));
  crate(b, 0.46, 0, -0.4, 0.62, rng.range(-0.3, 0.3));
  crate(b, 0.1, 0, 0.45, 0.66, rng.range(-0.3, 0.3));
  if (!b.prop('sack', [0.66, 0, 0.42], rng.range(0, 6.28))) b.add(SHAPE.ball, [0.68, 0.26, 0.4], [0.26, 0.28, 0.24], [1.35, 1.05, 0.7]);
}

function hay(b, rng) {
  if (b.prop('hay', undefined, rng.range(-0.4, 0.4))) return;
  const straw = [1.75, 1.2, 0.45];
  b.add(SHAPE.cyl, [-0.15, 0.55, -0.1], [0.55, 1.2, 0.55], straw, [0, 0.3, Math.PI / 2]);
  for (const x of [-0.5, 0.2]) b.add(SHAPE.cyl, [x, 0.55, -0.1], [0.565, 0.05, 0.565], ROPE, [0, 0.3, Math.PI / 2]);
  for (let i = 0; i < 26; i++) {
    const a = rng.range(0, 6.28), r = rng.range(0.3, 0.95);
    b.add(SHAPE.box, [Math.cos(a) * r, rng.range(0.02, 0.12), Math.sin(a) * r], [0.36, 0.02, 0.025], tone(straw, rng.range(0.7, 1.2)), [0, a * 3, rng.range(-0.3, 0.3)], false);
  }
}

function woodpile(b, rng, extra, o) {
  const w = o.w ?? 1, len = w * 2 - 0.5;
  // Một đống dài đúng một ô; quãng ngắn đi ở hai đầu thì co lại theo.
  let baked = true;
  for (let i = 0; i < w; i++) baked = b.prop('logs', [(i - (w - 1) / 2) * (len / w), 0, 0], i % 2 ? Math.PI : 0, [len / w / 1.5, 1, 1]) && baked;
  if (baked) return;
  for (let r = 0; r < 4; r++) for (let i = 0, n = Math.floor(len / 0.3) - r; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.3, y = 0.15 + r * 0.26, k = rng.range(0.13, 0.155);
    b.add(SHAPE.stick, [x, y, rng.range(-0.05, 0.05)], [k, 1.4, k], tone(OAK, rng.range(0.7, 1.05)), [Math.PI / 2, 0, 0]);
    b.add(SHAPE.stick, [x, y, 0.72], [k * 0.86, 0.06, k * 0.86], [1.5, 1.05, 0.62], [Math.PI / 2, 0, 0]);
  }
  for (const s of [-1, 1]) b.add(SHAPE.box, [s * (len / 2 + 0.05), 0.55, 0], [0.1, 1.1, 0.12], OAK);
}

function campfire(b, rng, extra) {
  if (b.prop('campfire')) return;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    b.add(rng.pick(SHAPE.rocks), [Math.cos(a) * 0.72, 0.1, Math.sin(a) * 0.72], [0.22, 0.17, 0.19], STONE, [a, a * 2, 0]);
  }
  extra.glow.add(SHAPE.cyl, [0, 0.04, 0], [0.55, 0.04, 0.55], [2.6, 0.55, 0.06], null, false);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.add(SHAPE.stick, [Math.cos(a) * 0.24, 0.27, Math.sin(a) * 0.24], [0.075, 0.8, 0.075], tone(OAK, 0.6), [-Math.sin(a) * 0.95, 0, Math.cos(a) * 0.95], false)
      .add(SHAPE.rocks[i % 3], [Math.cos(a + 0.5) * 0.36, 0.09, Math.sin(a + 0.5) * 0.36], [0.12, 0.08, 0.12], EMBER, [a, 0, a], false);
  }
}

function bench(b) {
  if (b.prop('bench')) return;
  b.add(SHAPE.cyl, [0, 0.4, 0], [0.24, 1.75, 0.24], OAK, [0, 0, Math.PI / 2]).add(SHAPE.box, [0, 0.58, 0], [1.7, 0.08, 0.36], PLANK, null, false);
  for (const s of [-1, 1]) b.add(SHAPE.cyl, [s * 0.89, 0.4, 0], [0.2, 0.02, 0.2], [1.4, 1.0, 0.6], [0, 0, Math.PI / 2], false).add(SHAPE.box, [s * 0.55, 0.12, 0], [0.18, 0.24, 0.55], OAK);
}

/** Rào cọc quanh khu [x, z, yaw]; chỉ có khi đã nạp đạo cụ, đứng gọn trong ô đã bị chặn. */
const fences = (b, list) => { for (const [x, z, yaw] of list) b.prop('fence', [x, 0, z], yaw); };

function graves(b, rng, extra) {
  fences(b, [[-1.85, -2, E], [-1.85, 0, E], [-1.85, 2, E], [-0.85, -2.85, 0], [1.15, -2.85, 0], [1.85, 1.9, -E], [1.85, -1.8, -E]]);
  for (let i = 0; i < 6; i++) {
    const x = (i % 2 - 0.5) * 1.8, z = (Math.floor(i / 2) - 1) * 1.8 - 0.3, tilt = rng.range(-0.12, 0.12), h = rng.range(0.6, 0.8);
    if (!b.prop(`grave_${i % 3}`, [x, 0, z], tilt * 1.5, rng.range(0.92, 1.08))) b.add(SHAPE.box, [x, h / 2, z], [0.68, h, 0.2], tone(STONE, rng.range(0.75, 1.05)), [0, tilt, tilt]).add(SHAPE.cyl, [x, h, z], [0.34, 0.2, 0.34], STONE, [Math.PI / 2, 0, tilt], false)
      .add(SHAPE.box, [x, 0.06, z + 0.62], [0.85, 0.12, 1.1], [0.5, 0.36, 0.25]);
    if (i % 3 === 0) sub(b, extra, x, z + 0.5, 0, () => DECOR.candles(b, rng, extra.flames));
    else sub(b, extra, x, z + 0.75, 0, () => DECOR.tuft(b, rng));
  }
}

function garden(b, rng) {
  fences(b, [[-2, -1.92, 0], [0, -1.92, 0], [2, -1.92, 0], [-2.93, -0.95, E], [-2.93, 1, E], [2.93, -0.95, E]]);
  if (b.prop('bed')) {
    for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) b.prop(r === 1 ? 'pumpkin' : 'cabbage', [-2.3 + i * 0.66, 0.16, (r - 1) * 1.1 + rng.range(-0.08, 0.08)], rng.range(0, 6.28), rng.range(0.75, 1.2));
    return;
  }
  for (const s of [-1, 1]) b.add(SHAPE.box, [0, 0.14, s * 1.75], [5.6, 0.28, 0.16], OAK).add(SHAPE.box, [s * 2.75, 0.14, 0], [0.16, 0.28, 3.6], OAK);
  for (let r = 0; r < 3; r++) {
    b.add(SHAPE.box, [0, 0.07, (r - 1) * 1.1], [5.3, 0.14, 0.75], [0.4, 0.25, 0.16], null, false);
    for (let i = 0; i < 8; i++) {
      const x = -2.3 + i * 0.66, z = (r - 1) * 1.1, k = rng.range(0.8, 1.15);
      if (r === 1) { b.add(SHAPE.ball, [x, 0.27, z], [0.21 * k, 0.17 * k, 0.21 * k], [2.2, 0.75, 0.12], [0, i, 0], false).add(SHAPE.stick, [x, 0.45, z], [0.025, 0.12, 0.025], [0.4, 0.6, 0.2], null, false); continue; }
      b.add(SHAPE.ball, [x, 0.27, z], [0.17 * k, 0.16 * k, 0.17 * k], [0.95, 1.35, 0.5], null, false);
      for (let j = 0; j < 5; j++) b.add(SHAPE.ball, [x + Math.cos(j * 1.26) * 0.17, 0.23, z + Math.sin(j * 1.26) * 0.17], [0.15, 0.05, 0.12], [0.45, 0.85, 0.32], [0, -j * 1.26, 0.5], false);
    }
  }
}

function dummy(b) {
  if (b.prop('dummy')) return;
  const straw = [1.6, 1.12, 0.5];
  b.add(SHAPE.box, [0, 0.06, 0], [1.1, 0.12, 0.16], OAK).add(SHAPE.box, [0, 0.06, 0], [0.16, 0.12, 1.1], OAK).add(SHAPE.stick, [0, 0.9, 0], [0.07, 1.8, 0.07], OAK)
    .add(SHAPE.stick, [0, 1.36, 0], [0.09, 1.45, 0.09], straw, [0, 0, Math.PI / 2], false).add(SHAPE.cone, [0, 1.12, 0], [0.3, 0.75, 0.24], straw, null, false)
    .add(SHAPE.ball, [0, 1.75, 0], [0.19, 0.22, 0.19], straw, null, false);
  for (const y of [0.9, 1.3]) b.add(SHAPE.cyl, [0, y, 0], [0.3, 0.06, 0.25], ROPE, null, false);
  b.add(SHAPE.cyl, [0, 1.12, 0.25], [0.2, 0.03, 0.2], tone(CLARET, 3), [Math.PI / 2, 0, 0], false);
}

function flag(b, rng, extra) {
  if (!b.prop('flagpole')) b.add(SHAPE.cyl, [0, 0.15, 0], [0.5, 0.3, 0.5], DARK).add(SHAPE.cyl, [0, 0.38, 0], [0.34, 0.18, 0.34], STONE).add(SHAPE.stick, [0, 2.5, 0], [0.06, 4.6, 0.06], OAK)
    .add(SPIRE, [0, 4.98, 0], [0.12, 0.42, 0.12], GOLD, null, false).add(SHAPE.stick, [0.55, 4.55, 0], [0.04, 1.3, 0.04], OAK, [0, 0, Math.PI / 2], false);
  sheet(extra.cloth, 15, 20, (u, v) => [0.1 + u, 4.5 - v * 2.2 - (v === 1 ? 0.3 * (1 - Math.abs(u - 0.5) * 2) : 0), 0.08 * Math.sin(u * 5 + v * 4) * v, v * 0.9, valdrakCloth(u, v)]);
}

/** Cổng phụ ở tường nam: hai trụ thấp thắp lồng đèn, cánh sắt mở, cầu đá dẫn ra hoang dã. Gốc ở tâm ô lối ra. */
export function postern(b, rng, extra) {
  for (const s of [-1, 1]) {
    const baked = b.prop('gatepier', [s * 3.55, 0, 2]) && b.prop('irongate', [s * 2.95, 0, 2.8], s * 1.15 + (s > 0 ? Math.PI : 0));
    if (!baked) b.add(SHAPE.box, [s * 3.55, 0.35, 2], [1.3, 0.7, 2.3], DARK).add(SHAPE.box, [s * 3.55, 1.35, 2], [1.05, 1.7, 1.5], STONE).add(SHAPE.taper, [s * 3.55, 2.3, 2], [1.3, 0.3, 1.7], DARK, null, false)
      .add(SHAPE.box, [s * 3.55, 2.5, 2], [0.42, 0.08, 0.42], IRON, null, false).add(SPIRE, [s * 3.55, 3.05, 2], [0.36, 0.3, 0.36], IRON, null, false);
    if (!baked) extra.glow.add(SHAPE.box, [s * 3.55, 2.72, 2], [0.26, 0.34, 0.26], [2.4, 1.0, 0.25], null, false);
    if (!baked) for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(SHAPE.box, [s * 3.55 + x * 0.17, 2.72, 2 + z * 0.17], [0.04, 0.42, 0.04], IRON, null, false);
    // Cánh cổng sắt mở ra ngoài
    if (!baked) sub(b, extra, s * 2.95, 2.8, s * 1.15, () => {
      for (let i = 0; i < 6; i++) b.add(SHAPE.box, [-s * (0.15 + i * 0.36), 0.75 + i * 0.03, 0], [0.06, 1.5 + i * 0.06, 0.06], tone(IRON, 1.7), null, false);
      for (const y of [0.25, 1.25]) b.add(SHAPE.box, [-s * 1.05, y, 0], [2.0, 0.08, 0.08], tone(IRON, 1.7), null, false);
    });
    sheet(extra.cloth, 8, 10, (u, v) => [s * 3.55 + (u - 0.5) * 0.7, 2.1 - v * 1.2 - (v === 1 ? 0.2 * (1 - Math.abs(u - 0.5) * 2) : 0), 1.2, v * 0.3, valdrakCloth(1 - u, v)]);
  }
  // Cầu đá chạy ra ngoài rồi vỡ dần vào sương.
  for (let r = 0; r < 11; r++) for (let i = 0; i < 6; i++) {
    if (r > 5 && rng.chance((r - 5) * 0.13)) continue;
    const k = rng.range(0.85, 1.15) * (1 - r * 0.07);
    b.add(SHAPE.box, [-2.45 + i * 0.98 + (r % 2 ? 0.12 : -0.12), -0.14 - r * r * 0.012, 1.45 + r * 0.8], [0.92, 0.3, 0.74], tone([1.25, 1.08, 0.88], k), [rng.range(-0.03, 0.03), rng.range(-0.04, 0.04), 0], false);
  }
}

/** Các vòng đá lát đồng tâm, gần như phẳng để không che bóng và vết trên đất. */
export function paving(b, rng, { x, z, inner, outer }) {
  b.at(x, 0, z);
  const rows = Math.round((outer - inner) / 0.8), step = (outer - inner) / rows;
  for (let r = 0; r < rows; r++) {
    const mid = inner + (r + 0.5) * step, n = Math.max(6, Math.round((mid * 6.283) / 1.05)), rim = r === rows - 1 || r === Math.floor(rows / 2);
    for (let i = 0; i < n; i++) {
      const a = ((i + (r % 2) * 0.5) / n) * Math.PI * 2, k = rng.range(0.82, 1.18) * (rim ? 0.62 : 1);
      b.add(SHAPE.box, [Math.cos(a) * mid, -0.04 + rng.range(0, 0.012), Math.sin(a) * mid], [step * 0.94, 0.1, (mid * 6.283) / n - 0.06], [1.2 * k, 1.04 * k, 0.86 * k], [0, -a, 0], false);
    }
  }
}

export const TOWN = {
  house, chapel, gate, forge, stall, tent, well, statue, lantern, cart, barrels, crates, hay, woodpile, campfire, bench, graves, garden, dummy, flag,
};
