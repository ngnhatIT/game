import { SETTLERS } from '../town/settlers.js';
import { plotsOf } from '../town/aftermath.js';
import { placesOf } from '../rpg/places.js';
import { spotsOf } from '../rpg/pages.js';
import { roadOf } from '../rpg/wayside.js';
import { CELL } from '../core/config.js';
import { cellAt, toCell, toWorld } from './dungeon.js';
import { findPath } from './pathfinding.js';
import { markSite } from './themes/halls.js';

const FAR = 20, GAP = 5; // mét: phòng cách đường chừng này là ngõ cụt; khoảng cách tới vật bấm F khác
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), at = (c) => ({ x: toWorld(c.x), z: toWorld(c.z) });
const cache = new WeakMap();

/** Thứ có trong mọi ngõ cụt, chia lần lượt theo vùng nên cạnh nhau không trùng. `scene` chỉ một lần mỗi vùng. */
export const KINDS = ['scene', 'grave', 'named', 'altar', 'riddle', 'chest'];
export const hash = (text) => { let h = 7; for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

/** Cửa giấu nối hai vùng, đi được cả hai chiều. Không vào `links` nên bản đồ thế giới và đường tự đi không khai ra; không cặp nào vượt chốt Đồng Muối. `clue`: dấu rải từ đường tới cửa. */
export const SECRETS = [{ ends: ['den', 'swamp'], clue: 'claw' }, { ends: ['mill', 'abbey'], clue: 'flour' }, { ends: ['salt', 'wreck'], clue: 'ticket' }];
export const secretOf = (region) => { const s = SECRETS.find((o) => o.ends.includes(region)); return s && { clue: s.clue, to: s.ends.find((id) => id !== region) }; };

const doors = new WeakMap();
/** Chỗ cửa giấu của vùng: {x, z, yaw, cell, trail: chỗ rải dấu}. Ngoài trời thì khuất đường, trong hầm thì dựa vách một phòng giữa; null nếu vùng không có cửa. */
export function doorOf(map, region, plan) {
  if (doors.has(map)) return doors.get(map);
  doors.set(map, null);
  if (!secretOf(region)) return null;
  const start = { x: toWorld(map.start.cx), z: toWorld(map.start.cz) };
  let door = null, from = start;
  if (map.wild) {
    const { way, taken, nooks } = groundOf(map, region, plan), lair = map.arena;
    let best = Infinity;
    for (let z = 3; z < map.size - 3; z++) for (let x = 3; x < map.size - 3; x++) {
      const p = at({ x, z });
      if (!bareDisc(map, p.x, p.z, 2.2) || taken.some((k) => gap(k, p) < 7) || nooks.some((k) => gap(k, p) < 12) || (lair && gap(lair, p) < lair.radius + 6)) continue;
      let far = Infinity;
      for (const q of way) far = Math.min(far, gap(q, p));
      const hidden = [[0, 1], [1, 0], [1, 1]].filter(([i, j]) => cellAt(map, x + i * 2, z + j * 2) !== 1).length, d = Math.abs(far - 19) - hidden * 1.5; // khuất sau vật cản phía máy quay
      if (d < best) { best = d; door = { ...p, yaw: Math.PI / 4, cell: { x, z } }; }
    }
    if (door) from = way.reduce((a, b) => (gap(a, door) <= gap(b, door) ? a : b));
  } else {
    const { steps, folk } = placesOf(map, region, plan, SETTLERS), own = spotsOf(map);
    const taken = [...Object.values(steps).flat(), ...Object.values(folk).flatMap(Object.values), ...own.pages, ...own.stage];
    for (const r of [...map.rooms].slice(1).sort((a, b) => Math.hypot(b.cx - map.start.cx, b.cz - map.start.cz) - Math.hypot(a.cx - map.start.cx, a.cz - map.start.cz))) {
      const site = r === map.end || r === map.start ? null : markSite(map, r);
      if (!site) continue;
      const p = { x: site.x + site.nx * 0.5, z: site.z + site.nz * 0.5 };
      if (taken.some((k) => gap(k, p) < 4)) continue;
      door = { ...p, yaw: site.yaw, cell: { x: toCell(site.x + site.nx), z: toCell(site.z + site.nz) } };
      break;
    }
    if (door && region === 'den') { const gate = markSite(map); if (gate) from = { x: gate.x + gate.nx * 2, z: gate.z + gate.nz * 2 }; } // vệt móng bắt đầu từ cổng thành
  }
  if (!door) return null;
  door.trail = [];
  let a = from, left = 4.5;
  for (const p of findPath(map, from.x, from.z, door.x + Math.sin(door.yaw) * 2, door.z + Math.cos(door.yaw) * 2, 0.5)) {
    let l = gap(a, p);
    while (l >= left) { a = { x: a.x + ((p.x - a.x) * left) / l, z: a.z + ((p.z - a.z) * left) / l }; door.trail.push({ ...a, yaw: Math.atan2(p.x - a.x, p.z - a.z) }); l -= left; left = 3; }
    left -= l;
    a = p;
  }
  doors.set(map, door);
  return door;
}

/**
 * Đất của một vùng ngoài trời, suy từ bản đồ đã sinh và xếp sau mọi vật có trước nên không dời thứ gì:
 * `way`: các điểm trên đường từ đầu vùng tới mọi lối ra; `taken`: chỗ đã có vật; `nooks`: [{x, z, room, kind}] ở mọi ngõ cụt chưa có gì.
 */
export function groundOf(map, region, plan) {
  if (cache.has(map)) return cache.get(map);
  const { steps, folk } = placesOf(map, region, plan, SETTLERS), { page, signs } = roadOf(map, region, plan), own = spotsOf(map);
  const taken = [...Object.values(steps).flat(), ...Object.values(folk).flatMap(Object.values), page, ...signs, own.grave, ...own.pages, ...own.stage, ...(region === 'wild' ? plotsOf(map).map(at) : []),
    ...[...map.exits, map.waypoint, map.chest, ...(map.shrines ?? [])].filter(Boolean).map(at)].filter(Boolean);
  const start = { x: toWorld(map.start.cx), z: toWorld(map.start.cz) }, roads = [...map.exits.slice(1), map.waypoint].filter(Boolean).map((e) => {
    const way = [start];
    let a = start;
    for (const p of findPath(map, start.x, start.z, toWorld(e.x), toWorld(e.z), 0.5)) {
      const n = Math.ceil(gap(a, p));
      for (let i = 1; i <= n; i++) way.push({ x: a.x + ((p.x - a.x) * i) / n, z: a.z + ((p.z - a.z) * i) / n });
      a = p;
    }
    return way;
  });
  const way = roads.flat(), main = roads.slice(0, map.exits.length - 1).flat();
  const worth = [map.chest, ...(map.shrines ?? [])].filter(Boolean), inside = (r, c) => c.x >= r.x && c.z >= r.z && c.x < r.x + r.w && c.z < r.z + r.h;
  const bare = map.rooms.filter((r) => r.kind === 'normal' && main.every((p) => Math.hypot(p.x - toWorld(r.cx), p.z - toWorld(r.cz)) > FAR) && !worth.some((c) => inside(r, c)));
  const free = (x, z) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (cellAt(map, x + i, z + j) !== 1) return false; return true; };
  const turn = hash(region), nooks = [];
  bare.forEach((room, i) => {
    let best = null, least = Infinity;
    for (let near = GAP; !best && near >= 2; near--) for (let z = room.z; z < room.z + room.h; z++) for (let x = room.x; x < room.x + room.w; x++) {
      const p = at({ x, z }), d = Math.hypot(x - room.cx, z - room.cz);
      if (d < least && free(x, z) && taken.every((k) => gap(k, p) >= near)) { best = p; least = d; }
    }
    if (!best) return;
    taken.push(best);
    const kinds = i < KINDS.length ? KINDS : KINDS.slice(1);
    nooks.push({ ...best, room, kind: kinds[(turn + i) % kinds.length] });
  });
  const ground = { way, taken, nooks, start };
  cache.set(map, ground);
  const door = doorOf(map, region, plan);
  if (door) { taken.push({ x: door.x, z: door.z }); way.push(...door.trail); } // xếp sau ngõ cụt; mối nguy còn phải né cả lối tới cửa
  return ground;
}

/** Vòng tròn bán kính `r` quanh điểm nằm trọn trên đất trống. */
export function bareDisc(map, x, z, r) {
  for (let k = 0; k < 12; k++) for (const f of [1, 0.5]) if (cellAt(map, toCell(x + Math.sin(k * 0.524) * r * f), toCell(z + Math.cos(k * 0.524) * r * f)) !== 1) return false;
  return cellAt(map, toCell(x), toCell(z)) === 1;
}
export { gap };
