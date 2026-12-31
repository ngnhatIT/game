import test from 'node:test';
import assert from 'node:assert/strict';
import { duel } from './sim.js';
import { LINES, early, lineUp } from './early.js';
import { debut } from '../src/entities/boss.js';

test('Malgrath: lần đầu gặp dai hơn, đã hạ một lần thì về số thường, và cả năm lớp đánh chừng một phút', () => {
  const boss = (n) => ({ type: 'boss', def: { debut: { hp: 3, power: 1.4 } }, maxHp: 100, hp: 100, power: 1, n });
  const g = (n) => ({ feats: { n }, zones: { depth: 1 } });
  assert.equal(debut(g({}), boss()).maxHp, 300);
  assert.equal(debut(g({ 'boss:boss': 1 }), boss()).maxHp, 100);
  const all = LINES.flatMap((l) => [1, 2].map((seed) => duel(lineUp(l, 18), 18, seed, { first: true, stage: early(2.9) })));
  const mean = all.reduce((a, r) => a + r.time, 0) / all.length;
  assert.ok(mean > 45 && mean < 90, `trung bình ${mean} giây`);
  assert.ok(all.filter((r) => r.won).length >= all.length * 0.85, `thắng ${all.filter((r) => r.won).length}/${all.length}`);
  assert.ok(Math.max(...all.map((r) => r.worst)) < 0.35);
});
