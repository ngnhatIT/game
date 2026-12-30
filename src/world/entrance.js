import * as THREE from 'three';
import { makeRng } from '../core/rng.js';
import { cellAt, toCell, toWorld } from './dungeon.js';
import { findPath } from './pathfinding.js';
import { prop } from './propModels.js';
import { SHAPE, flat } from './props.js';
import { tone } from './townProps.js';
import { ceiling, landmarkSite } from './wildProps.js';

// Lối lát dẫn từ miệng cổng về vật mốc, mỗi vùng một kiểu. Mặt trên không quá 0,05 m như ván rải sẵn, để vùng báo đòn không bị che.
// Mỗi hàm đặt một hàng: x ngang lối, z dọc lối, `k` là số thứ tự hàng.
const HEX = flat(new THREE.CylinderGeometry(1, 1, 1, 6));
const slab = (b, x, z, w, l, color, yaw = 0, top = 0.035) => b.add(SHAPE.box, [x, top - 0.05, z], [w, 0.1, l], color, [0, yaw, 0], false);
const planks = (color, w) => ({ step: 0.36, row: (b, r) => slab(b, r.range(-0.15, 0.15), 0, r.range(w - 0.5, w), 0.31, tone(color, r.range(0.55, 1)), r.range(-0.05, 0.05)) });
export const TRAILS = {
  wild: { step: 0.98, row(b, r) { let x = -1.35; while (x < 1.1) { const w = r.range(0.65, 1.15); if (r.chance(0.86)) slab(b, x + w / 2, r.range(-0.06, 0.06), w - 0.08, r.range(0.78, 0.92), tone([0.62, 0.66, 0.66], r.range(0.65, 1.1)), r.range(-0.05, 0.05)); x += w; } } },
  swamp: planks([0.36, 0.33, 0.2], 2.6),
  ash: { step: 0.88, row(b, r, k) { for (const i of [-1, 0, 1]) { const x = i * 1.02 + (k % 2 ? 0.51 : 0); if (r.chance(0.3)) b.add(HEX, [x, -0.03, 0], [0.62, 0.08, 0.62], [3.4, 0.75, 0.1], null, false); if (r.chance(0.86)) b.add(HEX, [x, -0.02, 0], [0.53, 0.11, 0.53], tone([0.3, 0.27, 0.27], r.range(0.7, 1.25)), null, false); } } },
  abbey: { step: 1.02, row(b, r, k) { for (const i of [-1, 0, 1]) if (r.chance(0.9)) { slab(b, i * 1.02, 0, 0.97, 0.97, tone((i + k) % 2 ? [0.5, 0.42, 0.34] : [1.05, 0.92, 0.7], r.range(0.8, 1.05))); if (!i && k % 2) slab(b, 0, 0, 0.5, 0.5, [0.12, 0.26, 0.55], Math.PI / 4, 0.042); } } },
  frost: { step: 0.95, row(b, r) { for (const i of [-1, 0, 1]) if (r.chance(0.82)) b.add(HEX, [i * 0.95 + r.range(-0.12, 0.12), -0.015, r.range(-0.12, 0.12)], [r.range(0.42, 0.6), 0.1, r.range(0.42, 0.6)], tone([0.1, 0.42, 0.78], r.range(0.7, 1.3)), [0, r.range(0, 6), 0], false); } },
  salt: { step: 0.75, row(b, r, k) { slab(b, 0, 0, r.range(1.9, 2.2), 0.26, tone([0.4, 0.3, 0.24], r.range(0.6, 1)), r.range(-0.05, 0.05), 0.03); if (k % 9 !== 6) for (const i of [-0.72, 0.72]) slab(b, i, 0, 0.09, 0.78, [0.34, 0.26, 0.24], 0, 0.05); } },
  harbor: planks([0.62, 0.45, 0.28], 2.9),
  mill: { step: 0.5, row(b, r) { for (const i of [-0.75, 0.75]) slab(b, i + r.range(-0.04, 0.04), 0, 0.3, 0.52, tone([0.2, 0.14, 0.08], r.range(0.8, 1.1)), 0, 0.012); for (let n = 0; n < 9; n++) slab(b, r.range(-1.4, 1.4), r.range(-0.3, 0.3), 0.05, r.range(0.4, 0.9), tone([1.15, 0.8, 0.28], r.range(0.6, 1.1)), r.range(-0.7, 0.7), 0.02 + n * 0.002); } },
  coral: { step: 0.8, row(b, r) { for (const i of [-0.95, 0, 0.95]) if (r.chance(0.85)) { const s = r.range(0.32, 0.5), x = i + r.range(-0.15, 0.15), c = r.pick([[0.95, 0.5, 0.55], [0.75, 0.6, 0.95], [0.4, 0.75, 0.85]]); b.add(SHAPE.cyl, [x, -0.02, 0], [s, 0.1, s * 0.85], tone(c, r.range(0.6, 0.95)), null, false).add(SHAPE.cyl, [x, -0.015, 0.06], [s * 0.5, 0.1, s * 0.42], tone(c, 1.4), null, false); } } },
};

// Bố cục lúc vừa vào vùng: hai hàng cọc mốc thấp dẫn mắt từ cổng về phía vật mốc, bóng lớn trên vách đóng khung hai bên, tiền cảnh nhô lên từ vực gần máy quay.
// mark: [đạo cụ, cỡ] cao không quá 1,1 m, người đi qua được như mọi vật rải; tall: [đạo cụ, cỡ] đứng ngoài đất đi được.
export const ENTRANCES = {
  wild: { mark: [['wild_grave1', 0.4], ['wild_grave3', 0.42]], tall: [['wild_tree2', 1.25], ['wild_tree0', 1.2], ['wild_crag1', 1.3]] },
  swamp: { mark: [['swamp_shroom1', 0.42], ['swamp_shroom0', 0.45]], tall: [['swamp_drowned0', 1.15], ['swamp_mangrove1', 1.25], ['swamp_drowned1', 1.2]] },
  ash: { mark: [['ash_basalt0', 0.42], ['ash_basalt1', 0.46]], tall: [['ash_ribs0', 1.7], ['ash_colon0', 1.7], ['ash_tree2', 1.05]] },
  abbey: { mark: [['abbey_column2', 0.42]], tall: [['da_tru0', 0.95], ['da_cua', 1], ['da_tru1', 1.1]] },
  frost: { mark: [['frost_ice1', 0.34], ['frost_ice0', 0.3]], tall: [['frost_tower0', 1.6], ['da_khoc0', 1.1], ['frost_ice0', 1.8]] },
  salt: { mark: [['salt_gem1', 0.42], ['salt_gem0', 0.36]], tall: [['salt_ribs0', 1.9], ['salt_hulk0', 1.6], ['salt_pillar0', 1.8]] },
  harbor: { mark: [['harbor_bollard0', 0.72]], tall: [['harbor_mast0', 1], ['harbor_ship0', 1.2], ['harbor_crane0', 1.05]] },
  mill: { mark: [['mill_shock0', 0.48]], tall: [['mill_sail0', 1.1], ['mill_hay0', 1.5], ['wild_tree1', 1.2]] },
  coral: { mark: [['coral_tube0', 0.34], ['coral_brain0', 0.42]], tall: [['coral_tree2', 1.35], ['coral_arch0', 1.6], ['coral_tree0', 1.3]] },
};

/** Lối từ cổng tới vật mốc, lấy điểm cách đều: [{x, z, ux, uz}] world. */
export function route(d, step, long) {
  const site = landmarkSite(d), sx = toWorld(d.start.cx), sz = toWorld(d.start.cz), h = Math.SQRT1_2, last = d.rooms.at(-1), out = [];
  const to = site ? [site.x + (site.r + 3) * h, site.z + (site.r + 3) * h] : [toWorld(last.cx), toWorld(last.cz)];
  const gate = d.exits.map((e) => ({ x: toWorld(e.x), z: toWorld(e.z) })).sort((a, b) => Math.hypot(a.x - sx, a.z - sz) - Math.hypot(b.x - sx, b.z - sz))[0];
  let walked = 0, next = step, { x: px, z: pz } = gate && Math.hypot(gate.x - sx, gate.z - sz) < 9 ? gate : { x: sx, z: sz };
  for (const p of [{ x: sx, z: sz }, ...findPath(d, sx, sz, ...to, 0.8)]) {
    const x = p.x ?? p[0], z = p.z ?? p[1], len = Math.hypot(x - px, z - pz), ux = (x - px) / (len || 1), uz = (z - pz) / (len || 1);
    for (; next <= walked + len && next < long; next += step) out.push({ x: px + ux * (next - walked), z: pz + uz * (next - walked), ux, uz });
    walked += len;
    [px, pz] = [x, z];
  }
  return out;
}

/** Cọc mốc hai bên lối đi đầu tiên: [{x, z}] world, chỉ trên ô trống. */
export function guides(d) {
  const out = [], lane = route(d, 0.8, 27);
  for (const p of route(d, 3.1, 27)) for (const s of [-1, 1]) {
    const x = p.x - p.uz * s * 2.15, z = p.z + p.ux * s * 2.15;
    if (cellAt(d, toCell(x), toCell(z)) === 1 && !out.some((o) => Math.hypot(o.x - x, o.z - z) < 1.8) && !lane.some((o) => Math.hypot(o.x - x, o.z - z) < 1.7)) out.push({ x, z });
  }
  return out;
}

/** `ground(x, z)`: cao độ sườn đất ngoài vùng đi được. */
export function dressEntrance(d, trimAt, ground) {
  const id = d.look?.replace('rift:', '') ?? d.region, set = ENTRANCES[id], trail = TRAILS[id];
  if (!set || !prop(set.mark[0][0])) return;
  const sx = toWorld(d.start.cx), sz = toWorld(d.start.cz), rng = makeRng(d.start.cx * 131 + d.start.cz + 17), site = landmarkSite(d), h = Math.SQRT1_2;
  for (const { x, z } of guides(d)) {
    const [name, k] = rng.pick(set.mark);
    trimAt(x, z).at(x, 0, z, rng.range(0, 6.28)).prop(name, undefined, 0, k * rng.range(1.35, 1.7));
  }
  const rows = route(d, trail.step, 24);
  rows.forEach(({ x, z, ux, uz }, k) => { // lát thưa dần về cuối lối rồi nhường cho nền
    if (cellAt(d, toCell(x), toCell(z)) === 1 && !rng.chance((k / rows.length) ** 3 * 0.9)) trail.row(trimAt(x, z).at(x, 0, z, Math.atan2(ux, uz)), rng, k);
  });
  // Tọa độ theo màn hình: `side` sang phải, `deep` lùi xa máy quay. Xa thì hai bên khung, gần thì hai góc dưới.
  const used = [];
  for (const [side, deep] of [[-9, 7], [8, 8], [-3, 11], [-10, -4], [10, -4], [3, -8]]) {
    let best = null;
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
      const u = side + i, v = deep + j, x = sx + (u - v) * h, z = sz + (-u - v) * h;
      if (cellAt(d, toCell(x), toCell(z)) || (site && Math.hypot(x - site.x, z - site.z) < site.r + 3) || d.exits.some((e) => Math.hypot(toWorld(e.x) - x, toWorld(e.z) - z) < 5.5) || used.some((o) => Math.hypot(o.x - x, o.z - z) < 5)) continue;
      const cost = Math.abs(i) + Math.abs(j);
      if (!best || cost < best.cost) best = { x, z, cost };
    }
    if (!best) continue;
    used.push(best);
    const { x, z } = best, room = Math.min(...[[0, 0], [1.2, -1.2], [-1.2, 1.2]].map(([a, b]) => ceiling(d, x + a, z + b)));
    const [name, k] = rng.pick(set.tall), { geometry } = prop(name) ?? {};
    if (!geometry) continue;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const tall = geometry.boundingBox.max.y * k, y = Math.min(ground(x, z) - 0.25, room - 0.2 - tall);
    if (y + tall > 0.5) trimAt(x, z).at(x, 0, z, Math.PI / 4 + rng.range(-0.5, 0.5)).prop(name, [0, y, 0], 0, k);
  }
}
