import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CELL } from '../src/core/config.js';
import { makeRng } from '../src/core/rng.js';
import { cellAt, toCell, toWorld } from '../src/world/dungeon.js';
import { buildLevel } from '../src/world/level.js';
import { canStand, findPath } from '../src/world/pathfinding.js';
import { Builder, DECOR, brazier, pillar, sarcophagus } from '../src/world/props.js';
import { REGIONS } from '../src/world/regions.js';
import { TOWN } from '../src/world/townProps.js';
import { generateWild } from '../src/world/wild.js';
import { WILD, cliffs } from '../src/world/wildProps.js';

const { theme } = REGIONS.swamp, make = (seed) => generateWild(seed, { ...REGIONS.swamp, region: 'swamp' });
const maps = [1, 7, 12, 26, 33, 38, 512, 99991, 2147483640].map((s) => [`seed ${s}`, make(s)]);
const each = (name, fn) => test(`đầm lầy: ${name}`, () => { for (const [s, d] of maps) fn(d, s); });

test('đầm lầy: vật cản và vật rải nào cũng có hàm vẽ', () => {
  const draw = { pillar, sarcophagus, brazier, ...TOWN, ...WILD, ...theme.make }, litter = { fungus: 1, roots: 1, stone: 1, ash: 1, ...DECOR, ...theme.scatter };
  for (const kind in theme.props) assert.ok(draw[kind], kind);
  for (const b of Object.values(theme.biomes)) for (const kind of b.small) assert.ok(litter[kind], kind);
});

each('đất thông nhau, vật cản thưa và không lấn đường mòn; tới được mọi bãi và lối ra', (d, s) => {
  const open = d.cells.filter((c) => c === 1).length, seen = new Set(), queue = [d.start.cz * d.size + d.start.cx];
  for (const i of queue) {
    if (seen.has(i) || d.cells[i] !== 1) continue;
    seen.add(i);
    queue.push(i + 1, i - 1, i + d.size, i - d.size);
  }
  assert.equal(seen.size, open, s);
  assert.ok(d.cells.filter((c) => c === 2).length / open < 0.14, s);
  for (const o of d.obstacles) for (let j = 0; o.kind !== 'gatePost' && j < o.h; j++) for (let i = 0; i < o.w; i++) assert.ok(d.trailAt(toWorld(o.x + i), toWorld(o.z + j)) >= 1.9, `${s}: ${o.kind}`);
  for (const p of [...d.rooms.slice(1), ...d.exits]) {
    const x = toWorld(p.cx ?? p.x), z = toWorld(p.cz ?? p.z);
    assert.ok(findPath(d, toWorld(d.start.cx), toWorld(d.start.cz), x, z, 0.8).length, `${s}: ${p.name ?? p.to}`);
  }
});

each('mỗi bãi trống trên 75%, xếp được 16 con', (d, s) => {
  for (const r of d.rooms.slice(1)) {
    let free = 0;
    for (let z = r.z; z < r.z + r.h; z++) for (let x = r.x; x < r.x + r.w; x++) free += cellAt(d, x, z) === 1;
    assert.ok(free / (r.w * r.h) > 0.75, `${s}: ${r.name}`);
    const seats = [];
    for (let k = 0; k < 420 && seats.length < 16; k++) {
      const x = toWorld(r.cx) + Math.sin(k * 2.399963) * k * 0.055, z = toWorld(r.cz) + Math.cos(k * 2.399963) * k * 0.055;
      if (x < r.x * CELL || z < r.z * CELL || x > (r.x + r.w) * CELL || z > (r.z + r.h) * CELL) continue;
      if (canStand(d, x, z, 0.8) && !seats.some((q) => Math.hypot(q.x - x, q.z - z) < 1.6)) seats.push({ x, z });
    }
    assert.equal(seats.length, 16, `${s}: ${r.name}`);
  }
});

each('vật cao và vách không che người chơi', (d, s) => {
  const roof = new Map(), { height } = cliffs(d);
  for (const o of d.obstacles) for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) roof.set((o.z + j) * d.size + o.x + i, o.slim ? 0 : o.top);
  for (let i = 0; i < d.cells.length; i++) for (let k = 0.2; d.cells[i] === 1 && k < 9; k += 0.2) {
    const x = toWorld(i % d.size) + k * Math.SQRT1_2, z = toWorld(Math.floor(i / d.size)) + k * Math.SQRT1_2;
    const top = Math.max(roof.get(toCell(z) * d.size + toCell(x)) ?? 0, cellAt(d, toCell(x), toCell(z)) ? 0 : height(x, z));
    assert.ok(top < 1.1 + k, `${s}: ô ${i % d.size},${Math.floor(i / d.size)} bị che ở độ cao ${top}`);
  }
});

test('đầm lầy: hình vẽ nằm trong ô và chiều cao đã khai', () => {
  for (const kind in theme.props) for (let seed = 1; seed <= 12; seed++) {
    const { w = 1, h = 1, top, slim } = theme.props[kind], box = new THREE.Box3(), size = new THREE.Vector3();
    const parts = [new Builder(), new Builder(), new Builder()];
    theme.make[kind](parts[0], makeRng(seed), { cloth: parts[1], glow: parts[2], flames: [], smokes: [] }, { kind });
    for (const b of parts) for (let i = 0; i < b.p.length; i += 3) box.expandByPoint(size.set(b.p[i], b.p[i + 1], b.p[i + 2]));
    assert.ok(box.max.y <= top + 0.25, `${kind}: cao ${box.max.y.toFixed(2)}`);
    if (!slim) assert.ok(Math.max(-box.min.x, box.max.x) <= w + 0.25 && Math.max(-box.min.z, box.max.z) <= h + 0.25, `${kind}: ${JSON.stringify(box)}`);
  }
});

test('đầm lầy: dưới 850 nghìn tam giác, dựng hai lần ra cùng hình', () => {
  const tris = (seed) => {
    const group = new THREE.Group();
    let n = 0;
    buildLevel(group, make(seed), makeRng(seed));
    group.traverse((o) => { if (o.geometry && !o.geometry.isInstancedBufferGeometry) n += o.geometry.index.count / 3; });
    return n;
  };
  for (const seed of [7, 512]) assert.ok(tris(seed) < 850000, `seed ${seed}`);
  assert.equal(tris(7), tris(7));
});
