import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/core/rng.js';
import { rewardWorldBoss } from '../src/entities/worldBoss.js';
import { Drops } from '../src/loot/drops.js';
import { itemPower, SLOTS } from '../src/loot/items.js';
import { POWERS } from '../src/loot/powers.js';
import { rollUnique, UNIQUES } from '../src/loot/uniques.js';
import { career } from './economy.js';

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const SEEDS = [1, 2, 3, 4], CRYPTS = ['wild', 'crypt1', 'crypt2', 'crypt3'];
const at = (runs, loop, of) => mean(runs.map((rows) => of(rows[loop - 1])));

test('nhịp thưởng: Huyền Thoại đầu tiên tới trong vòng một, sau đó đều đặn chứ không tràn', () => {
  for (const regions of [undefined, CRYPTS]) {
    const runs = SEEDS.map((s) => career(s, 6, { regions }));
    for (const rows of runs) {
      assert.ok(rows[0].items[3] > 0, 'hết vòng một chưa có Huyền Thoại');
      for (const r of rows) assert.ok(r.items[3] + r.items[4] >= 1, `vòng ${r.depth} trắng tay`);
    }
    for (let d = 1; d <= 6; d++) {
      const perHour = at(runs, d, (r) => ((r.items[3] + r.items[4]) * 60) / r.minutes);
      assert.ok(perHour > 3 && perHour < 18, `vòng ${d}: ${perHour} Huyền Thoại mỗi giờ`);
      const rare = at(runs, d, (r) => r.items[2]) / at(runs, d, (r) => r.items[3] + r.items[4]);
      assert.ok(rare > 2.5, `vòng ${d}: chỉ ${rare} món Hiếm trên một Huyền Thoại`);
    }
  }
});

test('nhịp lên cấp: chỉ đi hầm thì tới vòng 4 khoảng cấp 12 như STAGES giả định, dọn hết mọi vùng cũng không kịch cấp trước vòng 6', () => {
  const runs = SEEDS.map((s) => career(s, 3, { regions: CRYPTS })), level = at(runs, 3, (r) => r.level);
  assert.ok(level > 9 && level < 15, `cấp ${level}`);
  const full = SEEDS.map((s) => career(s, 5));
  assert.ok(at(full, 5, (r) => r.level) < 28);
  assert.ok(at(full, 1, (r) => r.level) > 6, 'vòng đầu phải lên cấp nhanh');
});

test('vàng và nguyên liệu: mỗi vòng đủ đổi vài món ở Bà Đồng và chế một món bộ, hồn thạch vẫn hiếm nhất', () => {
  const runs = SEEDS.map((s) => career(s, 4, { regions: CRYPTS }));
  for (let d = 1; d <= 4; d++) {
    assert.ok(at(runs, d, (r) => r.gold) > 5 * 240 * (1 + (d - 1) * 0.25), `vòng ${d} thiếu vàng`);
    const [bone, cloth, steel, soul] = ['bone', 'cloth', 'steel', 'soul'].map((k) => at(runs, d, (r) => r.mats[k] ?? 0));
    assert.ok(soul >= 2 && soul < steel && steel > 6 && cloth > 8 && bone > cloth, `vòng ${d}: ${[bone, cloth, steel, soul]}`);
  }
});

test('đồ riêng của boss: hai món mỗi boss, tên không trùng, khả năng có thật', () => {
  const all = Object.values(UNIQUES).flat(), known = new Set(POWERS.map((p) => p.id));
  assert.deepEqual(Object.values(UNIQUES).map((l) => l.length), [2, 2, 2, 2, 2, 2]);
  assert.equal(new Set(all.map((u) => u.name)).size, 12);
  for (const u of all) assert.ok(SLOTS[u.slot] && known.has(u.power) && u.flavor, u.name);
});

test('đồ riêng rơi khoảng 35% từ đúng con boss đó, thay chứ không thêm món Huyền Thoại', () => {
  const rng = makeRng(9), got = [];
  const g = { rng, player: { stats: { luck: 0 } }, zones: { depth: 1 } };
  g.drops = Object.assign(Object.create(Drops.prototype), { game: g, spawn: (x, z, gold, item) => item && got.push(item) });
  const kill = {
    boss: () => g.drops.fromBoss({ type: 'boss', x: 0, z: 0 }),
    matron: () => rewardWorldBoss(g, { type: 'matron', x: 0, z: 0, level: 2 }, { depth: 1, tier: 1.6 }),
    colossus: () => rewardWorldBoss(g, { type: 'colossus', x: 0, z: 0, level: 2 }, { depth: 1, tier: 2.2 }),
    abbess: () => rewardWorldBoss(g, { type: 'abbess', x: 0, z: 0, level: 2 }, { depth: 1, tier: 3.4 }),
    captain: () => rewardWorldBoss(g, { type: 'captain', x: 0, z: 0, level: 2 }, { depth: 1, tier: 4.5 }),
    ferryman: () => rewardWorldBoss(g, { type: 'ferryman', x: 0, z: 0, level: 2 }, { depth: 1, tier: 5.5 }),
  };
  for (const type in kill) {
    const names = UNIQUES[type].map((u) => u.name), others = Object.values(UNIQUES).flat().map((u) => u.name).filter((x) => !names.includes(x));
    let hits = 0;
    for (let i = 0; i < 1500; i++) {
      got.length = 0;
      kill[type]();
      const mine = got.filter((it) => names.includes(it.name));
      assert.ok(mine.length <= 1 && got.some((it) => it.rarity === 3) && !got.some((it) => others.includes(it.name)));
      if (type !== 'boss') assert.equal(got.filter((it) => it.rarity === 3).length, 1);
      hits += mine.length;
      for (const it of mine) assert.ok(it.rarity === 3 && UNIQUES[type].some((u) => u.name === it.name && u.power === it.power && u.slot === it.slot));
    }
    assert.ok(hits / 1500 > 0.31 && hits / 1500 < 0.39, `${type}: ${hits / 1500}`);
  }
  assert.equal(rollUnique({ chance: () => false }, 'boss', itemPower(1)), null);
});
