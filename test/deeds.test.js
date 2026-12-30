import assert from 'node:assert/strict';
import test from 'node:test';
import { Group } from 'three';
import { alive, away, chapterAt, gap, killBoss, makeGame, press, props, run, settled, slay, wire } from './cr-001-world.js';
import { nextStop, stopText } from '../src/rpg/guide.js';
import { LOCK } from '../src/rpg/deeds.js';
import { CHAPTERS, ROMAN, artOf } from '../src/rpg/story.js';
import { ACT2, CHAPTER_STEPS, FATES } from '../src/rpg/story2.js';
import * as data from '../src/rpg/deedsData.js';
import { DEED_PROPS } from '../src/town/deedProps.js';
import { SETTLERS } from '../src/town/settlers.js';
import { placesOf } from '../src/rpg/places.js';
import { Moored, plotsOf } from '../src/town/aftermath.js';
import { Wild } from '../src/town/wild.js';
import { generateWild } from '../src/world/wild.js';
import { generateDungeon, toWorld } from '../src/world/dungeon.js';
import { findPath } from '../src/world/pathfinding.js';
import { nextRegion, REGIONS } from '../src/world/regions.js';

const of = (steps, more = {}) => ({ id: 'thu', name: 'Việc Thử', giver: 'orsel', region: 'wild', after: null, why: 'Thử', open: [['orsel', 'Mở.']], close: [['orsel', 'Khép.']], hush: '...', reward: { gold: 100, xp: 10, mats: {} }, steps, ...more });
/** Ván có đúng một việc, đã nhận, đứng ở vùng của bước đầu. */
async function play(steps, { zone = steps[0].region, more, ...opts } = {}) {
  const g = await makeGame({ chapter: 'end', zone, deeds: { deeds: [of(steps, more)], chapters: {} }, ...opts });
  assert.equal(g.deeds.accept('thu').ok, true);
  run(g, 0.2);
  return g;
}
const things = (g) => (g.zones.current.site.targets ?? []).filter((o) => o.kind === 'deed');
const closeTales = (g) => { for (let i = 0; i < 9 && g.closeTale; i++) { g.closeTale(); run(g, 0.1); } };
const at = (g) => g.deeds.active[0]?.at;
const foes = (g) => g.deeds.foes();
const cull = (g) => { for (const m of foes(g)) slay(g, m); };

const USE = { do: 'use', region: 'wild', text: 'Xem đồ', prop: 'crate', name: 'Thùng', n: 2, say: ['Một.', 'Hai.'] };
const END = { do: 'reach', region: 'den', text: 'Hết', at: 'end' };

test('use: bấm F từng vật, câu theo thứ tự chạm, đủ thì qua bước', async () => {
  const g = await play([{ ...USE, ambush: { foes: ['ghoul'], n: 3 } }, END]);
  assert.equal(things(g).length, 2);
  press(g, things(g)[1]);
  assert.deepEqual(g.tales.at(-1), ['Một.']);
  assert.equal(foes(g).length, 0, 'phục binh đợi đọc xong');
  closeTales(g);
  assert.equal(foes(g).length, 3);
  assert.equal(g.deeds.line('thu'), 'Xem đồ: 1/2');
  assert.equal(things(g).length, 1, 'vật đã dùng không bấm lại được');
  press(g, things(g)[0]);
  assert.equal(at(g), 0, 'đang đọc thì chưa qua bước');
  closeTales(g);
  assert.equal(at(g), 1);
});

test('use có giữ: đứng gần thì đầy, rời ra thì tụt', async () => {
  const g = await play([{ ...USE, n: 1, hold: 4, say: undefined }, END]), o = things(g)[0];
  press(g, o);
  run(g, 2);
  const { k } = g.deeds.active[0].run.hold;
  assert.ok(k > 0.4 && k < 0.6, `đầy ${k}`);
  const far = away(g, o, 9);
  g.player.place(far.x, far.z);
  run(g, 1);
  assert.ok(g.deeds.active[0].run.hold.k < k);
  run(g, 6);
  assert.equal(g.deeds.active[0].run.hold, null, 'tụt hết thì phải bấm lại');
  press(g, things(g)[0]);
  run(g, 4.5);
  assert.equal(at(g), 1);
});

test('slay: kẻ có tên, đúng nó ngã mới tính; loại chưa có trong game thì dùng quái của vùng', async () => {
  for (const type of ['knight', 'khong-co']) {
    const g = await play([{ do: 'slay', region: 'wild', text: 'Hạ nó', name: 'Kẻ Thử', type, guards: 2, at: 'far', say: 'Ta ngã.' }, END]);
    const foe = foes(g).find((m) => m.name === 'Kẻ Thử');
    assert.ok(foe?.elite);
    assert.equal(foes(g).length, 3);
    slay(g, foes(g).find((m) => m !== foe));
    assert.equal(at(g), 0);
    slay(g, foe);
    assert.equal(at(g), 1);
    assert.ok(g.says.some((s) => s.name === 'Kẻ Thử' && s.text === 'Ta ngã.'));
  }
});

test('gather: quái của vùng rơi vật, nhặt đủ thì qua bước, vật thừa biến mất', async () => {
  const g = await play([{ do: 'gather', region: 'wild', text: 'Nhặt', item: { id: 'x', name: 'Vật', color: '#fff' }, n: 2 }, END], { keepPacks: true });
  let got = 0;
  for (const m of alive(g).slice(0, 14)) slay(g, m);
  const relics = () => g.drops.active.filter((d) => d.mat?.quest === 'deed:thu');
  assert.ok(relics().length >= 2, `rơi ${relics().length}`);
  while (at(g) === 0 && got < 5) { g.deeds.collect(relics()[0].mat.quest); got++; }
  assert.equal(got, 2);
  run(g, 0.1);
  assert.equal(relics().length, 0);
});

test('gather ngoài trời: hết sạch loài phải săn thì bầy mới trồi lên, người chơi luôn có chỗ để tới', async () => {
  const g = await play([{ do: 'gather', region: 'frost', text: 'Nhặt', item: { id: 'x', name: 'Vật', color: '#fff' }, from: 'revenant', n: 4 }, END], { zone: 'frost', keepPacks: true });
  g.monsters.dismiss((m) => m.type === 'revenant');
  assert.ok(alive(g).length, 'loài khác thì vẫn còn');
  run(g, 0.3);
  assert.ok(alive(g).some((m) => m.type === 'revenant'));
  assert.ok(g.deeds.stop('story') ?? g.deeds.stop(g.deeds.jobs[0].id));
});

test('gather trong hang đã dọn sạch vẫn làm được', async () => {
  const g = await play([{ do: 'gather', region: 'den', text: 'Nhặt', item: { id: 'x', name: 'Vật', color: '#fff' }, from: 'ghoul', n: 1 }, END]);
  g.monsters.dismiss(() => true);
  run(g, 1);
  assert.ok(foes(g).length > 0);
});

const GUARD = { do: 'guard', region: 'wild', text: 'Giữ đèn', prop: 'lantern', name: 'Đèn', waves: 2, foes: ['ghoul'], size: 4 };
test('guard: qua đủ đợt thì xong; sự kiện khác không chen vào; cổng không cho qua', async () => {
  const g = await play([GUARD, END], { level: 6 });
  g.events.clock = 3; g.moon.clock = 3;
  press(g, things(g)[0]);
  assert.equal(g.events.current, g.deeds.held);
  assert.ok(g.scenes.quiet);
  g.actions.interact(g.gates[0]);
  assert.equal(g.zones.id, 'wild');
  let seen = 0;
  for (let i = 0; i < 80 && at(g) === 0; i++) { run(g, 1); assert.ok(!g.events.current || g.events.current === g.deeds.held); seen += foes(g).length; cull(g); }
  assert.equal(at(g), 1);
  assert.equal(seen, 8, 'hai đợt, mỗi đợt bốn con');
  assert.equal(g.events.current, null);
  assert.ok(g.events.clock >= 50, 'xong thì nghỉ một lúc');
});

test('guard: rương chưa ai mở thì nhường chỗ; bầy tràn đang đánh thì phải đợi', async () => {
  for (const [kind, held] of [['chest', true], ['horde', false]]) {
    const g = await play([GUARD, END], { level: 6 });
    g.events.start(kind);
    press(g, things(g)[0]);
    assert.equal(Boolean(g.deeds.held), held, kind);
  }
});

test('guard: để chúng phá thì vỡ, bấm lại được; đi xa thì bỏ dở, quái tan', async () => {
  const g = await play([GUARD, END], { level: 6 });
  press(g, things(g)[0]);
  g.player.hp = g.player.maxHp = 1e9;
  assert.ok(run(g, 120, () => !g.deeds.held), 'không ai đỡ thì đèn phải vỡ');
  assert.equal(at(g), 0);
  assert.equal(foes(g).length, 0);
  press(g, things(g)[0]);
  run(g, 4);
  const far = away(g, g.deeds.held, 30);
  g.player.place(far.x, far.z);
  run(g, 8);
  assert.equal(g.deeds.held, null);
  assert.equal(foes(g).length, 0);
});

test('guard: vỡ ở đợt nào thì dựng lại giữ tiếp từ đợt ấy', async () => {
  const g = await play([GUARD, END], { level: 6 });
  press(g, things(g)[0]);
  assert.ok(run(g, 60, () => { cull(g); return g.deeds.held?.wave === 2; }));
  g.deeds.held.hp = 0;
  run(g, 0.1);
  assert.equal(g.deeds.held, null);
  press(g, things(g)[0]);
  assert.ok(run(g, 5, () => g.deeds.held.wave === 2), 'không bắt giữ lại từ đợt một');
});

const MOOR = { do: 'moor', region: 'ferry', text: 'Kéo đò', prop: 'mooring', name: 'Cọc', n: 3, waves: 3, size: 4, foes: ['drowned'] };
/** Chạy tới sợi dây chùng nhất mà buộc, tới khi `until` đúng. */
const tieUntil = (g, until, most = 150) => run(g, most, () => {
  const { held } = g.deeds, o = things(g).filter((t) => g.deeds.ready(g.deeds.active[0], g.deeds.spots(g.deeds.active[0]).findIndex((p) => gap(p, t) < 0.1)))[0];
  cull(g);
  if (held && o && !g.deeds.active[0].run.hold) { g.player.place(o.x + 1, o.z); o.use(); }
  return until();
});
test('moor: chạy giữa ba cọc buộc dây thì đò vào; đứng yên thì đứng lại chứ không mất; lưu giữa chừng thì làm tiếp', async () => {
  const g = await play([MOOR, END], { level: 6 }), def = { deeds: [of([MOOR, END])], chapters: {} };
  assert.equal(things(g).length, 3);
  press(g, things(g)[0]);
  run(g, 90, () => { cull(g); });
  const { pull } = g.deeds.held;
  assert.ok(pull > 0 && pull < 0.6, `một dây rồi bỏ mặc: ${pull}`);
  run(g, 20, () => { cull(g); });
  assert.equal(g.deeds.held.pull, pull, 'dây tuột hết thì đò đứng lại');
  assert.ok(tieUntil(g, () => g.deeds.held.wave === 2));
  const c = await makeGame({ saved: wire(g), deeds: def });
  c.zones.enter('ferry');
  run(c, 0.2);
  press(c, things(c)[0]);
  assert.ok(c.deeds.held.pull >= 1 / 3, 'mở lại bản lưu thì đò còn ở đoạn đã kéo');
  g.deeds.drop();
  press(g, things(g)[0]);
  assert.ok(g.deeds.held.pull >= 1 / 3);
  assert.ok(tieUntil(g, () => at(g) === 1), 'buộc đều thì đò vào bến');
});

test('moor: ba cọc của bến thật đứng gần nhau, chạy thẳng tới nhau được', () => {
  for (const seed of [7, 21, 99, 1234, 5150]) {
    const map = generateDungeon(seed, { ...REGIONS.ferry, region: 'ferry' }), list = placesOf(map, 'ferry', [{ key: 'tale:crossing', steps: CHAPTER_STEPS.crossing }], SETTLERS).steps['tale:crossing:2'];
    assert.equal(list.length, 3);
    for (const [i, j] of [[0, 1], [1, 2], [0, 2]]) assert.ok(gap(list[i], list[j]) > 5 && gap(list[i], list[j]) < 24, `seed ${seed}: ${gap(list[i], list[j])}`);
    for (const p of list) assert.ok(findPath(map, list[0].x, list[0].z, p.x, p.z, 0.5).length < 60);
  }
});

test('escort: đi theo đường, đợi khi người chơi ở xa, tới nơi thì xong', async () => {
  const g = await play([{ do: 'escort', region: 'wild', text: 'Đưa đi', npc: 'malgrath', to: 'far', foes: ['ghoul'], say: ['Một.', 'Hai.'] }, END]);
  assert.equal(g.deeds.speak('malgrath'), true);
  const w = g.deeds.held.ward, from = { x: w.x, z: w.z };
  assert.ok(g.heroes.includes(w));
  const told = [], { toast } = g.ui;
  g.ui.toast = (t, ...rest) => { told.push(t); toast?.call(g.ui, t, ...rest); };
  const far = away(g, w, 16);
  g.player.place(far.x, far.z);
  run(g, 2);
  assert.ok(gap(w, from) < 1, 'người chơi ở xa thì đứng đợi');
  assert.ok(told.some((t) => /đang đợi ngươi/.test(t)), 'đứng đợi thì phải có lời nhắc');
  for (let i = 0; i < 400 && at(g) === 0; i++) { g.player.place(w.x, w.z); run(g, 0.5); cull(g); }
  assert.equal(at(g), 1);
  assert.deepEqual(g.says.filter((s) => s.name === 'Malgrath').map((s) => s.text), ['Một.', 'Hai.']);
  assert.ok(!g.heroes.includes(w));
});

test('escort: người đi cùng của truyện và việc phụ đứng đợi ở xa đích, không phải sẵn ở đích', () => {
  const jobs = [...Object.entries(CHAPTER_STEPS), ...data.DEEDS.map((d) => [d.id, d.steps])];
  for (const [id, steps] of jobs) for (const s of steps) if (s.do === 'escort') {
    const def = SETTLERS[s.npc], g = { story: { at: CHAPTERS.findIndex((c) => c.id === id), fate: null }, deeds: { passed: () => false } };
    if (def?.region === s.region) assert.notEqual(def.at?.(g) ?? 'start', s.to, `${id}: ${s.npc}`);
  }
});

test('Sang Sông: giữ được dây rồi con đò mới đậu cạnh chỗ phải nhìn vào', async () => {
  const map = generateDungeon(7, { ...REGIONS.ferry, region: 'ferry' }), step = CHAPTER_STEPS.crossing.findIndex((o) => o.do === 'reach'), group = new Group();
  const places = placesOf(map, 'ferry', [{ key: 'tale:crossing', steps: CHAPTER_STEPS.crossing }], SETTLERS), [spot] = places.steps[`tale:crossing:${step}`];
  let held = true;
  const boat = new Moored({ story: { chapter: { id: 'crossing' } }, zones: { id: 'ferry' }, deeds: { places, passed: () => !held, stepsOf: (id) => CHAPTER_STEPS[id] } }, { map, group });
  boat.update(0.1);
  assert.equal(group.children.length, 0);
  held = false;
  boat.update(0.1);
  assert.ok(boat.root.visible && gap(boat.root.position, spot) < 7);
});

test('escort: người ấy dẫn trước quá xa thì đứng chờ và nhắc, tới gần thì đi tiếp', async () => {
  const g = await play([{ do: 'escort', region: 'wild', text: 'Đưa đi', npc: 'malgrath', to: 'far', foes: ['ghoul'] }, END]), told = [];
  g.ui.toast = (t) => told.push(t);
  g.deeds.speak('malgrath');
  const h = g.deeds.held, w = h.ward;
  g.player.place(w.x, w.z);
  run(g, 6);
  const at = { x: w.x, z: w.z }, d = gap(w, g.player);
  assert.ok(d > 4 && d < 6.5, `dừng ở ${d}`);
  run(g, 2.5);
  assert.ok(gap(w, at) < 0.5 && told.some((t) => /đang đợi ngươi/.test(t)));
  g.player.place(w.x, w.z);
  run(g, 1);
  assert.ok(gap(w, at) > 1.5, 'tới gần thì đi tiếp');
});

test('escort: quái sẵn trong vùng bỏ qua người được dắt dù họ đứng gần hơn', async () => {
  const g = await play([{ do: 'escort', region: 'wild', text: 'Đưa đi', npc: 'malgrath', to: 'far', foes: ['ghoul'] }, END]);
  g.deeds.speak('malgrath');
  const w = g.deeds.held.ward, m = g.monsters.spawn('ghoul', w.x, w.z);
  g.player.place(w.x, w.z);
  g.heroes = [w, g.player];
  assert.equal(m.chooseTarget(), g.player);
  g.heroes = [w];
  assert.equal(m.chooseTarget(), null);
});

test('escort: người ấy gục thì làm lại bước, không kẹt', async () => {
  const g = await play([{ do: 'escort', region: 'wild', text: 'Đưa đi', npc: 'malgrath', to: 'far', foes: ['ghoul'] }, END]);
  g.deeds.speak('malgrath');
  const h = g.deeds.held, w = h.ward, from = { x: w.x, z: w.z };
  w.die();
  run(g, 0.2);
  assert.ok(g.deeds.held === h && w.alive && gap(w, from) < 2, 'chưa bị phục thì về đầu đường');
  for (let i = 0; i < 400 && h.leg < 1; i++) { g.player.place(w.x, w.z); run(g, 0.25); }
  const mark = { ...h.mark };
  w.hp = w.maxHp / 2;
  cull(g);
  run(g, 1);
  assert.ok(w.hp > w.maxHp / 2, 'lúc yên thì hồi máu');
  for (let i = 0; i < 8; i++) { g.player.place(w.x, w.z); run(g, 0.5); cull(g); }
  w.die();
  g.player.place(h.from.x, h.from.z); // người chơi ở xa: đợi, chưa phục lại
  run(g, 0.5);
  assert.ok(w.alive && w.hp === w.maxHp && gap(w, mark) < 1, 'lùi về đúng chỗ bị phục');
  assert.equal(foes(g).length, 0);
  g.player.place(w.x, w.z);
  run(g, 0.2);
  assert.ok(foes(g).length > 0, 'đón lại thì bị phục lại');
  for (let i = 0; i < 400 && at(g) === 0; i++) { g.player.place(w.x, w.z); run(g, 0.5); cull(g); }
  assert.equal(at(g), 1);
});

test('talk rồi choose: lựa chọn được nhớ, thưởng riêng của ngả', async () => {
  const g = await play([{ do: 'talk', region: 'wild', text: 'Hỏi', npc: 'malgrath', lines: ['Kể.'] },
    { do: 'choose', region: 'wild', text: 'Chọn', npc: 'malgrath', lines: ['Hỏi.'], options: [{ id: 'a', name: 'A', reward: { gold: 7 } }, { id: 'b', name: 'B' }] }]);
  g.tale.ask = (lines, options, npc, then) => { g.asked = then; };
  g.deeds.speak('malgrath');
  assert.equal(at(g), 0);
  closeTales(g);
  assert.equal(at(g), 1);
  const { gold } = g.player;
  g.deeds.speak('malgrath');
  g.asked('a');
  assert.equal(g.player.gold, gold + 7);
  assert.equal(g.deeds.choice.thu, 'a');
  assert.equal(g.deeds.state('thu'), 'ready');
  assert.match(g.deeds.line('thu'), /Về gặp Orsel ở /);
});

test('reach và clear', async () => {
  const g = await play([{ do: 'reach', region: 'den', text: 'Tới', at: 'end', say: 'Tới rồi.' }, { do: 'clear', region: 'den', text: 'Dọn' }]);
  const [to] = g.deeds.spots(g.deeds.active[0]);
  assert.equal(at(g), 0);
  g.player.place(to.x, to.z);
  run(g, 0.1);
  closeTales(g);
  assert.equal(at(g), 1);
  assert.match(g.deeds.line('thu'), /còn \d+ con/);
  for (const m of alive(g)) slay(g, m);
  run(g, 0.2);
  assert.equal(g.deeds.state('thu'), 'ready');
});

test('boss: đã ngã trước khi tới bước thì được thả lại, không thưởng lần hai', async () => {
  const BOSS = { do: 'boss', region: 'swamp', text: 'Hạ', boss: 'matron' };
  const g = await makeGame({ chapter: 'end', zone: 'swamp', deeds: { deeds: [of([BOSS])], chapters: {} } });
  await settled(g);
  killBoss(g);
  g.deeds.accept('thu');
  await settled(g);
  assert.equal(at(g), 0, 'lần hạ trước khi nhận không tính');
  assert.ok(g.bosses.here?.alive, 'boss phải có mặt lại');
  const { xp } = g;
  killBoss(g);
  assert.equal(g.deeds.state('thu'), 'ready');
  assert.equal(g.xp, xp);
});
test('boss ever: đã hạ từ trước thì tính luôn', async () => {
  const g = await play([{ do: 'boss', region: 'swamp', text: 'Hạ', boss: 'matron', ever: true }, END], { zone: 'town' });
  g.feats.n['boss:matron'] = 1;
  g.zones.enter('swamp');
  run(g, 0.2);
  assert.equal(at(g), 1);
});

test('nhận, trả, mở theo chương, quà vĩnh viễn', async () => {
  const g = await makeGame({ chapter: 'gate', deeds: { deeds: [of([END], { after: 'gate', reward: { gold: 50, xp: 0, mats: {}, item: 2, gift: { points: 1, life: 20, armor: 0.1, crit: 3, potions: 1, find: 0.5, energy: 10 } } })], chapters: {} } });
  const p = g.player;
  assert.equal(g.deeds.state('thu'), 'locked');
  assert.equal(g.deeds.accept('thu').ok, false);
  g.story.at = chapterAt('mire');
  assert.equal(g.deeds.mark('orsel'), 'offer');
  g.deeds.accept('thu');
  g.deeds.active[0].at = 1;
  assert.equal(g.deeds.mark('orsel'), 'ready');
  const bag = p.inventory.bag.slice();
  p.inventory.bag.fill({});
  assert.equal(g.deeds.claim('thu').ok, false, 'túi đầy thì chưa trả được, thưởng không mất');
  p.inventory.bag.splice(0, bag.length, ...bag);
  p.refreshStats();
  const { maxHp, maxEnergy } = p, { crit, armor } = p.stats, { points } = p.tree;
  assert.equal(g.deeds.claim('thu').ok, true);
  assert.equal(g.deeds.state('thu'), 'done');
  assert.equal(p.maxHp, maxHp + 20);
  assert.equal(p.maxEnergy, maxEnergy + 10);
  assert.ok(Math.abs(p.stats.crit - crit - 0.03) < 1e-9);
  assert.ok(Math.abs(p.stats.armor - armor * 1.1) < 1e-6);
  assert.equal(p.tree.points, points + 1);
  p.refreshStats();
  assert.equal(p.maxHp, maxHp + 20, 'tính lại không cộng chồng');
  assert.equal(g.shop.potionMax(p), 6);
  g.zones.enter('wild');
  g.drops.spawn(0, 0, 100, null, null);
  assert.equal(g.drops.active.at(-1).gold, 150);
  const again = await makeGame({ saved: wire(g), deeds: { deeds: g.deeds.defs, chapters: {} } });
  assert.deepEqual(again.player.gifts, p.gifts);
  assert.equal(again.player.maxHp, p.maxHp);
  assert.equal(again.deeds.state('thu'), 'done');
});

test('lưu giữa bước: bước xong thì giữ, bước dở làm lại từ đầu; gục và rời vùng thì sạch', async () => {
  const deeds = { deeds: [of([USE, GUARD, END])], chapters: {} }, g = await makeGame({ chapter: 'end', zone: 'wild', deeds, level: 6 });
  g.deeds.accept('thu');
  run(g, 0.1);
  while (at(g) === 0) { press(g, things(g)[0]); closeTales(g); run(g, 0.1); }
  press(g, things(g).at(-1));
  run(g, 4);
  assert.ok(foes(g).length);
  const again = await makeGame({ saved: wire(g), deeds });
  assert.equal(again.deeds.active[0].at, 1);
  assert.equal(again.deeds.held, null);
  g.zones.enter('town');
  run(g, 0.1);
  assert.equal(g.deeds.held, null);
  assert.equal(g.events.current, null);
  g.zones.enter('wild');
  run(g, 0.1);
  assert.equal(foes(g).length, 0);
  press(g, things(g).at(-1));
  run(g, 3);
  g.player.die();
  run(g, 0.1);
  assert.equal(g.deeds.held, null);
  assert.equal(at(g), 1);
});

test('bản lưu lạ: thiếu trường, việc không còn, bước quá số', async () => {
  const deeds = { deeds: [of([USE, END])], chapters: {} }, g = await makeGame({ chapter: 'end', deeds }), old = wire(g);
  delete old.deeds; delete old.player.gifts; delete old.story.fate;
  const a = await makeGame({ saved: old, deeds });
  assert.deepEqual([a.deeds.active.length, a.player.gifts, a.story.fate], [0, {}, null]);
  old.deeds = { jobs: [['mat-tich', 2], ['thu', 99]], tale: ['khong-co', 1], done: ['mat-tich'], choice: null };
  const b = await makeGame({ saved: old, deeds });
  assert.equal(b.deeds.state('thu'), 'ready');
  assert.deepEqual([b.deeds.closed, b.deeds.tale], [[], null]);
});

// ---- Chương truyện

const steps = { coins: [USE, { do: 'talk', region: 'wild', text: 'Hỏi', npc: 'malgrath', lines: ['Kể.'] }] };
test('chương có bước: đi hết bước mới xong, khung theo dõi thấy bước hiện tại, lưu được', async () => {
  const deeds = { deeds: [], chapters: steps }, g = await makeGame({ chapter: 'coins', zone: 'wild', deeds });
  run(g, 0.5);
  assert.equal(g.story.line, 'Xem đồ: 0/2');
  while (g.deeds.tale.at === 0) { press(g, things(g)[0]); closeTales(g); run(g, 0.1); }
  assert.equal(g.story.line, 'Hỏi');
  const again = await makeGame({ saved: wire(g), deeds });
  run(again, 0.1);
  assert.equal(again.deeds.tale.at, 1);
  assert.equal(g.story.done, false);
  g.deeds.speak('malgrath');
  closeTales(g);
  run(g, 1);
  assert.equal(g.story.phase, 'close');
  assert.match(g.story.line, /^Về gặp Morwen trong thành$/);
});

test('bản lưu cũ đã hết hồi một vào thẳng Đồng Xu Trả Lại', async () => {
  const g = await makeGame({ chapter: 'end' }), old = wire(g);
  old.story = { at: 9, met: false, done: false, from: 0, known: [], choice: 'keeper', pages: [], buried: true, guarded: true };
  delete old.deeds;
  const a = await makeGame({ saved: old });
  assert.equal(a.story.chapter.id, 'coins');
  assert.equal(a.story.phase, 'open');
  assert.ok(a.story.northern && a.story.saved && !a.story.lit);
});

test('Hồi Hai nối vào cuối, đủ tên và lời; chọn ở chương cuối', async () => {
  assert.equal(CHAPTERS[8].id, 'sleep');
  assert.deepEqual(CHAPTERS.slice(9).map((c) => c.id), ACT2.map((c) => c.id));
  assert.equal(ROMAN.length, CHAPTERS.length);
  assert.equal(ROMAN[9], 'Hồi Hai, chương I');
  assert.equal(artOf(CHAPTERS[8].coda[0]).id, 'coda');
  const g = await makeGame({ chapter: 'crossing' });
  g.story.done = true;
  g.story.choice = 'keeper';
  assert.equal(g.story.asks, FATES);
  assert.equal(g.story.choose('ferry').title, FATES.ferry.title);
  assert.deepEqual([g.story.fate, g.story.choice, g.story.asks], ['ferry', 'keeper', null]);
  assert.deepEqual(g.story.telling().close, FATES.ferry.end);
  assert.deepEqual(g.story.coda(), FATES.ferry.coda);
  assert.equal(wire(g).story.fate, 'ferry');
});

test('cổng bắc Đèo Băng khóa tới khi khép hồi một', async () => {
  const g = await makeGame({ chapter: 'sleep', zone: 'frost' }), gate = { to: 'salt', kind: 'gate' };
  g.player.deny = (text) => g.notes.push(text);
  assert.equal(g.deeds.bars(gate), true);
  assert.ok(g.notes.includes(LOCK));
  assert.equal(g.deeds.bars({ to: 'wild', kind: 'gate' }), false);
  g.story.at = chapterAt('coins');
  assert.equal(g.deeds.bars(gate), false);
  g.story.at = 0;
  g.free = true;
  assert.equal(g.deeds.bars(gate), false);
});

test('dẫn đường tới từng loại bước đều có chỗ và có chữ', async () => {
  const list = [USE, { ...USE, hold: 3 }, GUARD, { do: 'slay', region: 'wild', text: 'x', name: 'K', type: 'ghoul' }, { do: 'talk', region: 'wild', text: 'x', npc: 'malgrath', lines: [] }, { do: 'escort', region: 'wild', text: 'x', npc: 'malgrath', to: 'far', foes: ['ghoul'] }, { do: 'reach', region: 'wild', text: 'x' }];
  for (const s of list) {
    const g = await play([s, END]), stop = nextStop(g, g.deeds.active[0]);
    assert.ok(Number.isFinite(stop?.at.x), s.do);
    assert.ok(stopText(g, stop), s.do);
    g.zones.enter('town');
    assert.ok(nextStop(g, g.deeds.active[0]), `${s.do} từ trong thành`);
  }
});

test('dữ liệu: mọi bước có vùng, chữ ngắn, hình và người có thật', () => {
  const jobs = [...Object.entries(CHAPTER_STEPS), ...data.DEEDS.map((d) => [d.id, d.steps])], KINDS = ['use', 'slay', 'gather', 'guard', 'moor', 'escort', 'talk', 'reach', 'boss', 'clear', 'choose'];
  for (const [id, list] of jobs) for (const s of list) {
    assert.ok(KINDS.includes(s.do), `${id}: ${s.do}`);
    assert.ok(REGIONS[s.region], `${id}: vùng ${s.region}`);
    assert.ok(s.text && s.text.length < 60, `${id}: ${s.text}`);
    if (s.prop) assert.ok(DEED_PROPS[s.prop], `${id}: hình ${s.prop}`);
    if (s.npc) assert.ok(SETTLERS[s.npc] || ['smith', 'merchant', 'seer'].includes(s.npc), `${id}: người ${s.npc}`);
  }
  for (const d of data.DEEDS) assert.ok(SETTLERS[d.giver] || ['smith', 'merchant', 'seer'].includes(d.giver), `${d.id}: ${d.giver}`);
});

test('chọn ngả có thưởng đồ khi túi đầy thì chưa tính, không mất thưởng', async () => {
  const g = await play([{ do: 'choose', region: 'wild', text: 'Chọn', npc: 'malgrath', lines: [], options: [{ id: 'a', name: 'A', reward: { item: 2 } }] }]), { bag } = g.player.inventory, was = bag.slice();
  g.tale.ask = (lines, options, npc, then) => then('a');
  bag.fill({});
  g.deeds.speak('malgrath');
  assert.deepEqual([at(g), g.deeds.choice.thu], [0, undefined]);
  assert.ok(g.notes.some((t) => /Túi đồ đã đầy/.test(t)));
  bag.splice(0, bag.length, ...was);
  g.deeds.speak('malgrath');
  assert.equal(g.deeds.state('thu'), 'ready');
});

test('nội dung thật: mọi bước có đủ chỗ đứng tới được, khách đứng xa người của vùng, đèn lắp và đèn giữ là một', async () => {
  const g = await makeGame({ chapter: 'end', deeds: {} });
  for (const id in REGIONS) {
    if (id === 'rift' || id === 'town') continue;
    const { map } = g.zones.record(id), { steps: spots, folk } = placesOf(map, id, g.deeds.plan, SETTLERS), start = { x: toWorld(map.start.cx), z: toWorld(map.start.cz) };
    for (const key in spots) for (const p of spots[key]) {
      const end = findPath(map, start.x, start.z, p.x, p.z).at(-1);
      assert.ok(end && gap(end, p) < 2.5, `${id} ${key}: không tới được`);
    }
    for (const { key, steps: list } of g.deeds.plan) list.forEach((s, i) => { if (s.region === id && s.do === 'use') assert.equal(spots[`${key}:${i}`].length, s.n, `${key}:${i}`); });
    if (id === 'ash') assert.ok(gap(spots['waterline:1'][0], folk.nila.start) >= 12 && spots['waterline:1'][0] === spots['waterline:2'].at(-1));
    if (id === 'salt') assert.equal(spots['tale:lamp:1'], spots['tale:lamp:2']);
  }
});

test('dẫn đường không xuyên hầm phụ khó, kể cả khi hai hầm thông nhau', () => {
  assert.equal(nextRegion('swamp', 'abbey'), 'ash');
  assert.equal(nextRegion('swamp', 'ossuary'), 'ash');
  assert.equal(nextRegion('sunken', 'abbey'), 'swamp');
  assert.equal(nextRegion('wild', 'ash'), 'swamp', 'hai đường bằng nhau thì truyện vẫn dẫn qua đầm');
  assert.equal(nextRegion('mill', 'abbey'), 'ash');
  assert.equal(nextRegion('abbey', 'ossuary'), 'ossuary');
  for (const from in REGIONS) for (const to in REGIONS) if (from !== to) assert.ok(nextRegion(from, to), `${from} ${to}`);
});

test('chỗ yên quanh người ngoài bãi chỉ dọn bầy thường', async () => {
  const g = await makeGame({ chapter: 'end', zone: 'wild', keepPacks: true, deeds: {} }), at = g.deeds.stand('wend');
  run(g, 1);
  assert.ok(!alive(g).some((m) => g.monsters.rooms.includes(m.room) && Math.hypot(m.homeX - at.x, m.homeZ - at.z) < 9));
  const own = g.monsters.spawn('ghoul', at.x + 3, at.z, { scene: true, level: 1 }, 1);
  own.target = g.player;
  run(g, 1);
  assert.ok(own.alive && own.target === g.player && !(own.calmUntil > g.time));
});

test('lưu giữa bước: vật đã chạm, số đã nhặt, đợt đang giữ đều còn; bản lưu bẩn thì cắt về mức', async () => {
  const def = { deeds: [of([USE, { do: 'gather', region: 'wild', text: 'Nhặt', item: { name: 'Lá' }, n: 4 }, { do: 'guard', region: 'wild', text: 'Giữ', prop: 'lantern', name: 'Đèn', waves: 3, size: 2, foes: ['ghoul'] }])], chapters: {} };
  const g = await makeGame({ chapter: 'end', zone: 'wild', deeds: def }), again = async () => { const o = await makeGame({ saved: wire(g), deeds: def }); o.zones.enter('wild'); run(o, 0.2); return o; };
  g.deeds.accept('thu');
  run(g, 0.2);
  assert.deepEqual(wire(g).deeds.jobs, [['thu', 0]]);
  press(g, things(g)[0]);
  closeTales(g);
  const a = await again();
  assert.deepEqual([a.deeds.line('thu'), things(a).length], ['Xem đồ: 1/2', 1]);
  press(g, things(g)[0]);
  closeTales(g);
  for (let i = 0; i < 3; i++) g.deeds.collect('deed:thu');
  assert.equal((await again()).deeds.line('thu'), 'Nhặt: 3/4');
  g.deeds.collect('deed:thu');
  run(g, 0.2);
  press(g, things(g)[0]);
  assert.ok(run(g, 60, () => { cull(g); return g.deeds.held?.wave === 2; }));
  const c = await again();
  press(c, things(c)[0]);
  assert.ok(run(c, 5, () => c.deeds.held.wave === 2), 'giữ tiếp từ đợt hai');
  const dirty = wire(g);
  for (const half of [null, 7, { hit: 'x', have: 99, wave: -4 }, { hit: [5, -1, 'a'], have: NaN, wave: 1e9 }]) for (const i of [0, 1, 2]) {
    const o = await makeGame({ saved: { ...dirty, deeds: { ...dirty.deeds, jobs: [['thu', i, half]] } }, deeds: def });
    assert.equal(o.deeds.active[0].at, i);
    assert.ok(o.deeds.active[0].run.have < 4 && o.deeds.active[0].run.hit.size === 0);
  }
});

/** Phòng Malgrath có đủ vật, như lúc vùng lên cảnh thật. */
async function throne(chapter, deeds) {
  const g = await makeGame({ chapter, zone: 'wild', ...(deeds && { deeds }) }), r = g.zones.record('crypt3');
  r.site = new Wild(g, r);
  g.zones.enter('crypt3');
  run(g, 0.2);
  return g;
}

test('Mùa Đông: còn 35% máu thì ông buông tay, một nhát mạnh tới đâu cũng không giết; rút đinh xong trận khép bằng lời', async () => {
  const g = await throne('winter', { deeds: [], chapters: { winter: [{ do: 'boss', region: 'crypt3', text: 'Giằng đinh', boss: 'boss' }] } }), { boss: b, nail, player: p } = g;
  run(g, 0.2);
  p.place(b.homeX + 5, b.homeZ);
  run(g, 0.5);
  assert.deepEqual([b.grip, b.phases], ['held', [0.5, 0.35]]);
  const hit = () => { b.invulnerable = false; g.combat.hitEnemy(b, p, 1e6); };
  hit();
  assert.deepEqual([b.grip, b.alive, b.invulnerable], ['open', true, true]);
  assert.equal(nextStop(g, 'story').kind, 'stage');
  const target = props(g, 'Rút chiếc đinh')[0];
  assert.ok(target);
  p.hp = p.maxHp = 1e9;
  p.place(target.x + 1.5, target.z);
  g.actions?.interact ? g.actions.interact(target) : target.use();
  run(g, 4);
  assert.ok(nail.k > 0.15 && g.monsters.active.some((m) => m.alive && !m.room), 'quái phải tràn vào');
  const { k } = nail, far = { x: p.x, z: p.z };
  p.place(b.homeX + 11, b.homeZ);
  run(g, 1);
  assert.ok(nail.k < k, 'rời ra thì đinh lún lại');
  p.place(far.x, far.z);
  assert.ok(run(g, 40, () => b.grip === 'done'));
  run(g, 0.1);
  assert.ok(b.alive && g.tales.at(-1)[0].startsWith('Chiếc đinh bật'));
  closeTales(g);
  run(g, 0.3);
  assert.deepEqual([b.alive, b.grip, g.deeds.through('winter')], [false, null, true]);
});

test('Malgrath ở chương khác vẫn gục như cũ, và bỏ trận giằng đinh thì đánh lại từ đầu', async () => {
  const old = await throne('malgrath');
  killBoss(old);
  assert.equal(old.boss.alive, false);
  const g = await throne('winter'), { boss: b, player: p } = g;
  p.place(b.homeX + 5, b.homeZ);
  run(g, 0.5);
  b.invulnerable = false;
  g.combat.hitEnemy(b, p, 1e6);
  g.zones.enter('town');
  assert.deepEqual([b.grip, b.hp === b.maxHp, b.invulnerable], [null, true, false]);
});

test('hai mươi bốn nấm mồ có đủ chỗ ngoài cổng ở mọi hạt giống', () => {
  for (const seed of [1, 7, 42, 99, 1234]) {
    const map = generateWild(seed, { ...REGIONS.wild, region: 'wild' }), at = plotsOf(map);
    assert.equal(at.length, 24);
    assert.equal(new Set(at.map((o) => `${o.x},${o.z}`)).size, 24);
    const gate = { x: toWorld(map.exits[0].x), z: toWorld(map.exits[0].z) };
    assert.ok(Math.max(...at.map((o) => gap(o, gate))) < 50, `hạt ${seed}`);
  }
});

test('nhặt món cuối khi còn món thừa dưới đất: không vấp vòng nhặt, đồ thừa tự dọn', async () => {
  const g = await play([{ do: 'gather', region: 'wild', text: 'Nhặt', item: { name: 'Lá', color: '#fff' }, n: 1 }, END]), { player: p } = g;
  g.onRelic = (id) => g.deeds.collect(id);
  for (let i = 0; i < 3; i++) g.drops.spawn(p.x + 0.1, p.z, 0, null, { name: 'Lá', color: '#fff', n: 1, quest: 'deed:thu' });
  run(g, 3);
  assert.equal(at(g), 1);
  assert.ok(!g.drops.active.some((d) => d.mat?.quest === 'deed:thu'));
});

test('vĩ thanh: dẫn đường chỉ thẳng tới cái huyệt chứ không tới bãi quái', async () => {
  const g = await makeGame({ chapter: 'sleep', zone: 'wild', keepPacks: true });
  run(g, 0.2);
  const stop = nextStop(g, 'story');
  assert.deepEqual([stop.kind, stop.at.x, stop.at.z], ['stage', props(g, 'Huyệt nhỏ')[0].x, props(g, 'Huyệt nhỏ')[0].z]);
});
