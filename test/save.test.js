import test from 'node:test';
import assert from 'node:assert/strict';
import { restore, SaveSlot } from '../src/core/save.js';
import { makeRng } from '../src/core/rng.js';
import { generateItem, Inventory } from '../src/loot/items.js';
import { MAX_LEVEL } from '../src/rpg/level.js';
import { Quests } from '../src/rpg/quests.js';
import { shrineReady } from '../src/rpg/shrines.js';
import { SkillTree } from '../src/rpg/tree.js';
import { Waypoints } from '../src/rpg/waypoints.js';
import { Shop } from '../src/town/shop.js';
import { generateWild } from '../src/world/wild.js';

const disk = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };

// Luật thật, chỉ thay Zones bằng kho bản ghi vì dựng cảnh 3D mất vài giây.
function makeGame(s = {}) {
  const rng = makeRng(4), records = {};
  const zones = { seed: 5, wildSeed: 5, depth: 1, records, ...s, record: (id) => (records[id] ??= { id, memo: {}, map: id === 'den' ? {} : generateWild(9, { region: id }) }) };
  const shop = new Shop(rng);
  shop.restock(zones.depth);
  const player = { level: 1, xp: 0, gold: 0, potions: 0, mats: { bone: 0 }, boon: null, inventory: new Inventory(), tree: new SkillTree(), maxHp: 100, maxEnergy: 100, refreshStats() { this.maxHp = 100 + this.level; } };
  const g = { time: s.time ?? 0, player, zones, shop, boss: { alive: true }, den: { rewarded: false } };
  g.waypoints = new Waypoints(g);
  g.quests = new Quests(rng, zones.record('wild').map.rooms.filter((r) => r.kind === 'normal'), zones.depth);
  return g;
}

function played() {
  const g = makeGame({ depth: 3 }), { player: p, quests } = g, rng = makeRng(8);
  g.time = 500;
  Object.assign(p, { level: MAX_LEVEL, xp: 0, gold: 777, potions: 3, mats: { bone: 9 }, boon: { id: 'fury', until: 560 } });
  for (let i = 0; i < 3; i++) p.inventory.add(generateItem(rng, 2, 3));
  p.inventory.equip(1);
  p.tree.points = 4;
  p.tree.add('spear');
  p.tree.add('spear');
  g.waypoints.unlock('swamp');
  g.zones.records.wild.memo = { shrines: { 1: Infinity }, coffer: true };
  g.zones.record('den').map.cleared = true;
  g.den.rewarded = true;
  g.shop.pity = 7;
  for (let i = 0; i < 40 && !quests.active.some((q) => q.kind === 'hunt'); i++) {
    const npc = Object.keys(quests.board).find((n) => quests.board[n].some((q) => q.kind === 'hunt'));
    if (npc) quests.accept(npc, quests.board[npc].findIndex((q) => q.kind === 'hunt'));
    else quests.restock(3);
  }
  return g;
}

test('lưu rồi mở lại: mọi thứ của người chơi còn nguyên', () => {
  const store = disk(), a = played();
  assert.equal(new SaveSlot(store).write(a), null);
  const { data } = new SaveSlot(store), b = makeGame(data);
  restore(b, data);
  const other = disk();
  new SaveSlot(other).write(b);
  assert.equal([...other.m.values()][0], [...store.m.values()][0]);
  assert.equal(b.player.xpNext, Infinity, 'cấp tối đa không thành null');
  assert.equal(b.player.hp, b.player.maxHp);
  assert.ok(!shrineReady(b, b.zones.records.wild, 1), 'bàn thờ đã dùng không dùng lại được');
  const hunt = b.quests.active.find((q) => q.kind === 'hunt');
  assert.ok(b.zones.records.wild.map.rooms.includes(hunt.camp), 'bãi săn là object thật của bản đồ');
  assert.ok(Object.values(b.quests.board).flat().concat(b.quests.active).every((q) => q.id < b.quests.nextId));
});

test('bãi săn không còn trên bản đồ thì chỉ mất việc đó', () => {
  const store = disk(), a = played();
  new SaveSlot(store).write(a);
  const { data } = new SaveSlot(store), b = makeGame(data), n = data.quests.active.length;
  data.quests.active.find((q) => q.kind === 'hunt').camp.name = 'Bãi Đã Bỏ';
  restore(b, data);
  assert.equal(b.quests.active.length, n - 1);
});

test('bản lưu hỏng hoặc khác phiên bản: cất riêng, không mất, vẫn lưu tiếp được', () => {
  for (const raw of ['{hỏng', 'null', '{"v":999}']) {
    const store = disk();
    store.setItem('ham-mo-malgrath', raw);
    const slot = new SaveSlot(store);
    assert.equal(slot.data, null);
    assert.ok(slot.broken);
    assert.equal(store.getItem('ham-mo-malgrath-hong'), raw);
    assert.equal(slot.write(makeGame()), null);
  }
});

test('hai thẻ cùng mở: thẻ cũ ngừng lưu, báo một lần, không đè tiến trình mới', () => {
  const store = disk(), g = makeGame(), old = new SaveSlot(store);
  old.write(g);
  const fresh = new SaveSlot(store);
  g.player.gold = 50;
  fresh.write(g);
  g.player.gold = 1;
  assert.match(old.write(g), /thẻ khác/);
  assert.equal(old.write(g), null);
  assert.equal(new SaveSlot(store).data.player.gold, 50);
});

test('không có chỗ lưu hoặc hết chỗ: game vẫn chạy, có báo', () => {
  assert.equal(new SaveSlot(null).write(makeGame()), null);
  const full = { ...disk(), setItem() { throw new Error('quota'); } };
  assert.match(new SaveSlot(full).write(makeGame()), /không cho lưu/);
});

test('xóa để chơi mới: lần lưu lúc rời trang không ghi lại bản cũ', () => {
  const store = disk(), slot = new SaveSlot(store);
  slot.write(makeGame());
  slot.clear();
  slot.write(makeGame());
  assert.equal(new SaveSlot(store).data, null);
});

test('bản lưu thiếu ô đồ, nguyên liệu, ô túi, ô chiêu thì phần thiếu giữ giá trị của ván mới', () => {
  const store = disk(), old = played();
  new SaveSlot(store).write(old);
  const data = new SaveSlot(store).data, { player: p, tree } = data;
  delete p.equipment.ring;
  delete p.mats.bone;
  p.bag.length = 20;
  tree.slots.length = 3;
  const g = makeGame(data), full = g.player.inventory.bag.length;
  g.player.mats.bone = 7;
  restore(g, data);
  assert.equal(g.player.inventory.equipment.ring, null);
  assert.equal(g.player.mats.bone, 7);
  assert.equal(g.player.inventory.bag.length, full);
  assert.equal(g.player.tree.slots.length, 6);
});

test('mở lại thì vẫn theo dõi đúng việc cũ; bản lưu cũ không có thì về mặc định', () => {
  const store = disk(), a = played();
  a.guide = { id: 'latehome' };
  new SaveSlot(store).write(a);
  const { data } = new SaveSlot(store), b = makeGame(data);
  b.guide = { id: 'story' };
  restore(b, data);
  assert.equal(b.guide.id, 'latehome');
  delete data.track;
  restore(b, data);
  assert.equal(b.guide.id, null);
});
