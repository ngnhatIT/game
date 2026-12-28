// CR-001: hai luật canh lỗi: chương không có cảnh thì dòng việc và chỗ kế tiếp vẫn như cũ; tự đi biết đứng chờ ở cổng lúc đang canh.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nextStop } from '../src/rpg/guide.js';
import { alive, gap, gateOf, makeGame, nextWave, props, run, startWatch, winWave } from './cr-001-world.js';

const SCENES = ['knock', 'gate', 'mire'];
const LATER = { // [việc của chương, đúng như trước CR-001; vùng phải tới]
  kiln: ['Hạ Khổng Lồ Tro ở Cao Nguyên Tro Tàn', 'ash'],
  bells: ['Hạ Nữ Tu Viện Trưởng Isolde ở Đèo Băng Khóc', 'frost'],
  malgrath: ['Hạ Malgrath ở tầng cuối Hầm Mộ', 'crypt3'],
  debt: ['Khép một Khe Nứt kịp giờ', 'rift'],
  winter: ['Chặn Malgrath trước khi ông đóng chiếc đinh cuối', 'crypt3'],
  sleep: ['Lấp cái huyệt nhỏ sát tường thành, ngoài Hoang Dã', 'wild'],
};
/** Ném lỗi là ca hỏng có tên, không phải lỗi trần. */
const calm = (what, fn) => { let value; assert.doesNotThrow(() => { value = fn(); }, what); return value; };
const lineOf = (g, what) => calm(`${what}: đọc dòng việc chính`, () => g.story.line);
const stopOf = (g, what) => calm(`${what}: hỏi chỗ kế tiếp`, () => nextStop(g, 'story'));

test('AC-18: chín chương đang làm đều đọc được việc chính và chỗ kế tiếp; chương không có cảnh giữ đúng việc của mình, kể cả khi chơi lại', async () => {
  const lines = new Set();
  for (const id of [...SCENES, ...Object.keys(LATER)]) {
    const g = await makeGame({ chapter: id, level: 9, zone: 'wild', keepPacks: true });
    assert.deepEqual([g.story.phase, g.story.have], ['quest', 0], id);
    const line = lineOf(g, id), stop = stopOf(g, id);
    assert.ok(line && stop, id);
    lines.add(line);
    calm(`${id}: chạy ba giây`, () => run(g, 3));
    assert.equal(lineOf(g, `${id} sau ba giây`), line, id);
    if (SCENES.includes(id)) { assert.equal(g.scenes.line, line, id); continue; }
    const [text, region] = LATER[id];
    assert.deepEqual([line, stop.region, g.scenes.main, g.scenes.line], [text, region, null, ''], id);
  }
  assert.equal(lines.size, 9, 'chín chương, chín dòng khác nhau');

  for (const [id, [text, region]] of Object.entries(LATER)) {
    const g = await makeGame({ chapter: id, level: 9, zone: 'wild', keepPacks: true }), what = `${id}, đang chơi lại chương I`;
    assert.equal(g.scenes.replay('knock').ok, true, what);
    calm(what, () => run(g, 1));
    const [lamp] = props(g, 'Canh cổng');
    assert.ok(lamp && gap(stopOf(g, what).at, lamp) < 0.1, `${what}: phải chỉ đèn canh`);
    assert.match(g.scenes.line, /đèn canh/, what);
    assert.equal(lineOf(g, what), text, `${what}: việc của chương đang dở không đổi`);
    assert.equal(g.scenes.stop().ok, true, id);
    calm(`${id}, vừa dừng chơi lại`, () => run(g, 1));
    assert.deepEqual([lineOf(g, id), stopOf(g, id).region, g.scenes.line], [text, region, ''], `${id}: dừng chơi lại thì về như trước`);
  }
});

test('AC-18, AC-37: đang canh mà bật tự đi thì đứng chờ cạnh cổng lúc nghỉ và lúc chờ mẹ Gorrim, đợt mới ra thì đi tiếp tới quái', async () => {
  const g = await makeGame(), { guide, player: p } = g;
  /** Đang bật tự đi và chưa ai tới: phải đến cạnh cổng rồi đứng yên ở đó tới khi `over`. Trả số giây đã đứng. */
  const waits = (what, over) => {
    if (!guide.on) guide.toggle('story');
    assert.ok(guide.on, `${what}: phải bật được tự đi`);
    assert.ok(run(g, 5, () => gap(p, gateOf(g)) < 2.4), `${what}: phải tới cạnh cổng`);
    const from = g.time, told = g.notes.length;
    const done = run(g, 60, () => {
      if (over()) return true;
      assert.equal(guide.on, true, `${what}: không được tự tắt`);
      assert.equal(g.zones.id, 'wild', `${what}: không được vào thành`);
      assert.ok(gap(p, gateOf(g)) < 2.6, `${what}: phải đứng cạnh cổng`);
      assert.equal(g.notes.length, told, `${what}: không báo lặp: ${g.notes.at(-1)}`);
      return false;
    });
    assert.ok(done, `${what}: chờ mãi không hết`);
    return g.time - from;
  };
  startWatch(g);
  nextWave(g);
  winWave(g);
  run(g, 0.2);
  waits('nghỉ giữa đợt', () => alive(g).length > 0);
  assert.ok(run(g, 10, () => guide.fighting), 'đợt mới ra thì phải đi tới quái');
  assert.ok(alive(g).some((m) => gap(m, p) < 10), 'tới nơi là đã thấy quái');
  assert.ok(gap(p, gateOf(g)) > 2.6, 'phải rời chỗ chờ');
  assert.equal(g.zones.id, 'wild');
  winWave(g);
  nextWave(g);
  winWave(g);
  assert.ok(run(g, 2, () => Boolean(g.scenes.mother)), 'sạch đợt ba thì mẹ Gorrim phải tới');
  // Bà đi lâu hơn 4 giây, tức quá hạn «Không đi tiếp được» của tự đi.
  assert.ok(waits('chờ mẹ Gorrim', () => !g.events.current) > 5);
});
