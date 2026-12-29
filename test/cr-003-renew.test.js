// CR-003: chương VI, VIII còn cần hạ Malgrath thì vẫn mở hầm mới. Vùng, boss, đồ rơi, Vết Nứt, truyện, trụ và bản lưu thật; hình, tiếng giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Object3D } from 'three';
import { makeGame as stage, wire } from './cr-001-world.js';
import { restore } from '../src/core/save.js';
import { Boss } from '../src/entities/boss.js';
import { Monsters } from '../src/entities/monsters.js';
import { TYPES } from '../src/entities/types.js';
import { generateItem } from '../src/loot/items.js';
import { Rift } from '../src/rpg/rift.js';
import { CHAPTERS } from '../src/rpg/story.js';
import { CRYPTS } from '../src/world/regions.js';
import { Zones } from '../src/world/zones.js';

const STAY = 'Còn đồ hiếm dưới đất. Nhặt hết thì lần sau mới mở hầm mới.';
const sentNote = (n) => `Gửi ${n} món hiếm còn dưới hầm ở Vết Nứt trong thành`;
const roundNote = (n) => `Vòng ${n}: mọi vùng khó thêm một bậc`;
const NEEDS = ['malgrath', 'winter']; // Chương VI và VIII
const END = CHAPTERS.length; // truyện đã khép
const at = (id) => CHAPTERS.findIndex((c) => c.id === id);
const label = (i) => CHAPTERS[i]?.id ?? 'hết truyện';
const noop = () => {};
const makeRig = () => ({ group: new Object3D(), height: 2, shell: true, setShell: noop, update: noop, flash: noop, setGlow: noop, setTint: noop, reset: noop, setOutfit: noop, weaponBase: new Object3D(), weaponTip: new Object3D() });

// Nạp trong thân test: chưa có module thì đỏ vì assert.
async function renewal() {
  const url = new URL('../src/rpg/renew.js', import.meta.url);
  assert.ok(existsSync(url), 'thiếu src/rpg/renew.js');
  const { renewDungeon } = await import(url.href);
  assert.equal(typeof renewDungeon, 'function', 'src/rpg/renew.js phải xuất renewDungeon(game, open)');
  return renewDungeon;
}

/** Ván của cr-001-world, thay vùng, boss và Vết Nứt bằng đồ thật. `g.opened`: trạng thái lúc hàm mở hầm mới được gọi. */
async function makeGame({ seed = 7, depth = 2 } = {}) {
  const renewDungeon = await renewal();
  const g = await stage({ need: false, soldiers: true }); // lính thật: Zones thật gọi hide, regroup
  g.zones = new Zones(g, seed, { depth });
  g.zones.arm({ dungeon: new Monsters(g, makeRig, { depth }), wild: new Monsters(g, makeRig, { map: g.zones.wild.map, depth, respawn: 15, apart: 26 }) });
  g.boss = new Boss(g, makeRig, g.zones.record('crypt3').map, depth);
  g.rift = new Rift(g);
  g.relics = [];
  g.onRelic = (id) => { g.relics.push(id); g.quests.collect(id); };
  g.opened = [];
  const open = () => {
    g.opened.push({ left: g.rift.left.length, gold: g.player.gold });
    g.zones.newDungeon();
  };
  g.actions.renew = () => renewDungeon(g, open);
  g.zones.enter('town');
  return g;
}

// Ba đường vào hầm, đúng như main.js và trụ gọi.
const PATHS = {
  'cổng Hầm Mộ': (g) => { g.zones.enter('town'); g.actions.renew(); g.actions.travel(g.zones.dungeon.id, 'back'); },
  'trụ tầng 2': (g) => { g.zones.enter('town'); g.waypoints.unlock('crypt2'); assert.deepEqual(g.waypoints.travel('crypt2'), { ok: true }); },
  'nút «Về thành Valdrak»': (g) => { g.zones.enter('town'); g.actions.renew(); },
};

/** Đang đọc chương `i`; `fallenBefore`: Malgrath của vòng này ngã trước khi chương bắt đầu nên còn thiếu lần hạ, ngược lại là đã đủ. */
function reading(g, i, { fallenBefore = true, met = true } = {}) {
  g.boss.alive = !fallenBefore;
  g.story.begin(i);
  g.boss.alive = false;
  g.story.met = met && i < END;
}

const item = (g, rarity, name) => Object.assign(generateItem(g.rng, 2, 0, { slot: 'weapon', rarity }), { name });
const drop = (g, floor, { gold = 0, it = null, mat = null }) => g.zones.record(floor).drops.spawn(0, 0, gold, it, mat);
const onFloor = (g) => CRYPTS.flatMap((id) => g.zones.records[id]?.drops.active ?? []);
const state = (g) => ({
  depth: g.zones.depth, bossAlive: g.boss.alive, gold: g.player.gold, mats: { ...g.player.mats }, left: g.rift.left.map((o) => o.name), bag: g.player.inventory.bag.map((o) => o?.name ?? null),
  floor: onFloor(g).map((d) => `${d.gold}/${d.item?.name ?? ''}/${d.mat?.id ?? ''}`), relics: g.relics.length,
});
/** Một việc thu thập đang nhận và vật của nó. */
function collecting(g) {
  const quest = { id: 991, npc: 'smith', kind: 'collect', type: 'ghoul', have: 0, goal: 6, done: false, title: 'Thu Răng', reward: { gold: 0, xp: 0, mats: {}, item: false } };
  g.quests.active.push(quest);
  return { quest, mat: { ...TYPES.ghoul.relic, n: 1, quest: quest.id } };
}
/** Sàn ba tầng có đủ: vàng, nguyên liệu, vật nhiệm vụ; `rare` thì thêm một món Hiếm. */
function litter(g, { rare = true } = {}) {
  const { quest, mat } = g.quests.active.length ? { quest: g.quests.active[0], mat: { ...TYPES.ghoul.relic, n: 1, quest: g.quests.active[0].id } } : collecting(g);
  drop(g, 'crypt1', { gold: 10 });
  drop(g, 'crypt1', { mat: { id: 'soul', name: 'Hồn Thạch', color: '#4dffc0', n: 2 } });
  drop(g, 'crypt2', { gold: 7 });
  drop(g, 'crypt2', { mat });
  drop(g, 'crypt3', { gold: 5 });
  drop(g, 'crypt3', { mat: { id: 'bone', name: 'Xương Vụn', color: '#e6d9b8', n: 3 } });
  drop(g, 'crypt3', { it: item(g, 1, 'Món Ma Thuật') });
  if (rare) drop(g, 'crypt1', { it: item(g, 2, 'Món Hiếm') });
  return quest;
}
/** Hạ Malgrath thật ở tầng cuối, đồ của hắn rơi xuống sàn. */
const kill = (g) => { g.zones.enter('crypt3'); g.boss.die(); };
function finishes(g, what) {
  kill(g);
  g.story.update(1);
  assert.deepEqual([g.story.done, g.story.phase], [true, 'close'], `${what}: hạ lại Malgrath thì chương phải xong`);
}

test('CR-003 AC-1: nhận Chương VIII khi Malgrath đã ngã và đồ của hắn còn trên sàn, vào cổng thì gặp lại hắn, hạ là xong chương', async () => {
  const g = await makeGame(), { story } = g;
  Object.assign(story, { at: at('debt'), met: true, done: true, choice: 'keeper' });
  kill(g);
  g.zones.enter('town');
  assert.equal(story.hear().chapter.id, 'debt');
  story.hear(); // nghe mở Chương VIII
  assert.deepEqual([story.chapter.id, story.phase, story.have, g.zones.treasureLeft], ['winter', 'quest', 0, true]);
  PATHS['cổng Hầm Mộ'](g);
  assert.deepEqual([g.zones.depth, g.boss.alive, g.zones.id], [3, true, 'crypt1']);
  assert.ok(g.rift.left.length >= 1, 'đồ của Malgrath phải được gửi ở Vết Nứt');
  finishes(g, 'Chương VIII');
});

test('CR-003 AC-1: Chương VI và VIII, đã hay chưa nghe mở chuyện, qua cổng, trụ tầng 2 hay nút «Về thành» đều mở hầm mới', async () => {
  const g = await makeGame(); // một ván đi qua hết các trường hợp, vòng cứ tăng dần
  for (const id of NEEDS) for (const met of [true, false]) for (const [path, go] of Object.entries(PATHS)) {
    const what = `${id}, ${met ? 'đã' : 'chưa'} nghe, ${path}`;
    g.zones.enter('town');
    reading(g, at(id), { met });
    drop(g, 'crypt3', { it: item(g, 2, 'Món Hiếm') });
    const { depth } = g.zones;
    g.opened.length = g.notes.length = 0;
    go(g);
    assert.deepEqual([g.opened.length, g.zones.depth, g.boss.alive], [1, depth + 1, true], what);
    assert.ok(g.notes.includes(roundNote(depth + 1)), `${what}: thiếu thông báo vòng mới`);
    assert.ok(!g.notes.includes(STAY), what);
    if (path === 'trụ tầng 2') assert.equal(g.zones.id, 'crypt2', what);
    finishes(g, what);
  }
});

test('CR-003 AC-1: main.js mở hầm mới bằng renewDungeon của src/rpg/renew.js', () => {
  // main.js không nạp được trong Node nên chỉ soi được dây nối.
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  // assert.ok chứ không assert.match: đỏ thì match in nguyên cả main.js.
  assert.ok(/import\s*\{\s*renewDungeon\s*\}\s*from\s*'\.\/rpg\/renew\.js'/.test(main), 'main.js chưa nạp renewDungeon từ ./rpg/renew.js');
  assert.ok(/renewDungeon\(\s*game\s*,\s*newDungeon\s*\)/.test(main), 'main.js chưa gọi renewDungeon(game, newDungeon)');
  // Luật chỉ nằm ở renew.js: sót chốt chặn cũ thì vẫn kẹt, sót thông báo cũ thì báo hai lần.
  assert.ok(!main.includes('Còn đồ hiếm dưới đất'), 'main.js còn chốt chặn cũ «Còn đồ hiếm dưới đất»');
  assert.ok(!main.includes('mọi vùng khó thêm một bậc'), 'main.js còn thông báo vòng mới cũ');
});

test('CR-003 AC-2: mọi món từ bậc Hiếm ở ba tầng nối sau đồ đã gửi, không vào túi, món thấp hơn mất, thông báo đúng số', async () => {
  for (const id of NEEDS) {
    const g = await makeGame(), old = item(g, 3, 'Gửi từ trước');
    reading(g, at(id));
    g.rift.left.push(old);
    const rare = [['crypt1', 2], ['crypt2', 3], ['crypt3', 4], ['crypt3', 2]].map(([floor, rarity], n) => {
      const it = item(g, rarity, `Món ${n}`);
      drop(g, floor, { it });
      return it;
    });
    drop(g, 'crypt1', { it: item(g, 0, 'Món Thường') });
    drop(g, 'crypt2', { it: item(g, 1, 'Món Ma Thuật') });
    const bag = [...g.player.inventory.bag];
    g.notes.length = 0;
    g.actions.renew();
    assert.ok(g.rift.left[0] === old, `${id}: đồ gửi cũ phải đứng đầu`);
    assert.deepEqual(g.rift.left.slice(1).map((o) => o.name).sort(), ['Món 0', 'Món 1', 'Món 2', 'Món 3'], id);
    assert.ok(rare.every((it) => g.rift.left.includes(it)), `${id}: phải gửi đúng món đã rơi`);
    assert.deepEqual(g.player.inventory.bag, bag, `${id}: không bỏ vào túi`);
    assert.deepEqual([onFloor(g).length, g.opened.length, g.opened[0].left], [0, 1, 5], `${id}: gửi xong rồi mới mở hầm mới`);
    const sent = g.notes.indexOf(sentNote(4)), round = g.notes.indexOf(roundNote(3));
    assert.ok(sent >= 0 && round > sent, `${id}: thông báo ${JSON.stringify(g.notes)}`);
  }
});

test('CR-003 AC-2: đồ gửi còn sau khi tải lại trang và «Nhận lại» lấy về đủ', async () => {
  const a = await makeGame();
  reading(a, at('winter'));
  a.rift.left.push(item(a, 3, 'Gửi từ trước'));
  drop(a, 'crypt1', { it: item(a, 2, 'Món A') });
  drop(a, 'crypt3', { it: item(a, 3, 'Món B') });
  a.actions.renew();
  const saved = wire(a), b = await makeGame({ seed: saved.seed, depth: saved.depth });
  restore(b, saved);
  assert.deepEqual(b.rift.left.map((o) => o.name).sort(), ['Gửi từ trước', 'Món A', 'Món B']);
  assert.deepEqual(b.rift.reclaim(), { ok: true, n: 3 });
  assert.deepEqual(b.player.inventory.bag.filter(Boolean).map((o) => o.name).sort(), ['Gửi từ trước', 'Món A', 'Món B']);
  assert.equal(b.rift.left.length, 0);
});

test('CR-003 AC-3: chương khác, VI hay VIII đã đủ số lần hạ, hoặc hết truyện thì giữ hầm cũ, đồ nằm yên, không gửi gì', async () => {
  const g = await makeGame();
  g.rift.left.push(item(g, 3, 'Gửi từ trước'));
  litter(g);
  const cases = [];
  for (let i = 0; i <= END; i++) for (const met of [true, false]) for (const done of [false, true]) {
    if (i === END && (done || !met)) continue;
    // Chương cần hạ: hắn ngã sau khi chương bắt đầu là đủ, kể cả khi truyện chưa kịp báo xong (`done` còn false).
    cases.push({ i, met, done, fallenBefore: !NEEDS.includes(label(i)) });
  }
  for (const { i, met, done, fallenBefore } of cases) for (const [path, go] of Object.entries(PATHS)) {
    reading(g, i, { fallenBefore, met });
    g.story.done = done;
    const was = state(g), what = `${label(i)}, met ${met}, done ${done}, ${path}`;
    g.notes.length = 0;
    go(g);
    assert.deepEqual(state(g), was, what);
    assert.equal(g.opened.length, 0, what);
    assert.deepEqual(g.notes.filter((n) => n === STAY || n.startsWith('Gửi ') || n.startsWith('Vòng ')), [STAY], what);
  }
});

test('CR-003 AC-4: Malgrath đã ngã mà sàn không còn đồ từ bậc Hiếm thì mở hầm mới như cũ, ở mọi chương', async () => {
  const g = await makeGame(), old = item(g, 3, 'Gửi từ trước');
  g.rift.left.push(old);
  for (let i = 0; i <= END; i++) {
    reading(g, i);
    const quest = litter(g, { rare: false }), was = state(g), what = label(i);
    g.notes.length = 0;
    g.actions.renew();
    assert.deepEqual([g.zones.depth, g.boss.alive, onFloor(g).length], [was.depth + 1, true, 0], what);
    assert.deepEqual([g.player.gold, { ...g.player.mats }, quest.have, g.relics.length], [was.gold, was.mats, 0, 0], `${what}: như mọi lần sang vòng, đồ vặt dưới đất mất`);
    assert.deepEqual(g.rift.left.map((o) => o.name), ['Gửi từ trước'], what);
    assert.deepEqual(g.notes, [roundNote(was.depth + 1)], what);
  }
});

test('CR-003 AC-4: Malgrath còn sống thì không mở, không gửi, không báo gì, ở mọi chương', async () => {
  const g = await makeGame();
  litter(g);
  for (let i = 0; i <= END; i++) for (const met of [true, false]) {
    g.boss.alive = true;
    g.story.begin(i);
    g.story.met = met && i < END;
    const was = state(g), what = `${label(i)}, met ${met}`;
    g.notes.length = 0;
    g.actions.renew();
    assert.deepEqual(state(g), was, what);
    assert.deepEqual([g.opened.length, g.notes], [0, []], what);
  }
});

test('CR-003 AC-15: phải gửi đồ thì vàng, nguyên liệu cả ba tầng cộng thẳng và vật nhiệm vụ được tính', async () => {
  for (const id of NEEDS) {
    const g = await makeGame();
    reading(g, at(id));
    const quest = litter(g), { gold } = g.player, mats = { ...g.player.mats };
    g.actions.renew();
    assert.equal(g.opened.length, 1, id);
    assert.equal(g.player.gold, gold + 22, `${id}: vàng`);
    assert.deepEqual({ ...g.player.mats }, { ...mats, soul: mats.soul + 2, bone: mats.bone + 3 }, `${id}: nguyên liệu`);
    assert.deepEqual([g.relics, quest.have], [[quest.id], 1], `${id}: vật nhiệm vụ`);
    assert.equal(onFloor(g).length, 0, id);
  }
});
