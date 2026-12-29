// CR-001: chơi lại cảnh của chương đã qua từ Sổ Truyện, dừng chơi lại, và thưởng khi chơi lại.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nextStop } from '../src/rpg/guide.js';
import { xpOf } from '../src/rpg/level.js';
import { CHAPTERS } from '../src/rpg/story.js';
import { alive, bossUp, cleared, CLUES, EGG, gap, gateOf, guardAll, is, killBoss, lampOn, LEADER, leaders, lieDown, makeGame, nextWave, perish, press, props, readClue, run, settled, slay, slayAll, smash, startWatch, threeWaves, winWave, wire } from './cr-001-world.js';

const left = (g) => CLUES.filter((name) => props(g, name).length);
const ok = (r, what) => assert.equal(r?.ok, true, `${what ?? 'phải được'}: ${r?.reason}`);
const refused = (r, what) => { assert.equal(r?.ok, false, what); assert.ok(r.reason, `${what}: phải có lý do để báo`); };
/** Thứ của chương và của người chơi mà chơi lại không được đụng tới. */
const purse = (g) => ({ gold: g.player.gold, mats: { ...g.player.mats }, bag: g.player.inventory.bag.filter(Boolean).length, story: g.story.save() });
/** Vòng này hang đã sạch, hoặc đã hạ Mẹ Đầm Lầy, từ trước khi chơi lại. */
const cleanDen = (g) => { g.den.rewarded = true; g.zones.record('den').map.cleared = true; };
const slainBefore = (g) => { g.feats.n['boss:matron'] = 1; g.zones.record('swamp').memo.boss = true; };
const enter = async (g, id) => { g.zones.enter(id); await settled(g); };

test('AC-16, AC-25: chín chương hồi một theo thứ tự cũ, chỉ ba chương đầu đã qua là chơi lại được cảnh', async () => {
  const g = await makeGame({ chapter: 'mire' });
  refused(g.scenes.replay('mire'), 'chương đang dở');
  refused(g.scenes.replay('kiln'), 'chương không có cảnh');
  assert.equal(g.scenes.replaying, null);
  ok(g.scenes.replay('gate'));
  const early = await makeGame({ chapter: 'knock' });
  for (const id of ['knock', 'gate', 'mire']) refused(early.scenes.replay(id), id);
  const over = await makeGame({ chapter: 'end' });
  const ids = ['knock', 'gate', 'mire', 'kiln', 'bells', 'malgrath', 'debt', 'winter', 'sleep'];
  assert.deepEqual(CHAPTERS.slice(0, 9).map((c) => c.id), ids);
  for (const id of ids.slice(3)) refused(over.scenes.replay(id), id);
  for (const id of ids.slice(0, 3)) { ok(over.scenes.replay(id), id); assert.equal(over.scenes.replaying, id); }
});

test('AC-16: chơi lại chương I từ đầu tới cuối, có lời báo, không thưởng chương, chương đang dở không đổi', async () => {
  for (const chapter of ['gate', 'debt', 'end']) {
    const g = await makeGame({ chapter }), before = purse(g);
    ok(g.scenes.replay('knock'), chapter);
    g.zones.enter('wild');
    assert.ok(gap(nextStop(g, 'story').at, props(g, 'Canh cổng')[0]) < 0.1, `${chapter}: việc chính phải chuyển sang cảnh`);
    startWatch(g);
    threeWaves(g);
    const { xp } = g, told = g.notes.length;
    assert.equal(g.scenes.replaying, 'knock');
    lieDown(g);
    run(g, 1);
    assert.equal(g.scenes.replaying, null, chapter);
    assert.ok(g.notes.length > told, `${chapter}: xong phải có lời báo`);
    assert.equal(g.xp, xp, `${chapter}: xong cảnh không được cộng kinh nghiệm`);
    // Vàng và nguyên liệu quái rơi có thể tự bay vào túi, nên so phần của truyện và túi đồ.
    assert.deepEqual([g.story.save(), purse(g).bag], [before.story, before.bag], chapter);
    assert.equal(lampOn(g), false, `${chapter}: xong rồi thì đèn tắt`);
  }
});

test('AC-16: chơi lại lần nữa thì cảnh diễn lại từ đầu', async () => {
  const g = await makeGame({ chapter: 'end' });
  cleanDen(g);
  slainBefore(g);
  for (let i = 0; i < 2; i++) {
    ok(g.scenes.replay('gate'));
    await enter(g, 'den');
    assert.equal(left(g).length, 3, `lần ${i + 1}`);
    for (const name of CLUES) readClue(g, name);
    assert.equal(leaders(g).length, 1);
    slayAll(g);
    assert.equal(g.scenes.replaying, null);
    ok(g.scenes.replay('mire'));
    await enter(g, 'swamp');
    assert.equal(props(g, EGG).length, 3, `lần ${i + 1}`);
    await smash(g, 3);
    killBoss(g);
    assert.equal(g.scenes.replaying, null);
  }
});

test('AC-14, AC-16: làm cảnh thật của ba chương thì mỗi chương trả đúng số cũ một lần, rồi chơi lại cảnh nào cũng từ đầu', async () => {
  const g = await makeGame(), p = g.player;
  guardAll(g);
  run(g, 1);
  // Chỉ đo phần chương trả lúc về kể, không lẫn thứ quái rơi; nghe tiếp chuyện mở chương sau thì không được trả thêm.
  const hear = (gold, xp, mats) => {
    const had = { gold: p.gold, xp: g.xp, mats: { ...p.mats }, bag: p.inventory.bag.filter(Boolean) };
    assert.ok(g.story.hear()?.reward);
    assert.equal(g.story.hear(), null);
    assert.deepEqual([p.gold - had.gold, g.xp - had.xp], [gold, xp]);
    for (const m in p.mats) assert.equal(p.mats[m] - had.mats[m], mats[m] ?? 0, m);
    assert.deepEqual(p.inventory.bag.filter((o) => o && !had.bag.includes(o)).map((o) => o.rarity), [2]);
  };
  hear(120, 60, { bone: 6 });
  assert.equal(g.story.chapter.id, 'gate');
  await enter(g, 'den');
  for (const name of CLUES) readClue(g, name);
  slayAll(g);
  run(g, 1);
  hear(200, 150, { cloth: 8, steel: 4 });
  assert.equal(g.story.chapter.id, 'mire');
  await enter(g, 'swamp');
  await smash(g, 3);
  killBoss(g);
  run(g, 1);
  hear(350, 300, { soul: 3, ruby1: 1 });
  assert.equal(g.story.chapter.id, 'kiln');
  ok(g.scenes.replay('knock'));
  g.zones.enter('wild');
  assert.ok(lampOn(g));
  ok(g.scenes.replay('gate'));
  await enter(g, 'den');
  assert.deepEqual([left(g).length, leaders(g).length, alive(g).length], [3, 0, 0]);
  ok(g.scenes.replay('mire'));
  await enter(g, 'swamp');
  assert.deepEqual([props(g, EGG).length, Boolean(bossUp(g))], [3, false]);
});

test('AC-16: chơi lại chương I khi chương II đang dở thì dấu vết đã chạm còn nguyên', async () => {
  const g = await makeGame({ chapter: 'gate', zone: 'den' });
  readClue(g, CLUES[0]);
  readClue(g, CLUES[1]);
  g.zones.enter('wild');
  run(g, 0.2);
  ok(g.scenes.replay('knock'));
  startWatch(g);
  threeWaves(g);
  lieDown(g);
  run(g, 0.2);
  assert.equal(nextStop(g, 'story').region, 'den', 'việc chính về lại chương II');
  g.zones.enter('den');
  run(g, 0.2);
  assert.deepEqual(left(g), [CLUES[2]]);
  assert.equal(g.story.have, 0);
});

test('AC-17: vòng này đã hạ Mẹ Đầm Lầy thì chơi lại không thêm kinh nghiệm, đồ hay sổ đếm boss', async () => {
  const g = await makeGame({ chapter: 'end' });
  slainBefore(g);
  ok(g.scenes.replay('mire'));
  await enter(g, 'swamp');
  is(bossUp(g), null);
  await smash(g, 3);
  const { xp } = g, drops = g.drops.active.length, before = purse(g), told = g.notes.length;
  killBoss(g);
  await settled(g);
  assert.deepEqual([g.xp, g.drops.active.length, g.feats.n['boss:matron']], [xp, drops, 1]);
  assert.deepEqual(purse(g), before);
  assert.equal(g.scenes.replaying, null);
  assert.ok(g.notes.length > told, 'xong phải có lời báo');
  await enter(g, 'wild');
  await enter(g, 'swamp');
  assert.deepEqual([Boolean(bossUp(g)), props(g, EGG).length], [false, 0], 'xong rồi thì đầm trở lại như trước');
});

test('AC-17: vòng này chưa hạ thì chơi lại vẫn được thưởng boss, đúng một lần', async () => {
  const g = await makeGame({ chapter: 'end' });
  g.feats.n['boss:matron'] = 1; // hạ từ vòng trước
  ok(g.scenes.replay('mire'));
  await enter(g, 'swamp');
  assert.deepEqual([Boolean(bossUp(g)), props(g, EGG).length], [false, 3]);
  await smash(g, 3);
  const { xp } = g, b = bossUp(g), drops = g.drops.active.length;
  killBoss(g);
  assert.equal(g.xp - xp, xpOf(b));
  assert.ok(g.drops.active.some((d) => d.item?.rarity >= 3) && g.drops.active.length > drops);
  assert.deepEqual([g.feats.n['boss:matron'], g.zones.current.memo.boss, g.scenes.replaying], [2, true, null]);
  ok(g.scenes.replay('mire'));
  await settled(g);
  await smash(g, 3);
  const again = g.xp;
  killBoss(g);
  assert.deepEqual([g.xp, g.feats.n['boss:matron']], [again, 2]);
});

test('AC-17, AC-44: chơi lại thì quái thường, nhóm của dấu vết và quái giữ cổng vẫn cho kinh nghiệm và đồ', async () => {
  const pays = (g, m, what) => { const { xp } = g, n = g.looted.length; slay(g, m); assert.deepEqual([g.xp - xp, g.looted.length - n], [xpOf(m), 1], what); };
  const g = await makeGame({ chapter: 'end' });
  g.den.rewarded = true;
  ok(g.scenes.replay('gate'));
  await enter(g, 'den');
  pays(g, alive(g).find((m) => !m.elite), 'quái thường của hang');
  pays(g, readClue(g, CLUES[0])[0], 'nhóm của dấu vết');
  ok(g.scenes.replay('knock'));
  startWatch(g);
  nextWave(g);
  pays(g, alive(g)[0], 'quái giữ cổng');
});

test('AC-17: Khe Nứt dùng chung lệnh thả boss vẫn cộng kinh nghiệm và sổ đếm như cũ', async () => {
  const g = await makeGame({ chapter: 'end' });
  slainBefore(g);
  ok(g.scenes.replay('mire'));
  await enter(g, 'wild');
  let ended = 0;
  const b = await g.bosses.summon('matron', { room: { cx: g.dungeon.start.cx, cz: g.dungeon.start.cz, radius: 9 }, onDeath: () => { ended++; } }), { xp } = g;
  killBoss(g);
  assert.deepEqual([g.xp - xp, g.feats.n['boss:matron'], ended], [xpOf(b), 2, 1]);
  assert.equal(g.scenes.replaying, 'mire', 'boss ở nơi khác không khép được cảnh');
});

test('AC-18: đang chơi lại thì dòng tiến độ và chỗ kế tiếp là của cảnh chơi lại, xong thì về chương đang dở', async () => {
  for (const chapter of ['bells', 'end']) {
    const g = await makeGame({ chapter }), was = nextStop(g, 'story');
    cleanDen(g);
    ok(g.scenes.replay('gate'));
    assert.deepEqual([nextStop(g, 'story').region, g.guide.job], ['den', 'story'], chapter);
    await enter(g, 'den');
    const lines = new Set();
    for (const name of CLUES) { assert.match(g.scenes.line, /\d/); lines.add(g.scenes.line); readClue(g, name); }
    assert.equal(lines.size, 3);
    is(nextStop(g, 'story').at, leaders(g)[0]);
    slayAll(g);
    g.zones.enter('town');
    run(g, 0.5);
    assert.equal(nextStop(g, 'story')?.region, was?.region, chapter);
    assert.equal(g.guide.job, chapter === 'end' ? null : 'story');
  }
});

test('AC-28: dừng chơi lại thì dọn cảnh, việc chính về như trước', async () => {
  const g = await makeGame({ chapter: 'kiln' });
  cleanDen(g);
  const before = g.story.save();
  ok(g.scenes.replay('gate'));
  await enter(g, 'den');
  readClue(g, CLUES[0]);
  assert.ok(alive(g).length > 0);
  ok(g.scenes.stop());
  run(g, 0.5);
  assert.deepEqual([g.scenes.replaying, alive(g).length, left(g).length], [null, 0, 0]);
  assert.equal(nextStop(g, 'story').region, 'ash');
  ok(g.scenes.replay('knock'));
  startWatch(g);
  nextWave(g);
  ok(g.scenes.stop(), 'đang giữ cổng vẫn dừng được');
  run(g, 0.2);
  assert.deepEqual([g.scenes.replaying, alive(g).length, Boolean(g.events.current), lampOn(g)], [null, 0, false, false]);
  assert.deepEqual(g.story.save(), before);
});

test('AC-28: tải lại trang thì bỏ lượt chơi lại', async () => {
  const g = await makeGame({ chapter: 'kiln' });
  ok(g.scenes.replay('mire'));
  await enter(g, 'swamp');
  await smash(g);
  const b = await makeGame({ saved: wire(g) });
  await enter(b, 'swamp');
  assert.deepEqual([b.scenes.replaying, props(b, EGG).length, bossUp(b)?.type, b.story.chapter.id], [null, 0, 'matron', 'kiln']);
});

test('AC-28: mỗi lúc chỉ chơi lại một cảnh, bấm cảnh khác thì thay', async () => {
  const g = await makeGame({ chapter: 'end' });
  cleanDen(g);
  slainBefore(g);
  ok(g.scenes.replay('gate'));
  await enter(g, 'den');
  readClue(g, CLUES[0]);
  ok(g.scenes.replay('mire'));
  run(g, 0.2);
  assert.deepEqual([g.scenes.replaying, left(g).length, alive(g).length], ['mire', 0, 0]);
  await enter(g, 'swamp');
  await smash(g, 3);
  assert.ok(bossUp(g));
  ok(g.scenes.replay('knock'));
  await settled(g);
  assert.deepEqual([Boolean(bossUp(g)), props(g, EGG).length], [false, 0], 'vòng này bà đã bị hạ thì bãi lại trống');
  g.zones.enter('wild');
  assert.ok(lampOn(g));
});

test('AC-34: hang đã sạch thì chơi lại chỉ có nhóm của ba dấu vết và người dẫn đầu, vừa bấm chưa tính là xong', async () => {
  const g = await makeGame({ chapter: 'end', zone: 'wild' });
  cleanDen(g);
  const { points } = g.player.tree;
  ok(g.scenes.replay('gate'));
  await enter(g, 'den');
  run(g, 2);
  assert.deepEqual([alive(g).length, g.scenes.replaying], [0, 'gate']);
  const packs = CLUES.map((name) => readClue(g, name));
  assert.deepEqual(packs.map((l) => l.filter((m) => m.name !== LEADER).length), [4, 4, 4]);
  slayAll(g, (m) => m.name !== LEADER);
  assert.equal(g.scenes.replaying, 'gate', 'còn người dẫn đầu thì chưa xong');
  slayAll(g);
  assert.deepEqual([g.scenes.replaying, cleared(g), g.player.tree.points], [null, true, points]);
});

test('AC-34: hang chưa sạch thì quái thường còn nguyên, xong cảnh cũng là lúc hang được tính sạch', async () => {
  const g = await makeGame({ chapter: 'end' });
  g.den.rewarded = true;
  const { points } = g.player.tree;
  ok(g.scenes.replay('gate'));
  await enter(g, 'den');
  assert.ok(alive(g).length > 20);
  for (const name of CLUES) readClue(g, name);
  slay(g, leaders(g)[0]);
  run(g, 0.2);
  assert.deepEqual([g.scenes.replaying, cleared(g)], ['gate', false]);
  slayAll(g);
  assert.deepEqual([g.scenes.replaying, cleared(g), g.player.tree.points], [null, true, points]);
});

test('AC-34: dừng hoặc thay cảnh mà hang không còn con nào thì hang được tính sạch ngay, đứng trong hay ngoài hang', async () => {
  const quit = { 'bấm dừng': (g) => g.scenes.stop(), 'thay bằng chương khác': (g) => g.scenes.replay('knock') };
  for (const [how, go] of Object.entries(quit)) for (const outside of [false, true]) {
    const g = await makeGame({ chapter: 'end' }), what = `${how}, ${outside ? 'ngoài' : 'trong'} hang`;
    g.den.rewarded = true;
    ok(g.scenes.replay('gate'));
    await enter(g, 'den');
    slayAll(g);
    run(g, 0.5);
    readClue(g, CLUES[0]);
    assert.deepEqual([alive(g).length, cleared(g)], [4, false], what);
    if (outside) { g.zones.enter('wild', 'gate'); run(g, 0.2); }
    ok(go(g), what);
    run(g, 0.2);
    assert.equal(cleared(g), true, what);
    g.zones.enter('den');
    assert.equal(alive(g).length, 0, what);
  }
});

test('AC-34: ra khỏi hang rồi mới dừng mà hang còn quái thường thì hang chưa sạch', async () => {
  const g = await makeGame({ chapter: 'end' });
  g.den.rewarded = true;
  ok(g.scenes.replay('gate'));
  await enter(g, 'den');
  const many = alive(g).length;
  readClue(g, CLUES[0]);
  g.zones.enter('wild', 'gate');
  run(g, 0.2);
  ok(g.scenes.stop());
  run(g, 0.2);
  assert.equal(cleared(g), false);
  g.zones.enter('den');
  run(g, 0.2);
  assert.deepEqual([alive(g).length, left(g).length, cleared(g)], [many, 0, false]);
});

test('AC-34: dừng khi hang còn quái thường thì hang chưa sạch, dọn nốt là sạch như cũ', async () => {
  const g = await makeGame({ chapter: 'end' });
  g.den.rewarded = true;
  ok(g.scenes.replay('gate'));
  await enter(g, 'den');
  const pack = new Set(alive(g)), group = readClue(g, CLUES[0]);
  ok(g.scenes.stop());
  run(g, 0.2);
  assert.equal(cleared(g), false);
  assert.ok(group.every((m) => !m.alive), 'nhóm của cảnh phải tan');
  assert.ok(alive(g).length === pack.size && alive(g).every((m) => pack.has(m)), 'quái thường còn nguyên');
  slayAll(g);
  assert.equal(cleared(g), true);
});

test('AC-35: đang đấu boss thì không chơi lại, không dừng được', async () => {
  const g = await makeGame({ chapter: 'end' });
  ok(g.scenes.replay('mire'));
  await enter(g, 'swamp');
  await smash(g, 3);
  const b = bossUp(g);
  g.player.place(b.homeX + 5, b.homeZ);
  run(g, 1);
  is(g.activeBoss, b);
  refused(g.scenes.replay('knock'), 'chơi lại');
  refused(g.scenes.stop(), 'dừng');
  assert.deepEqual([g.scenes.replaying, g.activeBoss === b], ['mire', true]);
});

test('AC-35: đang có sự kiện, Đêm Huyết Nguyệt hoặc đang giữ cổng thì không chơi lại được', async () => {
  const busy = {
    'rương nguyền rủa': (g) => g.events.start('chest'), 'bầy tràn': (g) => g.events.start('horde'), 'Đêm Huyết Nguyệt': (g) => g.moon.start(),
    'đang giữ cổng': (g) => { ok(g.scenes.replay('knock')); startWatch(g); },
  };
  for (const [what, begin] of Object.entries(busy)) {
    const g = await makeGame({ chapter: 'end', level: 9, zone: 'wild' });
    begin(g);
    const event = g.events.current, was = g.scenes.replaying;
    assert.ok(event, what);
    refused(g.scenes.replay('gate'), what);
    assert.deepEqual([g.scenes.replaying, g.events.current === event], [was, true], what);
  }
});

test('AC-35: dừng hoặc thay cảnh chương III khi đứng ở Đầm Lầy mà vòng này chưa hạ thì Mẹ Đầm Lầy có mặt ngay', async () => {
  const quit = { 'bấm dừng': (g) => g.scenes.stop(), 'thay bằng chương khác': (g) => g.scenes.replay('gate') };
  for (const [how, go] of Object.entries(quit)) for (const n of [0, 2, 3]) {
    const g = await makeGame({ chapter: 'end', zone: 'swamp' }), what = `${how}, đã dập ${n} ổ`;
    await settled(g);
    assert.ok(bossUp(g), 'chưa chơi lại thì bà ở bãi như cũ');
    ok(g.scenes.replay('mire'));
    await settled(g);
    is(bossUp(g), null, 'bấm chơi lại ngay ở Đầm Lầy thì bà phải ẩn đi');
    await smash(g, n);
    ok(go(g), what);
    await settled(g);
    assert.equal(bossUp(g)?.type, 'matron', what);
    assert.equal(props(g, EGG).length, 0, what);
    const { xp } = g;
    killBoss(g);
    assert.ok(g.xp > xp, `${what}: thưởng như thường`);
  }
});

test('AC-30: đang ở chương khác hoặc chưa nghe kể thì Đầm Lầy có boss và không có ổ trứng, chơi lại hoặc nghe kể xong thì ngược lại', async () => {
  const start = { 'chương khác': [{ chapter: 'winter' }, (g) => ok(g.scenes.replay('mire'))], 'chưa nghe kể': [{ chapter: 'mire', met: false }, (g) => assert.equal(g.story.hear(), null)] };
  for (const [what, [more, begin]] of Object.entries(start)) {
    const g = await makeGame(more);
    await enter(g, 'swamp');
    assert.deepEqual([props(g, EGG).length, Boolean(bossUp(g))], [0, true], what);
    await enter(g, 'town');
    begin(g);
    await enter(g, 'swamp');
    assert.deepEqual([props(g, EGG).length, Boolean(bossUp(g))], [3, false], what);
  }
});

test('AC-11, AC-12: chơi lại mà chết giữa chừng thì theo đúng luật của lần làm chính', async () => {
  const g = await makeGame({ chapter: 'end' });
  cleanDen(g);
  ok(g.scenes.replay('knock'));
  startWatch(g);
  nextWave(g);
  winWave(g);
  perish(g);
  assert.equal(g.scenes.replaying, 'knock', 'chết không làm mất lượt chơi lại');
  startWatch(g);
  threeWaves(g);
  assert.equal(g.scenes.replaying, 'knock', 'phải đủ ba đợt từ đầu');
  lieDown(g);
  ok(g.scenes.replay('gate'));
  await enter(g, 'den');
  readClue(g, CLUES[0]);
  perish(g);
  g.zones.enter('wild');
  g.zones.enter('den', 'gate');
  run(g, 0.2);
  assert.equal(left(g).length, 2);
});

test('AC-37: bấm chơi lại thì việc theo dõi chuyển sang cảnh dù trước đó theo dõi nhiệm vụ phụ', async () => {
  for (const chapter of ['kiln', 'end']) {
    const g = await makeGame({ chapter });
    g.quests.active = [{ id: 77, npc: 'smith', kind: 'kill', type: null, goal: 9, have: 0, done: false }];
    g.guide.id = 77;
    assert.equal(g.guide.job.id, 77);
    ok(g.scenes.replay('mire'));
    assert.equal(g.guide.job, 'story', chapter);
    g.guide.think();
    assert.equal(g.guide.stop.region, 'swamp', chapter);
  }
});

test('AC-43: chơi lại thì người dẫn đầu không cho kinh nghiệm, đồ hay vàng; con quái dùng lại sau đó cho như thường', async () => {
  const g = await makeGame({ chapter: 'end' });
  cleanDen(g);
  ok(g.scenes.replay('gate'));
  await enter(g, 'den');
  for (const name of CLUES) readClue(g, name);
  const [boss] = leaders(g), { xp } = g, n = g.looted.length, drops = g.drops.active.length;
  slay(g, boss);
  assert.deepEqual([g.xp, g.looted.length, g.drops.active.length], [xp, n, drops]);
  slayAll(g);
  run(g, 4); // xác về kho
  const room = { left: 0, casters: 0, pack: 'swarm' }, knights = Array.from({ length: 4 }, () => g.monsters.spawn('knight', g.player.x + 4, g.player.z, room, 1, { elite: true }));
  assert.ok(knights.includes(boss), 'con quái cũ phải được dùng lại để thử');
  const from = g.xp, looted = g.looted.length;
  slay(g, boss);
  assert.deepEqual([g.xp - from, g.looted.length - looted], [xpOf(boss), 1]);
});

test('AC-45: chơi lại chương I thì cổng thành cũng khóa trong lúc canh, bấm dừng thì mở lại', async () => {
  const g = await makeGame({ chapter: 'end' });
  ok(g.scenes.replay('knock'));
  startWatch(g);
  run(g, 1);
  const gate = gateOf(g);
  press(g, gate);
  assert.equal(g.zones.id, 'wild');
  ok(g.scenes.stop());
  run(g, 0.2);
  press(g, gate);
  assert.equal(g.zones.id, 'town');
});
