import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/core/rng.js';
import { Inventory } from '../src/loot/items.js';
import { computeStats } from '../src/combat/stats.js';
import { MAX_LEVEL, baseAt, gainXp, xpNeed } from '../src/rpg/level.js';
import { noMaterials, rollMaterials } from '../src/rpg/materials.js';
import { RECIPES, SETS, craft, setCounts } from '../src/rpg/sets.js';
import { FOLK, TURNS, thanksOf } from '../src/rpg/errands.js';
import { Quests } from '../src/rpg/quests.js';

const CAMPS = Array.from({ length: 9 }, (_, i) => ({ name: `Bãi ${i}`, cx: i * 5, cz: 10, kind: 'normal' }));
const hero = () => ({ gold: 5000, level: 1, xp: 0, xpNext: xpNeed(1), mats: Object.fromEntries(Object.keys(noMaterials()).map((k) => [k, 99])), inventory: new Inventory() });
const NPCS = ['smith', 'merchant', 'seer'];
const accept = (q, kind) => {
  for (let i = 0; i < 400; i++) {
    for (const npc of NPCS) {
      const at = q.offers(npc).findIndex((o) => o.kind === kind);
      if (at >= 0) { const { quest } = q.accept(npc, at); delete quest.turn; return quest; } // khúc ngoặt có test riêng
    }
    q.restock(1 + (i % 3));
  }
  throw new Error(`không có việc loại ${kind}`);
};
const beat = (quest, extra) => ({ type: quest.type ?? 'ghoul', quest: null, ...extra });

test('cấp: dư kinh nghiệm chuyển sang cấp sau, dừng ở cấp tối đa', () => {
  const p = hero();
  assert.equal(gainXp(p, xpNeed(1) + xpNeed(2) + 7), 2);
  assert.deepEqual([p.level, p.xp, p.xpNext], [3, 7, xpNeed(3)]);
  gainXp(p, 1e9);
  assert.deepEqual([p.level, p.xp], [MAX_LEVEL, 0]);
  assert.equal(gainXp(p, 100), 0);
  assert.ok(baseAt({ damage: 22, maxHp: 240 }, 11).damage > 22 * 1.39);
});

test('chế đồ: trừ đúng nguyên liệu và vàng, thất bại không đổi gì', () => {
  const p = hero(), r = RECIPES[0], made = craft(makeRng(1), p, r.id, 1);
  assert.ok(made.ok && made.item.set === r.set && made.item.slot === r.slot && p.inventory.bag.includes(made.item));
  for (const k in r.mats) assert.equal(p.mats[k], 99 - r.mats[k]);
  assert.equal(p.gold, 5000 - r.gold);
  for (const spoil of [(q) => { q.gold = r.gold - 1; }, (q) => { q.mats.soul = 0; }, (q) => { q.inventory.bag.fill({}); }]) {
    const q = hero();
    spoil(q);
    const before = JSON.stringify([q.gold, q.mats, q.inventory.bag]);
    assert.equal(craft(makeRng(1), q, r.id, 1).ok, false);
    assert.equal(JSON.stringify([q.gold, q.mats, q.inventory.bag]), before);
  }
});

test('bộ: đủ 2 món mới cộng chỉ số', () => {
  const item = (slot) => ({ slot, set: 'grave', stats: {} }), base = { damage: 1, armor: 0, crit: 0, critDamage: 1, maxHp: 100 };
  assert.equal(computeStats(base, { weapon: item('weapon') }).maxHp, 100);
  assert.equal(computeStats(base, { weapon: item('weapon'), ring: item('ring') }).maxHp, 100 + SETS.grave.stats.maxHp);
  assert.deepEqual(setCounts({ weapon: item('weapon'), ring: null }), { grave: 1 });
});

test('nguyên liệu: tinh anh luôn rơi', () => {
  const rng = makeRng(3);
  for (let i = 0; i < 50; i++) assert.ok(rollMaterials(rng, { type: 'knight', elite: true }).steel >= 2);
});

test('nhiệm vụ: mỗi NPC luôn có 2 việc khác loại, nhận tối đa 3', () => {
  const q = new Quests(makeRng(5), CAMPS);
  for (const npc of NPCS) {
    assert.equal(q.offers(npc).length, 2);
    assert.notEqual(q.offers(npc)[0].kind, q.offers(npc)[1].kind);
    assert.equal(q.state(npc), 'offer');
  }
  for (let i = 0; i < 3; i++) assert.ok(q.accept('smith', 0).ok);
  assert.equal(q.offers('smith').length, 2);
  assert.equal(q.accept('smith', 0).ok, false);
  assert.equal(q.active.length, 3);
  assert.equal(q.state('seer'), null);
});

test('nhiệm vụ diệt: chỉ đếm đúng loại, đếm tới đích thì dừng', () => {
  const q = new Quests(makeRng(6), CAMPS), quest = accept(q, 'kill');
  if (quest.type) q.kill({ type: quest.type === 'ghoul' ? 'cultist' : 'ghoul' });
  assert.equal(quest.have, 0);
  for (let i = 0; i < quest.goal + 5; i++) q.kill(beat(quest));
  assert.equal(quest.have, quest.goal);
  assert.ok(quest.done);
  assert.equal(q.state(quest.npc), 'ready');
});

test('việc thu thập không bao giờ trùng tên, kể cả khi đang giữ việc và đổi bảng', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const q = new Quests(makeRng(seed), CAMPS);
    for (let step = 0; step < 12; step++) {
      const titles = [...q.active, ...Object.values(q.board).flat()].filter((o) => o.kind === 'collect').map((o) => o.title);
      assert.equal(new Set(titles).size, titles.length, `seed ${seed}: ${titles}`);
      for (const npc in q.board) assert.equal(q.board[npc].length, 2);
      if (step % 4 === 3) q.restock(step);
      else if (!q.accept(['smith', 'merchant', 'seer'][(seed + step) % 3], step % 2).ok) q.abandon(q.active[0].id);
    }
  }
});

test('nhiệm vụ săn: chỉ con mang mã của việc này mới tính, hai việc săn không trùng bãi', () => {
  const q = new Quests(makeRng(7), CAMPS), a = accept(q, 'hunt'), b = accept(q, 'hunt');
  assert.notEqual(a.camp, b.camp);
  q.kill({ type: 'knight', elite: true });
  assert.equal(a.have, 0);
  q.kill({ type: 'knight', elite: true, quest: a.id });
  assert.ok(a.done && !b.done);
});

test('trả việc: chưa xong thì không được, xong nhận đủ thưởng một lần, túi đầy không mất việc', () => {
  const q = new Quests(makeRng(8), CAMPS), quest = accept(q, 'hunt'), p = hero();
  assert.equal(q.claim(p, quest.id).ok, false);
  q.kill({ type: 'knight', quest: quest.id });
  p.inventory.bag.fill({});
  assert.equal(q.claim(p, quest.id).ok, false);
  assert.equal(p.gold, 5000);
  p.inventory.bag[3] = null;
  const r = q.claim(p, quest.id);
  assert.ok(r.ok && r.item.rarity >= 2 && p.inventory.bag[3] === r.item);
  assert.equal(p.gold, 5000 + quest.reward.gold);
  assert.equal(p.mats.soul, 99 + quest.reward.mats.soul);
  assert.equal(r.xp, quest.reward.xp);
  assert.equal(q.claim(p, quest.id).ok, false);
  assert.equal(q.active.length, 0);
});

test('bỏ việc thì trống chỗ; thu thập cần nhiều quái hơn số món', () => {
  const q = new Quests(makeRng(9), CAMPS), quest = accept(q, 'collect');
  let kills = 0;
  while (!quest.done && kills < 500) {
    assert.deepEqual(q.kill(beat(quest)), [], 'giết không tự tính, phải nhặt');
    for (const r of q.relics(beat(quest))) q.collect(r.quest);
    kills++;
  }
  assert.ok(quest.done && kills > quest.goal);
  assert.ok(q.abandon(quest.id).ok);
  assert.equal(q.active.length, 0);
});

test('chế đồ: bán lại luôn lỗ vàng ở mọi tầng', () => {
  for (const power of [1.5, 5, 12, 40]) for (const r of RECIPES) {
    const p = hero();
    assert.ok(craft(makeRng(2), p, r.id, power).item.value < r.gold, `${r.id} ở ${power}`);
  }
});

test('việc trên bảng có người nhờ, có bãi; khúc ngoặt: diệt và săn thì thêm một con phải săn, thu thì đem cho người khác', () => {
  for (const kind of ['kill', 'hunt', 'collect']) TURNS[kind].forEach((t, i) => {
    const q = new Quests(makeRng(11 + i), CAMPS), quest = accept(q, kind), { gold } = quest.reward, first = quest.camp;
    assert.equal(FOLK[quest.by].npc, quest.npc);
    if (kind !== 'collect') assert.ok(quest.desc.includes(quest.camp.name));
    if (t.npc) quest.npc = NPCS.find((n) => n !== t.npc);
    quest.turn = i;
    if (kind === 'collect') for (let n = 0; n < quest.goal; n++) q.collect(quest.id);
    else for (let n = quest.goal; n > 0; n--) q.kill(beat(quest, { quest: quest.id }));
    assert.ok(quest.news && quest.desc === quest.news);
    if (kind === 'collect') assert.deepEqual([quest.done, quest.npc], [true, t.npc]);
    else {
      assert.deepEqual([quest.done, quest.kind, quest.have], [false, 'hunt', 0]);
      assert.ok(quest.camp !== first && quest.reward.gold > gold && quest.news.includes(quest.name));
      q.kill({ type: 'knight', quest: quest.id });
      assert.ok(quest.done, 'chỉ ngoặt một lần');
    }
    assert.equal(thanksOf(quest).text, t.thanks);
    assert.ok(q.claim(hero(), quest.id).ok);
  });
});

test('việc nhận từ bản cũ, không có người nhờ và bãi, vẫn làm và trả được', () => {
  const q = new Quests(makeRng(3), CAMPS), old = { id: 77, npc: 'smith', kind: 'kill', have: 4, done: false, type: 'ghoul', goal: 5, title: 'Diệt Xác Sống', desc: '...', reward: { gold: 100, xp: 10, mats: {}, item: false } };
  q.active = [old];
  q.kill({ type: 'ghoul' });
  assert.ok(old.done);
  assert.equal(thanksOf(old), null);
  assert.ok(q.claim(hero(), 77).ok);
});
