import { makeRng } from '../core/rng.js';
import { cellAt, toCell, toWorld } from './dungeon.js';
import { findPath } from './pathfinding.js';
import { prop } from './propModels.js';
import { ceiling, landmarkSite } from './wildProps.js';

// Bố cục lúc vừa vào vùng: hai hàng cọc mốc thấp dẫn mắt từ cổng về phía vật mốc, bóng lớn trên vách đóng khung hai bên, tiền cảnh nhô lên từ vực gần máy quay.
// mark: [đạo cụ, cỡ] cao không quá 0,7 m, người đi qua được như mọi vật rải; tall: [đạo cụ, cỡ] đứng ngoài đất đi được.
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

/** Cọc mốc hai bên lối đi đầu tiên: [{x, z}] world, chỉ trên ô trống. */
export function guides(d) {
  const site = landmarkSite(d), from = [toWorld(d.start.cx), toWorld(d.start.cz)], h = Math.SQRT1_2;
  const last = d.rooms.at(-1), to = site ? [site.x + (site.r + 3) * h, site.z + (site.r + 3) * h] : [toWorld(last.cx), toWorld(last.cz)], out = [];
  let walked = 0, next = 3.2, [px, pz] = from;
  for (const p of findPath(d, ...from, ...to, 0.8)) {
    const x = p.x ?? p[0], z = p.z ?? p[1], len = Math.hypot(x - px, z - pz), ux = (x - px) / (len || 1), uz = (z - pz) / (len || 1);
    for (; next <= walked + len && next < 24; next += 3.1) for (const s of [-1, 1]) {
      const gx = px + ux * (next - walked) - uz * s * 2.1, gz = pz + uz * (next - walked) + ux * s * 2.1;
      if (cellAt(d, toCell(gx), toCell(gz)) === 1 && !out.some((o) => Math.hypot(o.x - gx, o.z - gz) < 1.8)) out.push({ x: gx, z: gz });
    }
    walked += len;
    [px, pz] = [x, z];
  }
  return out;
}

/** `ground(x, z)`: cao độ sườn đất ngoài vùng đi được. */
export function dressEntrance(d, trimAt, ground) {
  const set = ENTRANCES[d.look?.replace('rift:', '') ?? d.region];
  if (!set || !prop(set.mark[0][0])) return;
  const sx = toWorld(d.start.cx), sz = toWorld(d.start.cz), rng = makeRng(d.start.cx * 131 + d.start.cz + 17), site = landmarkSite(d), h = Math.SQRT1_2;
  for (const { x, z } of guides(d)) {
    const [name, k] = rng.pick(set.mark);
    trimAt(x, z).at(x, 0, z, rng.range(0, 6.28)).prop(name, undefined, 0, k * rng.range(0.85, 1.1));
  }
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
