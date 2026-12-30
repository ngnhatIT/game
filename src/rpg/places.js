import { makeRng } from '../core/rng.js';
import { cellAt, toCell, toWorld } from '../world/dungeon.js';
import { canStand, findPath, lineClear, nearestFree } from '../world/pathfinding.js';
import { spotsOf } from './pages.js';

const GAP = 3; // ô, tới mọi thứ bấm F được khác
const APART = 7; // ô, khách của một bước đứng cách người sẵn có của vùng: chuyện bên này bên kia không nghe thấy
const TRAIL = 0.7; // dấu chân đi được chừng này đường tới bãi xa nhất
export const PEN = 3.1; // tâm chữ viết bằng chân nằm chéo xuống phía máy quay chừng này so với tấm bảng
const hash = (text) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const cache = new WeakMap();

/** Chấm đều trên đường đi từ `a` tới `b`, cách nhau chừng `gap`; có cả hai đầu. */
export function dotted(map, a, b, gap, r = 0.5) {
  const out = [{ x: a.x, z: a.z }];
  for (const p of findPath(map, a.x, a.z, b.x, b.z, r)) {
    const from = out.at(-1), n = Math.max(1, Math.round(Math.hypot(p.x - from.x, p.z - from.z) / gap));
    for (let k = 1; k <= n; k++) out.push({ x: from.x + ((p.x - from.x) * k) / n, z: from.z + ((p.z - from.z) * k) / n });
  }
  return out;
}

/** Số chỗ đứng mà một bước cần. `path: [đầu, cuối, phần đường]` rải chỗ dọc đường đi, `back` đi ngược các chỗ của bước ấy, `tight` quây chỗ cách nhau chừng ấy ô. Bước `stay` là hệ quả còn lại sau khi khép việc; `on`: đúng chỗ các vật của bước thứ mấy. */
const seats = (step) => (step.path ? step.n + (step.do === 'chase' ? 0 : 1) : ['use', 'moor', 'trail'].includes(step.do) ? step.n ?? 1 : ['boss', 'clear'].includes(step.do) ? 0 : 1);

/**
 * Chỗ đứng của người ngoài bãi và vật của mọi bước trong vùng `region`: suy từ bản đồ đã sinh nên không đổi địa hình,
 * cùng seed thì cùng chỗ, việc thêm sau không dời chỗ của việc có trước. `jobs`: [{key, steps}], `folk`: {id: {region, at}}.
 */
export function placesOf(map, region, jobs, folk) {
  if (cache.has(map)) return cache.get(map);
  const { start, size } = map, rooms = (map.rooms ?? []).filter((r) => r.kind === 'normal'), own = map.rooms ? spotsOf(map) : {};
  const cell = (p) => ({ x: toCell(p.x), z: toCell(p.z) }), lair = map.arena;
  const taken = [...(map.exits ?? []), map.exit, map.portal, map.rift, map.waypoint, map.chest, ...(map.npcs ?? []), ...(map.shrines ?? []),
    ...[own.grave, ...(own.pages ?? []), ...(own.stage ?? [])].filter(Boolean).map(cell)].filter(Boolean);
  const open = [];
  for (let z = 2; z < size - 2; z++) for (let x = 2; x < size - 2; x++) {
    let free = !(lair && Math.hypot(toCell(lair.x) - x, toCell(lair.z) - z) < lair.radius / 2 + 1);
    for (let j = -1; free && j <= 1; j++) for (let i = -1; free && i <= 1; i++) free = cellAt(map, x + i, z + j) === 1;
    if (free) open.push({ x, z });
  }
  // Bản đồ chật thì nới dần khoảng cách: thiếu vật là kẹt việc.
  const hosts = [], guests = {}; // guests: khách của một việc đứng nguyên một chỗ từ bước này sang bước khác
  let last = null;
  const yards = lair && lair.radius / 2 + 5, clear = (p) => !lair || Math.hypot(toCell(lair.x) - p.x, toCell(lair.z) - p.z) >= yards;
  const wide = (p, r) => { // quanh ô ấy có trống chừng `r` đơn vị không
    for (let z = -r; z <= r; z += r / 4) for (let x = -r; x <= r; x += r / 4) if (x * x + z * z <= r * r && !canStand(map, toWorld(p.x) + x, toWorld(p.z) + z, 0.5)) return false;
    return true;
  };
  const near = (cx, cz, shy = false, safe = false, from = GAP, yard = 0) => { // safe: người đứng lâu một chỗ thì tránh xa mép bãi boss
    let best = null, least = Infinity;
    for (let gap = from; !best && gap > 0; gap--) for (const p of open) {
      const d = Math.hypot(p.x - cx, p.z - cz);
      if (d < least && (!safe || clear(p)) && (!yard || wide(p, yard)) && taken.every((k) => Math.hypot(k.x - p.x, k.z - p.z) >= gap) && (!shy || hosts.every((k) => Math.hypot(k.x - p.x, k.z - p.z) >= APART))) { best = p; least = d; }
    }
    if (!best && yard) return near(cx, cz, shy, safe, from, yard > 2 ? yard * 0.7 : 0);
    best ??= { x: start.cx, z: start.cz };
    taken.push(best);
    last = best;
    return { x: toWorld(best.x), z: toWorld(best.z) };
  };
  const away = (r) => Math.hypot(r.cx - start.cx, r.cz - start.cz), ranked = [...rooms].sort((a, b) => away(a) - away(b));
  const gates = (map.exits ?? []).slice(1).map((e) => ({ cx: e.x, cz: e.z })).sort((a, b) => away(b) - away(a));
  const nook = { cx: start.cx + 4, cz: start.cz + 1 };
  const MARKS = { start: nook, mid: ranked[ranked.length >> 1] ?? nook, far: ranked.filter((r) => r !== map.end).at(-1) ?? nook, /* phòng cuối của hầm là chỗ kẻ giữ hầm */ end: map.end ?? gates[0] ?? ranked.at(-1) ?? nook };
  const seed = hash(`${region}${rooms.map((r) => `${r.cx},${r.cz}`)}`);
  const out = { folk: {}, steps: {}, marks: {} };
  for (const id in folk) if (folk[id].region === region) {
    out.folk[id] = {};
    for (const at of ['start', 'end']) { out.folk[id][at] = near(MARKS[at].cx, MARKS[at].cz, false, true); hosts.push(last); }
  }
  for (const { key, steps } of jobs) steps.forEach((step, i) => {
    if (step.region !== region) return;
    // Lắp đèn rồi giữ đèn: cùng một vật thì cùng một chỗ.
    const same = seats(step) === 1 && step.prop ? steps.findIndex((s) => s.region === region && s.prop === step.prop && s.name === step.name && seats(s) === 1) : i;
    if (same < i) { out.steps[`${key}:${i}`] = out.steps[`${key}:${same}`]; return; }
    if (step.on != null) { out.steps[`${key}:${i}`] = out.steps[`${key.replace(/:stay$/, '')}:${step.on}`]; return; }
    if (step.back != null) { out.steps[`${key}:${i}`] = [...out.steps[`${key}:${step.back}`]].reverse(); return; }
    const host = step.npc && !['escort', 'guard'].includes(step.do) && !step.at && !step.path; // khách đứng ở đầu vùng, hoặc cạnh bãi boss vừa đấu xong
    const n = seats(step), rng = makeRng((seed + hash(`${key}:${i}`)) >>> 0), turn = rng.range(0.1, 0.9);
    const list = [], yard = step.glyphs ? 5.6 : step.tight ? 6 : 0; // viết chữ hay chạy vòng thì cần bãi trống
    if (key.endsWith(':stay')) { const m = MARKS[step.at ?? 'start'], yard = map.town ? 4 : 0; list.push(near(m.cx - yard / 2, m.cz + yard, false, true, yard ? 1 : 2)); } // trong thành chật thì túm tụm giữa sân
    else if (!ranked.length) for (let k = 0; k < n; k++) list.push(near(start.cx + rng.range(-7, 7), start.cz + rng.range(-7, 7)));
    else if (step.path) {
      const [a, b] = step.path.map((m) => MARKS[m] && { x: toWorld(MARKS[m].cx), z: toWorld(MARKS[m].cz) }), walk = dotted(map, a, b, 1), most = (walk.length - 1) * (step.path[2] ?? 1);
      for (let k = 0; k < n; k++) { const p = walk[Math.round((most * k) / (n - 1))]; list.push(near(toCell(p.x), toCell(p.z))); }
    } else if (host) { const by = steps[i - 1]?.do === 'boss' && steps[i - 1].region === region && lair; list.push(guests[`${key}:${step.npc}`] ??= by ? near(toCell(lair.x), toCell(lair.z)) : near(MARKS.start.cx, MARKS.start.cz, true)); }
    else if (step.at ?? step.to) list.push(near(MARKS[step.at ?? step.to].cx, MARKS[step.at ?? step.to].cz, false, false, GAP, yard));
    else if (step.rim) { // từ bãi xa huyệt cuối nhất vào dần, để vành khép tới đâu thì phải đi tới đó
      const to = MARKS.far, off = (r) => Math.hypot(r.cx - to.cx, r.cz - to.cz), yards = rooms.filter((r) => r !== to).sort((a, b) => off(b) - off(a));
      for (let k = 0; k < n; k++) { const r = yards[Math.floor((k * yards.length) / n)]; list.push(near(r.cx, r.cz)); }
    } else if (step.prop?.endsWith('print')) {
      const to = MARKS.far, path = findPath(map, toWorld(start.cx), toWorld(start.cz), toWorld(to.cx), toWorld(to.cz), 0.5);
      for (let k = 0; k < n; k++) { const p = path[Math.floor((path.length - 1) * TRAIL * ((k + 0.6) / n))] ?? { x: toWorld(to.cx), z: toWorld(to.cz) }; list.push(near(toCell(p.x), toCell(p.z))); }
    } else for (let k = 0; k < n; k++) {
      const r = ranked[Math.min(ranked.length - 1, Math.floor(((k + turn) / n) * ranked.length))], loose = step.do === 'use' ? 1 : 0;
      list.push(near(r.cx + loose * rng.range(3 - r.w / 2, r.w / 2 - 3), r.cz + loose * rng.range(3 - r.h / 2, r.h / 2 - 3), false, false, GAP, yard));
    }
    if (step.glyphs) for (const p of list) Object.assign(p, nearestFree(map, p.x - PEN, p.z - PEN)); // bảng đứng phía trên, chữ viết trên khoảng trống ngay dưới nó
    if (step.do === 'moor' || step.tight) { // các cọc sau quây quanh cọc đầu, chạy thẳng từ cọc nọ sang cọc kia được
      if (step.tight) taken.length -= list.length - 1; // bước cũ không có `tight` thì giữ nguyên chỗ đã chiếm, vật đặt sau khỏi dời
      list.length = 1;
      const [at] = list, x = toCell(at.x), z = toCell(at.z), room = open.filter((p) => lineClear(map, at.x, at.z, toWorld(p.x), toWorld(p.z), 0.5));
      while (list.length < n) {
        const off = (p) => list.reduce((sum, o) => sum + Math.abs(Math.hypot(toCell(o.x) - p.x, toCell(o.z) - p.z) - (step.tight ?? APART - 1)), 0), far = room.filter((p) => taken.every((k) => Math.hypot(k.x - p.x, k.z - p.z) >= GAP));
        const best = far.reduce((a, b) => (off(b) < off(a) ? b : a), far[0] ?? { x, z });
        list.push(near(best.x, best.z));
      }
    }
    if (step.do === 'escort') list.push(guests[`${key}:${step.npc}`] ??= near(MARKS.start.cx, MARKS.start.cz, true)); // chỗ người ấy đứng đợi, khi không phải người sẵn có của vùng
    out.steps[`${key}:${i}`] = list;
  });
  for (const at in MARKS) out.marks[at] = { x: toWorld(MARKS[at].cx), z: toWorld(MARKS[at].cz) };
  cache.set(map, out);
  return out;
}
