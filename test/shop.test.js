import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SKILLS_OF } from '../src/combat/skills.js';
import { makeRng } from '../src/core/rng.js';
import { generateItem, Inventory, SLOTS } from '../src/loot/items.js';
import { POWERS, rollPower } from '../src/loot/powers.js';
import { equippedPowers } from '../src/combat/stats.js';
import { Shop, PLUS_MAX, POTION_MAX } from '../src/town/shop.js';

const MAIN = { weapon: 'damage', offhand: 'damage', helm: 'maxHp', armor: 'armor', gloves: 'critDamage', boots: 'speed', amulet: 'cdr', ring: 'crit' };
const makePlayer = (gold = 1e9) => ({ gold, potions: 0, inventory: new Inventory() });
const open = (seed = 1, depth = 1) => {
  const shop = new Shop(makeRng(seed));
  shop.restock(depth);
  return shop;
};

// Giao dịch hỏng: có lý do, và người chơi lẫn cửa hàng (kể cả rng) y như cũ.
function refuses(shop, player, act) {
  const { rng, ...state } = shop;
  const before = structuredClone({ player: { ...player, inventory: { ...player.inventory } }, state });
  let rolls = 0;
  shop.rng = Object.fromEntries(Object.entries(rng).map(([k, fn]) => [k, (...a) => { rolls++; return fn(...a); }]));
  const res = act();
  shop.rng = rng;
  assert.equal(res.ok, false);
  assert.ok(res.reason.length > 5);
  assert.equal(rolls, 0, 'không được quay số khi từ chối');
  const { rng: _, ...after } = shop;
  assert.deepEqual(structuredClone({ player: { ...player, inventory: { ...player.inventory } }, state: after }), before);
}

test('chiêu nào cũng có biến thể, biến thể nào cũng có nơi thi hành, rollPower ra đủ cả', () => {
  const code = ['bone', 'blood', 'summon'].map((b) => readFileSync(new URL(`../src/combat/skills/${b}.js`, import.meta.url), 'utf8')).join('') + readFileSync(new URL('../src/entities/player.js', import.meta.url), 'utf8');
  const own = POWERS.filter((p) => p.cls === 'necromancer');
  for (const s of SKILLS_OF.necromancer) assert.ok(own.some((p) => p.skill === s.id), s.id);
  for (const p of own) assert.ok(p.id.startsWith(`${p.skill}_`) && code.includes(`'${p.id}'`), p.id);
  for (const id of ['cleave_double', 'cleave_pull', 'drain_burst', 'drain_chain', 'meteor_burn', 'meteor_split', 'nova_shield', 'nova_twice']) assert.ok(POWERS.some((p) => p.id === id), `bản lưu cũ còn giữ ${id}`);
  assert.ok(POWERS.every((p) => p.name && p.desc));
  const rng = makeRng(3);
  assert.equal(new Set(Array.from({ length: 1000 }, () => rollPower(rng))).size, own.length);
});

test('chỉ Huyền Thoại có power; ép được ô và độ hiếm; món mới có plus 0', () => {
  const rng = makeRng(4), ids = new Set(POWERS.map((p) => p.id));
  for (let i = 0; i < 2000; i++) {
    const it = generateItem(rng, 1, i % 4);
    assert.equal(ids.has(it.power), it.rarity === 3);
    assert.equal(it.plus, 0);
  }
  for (const slot in SLOTS) for (let rarity = 0; rarity < 4; rarity++) {
    const it = generateItem(rng, 1, 0, { slot, rarity });
    assert.deepEqual([it.slot, it.rarity], [slot, rarity]);
  }
});

test('equippedPowers gom biến thể từ đồ đang mặc', () => {
  const eq = { weapon: { power: 'nova_twice', stats: {} }, armor: { stats: {} }, ring: null };
  assert.deepEqual([...equippedPowers(eq)], ['nova_twice']);
});

test('quầy hàng: đúng loại, đủ tám ô, không bán Huyền Thoại', () => {
  for (let s = 0; s < 50; s++) {
    const { stock } = open(s);
    assert.deepEqual([...new Set(stock.smith.map((i) => i.slot))].sort(), ['armor', 'boots', 'gloves', 'helm', 'offhand', 'weapon']);
    assert.deepEqual([...new Set(stock.merchant.map((i) => i.slot))], ['amulet', 'ring']);
    assert.ok([...stock.smith, ...stock.merchant].every((i) => i.rarity < 3));
    for (const list of Object.values(stock)) assert.ok(list.some((i) => i.rarity === 2));
  }
});

test('mua: trừ đúng giá, món vào túi và rời quầy', () => {
  const shop = open(), p = makePlayer(), item = shop.stock.smith[1], cost = shop.price(item), n = shop.stock.smith.length;
  assert.deepEqual(shop.buy(p, 'smith', 1), { ok: true, item });
  assert.equal(p.gold, 1e9 - cost);
  assert.equal(p.inventory.bag[0], item);
  assert.equal(shop.stock.smith.length, n - 1);
  assert.ok(!shop.stock.smith.includes(item));
});

test('mua thất bại không đổi gì: thiếu vàng, túi đầy, món hoặc quầy không có', () => {
  const shop = open(), poor = makePlayer(shop.price(shop.stock.smith[0]) - 1), full = makePlayer();
  full.inventory.bag.fill(generateItem(makeRng(1), 1));
  refuses(shop, poor, () => shop.buy(poor, 'smith', 0));
  refuses(shop, full, () => shop.buy(full, 'smith', 0));
  refuses(shop, makePlayer(), () => shop.buy(makePlayer(), 'smith', 99));
  refuses(shop, makePlayer(), () => shop.buy(makePlayer(), 'seer', 0));
});

test('nâng cấp: mỗi cấp tăng thật chỉ số chính, chỉ số phụ giữ nguyên, dừng ở +10', () => {
  const rng = makeRng(8), shop = open();
  for (let i = 0; i < 400; i++) {
    const p = makePlayer(), item = generateItem(rng, 1, i % 4), key = MAIN[item.slot], { [key]: first, ...rest } = { ...item.stats };
    p.inventory.equipment[item.slot] = item;
    for (let n = 1; n <= PLUS_MAX; n++) {
      const old = item.stats[key], cost = shop.upgradeCost(item), gold = p.gold;
      assert.deepEqual(shop.upgrade(p, item.slot), { ok: true, item });
      assert.equal(item.plus, n);
      assert.equal(p.gold, gold - cost);
      assert.ok(item.stats[key] > old, `${key} +${n}`);
      assert.ok(n === PLUS_MAX || shop.upgradeCost(item) > cost);
    }
    const { [key]: last, ...restAfter } = item.stats;
    assert.deepEqual(restAfter, rest);
    assert.ok(last >= first * 1.75);
    refuses(shop, p, () => shop.upgrade(p, item.slot));
  }
});

test('nâng cấp thất bại không đổi gì: ô trống, thiếu vàng', () => {
  const shop = open(), item = generateItem(makeRng(2), 1, 2), p = makePlayer(shop.upgradeCost(item) - 1);
  for (const slot in SLOTS) refuses(shop, p, () => shop.upgrade(p, slot));
  p.inventory.equipment[item.slot] = item;
  refuses(shop, p, () => shop.upgrade(p, item.slot));
});

test('Bà Đồng: đúng ô, Huyền Thoại khoảng 5%, không có đồ Thường', () => {
  const shop = open(5);
  let legends = 0;
  for (let i = 0; i < 20000; i++) {
    const p = makePlayer(), slot = Object.keys(SLOTS)[i % 8];
    shop.pity = 0;
    const { ok, item } = shop.gamble(p, slot, 1);
    assert.ok(ok && item.slot === slot && item.rarity > 0 && p.inventory.bag[0] === item);
    assert.equal(p.gold, 1e9 - shop.gambleCost(slot, 1));
    if (item.rarity === 3) legends++;
  }
  assert.ok(legends > 800 && legends < 1200, `${legends}`);
});

test('Bà Đồng: trượt 15 lần thì lần 16 chắc chắn Huyền Thoại rồi đếm lại', () => {
  const shop = new Shop({ ...makeRng(1), chance: () => false });
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < 15; i++) assert.ok(shop.gamble(makePlayer(), 'ring', 1).item.rarity < 3);
    assert.equal(shop.gamble(makePlayer(), 'ring', 1).item.rarity, 3);
  }
});

test('Bà Đồng thất bại không đổi gì, kể cả bộ đếm bảo hiểm: thiếu vàng, túi đầy, ô lạ', () => {
  const shop = open(), poor = makePlayer(shop.gambleCost('ring', 1) - 1), full = makePlayer();
  shop.pity = 15;
  full.inventory.bag.fill(generateItem(makeRng(1), 1));
  refuses(shop, poor, () => shop.gamble(poor, 'ring', 1));
  refuses(shop, full, () => shop.gamble(full, 'ring', 1));
  refuses(shop, makePlayer(), () => shop.gamble(makePlayer(), 'giày', 1));
});

test('bình máu: trừ vàng, có hạn mức, thất bại không đổi gì', () => {
  const shop = open(), p = makePlayer(shop.potionCost * POTION_MAX);
  assert.equal(shop.POTION_MAX, POTION_MAX);
  for (let i = 1; i <= POTION_MAX; i++) {
    assert.equal(shop.buyPotion(p).ok, true);
    assert.equal(p.potions, i);
  }
  assert.equal(p.gold, 0);
  p.gold = 1e6;
  refuses(shop, p, () => shop.buyPotion(p));
  const poor = makePlayer(shop.potionCost - 1);
  refuses(shop, poor, () => shop.buyPotion(poor));
});

test('không có vòng mua, nâng cấp rồi bán sinh lời ở mọi độ sâu và mọi cấp', () => {
  for (let depth = 1; depth <= 20; depth++) {
    const shop = open(depth, depth);
    assert.ok(shop.stock.smith.length && shop.stock.merchant.length);
    for (const npc of ['smith', 'merchant']) while (shop.stock[npc].length) {
      const p = makePlayer(), { item } = shop.buy(p, npc, 0);
      assert.ok(item.value < 1e9 - p.gold);
      p.inventory.equip(0);
      for (let i = 0; i < PLUS_MAX; i++) {
        const gold = p.gold, { value } = item;
        shop.upgrade(p, item.slot);
        assert.ok(item.value - value < gold - p.gold, 'mỗi bước nâng đều phải lỗ khi bán');
      }
      p.inventory.unequip(item.slot);
      p.gold += p.inventory.sell(0);
      assert.ok(p.gold < 1e9);
    }
  }
});

test('đổi món ở Bà Đồng rồi bán hết: về lâu dài lỗ ít nhất một nửa', () => {
  for (const depth of [1, 3, 10]) for (let seed = 0; seed < 10; seed++) for (const slot in SLOTS) {
    const shop = open(seed, depth), p = makePlayer();
    for (let i = 0; i < 4000; i++) {
      shop.gamble(p, slot, depth);
      p.gold += p.inventory.sell(0);
    }
    const spent = 4000 * shop.gambleCost(slot, depth);
    assert.ok(1e9 - p.gold > spent * 0.5, `${slot} hầm ${depth} seed ${seed}`);
  }
});

test('xem trước nâng cấp trên bản sao: món gốc không đổi, số khớp lần nâng thật', () => {
  const shop = open(), p = makePlayer(), item = generateItem(makeRng(6), 1, 0, { slot: 'weapon', rarity: 2 });
  p.inventory.equipment.weapon = item;
  for (let i = 0; i < 2; i++) {
    const before = structuredClone(item);
    const next = shop.upgrade({ gold: Infinity, inventory: { equipment: { weapon: structuredClone(item) } } }, 'weapon').item;
    assert.deepEqual(item, before);
    shop.upgrade(p, 'weapon');
    assert.deepEqual(next, item);
  }
});
