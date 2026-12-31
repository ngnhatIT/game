import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/core/rng.js';
import { OUTFITS } from '../src/loot/outfits.js';
import { Inventory } from '../src/loot/items.js';
import { noMaterials } from '../src/rpg/materials.js';
import { CHAPTERS, FOLK, INTRO, nameOf, ROMAN, RUN, Story } from '../src/rpg/story.js';
import { SETTLERS } from '../src/town/settlers.js';
import { Wardrobe } from '../src/rpg/wardrobe.js';
import { Feats } from '../src/rpg/feats.js';
import { nextRegion, REGIONS } from '../src/world/regions.js';
import { goalsOf } from '../src/ui/minimap.js';

function makeGame({ level = 1 } = {}) {
  const g = {
    rng: makeRng(3), feats: { n: {} }, den: { rewarded: false }, quests: { camps: [{ region: 'wild' }], active: [] }, zones: { id: 'town', inTown: true, depth: 1 }, boss: { alive: true }, rift: { best: 0, trail: () => null }, told: [],
    town: { npcs: Object.keys(FOLK).map((id, i) => ({ id, x: i, z: 0 })), tear: { x: 9, z: 9 } },
    ui: { feat: (cls, title, sub) => g.told.push(sub) }, audio: { play() {} },
    player: { level, gold: 0, xp: 0, mats: noMaterials(), inventory: new Inventory(), wardrobe: new Wardrobe(), earn(n) { this.xp += n; } },
  };
  g.story = new Story(g);
  return g;
}
// Làm xong việc của từng chương, đúng như trạng thái mà game thật để lại.
const DEEDS = {
  knock: (g) => { g.story.guarded = true; }, gate: (g) => { g.den.rewarded = true; }, mire: (g) => { g.feats.n['boss:matron'] = 1; }, kiln: (g) => { g.feats.n['boss:colossus'] = 1; },
  bells: (g) => { g.feats.n['boss:abbess'] = 1; g.quests.camps.push({ region: 'abbey' }); }, malgrath: (g) => { g.boss.alive = false; }, debt: (g) => { g.rift.best = 1; },
  winter: (g) => { g.boss.alive = false; }, sleep: (g) => { g.story.buried = true; },
};
const act = (g, id) => { DEEDS[id](g); g.story.update(1); };

test('đi trọn cốt truyện: gặp, làm, về kể; mỗi chương thưởng đúng một lần', () => {
  const g = makeGame(), { story } = g;
  for (const [i, c] of CHAPTERS.slice(0, 9).entries()) { // hồi hai đi bằng bước, xem deeds.test.js
    assert.equal(story.chapter, c);
    assert.equal(story.phase, 'open');
    assert.ok(story.waits(c.giver) && Object.keys(FOLK).filter((id) => story.waits(id)).length === 1);
    assert.deepEqual(story.scene(), c.open);
    assert.equal(story.hear(), null);
    story.update(1);
    assert.equal(story.phase, 'quest', c.id);
    act(g, c.id);
    assert.equal(story.phase, 'close', c.id);
    assert.deepEqual(story.scene(), [...(c.memory.length + c.close.length > RUN ? [] : c.memory), ...c.close]); // ký ức dài thì đợi ngoài bãi
    const gold = g.player.gold, over = story.hear();
    assert.equal(over.chapter, c);
    assert.equal(g.player.gold, gold + c.reward.gold);
    assert.equal(story.at, i + 1);
    if (c.id === 'malgrath') { g.zones.depth = 2; g.boss.alive = true; }
  }
  assert.equal(story.chapter.id, 'coins');
  assert.ok(g.player.wardrobe.owned.has('king'));
  assert.equal(g.told.length, 9);
  story.at = CHAPTERS.length;
  assert.equal(story.phase, 'end');
  assert.equal(story.line, '');
  story.update(1);
});

test('làm trước khi nghe: vẫn tính, và nghe cả đầu lẫn cuối', () => {
  const g = makeGame();
  act(g, 'knock');
  assert.equal(g.story.phase, 'close');
  assert.equal(g.story.scene().length, CHAPTERS[0].open.length + CHAPTERS[0].memory.length + CHAPTERS[0].close.length);
});

test('Malgrath phải ngã sau khi chương của hắn bắt đầu', () => {
  const g = makeGame();
  g.zones.depth = 4;
  g.story.begin(CHAPTERS.findIndex((c) => c.id === 'malgrath'));
  g.story.update(1);
  assert.ok(!g.story.done);
  g.boss.alive = false;
  g.story.update(1);
  assert.ok(g.story.done);
  Object.assign(g.zones, { depth: 5 });
  g.boss.alive = true;
  assert.equal(g.story.have, 1, 'sang vòng mới rồi vẫn tính');
});

test('túi đầy vẫn khép được chương, món thưởng chờ sẵn', () => {
  const g = makeGame();
  act(g, 'knock');
  const { reward } = CHAPTERS[g.story.at];
  g.player.inventory.bag.fill({ rarity: 0 });
  g.story.hear();
  assert.deepEqual([g.story.at, g.player.owed?.length ?? 0], [1, Number(Boolean(reward.item))]);
});

test('bản lưu cũ: vào chương đầu tiên chưa làm; việc đã làm từ trước chỉ kể, không thưởng', () => {
  const fresh = makeGame();
  fresh.story.load(undefined);
  assert.equal(fresh.story.at, 0);
  const mid = makeGame({ level: 10 }); // như bản lưu thật của ngày 26/12: cấp 10, chưa hạ ai
  mid.story.load(undefined);
  assert.deepEqual([mid.story.at, mid.story.phase, mid.player.gold], [1, 'open', 0]);
  const old = makeGame({ level: 25 });
  old.zones.depth = 6;
  DEEDS.mire(old);
  DEEDS.debt(old);
  old.story.load(undefined);
  assert.equal(old.story.chapter.id, 'gate');
  act(old, 'gate');
  assert.ok(old.story.hear().reward);
  const { gold } = old.player;
  old.story.update(1);
  assert.equal(old.story.phase, 'close');
  assert.equal(old.story.hear().reward, null);
  assert.equal(old.player.gold, gold);
  assert.equal(old.story.chapter.id, 'kiln');
});

test('bản lưu cũ có Malgrath vừa ngã: sang vòng xong vẫn phải hạ hắn lần nữa', () => {
  const g = makeGame({ level: 25 });
  for (const id of ['gate', 'mire', 'kiln', 'bells']) DEEDS[id](g);
  g.zones.depth = 3;
  g.story.load(undefined, true);
  g.zones.depth = 4; // main.js gọi newDungeon ngay sau khi nạp
  assert.equal(g.story.chapter.id, 'malgrath');
  assert.equal(g.story.have, 0);
  g.boss.alive = false;
  assert.equal(g.story.have, 1);
});

test('lưu rồi mở lại còn nguyên; số liệu hỏng không làm kẹt', () => {
  const a = makeGame(), b = makeGame();
  act(a, 'knock');
  b.story.load(JSON.parse(JSON.stringify(a.story.save())));
  assert.deepEqual(b.story.save(), a.story.save());
  for (const s of [{ at: 99 }, { at: -3 }, { at: 'x', known: 5 }]) { b.story.load(s); assert.doesNotThrow(() => { b.story.update(1); b.story.line; }); }
});

test('mốc bản đồ: người kể khi cần gặp, cổng đúng hướng khi cần đi, vết nứt ở vĩ thanh', () => {
  const g = makeGame(), { story } = g, ways = [{ to: 'crypt1' }, { to: 'wild' }];
  const at = () => goalsOf({ quests: { active: [] }, zones: g.zones, story }, ways)[0]?.at;
  assert.equal(at().id, 'smith');
  story.met = true;
  assert.equal(at().to, 'wild');
  g.zones = { id: 'wild', inTown: false, depth: 1 };
  assert.equal(at(), undefined, 'đã tới nơi');
  story.at = 3;
  ways.push({ to: 'swamp' });
  assert.equal(at().to, 'swamp');
  g.zones = { id: 'town', inTown: true, depth: 1 };
  story.at = 5;
  assert.equal(at().to, 'crypt1');
  story.at = 6;
  assert.equal(at(), g.town.tear);
});

test('đứng ở vùng nào, chương nào cũng không lỗi và luôn có đường tới chỗ cần tới', () => {
  const g = makeGame(), { frost } = REGIONS;
  const sweep = () => {
    for (const id of Object.keys(REGIONS)) for (let at = 0; at < CHAPTERS.length; at++) for (const met of [false, true]) {
      g.zones = { id, inTown: id === 'town', depth: 1 };
      Object.assign(g.story, { at, met, done: false });
      const to = met ? CHAPTERS[at].aim.region : 'town', way = nextRegion(id, to);
      if (id !== to && id !== 'rift' && to !== 'rift') assert.ok(way, `${id} tới ${to}`);
      assert.doesNotThrow(() => g.story.mark([{ to: way }]));
    }
  };
  sweep();
  try {
    if (!frost) { REGIONS.frost = { ...REGIONS.abbey, links: ['abbey'] }; REGIONS.abbey.links.push('frost'); }
    sweep();
  } finally {
    if (!frost) { delete REGIONS.frost; REGIONS.abbey.links.pop(); }
  }
});

test('sổ đếm thật ghi đúng thứ cốt truyện đọc; bản lưu cũ hơn sổ đếm dựa vào dấu của vùng', () => {
  const g = makeGame(), feats = (g.feats = new Feats(g));
  Object.assign(g.player, { hp: 1, maxHp: 1 });
  g.time = 0;
  for (let i = 0; i < 20; i++) feats.kill({ type: 'skeleton' });
  feats.kill({ boss: true, type: 'matron' });
  const done = (id) => CHAPTERS.find((c) => c.id === id).aim.have(g, g.story);
  assert.deepEqual([feats.n.kills >= 20, done('knock'), done('mire'), done('kiln')], [true, 0, 1, 0]);
  g.zones.records = { ash: { memo: { boss: true } } };
  assert.equal(done('kiln'), 1);
});

test('Tu Viện: có Đèo Băng Khóc thì tìm Isolde, chưa có thì tới Tu Viện là đủ', () => {
  const bells = CHAPTERS.find((c) => c.id === 'bells'), { frost } = REGIONS;
  try {
    delete REGIONS.frost;
    assert.equal(bells.aim.region, 'abbey');
    REGIONS.frost = { ...REGIONS.abbey, links: ['abbey'] };
    assert.equal(bells.aim.region, 'frost');
  } finally {
    if (frost) REGIONS.frost = frost; else delete REGIONS.frost;
  }
});

test('chữ và thưởng: đủ người nói, đủ câu bâng quơ, vùng và trang phục có thật', () => {
  assert.equal(ROMAN.length, CHAPTERS.length);
  assert.ok(INTRO.length >= 4);
  for (const c of CHAPTERS) {
    assert.ok((FOLK[c.giver] || SETTLERS[c.giver]) && REGIONS[c.aim.region], c.id);
    for (const [who, text] of [...c.open, ...c.close]) assert.ok(nameOf(who) !== who && text.length < 170, text);
    for (const text of c.memory) assert.ok(typeof text === 'string' && text.length < 190, text);
    for (const id in FOLK) assert.ok(c.hush[id], `${c.id}: ${id}`);
    for (const id in c.reward.mats) assert.ok(id in noMaterials(), id);
    if (c.reward.outfit) assert.ok(OUTFITS[c.reward.outfit]);
  }
});
