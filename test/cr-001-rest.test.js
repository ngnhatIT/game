// CR-001: quãng lặng 90 giây sau cảnh ngoài trời, và những lúc không được cộng quãng lặng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { away, CLUES, gateOf, killBoss, lieDown, makeGame, nextWave, perish, readClue, run, settled, slayAll, smash, startWatch, threeWaves } from './cr-001-world.js';

const wind = (g, events, moon) => { g.events.clock = events; g.moon.clock = moon; };
const ok = (r) => assert.equal(r.ok, true, r.reason);
const between = (n, min, max, what) => assert.ok(n >= min - 0.1 && n <= max + 0.1, `${what}: đồng hồ ${n}, cần từ ${min} tới ${max}`);
const swamp = async (more) => { const g = await makeGame({ level: 9, zone: 'swamp', ...more }); await settled(g); return g; };

// Đưa ván tới sát lúc cảnh xong; trả hàm làm nốt bước cuối.
const knock = async (replay) => {
  const g = await makeGame({ level: 9, chapter: replay ? 'kiln' : 'knock' });
  if (replay) ok(g.scenes.replay('knock'));
  startWatch(g);
  threeWaves(g, 9);
  return [g, () => lieDown(g)];
};
const mire = async (replay, slain = false) => {
  const g = await swamp({ chapter: replay ? 'kiln' : 'mire' });
  if (slain) { g.feats.n['boss:matron'] = 1; g.zones.current.memo.boss = true; }
  if (replay) ok(g.scenes.replay('mire'));
  await settled(g);
  await smash(g, 3);
  return [g, () => killBoss(g)];
};

/** Xong cảnh lúc một đồng hồ sắp điểm, đồng hồ kia còn xa: cái sắp điểm phải đợi đủ 90 giây, cái kia giữ nguyên. */
async function rests(stage, what) {
  for (const soon of ['events', 'moon']) { // ký ức của chương hiện ra giữa quãng lặng: đọc xong là đi tiếp
    const [g, end] = await stage(), late = soon === 'events' ? 'moon' : 'events', name = `${what}, ${soon} sắp điểm`;
    wind(g, soon === 'events' ? 1 : 1000, soon === 'moon' ? 1 : 1000);
    const from = g.time;
    end();
    // Đồng hồ trăng vẫn đếm trong lúc canh, nên cái còn xa chỉ được ngắn đi đúng bằng thời gian đã trôi.
    between(g[late].clock, 1000 - (g.time - from), 1000, `${name}: đang đợi lâu hơn thì giữ nguyên`);
    assert.equal(run(g, 89.5, () => { g.closeTale?.(); return Boolean(g.events.current || g.moon.run); }), false, `${name}: chuyện khác nổ khi chưa đủ 90 giây`);
    assert.ok(run(g, 3, () => Boolean(g.events.current)), `${name}: hết quãng lặng thì phải chạy lại`);
    assert.equal(g.events.current.kind === 'moon', soon === 'moon', name);
  }
}

test('AC-46: xong cảnh chương I thì ít nhất 90 giây sau mới có sự kiện hay Đêm Huyết Nguyệt, lần chính và chơi lại', async () => {
  await rests(() => knock(false), 'lần chính');
  await rests(() => knock(true), 'chơi lại');
});

test('AC-46: xong cảnh chương III thì ít nhất 90 giây sau mới có sự kiện hay Đêm Huyết Nguyệt, lần chính và chơi lại', async () => {
  await rests(() => mire(false), 'lần chính');
  await rests(() => mire(true), 'chơi lại');
});

test('AC-46, AC-17: chơi lại chương III khi vòng này đã hạ bà thì không thêm kinh nghiệm nhưng vẫn có quãng lặng', async () => {
  const [g, end] = await mire(true, true), { xp } = g;
  wind(g, 1, 1000);
  end();
  assert.deepEqual([g.xp, g.feats.n['boss:matron'], g.scenes.replaying], [xp, 1, null]);
  assert.equal(run(g, 89.5, () => Boolean(g.events.current)), false, 'sự kiện nổ khi chưa đủ 90 giây');
});

test('AC-46: hạ Mẹ Đầm Lầy khi không có cảnh thì không được cộng quãng lặng', async () => {
  for (const more of [{ chapter: 'mire', met: false }, { chapter: 'kiln' }, { chapter: 'end' }]) {
    const g = await swamp(more), what = JSON.stringify(more);
    wind(g, 5, 5);
    killBoss(g);
    between(g.events.clock, 0, 5, `${what}, sự kiện`);
    between(g.moon.clock, 0, 5, `${what}, trăng`);
  }
});

test('AC-46: chương II không có quãng lặng, lần chính và chơi lại', async () => {
  for (const chapter of ['gate', 'kiln']) {
    const g = await makeGame({ chapter, level: 9 });
    if (chapter !== 'gate') ok(g.scenes.replay('gate'));
    g.zones.enter('den');
    for (const name of CLUES) readClue(g, name);
    wind(g, 5, 5);
    slayAll(g);
    assert.ok(chapter === 'gate' ? g.story.have === 1 : g.scenes.replaying === null, `${chapter}: cảnh phải xong`);
    assert.deepEqual([g.events.clock, g.moon.clock], [5, 5], chapter);
  }
});

const STAGES = { 'giữa đợt': (g) => nextWave(g), 'chờ mẹ Gorrim': (g) => { threeWaves(g, 9); run(g, 1); } };
const watching = async (reach, events) => {
  const g = await makeGame({ level: 9 });
  startWatch(g);
  reach(g);
  wind(g, events, 200);
  return g;
};

test('AC-46: còn sống mà rời Hoang Dã giữa lúc canh thì sự kiện kế hẹn lại sau 75 đến 120 giây', async () => {
  for (const [stage, reach] of Object.entries(STAGES)) for (const to of ['town', 'swamp']) for (const clock of [1, 1000]) {
    const g = await watching(reach, clock), what = `${stage}, sang ${to}, đồng hồ đang ${clock}`;
    g.zones.enter(to, 'gate');
    between(g.events.clock, 75, 120, what);
    run(g, 0.5);
    between(g.events.clock, 74.5, 120, `${what}, sau nửa giây`);
    is200(g, what);
  }
});
const is200 = (g, what) => between(g.moon.clock, 199, 200, `${what}: đồng hồ trăng không bị đụng tới`);

test('AC-46, AC-36: gục hoặc đi xa cổng thì đồng hồ sự kiện giữ nguyên, đồng hồ Huyết Nguyệt vẫn đếm lúc canh', async () => {
  for (const clock of [1, 1000]) {
    for (const [stage, reach] of Object.entries(STAGES)) {
      const g = await watching(reach, clock);
      perish(g);
      assert.equal(g.events.clock, clock, `gục, ${stage}`);
      is200(g, `gục, ${stage}`);
    }
    const g = await watching(STAGES['giữa đợt'], clock), from = g.time, at = away(g, gateOf(g), 21);
    run(g, 3);
    between(g.moon.clock, 197, 197, 'đang canh thì trăng vẫn đếm');
    g.player.place(at.x, at.z);
    assert.ok(run(g, 6, () => !g.events.current), 'đi xa quá 5 giây thì cảnh phải dừng');
    assert.equal(g.events.clock, clock, 'đi xa cổng');
    between(g.moon.clock, 200 - (g.time - from), 200 - (g.time - from), 'đi xa cổng, trăng');
    if (clock === 1) assert.ok(run(g, 1.5, () => Boolean(g.events.current)), 'bỏ dở thì không có quãng lặng');
  }
});

test('AC-46: bấm dừng chơi lại là bỏ dở, không được cộng quãng lặng', async () => {
  const [a] = await knock(true), [b] = await mire(true);
  for (const g of [a, b]) {
    wind(g, 5, 5);
    ok(g.scenes.stop());
    await settled(g);
    between(g.events.clock, 0, 5, 'sự kiện');
    between(g.moon.clock, 0, 5, 'trăng');
  }
});
