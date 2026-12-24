import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/core/rng.js';
import { Pool } from '../src/core/pool.js';
import { CELL } from '../src/core/config.js';
import { generateDungeon, cellAt, toWorld, toCell } from '../src/world/dungeon.js';
import { findPath, lineClear, moveCircle, nearestFree } from '../src/world/pathfinding.js';
import { computeStats, rollDamage, mitigate } from '../src/combat/stats.js';
import { Actor } from '../src/entities/actor.js';
import { HITS, breakCombo, newCombo, nextCombo } from '../src/combat/combo.js';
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

test('đường đi của thân to không kẹt góc tường', () => {
  let stuck = 0, total = 0;
  for (const seed of seeds.slice(0, 12)) {
    const d = generateDungeon(seed), rng = makeRng(seed), b = d.boss;
    for (let i = 0; i < 40; i++) {
      const e = { x: toWorld(b.cx), z: toWorld(b.cz), r: 0.95 };
      const goal = nearestFree(d, toWorld(b.cx) + rng.range(-30, 30), toWorld(b.cz) + rng.range(-30, 30));
      const path = findPath(d, e.x, e.z, goal.x, goal.z, e.r);
      let steps = 0;
      total++;
      while (path.length && steps++ < 3000) {
        const p = path[0], l = Math.hypot(p.x - e.x, p.z - e.z);
        if (l < 0.3 || (path.length === 1 && l < 2)) { path.shift(); continue; }
        moveCircle(d, e, ((p.x - e.x) / l) * 0.08, ((p.z - e.z) / l) * 0.08);
      }
      if (path.length) stuck++;
    }
  }
  assert.ok(stuck / total < 0.01, `kẹt ${stuck}/${total}`);
});

test('combo 3 nhịp, quá hạn hoặc bị ngắt thì về nhịp đầu, DPS ngang bản cũ', () => {
  const c = newCombo();
  const clips = [0, 0.4, 0.8, 1.5].map((t) => nextCombo(c, t).clip);
  assert.deepEqual(clips, ['attack1', 'attack2', 'attack3', 'attack1']);
  assert.equal(nextCombo(c, 10).clip, 'attack1');
  assert.equal(nextCombo(c, 10.4).clip, 'attack2');
  breakCombo(c);
  assert.equal(nextCombo(c, 10.8).clip, 'attack1');
  const dps = HITS.reduce((a, h) => a + h.mult, 0) / HITS.reduce((a, h) => a + h.windup + h.recover, 0);
  assert.ok(Math.abs(dps * 0.38 - 1) < 0.1, `lệch ${dps * 0.38}`);
});

test('travel: thân to bị xô lệch vẫn lách qua được khe hẹp', () => {
  const rig = { group: { position: { set() {} }, rotation: {} } };
  let stuck = 0, total = 0;
  for (const seed of [21, ...seeds.slice(0, 12)]) {
    const d = generateDungeon(seed), rng = makeRng(seed);
    for (let i = 0; i < 25; i++) {
      const a = new Actor({ dungeon: d }, rig, i % 5 ? 0.95 : 0.5);
      a.place(toWorld(d.boss.cx), toWorld(d.boss.cz));
      moveCircle(d, a, rng.range(-12, 12), rng.range(-12, 12));
      const c = nearestFree(d, toWorld(d.boss.cx) + rng.range(-32, 32), toWorld(d.boss.cz) + rng.range(-32, 32));
      const goal = { x: toWorld(toCell(c.x)), z: toWorld(toCell(c.z)) };
      let n = 0;
      while (a.travel(goal.x, goal.z, 3.6, 1 / 60) && n++ < 4000);
      total++;
      if (Math.hypot(a.x - goal.x, a.z - goal.z) > 1) stuck++;
    }
  }
  assert.equal(stuck, 0, `kẹt ${stuck}/${total}`);
});

test('travel: vừa tới nơi mà nhận đích mới sát bên thì đi tiếp ngay', () => {
  const rig = { group: { position: { set() {} }, rotation: {} } };
  const d = generateDungeon(7), a = new Actor({ dungeon: d }, rig, 0.5);
  const x = toWorld(d.start.cx), z = toWorld(d.start.cz);
  a.place(x, z);
  for (const goal of [z + 2, z + 4, z + 2]) {
    let n = 0;
    while (a.travel(x, goal, 7.4, 1 / 60) && n++ < 120);
    assert.ok(Math.abs(a.z - goal) < 0.3, `đứng ở ${a.z}, đích ${goal}`);
  }
});
