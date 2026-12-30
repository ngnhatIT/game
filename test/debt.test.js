import assert from 'node:assert/strict';
import test from 'node:test';
import { GRAVEYARD, PLOTS } from '../src/rpg/debt.js';
import { findPath } from '../src/world/pathfinding.js';
import { nextStop } from '../src/rpg/guide.js';
import { CHAPTER_STEPS } from '../src/rpg/story2.js';
import { plotsAround } from '../src/town/hollow.js';
import { alive, gap, makeGame, perish, press, props, run, slay, wire } from './cr-001-world.js';

const deeds = { deeds: [], chapters: CHAPTER_STEPS };
const into = (g) => { run(g, 0.1); assert.ok(g.debt.enter()); assert.equal(g.zones.id, 'rift'); run(g, 0.2); };
const call = (g, name) => { const [o] = props(g, `Huyệt của ${name}`); assert.ok(o, name); press(g, o); assert.ok(run(g, 4, () => g.deeds.step('debt')?.do !== 'use' || !props(g, `Huyệt của ${name}`).length && !g.deeds.tale.run.hold), name); };
const NAMES = CHAPTER_STEPS.debt[0].names;

test('Món Nợ: chạm vết nứt là vào thẳng, gọi năm tên, tự tay lấp huyệt cuối, vành khép dần rồi trả về thành', async () => {
  const g = await makeGame({ chapter: 'debt', level: 20, deeds });
  run(g, 0.1);
  assert.equal(nextStop(g, 'story').kind, 'rift');
  assert.ok(nextStop(g, 'story').at === g.town.tear);
  into(g);
  assert.equal(alive(g).length, 0, 'nghĩa địa không có bầy săn');
  assert.equal(g.dungeon.respawn, Infinity, 'bãi trống không được tự đầy lại khi người chơi đi xa');
  assert.equal(plotsAround(g.dungeon, g.debt.spots).length + NAMES.length, PLOTS);
  let r = g.debt.r;
  for (const name of NAMES) {
    call(g, name);
    assert.equal(g.says.at(-1).name, name);
    assert.equal(alive(g).length, 0, 'gọi đúng tên thì kẻ nằm nhờ tan');
    run(g, 6);
    assert.ok(g.debt.r < r, `${name}: vành không khép`);
    r = g.debt.r;
  }
  assert.equal(nextStop(g, 'story').kind, 'stage');
  const [small] = props(g, 'Huyệt nhỏ, bia không tên');
  press(g, small);
  for (let i = 0; i < 60 && g.deeds.step('debt'); i++) { g.actions.interact(small); run(g, 0.8); }
  assert.equal(g.deeds.step('debt'), null);
  assert.ok(run(g, 8, () => g.zones.inTown), 'vết nứt không trả người chơi về');
  assert.equal(g.story.phase, 'close');
  assert.ok(g.story.asks, 'về gặp Morwen thì vẫn hỏi phán quyết');
  assert.ok(!g.debt.enter(), 'xong rồi thì vết nứt lại mở bảng Khe Nứt');
});

test('Món Nợ: đi bộ thật, đứng nhìn ba giây rồi đánh sáu giây ở mỗi cụm thì vành không đuổi kịp', async () => {
  const g = await makeGame({ chapter: 'debt', level: 20, deeds }), { player: p } = g, FIGHT = 6;
  into(g);
  run(g, 3);
  let here = '', until = 0, risen = 0;
  const done = run(g, 200, () => {
    const j = g.deeds.tale, s = j.steps[j.at], key = `${j.at}:${j.run.hit.size}`;
    if (!s) return true;
    const i = s.do === 'dig' ? 0 : g.debt.spots.findIndex((_, k) => !j.run.hit.has(k)), to = g.deeds.spots(j)[i];
    if (!to) return false;
    if (gap(p, to) > 2.2) { p.dest = findPath(g.dungeon, p.x, p.z, to.x, to.z, 0.6).find((q) => gap(q, p) > 0.8) ?? to; return false; }
    p.dest = null;
    if (here !== key) { here = key; until = g.time + FIGHT; }
    if (g.time < until) return false;
    const foes = alive(g);
    assert.ok(foes.every((m) => !m.elite), 'kẻ nằm nhờ không có tinh anh');
    risen = Math.max(risen, foes.length);
    for (const m of foes) slay(g, m);
    if (!j.run.hold && !p.act) g.deeds.use(j, i);
    return false;
  });
  assert.ok(g.monsters.active.every((m) => !m.alive || m.room?.deed), 'có bầy săn kéo tới');
  assert.ok(done && risen >= 4, `xong ${done}, trồi lên ${risen}`);
  assert.equal(g.hurts.filter((h) => !h.foe).length, 0, 'người đi đều chân không được bị vành đốt');
});

test('Món Nợ: đứng ngoài vành thì mất máu, trong vành thì không', async () => {
  const g = await makeGame({ chapter: 'debt', level: 20, deeds });
  into(g);
  const out = { x: g.player.x, z: g.player.z };
  run(g, 1);
  assert.equal(g.hurts.length, 0, 'vừa bước vào phải còn thời gian nhìn quanh');
  assert.ok(run(g, 60, () => g.hurts.length > 0), 'đứng mãi ở cổng mà vành không tới');
  assert.ok(gap(out, g.debt.at) > g.debt.r);
});

test('Món Nợ: gục, bỏ về, hay tải lại ván thì người đã gọi tên vẫn nằm yên, xẻng đã đổ vẫn còn', async () => {
  const g = await makeGame({ chapter: 'debt', level: 20, deeds });
  into(g);
  call(g, 'Hanna');
  perish(g);
  into(g);
  assert.equal(props(g, 'Huyệt của Hanna').length, 0);
  g.zones.enter('town');
  into(g);
  call(g, 'Thầy Corvin');
  const b = await makeGame({ saved: wire(g), deeds });
  assert.deepEqual([...b.deeds.tale.run.hit].sort(), [0, 1]);
  into(b);
  for (const name of NAMES.slice(2)) call(b, name);
  const [small] = props(b, 'Huyệt nhỏ, bia không tên');
  run(b, 0.3);
  press(b, props(b, 'Huyệt nhỏ, bia không tên')[0] ?? small);
  run(b, 0.8);
  const c = await makeGame({ saved: wire(b), deeds });
  assert.deepEqual([c.deeds.tale.at, c.deeds.tale.run.have], [1, 1]);
});

test('bản lưu cũ đang dở chương Món Nợ, chưa hay đã khép một khe, đều đi tiếp được; đã xong thì không bị kéo lại', async () => {
  const old = wire(await makeGame({ chapter: 'debt', level: 20 })); // chương còn chạy theo `aim`
  old.deeds.tale = null;
  const g = await makeGame({ saved: old, deeds });
  into(g);
  assert.equal(g.deeds.step('debt').do, 'use');
  old.story.done = true;
  const b = await makeGame({ saved: old, deeds });
  run(b, 0.6);
  assert.deepEqual([b.story.phase, b.deeds.step('debt'), b.debt.enter()], ['close', null, false]);
  assert.equal(GRAVEYARD.seed, 366, 'đổi hạt giống là dời chỗ huyệt của bản lưu đang dở');
});
