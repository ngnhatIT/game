import test from 'node:test';
import assert from 'node:assert/strict';
import { toWorld } from '../src/world/dungeon.js';
import { canStand, findPath } from '../src/world/pathfinding.js';
import { REGIONS } from '../src/world/regions.js';
import { generateWild } from '../src/world/wild.js';
import { forkOf } from '../src/town/forkSign.js';

const SEEDS = Array.from({ length: 60 }, (_, i) => i * 13 + 1), make = (seed) => generateWild(seed, { ...REGIONS.mill, region: 'mill' });

test('đồi cối xay: chỗ nào cần tới cũng tới được, kể cả bàn thờ trong ngõ cụt', () => {
  for (const seed of SEEDS) {
    const d = make(seed), go = (x, z) => findPath(d, toWorld(d.start.cx), toWorld(d.start.cz), toWorld(x), toWorld(z), 0.8).at(-1);
    const all = [...d.exits.slice(1), ...d.rooms.slice(1).map((r) => ({ x: r.cx, z: r.cz })), ...d.shrines, d.waypoint, d.chest];
    for (const p of all) { const e = go(p.x, p.z); assert.ok(e && Math.hypot(e.x - toWorld(p.x), e.z - toWorld(p.z)) < 3, `${seed}: ${p.x},${p.z}`); }
  }
});

test('đồi cối xay: lúa chia đất thành ngõ, có ngõ cụt và lối tắt, có cối quay giữa ruộng', () => {
  let stubs = 0, cuts = 0;
  for (const seed of SEEDS) {
    const d = make(seed), open = d.cells.filter((c) => c === 1).length, crop = d.obstacles.filter((o) => o.kind === 'wheat' || o.kind === 'burnt').reduce((n, o) => n + o.w * o.h, 0);
    assert.ok(crop > open * 0.25, `${seed}: lúa ${crop}, đất trống ${open}`);
    assert.ok(d.mills.length >= 2, `${seed}: ${d.mills.length} cối`);
    stubs += d.stubs.length > 0;
    assert.ok(d.shortcut.short < d.shortcut.long, `${seed}: ${JSON.stringify(d.shortcut)}`);
    cuts += d.shortcut.short < d.shortcut.long * 0.7;
  }
  assert.ok(stubs > SEEDS.length * 0.9 && cuts > SEEDS.length * 0.9, `ngõ cụt ${stubs}, lối tắt ${cuts}`);
});

test('ngã rẽ Hoang Dã: biển đứng cạnh đường, hai tay chỉ hai hướng khác nhau', () => {
  for (const seed of SEEDS) {
    const d = generateWild(seed, { ...REGIONS.wild, region: 'wild' }), { x, z, ways: [a, b] } = forkOf(d, ['swamp', 'mill']);
    assert.ok(canStand(d, x, z, 1), `${seed}: biển cắm vào vật khác`);
    for (const { to } of [a, b]) { const e = d.exits.find((o) => o.to === to); assert.ok(Math.hypot(toWorld(e.x) - x, toWorld(e.z) - z) > 6, `${seed}: biển nằm ngay cổng ${to}`); }
    assert.ok(Math.cos(a.yaw - b.yaw) < 0.9, `${seed}: hai tay chỉ một hướng`);
  }
});
