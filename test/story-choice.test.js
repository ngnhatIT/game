import assert from 'node:assert/strict';
import test from 'node:test';
import { CHAPTER_STEPS } from '../src/rpg/story2.js';
import { alive, chapterAt, gap, makeGame, press, props, run, slay, wire } from './cr-001-world.js';

const deeds = { deeds: [], chapters: CHAPTER_STEPS };
const indexOf = (id, kind) => CHAPTER_STEPS[id].findIndex((s) => s.do === kind);
const cull = (g) => { for (const m of alive(g)) if (m !== g.activeBoss) slay(g, m); };
const read = (g) => { for (let i = 0; i < 9 && g.closeTale; i++) { g.closeTale(); run(g, 0.1); } };
/** Ván ở chương `id`, đang làm bước `at`, đứng đúng vùng. `choice`: phán quyết đã lưu; `half`: phần dở dang của bản lưu. */
async function on(id, at, { choice = 'keeper', done = [], picks = {}, half } = {}) {
  const old = wire(await makeGame({ chapter: id, level: 25 }));
  old.story.choice = choice;
  old.deeds = { jobs: [], tale: [id, at, ...(half ? [half] : [])], done, choice: picks };
  const g = await makeGame({ saved: old, deeds: { ...deeds, deeds: done.map((d) => ({ id: d, name: d, steps: [] })) } });
  assert.deepEqual([g.story.at, g.deeds.tale.at, g.story.choice], [chapterAt(id), at, choice]);
  g.zones.enter(CHAPTER_STEPS[id][at].region);
  run(g, 0.2);
  return g;
}
const MOOR = indexOf('crossing', 'moor');
/** Buộc dây chùng nhất trong những dây được giao tới khi `until`. */
const tie = (g, mine, until) => run(g, 200, () => {
  const { held, tale } = g.deeds;
  cull(g);
  if (held && !tale.run.hold) {
    const i = mine.reduce((a, b) => (held.ropes[b].t < held.ropes[a].t ? b : a)), o = props(g, 'Cọc buộc đò').find((t) => gap(t, held.ropes[i]) < 0.1);
    if (o && g.deeds.ready(tale, i)) { g.player.place(o.x + 1, o.z); o.use(); }
  }
  return until();
});

test('Sang Sông, đã treo chuông: phố giữ sợi đầu, người chơi lo hai sợi là đò vào; quái dồn vào chỗ phố đứng', async () => {
  const g = await on('crossing', MOOR, { choice: 'bell' });
  press(g, props(g, 'Cọc buộc đò')[1]);
  assert.equal(g.deeds.held.ropes[0].t, 1, 'dây của phố căng sẵn');
  run(g, 14, () => { cull(g); });
  assert.equal(g.deeds.held.ropes[0].t, 1, 'không ai cắn thì phố giữ được mãi');
  const posts = [0, 0, 0], seen = new Set();
  assert.ok(tie(g, [1, 2], () => { for (const m of g.deeds.foes()) if (!seen.has(m)) { seen.add(m); posts[m.post]++; } return g.deeds.tale.at > MOOR; }), 'hai sợi còn lại đủ kéo đò vào');
  assert.ok(g.says.some((s) => s.name === 'Gorrim') && g.says.some((s) => s.name === 'Selvane'));
});

test('Sang Sông, giữ kín: ba sợi đều của người chơi, chỉ có Malgrath lên tiếng, bầy thưa hơn', async () => {
  const g = await on('crossing', MOOR);
  press(g, props(g, 'Cọc buộc đò')[0]);
  assert.deepEqual(g.deeds.held.ropes.map((o) => o.t), [0, 0, 0]);
  assert.ok(tie(g, [0, 1, 2], () => g.deeds.tale.at > MOOR));
  assert.deepEqual([...new Set(g.says.map((s) => s.name).filter(Boolean))], ['Malgrath']);
  assert.ok(g.deeds.tale.steps[MOOR].size < (await on('crossing', MOOR, { choice: 'bell' })).deeds.tale.steps[MOOR].size);
});

test('bản lưu chưa từng có phán quyết vẫn chơi Hồi Hai như ngả giữ kín, và không bị ghi hộ lựa chọn', async () => {
  const g = await on('crossing', MOOR, { choice: null });
  assert.ok(!g.deeds.tale.steps[MOOR].crew);
  assert.equal(wire(g).story.choice, null);
});

test('phán quyết được nhắc bằng lời khác nhau ở ít nhất ba chương của Hồi Hai', () => {
  const said = ['coins', 'shoe', 'seat', 'crossing'].filter((id) => CHAPTER_STEPS[id].some((s) => s.turn?.[0] === 'verdict'));
  assert.ok(said.length >= 3);
  for (const id of said) for (const s of CHAPTER_STEPS[id]) if (s.turn) for (const key of ['lines', 'say', 'calls']) if (s.turn[1].bell[key]) assert.notDeepEqual(s.turn[1].bell[key], s[key], id);
});

test('cảnh tiễn: ai ra bến là do việc phụ đã khép thế nào, lời của họ đọc cùng lúc nhìn vào lòng đò', async () => {
  const LAST = CHAPTER_STEPS.crossing.length - 1, go = async (done, picks) => {
    const g = await on('crossing', LAST, { done, picks }), at = g.deeds.spots(g.deeds.tale)[0];
    run(g, 0.3);
    const folk = g.zones.current.site.targets.filter((o) => ['ansel', 'tobin', 'wulf', 'pell'].includes(o.id)).map((o) => o.id);
    g.player.place(at.x, at.z);
    run(g, 0.3);
    return { folk, tale: g.tales.at(-1) };
  };
  const none = await go([], {}), all = await go(['fifteenth', 'readnames', 'relief', 'rings'], { relief: 'came', rings: 'give' }), some = await go(['relief', 'rings'], { relief: 'none', rings: 'bury' });
  assert.deepEqual(none.folk, []);
  assert.deepEqual(all.folk, ['ansel', 'tobin', 'wulf', 'pell']);
  assert.equal(all.tale.length, none.tale.length + 4);
  assert.ok(all.tale.length <= 7);
  assert.deepEqual(some.folk, ['pell'], 'Wulf còn gác thì không xuống được');
  assert.ok(some.tale.some((t) => /Wulf còn gác/.test(t)));
});

test('Hi Vọng: đóng đủ ba cửa trong giờ thì qua; chậm quá thì nước đẩy bung, làm lại từ đầu', async () => {
  const AT = 1, g = await on('hope', AT), door = () => props(g, 'Cửa ngăn nước');
  const shut = () => { press(g, door()[0]); const n = g.deeds.tale.run.hit.size; assert.ok(run(g, 4, () => { cull(g); return g.deeds.tale.at > AT || g.deeds.tale.run.hit.size > n; })); };
  shut();
  run(g, 0.1);
  assert.match(g.deeds.line('hope'), /1\/3, còn \d+ giây/);
  assert.equal(g.says.at(-1).name, 'Bà Cụ Nằm Mạn');
  run(g, 61, () => { cull(g); });
  assert.deepEqual([g.deeds.tale.run.hit.size, door().length], [0, 3]);
  shut(); shut(); shut();
  assert.ok(run(g, 1, () => g.deeds.tale.at > AT));
});

test('Bến Đò: sờ nhầm đèn có khách thì bị đuổi, tìm đúng ngọn không cháy là qua ngay', async () => {
  const AT = 1, g = await on('seat', AT), [first] = props(g, 'Đèn giấy');
  press(g, first);
  run(g, 0.2);
  read(g);
  assert.ok(alive(g).length > 0, 'khách nổi giận');
  assert.equal(g.deeds.tale.at, AT);
  cull(g);
  const [unlit] = g.deeds.spots(g.deeds.tale).slice(2, 3);
  press(g, props(g, 'Đèn giấy').find((o) => gap(o, unlit) < 0.1));
  read(g);
  assert.ok(run(g, 1, () => g.deeds.tale.at > AT));
  assert.match(g.tales.at(-1)[0], /Ngươi nhận ra tên mình/);
});

test('bản lưu cũ dở giữa bốn bước đã đổi kiểu vẫn chơi hết bước ấy', async () => {
  const half = { hit: [0, 1], have: 0, wave: 0 };
  for (const [id, at] of [['coins', 1], ['hope', 1], ['seat', 1]]) {
    const g = await on(id, at, { half });
    const ok = () => run(g, 240, () => {
      const j = g.deeds.tale, s = j.steps[j.at], here = g.zones.current.site.targets.find((t) => t.kind === 'deed');
      if (j.at > at) return true;
      if (s.do === 'gather') {
        for (const m of alive(g)) slay(g, m);
        while (j.at === at && j.run.have < s.n) g.deeds.collect(`deed:${id}`);
      }
      if (s.do === 'use' && !j.run.hold && here) { g.player.place(here.x + 1, here.z); here.use(); }
      return false;
    });
    assert.ok(ok() || (read(g), ok()) || (read(g), ok()) || (read(g), ok()), `${id} kẹt ở ${g.deeds.line(id)}`);
  }
  // Chương Malgrath xuống hầm, ván thử không dựng hầm: chỉ xem bước đọc bia cũ mở ra thành cuộc chặn đường, chưa ai bị hạ.
  const old = wire(await makeGame({ chapter: 'malgrath', level: 25 }));
  old.deeds = { jobs: [], tale: ['malgrath', 1, { hit: [0], have: 0, wave: 0 }], done: [], choice: {} };
  const g = await makeGame({ saved: old, deeds });
  run(g, 0.2);
  assert.deepEqual([g.deeds.tale.at, g.deeds.step('malgrath').do], [1, 'slay']);
});
