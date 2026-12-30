// Nhịp chơi: việc nào cũng có chỗ để đi, truyện đi trước việc vặt, thưởng không mất vì túi đầy, việc vặt không lặp.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { makeRng } from '../src/core/rng.js';
import { toWorld } from '../src/world/dungeon.js';
import { snapshot } from '../src/core/save.js';
import { handOver } from '../src/rpg/gifts.js';
import { herd, nextStop } from '../src/rpg/guide.js';
import { Quests } from '../src/rpg/quests.js';
import { CHAPTERS } from '../src/rpg/story.js';
import { DEEDS } from '../src/rpg/deedsData.js';
import { CHAPTER_STEPS } from '../src/rpg/story2.js';
import { questLine } from '../src/ui/dom.js';
import { pressTarget } from '../src/town/folk.js';
import { chapterAt, makeGame, run, slay } from './cr-001-world.js';
import { debuts } from './early.js';

const KINDS = [['kill', 'hound'], ['kill', null], ['collect', 'archer'], ['hunt'], ['clear'], ['elite']];
const chore = (g, [kind, type], camp) => ({ id: 91, npc: 'seer', kind, type, camp: kind === 'collect' ? undefined : camp, name: 'Karr', goal: kind === 'clear' || kind === 'hunt' ? 1 : 3, have: 0, done: false, title: kind, target: { x: toWorld(camp.cx), z: toWorld(camp.cz) } });
const wipe = (g, test = () => true) => { for (const m of [...g.monsters.active]) if (m.alive && !m.quest && test(m)) slay(g, m); };

test('việc vặt: vùng sạch bóng, hay chỉ còn loài khác, thì V vẫn luôn có chỗ để tới', async () => {
  for (const kind of KINDS) for (const left of ['sạch', 'khác loài', 'chưa kịp tính bãi trống']) {
    const g = await makeGame({ zone: 'wild', chapter: 'end', keepPacks: true }), camp = g.monsters.rooms[2], q = chore(g, kind, camp);
    g.quests.active = [q];
    if (left === 'khác loài') wipe(g, (m) => m.type === q.type || m.elite || m.room === camp);
    else wipe(g);
    if (left === 'sạch') run(g, 0.1);
    for (const at of [{ x: g.player.x, z: g.player.z }, { x: toWorld(camp.cx), z: toWorld(camp.cz) }]) {
      Object.assign(g.player, at);
      assert.ok(nextStop(g, q)?.at, `${kind} ${left}`);
    }
  }
});

test('việc vặt: hết loài phải săn thì bầy mới về, và luôn làm xong được', async () => {
  for (const kind of KINDS.filter(([k]) => k !== 'hunt')) {
    const g = await makeGame({ zone: 'wild', chapter: 'end', keepPacks: true }), camp = g.monsters.rooms[2], q = chore(g, kind, camp);
    g.quests.active = [q];
    g.monsters.apart = 26;
    if (kind[0] !== 'clear') wipe(g, (m) => m.type === q.type || m.elite);
    for (let i = 0; i < 40 && !q.done; i++) {
      herd(g);
      const stop = nextStop(g, q);
      assert.ok(stop, `${kind}: hết đường ở lượt ${i}`);
      Object.assign(g.player, { x: stop.at.x, z: stop.at.z });
      if (stop.kind !== 'foe') { g.time += 20; continue; }
      if (kind[0] === 'collect') g.quests.collect(q.id);
      slay(g, stop.at);
    }
    assert.ok(q.done, `${kind}: ${q.have}/${q.goal}`);
  }
});

test('truyện: vùng nào, chương nào, bước nào cũng có chỗ để đi; Malgrath đã ngã mà đứng trong thành thì chỉ xuống hầm', async () => {
  for (const id of ['winter', 'malgrath']) {
    const g = await makeGame({ chapter: id });
    g.boss.alive = false;
    assert.equal(nextStop(g, 'story')?.region, 'crypt3', id);
  }
  const g = await makeGame({ chapter: 'winter', deeds: { deeds: [], chapters: CHAPTER_STEPS } });
  g.boss.alive = false;
  run(g, 0.1);
  g.deeds.tale.at = g.deeds.tale.steps.findIndex((s) => s.do === 'boss');
  assert.equal(nextStop(g, 'story')?.region, 'crypt3', 'bước đánh ông ở chương có bước');
  g.zones.enter('crypt2');
  assert.equal(nextStop(g, 'story', [{ x: 0, z: 0, to: 'crypt1', name: 'Lên tầng 1' }])?.region, 'town', 'đang trong hầm cũ thì phải ra thành trước');
});

test('V theo truyện: nhận việc vặt không giành, truyện chờ khép thì kéo về, mở lại ván cũng vậy', async () => {
  const deed = { id: 'thu', name: 'Thử', giver: 'smith', region: 'wild', after: null, open: [], close: [], reward: { gold: 1 }, steps: [{ do: 'reach', region: 'wild', text: 'Tới', at: 'end' }] };
  const g = await makeGame({ chapter: 'mire', deeds: { deeds: [deed], chapters: {} } });
  g.deeds.accept('thu');
  assert.equal(g.guide.job, 'story');
  g.guide.id = 'thu'; // người chơi tự bấm vào việc phụ
  assert.equal(g.guide.job.id, 'thu');
  g.feats.n['boss:matron'] = 1;
  run(g, 1);
  assert.deepEqual([g.story.phase, g.guide.job], ['close', 'story']);
  g.guide.id = 'thu';
  const data = JSON.parse(JSON.stringify(snapshot(g)));
  const b = await makeGame({ saved: data, deeds: { deeds: [deed], chapters: {} } });
  assert.equal(b.guide.job, 'story');
});

test('túi đầy: thưởng chờ sẵn, qua bản lưu vẫn còn, có ô trống là tự vào', async () => {
  const g = await makeGame({ chapter: 'gate' }), { inventory } = g.player, junk = { name: 'Rác', slot: 'ring', rarity: 0, stats: {} };
  inventory.bag.fill(junk);
  g.den.rewarded = true;
  run(g, 0.6);
  const over = g.story.hear();
  assert.equal(over.chapter.id, 'gate');
  assert.equal(g.player.owed.length, 1);
  handOver(g);
  assert.match(g.notes.at(-1), /Túi đầy: 1 món thưởng đang chờ/);
  const b = await makeGame({ saved: JSON.parse(JSON.stringify(snapshot(g))) }), gift = b.player.owed[0];
  handOver(b);
  assert.equal(b.player.owed.length, 1);
  b.player.inventory.bag[4] = null;
  handOver(b);
  assert.deepEqual([b.player.inventory.bag[4], b.player.owed.length], [gift, 0]);
});

test('ký ức trở lại ngoài bãi khi đã yên, một lần; về thành chỉ còn lời người kể', async () => {
  const g = await makeGame({ chapter: 'mire', zone: 'wild' });
  wipe(g);
  g.monsters.respawn = 1e9;
  g.feats.n['boss:matron'] = 1;
  run(g, 3);
  assert.equal(g.tales.length, 0, 'vừa xong thì để yên nhặt đồ đã');
  run(g, 4);
  assert.deepEqual(g.tales, [CHAPTERS[chapterAt('mire')].memory]);
  g.closeTale();
  assert.ok(g.story.heard && g.story.save().heard);
  run(g, 6);
  assert.equal(g.tales.length, 1);
  assert.deepEqual(g.story.scene(), g.story.telling().close);
});

test('thoại: cả năm lớp, một lần gặp không quá bảy trang; ký ức dài chưa kịp nghe thì đợi ngoài bãi, qua bản lưu vẫn còn', async () => {
  for (const cls of ['necromancer', 'barbarian', 'sorceress', 'paladin', 'amazon']) for (const c of CHAPTERS) {
    const g = await makeGame({ cls, chapter: c.id });
    if (!g.story.choice) g.story.choice = 'keeper';
    g.story.fate = 'ferry';
    g.story.done = true;
    assert.ok(g.story.scene().length <= 7, `${cls} ${c.id}: ${g.story.scene().length} trang`);
  }
  const g = await makeGame({ chapter: 'kiln' }), { memory } = g.story.telling();
  g.story.choice = 'keeper';
  g.story.done = true;
  assert.ok(!g.story.scene().includes(memory[0]));
  g.story.hear();
  run(g, 8);
  assert.equal(g.tales.length, 0, 'trong thành thì không kể');
  const b = await makeGame({ saved: JSON.parse(JSON.stringify(snapshot(g))) });
  b.zones.enter('wild');
  run(b, 6);
  assert.deepEqual(b.tales, [memory]);
  b.closeTale();
  assert.equal(b.story.late, null);
});

test('dọn bãi nhận từ bảng việc thật: mở lại ván vẫn đúng bãi ấy và làm xong được', async () => {
  const g = await makeGame({ zone: 'wild', chapter: 'end', keepPacks: true });
  let q = null;
  for (let i = 0; i < 300 && !q; i++) {
    const { quest } = g.quests.accept('seer', i % 2);
    if (quest.kind === 'clear' && quest.camp.region === 'wild') q = quest;
    else g.quests.abandon(quest.id);
  }
  const b = await makeGame({ saved: JSON.parse(JSON.stringify(snapshot(g))), keepPacks: true }), mine = b.quests.active.find((o) => o.id === q.id);
  b.zones.enter('wild');
  for (let i = 0; i < 60 && !mine.done; i++) {
    herd(b);
    const stop = nextStop(b, mine);
    Object.assign(b.player, { x: stop.at.x, z: stop.at.z });
    if (stop.kind === 'foe') slay(b, stop.at);
    else b.time += 20;
  }
  assert.ok(mine.done, mine.title);
});

test('mọi bước của truyện và việc phụ: đứng đúng vùng, bãi trống trơn, V vẫn chỉ đúng chỗ của bước ấy', async () => {
  const worlds = {}, all = [...Object.entries(CHAPTER_STEPS).map(([id, steps]) => [id, steps, `tale:${id}`]), ...DEEDS.map((d) => [d.id, d.steps, d.id])];
  for (const [id, steps, key] of all) for (const [at, s] of steps.entries()) {
    const g = worlds[s.region] ??= await makeGame({ chapter: 'end', zone: s.region, deeds: { deeds: DEEDS, chapters: CHAPTER_STEPS } }), { deeds } = g, name = `${id} bước ${at} (${s.do})`;
    const j = { id, tale: false, key, def: DEEDS.find((d) => d.id === id) ?? CHAPTERS.find((c) => c.id === id), steps, at, run: { hit: new Set(), have: 0, foe: null, hold: null } };
    deeds.active = [j];
    if (g.monsters?.active) wipe(g); // trong thành không có quái
    if (s.do === 'clear') { // sạch bóng là xong bước, không còn gì để dẫn
      deeds.update(1);
      assert.equal(j.at, at + 1, name);
      continue;
    }
    const stop = deeds.stop(id), spots = deeds.spots(j);
    assert.ok(stop?.at && Number.isFinite(stop.at.x), `${name}: hết đường`);
    if (['reach', 'use', 'guard', 'moor', 'slay'].includes(s.do)) assert.ok(spots.includes(stop.at), `${name}: ${stop.kind} không phải chỗ của bước`);
    if (['talk', 'choose', 'escort'].includes(s.do)) assert.equal(stop.npc, s.npc, name);
    if (s.do === 'boss') assert.equal(stop.kind, 'boss', name);
    if (s.do === 'gather') assert.notEqual(stop.at, deeds.places.marks.mid, `${name}: phải ra bãi có quái, không phải giữa bản đồ`);
  }
});

test('F: người đang có chuyện thắng biển, cổng đứng gần hơn; vật của việc đang làm và cú bấm chuột thì không', () => {
  const pell = { id: 'pell', kind: 'npc', x: 2, z: 0 }, sign = { kind: 'sign', x: 0.5, z: 0 }, lamp = { kind: 'deed', x: 0.4, z: 0 };
  const at = (mark, list, range) => pressTarget({ deeds: { mark: () => mark } }, list, 0, 0, 2.6, range);
  assert.equal(at('ready', [sign, pell]), pell);
  assert.equal(at(null, [sign, pell]), sign);
  assert.equal(at('ready', [lamp, sign, pell]), lamp);
  assert.equal(at('ready', [sign, pell], 1.3), sign);
  assert.equal(at('ready', [sign, { ...pell, x: 9 }]), sign);
});

test('bảng việc: mục tiêu, người nhờ và bãi vừa làm chưa ra lại; hai kiểu mới đủ chữ; bản lưu nhớ', () => {
  const camps = Array.from({ length: 9 }, (_, i) => ({ name: `Bãi ${i}`, region: 'wild', cx: i * 5, cz: 10, kind: 'normal' })), seen = new Set();
  let again = 0, taken = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const q = new Quests(makeRng(seed), camps), done = [];
    for (let i = 0; i < 24; i++) {
      const { quest } = q.accept(['smith', 'merchant', 'seer'][i % 3], i % 2), key = quest.name ?? quest.type ?? null;
      seen.add(quest.kind);
      assert.ok(quest.title && !/undefined/.test(quest.title + quest.desc + questLine(quest, 'Morwen')), quest.desc);
      taken++;
      if (key && done.slice(-3).includes(key)) again++;
      done.push(key);
      q.abandon(quest.id);
    }
    assert.ok(q.recent.length === 6);
  }
  assert.deepEqual([...seen].sort(), ['clear', 'collect', 'elite', 'hunt', 'kill']);
  assert.ok(again / taken < 0.05, `${again}/${taken} việc lặp mục tiêu trong ba lượt`);
});

test('khúc ngoặt cũng nhớ: hai việc liền nhau không lòi ra cùng một kẻ', () => {
  const camps = Array.from({ length: 5 }, (_, i) => ({ name: `Bãi ${i}`, region: 'wild', cx: i * 5, cz: 10, kind: 'normal' })), names = [];
  const q = new Quests(makeRng(3), camps);
  for (let i = 0; i < 6; i++) {
    const o = { id: 900 + i, npc: 'seer', kind: 'elite', camp: camps[0], goal: 1, have: 0, done: false, turn: 0, reward: { gold: 10, xp: 10, item: null } };
    q.active = [o];
    q.kill({ type: 'ghoul', elite: true });
    if (o.kind === 'hunt') names.push(o.name);
  }
  assert.ok(names.length > 1 && new Set(names).size === names.length, names.join(', '));
});

test('dọn bãi: con cuối của đúng bãi mới tính; tinh anh: chỉ đếm tinh anh', () => {
  const camp = { name: 'Bãi', region: 'wild', left: 1 }, q = new Quests(makeRng(1), [{ ...camp, cx: 1, cz: 1 }]);
  q.active = [{ id: 1, kind: 'clear', camp, goal: 1, have: 0 }, { id: 2, kind: 'elite', camp, goal: 1, have: 0 }];
  assert.equal(q.kill({ type: 'ghoul', room: camp }).length, 0);
  camp.left = 0;
  assert.equal(q.kill({ type: 'ghoul', room: { left: 0 } }).length, 0);
  assert.deepEqual(q.kill({ type: 'ghoul', room: camp }).map((o) => o.id), [1]);
  assert.deepEqual(q.kill({ type: 'ghoul', elite: true }).map((o) => o.id), [2]);
});

test('hai boss đầu truyện, lần đầu gặp đúng cấp: cả năm lớp đánh 50 tới 90 giây, đòn nào cũng còn đường sống, đứng ì thì phải uống bình', () => {
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  for (const [boss, level, tier, from, to] of [['matron', 9, 1.6, 50, 80], ['colossus', 13, 2.2, 60, 90]]) {
    const good = debuts(boss, level, tier, { seeds: [1, 2] }), idle = debuts(boss, level, tier, { alert: 0, seeds: [1, 2] }).flatMap((o) => o.list), all = good.flatMap((o) => o.list);
    const time = mean(all.map((r) => r.time));
    assert.ok(time > from && time < to, `${boss}: trung bình ${time} giây`);
    assert.ok(all.filter((r) => r.won).length >= all.length * 0.9, `${boss}: thắng ${all.filter((r) => r.won).length}/${all.length}, chưa uống bình nào`);
    assert.ok(Math.max(...[...all, ...idle].map((r) => r.worst)) < 0.3, `${boss}: có đòn quá nặng`);
    assert.ok(mean(idle.map((r) => r.low)) < 0.5, `${boss}: đứng ì mà vẫn còn ${mean(idle.map((r) => r.low))} máu`);
  }
});

test('lời nhắc hay lặp: mỗi loại một phút một lần, nhường lời thoại, lời khác vẫn hiện ngay', async () => {
  const css = registerHooks({ load: (url, context, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context)) });
  globalThis.matchMedia ??= () => ({ matches: false });
  const { NAG, UI } = await import('../src/ui/ui.js');
  css.deregister();
  let talking = false;
  const said = [], ui = Object.assign(Object.create(UI.prototype), { nags: {}, game: { time: 5 }, root: { querySelector: () => (talking ? {} : null) }, pop: (box, cls, max, text) => said.push(text) });
  for (const n of [6, 7, 8]) ui.toast(`Túi đầy: ${n}`, '', undefined, 'bag');
  ui.toast('Kỹ năng đang hồi', '', undefined, 'cd');
  for (let i = 0; i < 2; i++) ui.toast('Đã nhận phần thưởng');
  assert.deepEqual(said.splice(0), ['Túi đầy: 6', 'Kỹ năng đang hồi', 'Đã nhận phần thưởng', 'Đã nhận phần thưởng']);
  ui.game.time += NAG;
  talking = true;
  ui.toast('Túi đầy: 9', '', undefined, 'bag');
  assert.equal(said.length, 0);
  talking = false;
  ui.toast('Túi đầy: 9', '', undefined, 'bag');
  assert.deepEqual(said, ['Túi đầy: 9']);
});
