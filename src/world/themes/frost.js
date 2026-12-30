import * as THREE from 'three';
import { Builder, IRON, SHAPE, WOOD, flat } from '../props.js';
import { OAK, ROPE, SPIRE, sheet, sub, tone } from '../townProps.js';
import { baked, grass, limb, meadow, pose } from '../wildProps.js';
import { MOON_DIR } from '../lighting.js';
import { toWorld } from '../dungeon.js';

// Đèo Băng Khóc: đèo tuyết dưới cực quang. Rừng thông chết cóng, hồ gương nứt, nghĩa địa lữ đoàn đông cứng nguyên dáng.
// Băng trong mờ gom riêng vào `extra.ice`; mặt hồ, vân gió và ánh cực quang nằm trong một tấm phủ sát đất, xem `dress`.
const SNOW = [1.7, 1.9, 2.3], FIRN = [0.7, 0.78, 0.95], RIME = [1.05, 1.25, 1.6], BARK = [0.4, 0.38, 0.42], STONE = [0.78, 0.86, 1.05], STEEL = [1.05, 1.3, 1.65], CLOAK = [0.2, 0.3, 0.5], SKIN = [0.62, 0.8, 1.05];
const DEEP = [0.05, 0.2, 0.42], PALE = [0.16, 0.46, 0.68];
const FLAGS = [[0.42, 0.27, 0.06], [0.06, 0.28, 0.3], [0.13, 0.12, 0.4], [0.42, 0.4, 0.35], [0.12, 0.3, 0.14]]; // không dùng đỏ, để dành cho vùng cảnh báo
const FLAME = 0x2f8cff;

const lathe = (points, n) => flat(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), n));
const CRYSTAL = lathe([[1, 0], [0.96, 0.35], [0.7, 0.82], [0, 1]], 6), BLOB = flat(new THREE.IcosahedronGeometry(1, 0)), ICICLE = lathe([[0, -1], [0.7, -0.35], [1, 0]], 5);
// Mép đụn tuyết thoải dần vào đất nên không lộ đường viền.
const MOUND = new THREE.LatheGeometry([[1, 0], [0.82, 0.07], [0.6, 0.3], [0.36, 0.68], [0.15, 0.93], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 12).toNonIndexed();
const ROBE = lathe([[0.62, 0], [0.5, 0.25], [0.36, 0.8], [0.3, 1.15], [0.33, 1.4], [0.16, 1.58]], 12), CHEST = lathe([[0.72, 0], [0.66, 0.2], [1, 0.62], [0.92, 0.86], [0.35, 1]], 9), VEIL = lathe([[0.34, 0], [0.3, 0.3], [0.24, 0.52], [0, 0.62]], 10);

/** Bộ gom băng trong mờ, gốc trùng với vật đang vẽ. */
function ice(b, extra) {
  const e = (extra.ice ??= new Builder());
  e.frame.copy(b.frame);
  return e;
}

/** Cụm tinh thể mọc tỏa từ một gốc. */
function crystals(e, rng, n, reach, tall, wide = 0.2) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + rng.range(-0.3, 0.3), k = n > 1 ? Math.sqrt(i / (n - 1)) : 0, h = tall * (1 - k * 0.62) * rng.range(0.8, 1), w = wide * (1 - k * 0.4) * rng.range(0.8, 1.15), lean = k * 0.38;
    e.add(CRYSTAL, [Math.cos(a) * reach * k, -0.05, Math.sin(a) * reach * k], [w, h, w], tone(rng.chance(0.4) ? PALE : DEEP, rng.range(0.8, 1.25)), [Math.sin(a) * lean, 0, -Math.cos(a) * lean], false);
  }
}

/** Tuyết đùn quanh chân vật. */
function bank(b, rng, rx, rz, high) { b.add(MOUND, [0, -0.01, 0], [rx, high * rng.range(0.8, 1.15), rz], FIRN, null, false); }

const icicles = (e, rng, x, y, z, n, span, len) => { for (let i = 0; i < n; i++) e.add(ICICLE, [x + (n > 1 ? (i / (n - 1) - 0.5) * span : 0), y, z], [0.035, len * rng.range(0.4, 1), 0.035], PALE, null, false); };

/** Thông trụi: cành gãy trĩu tuyết chúc xuống, tầng dưới xòe rộng hơn. */
function pine(b, rng, extra, o = {}) {
  const k = o.size ?? rng.range(0.85, 1.12), c = tone(BARK, rng.range(0.8, 1.2)), lean = rng.range(-0.22, 0.22), top = 5.1 * k, turn = rng.range(0, 6.28);
  limb(b, [0, -0.1, 0], [lean * 0.5, top * 0.5, -lean * 0.5], 0.21 * k, c, true);
  limb(b, [lean * 0.5, top * 0.49, -lean * 0.5], [lean, top, -lean], 0.13 * k, c);
  for (let t = 0; t < 7; t++) {
    const u = 0.27 + t * 0.105, y = top * u, r = (1.25 - t * 0.155) * k, x0 = lean * u, n = t > 4 ? 3 : 4;
    for (let i = 0; i < n; i++) {
      if (rng.chance(0.16)) continue;
      const a = turn + t * 1.1 + (i / n) * 6.283, x = Math.cos(a), z = Math.sin(a), l = r * rng.range(0.6, 1), drop = l * rng.range(0.3, 0.5);
      limb(b, [x0, y, -x0], [x0 + x * l, y - drop, z * l - x0], 0.045 * k, c);
      b.add(BLOB, [x0 + x * l * 0.62, y - drop * 0.55 + 0.05, z * l * 0.62 - x0], [l * 0.42, 0.085, 0.15 * k], SNOW, [0, -a, -Math.atan2(drop, l)], false);
    }
  }
  bank(b, rng, 0.9, 0.85, 0.38);
}

/** Thân thông đổ, tuyết phủ lưng, nhũ băng rủ. */
function windfall(b, rng, extra) {
  const c = tone(BARK, 1.1), tilt = rng.range(-0.2, 0.2);
  limb(b, [-1.7, 0.3, tilt], [1.6, 0.42, -tilt], 0.28, c, true);
  for (let i = 0; i < 6; i++) b.add(SHAPE.ball, [-1.4 + i * 0.55, 0.56 + i * 0.015, tilt * (1 - i * 0.36)], [0.36, 0.12, 0.22], SNOW, null, false);
  for (let i = 0; i < 5; i++) limb(b, [-0.9 + i * 0.5, 0.45, 0], [-0.7 + i * 0.5, rng.range(0.8, 1.15), (i % 2 ? 1 : -1) * rng.range(0.2, 0.6)], 0.05, c);
  icicles(ice(b, extra), rng, 0.2, 0.3, 0.27, 9, 2.4, 0.26);
  bank(b, rng, 2, 0.95, 0.3);
}

function boulder(b, rng, extra) {
  const yaw = rng.range(0, 6.28);
  b.add(rng.pick(SHAPE.rocks), [0, 0.36, 0], [0.78, 0.66, 0.7], tone(STONE, 0.8), [0.1, yaw, 0.12]).add(SHAPE.ball, [-0.05, 0.82, -0.05], [0.6, 0.24, 0.55], SNOW, null, false);
  bank(b, rng, 1.35, 1.3, 0.42);
  crystals(ice(b, extra), rng, 3, 0.3, 0.8, 0.13);
}

/** Thác đóng băng đổ từ gờ đá, vật mốc của rừng thông. */
function frozenFall(b, rng, extra) {
  const e = ice(b, extra), rock = tone(STONE, 0.72);
  for (const [x, z, w, h] of [[-0.9, -0.9, 0.95, 1.9], [0.45, -1.05, 1, 2.1], [-1.1, 0.35, 0.75, 1.4]]) b.add(rng.pick(SHAPE.rocks), [x, h * 0.45, z], [w, h * 0.56, w * 0.9], rock, [0, rng.range(0, 6), 0.1]).add(SHAPE.ball, [x, h * 0.97, z], [w * 0.72, 0.16, w * 0.66], SNOW, null, false);
  for (let i = 0; i < 13; i++) {
    const t = i / 12, x = -1.15 + t * 2.3, h = 1.95 - Math.abs(t - 0.6) * 1.1;
    e.add(ICICLE, [x, h, 0.05 - t * 0.35 + rng.range(-0.08, 0.08)], [rng.range(0.1, 0.19), h * rng.range(0.6, 1.02), 0.13], tone(PALE, rng.range(0.7, 1.2)), null, false);
  }
  for (const x of [-0.7, 0.1, 0.8]) e.add(SHAPE.ball, [x, 0, 0.55], [0.55, 0.22, 0.5], tone(PALE, 0.9), null, false);
  bank(b, rng, 2.2, 2.2, 0.4);
}

/** Lửa trại băng: củi cháy xanh trong vòng đá. Ngọn lửa và ánh sáng khai ở `lights`. */
function coldfire(b, rng, extra) {
  for (let i = 0; i < 8; i++) b.add(SHAPE.rocks[i % 3], [Math.cos(i * 0.785) * 0.62, 0.08, Math.sin(i * 0.785) * 0.62], [0.19, 0.15, 0.17], tone(STONE, 0.7), [i, i, 0], false);
  for (let i = 0; i < 5; i++) limb(b, [Math.cos(i * 1.257) * 0.46, 0.04, Math.sin(i * 1.257) * 0.46], [Math.cos(i * 1.257) * -0.08, 0.5, Math.sin(i * 1.257) * -0.08], 0.065, tone(BARK, 0.7));
  extra.glow.add(SHAPE.cyl, [0, 0.06, 0], [0.34, 0.02, 0.34], [0.12, 0.7, 1.9], null, false);
}

/** Trụ băng nhọn mọc từ mặt hồ. */
function iceSpire(b, rng, extra) {
  crystals(ice(b, extra), rng, rng.int(5, 8), 0.5, rng.range(2.2, 3.1), 0.27);
  bank(b, rng, 1.05, 1, 0.24);
}

/** Tảng băng vỡ chồng lên nhau, dài hai ô. */
function floe(b, rng, extra) {
  const e = ice(b, extra);
  for (let i = 0; i < 5; i++) {
    const x = -1.35 + i * 0.66, s = rng.range(0.55, 0.8), tilt = rng.range(0.25, 0.6) * (i % 2 ? 1 : -1);
    e.add(SHAPE.box, [x, 0.36, rng.range(-0.2, 0.2)], [s, 0.2, rng.range(0.9, 1.3)], tone(i % 2 ? PALE : DEEP, rng.range(0.9, 1.3)), [rng.range(-0.25, 0.25), rng.range(-0.25, 0.25), tilt], false);
  }
  bank(b, rng, 2, 1, 0.3);
}

/** Nữ tu khóc: tượng cúi đầu ôm mặt, lệ đóng thành nhũ băng. `flame`: hai tay nâng chảo lửa. */
function nun(b, rng, extra, flame) {
  b.add(SHAPE.box, [0, 0.12, 0], [1.35, 0.24, 1.35], tone(STONE, 0.7)).add(SHAPE.box, [0, 0.36, 0], [1, 0.3, 1], STONE);
  sub(b, extra, 0, 0, 0.785, () => { // mặt quay về camera
    const robe = tone(RIME, 1.15), pale = tone(SNOW, 1.1), e = ice(b, extra);
    b.add(ROBE, [0, 0.5, 0], [0.86, 1, 0.74], robe, null, false).add(VEIL, [0, 1.42, -0.1], [0.92, 1.02, 0.72], tone(CLOAK, 1.5), [0.24, 0, 0], false);
    for (let i = 0; i < 7; i++) limb(b, [(i - 3) * 0.13, 0.5, 0.42 - Math.abs(i - 3) * 0.05], [(i - 3) * 0.06, 1.45, 0.17], 0.028, tone(robe, 0.6)); // nếp áo
    b.add(SHAPE.ball, [0, 2.0, 0.17], [0.16, 0.2, 0.16], pale, [0.45, 0, 0], false);
    for (const s of [-1, 1]) {
      const elbow = [s * 0.4, 1.42, 0.34], hand = flame ? [s * 0.16, 1.56, 0.6] : [s * 0.09, 1.96, 0.34];
      limb(b, [s * 0.28, 1.88, 0.02], elbow, 0.115, robe);
      limb(b, elbow, hand, 0.1, robe);
      b.add(SHAPE.ball, hand, [0.08, flame ? 0.06 : 0.15, 0.06], pale, [0.3, 0, -s * 0.2], false);
      icicles(e, rng, elbow[0], elbow[1] - 0.05, elbow[2], 3, 0.18, 0.45);
      if (!flame) extra.glow.add(ICICLE, [s * 0.07, 1.84, 0.4], [0.026, 0.55, 0.026], [0.22, 0.75, 1.2], null, false);
    }
    for (let i = 0; i < 6; i++) e.add(CRYSTAL, [Math.cos(i * 1.05) * 0.5, 0.18, Math.sin(i * 1.05) * 0.5], [0.12, rng.range(0.35, 0.8), 0.12], tone(DEEP, 1.2), [Math.sin(i * 1.05) * 0.22, 0, -Math.cos(i * 1.05) * 0.22], false);
    if (flame) b.add(SHAPE.bowl, [0, 1.62, 0.62], [0.24, 0.15, 0.24], tone(IRON, 1.5), null, false);
  });
  bank(b, rng, 1.35, 1.3, 0.26);
}
const weeper = (b, rng, extra) => nun(b, rng, extra, false), vigil = (b, rng, extra) => nun(b, rng, extra, true);

/** Vật mốc: người đàn bà băng chìm tới vai trong hồ nước mắt của mình, hai tay hứng lệ, các nữ tu của Isolde quỳ quanh. */
function lament(b, rng, extra) {
  if (b.prop('frost_weeper', [0, 0, 0.7], 0, 0.88)) return; // nhích ra trước và thu lại cho trán lọt khung hình khi đứng ở đường mòn
  pose(b, extra, [0, 0, 0], [0, -0.785, 0], 2.3, () => weeper(b, rng, extra)); // tượng đã tự quay về camera
}

/** Vương miện băng: vành tinh thể khổng lồ, lòng nứt sáng. */
function crown(b, rng, extra) {
  const e = ice(b, extra);
  for (let i = 0; i < 13; i++) {
    const a = 0.785 + 0.75 + (i / 12) * 4.78, far = 0.5 - 0.5 * Math.cos(a - 0.785), h = 0.7 + far * 1.45, x = Math.cos(a), z = Math.sin(a);
    e.add(CRYSTAL, [x * 1.35, -0.05, z * 1.35], [0.32, h * rng.range(0.85, 1), 0.32], tone(i % 3 ? DEEP : PALE, rng.range(0.9, 1.3)), [z * 0.14, a, -x * 0.14], false);
  }
  for (let i = 0; i < 7; i++) extra.glow.add(SHAPE.box, [Math.cos(i * 0.9) * 0.45, 0.03, Math.sin(i * 0.9) * 0.45], [0.95, 0.012, 0.035], [0.1, 0.55, 0.8], [0, -i * 0.9 + rng.range(-0.3, 0.3), 0], false);
  sub(b, extra, -0.35, -0.35, 0.785, () => trooper(b, rng, extra, 2, 0.95));
}

/** Lính lữ đoàn đông cứng. `pose`: 0 chống giáo, 1 giương khiên, 2 với tay kêu cứu, 3 quỳ tựa kiếm. */
function trooper(b, rng, extra, pose, k = 1) {
  const c = tone(STEEL, rng.range(0.75, 0.95)), e = ice(b, extra), kneel = pose === 3, hip = (kneel ? 0.5 : 0.88) * k, P = (x, y, z) => [x * k, hip + y * k, z * k], S = (x, y, z) => [x * k, y * k, z * k];
  for (const s of [-1, 1]) {
    if (kneel && s > 0) { limb(b, P(0.14, 0, 0), P(0.16, -0.05, 0.42), 0.12 * k, c); limb(b, P(0.16, -0.05, 0.42), [0.16 * k, 0, 0.44 * k], 0.1 * k, c, true); } else if (kneel) limb(b, P(-0.14, 0, 0), [-0.16 * k, 0.06, -0.32 * k], 0.12 * k, c, true);
    else limb(b, [s * 0.19 * k, 0, s * 0.1 * k], P(s * 0.12, 0.05, 0), 0.13 * k, c, true);
    b.add(SHAPE.ball, P(s * 0.29, 0.6, 0), S(0.17, 0.13, 0.17), c, null, false).add(BLOB, P(s * 0.28, 0.71, -0.02), S(0.16, 0.06, 0.15), SNOW, null, false);
  }
  const bow = kneel ? 0.38 : pose === 2 ? -0.1 : 0.12;
  b.add(CHEST, P(0, 0, 0), S(0.27, 0.68, 0.19), c, [bow * 0.6, 0, 0], false).add(SHAPE.box, P(0, 0.03, 0), S(0.42, 0.12, 0.3), tone(WOOD, 0.7), null, false);
  const head = P(0, 0.84, kneel ? 0.2 : 0.05);
  b.add(SHAPE.ball, head, S(0.14, 0.17, 0.15), SKIN, null, false).add(SHAPE.cone, [head[0], head[1] + 0.09 * k, head[2] - 0.01], S(0.18, 0.17, 0.19), tone(c, 1.1), [bow, 0, 0], false).add(BLOB, [head[0], head[1] + 0.19 * k, head[2]], S(0.13, 0.06, 0.13), SNOW, null, false);
  // Áo choàng cứng đơ vì băng, tạt theo chiều gió.
  sheet(extra.cloth, 5, 5, (u, v) => [(u - 0.5) * (0.5 + v * 0.35) * k - v * v * 0.25 * k, hip + (0.64 - v * (kneel ? 1 : 1.25)) * k, (-0.2 - v * 0.3 - 0.07 * Math.sin(u * 14) * v) * k, 0, tone(v > 0.75 ? RIME : CLOAK, v > 0.75 ? 0.45 : 1)]);
  const arm = (s, elbow, hand) => { limb(b, P(s * 0.29, 0.55, 0), P(...elbow), 0.08 * k, c); limb(b, P(...elbow), P(...hand), 0.07 * k, c); };
  if (pose === 0) {
    arm(1, [0.42, 0.3, 0.12], [0.36, 0.5, 0.36]); arm(-1, [-0.4, 0.25, 0.05], [-0.3, -0.02, 0.15]);
    limb(b, [0.4 * k, 0, 0.4 * k], [0.34 * k, 2.15 * k, 0.36 * k], 0.03 * k, OAK);
    b.add(SPIRE, [0.34 * k, 2.24 * k, 0.36 * k], S(0.06, 0.26, 0.03), tone(STEEL, 1.4), null, false);
  } else if (pose === 1) {
    arm(-1, [-0.34, 0.32, 0.25], [-0.12, 0.3, 0.42]); arm(1, [0.45, 0.7, -0.1], [0.4, 0.98, 0.05]);
    b.add(SHAPE.taper, P(-0.08, 0.2, 0.5), S(0.6, 0.95, 0.12), tone(CLOAK, 1.7), [Math.PI, 0, 0], false).add(SHAPE.box, P(-0.08, 0.25, 0.58), S(0.08, 0.7, 0.04), tone(STEEL, 1.2), null, false);
    b.add(SHAPE.box, P(0.36, 1.28, 0.2), S(0.05, 0.7, 0.12), tone(STEEL, 1.4), [0.5, 0, 0.1], false);
  } else if (pose === 2) { arm(1, [0.38, 0.72, 0.28], [0.26, 0.98, 0.55]); arm(-1, [-0.42, 0.3, 0.1], [-0.12, 0.36, 0.26]); } else {
    arm(1, [0.34, 0.3, 0.3], [0.04, 0.42, 0.46]); arm(-1, [-0.34, 0.3, 0.3], [-0.04, 0.4, 0.46]);
    b.add(SHAPE.box, [0, 0.55 * k, 0.48 * k], S(0.1, 1.1, 0.04), tone(STEEL, 1.4), null, false).add(SHAPE.box, [0, 0.95 * k, 0.48 * k], S(0.4, 0.06, 0.07), IRON, null, false);
  }
  // Vỏ băng dâng từ chân tới ngang hông.
  for (let i = 0; i < 6; i++) e.add(CRYSTAL, [Math.cos(i * 1.05) * 0.2 * k, -0.05, Math.sin(i * 1.05) * 0.2 * k], [0.2 * k, rng.range(0.6, 1.35) * k, 0.2 * k], tone(PALE, rng.range(0.7, 1)), [Math.sin(i * 1.05) * 0.16, i, -Math.cos(i * 1.05) * 0.16], false);
}
const soldier = (b, rng, extra) => { sub(b, extra, 0, 0, 0.785 + rng.range(-1.1, 1.1), () => trooper(b, rng, extra, rng.int(0, 3))); bank(b, rng, 1.05, 1, 0.3); };

/** Hàng khiên cuối cùng của lữ đoàn, lá cờ còn đứng. */
function lastStand(b, rng, extra) {
  for (const [x, z, pose] of [[-0.95, 0.75, 1], [0.75, -0.95, 1], [-0.1, -0.1, 0], [0.45, 0.8, 3]]) sub(b, extra, x, z, 0.785 + rng.range(-0.25, 0.25), () => trooper(b, rng, extra, pose, 0.92));
  limb(b, [-1.05, 0, -1.05], [-0.95, 2.36, -1.05], 0.05, OAK);
  sheet(extra.cloth, 6, 7, (u, v) => [-0.98 + u * 1.15, 2.26 - v * (0.85 + 0.3 * Math.sin(u * 19)), -1.03 - u * 0.1, u * 0.7, Math.abs(u - 0.5) < 0.07 || Math.abs(v - 0.4) < 0.07 ? [0.5, 0.56, 0.62] : [0.07, 0.13, 0.32]]);
  crystals(ice(b, extra), rng, 5, 0.6, 1.1, 0.2);
  bank(b, rng, 2.3, 2.2, 0.36);
}

/** Xe trượt gãy càng, hòm lăn xuống tuyết. */
function sled(b, rng, extra) {
  const lean = 0.16;
  for (const s of [-1, 1]) {
    limb(b, [-1.4, 0.1 + (s > 0 ? 0 : 0.12), s * 0.5], [s > 0 ? 0.35 : 1.1, 0.12, s * 0.5], 0.06, OAK, true);
    if (s < 0) { limb(b, [1.05, 0.12, -0.5], [1.5, 0.42, -0.5], 0.055, OAK); limb(b, [1.5, 0.42, -0.5], [1.45, 0.75, -0.5], 0.05, OAK); } else limb(b, [0.6, 0.04, 0.85], [1.5, 0.12, 0.6], 0.055, OAK);
    for (const x of [-1.1, -0.3, 0.4]) limb(b, [x, 0.1, s * 0.5], [x, 0.44, s * 0.46], 0.04, OAK);
  }
  for (let i = 0; i < 7; i++) b.add(SHAPE.box, [-1.2 + i * 0.32, 0.47 - i * 0.02, 0], [0.27, 0.05, 1.15], tone(WOOD, rng.range(0.9, 1.4)), [lean * 0.5, rng.range(-0.06, 0.06), -0.06], false);
  for (const [x, y, z, s, r] of [[-0.85, 0.75, -0.1, 0.52, 0.1], [-0.2, 0.7, 0.15, 0.42, 0.4], [1.05, 0.2, 0.25, 0.42, 0.9]]) b.add(SHAPE.box, [x, y, z], [s, s * 0.85, s], tone(WOOD, 1.2), [0, r, 0]).add(SHAPE.box, [x, y, z], [s * 1.04, s * 0.12, s * 1.04], IRON, [0, r, 0], false).add(BLOB, [x, y + s * 0.45, z], [s * 0.55, 0.08, s * 0.5], SNOW, [0, r, 0], false);
  icicles(ice(b, extra), rng, -0.4, 0.42, 0.58, 7, 1.6, 0.26);
  bank(b, rng, 2.1, 1.1, 0.24);
}

/** Dây cờ cầu nguyện rách giữa hai cọc. */
function prayer(b, rng, extra) {
  const sag = (u) => 2.45 - 0.55 * Math.sin(u * Math.PI) - u * 0.15;
  for (const s of [-1, 1]) { limb(b, [s * 1.72, -0.1, 0], [s * 1.62, 2.6, 0], 0.06, OAK, true); b.add(SHAPE.ball, [s * 1.7, 0.05, 0], [0.32, 0.26, 0.32], SNOW, null, false); }
  for (let i = 0; i < 8; i++) limb(b, [-1.62 + i * 0.405, sag(i / 8), 0], [-1.62 + (i + 1) * 0.405, sag((i + 1) / 8), 0], 0.014, ROPE);
  for (let i = 0; i < 8; i++) if (!rng.chance(0.14)) {
    const u = (i + 0.5) / 8, x = -1.62 + u * 3.24, len = rng.range(0.32, 0.52), c = tone(FLAGS[i % 5], rng.range(0.8, 1.2)), tear = rng.range(0, 6);
    sheet(extra.cloth, 3, 3, (p, v) => [x + (p - 0.5) * 0.3 - v * 0.2, sag(u) - v * len * (0.85 + 0.25 * Math.sin(p * 9 + tear)), v * 0.12, v * 0.8, c]);
  }
}

/** Mộ gò tuyết: kiếm cắm, mũ treo trên chuôi. */
function cairn(b, rng) {
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.17 * Math.sqrt(i); b.add(SHAPE.rocks[i % 3], [Math.cos(a) * r, 0.34 - r * 0.45, Math.sin(a) * r], [0.27, 0.2, 0.24], tone(STONE, rng.range(0.6, 0.85)), [i, i, 0]); }
  const lean = rng.range(-0.14, 0.14);
  b.add(SHAPE.box, [0, 0.85, 0], [0.11, 0.95, 0.04], tone(STEEL, 1.3), [0, 0, lean], false).add(SHAPE.box, [-lean * 0.35, 1.22, 0], [0.44, 0.07, 0.08], IRON, [0, 0, lean], false);
  b.add(SHAPE.cone, [-lean * 0.7, 1.5, 0], [0.19, 0.22, 0.2], STEEL, [0.15, 0, lean], false).add(BLOB, [-lean * 0.7, 1.62, 0], [0.14, 0.06, 0.14], SNOW, null, false);
  bank(b, rng, 1.2, 1.15, 0.36);
}

/** Lửa hiệu của lữ đoàn: chảo sắt trên ba ngọn giáo. */
function beacon(b, rng) {
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4, x = Math.cos(a), z = Math.sin(a); limb(b, [x * 0.62, -0.05, z * 0.62], [x * -0.18, 1.5, z * -0.18], 0.045, OAK, true); }
  b.add(SHAPE.bowl, [0, 1.02, 0], [0.42, 0.26, 0.42], tone(IRON, 1.5), null, false).add(SHAPE.cyl, [0, 1.16, 0], [0.45, 0.05, 0.45], IRON, null, false);
  for (let i = 0; i < 2; i++) b.add(SHAPE.taper, [Math.cos(i * 2.4 + 0.6) * 0.62, 0.36, Math.sin(i * 2.4 + 0.6) * 0.62], [0.55, 0.75, 0.1], tone(CLOAK, 1.7), [Math.PI - 0.35, -i * 2.4 + 1, 0]);
  bank(b, rng, 1.2, 1.15, 0.24);
}

// Vật rải: đều thấp để không lẫn với quái.
const scatter = {
  shards(b, rng, extra) { crystals(ice(b, extra), rng, rng.int(3, 6), 0.4, rng.range(0.25, 0.5), 0.09); },
  reeds: (b, rng) => grass(b, rng, [0.62, 0.7, 0.82]),
  twigs(b, rng) { for (let i = 0; i < 4; i++) limb(b, [rng.range(-0.5, 0.5), 0.03, rng.range(-0.5, 0.5)], [rng.range(-0.5, 0.5), rng.range(0.05, 0.22), rng.range(-0.5, 0.5)], 0.03, BARK); },
  arrows(b, rng) { for (let i = rng.int(2, 5); i > 0; i--) { const x = rng.range(-0.6, 0.6), z = rng.range(-0.6, 0.6); limb(b, [x, -0.05, z], [x - 0.22, 0.55, z + 0.1], 0.016, OAK); b.add(SHAPE.box, [x - 0.2, 0.5, z + 0.09], [0.07, 0.16, 0.02], RIME, [0, 0, 0.35], false); } },
  shield(b, rng) { b.add(SHAPE.taper, [0, 0.07, 0], [0.55, 0.9, 0.1], tone(CLOAK, 1.8), [Math.PI / 2 - 0.12, rng.range(0, 6), 0], false).add(SHAPE.ball, [0.3, 0, 0.2], [0.35, 0.12, 0.3], SNOW, null, false); },
};

/** Khoảng cách từ (x, z) vào trong mép băng; âm là trên tuyết. */
function shore(lakes, x, z) {
  let best = -8;
  for (const l of lakes) {
    const dx = x - l.x, dz = z - l.z, a = Math.atan2(dz, dx);
    best = Math.max(best, l.r * (1 + 0.13 * Math.sin(a * 2 + l.p) + 0.07 * Math.sin(a * 5 - l.p * 2)) - Math.hypot(dx, dz));
  }
  return best;
}

/** Hồ băng nằm giữa các bãi Hồ Gương, thêm vài ao nhỏ rải trong miền đó. */
function finish(d, rng) {
  const lakes = d.rooms.filter((r) => r.biome === 'mirror' && r.kind !== 'lair').map((r) => ({ x: toWorld(r.cx), z: toWorld(r.cz), r: Math.min(r.w, r.h) * 1.2 + 1.5, p: rng.range(0, 6.28) }));
  for (let i = 0; i < 260 && lakes.length < 13; i++) {
    const x = rng.range(12, d.size * 2 - 12), z = rng.range(12, d.size * 2 - 12), r = rng.range(3.5, 6);
    if (d.biomeAt(x, z) !== 'mirror' || lakes.some((l) => Math.hypot(l.x - x, l.z - z) < l.r + r + 2)) continue;
    if (d.arena && Math.hypot(d.arena.x - x, d.arena.z - z) < d.arena.radius + r + 1) continue;
    lakes.push({ x, z, r, p: rng.range(0, 6.28) });
  }
  d.lakes = lakes;
  d.slick = (x, z) => shore(lakes, x, z) > 0;
  const snow = d.paint, clamp = (v) => Math.min(1, Math.max(0, v));
  // Dưới băng là nước tối; tấm phủ vẽ vết nứt và ánh trời lên trên nên bóng đổ vẫn thấy.
  d.paint = (x, z) => { const k = clamp(shore(lakes, x, z) / 1.6 + 0.4); return snow(x, z).map((v, i) => v * (1 - k) + [0.1, 0.2, 0.32][i] * k); };
}

const SKY = /* glsl */`
  // Dải cực quang trôi chậm: xanh lục ở lõi, tím ở viền.
  vec3 aurora(vec2 p) {
    float bend = texture2D(uNoise, p * 0.0045 + uTime * 0.0012).r * 9.0, w = dot(p, vec2(0.105, -0.06)) + bend + uTime * 0.09;
    float core = pow(0.5 + 0.5 * sin(w), 4.0), edge = pow(0.5 + 0.5 * sin(w + 1.15), 5.0), fold = 0.45 + 0.9 * texture2D(uNoise, p * vec2(0.021, 0.013) + uTime * 0.006).g;
    return (vec3(0.05, 0.85, 0.42) * core + vec3(0.42, 0.16, 0.95) * edge) * fold;
  }`;

/** Tấm phủ sát đất: vân tuyết theo gió, ánh cực quang, mặt hồ nứt. Một lần vẽ, không thêm đèn. */
function ground(d, uniforms) {
  const n = d.size * 2, depth = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) depth[j * n + i] = shore(d.lakes, i + 0.5, j + 0.5);
  const map = new THREE.DataTexture(Uint16Array.from(depth, THREE.DataUtils.toHalfFloat), n, n, THREE.RedFormat, THREE.HalfFloatType);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(n, n).rotateX(-Math.PI / 2).translate(n / 2, 0.016, n / 2), new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uIce: { value: map } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec3 vWorld; void main() { vWorld = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise, uBake, uIce; uniform float uTime, uSpan; varying vec3 vWorld;
      ${SKY}
      vec2 cell(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5); }
      // Khoảng cách tới ranh giữa hai mảng băng.
      float crack(vec2 p) {
        vec2 id = floor(p), f = p - id; float a = 8.0, b = 8.0;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
          vec2 g = vec2(float(i), float(j)); float r = length(g + cell(id + g) - f);
          if (r < a) { b = a; a = r; } else b = min(b, r);
        }
        return b - a;
      }
      void main() {
        vec2 p = vWorld.xz; vec4 bake = texture2D(uBake, p / uSpan);
        if (bake.a < 0.5) discard;
        vec4 broad = texture2D(uNoise, p * 0.019), fine = texture2D(uNoise, p * 0.16);
        float inside = texture2D(uIce, p / uSpan).r + (fine.r - 0.5) * 0.9, k = smoothstep(0.0, 0.3, inside);
        // Tuyết: gờ gió thổi xiên, xoắn quanh những chỗ nhiễu dày.
        vec2 q = p + (broad.rg - 0.5) * 9.0; float along = dot(q, vec2(0.915, -0.404)), across = dot(q, vec2(0.404, 0.915));
        float ridge = texture2D(uNoise, vec2(along * 0.022, across * 0.13)).g, comb = texture2D(uNoise, vec2(along * 0.06, across * 0.42)).r;
        float hollow = smoothstep(0.54, 0.36, ridge) * 0.42 + smoothstep(0.5, 0.36, comb) * 0.2, crest = smoothstep(0.54, 0.66, ridge) * 0.09 + smoothstep(0.55, 0.7, comb) * 0.04;
        vec3 sky = aurora(p);
        float glint = step(0.9965, fract(sin(dot(floor(p * 22.0), vec2(12.9898, 78.233))) * 43758.5)) * pow(0.5 + 0.5 * sin(uTime * 1.7 + p.x * 9.0 + p.y * 7.0), 6.0);
        vec3 color = vec3(0.07, 0.11, 0.2) * hollow + vec3(0.55, 0.68, 0.9) * crest + sky * 0.085 * (1.0 - hollow) + glint * vec3(0.5, 0.7, 0.9);
        float cover = hollow;
        if (k > 0.0) {
          vec3 eye = normalize(vWorld - cameraPosition); vec2 slope = eye.xz / -eye.y;
          // Nứt trên mặt sắc và sáng; lớp dưới lệch theo góc nhìn nên thấy độ sâu.
          float top = crack(p * 0.3 + fine.rg * 0.16), web = crack(p * 1.05 + fine.gr * 0.2), low = crack((p + slope * 0.9) * 0.42 + 5.0);
          float split = smoothstep(0.012 + 0.03 * broad.a * broad.a, 0.0, top) * (0.25 + 0.9 * smoothstep(0.35, 0.7, broad.r)) + smoothstep(0.035, 0.0, web) * 0.16 * smoothstep(0.55, 0.75, broad.b + top * 0.2), under = smoothstep(0.13, 0.0, low) * smoothstep(0.3, 0.65, fine.b * 0.4 + broad.a * 0.6);
          vec3 body = mix(vec3(0.005, 0.028, 0.065), vec3(0.018, 0.11, 0.16), smoothstep(0.3, 0.75, texture2D(uNoise, (p + slope * 1.4) * 0.045).r) * 0.8 + 0.5 * smoothstep(1.8, 0.0, inside));
          body += vec3(0.015, 0.11, 0.16) * under + vec3(0.26, 0.42, 0.52) * split + aurora(p * 1.15 + reflect(eye, vec3(0.0, 1.0, 0.0)).xz * 11.0) * 0.13 + bake.rgb * 0.1;
          float rime = smoothstep(0.55, 0.0, inside) * 0.5 + smoothstep(0.6, 0.78, broad.g * 0.6 + comb * 0.4) * 0.45;
          body = mix(body, vec3(0.3, 0.38, 0.5), rime);
          color = mix(color, body * 0.86, k); cover = mix(cover, 0.8, k);
        }
        gl_FragColor = vec4(color, cover);
      }`,
  }));
  m.renderOrder = -1; // dưới mọi vết, vòng báo đòn và bóng chân
  m.matrixAutoUpdate = false;
  return m;
}

/** Băng trong mờ: lõi tối, rìa sáng, hắt cực quang. */
function clear(builder, uniforms) {
  const m = new THREE.Mesh(builder.build(), new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uMoon: { value: MOON_DIR } }, transparent: true,
    vertexShader: 'attribute vec3 color; varying vec3 vWorld, vN, vC; void main() { vWorld = position; vN = normal; vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise, uBake; uniform float uTime, uSpan; uniform vec3 uMoon, uFocus; varying vec3 vWorld, vN, vC;
      ${SKY}
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vWorld); float rim = pow(1.0 - abs(dot(n, v)), 2.2), lit = max(dot(n, uMoon), 0.0), spark = pow(max(dot(reflect(-uMoon, n), v), 0.0), 24.0);
        float vein = texture2D(uNoise, vec2((vWorld.x - vWorld.z) * 0.22, vWorld.y * 0.09 + (vWorld.x + vWorld.z) * 0.05)).g;
        vec3 c = vC * (0.32 + 0.75 * lit + 0.55 * smoothstep(0.45, 0.7, vein)) + vec3(0.3, 0.6, 0.8) * (rim * 0.55 + spark * 0.9) + aurora(vWorld.xz) * 0.09 + texture2D(uBake, vWorld.xz / uSpan).rgb * vC * 1.4;
        // Trụ băng chắn giữa camera và người chơi thì gần như trong suốt.
        vec3 toCam = normalize(cameraPosition - uFocus), off = vWorld - uFocus; float ahead = dot(off, toCam);
        float clear = ahead > 0.9 && vWorld.y > 0.55 ? 0.2 + 0.8 * smoothstep(0.55, 1.2, length(off - toCam * ahead)) : 1.0;
        gl_FragColor = vec4(c, clamp(0.62 + rim * 0.35 + smoothstep(0.6, 0.0, vWorld.y) * 0.2, 0.0, 0.97) * clear);
      }`,
  }));
  m.castShadow = true;
  m.matrixAutoUpdate = false;
  return m;
}

const cold = (y, scale, out = 0) => [[out, y, out, scale, { color: FLAME, witch: 2 }]];
const laden = baked(pine, ['frost_pine0', 'frost_pine1', 'frost_pine2'], { spin: 3.14, k: [0.88, 1.06] });
const RIMED = [0.6, 0.7, 0.86], HEATH = [0.34, 0.36, 0.48];
const rim = (b, rng) => {
  if (rng.chance(0.75)) laden(b, rng, null, { size: rng.range(0.9, 1.3) });
  else if (!b.prop('cliff_rubble', undefined, 0, 1.7, tone(STONE, 0.8))) { b.add(rng.pick(SHAPE.rocks), [0, 0.5, 0], [1.1, 1.5, 1], tone(STONE, 0.8), [0, rng.range(0, 6), 0.1]).add(SHAPE.ball, [0, 1.75, 0], [0.7, 0.3, 0.65], SNOW, null, false); }
};

// Cổng băng nhọn mọc chéo; chưa nạp đạo cụ thì vài cột băng thẳng.
const iceRing = (b) => {
  if (b.prop('canh_cong_bang')) return;
  for (const s of [-1, 1]) b.add(SHAPE.taper, [s * 2.1, 1.6, 0], [0.5, 3.2, 0.5], SNOW).add(SHAPE.taper, [s * 2.6, 0.8, 0.2], [0.35, 1.6, 0.35], SNOW);
};

/** Một bên cổng đèo: tượng người trùm áo ôm mặt, bên phải đã gãy ngang ngực; nhũ băng rủ quanh vai, đèn lửa lạnh đặt trên tay đòn. */
function mournGate(b, rng, extra, { side: s }) {
  const X = s * 0.55, whole = s < 0, e = ice(b, extra);
  if (!b.prop(whole ? 'da_khoc0' : 'da_khoc1', [X, 0, 0], -s * 0.35, whole ? 1.12 : 1.2, tone(STONE, 0.85))) {
    b.add(SHAPE.box, [X, 0.3, 0], [2.5, 0.6, 2.2], tone(STONE, 0.7)).add(ROBE, [X, 0.6, 0], [1.6, whole ? 2.4 : 1.4, 1.4], tone(STONE, 0.9), null, false);
    if (whole) b.add(VEIL, [X, 3.4, 0], [1.6, 1.8, 1.3], tone(STONE, 0.8), [0.24, 0, 0], false);
  }
  sub(b, extra, X, 0, 0, () => { bank(b, rng, 1.7, 1.5, 0.5); crystals(e, rng, 4, 1.0, 1.4, 0.16); });
  for (let i = 0; i < 9; i++) { const a = i * 0.7, h = rng.range(0.35, 0.9); e.add(ICICLE, [X + Math.cos(a) * 0.95, whole ? 3.5 : 2.5, Math.sin(a) * 0.8], [0.07, h, 0.07], PALE, null, false); }
  // Chảo lửa lạnh khớp với đèn cổng khai trong wild.js: (-s·0,35; 2,5; 1,35).
  limb(b, [X, 2.1, 0.6], [-s * 0.35, 2.3, 1.35], 0.07, tone(BARK, 0.6));
  b.add(SHAPE.bowl, [-s * 0.35, 2.4, 1.35], [0.2, 0.2, 0.2], tone(STONE, 0.5), null, false);
  extra.glow.add(SHAPE.ball, [-s * 0.35, 2.52, 1.35], [0.13, 0.09, 0.13], [0.2, 0.9, 1.9], null, false);
}

export default {
  gate: { post: mournGate, ring: iceRing, light: { color: 0x24587a, flame: false } },
  ground: 'soil',
  path: [0.62, 0.62, 0.72],
  mist: [0.2, 0.27, 0.38, 0.5],
  sea: [[0.03, 0.05, 0.09], [0.13, 0.2, 0.29]],
  shaft: [0.32, 0.8, 0.72],
  mood: { fog: 0x1b2a42, density: 0.0085, sky: 0xaecbf5, ground: 0x51618a, ambient: 1.1, moon: 0xd4e4ff, moonPower: 2.7, lamp: 70 },
  landmark: { r: 4.4, high: 4, road: true, draw: lament, lights: [[0, 1.2, 3.6, 0.28, { color: 0x6fd8ff, flame: false, halo: false }], [-2.05, 1.05, 3.8, 0.22, { color: 0x6fd8ff, flame: false }], [2.3, 1.0, 3.9, 0.22, { color: 0x6fd8ff, flame: false }]] },
  props: {
    pine: { top: 6.2, slim: true }, iceSpire: { top: 3.3, slim: true }, prayer: { w: 2, top: 2.8, slim: true },
    windfall: { w: 2, top: 1.3 }, boulder: { top: 1.3 }, floe: { w: 2, top: 1.1 }, weeper: { top: 2.5 }, soldier: { top: 2.5 }, sled: { w: 2, top: 1.3 }, cairn: { top: 1.8 },
    frozenFall: { w: 2, h: 2, top: 2.45 }, crown: { w: 2, h: 2, top: 2.45 }, lastStand: { w: 2, h: 2, top: 2.45 },
    coldfire: { top: 0.6, lights: cold(0.2, 1) }, vigil: { top: 2.5, lights: cold(1.68, 0.55, 0.44) }, beacon: { top: 1.6, lights: cold(1.12, 0.95) },
  },
  make: {
    pine: laden, prayer, floe, soldier, crown, coldfire, vigil, beacon,
    iceSpire: baked(iceSpire, ['frost_ice0', 'frost_ice1'], { spin: 3.14 }), windfall: baked(windfall, ['frost_log0']), boulder: baked(boulder, ['frost_rock0', 'frost_rock1'], { spin: 0.6 }),
    weeper: baked(weeper, ['frost_nun0'], { spin: 0.2, k: [0.98, 1.02] }), sled: baked(sled, ['frost_sled0'], { spin: 0.08 }), cairn: baked(cairn, ['frost_grave0', 'frost_grave1', 'frost_grave2'], { spin: 0.35 }),
    frozenFall: baked(frozenFall, ['frost_fall0'], { spin: 0.1, k: [1, 1] }), lastStand: baked(lastStand, ['frost_tower0'], { spin: 0.1, k: [1, 1] }),
  },
  pebble: 'frost_pebble',
  scatter,
  finish,
  dress(scene, d, uniforms, extra) {
    scene.add(ground(d, uniforms));
    meadow(scene, d, uniforms);
    if (extra.ice) scene.add(clear(extra.ice, uniforms));
  },
  biomes: {
    pines: {
      names: ['Rừng Thông Chết Cóng', 'Trảng Gió Rít', 'Dốc Sói Đói', 'Khe Tuyết Lở'], label: '#cfe0ee',
      big: ['frozenFall'], fire: 'coldfire', edge: ['pine', 'pine', 'windfall', 'boulder', 'pine'], stray: ['pine', 'pine', 'pine', 'pine', 'windfall', 'boulder'], density: 0.17,
      soil: [0.82, 0.92, 1.1], cliff: [0.86, 0.98, 1.24], straw: [0.62, 0.7, 0.82],
      lush: 0.34, plants: [['tuft', RIMED], ['thorn', HEATH], ['tall', RIMED, 0.85]],
      litter: 0.2, small: ['twigs', 'twigs', 'bones'], rimChance: 0.45, rim,
    },
    mirror: {
      names: ['Hồ Gương Nứt', 'Vịnh Nữ Tu Khóc', 'Mắt Băng', 'Bờ Lệ Đông'], label: '#8fe3f2',
      big: ['crown'], fire: 'vigil', edge: ['iceSpire', 'iceSpire', 'floe', 'weeper'], stray: ['iceSpire', 'iceSpire', 'floe', 'weeper', 'boulder'], density: 0.08,
      soil: [0.72, 0.9, 1.12], cliff: [0.6, 0.86, 1.2], straw: [0.6, 0.72, 0.85],
      lush: 0.24, plants: [['tuft', RIMED], ['tall', RIMED]],
      litter: 0.24, small: ['shards'], rimChance: 0.2, rim,
    },
    brigade: {
      names: ['Nghĩa Địa Lữ Đoàn', 'Trại Không Ai Dậy', 'Hàng Khiên Cuối', 'Dốc Xe Gãy'], label: '#c3c6ee',
      big: ['lastStand'], fire: 'beacon', edge: ['soldier', 'soldier', 'cairn', 'sled', 'prayer'], stray: ['soldier', 'soldier', 'cairn', 'cairn', 'sled', 'prayer', 'boulder'], density: 0.09,
      soil: [0.8, 0.86, 1.08], cliff: [0.82, 0.88, 1.2], straw: [0.6, 0.66, 0.8],
      lush: 0.28, plants: [['thorn', HEATH], ['tuft', RIMED]],
      litter: 0.24, small: ['arrows', 'arrows', 'shield', 'bones', 'skeleton'], rimChance: 0.15, rim,
    },
  },
};
