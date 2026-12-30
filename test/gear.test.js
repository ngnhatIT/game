import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/core/rng.js';
import { computeStats, CDR_CAP, SPEED_CAP } from '../src/combat/stats.js';
import { restore, snapshot } from '../src/core/save.js';
import { Drops } from '../src/loot/drops.js';
import { GEMS } from '../src/loot/gems.js';
import { generateItem, GROUPS, Inventory, itemPower, itemScore, itemStats, mainStat, potentialOf, RARITIES, rerollable, SLOTS, STAT_LABELS } from '../src/loot/items.js';
import { POWERS } from '../src/loot/powers.js';
import { freeGems, imprint, mergeGems, reroll, salvage, salvageYield, sell, socket } from '../src/rpg/forge.js';
import { baseAt } from '../src/rpg/level.js';
import { noMaterials } from '../src/rpg/materials.js';
import { craft, RECIPES, SETS } from '../src/rpg/sets.js';
import { PLUS_MAX, Shop } from '../src/town/shop.js';
import { SkillTree } from '../src/rpg/tree.js';
import { Paragon } from '../src/rpg/paragon.js';
import { Player } from '../src/entities/player.js';

const BASE = { damage: 22, armor: 20, crit: 0.12, critDamage: 1.8, maxHp: 240 };
const hero = (n = 99) => ({ gold: 1e6, mats: Object.fromEntries(Object.keys(noMaterials()).map((k) => [k, n])), aspects: [], inventory: new Inventory() });
const make = (seed, slot, rarity, power = 1.5) => generateItem(makeRng(seed), power, 0, { slot, rarity });

test('tám ô, năm bậc: đủ tên, chỉ số hợp lệ, số dòng phụ đúng bằng bậc', () => {
  for (const slot in SLOTS) for (let rarity = 0; rarity < RARITIES.length; rarity++) for (let seed = 1; seed < 40; seed++) {
    const it = make(seed, slot, rarity);
    assert.ok(it.name && !it.name.includes('undefined') && it.value > 0 && GROUPS[slot]);
    assert.equal(Object.keys(it.stats).length, rarity + 1);
    for (const k in it.stats) assert.ok(k in STAT_LABELS && it.stats[k] > 0, `${slot} ${k} ${it.stats[k]}`);
    assert.equal(Boolean(it.power), rarity >= 3);
    assert.ok(rarity > 1 || !it.sockets);
  }
});

// Số trung bình của bộ sinh đồ cũ (ba ô): chỉ số chính và mỗi dòng phụ nhân 0,7, chia đều năm loại.
const OLD_MAIN = { damage: 11, armor: 22, crit: 0.04, critDamage: 0, maxHp: 0 }, OLD_LINE = { damage: 4.5, armor: 7.5, crit: 0.03, critDamage: 0.12, maxHp: 18 };
test('mặc đủ tám ô mạnh khoảng 1,3 lần ba ô cũ cùng bậc', () => {
  const might = (s) => Math.sqrt(s.damage * (1 + s.crit * (s.critDamage - 1)) / (1 - (s.cdr ?? 0) / 2) * (1 + (s.elite ?? 0) * 0.3) * s.maxHp * (100 + s.armor));
  for (const [level, depth] of [[1, 1], [12, 4], [30, 12]]) for (let rarity = 0; rarity < 4; rarity++) {
    const base = baseAt(BASE, level), p = [1, 1.35, 1.8, 2.5][rarity] * (0.8 + 0.2 * itemPower(depth)), old = { ...base }, rng = makeRng(9);
    for (const k in OLD_MAIN) old[k] += p * (OLD_MAIN[k] + OLD_LINE[k] * 0.7 * rarity * 3 / 5);
    let sum = 0;
    for (let i = 0; i < 300; i++) sum += might(computeStats(base, Object.fromEntries(Object.keys(SLOTS).map((slot) => [slot, generateItem(rng, itemPower(depth), 0, { slot, rarity })]))));
    const k = sum / 300 / might(old);
    assert.ok(k > 1.1 && k < 1.4, `cấp ${level} bậc ${rarity}: x${k}`);
  }
});

test('chỉ số mới luôn là số, có trần, và ngọc cộng vào', () => {
  const bare = computeStats(BASE, {});
  for (const k in STAT_LABELS) assert.equal(typeof bare[k], 'number', k);
  const s = computeStats(BASE, { weapon: { slot: 'weapon', stats: { cdr: 3, speed: 3 }, sockets: ['ruby1', null, 'ngọc lạ'] } });
  assert.deepEqual([s.cdr, s.speed, s.damage], [CDR_CAP, SPEED_CAP, 25]);
});

test('ngọc: mỗi loại cho ba thứ khác nhau theo nhóm ô, cấp trên mạnh hơn', () => {
  assert.equal(Object.keys(GEMS).length, 15);
  for (const g of Object.values(GEMS)) {
    assert.equal(new Set(Object.values(g.fit).map(([k]) => k)).size, 3);
    for (const group in g.fit) if (g.next) assert.ok(GEMS[g.next].fit[group][1] > g.fit[group][1]);
  }
});

test('khảm, thay, tháo, ghép: tổng số ngọc không tự sinh, không tự mất', () => {
  const p = hero(3), item = Object.assign(make(1, 'weapon', 3), { sockets: [null, null] });
  p.inventory.equipment.weapon = item;
  assert.ok(socket(p, 'weapon', 0, 'ruby1').ok && socket(p, 'weapon', 0, 'topaz2').ok);
  assert.deepEqual([p.mats.ruby1, p.mats.topaz2, item.sockets], [3, 2, ['topaz2', null]]);
  assert.equal(socket(p, 'weapon', 2, 'ruby1').ok, false);
  assert.equal(socket(p, 'ring', 0, 'ruby1').ok, false);
  assert.ok(socket(p, 'weapon', 0, null).ok);
  assert.equal(p.mats.topaz2, 3);
  assert.deepEqual(mergeGems(p, 'ruby1'), { ok: true, gem: 'ruby2' });
  assert.deepEqual([p.mats.ruby1, p.mats.ruby2], [0, 4]);
  assert.equal(mergeGems(p, 'ruby1').ok, false);
  assert.equal(mergeGems(p, 'ruby3').ok, false);
  assert.equal(socket(p, 'weapon', 0, 'ruby1').ok, false);
});

test('phân giải: ra nguyên liệu, trả ngọc, cất quyền năng một lần; món khóa thì không', () => {
  const p = hero(0), item = Object.assign(make(2, 'boots', 3), { sockets: ['onyx1'], power: 'nova_twice', locked: true });
  p.inventory.bag[0] = item;
  assert.equal(salvage(p, 0).ok, false);
  assert.equal(sell(p, 0).ok, false);
  assert.equal(p.inventory.sell(0), 0);
  assert.equal(p.inventory.bag[0], item);
  item.locked = false;
  assert.equal(salvage(p, 0).aspect, 'nova_twice');
  assert.deepEqual([p.mats.cloth, p.mats.soul, p.mats.onyx1, p.inventory.bag[0]], [4, 1, 1, null]);
  p.inventory.bag[0] = { ...item, sockets: undefined };
  assert.equal(salvage(p, 0).aspect, null);
  assert.deepEqual(p.aspects, ['nova_twice']);
});

test('đồ rác: chừa món khóa, món đã rèn, món Hiếm, món hơn đồ đang mặc và ô còn trống', () => {
  const inv = new Inventory(), of = (slot, damage, extra) => ({ slot, rarity: 0, stats: { damage }, value: 1, ...extra });
  inv.equipment.weapon = of('weapon', 10);
  inv.bag.splice(0, 6, of('weapon', 5), of('weapon', 5, { locked: true }), of('weapon', 5, { plus: 1 }), of('weapon', 5, { rarity: 2 }), of('weapon', 50), of('helm', 1));
  assert.deepEqual(inv.junk, [0]);
  inv.sort();
  assert.equal(inv.bag[0].rarity, 2);
  assert.equal(inv.bag.length, 40);
  assert.ok(inv.bag.slice(0, 6).every(Boolean) && inv.bag.slice(6).every((x) => x === null));
});

test('tôi lại: chỉ đổi đúng một dòng phụ, trừ một Tiềm Lực, hết thì thôi', () => {
  for (let seed = 1; seed < 60; seed++) for (const slot in SLOTS) {
    const p = hero(), item = (p.inventory.equipment[slot] = make(seed, slot, 2)), main = mainStat(slot), before = { ...item.stats }, [key] = rerollable(item);
    assert.equal(reroll(makeRng(seed), p, slot, main).ok, false);
    const r = reroll(makeRng(seed), p, slot, key);
    assert.ok(r.ok && r.key in item.stats && item.stats[r.key] > 0);
    assert.equal(Object.keys(item.stats).length, 3);
    if (r.key === key) assert.ok(item.stats[key] >= before[key]);
    for (const k in before) if (k !== key) assert.equal(item.stats[k], before[k]);
    assert.equal(potentialOf(item), 2);
    item.potential = 0;
    const gold = p.gold;
    assert.equal(reroll(makeRng(seed), p, slot, r.key).ok, false);
    assert.equal(p.gold, gold);
  }
});

test('khắc: cần có trong Kho, đồ Hiếm trở lên, đủ Tiềm Lực; quyền năng trong Kho dùng lại được', () => {
  const p = hero(), id = POWERS[0].id;
  p.inventory.equipment.ring = make(1, 'ring', 2);
  assert.equal(imprint(p, 'ring', id).ok, false);
  p.aspects.push(id);
  assert.ok(imprint(p, 'ring', id).ok);
  assert.equal(p.inventory.equipment.ring.power, id);
  assert.deepEqual([potentialOf(p.inventory.equipment.ring), p.aspects], [1, [id]]);
  p.inventory.equipment.helm = make(1, 'helm', 1);
  assert.equal(imprint(p, 'helm', id).ok, false);
});

test('đồ từ bản lưu cũ: rèn, tôi, khắc được dù thiếu trường mới', () => {
  const p = hero(), old = { id: 14, slot: 'ring', rarity: 2, stats: { crit: 0.066, damage: 5, maxHp: 24 }, plus: 0, name: 'Nhẫn Đốt Ngón của Kẻ Bất Tử', value: 140 };
  p.inventory.equipment.ring = old;
  p.aspects.push(POWERS[0].id);
  assert.equal(potentialOf(old), 3);
  assert.deepEqual(itemStats(old), old.stats);
  assert.ok(new Shop(makeRng(1)).upgrade(p, 'ring').ok && reroll(makeRng(1), p, 'ring', 'damage').ok && imprint(p, 'ring', POWERS[0].id).ok);
  assert.ok(Object.values(old.stats).every((v) => v > 0) && old.potential === 0);
});

test('chế tác không sinh vàng: tôi, khắc, khảm giữ nguyên giá bán; phân giải đồ vừa chế không hoàn đủ nguyên liệu', () => {
  for (const r of RECIPES) {
    const p = hero(), { item } = craft(makeRng(3), p, r.id, 12), { value } = item, back = salvageYield(item);
    for (const k in back) assert.ok(back[k] < (r.mats[k] ?? 0) + 4);
    assert.ok(Object.values(back).reduce((a, b) => a + b) < Object.values(r.mats).reduce((a, b) => a + b) / 3);
    p.inventory.equip(p.inventory.bag.indexOf(item));
    p.aspects.push(POWERS[0].id);
    assert.ok(imprint(p, r.slot, POWERS[0].id).ok && reroll(makeRng(1), p, r.slot, rerollable(item)[0]).ok);
    assert.equal(item.value, value);
    assert.ok(value < r.gold);
  }
});

test('nâng cấp mọi ô tới +10: chỉ số chính tăng, món mạnh hơn', () => {
  const shop = new Shop(makeRng(1));
  for (const slot in SLOTS) {
    const p = hero(), item = (p.inventory.equipment[slot] = make(5, slot, 4)), was = itemScore(item);
    for (let i = 0; i < PLUS_MAX; i++) assert.ok(shop.upgrade(p, slot).ok);
    assert.ok(itemScore(item) > was && Number.isInteger(item.value));
    assert.ok(shop.gambleCost(slot, 1) > 0);
  }
});

test('Thần Thoại: không ở vòng 1 và 2, rất hiếm từ vòng 3; may mắn làm dày đồ Hiếm trở lên', () => {
  const roll = (depth, luck, n = 20000) => {
    const d = { game: { rng: makeRng(4), player: { stats: { luck } }, zones: { depth } } }, count = [0, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) count[Drops.prototype.loot.call(d, 2, 0).rarity]++;
    return count;
  };
  assert.equal(roll(2, 0)[4], 0);
  const deep = roll(3, 0), lucky = roll(3, 1);
  assert.ok(deep[4] > 5 && deep[4] < 120, deep.join());
  assert.ok(lucky[2] > deep[2] * 1.5 && lucky[3] > deep[3] * 1.4);
});

test('bốn bộ: mốc đúng, công thức đủ món cho mốc cao nhất', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(SETS).map(([id, s]) => [id, Object.keys(s.bonus).map(Number)])), { grave: [2, 3], blood: [2, 3], legion: [2, 4], marrow: [2, 4] });
  for (const id in SETS) assert.ok(RECIPES.filter((r) => r.set === id).length >= Math.max(...Object.keys(SETS[id].bonus)));
  for (const r of RECIPES) assert.ok(r.name && r.gold > 0 && r.mats.soul > 0 && r.slot in SLOTS);
});

test('lưu: Kho Quyền Năng, ngọc, khóa, Tiềm Lực, lỗ khảm còn nguyên; bản cũ thiếu thì để mặc định', () => {
  const player = () => ({ ...hero(0), level: 3, xp: 0, potions: 1, boon: null, tree: new SkillTree(), refreshStats() {} });
  const world = (p) => ({ time: 1, player: p, zones: { records: {}, record: () => ({ map: { rooms: [] } }) }, boss: { alive: true }, den: {}, waypoints: { open: [], unlock() {} }, quests: { nextId: 1, active: [], board: {}, camps: [], chart() {} }, shop: { stock: {}, pity: 0 } });
  const a = player(), item = Object.assign(make(3, 'amulet', 4), { locked: true, sockets: ['onyx2'], potential: 1 });
  a.inventory.equipment.amulet = item;
  a.aspects.push('nova_twice');
  a.mats.ruby3 = 2;
  const data = JSON.parse(JSON.stringify(snapshot(world(a)))), b = player();
  restore(world(b), data);
  assert.deepEqual(b.inventory.equipment.amulet, JSON.parse(JSON.stringify(item)));
  assert.deepEqual([b.aspects, b.mats.ruby3], [['nova_twice'], 2]);
  delete data.player.aspects;
  data.player.mats = { bone: 5 };
  const c = player();
  restore(world(c), data);
  assert.deepEqual([c.aspects, c.mats.bone, c.mats.ruby1], [[], 5, 0]);
});

test('bán món có ngọc: ngọc về túi, vàng đúng giá', () => {
  const p = hero(0), item = Object.assign(make(1, 'ring', 2), { sockets: ['topaz1'] });
  p.inventory.bag[4] = item;
  assert.equal(sell(p, 4).gold, item.value);
  assert.deepEqual([p.gold, p.mats.topaz1], [1e6 + item.value, 1]);
  freeGems(p, item);
  assert.equal(p.mats.topaz1, 1);
});

test('sát thương tinh anh chỉ tính lên tinh anh; Tủy Lạnh 4 món làm chậm và thưởng người đứng yên, Huyết Nguyệt thưởng người dưới nửa máu', () => {
  const p = Object.assign(Object.create(Player.prototype), { game: { time: 1 }, tree: new SkillTree(), paragon: new Paragon(), hp: 9, maxHp: 9, boon: null, stats: { elite: 0.2 }, sets: { marrow: 4 }, rooted: 0 }), m = { slowUntil: 0 };
  assert.deepEqual([p.might(m), p.might({ elite: true }), p.might({ boss: true })], [1, 1.2, 1]);
  p.struck(m);
  assert.deepEqual([m.slowUntil, p.might(m)], [2.5, 1]);
  p.rooted = 1;
  assert.equal(p.might(m), 1.3);
  p.sets = { blood: 3 };
  assert.equal(p.might(m), 1);
  p.hp = 4;
  assert.equal(p.might(m), 1.25);
});
