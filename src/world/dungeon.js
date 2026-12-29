import { CELL, GRID } from '../core/config.js';
import { makeRng } from '../core/rng.js';

export const toWorld = (c) => (c + 0.5) * CELL;
export const toCell = (w) => Math.floor(w / CELL);
export const cellAt = (d, x, z) => (x >= 0 && z >= 0 && x < d.size && z < d.size ? d.cells[z * d.size + x] : 0);

const makeRoom = (x, z, w, h, kind) => ({ x, z, w, h, cx: x + (w >> 1), cz: z + (h >> 1), kind });

const overlaps = (a, b, pad) =>
  a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.z < b.z + b.h + pad && b.z < a.z + a.h + pad;

/** Hầm: phòng và hành lang. `opts` lấy từ REGIONS, `rooms` là số phòng quái; không truyền thì ra đúng hầm một tầng có boss như trước. */
export function generateDungeon(seed, opts = {}, attempt = 0) {
  const { region, size = GRID, rooms = 10, boss = !region, lair = null } = opts;
  const rng = makeRng(seed + attempt * 7000003);
  const cells = new Uint8Array(size * size);
  const d = { size, cells, rooms: [], obstacles: [], torches: [], start: null, boss: null };

  // Phòng xuất phát và phòng cuối (boss hoặc lối xuống) luôn ở hai góc đối diện để hành trình đủ dài.
  const flipX = rng.chance(0.5), flipZ = rng.chance(0.5);
  const corner = (s, flip) => (flip ? size - 2 - s : 2);
  d.start = makeRoom(corner(9, flipX), corner(9, flipZ), 9, 9, 'start');
  const widest = Math.min(13, size >> 2), last = boss || lair ? 17 : widest; // lưới nhỏ thì phòng nhỏ theo cho đủ chỗ
  const end = makeRoom(corner(last, !flipX), corner(last, !flipZ), last, last, boss ? 'boss' : lair ? 'lair' : 'normal');
  if (boss) d.boss = end;
  d.rooms.push(d.start, end);
  const want = rooms + (boss ? 2 : 1);
  for (let i = 0; i < (region ? 60150 : 600) && d.rooms.length < want; i++) {
    if (region && i % 200 === 199) d.rooms.length = 2; // xếp kẹt thì bỏ đi xếp lại; lượt cuối dừng giữa chừng để không trả hầm rỗng
    const w = rng.int(8, widest), h = rng.int(8, widest);
    const room = makeRoom(rng.int(2, size - w - 2), rng.int(2, size - h - 2), w, h, 'normal');
    if (!d.rooms.some((o) => overlaps(room, o, 3))) d.rooms.push(room);
  }

  const carve = (x0, z0, w, h) => {
    for (let z = Math.max(1, z0); z < Math.min(size - 1, z0 + h); z++) {
      for (let x = Math.max(1, x0); x < Math.min(size - 1, x0 + w); x++) cells[z * size + x] = 1;
    }
  };
  const corridor = (a, b) => {
    const xFirst = rng.chance(0.5);
    const kx = xFirst ? b.cx : a.cx, kz = xFirst ? a.cz : b.cz;
    for (const [p, q] of [[{ cx: a.cx, cz: a.cz }, { cx: kx, cz: kz }], [{ cx: kx, cz: kz }, { cx: b.cx, cz: b.cz }]]) {
      carve(Math.min(p.cx, q.cx) - 1, Math.min(p.cz, q.cz) - 1, Math.abs(p.cx - q.cx) + 3, Math.abs(p.cz - q.cz) + 3);
    }
  };
  for (const r of d.rooms) carve(r.x, r.z, r.w, r.h);

  // Cây khung nhỏ nhất (Prim) nối mọi phòng; phòng cuối nối sau cùng nên chỉ là lá.
  const dist = (a, b) => Math.abs(a.cx - b.cx) + Math.abs(a.cz - b.cz);
  const linked = [d.start];
  const rest = d.rooms.filter((r) => r !== d.start && r !== end);
  const link = (room) => {
    corridor(linked.reduce((m, r) => (dist(r, room) < dist(m, room) ? r : m)), room);
    linked.push(room);
  };
  while (rest.length) {
    let best = 0, bestD = Infinity;
    rest.forEach((r, i) => {
      for (const l of linked) if (dist(l, r) < bestD) { bestD = dist(l, r); best = i; }
    });
    link(rest.splice(best, 1)[0]);
  }
  for (let i = 0; i < 2; i++) corridor(rng.pick(linked), rng.pick(linked)); // vài vòng khép để khỏi phải quay đầu
  link(end);

  // Vật cản chỉ đặt khi cả 8 ô quanh là sàn trống: không bao giờ chia cắt bản đồ.
  const place = (x, z, kind) => {
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (cellAt(d, x + dx, z + dz) !== 1) return;
    if (d.rooms.some((r) => Math.abs(r.cx - x) <= 1 && Math.abs(r.cz - z) <= 1)) return;
    cells[z * size + x] = 2;
    d.obstacles.push({ x, z, kind });
  };
  for (const r of d.rooms) {
    const x1 = r.x + r.w - 1, z1 = r.z + r.h - 1;
    if (r.kind === 'boss' || r.kind === 'lair') {
      for (const x of [r.x + 3, x1 - 3]) for (const z of [r.z + 3, r.cz, z1 - 3]) place(x, z, z === r.cz ? 'brazier' : 'pillar');
      continue;
    }
    if (r.kind === 'start') {
      place(r.x + 1, r.z + 1, 'brazier');
      place(x1 - 1, r.z + 1, 'brazier');
      continue;
    }
    if (rng.chance(0.65)) for (const x of [r.x + 2, x1 - 2]) for (const z of [r.z + 2, z1 - 2]) place(x, z, 'pillar');
    if (rng.chance(0.6)) place(r.cx + rng.pick([-2, 2]), r.cz + rng.pick([-2, 2]), 'brazier');
    for (let i = rng.int(0, 3); i > 0; i--) place(rng.int(r.x + 1, x1 - 1), rng.int(r.z + 1, z1 - 1), 'sarcophagus');
  }

  // Đuốc chỉ gắn lên mặt tường mà camera nhìn thấy (+X và +Z).
  const tryTorch = (x, z, nx, nz) => {
    const t = {
      x: nx ? x * CELL + 0.25 : toWorld(x), y: 2.1, z: nz ? z * CELL + 0.25 : toWorld(z), nx, nz,
    };
    if (rng.chance(0.75) && !d.torches.some((o) => Math.hypot(o.x - t.x, o.z - t.z) < 9)) d.torches.push(t);
  };
  for (let z = 1; z < size - 1; z++) {
    for (let x = 1; x < size - 1; x++) {
      if (cellAt(d, x, z) !== 1) continue;
      if (![-1, 0, 1].some((k) => cellAt(d, x + k, z - 1))) tryTorch(x, z, 0, 1);
      if (![-1, 0, 1].some((k) => cellAt(d, x - 1, z + k))) tryTorch(x, z, 1, 0);
    }
  }
  if (!region) return d;
  // Hành lang vòng vèo có thể khiến phòng khác thành xa nhất: khoảng một phần mười số lần, xếp lại là được.
  const near = stepsFrom(d, d.start), walk = (r) => near[r.cz * size + r.cx];
  if (attempt < 20 && d.rooms.some((r) => walk(r) > walk(end))) return generateDungeon(seed, opts, attempt + 1);
  return dress(d, end, near, opts);
}

/** Số bước đi bộ từ tâm phòng tới từng ô trống; -1 là không tới được. */
function stepsFrom(d, room) {
  const steps = new Int32Array(d.cells.length).fill(-1), queue = [room.cz * d.size + room.cx];
  steps[queue[0]] = 0;
  for (const c of queue) for (const n of [c - 1, c + 1, c - d.size, c + d.size]) {
    if (d.cells[n] !== 1 || steps[n] >= 0) continue;
    steps[n] = steps[c] + 1;
    queue.push(n);
  }
  return steps;
}

// Lối đi, trụ và bàn thờ của một tầng. Tâm phòng không bao giờ có vật cản nên luôn đứng được.
function dress(d, end, near, { region, tier, links, waypoint = false, respawn, side: den = false, lair = null }) {
  const { start } = d;
  const far = stepsFrom(d, end);
  // Bàn thờ ở phòng phải đi vòng xa nhất so với đường thẳng xuống tầng dưới.
  const detour = (r) => near[r.cz * d.size + r.cx] + far[r.cz * d.size + r.cx];
  const side = d.rooms.filter((r) => r !== start && r !== end).reduce((m, r) => (detour(r) > detour(m) ? r : m));
  return Object.assign(d, {
    region, tier, chest: null,
    exits: links.map((to, i) => ({ x: i ? end.cx : start.cx, z: i ? end.cz : start.z + 1, to, kind: den ? 'cave' : 'stairs' })),
    waypoint: waypoint ? { x: start.cx + 3, z: start.cz } : null,
    shrines: den ? [] : [{ x: side.cx, z: side.cz }],
    ...(respawn === undefined ? {} : { respawn }),
    ...(lair && { arena: { boss: lair.boss, name: lair.name, cx: end.cx, cz: end.cz, x: toWorld(end.cx), z: toWorld(end.cz), radius: lair.radius } }),
    ...(den && { end }), // phòng cuối của hầm phụ: chủ hầm đứng đây
  });
}
