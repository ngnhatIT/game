import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASSES, hero } from '../src/classes/index.js';
import { noMaterials } from '../src/rpg/materials.js';
import { ORIGINS } from '../src/rpg/origins.js';
import { PAGES, pagesOf, SETS_OF_PAGES, spotsOf } from '../src/rpg/pages.js';
import { artOf, CHAPTERS, intro, nameOf, Story, VERDICTS } from '../src/rpg/story.js';
import { linesFor, Voice, VOICES } from '../src/rpg/voices.js';
import { plate, PLATE_IDS } from '../src/ui/plates.js';
import { findPath } from '../src/world/pathfinding.js';
import { generateDungeon, toWorld } from '../src/world/dungeon.js';
import { generateWild } from '../src/world/wild.js';
import { REGIONS } from '../src/world/regions.js';

const each = (run) => { try { for (const id in CLASSES) { hero.id = id; run(id); } } finally { hero.id = 'necromancer'; } };
const chapter = (id) => CHAPTERS.find((c) => c.id === id), at = (id) => CHAPTERS.indexOf(chapter(id));
function makeGame() {
  const g = { time: 0, feats: { n: {}, title: '' }, zones: { id: 'crypt3', depth: 1 }, boss: { alive: true }, rift: { best: 1 }, said: [], player: { alive: true, gold: 0, mats: noMaterials(), inventory: { bag: [null] } } };
  g.ui = { feat() {}, tale: { say: (name, text) => text && g.said.push(text) } };
  g.audio = { play() {} };
  g.story = new Story(g);
  return g;
}

test('lớp nào cũng có gốc gác riêng, chữ vừa khung, không lời nào lẫn nghề của lớp khác', () => {
  const seen = new Set();
  each((id) => {
    const o = ORIGINS[id], story = new Story(makeGame());
    assert.ok(intro().length >= 4 && o.own.length === 3 && o.from, id);
    for (const text of [intro().at(-1), o.own[0], linesFor('boss', 'engage', { at: 5, met: true })[1]]) { assert.ok(!seen.has(text), text); seen.add(text); }
    for (const c of ['gate', 'mire', 'kiln', 'bells', 'malgrath', 'sleep']) assert.ok(o.weave[c], `${id}: ${c}`);
    if (id !== 'necromancer') assert.ok(o.weave.knock.greet, id);
    const all = [...intro()];
    for (const choice of [null, ...Object.keys(VERDICTS)]) {
      story.choice = choice;
      for (const c of CHAPTERS) {
        const { open, memory, close } = story.telling(c);
        for (const [who, text] of [...open, ...close]) { assert.ok(nameOf(who) !== who && text.length < 170, text); all.push(text); }
        for (const text of [...memory, ...(c.coda ?? [])]) { assert.ok(typeof text === 'string' && text.length < 190, text); assert.ok(artOf(text) && (c.act === 2 || PLATE_IDS.includes(artOf(text).id)), `thiếu tranh: ${text}`); all.push(text); }
      }
    }
    for (const text of intro()) assert.equal(artOf(text).id, 'intro');
    if (id !== 'necromancer') for (const text of all) assert.doesNotMatch(text, /tử linh sư|nói chuyện với xác/i, `${id}: ${text}`);
  });
});

test('lựa chọn: hỏi đúng lúc, chỉ một lần, đổi lời và danh hiệu, lưu lại được', () => {
  for (const id in VERDICTS) {
    const g = makeGame(), { story } = g;
    Object.assign(story, { at: at('debt'), met: true, done: true });
    assert.ok(story.asks);
    assert.equal(story.before().length, chapter('debt').memory.length + 2);
    assert.equal(story.choose('khac'), null);
    assert.equal(story.choose(id), VERDICTS[id]);
    assert.equal(story.choose('bell'), null, 'không chọn lại');
    assert.equal(g.feats.title, VERDICTS[id].title);
    assert.ok(!story.asks);
    assert.deepEqual(story.scene(), story.telling().close, 'ký ức vừa nghe thì không kể lại');
    const b = makeGame().story;
    b.load(JSON.parse(JSON.stringify(story.save())));
    assert.equal(b.choice, id);
    story.at = CHAPTERS.length;
    assert.equal(story.hush('smith'), VERDICTS[id].after.smith);
  }
  assert.notDeepEqual(VERDICTS.keeper.after, VERDICTS.bell.after);
});

test('bản lưu đã xong truyện trước khi có chương mới: vào tiếp Chương VIII và được hỏi bù', () => {
  const g = makeGame(), { story } = g;
  g.zones.depth = 6;
  story.load({ at: 7, met: false, done: false, from: 2, known: ['gate'] });
  assert.equal(story.chapter.id, 'winter');
  assert.ok(story.waits('smith') && story.asks);
  assert.equal(story.before()[0][0], 'smith');
  story.choose('bell');
  assert.deepEqual(story.scene(), story.telling().open);
});

test('mảnh thư: đủ bộ mới có thưởng, nhặt một lần', () => {
  const g = makeGame(), { story } = g;
  assert.ok(PAGES.length >= 12 && PAGES.length <= 27);
  for (const set in SETS_OF_PAGES) {
    const list = pagesOf(set);
    assert.ok(list.length >= 3, set);
    for (const id in SETS_OF_PAGES[set].reward.mats) assert.ok(id in noMaterials(), id);
    list.forEach((p, i) => assert.equal(Boolean(story.take(p.id).reward), i === list.length - 1, p.id));
    assert.equal(story.take(list[0].id), null);
  }
  assert.equal(g.player.gold, Object.values(SETS_OF_PAGES).reduce((sum, s) => sum + s.reward.gold, 0));
  story.load({ at: 0, pages: ['diary1', 'la'] });
  assert.deepEqual(story.pages, ['diary1']);
});

test('chỗ đặt mảnh thư và huyệt: đứng tới được, cách xa mọi thứ bấm F khác', () => {
  for (const id of new Set(PAGES.map((p) => p.region))) for (const seed of [7, 88, 1234, 90210]) {
    const def = REGIONS[id], opts = { ...def, region: id }, map = def.gen === 'wild' ? generateWild(seed, opts) : generateDungeon(seed, opts);
    const { pages, grave } = spotsOf(map), spots = [...pages, ...(grave ? [grave] : [])];
    assert.equal(pages.length, PAGES.filter((p) => p.region === id).length);
    assert.equal(Boolean(grave), id === 'wild');
    const others = [...map.exits, map.waypoint, map.chest, ...map.shrines].filter(Boolean).map((o) => ({ x: toWorld(o.x), z: toWorld(o.z) }));
    for (const s of spots) {
      for (const o of [...others, ...spots]) if (o !== s) assert.ok(Math.hypot(o.x - s.x, o.z - s.z) >= 6, `${id} ${seed}`);
      const path = findPath(map, toWorld(map.start.cx), toWorld(map.start.cz), s.x, s.z, 0.5), end = path.at(-1);
      assert.ok(end && Math.hypot(end.x - s.x, end.z - s.z) < 2, `${id} ${seed}: không tới được`);
    }
  }
});

test('boss nói khi vào trận, đổi pha, gục và khi giết người chơi; đổi vùng giữa chừng thì im', () => {
  const g = makeGame(), voice = new Voice(g), foe = { type: 'boss', alive: true, hp: 9, phase: 1 };
  const step = (s = 60) => { for (let i = 0; i < s; i++) { g.time += 0.5; voice.update(); } const { said } = g; g.said = []; return said; };
  const { before } = VOICES.boss;
  assert.deepEqual(step(), []);
  g.activeBoss = foe;
  assert.deepEqual(step(), before.engage);
  foe.phase = 2;
  assert.deepEqual(step(), before.phase2);
  g.player.alive = false;
  g.activeBoss = null; // boss bỏ trận ngay khung người chơi gục
  assert.deepEqual(step(), before.slay);
  Object.assign(g.player, { alive: true });
  g.activeBoss = foe;
  step();
  g.activeBoss = null;
  foe.alive = false; // bị cất lúc đổi vùng, máu còn nguyên
  assert.deepEqual(step(), []);
  Object.assign(foe, { alive: true, phase: 1 });
  g.activeBoss = foe;
  Object.assign(g.story, { at: 5, met: true });
  assert.notDeepEqual(step(), before.engage);
  Object.assign(foe, { alive: false, hp: 0 });
  g.activeBoss = null;
  assert.deepEqual(step(), ['Con có lạnh không?']);
  g.zones.id = 'rift';
  Object.assign(foe, { alive: true, hp: 9 });
  g.activeBoss = foe;
  assert.deepEqual(step(), []);
  for (const type in VOICES) for (const cue of ['engage', 'phase2', 'fall', 'slay']) for (const story of [{ at: 0 }, { at: 6 }, { at: 7, met: true, choice: 'bell' }, { at: 9 }]) assert.ok(linesFor(type, cue, story).length, `${type} ${cue}`);
});

test('tranh nào cũng dựng được và không lọt số hỏng vào nét vẽ', () => {
  for (const id of PLATE_IDS) assert.doesNotMatch(plate(id), /NaN|undefined|\[object/, id);
});
