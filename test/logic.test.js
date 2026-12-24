import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/core/rng.js';
import { Pool } from '../src/core/pool.js';
import { CELL } from '../src/core/config.js';
import { generateDungeon, cellAt, toWorld, toCell } from '../src/world/dungeon.js';
import { findPath, lineClear, moveCircle, nearestFree } from '../src/world/pathfinding.js';
import { computeStats, rollDamage, mitigate } from '../src/combat/stats.js';
import { inShape } from '../src/combat/shapes.js';
import { generateItem, Inventory, RARITIES } from '../src/loot/items.js';

const seeds = Array.from({ length: 30 }, (_, i) => i * 7919 + 1);
const center = (r) => [toWorld(r.cx), toWorld(r.cz)];

test('cùng seed sinh cùng hầm ngục', () => {
  assert.deepEqual(generateDungeon(42).cells, generateDungeon(42).cells);
  assert.notDeepEqual(generateDungeon(42).cells, generateDungeon(43).cells);
});

test('mọi ô sàn đều đi tới được từ điểm bắt đầu', () => {
  for (const seed of seeds) {
    const d = generateDungeon(seed);
    const seen = new Uint8Array(d.cells.length);
    const stack = [d.start.cz * d.size + d.start.cx];
    assert.equal(d.cells[stack[0]], 1, `seed ${seed}: điểm xuất phát bị chặn`);
    seen[stack[0]] = 1;
    while (stack.length) {
      const c = stack.pop();
      for (const n of [c - 1, c + 1, c - d.size, c + d.size]) {
        if (d.cells[n] === 1 && !seen[n]) { seen[n] = 1; stack.push(n); }
      }
    }
    d.cells.forEach((v, i) => { if (v === 1) assert.ok(seen[i], `seed ${seed}: ô ${i} bị cô lập`); });
    assert.ok(d.rooms.length >= 7, `seed ${seed}: chỉ ${d.rooms.length} phòng`);
    for (let i = 0; i < d.size; i++) {
      for (const [x, z] of [[i, 0], [0, i], [i, d.size - 1], [d.size - 1, i]]) assert.equal(cellAt(d, x, z), 0);
    }
  }
});

test('A* tới đích và không cắt vật cản', () => {
  for (const seed of seeds) {
    const d = generateDungeon(seed);
    const [ax, az] = center(d.start), [bx, bz] = center(d.boss);
    const path = findPath(d, ax, az, bx, bz);
    assert.ok(path.length > 0);
    let px = ax, pz = az;
    for (const p of path) {
      assert.ok(lineClear(d, px, pz, p.x, p.z, 0.4), `seed ${seed}: đoạn đường cắt tường`);
      px = p.x; pz = p.z;
    }
    assert.ok(Math.hypot(px - bx, pz - bz) < CELL);
  }
});

test('đi theo đường A* bằng moveCircle không bị kẹt', () => {
  for (const seed of seeds) {
    const d = generateDungeon(seed);
    const [ax, az] = center(d.start), [bx, bz] = center(d.boss);
    const e = { x: ax, z: az, r: 0.5 };
    const path = findPath(d, ax, az, bx, bz);
    let steps = 0;
    while (path.length && steps++ < 20000) {
      const p = path[0], dx = p.x - e.x, dz = p.z - e.z, l = Math.hypot(dx, dz);
      if (l < 0.3) { path.shift(); continue; }
      moveCircle(d, e, (dx / l) * 0.12, (dz / l) * 0.12);
      assert.equal(cellAt(d, toCell(e.x), toCell(e.z)), 1);
    }
    assert.equal(path.length, 0, `seed ${seed}: kẹt`);
  }
});

test('click vào tường trả về ô trống gần nhất, kể cả ngoài bản đồ', () => {
  const d = generateDungeon(5);
  for (const [x, z] of [[0, 0], [-50, 400], [70, 3], [NaN, 2]]) {
    const p = nearestFree(d, x, z);
    assert.equal(cellAt(d, toCell(p.x), toCell(p.z)), 1);
  }
  const [ax, az] = center(d.start);
  assert.ok(findPath(d, ax, az, -10, -10).length > 0);
});

test('lướt vào tường không xuyên tường', () => {
  const d = generateDungeon(9);
  const [x, z] = center(d.start);
  const e = { x, z, r: 0.5 };
  moveCircle(d, e, -80, 0);
  assert.equal(cellAt(d, toCell(e.x - 0.49), toCell(e.z)), 1);
  assert.ok(lineClear(d, x, z, e.x, e.z, 0.3));
});

test('chỉ số cộng từ trang bị, crit bị chặn trần', () => {
  const base = { damage: 20, armor: 10, crit: 0.05, critDamage: 1.5, maxHp: 200 };
  const s = computeStats(base, {
    weapon: { stats: { damage: 15, crit: 0.1 } }, armor: null, ring: { stats: { crit: 0.9, maxHp: 30 } },
  });
  assert.equal(s.damage, 35);
  assert.equal(s.maxHp, 230);
  assert.equal(s.crit, 0.75);
  assert.equal(base.damage, 20);
});

test('sát thương và giáp', () => {
  const rng = makeRng(1);
  const never = rollDamage(rng, { damage: 100, crit: 0, critDamage: 2 }, 1);
  assert.equal(never.crit, false);
  assert.ok(never.amount >= 85 && never.amount <= 115);
  const always = rollDamage(rng, { damage: 100, crit: 1, critDamage: 2 }, 1);
  assert.equal(always.crit, true);
  assert.ok(always.amount >= 170 && always.amount <= 230);
  assert.equal(mitigate(100, 0), 100);
  assert.equal(mitigate(100, 100), 50);
  assert.ok(mitigate(1, 1e6) >= 1);
});

test('vùng đòn đánh', () => {
  assert.ok(inShape({ type: 'circle', x: 0, z: 0, radius: 3 }, 3.3, 0, 0.5));
  assert.ok(!inShape({ type: 'circle', x: 0, z: 0, radius: 3 }, 3.6, 0, 0.5));
  const cone = { type: 'cone', x: 0, z: 0, yaw: 0, radius: 5, arc: Math.PI / 2 };
  assert.ok(inShape(cone, 0, 4, 0));
  assert.ok(!inShape(cone, 4, 0, 0));
  assert.ok(!inShape(cone, 0, -4, 0));
  assert.ok(inShape({ ...cone, yaw: Math.PI }, 0.1, -4, 0));
  const line = { type: 'line', x: 0, z: 0, yaw: Math.PI / 2, length: 10, width: 2 };
  assert.ok(inShape(line, 9, 0.9, 0));
  assert.ok(!inShape(line, 9, 1.5, 0));
  assert.ok(!inShape(line, -1, 0, 0));
  const ring = { type: 'ring', x: 0, z: 0, inner: 3, outer: 6 };
  assert.ok(inShape(ring, 4, 0, 0));
  assert.ok(!inShape(ring, 1, 0, 0));
});

test('độ hiếm giảm dần và minRarity được tôn trọng', () => {
  const rng = makeRng(3), n = [0, 0, 0, 0];
  for (let i = 0; i < 5000; i++) n[generateItem(rng, 1).rarity]++;
  assert.ok(n[0] > n[1] && n[1] > n[2] && n[2] > n[3] && n[3] > 0, n.join());
  for (let i = 0; i < 200; i++) {
    const it = generateItem(rng, 2, 3);
    assert.equal(it.rarity, 3);
    assert.ok(RARITIES[it.rarity] && it.name && it.value > 0);
  }
});

test('mặc đồ đổi chỗ với đồ cũ; túi đầy từ chối; bán được vàng', () => {
  const inv = new Inventory();
  const mk = (slot, value = 5) => ({ id: Math.random(), slot, rarity: 0, name: 'x', stats: { damage: 1 }, value });
  const a = mk('weapon'), b = mk('weapon');
  assert.ok(inv.add(a) && inv.add(b));
  assert.ok(inv.equip(0));
  assert.equal(inv.equipment.weapon, a);
  assert.ok(inv.equip(1));
  assert.equal(inv.equipment.weapon, b);
  assert.ok(inv.bag.includes(a));
  assert.equal(inv.equip(20), false);
  while (inv.add(mk('ring')));
  assert.equal(inv.bag.filter(Boolean).length, 24);
  assert.equal(inv.unequip('weapon'), false);
  assert.equal(inv.equipment.weapon, b);
  assert.equal(inv.sell(3), 5);
  assert.equal(inv.sell(3), 0);
  assert.ok(inv.unequip('weapon'));
  assert.equal(inv.equipment.weapon, null);
});

test('pool tái sử dụng và chịu được release hai lần', () => {
  let made = 0;
  const p = new Pool(() => ({ n: made++ }));
  const a = p.acquire();
  p.release(a); p.release(a);
  assert.equal(p.acquire(), a);
  assert.notEqual(p.acquire(), a);
  assert.equal(p.active.length, 2);
  assert.equal(made, 2);
});
