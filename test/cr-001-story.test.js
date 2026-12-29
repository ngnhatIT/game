// CR-001: lời thoại, thưởng chương, bản lưu cũ và mới.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hero } from '../src/classes/index.js';
import { SaveSlot } from '../src/core/save.js';
import { ORIGINS } from '../src/rpg/origins.js';
import { CHAPTERS } from '../src/rpg/story.js';
import { alive, bossUp, chapterAt, CLUES, EGG, guardAll, killBoss, lampOn, leaders, makeGame, nextWave, winWave, props, readClue, run, settled, slay, slayAll, smash, startWatch, wire } from './cr-001-world.js';

const text = (lines) => lines.map((l) => (Array.isArray(l) ? l[1] : l));
const spoken = (g) => g.says.filter((s) => s.text).map((s) => s.text);
const left = (g) => CLUES.filter((name) => props(g, name).length);
const OPEN = 'Ta không mở. Đêm nay ra cổng đứng canh giúp ta, đừng để chúng gõ bung cả chốt. Nếu thấy bà, cứ để bà gõ.';
const CLOSE = 'Đêm nay chỉ còn một tiếng gõ. Ta nhận ra tay bà. Ta thắp đèn rồi.';

test('giữ như cũ: thưởng của ba chương giữ đúng số cũ và mỗi chương chỉ trả một lần', async () => {
  const want = { knock: [120, 60, { bone: 6 }], gate: [200, 150, { cloth: 8, steel: 4 }], mire: [350, 300, { soul: 3, ruby1: 1 }] };
  for (const [id, [gold, xp, mats]] of Object.entries(want)) {
    const g = await makeGame({ chapter: id, need: false }), p = g.player, had = { ...p.mats };
    assert.equal(g.story.hear(), null);
    assert.deepEqual([p.gold, g.xp], [0, 0], `${id}: chưa xong thì chưa trả`);
    g.story.done = true;
    const { reward } = g.story.hear();
    assert.deepEqual([p.gold, g.xp, reward.item], [gold, xp, 2], id);
    for (const m in p.mats) assert.equal(p.mats[m] - (had[m] ?? 0), mats[m] ?? 0, `${id}: ${m}`);
    const bag = p.inventory.bag.filter(Boolean);
    assert.deepEqual(bag.map((o) => o.rarity), [2], id);
    g.story.hear();
    run(g, 1);
    assert.deepEqual([p.gold, g.xp, p.inventory.bag.filter(Boolean).length], [gold, xp, 1], `${id}: không trả lần hai`);
  }
});

test('giữ như cũ: bản lưu ở chương IV vẫn ở chương IV với đủ vàng, đồ, mảnh thư; số phiên bản không đổi', async () => {
  const a = await makeGame({ chapter: 'kiln', need: false, level: 12 });
  Object.assign(a.player, { gold: 777 });
  a.player.mats.soul = 5;
  a.story.take('diary1');
  a.story.take('gate2');
  a.player.inventory.bag[0] = { slot: 'ring', name: 'Nhẫn thử', rarity: 2, stats: {} };
  const old = wire(a);
  assert.equal(old.v, 1);
  // Bản lưu ghi trước CR-001 chỉ có đúng các trường này của truyện.
  old.story = Object.fromEntries(['at', 'met', 'done', 'from', 'known', 'choice', 'pages', 'buried'].map((k) => [k, old.story[k]]));
  const raw = JSON.stringify(old), slot = new SaveSlot({ getItem: () => raw, setItem() {}, removeItem() { assert.fail('không được xóa bản lưu'); } });
  assert.ok(slot.data && !slot.broken);
  const b = await makeGame({ need: false, saved: slot.data });
  run(b, 1);
  assert.deepEqual([b.story.at, b.story.met, b.story.phase, b.player.gold, b.player.mats.soul, b.player.level], [3, true, 'quest', 777, 5, 12]);
  assert.deepEqual([b.story.pages, b.player.inventory.bag[0].name], [['diary1', 'gate2'], 'Nhẫn thử']);
  assert.deepEqual(wire(b).story, wire(a).story);
});

test('AC-15: giữ cổng xong thì bản lưu nhớ, thêm đúng một trường có hay không', async () => {
  const a = await makeGame();
  assert.equal(a.story.save().guarded, false);
  guardAll(a);
  const saved = wire(a);
  assert.deepEqual([saved.v, saved.story.guarded], [1, true]);
  assert.deepEqual(Object.keys(saved.story).sort(), ['at', 'buried', 'choice', 'done', 'fate', 'from', 'guarded', 'known', 'met', 'pages']);
  const b = await makeGame({ saved });
  assert.equal(b.story.have, 1);
  for (const junk of [undefined, null, 0]) { b.story.load({ ...saved.story, guarded: junk }); assert.equal(b.story.have, 0, String(junk)); }
});

test('AC-19: bản lưu dở chương I đã diệt 15 quái mà chưa xong thì phải giữ cổng, đã xong việc thì nhận thưởng ngay', async () => {
  const a = await makeGame({ level: 3 });
  a.feats.n.kills = 15;
  const saved = wire(a);
  delete saved.story.guarded;
  const b = await makeGame({ saved });
  run(b, 1);
  b.feats.n.kills = 25;
  b.player.level = 6;
  run(b, 1);
  assert.deepEqual([b.story.chapter.id, b.story.phase], ['knock', 'quest']);
  b.player.level = 3;
  guardAll(b);
  run(b, 1);
  assert.equal(b.story.phase, 'close');
  const c = await makeGame({ saved: { ...saved, story: { ...saved.story, done: true } } });
  c.zones.enter('wild');
  run(c, 1);
  assert.deepEqual([lampOn(c), c.story.phase], [false, 'close'], 'chỉ còn về kể thì không phải canh');
  assert.equal(c.story.hear().chapter.id, 'knock');
  assert.equal(c.player.gold, 120);
});

test('giữ như cũ: bản lưu đã xong việc, chờ về kể, thì gặp người kể nhận thưởng ngay', async () => {
  for (const id of ['knock', 'gate', 'mire']) {
    const a = await makeGame({ chapter: id, need: false });
    a.story.done = true;
    const saved = wire(a);
    delete saved.story.guarded;
    const b = await makeGame({ need: false, saved }), c = CHAPTERS[chapterAt(id)];
    run(b, 1);
    assert.equal(b.story.phase, 'close', id);
    assert.equal(b.story.hear().chapter, c);
    assert.deepEqual([b.player.gold, b.story.at], [c.reward.gold, chapterAt(id) + 1]);
  }
});

test('giữ như cũ: dọn hang hay hạ Mẹ Đầm Lầy trước khi nghe chuyện thì nghe xong là chương đã xong', async () => {
  const early = {
    gate: async (g) => { g.zones.enter('den'); slayAll(g); assert.equal(g.den.rewarded, true); },
    mire: async (g) => { g.zones.enter('swamp'); await settled(g); killBoss(g); },
  };
  for (const [id, deed] of Object.entries(early)) {
    const g = await makeGame({ chapter: id, met: false, need: false });
    await deed(g);
    g.zones.enter('town');
    run(g, 1);
    assert.equal(g.story.phase, 'close', id);
    const over = g.story.hear();
    assert.deepEqual([over?.chapter.id, Boolean(over?.reward)], [id, true]);
  }
});

test('AC-20: dọn hang hay hạ Mẹ Đầm Lầy trước khi nghe chuyện thì nghe xong không có cảnh, sau này vẫn chơi lại được', async () => {
  const g = await makeGame({ chapter: 'gate', met: false, zone: 'den' });
  slayAll(g);
  assert.equal(g.story.hear(), null);
  run(g, 1);
  assert.deepEqual([left(g).length, g.story.phase], [0, 'close']);
  g.story.hear();
  assert.equal(g.scenes.replay('gate').ok, true);
  assert.equal(left(g).length, 3);
  const m = await makeGame({ chapter: 'mire', met: false, zone: 'swamp' });
  await settled(m);
  killBoss(m);
  assert.equal(m.story.hear(), null);
  run(m, 1);
  assert.deepEqual([props(m, EGG).length, m.story.have, m.story.phase], [0, 1, 'close']);
  m.story.hear();
  assert.equal(m.scenes.replay('mire').ok, true);
  await settled(m);
  assert.equal(props(m, EGG).length, 3);
});

test('AC-21: bản lưu có trước cốt truyện vào chương II thì gặp cảnh trong hang, chưa đủ cấp 4 hay 20 quái thì gặp đèn canh', async () => {
  for (const [level, kills, id] of [[4, 0, 'gate'], [1, 20, 'gate'], [3, 19, 'knock']]) {
    const a = await makeGame({ level }), what = `cấp ${level}, ${kills} quái`;
    a.feats.n.kills = kills;
    const saved = wire(a);
    delete saved.story;
    const b = await makeGame({ saved });
    assert.deepEqual([b.story.chapter.id, b.story.phase], [id, 'open'], what);
    b.story.hear();
    b.zones.enter('wild');
    assert.equal(lampOn(b), id === 'knock', what);
    b.zones.enter('den', 'gate');
    assert.equal(left(b).length, id === 'gate' ? 3 : 0, what);
    assert.deepEqual([b.story.phase, b.story.have], ['quest', 0], what);
  }
});

test('giữ như cũ: bản lưu có trước cốt truyện, cấp 4 trở lên hoặc đã diệt từ 20 quái, thì vào thẳng chương II', async () => {
  for (const [level, kills, id] of [[4, 0, 'gate'], [12, 300, 'gate'], [1, 20, 'gate'], [3, 19, 'knock'], [1, 0, 'knock']]) {
    const a = await makeGame({ level, need: false });
    a.feats.n.kills = kills;
    const saved = wire(a);
    delete saved.story;
    const b = await makeGame({ need: false, saved });
    assert.deepEqual([b.story.chapter.id, b.story.phase, b.player.gold], [id, 'open', 0], `cấp ${level}, ${kills} quái`);
  }
});

test('AC-22, AC-38: ba câu ở ổ trứng đúng nguyên văn, kể ở ngôi thứ ba về đứa trẻ không khóc', async () => {
  const g = await makeGame({ chapter: 'mire', zone: 'swamp' });
  await smash(g, 3);
  const said = spoken(g);
  assert.deepEqual([...said].sort(), [
    'Có một đứa ra đời mà không khóc. Ta vỗ ba cái, vẫn im.',
    'Đứa không khóc ấy, ta đợi. Tới lúc đặt xuống nó mới chịu cất tiếng.',
    'Mùa dịch, đứa không khóc được cái hòm cuối cùng. Ta vỗ ba cái nữa. Nó vẫn im.',
  ].sort());
  for (const line of said) {
    assert.match(line, /không khóc/);
    assert.doesNotMatch(` ${line.toLowerCase()} `, /[^\p{L}](ngươi|con)[^\p{L}]/u);
  }
  assert.ok(bossUp(g));
});

test('AC-24, AC-38: lời Gorrim ở chương I đúng nguyên văn mới, không còn «hai mươi», ký ức giữ nguyên', () => {
  const c = CHAPTERS[0];
  for (const line of [...text(c.open), ...text(c.close), c.hush.smith]) assert.doesNotMatch(line, /hai mươi/i);
  assert.deepEqual(text(c.open), ['Đứng xa lò ra. Lửa này để rèn, không để sưởi cho kẻ nói chuyện với xác.', 'Đêm qua mẹ ta về gõ cửa. Ta chôn bà mười một năm rồi. Bà hỏi sao ta chưa thắp đèn.', OPEN]);
  assert.deepEqual(text(c.close), [CLOSE, 'Tay ngươi. Vết hằn đó. Ai buộc dây cho ngươi?', 'Thôi, đừng trả lời. Selvane đang cần một người không sợ hang tối.']);
  assert.equal(c.hush.smith, 'Đứng gần cổng thôi. Nghe gõ thì đếm, ta cũng đang đếm.');
  assert.deepEqual(c.memory, [
    'Tối. Mùi gỗ mới, mùi vôi. Trần thấp đến mức ngươi không ngồi dậy được.',
    'Một sợi dây buộc quanh ngón trỏ, chạy lên một lỗ nhỏ trên nắp gỗ.',
    'Sợi dây giật một cái. Ở rất xa bên trên, có tiếng chuông.',
  ]);
});

test('AC-24: bốn lớp có câu riêng thì câu riêng vẫn đứng đúng chỗ', async () => {
  const { story } = await makeGame({ need: false }), c = CHAPTERS[0];
  try {
    for (const id of ['barbarian', 'sorceress', 'paladin', 'amazon']) {
      hero.id = id;
      const own = ORIGINS[id].weave.knock, { open, close } = story.telling(c);
      assert.deepEqual(text(open), [own.greet[1], 'Đêm qua mẹ ta về gõ cửa. Ta chôn bà mười một năm rồi. Bà hỏi sao ta chưa thắp đèn.', OPEN], id);
      assert.deepEqual(text(close), [CLOSE, 'Tay ngươi. Vết hằn đó. Ai buộc dây cho ngươi?', own.close[2][1], 'Thôi, đừng trả lời. Selvane đang cần một người không sợ hang tối.'], id);
    }
  } finally { hero.id = 'necromancer'; }
});

test('giữ như cũ: chín chương hồi một, đúng thứ tự cũ', () => {
  assert.deepEqual(CHAPTERS.slice(0, 9).map((c) => c.id), ['knock', 'gate', 'mire', 'kiln', 'bells', 'malgrath', 'debt', 'winter', 'sleep']);
});

test('AC-31 (đổi theo Hồi Hai): lưu rồi nạp lại giữa cảnh thì làm tiếp, không mất vật đã chạm và đợt đã qua', async () => {
  const den = await makeGame({ chapter: 'gate' }), blank = wire(den);
  assert.ok(!('scenes' in blank), 'chưa động vào cảnh thì bản lưu y như cũ');
  den.zones.enter('den');
  readClue(den, CLUES[0]);
  readClue(den, CLUES[1]);
  const mid = wire(den);
  assert.deepEqual([mid.story, mid.den, mid.memos], [blank.story, blank.den, blank.memos]);
  const again = await makeGame({ saved: mid });
  again.zones.enter('den');
  assert.equal(left(again).length, 1);
  const mire = await makeGame({ chapter: 'mire', zone: 'swamp' });
  await smash(mire, 2);
  const swamp = await makeGame({ saved: wire(mire) });
  swamp.zones.enter('swamp');
  await settled(swamp);
  assert.deepEqual([props(swamp, EGG).length, Boolean(bossUp(swamp))], [1, false]);
  const gate = await makeGame({ zone: 'wild' }), idle = wire(gate).story;
  startWatch(gate);
  nextWave(gate);
  winWave(gate);
  nextWave(gate);
  const saved = wire(gate);
  assert.deepEqual([saved.story, saved.scenes], [idle, { id: 'knock', wave: 2 }]);
  const back = await makeGame({ saved });
  back.zones.enter('wild');
  assert.equal(back.scenes.run, null);
  startWatch(back);
  assert.equal(back.scenes.run.wave, 2);
  back.scenes.drop();
  startWatch(back);
  assert.equal(back.scenes.run.wave, 1, 'tự bỏ canh thì vẫn từ đầu');
  for (const junk of [null, 5, { id: 'mire', hit: 'x' }, { id: 'gate', hit: [9, -1] }, { id: 'constructor', hit: [1] }]) (await makeGame({ saved: { ...mid, scenes: junk } })).zones.enter('den');
});

test('AC-38: câu của mẹ Gorrim, ba câu kể ở hang và câu cuối của người dẫn đầu đúng nguyên văn; câu của bà tự tắt', async () => {
  const g = await makeGame();
  guardAll(g);
  const line = g.says.find((s) => s.text);
  assert.equal(line.text, 'Gorrim. Lò còn đỏ, vậy là con còn thức. Khuya rồi, mẹ về ngủ đây.');
  run(g, 10);
  assert.equal(g.shown, null);
  const off = g.says.find((s) => !s.text && s.at > line.at), keep = 1.5 + 0.24 * line.text.split(' ').length;
  assert.ok(Math.abs(off.at - line.at - keep) < 0.12, `tắt sau ${off.at - line.at} giây, cần ${keep}`);
  const den = await makeGame({ chapter: 'gate', zone: 'den' });
  const told = {
    'Chiếc giày trẻ con': 'Một chiếc giày trẻ con, kẹt dưới khe đá. Quanh khe là vết cào của nhiều bàn tay khác nhau. Không ai lấy được nó lên.',
    'Chùm chìa khóa gãy': 'Một chùm chìa khóa, gãy hết răng. Chìa nhà, chìa kho, chìa rương. Họ đã thử từng chiếc một vào ổ khóa cổng thành.',
    'Vạch đếm ngày': 'Vạch khắc trên tường, mỗi sáng một vạch. Từ vạch thứ tư, nét khắc đổi sang tay người khác. Tới vạch thứ bảy thì thôi.',
  };
  for (const [name, said] of Object.entries(told)) { readClue(den, name); assert.deepEqual(den.tales.at(-1), [said]); }
  slay(den, leaders(den)[0]);
  run(den, 0.2);
  assert.deepEqual(spoken(den), ['Cổng mở rồi à? Cho bọn trẻ vào trước.']);
  assert.ok(alive(den).length > 0);
});
