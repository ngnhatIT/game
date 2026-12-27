import test from 'node:test';
import assert from 'node:assert/strict';
import { GEMS } from '../src/loot/gems.js';
import { FEATS, Feats, SPANS } from '../src/rpg/feats.js';
import { MATERIALS } from '../src/rpg/materials.js';

// Cố ý không có `streak`, `rift`, `paragon`: thiếu hệ thống khác vẫn phải chạy.
function makeGame() {
  const g = { time: 0, said: [], zones: { depth: 1 }, boss: { alive: true }, audio: { play() {} }, ui: { feat: (_, t) => g.said.push(t) } };
  g.player = { level: 1, hp: 100, maxHp: 100, gold: 0, mats: { bone: 0 }, aspects: [], sets: {}, tree: { ranks: {} }, inventory: { equipment: {} } };
  g.feats = new Feats(g);
  return g;
}
const kill = (g, m = {}, n = 1) => { for (let i = 0; i < n; i++) g.feats.kill(m); };
const feat = (id) => FEATS.find((f) => f.id === id);

test('27 thử thách chia ba độ dài, thưởng toàn thứ có thật', () => {
  assert.equal(new Set(FEATS.map((f) => f.id)).size, 27);
  assert.deepEqual(Object.keys(SPANS).map((span) => FEATS.filter((f) => f.span === span).length), [8, 9, 10]);
  for (const { id, reward } of FEATS) {
    assert.ok(reward.gold || reward.mats, id);
    for (const m in reward.mats) assert.ok(MATERIALS[m] ?? GEMS[m], `${id}: ${m}`);
  }
});

test('thiếu hệ thống khác thì tiến độ là 0; đạt rồi thì tụt xuống cũng không mất', () => {
  const g = makeGame();
  for (const f of FEATS) assert.equal(g.feats.have(f), f.id === 'peak' ? 1 : 0, f.id);
  g.player.streak = { count: 50 };
  g.feats.update(2);
  g.player.streak.count = 0;
  assert.equal(g.feats.have(feat('streak')), 50);
});

test('đếm từ onKill: tinh anh, máu thấp, loạt nhanh, các loại boss khác nhau', () => {
  const g = makeGame(), { feats } = g;
  kill(g, {}, 11);
  g.time = 5;
  kill(g, {}, 11);
  assert.equal(feats.n.burst, 11, 'cách nhau hơn 4 giây không gộp');
  g.player.hp = 20;
  kill(g, { elite: true });
  assert.deepEqual([feats.n.kills, feats.n.elites, feats.n.grim, feats.n.burst], [23, 1, 1, 12]);
  for (const type of ['boss', 'matron', 'matron']) kill(g, { boss: true, type });
  feats.update(2);
  assert.ok(!feats.done.has('bosses'));
  kill(g, { boss: true, type: 'colossus' });
  feats.update(2);
  assert.ok(feats.done.has('bosses'));
});

test('báo một lần, gộp khi đạt nhiều; thưởng nhận đúng một lần; danh hiệu đeo gỡ được', () => {
  const g = makeGame(), { feats, player: p } = g;
  g.zones.depth = 2;
  feats.update(2);
  feats.update(2);
  assert.deepEqual(g.said, ['Hầm Mộ Đã Lặng']);
  assert.equal(feats.claim('blood').ok, false);
  assert.ok(feats.claim('malgrath').ok && !feats.claim('malgrath').ok);
  assert.deepEqual([p.mats.soul, feats.title, feats.ready], [2, 'Kẻ Hạ Malgrath', 0]);
  feats.wear('malgrath');
  feats.wear('reaper');
  assert.equal(feats.title, '', 'chưa nhận thì chưa đeo được');
  kill(g, { elite: true }, 100);
  feats.update(2);
  assert.match(g.said.at(-1), /^\d+ thử thách/);
});

test('sưu tầm trang phục: đếm số bộ đã mở trong tủ', () => {
  const g = makeGame();
  g.player.wardrobe = { owned: new Set(['tang', 'king', 'grave', 'myth']) };
  assert.deepEqual([g.feats.have(feat('looks4')), g.feats.have(feat('looksAll')), feat('looksAll').goal], [4, 4, 10]);
});

test('bản lưu đi về nguyên vẹn; bản cũ và mã lạ không làm hỏng', () => {
  const g = makeGame(), b = makeGame();
  g.zones.depth = 2;
  kill(g, {}, 5);
  g.feats.update(2);
  g.feats.claim('malgrath');
  b.feats.load(JSON.parse(JSON.stringify(g.feats.save())));
  assert.deepEqual(b.feats.save(), g.feats.save());
  b.feats.load({ done: ['đã bỏ'] });
  assert.equal(b.feats.ready, 0);
  b.feats.load(undefined);
  assert.deepEqual(b.feats.n, {});
});
