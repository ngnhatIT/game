import { CELL, GRID } from '../core/config.js';
import { makeRng } from '../core/rng.js';
import { cellAt, toWorld } from './dungeon.js';
import theme0 from './themes/wild.js';

const GATE_POST = { w: 2, top: 7 };

const clamp01 = (v) => Math.min(1, Math.max(0, v));
/** Khoảng hở giữa hai bãi, tính theo ô từ mép tới mép. */
export const roomGap = (a, b) => Math.hypot(Math.max(a.x - b.x - b.w, b.x - a.x - a.w, 0), Math.max(a.z - b.z - b.h, b.z - a.z - a.h, 0));
const far = (a, b) => Math.hypot(a.cx - b.cx, a.cz - b.cz);

function placeRooms(rng) {
  const make = (x, z, w, h, kind) => ({ x, z, w, h, cx: x + (w >> 1), cz: z + (h >> 1), kind });
  let best = [];
  // Khoảng hở 10-14 ô gần kín lưới nên phải xếp khít; thiếu bãi thì gieo lại (đo 500 seed: tối đa vài chục lượt).
  for (let t = 0; t < 400 && best.length < 10; t++) {
    const rooms = [make(rng.int(6, 16), 5, 9, 7, 'start')];
    while (rooms.length < 12) {
      let pick = null, tight = Infinity;
      for (let i = 0; i < 120; i++) {
        const size = () => (rng.chance(0.7) ? rng.int(7, 8) : rng.int(9, 10));
        const w = size(), h = size(), r = make(rng.int(4, 68 - w), rng.int(4, 68 - h), w, h, 'normal');
        const [a, b = 20, c = 20] = rooms.map((o) => roomGap(o, r)).sort((p, q) => p - q);
        if (a < 10 || a > 14) continue;
        const score = a + b * 0.6 + c * 0.2;
        if (score < tight) { tight = score; pick = r; }
      }
      if (!pick) break;
      rooms.push(pick);
    }
    if (rooms.length > best.length) best = rooms;
  }
  return best;
}

/** Vùng ngoài trời: cùng cấu trúc với generateTown, một vùng đất liền mạch không tường không hành lang. `links[0]` là lối về, `links[1]` lối ra chính. */
export function generateWild(seed, { region = 'wild', tier = 1, theme = theme0, links = ['town', 'swamp', 'den'], lair = null, late = 0, caves = [] } = {}) {
  // Lối ra, trụ, bàn thờ gieo bằng chuỗi riêng để địa hình và vật cản của cùng seed giữ như trước.
  const rng = makeRng(seed), extra = makeRng(seed + 77), size = GRID, cells = new Uint8Array(size * size);
  const { biomes } = theme, kinds = Object.keys(biomes);
  const rooms = placeRooms(rng), [start] = rooms, camps = rooms.slice(1).sort((a, b) => far(a, start) - far(b, start));
  const gate = { x: start.cx, z: start.z };
  const d = { size, cells, wild: true, rooms: [start, ...camps], start, boss: null, obstacles: [], torches: [], lights: [], smokes: [], gate, region, tier, theme, mood: theme.mood };

  // Càng xa cổng càng dữ.
  const names = Object.fromEntries(kinds.map((k) => [k, [...biomes[k].names].sort((a, b) => a.length - b.length)]));
  camps.forEach((r, i) => {
    r.region = region;
    r.biome = kinds[Math.floor((i * 3) / camps.length)];
    r.name = names[r.biome].splice(rng.int(0, names[r.biome].length - 1), 1)[0];
  });

  // Bờ đất: hình vuông bo tròn, mép lượn theo nhiễu.
  const wave = Array.from({ length: 5 }, (_, i) => ({ f: i + 2, a: 2.8 / (1 + i * 0.2), p: rng.range(0, 6.28) }));
  // Vịnh ăn sâu vào bờ để không còn cạnh thẳng.
  const bays = Array.from({ length: 11 }, (_, i) => {
    const a = (i / 11) * 6.283 + rng.range(-0.22, 0.22), r = rng.range(33, 39);
    return { x: 35.5 + Math.cos(a) * r * 1.08, z: 35.5 + Math.sin(a) * r * 1.08, r: rng.range(5, 9.5) };
  });
  for (let z = 1; z < size - 1; z++) for (let x = 1; x < size - 1; x++) {
    const u = x - 35.5, v = z - 35.5, a = Math.atan2(v, u);
    const edge = 33 + wave.reduce((s, w) => s + w.a * Math.sin(a * w.f + w.p), 0) + 0.8 * Math.sin(x * 0.9 + wave[0].p) * Math.sin(z * 0.8 + wave[1].p);
    const blob = 1.6 + 1.1 * Math.sin(x * 0.8 + wave[2].p) * Math.sin(z * 0.7 + wave[3].p);
    const inRoom = rooms.some((r) => roomGap(r, { x, z, w: 1, h: 1 }) <= blob);
    const bitten = bays.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + 0.9 * Math.sin(a * 23 + b.r));
    if ((!bitten && (Math.abs(u) ** 2.4 + Math.abs(v) ** 2.4) ** (1 / 2.4) < edge) || inRoom) cells[z * size + x] = 1;
  }

  // Lối ra nằm ở bờ, không cùng cạnh với cổng vào; lối chính ở xa nhất, lối phụ lưng chừng và tựa vách.
  function shoreline() {
    const at = (x, z) => cells[z * size + x] === 1, shore = [];
    for (let z = 20; z < size - 3; z++) for (let x = 3; x < size - 3; x++) {
      if (!at(x, z) || (at(x + 1, z) && at(x - 1, z) && at(x, z + 1) && at(x, z - 1))) continue;
      if (rooms.some((r) => roomGap(r, { x, z, w: 1, h: 1 }) < 3)) continue;
      shore.push({ x, z, cx: x, cz: z, wall: !at(x - 1, z) || !at(x, z - 1) });
    }
    return shore;
  }
  function placeExits() {
    d.exits = [{ x: gate.x, z: gate.z, to: links[0], kind: 'gate' }];
    const shore = shoreline();
    links.slice(1, links.length - late).forEach((to, i) => {
      const free = shore.filter((c) => d.exits.every((e) => Math.hypot(e.x - c.x, e.z - c.z) > 16));
      const picks = i ? free.filter((c) => c.wall && far(c, start) < 48) : [free.reduce((a, b) => (far(b, start) > far(a, start) ? b : a))];
      const exit = extra.pick(picks.length ? picks : free);
      d.exits.push({ x: exit.x, z: exit.z, to, kind: to === 'den' ? 'cave' : 'gate' });
      walk(rooms.reduce((a, b) => (far(b, exit) < far(a, exit) ? b : a)), exit, extra);
    });
  }

  // Đường mòn: cây khung ngắn nhất từ cổng cộng hai lối tắt, mỗi đoạn uốn nhẹ.
  const S = size * 2 + 1, trail = new Float32Array(S * S).fill(9);
  const walk = (a, b, rng) => {
    const ax = toWorld(a.cx), az = toWorld(a.cz), bx = toWorld(b.cx), bz = toWorld(b.cz), len = Math.hypot(bx - ax, bz - az);
    const bow = rng.range(-0.22, 0.22), wob = rng.range(0, 6.28), n = Math.ceil(len / 0.6);
    for (let i = 0; i <= n; i++) {
      const t = i / n, off = (bow * Math.sin(t * Math.PI) + 0.035 * Math.sin(t * 11 + wob) * Math.sin(t * Math.PI)) * len;
      const x = ax + (bx - ax) * t - ((bz - az) / len) * off;
      // Không để lối mòn vòng ra sau lưng cổng thành.
      const z = Math.max(az + (bz - az) * t + ((bx - ax) / len) * off, Math.abs(x - toWorld(start.cx)) < 22 ? toWorld(start.z + 2) : 0);
      for (let j = Math.max(0, Math.floor(z) - 3); j <= Math.min(S - 1, z + 4); j++) for (let k = Math.max(0, Math.floor(x) - 3); k <= Math.min(S - 1, x + 4); k++) {
        trail[j * S + k] = Math.min(trail[j * S + k], Math.hypot(k - x, j - z));
      }
    }
  };
  const linked = [start], rest = [...camps];
  while (rest.length) {
    let pick = [0, start], bestD = Infinity;
    rest.forEach((r, i) => { for (const l of linked) if (far(l, r) < bestD) { bestD = far(l, r); pick = [i, l]; } });
    const [r] = rest.splice(pick[0], 1);
    walk(pick[1], r, rng);
    linked.push(r);
  }
  for (let i = 0; i + 4 < camps.length; i += 4) walk(camps[i], camps[i + 3], rng);
  placeExits();

  // Đất luôn nằm dưới đường mòn; sau lưng cổng thành luôn là vách.
  for (let z = 1; z < size - 1; z++) for (let x = 1; x < size - 1; x++) {
    if (trail[(2 * z + 1) * S + 2 * x + 1] < 3.4) cells[z * size + x] = 1;
    if (z < start.z && Math.abs(x - start.cx) <= 7) cells[z * size + x] = 0;
  }

  // Bỏ mẩu đất đứt khỏi điểm xuất phát.
  const seen = new Uint8Array(size * size), queue = [start.cz * size + start.cx];
  for (const i of queue) {
    if (seen[i] || !cells[i]) continue;
    seen[i] = 1;
    queue.push(i + 1, i - 1, i + size, i - size);
  }
  for (let i = 0; i < cells.length; i++) if (!seen[i]) cells[i] = 0;

  const trailCell = (x, z) => trail[(2 * z + 1) * S + 2 * x + 1];
  const clear = (x, z, n = 1) => { for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (cellAt(d, x + i, z + j) !== 1) return false; return true; };
  // Trụ cạnh đường mòn, bàn thờ khuất khỏi đường mòn, rương ở bãi xa nhất: đều chừa chỗ trước khi đặt vật cản.
  const last = camps.at(-1), keep = [...d.exits], spots = [];
  for (let z = 3; z < size - 3; z++) for (let x = 3; x < size - 3; x++) if (clear(x, z) && !rooms.some((r) => roomGap(r, { x, z, w: 1, h: 1 }) < 2)) spots.push({ x, z, cx: x, cz: z, off: trailCell(x, z) });
  const pick = (test) => { const list = spots.filter((c) => test(c) && keep.every((k) => Math.hypot(k.x - c.x, k.z - c.z) > 5)); if (!list.length) return null; const { x, z } = extra.pick(list); keep.push({ x, z }); return { x, z }; };
  const main = d.exits[1] ?? { x: last.cx, z: last.cz }, half = Math.hypot(main.x - start.cx, main.z - start.cz) / 2;
  if (region === 'wild') keep.push((d.waypoint = { x: start.cx + 3, z: start.cz + 1 }));
  else d.waypoint = pick((c) => c.off > 1.5 && c.off < 3.5 && Math.abs(far(c, start) - half) < 8) ?? pick((c) => c.off > 1.5 && c.off < 4);
  d.shrines = [];
  for (let i = extra.int(2, 3); i > 0; i--) {
    const at = pick((c) => c.off > 4.5 && far(c, start) > 14 && d.shrines.every((o) => Math.hypot(o.x - c.x, o.z - c.z) > 16));
    if (at) d.shrines.push(at);
  }
  keep.push((d.chest = { x: last.cx, z: last.z + 1 }));

  const put = (kind, x, z, more) => {
    const o = { kind, x, z, w: 1, h: 1, ...(kind === 'gatePost' ? GATE_POST : theme.props[kind]), ...more };
    for (let j = 0; j < o.h; j++) cells.fill(2, (z + j) * size + x, (z + j) * size + x + o.w);
    const cx = toWorld(x) + (o.w - 1) * CELL / 2, cz = toWorld(z) + (o.h - 1) * CELL / 2;
    for (const [lx, y, lz, scale, glow] of o.lights ?? []) d.lights.push({ x: cx + lx, y, z: cz + lz, nx: 0, nz: 0, scale, ...glow });
    d.obstacles.push(o);
  };
  for (const side of [-1, 1]) put('gatePost', gate.x + (side < 0 ? -2 : 1), gate.z, { side, lights: [[-side * 0.35, 2.5, 1.35, 0.5, { nz: 1 }]] });

  // Chỉ đặt khi cả vành ô quanh vật còn trống: không bao giờ chia cắt đất, và chừa đường mòn.
  const place = (kind, x, z) => {
    const { w = 1, h = 1 } = theme.props[kind];
    if (keep.some((k) => k.x >= x - 1 && k.z >= z - 1 && k.x <= x + w && k.z <= z + h)) return false;
    for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) {
      if (cellAt(d, x + i, z + j) !== 1) return false;
      const inside = i >= 0 && j >= 0 && i < w && j < h;
      if (inside && trailCell(x + i, z + j) < 1.9) return false;
    }
    put(kind, x, z);
    return true;
  };
  for (const r of camps) {
    const b = biomes[r.biome], x1 = r.x + r.w - 1, z1 = r.z + r.h - 1;
    // Vật mốc lùi về phía xa camera, mặt quay ra bãi.
    const spots = [[r.x, r.z], [x1 - 1, r.z], [r.x, z1 - 1], [r.x + 1, r.z], [r.x, r.z + 1], [r.x + 2, r.z]];
    let need = b.big.length;
    for (const [x, z] of spots) if (need && place(b.big[need - 1], x, z)) need--;
    for (const [x, z] of [[x1, r.z + 1], [r.x + 1, z1], [r.x, z1 - 1], [x1 - 1, r.z], [x1, z1], [r.x, r.z], [r.x + 3, z1], [x1, r.z + 3]]) if (place(b.fire, x, z)) break;
    for (let i = 0; i < 5; i++) {
      const side = rng.int(0, 3), x = side < 2 ? rng.int(r.x, x1) : side === 2 ? r.x : x1, z = side < 2 ? (side ? r.z : z1) : rng.int(r.z, z1);
      place(rng.pick(b.edge), x, z);
    }
  }
  // Khung bãi: vật miền đó mọc dày hơn ở vành ngoài, chỗ đường mòn vẫn hở.
  for (const r of camps) for (let z = r.z - 3; z <= r.z + r.h + 2; z++) for (let x = r.x - 3; x <= r.x + r.w + 2; x++) {
    const out = x < r.x || z < r.z || x >= r.x + r.w || z >= r.z + r.h;
    if (out && rng.chance(0.18)) place(rng.pick(biomes[r.biome].edge), x, z);
  }
  const biomeAt = (x, z) => {
    let best = kinds[0], bestD = Math.hypot(x - start.cx, z - start.cz);
    for (const r of camps) { const q = Math.hypot(x - r.cx, z - r.cz); if (q < bestD) { bestD = q; best = r.biome; } }
    return best;
  };
  d.biomeAt = (px, pz) => biomeAt(px / CELL - 0.5, pz / CELL - 0.5);
  for (let i = 0; i < 4000; i++) {
    const x = rng.int(2, size - 3), z = rng.int(2, size - 3), b = biomes[biomeAt(x, z)];
    if (cells[z * size + x] !== 1 || !rng.chance(b.density * 1.8)) continue;
    if (rooms.some((r) => x >= r.x - 1 && z >= r.z - 1 && x <= r.x + r.w && z <= r.z + r.h)) continue;
    place(rng.pick(b.stray), x, z);
  }

  const den = lair && lairCamp(); // chọn trước khi mở lối thêm, để lối mới không đẩy bãi boss của ván cũ đi chỗ khác
  if (late && lair) placeLate();
  if (lair) clearLair(den);

  // Lối thêm sau: gieo chuỗi riêng, chọn chỗ bờ xa cổng mà sát một bãi nhất nên chỉ vài ô đất và vật cản quanh đó đổi.
  function placeLate() {
    const own = makeRng(seed + 303);
    for (const to of links.slice(-late)) {
      const near = (c) => Math.min(...rooms.map((r) => far(r, c)));
      const free = shoreline().filter((c) => c.z > gate.z + 10 && Math.hypot(c.x - gate.x, c.z - gate.z) > 36 && keep.every((k) => Math.hypot(k.x - c.x, k.z - c.z) > 7) && !(den && far(den, c) < lair.radius / CELL + 5));
      const exit = free.reduce((a, b) => (near(b) < near(a) ? b : a));
      d.exits.push({ x: exit.x, z: exit.z, to, kind: caves.includes(to) ? 'cave' : 'gate' });
      keep.push(exit);
      walk(rooms.reduce((a, b) => (far(b, exit) < far(a, exit) ? b : a)), exit, own);
    }
    const gone = new Set();
    for (const o of d.obstacles) if (o.kind !== 'gatePost') for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) if (trailCell(o.x + i, o.z + j) < 1.9 || keep.some((k) => Math.max(Math.abs(k.x - o.x - i), Math.abs(k.z - o.z - j)) < 2)) gone.add(o);
    for (const o of gone) {
      for (let j = 0; j < o.h; j++) cells.fill(1, (o.z + j) * size + o.x, (o.z + j) * size + o.x + o.w);
      d.lights = d.lights.filter((l) => l.x < o.x * CELL || l.z < o.z * CELL || l.x > (o.x + o.w) * CELL || l.z > (o.z + o.h) * CELL);
    }
    d.obstacles = d.obstacles.filter((o) => !gone.has(o));
    for (let z = 1; z < size - 1; z++) for (let x = 1; x < size - 1; x++) if (!cells[z * size + x] && trailCell(x, z) < 3.4 && (z >= start.z || Math.abs(x - start.cx) > 7)) cells[z * size + x] = 1;
  }

  // Bãi của boss: lấy một bãi quái có sẵn, dọn trống vòng đấu. Làm sau cùng để địa hình của cùng seed giữ như trước, bản lưu cũ không lệch.
  function lairCamp() {
    const R = lair.radius / CELL, apart = (r) => Math.min(...keep.map((k) => Math.hypot(k.x - r.cx, k.z - r.cz)));
    const fit = camps.slice(0, -1).filter((r) => apart(r) > R + 3);
    return fit.length ? fit.at(-1) : camps.slice(0, -1).reduce((a, b) => (apart(b) > apart(a) ? b : a));
  }
  function clearLair(camp) {
    const R = lair.radius / CELL;
    const reach = (x, z) => Math.hypot(x - camp.cx, z - camp.cz);
    const inside = (o) => { for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) if (reach(o.x + i, o.z + j) < R + 1) return true; return false; };
    for (const o of d.obstacles) if (inside(o)) for (let j = 0; j < o.h; j++) cells.fill(1, (o.z + j) * size + o.x, (o.z + j) * size + o.x + o.w);
    d.obstacles = d.obstacles.filter((o) => !inside(o));
    d.lights = d.lights.filter((l) => reach(l.x / CELL - 0.5, l.z / CELL - 0.5) > R + 1);
    for (let z = 2; z < size - 2; z++) for (let x = 2; x < size - 2; x++) if (!cells[z * size + x] && reach(x, z) < R + 0.5) cells[z * size + x] = 1;
    Object.assign(camp, { kind: 'lair', name: lair.name });
    d.arena = { boss: lair.boss, name: lair.name, cx: camp.cx, cz: camp.cz, x: toWorld(camp.cx), z: toWorld(camp.cz), radius: lair.radius };
  }

  d.sigils = camps.filter((r) => r.kind !== 'lair' && biomes[r.biome].sigil).map((r) => ({ x: toWorld(r.cx), z: toWorld(r.cz), r: Math.min(r.w, r.h) * 0.62 }));
  /** Khoảng cách tới đường mòn, chỉ cần đúng trong vài đơn vị. */
  d.trailAt = (px, pz) => trail[Math.min(S - 1, Math.max(0, Math.round(pz))) * S + Math.min(S - 1, Math.max(0, Math.round(px)))];
  // Màu đất: trộn mềm ba miền, đường mòn sáng hơn hẳn để dẫn mắt.
  d.paint = (px, pz) => {
    let sum = 0;
    const c = [0, 0, 0], mix = (r, biome) => {
      const w = 1 / (1 + ((px - toWorld(r.cx)) ** 2 + (pz - toWorld(r.cz)) ** 2) ** 2);
      sum += w;
      for (let i = 0; i < 3; i++) c[i] += biomes[biome].soil[i] * w;
    };
    mix(start, kinds[0]);
    for (const r of camps) mix(r, r.biome);
    const x = Math.min(S - 1.001, Math.max(0, px)), z = Math.min(S - 1.001, Math.max(0, pz)), i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, k = j * S + i;
    const t = (trail[k] * (1 - u) + trail[k + 1] * u) * (1 - v) + (trail[k + S] * (1 - u) + trail[k + S + 1] * u) * v;
    const ragged = 0.35 * Math.sin(px * 1.9 + pz) + 0.3 * Math.sin(pz * 2.7 - px * 0.6);
    const path = clamp01((1.9 + ragged - t) / 1.1), lush = 0.9 + 0.14 * Math.sin(px * 0.31 + 2 * Math.sin(pz * 0.17)) * Math.sin(pz * 0.37);
    return c.map((q, n) => (q / sum) * lush * (1 - path) + theme.path[n] * path);
  };
  theme.finish?.(d, makeRng(seed + 505));
  if (late && !lair) placeLate(); // sau cả vật dọc đường, để lối mới không kéo hàng người, cọc mốc của ván cũ đi chỗ khác
  return d;
}
