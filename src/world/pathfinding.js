import { CELL, GRID } from '../core/config.js';
import { cellAt, toCell, toWorld } from './dungeon.js';

const N = GRID * GRID;
const g = new Float32Array(N);
const f = new Float32Array(N);
const parent = new Int32Array(N);
const stamp = new Uint32Array(N); // đánh dấu theo lượt tìm, khỏi phải xóa mảng
const closed = new Uint32Array(N);
const heap = [];
let run = 0;

const free = (d, x, z) => cellAt(d, toCell(x), toCell(z)) === 1;
export const canStand = (d, x, z, r) =>
  free(d, x - r, z - r) && free(d, x + r, z - r) && free(d, x - r, z + r) && free(d, x + r, z + r);

function push(i) {
  let c = heap.push(i) - 1;
  while (c > 0) {
    const p = (c - 1) >> 1;
    if (f[heap[p]] <= f[i]) break;
    heap[c] = heap[p];
    c = p;
  }
  heap[c] = i;
}

function pop() {
  const top = heap[0], last = heap.pop();
  if (heap.length) {
    let p = 0;
    for (;;) {
      let c = p * 2 + 1;
      if (c >= heap.length) break;
      if (c + 1 < heap.length && f[heap[c + 1]] < f[heap[c]]) c++;
      if (f[heap[c]] >= f[last]) break;
      heap[p] = heap[c];
      p = c;
    }
    heap[p] = last;
  }
  return top;
}

export function nearestFree(d, x, z) {
  if (free(d, x, z)) return { x, z };
  const lim = d.size - 1;
  const cx = Math.min(lim, Math.max(0, toCell(x) || 0)), cz = Math.min(lim, Math.max(0, toCell(z) || 0));
  let best = -1, bestD = Infinity;
  for (let i = 0; i < N; i++) {
    if (d.cells[i] !== 1) continue;
    const dist = ((i % d.size) - cx) ** 2 + (Math.floor(i / d.size) - cz) ** 2;
    if (dist < bestD) { bestD = dist; best = i; }
  }
  return { x: toWorld(best % d.size), z: toWorld(Math.floor(best / d.size)) };
}

export function lineClear(d, ax, az, bx, bz, r) {
  const dist = Math.hypot(bx - ax, bz - az), n = Math.ceil(dist / 0.4);
  for (let i = 0; i <= n; i++) {
    const t = n ? i / n : 0;
    if (!canStand(d, ax + (bx - ax) * t, az + (bz - az) * t, r)) return false;
  }
  return true;
}

export function findPath(d, ax, az, bx, bz, r = 0.5) {
  const from = nearestFree(d, ax, az), to = nearestFree(d, bx, bz), S = d.size;
  const sx = toCell(from.x), sz = toCell(from.z), tx = toCell(to.x), tz = toCell(to.z);
  const start = sz * S + sx, goal = tz * S + tx;
  if (start === goal) return [to];
  run++;
  heap.length = 0;
  g[start] = 0; f[start] = 0; parent[start] = -1; stamp[start] = run;
  push(start);
  while (heap.length) {
    const cur = pop();
    if (cur === goal) break;
    if (closed[cur] === run) continue;
    closed[cur] = run;
    const x = cur % S, z = (cur - x) / S;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dz) || cellAt(d, x + dx, z + dz) !== 1) continue;
        // Không cắt góc: thân nhân vật sẽ quệt vào tường.
        if (dx && dz && (cellAt(d, x + dx, z) !== 1 || cellAt(d, x, z + dz) !== 1)) continue;
        const n = cur + dz * S + dx, cost = g[cur] + (dx && dz ? Math.SQRT2 : 1);
        if (stamp[n] === run && cost >= g[n]) continue;
        stamp[n] = run; g[n] = cost; parent[n] = cur;
        const hx = Math.abs(x + dx - tx), hz = Math.abs(z + dz - tz);
        f[n] = cost + Math.max(hx, hz) + (Math.SQRT2 - 1) * Math.min(hx, hz);
        push(n);
      }
    }
  }
  if (stamp[goal] !== run) return [];

  const raw = [];
  for (let c = goal; c !== start; c = parent[c]) raw.push({ x: toWorld(c % S), z: toWorld(Math.floor(c / S)) });
  raw.reverse();
  const clearance = r + 0.03;
  // Đứng lệch tâm sát góc tường: về tâm ô trước rồi mới đi.
  if (!lineClear(d, ax, az, raw[0].x, raw[0].z, clearance)) raw.unshift({ x: toWorld(sx), z: toWorld(sz) });
  if (canStand(d, to.x, to.z, r)) raw.push(to);

  // Kéo thẳng đường: bỏ các điểm mà ta nhìn xuyên qua được.
  const out = [];
  let px = ax, pz = az;
  for (let i = 0; i < raw.length;) {
    let j = Math.min(raw.length - 1, i + 14);
    while (j > i && !lineClear(d, px, pz, raw[j].x, raw[j].z, clearance)) j--;
    out.push(raw[j]);
    px = raw[j].x; pz = raw[j].z;
    i = j + 1;
  }
  return out;
}

// Di chuyển hình tròn, tách trục để trượt dọc tường. Trả về false nếu bị chặn hoàn toàn.
export function moveCircle(d, e, dx, dz) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (CELL * 0.2)));
  let moved = false;
  for (let i = 0; i < n; i++) {
    if (dx && canStand(d, e.x + dx / n, e.z, e.r)) { e.x += dx / n; moved = true; }
    if (dz && canStand(d, e.x, e.z + dz / n, e.r)) { e.z += dz / n; moved = true; }
  }
  return moved;
}
