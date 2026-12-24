import { CELL, GRID } from '../core/config.js';
import { makeRng } from '../core/rng.js';
import { cellAt, toWorld } from './dungeon.js';

const NAMES = {
  forest: ['Gốc Treo Cổ', 'Trảng Nấm Ma', 'Khe Rễ Đen', 'Hố Quạ Đói'],
  graves: ['Gò Vô Danh', 'Lăng Tử Tước', 'Dốc Nến Tàn', 'Mộ Mười Ba'],
  cult: ['Trại Cờ Máu', 'Vòng Tế Tro', 'Giàn Thiêu Tím', 'Đàn Khải Huyết'],
};
const VIOLET = 0x9a48ff;

// `top`, `slim`, `lights`: cùng nghĩa với ITEMS của thành.
const PROPS = {
  deadTree: { top: 6, slim: true },
  stump: { top: 0.9 }, log: { w: 2, top: 1 }, boulder: { top: 1.5 }, crag: { w: 2, h: 2, top: 2.2 },
  tomb: { top: 1.4 }, fence: { w: 2, top: 1.1 }, mausoleum: { w: 2, h: 2, top: 2.45 }, ruin: { w: 2, top: 2 },
  redTent: { w: 2, h: 2, top: 2.45 }, stake: { top: 2.8, slim: true }, sarcophagus: { top: 1.4 },
  campfire: { top: 0.5, lights: [[0, 0.22, 0, 1.4]] },
  brazier: { top: 1.3 }, // flameSources tự nhận ra lò than
  witchfire: { top: 1.5, lights: [[0, 1.2, 0, 1.6, { color: VIOLET, witch: true }]] },
  gatePost: { w: 2, top: 7 },
};
const BIOMES = {
  // [vật mốc ở góc xa camera], lửa, vật nhỏ quanh mép bãi, vật rải ngoài bãi
  forest: { big: ['crag'], fire: 'campfire', edge: ['deadTree', 'stump', 'deadTree', 'log', 'deadTree'], stray: ['deadTree', 'deadTree', 'deadTree', 'stump', 'log', 'boulder', 'crag'], density: 0.2 },
  graves: { big: ['mausoleum'], fire: 'brazier', edge: ['tomb', 'tomb', 'tomb', 'fence', 'sarcophagus'], stray: ['tomb', 'tomb', 'tomb', 'fence', 'deadTree', 'boulder', 'ruin'], density: 0.13 },
  cult: { big: ['redTent', 'redTent'], fire: 'witchfire', edge: ['stake', 'stake', 'boulder'], stray: ['stake', 'stake', 'boulder', 'deadTree', 'ruin', 'redTent'], density: 0.08 },
};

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

/** Hoang Dã Valdrak: cùng cấu trúc với generateTown, một vùng đất liền mạch không tường không hành lang. */
export function generateWild(seed) {
  const rng = makeRng(seed), size = GRID, cells = new Uint8Array(size * size);
  const rooms = placeRooms(rng), [start] = rooms, camps = rooms.slice(1).sort((a, b) => far(a, start) - far(b, start));
  const gate = { x: start.cx, z: start.z };
  const d = { size, cells, wild: true, rooms: [start, ...camps], start, boss: null, obstacles: [], torches: [], lights: [], smokes: [], gate };

  // Càng xa cổng càng dữ: rừng, nghĩa địa, rồi trại tà giáo.
  const names = Object.fromEntries(Object.entries(NAMES).map(([k, v]) => [k, [...v].sort((a, b) => a.length - b.length)]));
  camps.forEach((r, i) => {
    r.biome = ['forest', 'graves', 'cult'][Math.floor((i * 3) / camps.length)];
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

  // Đường mòn: cây khung ngắn nhất từ cổng cộng hai lối tắt, mỗi đoạn uốn nhẹ.
  const S = size * 2 + 1, trail = new Float32Array(S * S).fill(9);
  const walk = (a, b) => {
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
    walk(pick[1], r);
    linked.push(r);
  }
  for (let i = 0; i + 4 < camps.length; i += 4) walk(camps[i], camps[i + 3]);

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

  const put = (kind, x, z, extra) => {
    const o = { kind, x, z, w: 1, h: 1, ...PROPS[kind], ...extra };
    for (let j = 0; j < o.h; j++) cells.fill(2, (z + j) * size + x, (z + j) * size + x + o.w);
    const cx = toWorld(x) + (o.w - 1) * CELL / 2, cz = toWorld(z) + (o.h - 1) * CELL / 2;
    for (const [lx, y, lz, scale, more] of o.lights ?? []) d.lights.push({ x: cx + lx, y, z: cz + lz, nx: 0, nz: 0, scale, ...more });
    d.obstacles.push(o);
  };
  for (const side of [-1, 1]) put('gatePost', gate.x + (side < 0 ? -2 : 1), gate.z, { side, lights: [[-side * 0.35, 2.5, 1.35, 0.5, { nz: 1 }]] });

  // Chỉ đặt khi cả vành ô quanh vật còn trống: không bao giờ chia cắt đất, và chừa đường mòn.
  const place = (kind, x, z) => {
    const { w = 1, h = 1 } = PROPS[kind];
    for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) {
      if (cellAt(d, x + i, z + j) !== 1) return false;
      const inside = i >= 0 && j >= 0 && i < w && j < h;
      if (inside && trail[(2 * (z + j) + 1) * S + 2 * (x + i) + 1] < 1.9) return false;
    }
    put(kind, x, z);
    return true;
  };
  for (const r of camps) {
    const b = BIOMES[r.biome], x1 = r.x + r.w - 1, z1 = r.z + r.h - 1;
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
    if (out && rng.chance(0.18)) place(rng.pick(BIOMES[r.biome].edge), x, z);
  }
  const biomeAt = (x, z) => {
    let best = 'forest', bestD = Math.hypot(x - start.cx, z - start.cz);
    for (const r of camps) { const q = Math.hypot(x - r.cx, z - r.cz); if (q < bestD) { bestD = q; best = r.biome; } }
    return best;
  };
  d.biomeAt = (px, pz) => biomeAt(px / CELL - 0.5, pz / CELL - 0.5);
  for (let i = 0; i < 4000; i++) {
    const x = rng.int(2, size - 3), z = rng.int(2, size - 3), b = BIOMES[biomeAt(x, z)];
    if (cells[z * size + x] !== 1 || !rng.chance(b.density * 1.8)) continue;
    if (rooms.some((r) => x >= r.x - 1 && z >= r.z - 1 && x <= r.x + r.w && z <= r.z + r.h)) continue;
    place(rng.pick(b.stray), x, z);
  }

  d.sigils = camps.filter((r) => r.biome === 'cult').map((r) => ({ x: toWorld(r.cx), z: toWorld(r.cz), r: Math.min(r.w, r.h) * 0.62 }));
  /** Khoảng cách tới đường mòn, chỉ cần đúng trong vài đơn vị. */
  d.trailAt = (px, pz) => trail[Math.min(S - 1, Math.max(0, Math.round(pz))) * S + Math.min(S - 1, Math.max(0, Math.round(px)))];
  // Màu đất: trộn mềm ba miền, đường mòn sáng hơn hẳn để dẫn mắt.
  const SOIL = { forest: [0.5, 0.56, 0.36], graves: [0.66, 0.68, 0.74], cult: [0.74, 0.4, 0.33] };
  d.paint = (px, pz) => {
    let sum = 0;
    const c = [0, 0, 0], mix = (r, biome) => {
      const w = 1 / (1 + ((px - toWorld(r.cx)) ** 2 + (pz - toWorld(r.cz)) ** 2) ** 2);
      sum += w;
      for (let i = 0; i < 3; i++) c[i] += SOIL[biome][i] * w;
    };
    mix(start, 'forest');
    for (const r of camps) mix(r, r.biome);
    const x = Math.min(S - 1.001, Math.max(0, px)), z = Math.min(S - 1.001, Math.max(0, pz)), i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, k = j * S + i;
    const t = (trail[k] * (1 - u) + trail[k + 1] * u) * (1 - v) + (trail[k + S] * (1 - u) + trail[k + S + 1] * u) * v;
    const ragged = 0.35 * Math.sin(px * 1.9 + pz) + 0.3 * Math.sin(pz * 2.7 - px * 0.6);
    const path = clamp01((1.9 + ragged - t) / 1.1), lush = 0.9 + 0.14 * Math.sin(px * 0.31 + 2 * Math.sin(pz * 0.17)) * Math.sin(pz * 0.37);
    return c.map((q, n) => (q / sum) * lush * (1 - path) + [1.5, 1.24, 0.92][n] * path);
  };
  return d;
}
