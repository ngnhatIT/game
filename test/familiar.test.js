import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { makeRng } from '../src/core/rng.js';
import { Familiar, KINDS, kindOf } from '../src/entities/familiar.js';
import { generateItem } from '../src/loot/items.js';
import { UNIQUES } from '../src/loot/uniques.js';
import { RECIPES } from '../src/rpg/sets.js';

const DT = 1 / 60;
const makeGame = () => ({ time: 0, scene: new Scene(), puffs: 0, particles: { emit() { g.puffs++; } }, player: { x: 0, z: 0, yaw: 0, girth: 1, alive: true, inventory: { equipment: { offhand: null } } } });
let g;
const run = (f, n) => { for (let i = 0; i < n; i++) { g.time += DT; f.update(DT); } };

test('hình theo tên: bốn loại gốc đủ bốn hình, đồ có tên riêng cũng có hình hợp', () => {
  const rng = makeRng(5), seen = new Map();
  for (let i = 0; i < 80; i++) { const it = generateItem(rng, 1, 0, { slot: 'offhand', rarity: 0 }); seen.set(it.name.replace(' Gỉ Sét', ''), kindOf(it)); }
  assert.deepEqual(Object.fromEntries(seen), { 'Sách Da Người': 'book', 'Đèn Hồn': 'lamp', 'Sọ Tế': 'skull', 'Lư Hương Tang': 'censer' });
  for (const [name, kind] of [['Kinh Không Lời', 'book'], ['Đèn Của Người Lái Đò', 'lamp'], ['Sổ Sinh Tử', 'book'], ['Bọc Trứng Chưa Nở', 'censer'], ['Ống Tủy Đông', 'lamp'], ['Tù Và Không Tiếng', 'skull']]) assert.equal(kindOf({ name }), kind, name);
  for (const it of [...RECIPES, ...Object.values(UNIQUES).flat()].filter((x) => x.slot === 'offhand')) assert.ok(KINDS.includes(kindOf(it)));
});

test('hiện khi có món, trễ khi chạy, ẩn khi tháo hoặc gục, đổi vùng thì theo ngay', () => {
  g = makeGame();
  const f = new Familiar(g), { player: p } = g;
  run(f, 30);
  assert.equal(f.group.visible, false);
  for (const name of ['Sách Da Người', 'Đèn Hồn', 'Sọ Tế', 'Lư Hương Tang']) {
    p.inventory.equipment.offhand = { name, rarity: 1 };
    run(f, 60);
    assert.ok(f.group.visible);
    assert.ok(f.mesh.geometry.attributes.position.array.every(Number.isFinite), name);
  }
  assert.ok(g.puffs > 0);
  const before = f.group.position.x;
  p.x += 3;
  run(f, 5);
  assert.ok(f.group.position.x > before && f.group.position.x < before + 2.6);
  p.x = 200;
  run(f, 1);
  assert.ok(Math.abs(f.group.position.x - 200) < 2);
  p.alive = false;
  run(f, 60);
  assert.equal(f.group.visible, false);
  p.alive = true;
  run(f, 60);
  assert.equal(f.group.visible, true);
  p.inventory.equipment.offhand = null;
  run(f, 60);
  assert.equal(f.group.visible, false);
});
