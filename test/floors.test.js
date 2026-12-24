import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { CELL } from '../src/core/config.js';
import { cellAt, generateDungeon, toWorld } from '../src/world/dungeon.js';
import { canStand } from '../src/world/pathfinding.js';
import { CRYPTS, REGIONS } from '../src/world/regions.js';
import { landing } from '../src/world/zones.js';

const FLOORS = [...CRYPTS, 'den'];
const SEEDS = [...Array.from({ length: 300 }, (_, i) => i * 7919 + 1), 7, 108, 209, 2147480000, 2147483646 + 202];
const make = (id, seed) => generateDungeon(seed, { ...REGIONS[id], region: id });
const each = (check) => {
  for (const id of FLOORS) for (const seed of SEEDS) check(make(id, seed), REGIONS[id], `${id}/${seed}`);
};

// Loang bốn hướng từ điểm vào, viết riêng để không tin vào phép đo của bản sinh.
function walk(d) {
  const steps = new Map([[`${d.start.cx},${d.start.cz}`, 0]]), queue = [[d.start.cx, d.start.cz]];
  for (const [x, z] of queue) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const key = `${x + i},${z + j}`;
    if (cellAt(d, x + i, z + j) !== 1 || steps.has(key)) continue;
    steps.set(key, steps.get(`${x},${z}`) + 1);
    queue.push([x + i, z + j]);
  }
  return steps;
}

test('không tùy chọn: 500 hầm giống hệt bản một tầng', () => {
  const hash = createHash('sha1');
  for (let i = 0; i < 500; i++) hash.update(JSON.stringify(generateDungeon(i * 7919 + 1)));
  assert.equal(hash.digest('hex'), '918c4a26e7fdc58c7711cf1352557e14a2a3adc3');
});

test('mỗi tầng đúng cỡ, đúng số phòng quái, boss chỉ ở tầng cuối, cùng seed ra cùng hầm', () => {
  each((d, def, name) => {
    assert.equal(d.size, def.size, name);
    assert.equal(d.cells.length, def.size ** 2, name);
    assert.equal(d.rooms.filter((r) => r.kind === 'normal').length, def.rooms, name);
    const bosses = d.rooms.filter((r) => r.kind === 'boss');
    assert.deepEqual(bosses, def.id === 'crypt3' ? [d.boss] : [], name);
    if (def.id !== 'crypt3') assert.equal(d.boss, null, name);
    assert.equal(d.respawn, def.respawn, name);
  });
  for (const id of FLOORS) assert.deepEqual(make(id, 7), make(id, 7));
  assert.notDeepEqual(make('crypt1', 7).cells, make('crypt1', 8).cells);
});

test('mọi ô trống, phòng, lối ra, trụ, bàn thờ tới được từ điểm vào và cách nhau từ 3 ô', () => {
  each((d, def, name) => {
    const steps = walk(d), spots = [...d.exits, ...d.shrines, d.waypoint].filter(Boolean);
    assert.equal(steps.size, d.cells.filter((c) => c === 1).length, `${name}: có ô bị cô lập`);
    for (const r of d.rooms) assert.ok(steps.has(`${r.cx},${r.cz}`), name);
    assert.deepEqual(d.exits.map((e) => e.to), def.links, name);
    assert.equal(d.shrines.length, def.id === 'den' ? 0 : 1, name);
    assert.equal(Boolean(d.waypoint), def.waypoint, name);
    for (const p of [...d.exits, d.waypoint].filter(Boolean)) {
      const q = landing(d, p), away = Math.hypot(q.x - toWorld(p.x), q.z - toWorld(p.z));
      assert.ok(canStand(d, q.x, q.z, 0.5) && away > 1.5 && away < 4, `${name}: đặt chân cách ${away.toFixed(1)}`);
    }
    for (const p of spots) {
      assert.ok(steps.has(`${p.x},${p.z}`) && canStand(d, toWorld(p.x), toWorld(p.z), 0.5), name);
      for (const o of [...spots, { x: d.start.cx, z: d.start.cz }]) if (o !== p) assert.ok(Math.hypot(o.x - p.x, o.z - p.z) >= 3, name);
    }
  });
});

test('lối xuống hoặc boss ở phòng xa nhất, cả theo đường đi lẫn đường thẳng', () => {
  each((d, def, name) => {
    if (def.id === 'den') return;
    const steps = walk(d), goal = d.boss ? { x: d.boss.cx, z: d.boss.cz } : d.exits[1];
    const far = (x, z) => Math.hypot(x - d.start.cx, z - d.start.cz);
    for (const r of d.rooms) {
      assert.ok(steps.get(`${r.cx},${r.cz}`) <= steps.get(`${goal.x},${goal.z}`), name);
      assert.ok(far(r.cx, r.cz) <= far(goal.x, goal.z), name);
    }
  });
});

test('không có gì ngoài biên lưới, các phòng không chồng nhau', () => {
  each((d, def, name) => {
    const n = d.size;
    for (let i = 0; i < n; i++) for (const [x, z] of [[i, 0], [0, i], [i, n - 1], [n - 1, i]]) assert.equal(cellAt(d, x, z), 0, name);
    for (const r of d.rooms) {
      assert.ok(r.x >= 1 && r.z >= 1 && r.x + r.w <= n - 1 && r.z + r.h <= n - 1, name);
      for (const o of d.rooms) assert.ok(o === r || r.x + r.w <= o.x || o.x + o.w <= r.x || r.z + r.h <= o.z || o.z + o.h <= r.z, name);
    }
    for (const o of d.obstacles) assert.equal(cellAt(d, o.x, o.z), 2, name);
    for (const t of d.torches) assert.ok(t.x > 0 && t.z > 0 && t.x < n * CELL && t.z < n * CELL, name);
  });
});

test('đòi nhiều phòng hơn sức chứa thì vẫn dừng, trả hầm đi được', () => {
  for (const seed of SEEDS.slice(0, 5)) {
    const d = generateDungeon(seed, { ...REGIONS.den, region: 'den', rooms: 30 }), steps = walk(d);
    assert.ok(d.rooms.length > 2 && d.rooms.every((r) => steps.has(`${r.cx},${r.cz}`)));
  }
});
