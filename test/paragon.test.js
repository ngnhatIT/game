import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStats } from '../src/combat/stats.js';
import { KEY_AT, PARAGON, Paragon, lineOf, paragonNeed } from '../src/rpg/paragon.js';

const rich = (n = 1000) => Object.assign(new Paragon(), { level: n });
const quiet = () => new Proxy({}, { get: () => () => {} });
const stats = (bonus) => computeStats({ damage: 22, armor: 20, crit: 0.12, critDamage: 1.8, maxHp: 240 }, {}, bonus);

test('kinh nghiệm thành điểm không giới hạn, mỗi điểm đắt hơn điểm trước', () => {
  const p = new Paragon();
  assert.equal(p.gain(paragonNeed(0) + paragonNeed(1) + 5), 2);
  assert.deepEqual([p.level, p.xp, p.points], [2, 5, 2]);
  for (let n = 0; n < 300; n++) assert.ok(paragonNeed(n + 1) > paragonNeed(n));
  assert.ok(p.gain(1e7) > 50);
});

test('cộng điểm: có trần từng chỉ số, hết điểm thì từ chối, đặt lại trả đủ', () => {
  const p = rich(60);
  assert.ok(p.add('damage', 100).ok);
  assert.deepEqual([p.rank('damage'), p.points, p.add('damage').ok], [50, 10, false]);
  p.add('crit', 10);
  assert.equal(p.add('armor').ok, false);
  assert.equal(p.add('lạ').ok, false);
  p.reset();
  assert.equal(p.points, 60);
});

test('mọi chỉ số đều có nhãn và thật sự đổi computeStats', () => {
  const base = JSON.stringify(stats({}));
  for (const id in PARAGON) for (const [stat, [, cap]] of Object.entries(PARAGON[id].stats)) {
    const p = rich();
    p.add(stat, cap);
    assert.ok(lineOf(stat, cap).label && !lineOf(stat, cap).value.includes('NaN'), stat);
    // Máu của lính đọc thẳng `stats.minionLife` ở minions.js.
    assert.ok(JSON.stringify(stats(p.extend({}))) !== base, `${stat} không có tác dụng`);
  }
  assert.deepEqual(rich().extend({ crit: 0.1 }), { crit: 0.1 });
});

test('bốn mốc lớn mở đúng ở điểm thứ 25 của nhóm và làm đúng lời', () => {
  const p = rich(), hit = (o) => { const m = { elite: true, hp: 11, maxHp: 100, ...o }; p.struck(m); return m.hp; };
  p.add('damage', KEY_AT - 1);
  assert.equal(hit(), 11);
  p.add('damage');
  assert.deepEqual([hit(), hit({ hp: 12 }), hit({ elite: false }), hit({ boss: true })], [0, 12, 11, 11]);

  const g = { time: 10, effects: quiet(), audio: quiet(), ui: quiet() }, hero = { game: g, hp: 0, maxHp: 200, book: { a: { cd: 5 }, b: { cd: 0.1 } } };
  assert.equal(p.refuse(hero), false);
  p.add('armor', KEY_AT);
  assert.ok(p.refuse(hero) && hero.hp === 70);
  g.time = 129;
  assert.equal(p.refuse(hero), false);
  g.time = 130;
  assert.equal(p.refuse(hero), true);

  p.slew(hero);
  assert.equal(hero.book.a.cd, 5);
  p.add('luck', KEY_AT);
  p.slew(hero);
  assert.deepEqual([hero.book.a.cd, hero.book.b.cd], [4.7, 0]);
});

test('bản lưu: đi về nguyên vẹn, bản cũ không có thì trống, trần hạ thì điểm dư trở lại', () => {
  const p = rich(80), q = new Paragon();
  p.add('minion', 30);
  q.load(JSON.parse(JSON.stringify(p.save())));
  assert.deepEqual([q.level, q.points, q.rank('minion')], [80, 50, 30]);
  q.load({ level: 100, ranks: { damage: 99, bỏ: 5 } });
  assert.deepEqual([q.rank('damage'), q.points], [50, 50]);
  q.load(undefined);
  assert.deepEqual([q.level, q.points], [0, 0]);
});

test('kinh nghiệm hỏng không làm hỏng Tinh Hoa', () => {
  const p = new Paragon();
  p.gain(NaN);
  assert.equal(p.xp, 0);
});
